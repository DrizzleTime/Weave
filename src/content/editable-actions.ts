import {
  CheckEnglishGrammarResponse,
  CONTENT_MESSAGE,
  BACKGROUND_MESSAGE,
  TranslateToEnglishResponse,
} from '@/shared/types';

type EditableTarget =
  | { kind: 'input'; el: HTMLInputElement }
  | { kind: 'textarea'; el: HTMLTextAreaElement }
  | { kind: 'contenteditable'; el: HTMLElement };

type EditableScope =
  | { mode: 'all' }
  | { mode: 'selection'; start: number; end: number }
  | { mode: 'selection'; range: Range };

export function initEditableActions(options: { canRun: () => boolean }) {
  let lastTarget: EditableTarget | null = null;
  let lastPoint: { x: number; y: number } | null = null;
  let isWorking = false;

  const ui = createEditableUI();

  document.addEventListener(
    'contextmenu',
    (event) => {
      const target = findEditableTarget(event.target);
      if (!target) return;
      lastTarget = target;
      lastPoint = { x: event.clientX, y: event.clientY };
    },
    true
  );

  async function runTranslate() {
    if (isWorking) return;
    if (!options.canRun()) {
      ui.toast('Weave 未启用或本页不生效');
      return;
    }

    const target = lastTarget ?? findEditableTarget(document.activeElement);
    if (!target) {
      ui.toast('未找到输入框');
      return;
    }

    const { text, scope } = readEditableText(target);
    if (!text.trim()) {
      ui.toast('内容为空');
      return;
    }

    isWorking = true;
    ui.toast('翻译中...');
    try {
      const res = (await chrome.runtime.sendMessage({
        type: BACKGROUND_MESSAGE.TRANSLATE_TO_ENGLISH,
        payload: { text },
      })) as TranslateToEnglishResponse;

      if (res?.error) {
        ui.toast(res.error);
        return;
      }

      const english = (res?.english ?? '').trim();
      if (!english) {
        ui.toast('没有得到翻译结果');
        return;
      }

      replaceEditableText(target, scope, english);
      ui.toast('已替换为英文');
    } catch (error) {
      console.error('Weave translate failed:', error);
      ui.toast('翻译失败');
    } finally {
      isWorking = false;
    }
  }

  async function runCheck() {
    if (isWorking) return;
    if (!options.canRun()) {
      ui.toast('Weave 未启用或本页不生效');
      return;
    }

    const target = lastTarget ?? findEditableTarget(document.activeElement);
    if (!target) {
      ui.toast('未找到输入框');
      return;
    }

    const { text, scope } = readEditableText(target);
    if (!text.trim()) {
      ui.toast('内容为空');
      return;
    }

    isWorking = true;
    ui.toast('检查中...');
    try {
      const res = (await chrome.runtime.sendMessage({
        type: BACKGROUND_MESSAGE.CHECK_ENGLISH_GRAMMAR,
        payload: { text },
      })) as CheckEnglishGrammarResponse;

      if (res?.error) {
        ui.toast(res.error);
        return;
      }

      const correctedText = (res?.correctedText ?? '').trim();
      const suggestions = Array.isArray(res?.suggestions) ? res.suggestions : [];
      if (!correctedText) {
        ui.toast('没有得到修订结果');
        return;
      }

      ui.showPanel({
        correctedText,
        suggestions,
        point: lastPoint,
        onApply: () => {
          replaceEditableText(target, scope, correctedText);
          ui.hidePanel();
          ui.toast('已替换为修订版');
        },
      });
    } catch (error) {
      console.error('Weave grammar check failed:', error);
      ui.toast('检查失败');
    } finally {
      isWorking = false;
    }
  }

  return {
    handleCommand(type: typeof CONTENT_MESSAGE.CONTEXT_TRANSLATE | typeof CONTENT_MESSAGE.CONTEXT_CHECK) {
      if (type === CONTENT_MESSAGE.CONTEXT_TRANSLATE) void runTranslate();
      if (type === CONTENT_MESSAGE.CONTEXT_CHECK) void runCheck();
    },
  };
}

function findEditableTarget(target: EventTarget | Element | null): EditableTarget | null {
  if (!target) return null;

  const el = target instanceof Element ? target : target instanceof Node ? target.parentElement : null;
  if (!el) return null;

  if (el instanceof HTMLTextAreaElement) return { kind: 'textarea', el };

  if (el instanceof HTMLInputElement) {
    if (!isTextLikeInput(el)) return null;
    return { kind: 'input', el };
  }

  const ce = el.closest('[contenteditable]:not([contenteditable="false"])');
  if (ce instanceof HTMLElement) return { kind: 'contenteditable', el: ce };

  return null;
}

function isTextLikeInput(input: HTMLInputElement): boolean {
  const type = (input.type || 'text').toLowerCase();
  return (
    type === 'text' ||
    type === 'search' ||
    type === 'url' ||
    type === 'email' ||
    type === 'tel' ||
    type === 'password' ||
    type === 'number'
  );
}

