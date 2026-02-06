import { ChangeEvent, useCallback, useState } from 'react';
import { message, Modal } from 'antd';
import {
  getBackupData,
  getBackupRemoteSettings,
  restoreBackupData,
  saveBackupRemoteSettings,
  S3BackupConfig,
  WebDavBackupConfig,
} from '@/shared/storage';
import {
  webdavDeleteBackup,
  webdavDownloadBackup,
  webdavListBackups,
  webdavTestConnection,
  webdavUploadBackup,
} from '@/shared/backup/webdav';
import {
  s3DeleteBackup,
  s3DownloadBackup,
  s3ListBackups,
  s3TestConnection,
  s3UploadBackup,
} from '@/shared/backup/s3';
import { formatFileTimestamp } from '@/options/components/backup/utils';
import { useRemoteBackup } from '@/options/hooks/use-remote-backup';

export function useBackupPage() {
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [remoteLoaded, setRemoteLoaded] = useState(false);
  const [remoteSaving, setRemoteSaving] = useState(false);

  const [webdav, setWebdav] = useState<WebDavBackupConfig>({
    serverUrl: '',
    dirPath: '/weave/backups/',
    username: '',
    password: '',
  });

  const [s3, setS3] = useState<S3BackupConfig>({
    endpoint: '',
    region: 'us-east-1',
    bucket: '',
    prefix: 'weave/backups/',
    accessKeyId: '',
    secretAccessKey: '',
  });

  const loadRemoteSettings = useCallback(async () => {
    if (remoteLoaded) return;

    const settings = await getBackupRemoteSettings();
    if (settings.webdav) {
      setWebdav(settings.webdav);
    }
    if (settings.s3) {
      setS3(settings.s3);
    }
    setRemoteLoaded(true);
  }, [remoteLoaded]);

  const saveRemoteSettings = useCallback(async (patch: { webdav?: WebDavBackupConfig; s3?: S3BackupConfig }) => {
    setRemoteSaving(true);
    try {
      const current = await getBackupRemoteSettings();
      await saveBackupRemoteSettings({ ...current, ...patch });
      message.success('已保存');
    } catch (error) {
      message.error(`保存失败：${String(error)}`);
    } finally {
      setRemoteSaving(false);
    }
  }, []);

  const saveWebdavSettings = useCallback(async () => {
    await saveRemoteSettings({ webdav });
  }, [saveRemoteSettings, webdav]);

  const saveS3Settings = useCallback(async () => {
    await saveRemoteSettings({ s3 });
  }, [saveRemoteSettings, s3]);

  const getBackupJson = useCallback(async (): Promise<string> => {
    const data = await getBackupData();
    return JSON.stringify(data, null, 2);
  }, []);

  const importBackupText = useCallback(async (text: string) => {
    setImporting(true);
    try {
      const data = JSON.parse(text) as Record<string, unknown>;
      await restoreBackupData(data);
      message.success('导入成功，正在刷新页面');
      setTimeout(() => {
        window.location.reload();
      }, 300);
    } catch (error) {
      message.error(`导入失败：${String(error)}`);
    } finally {
      setImporting(false);
    }
  }, []);

  const restoreBackupText = useCallback(
    async (text: string) => {
      await importBackupText(text);
    },
    [importBackupText]
  );

  const webdavRemote = useRemoteBackup({
    config: webdav,
    adapters: {
      list: webdavListBackups,
      test: webdavTestConnection,
      upload: webdavUploadBackup,
      download: webdavDownloadBackup,
      remove: webdavDeleteBackup,
    },
    getBackupJson,
    restoreFromText: restoreBackupText,
  });

  const s3Remote = useRemoteBackup({
    config: s3,
    adapters: {
      list: s3ListBackups,
      test: s3TestConnection,
      upload: s3UploadBackup,
      download: s3DownloadBackup,
      remove: s3DeleteBackup,
    },
    getBackupJson,
    restoreFromText: restoreBackupText,
  });

  const exportBackup = useCallback(async () => {
    setExporting(true);
    try {
      const data = await getBackupData();
      const json = JSON.stringify(data, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);

      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `weave-backup-${formatFileTimestamp(new Date())}.json`;
      anchor.click();

      URL.revokeObjectURL(url);
      message.success('已导出备份文件');
    } catch (error) {
      message.error(`导出失败：${String(error)}`);
    } finally {
      setExporting(false);
    }
  }, []);

  const importBackupFile = useCallback(
    async (file: File) => {
      const text = await file.text();
      await importBackupText(text);
    },
    [importBackupText]
  );

  const onSelectImportFile = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      Modal.confirm({
        title: '确认导入备份？',
        content: '导入会覆盖当前数据（设置/统计/缓存/词库）。建议先导出一次作为备份。',
        okText: '导入',
        cancelText: '取消',
        onOk: () => importBackupFile(file),
      });

      event.target.value = '';
    },
    [importBackupFile]
  );

  const confirmRestore = useCallback((title: string, onOk: () => Promise<void>) => {
    Modal.confirm({
      title,
      content: '恢复会覆盖当前数据（设置/统计/缓存/词库）。建议先导出一次作为备份。',
      okText: '恢复',
      cancelText: '取消',
      onOk,
    });
  }, []);

  const restoreFromWebdav = useCallback(
    (fileUrl: string) => {
      confirmRestore('确认从 WebDAV 恢复？', () => webdavRemote.restore(fileUrl));
    },
    [confirmRestore, webdavRemote]
  );

  const restoreFromS3 = useCallback(
    (key: string) => {
      confirmRestore('确认从 S3 恢复？', () => s3Remote.restore(key));
    },
    [confirmRestore, s3Remote]
  );

  return {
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
  };
}
