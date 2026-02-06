import React from 'react';
import { UrlMatchType } from '@/shared/types';

export const TAB_CONTENT_STYLE: React.CSSProperties = {
  background: '#ffffff',
  padding: 24,
  borderRadius: 8,
  border: '1px solid #e4e4e7',
};

export const URL_MATCH_TYPE_OPTIONS: { value: UrlMatchType; label: string }[] = [
  { value: 'contains', label: '模糊（包含）' },
  { value: 'prefix', label: '前缀匹配' },
  { value: 'suffix', label: '后缀匹配' },
  { value: 'exact', label: '完全匹配' },
  { value: 'regex', label: '正则' },
];
