export function apiUrl(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return path.startsWith('/') ? path : `/${path}`;
}

export function resolvePlaybackUrl(url: string): string {
  return url;
}

export async function fetchApiJson<T>(apiPath: string, retries = 2): Promise<T> {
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
