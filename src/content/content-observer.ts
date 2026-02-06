import { WEAVE_CLASS } from '@/shared/constants';

type CreateContentObserverOptions = {
  getProcessing: () => boolean;
  shouldRun: () => boolean;
  getIgnoreMutationsState: () => { until: number; reason: string };
  dlog: (...args: unknown[]) => void;
  processPage: () => Promise<void>;
};

export function createContentObserver(options: CreateContentObserverOptions): MutationObserver {
  const { getProcessing, shouldRun, getIgnoreMutationsState, dlog, processPage } = options;

  let pendingTimer: number | null = null;

  const observer = new MutationObserver((mutations) => {
    if (getProcessing()) return;
    if (!shouldRun()) return;

    const { until, reason } = getIgnoreMutationsState();
    if (Date.now() < until) {
      dlog('observer: ignored', { reason });
      return;
    }

    const hasNewContent = mutations.some((mutation) => {
      if (mutation.type !== 'childList') return false;

      return Array.from(mutation.addedNodes).some((node) => {
        if (
          node instanceof Element &&
          (
            node.classList.contains(WEAVE_CLASS.WORD) ||
            node.classList.contains(WEAVE_CLASS.CONTAINER) ||
            node.classList.contains(WEAVE_CLASS.TOOLTIP) ||
            node.classList.contains(WEAVE_CLASS.SENTENCE_POPUP)
          )
        ) {
          return false;
        }

        if (node.nodeType === Node.TEXT_NODE) {
          return !!node.textContent?.trim();
        }

        return node instanceof Element && !!node.textContent?.trim();
      });
    });

    if (!hasNewContent) return;

    if (pendingTimer) {
      window.clearTimeout(pendingTimer);
    }

    pendingTimer = window.setTimeout(() => {
      pendingTimer = null;
      void processPage();
    }, 500);
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });

  return observer;
}
