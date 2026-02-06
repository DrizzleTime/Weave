import { UserSettings, ReplacementMode, CONTENT_MESSAGE } from '@/shared/types';
import { getSettings } from '@/shared/storage';
import { removeAllReplacements } from './replacer';
import { initTooltip } from './tooltip';
import { isUrlAllowed } from '@/shared/url-rules';
import { initEditableActions } from './editable-actions';
import { createContentUI } from './content-ui';
import { createContentProcessor } from './content-processor';
import { createContentObserver } from './content-observer';

let currentSettings: UserSettings | null = null;
let isProcessing = false;
let observer: MutationObserver | null = null;
let tooltipInited = false;
let isActive = false;
let editableActions: ReturnType<typeof initEditableActions> | null = null;
let ignoreMutationsUntil = 0;
let ignoreMutationsReason = '';

function isDebugEnabled(): boolean {
  return !!currentSettings?.debugLog;
}

function dlog(...args: unknown[]) {
  if (!isDebugEnabled()) return;
  console.log('[Weave]', ...args);
}

function dwarn(...args: unknown[]) {
  if (!isDebugEnabled()) return;
  console.warn('[Weave]', ...args);
}

function ignoreMutations(ms: number, reason: string) {
  ignoreMutationsUntil = Date.now() + ms;
  ignoreMutationsReason = reason;
}

function shouldRunOnCurrentPage(settings: UserSettings | null): boolean {
  if (!settings?.enabled) return false;

  const url = window.location.href;
  if (url.startsWith('chrome-extension://') || url.startsWith('moz-extension://')) {
    return false;
  }

  return isUrlAllowed(url, settings.whitelist, settings.blacklist);
}

const ui = createContentUI();

const processor = createContentProcessor({
  getSettings: () => currentSettings,
  shouldRun: () => shouldRunOnCurrentPage(currentSettings),
  getProcessing: () => isProcessing,
  setProcessing: (next) => {
    isProcessing = next;
  },
  ignoreMutations,
  showLoading: ui.showLoading,
  hideLoading: ui.hideLoading,
  dlog,
  dwarn,
});

async function syncActiveState() {
  const shouldRun = shouldRunOnCurrentPage(currentSettings);
  dlog('syncActiveState', { shouldRun, isActive, url: window.location.href });

  if (shouldRun && !isActive) {
    if (!tooltipInited) {
      initTooltip();
      tooltipInited = true;
    }

    if (!observer) {
      observer = createContentObserver({
        getProcessing: () => isProcessing,
        shouldRun: () => shouldRunOnCurrentPage(currentSettings),
        getIgnoreMutationsState: () => ({
          until: ignoreMutationsUntil,
          reason: ignoreMutationsReason,
        }),
        dlog,
        processPage: processor.processPage,
      });
    }

    isActive = true;
    await processor.processPage();
    return;
  }

  if (!shouldRun && isActive) {
    observer?.disconnect();
    observer = null;
    isActive = false;
    removeAllReplacements();
  }
}

async function init() {
  currentSettings = await getSettings();

  dlog('init settings', {
    enabled: currentSettings.enabled,
    replacementMode: currentSettings.replacementMode,
    learningMode: currentSettings.learningMode,
    density: currentSettings.density,
    hasApiKey: !!currentSettings.apiKey,
    whitelist: currentSettings.whitelist.length,
    blacklist: currentSettings.blacklist.length,
  });

  chrome.runtime.onMessage.addListener(handleMessage);

  editableActions = initEditableActions({
    canRun: () => shouldRunOnCurrentPage(currentSettings),
  });

  ui.initSentencePopupActions();
  await syncActiveState();
}

function handleMessage(message: { type: string; payload?: unknown }) {
  if (message.type === CONTENT_MESSAGE.SETTINGS_UPDATED) {
    const wasActive = isActive;
    const previousMode: ReplacementMode = currentSettings?.replacementMode || 'word';
    const nextSettings = message.payload as UserSettings;
    const nextMode: ReplacementMode = nextSettings?.replacementMode || 'word';
    currentSettings = nextSettings;

    dlog(CONTENT_MESSAGE.SETTINGS_UPDATED, {
      enabled: nextSettings.enabled,
      replacementMode: `${previousMode} -> ${nextMode}`,
      density: nextSettings.density,
      hasApiKey: !!nextSettings.apiKey,
    });

    const modeChanged = previousMode !== nextMode;
    const shouldRun = shouldRunOnCurrentPage(nextSettings);

    if (modeChanged && isActive) {
      removeAllReplacements();
    }

    void syncActiveState();

    if (modeChanged && shouldRun && nextMode !== 'none' && wasActive) {
      setTimeout(() => {
        void processor.processPage();
      }, 0);
    }

    return;
  }

  if (message.type === CONTENT_MESSAGE.CONTEXT_TRANSLATE || message.type === CONTENT_MESSAGE.CONTEXT_CHECK) {
    editableActions?.handleCommand(message.type);
    return;
  }

  if (message.type === CONTENT_MESSAGE.CONTEXT_TRANSLATE_CHINESE) {
    const payload = message.payload as { text: string } | undefined;
    const text = payload?.text || window.getSelection()?.toString() || '';
    void ui.handleTranslateToChinese(text);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  void init();
}
