/**
 * ==============================================================================
 * Atmosphere — Meteorological Single Page Application (SPA)
 * Capstone Project: MCA Full Stack Web Development Internship
 * 
 * Architecture:
 * - 100% Client-Side Vanilla JavaScript (ES6+)
 * - 2-Stage Asynchronous REST API Pipeline (Open-Meteo)
 * - State Management, Defensive Error Handling, and Dynamic Theme Switching
 * ==============================================================================
 */

'use strict';

/* --------------------------------------------------------------------------
   1. State Management & Configuration Constants
   -------------------------------------------------------------------------- */
const APP_CONFIG = {
  DEFAULT_CITY: 'Coimbatore',
  GEO_API_BASE: 'https://geocoding-api.open-meteo.com/v1/search',
  FORECAST_API_BASE: 'https://api.open-meteo.com/v1/forecast',
  OWM_API_BASE: 'https://api.openweathermap.org/data/2.5/weather',
  STORAGE_KEYS: {
    LAST_CITY: 'atmosphere_last_city',
    UNIT: 'atmosphere_unit_pref',
    PROVIDER: 'atmosphere_provider_pref',
    OWM_KEY: 'atmosphere_owm_key',
    CACHE_ENABLED: 'atmosphere_cache_enabled'
  }
};

/**
 * Global reactive application state
 */
const appState = {
  currentCity: '',
  currentCountry: '',
  coordinates: { latitude: 0, longitude: 0 },
  timezone: 'auto',
  weatherData: null,
  unit: localStorage.getItem(APP_CONFIG.STORAGE_KEYS.UNIT) || 'C', // 'C' or 'F'
  provider: localStorage.getItem(APP_CONFIG.STORAGE_KEYS.PROVIDER) || 'open-meteo',
  owmApiKey: localStorage.getItem(APP_CONFIG.STORAGE_KEYS.OWM_KEY) || '',
  cacheEnabled: localStorage.getItem(APP_CONFIG.STORAGE_KEYS.CACHE_ENABLED) !== 'false',
  isLoading: false
};

/* --------------------------------------------------------------------------
   2. DOM Element Selectors
   -------------------------------------------------------------------------- */
const DOM = {
  // Search & Navigation
  searchForm: document.getElementById('search-form'),
  cityInput: document.getElementById('city-input'),
  searchBtn: document.getElementById('search-btn'),
  clearSearchBtn: document.getElementById('clear-search-btn'),
  geoBtn: document.getElementById('geo-btn'),
  chipButtons: document.querySelectorAll('.chip-btn'),

  // Controls & Actions
  unitToggleBtn: document.getElementById('unit-toggle'),
  unitCIndicator: document.getElementById('unit-c'),
  unitFIndicator: document.getElementById('unit-f'),
  refreshBtn: document.getElementById('refresh-btn'),
  settingsBtn: document.getElementById('settings-btn'),

  // Feedback Displays
  errorBanner: document.getElementById('error-banner'),
  errorMessage: document.getElementById('error-message'),
  closeErrorBtn: document.getElementById('close-error-btn'),
  loadingState: document.getElementById('loading-state'),
  weatherCard: document.getElementById('weather-card'),

  // Dynamic Weather Display Elements
  cityName: document.getElementById('city-name'),
  countryBadge: document.getElementById('country-badge'),
  localTime: document.getElementById('local-time'),
  dayNightBadge: document.getElementById('day-night-badge'),
  temperature: document.getElementById('temperature'),
  tempUnit: document.getElementById('temp-unit'),
  tempMax: document.getElementById('temp-max'),
  tempMin: document.getElementById('temp-min'),
  weatherIconContainer: document.getElementById('weather-icon-container'),
  weatherCondition: document.getElementById('weather-condition'),
  weatherWmo: document.getElementById('weather-wmo'),

  // Metric Grid Elements
  humidity: document.getElementById('humidity'),
  humidityHint: document.getElementById('humidity-hint'),
  windSpeed: document.getElementById('wind-speed'),
  windHint: document.getElementById('wind-hint'),
  feelsLike: document.getElementById('feels-like'),
  feelsHint: document.getElementById('feels-hint'),
  pressure: document.getElementById('pressure'),
  pressureHint: document.getElementById('pressure-hint'),
  precipitation: document.getElementById('precipitation'),
  precipHint: document.getElementById('precip-hint'),
  geoCoords: document.getElementById('geo-coords'),
  timezoneHint: document.getElementById('timezone-hint'),
  lastUpdated: document.getElementById('last-updated'),

  // Settings Modal Elements
  settingsModal: document.getElementById('settings-modal'),
  closeModalBtn: document.getElementById('close-modal-btn'),
  providerSelect: document.getElementById('provider-select'),
  owmKeyGroup: document.getElementById('owm-key-group'),
  owmApiKeyInput: document.getElementById('owm-api-key'),
  cacheToggle: document.getElementById('cache-toggle'),
  saveSettingsBtn: document.getElementById('save-settings-btn')
};

