import { useCallback, useEffect, useMemo, useState } from 'react';
import { message } from 'antd';
import {
  BACKGROUND_MESSAGE,
  DEFAULT_VOICE_SETTINGS,
  DifficultyLevel,
  LearningMode,
  ReplacementMode,
  UrlMatchType,
  UserSettings,
} from '@/shared/types';
import { getSettings, saveSettings } from '@/shared/storage';
import { useSettingsNotify } from './use-settings-notify';

type RuleListType = 'whitelist' | 'blacklist';

export type ApiTestResult = {
  success: boolean;
  message: string;
};

export function useSettingsPage() {
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [testResult, setTestResult] = useState<ApiTestResult | null>(null);
  const [testing, setTesting] = useState(false);

  const [newWhitelistPattern, setNewWhitelistPattern] = useState('');
  const [newWhitelistMatchType, setNewWhitelistMatchType] = useState<UrlMatchType>('contains');
  const [newBlacklistPattern, setNewBlacklistPattern] = useState('');
  const [newBlacklistMatchType, setNewBlacklistMatchType] = useState<UrlMatchType>('contains');

  const { updateSettings } = useSettingsNotify(settings, setSettings);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    const data = await getSettings();
    setSettings(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const persistSettings = useCallback(
    async (updates: Partial<UserSettings>, successText: string = '设置已保存') => {
      const next = await updateSettings(updates, {
        save: async () => {
          await saveSettings(updates);
        },
      });

      if (next) {
        message.success(successText);
      }

      return next;
    },
    [updateSettings]
  );

  const handleSave = useCallback(
    async (updates: Partial<UserSettings>) => {
      await persistSettings(updates);
    },
    [persistSettings]
  );

  const handleReplacementModeChange = useCallback(
    async (mode: ReplacementMode) => {
      if (!settings) return;

      if (mode === 'sentence' && !settings.apiKey) {
        message.warning('请先配置 API Key 才能使用语句模式');
        return;
      }

      await handleSave({ replacementMode: mode });
    },
    [settings, handleSave]
  );

  const handleApiKeyChange = useCallback((apiKey: string) => {
    setSettings((previous) => {
      if (!previous) return previous;
      return { ...previous, apiKey };
    });
    setTestResult(null);
  }, []);

  const handleApiKeySave = useCallback(async () => {
    if (!settings) return;
    await persistSettings({ apiKey: settings.apiKey }, 'API Key 已保存');
  }, [settings, persistSettings]);

  const testApiConnection = useCallback(async () => {
    if (!settings?.apiKey) {
      setTestResult({ success: false, message: '请先输入 API Key' });
      return;
    }

    setTesting(true);
    setTestResult(null);

    try {
      const testText = `这是一个测试文本，用于验证 API 连接（${Date.now()}）。`;
      const response = await chrome.runtime.sendMessage({
        type: BACKGROUND_MESSAGE.ANALYZE_TEXT,
        payload: { text: testText, level: 'beginner' },
      });

      if (response?.source === 'ai') {
        setTestResult({ success: true, message: '连接成功！已通过 AI 服务返回结果。' });
        return;
      }

      const fallbackReason = response?.error ? `原因：${response.error}` : '原因未知（已回退到本地词库）';
      setTestResult({ success: false, message: `连接失败，未能通过 AI 服务返回结果。${fallbackReason}` });
    } catch (error) {
      setTestResult({ success: false, message: `连接失败: ${String(error)}` });
    } finally {
      setTesting(false);
    }
  }, [settings?.apiKey]);

  const addRule = useCallback(
    async (list: RuleListType) => {
      if (!settings) return;

      const matchType = list === 'whitelist' ? newWhitelistMatchType : newBlacklistMatchType;
      const rawPattern = list === 'whitelist' ? newWhitelistPattern : newBlacklistPattern;
      const pattern = rawPattern.trim();
      if (!pattern) return;

      const rules = list === 'whitelist' ? settings.whitelist : settings.blacklist;
      const exists = rules.some((rule) => rule.matchType === matchType && rule.pattern === pattern);

      if (exists) {
        message.warning(list === 'whitelist' ? '该规则已在白名单中' : '该规则已在黑名单中');
        return;
      }

      const nextRules = [...rules, { matchType, pattern }];
      await handleSave(list === 'whitelist' ? { whitelist: nextRules } : { blacklist: nextRules });

      if (list === 'whitelist') {
        setNewWhitelistPattern('');
      } else {
        setNewBlacklistPattern('');
      }
    },
    [
      settings,
      newWhitelistMatchType,
      newBlacklistMatchType,
      newWhitelistPattern,
      newBlacklistPattern,
      handleSave,
    ]
  );

  const removeRule = useCallback(
    async (list: RuleListType, index: number) => {
      if (!settings) return;

      const rules = list === 'whitelist' ? settings.whitelist : settings.blacklist;
      const nextRules = rules.filter((_, ruleIndex) => ruleIndex !== index);
      await handleSave(list === 'whitelist' ? { whitelist: nextRules } : { blacklist: nextRules });
    },
    [settings, handleSave]
  );

  const playVoiceSample = useCallback(() => {
    if (!settings || !('speechSynthesis' in window)) return;

    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance('Hello, this is a test.');
    utterance.lang = settings.voice?.lang ?? DEFAULT_VOICE_SETTINGS.lang;
    utterance.rate = settings.voice?.rate ?? DEFAULT_VOICE_SETTINGS.rate;
    utterance.pitch = settings.voice?.pitch ?? DEFAULT_VOICE_SETTINGS.pitch;
    speechSynthesis.speak(utterance);
  }, [settings]);

  const replacementMode = useMemo<ReplacementMode>(() => settings?.replacementMode || 'word', [settings]);
  const isSentenceMode = replacementMode === 'sentence';
  const effectiveLearningMode = useMemo<LearningMode>(() => {
    if (isSentenceMode) return 'ai';
    return settings?.learningMode || 'ai';
  }, [isSentenceMode, settings?.learningMode]);

  const difficultyLevel = useMemo<DifficultyLevel>(() => settings?.difficultyLevel || 'intermediate', [settings?.difficultyLevel]);

  return {
    settings,
    loading,
    testResult,
    testing,

    newWhitelistPattern,
    setNewWhitelistPattern,
    newWhitelistMatchType,
    setNewWhitelistMatchType,
    newBlacklistPattern,
    setNewBlacklistPattern,
    newBlacklistMatchType,
    setNewBlacklistMatchType,

    replacementMode,
    isSentenceMode,
    effectiveLearningMode,
    difficultyLevel,

    handleSave,
    handleReplacementModeChange,
    handleApiKeyChange,
    handleApiKeySave,
    testApiConnection,
    addRule,
    removeRule,
    playVoiceSample,
  };
}
