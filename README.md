# CC Blocker — Browser Extension

A draggable, resizable overlay that covers subtitles on the current tab so you can practice listening comprehension.

Original author: Minnie Zheng

---

## Project structure

```
cc-blocker-project/
├── manifest.json      # Extension config & permissions
├── content.js         # Injected only after user action — creates & controls the overlay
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
├── README.md          # This file
├── PRIVACY.md         # Privacy policy for users and store review
├── LICENSE.md         # Usage and redistribution terms
├── OWNERSHIP.md       # Non-runtime source ownership notice
└── CHROME_STORE_SUBMISSION.md # Store listing and review notes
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
3. Turn on **CC Blocker** in the popup.
4. The blocker appears in the current tab only.
5. Drag the blocker to cover subtitles.
6. Click the blocker once to show the toolbar.
7. Use the toolbar to change style, color, or reset position.
8. Click the top-right `x` on the blocker to temporarily hide it.
9. Double-click anywhere on the same page to bring it back.

Clicking the extension icon only opens the popup. It does not inject the blocker into the page by itself. Turn on **Remember layout** in the popup only when you want CC Blocker to restore the same blockers, positions, and sizes from your last session.

Notes:

- Chrome blocks extensions on internal pages such as `chrome://extensions`, Chrome Web Store, and some browser system pages.
- For local `file://` pages, open the extension card in `chrome://extensions` and enable **Allow access to file URLs**.
- CC Blocker uses on-demand injection: it only injects the blocker script after the user turns it on for the current tab.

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

- **popup.js** injects `content.js` only after `Turn on CC Blocker`, then sends messages such as `turnOn`, `turnOff`, `reset`, `resize`, `style`, and `color`
- **content.js** listens for those messages and updates the overlay live
- Local preferences such as size, style, color, and layout memory are saved to `chrome.storage.local`

---

## Privacy and trust

- No user data is collected, sold, shared, or transmitted.
- Preferences are stored locally with `chrome.storage.local`.
- The extension does not run on every page automatically.
- The blocker script is injected only after the user turns on CC Blocker for the current tab.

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
| 1.0.1 | Market-ready permissions: on-demand current-tab injection, top-level icons, privacy notes |
| 1.0 | Initial release — 4 styles, 4 colors, drag & resize, persistent state |
