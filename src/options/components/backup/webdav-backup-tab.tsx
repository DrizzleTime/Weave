import React from 'react';
import { Input, Space } from 'antd';
import { WebDavBackupConfig } from '@/shared/storage';
import RemoteBackupTabShell from './remote-backup-tab-shell';
import { RemoteBackupState } from './types';
import { FULL_WIDTH_STYLE } from '@/options/components/common-styles';

type WebdavBackupTabProps = {
  config: WebDavBackupConfig;
  remoteSaving: boolean;
  remote: RemoteBackupState;
  onChange: (next: WebDavBackupConfig) => void;
  onSaveConfig: () => void;
  onRestore: (id: string) => void;
};

const WebdavBackupTab: React.FC<WebdavBackupTabProps> = ({
  config,
  remoteSaving,
  remote,
  onChange,
  onSaveConfig,
  onRestore,
}) => {
  return (
    <RemoteBackupTabShell
      description="WebDAV 配置会保存在本地（不包含在备份文件里）。"
      remoteSaving={remoteSaving}
      remote={remote}
      onSaveConfig={onSaveConfig}
      onRestore={onRestore}
    >
      <Input
        value={config.serverUrl}
        onChange={(event) => onChange({ ...config, serverUrl: event.target.value })}
        placeholder="服务器地址，例如：https://dav.example.com"
      />

      <Input
        value={config.dirPath}
        onChange={(event) => onChange({ ...config, dirPath: event.target.value })}
        placeholder="目录路径，例如：/weave/backups/"
      />

      <Space.Compact style={FULL_WIDTH_STYLE}>
        <Input
          value={config.username}
          onChange={(event) => onChange({ ...config, username: event.target.value })}
          placeholder="用户名"
        />
        <Input.Password
          value={config.password}
          onChange={(event) => onChange({ ...config, password: event.target.value })}
          placeholder="密码"
        />
      </Space.Compact>
    </RemoteBackupTabShell>
  );
};

export default WebdavBackupTab;
