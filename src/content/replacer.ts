import { SentenceItem, WordItem } from '@/shared/types';
import { WEAVE_CLASS } from '@/shared/constants';

const SKIP_TAGS = new Set([
  'SCRIPT', 'STYLE', 'NOSCRIPT', 'IFRAME', 'OBJECT', 'EMBED',
  'INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'CODE', 'PRE',
  'SVG', 'CANVAS', 'VIDEO', 'AUDIO', 'IMG'
]);

function isInsideWeaveElement(element: Element | null): boolean {
  while (element) {
    if (element.classList.contains(WEAVE_CLASS.WORD) ||
        element.classList.contains(WEAVE_CLASS.TOOLTIP) ||
        element.classList.contains(WEAVE_CLASS.CONTAINER) ||
        element.classList.contains('weave-translate-popup') ||
        element.classList.contains(WEAVE_CLASS.SENTENCE_POPUP)) {
      return true;
    }
    element = element.parentElement;
  }
  return false;
}

export type ScanTextNodesOptions = {
  minLength?: number;
  requireChinese?: boolean;
};

export function scanTextNodes(root: Element, options: ScanTextNodesOptions = {}): Text[] {
  const minLength = options.minLength ?? 2;
  const requireChinese = options.requireChinese ?? true;

  const textNodes: Text[] = [];
  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode: (node) => {
        const parent = node.parentElement;
        
        if (parent && SKIP_TAGS.has(parent.tagName)) {
          return NodeFilter.FILTER_REJECT;
        }
        
        if (isInsideWeaveElement(parent)) {
          return NodeFilter.FILTER_REJECT;
        }
        
        const text = node.textContent?.trim();
        if (!text || text.length < minLength) {
          return NodeFilter.FILTER_REJECT;
        }
        
        if (requireChinese && !/[\u4e00-\u9fa5]/.test(text)) {
          return NodeFilter.FILTER_REJECT;
        }
        
        return NodeFilter.FILTER_ACCEPT;
      }
    }
  );

  let node;
  while ((node = walker.nextNode())) {
    textNodes.push(node as Text);
  }

  return textNodes;
}

export function replaceWords(
  textNodes: Text[], 
  words: WordItem[], 
  highlightColor: string
): void {
  const wordMap = new Map<string, WordItem>();
  for (const word of words) {
    if (!wordMap.has(word.chinese)) {
      wordMap.set(word.chinese, word);
    }
  }

  const uniqueWords = Array.from(wordMap.values());
  if (uniqueWords.length === 0) return;

  const pattern = uniqueWords
    .sort((a, b) => b.chinese.length - a.chinese.length)
    .map(w => escapeRegExp(w.chinese))
    .join('|');
  const regex = new RegExp(pattern, 'g');

  for (const textNode of textNodes) {
    const text = textNode.textContent;
    if (!text) continue;

    regex.lastIndex = 0;
    if (!regex.test(text)) continue;
    regex.lastIndex = 0;

    const container = document.createElement('span');
    container.className = WEAVE_CLASS.CONTAINER;

    const fragment = document.createDocumentFragment();
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text))) {
      const matchedText = match[0];
      const start = match.index;
      const end = start + matchedText.length;

      if (start > lastIndex) {
        fragment.appendChild(document.createTextNode(text.slice(lastIndex, start)));
      }

      const word = wordMap.get(matchedText);
      if (word) {
        fragment.appendChild(createWordSpan(word, highlightColor));
      } else {
        fragment.appendChild(document.createTextNode(matchedText));
      }

      lastIndex = end;
    }

    if (lastIndex < text.length) {
      fragment.appendChild(document.createTextNode(text.slice(lastIndex)));
    }

    container.appendChild(fragment);
    textNode.parentNode?.replaceChild(container, textNode);
  }
}

