# CC Blocker — Browser Extension

A draggable, resizable overlay that covers subtitles on any video site so you can practice listening comprehension.

Original author: Minnie Zheng

---

## Project structure

```
cc-blocker-project/
├── manifest.json      # Extension config & permissions
├── content.js         # Injected into every page — creates & controls the overlay
├── overlay.css        # Minimal base CSS (visual styles applied inline by content.js)
├── popup.html         # Toolbar popup UI
├── popup.js           # Popup logic — sends messages to content.js
├── preview.html       # Local preview page for testing the blocker UI
├── history-preview.html # Local preview page for testing history behavior
├── icon16.png         # Toolbar icon (16×16)
├── icon48.png         # Extension management icon (48×48)
├── icon128.png        # Chrome Web Store icon (128×128)
├── icon-preview.png   # Local icon preview sheet
├── scripts/
│   └── generate_icons.py # Regenerates the extension icon set
└── README.md          # This file
```

---

## How to install (Developer mode)

1. Open Chrome and go to `chrome://extensions`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked** and select this project folder
4. The CC Blocker icon appears in your toolbar
5. Pin CC Blocker from Chrome's extensions menu if you want quick access

After any code edit, go to `chrome://extensions` and click the **↺ refresh** button on the extension card.

## How to use

1. Open a normal website, such as YouTube, Netflix, Coursera, or another video page.
2. Click the CC Blocker extension icon.
3. The blocker appears near the bottom of the page.
4. Drag the blocker to cover subtitles.
5. Click the blocker once to show the toolbar.
6. Use the toolbar to change style, color, or reset position.
7. Click the top-right `x` on the blocker to temporarily hide it.
8. Double-click anywhere on the page to bring it back.

By default, clicking the extension icon starts fresh with one centered blocker. Turn on **Remember layout** in the popup only when you want CC Blocker to restore the same blockers, positions, and sizes from your last session.

Notes:

- Chrome blocks extensions on internal pages such as `chrome://extensions`, Chrome Web Store, and some browser system pages.
- For local `file://` pages, open the extension card in `chrome://extensions` and enable **Allow access to file URLs**.
- If the blocker does not appear on an already-open tab, click the extension icon once. The popup will try to inject the blocker into the current tab automatically.

---

## How the pieces connect

```
Popup (popup.html / popup.js)
    │  chrome.tabs.sendMessage({ type, ... })
    ▼
Content script (content.js)   ←→   chrome.storage.local
    │  creates / updates
    ▼
Overlay div injected into page
```

- **popup.js** sends messages: `toggle`, `reset`, `resize`, `style`, `color`
- **content.js** listens for those messages and updates the overlay live
- State (position, size, visibility, style, color) is saved to `chrome.storage.local` and restored on every page load

---

## Customisation guide

### Add a new color tint

In **content.js**, find the `TINTS` object and add an entry:

```js
const TINTS = {
  neutral: { r: 10,  g: 10,  b: 12  },
  red:     { r: 229, g: 9,   b: 20  },
  blue:    { r: 26,  g: 95,  b: 214 },
  white:   { r: 240, g: 240, b: 245 },
  green:   { r: 20,  g: 150, b: 80  },  // ← new
};
```

Then add a matching card in **popup.html** inside `.color-grid`:

```html
<div class="color-card" data-color="green">
  <div class="color-dot" style="background:#14965a;"></div>
  <div class="color-name">Green</div>
  <div class="color-sites">Spotify etc.</div>
</div>
```

### Add a new overlay style

In **content.js**, add an entry to both `PATTERNS` and `BACKDROP`:

```js
const PATTERNS = {
  ...
  stripes: (r,g,b) => `repeating-linear-gradient(90deg,rgba(${r},${g},${b},0.5)0,rgba(${r},${g},${b},0.5)4px,transparent 4px,transparent 12px)`,
};
const BACKDROP = {
  ...
  stripes: 'blur(4px) brightness(0.5)',
};
```

Then add a button in **popup.html** inside `.style-grid`:

```html
<div class="style-btn" data-style="stripes">▬ Stripes</div>
```

### Change default size

In **content.js**, edit `DEFAULT_STATE`:

```js
const DEFAULT_STATE = { visible: true, x: null, y: null, width: 640, height: 60 };
```

### Change default position

`x: null, y: null` means the overlay auto-centers at the bottom. To hard-code a position:

```js
const DEFAULT_STATE = { visible: true, x: 100, y: 800, width: 560, height: 52 };
```

---

## Possible upgrades

| Feature | Where to change |
|---|---|
| Add opacity/blur sliders to popup | `popup.html` + `popup.js` + add message handler in `content.js` |
| Per-site saved positions | `content.js` — key storage by `window.location.hostname` |
| Keyboard shortcut to toggle | `manifest.json` `commands` + background service worker |
| Auto-detect subtitle position | `content.js` — query known CC selectors (`.ytp-caption-segment`, `.player-timedtext`, etc.) |
| Export/import settings | `popup.js` — `chrome.storage.local.get` all keys + JSON download |

---

## Tested on

- YouTube
- Netflix (subtitles appear inside the video frame — works well with Mazé + Neutral)
- Bilibili
- Coursera / Udemy (use White tint on light backgrounds)

---

## Version history

| Version | Changes |
|---|---|
| 1.0 | Initial release — 4 styles, 4 colors, drag & resize, persistent state |
