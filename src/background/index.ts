import {
  Message,
  AnalyzeTextRequest,
  AnalyzeTextResponse,
  AnalyzeSentencesRequest,
  AnalyzeSentencesResponse,
  GetWordDetailsRequest,
  WordDetails,
  TranslateToEnglishRequest,
  TranslateToEnglishResponse,
  TranslateToChineseRequest,
  TranslateToChineseResponse,
  CheckEnglishGrammarRequest,
  CheckEnglishGrammarResponse,
  BatchTranslateRequest,
  BatchTranslateResponse,
  UserSettings,
  StudyWordList,
  StudyWordEntry,
  WordItem,
  BACKGROUND_MESSAGE,
  CONTENT_MESSAGE,
  MessageType,
  ContentMessageType,
} from '@/shared/types';
import {
  addLearnedWords,
  getSettings,
  getWordbook,
  saveSettings,
  getCachedTranslation,
  setCachedTranslation,
  incrementTodayCount,
  getActiveStudyWordList,
  updateStudyWordListTranslations,
  WordSource,
  getCachedSentenceTranslation,
  setCachedSentenceTranslation,
} from '@/shared/storage';
import {
  analyzeTextWithAI,
  analyzeSentencesWithAI,
  getWordDetailsWithAI,
  translateToEnglishWithAI,
  translateToChineseWithAI,
  checkEnglishGrammarWithAI,
  batchTranslateWords,
  AnalysisSource,
} from './ai-service';

type MessageHandler = (payload: unknown) => Promise<unknown>;

const CONTEXT_MENU_ID = {
  TRANSLATE: 'weave_translate_to_english',
  CHECK: 'weave_check_english',
  TRANSLATE_TO_CHINESE: 'weave_translate_to_chinese',
} as const;

function dlog(settings: UserSettings, ...args: unknown[]): void {
  if (!settings.debugLog) return;
  console.log('[Weave]', ...args);
}

function dwarn(settings: UserSettings, ...args: unknown[]): void {
  if (!settings.debugLog) return;
  console.warn('[Weave]', ...args);
}

function filterByDensity(words: WordItem[], density: number): WordItem[] {
  if (density >= 100) return words;
  if (density <= 0) return [];

  const unique = words.filter((word, index, arr) => index === arr.findIndex((item) => item.position === word.position));
  const targetCount = Math.ceil(unique.length * (density / 100));
  const shuffled = [...unique].sort(() => Math.random() - 0.5);

  return shuffled
    .slice(0, targetCount)
    .sort((a, b) => (a.position || 0) - (b.position || 0));
}

function mapCachedWordsWithPosition(
  text: string,
  words: Array<{ chinese: string; english: string; phonetic: string }>
): AnalyzeTextResponse['words'] {
  return words
    .map((word) => ({ ...word, position: text.indexOf(word.chinese) }))
    .filter((word) => word.position !== -1);
}

function mapCachedSentencesWithPosition(
  text: string,
  sentences: Array<{ chinese: string; english: string; explanation: string }>
): AnalyzeSentencesResponse['sentences'] {
  return sentences
    .map((sentence) => ({ ...sentence, position: text.indexOf(sentence.chinese) }))
    .filter((sentence) => sentence.position !== -1);
}

function mergeWords(
  baseWords: AnalyzeTextResponse['words'],
  customWords: AnalyzeTextResponse['words']
): AnalyzeTextResponse['words'] {
  const map = new Map<string, AnalyzeTextResponse['words'][number]>();

  for (const word of baseWords) {
    map.set(word.chinese, word);
  }

  for (const word of customWords) {
    map.set(word.chinese, word);
  }

  return Array.from(map.values()).sort((a, b) => (a.position || 0) - (b.position || 0));
}

function toLearnedWordPayload(words: AnalyzeTextResponse['words']): Array<{ chinese: string; english: string; phonetic: string }> {
  return words.map((word) => ({
    chinese: word.chinese,
    english: word.english,
    phonetic: word.phonetic,
  }));
}

