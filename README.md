# Stride

**Stride** is an open-source, privacy-first Chrome Extension (Manifest V3) inspired by [Momentum Dash](https://momentumdash.com/). It transforms every new tab into a calm, glassmorphic workspace for deep focus, ambient soundscapes, live local weather, calendar events, world clocks, and daily productivity.

---

## Privacy First — Zero Servers, Zero Tracking

**Stride does not have a backend server and never collects, transmits, or sells your personal information.**

- **100% Local Storage**: Your name, daily focus goal, todos, scratchpad notes, custom mantras, world clocks, streaks, settings, and uploaded wallpapers stay strictly inside your browser (`chrome.storage.local` and `IndexedDB`).
- **No Analytics or Telemetry**: No tracking scripts, no cookies, no user accounts, and no third-party data collection.
- **Direct Client-Side Requests Only**: When you use optional online features, your browser calls the public endpoint directly:
  - **Weather & Region**: [Open-Meteo](https://open-meteo.com/) and `get.geojs.io` (optional GPS reverse-geocoding only when you click the locate button).
  - **Calendar**: Your own private `.ics` / iCal URL is fetched directly from your calendar provider (Google Calendar, iCloud, or Outlook) and cached locally.
  - **Media**: Curated royalty-free photography and optional audio streams load directly from their original hosts.
- **JSON Backup Control**: Export or restore your entire workspace locally whenever you want.

---

## Features

- **Region-Aware Dashboard & Multiple World Clocks**
  - Live `12h / 24h` clock displaying your actual local region and timezone automatically.
  - Add multiple **World Clocks** by searching any IANA timezone (with custom labels, `+1d` / `-1d` day offsets, and UTC offsets).
  - Personalized greeting and **Daily Main Focus** prompt with automatic midnight rollover.
- **Focus Mode & Distracting-Website Shield**
  - Pomodoro (`25 / 5 / 15m`), Deep Work (`50 / 10m`), and Custom countdown timers synced across tabs via `chrome.alarms`.
  - **Zen UI Mode**: Automatically fades peripheral widgets while a focus session is running.
  - **Website Shield (`declarativeNetRequest`)**: Redirects distracting domains (`youtube.com`, `x.com`, `reddit.com`, plus your own custom list) to a calm focus guard screen with an intentional 3-second hold-to-unlock 5-minute break pass.
- **Cross-Tab Royalty-Free Music & Ambient Soundscape Studio**
  - Uses Chrome's `chrome.offscreen` API so audio keeps playing seamlessly when you switch tabs or close the New Tab page.
  - Built-in offline generative Web Audio synths (*Midnight Study Rhodes*, *Horizon Drift Pad*, *Morning Glass Arpeggio*, *432Hz Subterranean Drone*), Wikimedia Commons CC0 / Public Domain classical piano (*Satie*, *Debussy*, *Bach*), ambient radio streams, and custom stream URLs.
  - **9-Channel Simultaneous Ambient Mixer**: *Soft Rain, Forest Wind, Ocean Surf, Warm Hearth, Cozy Cafe, Brown Noise, Pink Noise, White Noise, and Alpha 10Hz Wave* + one-click saved sound presets.
- **Royalty-Free Wallpaper Studio**
  - Curated HD photography across 6 moods with photographer attribution, favorites, pinning, dim/blur controls, IndexedDB blob pre-caching (zero white flash), local image uploads, and optional live Unsplash / Pexels API search.
- **Live Local Weather & 5-Day Forecast**
  - Automatically detects your region (no hardcoded city) and infers `°C / °F` and `km/h / mph`.
  - Expandable popover with feels-like temp, humidity, wind speed, UV index, 12-hour forecast strip, 5-day forecast, GPS auto-locate, and worldwide city search.
- **Calendar Events Widget (Zero OAuth)**
  - Connects directly to Google Calendar, iCloud, or Outlook via your private `.ics` / iCal link (no Google Cloud setup required).
  - Displays live countdowns (*"In 18m"*, *"Live now"*), **Later Today** and **Upcoming** groups, and one-click **Join** buttons for Google Meet, Zoom, Teams, and Webex links.
- **Toolbar Companion Popup**
  - Control Focus Mode (`15m / 25m / 50m` presets), scrub ambient soundscapes with a 6-tile tactile grid, manage Today's tasks, or block the current website with one click from any tab.
- **Productivity Extras**
  - Multi-list **Todo Drawer** with priorities, *"Promote to Main Focus"*, and *"Start Focus Timer"* actions.
  - **Quick Links Dock**, **Auto-Saving Multi-Note Scratchpad** (Markdown `.md` export), **Daily Quotes & Personal Mantras**, and **Focus Streak & 7-Day Activity Chart**.

---

## How to Use

### 1. Clone & Build

Make sure you have **Node.js 18+** installed:

```bash
git clone https://github.com/<your-username>/stride-chrome-extension.git
cd stride-chrome-extension
npm install
npm run build
```

This generates the production Manifest V3 extension inside the `dist/` folder.

### 2. Load Stride into Chrome (or Brave / Edge)

1. Open `chrome://extensions` in your browser.
2. Enable **Developer mode** using the toggle in the top-right corner.
3. Click **Load unpacked**.
4. Select the built `dist/` folder inside this project.
5. Open a **New Tab** (`Cmd+T` / `Ctrl+T`) and click **Keep it** if Chrome asks to confirm the New Tab override.

### 3. Quick Setup Guide

- **First Run**: Enter your first name, confirm `°C` / `°F` and `12-hour` / `24-hour` format, choose a daily focus target, and click **Enter Stride**.
- **Weather**: Automatically detects your region on first load. Click the top-right weather pill to search another city, switch `°C` / `°F`, or use GPS detection.
- **Multiple World Clocks**: Click **`+ Add clock`** below the greeting to search and pin clocks for any timezone (or manage them in **Settings → General & Layout**).
- **Calendar Widget** *(optional)*:
  1. Click the **Calendar** pill in the top-right bar.
  2. In **Google Calendar**: open **Settings** → select your calendar → **Integrate calendar** → copy **Secret address in iCal format**.
  3. Paste the `.ics` (or `webcal://`) link into Stride and click **Connect**.
- **Focus Mode & Website Blocker**:
  - Switch to **Focus Mode** (top-center) or open the **Stride toolbar icon**.
  - Choose `15m`, `25m`, `50m`, or custom duration and click **Start**.
  - Click **Shield** to enable/disable or add distracting domains to block during active focus blocks.
- **Focus Music & Ambient Sound**:
  - Click the **Focus Sound** pill (top-left) on the New Tab page, or open the **Stride toolbar icon**.
  - Play royalty-free music, click ambient tiles to toggle them on, drag across any bar to adjust volume, or save custom presets. Audio keeps playing across tabs.
- **Updating After Changes**: Run `npm run build` again, then click the **↻ Reload** icon on Stride in `chrome://extensions`.

---

## Development Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Watch-rebuild `dist/` automatically during development |
| `npm run build` | Type-check (`tsc --noEmit`) and build production bundle to `dist/` |
| `npm run typecheck` | Run strict TypeScript checking across all extension contexts |
| `npm test` | Run Vitest unit tests (timer logic, streaks, blocker rules, weather, timezones, `.ics` parsing) |

---

## Project Structure

```text
├── public/
│   ├── manifest.json            # Chrome Extension Manifest V3
│   └── icons/                   # Extension icons (16, 32, 48, 128px)
├── src/
│   ├── background/              # Service worker, focus timer alarms, DNR blocker, offscreen controller
│   ├── offscreen/               # Persistent cross-tab Web Audio synth & music stream engine
│   ├── newtab/                  # Main dashboard, widgets, weather, calendar & wallpaper services
│   ├── popup/                   # Toolbar companion popup
│   ├── blocked/                 # Calm distracting-site focus guard screen
│   ├── shared/                  # Types, defaults, chrome.storage/IndexedDB helpers, timezones & curated data
│   └── __tests__/               # Vitest unit tests
├── newtab.html
├── popup.html
├── offscreen.html
├── blocked.html
└── vite.config.ts               # Multi-entry MV3 Vite build config
```

---

## Credits & Royalty-Free Resources

- **Weather & Geocoding**: [Open-Meteo API](https://open-meteo.com/) & GeoJS
- **Wallpapers**: Curated Unsplash License photography with photographer attribution shown in the dashboard
- **Audio**: Built-in Web Audio API procedural soundscapes & generative synths + Wikimedia Commons Public Domain / Creative Commons recordings (Erik Satie, Claude Debussy, Kimiko Ishizaka *Open Goldberg Variations* CC0)
- **Icons**: [Lucide Icons](https://lucide.dev/)

---

## Contributing & License

Contributions, bug reports, and pull requests are welcome!

- Remember to replace `<your-username>` in the clone command above with your GitHub username.
- Add a `LICENSE` file (e.g., **MIT License**) before publishing publicly on GitHub.
