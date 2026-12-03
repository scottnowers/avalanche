/**
 * Element picker / zapper. Injected on demand; builds its UI inside a closed
 * shadow root with hard-coded styles so hostile pages cannot interfere.
 * Blue outline = candidate, orange = locked (the two-portal rule).
 */

const FLAG = '__avalanchePickerActive';

interface PickerWindow extends Window {
  [FLAG]?: () => void;
}

const pickerWindow = window as PickerWindow;

// Re-injection while active tears the picker down (toolbar button as toggle).
if (pickerWindow[FLAG]) {
  pickerWindow[FLAG]();
} else {
  initPicker();
}

function initPicker(): void {
  const COLORS = {
    blue: '#4EB3E8',
    blueDark: '#1A6FA0',
    blueTint: 'rgba(78, 179, 232, 0.15)',
    orange: '#F17A2E',
    orangeDark: '#B85E1A',
    orangeTint: 'rgba(241, 122, 46, 0.12)',
    panelBg: '#1C2126',
    panelText: '#C8E9F7',
    textDim: '#94A3B8',
    textFaint: '#4A5568',
    border: '#2D3748',
    amber: '#F59E0B',
  };

  const MONO = `'JetBrains Mono', ui-monospace, Menlo, monospace`;

  const host = document.createElement('avalanche-picker');
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;';
  const root = host.attachShadow({ mode: 'closed' });

  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    :host { all: initial; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    .box { position: fixed; pointer-events: none; display: none; }
    .box.candidate { border: 2px solid ${COLORS.blue}; background: ${COLORS.blueTint}; }
    .box.locked { border: 2px solid ${COLORS.orange}; background: ${COLORS.orangeTint}; }
    .tag {
      position: absolute; top: -22px; left: -2px; white-space: nowrap;
      font: 11px ${MONO}; color: #fff; background: ${COLORS.panelBg};
      padding: 2px 6px; border: 1px solid ${COLORS.border};
    }
    .panel {
      position: fixed; left: 50%; transform: translateX(-50%); bottom: 24px;
      width: 440px; max-width: calc(100vw - 32px);
      background: ${COLORS.panelBg}; border: 1px solid ${COLORS.blue};
      border-left: 3px solid ${COLORS.blue}; border-radius: 2px;
      pointer-events: auto; padding: 12px 14px; cursor: default;
      box-shadow: 0 4px 24px rgba(0,0,0,0.5);
    }
    .titlebar {
      display: flex; align-items: center; gap: 8px; margin-bottom: 10px;
      font: 600 11px ${MONO}; letter-spacing: 0.12em; color: ${COLORS.textDim};
      cursor: grab; user-select: none;
    }
    .titlebar .close {
      margin-left: auto; cursor: pointer; color: ${COLORS.textDim};
      font: 14px ${MONO}; background: none; border: none; padding: 2px 6px;
    }
    .titlebar .close:hover { color: #fff; }
    .readout {
      font: 12px ${MONO}; color: ${COLORS.panelText}; word-break: break-all;
      min-height: 30px; max-height: 60px; overflow-y: auto; margin-bottom: 10px;
      line-height: 1.4;
    }
    .controls { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
    .scope-label { font: 600 11px ${MONO}; letter-spacing: 0.1em; color: ${COLORS.textDim}; }
    .step {
      background: transparent; border: 1px solid ${COLORS.border}; color: ${COLORS.panelText};
      font: 12px ${MONO}; width: 26px; height: 22px; cursor: pointer; border-radius: 2px;
    }
    .step:hover { border-color: ${COLORS.blue}; }
    .step:disabled { opacity: 0.35; cursor: default; }
    .depth { font: 11px ${MONO}; color: ${COLORS.textDim}; }
    .matches { font: 11px ${MONO}; color: ${COLORS.textDim}; margin-left: auto; }
    .matches.many { color: ${COLORS.amber}; }
    .buttons { display: flex; gap: 8px; }
    .btn {
      font: 600 12px ${MONO}; letter-spacing: 0.08em; text-transform: uppercase;
      border: none; border-radius: 2px; padding: 8px 14px; cursor: pointer; color: #fff;
    }
    .btn.preview { background: ${COLORS.blue}; }
    .btn.preview:hover { background: ${COLORS.blueDark}; }
    .btn.preview.active { background: ${COLORS.blueDark}; }
    .btn.contain { background: ${COLORS.orange}; }
    .btn.contain:hover { background: ${COLORS.orangeDark}; }
    .btn.ghost {
      background: transparent; border: 1px solid ${COLORS.border}; color: ${COLORS.panelText};
    }
    .btn.ghost:hover { border-color: ${COLORS.textDim}; }
    .btn:disabled { opacity: 0.4; cursor: default; }
    .hint { font: 10px ${MONO}; color: ${COLORS.textFaint}; margin-top: 8px; }
    .flash { font: 12px ${MONO}; color: ${COLORS.panelText}; padding: 8px 0; }
  `);
  root.adoptedStyleSheets = [sheet];

  const candidateBox = document.createElement('div');
  candidateBox.className = 'box candidate';
  const candidateTag = document.createElement('div');
  candidateTag.className = 'tag';
  candidateBox.appendChild(candidateTag);

  const lockedBox = document.createElement('div');
  lockedBox.className = 'box locked';

  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.innerHTML = `
    <div class="titlebar">
      <span>AVALANCHE · SPECIMEN SELECTION</span>
      <button class="close" title="Cancel">✕</button>
    </div>
    <div class="readout">Point at an element. Click to lock the specimen.</div>
    <div class="controls">
      <span class="scope-label">SCOPE</span>
      <button class="step up" title="Widen selection">▲</button>
      <button class="step down" title="Narrow selection">▼</button>
      <span class="depth"></span>
      <span class="matches"></span>
    </div>
    <div class="buttons">
      <button class="btn preview" disabled>PREVIEW</button>
      <button class="btn ghost zap" disabled>ZAP</button>
      <button class="btn contain" disabled>CONTAIN</button>
    </div>
    <div class="hint">CLICK lock · ↑↓ scope · ENTER contain · ESC cancel</div>
  `;

  root.append(candidateBox, lockedBox, panel);
  document.documentElement.appendChild(host);

  const readout = panel.querySelector('.readout') as HTMLElement;
  const depthEl = panel.querySelector('.depth') as HTMLElement;
  const matchesEl = panel.querySelector('.matches') as HTMLElement;
  const btnUp = panel.querySelector('.step.up') as HTMLButtonElement;
  const btnDown = panel.querySelector('.step.down') as HTMLButtonElement;
  const btnPreview = panel.querySelector('.btn.preview') as HTMLButtonElement;
  const btnZap = panel.querySelector('.btn.zap') as HTMLButtonElement;
  const btnContain = panel.querySelector('.btn.contain') as HTMLButtonElement;
  const btnClose = panel.querySelector('.close') as HTMLButtonElement;

  let candidate: Element | null = null;
  let chain: Element[] = [];
  let chainIndex = 0;
  let locked = false;
  let previewStyle: HTMLStyleElement | null = null;
  let rafPending = false;

  // ---- selector generation ------------------------------------------------

  function cssEscape(value: string): string {
    return CSS.escape(value);
  }

  function selectorFor(el: Element): string {
    if (el.id && document.querySelectorAll(`#${cssEscape(el.id)}`).length === 1) {
      return `#${cssEscape(el.id)}`;
    }
    const tag = el.tagName.toLowerCase();
    const classes = [...el.classList]
      .filter((c) => !/^(avalanche|js-focus|focus-visible)/.test(c))
      .slice(0, 3);
    if (classes.length > 0) {
      const sel = `${tag}.${classes.map(cssEscape).join('.')}`;
      if (document.querySelectorAll(sel).length <= 8) return sel;
    }
    // Positional fallback: tag:nth-of-type chain up to a stable ancestor.
    const parts: string[] = [];
    let node: Element | null = el;
    while (node && node !== document.body && parts.length < 5) {
      let part = node.tagName.toLowerCase();
      if (node.id) {
        parts.unshift(`#${cssEscape(node.id)}`);
        break;
      }
      const parent: Element | null = node.parentElement;
      if (parent) {
        const siblings = [...parent.children].filter((c) => c.tagName === node!.tagName);
        if (siblings.length > 1) {
          part += `:nth-of-type(${siblings.indexOf(node) + 1})`;
        }
      }
      parts.unshift(part);
      node = parent;
    }
    return parts.join(' > ');
  }

  function buildChain(el: Element): Element[] {
    const out: Element[] = [];
    let node: Element | null = el;
    while (node && node !== document.documentElement && node !== document.body) {
      out.push(node);
      node = node.parentElement;
    }
    return out;
  }

  // ---- geometry -----------------------------------------------------------

  function positionBox(box: HTMLElement, el: Element): void {
    const rect = el.getBoundingClientRect();
    box.style.display = 'block';
    box.style.left = `${rect.left - 2}px`;
    box.style.top = `${rect.top - 2}px`;
    box.style.width = `${rect.width + 4}px`;
    box.style.height = `${rect.height + 4}px`;
  }

  function describe(el: Element): string {
    const rect = el.getBoundingClientRect();
    const cls = el.classList.length > 0 ? `.${[...el.classList].slice(0, 2).join('.')}` : '';
    return `${el.tagName.toLowerCase()}${cls} · ${Math.round(rect.width)}×${Math.round(rect.height)}`;
  }

  function refreshBoxes(): void {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      const current = chain[chainIndex];
      if (locked && current) positionBox(lockedBox, current);
      else if (candidate) positionBox(candidateBox, candidate);
    });
  }

  // ---- selection state ----------------------------------------------------

  function currentSelector(): string | null {
    const el = chain[chainIndex];
    return el ? selectorFor(el) : null;
  }

  function updatePanel(): void {
    const selector = currentSelector();
    if (!locked || !selector) return;
    const el = chain[chainIndex]!;
    readout.textContent = selector;
    depthEl.textContent = `${chainIndex + 1} / ${chain.length}`;
    const count = document.querySelectorAll(selector).length;
    matchesEl.textContent = `MATCHES ${count} ELEMENT${count === 1 ? '' : 'S'}`;
    matchesEl.classList.toggle('many', count > 10);
    btnUp.disabled = chainIndex >= chain.length - 1;
    btnDown.disabled = chainIndex <= 0;
    positionBox(lockedBox, el);
    candidateBox.style.display = 'none';
    if (previewStyle) applyPreview(true);
  }

  function lock(el: Element): void {
    locked = true;
    chain = buildChain(el);
    chainIndex = 0;
    btnPreview.disabled = false;
    btnZap.disabled = false;
    btnContain.disabled = false;
    updatePanel();
  }

  function applyPreview(on: boolean): void {
    previewStyle?.remove();
    previewStyle = null;
    if (on) {
      const selector = currentSelector();
      if (!selector) return;
      previewStyle = document.createElement('style');
      previewStyle.textContent = `${selector} { display: none !important; }`;
      document.documentElement.appendChild(previewStyle);
      lockedBox.style.display = 'none';
    }
    btnPreview.classList.toggle('active', on);
  }

  // ---- teardown -----------------------------------------------------------

  function teardown(): void {
    previewStyle?.remove();
    document.removeEventListener('mousemove', onMove, true);
    document.removeEventListener('mousemove', onDragMove);
    document.removeEventListener('mouseup', onDragEnd);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('scroll', refreshBoxes, true);
    window.removeEventListener('resize', refreshBoxes, true);
    host.remove();
    delete pickerWindow[FLAG];
  }
  pickerWindow[FLAG] = teardown;

  function finish(persist: boolean): void {
    const selector = currentSelector();
    if (!selector) return;
    previewStyle?.remove();
    previewStyle = null;
    const style = document.createElement('style');
    style.textContent = `${selector} { display: none !important; }`;
    document.documentElement.appendChild(style);

    const done = (): void => {
      const buttons = panel.querySelector('.buttons') as HTMLElement;
      const hint = panel.querySelector('.hint') as HTMLElement;
      buttons.style.display = 'none';
      hint.style.display = 'none';
      const flash = document.createElement('div');
      flash.className = 'flash';
      flash.textContent = 'SPECIMEN CONTAINED. IT WILL NOT BE MISSED.';
      panel.appendChild(flash);
      lockedBox.style.display = 'none';
      candidateBox.style.display = 'none';
      setTimeout(teardown, 1200);
    };

    if (persist) {
      chrome.runtime
        .sendMessage({
          type: 'pickerSave',
          hostname: location.hostname.replace(/^www\./, ''),
          selector,
        })
        .then(done)
        .catch(done);
    } else {
      done();
    }
  }

  // ---- events -------------------------------------------------------------

  function onMove(event: MouseEvent): void {
    if (locked) return;
    const path = document.elementsFromPoint(event.clientX, event.clientY);
    const el = path.find((e) => e !== host && !host.contains(e));
    if (!el || el === candidate) return;
    if (el === document.documentElement || el === document.body) {
      candidate = null;
      candidateBox.style.display = 'none';
      return;
    }
    candidate = el;
    candidateTag.textContent = describe(el);
    positionBox(candidateBox, el);
  }

  function onClick(event: MouseEvent): void {
    const composed = event.composedPath();
    if (composed.includes(panel)) return;
    event.preventDefault();
    event.stopPropagation();
    if (!locked && candidate) {
      lock(candidate);
    } else if (locked) {
      // Re-lock on a new element.
      const path = document.elementsFromPoint(event.clientX, event.clientY);
      const el = path.find((e) => e !== host && !host.contains(e));
      if (el && el !== document.documentElement && el !== document.body) {
        applyPreview(false);
        lock(el);
      }
    }
  }

  function onKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      teardown();
    } else if (locked && event.key === 'ArrowUp') {
      event.preventDefault();
      if (chainIndex < chain.length - 1) {
        chainIndex += 1;
        updatePanel();
      }
    } else if (locked && event.key === 'ArrowDown') {
      event.preventDefault();
      if (chainIndex > 0) {
        chainIndex -= 1;
        updatePanel();
      }
    } else if (locked && event.key === 'Enter') {
      event.preventDefault();
      finish(true);
    }
  }

  btnUp.addEventListener('click', () => {
    if (chainIndex < chain.length - 1) {
      chainIndex += 1;
      updatePanel();
    }
  });
  btnDown.addEventListener('click', () => {
    if (chainIndex > 0) {
      chainIndex -= 1;
      updatePanel();
    }
  });
  btnPreview.addEventListener('click', () => applyPreview(previewStyle === null));
  btnZap.addEventListener('click', () => finish(false));
  btnContain.addEventListener('click', () => finish(true));
  btnClose.addEventListener('click', teardown);

  // Simple drag for the panel.
  let dragOffset: { x: number; y: number } | null = null;
  const titlebar = panel.querySelector('.titlebar') as HTMLElement;
  titlebar.addEventListener('mousedown', (e) => {
    if ((e.target as HTMLElement).classList.contains('close')) return;
    const rect = panel.getBoundingClientRect();
    dragOffset = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    e.preventDefault();
  });
  function onDragMove(e: MouseEvent): void {
    if (!dragOffset) return;
    panel.style.left = `${e.clientX - dragOffset.x + panel.offsetWidth / 2}px`;
    panel.style.bottom = 'auto';
    panel.style.top = `${e.clientY - dragOffset.y}px`;
  }
  function onDragEnd(): void {
    dragOffset = null;
  }
  document.addEventListener('mousemove', onDragMove);
  document.addEventListener('mouseup', onDragEnd);

  document.addEventListener('mousemove', onMove, true);
  document.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('scroll', refreshBoxes, true);
  window.addEventListener('resize', refreshBoxes, true);
}
