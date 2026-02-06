import React from 'react';

export const FULL_WIDTH_STYLE: React.CSSProperties = {
  width: '100%',
};

export const TWO_COLUMN_GRID_STYLE: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: 16,
};

export const SECONDARY_HINT_STYLE: React.CSSProperties = {
  fontSize: 13,
  marginBottom: 16,
};

export const SOFT_DIVIDER_STYLE: React.CSSProperties = {
  height: 1,
  background: '#f4f4f5',
  margin: '24px 0',
};

export const RULE_DIVIDER_STYLE: React.CSSProperties = {
  height: 1,
  background: '#e8e8e8',
  margin: '32px 0',
};

export const PAGE_LOADING_STYLE: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'center',
  paddingTop: 100,
};

export const OPTIONS_PAGE_STYLE: React.CSSProperties = {
  padding: '0 24px 24px',
};

export const OPTIONS_TABS_STYLE: React.CSSProperties = {
  marginTop: 12,
};

export const HIDDEN_INPUT_STYLE: React.CSSProperties = {
  display: 'none',
};

export const RULE_BOX_STYLE: React.CSSProperties = {
  minHeight: 40,
  padding: 12,
  background: '#fafafa',
  borderRadius: 8,
  border: '1px solid #f0f0f0',
};
