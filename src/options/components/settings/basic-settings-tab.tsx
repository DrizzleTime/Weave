import React from 'react';
import { Alert, Form, Select, Switch, Typography } from 'antd';
import { DifficultyLevel, LearningMode, ReplacementMode, UserSettings } from '@/shared/types';
import { DIFFICULTY_LEVEL_OPTIONS, LEARNING_MODE_OPTIONS } from '@/shared/constants';
import { SECONDARY_HINT_STYLE } from '@/options/components/common-styles';
import { TAB_CONTENT_STYLE } from './constants';

const { Text, Paragraph } = Typography;

type BasicSettingsTabProps = {
  settings: UserSettings;
  replacementMode: ReplacementMode;
  isSentenceMode: boolean;
  effectiveLearningMode: LearningMode;
  difficultyLevel: DifficultyLevel;
  onSave: (updates: Partial<UserSettings>) => Promise<void>;
  onReplacementModeChange: (mode: ReplacementMode) => Promise<void>;
};

export const BasicSettingsTab: React.FC<BasicSettingsTabProps> = ({
  settings,
  replacementMode,
  isSentenceMode,
  effectiveLearningMode,
  difficultyLevel,
  onSave,
  onReplacementModeChange,
}) => {
  return (
    <div style={TAB_CONTENT_STYLE}>
      <Form layout="vertical">
        <Typography.Title level={5}>学习模式</Typography.Title>
        <Paragraph type="secondary" style={SECONDARY_HINT_STYLE}>
          选择如何识别和替换网页中的词汇
        </Paragraph>

        <Form.Item
          label="替换模式"
          tooltip="关闭替换仅保留右键工具；单词模式为现有功能；语句模式将整句替换为英文并提供解释浮窗"
        >
          <Select
            value={replacementMode}
            onChange={(value) => {
              void onReplacementModeChange(value as ReplacementMode);
            }}
            options={[
              { value: 'none', label: '关闭替换（仅右键工具）' },
              { value: 'word', label: '单词模式' },
              { value: 'sentence', label: '语句模式', disabled: !settings.apiKey },
            ]}
          />
        </Form.Item>

        {isSentenceMode && (
          <Alert
            type="info"
            showIcon
            message="语句模式固定使用 AI"
            description="语句模式只使用 AI 来挑选/翻译句子；学习模式/词汇难度仅对单词模式生效。"
            style={{ marginBottom: 16 }}
          />
        )}

        <Form.Item
          label="调试日志"
          tooltip="开启后会在页面控制台与扩展 Service Worker 控制台输出调试信息（可能包含页面文本片段）"
        >
          <Switch
            checked={!!settings.debugLog}
            onChange={(checked) => {
              void onSave({ debugLog: checked });
            }}
            checkedChildren="开"
            unCheckedChildren="关"
          />
        </Form.Item>

        <Form.Item
          label="模式选择"
          tooltip={
            isSentenceMode
              ? '语句模式固定使用 AI；切换到单词模式后可选择'
              : 'AI 模式由 AI 智能选择词汇；词库模式仅匹配激活的词库；混合模式结合两者'
          }
        >
          <Select
            disabled={isSentenceMode}
            value={effectiveLearningMode}
            onChange={(value) => {
              void onSave({ learningMode: value as LearningMode });
            }}
            options={LEARNING_MODE_OPTIONS.map((option) => ({
              value: option.value,
              label: (
                <div>
                  <span>{option.label}</span>
                  <Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
                    {option.description}
                  </Text>
                </div>
              ),
            }))}
          />
        </Form.Item>

        {!isSentenceMode && (settings.learningMode === 'ai' || settings.learningMode === 'hybrid' || !settings.learningMode) && (
          <Form.Item label="词汇难度" tooltip="AI 将根据难度级别选择适合的词汇">
            <Select
              value={difficultyLevel}
              onChange={(value) => {
                void onSave({ difficultyLevel: value as DifficultyLevel });
              }}
              options={DIFFICULTY_LEVEL_OPTIONS.map((option) => ({
                value: option.value,
                label: (
                  <div>
                    <span>{option.label}</span>
                    <Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
                      {option.description}
                    </Text>
                  </div>
                ),
              }))}
            />
          </Form.Item>
        )}

        {!isSentenceMode && settings.learningMode === 'wordlist' && (
          <Alert
            message="词库模式提示"
            description="请确保已在「词库」页面激活一个已翻译的词库，否则将无法进行词汇替换。"
            type="info"
            showIcon
            style={{ marginBottom: 24 }}
          />
        )}
      </Form>
    </div>
  );
};
