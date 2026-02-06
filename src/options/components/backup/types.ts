import { RemoteBackupFile } from '@/shared/backup/types';

export type RemoteBackupState = {
  files: RemoteBackupFile[];
  listing: boolean;
  testing: boolean;
  uploading: boolean;
  restoringId: string | null;
  deletingId: string | null;
  refresh: () => Promise<void>;
  testConnection: () => Promise<void>;
  uploadCurrent: () => Promise<void>;
  remove: (id: string) => Promise<void>;
};
