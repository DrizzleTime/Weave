import React, { useState, useEffect } from 'react';
import { Switch, Slider, Select, Typography, Space, Spin, Segmented, message } from 'antd';
import { SettingOutlined, BookOutlined, RobotOutlined, PlusCircleOutlined, CheckCircleOutlined } from '@ant-design/icons';
import {
  UserSettings,
  LearningStats,
  StudyWordList,
  LearningMode,
  UrlMatchRule,
  DifficultyLevel,
  ReplacementMode,
} from '@/shared/types';
import { DIFFICULTY_LEVEL_OPTIONS } from '@/shared/constants';
import { getSettings, saveSettings, getStats, getStudyWordLists, setActiveWordList } from '@/shared/storage';
import { useSettingsNotify } from '@/options/hooks/use-settings-notify';
import logo from '../../assets/logo.svg';

const { Text } = Typography;

const App: React.FC = () => {
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [stats, setStats] = useState<LearningStats | null>(null);
  const [wordLists, setWordLists] = useState<StudyWordList[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentHost, setCurrentHost] = useState<string>('');
  const [isInWhitelist, setIsInWhitelist] = useState(false);
  const { updateSettings } = useSettingsNotify(settings, (next) => setSettings(next));

  useEffect(() => {
    loadData();
    getCurrentTabHost();
  }, []);

  const getCurrentTabHost = async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab?.url) {
        const url = new URL(tab.url);
        setCurrentHost(url.hostname);
      }
    } catch (e) {
      console.error('Failed to get current tab:', e);
    }
  };

  useEffect(() => {
    if (settings && currentHost) {
      const inWhitelist = settings.whitelist.some(
        rule => rule.pattern === currentHost || rule.pattern.includes(currentHost)
      );
      setIsInWhitelist(inWhitelist);
    }
  }, [settings, currentHost]);

  const loadData = async () => {
    const [settingsData, statsData, wordListsData] = await Promise.all([
      getSettings(),
      getStats(),
      getStudyWordLists(),
    ]);
    setSettings(settingsData);
    setStats(statsData);
    setWordLists(wordListsData);
    setLoading(false);
  };

  const updateSettingsAndNotify = async (
    updates: Partial<UserSettings>,
    options?: { save?: (next: UserSettings) => Promise<void> }
  ) => {
    const next = await updateSettings(updates, options);
    if (!next) return;

    if (!options?.save) {
      await saveSettings(updates);
    }
  };

  const handleToggle = async (enabled: boolean) => {
    await updateSettingsAndNotify({ enabled });
  };

  const handleDensityChange = async (density: number) => {
    if (!settings) return;
    const newSettings = { ...settings, density };
    setSettings(newSettings);
    await saveSettings({ density });
  };

  const handleWordListChange = async (wordListId: string | undefined) => {
    await updateSettingsAndNotify(
      { activeWordListId: wordListId },
      { save: async () => setActiveWordList(wordListId) }
    );
  };

  const handleLearningModeChange = async (mode: LearningMode) => {
    await updateSettingsAndNotify({ learningMode: mode });
  };

  const handleReplacementModeChange = async (mode: ReplacementMode) => {
    if (!settings) return;
    if (mode === 'sentence' && !settings.apiKey) {
      message.warning('请先配置 API Key 才能使用语句模式');
      return;
    }
    await updateSettingsAndNotify({ replacementMode: mode });
  };

  const handleDifficultyChange = async (level: DifficultyLevel) => {
    await updateSettingsAndNotify({ difficultyLevel: level });
  };

  const openOptions = () => {
    chrome.runtime.openOptionsPage();
  };

  const addToWhitelist = async () => {
    if (!settings || !currentHost) return;
    
    const newRule: UrlMatchRule = { matchType: 'contains', pattern: currentHost };
    const newWhitelist = [...settings.whitelist, newRule];
    await updateSettingsAndNotify({ whitelist: newWhitelist });
    setIsInWhitelist(true);
    message.success(`已添加 ${currentHost} 到白名单`);
  };

  if (loading || !settings || !stats) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 200 }}>
        <Spin />
      </div>
    );
  }

  const replacementMode: ReplacementMode = settings.replacementMode || 'word';
  const isSentenceMode = replacementMode === 'sentence';

  return (
    <div>
      
      <div className="popup-header">
        <div className="popup-title">
          <img className="popup-logo" src={logo} alt="Weave logo" />
          <h1>Weave</h1>
        </div>
        <Switch
          checked={settings.enabled}
          onChange={handleToggle}
          checkedChildren="开"
          unCheckedChildren="关"
        />
      </div>

      
      <div className="section">
        <div className="stats-card">
          <div className="stats-main">{stats.todayCount}</div>
          <div className="stats-label">今日已学习单词</div>
        </div>
      </div>

      
      <div className="section">
        <div className="section-title">替换模式</div>
        <Segmented
          block
          value={replacementMode}
          onChange={(value) => handleReplacementModeChange(value as ReplacementMode)}
          options={[
            { value: 'none', label: '关闭' },
            { value: 'word', label: '单词' },
            { value: 'sentence', label: '语句', disabled: !settings.apiKey },
          ]}
        />
      </div>

      
      <div className="section">
        <div className="section-title">
          <Space>
            <RobotOutlined />
            <span>学习模式</span>
          </Space>
        </div>
        {isSentenceMode ? (
          <>
            <Segmented
              block
              disabled
              value="ai"
              options={[{ value: 'ai', label: 'AI（固定）' }]}
            />
            <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 12 }}>
              语句模式固定使用 AI；切换到单词模式后可选择词库/混合。
            </Text>
          </>
        ) : (
          <Segmented
            block
            value={settings.learningMode || 'ai'}
            onChange={(value) => handleLearningModeChange(value as LearningMode)}
            options={[
              { value: 'ai', label: 'AI 模式' },
              { value: 'wordlist', label: '词库模式' },
              { value: 'hybrid', label: '混合模式' },
            ]}
          />
        )}
      </div>

      
      {!isSentenceMode && (settings.learningMode === 'ai' || settings.learningMode === 'hybrid' || !settings.learningMode) && (
        <div className="section">
          <div className="section-title">词汇难度</div>
          <Select
            value={settings.difficultyLevel || 'intermediate'}
            onChange={handleDifficultyChange}
            style={{ width: '100%' }}
            options={DIFFICULTY_LEVEL_OPTIONS.map((opt) => ({
              value: opt.value,
              label: opt.label,
            }))}
          />
        </div>
      )}

      
      {!isSentenceMode && (settings.learningMode === 'wordlist' || settings.learningMode === 'hybrid') && (
        <div className="section">
          <div className="section-title">
            <Space>
              <BookOutlined />
              <span>学习词库</span>
            </Space>
          </div>
          {wordLists.length > 0 ? (
            <Select
              value={settings.activeWordListId}
              onChange={handleWordListChange}
              style={{ width: '100%' }}
              allowClear
              placeholder="选择学习词库"
              options={wordLists.map((list) => ({
                value: list.id,
                label: list.name,
                wordCount: list.words.length,
              }))}
              optionRender={(option) => {
                const wordCount = (option.data as { wordCount?: number }).wordCount;
                return (
                  <Space direction="vertical" size={0}>
                    <Text>{option.label}</Text>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {wordCount} 个单词
                    </Text>
                  </Space>
                );
              }}
            />
          ) : (
            <div style={{ color: '#71717a', fontSize: 12 }}>
              暂无词库，前往设置导入词库
            </div>
          )}
        </div>
      )}

      
      <div className="section">
        <div className="section-title">替换密度</div>
        <Slider
          value={settings.density}
          onChange={handleDensityChange}
          min={0}
          max={100}
          step={10}
          marks={{
            0: '0%',
            50: '50%',
            100: '100%',
          }}
        />
      </div>

      
      {!settings.apiKey && (
        <div className="no-api-tip">
          💡 尚未配置 API Key，前往设置配置 AI 服务以获得更好的学习体验。
        </div>
      )}

      
      <div className="popup-footer">
        <div className="footer-link" onClick={openOptions}>
          <SettingOutlined />
          <span>设置</span>
        </div>
        {currentHost && !isInWhitelist && (
          <div className="footer-link" onClick={addToWhitelist}>
            <PlusCircleOutlined />
            <span>加入白名单</span>
          </div>
        )}
        {currentHost && isInWhitelist && (
          <div className="footer-link footer-link-disabled">
            <CheckCircleOutlined />
            <span>已在白名单</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;