/* --------------------------------------------------------------------------
   3. WMO Weather Code Mapping & SVG Weather Icons Generator
   -------------------------------------------------------------------------- */

/**
 * Returns weather condition metadata, description, visual theme, and SVG graphic
 * mapped strictly to World Meteorological Organization (WMO) standards.
 * 
 * @param {number} code - WMO weather code (0 - 99)
 * @param {number|boolean} isDay - 1 for daytime, 0 for nighttime
 * @returns {Object} Description, theme identifier, and animated SVG icon markup
 */
function getWeatherDescription(code, isDay = 1) {
  const isDaytime = Boolean(isDay);

  // WMO Code 0: Clear Sky
  if (code === 0) {
    return {
      description: isDaytime ? 'Clear Sky' : 'Clear Night',
      theme: isDaytime ? 'clear-day' : 'clear-night',
      iconSvg: isDaytime ? createSunSvg() : createMoonSvg()
    };
  }

  // WMO Codes 1, 2, 3: Mainly Clear, Partly Cloudy, Overcast
  if (code === 1) {
    return {
      description: isDaytime ? 'Mainly Clear' : 'Mostly Clear Night',
      theme: isDaytime ? 'clear-day' : 'clear-night',
      iconSvg: isDaytime ? createPartlyCloudySvg(true) : createPartlyCloudySvg(false)
    };
  }
  if (code === 2) {
    return {
      description: 'Partly Cloudy',
      theme: isDaytime ? 'cloudy-day' : 'cloudy-night',
      iconSvg: createPartlyCloudySvg(isDaytime)
    };
  }
  if (code === 3) {
    return {
      description: 'Overcast Sky',
      theme: isDaytime ? 'cloudy-day' : 'cloudy-night',
      iconSvg: createOvercastSvg()
    };
  }

  // WMO Codes 45, 48: Fog & Depositing Rime Fog
  if (code === 45 || code === 48) {
    return {
      description: code === 48 ? 'Depositing Rime Fog' : 'Foggy Atmosphere',
      theme: 'fog',
      iconSvg: createFogSvg()
    };
  }

  // WMO Codes 51, 53, 55, 56, 57: Drizzle
  if (code >= 51 && code <= 57) {
    return {
      description: 'Light to Heavy Drizzle',
      theme: 'rain',
      iconSvg: createRainSvg('light')
    };
  }

  // WMO Codes 61, 63, 65, 66, 67: Rain (Slight, Moderate, Heavy)
  if (code >= 61 && code <= 67) {
    const intensity = code === 61 ? 'Light Rain' : (code === 63 ? 'Moderate Rain' : 'Heavy Rain');
    return {
      description: intensity,
      theme: 'rain',
      iconSvg: createRainSvg('heavy')
    };
  }

  // WMO Codes 71, 73, 75, 77: Snowfall
  if (code >= 71 && code <= 77) {
    return {
      description: 'Snowfall',
      theme: 'snow',
      iconSvg: createSnowSvg()
    };
  }

  // WMO Codes 80, 81, 82: Rain Showers
  if (code >= 80 && code <= 82) {
    return {
      description: 'Rain Showers',
      theme: 'rain',
      iconSvg: createRainSvg('showers')
    };
  }

  // WMO Codes 85, 86: Snow Showers
  if (code === 85 || code === 86) {
    return {
      description: 'Snow Showers',
      theme: 'snow',
      iconSvg: createSnowSvg()
    };
  }

  // WMO Codes 95, 96, 99: Thunderstorm with Hail
  if (code >= 95 && code <= 99) {
    return {
      description: code >= 96 ? 'Thunderstorm with Hail' : 'Severe Thunderstorm',
      theme: 'thunderstorm',
      iconSvg: createThunderstormSvg()
    };
  }

  // Default fallback for unmapped codes
  return {
    description: 'Moderate Weather',
    theme: isDaytime ? 'cloudy-day' : 'cloudy-night',
    iconSvg: createPartlyCloudySvg(isDaytime)
  };
}

