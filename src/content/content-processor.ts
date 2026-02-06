import {
  AnalyzeSentencesResponse,
  AnalyzeTextResponse,
  BACKGROUND_MESSAGE,
  ReplacementMode,
  SentenceItem,
  UserSettings,
} from '@/shared/types';
import { getMasteredWords } from '@/shared/storage';
import { scanTextNodes, replaceSentencesInBlocks, replaceWords, SentenceTextBlock } from './replacer';
import { WEAVE_CLASS } from '@/shared/constants';

type Logger = (...args: unknown[]) => void;

type CreateContentProcessorOptions = {
  getSettings: () => UserSettings | null;
  shouldRun: () => boolean;
  getProcessing: () => boolean;
  setProcessing: (next: boolean) => void;
  ignoreMutations: (ms: number, reason: string) => void;
  showLoading: (text?: string) => void;
  hideLoading: () => void;
  dlog: Logger;
  dwarn: Logger;
};

const SENTENCE_BLOCK_TAGS = new Set([
  'P',
  'LI',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'BLOCKQUOTE',
  'TD',
  'TH',
  'DD',
  'DT',
  'FIGCAPTION',
  'CAPTION',
]);

let pageReadyPromise: Promise<void> | null = null;

async function ensurePageReadyForDomMutation(dlog: Logger): Promise<void> {
  if (document.readyState !== 'complete') {
    dlog('wait page load (avoid hydration mismatch)', { readyState: document.readyState });
    if (!pageReadyPromise) {
      pageReadyPromise = new Promise((resolve) => {
        window.addEventListener('load', () => resolve(), { once: true });
      });
    }
    await pageReadyPromise;
  }

  await new Promise<void>((resolve) => {
    if ('requestIdleCallback' in window) {
      (
        window as unknown as {
          requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void;
        }
      ).requestIdleCallback(() => resolve(), { timeout: 1500 });
      return;
    }
    setTimeout(resolve, 200);
  });
}

function getSentenceBlockRoot(textNode: Text): Element | null {
  let element: Element | null = textNode.parentElement;
  let fallback: Element | null = null;

  while (element && element !== document.body && element.tagName !== 'HTML') {
    if (SENTENCE_BLOCK_TAGS.has(element.tagName)) return element;
    if (!fallback && (element.tagName === 'DIV' || element.tagName === 'SECTION' || element.tagName === 'ARTICLE')) {
      fallback = element;
    }
    element = element.parentElement;
  }

  return fallback || textNode.parentElement;
}

function buildSentenceBlocks(seedNodes: Text[], maxTotalChars: number): { blocks: SentenceTextBlock[]; text: string } {
  const roots: Element[] = [];
  const seen = new Set<Element>();

  for (const node of seedNodes) {
    const root = getSentenceBlockRoot(node);
    if (!root || seen.has(root)) continue;
    seen.add(root);
    roots.push(root);
  }

  const blocks: SentenceTextBlock[] = [];
  const lines: string[] = [];
  let total = 0;

  for (const root of roots) {
    const nodes = scanTextNodes(root, { minLength: 1, requireChinese: false });
    if (nodes.length === 0) continue;

    const text = nodes.map((node) => node.textContent || '').join('');
    const line = text.trim();
    if (line.length < 6 || !/[\u4e00-\u9fa5]/.test(line)) continue;

    const separatorLen = lines.length > 0 ? 1 : 0;
    const remaining = maxTotalChars - total - separatorLen;
    if (remaining <= 0) break;

    const lineForAI = line.length > remaining ? line.slice(0, remaining) : line;
    blocks.push({ nodes, text });
    lines.push(lineForAI);
    total += lineForAI.length + separatorLen;

    if (lineForAI.length !== line.length) break;
  }

  return { blocks, text: lines.join('\n') };
}

function filterSentencesByDensity(sentences: SentenceItem[], density: number): SentenceItem[] {
  if (density >= 100) return sentences;
  if (density <= 0) return [];

  const unique = sentences.filter((item, index, self) => index === self.findIndex((other) => other.position === item.position));
  const targetCount = Math.ceil(unique.length * (density / 100));
  const shuffled = [...unique].sort(() => Math.random() - 0.5);

  return shuffled.slice(0, targetCount).sort((a, b) => (a.position || 0) - (b.position || 0));
}

