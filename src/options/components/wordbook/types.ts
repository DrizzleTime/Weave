import { WordSource } from '@/shared/storage';

export type LearnedRow = {
  chinese: string;
  english: string;
  phonetic: string;
  count: number;
  lastSeenAt: number;
  source?: WordSource;
};

export type CustomRow = {
  chinese: string;
  english: string;
  phonetic: string;
  updatedAt: number;
};

export type MasteredRow = {
  key: string;
  english: string;
  chinese: string;
  masteredAt: number;
};