/* --- Scalable Animated Vector Icons (Pure SVG) --- */
function createSunSvg() {
  return `
    <svg class="weather-svg svg-sun" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="50" cy="50" r="22" fill="#FFD166" filter="drop-shadow(0 0 14px #FFD166)" />
      <g stroke="#FFE08A" stroke-width="4.5" stroke-linecap="round">
        <line x1="50" y1="12" x2="50" y2="20" />
        <line x1="50" y1="80" x2="50" y2="88" />
        <line x1="12" y1="50" x2="20" y2="50" />
        <line x1="80" y1="50" x2="88" y2="50" />
        <line x1="23.14" y1="23.14" x2="28.79" y2="28.79" />
        <line x1="71.21" y1="71.21" x2="76.86" y2="76.86" />
        <line x1="23.14" y1="76.86" x2="28.79" y2="71.21" />
        <line x1="71.21" y1="28.79" x2="76.86" y2="23.14" />
      </g>
    </svg>
  `;
}

function createMoonSvg() {
  return `
    <svg class="weather-svg" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M56 22C40 22 27 35 27 51C27 67 40 80 56 80C65 80 73 76 78 70C63 70 51 58 51 43C51 34 55 26 62 20C60 21 58 22 56 22Z" 
            fill="#E0E7FF" filter="drop-shadow(0 0 16px rgba(165, 180, 252, 0.6))" />
      <circle cx="38" cy="30" r="2" fill="#FFFFFF" opacity="0.8" />
      <circle cx="78" cy="36" r="1.5" fill="#FFFFFF" opacity="0.7" />
      <circle cx="70" cy="80" r="2" fill="#FFFFFF" opacity="0.6" />
    </svg>
  `;
}

function createPartlyCloudySvg(isDay = true) {
  const celestial = isDay
    ? `<circle cx="68" cy="36" r="18" fill="#FFD166" filter="drop-shadow(0 0 12px #FFD166)" />`
    : `<path d="M72 26C62 26 54 34 54 44C54 54 62 62 72 62C77 62 82 60 85 56C76 56 68 48 68 39C68 33 71 28 75 25C74 25.5 73 26 72 26Z" fill="#CBD5E1" />`;

  return `
    <svg class="weather-svg" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      ${celestial}
      <g class="svg-cloud">
        <path d="M28 72H68C75.7 72 82 65.7 82 58C82 50.7 76.3 44.7 69.2 44.1C67.6 34.9 59.6 28 50 28C41.8 28 34.8 33.1 32 40.4C24.7 41.6 19 48 19 55.7C19 64.7 26.3 72 28 72Z" 
              fill="#FFFFFF" fill-opacity="0.92" filter="drop-shadow(0 6px 12px rgba(0,0,0,0.18))" />
      </g>
    </svg>
  `;
}

function createOvercastSvg() {
  return `
    <svg class="weather-svg svg-cloud" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Back Cloud -->
      <path d="M38 52H76C82 52 87 47 87 41C87 35.5 82.5 31 77 30.5C75.7 23.5 69.5 18 62 18C55.5 18 50 22 47.8 27.7C42 28.7 37.5 33.7 37.5 39.7C37.5 46.5 43 52 38 52Z" 
            fill="#94A3B8" opacity="0.65" />
      <!-- Front Cloud -->
      <path d="M24 74H72C79.7 74 86 67.7 86 60C86 52.7 80.3 46.7 73.2 46.1C71.6 36.9 63.6 30 54 30C45.8 30 38.8 35.1 36 42.4C28.7 43.6 23 50 23 57.7C23 66.7 30.3 74 24 74Z" 
            fill="#E2E8F0" filter="drop-shadow(0 8px 16px rgba(0,0,0,0.22))" />
    </svg>
  `;
}

function createRainSvg(type = 'light') {
  return `
    <svg class="weather-svg" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path class="svg-cloud" d="M24 58H72C79.7 58 86 51.7 86 44C86 36.7 80.3 30.7 73.2 30.1C71.6 20.9 63.6 14 54 14C45.8 14 38.8 19.1 36 26.4C28.7 27.6 23 34 23 41.7C23 50.7 30.3 58 24 58Z" 
            fill="#CBD5E1" filter="drop-shadow(0 6px 14px rgba(0,0,0,0.2))" />
      <g stroke="#38BDF8" stroke-width="3" stroke-linecap="round">
        <line class="svg-rain-drop" x1="34" y1="64" x2="30" y2="76" />
        <line class="svg-rain-drop" x1="48" y1="64" x2="44" y2="76" />
        <line class="svg-rain-drop" x1="62" y1="64" x2="58" y2="76" />
        ${type === 'heavy' ? '<line class="svg-rain-drop" x1="76" y1="64" x2="72" y2="76" />' : ''}
      </g>
    </svg>
  `;
}

