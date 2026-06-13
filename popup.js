const STORAGE_KEY = 'ccBlockerState';
const STYLE_KEY = 'ccBlockerStyle';
const COLOR_KEY = 'ccBlockerColor';
const HISTORY_KEY = 'ccBlockerRememberHistory';
const ENABLED_KEY = 'ccBlockerEnabled';

const visibleToggle = document.getElementById('visible-toggle');
const historyToggle = document.getElementById('history-toggle');
const widthSlider = document.getElementById('width-slider');
const heightSlider = document.getElementById('height-slider');
const widthVal = document.getElementById('width-val');
const heightVal = document.getElementById('height-val');
const resetBtn = document.getElementById('reset-btn');
const statusDot = document.getElementById('status-dot');
const styleBtns = document.querySelectorAll('.style-btn');
const colorCards = document.querySelectorAll('.color-card');

let currentStyle = 'maze';
let currentColor = 'neutral';
let rememberHistory = false;
let enabled = false;

function sendToTab(msg) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0];
    if (!tab || !tab.id) return;

    chrome.tabs.sendMessage(tab.id, msg, () => {
      if (!chrome.runtime.lastError) return;

      chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: ['overlay.css'] }, () => {
        chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] }, () => {
          if (chrome.runtime.lastError) return;
          chrome.tabs.sendMessage(tab.id, msg);
        });
      });
    });
  });
}

function updateDot(visible) {
  statusDot.className = 'dot' + (visible ? '' : ' off');
}

chrome.storage.local.get([STORAGE_KEY, STYLE_KEY, COLOR_KEY, HISTORY_KEY, ENABLED_KEY], (result) => {
  rememberHistory = result[HISTORY_KEY] === true;
  enabled = result[ENABLED_KEY] === true;
  const savedState = result[STORAGE_KEY] || {};
  const state = rememberHistory
    ? { ...savedState, visible: enabled }
    : {
        ...savedState,
        visible: enabled,
        x: null,
        y: null,
        blockers: [],
      };
  const style = result[STYLE_KEY] || 'maze';
  const color = result[COLOR_KEY] || 'neutral';

  visibleToggle.checked = enabled;
  historyToggle.checked = rememberHistory;
  updateDot(enabled);
  chrome.storage.local.set({ [STORAGE_KEY]: state });
  sendToTab({ type: 'sync', enabled, rememberHistory });

  if (state.width) { widthSlider.value = state.width; widthVal.textContent = state.width; }
  if (state.height) { heightSlider.value = state.height; heightVal.textContent = state.height; }
  setStyle(style, false);
  setColor(color, false);
});

visibleToggle.addEventListener('change', () => {
  enabled = visibleToggle.checked;
  updateDot(enabled);
  chrome.storage.local.set({ [ENABLED_KEY]: enabled });
  sendToTab({ type: 'toggle', enabled, visible: enabled, rememberHistory });
});

historyToggle.addEventListener('change', () => {
  rememberHistory = historyToggle.checked;
  chrome.storage.local.set({ [HISTORY_KEY]: rememberHistory });
  sendToTab({ type: 'history', rememberHistory });
});

widthSlider.addEventListener('input', () => {
  const w = parseInt(widthSlider.value);
  widthVal.textContent = w;
  sendToTab({ type: 'resize', width: w, height: parseInt(heightSlider.value) });
});

heightSlider.addEventListener('input', () => {
  const h = parseInt(heightSlider.value);
  heightVal.textContent = h;
  sendToTab({ type: 'resize', width: parseInt(widthSlider.value), height: h });
});

resetBtn.addEventListener('click', () => sendToTab({ type: 'reset' }));

function setStyle(style, send = true) {
  currentStyle = style;
  styleBtns.forEach(b => b.classList.toggle('active', b.dataset.style === style));
  if (send) {
    sendToTab({ type: 'style', style });
    chrome.storage.local.set({ [STYLE_KEY]: style });
  }
}

function setColor(color, send = true) {
  currentColor = color;
  colorCards.forEach(c => c.classList.toggle('active', c.dataset.color === color));
  if (send) {
    sendToTab({ type: 'color', color });
    chrome.storage.local.set({ [COLOR_KEY]: color });
  }
}

styleBtns.forEach(btn => btn.addEventListener('click', () => setStyle(btn.dataset.style)));
colorCards.forEach(card => card.addEventListener('click', () => setColor(card.dataset.color)));
