// Top 5 cryptocurrencies to track
const TOP_CRYPTOS = [
    { id: 'bitcoin', symbol: 'BTC', name: 'Bitcoin', icon: '₿' },
    { id: 'ethereum', symbol: 'ETH', name: 'Ethereum', icon: 'Ξ' },
    { id: 'binance', symbol: 'BNB', name: 'Binance Coin', icon: '🅱️' },
    { id: 'cardano', symbol: 'ADA', name: 'Cardano', icon: '₳' },
    { id: 'solana', symbol: 'SOL', name: 'Solana', icon: '◎' }
];

// Global state
let cryptoData = {};
let websocket = null;
let isConnecting = false;
let reconnectAttempts = 0;
const MAX_RECONNECT_ATTEMPTS = 5;

// DOM Elements
const cryptoGrid = document.getElementById('cryptoGrid');
const loading = document.getElementById('loading');
const error = document.getElementById('error');
const connectionStatus = document.getElementById('connectionStatus');

// Initialize the application
async function init() {
    try {
        await initializeCryptoData();
        createCryptoCards();
        connectWebSocket();
        hideLoading();
    } catch (err) {
        console.error('Initialization error:', err);
        showError();
    }
}

// Initialize crypto data with basic info
async function initializeCryptoData() {
    const cryptoIds = TOP_CRYPTOS.map(crypto => crypto.id).join(',');
    
    try {
        // Fetch current prices and 24h stats
        const response = await fetch(`https://api.coincap.io/v2/assets?ids=${cryptoIds}`);
        const data = await response.json();
        
        // Initialize crypto data structure
        TOP_CRYPTOS.forEach(crypto => {
            const asset = data.data.find(a => a.id === crypto.id);
            cryptoData[crypto.id] = {
                ...crypto,
                currentPrice: parseFloat(asset?.priceUsd || 0),
                previousPrice: parseFloat(asset?.priceUsd || 0),
                change24h: parseFloat(asset?.changePercent24Hr || 0),
                volume24h: parseFloat(asset?.volumeUsd24Hr || 0),
                marketCap: parseFloat(asset?.marketCapUsd || 0),
                priceHistory: [],
                volatility: 0,
                lastUpdate: Date.now()
            };
        });
        
        // Fetch 24h history for volatility calculation
        await fetch24hHistory();
        
    } catch (err) {
        console.error('Error fetching initial data:', err);
        throw err;
    }
}

// Fetch 24h price history for volatility calculation
async function fetch24hHistory() {
    const interval = 'h1'; // 1 hour intervals
    const historyEnd = Date.now();
    const historyStart = historyEnd - (24 * 60 * 60 * 1000); // 24 hours ago
    
    for (const crypto of TOP_CRYPTOS) {
        try {
            const response = await fetch(
                `https://api.coincap.io/v2/assets/${crypto.id}/history?interval=${interval}&start=${historyStart}&end=${historyEnd}`
            );
            const data = await response.json();
            
            if (data.data && data.data.length > 0) {
                const prices = data.data.map(item => parseFloat(item.priceUsd));
                cryptoData[crypto.id].priceHistory = prices;
                cryptoData[crypto.id].volatility = calculateVolatility(prices);
            }
        } catch (err) {
            console.error(`Error fetching history for ${crypto.id}:`, err);
            // Set default volatility if history fetch fails
            cryptoData[crypto.id].volatility = 0;
        }
    }
}

// Calculate volatility using standard deviation
function calculateVolatility(prices) {
    if (prices.length < 2) return 0;
    
    const mean = prices.reduce((sum, price) => sum + price, 0) / prices.length;
    const squaredDiffs = prices.map(price => Math.pow(price - mean, 2));
    const variance = squaredDiffs.reduce((sum, diff) => sum + diff, 0) / prices.length;
    const stdDev = Math.sqrt(variance);
    
    // Return volatility as percentage of mean price
    return (stdDev / mean) * 100;
}

// Create crypto card elements
function createCryptoCards() {
    cryptoGrid.innerHTML = '';
    
    Object.values(cryptoData).forEach(crypto => {
        const card = createCryptoCardElement(crypto);
        cryptoGrid.appendChild(card);
    });
}

// Create individual crypto card
function createCryptoCardElement(crypto) {
    const card = document.createElement('div');
    card.className = 'crypto-card glass';
    card.dataset.cryptoId = crypto.id;
    
    const volatilityClass = getVolatilityClass(crypto.volatility);
    const changeClass = crypto.change24h >= 0 ? 'price-up' : 'price-down';
    const changeSymbol = crypto.change24h >= 0 ? '↑' : '↓';
    
    card.innerHTML = `
        <div class="crypto-header">
            <div class="crypto-icon">${crypto.icon}</div>
            <div class="crypto-name">
                <div class="crypto-symbol">${crypto.symbol}</div>
                <div class="crypto-fullname">${crypto.name}</div>
            </div>
        </div>
        <div class="price-container">
            <div class="price" id="price-${crypto.id}">$${formatPrice(crypto.currentPrice)}</div>
            <div class="price-change ${changeClass}" id="change-${crypto.id}">
                ${changeSymbol} ${Math.abs(crypto.change24h).toFixed(2)}%
            </div>
        </div>
        <div class="volatility-container">
            <div class="volatility-label">Volatility (24h)</div>
            <div class="volatility-bar">
                <div class="volatility-fill ${volatilityClass}" style="width: ${Math.min(crypto.volatility * 10, 100)}%"></div>
            </div>
            <div class="volatility-value">${crypto.volatility.toFixed(2)}%</div>
        </div>
    `;
    
    return card;
}