function createSnowSvg() {
  return `
    <svg class="weather-svg" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path class="svg-cloud" d="M24 58H72C79.7 58 86 51.7 86 44C86 36.7 80.3 30.7 73.2 30.1C71.6 20.9 63.6 14 54 14C45.8 14 38.8 19.1 36 26.4C28.7 27.6 23 34 23 41.7C23 50.7 30.3 58 24 58Z" 
            fill="#E2E8F0" />
      <g stroke="#BAE6FD" stroke-width="2.5" stroke-linecap="round">
        <!-- Snowflake 1 -->
        <line x1="36" y1="66" x2="36" y2="76" />
        <line x1="31" y1="71" x2="41" y2="71" />
        <!-- Snowflake 2 -->
        <line x1="52" y1="68" x2="52" y2="78" />
        <line x1="47" y1="73" x2="57" y2="73" />
        <!-- Snowflake 3 -->
        <line x1="68" y1="66" x2="68" y2="76" />
        <line x1="63" y1="71" x2="73" y2="71" />
      </g>
    </svg>
  `;
}

function createThunderstormSvg() {
  return `
    <svg class="weather-svg" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path class="svg-cloud" d="M24 54H72C79.7 54 86 47.7 86 40C86 32.7 80.3 26.7 73.2 26.1C71.6 16.9 63.6 10 54 10C45.8 10 38.8 15.1 36 22.4C28.7 23.6 23 30 23 37.7C23 46.7 30.3 54 24 54Z" 
            fill="#475569" filter="drop-shadow(0 6px 12px rgba(0,0,0,0.3))" />
      <polygon class="svg-lightning" points="50,50 40,66 48,66 44,84 62,60 52,60" fill="#FFD166" />
    </svg>
  `;
}

function createFogSvg() {
  return `
    <svg class="weather-svg" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g stroke="#CBD5E1" stroke-width="4.5" stroke-linecap="round" opacity="0.85">
        <line x1="22" y1="36" x2="78" y2="36" />
        <line x1="16" y1="48" x2="84" y2="48" />
        <line x1="26" y1="60" x2="74" y2="60" />
        <line x1="20" y1="72" x2="80" y2="72" />
      </g>
    </svg>
  `;
}

/* --------------------------------------------------------------------------
   4. 2-Stage Asynchronous REST API Workflow (Listing 4.3 Specifications)
   -------------------------------------------------------------------------- */

/**
 * Stage 1: Geocoding Lookup
 * Translates a user-supplied city string into precise latitude, longitude, and country metadata.
 * 
 * @param {string} cityName - Name of the city to locate
 * @returns {Promise<Object>} Geocoding payload containing latitude, longitude, name, and country
 */
async function fetchCoordinates(cityName) {
  const sanitizedCity = cityName.trim();
  const url = `${APP_CONFIG.GEO_API_BASE}?name=${encodeURIComponent(sanitizedCity)}&count=1&language=en&format=json`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Geocoding server error (${response.status}). Please check network connectivity.`);
  }

  const data = await response.json();

  // Validate geocoding results array
  if (!data.results || data.results.length === 0) {
    throw new Error(`City "${cityName}" not found. Please verify spelling.`);
  }

  const primaryResult = data.results[0];
  return {
    name: primaryResult.name,
    country: primaryResult.country_code || primaryResult.country || 'GLOBAL',
    countryFull: primaryResult.country || '',
    latitude: primaryResult.latitude,
    longitude: primaryResult.longitude,
    timezone: primaryResult.timezone || 'auto'
  };
}

/**
 * Stage 2: Meteorological Data Query
 * Queries Open-Meteo REST API using latitude and longitude coordinates.
 * 
 * @param {number} latitude - Decimal geographic latitude
 * @param {number} longitude - Decimal geographic longitude
 * @param {string} timezone - Target timezone (e.g. 'auto' or 'Asia/Kolkata')
 * @returns {Promise<Object>} Comprehensive parsed weather telemetry
 */
async function fetchWeatherData(latitude, longitude, timezone = 'auto') {
  const url = `${APP_CONFIG.FORECAST_API_BASE}?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,surface_pressure&daily=temperature_2m_max,temperature_2m_min&timezone=${encodeURIComponent(timezone)}`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Meteorological forecast server returned status ${response.status}.`);
  }

  const raw = await response.json();

  if (!raw.current) {
    throw new Error('Incomplete meteorological telemetry returned by server.');
  }

  // Parse and extract exact project metrics
  return {
    temperature: Math.round(raw.current.temperature_2m),
    apparentTemperature: Math.round(raw.current.apparent_temperature),
    humidity: Math.round(raw.current.relative_humidity_2m),
    windSpeed: Math.round(raw.current.wind_speed_10m),
    precipitation: (raw.current.precipitation !== undefined) ? raw.current.precipitation.toFixed(1) : '0.0',
    pressure: Math.round(raw.current.surface_pressure),
    isDay: raw.current.is_day,
    weatherCode: raw.current.weather_code,
    tempMax: (raw.daily && raw.daily.temperature_2m_max) ? Math.round(raw.daily.temperature_2m_max[0]) : Math.round(raw.current.temperature_2m + 3),
    tempMin: (raw.daily && raw.daily.temperature_2m_min) ? Math.round(raw.daily.temperature_2m_min[0]) : Math.round(raw.current.temperature_2m - 4),
    timezone: raw.timezone || timezone,
    timestamp: new Date()
  };
}

