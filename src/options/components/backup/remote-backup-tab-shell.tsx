import React from 'react';
import { Card, Space, Typography } from 'antd';
import RemoteBackupTable from './remote-backup-table';
import RemoteBackupActions from './remote-backup-actions';
import { RemoteBackupState } from './types';
import { FULL_WIDTH_STYLE } from '@/options/components/common-styles';

const { Text } = Typography;

type RemoteBackupTabShellProps = {
  description: string;
  remoteSaving: boolean;
  remote: RemoteBackupState;
  onSaveConfig: () => void;
  onRestore: (id: string) => void;
  children: React.ReactNode;
};

const RemoteBackupTabShell: React.FC<RemoteBackupTabShellProps> = ({
  description,
  remoteSaving,
  remote,
  onSaveConfig,
  onRestore,
  children,
}) => {
  return (
    <Space direction="vertical" size={12} style={FULL_WIDTH_STYLE}>
      <Text type="secondary">{description}</Text>

      <Card size="small" title="连接配置" bordered>
        <Space direction="vertical" size={10} style={FULL_WIDTH_STYLE}>
          {children}
          <RemoteBackupActions remoteSaving={remoteSaving} remote={remote} onSaveConfig={onSaveConfig} />
        </Space>
      </Card>

      <RemoteBackupTable
        files={remote.files}
        loading={remote.listing}
        restoringId={remote.restoringId}
        deletingId={remote.deletingId}
        onRestore={onRestore}
        onDelete={remote.remove}
      />
    </Space>
  );
};

export default RemoteBackupTabShell;
