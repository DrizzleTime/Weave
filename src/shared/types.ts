export type LearningMode = 'ai' | 'wordlist' | 'hybrid';

export type ReplacementMode = 'none' | 'word' | 'sentence';

export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced' | 'academic';

export interface WordItem {
  chinese: string;
  english: string;
  phonetic: string;
  position?: number;
  partOfSpeech?: string;
  definition?: string;
  example?: string;
}

export interface WordDetails {
  word: string;
  phonetic: string;
  partOfSpeech: string;
  definition: string;
  example: string;
  contextMeaning: string;
}

export interface SentenceItem {
  chinese: string;
  english: string;
  explanation: string;
  position?: number;
}

export interface StudyWordEntry {
  english: string;
  chinese: string[];
  phonetic?: string;
}

export interface StudyWordList {
  id: string;
  name: string;
  words: StudyWordEntry[];
  source: 'local' | 'remote';
  createdAt: number;
  updatedAt: number;
}

export type UrlMatchType = 'contains' | 'prefix' | 'suffix' | 'exact' | 'regex';

export interface UrlMatchRule {
  matchType: UrlMatchType;
  pattern: string;
}

export interface VoiceSettings {
  lang: string;
  rate: number;
  pitch: number;
  voiceName?: string;
}

export interface UserSettings {
  enabled: boolean;
  density: number;
  replacementMode: ReplacementMode;
  debugLog: boolean;
  activeWordListId?: string;
  learningMode: LearningMode;
  difficultyLevel: DifficultyLevel;
  apiKey: string;
  apiProvider: 'openai' | 'claude' | 'custom';
  customApiUrl?: string;
  customModel?: string;
  highlightColor: string;
  whitelist: UrlMatchRule[];
  blacklist: UrlMatchRule[];
  voice: VoiceSettings;
  rpmLimit: number;
  maxWordsPerRequest: number;
}

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  lang: 'en-US',
  rate: 0.9,
  pitch: 1,
  voiceName: undefined,
};

export const DEFAULT_SETTINGS: UserSettings = {
  enabled: true,
  density: 30,
  replacementMode: 'word',
  debugLog: false,
  activeWordListId: undefined,
  learningMode: 'ai',
  difficultyLevel: 'intermediate',
  apiKey: '',
  apiProvider: 'custom',
  customApiUrl: '',
  customModel: 'gpt-4o-mini',
  highlightColor: '#e6f7ff',
  whitelist: [],
  blacklist: [],
  voice: DEFAULT_VOICE_SETTINGS,
  rpmLimit: 0,
  maxWordsPerRequest: 15,
};

export const BACKGROUND_MESSAGE = {
  ANALYZE_TEXT: 'ANALYZE_TEXT',
  ANALYZE_SENTENCES: 'ANALYZE_SENTENCES',
  GET_WORD_DETAILS: 'GET_WORD_DETAILS',
  TRANSLATE_TO_ENGLISH: 'TRANSLATE_TO_ENGLISH',
  TRANSLATE_TO_CHINESE: 'TRANSLATE_TO_CHINESE',
  CHECK_ENGLISH_GRAMMAR: 'CHECK_ENGLISH_GRAMMAR',
  GET_SETTINGS: 'GET_SETTINGS',
  UPDATE_SETTINGS: 'UPDATE_SETTINGS',
  TOGGLE_ENABLED: 'TOGGLE_ENABLED',
  BATCH_TRANSLATE_WORDS: 'BATCH_TRANSLATE_WORDS',
} as const;

export type MessageType = (typeof BACKGROUND_MESSAGE)[keyof typeof BACKGROUND_MESSAGE];

export const CONTENT_MESSAGE = {
  SETTINGS_UPDATED: 'SETTINGS_UPDATED',
  CONTEXT_TRANSLATE: 'WEAVE_CONTEXT_TRANSLATE',
  CONTEXT_CHECK: 'WEAVE_CONTEXT_CHECK',
  CONTEXT_TRANSLATE_CHINESE: 'WEAVE_CONTEXT_TRANSLATE_CHINESE',
} as const;

export type ContentMessageType = (typeof CONTENT_MESSAGE)[keyof typeof CONTENT_MESSAGE];

export interface BatchTranslateRequest {
  words: string[];
}

export interface BatchTranslateResponse {
  entries: StudyWordEntry[];
  error?: string;
}

export interface Message<T = unknown> {
  type: MessageType;
  payload?: T;
}

export interface AnalyzeTextRequest {
  text: string;
  wordList?: StudyWordEntry[];
}

export type AnalyzeTextSource = 'cache' | 'ai' | 'local' | 'hybrid' | 'fallback';

export interface AnalyzeTextResponse {
  words: WordItem[];
  cached: boolean;
  source: AnalyzeTextSource;
  error?: string;
}

export interface AnalyzeSentencesRequest {
  text: string;
}

export type AnalyzeSentencesSource = 'cache' | 'ai' | 'fallback';

export interface AnalyzeSentencesResponse {
  sentences: SentenceItem[];
  cached: boolean;
  source: AnalyzeSentencesSource;
  error?: string;
}

export interface GetWordDetailsRequest {
  word: string;
  context: string;
}

export interface TranslateToEnglishRequest {
  text: string;
}

export interface TranslateToEnglishResponse {
  english: string;
  error?: string;
}

export interface TranslateToChineseRequest {
  text: string;
}

export interface TranslateToChineseResponse {
  chinese: string;
  error?: string;
}

export interface GrammarSuggestion {
  type?: 'grammar' | 'spelling' | 'style' | 'clarity' | 'other';
  message: string;
}

export interface CheckEnglishGrammarRequest {
  text: string;
}

export interface CheckEnglishGrammarResponse {
  correctedText: string;
  suggestions: GrammarSuggestion[];
  error?: string;
}

export interface LearningStats {
  todayCount: number;
  totalCount: number;
  masteredCount: number;
  lastStudyDate: string;
}

export interface AiUsageStats {
  todayCalls: number;
  totalCalls: number;
  todayTokens: number;
  totalTokens: number;
  lastUsageDate: string;
}