export function createContentProcessor(options: CreateContentProcessorOptions) {
  const {
    getSettings,
    shouldRun,
    getProcessing,
    setProcessing,
    ignoreMutations,
    showLoading,
    hideLoading,
    dlog,
    dwarn,
  } = options;

  async function processSentenceMode(settings: UserSettings) {
    const seedNodes = scanTextNodes(document.body, { minLength: 1, requireChinese: true });
    const { blocks, text } = buildSentenceBlocks(seedNodes, 5000);

    if (text.trim().length < 6 || blocks.length === 0) {
      dlog('sentence mode: skip (too little text)', {
        seedNodes: seedNodes.length,
        blocks: blocks.length,
        textLen: text.length,
      });
      return;
    }

    dlog('sentence mode: prepared', {
      seedNodes: seedNodes.length,
      blocks: blocks.length,
      aiTextLen: text.length,
      lines: text.split('\n').length,
      sample: text.slice(0, 160),
    });

    const response = (await chrome.runtime.sendMessage({
      type: BACKGROUND_MESSAGE.ANALYZE_SENTENCES,
      payload: { text },
    })) as AnalyzeSentencesResponse;

    const sentences = Array.isArray(response?.sentences) ? response.sentences : [];
    dlog('sentence mode: analyze response', {
      source: response?.source,
      cached: response?.cached,
      error: response?.error,
      count: sentences.length,
      sample: sentences.slice(0, 3).map((item) => item.chinese),
    });

    if (response?.error) {
      dwarn('sentence mode: analyze error', response.error);
    }

    if (sentences.length === 0) return;

    const filteredSentences = filterSentencesByDensity(sentences, settings.density);
    dlog('sentence mode: after density filter', {
      density: settings.density,
      count: filteredSentences.length,
      sample: filteredSentences.slice(0, 3).map((item) => item.chinese),
    });

    if (filteredSentences.length === 0) return;

    const missing = filteredSentences.filter((sentence) => !blocks.some((block) => block.text.includes(sentence.chinese)));
    dlog('sentence mode: match check', {
      total: filteredSentences.length,
      missing: missing.length,
      missingSample: missing.slice(0, 3).map((item) => item.chinese),
    });

    const before = document.querySelectorAll(`.${WEAVE_CLASS.SENTENCE}`).length;
    ignoreMutations(2000, 'sentence replace');
    replaceSentencesInBlocks(blocks, filteredSentences, settings.highlightColor);
    const after = document.querySelectorAll(`.${WEAVE_CLASS.SENTENCE}`).length;
    dlog('sentence mode: replaced', { before, after, added: after - before });
  }

  async function processWordMode(settings: UserSettings) {
    const textNodes = scanTextNodes(document.body);
    const fullText = textNodes.map((node) => node.textContent || '').join('\n');

    if (fullText.trim().length < 10) {
      dlog('word mode: skip (too little text)', { textNodes: textNodes.length, textLen: fullText.length });
      return;
    }

    const response = (await chrome.runtime.sendMessage({
      type: BACKGROUND_MESSAGE.ANALYZE_TEXT,
      payload: {
        text: fullText.slice(0, 5000),
      },
    })) as AnalyzeTextResponse;

    dlog('word mode: analyze response', {
      source: response?.source,
      cached: response?.cached,
      error: response?.error,
      words: response?.words?.length || 0,
    });

    if (response?.error) {
      dwarn('word mode: analyze error', response.error);
    }

    if (!response?.words?.length) return;

    const masteredWords = await getMasteredWords();
    const masteredSet = new Set(Object.keys(masteredWords));
    const filteredWords = response.words.filter((word) => !masteredSet.has(word.english.toLowerCase()));

    if (filteredWords.length === 0) return;

    ignoreMutations(1500, 'word replace');
    replaceWords(textNodes, filteredWords, settings.highlightColor);
  }

  async function processPage() {
    if (getProcessing() || !shouldRun()) return;

    setProcessing(true);
    try {
      await ensurePageReadyForDomMutation(dlog);

      const settings = getSettings();
      if (!settings) return;

      const replacementMode: ReplacementMode = settings.replacementMode || 'word';
      if (replacementMode === 'none') return;

      showLoading(replacementMode === 'sentence' ? 'Weave 语句分析中...' : 'Weave 分析中...');

      if (replacementMode === 'sentence') {
        await processSentenceMode(settings);
        return;
      }

      await processWordMode(settings);
    } catch (error) {
      console.error('Weave: Error processing page:', error);
    } finally {
      hideLoading();
      setProcessing(false);
    }
  }

  return {
    processPage,
  };
}
