import { S3BackupConfig } from '@/shared/storage';
import { RemoteBackupFile } from './types';

function normalizeEndpoint(endpoint: string): URL {
  return new URL(endpoint.trim());
}

function normalizePrefix(prefix: string): string {
  const trimmed = prefix.trim();
  if (!trimmed) return '';
  const noLeading = trimmed.replace(/^\/+/, '');
  return noLeading.endsWith('/') ? noLeading : `${noLeading}/`;
}

function formatAmzDate(date: Date): { amzDate: string; dateStamp: string } {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return { amzDate: `${y}${m}${d}T${hh}${mm}${ss}Z`, dateStamp: `${y}${m}${d}` };
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value);
}

function toHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function bytesFromString(value: string): Uint8Array<ArrayBuffer> {
  const encoded = new TextEncoder().encode(value);
  const buffer = new ArrayBuffer(encoded.byteLength);
  const out = new Uint8Array(buffer);
  out.set(encoded);
  return out;
}

function toBytes(value: ArrayBuffer | Uint8Array): Uint8Array<ArrayBuffer> {
  const u8 = value instanceof Uint8Array ? value : new Uint8Array(value);
  const buffer = new ArrayBuffer(u8.byteLength);
  const out = new Uint8Array(buffer);
  out.set(u8);
  return out;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytesFromString(value));
  return toHex(digest);
}

async function hmacSha256(key: ArrayBuffer | Uint8Array, message: string): Promise<ArrayBuffer> {
  const keyData = toBytes(key);
  const cryptoKey = await crypto.subtle.importKey('raw', keyData, { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  return crypto.subtle.sign('HMAC', cryptoKey, bytesFromString(message));
}

async function deriveSigningKey(
  secretAccessKey: string,
  dateStamp: string,
  region: string
): Promise<ArrayBuffer> {
  const kDate = await hmacSha256(bytesFromString(`AWS4${secretAccessKey}`), dateStamp);
  const kRegion = await hmacSha256(kDate, region);
  const kService = await hmacSha256(kRegion, 's3');
  return hmacSha256(kService, 'aws4_request');
}

function buildCanonicalQuery(params: Record<string, string | undefined>): string {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined);
  entries.sort(([aKey, aVal], [bKey, bVal]) => {
    if (aKey !== bKey) return aKey < bKey ? -1 : 1;
    const av = aVal ?? '';
    const bv = bVal ?? '';
    return av < bv ? -1 : av > bv ? 1 : 0;
  });
  return entries
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v ?? '')}`)
    .join('&');
}

function buildCanonicalUri(endpoint: URL, bucket: string, key?: string): string {
  const baseSegs = endpoint.pathname.split('/').filter(Boolean);
  const uriSegs = [...baseSegs, bucket];
  if (key) {
    uriSegs.push(...key.split('/'));
  }
  return `/${uriSegs.map((s) => encodeRfc3986(s)).join('/')}`;
}

function buildRequestUrl(endpoint: URL, canonicalUri: string, canonicalQuery: string): string {
  const base = `${endpoint.origin}${canonicalUri}`;
  return canonicalQuery ? `${base}?${canonicalQuery}` : base;
}

function buildCanonicalHeaders(headers: Record<string, string>): { canonical: string; signedHeaders: string } {
  const entries = Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v.trim()] as const);
  entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

  const canonical = entries.map(([k, v]) => `${k}:${v}\n`).join('');
  const signedHeaders = entries.map(([k]) => k).join(';');
  return { canonical, signedHeaders };
}

async function signS3Request(params: {
  config: S3BackupConfig;
  method: string;
  canonicalUri: string;
  canonicalQuery: string;
  headers: Record<string, string>;
  payloadHash: string;
}): Promise<Record<string, string>> {
  const { config, method, canonicalUri, canonicalQuery, headers, payloadHash } = params;

  const now = new Date();
  const { amzDate, dateStamp } = formatAmzDate(now);

  const region = config.region.trim() || 'us-east-1';
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;

  const headersToSign: Record<string, string> = {
    ...headers,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };

  const { canonical: canonicalHeaders, signedHeaders } = buildCanonicalHeaders(headersToSign);
  const canonicalRequest = `${method}\n${canonicalUri}\n${canonicalQuery}\n${canonicalHeaders}\n${signedHeaders}\n${payloadHash}`;
  const canonicalRequestHash = await sha256Hex(canonicalRequest);

  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${credentialScope}\n${canonicalRequestHash}`;
  const signingKey = await deriveSigningKey(config.secretAccessKey, dateStamp, region);
  const signature = toHex(await hmacSha256(signingKey, stringToSign));

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return {
    ...headersToSign,
    Authorization: authorization,
  };
}

