(() => {
  const STORAGE_KEY = 'ccBlockerState';
  const STYLE_KEY = 'ccBlockerStyle';
  const COLOR_KEY = 'ccBlockerColor';

  const DEFAULT_STATE = { visible: true, x: null, y: null, width: 560, height: 52 };
  const DEFAULT_STYLE = 'maze';
  const DEFAULT_COLOR = 'neutral';

  let overlay = null;
  let toolbar = null;
  let closeButton = null;
  let resizeHandle = null;
  let hint = null;
  let toolsVisible = false;
  let isVisible = true;
  let isDragging = false;
  let isResizing = false;
  let dragOffsetX = 0;
  let dragOffsetY = 0;
  let pointerStartX = 0;
  let pointerStartY = 0;
  let pointerMoved = false;
  let resizeStartX = 0;
  let resizeStartY = 0;
  let resizeStartW = 0;
  let resizeStartH = 0;
  let ignoreNextClick = false;

  let currentStyle = DEFAULT_STYLE;
  let currentColor = DEFAULT_COLOR;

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

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function getDefaultPosition(w, h) {
    return {
      x: Math.round((window.innerWidth - w) / 2),
      y: Math.round(window.innerHeight - h - 60),
    };
  }

  function getState(cb) {
    chrome.storage.local.get([STORAGE_KEY, STYLE_KEY, COLOR_KEY], (result) => {
      cb(
        { ...DEFAULT_STATE, ...(result[STORAGE_KEY] || {}) },
        result[STYLE_KEY] || DEFAULT_STYLE,
        result[COLOR_KEY] || DEFAULT_COLOR,
      );
    });
  }

  function currentState() {
    if (!overlay) return { ...DEFAULT_STATE, visible: isVisible };
    return {
      visible: isVisible,
      x: parseInt(overlay.style.left, 10),
      y: parseInt(overlay.style.top, 10),
      width: overlay.offsetWidth,
      height: overlay.offsetHeight,
    };
  }

  function saveState(state = currentState()) {
    chrome.storage.local.set({ [STORAGE_KEY]: state });
  }

  function applyVisual(style, color) {
    if (!overlay) return;
    const { r, g, b } = TINTS[color] || TINTS.neutral;
    overlay.style.background = PATTERNS[style] ? PATTERNS[style](r, g, b) : PATTERNS.maze(r, g, b);
    overlay.style.backdropFilter = BACKDROP[style] || BACKDROP.maze;
    overlay.style.webkitBackdropFilter = BACKDROP[style] || BACKDROP.maze;
    overlay.style.borderColor = `rgba(${r},${g},${b},0.25)`;
    overlay.style.setProperty('--cc-blocker-accent', `rgb(${r}, ${g}, ${b})`);
  }

  function setVisible(visible, persist = true) {
    isVisible = visible;
    toolsVisible = visible && toolsVisible;
    if (!overlay) return;

    overlay.classList.toggle('cc-blocker-hidden', !visible);
    overlay.classList.toggle('cc-blocker-tools-open', visible && toolsVisible);
    overlay.setAttribute('aria-hidden', visible ? 'false' : 'true');

    if (persist) saveState();
  }

  function showTools(show) {
    if (!overlay || !isVisible) return;
    toolsVisible = show;
    overlay.classList.toggle('cc-blocker-tools-open', show);
  }

  function updateActiveControls() {
    if (!toolbar) return;
    toolbar.querySelectorAll('[data-style]').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.style === currentStyle);
    });
    toolbar.querySelectorAll('[data-color]').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.color === currentColor);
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

  function createToolbar() {
    toolbar = document.createElement('div');
    toolbar.id = 'cc-blocker-toolbar';
    toolbar.addEventListener('mousedown', (e) => e.stopPropagation());
    toolbar.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    toolbar.addEventListener('click', (e) => e.stopPropagation());

    STYLE_OPTIONS.forEach((option) => {
      const button = makeButton(`cc-blocker-tool-btn cc-blocker-style-${option.value}`, '', option.title);
      button.dataset.style = option.value;
      button.addEventListener('click', () => {
        currentStyle = option.value;
        applyVisual(currentStyle, currentColor);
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
        applyVisual(currentStyle, currentColor);
        updateActiveControls();
        chrome.storage.local.set({ [COLOR_KEY]: currentColor });
      });
      toolbar.appendChild(button);
    });

    const reset = makeButton('cc-blocker-tool-btn', 'R', 'Reset position');
    reset.addEventListener('click', () => {
      const pos = getDefaultPosition(overlay.offsetWidth, overlay.offsetHeight);
      overlay.style.left = `${pos.x}px`;
      overlay.style.top = `${pos.y}px`;
      saveState();
    });
    toolbar.appendChild(reset);

    return toolbar;
  }

  function createOverlay(state, style, color) {
    if (overlay) overlay.remove();

    currentStyle = style;
    currentColor = color;
    isVisible = state.visible !== false;

    overlay = document.createElement('div');
    overlay.id = 'cc-blocker-overlay';
    overlay.setAttribute('role', 'presentation');
    overlay.setAttribute('aria-hidden', isVisible ? 'false' : 'true');

    hint = document.createElement('span');
    hint.id = 'cc-blocker-hint';
    hint.textContent = 'Drag to move';

    resizeHandle = document.createElement('div');
    resizeHandle.id = 'cc-blocker-resize';
    resizeHandle.title = 'Resize';
    resizeHandle.setAttribute('aria-label', 'Resize');

    closeButton = makeButton('cc-blocker-close', 'x', 'Temporarily hide blocker');
    closeButton.addEventListener('mousedown', (e) => e.stopPropagation());
    closeButton.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    closeButton.addEventListener('click', (e) => {
      e.stopPropagation();
      setVisible(false);
    });

    overlay.appendChild(createToolbar());
    overlay.appendChild(closeButton);
    overlay.appendChild(hint);
    overlay.appendChild(resizeHandle);
    document.documentElement.appendChild(overlay);

    const pos = state.x !== null ? { x: state.x, y: state.y } : getDefaultPosition(state.width, state.height);
    overlay.style.left = `${clamp(pos.x, 0, Math.max(0, window.innerWidth - state.width))}px`;
    overlay.style.top = `${clamp(pos.y, 0, Math.max(0, window.innerHeight - state.height))}px`;
    overlay.style.width = `${state.width}px`;
    overlay.style.height = `${state.height}px`;
    applyVisual(style, color);
    updateActiveControls();
    setVisible(isVisible, false);

    overlay.addEventListener('click', onOverlayClick);
    overlay.addEventListener('mousedown', onDragStart);
    overlay.addEventListener('touchstart', onTouchDragStart, { passive: false });
    resizeHandle.addEventListener('mousedown', onResizeStart);
    resizeHandle.addEventListener('touchstart', onTouchResizeStart, { passive: false });

    document.addEventListener('dblclick', onDocumentDoubleClick, true);
    document.addEventListener('click', onDocumentClick, true);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('touchend', onTouchEnd);
  }

  function onOverlayClick(e) {
    e.stopPropagation();
    if (ignoreNextClick) {
      ignoreNextClick = false;
      return;
    }
    showTools(!toolsVisible);
  }

  function onDocumentClick(e) {
    if (!toolsVisible || !overlay || overlay.contains(e.target)) return;
    showTools(false);
  }

  function onDocumentDoubleClick(e) {
    if (isVisible || !overlay) return;
    e.preventDefault();
    e.stopPropagation();
    setVisible(true);
  }

  function onDragStart(e) {
    if (!isVisible || e.target.closest('#cc-blocker-toolbar') || e.target.closest('#cc-blocker-resize') || e.target.closest('.cc-blocker-close')) return;
    isDragging = true;
    pointerMoved = false;
    pointerStartX = e.clientX;
    pointerStartY = e.clientY;
    dragOffsetX = e.clientX - parseInt(overlay.style.left, 10);
    dragOffsetY = e.clientY - parseInt(overlay.style.top, 10);
    e.preventDefault();
  }

  function onTouchDragStart(e) {
    if (!isVisible || e.target.closest('#cc-blocker-toolbar') || e.target.closest('#cc-blocker-resize') || e.target.closest('.cc-blocker-close')) return;
    isDragging = true;
    pointerMoved = false;
    pointerStartX = e.touches[0].clientX;
    pointerStartY = e.touches[0].clientY;
    dragOffsetX = e.touches[0].clientX - parseInt(overlay.style.left, 10);
    dragOffsetY = e.touches[0].clientY - parseInt(overlay.style.top, 10);
    e.preventDefault();
  }

  function onResizeStart(e) {
    isResizing = true;
    pointerMoved = true;
    resizeStartX = e.clientX;
    resizeStartY = e.clientY;
    resizeStartW = overlay.offsetWidth;
    resizeStartH = overlay.offsetHeight;
    e.stopPropagation();
    e.preventDefault();
  }

  function onTouchResizeStart(e) {
    isResizing = true;
    pointerMoved = true;
    resizeStartX = e.touches[0].clientX;
    resizeStartY = e.touches[0].clientY;
    resizeStartW = overlay.offsetWidth;
    resizeStartH = overlay.offsetHeight;
    e.stopPropagation();
    e.preventDefault();
  }

  function onMouseMove(e) {
    if (isDragging) {
      if (Math.abs(e.clientX - pointerStartX) > 3 || Math.abs(e.clientY - pointerStartY) > 3) pointerMoved = true;
      if (pointerMoved) moveOverlay(e.clientX, e.clientY);
    }
    if (isResizing) resizeOverlay(e.clientX, e.clientY);
  }

  function onTouchMove(e) {
    if (isDragging) {
      const touch = e.touches[0];
      if (Math.abs(touch.clientX - pointerStartX) > 3 || Math.abs(touch.clientY - pointerStartY) > 3) pointerMoved = true;
      if (pointerMoved) moveOverlay(touch.clientX, touch.clientY);
    }
    if (isResizing) resizeOverlay(e.touches[0].clientX, e.touches[0].clientY);
    if (isDragging || isResizing) e.preventDefault();
  }

  function moveOverlay(cx, cy) {
    const w = overlay.offsetWidth;
    const h = overlay.offsetHeight;
    overlay.style.left = `${clamp(cx - dragOffsetX, 0, window.innerWidth - w)}px`;
    overlay.style.top = `${clamp(cy - dragOffsetY, 0, window.innerHeight - h)}px`;
  }

  function resizeOverlay(cx, cy) {
    const left = parseInt(overlay.style.left, 10);
    const top = parseInt(overlay.style.top, 10);
    overlay.style.width = `${Math.round(clamp(resizeStartW + cx - resizeStartX, 80, window.innerWidth - left))}px`;
    overlay.style.height = `${Math.round(clamp(resizeStartH + cy - resizeStartY, 24, window.innerHeight - top))}px`;
  }

  function finishPointerAction() {
    if (isDragging || isResizing) {
      ignoreNextClick = pointerMoved;
      if (pointerMoved) saveState();
    }
    isDragging = false;
    isResizing = false;
    pointerMoved = false;
  }

  function onMouseUp() {
    finishPointerAction();
  }

  function onTouchEnd() {
    finishPointerAction();
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (!overlay) return;
    if (msg.type === 'toggle') {
      setVisible(msg.visible);
    }
    if (msg.type === 'reset') {
      const pos = getDefaultPosition(overlay.offsetWidth, overlay.offsetHeight);
      overlay.style.left = `${pos.x}px`;
      overlay.style.top = `${pos.y}px`;
      saveState();
    }
    if (msg.type === 'resize') {
      overlay.style.width = `${msg.width}px`;
      overlay.style.height = `${msg.height}px`;
      saveState();
    }
    if (msg.type === 'style') {
      currentStyle = msg.style;
      applyVisual(currentStyle, currentColor);
      updateActiveControls();
      chrome.storage.local.set({ [STYLE_KEY]: currentStyle });
    }
    if (msg.type === 'color') {
      currentColor = msg.color;
      applyVisual(currentStyle, currentColor);
      updateActiveControls();
      chrome.storage.local.set({ [COLOR_KEY]: currentColor });
    }
  });

  getState((state, style, color) => {
    createOverlay(state, style, color);
  });
})();