function readEditableText(target: EditableTarget): { text: string; scope: EditableScope } {
  if (target.kind === 'input' || target.kind === 'textarea') {
    const el = target.el;
    const value = el.value ?? '';
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (typeof start === 'number' && typeof end === 'number' && start !== end) {
      return { text: value.slice(start, end), scope: { mode: 'selection', start, end } };
    }
    return { text: value, scope: { mode: 'all' } };
  }

  const el = target.el;
  const sel = window.getSelection();
  if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
    const anchor = sel.anchorNode;
    const focus = sel.focusNode;
    if (anchor && focus && el.contains(anchor) && el.contains(focus)) {
      const range = sel.getRangeAt(0).cloneRange();
      const text = sel.toString();
      if (text.trim()) return { text, scope: { mode: 'selection', range } };
    }
  }

  return { text: el.innerText || '', scope: { mode: 'all' } };
}

function replaceEditableText(target: EditableTarget, scope: EditableScope, replacement: string) {
  if (target.kind === 'input' || target.kind === 'textarea') {
    const el = target.el;
    el.focus();

    if (scope.mode === 'all') {
      el.value = replacement;
      dispatchTextControlInput(el);
      return;
    }

    if ('start' in scope) {
      const value = el.value ?? '';
      el.value = value.slice(0, scope.start) + replacement + value.slice(scope.end);
      try {
        el.setSelectionRange(scope.start, scope.start + replacement.length);
      } catch {
      }
      dispatchTextControlInput(el);
      return;
    }

    el.value = replacement;
    dispatchTextControlInput(el);
    return;
  }

  const el = target.el;
  el.focus();

  if (scope.mode === 'all') {
    el.innerText = replacement;
    dispatchContentEditableInput(el);
    return;
  }

  if ('range' in scope) {
    const sel = window.getSelection();
    if (!sel) {
      el.innerText = replacement;
      dispatchContentEditableInput(el);
      return;
    }

    sel.removeAllRanges();
    sel.addRange(scope.range);

    const range = sel.getRangeAt(0);
    range.deleteContents();

    const textNode = document.createTextNode(replacement);
    range.insertNode(textNode);

    const after = document.createRange();
    after.setStartAfter(textNode);
    after.collapse(true);
    sel.removeAllRanges();
    sel.addRange(after);

    dispatchContentEditableInput(el);
    return;
  }

  el.innerText = replacement;
  dispatchContentEditableInput(el);
}

