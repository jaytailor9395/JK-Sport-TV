export function apiUrl(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return path.startsWith('/') ? path : `/${path}`;
}

export function resolvePlaybackUrl(url: string): string {
  return url;
}

export async function fetchApiJson<T>(apiPath: string): Promise<T> {
  const res = await fetch(apiUrl(apiPath));
  const ct = res.headers.get('content-type') || '';
  if (!res.ok || ct.includes('text/html')) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}
