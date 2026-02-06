import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Layout, Menu } from 'antd';
import {
  DashboardOutlined,
  BookOutlined,
  SettingOutlined,
  CloudSyncOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import logo from '../../assets/logo.svg';

const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const WordbookPage = lazy(() => import('./pages/WordbookPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const BackupPage = lazy(() => import('./pages/BackupPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));

const { Sider, Header, Content } = Layout;

type NavKey = 'dashboard' | 'wordbook' | 'settings' | 'backup' | 'about';

const NAV_ITEMS = [
  { key: 'dashboard', icon: <DashboardOutlined />, label: '仪表盘' },
  { key: 'wordbook', icon: <BookOutlined />, label: '词库' },
  { key: 'settings', icon: <SettingOutlined />, label: '配置' },
  { key: 'backup', icon: <CloudSyncOutlined />, label: '备份' },
  { key: 'about', icon: <InfoCircleOutlined />, label: '关于' },
];

const HEADER_META: Record<NavKey, { title: string; subtitle: string }> = {
  dashboard: { title: '仪表盘', subtitle: '概览统计与当前配置' },
  wordbook: { title: '词库', subtitle: '学习词库 / 自定义词库 / 缓存' },
  settings: { title: '配置', subtitle: '基础配置、AI 服务、外观、站点规则' },
  backup: { title: '备份', subtitle: '本地 / WebDAV / S3 全量备份' },
  about: { title: '关于', subtitle: '版本信息与简介' },
};

const PAGE_MAP: Record<NavKey, React.LazyExoticComponent<React.ComponentType>> = {
  dashboard: DashboardPage,
  wordbook: WordbookPage,
  settings: SettingsPage,
  backup: BackupPage,
  about: AboutPage,
};

const App: React.FC = () => {
  const [active, setActive] = useState<NavKey>(() => {
    const saved = localStorage.getItem('weave_options_nav');
    if (saved === 'dashboard' || saved === 'wordbook' || saved === 'settings' || saved === 'backup' || saved === 'about') {
      return saved;
    }
    return 'dashboard';
  });

  useEffect(() => {
    localStorage.setItem('weave_options_nav', active);
  }, [active]);

  const headerMeta = useMemo(() => HEADER_META[active], [active]);
  const ActivePage = PAGE_MAP[active];

  return (
    <Layout className="options-layout">
      <Sider width={220} className="options-sider">
        <div className="options-sider-logo">
          <img className="logo-icon" src={logo} alt="Weave logo" />
          <span>Weave</span>
        </div>
        <Menu
          mode="inline"
          selectedKeys={[active]}
          items={NAV_ITEMS}
          onClick={(event) => setActive(event.key as NavKey)}
          style={{ borderInlineEnd: 'none' }}
        />
      </Sider>

      <Layout>
        <Header className="options-header">
          <div className="options-header-title">
            <div className="title">{headerMeta.title}</div>
            <div className="subtitle">{headerMeta.subtitle}</div>
          </div>
        </Header>
        <Content className="options-content">
          <Suspense fallback={<div className="options-page-loading">页面加载中...</div>}>
            <ActivePage />
          </Suspense>
        </Content>
      </Layout>
    </Layout>
  );
};

export default App;
