import {
  isSafePublicHttpUrl,
  sanitizeProxyHeaders,
  sealOpaqueTarget,
  type SealedDrmConfig,
} from './e2eeVault.ts';

export interface ParsedOttChannel {
  id: string;
  num: number;
  name: string;
  group: string;
  logo: string;
  country: string;
  isHls: boolean;
  isDash?: boolean;
  playbackUrl: string;
  licenseUrl?: string;
}

const FETCH_TIMEOUT_MS = 22000;
const MAX_PLAYLIST_CHANNELS = 6000;

const COMPATIBLE_USER_AGENTS = [
  'OTT Navigator/1.6.9.4 (Linux; Android 13)',
  'TiviMate/4.7.0',
  'IPTVSmartersPro/3.0.9 (Linux; Android 12)',
  'Dalvik/2.1.0 (Linux; U; Android 13)',
];

function decodeFancyUnicodeToAscii(input: string): string {
  // Replace negative squared Latin letters (🅰..🆉 U+1F170..U+1F189) & squared Latin letters (🄰..🅉 U+1F130..U+1F149) & circled (🅐..🅩 U+1F150..U+1F169)
  let out = '';
  for (const ch of input) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp >= 0x1f130 && cp <= 0x1f149) {
      out += String.fromCharCode(65 + (cp - 0x1f130));
    } else if (cp >= 0x1f150 && cp <= 0x1f169) {
      out += String.fromCharCode(65 + (cp - 0x1f150));
    } else if (cp >= 0x1f170 && cp <= 0x1f189) {
      out += String.fromCharCode(65 + (cp - 0x1f170));
    } else {
      out += ch;
    }
  }
  // NFKD normalizes Mathematical Script / Bold / Fraktur / Sans-Serif characters into ASCII
  out = out.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  return out;
}

export function normalizeCategoryName(rawGroup: string): string {
  const cleanedRaw = decodeFancyUnicodeToAscii(rawGroup || '')
    // Convert decorative emoji/symbol separators into clean middle-dot delimiter
    .replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]+/gu, ' · ')
    .replace(/[|_•]+/g, ' · ')
    .replace(/\s*-\s*/g, ' · ')
    .replace(/\s*·\s*/g, ' · ')
    .replace(/^(·\s*)+|(\s*·)+$/g, '')
    // Split camel/attached prefix like "JTVNews" or "JTVTamil" -> "JTV · Tamil"
    .replace(/\b(JTV|UD|Pioneer|Jplus)(?=[A-Z][a-z])/g, '$1 · ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!cleanedRaw) return 'General';
  if (/^hotstar$/i.test(cleanedRaw)) return 'Star OTT';
  return cleanedRaw;
}

