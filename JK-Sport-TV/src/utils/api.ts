const API_BASE_KEY = 'jksport_api_base_v1';

export function getApiBaseUrl(): string {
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
  return '';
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
