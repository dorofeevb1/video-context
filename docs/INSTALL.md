# Install

Three install paths: Chrome Web Store, Firefox AMO, and unpacked from source.

## Chrome Web Store

1. Open the listing (link added once the extension is published).
2. Click **Add to Chrome**, confirm in the popup.
3. Pin the icon: puzzle-piece menu in the toolbar → pin icon.

Updates ship automatically via the Web Store.

## Firefox AMO

> Note: this extension targets Chromium browsers. A Firefox build is not
> shipped at v1.0. The transcript extension in the same project ships for
> Firefox; this one currently does not.

## Unpacked install for developers

Use this when you want to run from source, hack on the code, or test a
pre-release build.

### Requirements

- Node.js 20 or newer
- npm 10 or newer
- A Chromium-based browser (Chrome, Chromium, Edge, Brave, Arc)

### Build and load

```bash
git clone <repo-url>
cd video-context-extension
make install        # npm ci inside extension/
make build          # vite build → extension/dist/
```

Then in the browser:

1. Open `chrome://extensions`.
2. Toggle **Developer mode** (top right).
3. Click **Load unpacked**.
4. Pick the `extension/dist/` directory.

Reload after every rebuild via the circular arrow on the extension card, or
keep `make dev` running and Chrome will refresh on file changes.

### First-time setup

Open the extension's **Options** page (right-click the icon → Options) to:

- Pick search language (ru/en/auto).
- Toggle providers (Wikipedia and DuckDuckGo are on by default).
- Paste an OpenAI key if you want LLM-grade topic detection.
- Paste a Google Programmable Search key + CX or a SerpAPI key for full-web
  results.

API keys live in `chrome.storage.sync`. If you have Chrome sync turned on,
they roam across your signed-in devices. See
[PRIVACY_POLICY.md](PRIVACY_POLICY.md).

## Uninstall

`chrome://extensions` → find the card → **Remove**. This wipes all stored
settings, cache, and history.