function sanitizeAttr(value: string | undefined): string {
  return (value || '').trim().replace(/^["']|["']$/g, '');
}

function extractExtinfAttr(line: string, key: string): string {
  const re = new RegExp(`${key}=(?:"([^"]*)"|'([^']*)'|([^\\s,]+))`, 'i');
  const m = re.exec(line);
  return sanitizeAttr(m?.[1] || m?.[2] || m?.[3] || '');
}

function parsePipeStreamLine(rawLine: string): {
  streamUrl: string;
  pipeHeaders: Record<string, string>;
} {
  const pipeIdx = rawLine.indexOf('|');
  if (pipeIdx < 0) {
    return { streamUrl: rawLine.trim(), pipeHeaders: {} };
  }

  const streamUrl = rawLine.slice(0, pipeIdx).trim();
  const suffix = rawLine.slice(pipeIdx + 1).trim();
  const pipeHeaders: Record<string, string> = {};

  if (suffix) {
    const pairRegex = /([A-Za-z0-9_-]+)=("([^"]*)"|'([^']*)'|([^&;]+))/g;
    let match: RegExpExecArray | null;
    while ((match = pairRegex.exec(suffix)) !== null) {
      const key = match[1].trim().toLowerCase();
      let val = (match[3] ?? match[4] ?? match[5] ?? '').trim();
      if (val.includes('%')) {
        try {
          val = decodeURIComponent(val);
        } catch {
          // keep raw value
        }
      }
      if (!val) continue;
      if (key === 'user-agent' || key === 'http-user-agent') {
        pipeHeaders['User-Agent'] = val;
      } else if (key === 'referer' || key === 'referrer' || key === 'http-referrer') {
        pipeHeaders['Referer'] = val;
      } else if (key === 'origin' || key === 'http-origin') {
        pipeHeaders['Origin'] = val;
      } else if (key === 'cookie') {
        pipeHeaders['Cookie'] = val;
      } else if (key === 'x-forwarded-for') {
        pipeHeaders['X-Forwarded-For'] = val;
      }
    }
  }

  return { streamUrl, pipeHeaders };
}

export function sealStreamUrlForClient(
  rawUrl: string,
  headers?: Record<string, string>,
  drm?: SealedDrmConfig
): { playbackUrl: string; isHls: boolean; isDash: boolean; licenseUrl?: string } {
  const { streamUrl, pipeHeaders } = parsePipeStreamLine(rawUrl);
  const isDash = /\.mpd(\?|$)/i.test(streamUrl) || /format=mpd/i.test(streamUrl);
  const isHls =
    !isDash &&
    (/\.m3u8(\?|$)/i.test(streamUrl) ||
      /type=m3u8/i.test(streamUrl) ||
      /format=m3u8/i.test(streamUrl) ||
      streamUrl.includes('/hls/'));
  const safe = isSafePublicHttpUrl(streamUrl);
  if (!safe) {
    return { playbackUrl: '', isHls, isDash };
  }
  const mergedHeaders = sanitizeProxyHeaders({
    ...(headers || {}),
    ...pipeHeaders,
  });
  const kind = isDash ? 'dash' : isHls ? 'hls' : 'stream';
  const token = sealOpaqueTarget(safe.toString(), kind, undefined, mergedHeaders);
  let licenseUrl: string | undefined;
  if (drm?.licenseKey) {
    const keyToken = sealOpaqueTarget(
      drm.licenseKey,
      'key',
      undefined,
      mergedHeaders,
      drm
    );
    licenseUrl = `/api/v2/k/${keyToken}`;
  }
  return {
    playbackUrl: `/api/v2/m/${token}`,
    isHls,
    isDash,
    ...(licenseUrl ? { licenseUrl } : {}),
  };
}

export function sealImageUrlForClient(rawUrl: string): string {
  if (!rawUrl) return '';
  const safe = isSafePublicHttpUrl(rawUrl);
  if (!safe) return '';
  const token = sealOpaqueTarget(safe.toString(), 'img');
  return `/api/v2/i/${token}`;
}

export function parseM3uText(rawText: string, playlistTag = 'pl'): ParsedOttChannel[] {
  const lines = rawText.split(/\r?\n/);
  const channels: ParsedOttChannel[] = [];
  const seenKeys = new Set<string>();
  let pendingName = '';
  let pendingLogo = '';
  let pendingGroup = 'General';
  let pendingCountry = '';
  let pendingHeaders: Record<string, string> = {};
  let pendingDrm: SealedDrmConfig = {};
  let hasExtinf = false;

  const resetPending = () => {
    pendingName = '';
    pendingLogo = '';
    pendingGroup = 'General';
    pendingCountry = '';
    pendingHeaders = {};
    pendingDrm = {};
    hasExtinf = false;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    if (line.startsWith('#EXTINF')) {
      hasExtinf = true;
      pendingLogo = extractExtinfAttr(line, 'tvg-logo') || extractExtinfAttr(line, 'logo');
      const rawGroup =
        extractExtinfAttr(line, 'group-title') ||
        extractExtinfAttr(line, 'tvg-group') ||
        'General';
      pendingGroup = normalizeCategoryName(rawGroup);
      pendingCountry = extractExtinfAttr(line, 'tvg-country') || '';
      const commaIdx = line.lastIndexOf(',');
      const rawTitle = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : '';
      pendingName =
        rawTitle ||
        extractExtinfAttr(line, 'tvg-name') ||
        extractExtinfAttr(line, 'tvg-id') ||
        `Channel ${channels.length + 1}`;
      continue;
    }

    if (line.startsWith('#EXTGRP:')) {
      const grp = line.slice(8).trim();
      if (grp) pendingGroup = normalizeCategoryName(grp);
      continue;
    }

    if (line.startsWith('#EXTVLCOPT:')) {
      const opt = line.slice(11).trim();
      const eqIdx = opt.indexOf('=');
      if (eqIdx > 0) {
        const key = opt.slice(0, eqIdx).trim().toLowerCase();
        const val = sanitizeAttr(opt.slice(eqIdx + 1));
        if (val) {
          if (key === 'http-user-agent') pendingHeaders['User-Agent'] = val;
          else if (key === 'http-referrer' || key === 'http-referer') pendingHeaders['Referer'] = val;
          else if (key === 'http-origin') pendingHeaders['Origin'] = val;
        }
      }
      continue;
    }

    if (line.startsWith('#KODIPROP:inputstream.adaptive.stream_headers=')) {
      const hdrRaw = line.slice('#KODIPROP:inputstream.adaptive.stream_headers='.length).trim();
      const { pipeHeaders } = parsePipeStreamLine(`https://x.invalid|${hdrRaw}`);
      pendingHeaders = { ...pendingHeaders, ...pipeHeaders };
      continue;
    }

    if (line.startsWith('#KODIPROP:inputstream.adaptive.license_type=')) {
      pendingDrm.licenseType = line.slice('#KODIPROP:inputstream.adaptive.license_type='.length).trim();
      continue;
    }

    if (line.startsWith('#KODIPROP:inputstream.adaptive.license_key=')) {
      pendingDrm.licenseKey = line.slice('#KODIPROP:inputstream.adaptive.license_key='.length).trim();
      continue;
    }

    if (line.startsWith('#')) continue;

    // Stream URL line (supports url|User-Agent="..."&Referer="...")
    if (/^https?:\/\//i.test(line)) {
      const { streamUrl, pipeHeaders } = parsePipeStreamLine(line);
      const mergedHeaders = sanitizeProxyHeaders({ ...pendingHeaders, ...pipeHeaders });
      const dedupeKey = `${streamUrl}|${mergedHeaders ? JSON.stringify(mergedHeaders) : ''}`;
      if (!seenKeys.has(dedupeKey)) {
        seenKeys.add(dedupeKey);
        const drmToSeal = pendingDrm.licenseKey ? pendingDrm : undefined;
        const { playbackUrl, isHls, isDash, licenseUrl } = sealStreamUrlForClient(
          streamUrl,
          mergedHeaders,
          drmToSeal
        );
        if (playbackUrl) {
          const num = channels.length + 1;
          channels.push({
            id: `${playlistTag}-${num}`,
            num,
            name: hasExtinf && pendingName ? pendingName : `Stream ${num}`,
            group: pendingGroup || 'General',
            logo: sealImageUrlForClient(pendingLogo),
            country: pendingCountry,
            isHls,
            ...(isDash ? { isDash: true } : {}),
            playbackUrl,
            ...(licenseUrl ? { licenseUrl } : {}),
          });
        }
      }
      resetPending();
      if (channels.length >= MAX_PLAYLIST_CHANNELS) break;
    }
  }

  return channels;
}

export async function fetchAndParseM3uUrl(m3uUrl: string): Promise<ParsedOttChannel[]> {
  const safe = isSafePublicHttpUrl(m3uUrl);
  if (!safe) {
    throw new Error('Invalid or unsafe playlist URL');
  }

  let lastStatus = 0;
  let sawHtmlRejection = false;

  for (const userAgent of COMPATIBLE_USER_AGENTS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const res = await fetch(safe.toString(), {
        headers: {
          'User-Agent': userAgent,
          Accept: '*/*',
        },
        redirect: 'follow',
        signal: controller.signal,
      });

      if (!res.ok) {
        lastStatus = res.status;
        if (res.status === 401 || res.status === 403 || res.status === 406) {
          continue;
        }
        throw new Error(`Playlist server returned HTTP ${res.status}`);
      }

      const text = await res.text();
      if (!text || text.trim().length < 10) {
        continue;
      }

      const channels = parseM3uText(text, 'm3u');
      if (channels.length > 0) {
        return channels;
      }

      if (/<(html|head|body|h1|h2|font|script)/i.test(text)) {
        sawHtmlRejection = true;
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('Playlist server returned HTTP')) {
        throw err;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  if (lastStatus > 0) {
    throw new Error(`Playlist server returned HTTP ${lastStatus}`);
  }
  if (sawHtmlRejection) {
    throw new Error('Playlist host rejected request or returned a web page instead of M3U streams');
  }
  throw new Error('No valid playable streams found in playlist');
}

export async function fetchXtreamPlaylist(params: {
  serverUrl: string;
  username: string;
  password: string;
}): Promise<{ channels: ParsedOttChannel[]; expiresAt?: string }> {
  const rawBase = params.serverUrl.trim().replace(/\/+$/, '');
  const withScheme = /^https?:\/\//i.test(rawBase) ? rawBase : `http://${rawBase}`;
  const safeBase = isSafePublicHttpUrl(withScheme);
  if (!safeBase) {
    throw new Error('Invalid or blocked Xtream server URL');
  }
  const user = params.username.trim();
  const pass = params.password.trim();
  if (!user || !pass) {
    throw new Error('Username and password are required');
  }

  const baseStr = safeBase.toString().replace(/\/+$/, '');
  const authQuery = `username=${encodeURIComponent(user)}&password=${encodeURIComponent(pass)}`;
  const xtHeaders = { 'User-Agent': COMPATIBLE_USER_AGENTS[0], Accept: '*/*' };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const [infoRes, catRes, streamsRes] = await Promise.all([
      fetch(`${baseStr}/player_api.php?${authQuery}`, {
        headers: xtHeaders,
        signal: controller.signal,
      }),
      fetch(`${baseStr}/player_api.php?${authQuery}&action=get_live_categories`, {
        headers: xtHeaders,
        signal: controller.signal,
      }),
      fetch(`${baseStr}/player_api.php?${authQuery}&action=get_live_streams`, {
        headers: xtHeaders,
        signal: controller.signal,
      }),
    ]);

    if (!streamsRes.ok) {
      throw new Error(`Xtream portal rejected request (${streamsRes.status})`);
    }

    let expiresAt: string | undefined;
    if (infoRes.ok) {
      try {
        const infoJson = (await infoRes.json()) as {
          user_info?: { status?: string; exp_date?: string };
        };
        if (infoJson.user_info?.status && infoJson.user_info.status !== 'Active') {
          throw new Error(`Xtream account status: ${infoJson.user_info.status}`);
        }
        if (infoJson.user_info?.exp_date) {
          const ts = Number(infoJson.user_info.exp_date) * 1000;
          if (!Number.isNaN(ts) && ts > 0) {
            expiresAt = new Date(ts).toISOString().slice(0, 10);
          }
        }
      } catch (e) {
        if (e instanceof Error && e.message.startsWith('Xtream account status')) throw e;
      }
    }

    const categoryMap = new Map<string, string>();
    if (catRes.ok) {
      try {
        const cats = (await catRes.json()) as Array<{
          category_id?: string | number;
          category_name?: string;
        }>;
        if (Array.isArray(cats)) {
          for (const c of cats) {
            if (c.category_id !== undefined && c.category_name) {
              categoryMap.set(String(c.category_id), c.category_name);
            }
          }
        }
      } catch {
        // optional categories
      }
    }

    const streams = (await streamsRes.json()) as Array<{
      num?: number;
      name?: string;
      stream_id?: number | string;
      stream_icon?: string;
      category_id?: string | number;
      container_extension?: string;
    }>;

    if (!Array.isArray(streams) || streams.length === 0) {
      throw new Error('No live streams found on Xtream portal');
    }

    const channels: ParsedOttChannel[] = [];
    for (let i = 0; i < Math.min(streams.length, MAX_PLAYLIST_CHANNELS); i++) {
      const s = streams[i];
      const streamId = s.stream_id !== undefined ? String(s.stream_id) : '';
      if (!streamId) continue;
      const ext = s.container_extension || 'm3u8';
      const upstreamUrl = `${baseStr}/live/${encodeURIComponent(user)}/${encodeURIComponent(pass)}/${encodeURIComponent(streamId)}.${ext}`;
      const { playbackUrl, isHls } = sealStreamUrlForClient(upstreamUrl);
      if (!playbackUrl) continue;

      const num = channels.length + 1;
      channels.push({
        id: `xt-${streamId}-${num}`,
        num,
        name: (s.name || `Channel ${num}`).trim(),
        group: (s.category_id !== undefined && categoryMap.get(String(s.category_id))) || 'Live Channels',
        logo: sealImageUrlForClient(s.stream_icon || ''),
        country: '',
        isHls,
        playbackUrl,
      });
    }

    if (channels.length === 0) {
      throw new Error('No playable streams returned by Xtream server');
    }

    return { channels, expiresAt };
  } finally {
    clearTimeout(timer);
  }
}
