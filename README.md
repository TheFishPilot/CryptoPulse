# Crypto-Pulse: Real-Time Market Monitor
**A glassmorphism-styled dashboard for tracking live cryptocurrency assets.**

## Project Philosophy
**Crypto-Pulse** exists to bridge the gap between **raw data** and **beautiful UI**. Most dashboards are cluttered and ugly; this project proves that financial tools can be aesthetically pleasing without sacrificing performance. It showcases my ability to handle **asynchronous real-time streams** (WebSockets) while maintaining a high-fidelity 60fps UI.

## Key Features
- **Real-Time Data**: Connects to CoinCap WebSockets for millisecond-latency price updates.
- **Client-Side Volatility**: Calculates standard deviation metrics on the fly using historical data.
- **Glassmorphism UI**: Modern, translucent aesthetic using `backdrop-filter` and advanced CSS gradients.
- **Responsive**: Fully fluid grid layout that adapts from mobile to desktop.

## Tech Stack
![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)

- **HTML5**: Structural semantic markup.
- **CSS3**: Variables, Grid, and Glassmorphism effects.
- **CoinCap API**: WebSocket and REST data source.

## How I Built This / Challenges

### WebSocket State Management
Handling connection drops and ensuring the UI doesn't "freeze" if the socket hangs was critical. I implemented a heartbeat check and auto-reconnection logic to ensure data liveness.

### Visual Jitter Control
Prices update very fast (multiple times a second). I had to throttle the DOM updates to prevent visual "jitter" where the numbers become unreadable, ensuring upgrades are smooth and readable only when significant changes occur.

### Glassmorphism Performance
Heavy use of `backdrop-filter` can be taxing on the GPU. I optimized the rendering layers by promoting elements with `will-change: transform` to ensure smooth scrolling even on lower-end devices.

## Quick Start

### Prerequisites
- A modern browser (Chrome, Edge, Safari)

### Installation & Run
```bash
# Clone the repository
git clone https://github.com/yourusername/antigravity-opencode.git
cd 02-crypto-pulse

# Start the application
# Use a local server like Live Server or Python SimpleHTTPServer
python -m http.server 8000
```

### Usage
1. Open `http://localhost:8000` in your browser.
2. Watch prices update in real-time.
3. Resize the window to see the responsive grid layout.

## Project Structure
```
02-crypto-pulse/
├── index.html
├── style.css
└── script.js
```

## Contributing
Open to contributions for adding more coins or new chart types.

---
