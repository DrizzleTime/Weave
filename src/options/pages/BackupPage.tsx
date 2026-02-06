import React from 'react';
import { Card, Tabs } from 'antd';
import LocalBackupTab from '@/options/components/backup/local-backup-tab';
import WebdavBackupTab from '@/options/components/backup/webdav-backup-tab';
import S3BackupTab from '@/options/components/backup/s3-backup-tab';
import { useBackupPage } from '@/options/hooks/use-backup-page';

const BackupPage: React.FC = () => {
  const {
    importing,
    exporting,
    remoteSaving,
    webdav,
    setWebdav,
    s3,
    setS3,
    loadRemoteSettings,
    saveWebdavSettings,
    saveS3Settings,
    exportBackup,
    onSelectImportFile,
    webdavRemote,
    s3Remote,
    restoreFromWebdav,
    restoreFromS3,
  } = useBackupPage();

  return (
    <div className="page-container">
      <Card title="备份与恢复" bordered={false}>
        <Tabs
          defaultActiveKey="local"
          onChange={(key) => {
            if (key !== 'local') {
              void loadRemoteSettings();
            }
          }}
          items={[
            {
              key: 'local',
              label: '本地文件',
              children: (
                <LocalBackupTab
                  importing={importing}
                  exporting={exporting}
                  onExport={() => {
                    void exportBackup();
                  }}
                  onSelectFile={onSelectImportFile}
                />
              ),
            },
            {
              key: 'webdav',
              label: 'WebDAV',
              children: (
                <WebdavBackupTab
                  config={webdav}
                  remoteSaving={remoteSaving}
                  remote={webdavRemote}
                  onChange={setWebdav}
                  onSaveConfig={() => {
                    void saveWebdavSettings();
                  }}
                  onRestore={restoreFromWebdav}
                />
              ),
            },
            {
              key: 's3',
              label: 'S3(兼容)',
              children: (
                <S3BackupTab
                  config={s3}
                  remoteSaving={remoteSaving}
                  remote={s3Remote}
                  onChange={setS3}
                  onSaveConfig={() => {
                    void saveS3Settings();
                  }}
                  onRestore={restoreFromS3}
                />
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
};

export default BackupPage;
