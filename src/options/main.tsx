import React from 'react';
import ReactDOM from 'react-dom/client';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { weaveTheme } from '@/shared/theme';
import App from './App';
import './options.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ConfigProvider locale={zhCN} theme={weaveTheme}>
      <App />
    </ConfigProvider>
  </React.StrictMode>
);
