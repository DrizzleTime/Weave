import { BACKGROUND_MESSAGE, TranslateToChineseResponse } from '@/shared/types';
import { WEAVE_CLASS } from '@/shared/constants';

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function getSelectionRect(): DOMRect | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return null;
  return selection.getRangeAt(0).getBoundingClientRect();
}

function applyPopupPosition(
  popup: HTMLDivElement,
  options: {
    rect: DOMRect | null;
    width: number;
    height: number;
    offsetY?: number;
    centerX?: number;
    centerY?: number;
  }
) {
  const { rect, width, height, offsetY = 8 } = options;
  let left = rect ? rect.left : (options.centerX ?? window.innerWidth / 2 - width / 2);
  let top = rect ? rect.bottom + offsetY : (options.centerY ?? window.innerHeight / 2 - height / 2);

  if (left + width > window.innerWidth - 16) {
    left = window.innerWidth - width - 16;
  }
  left = clamp(left, 16, Math.max(16, window.innerWidth - width - 16));

  if (top + height > window.innerHeight - 16) {
    if (rect) {
      top = rect.top - height - offsetY;
    } else {
      top = window.innerHeight - height - 16;
    }
  }
  top = clamp(top, 16, Math.max(16, window.innerHeight - height - 16));

  popup.style.left = `${left}px`;
  popup.style.top = `${top}px`;
}

export type ContentUI = {
  showLoading: (text?: string) => void;
  hideLoading: () => void;
  initSentencePopupActions: () => void;
  handleTranslateToChinese: (text: string) => Promise<void>;
};

