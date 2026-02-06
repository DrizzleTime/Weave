import React from 'react';
import { Input, Space } from 'antd';
import { S3BackupConfig } from '@/shared/storage';
import RemoteBackupTabShell from './remote-backup-tab-shell';
import { RemoteBackupState } from './types';
import { FULL_WIDTH_STYLE } from '@/options/components/common-styles';

type S3BackupTabProps = {
  config: S3BackupConfig;
  remoteSaving: boolean;
  remote: RemoteBackupState;
  onChange: (next: S3BackupConfig) => void;
  onSaveConfig: () => void;
  onRestore: (id: string) => void;
};

const S3BackupTab: React.FC<S3BackupTabProps> = ({ config, remoteSaving, remote, onChange, onSaveConfig, onRestore }) => {
  return (
    <RemoteBackupTabShell
      description="S3 配置会保存在本地（不包含在备份文件里）。使用 SigV4 签名访问。"
      remoteSaving={remoteSaving}
      remote={remote}
      onSaveConfig={onSaveConfig}
      onRestore={onRestore}
    >
      <Input
        value={config.endpoint}
        onChange={(event) => onChange({ ...config, endpoint: event.target.value })}
        placeholder="Endpoint，例如：https://s3.example.com"
      />

      <Space.Compact style={FULL_WIDTH_STYLE}>
        <Input
          value={config.region}
          onChange={(event) => onChange({ ...config, region: event.target.value })}
          placeholder="Region，例如：us-east-1"
        />
        <Input
          value={config.bucket}
          onChange={(event) => onChange({ ...config, bucket: event.target.value })}
          placeholder="Bucket"
        />
        <Input
          value={config.prefix}
          onChange={(event) => onChange({ ...config, prefix: event.target.value })}
          placeholder="Prefix，例如：weave/backups/"
        />
      </Space.Compact>

      <Space.Compact style={FULL_WIDTH_STYLE}>
        <Input
          value={config.accessKeyId}
          onChange={(event) => onChange({ ...config, accessKeyId: event.target.value })}
          placeholder="Access Key ID"
        />
        <Input.Password
          value={config.secretAccessKey}
          onChange={(event) => onChange({ ...config, secretAccessKey: event.target.value })}
          placeholder="Secret Access Key"
        />
      </Space.Compact>
    </RemoteBackupTabShell>
  );
};

export default S3BackupTab;