async function getCustomWordsFromWordbook(text: string): Promise<AnalyzeTextResponse['words']> {
  const wordbook = await getWordbook();
  const entries = Object.values(wordbook.custom);
  if (entries.length === 0) return [];

  const words: AnalyzeTextResponse['words'] = [];
  for (const entry of entries) {
    const position = text.indexOf(entry.chinese);
    if (position === -1) continue;

    words.push({
      chinese: entry.chinese,
      english: entry.english,
      phonetic: entry.phonetic,
      position,
    });
  }

  return words.sort((a, b) => (a.position || 0) - (b.position || 0));
}

function getWordSource(analysisSource: AnalysisSource, activeWordList: StudyWordList | null): WordSource {
  if (analysisSource === 'local' && activeWordList) {
    return { type: 'wordlist', name: activeWordList.name };
  }
  return { type: 'ai' };
}

function withApiKey<T>(settings: UserSettings, fallback: T): { ok: true } | { ok: false; value: T } {
  if (!settings.apiKey) {
    return { ok: false, value: fallback };
  }
  return { ok: true };
}

async function handleAnalyzeSentences(request: AnalyzeSentencesRequest): Promise<AnalyzeSentencesResponse> {
  const settings = await getSettings();
  dlog(settings, 'ANALYZE_SENTENCES request', {
    textLen: request.text?.length || 0,
    lines: request.text ? request.text.split('\n').length : 0,
    sample: (request.text || '').slice(0, 160),
  });

  const cached = await getCachedSentenceTranslation(request.text, 'sentence');
  if (cached) {
    const sentences = mapCachedSentencesWithPosition(request.text, cached.sentences);
    dlog(settings, 'ANALYZE_SENTENCES cache hit', { count: sentences.length });
    return { sentences, cached: true, source: 'cache' };
  }

  if (!settings.apiKey) {
    dwarn(settings, 'ANALYZE_SENTENCES missing apiKey');
    return { sentences: [], cached: false, source: 'fallback', error: 'API Key 未配置' };
  }

  try {
    const maxSentences = settings.maxWordsPerRequest || 15;
    const start = Date.now();
    const sentences = await analyzeSentencesWithAI(request.text, maxSentences, settings);

    dlog(settings, 'ANALYZE_SENTENCES ai done', {
      ms: Date.now() - start,
      count: sentences.length,
      sample: sentences.slice(0, 3).map((sentence) => sentence.chinese),
    });

    await setCachedSentenceTranslation(
      request.text,
      sentences.map((sentence) => ({
        chinese: sentence.chinese,
        english: sentence.english,
        explanation: sentence.explanation,
      })),
      'sentence'
    );

    return { sentences, cached: false, source: 'ai' };
  } catch (error) {
    console.error('Sentence analysis failed:', error);
    dwarn(settings, 'ANALYZE_SENTENCES failed', String(error));
    return { sentences: [], cached: false, source: 'fallback', error: String(error) };
  }
}

async function handleAnalyzeFallback(
  customWords: AnalyzeTextResponse['words'],
  error?: string
): Promise<AnalyzeTextResponse> {
  if (customWords.length > 0) {
    await addLearnedWords(toLearnedWordPayload(customWords), { type: 'custom' });
    await incrementTodayCount(customWords.length);
  }

  return {
    words: customWords,
    cached: false,
    source: 'fallback',
    error,
  };
}

async function resolveActiveWordList(
  learningMode: UserSettings['learningMode'],
  requestWordList?: StudyWordEntry[]
): Promise<{ activeWordList: StudyWordList | null; wordList: StudyWordEntry[] | undefined }> {
  if (learningMode === 'ai') {
    return { activeWordList: null, wordList: requestWordList };
  }

  const activeWordList = await getActiveStudyWordList();
  return {
    activeWordList,
    wordList: requestWordList || activeWordList?.words,
  };
}

async function recordAnalyzeWords(
  words: AnalyzeTextResponse['words'],
  customWords: AnalyzeTextResponse['words'],
  source: WordSource
): Promise<void> {
  const customSet = new Set(customWords.map((word) => word.chinese));
  const nonCustomWords = words.filter((word) => !customSet.has(word.chinese));

  await addLearnedWords(toLearnedWordPayload(nonCustomWords), source);
  await addLearnedWords(toLearnedWordPayload(customWords), { type: 'custom' });
  await incrementTodayCount(words.length);
}