/**
 * Optional OpenWeatherMap 2.5 API Adapter
 * Provided to satisfy capstone report compatibility checks for multi-provider benchmarking.
 */
async function fetchOpenWeatherMapData(city, apiKey) {
  const url = `${APP_CONFIG.OWM_API_BASE}?q=${encodeURIComponent(city)}&units=metric&appid=${apiKey}`;
  const response = await fetch(url);
  
  if (!response.ok) {
    if (response.status === 401) throw new Error('Invalid OpenWeatherMap API Key.');
    if (response.status === 404) throw new Error(`City "${city}" not found on OpenWeatherMap.`);
    throw new Error(`OpenWeatherMap error code: ${response.status}`);
  }

  const data = await response.json();
  const now = Math.floor(Date.now() / 1000);
  const isDay = (data.sys.sunrise && data.sys.sunset) ? (now >= data.sys.sunrise && now < data.sys.sunset ? 1 : 0) : 1;

  // Approximate WMO code mapping from OWM icon
  let wmoCode = 0;
  const mainCond = data.weather[0].main.toLowerCase();
  if (mainCond.includes('cloud')) wmoCode = 2;
  else if (mainCond.includes('rain')) wmoCode = 61;
  else if (mainCond.includes('thunder')) wmoCode = 95;
  else if (mainCond.includes('snow')) wmoCode = 71;
  else if (mainCond.includes('fog') || mainCond.includes('mist')) wmoCode = 45;

  return {
    location: {
      name: data.name,
      country: data.sys.country || '',
      latitude: data.coord.lat,
      longitude: data.coord.lon,
      timezone: 'auto'
    },
    weather: {
      temperature: Math.round(data.main.temp),
      apparentTemperature: Math.round(data.main.feels_like),
      humidity: data.main.humidity,
      windSpeed: Math.round((data.wind.speed || 0) * 3.6), // m/s to km/h
      precipitation: (data.rain && data.rain['1h']) ? data.rain['1h'].toFixed(1) : '0.0',
      pressure: data.main.pressure,
      isDay: isDay,
      weatherCode: wmoCode,
      tempMax: Math.round(data.main.temp_max),
      tempMin: Math.round(data.main.temp_min),
      timezone: 'UTC',
      timestamp: new Date()
    }
  };
}

/* --------------------------------------------------------------------------
   5. Search Controller & UI Coordinators
   -------------------------------------------------------------------------- */

/**
 * Primary Search Handler: validates input, triggers stage 1 & 2 asynchronous fetches,
 * manages loading indicators, handles defensive edge cases, and invokes UI rendering.
 * 
 * @param {string} rawCity - Target city name query
 */
async function handleSearch(rawCity) {
  const city = (rawCity || DOM.cityInput.value || '').trim();

  // Edge Case A: Empty Input Validation
  if (!city) {
    showInputValidationError();
    showError('Please enter a city name to search.');
    return;
  }

  // Edge Case B: Offline / Network Detection
  if (!navigator.onLine) {
    showError('No internet connection. Please verify network access.');
    return;
  }

  // Reset UI feedback states
  clearError();
  showLoading(true);
  updateActiveChip(city);

  try {
    let locationData;
    let weatherData;

    // Check selected provider
    if (appState.provider === 'openweathermap' && appState.owmApiKey) {
      const owmResult = await fetchOpenWeatherMapData(city, appState.owmApiKey);
      locationData = owmResult.location;
      weatherData = owmResult.weather;
    } else {
      // Standard 2-Stage Open-Meteo Pipeline (Listing 4.3)
      locationData = await fetchCoordinates(city);
      weatherData = await fetchWeatherData(locationData.latitude, locationData.longitude, locationData.timezone);
    }

    // Persist to Reactive State
    appState.currentCity = locationData.name;
    appState.currentCountry = locationData.country;
    appState.coordinates = { latitude: locationData.latitude, longitude: locationData.longitude };
    appState.timezone = locationData.timezone;
    appState.weatherData = weatherData;

    // Store in localStorage if user opted-in
    if (appState.cacheEnabled) {
      localStorage.setItem(APP_CONFIG.STORAGE_KEYS.LAST_CITY, locationData.name);
    }

    // Update DOM & Dynamic Visual Themes
    updateUI(weatherData, locationData);

  } catch (err) {
    console.error('[Atmosphere Controller Error]:', err);
    showError(err.message || 'An unexpected meteorological query error occurred.');
    DOM.weatherCard.style.display = 'none';
  } finally {
    showLoading(false);
  }
}

