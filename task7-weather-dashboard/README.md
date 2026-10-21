# Task 7 — Real-Time Weather Dashboard

A dashboard that fetches live weather for several cities at once, lets you
search for any other city, and shows a five day forecast for whichever one is
selected. Plain HTML, CSS and JavaScript, built for the Elevvo Front-End Web
Development internship.

## Screenshots

![Desktop](screenshots/desktop.png)

![Mobile](screenshots/mobile.png)

## Which API, and why

The task suggests OpenWeatherMap. This uses **Open-Meteo** instead, for two
reasons:

- their sign-up page would not load from here, and
- Open-Meteo needs no API key at all, which keeps a key out of client-side
  JavaScript, where anyone can read it.

Everything the task asks for is still there: live data, five day forecasts,
search, loading and error states.

## How the data flows

The weather endpoint only understands coordinates, so every city takes two
requests:

| Step | Endpoint | In | Out |
| --- | --- | --- | --- |
| 1 | `geocoding-api.open-meteo.com/v1/search` | a city name | latitude, longitude, country |
| 2 | `api.open-meteo.com/v1/forecast` | those coordinates | current conditions + five days |

The four cities the page opens with are not loaded one after another. All four
pairs of requests go out together and the page waits for the slowest:

```js
const results = await Promise.all(DEFAULT_CITIES.map(loadCity));
```

Four cities one at a time took about four times as long for no reason.

## One failure does not take the page down

`loadCity` catches its own errors and returns `null`, so a city that cannot be
reached is simply dropped:

```js
const loaded = results.filter(Boolean);
```

If London fails, the other three still appear. The error banner is only used
when *nothing* loaded, or when a searched city does not exist.

## Weather codes

Open-Meteo reports conditions as WMO numbers, not words. A lookup object turns
the codes into a label and an icon:

```js
const CONDITIONS = {
    0: ["Clear", "☀️"],
    3: ["Overcast", "☁️"],
    63: ["Rain", "🌧️"],
    // ...
};
```

Anything unrecognised falls back to `["Unknown", "❓"]` rather than showing a
bare number.

## The forecast comes back sideways

The daily forecast is not an array of days. It is several parallel arrays, one
per field:

```json
"daily": {
  "time":              ["2026-10-21", "2026-10-22", ...],
  "weather_code":      [3, 3, 3, 2, 45],
  "temperature_2m_max": [25.9, 25.7, 26.6, 26.1, 25.8],
  "temperature_2m_min": [21.1, 20.7, 20.7, 20.9, 16.7]
}
```

So one index reads across all of them:

```js
daily.time.forEach((date, index) => {
    describe(daily.weather_code[index]);
    daily.temperature_2m_max[index];
});
```

## Details worth pointing at

- The array of loaded cities is the single source of truth. Nothing edits a
  card in place — `renderAll()` clears the grid and draws it again from the
  array, so what is on screen always matches it
- Searching a city already on the page moves it to the front instead of adding
  a second copy, because the list is rebuilt without the old entry first
- The search form calls `event.preventDefault()`, otherwise the browser
  reloads the page and the script starts over
- Cards are reachable by keyboard: each one takes `tabIndex` and responds to
  Enter and Space, not only to a click
- The city grid is `repeat(auto-fit, minmax(190px, 1fr))`, so the number of
  columns follows the screen with no media query for it at all

## Bonus — the user's own location

On load the page asks the browser for coordinates and, if the visitor allows
it, adds a "Your location" card at the front and selects it. If permission is
refused, or the device has no location, the dashboard simply carries on
without it.

## Built with

- HTML5 — semantic `header`, `main`, `section`, `article`, `footer`
- CSS3 — custom properties, Grid, Flexbox, one media query
- JavaScript — `fetch`, `async`/`await`, `Promise.all`, no libraries
- [Open-Meteo](https://open-meteo.com/) for the weather data

## Running it

Open `index.html` in a browser. There is nothing to install or build, and no
API key to configure.