async function handleAnalyzeText(request: AnalyzeTextRequest): Promise<AnalyzeTextResponse> {
  const settings = await getSettings();
  const customWords = await getCustomWordsFromWordbook(request.text);
  const learningMode = settings.learningMode || 'ai';

  const { activeWordList, wordList } = await resolveActiveWordList(learningMode, request.wordList);

  const cached = await getCachedTranslation(request.text, learningMode);
  if (cached) {
    const cachedWords = mapCachedWordsWithPosition(request.text, cached.words);
    const merged = mergeWords(cachedWords, customWords);

    await incrementTodayCount(merged.length);
    return { words: merged, cached: true, source: 'cache' };
  }

  if (!settings.apiKey) {
    return handleAnalyzeFallback(customWords, 'API Key 未配置');
  }

  try {
    const result = await analyzeTextWithAI(request.text, wordList, settings);

    await setCachedTranslation(
      request.text,
      result.words.map((word) => ({
        chinese: word.chinese,
        english: word.english,
        phonetic: word.phonetic,
      })),
      learningMode
    );

    const filtered = filterByDensity(result.words, settings.density);
    const merged = mergeWords(filtered, customWords);

    const source = getWordSource(result.source, activeWordList);
    await recordAnalyzeWords(merged, customWords, source);

    return {
      words: merged,
      cached: false,
      source: result.source,
    };
  } catch (error) {
    console.error('AI analysis failed, fallback to custom words:', error);
    return handleAnalyzeFallback(customWords, String(error));
  }
}

async function handleGetWordDetails(request: GetWordDetailsRequest): Promise<WordDetails | null> {
  const settings = await getSettings();
  if (!settings.apiKey) {
    return {
      word: request.word,
      phonetic: '',
      partOfSpeech: '',
      definition: '请配置 API Key 以获取详细释义',
      example: '',
      contextMeaning: '',
    };
  }

  try {
    return await getWordDetailsWithAI(request.word, request.context, settings);
  } catch (error) {
    console.error('Failed to get word details:', error);
    return {
      word: request.word,
      phonetic: '',
      partOfSpeech: '',
      definition: '无法获取释义',
      example: '',
      contextMeaning: '',
    };
  }
}

async function handleTranslateToEnglish(request: TranslateToEnglishRequest): Promise<TranslateToEnglishResponse> {
  const settings = await getSettings();
  const guard = withApiKey(settings, { english: '', error: 'API Key 未配置' } as TranslateToEnglishResponse);
  if (!guard.ok) return guard.value;

  try {
    const english = await translateToEnglishWithAI(request.text, settings);
    return { english };
  } catch (error) {
    console.error('Translate failed:', error);
    return { english: '', error: String(error) };
  }
}

async function handleTranslateToChinese(request: TranslateToChineseRequest): Promise<TranslateToChineseResponse> {
  const settings = await getSettings();
  const guard = withApiKey(settings, { chinese: '', error: 'API Key 未配置' } as TranslateToChineseResponse);
  if (!guard.ok) return guard.value;

  try {
    const chinese = await translateToChineseWithAI(request.text, settings);
    return { chinese };
  } catch (error) {
    console.error('Translate to Chinese failed:', error);
    return { chinese: '', error: String(error) };
  }
}

async function handleCheckEnglishGrammar(request: CheckEnglishGrammarRequest): Promise<CheckEnglishGrammarResponse> {
  const settings = await getSettings();
  const guard = withApiKey(
    settings,
    { correctedText: '', suggestions: [], error: 'API Key 未配置' } as CheckEnglishGrammarResponse
  );
  if (!guard.ok) return guard.value;

  try {
    return await checkEnglishGrammarWithAI(request.text, settings);
  } catch (error) {
    console.error('Grammar check failed:', error);
    return { correctedText: '', suggestions: [], error: String(error) };
  }
}

async function handleBatchTranslate(request: BatchTranslateRequest & { listId?: string }): Promise<BatchTranslateResponse> {
  const settings = await getSettings();
  const guard = withApiKey(settings, { entries: [], error: 'API Key 未配置' } as BatchTranslateResponse);
  if (!guard.ok) return guard.value;

  try {
    const entries = await batchTranslateWords(request.words, settings);
    if (request.listId) {
      await updateStudyWordListTranslations(request.listId, entries);
    }
    return { entries };
  } catch (error) {
    console.error('Batch translate failed:', error);
    return { entries: [], error: String(error) };
  }
}