function parseS3ListXml(xmlText: string): RemoteBackupFile[] {
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const contents = Array.from(doc.getElementsByTagName('Contents'));

  const files = contents
    .map((c) => {
      const key = c.getElementsByTagName('Key')[0]?.textContent?.trim() || '';
      if (!key || !key.endsWith('.json')) return null;

      const lastModifiedText = c.getElementsByTagName('LastModified')[0]?.textContent?.trim() || '';
      const sizeText = c.getElementsByTagName('Size')[0]?.textContent?.trim() || '';
      const lastModified = lastModifiedText ? Date.parse(lastModifiedText) : 0;
      const size = sizeText ? Number.parseInt(sizeText, 10) : 0;

      return {
        id: key,
        name: key.split('/').pop() || key,
        size: Number.isFinite(size) ? size : 0,
        lastModified: Number.isFinite(lastModified) ? lastModified : 0,
      } satisfies RemoteBackupFile;
    })
    .filter((x): x is RemoteBackupFile => Boolean(x));

  files.sort((a, b) => b.lastModified - a.lastModified);
  return files;
}

async function s3Fetch(params: {
  config: S3BackupConfig;
  method: string;
  key?: string;
  query?: Record<string, string | undefined>;
  contentType?: string;
  body?: string;
}): Promise<Response> {
  const { config, method, key, query, contentType, body } = params;

  const endpoint = normalizeEndpoint(config.endpoint);
  const bucket = config.bucket.trim();
  if (!bucket) {
    throw new Error('Bucket 不能为空');
  }

  const objectKey = key;

  const canonicalQuery = buildCanonicalQuery(query || {});
  const canonicalUri = buildCanonicalUri(endpoint, bucket, objectKey);
  const url = buildRequestUrl(endpoint, canonicalUri, canonicalQuery);

  const payloadHash = await sha256Hex(body ?? '');
  const hostHeader = endpoint.host;

  const baseHeaders: Record<string, string> = { Host: hostHeader };
  if (contentType) {
    baseHeaders['Content-Type'] = contentType;
  }

  const signedHeaders = await signS3Request({
    config,
    method,
    canonicalUri,
    canonicalQuery,
    headers: baseHeaders,
    payloadHash,
  });

  const headers = { ...signedHeaders };
  delete headers.Host;
  delete headers.host;

  return fetch(url, {
    method,
    headers,
    body,
  });
}

export async function s3TestConnection(config: S3BackupConfig): Promise<void> {
  const res = await s3Fetch({
    config,
    method: 'GET',
    query: { 'list-type': '2', 'max-keys': '1', prefix: normalizePrefix(config.prefix) || undefined },
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}${text ? `: ${text}` : ''}`);
  }
}

export async function s3ListBackups(config: S3BackupConfig): Promise<RemoteBackupFile[]> {
  const res = await s3Fetch({
    config,
    method: 'GET',
    query: { 'list-type': '2', 'max-keys': '1000', prefix: normalizePrefix(config.prefix) || undefined },
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}${text ? `: ${text}` : ''}`);
  }
  return parseS3ListXml(text);
}

export async function s3UploadBackup(config: S3BackupConfig, filename: string, content: string): Promise<void> {
  const key = `${normalizePrefix(config.prefix)}${filename}`;
  const res = await s3Fetch({
    config,
    method: 'PUT',
    key,
    contentType: 'application/json; charset=utf-8',
    body: content,
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}${text ? `: ${text}` : ''}`);
  }
}

export async function s3DownloadBackup(config: S3BackupConfig, key: string): Promise<string> {
  const res = await s3Fetch({ config, method: 'GET', key });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}${text ? `: ${text}` : ''}`);
  }
  return text;
}

export async function s3DeleteBackup(config: S3BackupConfig, key: string): Promise<void> {
  const res = await s3Fetch({ config, method: 'DELETE', key });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}${text ? `: ${text}` : ''}`);
  }
}
