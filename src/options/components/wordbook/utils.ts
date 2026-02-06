import { WordSource } from '@/shared/storage';

export function formatSource(source?: WordSource): { text: string; color: string } {
  if (!source) return { text: '未知', color: 'default' };

  if (source.type === 'ai') {
    return { text: 'AI', color: 'blue' };
  }

  if (source.type === 'wordlist') {
    return { text: source.name, color: 'green' };
  }

  return { text: '自定义', color: 'purple' };
}

export function formatTime(ts: number): string {
  const date = new Date(ts);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}
