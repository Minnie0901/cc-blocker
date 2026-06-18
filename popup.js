// Original author watermark: Minnie Zheng
const STORAGE_KEY = 'ccBlockerState';
const STYLE_KEY = 'ccBlockerStyle';
const COLOR_KEY = 'ccBlockerColor';
const HISTORY_KEY = 'ccBlockerRememberHistory';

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

function updatePowerUi(isEnabled) {
  enabled = isEnabled;
  visibleToggle.checked = enabled;
  updateDot(enabled);
}

function sendToTab(msg, callback, options = {}) {
  const injectIfMissing = options.injectIfMissing === true;

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0];
    if (!tab || !tab.id) {
      if (callback) callback(null);
      return;
    }

    chrome.tabs.sendMessage(tab.id, msg, (response) => {
      if (!chrome.runtime.lastError) {
        if (callback) callback(response || null);
        return;
      }

      if (!injectIfMissing) {
        if (callback) callback(null);
        return;
      }

      chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: ['overlay.css'] }, () => {
        chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] }, () => {
          if (chrome.runtime.lastError) {
            if (callback) callback(null);
            return;
          }
          chrome.tabs.sendMessage(tab.id, msg, (retryResponse) => {
            if (callback) callback(chrome.runtime.lastError ? null : retryResponse || null);
          });
        });
      });
    });
  });
}

function updateDot(visible) {
  statusDot.className = 'dot' + (visible ? '' : ' off');
}

function saveSizeDefault(width, height) {
  chrome.storage.local.get([STORAGE_KEY], (result) => {
    const savedState = result[STORAGE_KEY] || {};
    chrome.storage.local.set({
      [STORAGE_KEY]: {
        ...savedState,
        width,
        height,
      },
    });
  });
}

chrome.storage.local.get([STORAGE_KEY, STYLE_KEY, COLOR_KEY, HISTORY_KEY], (result) => {
  rememberHistory = result[HISTORY_KEY] === true;
  const savedState = result[STORAGE_KEY] || {};
  const style = result[STYLE_KEY] || 'maze';
  const color = result[COLOR_KEY] || 'neutral';

  historyToggle.checked = rememberHistory;
  updatePowerUi(false);
  sendToTab({ type: 'getStatus' }, (status) => {
    updatePowerUi(status ? status.enabled === true : false);
  }, { injectIfMissing: false });

  if (savedState.width) { widthSlider.value = savedState.width; widthVal.textContent = savedState.width; }
  if (savedState.height) { heightSlider.value = savedState.height; heightVal.textContent = savedState.height; }
  setStyle(style, false);
  setColor(color, false);
});

visibleToggle.addEventListener('change', () => {
  updatePowerUi(visibleToggle.checked);
  sendToTab({
    type: enabled ? 'turnOn' : 'turnOff',
    rememberHistory,
    width: parseInt(widthSlider.value),
    height: parseInt(heightSlider.value),
  }, null, { injectIfMissing: enabled });
});

historyToggle.addEventListener('change', () => {
  rememberHistory = historyToggle.checked;
  chrome.storage.local.set({ [HISTORY_KEY]: rememberHistory });
  if (enabled) sendToTab({ type: 'history', rememberHistory }, null, { injectIfMissing: false });
});

widthSlider.addEventListener('input', () => {
  const w = parseInt(widthSlider.value);
  const h = parseInt(heightSlider.value);
  widthVal.textContent = w;
  saveSizeDefault(w, h);
  if (enabled) sendToTab({ type: 'resize', width: w, height: h }, null, { injectIfMissing: false });
});

heightSlider.addEventListener('input', () => {
  const w = parseInt(widthSlider.value);
  const h = parseInt(heightSlider.value);
  heightVal.textContent = h;
  saveSizeDefault(w, h);
  if (enabled) sendToTab({ type: 'resize', width: w, height: h }, null, { injectIfMissing: false });
});

resetBtn.addEventListener('click', () => {
  if (enabled) sendToTab({ type: 'reset' }, null, { injectIfMissing: false });
});

function setStyle(style, send = true) {
  currentStyle = style;
  styleBtns.forEach(b => b.classList.toggle('active', b.dataset.style === style));
  if (send) {
    if (enabled) sendToTab({ type: 'style', style }, null, { injectIfMissing: false });
    chrome.storage.local.set({ [STYLE_KEY]: style });
  }
}

function setColor(color, send = true) {
  currentColor = color;
  colorCards.forEach(c => c.classList.toggle('active', c.dataset.color === color));
  if (send) {
    if (enabled) sendToTab({ type: 'color', color }, null, { injectIfMissing: false });
    chrome.storage.local.set({ [COLOR_KEY]: color });
  }
}

styleBtns.forEach(btn => btn.addEventListener('click', () => setStyle(btn.dataset.style)));
colorCards.forEach(card => card.addEventListener('click', () => setColor(card.dataset.color)));