/**
 * Updates DOM representations, applies dynamic background gradients and card glow,
 * parses local timestamps with timezone offsets, and binds reactive units.
 * 
 * @param {Object} weather - Meteorological data payload
 * @param {Object} location - Geocoded location payload
 */
function updateUI(weather, location) {
  // 1. Resolve Weather Mapping and Visual Theme
  const weatherMeta = getWeatherDescription(weather.weatherCode, weather.isDay);

  // Apply Dynamic Theme to Root Body
  document.body.setAttribute('data-theme', weatherMeta.theme);

  // 2. Location & Date Header
  DOM.cityName.textContent = location.name;
  DOM.countryBadge.textContent = location.country;
  DOM.localTime.textContent = formatLocalizedDateTime(weather.timestamp, weather.timezone);

  // Day/Night Pill
  if (weather.isDay) {
    DOM.dayNightBadge.className = 'day-night-badge day';
    DOM.dayNightBadge.innerHTML = `<span class="dn-icon">☀️</span><span class="dn-text">Daytime</span>`;
  } else {
    DOM.dayNightBadge.className = 'day-night-badge night';
    DOM.dayNightBadge.innerHTML = `<span class="dn-icon">🌙</span><span class="dn-text">Nighttime</span>`;
  }

  // 3. Hero Temperature & Condition
  renderTemperatures();
  DOM.weatherIconContainer.innerHTML = weatherMeta.iconSvg;
  DOM.weatherCondition.textContent = weatherMeta.description;
  DOM.weatherWmo.textContent = `WMO Code: ${weather.weatherCode} (${weatherMeta.description})`;

  // 4. Listing 4.3 4-Metric Grid
  DOM.humidity.textContent = `${weather.humidity}%`;
  DOM.humidityHint.textContent = getHumidityDescription(weather.humidity);

  DOM.windSpeed.textContent = `${weather.windSpeed} km/h`;
  DOM.windHint.textContent = getWindSpeedDescription(weather.windSpeed);

  DOM.pressure.textContent = `${weather.pressure} hPa`;
  DOM.pressureHint.textContent = weather.pressure >= 1013 ? 'High pressure system' : 'Low pressure system';

  DOM.precipitation.textContent = `${weather.precipitation} mm`;
  DOM.precipHint.textContent = parseFloat(weather.precipitation) > 0 ? 'Active precipitation' : 'Zero surface moisture';

  // Geographic Coordinates Format
  const latFormatted = `${Math.abs(location.latitude).toFixed(2)}° ${location.latitude >= 0 ? 'N' : 'S'}`;
  const lonFormatted = `${Math.abs(location.longitude).toFixed(2)}° ${location.longitude >= 0 ? 'E' : 'W'}`;
  DOM.geoCoords.textContent = `${latFormatted}, ${lonFormatted}`;
  DOM.timezoneHint.textContent = weather.timezone;

  // Sync Timestamp
  const now = new Date();
  DOM.lastUpdated.textContent = `Last telemetry sync: ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

  // Display the Card
  DOM.weatherCard.style.display = 'flex';
}

/**
 * Formats temperatures in °C or °F based on current user preference
 */
function renderTemperatures() {
  if (!appState.weatherData) return;

  const { temperature, apparentTemperature, tempMax, tempMin } = appState.weatherData;
  const isCelsius = appState.unit === 'C';

  const convert = (tempC) => isCelsius ? tempC : Math.round((tempC * 9/5) + 32);
  const unitSymbol = isCelsius ? '°C' : '°F';

  DOM.temperature.textContent = convert(temperature);
  DOM.tempUnit.textContent = unitSymbol;
  DOM.feelsLike.textContent = `${convert(apparentTemperature)}${unitSymbol}`;
  DOM.feelsHint.textContent = getFeelsLikeDescription(apparentTemperature, temperature);
  DOM.tempMax.textContent = `${convert(tempMax)}${unitSymbol}`;
  DOM.tempMin.textContent = `${convert(tempMin)}${unitSymbol}`;
}

/* --------------------------------------------------------------------------
   6. GPS Geolocation Telemetry
   -------------------------------------------------------------------------- */

/**
 * Queries device hardware GPS via navigator.geolocation and coordinates directly with Open-Meteo
 */
function handleCurrentLocation() {
  if (!navigator.geolocation) {
    showError('Geolocation is not supported by your current browser.');
    return;
  }

  clearError();
  showLoading(true);

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      try {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;

        // Perform reverse geocoding via free Open-Meteo or BigDataCloud
        let cityName = 'Current Location';
        let countryCode = 'GPS';

        try {
          const revRes = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`);
          if (revRes.ok) {
            const revData = await revRes.json();
            cityName = revData.city || revData.locality || revData.principalSubdivision || 'Current Location';
            countryCode = revData.countryCode || 'GPS';
          }
        } catch (revErr) {
          console.warn('Reverse geocode fallback activated:', revErr);
        }

        const weatherData = await fetchWeatherData(lat, lon, 'auto');

        const locationData = {
          name: cityName,
          country: countryCode,
          latitude: lat,
          longitude: lon,
          timezone: weatherData.timezone
        };

        appState.currentCity = cityName;
        appState.currentCountry = countryCode;
        appState.coordinates = { latitude: lat, longitude: lon };
        appState.weatherData = weatherData;

        DOM.cityInput.value = cityName;
        updateUI(weatherData, locationData);
      } catch (err) {
        showError('Unable to retrieve weather for your coordinates.');
      } finally {
        showLoading(false);
      }
    },
    (geoError) => {
      showLoading(false);
      let msg = 'Geolocation permission denied.';
      if (geoError.code === geoError.POSITION_UNAVAILABLE) msg = 'Location coordinates unavailable.';
      if (geoError.code === geoError.TIMEOUT) msg = 'Location request timed out.';
      showError(msg);
    },
    { timeout: 10000, enableHighAccuracy: true }
  );
}

