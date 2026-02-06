import {
  WordItem,
  WordDetails,
  UserSettings,
  CheckEnglishGrammarResponse,
  StudyWordEntry,
  DifficultyLevel,
  SentenceItem,
} from '@/shared/types';
import { API_PROVIDERS, DIFFICULTY_LEVEL_OPTIONS } from '@/shared/constants';
import { incrementAiUsage } from '@/shared/storage';

export type AnalysisSource = 'local' | 'ai' | 'hybrid';

type ProviderKind = 'openai' | 'claude' | 'custom';

type ProviderRequestArgs = {
  provider: ProviderKind;
  prompt: string;
  apiKey: string;
  baseUrl: string;
  model: string;
};

type ProviderRequestResult = {
  text: string;
  tokens: number;
};

type SentenceMatchResult = {
  chinese: string;
  position: number;
  matchType: 'exact' | 'fuzzy';
};

type ParsedWord = Omit<WordItem, 'position'>;

class RateLimiter {
  private timestamps: number[] = [];
  private limit = 0;
  private readonly windowMs = 60000;

  setLimit(limit: number): void {
    this.limit = limit;
  }

  async waitForSlot(): Promise<void> {
    if (this.limit <= 0) return;

    this.pruneExpired();

    if (this.timestamps.length >= this.limit) {
      const oldest = this.timestamps[0];
      const waitTime = this.windowMs - (Date.now() - oldest) + 100;
      if (waitTime > 0) {
        await sleep(waitTime);
        return this.waitForSlot();
      }
    }

    this.timestamps.push(Date.now());
  }

  private pruneExpired(): void {
    const now = Date.now();
    this.timestamps = this.timestamps.filter((timestamp) => now - timestamp < this.windowMs);
  }
}

const rateLimiter = new RateLimiter();

export interface AnalyzeResult {
  words: WordItem[];
  source: AnalysisSource;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getDifficultyDescription(level: DifficultyLevel): string {
  const matched = DIFFICULTY_LEVEL_OPTIONS.find((option) => option.value === level);
  return matched?.description || '常用词汇';
}

function parseJsonArray<T>(text: string): T[] | null {
  const match = text.match(/\[[\s\S]*\]/);
  if (!match) return null;

  try {
    const parsed = JSON.parse(match[0]);
    return Array.isArray(parsed) ? (parsed as T[]) : null;
  } catch {
    return null;
  }
}

function parseJsonObject<T>(text: string): T | null {
  const direct = extractJsonObject(text);
  if (!direct) return null;

  try {
    return JSON.parse(direct) as T;
  } catch {
    return null;
  }
}

function normalizeOpenAiCompatibleUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  return trimmed.endsWith('/chat/completions') ? trimmed : `${trimmed}/chat/completions`;
}

function resolveProviderRequest(settings: UserSettings): {
  provider: ProviderKind;
  apiKey: string;
  baseUrl: string;
  model: string;
} {
  const apiKey = settings.apiKey?.trim() || '';
  if (!apiKey) {
    throw new Error('API Key not configured');
  }

  if (settings.apiProvider === 'openai') {
    return {
      provider: 'openai',
      apiKey,
      baseUrl: API_PROVIDERS.openai.baseUrl,
      model: API_PROVIDERS.openai.model,
    };
  }

  if (settings.apiProvider === 'claude') {
    return {
      provider: 'claude',
      apiKey,
      baseUrl: API_PROVIDERS.claude.baseUrl,
      model: API_PROVIDERS.claude.model,
    };
  }

  if (settings.apiProvider === 'custom') {
    const baseUrl = normalizeOpenAiCompatibleUrl(settings.customApiUrl || '');
    if (!baseUrl) {
      throw new Error('Custom API URL not configured');
    }

    return {
      provider: 'custom',
      apiKey,
      baseUrl,
      model: settings.customModel?.trim() || 'gpt-4o-mini',
    };
  }

  throw new Error('Invalid API provider configuration');
}

function getOpenAiTotalTokens(data: unknown): number {
  if (!data || typeof data !== 'object') return 0;

  const usage = (data as { usage?: unknown }).usage;
  if (!usage || typeof usage !== 'object') return 0;

  const total = (usage as { total_tokens?: unknown }).total_tokens;
  if (typeof total === 'number') return total;

  const prompt = (usage as { prompt_tokens?: unknown }).prompt_tokens;
  const completion = (usage as { completion_tokens?: unknown }).completion_tokens;
  if (typeof prompt === 'number' && typeof completion === 'number') return prompt + completion;

  return 0;
}

