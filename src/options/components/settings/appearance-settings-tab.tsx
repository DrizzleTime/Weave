import React from 'react';
import { Button, Form, Select, Typography } from 'antd';
import { SoundOutlined } from '@ant-design/icons';
import { DEFAULT_VOICE_SETTINGS, UserSettings } from '@/shared/types';
import { HIGHLIGHT_COLORS, VOICE_LANGUAGES, VOICE_PITCH_PRESETS, VOICE_RATE_PRESETS } from '@/shared/constants';
import { SECONDARY_HINT_STYLE, SOFT_DIVIDER_STYLE, TWO_COLUMN_GRID_STYLE } from '@/options/components/common-styles';
import { TAB_CONTENT_STYLE } from './constants';

const { Paragraph } = Typography;

type AppearanceSettingsTabProps = {
  settings: UserSettings;
  onSave: (updates: Partial<UserSettings>) => Promise<void>;
  onPlayVoiceSample: () => void;
};

export const AppearanceSettingsTab: React.FC<AppearanceSettingsTabProps> = ({ settings, onSave, onPlayVoiceSample }) => {
  return (
    <div style={TAB_CONTENT_STYLE}>
      <Form layout="vertical">
        <Typography.Title level={5}>外观设置</Typography.Title>
        <Form.Item label="高亮颜色">
          <div className="color-options">
            {HIGHLIGHT_COLORS.map((color) => (
              <div
                key={color.value}
                className={`color-option ${settings.highlightColor === color.value ? 'selected' : ''}`}
                style={{ backgroundColor: color.value }}
                onClick={() => {
                  void onSave({ highlightColor: color.value });
                }}
                title={color.label}
              />
            ))}
          </div>
        </Form.Item>

        <div style={SOFT_DIVIDER_STYLE} />

        <Typography.Title level={5}>音色设置</Typography.Title>
        <Paragraph type="secondary" style={{ ...SECONDARY_HINT_STYLE, marginBottom: 24 }}>
          调整单词发音的语音设置，点击单词时将使用这些设置朗读
        </Paragraph>

        <div style={TWO_COLUMN_GRID_STYLE}>
          <Form.Item label="语音语言" tooltip="选择英语发音的口音">
            <Select
              value={settings.voice?.lang ?? DEFAULT_VOICE_SETTINGS.lang}
              onChange={(value) => {
                void onSave({ voice: { ...settings.voice, lang: value } });
              }}
              options={VOICE_LANGUAGES.map((lang) => ({
                value: lang.value,
                label: lang.label,
              }))}
            />
          </Form.Item>

          <Form.Item label="语速" tooltip="调整朗读的速度">
            <Select
              value={settings.voice?.rate ?? DEFAULT_VOICE_SETTINGS.rate}
              onChange={(value) => {
                void onSave({ voice: { ...settings.voice, rate: value } });
              }}
              options={VOICE_RATE_PRESETS.map((preset) => ({
                value: preset.value,
                label: preset.label,
              }))}
            />
          </Form.Item>

          <Form.Item label="音调" tooltip="调整声音的高低">
            <Select
              value={settings.voice?.pitch ?? DEFAULT_VOICE_SETTINGS.pitch}
              onChange={(value) => {
                void onSave({ voice: { ...settings.voice, pitch: value } });
              }}
              options={VOICE_PITCH_PRESETS.map((preset) => ({
                value: preset.value,
                label: preset.label,
              }))}
            />
          </Form.Item>
        </div>

        <Form.Item style={{ marginTop: 8 }}>
          <Button icon={<SoundOutlined />} onClick={onPlayVoiceSample}>
            试听效果
          </Button>
        </Form.Item>
      </Form>
    </div>
  );
};