/* --------------------------------------------------------------------------
   7. Helper Formatters & Descriptive Annotations
   -------------------------------------------------------------------------- */

/**
 * Localized date formatter taking into account the city's specific target timezone
 */
function formatLocalizedDateTime(dateObj, timezone = 'auto') {
  try {
    const options = {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: timezone === 'auto' ? undefined : timezone
    };
    return new Intl.DateTimeFormat('en-US', options).format(dateObj);
  } catch (e) {
    return dateObj.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
  }
}

function getHumidityDescription(h) {
  if (h < 30) return 'Dry air';
  if (h <= 60) return 'Optimal comfort';
  if (h <= 80) return 'Humid atmosphere';
  return 'Very humid';
}

function getWindSpeedDescription(speed) {
  if (speed < 5) return 'Calm breeze';
  if (speed < 20) return 'Moderate wind';
  if (speed < 40) return 'Strong wind';
  return 'Gale warning';
}

function getFeelsLikeDescription(feels, actual) {
  const diff = feels - actual;
  if (Math.abs(diff) <= 1) return 'Identical to actual';
  if (diff > 1) return 'Warmer due to humidity';
  return 'Cooler due to wind chill';
}

/* --------------------------------------------------------------------------
   8. Defensive State Handlers & DOM Helpers
   -------------------------------------------------------------------------- */

function showLoading(isLoading) {
  appState.isLoading = isLoading;
  if (isLoading) {
    DOM.loadingState.style.display = 'flex';
    DOM.weatherCard.style.display = 'none';
  } else {
    DOM.loadingState.style.display = 'none';
  }
}

function showError(message) {
  DOM.errorMessage.textContent = message;
  DOM.errorBanner.style.display = 'flex';
}

function clearError() {
  DOM.errorBanner.style.display = 'none';
  DOM.errorMessage.textContent = '';
}

function showInputValidationError() {
  DOM.cityInput.classList.remove('shake');
  void DOM.cityInput.offsetWidth; // Force CSS reflow
  DOM.cityInput.classList.add('shake');
  DOM.cityInput.focus();
}

function updateActiveChip(activeCityName) {
  DOM.chipButtons.forEach((chip) => {
    if (chip.getAttribute('data-city').toLowerCase() === activeCityName.toLowerCase()) {
      chip.classList.add('active');
    } else {
      chip.classList.remove('active');
    }
  });
}

function toggleUnit() {
  appState.unit = appState.unit === 'C' ? 'F' : 'C';
  localStorage.setItem(APP_CONFIG.STORAGE_KEYS.UNIT, appState.unit);

  DOM.unitCIndicator.classList.toggle('active', appState.unit === 'C');
  DOM.unitFIndicator.classList.toggle('active', appState.unit === 'F');

  renderTemperatures();
}

