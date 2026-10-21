const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";

const citiesEl = document.getElementById("cities");
const loadingEl = document.getElementById("loading");
const errorEl = document.getElementById("error");
const searchForm = document.getElementById("searchForm");
const searchInput = document.getElementById("searchInput");
const forecastEl = document.getElementById("forecast");
const forecastTitleEl = document.getElementById("forecastTitle");
const forecastDaysEl = document.getElementById("forecastDays");

// The cities the dashboard opens with.
const DEFAULT_CITIES = ["Alexandria", "Cairo", "London", "Tokyo"];

// Every city currently on screen, newest first, and which one the forecast
// below the cards belongs to.
let loaded = [];
let selectedId = null;

// Open-Meteo reports the weather as a WMO code. This turns the codes we are
// likely to see into something a person can read.
const CONDITIONS = {
    0: ["Clear", "☀️"],
    1: ["Mainly clear", "🌤️"],
    2: ["Partly cloudy", "⛅"],
    3: ["Overcast", "☁️"],
    45: ["Fog", "🌫️"],
    48: ["Fog", "🌫️"],
    51: ["Light drizzle", "🌦️"],
    53: ["Drizzle", "🌦️"],
    55: ["Heavy drizzle", "🌦️"],
    56: ["Freezing drizzle", "🌧️"],
    57: ["Freezing drizzle", "🌧️"],
    61: ["Light rain", "🌧️"],
    63: ["Rain", "🌧️"],
    65: ["Heavy rain", "🌧️"],
    66: ["Freezing rain", "🌧️"],
    67: ["Freezing rain", "🌧️"],
    71: ["Light snow", "🌨️"],
    73: ["Snow", "🌨️"],
    75: ["Heavy snow", "🌨️"],
    77: ["Snow grains", "🌨️"],
    80: ["Showers", "🌦️"],
    81: ["Showers", "🌦️"],
    82: ["Heavy showers", "🌧️"],
    85: ["Snow showers", "🌨️"],
    86: ["Snow showers", "🌨️"],
    95: ["Thunderstorm", "⛈️"],
    96: ["Thunderstorm", "⛈️"],
    99: ["Thunderstorm", "⛈️"]
};

function describe(code) {
    return CONDITIONS[code] || ["Unknown", "❓"];
}

// Turns a city name into coordinates. The weather endpoint only takes a
// latitude and a longitude, so every search goes through here first.
async function findCity(name) {
    const response = await fetch(`${GEO_URL}?name=${encodeURIComponent(name)}&count=1`);
    const data = await response.json();
    // A city that does not exist comes back with no results key at all.
    return data.results ? data.results[0] : null;
}

// Current conditions plus the next five days for one set of coordinates.
async function getWeather(latitude, longitude) {
    const response = await fetch(
        `${WEATHER_URL}?latitude=${latitude}&longitude=${longitude}` +
        `&current=temperature_2m,weather_code` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min` +
        `&timezone=auto&forecast_days=5`
    );
    if (!response.ok) throw new Error(`Weather request failed: ${response.status}`);
    return response.json();
}

// One city from name to weather. Returns null if anything went wrong, so one
// bad city cannot stop the others from loading.
async function loadCity(name) {
    try {
        const city = await findCity(name);
        if (!city) return null;
        const weather = await getWeather(city.latitude, city.longitude);
        return { city, weather };
    } catch (error) {
        console.error(`Could not load ${name}`, error);
        return null;
    }
}

function showLoading(isLoading) {
    loadingEl.hidden = !isLoading;
}

function showError(message) {
    errorEl.textContent = message;
    errorEl.hidden = !message;
}

// Builds one card. Clicking it moves the forecast below onto that city.
function buildCard(item) {
    const [label, icon] = describe(item.weather.current.weather_code);

    const card = document.createElement("article");
    card.className = "city-card";
    if (item.city.id === selectedId) card.classList.add("is-selected");
    card.tabIndex = 0;
    card.innerHTML = `
        <p class="city-name">${item.city.name}</p>
        <p class="city-country">${item.city.country}</p>
        <p class="city-icon">${icon}</p>
        <p class="city-temp">${Math.round(item.weather.current.temperature_2m)}°</p>
        <p class="city-condition">${label}</p>
    `;

    card.addEventListener("click", () => select(item.city.id));
    card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            select(item.city.id);
        }
    });

    return card;
}

// "Today" for the first day, then the short weekday name.
function dayName(isoDate, index) {
    if (index === 0) return "Today";
    return new Date(isoDate).toLocaleDateString("en-GB", { weekday: "short" });
}

// The five day forecast for whichever city is selected. Open-Meteo returns
// the days as parallel arrays, so one index reads across all of them.
function renderForecast() {
    const item = loaded.find(entry => entry.city.id === selectedId);
    if (!item) {
        forecastEl.hidden = true;
        return;
    }

    const daily = item.weather.daily;
    forecastTitleEl.textContent = `5-day forecast — ${item.city.name}`;
    forecastDaysEl.innerHTML = "";

    daily.time.forEach((date, index) => {
        const [label, icon] = describe(daily.weather_code[index]);
        const day = document.createElement("div");
        day.className = "forecast-day";
        day.innerHTML = `
            <p class="forecast-name">${dayName(date, index)}</p>
            <p class="forecast-icon" title="${label}">${icon}</p>
            <p class="forecast-temp">
                ${Math.round(daily.temperature_2m_max[index])}°
                <span class="forecast-low">${Math.round(daily.temperature_2m_min[index])}°</span>
            </p>
        `;
        forecastDaysEl.append(day);
    });

    forecastEl.hidden = false;
}

// Redraws everything from the array, so what is on screen always matches it.
function renderAll() {
    citiesEl.innerHTML = "";
    loaded.forEach(item => citiesEl.append(buildCard(item)));
    renderForecast();
}

function select(id) {
    selectedId = id;
    renderAll();
}

// Puts a city at the front of the list, replacing any copy already there.
function putFirst(result) {
    loaded = [result, ...loaded.filter(item => item.city.id !== result.city.id)];
}

searchForm.addEventListener("submit", async (event) => {
    // Stop the browser reloading the page, which is what a form does by default.
    event.preventDefault();

    const name = searchInput.value.trim();
    if (!name) return;

    showError("");
    showLoading(true);
    const result = await loadCity(name);
    showLoading(false);

    if (!result) {
        showError(`Could not find "${name}". Check the spelling and try again.`);
        return;
    }

    putFirst(result);
    selectedId = result.city.id;
    renderAll();
    searchInput.value = "";
});

// Bonus: the weather where the user is. The browser asks permission, and if
// it is refused the dashboard simply carries on without it.
function loadCurrentLocation() {
    if (!navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
        async (position) => {
            const { latitude, longitude } = position.coords;
            try {
                const weather = await getWeather(latitude, longitude);
                const city = { id: "current", name: "Your location", country: weather.timezone };
                putFirst({ city, weather });
                selectedId = "current";
                renderAll();
            } catch (error) {
                console.error("Could not load the current location", error);
            }
        },
        (error) => console.info("Location unavailable:", error.message)
    );
}

async function start() {
    showLoading(true);
    showError("");

    // All four requests go out together rather than one after the other.
    const results = await Promise.all(DEFAULT_CITIES.map(loadCity));

    showLoading(false);
    loaded = results.filter(Boolean);

    if (loaded.length === 0) {
        showError("Could not load the weather. Check your connection and try again.");
        return;
    }

    selectedId = loaded[0].city.id;
    renderAll();
    loadCurrentLocation();
}

start();
