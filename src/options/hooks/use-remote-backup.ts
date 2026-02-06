import { useState } from 'react';
import { message } from 'antd';
import { RemoteBackupFile } from '@/shared/backup/types';
import { formatFileTimestamp } from '@/options/components/backup/utils';

type Adapters<Config> = {
  list: (config: Config) => Promise<RemoteBackupFile[]>;
  test: (config: Config) => Promise<void>;
  upload: (config: Config, filename: string, content: string) => Promise<void>;
  download: (config: Config, id: string) => Promise<string>;
  remove: (config: Config, id: string) => Promise<void>;
};

type Options<Config> = {
  config: Config;
  adapters: Adapters<Config>;
  getBackupJson: () => Promise<string>;
  restoreFromText: (text: string) => Promise<void>;
};

export function useRemoteBackup<Config>(options: Options<Config>) {
  const { config, adapters, getBackupJson, restoreFromText } = options;

  const [files, setFiles] = useState<RemoteBackupFile[]>([]);
  const [listing, setListing] = useState(false);
  const [testing, setTesting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const refresh = async () => {
    setListing(true);
    try {
      const nextFiles = await adapters.list(config);
      setFiles(nextFiles);
      message.success(`已加载 ${nextFiles.length} 个备份`);
    } catch (error) {
      message.error(`加载失败：${String(error)}`);
    } finally {
      setListing(false);
    }
  };

  const testConnection = async () => {
    setTesting(true);
    try {
      await adapters.test(config);
      message.success('连接成功');
    } catch (error) {
      message.error(`连接失败：${String(error)}`);
    } finally {
      setTesting(false);
    }
  };

  const uploadCurrent = async () => {
    setUploading(true);
    try {
      const json = await getBackupJson();
      const filename = `weave-backup-${formatFileTimestamp(new Date())}.json`;
      await adapters.upload(config, filename, json);
      message.success('已上传');
      await refresh();
    } catch (error) {
      message.error(`上传失败：${String(error)}`);
    } finally {
      setUploading(false);
    }
  };

  const restore = async (id: string) => {
    setRestoringId(id);
    try {
      const text = await adapters.download(config, id);
      await restoreFromText(text);
    } catch (error) {
      message.error(`恢复失败：${String(error)}`);
    } finally {
      setRestoringId(null);
    }
  };

  const remove = async (id: string) => {
    setDeletingId(id);
    try {
      await adapters.remove(config, id);
      message.success('已删除');
      await refresh();
    } catch (error) {
      message.error(`删除失败：${String(error)}`);
    } finally {
      setDeletingId(null);
    }
  };

  return {
    files,
    listing,
    testing,
    uploading,
    restoringId,
    deletingId,
    refresh,
    testConnection,
    uploadCurrent,
    restore,
    remove,
  };
}
