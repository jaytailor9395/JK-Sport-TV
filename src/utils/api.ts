import type { OttChannel } from '../types';
import { callE2eeRpc } from './e2eeClient';

export function apiUrl(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return path.startsWith('/') ? path : `/${path}`;
}

export function resolvePlaybackUrl(url: string): string {
  return url;
}

function mapPathToE2eeRpc(
  apiPath: string
): { action: string; params: Record<string, unknown> } | null {
  try {
    const u = new URL(apiPath, 'http://local');
    const p = u.pathname;
    const force = u.searchParams.get('refresh') === '1';

    if (p === '/api/sports') {
      return { action: 'sports', params: { force } };
    }
    if (p === '/api/featured') {
      return { action: 'featured', params: { force } };
    }
    if (p.startsWith('/api/matches/')) {
      const sportId = decodeURIComponent(p.slice('/api/matches/'.length));
      const sports = u.searchParams.get('sports') || '';
      return { action: 'matches', params: { sportId, sports, force } };
    }
    if (p.startsWith('/api/match/')) {
      const id = decodeURIComponent(p.slice('/api/match/'.length));
      return { action: 'match_detail', params: { id } };
    }
  } catch {
    return null;
  }
  return null;
}

export async function fetchApiJson<T>(apiPath: string, retries = 2): Promise<T> {
  // Always try End-to-End Encrypted ECDH+AES-256-GCM+SHA-256 RPC first for mapped routes
  const rpcMapped = mapPathToE2eeRpc(apiPath);
  if (rpcMapped) {
    try {
      return await callE2eeRpc<T>(rpcMapped.action, rpcMapped.params);
    } catch {
      // Fallback transparently if WebCrypto/session temporarily unavailable
    }
  }

  let lastError: unknown = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 14000);
    try {
      const res = await fetch(apiUrl(apiPath), {
        signal: controller.signal,
        cache: 'no-store',
      });
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || ct.includes('text/html')) {
        throw new Error(`HTTP ${res.status}`);
      }
      return (await res.json()) as T;
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((resolve) => window.setTimeout(resolve, 450 * (attempt + 1)));
      }
    } finally {
      window.clearTimeout(timer);
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Request failed');
}

export async function postApiJson<T>(apiPath: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(apiUrl(apiPath), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function importM3uPlaylistE2ee(url: string): Promise<{ channels: OttChannel[]; updatedAt: string }> {
  try {
    return await callE2eeRpc<{ channels: OttChannel[]; updatedAt: string }>('import_m3u', { url });
  } catch {
    return await postApiJson<{ channels: OttChannel[]; updatedAt: string }>(
      '/api/playlists/import-m3u',
      { url }
    );
  }
}

export async function importXtreamPlaylistE2ee(params: {
  serverUrl: string;
  username: string;
  password: string;
}): Promise<{ channels: OttChannel[]; expiresAt?: string; updatedAt: string }> {
  try {
    return await callE2eeRpc<{ channels: OttChannel[]; expiresAt?: string; updatedAt: string }>(
      'import_xtream',
      params
    );
  } catch {
    return await postApiJson<{ channels: OttChannel[]; expiresAt?: string; updatedAt: string }>(
      '/api/playlists/import-xtream',
      params
    );
  }
}

export async function parseM3uTextE2ee(content: string): Promise<{ channels: OttChannel[]; updatedAt: string }> {
  try {
    return await callE2eeRpc<{ channels: OttChannel[]; updatedAt: string }>('parse_m3u_text', {
      content,
    });
  } catch {
    return await postApiJson<{ channels: OttChannel[]; updatedAt: string }>(
      '/api/playlists/parse-text',
      { content }
    );
  }
}
