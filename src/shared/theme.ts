import type { ThemeConfig } from 'antd';

export const weaveTheme: ThemeConfig = {
  token: {
    colorPrimary: '#18181b',
    colorBgContainer: '#ffffff',
    colorBgLayout: '#fafafa',
    colorBorder: '#e4e4e7',
    colorBorderSecondary: '#f4f4f5',
    colorText: '#18181b',
    colorTextSecondary: '#71717a',
    colorTextTertiary: '#a1a1aa',
    colorTextQuaternary: '#d4d4d8',
    
    borderRadius: 6,
    borderRadiusLG: 8,
    borderRadiusSM: 4,
    
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    fontSize: 14,
    fontSizeSM: 12,
    fontSizeLG: 16,
    
    padding: 16,
    paddingLG: 24,
    paddingSM: 12,
    paddingXS: 8,
    
    boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.03), 0 1px 6px -1px rgba(0, 0, 0, 0.02), 0 2px 4px 0 rgba(0, 0, 0, 0.02)',
    boxShadowSecondary: '0 1px 2px 0 rgba(0, 0, 0, 0.03)',
    
    lineWidth: 1,
    lineType: 'solid',
    
    controlHeight: 36,
    controlHeightLG: 40,
    controlHeightSM: 28,
  },
  components: {
    Button: {
      primaryShadow: 'none',
      defaultBorderColor: '#e4e4e7',
      defaultBg: '#ffffff',
      defaultHoverBg: '#fafafa',
      defaultHoverBorderColor: '#d4d4d8',
      defaultActiveBg: '#f4f4f5',
      defaultActiveBorderColor: '#a1a1aa',
      paddingInline: 16,
      fontWeight: 500,
    },
    Input: {
      activeBorderColor: '#18181b',
      hoverBorderColor: '#a1a1aa',
      activeShadow: '0 0 0 2px rgba(24, 24, 27, 0.08)',
    },
    Select: {
      optionSelectedBg: '#f4f4f5',
    },
    Card: {
      headerBg: 'transparent',
      paddingLG: 20,
    },
    Tabs: {
      inkBarColor: '#18181b',
      itemSelectedColor: '#18181b',
      itemHoverColor: '#52525b',
      itemColor: '#71717a',
    },
    Menu: {
      itemSelectedBg: '#f4f4f5',
      itemSelectedColor: '#18181b',
      itemHoverBg: '#fafafa',
      itemBg: 'transparent',
      subMenuItemBg: 'transparent',
    },
    Table: {
      headerBg: '#fafafa',
      headerColor: '#71717a',
      headerSplitColor: '#e4e4e7',
      rowHoverBg: '#fafafa',
      borderColor: '#f4f4f5',
    },
    Tag: {
      defaultBg: '#f4f4f5',
      defaultColor: '#52525b',
    },
    Segmented: {
      itemSelectedBg: '#ffffff',
      itemSelectedColor: '#18181b',
      trackBg: '#f4f4f5',
      itemHoverBg: 'transparent',
    },
    Switch: {
      colorPrimary: '#18181b',
      colorPrimaryHover: '#27272a',
    },
    Slider: {
      trackBg: '#18181b',
      trackHoverBg: '#27272a',
      handleColor: '#18181b',
      handleActiveColor: '#27272a',
      railBg: '#e4e4e7',
      railHoverBg: '#d4d4d8',
    },
    Modal: {
      titleFontSize: 16,
      headerBg: '#ffffff',
      contentBg: '#ffffff',
    },
    Form: {
      labelColor: '#18181b',
      labelFontSize: 14,
    },
    Typography: {
      titleMarginBottom: 0,
      titleMarginTop: 0,
    },
    Layout: {
      siderBg: '#ffffff',
      headerBg: '#ffffff',
      bodyBg: '#fafafa',
    },
    Divider: {
      colorSplit: '#f4f4f5',
    },
  },
};
