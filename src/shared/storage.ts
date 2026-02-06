import {
  UserSettings,
  DEFAULT_SETTINGS,
  LearningStats,
  AiUsageStats,
  UrlMatchRule,
  UrlMatchType,
  StudyWordList,
  StudyWordEntry,
} from './types';

const STORAGE_KEYS = {
  SETTINGS: 'weave_settings',
  STATS: 'weave_stats',
  AI_USAGE: 'weave_ai_usage',
  CACHE: 'weave_cache',
  SENTENCE_CACHE: 'weave_sentence_cache',
  WORDBOOK: 'weave_wordbook',
  BACKUP_REMOTES: 'weave_backup_remotes',
  MASTERED_WORDS: 'weave_mastered_words',
  STUDY_WORD_LISTS: 'weave_study_word_lists',
} as const;

const CACHE_TTL = 24 * 60 * 60 * 1000;
const CACHE_LIMIT = 1000;
const ENGLISH_WORD_REGEX = /^[a-zA-Z\s\-']+$/;

function todayDate(): string {
  return new Date().toISOString().split('T')[0];
}

function textHash(value: string): string {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = ((hash << 5) - hash) + value.charCodeAt(i);
    hash |= 0;
  }
  return hash.toString(36);
}

function cacheKey(text: string, mode?: string): string {
  return textHash(text) + (mode ? `_${mode}` : '');
}

async function readStorage<T>(key: string, fallback: T): Promise<T> {
  const result = await chrome.storage.local.get(key);
  const value = result[key];
  return value === undefined ? fallback : (value as T);
}

async function writeStorage<T>(key: string, value: T): Promise<void> {
  await chrome.storage.local.set({ [key]: value });
}

function pruneOldest<T extends { timestamp: number }>(store: Record<string, T>, limit: number): void {
  const keys = Object.keys(store);
  if (keys.length <= limit) return;
  const sorted = keys.sort((a, b) => store[a].timestamp - store[b].timestamp);
  const removeCount = keys.length - limit;
  for (let i = 0; i < removeCount; i++) {
    delete store[sorted[i]];
  }
}

function isUrlMatchType(value: unknown): value is UrlMatchType {
  return value === 'contains' || value === 'prefix' || value === 'suffix' || value === 'exact' || value === 'regex';
}

function normalizeUrlRules(input: unknown): { rules: UrlMatchRule[]; migrated: boolean } {
  if (!Array.isArray(input)) {
    return { rules: [], migrated: false };
  }

  if (input.every((item) => typeof item === 'string')) {
    return {
      rules: input
        .map((pattern) => pattern.trim())
        .filter(Boolean)
        .map((pattern) => ({ matchType: 'contains' as const, pattern })),
      migrated: input.length > 0,
    };
  }

  const rules: UrlMatchRule[] = [];
  for (const item of input) {
    if (!item || typeof item !== 'object') continue;
    const matchType = (item as { matchType?: unknown }).matchType;
    const pattern = (item as { pattern?: unknown }).pattern;
    if (!isUrlMatchType(matchType) || typeof pattern !== 'string') continue;
    const normalizedPattern = pattern.trim();
    if (!normalizedPattern) continue;
    rules.push({ matchType, pattern: normalizedPattern });
  }

  return { rules, migrated: false };
}

export async function getSettings(): Promise<UserSettings> {
  const stored = await readStorage<Record<string, unknown>>(STORAGE_KEYS.SETTINGS, {});
  const merged = { ...DEFAULT_SETTINGS, ...stored } as UserSettings;

  const whitelistResult = normalizeUrlRules((stored as { whitelist?: unknown }).whitelist ?? merged.whitelist);
  const blacklistResult = normalizeUrlRules((stored as { blacklist?: unknown }).blacklist ?? merged.blacklist);

  const settings: UserSettings = {
    ...merged,
    whitelist: whitelistResult.rules,
    blacklist: blacklistResult.rules,
  };

  if (whitelistResult.migrated || blacklistResult.migrated) {
    await writeStorage(STORAGE_KEYS.SETTINGS, settings);
  }

  return settings;
}