async function handleToggleEnabled(): Promise<{ enabled: boolean }> {
  const settings = await getSettings();
  const enabled = !settings.enabled;
  await saveSettings({ enabled });
  return { enabled };
}

async function handleUpdateSettings(payload: unknown): Promise<{ success: true }> {
  await saveSettings((payload || {}) as Partial<UserSettings>);
  return { success: true };
}

const messageHandlers: Record<MessageType, MessageHandler> = {
  [BACKGROUND_MESSAGE.ANALYZE_TEXT]: (payload) => handleAnalyzeText(payload as AnalyzeTextRequest),
  [BACKGROUND_MESSAGE.ANALYZE_SENTENCES]: (payload) => handleAnalyzeSentences(payload as AnalyzeSentencesRequest),
  [BACKGROUND_MESSAGE.GET_WORD_DETAILS]: (payload) => handleGetWordDetails(payload as GetWordDetailsRequest),
  [BACKGROUND_MESSAGE.TRANSLATE_TO_ENGLISH]: (payload) => handleTranslateToEnglish(payload as TranslateToEnglishRequest),
  [BACKGROUND_MESSAGE.TRANSLATE_TO_CHINESE]: (payload) => handleTranslateToChinese(payload as TranslateToChineseRequest),
  [BACKGROUND_MESSAGE.CHECK_ENGLISH_GRAMMAR]: (payload) => handleCheckEnglishGrammar(payload as CheckEnglishGrammarRequest),
  [BACKGROUND_MESSAGE.GET_SETTINGS]: async () => getSettings(),
  [BACKGROUND_MESSAGE.UPDATE_SETTINGS]: handleUpdateSettings,
  [BACKGROUND_MESSAGE.TOGGLE_ENABLED]: async () => handleToggleEnabled(),
  [BACKGROUND_MESSAGE.BATCH_TRANSLATE_WORDS]: (payload) => handleBatchTranslate(payload as BatchTranslateRequest & { listId?: string }),
};

async function dispatchMessage(message: Message): Promise<unknown> {
  const handler = messageHandlers[message.type as MessageType];
  if (!handler) {
    return { error: 'Unknown message type' };
  }
  return handler(message.payload);
}

chrome.runtime.onMessage.addListener((message: Message, _sender, sendResponse) => {
  dispatchMessage(message).then(sendResponse);
  return true;
});

function mapContextMenuAction(menuItemId: unknown): { type: ContentMessageType; payload?: unknown } | null {
  if (menuItemId === CONTEXT_MENU_ID.TRANSLATE) {
    return { type: CONTENT_MESSAGE.CONTEXT_TRANSLATE };
  }

  if (menuItemId === CONTEXT_MENU_ID.CHECK) {
    return { type: CONTENT_MESSAGE.CONTEXT_CHECK };
  }

  if (menuItemId === CONTEXT_MENU_ID.TRANSLATE_TO_CHINESE) {
    return {
      type: CONTENT_MESSAGE.CONTEXT_TRANSLATE_CHINESE,
      payload: undefined,
    };
  }

  return null;
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab?.id) return;

  const action = mapContextMenuAction(info.menuItemId);
  if (!action) return;

  const payload = action.type === CONTENT_MESSAGE.CONTEXT_TRANSLATE_CHINESE
    ? { text: info.selectionText || '' }
    : action.payload;

  chrome.tabs.sendMessage(tab.id, { type: action.type, payload }, () => {
    const err = chrome.runtime.lastError;
    if (err) {
      console.warn('Failed to send context action to content script:', err.message);
    }
  });
});

function setupContextMenus(): void {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: CONTEXT_MENU_ID.TRANSLATE,
      title: '翻译为英文并替换',
      contexts: ['editable'],
    });

    chrome.contextMenus.create({
      id: CONTEXT_MENU_ID.CHECK,
      title: '检查英文语法并给建议',
      contexts: ['editable'],
    });

    chrome.contextMenus.create({
      id: CONTEXT_MENU_ID.TRANSLATE_TO_CHINESE,
      title: '翻译为中文',
      contexts: ['selection'],
    });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  console.log('Weave extension installed');
  setupContextMenus();
});