function dispatchTextControlInput(el: HTMLInputElement | HTMLTextAreaElement) {
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

function dispatchContentEditableInput(el: HTMLElement) {
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

function createEditableUI() {
  let toastEl: HTMLDivElement | null = null;
  let toastTimer: number | null = null;

  let panelEl: HTMLDivElement | null = null;
  let panelCorrectedEl: HTMLTextAreaElement | null = null;
  let panelListEl: HTMLUListElement | null = null;
  let panelApplyBtn: HTMLButtonElement | null = null;
  let panelCloseBtn: HTMLButtonElement | null = null;
  let panelOnApply: (() => void) | null = null;

  function ensureToast() {
    if (toastEl) return toastEl;
    toastEl = document.createElement('div');
    toastEl.style.cssText = [
      'position: fixed',
      'z-index: 2147483647',
      'left: 50%',
      'bottom: 24px',
      'transform: translateX(-50%)',
      'background: rgba(0, 0, 0, 0.82)',
      'color: #fff',
      'padding: 8px 12px',
      'border-radius: 8px',
      'font-size: 12px',
      'max-width: min(520px, calc(100vw - 24px))',
      'white-space: pre-wrap',
      'display: none',
    ].join(';');
    document.body.appendChild(toastEl);
    return toastEl;
  }

  function toast(text: string) {
    const el = ensureToast();
    el.textContent = text;
    el.style.display = 'block';
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      if (toastEl) toastEl.style.display = 'none';
    }, 1800);
  }

  function ensurePanel() {
    if (panelEl) return;

    panelEl = document.createElement('div');
    panelEl.style.cssText = [
      'position: fixed',
      'z-index: 2147483647',
      'width: min(520px, calc(100vw - 24px))',
      'max-height: min(520px, calc(100vh - 24px))',
      'background: #fff',
      'border: 1px solid rgba(0,0,0,0.12)',
      'border-radius: 12px',
      'box-shadow: 0 10px 30px rgba(0,0,0,0.18)',
      'overflow: hidden',
      'display: none',
      'font-family: -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif',
    ].join(';');

    const header = document.createElement('div');
    header.style.cssText = [
      'display: flex',
      'align-items: center',
      'justify-content: space-between',
      'padding: 10px 12px',
      'background: #f5f7fb',
      'border-bottom: 1px solid rgba(0,0,0,0.08)',
      'font-size: 13px',
      'font-weight: 600',
      'color: #111',
    ].join(';');
    header.textContent = 'Weave 英文检查';

    panelCloseBtn = document.createElement('button');
    panelCloseBtn.type = 'button';
    panelCloseBtn.textContent = '×';
    panelCloseBtn.style.cssText = [
      'margin-left: 12px',
      'width: 28px',
      'height: 28px',
      'border: none',
      'border-radius: 8px',
      'background: transparent',
      'color: #555',
      'font-size: 18px',
      'line-height: 28px',
      'cursor: pointer',
    ].join(';');
    panelCloseBtn.addEventListener('click', () => hidePanel());
    header.appendChild(panelCloseBtn);

    const body = document.createElement('div');
    body.style.cssText = [
      'padding: 12px',
      'overflow: auto',
      'max-height: 440px',
    ].join(';');

    const correctedTitle = document.createElement('div');
    correctedTitle.textContent = '修订版';
    correctedTitle.style.cssText = 'font-size: 12px; color: #555; margin-bottom: 6px;';

    panelCorrectedEl = document.createElement('textarea');
    panelCorrectedEl.readOnly = true;
    panelCorrectedEl.style.cssText = [
      'width: 100%',
      'box-sizing: border-box',
      'min-height: 120px',
      'padding: 10px',
      'border-radius: 10px',
      'border: 1px solid rgba(0,0,0,0.12)',
      'background: #fff',
      'font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, \"Liberation Mono\", \"Courier New\", monospace',
      'font-size: 12px',
      'line-height: 1.4',
      'resize: vertical',
    ].join(';');

    const suggestionsTitle = document.createElement('div');
    suggestionsTitle.textContent = '建议';
    suggestionsTitle.style.cssText = 'font-size: 12px; color: #555; margin: 12px 0 6px;';

    panelListEl = document.createElement('ul');
    panelListEl.style.cssText = [
      'margin: 0',
      'padding-left: 18px',
      'font-size: 12px',
      'color: #333',
      'line-height: 1.45',
    ].join(';');

    body.appendChild(correctedTitle);
    body.appendChild(panelCorrectedEl);
    body.appendChild(suggestionsTitle);
    body.appendChild(panelListEl);

    const footer = document.createElement('div');
    footer.style.cssText = [
      'display: flex',
      'gap: 8px',
      'justify-content: flex-end',
      'padding: 10px 12px',
      'border-top: 1px solid rgba(0,0,0,0.08)',
      'background: #fff',
    ].join(';');

    panelApplyBtn = document.createElement('button');
    panelApplyBtn.type = 'button';
    panelApplyBtn.textContent = '替换为修订版';
    panelApplyBtn.style.cssText = [
      'padding: 8px 10px',
      'border-radius: 10px',
      'border: 1px solid rgba(0,0,0,0.12)',
      'background: #1677ff',
      'color: #fff',
      'font-size: 12px',
      'cursor: pointer',
    ].join(';');
    panelApplyBtn.addEventListener('click', () => {
      if (panelOnApply) panelOnApply();
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = '关闭';
    closeBtn.style.cssText = [
      'padding: 8px 10px',
      'border-radius: 10px',
      'border: 1px solid rgba(0,0,0,0.12)',
      'background: #fff',
      'color: #111',
      'font-size: 12px',
      'cursor: pointer',
    ].join(';');
    closeBtn.addEventListener('click', () => hidePanel());

    footer.appendChild(closeBtn);
    footer.appendChild(panelApplyBtn);

    panelEl.appendChild(header);
    panelEl.appendChild(body);
    panelEl.appendChild(footer);
    document.body.appendChild(panelEl);
  }

  function showPanel(args: {
    correctedText: string;
    suggestions: { message: string; type?: string }[];
    point: { x: number; y: number } | null;
    onApply: () => void;
  }) {
    ensurePanel();
    if (!panelEl || !panelCorrectedEl || !panelListEl) return;

    panelOnApply = args.onApply;
    panelCorrectedEl.value = args.correctedText;

    panelListEl.innerHTML = '';
    const items = args.suggestions.length > 0 ? args.suggestions : [{ message: '未发现明显问题', type: 'other' }];
    for (const item of items) {
      const li = document.createElement('li');
      li.textContent = item.message;
      panelListEl.appendChild(li);
    }

    positionPanel(panelEl, args.point);
    panelEl.style.display = 'block';
  }

  function hidePanel() {
    if (!panelEl) return;
    panelEl.style.display = 'none';
    panelOnApply = null;
  }

  function positionPanel(el: HTMLElement, point: { x: number; y: number } | null) {
    const margin = 12;
    const width = el.getBoundingClientRect().width || 520;
    const height = el.getBoundingClientRect().height || 360;

    const x = point ? point.x + 12 : window.innerWidth - width - margin;
    const y = point ? point.y + 12 : window.innerHeight - height - margin;

    let left = Math.max(margin, Math.min(x, window.innerWidth - width - margin));
    let top = Math.max(margin, Math.min(y, window.innerHeight - height - margin));

    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  }

  return { toast, showPanel, hidePanel };
}