function getClaudeTotalTokens(data: unknown): number {
  if (!data || typeof data !== 'object') return 0;

  const usage = (data as { usage?: unknown }).usage;
  if (!usage || typeof usage !== 'object') return 0;

  const input = (usage as { input_tokens?: unknown }).input_tokens;
  const output = (usage as { output_tokens?: unknown }).output_tokens;
  if (typeof input === 'number' && typeof output === 'number') return input + output;

  return 0;
}

async function requestOpenAiLike(args: {
  url: string;
  apiKey: string;
  prompt: string;
  model: string;
}): Promise<ProviderRequestResult> {
  const response = await fetch(args.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${args.apiKey}`,
    },
    body: JSON.stringify({
      model: args.model,
      messages: [
        { role: 'system', content: '你是一个专业的英语学习助手，帮助用户学习英语词汇。' },
        { role: 'user', content: args.prompt },
      ],
      temperature: 0.3,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`OpenAI-compatible API error: ${response.status} ${errorText}`.trim());
  }

  const data = await response.json();
  return {
    text: data?.choices?.[0]?.message?.content || '',
    tokens: getOpenAiTotalTokens(data),
  };
}

async function requestClaude(args: {
  url: string;
  apiKey: string;
  prompt: string;
  model: string;
}): Promise<ProviderRequestResult> {
  const response = await fetch(args.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': args.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: args.model,
      max_tokens: 1024,
      messages: [{ role: 'user', content: args.prompt }],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`Claude API error: ${response.status} ${errorText}`.trim());
  }

  const data = await response.json();
  return {
    text: data?.content?.[0]?.text || '',
    tokens: getClaudeTotalTokens(data),
  };
}

async function dispatchProviderRequest(args: ProviderRequestArgs): Promise<ProviderRequestResult> {
  if (args.provider === 'claude') {
    return requestClaude({
      url: `${args.baseUrl}/messages`,
      apiKey: args.apiKey,
      prompt: args.prompt,
      model: args.model,
    });
  }

  const url = args.provider === 'openai'
    ? `${args.baseUrl}/chat/completions`
    : normalizeOpenAiCompatibleUrl(args.baseUrl);

  return requestOpenAiLike({
    url,
    apiKey: args.apiKey,
    prompt: args.prompt,
    model: args.model,
  });
}

async function callAI(prompt: string, settings: UserSettings): Promise<string> {
  const request = resolveProviderRequest(settings);
  let tokens = 0;

  try {
    const result = await dispatchProviderRequest({
      provider: request.provider,
      prompt,
      apiKey: request.apiKey,
      baseUrl: request.baseUrl,
      model: request.model,
    });
    tokens = result.tokens;
    return result.text;
  } finally {
    try {
      await incrementAiUsage({ calls: 1, tokens });
    } catch {
    }
  }
}

function setRateLimit(settings: UserSettings): Promise<void> {
  rateLimiter.setLimit(settings.rpmLimit || 0);
  return rateLimiter.waitForSlot();
}

function mapAiWordsToPositions(text: string, words: ParsedWord[]): WordItem[] {
  return words
    .map((word) => ({
      ...word,
      position: text.indexOf(word.chinese),
    }))
    .filter((word) => word.position !== -1);
}

function parseSentenceItems(text: string, responseText: string, settings: UserSettings): SentenceItem[] {
  const parsed = parseJsonArray<{
    chinese?: unknown;
    english?: unknown;
    explanation?: unknown;
  }>(responseText);

  if (!parsed) {
    if (settings.debugLog) {
      console.warn('[Weave]', 'analyzeSentencesWithAI: no JSON array found', {
        responseLen: responseText.length,
        responseSample: responseText.slice(0, 400),
      });
    }
    return [];
  }

  const sentences: SentenceItem[] = [];
  let exactMatches = 0;
  let fuzzyMatches = 0;
  let dropped = 0;

  for (const item of parsed) {
    const chinese = typeof item.chinese === 'string' ? item.chinese.trim() : '';
    const english = typeof item.english === 'string' ? item.english.trim() : '';
    const explanation = typeof item.explanation === 'string' ? item.explanation.trim() : '';
    if (!chinese || !english) {
      dropped++;
      continue;
    }

    const matched = matchSentenceInText(text, chinese);
    if (!matched) {
      dropped++;
      continue;
    }

    if (matched.matchType === 'exact') exactMatches++;
    else fuzzyMatches++;

    sentences.push({
      chinese: matched.chinese,
      english,
      explanation,
      position: matched.position,
    });
  }

  if (settings.debugLog) {
    console.log('[Weave]', 'analyzeSentencesWithAI parsed', {
      parsed: parsed.length,
      kept: sentences.length,
      exactMatches,
      fuzzyMatches,
      dropped,
      sample: sentences.slice(0, 3).map((sentence) => sentence.chinese),
    });
  }

  return sentences;
}

export async function analyzeTextWithAI(
  text: string,
  wordList: StudyWordEntry[] | undefined,
  settings: UserSettings
): Promise<AnalyzeResult> {
  const maxWords = settings.maxWordsPerRequest || 15;
  const learningMode = settings.learningMode || 'ai';
  const difficultyLevel = settings.difficultyLevel || 'intermediate';

  const translatedEntries = wordList?.filter((entry) => entry.chinese.length > 0) || [];

  if (learningMode === 'wordlist') {
    const words = translatedEntries.length > 0 ? matchWordsLocally(text, translatedEntries, maxWords) : [];
    return { words, source: 'local' };
  }

  if (learningMode === 'hybrid') {
    const localQuota = Math.ceil(maxWords / 2);
    const localWords = translatedEntries.length > 0 ? matchWordsLocally(text, translatedEntries, localQuota) : [];

    const aiQuota = maxWords - localWords.length;
    const aiWords = aiQuota > 0
      ? await analyzeWordsByAI(text, aiQuota, difficultyLevel, settings, localWords)
      : [];

    return {
      words: [...localWords, ...aiWords].slice(0, maxWords),
      source: aiWords.length > 0 ? 'hybrid' : 'local',
    };
  }

  return {
    words: await analyzeWordsByAI(text, maxWords, difficultyLevel, settings, []),
    source: 'ai',
  };
}

async function analyzeWordsByAI(
  text: string,
  maxWords: number,
  difficultyLevel: DifficultyLevel,
  settings: UserSettings,
  excludeWords: WordItem[]
): Promise<WordItem[]> {
  await setRateLimit(settings);

  const difficultyDesc = getDifficultyDescription(difficultyLevel);
  const excluded = excludeWords.map((word) => word.chinese).join('、');
  const excludeNote = excluded ? `\n5. 不要选择以下词语（已被选中）：${excluded}` : '';

  const prompt = `分析以下中文文本，找出适合英语学习者学习的词汇。

目标难度级别：${difficultyDesc}

返回 JSON 格式的数组，每个元素包含：
- chinese: 中文原词（必填）
- english: 英文翻译（必填）
- phonetic: 音标（必填，如 /wɜːrd/）
- partOfSpeech: 词性（如 n./v./adj./adv.）
- definition: 简短中文释义
- example: 简短英文例句

注意：
1. 只选择有学习价值的词汇，不要选择人名、地名等专有名词
2. 根据难度级别选择合适的词汇
3. 最多返回 ${maxWords} 个词汇
4. 每个字段都要填写完整${excludeNote}

文本内容：
${text}

请直接返回 JSON 数组，不要包含其他说明文字。`;

  const response = await callAI(prompt, settings);
  const parsed = parseJsonArray<ParsedWord>(response);
  if (!parsed) return [];
  return mapAiWordsToPositions(text, parsed);
}

export async function analyzeSentencesWithAI(
  text: string,
  maxSentences: number,
  settings: UserSettings
): Promise<SentenceItem[]> {
  await setRateLimit(settings);

  const prompt = `你将收到一段中文文本，文本按行分割（每一行对应网页中的一个文本块）。请从中挑选适合英语学习的“完整中文句子”，并给出英文翻译与简短解释。

返回 JSON 数组，每个元素包含：
- chinese: 中文原句（必须是你从原文中逐字复制的句子片段：包括所有标点、空格、英文大小写；且必须完全位于同一行内，不要跨行拼接）
- english: 对应的自然英文翻译（保持原意与语气）
- explanation: 用简体中文解释翻译要点/表达/语法（1-3 句即可，别太长）

注意：
1. 最多返回 ${maxSentences} 句
2. 优先选择有学习价值的句子（表达、句型、搭配），不要选纯标题/碎片化短语
3. chinese 字段必须能在原文中直接搜索到，否则前端无法替换（尤其注意英文单词两侧的空格要保持一致）

文本：
${text}

请直接返回 JSON 数组，不要包含其他说明文字。`;

  const response = await callAI(prompt, settings);
  return parseSentenceItems(text, response, settings);
}

function matchSentenceInText(text: string, sentence: string): SentenceMatchResult | null {
  const exactPos = text.indexOf(sentence);
  if (exactPos !== -1) {
    return { chinese: sentence, position: exactPos, matchType: 'exact' };
  }

  const lines = text.split('\n');
  const matcher = buildFlexibleWhitespaceRegExp(sentence);

  let offset = 0;
  for (const line of lines) {
    const found = matcher.exec(line);
    if (found && typeof found.index === 'number') {
      return { chinese: found[0], position: offset + found.index, matchType: 'fuzzy' };
    }
    offset += line.length + 1;
  }

  return null;
}

function buildFlexibleWhitespaceRegExp(sentence: string): RegExp {
  const chars = Array.from(sentence);
  let pattern = '';

  for (let i = 0; i < chars.length; i++) {
    const char = chars[i];
    if (/\s/.test(char)) {
      pattern += '\\s*';
      continue;
    }

    pattern += escapeRegExpChar(char);

    const next = chars[i + 1];
    if (!next || /\s/.test(next)) continue;

    if ((isCjkChar(char) && isAsciiChar(next)) || (isAsciiChar(char) && isCjkChar(next))) {
      pattern += '\\s*';
    }
  }

  return new RegExp(pattern, 'i');
}

function isCjkChar(char: string): boolean {
  return /[\u4e00-\u9fff]/.test(char);
}

function isAsciiChar(char: string): boolean {
  const code = char.charCodeAt(0);
  return code >= 0x00 && code <= 0x7f;
}

function escapeRegExpChar(char: string): string {
  return char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchWordsLocally(text: string, wordList: StudyWordEntry[], maxWords: number): WordItem[] {
  const mapping: Array<{ chinese: string; entry: StudyWordEntry }> = [];

  for (const entry of wordList) {
    for (const chinese of entry.chinese) {
      if (chinese.length >= 2) {
        mapping.push({ chinese, entry });
      }
    }
  }

  mapping.sort((a, b) => b.chinese.length - a.chinese.length);

  const results: WordItem[] = [];
  const occupied = new Set<number>();

  for (const { chinese, entry } of mapping) {
    if (results.length >= maxWords) break;

    let position = text.indexOf(chinese);
    while (position !== -1) {
      let overlap = false;
      for (let i = position; i < position + chinese.length; i++) {
        if (occupied.has(i)) {
          overlap = true;
          break;
        }
      }

      if (!overlap) {
        for (let i = position; i < position + chinese.length; i++) {
          occupied.add(i);
        }

        results.push({
          chinese,
          english: entry.english,
          phonetic: entry.phonetic || '',
          position,
        });

        if (results.length >= maxWords) break;
      }

      position = text.indexOf(chinese, position + 1);
    }
  }

  return results;
}

function parseBatchTranslations(response: string): StudyWordEntry[] {
  const parsed = parseJsonArray<{
    english?: unknown;
    chinese?: unknown;
    phonetic?: unknown;
  }>(response);

  if (!parsed) return [];

  const result: StudyWordEntry[] = [];
  for (const item of parsed) {
    if (typeof item.english !== 'string' || !Array.isArray(item.chinese)) continue;

    result.push({
      english: item.english.toLowerCase().trim(),
      chinese: item.chinese.filter((word): word is string => typeof word === 'string').map((word) => word.trim()).filter(Boolean),
      phonetic: typeof item.phonetic === 'string' ? item.phonetic.trim() : undefined,
    });
  }

  return result;
}

export async function batchTranslateWords(words: string[], settings: UserSettings): Promise<StudyWordEntry[]> {
  const batch = words.slice(0, 10);
  if (batch.length === 0) return [];

  await setRateLimit(settings);

  const prompt = `请将以下英文单词翻译为中文。每个单词可能有多个常用中文翻译，请都列出。

返回 JSON 格式的数组，每个元素包含：
- english: 英文单词（保持原样）
- chinese: 中文翻译数组（1-5个常用翻译）
- phonetic: 音标

单词列表：
${batch.join('\n')}

请直接返回 JSON 数组，不要包含其他说明文字。例如：
[
  { "english": "develop", "chinese": ["发展", "开发", "研发"], "phonetic": "/dɪˈveləp/" },
  { "english": "country", "chinese": ["国家", "乡村"], "phonetic": "/ˈkʌntri/" }
]`;

  try {
    const response = await callAI(prompt, settings);
    return parseBatchTranslations(response);
  } catch (error) {
    console.error('Failed to translate words batch:', error);
    return batch.map((word) => ({
      english: word.toLowerCase().trim(),
      chinese: [],
      phonetic: undefined,
    }));
  }
}

export async function getWordDetailsWithAI(
  word: string,
  context: string,
  settings: UserSettings,
  cachedInfo?: Partial<WordItem>
): Promise<WordDetails> {
  if (cachedInfo?.partOfSpeech && cachedInfo?.definition && cachedInfo?.example) {
    return {
      word,
      phonetic: cachedInfo.phonetic || '',
      partOfSpeech: cachedInfo.partOfSpeech,
      definition: cachedInfo.definition,
      example: cachedInfo.example,
      contextMeaning: cachedInfo.definition,
    };
  }

  await setRateLimit(settings);

  const prompt = `请提供以下英文单词的详细信息，返回 JSON 格式：

单词：${word}
上下文：${context}

返回格式：
{
  "word": "单词",
  "phonetic": "音标",
  "partOfSpeech": "词性",
  "definition": "中文释义",
  "example": "英文例句",
  "contextMeaning": "在当前上下文中的具体含义"
}

请直接返回 JSON 对象，不要包含其他说明文字。`;

  const response = await callAI(prompt, settings);
  const parsed = parseJsonObject<WordDetails>(response);

  if (parsed) {
    return parsed;
  }

  return {
    word,
    phonetic: cachedInfo?.phonetic || '',
    partOfSpeech: cachedInfo?.partOfSpeech || '',
    definition: cachedInfo?.definition || '无法获取释义',
    example: cachedInfo?.example || '',
    contextMeaning: '',
  };
}

export async function translateToEnglishWithAI(text: string, settings: UserSettings): Promise<string> {
  await setRateLimit(settings);

  const prompt = `把下面内容翻译为自然、地道的英文。

要求：
1. 保持原意，不要添加额外信息
2. 如果原文已经是英文，只做必要的轻微润色
3. 只返回 JSON，不要包含其他说明

返回格式：
{ "english": "..." }

内容：
${text}`;

  const response = await callAI(prompt, settings);
  const parsed = parseJsonObject<{ english?: unknown }>(response);
  if (typeof parsed?.english === 'string') {
    return parsed.english.trim();
  }
  return response.trim();
}

export async function translateToChineseWithAI(text: string, settings: UserSettings): Promise<string> {
  await setRateLimit(settings);

  const prompt = `请将下面的内容翻译为简体中文。

要求：
1. 翻译要准确、自然、通顺
2. 保持原文的语气和风格
3. 如果原文已经是中文，只做必要的润色
4. 只返回 JSON，不要包含其他说明

返回格式：
{ "chinese": "翻译结果..." }

内容：
${text}`;

  const response = await callAI(prompt, settings);
  const parsed = parseJsonObject<{ chinese?: unknown }>(response);
  if (typeof parsed?.chinese === 'string') {
    return parsed.chinese.trim();
  }
  return response.trim();
}

export async function checkEnglishGrammarWithAI(
  text: string,
  settings: UserSettings
): Promise<CheckEnglishGrammarResponse> {
  await setRateLimit(settings);

  const prompt = `请检查下面英文文本的拼写、语法、用词和表达是否自然，并给出修订版。

要求：
1. correctedText 必须是英文
2. 保持原意，避免过度改写
3. suggestions 用简洁中文描述，最多 8 条
4. 只返回 JSON，不要包含其他说明

返回格式：
{
  "correctedText": "...",
  "suggestions": [
    { "type": "grammar|spelling|style|clarity|other", "message": "..." }
  ]
}

文本：
${text}`;

  const response = await callAI(prompt, settings);
  const parsed = parseJsonObject<{ correctedText?: unknown; suggestions?: unknown }>(response);

  if (parsed) {
    const suggestions = Array.isArray(parsed.suggestions)
      ? parsed.suggestions
          .filter((item): item is { type?: unknown; message?: unknown } => Boolean(item) && typeof item === 'object')
          .map((item) => ({
            type: typeof item.type === 'string'
              ? (item.type as CheckEnglishGrammarResponse['suggestions'][number]['type'])
              : 'other',
            message: typeof item.message === 'string' ? item.message : '',
          }))
          .filter((item) => item.message.trim().length > 0)
      : [];

    return {
      correctedText: typeof parsed.correctedText === 'string' ? parsed.correctedText : response.trim(),
      suggestions,
    };
  }

  return { correctedText: response.trim(), suggestions: [] };
}

function extractJsonObject(text: string): string | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced?.[1]) return fenced[1].trim();

  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  return text.slice(start, end + 1).trim();
}