export function createContentUI(): ContentUI {
  let loadingIndicator: HTMLDivElement | null = null;
  let translatePopup: HTMLDivElement | null = null;
  let sentencePopup: HTMLDivElement | null = null;
  let sentenceActionsInited = false;

  function createLoadingIndicator(): HTMLDivElement {
    if (loadingIndicator) return loadingIndicator;

    const indicator = document.createElement('div');
    indicator.className = 'weave-loading-indicator';
    indicator.innerHTML = `
      <div class="weave-loading-spinner"></div>
      <span class="weave-loading-text">Weave 分析中...</span>
    `;
    indicator.style.cssText = `
      position: fixed;
      bottom: 20px;
      right: 20px;
      z-index: 2147483646;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 16px;
      background: rgba(255, 255, 255, 0.95);
      border-radius: 20px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 13px;
      color: #333;
      opacity: 0;
      transform: translateY(10px);
      transition: opacity 0.2s ease, transform 0.2s ease;
      pointer-events: none;
    `;

    const style = document.createElement('style');
    style.textContent = `
      .weave-loading-spinner {
        width: 16px;
        height: 16px;
        border: 2px solid #e0e0e0;
        border-top-color: #1890ff;
        border-radius: 50%;
        animation: weave-spin 0.8s linear infinite;
      }
      @keyframes weave-spin {
        to { transform: rotate(360deg); }
      }
    `;

    document.head.appendChild(style);
    document.body.appendChild(indicator);
    loadingIndicator = indicator;
    return indicator;
  }

  function showLoading(text?: string) {
    const indicator = createLoadingIndicator();
    if (text) {
      const textEl = indicator.querySelector('.weave-loading-text');
      if (textEl) textEl.textContent = text;
    }
    indicator.style.opacity = '1';
    indicator.style.transform = 'translateY(0)';
  }

  function hideLoading() {
    if (!loadingIndicator) return;
    loadingIndicator.style.opacity = '0';
    loadingIndicator.style.transform = 'translateY(10px)';
  }

  function createTranslatePopup(): HTMLDivElement {
    if (translatePopup) return translatePopup;

    const popup = document.createElement('div');
    popup.className = 'weave-translate-popup';
    popup.style.cssText = `
      position: fixed;
      z-index: 2147483647;
      max-width: 400px;
      min-width: 200px;
      background: white;
      border-radius: 12px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
      padding: 16px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 14px;
      line-height: 1.6;
      color: #333;
      display: none;
    `;

    document.body.appendChild(popup);
    translatePopup = popup;

    document.addEventListener('click', (event) => {
      if (translatePopup && !translatePopup.contains(event.target as Node)) {
        translatePopup.style.display = 'none';
      }
    });

    return popup;
  }

  function createSentencePopup(): HTMLDivElement {
    if (sentencePopup) return sentencePopup;

    const popup = document.createElement('div');
    popup.className = WEAVE_CLASS.SENTENCE_POPUP;
    popup.style.cssText = `
      position: fixed;
      z-index: 2147483647;
      max-width: 520px;
      min-width: 260px;
      background: white;
      border-radius: 12px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
      padding: 16px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 14px;
      line-height: 1.6;
      color: #333;
      display: none;
    `;

    document.body.appendChild(popup);
    sentencePopup = popup;

    document.addEventListener('click', (event) => {
      if (sentencePopup && !sentencePopup.contains(event.target as Node)) {
        sentencePopup.style.display = 'none';
      }
    });

    return popup;
  }

  function showSentencePopup(anchor: HTMLElement, chinese: string, english: string, explanation: string) {
    const popup = createSentencePopup();

    applyPopupPosition(popup, {
      rect: anchor.getBoundingClientRect(),
      width: 480,
      height: 280,
      offsetY: 8,
    });

    popup.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
        <span style="font-weight: 600; color: #1890ff;">语句解释</span>
        <button class="weave-sentence-popup-close" style="border: none; background: none; font-size: 18px; cursor: pointer; color: #999; padding: 0; line-height: 1;">×</button>
      </div>
      <div style="font-size: 12px; color: #666; margin-bottom: 10px; padding: 10px; background: #fafafa; border-radius: 8px; max-height: 90px; overflow: auto;">
        ${escapeHtml(chinese)}
      </div>
      <div style="font-size: 14px; color: #111; padding: 12px; background: #f0f7ff; border-radius: 8px; max-height: 120px; overflow: auto;">
        ${escapeHtml(english)}
      </div>
      ${
        explanation
          ? `<div style="margin-top: 10px; font-size: 12px; color: #333; padding: 10px; background: #fffbe6; border-radius: 8px; max-height: 120px; overflow: auto;">
               ${escapeHtml(explanation)}
             </div>`
          : ''
      }
      <div style="margin-top: 12px; display: flex; gap: 8px; justify-content: flex-end;">
        <button class="weave-sentence-popup-copy-en" style="padding: 6px 12px; border: 1px solid #d9d9d9; background: white; border-radius: 6px; font-size: 12px; cursor: pointer;">复制译文</button>
      </div>
    `;

    const closeBtn = popup.querySelector('.weave-sentence-popup-close');
    closeBtn?.addEventListener('click', () => {
      popup.style.display = 'none';
    });

    const copyBtn = popup.querySelector('.weave-sentence-popup-copy-en');
    copyBtn?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(english);
        (copyBtn as HTMLButtonElement).textContent = '已复制';
        setTimeout(() => {
          (copyBtn as HTMLButtonElement).textContent = '复制译文';
        }, 1500);
      } catch (error) {
        console.error('Copy failed:', error);
      }
    });

    popup.style.display = 'block';
  }

  function initSentencePopupActions() {
    if (sentenceActionsInited) return;

    document.addEventListener(
      'click',
      (event) => {
        const target = event.target as HTMLElement | null;
        if (!target) return;

        const actionEl = target.closest(`.${WEAVE_CLASS.SENTENCE_ACTION}`) as HTMLElement | null;
        if (!actionEl) return;

        event.preventDefault();
        event.stopPropagation();

        const sentenceEl = actionEl.closest(`.${WEAVE_CLASS.SENTENCE}`) as HTMLElement | null;
        if (!sentenceEl) return;

        const chinese = sentenceEl.getAttribute('data-chinese') || '';
        const english = sentenceEl.getAttribute('data-english') || '';
        const explanation = sentenceEl.getAttribute('data-explanation') || '';

        showSentencePopup(actionEl, chinese, english, explanation);
      },
      true
    );

    sentenceActionsInited = true;
  }

  function showTranslatePopup(originalText: string, translatedText: string, error?: string) {
    const popup = createTranslatePopup();
    applyPopupPosition(popup, {
      rect: getSelectionRect(),
      width: 350,
      height: 200,
      offsetY: 8,
      centerX: window.innerWidth / 2 - 150,
      centerY: window.innerHeight / 2 - 100,
    });

    if (error) {
      popup.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <span style="font-weight: 600; color: #1890ff;">翻译结果</span>
          <button class="weave-popup-close" style="border: none; background: none; font-size: 18px; cursor: pointer; color: #999; padding: 0; line-height: 1;">×</button>
        </div>
        <div style="color: #ff4d4f; padding: 12px; background: #fff2f0; border-radius: 8px;">
          ${escapeHtml(error)}
        </div>
      `;
    } else {
      popup.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <span style="font-weight: 600; color: #1890ff;">翻译结果</span>
          <button class="weave-popup-close" style="border: none; background: none; font-size: 18px; cursor: pointer; color: #999; padding: 0; line-height: 1;">×</button>
        </div>
        <div style="color: #666; font-size: 12px; margin-bottom: 8px; padding: 8px; background: #f5f5f5; border-radius: 6px; max-height: 60px; overflow: auto;">
          ${escapeHtml(originalText.length > 200 ? originalText.slice(0, 200) + '...' : originalText)}
        </div>
        <div style="color: #333; font-size: 14px; line-height: 1.7; padding: 12px; background: #f0f7ff; border-radius: 8px; max-height: 200px; overflow: auto;">
          ${escapeHtml(translatedText)}
        </div>
        <div style="margin-top: 12px; display: flex; gap: 8px; justify-content: flex-end;">
          <button class="weave-popup-copy" style="padding: 6px 12px; border: 1px solid #d9d9d9; background: white; border-radius: 6px; font-size: 12px; cursor: pointer;">复制译文</button>
        </div>
      `;
    }

    const closeBtn = popup.querySelector('.weave-popup-close');
    closeBtn?.addEventListener('click', () => {
      popup.style.display = 'none';
    });

    const copyBtn = popup.querySelector('.weave-popup-copy');
    copyBtn?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(translatedText);
        (copyBtn as HTMLButtonElement).textContent = '已复制';
        setTimeout(() => {
          (copyBtn as HTMLButtonElement).textContent = '复制译文';
        }, 1500);
      } catch (error) {
        console.error('Copy failed:', error);
      }
    });

    popup.style.display = 'block';
  }

  async function handleTranslateToChinese(text: string) {
    if (!text.trim()) {
      showTranslatePopup('', '', '没有选择任何文本');
      return;
    }

    const popup = createTranslatePopup();
    applyPopupPosition(popup, {
      rect: getSelectionRect(),
      width: 350,
      height: 200,
      offsetY: 8,
      centerX: window.innerWidth / 2 - 150,
      centerY: window.innerHeight / 2 - 100,
    });

    popup.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
        <span style="font-weight: 600; color: #1890ff;">翻译结果</span>
      </div>
      <div style="text-align: center; padding: 20px; color: #666;">
        翻译中...
      </div>
    `;
    popup.style.display = 'block';

    try {
      const response = (await chrome.runtime.sendMessage({
        type: BACKGROUND_MESSAGE.TRANSLATE_TO_CHINESE,
        payload: { text },
      })) as TranslateToChineseResponse;

      if (response?.error) {
        showTranslatePopup(text, '', response.error);
      } else if (response?.chinese) {
        showTranslatePopup(text, response.chinese);
      } else {
        showTranslatePopup(text, '', '翻译失败');
      }
    } catch (error) {
      console.error('Translate to Chinese failed:', error);
      showTranslatePopup(text, '', String(error));
    }
  }

  return {
    showLoading,
    hideLoading,
    initSentencePopupActions,
    handleTranslateToChinese,
  };
}
