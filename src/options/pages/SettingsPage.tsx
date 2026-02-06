import React from 'react';
import { Spin, Tabs, TabsProps } from 'antd';
import { ApiOutlined, BgColorsOutlined, GlobalOutlined, SettingOutlined } from '@ant-design/icons';
import { AiSettingsTab } from '@/options/components/settings/ai-settings-tab';
import { AppearanceSettingsTab } from '@/options/components/settings/appearance-settings-tab';
import { BasicSettingsTab } from '@/options/components/settings/basic-settings-tab';
import { SiteRulesTab } from '@/options/components/settings/site-rules-tab';
import { useSettingsPage } from '@/options/hooks/use-settings-page';
import { OPTIONS_PAGE_STYLE, OPTIONS_TABS_STYLE, PAGE_LOADING_STYLE } from '@/options/components/common-styles';

const SettingsPage: React.FC = () => {
  const {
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
  } = useSettingsPage();

  if (loading || !settings) {
    return (
      <div className="page-container" style={PAGE_LOADING_STYLE}>
        <Spin size="large" />
      </div>
    );
  }

  const items: TabsProps['items'] = [
    {
      key: 'basic',
      label: '基础配置',
      icon: <SettingOutlined />,
      children: (
        <BasicSettingsTab
          settings={settings}
          replacementMode={replacementMode}
          isSentenceMode={isSentenceMode}
          effectiveLearningMode={effectiveLearningMode}
          difficultyLevel={difficultyLevel}
          onSave={handleSave}
          onReplacementModeChange={handleReplacementModeChange}
        />
      ),
    },
    {
      key: 'ai',
      label: 'AI 服务',
      icon: <ApiOutlined />,
      children: (
        <AiSettingsTab
          settings={settings}
          testing={testing}
          testResult={testResult}
          onSave={handleSave}
          onApiKeyChange={handleApiKeyChange}
          onApiKeySave={handleApiKeySave}
          onTestConnection={testApiConnection}
        />
      ),
    },
    {
      key: 'appearance',
      label: '外观与音色',
      icon: <BgColorsOutlined />,
      children: <AppearanceSettingsTab settings={settings} onSave={handleSave} onPlayVoiceSample={playVoiceSample} />,
    },
    {
      key: 'rules',
      label: '站点规则',
      icon: <GlobalOutlined />,
      children: (
        <SiteRulesTab
          settings={settings}
          newWhitelistPattern={newWhitelistPattern}
          newWhitelistMatchType={newWhitelistMatchType}
          newBlacklistPattern={newBlacklistPattern}
          newBlacklistMatchType={newBlacklistMatchType}
          onWhitelistPatternChange={setNewWhitelistPattern}
          onWhitelistMatchTypeChange={setNewWhitelistMatchType}
          onBlacklistPatternChange={setNewBlacklistPattern}
          onBlacklistMatchTypeChange={setNewBlacklistMatchType}
          onAddRule={addRule}
          onRemoveRule={removeRule}
        />
      ),
    },
  ];

  return (
    <div className="page-container" style={OPTIONS_PAGE_STYLE}>
      <Tabs defaultActiveKey="basic" items={items} style={OPTIONS_TABS_STYLE} />
    </div>
  );
};

export default SettingsPage;
