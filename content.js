(() => {
  const SCRIPT_VERSION = 'global-enabled-v1';
  if (window.__ccBlockerVersion === SCRIPT_VERSION) return;
  window.__ccBlockerVersion = SCRIPT_VERSION;
  window.__ccBlockerLoaded = true;
  document.querySelectorAll('#cc-blocker-overlay, .cc-blocker-overlay').forEach((node) => node.remove());

  const STORAGE_KEY = 'ccBlockerState';
  const STYLE_KEY = 'ccBlockerStyle';
  const COLOR_KEY = 'ccBlockerColor';
  const HISTORY_KEY = 'ccBlockerRememberHistory';
  const ENABLED_KEY = 'ccBlockerEnabled';

  const DEFAULT_BLOCKER = { visible: true, x: null, y: null, width: 560, height: 52 };
  const DEFAULT_STYLE = 'maze';
  const DEFAULT_COLOR = 'neutral';
  const MOVE_THRESHOLD = 3;

  let blockers = [];
  let activeBlocker = null;
  let toolsBlocker = null;
  let pointerBlocker = null;
  let nextId = 1;
  let currentStyle = DEFAULT_STYLE;
  let currentColor = DEFAULT_COLOR;
  let rememberHistory = false;
  let extensionEnabled = false;

  const TINTS = {
    neutral: { r: 10, g: 10, b: 12 },
    red: { r: 229, g: 9, b: 20 },
    blue: { r: 26, g: 95, b: 214 },
    white: { r: 240, g: 240, b: 245 },
  };

  const PATTERNS = {
    maze: (r, g, b) => `repeating-linear-gradient(45deg,rgba(${r},${g},${b},0.40) 0,rgba(${r},${g},${b},0.40) 2px,transparent 2px,transparent 9px),repeating-linear-gradient(-45deg,rgba(${r},${g},${b},0.28) 0,rgba(${r},${g},${b},0.28) 2px,transparent 2px,transparent 9px)`,
    frost: (r, g, b) => `rgba(${r},${g},${b},0.10)`,
    dark: (r, g, b) => `rgba(${r},${g},${b},0.88)`,
    noise: (r, g, b) => `repeating-linear-gradient(0deg,rgba(${r},${g},${b},0.36) 0,rgba(${r},${g},${b},0.36) 1px,transparent 1px,transparent 3px),repeating-linear-gradient(90deg,rgba(${r},${g},${b},0.28) 0,rgba(${r},${g},${b},0.28) 1px,transparent 1px,transparent 3px)`,
  };

  const BACKDROP = {
    maze: 'blur(6px) brightness(0.5) saturate(0.3)',
    frost: 'blur(16px) brightness(0.72) saturate(0.45)',
    dark: 'none',
    noise: 'blur(3px) brightness(0.44) grayscale(0.7)',
  };

  const STYLE_OPTIONS = [
    { value: 'maze', title: 'Maze pattern' },
    { value: 'frost', title: 'Frost blur' },
    { value: 'dark', title: 'Dark block' },
    { value: 'noise', title: 'Noise pattern' },
  ];

  const COLOR_OPTIONS = [
    { value: 'neutral', label: 'Neutral' },
    { value: 'red', label: 'Red' },
    { value: 'blue', label: 'Blue' },
    { value: 'white', label: 'White' },
  ];

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function getDefaultPosition(width, height, index = 0) {
    return {
      x: Math.round((window.innerWidth - width) / 2) + index * 28,
      y: Math.round((window.innerHeight - height) / 2) - index * 28,
    };
  }

  function normalizeBlocker(raw, index) {
    const state = { ...DEFAULT_BLOCKER, ...(raw || {}) };
    if (state.x === null || state.y === null) {
      const pos = getDefaultPosition(state.width, state.height, index);
      state.x = pos.x;
      state.y = pos.y;
    }
    return state;
  }

  function normalizeStoredState(state, useHistory) {
    if (useHistory && state && Array.isArray(state.blockers) && state.blockers.length) {
      return state.blockers.map(normalizeBlocker);
    }
    return [normalizeBlocker({ ...DEFAULT_BLOCKER, ...(state || {}), visible: true, x: null, y: null }, 0)];
  }

  function readState(callback) {
    chrome.storage.local.get([STORAGE_KEY, STYLE_KEY, COLOR_KEY, HISTORY_KEY, ENABLED_KEY], (result) => {
      const useHistory = result[HISTORY_KEY] === true;
      const enabled = result[ENABLED_KEY] === true;
      callback(
        normalizeStoredState(result[STORAGE_KEY] || DEFAULT_BLOCKER, useHistory),
        result[STYLE_KEY] || DEFAULT_STYLE,
        result[COLOR_KEY] || DEFAULT_COLOR,
        useHistory,
        enabled,
      );
    });
  }

  function blockerState(blocker) {
    return {
      visible: blocker.visible,
      x: parseInt(blocker.el.style.left, 10),
      y: parseInt(blocker.el.style.top, 10),
      width: blocker.el.offsetWidth,
      height: blocker.el.offsetHeight,
    };
  }

  function saveState() {
    if (!blockers.length) return;
    const savedBlockers = blockers.map(blockerState);
    if (!rememberHistory) {
      const base = activeBlocker ? blockerState(activeBlocker) : savedBlockers[0];
      chrome.storage.local.set({
        [STORAGE_KEY]: {
          ...DEFAULT_BLOCKER,
          width: base.width,
          height: base.height,
          visible: blockers.some((blocker) => blocker.visible),
          x: null,
          y: null,
          blockers: [],
        },
      });
      return;
    }

    chrome.storage.local.set({
      [STORAGE_KEY]: {
        ...savedBlockers[0],
        blockers: savedBlockers,
      },
    });
  }

  function clearBlockers() {
    blockers.forEach((blocker) => blocker.el.remove());
    blockers = [];
    activeBlocker = null;
    toolsBlocker = null;
    pointerBlocker = null;
  }

  function createSingleCenteredBlocker(visible = true) {
    const source = activeBlocker ? blockerState(activeBlocker) : DEFAULT_BLOCKER;
    clearBlockers();
    const blocker = createBlocker({
      ...DEFAULT_BLOCKER,
      width: source.width || DEFAULT_BLOCKER.width,
      height: source.height || DEFAULT_BLOCKER.height,
      visible,
      x: null,
      y: null,
    }, 0);
    setBlockerVisible(blocker, visible, false);
    saveState();
    return blocker;
  }

  function disableBlockers(persist = true) {
    if (blockers.length) setAllVisible(false, persist);
    clearBlockers();
  }

  function restoreStoredBlockers(visible = true, enabledOverride = null) {
    readState((storedBlockers, style, color, useHistory, enabled) => {
      currentStyle = style;
      currentColor = color;
      rememberHistory = useHistory;
      extensionEnabled = enabledOverride === null ? enabled : enabledOverride;
      if (!extensionEnabled && visible) {
        disableBlockers(false);
        return;
      }

      clearBlockers();
      storedBlockers.forEach((state, index) => createBlocker({ ...state, visible }, index));
      if (visible && !blockers.some((blocker) => blocker.visible)) setAllVisible(true, false);
      saveState();
    });
  }

  function makeButton(className, text, title) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = text;
    button.title = title;
    button.setAttribute('aria-label', title);
    return button;
  }

  function applyVisual(blocker) {
    const { r, g, b } = TINTS[currentColor] || TINTS.neutral;
    blocker.el.style.background = PATTERNS[currentStyle] ? PATTERNS[currentStyle](r, g, b) : PATTERNS.maze(r, g, b);
    blocker.el.style.backdropFilter = BACKDROP[currentStyle] || BACKDROP.maze;
    blocker.el.style.webkitBackdropFilter = BACKDROP[currentStyle] || BACKDROP.maze;
    blocker.el.style.borderColor = `rgba(${r},${g},${b},0.25)`;
    blocker.el.style.setProperty('--cc-blocker-accent', `rgb(${r}, ${g}, ${b})`);
  }

  function applyVisualToAll() {
    blockers.forEach(applyVisual);
  }

  function updateActiveControls() {
    blockers.forEach((blocker) => {
      blocker.toolbar.querySelectorAll('[data-style]').forEach((button) => {
        button.classList.toggle('is-active', button.dataset.style === currentStyle);
      });
      blocker.toolbar.querySelectorAll('[data-color]').forEach((button) => {
        button.classList.toggle('is-active', button.dataset.color === currentColor);
      });
    });
  }

  function setBlockerVisible(blocker, visible, persist = true) {
    blocker.visible = visible;
    if (!visible && toolsBlocker === blocker) toolsBlocker = null;
    blocker.el.classList.toggle('cc-blocker-hidden', !visible);
    blocker.el.classList.toggle('cc-blocker-tools-open', visible && toolsBlocker === blocker);
    blocker.el.setAttribute('aria-hidden', visible ? 'false' : 'true');
    if (visible) activeBlocker = blocker;
    if (persist) saveState();
  }

  function setAllVisible(visible, persist = true) {
    blockers.forEach((blocker) => setBlockerVisible(blocker, visible, false));
    if (visible) activeBlocker = blockers[blockers.length - 1] || null;
    if (persist) saveState();
  }

  function showTools(blocker, show) {
    if (toolsBlocker && toolsBlocker !== blocker) {
      toolsBlocker.el.classList.remove('cc-blocker-tools-open');
    }
    toolsBlocker = show ? blocker : null;
    blocker.el.classList.toggle('cc-blocker-tools-open', show && blocker.visible);
  }

  function createToolbar() {
    const toolbar = document.createElement('div');
    toolbar.className = 'cc-blocker-toolbar';
    toolbar.addEventListener('mousedown', (event) => event.stopPropagation());
    toolbar.addEventListener('touchstart', (event) => event.stopPropagation(), { passive: true });
    toolbar.addEventListener('click', (event) => event.stopPropagation());

    STYLE_OPTIONS.forEach((option) => {
      const button = makeButton(`cc-blocker-tool-btn cc-blocker-style-${option.value}`, '', option.title);
      button.dataset.style = option.value;
      button.addEventListener('click', () => {
        currentStyle = option.value;
        applyVisualToAll();
        updateActiveControls();
        chrome.storage.local.set({ [STYLE_KEY]: currentStyle });
      });
      toolbar.appendChild(button);
    });

    const divider = document.createElement('span');
    divider.className = 'cc-blocker-toolbar-divider';
    toolbar.appendChild(divider);

    COLOR_OPTIONS.forEach((option) => {
      const button = makeButton('cc-blocker-color-btn', '', option.label);
      const { r, g, b } = TINTS[option.value];
      button.dataset.color = option.value;
      button.style.setProperty('--cc-color-swatch', `rgb(${r}, ${g}, ${b})`);
      button.addEventListener('click', () => {
        currentColor = option.value;
        applyVisualToAll();
        updateActiveControls();
        chrome.storage.local.set({ [COLOR_KEY]: currentColor });
      });
      toolbar.appendChild(button);
    });

    const reset = makeButton('cc-blocker-tool-btn cc-blocker-reset', 'R', 'Reset active blocker position');
    reset.addEventListener('click', () => {
      const blocker = activeBlocker || blockers[0];
      if (!blocker) return;
      const pos = getDefaultPosition(blocker.el.offsetWidth, blocker.el.offsetHeight, blockers.indexOf(blocker));
      blocker.el.style.left = `${clamp(pos.x, 0, Math.max(0, window.innerWidth - blocker.el.offsetWidth))}px`;
      blocker.el.style.top = `${clamp(pos.y, 0, Math.max(0, window.innerHeight - blocker.el.offsetHeight))}px`;
      saveState();
    });
    toolbar.appendChild(reset);

    return toolbar;
  }

  function createBlocker(state, index = blockers.length) {
    const blocker = {
      id: nextId++,
      visible: state.visible !== false,
      isDragging: false,
      isResizing: false,
      pointerMoved: false,
      ignoreNextClick: false,
      pointerStartX: 0,
      pointerStartY: 0,
      dragOffsetX: 0,
      dragOffsetY: 0,
      resizeStartX: 0,
      resizeStartY: 0,
      resizeStartW: 0,
      resizeStartH: 0,
      el: document.createElement('div'),
      toolbar: createToolbar(),
    };

    blocker.el.className = 'cc-blocker-overlay';
    blocker.el.dataset.ccBlockerId = String(blocker.id);
    blocker.el.setAttribute('role', 'presentation');

    const addButton = makeButton('cc-blocker-add', '+', 'Add another blocker');
    addButton.addEventListener('mousedown', (event) => event.stopPropagation());
    addButton.addEventListener('touchstart', (event) => event.stopPropagation(), { passive: true });
    addButton.addEventListener('click', (event) => {
      event.stopPropagation();
      addBlockerFrom(blocker);
    });

    const closeButton = makeButton('cc-blocker-close', 'x', 'Temporarily hide this blocker');
    closeButton.addEventListener('mousedown', (event) => event.stopPropagation());
    closeButton.addEventListener('touchstart', (event) => event.stopPropagation(), { passive: true });
    closeButton.addEventListener('click', (event) => {
      event.stopPropagation();
      setBlockerVisible(blocker, false);
    });

    const hint = document.createElement('span');
    hint.className = 'cc-blocker-hint';
    hint.textContent = 'Drag to move';

    const resizeHandle = document.createElement('div');
    resizeHandle.className = 'cc-blocker-resize';
    resizeHandle.title = 'Resize';
    resizeHandle.setAttribute('aria-label', 'Resize');

    blocker.el.appendChild(blocker.toolbar);
    blocker.el.appendChild(addButton);
    blocker.el.appendChild(closeButton);
    blocker.el.appendChild(hint);
    blocker.el.appendChild(resizeHandle);
    document.documentElement.appendChild(blocker.el);

    const normalized = normalizeBlocker(state, index);
    blocker.el.style.left = `${clamp(normalized.x, 0, Math.max(0, window.innerWidth - normalized.width))}px`;
    blocker.el.style.top = `${clamp(normalized.y, 0, Math.max(0, window.innerHeight - normalized.height))}px`;
    blocker.el.style.width = `${normalized.width}px`;
    blocker.el.style.height = `${normalized.height}px`;

    blocker.el.addEventListener('click', (event) => onBlockerClick(event, blocker));
    blocker.el.addEventListener('mousedown', (event) => onDragStart(event, blocker));
    blocker.el.addEventListener('touchstart', (event) => onTouchDragStart(event, blocker), { passive: false });
    resizeHandle.addEventListener('mousedown', (event) => onResizeStart(event, blocker));
    resizeHandle.addEventListener('touchstart', (event) => onTouchResizeStart(event, blocker), { passive: false });

    blockers.push(blocker);
    activeBlocker = blocker;
    applyVisual(blocker);
    setBlockerVisible(blocker, blocker.visible, false);
    updateActiveControls();
    return blocker;
  }

  function addBlockerFrom(source) {
    const sourceState = blockerState(source);
    const state = {
      ...sourceState,
      visible: true,
      x: clamp(sourceState.x + 28, 0, Math.max(0, window.innerWidth - sourceState.width)),
      y: clamp(sourceState.y - 28, 0, Math.max(0, window.innerHeight - sourceState.height)),
    };
    const blocker = createBlocker(state);
    showTools(blocker, true);
    saveState();
  }

  function onBlockerClick(event, blocker) {
    event.stopPropagation();
    activeBlocker = blocker;
    if (blocker.ignoreNextClick) {
      blocker.ignoreNextClick = false;
      return;
    }
    showTools(blocker, toolsBlocker !== blocker);
  }

  function onDocumentClick(event) {
    if (!toolsBlocker || toolsBlocker.el.contains(event.target)) return;
    showTools(toolsBlocker, false);
  }

  function onDocumentDoubleClick(event) {
    if (!extensionEnabled) return;
    const hasVisible = blockers.some((blocker) => blocker.visible);
    if (hasVisible) return;
    event.preventDefault();
    event.stopPropagation();
    if (!blockers.length) {
      createSingleCenteredBlocker(true);
      return;
    }
    setAllVisible(true);
  }

  function onDragStart(event, blocker) {
    if (!blocker.visible || event.target.closest('.cc-blocker-toolbar, .cc-blocker-resize, .cc-blocker-add, .cc-blocker-close')) return;
    blocker.isDragging = true;
    blocker.pointerMoved = false;
    blocker.pointerStartX = event.clientX;
    blocker.pointerStartY = event.clientY;
    blocker.dragOffsetX = event.clientX - parseInt(blocker.el.style.left, 10);
    blocker.dragOffsetY = event.clientY - parseInt(blocker.el.style.top, 10);
    activeBlocker = blocker;
    pointerBlocker = blocker;
    event.preventDefault();
  }

  function onTouchDragStart(event, blocker) {
    if (!blocker.visible || event.target.closest('.cc-blocker-toolbar, .cc-blocker-resize, .cc-blocker-add, .cc-blocker-close')) return;
    const touch = event.touches[0];
    blocker.isDragging = true;
    blocker.pointerMoved = false;
    blocker.pointerStartX = touch.clientX;
    blocker.pointerStartY = touch.clientY;
    blocker.dragOffsetX = touch.clientX - parseInt(blocker.el.style.left, 10);
    blocker.dragOffsetY = touch.clientY - parseInt(blocker.el.style.top, 10);
    activeBlocker = blocker;
    pointerBlocker = blocker;
    event.preventDefault();
  }

  function onResizeStart(event, blocker) {
    blocker.isResizing = true;
    blocker.pointerMoved = true;
    blocker.resizeStartX = event.clientX;
    blocker.resizeStartY = event.clientY;
    blocker.resizeStartW = blocker.el.offsetWidth;
    blocker.resizeStartH = blocker.el.offsetHeight;
    activeBlocker = blocker;
    pointerBlocker = blocker;
    event.stopPropagation();
    event.preventDefault();
  }

  function onTouchResizeStart(event, blocker) {
    const touch = event.touches[0];
    blocker.isResizing = true;
    blocker.pointerMoved = true;
    blocker.resizeStartX = touch.clientX;
    blocker.resizeStartY = touch.clientY;
    blocker.resizeStartW = blocker.el.offsetWidth;
    blocker.resizeStartH = blocker.el.offsetHeight;
    activeBlocker = blocker;
    pointerBlocker = blocker;
    event.stopPropagation();
    event.preventDefault();
  }

  function moveBlocker(blocker, clientX, clientY) {
    blocker.el.style.left = `${clamp(clientX - blocker.dragOffsetX, 0, window.innerWidth - blocker.el.offsetWidth)}px`;
    blocker.el.style.top = `${clamp(clientY - blocker.dragOffsetY, 0, window.innerHeight - blocker.el.offsetHeight)}px`;
  }

  function resizeBlocker(blocker, clientX, clientY) {
    const left = parseInt(blocker.el.style.left, 10);
    const top = parseInt(blocker.el.style.top, 10);
    blocker.el.style.width = `${Math.round(clamp(blocker.resizeStartW + clientX - blocker.resizeStartX, 80, window.innerWidth - left))}px`;
    blocker.el.style.height = `${Math.round(clamp(blocker.resizeStartH + clientY - blocker.resizeStartY, 24, window.innerHeight - top))}px`;
  }

  function onMouseMove(event) {
    const blocker = pointerBlocker;
    if (!blocker) return;
    if (blocker.isDragging) {
      if (Math.abs(event.clientX - blocker.pointerStartX) > MOVE_THRESHOLD || Math.abs(event.clientY - blocker.pointerStartY) > MOVE_THRESHOLD) blocker.pointerMoved = true;
      if (blocker.pointerMoved) moveBlocker(blocker, event.clientX, event.clientY);
    }
    if (blocker.isResizing) resizeBlocker(blocker, event.clientX, event.clientY);
  }

  function onTouchMove(event) {
    const blocker = pointerBlocker;
    if (!blocker) return;
    const touch = event.touches[0];
    if (blocker.isDragging) {
      if (Math.abs(touch.clientX - blocker.pointerStartX) > MOVE_THRESHOLD || Math.abs(touch.clientY - blocker.pointerStartY) > MOVE_THRESHOLD) blocker.pointerMoved = true;
      if (blocker.pointerMoved) moveBlocker(blocker, touch.clientX, touch.clientY);
    }
    if (blocker.isResizing) resizeBlocker(blocker, touch.clientX, touch.clientY);
    if (blocker.isDragging || blocker.isResizing) event.preventDefault();
  }

  function finishPointerAction() {
    const blocker = pointerBlocker;
    if (!blocker) return;
    if (blocker.isDragging || blocker.isResizing) {
      blocker.ignoreNextClick = blocker.pointerMoved;
      if (blocker.pointerMoved) saveState();
    }
    blocker.isDragging = false;
    blocker.isResizing = false;
    blocker.pointerMoved = false;
    pointerBlocker = null;
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'toggle') {
      extensionEnabled = message.enabled === true || message.visible === true;
      rememberHistory = message.rememberHistory === true;
      chrome.storage.local.set({ [ENABLED_KEY]: extensionEnabled });
      if (!extensionEnabled) {
        disableBlockers();
        return;
      }
      if (!rememberHistory) {
        createSingleCenteredBlocker(true);
        return;
      }
      restoreStoredBlockers(true, true);
      return;
    }
    if (message.type === 'sync') {
      extensionEnabled = message.enabled === true;
      rememberHistory = message.rememberHistory === true;
      if (!extensionEnabled) {
        disableBlockers(false);
        return;
      }
      if (!blockers.length) restoreStoredBlockers(true, true);
    }
    if (message.type === 'history') {
      rememberHistory = message.rememberHistory === true;
      chrome.storage.local.set({ [HISTORY_KEY]: rememberHistory });
      if (!extensionEnabled) return;
      if (!rememberHistory) createSingleCenteredBlocker(blockers.some((blocker) => blocker.visible));
      else saveState();
    }
    if (message.type === 'reset') {
      const blocker = activeBlocker || blockers[0];
      if (!blocker) return;
      const pos = getDefaultPosition(blocker.el.offsetWidth, blocker.el.offsetHeight, blockers.indexOf(blocker));
      blocker.el.style.left = `${clamp(pos.x, 0, Math.max(0, window.innerWidth - blocker.el.offsetWidth))}px`;
      blocker.el.style.top = `${clamp(pos.y, 0, Math.max(0, window.innerHeight - blocker.el.offsetHeight))}px`;
      saveState();
    }
    if (message.type === 'resize') {
      const blocker = activeBlocker || blockers[0];
      if (!blocker) return;
      blocker.el.style.width = `${message.width}px`;
      blocker.el.style.height = `${message.height}px`;
      saveState();
    }
    if (message.type === 'style') {
      currentStyle = message.style;
      applyVisualToAll();
      updateActiveControls();
      chrome.storage.local.set({ [STYLE_KEY]: currentStyle });
    }
    if (message.type === 'color') {
      currentColor = message.color;
      applyVisualToAll();
      updateActiveControls();
      chrome.storage.local.set({ [COLOR_KEY]: currentColor });
    }
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') return;

    if (changes[ENABLED_KEY]) {
      extensionEnabled = changes[ENABLED_KEY].newValue === true;
      if (!extensionEnabled) {
        disableBlockers();
        return;
      }
      if (rememberHistory) restoreStoredBlockers(true, true);
      else createSingleCenteredBlocker(true);
    }

    if (changes[HISTORY_KEY]) {
      rememberHistory = changes[HISTORY_KEY].newValue === true;
      if (!extensionEnabled) return;
      if (!rememberHistory) createSingleCenteredBlocker(blockers.some((blocker) => blocker.visible));
      else saveState();
    }
  });

  document.addEventListener('dblclick', onDocumentDoubleClick, true);
  document.addEventListener('click', onDocumentClick, true);
  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('mouseup', finishPointerAction);
  document.addEventListener('touchmove', onTouchMove, { passive: false });
  document.addEventListener('touchend', finishPointerAction);

  readState((storedBlockers, style, color, useHistory, enabled) => {
    currentStyle = style;
    currentColor = color;
    rememberHistory = useHistory;
    extensionEnabled = enabled;
    if (!extensionEnabled) {
      clearBlockers();
      return;
    }
    storedBlockers.forEach((state, index) => createBlocker(state, index));
    if (!blockers.some((blocker) => blocker.visible)) setAllVisible(true, false);
    saveState();
  });
})();
