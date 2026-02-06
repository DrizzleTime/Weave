import React from 'react';
import { Alert, Button, Input, Select, Space, Tag, Typography } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { UrlMatchType, UserSettings } from '@/shared/types';
import {
  FULL_WIDTH_STYLE,
  RULE_BOX_STYLE,
  RULE_DIVIDER_STYLE,
  SECONDARY_HINT_STYLE,
} from '@/options/components/common-styles';
import { TAB_CONTENT_STYLE, URL_MATCH_TYPE_OPTIONS } from './constants';

const { Text } = Typography;

type SiteRulesTabProps = {
  settings: UserSettings;
  newWhitelistPattern: string;
  newWhitelistMatchType: UrlMatchType;
  newBlacklistPattern: string;
  newBlacklistMatchType: UrlMatchType;
  onWhitelistPatternChange: (value: string) => void;
  onWhitelistMatchTypeChange: (value: UrlMatchType) => void;
  onBlacklistPatternChange: (value: string) => void;
  onBlacklistMatchTypeChange: (value: UrlMatchType) => void;
  onAddRule: (list: 'whitelist' | 'blacklist') => Promise<void>;
  onRemoveRule: (list: 'whitelist' | 'blacklist', index: number) => Promise<void>;
};

export const SiteRulesTab: React.FC<SiteRulesTabProps> = ({
  settings,
  newWhitelistPattern,
  newWhitelistMatchType,
  newBlacklistPattern,
  newBlacklistMatchType,
  onWhitelistPatternChange,
  onWhitelistMatchTypeChange,
  onBlacklistPatternChange,
  onBlacklistMatchTypeChange,
  onAddRule,
  onRemoveRule,
}) => {
  const renderRules = (list: 'whitelist' | 'blacklist') => {
    const rules = list === 'whitelist' ? settings.whitelist : settings.blacklist;

    if (rules.length === 0) {
      return (
        <Text type="secondary" style={{ fontStyle: 'italic' }}>
          暂无{list === 'whitelist' ? '白名单' : '黑名单'}规则
        </Text>
      );
    }

    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {rules.map((rule, index) => (
          <Tag
            key={`${rule.matchType}:${rule.pattern}:${index}`}
            closable
            onClose={() => {
              void onRemoveRule(list, index);
            }}
            style={{ margin: 0, padding: '4px 8px' }}
          >
            <Text type="secondary" style={{ marginRight: 4 }}>
              [{URL_MATCH_TYPE_OPTIONS.find((option) => option.value === rule.matchType)?.label ?? rule.matchType}]
            </Text>
            {rule.pattern}
          </Tag>
        ))}
      </div>
    );
  };

  return (
    <div style={TAB_CONTENT_STYLE}>
      <Alert
        message="匹配规则说明"
        description="匹配对象为完整 URL（例如 https://example.com/path?x=1）。黑名单优先级高于白名单。"
        type="info"
        showIcon
        style={{ marginBottom: 32 }}
      />

      <div style={{ marginBottom: 32 }}>
        <Typography.Title level={5} style={{ marginBottom: 8 }}>
          白名单
        </Typography.Title>
        <Typography.Text type="secondary" style={{ ...SECONDARY_HINT_STYLE, display: 'block' }}>
          白名单非空时：仅在命中的站点启用插件
        </Typography.Text>

        <Space.Compact style={{ ...FULL_WIDTH_STYLE, marginBottom: 16 }}>
          <Select
            value={newWhitelistMatchType}
            onChange={(value) => onWhitelistMatchTypeChange(value)}
            options={URL_MATCH_TYPE_OPTIONS}
            style={{ width: 140 }}
          />
          <Input
            value={newWhitelistPattern}
            onChange={(event) => onWhitelistPatternChange(event.target.value)}
            placeholder="输入规则，例如：example.com"
            onPressEnter={() => {
              void onAddRule('whitelist');
            }}
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              void onAddRule('whitelist');
            }}
          >
            添加
          </Button>
        </Space.Compact>

        <div style={RULE_BOX_STYLE}>{renderRules('whitelist')}</div>
      </div>

      <div style={RULE_DIVIDER_STYLE} />

      <div>
        <Typography.Title level={5} style={{ marginBottom: 8 }}>
          黑名单
        </Typography.Title>
        <Typography.Text type="secondary" style={{ ...SECONDARY_HINT_STYLE, display: 'block' }}>
          命中的站点将禁用插件（即使也命中白名单）
        </Typography.Text>

        <Space.Compact style={{ ...FULL_WIDTH_STYLE, marginBottom: 16 }}>
          <Select
            value={newBlacklistMatchType}
            onChange={(value) => onBlacklistMatchTypeChange(value)}
            options={URL_MATCH_TYPE_OPTIONS}
            style={{ width: 140 }}
          />
          <Input
            value={newBlacklistPattern}
            onChange={(event) => onBlacklistPatternChange(event.target.value)}
            placeholder="输入规则，例如：example.com"
            onPressEnter={() => {
              void onAddRule('blacklist');
            }}
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              void onAddRule('blacklist');
            }}
          >
            添加
          </Button>
        </Space.Compact>

        <div style={RULE_BOX_STYLE}>{renderRules('blacklist')}</div>
      </div>
    </div>
  );
};