/* --------------------------------------------------------------------------
   9. Event Listeners & Lifecycle Setup
   -------------------------------------------------------------------------- */

function initializeEventListeners() {
  // Form submission (Search button or Enter key)
  DOM.searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handleSearch(DOM.cityInput.value);
  });

  // Clear search input button visibility
  DOM.cityInput.addEventListener('input', () => {
    DOM.clearSearchBtn.style.display = DOM.cityInput.value.length > 0 ? 'block' : 'none';
  });

  DOM.clearSearchBtn.addEventListener('click', () => {
    DOM.cityInput.value = '';
    DOM.clearSearchBtn.style.display = 'none';
    DOM.cityInput.focus();
  });

  // Quick City Chips
  DOM.chipButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const selectedCity = button.getAttribute('data-city');
      DOM.cityInput.value = selectedCity;
      DOM.clearSearchBtn.style.display = 'block';
      handleSearch(selectedCity);
    });
  });

  // Geolocation trigger
  DOM.geoBtn.addEventListener('click', handleCurrentLocation);

  // Dismiss Error banner
  DOM.closeErrorBtn.addEventListener('click', clearError);

  // Unit toggle (°C / °F)
  DOM.unitToggleBtn.addEventListener('click', toggleUnit);

  // Refresh current city
  DOM.refreshBtn.addEventListener('click', () => {
    if (appState.currentCity) {
      DOM.refreshBtn.classList.add('rotating');
      handleSearch(appState.currentCity).finally(() => {
        setTimeout(() => DOM.refreshBtn.classList.remove('rotating'), 600);
      });
    }
  });

  // Settings Modal Controls
  DOM.settingsBtn.addEventListener('click', () => {
    DOM.providerSelect.value = appState.provider;
    DOM.owmApiKeyInput.value = appState.owmApiKey;
    DOM.cacheToggle.checked = appState.cacheEnabled;
    DOM.owmKeyGroup.style.display = appState.provider === 'openweathermap' ? 'flex' : 'none';
    DOM.settingsModal.style.display = 'flex';
  });

  DOM.closeModalBtn.addEventListener('click', () => {
    DOM.settingsModal.style.display = 'none';
  });

  DOM.providerSelect.addEventListener('change', (e) => {
    DOM.owmKeyGroup.style.display = e.target.value === 'openweathermap' ? 'flex' : 'none';
  });

  DOM.saveSettingsBtn.addEventListener('click', () => {
    appState.provider = DOM.providerSelect.value;
    appState.owmApiKey = DOM.owmApiKeyInput.value.trim();
    appState.cacheEnabled = DOM.cacheToggle.checked;

    localStorage.setItem(APP_CONFIG.STORAGE_KEYS.PROVIDER, appState.provider);
    localStorage.setItem(APP_CONFIG.STORAGE_KEYS.OWM_KEY, appState.owmApiKey);
    localStorage.setItem(APP_CONFIG.STORAGE_KEYS.CACHE_ENABLED, String(appState.cacheEnabled));

    DOM.settingsModal.style.display = 'none';

    // Reload active city with new settings
    if (appState.currentCity) {
      handleSearch(appState.currentCity);
    }
  });

  // Close modal when clicking on backdrop
  DOM.settingsModal.addEventListener('click', (e) => {
    if (e.target === DOM.settingsModal) {
      DOM.settingsModal.style.display = 'none';
    }
  });

  // Keyboard navigation: Escape key closes modal / dismisses error
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      DOM.settingsModal.style.display = 'none';
      clearError();
    }
  });
}

/**
 * SPA Entry Point
 * Initializes state, bindings, and fetches initial default city telemetry.
 */
document.addEventListener('DOMContentLoaded', () => {
  initializeEventListeners();

  // Initialize temperature unit switch indicator
  DOM.unitCIndicator.classList.toggle('active', appState.unit === 'C');
  DOM.unitFIndicator.classList.toggle('active', appState.unit === 'F');

  // Determine starting city (from localStorage cache if enabled, or default 'Coimbatore')
  let startingCity = APP_CONFIG.DEFAULT_CITY;
  if (appState.cacheEnabled) {
    const cachedCity = localStorage.getItem(APP_CONFIG.STORAGE_KEYS.LAST_CITY);
    if (cachedCity) startingCity = cachedCity;
  }

  DOM.cityInput.value = startingCity;
  DOM.clearSearchBtn.style.display = 'block';

  // Trigger initial telemetry sync
  handleSearch(startingCity);
});
