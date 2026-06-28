# JSON Formatter DevKit

An all-in-one JSON Formatter, Viewer, and HTTP Header Injector Chrome extension designed specifically for web developers and API engineers. 

## Features

- **JSON Formatter & Viewer**: Instantly beautifies raw JSON responses with color coding, collapsible nodes, and a text search.
- **Custom HTTP Header Injector**: Define rules to dynamically inject or modify HTTP request headers (like `Authorization`, `API-Key`, or custom headers) for specific URL patterns.
- **Network Timing & Inspector**: View HTTP status codes, request/response headers, and response duration directly from the popup UI.
- **Client-Side & Private**: All processes run locally in your browser. No analytics, tracking, or external server calls are made.

## Directory Structure

```text
├── manifest.json          # Extension configuration and permissions
├── background/            # Service worker for webRequest/declarativeNetRequest monitoring
│   └── background.js
├── content/               # Content scripts for JSON rendering and DOM parsing
│   ├── content.css
│   ├── content.js
│   └── json-viewer.js
├── popup/                 # Extension popup interface (Header settings, timings)
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
├── icons/                 # Extension icons (16x16, 48x48, 128x128)
└── images/                # Screenshots and promotional graphics
```

## How to Install (For Developers)

1. Clone or download this repository.
2. Open Google Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** (Paketlenmemiş öğe yükle) and select the root directory of this project (which contains the `manifest.json` file).
5. Open any webpage returning JSON, or use the popup to configure custom HTTP headers.

## Privacy Policy

Please refer to the [PRIVACY_POLICY.md](PRIVACY_POLICY.md) file for more information regarding data usage and Chrome extension permissions.

## License

This project is open-source and free to use.