export function replaceSentences(
  textNodes: Text[],
  sentences: SentenceItem[],
  highlightColor: string
): void {
  const sentenceMap = new Map<string, SentenceItem>();
  for (const s of sentences) {
    if (!sentenceMap.has(s.chinese)) {
      sentenceMap.set(s.chinese, s);
    }
  }

  const uniqueSentences = Array.from(sentenceMap.values());
  if (uniqueSentences.length === 0) return;

  const pattern = uniqueSentences
    .sort((a, b) => b.chinese.length - a.chinese.length)
    .map((s) => escapeRegExp(s.chinese))
    .join('|');
  const regex = new RegExp(pattern, 'g');

  for (const textNode of textNodes) {
    const text = textNode.textContent;
    if (!text) continue;

    regex.lastIndex = 0;
    if (!regex.test(text)) continue;
    regex.lastIndex = 0;

    const container = document.createElement('span');
    container.className = WEAVE_CLASS.CONTAINER;

    const fragment = document.createDocumentFragment();
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text))) {
      const matchedText = match[0];
      const start = match.index;
      const end = start + matchedText.length;

      if (start > lastIndex) {
        fragment.appendChild(document.createTextNode(text.slice(lastIndex, start)));
      }

      const sentence = sentenceMap.get(matchedText);
      if (sentence) {
        fragment.appendChild(createSentenceSpan(sentence, highlightColor));
      } else {
        fragment.appendChild(document.createTextNode(matchedText));
      }

      lastIndex = end;
    }

    if (lastIndex < text.length) {
      fragment.appendChild(document.createTextNode(text.slice(lastIndex)));
    }

    container.appendChild(fragment);
    textNode.parentNode?.replaceChild(container, textNode);
  }
}

export type SentenceTextBlock = {
  nodes: Text[];
  text: string;
};

export function replaceSentencesInBlocks(
  blocks: SentenceTextBlock[],
  sentences: SentenceItem[],
  highlightColor: string
): void {
  const map = new Map<number, Array<{ sentence: SentenceItem; start: number; end: number }>>();

  for (const sentence of sentences) {
    const chinese = sentence.chinese;
    if (!chinese) continue;

    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      const start = block.text.indexOf(chinese);
      if (start === -1) continue;

      const end = start + chinese.length;
      const list = map.get(i) || [];
      list.push({ sentence, start, end });
      map.set(i, list);
      break;
    }
  }

  for (const [blockIndex, list] of map.entries()) {
    const block = blocks[blockIndex];
    if (!block) continue;

    list.sort((a, b) => b.start - a.start || (b.end - b.start) - (a.end - a.start));

    const accepted: Array<{ sentence: SentenceItem; start: number; end: number }> = [];
    let rightStart = Number.POSITIVE_INFINITY;
    for (const item of list) {
      if (item.end <= rightStart) {
        accepted.push(item);
        rightStart = item.start;
      }
    }

    for (const item of accepted) {
      replaceSentenceRange(block.nodes, item.start, item.end, item.sentence, highlightColor);
    }
  }
}

function createWordSpan(word: WordItem, highlightColor: string): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = WEAVE_CLASS.WORD;
  span.setAttribute('data-chinese', word.chinese);
  span.setAttribute('data-english', word.english);
  span.setAttribute('data-phonetic', word.phonetic);
  if (word.partOfSpeech) span.setAttribute('data-pos', word.partOfSpeech);
  if (word.definition) span.setAttribute('data-def', word.definition);
  if (word.example) span.setAttribute('data-example', word.example);
  span.style.cssText = `background-color: ${highlightColor}; padding: 0 2px; border-radius: 3px; cursor: pointer;`;
  span.textContent = word.english;
  return span;
}

