import React from 'react';
import { Button, Space } from 'antd';
import { RemoteBackupState } from './types';

type RemoteBackupActionsProps = {
  remoteSaving: boolean;
  remote: RemoteBackupState;
  onSaveConfig: () => void;
};

const RemoteBackupActions: React.FC<RemoteBackupActionsProps> = ({ remoteSaving, remote, onSaveConfig }) => {
  return (
    <Space wrap>
      <Button loading={remoteSaving} onClick={onSaveConfig}>
        保存配置
      </Button>
      <Button loading={remote.testing} onClick={remote.testConnection}>
        测试连接
      </Button>
      <Button type="primary" loading={remote.uploading} onClick={remote.uploadCurrent}>
        上传当前备份
      </Button>
      <Button loading={remote.listing} onClick={remote.refresh}>
        刷新列表
      </Button>
    </Space>
  );
};

export default RemoteBackupActions;