// Get volatility class for styling
function getVolatilityClass(volatility) {
    if (volatility < 2) return 'volatility-low';
    if (volatility < 5) return 'volatility-medium';
    return 'volatility-high';
}

// Format price for display
function formatPrice(price) {
    if (price >= 1000) {
        return (price / 1000).toFixed(2) + 'k';
    }
    return price.toFixed(price < 10 ? 4 : 2);
}

// Connect to WebSocket for real-time updates
function connectWebSocket() {
    if (isConnecting || (websocket && websocket.readyState === WebSocket.OPEN)) {
        return;
    }
    
    isConnecting = true;
    updateConnectionStatus('Connecting...', '🟡');
    
    const assets = TOP_CRYPTOS.map(crypto => crypto.id).join(',');
    const wsUrl = `wss://ws.coincap.io/prices?assets=${assets}`;
    
    try {
        websocket = new WebSocket(wsUrl);
        
        websocket.onopen = function() {
            console.log('WebSocket connected');
            isConnecting = false;
            reconnectAttempts = 0;
            updateConnectionStatus('Connected', '🟢');
        };
        
        websocket.onmessage = function(event) {
            const data = JSON.parse(event.data);
            handlePriceUpdate(data);
        };
        
        websocket.onclose = function() {
            console.log('WebSocket disconnected');
            isConnecting = false;
            updateConnectionStatus('Disconnected', '🔴');
            attemptReconnect();
        };
        
        websocket.onerror = function(error) {
            console.error('WebSocket error:', error);
            isConnecting = false;
            updateConnectionStatus('Connection Error', '🔴');
        };
        
    } catch (err) {
        console.error('Error creating WebSocket:', err);
        isConnecting = false;
        updateConnectionStatus('Connection Failed', '🔴');
        attemptReconnect();
    }
}

// Handle real-time price updates
function handlePriceUpdate(data) {
    Object.keys(data).forEach(cryptoId => {
        if (cryptoData[cryptoId]) {
            const newPrice = parseFloat(data[cryptoId]);
            updateCryptoPrice(cryptoId, newPrice);
        }
    });
}

// Update individual crypto price
function updateCryptoPrice(cryptoId, newPrice) {
    const crypto = cryptoData[cryptoId];
    if (!crypto) return;
    
    crypto.previousPrice = crypto.currentPrice;
    crypto.currentPrice = newPrice;
    crypto.lastUpdate = Date.now();
    
    // Calculate new 24h change
    const priceChange = ((newPrice - crypto.previousPrice) / crypto.previousPrice) * 100;
    crypto.change24h += priceChange;
    
    // Update DOM
    const priceElement = document.getElementById(`price-${cryptoId}`);
    const changeElement = document.getElementById(`change-${cryptoId}`);
    
    if (priceElement) {
        priceElement.textContent = `$${formatPrice(newPrice)}`;
        
        // Flash animation for price change
        priceElement.style.color = priceChange >= 0 ? '#4ade80' : '#f87171';
        setTimeout(() => {
            priceElement.style.color = '';
        }, 500);
    }
    
    if (changeElement) {
        const changeClass = crypto.change24h >= 0 ? 'price-up' : 'price-down';
        const changeSymbol = crypto.change24h >= 0 ? '↑' : '↓';
        
        changeElement.className = `price-change ${changeClass}`;
        changeElement.textContent = `${changeSymbol} ${Math.abs(crypto.change24h).toFixed(2)}%`;
    }
}

// Attempt to reconnect WebSocket
function attemptReconnect() {
    if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
        console.log('Max reconnect attempts reached');
        updateConnectionStatus('Connection Failed', '🔴');
        return;
    }
    
    reconnectAttempts++;
    const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 30000);
    
    console.log(`Reconnecting in ${delay}ms... (attempt ${reconnectAttempts})`);
    
    setTimeout(() => {
        connectWebSocket();
    }, delay);
}

// Update connection status display
function updateConnectionStatus(text, icon) {
    if (connectionStatus) {
        connectionStatus.textContent = `${icon} ${text}`;
    }
}

// Hide loading indicator
function hideLoading() {
    if (loading) {
        loading.style.display = 'none';
    }
}

// Show error message
function showError() {
    if (loading) {
        loading.style.display = 'none';
    }
    if (error) {
        error.style.display = 'block';
    }
}

// Retry connection
function retryConnection() {
    if (error) {
        error.style.display = 'none';
    }
    loading.style.display = 'flex';
    init();
}

// Auto-refresh data periodically
setInterval(async () => {
    if (websocket && websocket.readyState === WebSocket.OPEN) {
        // Refresh 24h history and volatility every 5 minutes
        await fetch24hHistory();
        
        // Update volatility displays
        Object.values(cryptoData).forEach(crypto => {
            const card = document.querySelector(`[data-crypto-id="${crypto.id}"]`);
            if (card) {
                const volatilityFill = card.querySelector('.volatility-fill');
                const volatilityValue = card.querySelector('.volatility-value');
                
                if (volatilityFill && volatilityValue) {
                    const volatilityClass = getVolatilityClass(crypto.volatility);
                    volatilityFill.className = `volatility-fill ${volatilityClass}`;
                    volatilityFill.style.width = `${Math.min(crypto.volatility * 10, 100)}%`;
                    volatilityValue.textContent = `${crypto.volatility.toFixed(2)}%`;
                }
            }
        });
    }
}, 5 * 60 * 1000); // 5 minutes

// Initialize on page load
document.addEventListener('DOMContentLoaded', init);