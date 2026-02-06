import React from 'react';
import { Alert, Button, Form, Input, Select, Space, Typography } from 'antd';
import { ApiOutlined } from '@ant-design/icons';
import { UserSettings } from '@/shared/types';
import { API_PROVIDERS, MAX_WORDS_PRESETS, RPM_LIMIT_PRESETS } from '@/shared/constants';
import {
  SECONDARY_HINT_STYLE,
  SOFT_DIVIDER_STYLE,
  TWO_COLUMN_GRID_STYLE,
  FULL_WIDTH_STYLE,
} from '@/options/components/common-styles';
import { TAB_CONTENT_STYLE } from './constants';
import { ApiTestResult } from '@/options/hooks/use-settings-page';

const { Paragraph } = Typography;

type AiSettingsTabProps = {
  settings: UserSettings;
  testing: boolean;
  testResult: ApiTestResult | null;
  onSave: (updates: Partial<UserSettings>) => Promise<void>;
  onApiKeyChange: (apiKey: string) => void;
  onApiKeySave: () => Promise<void>;
  onTestConnection: () => Promise<void>;
};

export const AiSettingsTab: React.FC<AiSettingsTabProps> = ({
  settings,
  testing,
  testResult,
  onSave,
  onApiKeyChange,
  onApiKeySave,
  onTestConnection,
}) => {
  return (
    <div style={TAB_CONTENT_STYLE}>
      <Form layout="vertical">
        <Typography.Title level={5}>AI 服务配置</Typography.Title>
        <Paragraph type="secondary" style={SECONDARY_HINT_STYLE}>
          配置 AI 分析和翻译服务（AI 模式和混合模式需要）
        </Paragraph>

        <Form.Item label="API 提供商" tooltip="选择用于分析和翻译的 AI 服务提供商">
          <Select
            value={settings.apiProvider}
            onChange={(value) => {
              void onSave({ apiProvider: value });
            }}
            options={Object.entries(API_PROVIDERS).map(([value, config]) => ({
              value,
              label: config.label,
            }))}
          />
        </Form.Item>

        {settings.apiProvider === 'custom' && (
          <>
            <Form.Item
              label="API Base URL"
              extra={
                <div style={{ fontSize: 12, marginTop: 4 }}>
                  OpenAI 兼容格式的 API 地址，例如：
                  <br />• OpenAI: https://api.openai.com/v1
                  <br />• Azure: https://xxx.openai.azure.com/openai/deployments/xxx
                  <br />• 本地: http://localhost:11434/v1
                </div>
              }
            >
              <Input
                value={settings.customApiUrl || ''}
                onChange={(event) => {
                  void onSave({ customApiUrl: event.target.value });
                }}
                placeholder="https://api.openai.com/v1"
              />
            </Form.Item>

            <Form.Item label="模型名称" extra="常用模型：gpt-4o-mini, gpt-4o, claude-3-haiku, deepseek-chat 等">
              <Input
                value={settings.customModel || ''}
                onChange={(event) => {
                  void onSave({ customModel: event.target.value });
                }}
                placeholder="gpt-4o-mini"
              />
            </Form.Item>
          </>
        )}

        <Form.Item
          label="API Key"
          extra={
            settings.apiProvider === 'openai'
              ? '前往 platform.openai.com 获取 API Key'
              : settings.apiProvider === 'claude'
                ? '前往 console.anthropic.com 获取 API Key'
                : '输入你的第三方 API Key（支持 OpenAI 兼容格式）'
          }
        >
          <Space.Compact style={FULL_WIDTH_STYLE}>
            <Input.Password
              value={settings.apiKey}
              onChange={(event) => onApiKeyChange(event.target.value)}
              placeholder="输入你的 API Key"
              style={{ flex: 1 }}
            />
            <Button
              onClick={() => {
                void onApiKeySave();
              }}
              type="primary"
              ghost
            >
              保存
            </Button>
          </Space.Compact>
        </Form.Item>

        <Form.Item>
          <Button
            onClick={() => {
              void onTestConnection();
            }}
            loading={testing}
            icon={<ApiOutlined />}
          >
            测试连接
          </Button>
          {testResult && (
            <Alert
              style={{ marginTop: 16 }}
              message={testResult.message}
              type={testResult.success ? 'success' : 'error'}
              showIcon
            />
          )}
        </Form.Item>

        <div style={SOFT_DIVIDER_STYLE} />

        <Typography.Title level={5}>性能优化</Typography.Title>
        <Paragraph type="secondary" style={SECONDARY_HINT_STYLE}>
          控制 API 请求频率和单次请求的词汇数量，避免超出 API 限制
        </Paragraph>

        <div style={TWO_COLUMN_GRID_STYLE}>
          <Form.Item label="RPM 限制" tooltip="每分钟最大请求次数，0 表示无限制。低配额 API 建议设置为 3-10">
            <Select
              value={settings.rpmLimit ?? 0}
              onChange={(value) => {
                void onSave({ rpmLimit: value });
              }}
              options={RPM_LIMIT_PRESETS.map((preset) => ({
                value: preset.value,
                label: preset.label,
              }))}
            />
          </Form.Item>

          <Form.Item
            label="单次词汇数"
            tooltip="单次 AI 请求返回的最大词汇数量。增加此值可以减少请求次数，但可能增加响应时间"
          >
            <Select
              value={settings.maxWordsPerRequest ?? 15}
              onChange={(value) => {
                void onSave({ maxWordsPerRequest: value });
              }}
              options={MAX_WORDS_PRESETS.map((preset) => ({
                value: preset.value,
                label: preset.label,
              }))}
            />
          </Form.Item>
        </div>
      </Form>
    </div>
  );
};