function createSentenceSpan(sentence: SentenceItem, highlightColor: string): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = WEAVE_CLASS.SENTENCE;
  span.setAttribute('data-chinese', sentence.chinese);
  span.setAttribute('data-english', sentence.english);
  span.setAttribute('data-explanation', sentence.explanation || '');
  span.style.cssText = `background-color: ${highlightColor}; padding: 0 4px; border-radius: 4px;`;

  const fragment = document.createDocumentFragment();
  appendEnglishWithWordSpans(fragment, sentence.english, sentence.chinese);
  span.appendChild(fragment);

  const action = document.createElement('span');
  action.className = WEAVE_CLASS.SENTENCE_ACTION;
  action.textContent = '译';
  action.title = '查看语句翻译解释';
  action.style.cssText = `
    display: inline-block;
    margin-left: 6px;
    padding: 0 6px;
    font-size: 12px;
    line-height: 18px;
    border: 1px solid rgba(0, 0, 0, 0.15);
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.85);
    color: #1677ff;
    cursor: pointer;
    user-select: none;
  `;
  span.appendChild(action);

  return span;
}

function appendEnglishWithWordSpans(fragment: DocumentFragment, english: string, context: string): void {
  const wordRegex = /[A-Za-z]+(?:['’][A-Za-z]+)?(?:-[A-Za-z]+)*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = wordRegex.exec(english))) {
    const start = match.index;
    const end = start + match[0].length;

    if (start > lastIndex) {
      fragment.appendChild(document.createTextNode(english.slice(lastIndex, start)));
    }

    const wordText = match[0];
    fragment.appendChild(createSentenceWordSpan(wordText, context));

    lastIndex = end;
  }

  if (lastIndex < english.length) {
    fragment.appendChild(document.createTextNode(english.slice(lastIndex)));
  }
}

function createSentenceWordSpan(word: string, context: string): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = WEAVE_CLASS.WORD;
  span.setAttribute('data-chinese', '');
  span.setAttribute('data-english', word);
  span.setAttribute('data-phonetic', '');
  span.setAttribute('data-context', context);
  span.setAttribute('data-weave-origin', 'sentence');
  span.textContent = word;
  return span;
}

function locateTextPosition(nodes: Text[], index: number): { node: Text; offset: number } | null {
  let remaining = index;
  for (const node of nodes) {
    const text = node.textContent || '';
    if (remaining <= text.length) {
      return { node, offset: remaining };
    }
    remaining -= text.length;
  }

  if (nodes.length === 0) return null;
  const last = nodes[nodes.length - 1];
  return { node: last, offset: (last.textContent || '').length };
}

function replaceSentenceRange(
  nodes: Text[],
  startIndex: number,
  endIndex: number,
  sentence: SentenceItem,
  highlightColor: string
) {
  const start = locateTextPosition(nodes, startIndex);
  const end = locateTextPosition(nodes, endIndex);
  if (!start || !end) return;
  if (!start.node.isConnected || !end.node.isConnected) return;

  const range = document.createRange();
  range.setStart(start.node, start.offset);
  range.setEnd(end.node, end.offset);

  const container = document.createElement('span');
  container.className = WEAVE_CLASS.CONTAINER;
  container.appendChild(createSentenceSpan(sentence, highlightColor));

  range.deleteContents();
  range.insertNode(container);
}

export function removeAllReplacements(): void {
  const sentenceSpans = document.querySelectorAll(`.${WEAVE_CLASS.SENTENCE}`);
  for (const sentence of sentenceSpans) {
    const chinese = sentence.getAttribute('data-chinese') || '';
    sentence.replaceWith(document.createTextNode(chinese));
  }

  const containers = document.querySelectorAll(`.${WEAVE_CLASS.CONTAINER}`);
  
  for (const container of containers) {
    const sentenceSpans = container.querySelectorAll(`.${WEAVE_CLASS.SENTENCE}`);
    for (const sentence of sentenceSpans) {
      const chinese = sentence.getAttribute('data-chinese') || '';
      sentence.replaceWith(document.createTextNode(chinese));
    }

    const words = container.querySelectorAll(`.${WEAVE_CLASS.WORD}`);
    for (const word of words) {
      const chinese = word.getAttribute('data-chinese') || '';
      word.replaceWith(document.createTextNode(chinese));
    }

    const textNode = document.createTextNode(container.textContent || '');
    container.parentNode?.replaceChild(textNode, container);
  }
}

function escapeRegExp(string: string): string {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