export async function saveSettings(settings: Partial<UserSettings>): Promise<void> {
  const current = await getSettings();
  await writeStorage(STORAGE_KEYS.SETTINGS, { ...current, ...settings });
}

export async function getStats(): Promise<LearningStats> {
  const stored = await readStorage<Partial<LearningStats>>(STORAGE_KEYS.STATS, {});
  return {
    todayCount: 0,
    totalCount: 0,
    masteredCount: 0,
    lastStudyDate: todayDate(),
    ...stored,
  };
}

export async function getAiUsageStats(): Promise<AiUsageStats> {
  const stored = await readStorage<Partial<AiUsageStats>>(STORAGE_KEYS.AI_USAGE, {});
  return {
    todayCalls: 0,
    totalCalls: 0,
    todayTokens: 0,
    totalTokens: 0,
    lastUsageDate: todayDate(),
    ...stored,
  };
}

export async function incrementAiUsage({ calls = 0, tokens = 0 }: { calls?: number; tokens?: number }): Promise<void> {
  const stats = await getAiUsageStats();
  const today = todayDate();

  if (stats.lastUsageDate !== today) {
    stats.todayCalls = 0;
    stats.todayTokens = 0;
    stats.lastUsageDate = today;
  }

  if (calls) {
    stats.todayCalls += calls;
    stats.totalCalls += calls;
  }

  if (tokens) {
    stats.todayTokens += tokens;
    stats.totalTokens += tokens;
  }

  await writeStorage(STORAGE_KEYS.AI_USAGE, stats);
}

export async function updateStats(updates: Partial<LearningStats>): Promise<void> {
  const current = await getStats();
  const today = todayDate();
  const normalized: LearningStats = current.lastStudyDate === today
    ? current
    : { ...current, todayCount: 0, lastStudyDate: today };
  await writeStorage(STORAGE_KEYS.STATS, { ...normalized, ...updates });
}

export async function incrementTodayCount(count: number = 1): Promise<void> {
  const current = await getStats();
  const today = todayDate();
  const updated: LearningStats = current.lastStudyDate === today
    ? {
        ...current,
        todayCount: current.todayCount + count,
        totalCount: current.totalCount + count,
      }
    : {
        ...current,
        todayCount: count,
        totalCount: current.totalCount + count,
        lastStudyDate: today,
      };
  await writeStorage(STORAGE_KEYS.STATS, updated);
}

export interface CacheEntry {
  words: { chinese: string; english: string; phonetic: string }[];
  timestamp: number;
}

export interface SentenceCacheEntry {
  sentences: { chinese: string; english: string; explanation: string }[];
  timestamp: number;
}

async function getCacheStore<T>(key: string): Promise<Record<string, T>> {
  return readStorage<Record<string, T>>(key, {});
}

async function setCacheStore<T>(key: string, store: Record<string, T>): Promise<void> {
  await writeStorage(key, store);
}

export async function getCachedTranslation(text: string, mode?: string): Promise<CacheEntry | null> {
  const key = cacheKey(text, mode);
  const store = await getCacheStore<CacheEntry>(STORAGE_KEYS.CACHE);
  const entry = store[key];
  if (!entry) return null;
  if (Date.now() - entry.timestamp >= CACHE_TTL) return null;
  return entry;
}

export async function setCachedTranslation(text: string, words: CacheEntry['words'], mode?: string): Promise<void> {
  const key = cacheKey(text, mode);
  const store = await getCacheStore<CacheEntry>(STORAGE_KEYS.CACHE);
  store[key] = { words, timestamp: Date.now() };
  pruneOldest(store, CACHE_LIMIT);
  await setCacheStore(STORAGE_KEYS.CACHE, store);
}

export async function getTranslationCache(): Promise<Record<string, CacheEntry>> {
  return getCacheStore<CacheEntry>(STORAGE_KEYS.CACHE);
}

