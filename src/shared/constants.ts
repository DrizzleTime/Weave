export const DENSITY_PRESETS = [
  { value: 10, label: '10%' },
  { value: 30, label: '30%' },
  { value: 50, label: '50%' },
  { value: 70, label: '70%' },
  { value: 100, label: '100%' },
] as const;

export const API_PROVIDERS = {
  openai: {
    label: 'OpenAI 官方',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
  },
  claude: {
    label: 'Claude 官方',
    baseUrl: 'https://api.anthropic.com/v1',
    model: 'claude-3-haiku-20240307',
  },
  custom: {
    label: '第三方 / OpenAI 兼容',
    baseUrl: '',
    model: '',
  },
} as const;

export const HIGHLIGHT_COLORS = [
  { value: '#e6f7ff', label: '天空蓝' },
  { value: '#d6e4ff', label: '极光蓝' },
  { value: '#f6ffed', label: '薄荷绿' },
  { value: '#d9f7be', label: '青草绿' },
  { value: '#fff7e6', label: '奶油橙' },
  { value: '#ffe7ba', label: '蜜桃橙' },
  { value: '#fff0f6', label: '樱花粉' },
  { value: '#ffd6e7', label: '玫瑰粉' },
  { value: '#f9f0ff', label: '薰衣草' },
  { value: '#efdbff', label: '梦幻紫' },
] as const;

export const VOICE_LANGUAGES = [
  { value: 'en-US', label: '美式英语' },
  { value: 'en-GB', label: '英式英语' },
  { value: 'en-AU', label: '澳式英语' },
  { value: 'en-IN', label: '印度英语' },
] as const;

export const RPM_LIMIT_PRESETS = [
  { value: 0, label: '无限制' },
  { value: 3, label: '3 次/分钟' },
  { value: 5, label: '5 次/分钟' },
  { value: 10, label: '10 次/分钟' },
  { value: 20, label: '20 次/分钟' },
  { value: 30, label: '30 次/分钟' },
  { value: 60, label: '60 次/分钟' },
] as const;

export const MAX_WORDS_PRESETS = [
  { value: 5, label: '5 个词汇' },
  { value: 10, label: '10 个词汇' },
  { value: 15, label: '15 个词汇' },
  { value: 20, label: '20 个词汇' },
  { value: 30, label: '30 个词汇' },
] as const;

export const VOICE_RATE_PRESETS = [
  { value: 0.5, label: '0.5x 极慢' },
  { value: 0.7, label: '0.7x 较慢' },
  { value: 0.9, label: '0.9x 稍慢' },
  { value: 1.0, label: '1.0x 正常' },
  { value: 1.2, label: '1.2x 稍快' },
  { value: 1.5, label: '1.5x 较快' },
  { value: 2.0, label: '2.0x 极快' },
] as const;

export const VOICE_PITCH_PRESETS = [
  { value: 0.5, label: '0.5 低沉' },
  { value: 0.75, label: '0.75 较低' },
  { value: 1.0, label: '1.0 正常' },
  { value: 1.25, label: '1.25 较高' },
  { value: 1.5, label: '1.5 高亢' },
] as const;

export const WEAVE_CLASS = {
  WORD: 'weave-word',
  TOOLTIP: 'weave-tooltip',
  CONTAINER: 'weave-container',
  SENTENCE: 'weave-sentence',
  SENTENCE_ACTION: 'weave-sentence-action',
  SENTENCE_POPUP: 'weave-sentence-popup',
} as const;

export const LEARNING_MODE_OPTIONS = [
  { value: 'ai', label: 'AI 模式', description: '由 AI 智能选择适合学习的词汇' },
  { value: 'wordlist', label: '词库模式', description: '仅从激活的词库中匹配词汇' },
  { value: 'hybrid', label: '混合模式', description: 'AI 分析 + 词库匹配结合' },
] as const;

export const DIFFICULTY_LEVEL_OPTIONS = [
  { value: 'beginner', label: '入门级', description: '基础词汇，适合初学者 (CET4 以下)' },
  { value: 'intermediate', label: '中级', description: '常用词汇，适合有一定基础 (CET4-6)' },
  { value: 'advanced', label: '高级', description: '进阶词汇，适合英语较好 (考研/GRE)' },
  { value: 'academic', label: '学术级', description: '专业/学术词汇，适合高阶学习者' },
] as const;
