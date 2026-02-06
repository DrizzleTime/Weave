import { WebDavBackupConfig } from '@/shared/storage';
import { RemoteBackupFile } from './types';

const DAV_NS = 'DAV:';

function normalizeServerUrl(serverUrl: string): string {
  return serverUrl.trim().replace(/\/+$/, '');
}

function normalizeDirPath(dirPath: string): string {
  const trimmed = dirPath.trim();
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

function buildDirUrl(config: WebDavBackupConfig): string {
  return `${normalizeServerUrl(config.serverUrl)}${normalizeDirPath(config.dirPath)}`;
}

function buildAuthHeader(config: WebDavBackupConfig): string {
  return `Basic ${btoa(`${config.username}:${config.password}`)}`;
}

function buildPropfindBody(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<d:propfind xmlns:d="DAV:">
  <d:prop>
    <d:getlastmodified />
    <d:getcontentlength />
  </d:prop>
</d:propfind>`;
}

function getFirstTextNS(el: Element, localName: string): string | null {
  const found = el.getElementsByTagNameNS(DAV_NS, localName)[0];
  return found?.textContent?.trim() || null;
}

function safeParseTime(value: string | null): number {
  if (!value) return 0;
  const ts = Date.parse(value);
  return Number.isFinite(ts) ? ts : 0;
}

function safeParseInt(value: string | null): number {
  if (!value) return 0;
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : 0;
}

function getNameFromUrl(url: string): string {
  const u = new URL(url);
  const seg = u.pathname.split('/').filter(Boolean).pop() || '';
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
}

export async function webdavTestConnection(config: WebDavBackupConfig): Promise<void> {
  const dirUrl = buildDirUrl(config);
  const res = await fetch(dirUrl, {
    method: 'PROPFIND',
    headers: {
      Authorization: buildAuthHeader(config),
      Depth: '0',
      'Content-Type': 'application/xml; charset=utf-8',
    },
    body: buildPropfindBody(),
  });

  if (!res.ok && res.status !== 207) {
    const text = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status} ${res.statusText}${text ? `: ${text}` : ''}`);
  }
}

export async function webdavListBackups(config: WebDavBackupConfig): Promise<RemoteBackupFile[]> {
  const dirUrl = buildDirUrl(config);
  const res = await fetch(dirUrl, {
    method: 'PROPFIND',
    headers: {
      Authorization: buildAuthHeader(config),
      Depth: '1',
      'Content-Type': 'application/xml; charset=utf-8',
    },
    body: buildPropfindBody(),
  });

  const xmlText = await res.text();
  if (!res.ok && res.status !== 207) {
    throw new Error(`HTTP ${res.status} ${res.statusText}${xmlText ? `: ${xmlText}` : ''}`);
  }

  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const responses = Array.from(doc.getElementsByTagNameNS(DAV_NS, 'response'));

  const files = responses
    .map((r) => {
      const href = getFirstTextNS(r, 'href');
      if (!href) return null;
      const fullUrl = new URL(href, dirUrl).toString();
      const name = getNameFromUrl(fullUrl);

      if (!name || name.endsWith('/')) return null;
      if (!name.endsWith('.json')) return null;

      return {
        id: fullUrl,
        name,
        size: safeParseInt(getFirstTextNS(r, 'getcontentlength')),
        lastModified: safeParseTime(getFirstTextNS(r, 'getlastmodified')),
      } satisfies RemoteBackupFile;
    })
    .filter((x): x is RemoteBackupFile => Boolean(x));

  files.sort((a, b) => b.lastModified - a.lastModified);
  return files;
}

export async function webdavUploadBackup(
  config: WebDavBackupConfig,
  filename: string,
  content: string
): Promise<void> {
  const dirUrl = buildDirUrl(config);
  const fileUrl = new URL(encodeURIComponent(filename), dirUrl).toString();

  const res = await fetch(fileUrl, {
    method: 'PUT',
    headers: {
      Authorization: buildAuthHeader(config),
      'Content-Type': 'application/json; charset=utf-8',
    },
    body: content,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status} ${res.statusText}${text ? `: ${text}` : ''}`);
  }
}

export async function webdavDownloadBackup(config: WebDavBackupConfig, fileUrl: string): Promise<string> {
  const res = await fetch(fileUrl, {
    method: 'GET',
    headers: { Authorization: buildAuthHeader(config) },
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}${text ? `: ${text}` : ''}`);
  }
  return text;
}

export async function webdavDeleteBackup(config: WebDavBackupConfig, fileUrl: string): Promise<void> {
  const res = await fetch(fileUrl, {
    method: 'DELETE',
    headers: { Authorization: buildAuthHeader(config) },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status} ${res.statusText}${text ? `: ${text}` : ''}`);
  }
}

