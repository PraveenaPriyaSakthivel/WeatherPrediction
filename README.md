# Atmosphere — Live Meteorological Single Page Application

A responsive, client-side weather web application built with **HTML5**, **CSS3**, and **Vanilla JavaScript (ES6+)** using the **Open-Meteo** geocoding and forecast REST APIs (with optional OpenWeatherMap 2.5 support).

## Features
- **City Search & Quick Chips:** Search any city or click quick-select city chips (`Coimbatore`, `Chennai`, `Bengaluru`, `Delhi`, `London`, `Tokyo`).
- **Current GPS Location:** Fetch weather telemetry for your current coordinates using browser geolocation and reverse geocoding.
- **Unit Toggle (`°C` / `°F`):** Switch between Celsius and Fahrenheit across current, high/low, and "feels like" temperatures.
- **Meteorological Metrics:** Displays temperature, daily high/low, WMO weather condition code & description, daytime/nighttime indicator, humidity, wind speed, surface pressure, precipitation, coordinates, and local timezone time.
- **Dynamic Weather Themes & Custom SVG Icons:** Updates background gradients, ambient glow, and animated SVG weather icons based on WMO codes and day/night state.
- **Settings & Local Storage:** Configure the weather provider or toggle saving the last searched city in `localStorage`.
## How to Run Locally
Clone or download the repository files into a folder.

Open index.html in any modern web browser (or serve the folder with a local static server such as VS Code's Live Server).

Data Sources
Geocoding & Forecast (Default): OpenWeatherMap API


## Project Structure
```text
├── index.html   # Main application markup, metrics grid, and settings modal
├── script.js    # API calls, state management, unit conversion, and DOM updates
└── style.css    # Glassmorphism styling, responsive layout, themes, and SVG animations