export async function getCachedSentenceTranslation(text: string, mode?: string): Promise<SentenceCacheEntry | null> {
  const key = cacheKey(text, mode);
  const store = await getCacheStore<SentenceCacheEntry>(STORAGE_KEYS.SENTENCE_CACHE);
  const entry = store[key];
  if (!entry) return null;
  if (Date.now() - entry.timestamp >= CACHE_TTL) return null;
  if (!entry.sentences || entry.sentences.length === 0) return null;
  return entry;
}

export async function setCachedSentenceTranslation(
  text: string,
  sentences: SentenceCacheEntry['sentences'],
  mode?: string
): Promise<void> {
  if (!sentences || sentences.length === 0) return;
  const key = cacheKey(text, mode);
  const store = await getCacheStore<SentenceCacheEntry>(STORAGE_KEYS.SENTENCE_CACHE);
  store[key] = { sentences, timestamp: Date.now() };
  pruneOldest(store, CACHE_LIMIT);
  await setCacheStore(STORAGE_KEYS.SENTENCE_CACHE, store);
}

export type WordSource =
  | { type: 'ai' }
  | { type: 'wordlist'; name: string }
  | { type: 'custom' };

export interface LearnedWordEntry {
  chinese: string;
  english: string;
  phonetic: string;
  count: number;
  lastSeenAt: number;
  source?: WordSource;
}

export interface CustomWordEntry {
  chinese: string;
  english: string;
  phonetic: string;
  updatedAt: number;
}

export interface WordbookData {
  learned: Record<string, LearnedWordEntry>;
  custom: Record<string, CustomWordEntry>;
}

export async function getWordbook(): Promise<WordbookData> {
  const stored = await readStorage<Partial<WordbookData>>(STORAGE_KEYS.WORDBOOK, {});
  return {
    learned: stored.learned || {},
    custom: stored.custom || {},
  };
}

export async function upsertCustomWord(entry: Omit<CustomWordEntry, 'updatedAt'>): Promise<void> {
  const wordbook = await getWordbook();
  wordbook.custom[entry.chinese] = { ...entry, updatedAt: Date.now() };
  await writeStorage(STORAGE_KEYS.WORDBOOK, wordbook);
}

export async function deleteCustomWord(chinese: string): Promise<void> {
  const wordbook = await getWordbook();
  delete wordbook.custom[chinese];
  await writeStorage(STORAGE_KEYS.WORDBOOK, wordbook);
}

export async function addLearnedWords(
  words: { chinese: string; english: string; phonetic: string }[],
  source?: WordSource
): Promise<void> {
  if (words.length === 0) return;

  const wordbook = await getWordbook();
  const now = Date.now();

  for (const word of words) {
    const existing = wordbook.learned[word.chinese];
    if (existing) {
      wordbook.learned[word.chinese] = {
        ...existing,
        english: word.english,
        phonetic: word.phonetic,
        count: existing.count + 1,
        lastSeenAt: now,
        source: source || existing.source,
      };
      continue;
    }

    wordbook.learned[word.chinese] = {
      chinese: word.chinese,
      english: word.english,
      phonetic: word.phonetic,
      count: 1,
      lastSeenAt: now,
      source,
    };
  }

  await writeStorage(STORAGE_KEYS.WORDBOOK, wordbook);
}

export async function clearLearnedWords(): Promise<void> {
  const wordbook = await getWordbook();
  wordbook.learned = {};
  await writeStorage(STORAGE_KEYS.WORDBOOK, wordbook);
}

export async function clearTranslationCache(): Promise<void> {
  await writeStorage(STORAGE_KEYS.CACHE, {});
  await writeStorage(STORAGE_KEYS.SENTENCE_CACHE, {});
}

export async function getBackupData(): Promise<Record<string, unknown>> {
  return chrome.storage.local.get([
    STORAGE_KEYS.SETTINGS,
    STORAGE_KEYS.STATS,
    STORAGE_KEYS.AI_USAGE,
    STORAGE_KEYS.CACHE,
    STORAGE_KEYS.SENTENCE_CACHE,
    STORAGE_KEYS.WORDBOOK,
    STORAGE_KEYS.MASTERED_WORDS,
    STORAGE_KEYS.STUDY_WORD_LISTS,
  ]);
}

