const API_BASE_KEY = 'jksport_api_base_v1';
export const DEFAULT_HOSTED_API_BASE =
  'https://ais-pre-vaypg2xzoarygxs3ttq5fo-895537068250.asia-east1.run.app';

export function isNativeAppShell(): boolean {
  if (typeof window === 'undefined') return false;
  const { protocol, hostname, port } = window.location;
  if (protocol === 'capacitor:' || protocol === 'file:') return true;
  if (hostname === 'localhost' && !port) return true;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (cap?.isNativePlatform?.()) return true;
  return false;
}

export function getApiBaseUrl(): string {
  // In web browsers (ais-dev, ais-pre, localhost:3000), always talk to same-origin Express /api/*
  // so an APK Server URL saved in Settings never hijacks or breaks the web app.
  if (!isNativeAppShell()) {
    return '';
  }
  try {
    const custom = localStorage.getItem(API_BASE_KEY)?.trim() || '';
    if (custom && /^https?:\/\//i.test(custom)) {
      return custom.replace(/\/+$/, '');
    }
  } catch {
    // ignore
  }
  const envBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || '';
  if (envBase && /^https?:\/\//i.test(envBase)) {
    return envBase.replace(/\/+$/, '');
  }
  return DEFAULT_HOSTED_API_BASE;
}

export function getStoredApkServerUrl(): string {
  try {
    const custom = localStorage.getItem(API_BASE_KEY)?.trim() || '';
    if (custom && /^https?:\/\//i.test(custom)) {
      return custom.replace(/\/+$/, '');
    }
  } catch {
    // ignore
  }
  const envBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || '';
  if (envBase && /^https?:\/\//i.test(envBase)) {
    return envBase.replace(/\/+$/, '');
  }
  return DEFAULT_HOSTED_API_BASE;
}

export function setCustomApiBaseUrl(rawUrl: string): void {
  try {
    const cleaned = rawUrl.trim().replace(/\/+$/, '');
    if (!cleaned) {
      localStorage.removeItem(API_BASE_KEY);
    } else if (/^https?:\/\//i.test(cleaned)) {
      localStorage.setItem(API_BASE_KEY, cleaned);
    }
  } catch {
    // ignore
  }
}

export function apiUrl(path: string): string {
  const base = getApiBaseUrl();
  if (!base) return path;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

export function resolvePlaybackUrl(url: string): string {
  if (!url) return url;
  if (url.startsWith('/api/')) return apiUrl(url);
  return url;
}

export async function fetchApiJson<T>(
  apiPath: string,
  nativeFallback?: () => Promise<T>
): Promise<T> {
  try {
    const res = await fetch(apiUrl(apiPath));
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || ct.includes('text/html')) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } catch (err) {
    if (nativeFallback && isNativeAppShell()) {
      return await nativeFallback();
    }
    throw err;
  }
}