export async function restoreBackupData(data: Record<string, unknown>): Promise<void> {
  await chrome.storage.local.set(data);
}

export interface WebDavBackupConfig {
  serverUrl: string;
  dirPath: string;
  username: string;
  password: string;
}

export interface S3BackupConfig {
  endpoint: string;
  region: string;
  bucket: string;
  prefix: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export interface BackupRemoteSettings {
  webdav?: WebDavBackupConfig;
  s3?: S3BackupConfig;
}

export async function getBackupRemoteSettings(): Promise<BackupRemoteSettings> {
  return readStorage<BackupRemoteSettings>(STORAGE_KEYS.BACKUP_REMOTES, {});
}

export async function saveBackupRemoteSettings(settings: BackupRemoteSettings): Promise<void> {
  await writeStorage(STORAGE_KEYS.BACKUP_REMOTES, settings);
}

export interface MasteredWordEntry {
  english: string;
  chinese: string;
  masteredAt: number;
}

export async function getMasteredWords(): Promise<Record<string, MasteredWordEntry>> {
  return readStorage<Record<string, MasteredWordEntry>>(STORAGE_KEYS.MASTERED_WORDS, {});
}

export async function addMasteredWord(entry: Omit<MasteredWordEntry, 'masteredAt'>): Promise<void> {
  const mastered = await getMasteredWords();
  mastered[entry.english.toLowerCase()] = {
    ...entry,
    masteredAt: Date.now(),
  };
  await writeStorage(STORAGE_KEYS.MASTERED_WORDS, mastered);

  const stats = await getStats();
  await updateStats({ masteredCount: stats.masteredCount + 1 });
}

export async function removeMasteredWord(english: string): Promise<void> {
  const mastered = await getMasteredWords();
  const key = english.toLowerCase();
  if (!mastered[key]) return;

  delete mastered[key];
  await writeStorage(STORAGE_KEYS.MASTERED_WORDS, mastered);

  const stats = await getStats();
  await updateStats({ masteredCount: Math.max(0, stats.masteredCount - 1) });
}

export async function isMasteredWord(english: string): Promise<boolean> {
  const mastered = await getMasteredWords();
  return !!mastered[english.toLowerCase()];
}

export async function clearMasteredWords(): Promise<void> {
  await writeStorage(STORAGE_KEYS.MASTERED_WORDS, {});
  await updateStats({ masteredCount: 0 });
}

function normalizeChineseList(chinese: string[]): string[] {
  return chinese.map((item) => item.trim()).filter(Boolean);
}

function normalizeEnglish(value: string): string {
  return value.trim().toLowerCase();
}

function normalizeStudyWordEntries(entries: StudyWordEntry[]): StudyWordEntry[] {
  const seen = new Set<string>();
  const result: StudyWordEntry[] = [];

  for (const entry of entries) {
    const english = normalizeEnglish(entry.english);
    if (!english || !ENGLISH_WORD_REGEX.test(english) || seen.has(english)) continue;

    seen.add(english);
    result.push({
      english,
      chinese: normalizeChineseList(entry.chinese || []),
      phonetic: entry.phonetic?.trim() || undefined,
    });
  }

  return result;
}

function createStudyWordListId(): string {
  return `wordlist_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function getStudyWordLists(): Promise<StudyWordList[]> {
  return readStorage<StudyWordList[]>(STORAGE_KEYS.STUDY_WORD_LISTS, []);
}

export async function getStudyWordListById(id: string): Promise<StudyWordList | null> {
  const lists = await getStudyWordLists();
  return lists.find((list) => list.id === id) || null;
}

export async function getActiveStudyWordList(): Promise<StudyWordList | null> {
  const settings = await getSettings();
  if (!settings.activeWordListId) return null;
  return getStudyWordListById(settings.activeWordListId);
}

export async function addStudyWordList(
  name: string,
  words: StudyWordEntry[],
  source: 'local' | 'remote' = 'local'
): Promise<StudyWordList> {
  const lists = await getStudyWordLists();
  const now = Date.now();

  const newList: StudyWordList = {
    id: createStudyWordListId(),
    name,
    words: normalizeStudyWordEntries(words),
    source,
    createdAt: now,
    updatedAt: now,
  };

  lists.push(newList);
  await writeStorage(STORAGE_KEYS.STUDY_WORD_LISTS, lists);
  return newList;
}

export async function updateStudyWordList(
  id: string,
  updates: Partial<Pick<StudyWordList, 'name' | 'words'>>
): Promise<void> {
  const lists = await getStudyWordLists();
  const index = lists.findIndex((list) => list.id === id);
  if (index === -1) return;

  const nextWords = updates.words ? normalizeStudyWordEntries(updates.words) : undefined;
  lists[index] = {
    ...lists[index],
    ...updates,
    words: nextWords ?? lists[index].words,
    updatedAt: Date.now(),
  };

  await writeStorage(STORAGE_KEYS.STUDY_WORD_LISTS, lists);
}

export async function updateStudyWordListTranslations(id: string, translations: StudyWordEntry[]): Promise<void> {
  const lists = await getStudyWordLists();
  const index = lists.findIndex((list) => list.id === id);
  if (index === -1) return;

  const translationMap = new Map<string, StudyWordEntry>();
  for (const entry of translations) {
    translationMap.set(normalizeEnglish(entry.english), entry);
  }

  lists[index].words = lists[index].words.map((word) => {
    const translation = translationMap.get(normalizeEnglish(word.english));
    if (!translation) return word;

    return {
      ...word,
      chinese: normalizeChineseList(translation.chinese || []),
      phonetic: translation.phonetic || word.phonetic,
    };
  });
  lists[index].updatedAt = Date.now();

  await writeStorage(STORAGE_KEYS.STUDY_WORD_LISTS, lists);
}

export async function deleteStudyWordList(id: string): Promise<void> {
  const lists = await getStudyWordLists();
  await writeStorage(
    STORAGE_KEYS.STUDY_WORD_LISTS,
    lists.filter((list) => list.id !== id)
  );

  const settings = await getSettings();
  if (settings.activeWordListId === id) {
    await saveSettings({ activeWordListId: undefined });
  }
}

export async function setActiveWordList(id: string | undefined): Promise<void> {
  await saveSettings({ activeWordListId: id });
}

export function parseWordListFromText(text: string): string[] {
  return text
    .split(/[\n\r]+/)
    .map((line) => normalizeEnglish(line))
    .filter((word) => Boolean(word) && ENGLISH_WORD_REGEX.test(word));
}

function parseBilingualLine(line: string): { english: string; chinese: string[] } {
  if (line.includes('\t')) {
    const parts = line.split('\t').map((part) => part.trim()).filter(Boolean);
    if (parts.length >= 2) {
      return { english: parts[0], chinese: parts.slice(1) };
    }
  }

  if (line.includes(':')) {
    const index = line.indexOf(':');
    return {
      english: line.slice(0, index).trim(),
      chinese: line
        .slice(index + 1)
        .split(/[,，]/)
        .map((part) => part.trim())
        .filter(Boolean),
    };
  }

  if (line.includes(',')) {
    const parts = line.split(',').map((part) => part.trim()).filter(Boolean);
    if (parts.length >= 2) {
      return { english: parts[0], chinese: parts.slice(1) };
    }
  }

  return { english: line.trim(), chinese: [] };
}

export function parseWordListWithTranslations(text: string): StudyWordEntry[] {
  const entries: StudyWordEntry[] = [];

  for (const line of text.split(/[\n\r]+/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const parsed = parseBilingualLine(trimmed);
    const english = normalizeEnglish(parsed.english);
    if (!english || !ENGLISH_WORD_REGEX.test(english)) continue;

    entries.push({
      english,
      chinese: normalizeChineseList(parsed.chinese),
      phonetic: undefined,
    });
  }

  return normalizeStudyWordEntries(entries);
}
