import cookieParser from 'cookie-parser';
import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { Readable } from 'stream';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import zlib from 'zlib';
import {
  fetchGitHubReleaseStatus,
  isAllowedGitHubDownloadUrl,
  pushProjectAndStartApkBuild,
  triggerWorkflowRebuild,
  validateRepoSlug,
} from './server/githubBuilder.ts';
import {
  DEVICE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteDeviceFlow,
  deleteSessionEntry,
  getDeviceFlow,
  getRedirectUri,
  getSessionEntry,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveDeviceFlow,
  saveSessionEntry,
} from './server/oauthHelpers.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const REQUEST_TIMEOUT_MS = 12000;

export interface SportCategory {
  id: string;
  label: string;
  group: 'popular' | 'court' | 'combat' | 'precision';
}

const SPORTS_CONFIG: SportCategory[] = [
  { id: 'tennis', label: 'Tennis', group: 'court' },
  { id: 'cricket', label: 'Cricket', group: 'popular' },
  { id: 'football', label: 'Football', group: 'popular' },
  { id: 'basketball', label: 'Basketball', group: 'court' },
  { id: 'volleyball', label: 'Volleyball', group: 'court' },
  { id: 'hockey', label: 'Hockey', group: 'popular' },
  { id: 'handball', label: 'Handball', group: 'court' },
  { id: 'ufc', label: 'UFC', group: 'combat' },
  { id: 'boxing', label: 'Boxing', group: 'combat' },
  { id: 'snooker', label: 'Snooker', group: 'precision' },
  { id: 'baseball', label: 'Baseball', group: 'popular' },
  { id: 'rugby', label: 'Rugby', group: 'popular' },
  { id: 'american_football', label: 'American Football', group: 'popular' },
  { id: 'australian_rules', label: 'Aussie Rules', group: 'popular' },
  { id: 'table_tennis', label: 'Table Tennis', group: 'court' },
  { id: 'billiards', label: 'Billiards', group: 'precision' },
  { id: 'darts', label: 'Darts', group: 'precision' },
];

const SPORT_IDS = new Set(SPORTS_CONFIG.map((s) => s.id));

const LIVELIVE_CATEGORY_FILES = [
  { file: 'matches.json', category: 'Featured', sportId: 'featured' },
  { file: 'boxing.json', category: 'Boxing', sportId: 'boxing' },
  { file: 'categories/Tennis.json', category: 'Tennis', sportId: 'tennis' },
  { file: 'categories/Soccer.json', category: 'Football', sportId: 'football' },
  { file: 'categories/Basketball.json', category: 'Basketball', sportId: 'basketball' },
  { file: 'categories/American_Football.json', category: 'American Football', sportId: 'american_football' },
  { file: 'categories/Snooker.json', category: 'Snooker', sportId: 'snooker' },
  { file: 'categories/Table_Tennis.json', category: 'Table Tennis', sportId: 'table_tennis' },
  { file: 'categories/Baseball.json', category: 'Baseball', sportId: 'baseball' },
  { file: 'categories/Volleyball.json', category: 'Volleyball', sportId: 'volleyball' },
  { file: 'categories/Ice_Hockey.json', category: 'Hockey', sportId: 'hockey' },
];

const ALLOWED_HLS_HOST_SUFFIXES = [
  '.sportvideodata.com',
  '.xmediaget.com',
  '.livelive24.com',
  '.sportplustv.live',
  '.onsport365.live',
];

const UPSTREAM_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
  Referer: 'https://livelive24.com/',
  Origin: 'https://livelive24.com',
  Accept: 'application/json, text/plain, */*',
};

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const staleCache = new Map<string, unknown>();

function getCached<T>(key: string): T | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return entry.value as T;
}

function setCached<T>(key: string, value: T, ttlMs: number): void {
  memoryCache.set(key, { value, expiresAt: Date.now() + ttlMs });
  staleCache.set(key, value);
}

function getStaleCached<T>(key: string): T | null {
  return (staleCache.get(key) as T | undefined) ?? null;
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

function isAllowedHlsUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    if (isPrivateOrBlockedHost(parsed.hostname)) return null;
    const host = parsed.hostname.toLowerCase();
    const allowed = ALLOWED_HLS_HOST_SUFFIXES.some(
      (suffix) => host === suffix.slice(1) || host.endsWith(suffix)
    );
    return allowed ? parsed : null;
  } catch {
    return null;
  }
}

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = REQUEST_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers: UPSTREAM_HEADERS,
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Upstream HTTP ${response.status}`);
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

interface RawSportPlusMatch {
  id: number;
  name?: string;
  start?: string;
  status?: string;
  time_sec?: number;
  tournament_id?: number;
  home?: { name?: string; pk_id?: number };
  away?: { name?: string; pk_id?: number };
  score?: Array<Record<string, unknown>>;
}

interface RawSportPlusResponse {
  items?: RawSportPlusMatch[];
  resolve?: {
    mapTournaments?: Record<string, { name?: string }>;
  };
}

export interface NormalizedMatch {
  id: string;
  numericId: number;
  kind: 'sportplus' | 'featured';
  sportId: string;
  sportLabel: string;
  tournament: string;
  title: string;
  homeName: string;
  awayName: string;
  homeLogo: string;
  awayLogo: string;
  homeScore: string;
  awayScore: string;
  setsHome: string;
  setsAway: string;
  gameHome: string;
  gameAway: string;
  servingTeam: 'home' | 'away' | null;
  status: 'live' | 'upcoming' | 'ended';
  startIso: string;
  clockLabel: string;
  periods: Array<{ period: string; home: string; away: string }>;
  fallbackServers?: Array<{
    id: string;
    label: string;
    quality: string;
    isHls: boolean;
    playbackUrl: string;
  }>;
}

function normalizeMatchStatus(status?: string): 'live' | 'upcoming' | 'ended' {
  const s = (status || '').toLowerCase();
  if (s === 'live' || s === 'inprogress' || s === 'in_progress') return 'live';
  if (s === 'ended' || s === 'finished' || s === 'closed') return 'ended';
  return 'upcoming';
}

function extractMatchScore(match: RawSportPlusMatch): {
  homeScore: string;
  awayScore: string;
  setsHome: string;
  setsAway: string;
  gameHome: string;
  gameAway: string;
  servingTeam: 'home' | 'away' | null;
  periods: Array<{ period: string; home: string; away: string }>;
} {
  const homeId = match.home?.pk_id ? String(match.home.pk_id) : '';
  const awayId = match.away?.pk_id ? String(match.away.pk_id) : '';
  let homeScore = '–';
  let awayScore = '–';
  let setsHome = '';
  let setsAway = '';
  let gameHome = '';
  let gameAway = '';
  let servingTeam: 'home' | 'away' | null = null;
  const periods: Array<{ period: string; home: string; away: string }> = [];

  if (Array.isArray(match.score) && match.score.length > 0) {
    for (const entry of match.score) {
      if (entry.serving !== undefined && entry.serving !== null && !servingTeam) {
        const srv = String(entry.serving);
        if (srv === homeId) servingTeam = 'home';
        else if (srv === awayId) servingTeam = 'away';
      }

      const pVal = entry.p !== undefined ? Number(entry.p) : periods.length;
      if (pVal === 0) {
        if (homeId && entry[homeId] !== undefined && entry[homeId] !== null) {
          setsHome = String(entry[homeId]);
        }
        if (awayId && entry[awayId] !== undefined && entry[awayId] !== null) {
          setsAway = String(entry[awayId]);
        }
        const ss = entry.ss as Record<string, unknown> | undefined;
        if (ss && typeof ss === 'object') {
          if (homeId && ss[homeId] !== undefined && ss[homeId] !== null) {
            gameHome = String(ss[homeId]);
          }
          if (awayId && ss[awayId] !== undefined && ss[awayId] !== null) {
            gameAway = String(ss[awayId]);
          }
        }
      } else {
        periods.push({
          period: String(pVal),
          home: homeId && entry[homeId] !== undefined ? String(entry[homeId]) : '–',
          away: awayId && entry[awayId] !== undefined ? String(entry[awayId]) : '–',
        });
      }
    }

    const latest = match.score[match.score.length - 1];
    if (homeId && latest[homeId] !== undefined && latest[homeId] !== null) {
      homeScore = String(latest[homeId]);
    }
    if (awayId && latest[awayId] !== undefined && latest[awayId] !== null) {
      awayScore = String(latest[awayId]);
    }
  }

  return {
    homeScore,
    awayScore,
    setsHome,
    setsAway,
    gameHome,
    gameAway,
    servingTeam,
    periods,
  };
}

async function fetchLiveliveSportFallback(sportId: string): Promise<NormalizedMatch[]> {
  const sportLabel = SPORTS_CONFIG.find((s) => s.id === sportId)?.label || sportId;
  const matchingFiles = LIVELIVE_CATEGORY_FILES.filter(
    (entry) => entry.sportId === sportId || entry.sportId === 'featured'
  );
  if (matchingFiles.length === 0) return [];

  interface RawFallbackItem {
    name?: string;
    channel_name?: string;
    playing?: string;
    date?: string;
    time?: string;
    match_id?: string;
    streams?: Array<{ name?: string; url?: string; quality?: string }>;
    sources?: Array<{ channelName?: string; source?: string; url?: string; category?: string }>;
    url?: string;
  }

  const settled = await Promise.allSettled(
    matchingFiles.map(async (entry) => {
      const list = await fetchJsonWithTimeout<RawFallbackItem[]>(
        `https://livelive24.com/api/${entry.file}`
      );
      if (!Array.isArray(list)) return [];
      return list
        .filter((ev) => {
          if (entry.sportId === sportId) return true;
          const text = `${ev.name || ''} ${ev.channel_name || ''} ${ev.playing || ''}`.toLowerCase();
          return text.includes(sportId.replace('_', ' ')) || text.includes(sportLabel.toLowerCase());
        })
        .map((ev, idx): NormalizedMatch | null => {
          const title = (ev.name || ev.channel_name || '').trim();
          if (!title || /^teste$/i.test(title)) return null;
          const parts = title.split(/\s+vs\.?\s+|\s+-\s+|\s+—\s+/i);
          const homeName = parts[0]?.trim() || title;
          const awayName = parts[1]?.trim() || 'Live Stream';

          const rawStreams = Array.isArray(ev.streams)
            ? ev.streams.map((s, sIdx) => ({
                id: `fb-${idx}-${sIdx}`,
                label: s.name || `Server ${sIdx + 1}`,
                quality: s.quality || 'HD',
                url: s.url || '',
              }))
            : Array.isArray(ev.sources)
              ? ev.sources.map((s, sIdx) => ({
                  id: `fb-${idx}-${sIdx}`,
                  label: s.channelName || s.source || `Server ${sIdx + 1}`,
                  quality: s.category || 'HD',
                  url: s.url || '',
                }))
              : ev.url
                ? [{ id: `fb-${idx}-0`, label: 'Main Feed', quality: 'HD', url: ev.url }]
                : [];

          const fallbackServers = rawStreams
            .filter((s) => s.url && isSafeHttpUrl(s.url))
            .map((s) => {
              const isHls = /\.m3u8(\?|$)/i.test(s.url);
              const canProxy = isHls && Boolean(isAllowedHlsUrl(s.url));
              return {
                id: s.id,
                label: s.label,
                quality: s.quality,
                isHls,
                playbackUrl: canProxy ? `/api/hls?url=${encodeURIComponent(s.url)}` : s.url,
              };
            });

          if (fallbackServers.length === 0) return null;

          return {
            id: ev.match_id
              ? `ll-${entry.file}-${idx}-${ev.match_id}`
              : `ll-${entry.file}-${idx}`,
            numericId: idx + 1,
            kind: 'featured',
            sportId,
            sportLabel,
            tournament: ev.playing || `${sportLabel} Live`,
            title,
            homeName,
            awayName,
            homeLogo: '',
            awayLogo: '',
            homeScore: '–',
            awayScore: '–',
            setsHome: '',
            setsAway: '',
            gameHome: '',
            gameAway: '',
            servingTeam: null,
            status: 'live',
            startIso: new Date().toISOString(),
            clockLabel: ev.time || 'LIVE',
            periods: [],
            fallbackServers,
          };
        })
        .filter((x): x is NormalizedMatch => x !== null);
    })
  );

  return settled.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
}

async function fetchSportMatches(sportId: string, forceRefresh = false): Promise<NormalizedMatch[]> {
  const cacheKey = `sport_${sportId}`;
  if (!forceRefresh) {
    const cached = getCached<NormalizedMatch[]>(cacheKey);
    if (cached) return cached;
  }

  const sportLabel = SPORTS_CONFIG.find((s) => s.id === sportId)?.label || sportId;

  try {
    const upstreamUrl = `https://api.sportplustv.live/v5/matches/index?sport_id=${encodeURIComponent(sportId)}&lang=en&offset=3600`;
    const data = await fetchJsonWithTimeout<RawSportPlusResponse>(upstreamUrl);
    const tournaments = data.resolve?.mapTournaments || {};
    const items = Array.isArray(data.items) ? data.items : [];

    const normalized: NormalizedMatch[] = items.map((m) => {
      const homeName = m.home?.name || 'Home';
      const awayName = m.away?.name || 'Away';
      const homePkId = m.home?.pk_id;
      const awayPkId = m.away?.pk_id;
      const tournamentName =
        (m.tournament_id && tournaments[String(m.tournament_id)]?.name) || `${sportLabel} Match`;
      const {
        homeScore,
        awayScore,
        setsHome,
        setsAway,
        gameHome,
        gameAway,
        servingTeam,
        periods,
      } = extractMatchScore(m);
      const status = normalizeMatchStatus(m.status);

      let clockLabel = '';
      if (status === 'live') {
        if (sportId === 'tennis' && periods.length > 0) {
          clockLabel = `Set ${periods.length}`;
        } else if (m.time_sec && m.time_sec > 0) {
          clockLabel = `${Math.floor(m.time_sec / 60)}'`;
        } else {
          clockLabel = 'LIVE';
        }
      }

      return {
        id: String(m.id),
        numericId: m.id,
        kind: 'sportplus',
        sportId,
        sportLabel,
        tournament: tournamentName,
        title: `${homeName} vs ${awayName}`,
        homeName,
        awayName,
        homeLogo: homePkId ? `https://cdn2.ovbstdn.com/onexbet/pk${encodeURIComponent(String(homePkId))}.png` : '',
        awayLogo: awayPkId ? `https://cdn2.ovbstdn.com/onexbet/pk${encodeURIComponent(String(awayPkId))}.png` : '',
        homeScore,
        awayScore,
        setsHome,
        setsAway,
        gameHome,
        gameAway,
        servingTeam,
        status,
        startIso: m.start || '',
        clockLabel,
        periods,
      };
    });

    if (normalized.length > 0) {
      normalized.sort((a, b) => {
        if (a.status === 'live' && b.status !== 'live') return -1;
        if (a.status !== 'live' && b.status === 'live') return 1;
        return a.startIso.localeCompare(b.startIso);
      });
      setCached(cacheKey, normalized, 45 * 1000);
      return normalized;
    }
  } catch {
    // Primary feed failed; fall through to livelive24 category fallback
  }

  // Fallback 1: livelive24.com category/featured JSON feeds
  const fallbackItems = await fetchLiveliveSportFallback(sportId);
  if (fallbackItems.length > 0) {
    setCached(cacheKey, fallbackItems, 45 * 1000);
    return fallbackItems;
  }

  // Fallback 2: last-known-good stale cache if both upstreams momentarily fail
  const stale = getStaleCached<NormalizedMatch[]>(cacheKey);
  if (stale) return stale;

  return [];
}

function rewritePlaylistUri(rawUri: string, baseUrl: URL): string {
  try {
    const resolved = new URL(rawUri, baseUrl).toString();
    if (isAllowedHlsUrl(resolved)) {
      return `/api/hls?url=${encodeURIComponent(resolved)}`;
    }
    return isSafeHttpUrl(resolved) ? resolved : rawUri;
  } catch {
    return rawUri;
  }
}

function rewriteM3u8Content(content: string, baseUrl: URL): string {
  return content
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith('#')) {
        return line.replace(/URI="([^"]+)"/g, (_match, uri: string) => {
          return `URI="${rewritePlaylistUri(uri, baseUrl)}"`;
        });
      }
      return rewritePlaylistUri(trimmed, baseUrl);
    })
    .join('\n');
}

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function toDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, date.getFullYear());
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const mins = date.getMinutes();
  const secs = Math.floor(date.getSeconds() / 2);
  const dosTime = ((hours & 0x1f) << 11) | ((mins & 0x3f) << 5) | (secs & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);
  return { dosTime, dosDate };
}

function createZipBuffer(entries: Array<{ name: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;
  const { dosTime, dosDate } = toDosDateTime(new Date());

  for (const entry of entries) {
    const cleanName = entry.name.replace(/\\/g, '/');
    const nameBuf = Buffer.from(cleanName, 'utf8');
    const isAscii = /^[\x00-\x7f]*$/.test(cleanName);
    const flags = isAscii ? 0 : 0x0800;
    const compressed = zlib.deflateRawSync(entry.data);
    const crc = crc32(entry.data);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(flags, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(entry.data.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(flags, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(entry.data.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0x20, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralSize = centralParts.reduce((s, b) => s + b.length, 0);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(entries.length, 8);
  endRecord.writeUInt16LE(entries.length, 10);
  endRecord.writeUInt32LE(centralSize, 12);
  endRecord.writeUInt32LE(offset, 16);
  endRecord.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, endRecord]);
}

function collectKotlinProjectEntries(rootDir: string): Array<{ name: string; data: Buffer }> {
  const entries: Array<{ name: string; data: Buffer }> = [];
  const walk = (dirRel: string) => {
    const absDir = path.join(rootDir, dirRel);
    if (!fs.existsSync(absDir)) return;
    for (const item of fs.readdirSync(absDir, { withFileTypes: true })) {
      if (item.name === '.gradle' || item.name === 'build') continue;
      const itemRel = path.join(dirRel, item.name);
      const itemAbs = path.join(rootDir, itemRel);
      if (item.isDirectory()) {
        walk(itemRel);
      } else if (item.isFile()) {
        entries.push({ name: itemRel, data: fs.readFileSync(itemAbs) });
      }
    }
  };
  walk('android-kotlin');
  const rootExtras = ['CHANGELOG.md', 'README.md', 'apk/README.md'];
  for (const rel of rootExtras) {
    const abs = path.join(rootDir, rel);
    if (fs.existsSync(abs)) {
      entries.push({ name: `android-kotlin/${rel}`, data: fs.readFileSync(abs) });
    }
  }
  const wf = path.join(rootDir, '.github/workflows/build-kotlin-apk.yml');
  if (fs.existsSync(wf)) {
    entries.push({
      name: 'android-kotlin/.github/workflows/build-kotlin-apk.yml',
      data: fs.readFileSync(wf),
    });
  }
  return entries;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json());
  app.use(cookieParser());

  const AUTH_COOKIE_OPTIONS = {
    httpOnly: true,
    secure: true,
    sameSite: 'none' as const,
    path: '/',
  };

  const STATE_COOKIE_OPTIONS = {
    httpOnly: true,
    secure: true,
    sameSite: 'none' as const,
    path: '/auth/callback',
  };

  // Never emit wildcard CORS on authenticated/OAuth/GitHub endpoints
  app.use('/api', (req, res, next) => {
    if (req.path.startsWith('/auth') || req.path.startsWith('/github')) {
      next();
      return;
    }
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // --- GitHub OAuth 2.0 (Popup-based inside AI Studio iframe) ---
  app.get('/api/auth/url', (_req, res) => {
    const clientId = process.env['GITHUB_CLIENT_ID']?.trim();
    const clientSecret = process.env['GITHUB_CLIENT_SECRET']?.trim();
    if (!clientId || !clientSecret) {
      res.status(400).json({
        error: 'GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET not configured in AI Studio Secrets.',
        missingConfig: true,
        callbackUrl: getRedirectUri('/auth/callback'),
      });
      return;
    }

    const { state, nonce } = createOAuthState();
    res.cookie(STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_OPTIONS,
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: getRedirectUri('/auth/callback'),
      scope: 'repo workflow read:user',
      state,
    });
    res.json({ url: `https://github.com/login/oauth/authorize?${params.toString()}` });
  });

  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

    res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_OPTIONS);

    if (error || !code || !consumeOAuthState(state, stateNonce)) {
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, error || 'Invalid or expired OAuth state'));
      return;
    }

    try {
      const tokenResp = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          client_id: process.env['GITHUB_CLIENT_ID'] || '',
          client_secret: process.env['GITHUB_CLIENT_SECRET'] || '',
          code,
          redirect_uri: getRedirectUri('/auth/callback'),
        }),
      });

      const tokenData = (await tokenResp.json()) as {
        access_token?: string;
        error?: string;
        error_description?: string;
      };
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
      }

      let login: string | undefined;
      let avatarUrl: string | undefined;
      try {
        const userResp = await fetch('https://api.github.com/user', {
          headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
            'User-Agent': 'JKSportTV-Builder/2.0',
            Accept: 'application/vnd.github+json',
          },
        });
        if (userResp.ok) {
          const userJson = (await userResp.json()) as { login?: string; avatar_url?: string };
          login = userJson.login;
          avatarUrl = userJson.avatar_url;
        }
      } catch {
        // user profile fetch is optional metadata
      }

      const sessionId = crypto.randomBytes(32).toString('hex');
      const sealedCookie = saveSessionEntry(sessionId, tokenData.access_token, login, avatarUrl);
      res.cookie(SESSION_COOKIE_NAME, sealedCookie, {
        ...AUTH_COOKIE_OPTIONS,
        maxAge: 30 * 24 * 60 * 60 * 1000,
      });
      res.type('html').send(renderOAuthCallbackHtml(true));
    } catch (err) {
      console.error('GitHub OAuth callback error:', err);
      res
        .status(500)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'GitHub token exchange failed'));
    }
  });

  let cachedEnvTokenProfile: {
    token: string;
    login?: string;
    avatarUrl?: string;
  } | null = null;

  const SKIP_ENV_COOKIE = 'github_skip_env';

  async function resolveGitHubAuth(
    req: express.Request
  ): Promise<{ accessToken: string; login?: string; avatarUrl?: string; source: 'session' | 'env' } | null> {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const session = getSessionEntry(sid);
    if (session?.accessToken) {
      return {
        accessToken: session.accessToken,
        login: session.login,
        avatarUrl: session.avatarUrl,
        source: 'session',
      };
    }

    if (req.cookies?.[SKIP_ENV_COOKIE] === '1') {
      return null;
    }

    const envToken = process.env['GITHUB_TOKEN']?.trim();
    if (!envToken) return null;

    if (!cachedEnvTokenProfile || cachedEnvTokenProfile.token !== envToken) {
      let login: string | undefined;
      let avatarUrl: string | undefined;
      try {
        const userResp = await fetch('https://api.github.com/user', {
          headers: {
            Authorization: `Bearer ${envToken}`,
            'User-Agent': 'JKSportTV-Builder/2.0',
            Accept: 'application/vnd.github+json',
          },
        });
        if (userResp.ok) {
          const userJson = (await userResp.json()) as { login?: string; avatar_url?: string };
          login = userJson.login;
          avatarUrl = userJson.avatar_url;
        }
      } catch {
        // optional profile lookup
      }
      cachedEnvTokenProfile = { token: envToken, login, avatarUrl };
    }

    return {
      accessToken: envToken,
      login: cachedEnvTokenProfile.login,
      avatarUrl: cachedEnvTokenProfile.avatarUrl,
      source: 'env',
    };
  }

  app.get('/api/auth/status', async (req, res) => {
    const resolved = await resolveGitHubAuth(req);
    const configured = Boolean(
      process.env['GITHUB_TOKEN']?.trim() ||
        (process.env['GITHUB_CLIENT_ID']?.trim() && process.env['GITHUB_CLIENT_SECRET']?.trim())
    );
    res.json({
      configured,
      connected: Boolean(resolved),
      source: resolved?.source || null,
      callbackUrl: getRedirectUri('/auth/callback'),
      user: resolved ? { login: resolved.login || null, avatarUrl: resolved.avatarUrl || null } : null,
    });
  });

  app.post('/api/auth/token', async (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }

    const rawToken = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    if (!rawToken || rawToken.length > 300 || /\s/.test(rawToken)) {
      res.status(400).json({
        error: 'Please paste a valid GitHub Personal Access Token (ghp_... or github_pat_...).',
      });
      return;
    }

    try {
      const userResp = await fetch('https://api.github.com/user', {
        headers: {
          Authorization: `Bearer ${rawToken}`,
          'User-Agent': 'JKSportTV-Builder/2.0',
          Accept: 'application/vnd.github+json',
        },
      });
      if (!userResp.ok) {
        res.status(400).json({
          error:
            'GitHub rejected this token (invalid or expired). Generate a Classic token with "repo" and "workflow" ticked.',
        });
        return;
      }

      const scopesHeader = userResp.headers.get('x-oauth-scopes');
      const userJson = (await userResp.json()) as { login?: string; avatar_url?: string };
      const login = userJson.login;
      const avatarUrl = userJson.avatar_url;

      if (scopesHeader !== null) {
        const scopes = scopesHeader
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean);
        if (scopes.length > 0 || rawToken.startsWith('ghp_')) {
          const hasRepo = scopes.includes('repo');
          const hasWorkflow = scopes.includes('workflow');
          if (!hasRepo || !hasWorkflow) {
            const missing = [!hasRepo ? 'repo' : null, !hasWorkflow ? 'workflow' : null]
              .filter(Boolean)
              .join(' + ');
            res.status(400).json({
              error: `Token is missing "${missing}" permission. Use "Create Classic GitHub Token" with both "repo" and "workflow" ticked.`,
            });
            return;
          }
        }
      } else if (rawToken.startsWith('github_pat_')) {
        const targetValidated = validateRepoSlug(
          typeof req.body?.repo === 'string'
            ? req.body.repo
            : login
              ? `${login}/JK-Sport-TV`
              : undefined
        );
        if (targetValidated) {
          const repoCheck = await fetch(
            `https://api.github.com/repos/${targetValidated.fullName}`,
            {
              headers: {
                Authorization: `Bearer ${rawToken}`,
                'User-Agent': 'JKSportTV-Builder/2.0',
                Accept: 'application/vnd.github+json',
              },
            }
          );
          if (repoCheck.ok) {
            const repoJson = (await repoCheck.json()) as {
              permissions?: { push?: boolean };
            };
            if (repoJson.permissions && repoJson.permissions.push === false) {
              res.status(400).json({
                error: `Fine-Grained token is read-only for ${targetValidated.fullName}. Click "Create Classic GitHub Token" (starts with ghp_) so "repo" + "workflow" write access works automatically.`,
              });
              return;
            }
          }
        }
      }

      const sessionId = crypto.randomBytes(32).toString('hex');
      const sealedCookie = saveSessionEntry(sessionId, rawToken, login, avatarUrl);
      res.clearCookie(SKIP_ENV_COOKIE, AUTH_COOKIE_OPTIONS);
      res.cookie(SESSION_COOKIE_NAME, sealedCookie, {
        ...AUTH_COOKIE_OPTIONS,
        maxAge: 30 * 24 * 60 * 60 * 1000,
      });

      res.json({
        connected: true,
        user: { login: login || null, avatarUrl: avatarUrl || null },
      });
    } catch {
      res.status(500).json({ error: 'Unable to verify GitHub token right now.' });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    deleteSessionEntry(sid);
    res.clearCookie(SESSION_COOKIE_NAME, AUTH_COOKIE_OPTIONS);
    if (process.env['GITHUB_TOKEN']?.trim()) {
      res.cookie(SKIP_ENV_COOKIE, '1', {
        ...AUTH_COOKIE_OPTIONS,
        maxAge: 30 * 24 * 60 * 60 * 1000,
      });
    }
    res.json({ ok: true });
  });

  // GitHub Device Flow (zero redirect_uri required; keeps device_code & token strictly server-side)
  app.post('/api/auth/device/start', async (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const clientId = process.env['GITHUB_CLIENT_ID']?.trim();
    if (!clientId) {
      res.status(400).json({
        error: 'GITHUB_CLIENT_ID is not configured in AI Studio Secrets.',
        missingConfig: true,
      });
      return;
    }

    try {
      const ghRes = await fetch('https://github.com/login/device/code', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          client_id: clientId,
          scope: 'repo workflow read:user',
        }),
      });
      const data = (await ghRes.json()) as {
        device_code?: string;
        user_code?: string;
        verification_uri?: string;
        expires_in?: number;
        interval?: number;
        error?: string;
        error_description?: string;
      };
      if (!ghRes.ok || !data.device_code || !data.user_code) {
        const rawErr = (data.error_description || data.error || '').trim();
        const isNotFound = ghRes.status === 404 || rawErr.toLowerCase() === 'not found';
        res.status(400).json({
          error: isNotFound
            ? 'Enable Device Flow disabled/unsaved on GitHub OAuth App. Open github.com/settings/developers -> tick "Enable Device Flow" -> click "Update application" (or use clean Callback URL + Popup Login).'
            : rawErr ||
              'Device Flow failed. Ensure "Enable Device Flow" is checked in GitHub OAuth App.',
          deviceFlowDisabled: isNotFound,
        });
        return;
      }

      const flowId = saveDeviceFlow(
        data.device_code,
        data.interval || 5,
        data.expires_in || 900
      );
      res.cookie(DEVICE_COOKIE_NAME, flowId, {
        ...AUTH_COOKIE_OPTIONS,
        maxAge: 15 * 60 * 1000,
      });
      res.json({
        userCode: data.user_code,
        verificationUri: data.verification_uri || 'https://github.com/login/device',
        expiresIn: data.expires_in || 900,
        intervalSec: Math.max(5, data.interval || 5),
      });
    } catch {
      res.status(500).json({ error: 'Unable to start GitHub Device Flow.' });
    }
  });

  app.post('/api/auth/device/poll', async (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const flowId = req.cookies?.[DEVICE_COOKIE_NAME] as string | undefined;
    const flow = getDeviceFlow(flowId);
    if (!flow) {
      res.status(400).json({ status: 'expired', error: 'Code expired. Generate a new code.' });
      return;
    }

    const clientId = process.env['GITHUB_CLIENT_ID']?.trim() || '';
    try {
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          client_id: clientId,
          device_code: flow.deviceCode,
          grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
        }),
      });
      const data = (await tokenRes.json()) as {
        access_token?: string;
        error?: string;
        error_description?: string;
        interval?: number;
      };

      if (data.access_token) {
        deleteDeviceFlow(flowId);
        res.clearCookie(DEVICE_COOKIE_NAME, AUTH_COOKIE_OPTIONS);

        let login: string | undefined;
        let avatarUrl: string | undefined;
        try {
          const userResp = await fetch('https://api.github.com/user', {
            headers: {
              Authorization: `Bearer ${data.access_token}`,
              'User-Agent': 'JKSportTV-Builder/2.0',
              Accept: 'application/vnd.github+json',
            },
          });
          if (userResp.ok) {
            const userJson = (await userResp.json()) as { login?: string; avatar_url?: string };
            login = userJson.login;
            avatarUrl = userJson.avatar_url;
          }
        } catch {
          // optional profile metadata
        }

        const sessionId = crypto.randomBytes(32).toString('hex');
        const sealedCookie = saveSessionEntry(sessionId, data.access_token, login, avatarUrl);
        res.cookie(SESSION_COOKIE_NAME, sealedCookie, {
          ...AUTH_COOKIE_OPTIONS,
          maxAge: 30 * 24 * 60 * 60 * 1000,
        });
        res.json({
          status: 'connected',
          user: { login: login || null, avatarUrl: avatarUrl || null },
        });
        return;
      }

      if (data.error === 'authorization_pending' || data.error === 'slow_down') {
        const nextInterval = Math.max(
          5,
          data.interval || (data.error === 'slow_down' ? flow.intervalSec + 5 : flow.intervalSec)
        );
        res.json({ status: 'pending', intervalSec: nextInterval });
        return;
      }

      deleteDeviceFlow(flowId);
      res.clearCookie(DEVICE_COOKIE_NAME, AUTH_COOKIE_OPTIONS);
      res.status(400).json({
        status: 'error',
        error: data.error_description || data.error || 'GitHub authorization was denied or expired.',
      });
    } catch {
      res.status(500).json({ status: 'error', error: 'Temporary error polling GitHub.' });
    }
  });

  // Downloadable pure Native Kotlin Android Studio Project ZIP
  const sendKotlinZip = (_req: express.Request, res: express.Response) => {
    try {
      const entries = collectKotlinProjectEntries(__dirname);
      const zipBuffer = createZipBuffer(entries);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="JK-Sport-TV-Kotlin-Android.zip"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(zipBuffer);
    } catch {
      res.status(500).json({ error: 'Failed to create Kotlin project ZIP' });
    }
  };

  app.get('/api/apk-kit.zip', sendKotlinZip);
  app.get('/api/kotlin-apk-kit.zip', sendKotlinZip);

  // In-app 1-click atomic push + APK build trigger (authenticated + Origin checked)
  app.post('/api/github/one-click-push-build', async (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const auth = await resolveGitHubAuth(req);
    if (!auth) {
      res.status(401).json({ error: 'Connect GitHub first before pushing.' });
      return;
    }

    const validated = validateRepoSlug(
      typeof req.body?.repo === 'string' ? req.body.repo : undefined
    );
    if (!validated) {
      res.status(400).json({ error: 'Invalid GitHub repository format (expected owner/repo).' });
      return;
    }

    try {
      const result = await pushProjectAndStartApkBuild({
        token: auth.accessToken,
        owner: validated.owner,
        repo: validated.repo,
        rootDir: __dirname,
        commitMessage:
          typeof req.body?.commitMessage === 'string' && req.body.commitMessage.trim()
            ? req.body.commitMessage.trim().slice(0, 120)
            : undefined,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'GitHub push and APK build trigger failed.',
      });
    }
  });

  app.post('/api/github/trigger-build', async (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const auth = await resolveGitHubAuth(req);
    if (!auth) {
      res.status(401).json({ error: 'Connect GitHub first to trigger APK build.' });
      return;
    }
    const validated = validateRepoSlug(
      typeof req.body?.repo === 'string' ? req.body.repo : undefined
    );
    if (!validated) {
      res.status(400).json({ error: 'Invalid GitHub repository format.' });
      return;
    }

    try {
      const result = await triggerWorkflowRebuild({
        token: auth.accessToken,
        owner: validated.owner,
        repo: validated.repo,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to trigger APK build.',
      });
    }
  });

  // Live GitHub Release & APK build status check (works for public repos & authenticated private repos)
  app.get('/api/github-release-status', async (req, res) => {
    const validated = validateRepoSlug(
      typeof req.query['repo'] === 'string' ? req.query['repo'] : undefined
    );
    if (!validated) {
      res.status(400).json({ error: 'Invalid GitHub repository format (expected owner/repo)' });
      return;
    }

    const auth = await resolveGitHubAuth(req);

    try {
      const status = await fetchGitHubReleaseStatus({
        owner: validated.owner,
        repo: validated.repo,
        token: auth?.accessToken,
      });
      res.json(status);
    } catch {
      res.status(500).json({ error: 'Unable to check GitHub repository status' });
    }
  });

  // Direct in-app APK download stream proxy (zero redirect to github.com web UI)
  app.get('/api/github/download-apk', async (req, res) => {
    const validated = validateRepoSlug(
      typeof req.query['repo'] === 'string' ? req.query['repo'] : undefined
    );
    if (!validated) {
      res.status(400).json({ error: 'Invalid GitHub repository format' });
      return;
    }

    const auth = await resolveGitHubAuth(req);
    const source = req.query['source'] === 'repo' ? 'repo' : 'release';
    const rawAssetId = typeof req.query['assetId'] === 'string' ? req.query['assetId'] : '';
    const rawName = typeof req.query['filename'] === 'string' ? req.query['filename'] : '';
    const safeFileName =
      /^[A-Za-z0-9_.-]{3,80}\.apk$/.test(rawName) ? rawName : 'JK-Sport-TV-latest.apk';

    let targetUrl: URL | null = null;
    const headers: Record<string, string> = {
      'User-Agent': 'JKSportTV-Builder/2.0',
    };
    if (auth?.accessToken) {
      headers['Authorization'] = `Bearer ${auth.accessToken}`;
    }

    if (source === 'release' && /^\d{1,15}$/.test(rawAssetId)) {
      targetUrl = isAllowedGitHubDownloadUrl(
        `https://api.github.com/repos/${validated.fullName}/releases/assets/${rawAssetId}`
      );
      headers['Accept'] = 'application/octet-stream';
    } else {
      targetUrl = isAllowedGitHubDownloadUrl(
        `https://raw.githubusercontent.com/${validated.fullName}/HEAD/apk/JK-Sport-TV-latest.apk`
      );
    }

    if (!targetUrl) {
      res.status(400).json({ error: 'Invalid APK download target' });
      return;
    }

    try {
      let current = targetUrl;
      let upstream: Response | null = null;
      for (let hop = 0; hop < 4; hop++) {
        const useAuth =
          current.hostname === 'api.github.com' || current.hostname === 'raw.githubusercontent.com';
        const attempt = await fetch(current.toString(), {
          headers: useAuth
            ? headers
            : { 'User-Agent': 'JKSportTV-Builder/2.0', Accept: 'application/octet-stream' },
          redirect: 'manual',
        });
        if (attempt.status >= 300 && attempt.status < 400) {
          const loc = attempt.headers.get('location');
          if (!loc) break;
          const next = isAllowedGitHubDownloadUrl(new URL(loc, current).toString());
          if (!next) {
            res.status(403).json({ error: 'Disallowed download redirect' });
            return;
          }
          current = next;
          continue;
        }
        upstream = attempt;
        break;
      }

      if (!upstream || !upstream.ok) {
        res.status(upstream?.status || 404).json({ error: 'Signed APK not published yet.' });
        return;
      }

      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
      res.setHeader('Cache-Control', 'no-store');
      if (upstream.body) {
        const nodeStream = Readable.fromWeb(
          upstream.body as unknown as import('stream/web').ReadableStream
        );
        nodeStream.on('error', () => {
          if (!res.headersSent) res.status(500).end();
          else res.end();
        });
        nodeStream.pipe(res);
      } else {
        const buf = Buffer.from(await upstream.arrayBuffer());
        res.send(buf);
      }
    } catch {
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to stream signed APK' });
      }
    }
  });

  // 1. All 17 sports with live & total counts
  app.get('/api/sports', async (req, res) => {
    const force = req.query.refresh === '1';
    const cacheKey = 'sports_summary_all17';
    if (!force) {
      const cached = getCached<unknown>(cacheKey);
      if (cached) {
        res.json(cached);
        return;
      }
    }

    const results = await Promise.allSettled(
      SPORTS_CONFIG.map(async (sport) => {
        try {
          const matches = await fetchSportMatches(sport.id, force);
          const liveCount = matches.filter((m) => m.status === 'live').length;
          return {
            ...sport,
            totalCount: matches.length,
            liveCount,
          };
        } catch {
          return {
            ...sport,
            totalCount: 0,
            liveCount: 0,
          };
        }
      })
    );

    const categories = results.map((r, idx) =>
      r.status === 'fulfilled'
        ? r.value
        : { ...SPORTS_CONFIG[idx], totalCount: 0, liveCount: 0 }
    );

    const payload = { categories, updatedAt: new Date().toISOString() };
    setCached(cacheKey, payload, 45 * 1000);
    res.json(payload);
  });

  // 2. Matches for a specific sport, or multi-sport comma-separated (?sports=tennis,cricket), or 'all'
  app.get('/api/matches/:sportId', async (req, res) => {
    const sportId = String(req.params.sportId || '').toLowerCase();
    const force = req.query.refresh === '1';

    if (sportId === 'all' || sportId === 'selected') {
      const rawSports = typeof req.query.sports === 'string' ? req.query.sports : '';
      const requested = rawSports
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter((s) => SPORT_IDS.has(s));

      const targetSports =
        requested.length > 0 ? requested : SPORTS_CONFIG.slice(0, 8).map((s) => s.id);

      const cacheKey = `matches_multi_${targetSports.slice().sort().join('_')}`;
      if (!force) {
        const cached = getCached<{ items: NormalizedMatch[]; updatedAt: string }>(cacheKey);
        if (cached) {
          res.json(cached);
          return;
        }
      }

      try {
        const settled = await Promise.allSettled(
          targetSports.map((id) => fetchSportMatches(id, force))
        );
        const mergedMap = new Map<string, NormalizedMatch>();
        for (const r of settled) {
          if (r.status !== 'fulfilled') continue;
          for (const item of r.value) {
            if (!mergedMap.has(item.id)) {
              mergedMap.set(item.id, item);
            }
          }
        }
        const allItems = Array.from(mergedMap.values()).sort((a, b) => {
          if (a.status === 'live' && b.status !== 'live') return -1;
          if (a.status !== 'live' && b.status === 'live') return 1;
          return a.startIso.localeCompare(b.startIso);
        });
        const payload = { items: allItems, updatedAt: new Date().toISOString() };
        setCached(cacheKey, payload, 45 * 1000);
        res.json(payload);
        return;
      } catch {
        res.status(502).json({ error: 'Failed to load live sports feed' });
        return;
      }
    }

    if (!SPORT_IDS.has(sportId)) {
      res.status(400).json({ error: 'Unsupported sport category' });
      return;
    }

    try {
      const items = await fetchSportMatches(sportId, force);
      res.json({ items, updatedAt: new Date().toISOString() });
    } catch {
      res.status(502).json({ error: 'Unable to fetch matches from upstream provider' });
    }
  });

  // 3. Match detail & stream resolver
  app.get('/api/match/:id', async (req, res) => {
    const rawId = String(req.params.id || '');
    if (!/^\d{1,12}$/.test(rawId)) {
      res.status(400).json({ error: 'Invalid match ID' });
      return;
    }

    try {
      interface UpstreamMatchDetail {
        item?: {
          id: number;
          name?: string;
          start?: string;
          end?: string;
          status?: string;
          match_status?: string;
          description?: string;
          location?: string;
          time_sec?: number;
          home?: { pk_id?: number; name?: string };
          away?: { pk_id?: number; name?: string };
          score?: Array<Record<string, unknown>>;
          ls?: string[];
          sp?: Array<{ type?: number; url?: string }>;
        };
      }

      const data = await fetchJsonWithTimeout<UpstreamMatchDetail>(
        `https://api.onsport365.live/v5/matches/view?lang=en&id=${encodeURIComponent(rawId)}`
      );

      if (!data.item) {
        res.status(404).json({ error: 'Match stream not found' });
        return;
      }

      const item = data.item;
      const rawStreams = Array.isArray(item.ls) ? item.ls : [];
      const servers = rawStreams
        .filter((u) => typeof u === 'string' && isSafeHttpUrl(u))
        .map((url, idx) => {
          const isHls = /\.m3u8(\?|$)/i.test(url);
          const canProxy = isHls && Boolean(isAllowedHlsUrl(url));
          return {
            id: `srv-${idx + 1}`,
            label: `Server ${idx + 1}`,
            quality: idx === 0 ? 'HD' : 'Backup',
            isHls,
            playbackUrl: canProxy ? `/api/hls?url=${encodeURIComponent(url)}` : url,
          };
        });

      const homeId = item.home?.pk_id ? String(item.home.pk_id) : '';
      const awayId = item.away?.pk_id ? String(item.away.pk_id) : '';
      const {
        homeScore,
        awayScore,
        setsHome,
        setsAway,
        gameHome,
        gameAway,
        servingTeam,
        periods,
      } = extractMatchScore({
        id: item.id,
        home: item.home,
        away: item.away,
        score: item.score,
      });

      const trackerUrl =
        Array.isArray(item.sp) && item.sp[0]?.url && isSafeHttpUrl(item.sp[0].url)
          ? item.sp[0].url
          : null;

      res.json({
        id: String(item.id),
        title: `${item.home?.name || 'Home'} vs ${item.away?.name || 'Away'}`,
        homeName: item.home?.name || 'Home',
        awayName: item.away?.name || 'Away',
        homeLogo: homeId ? `https://cdn2.ovbstdn.com/onexbet/pk${encodeURIComponent(homeId)}.png` : '',
        awayLogo: awayId ? `https://cdn2.ovbstdn.com/onexbet/pk${encodeURIComponent(awayId)}.png` : '',
        homeScore,
        awayScore,
        setsHome,
        setsAway,
        gameHome,
        gameAway,
        servingTeam,
        periods,
        status: normalizeMatchStatus(item.status),
        matchStatus: typeof item.match_status === 'string' ? item.match_status : '',
        venue: typeof item.location === 'string' ? item.location : '',
        description: typeof item.description === 'string' ? item.description : '',
        clockLabel:
          item.status === 'live' && item.time_sec && item.time_sec > 0
            ? `${Math.floor(item.time_sec / 60)}'`
            : item.status === 'live'
              ? 'LIVE'
              : '',
        trackerUrl,
        servers,
      });
    } catch {
      res.status(502).json({ error: 'Unable to resolve match stream servers' });
    }
  });

  // 4. Featured livelive24 events across all categories (filtered client-side by selected sports)
  app.get('/api/featured', async (req, res) => {
    const force = req.query.refresh === '1';
    const cacheKey = 'featured_events_all';
    if (!force) {
      const cached = getCached<unknown>(cacheKey);
      if (cached) {
        res.json(cached);
        return;
      }
    }

    interface RawFeaturedItem {
      name?: string;
      channel_name?: string;
      category?: string;
      playing?: string;
      date?: string;
      time?: string;
      match_id?: string;
      streams?: Array<{ name?: string; url?: string; quality?: string }>;
      sources?: Array<{ channelName?: string; source?: string; url?: string; category?: string }>;
      url?: string;
    }

    const settled = await Promise.allSettled(
      LIVELIVE_CATEGORY_FILES.map(async (entry) => {
        const list = await fetchJsonWithTimeout<RawFeaturedItem[]>(
          `https://livelive24.com/api/${entry.file}`
        );
        if (!Array.isArray(list)) return [];
        return list.map((ev, idx) => {
          const title = ev.name || ev.channel_name || 'Live Event';
          const textHint = `${title} ${ev.playing || ''} ${ev.category || ''}`.toLowerCase();
          let resolvedSportId = entry.sportId;
          if (entry.sportId === 'featured') {
            if (/\b(cricket|ipl|bbl|psl|t20|odi|test)\b/.test(textHint)) resolvedSportId = 'cricket';
            else if (/\b(tennis|atp|wta|wimbledon)\b/.test(textHint)) resolvedSportId = 'tennis';
            else if (/\b(darts|pdc)\b/.test(textHint)) resolvedSportId = 'darts';
            else if (/\b(boxing|ufc|mma|wwe)\b/.test(textHint)) resolvedSportId = 'boxing';
            else if (/\b(soccer|football|premier|uefa|liga|fc)\b/.test(textHint)) resolvedSportId = 'football';
          }

          const rawStreams = Array.isArray(ev.streams)
            ? ev.streams.map((s, sIdx) => ({
                id: `f-${idx}-${sIdx}`,
                label: s.name || `Server ${sIdx + 1}`,
                quality: s.quality || 'HD',
                url: s.url || '',
              }))
            : Array.isArray(ev.sources)
              ? ev.sources.map((s, sIdx) => ({
                  id: `f-${idx}-${sIdx}`,
                  label: s.channelName || s.source || `Server ${sIdx + 1}`,
                  quality: s.category || 'HD',
                  url: s.url || '',
                }))
              : ev.url
                ? [{ id: `f-${idx}-0`, label: 'Main Feed', quality: 'HD', url: ev.url }]
                : [];

          const validServers = rawStreams
            .filter((s) => s.url && isSafeHttpUrl(s.url))
            .map((s) => {
              const isHls = /\.m3u8(\?|$)/i.test(s.url);
              const canProxy = isHls && Boolean(isAllowedHlsUrl(s.url));
              return {
                id: s.id,
                label: s.label,
                quality: s.quality,
                isHls,
                playbackUrl: canProxy ? `/api/hls?url=${encodeURIComponent(s.url)}` : s.url,
              };
            });

          return {
            id: `${entry.file}-${idx}-${ev.match_id || 'ev'}`,
            title,
            sportId: resolvedSportId,
            category: entry.category,
            subtitle: ev.playing || ev.date || ev.time || 'Live Broadcast',
            timeLabel: ev.time || ev.date || 'Live',
            servers: validServers,
          };
        });
      })
    );

    const items = settled
      .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
      .filter((item) => item.servers.length > 0 && !/^teste$/i.test(item.title.trim()));

    const payload = { items, updatedAt: new Date().toISOString() };
    setCached(cacheKey, payload, 90 * 1000);
    res.json(payload);
  });

  // 5. Global Sports & Live TV channels (single-flight + retry + stale/disk fallback)
  const TV_CACHE_KEY = 'sports_tv_channels_all';
  const TV_DISK_CACHE_FILE = path.join(os.tmpdir(), 'jksport-tv-cache.json');
  type TvChannelsPayload = {
    channels: Array<{
      id: string;
      name: string;
      image: string;
      country: string;
      category: string;
      isHls: boolean;
      playbackUrl: string;
    }>;
    updatedAt: string;
  };
  let tvInFlightPromise: Promise<TvChannelsPayload> | null = null;

  function readDiskTvCache(): TvChannelsPayload | null {
    try {
      if (!fs.existsSync(TV_DISK_CACHE_FILE)) return null;
      const parsed = JSON.parse(fs.readFileSync(TV_DISK_CACHE_FILE, 'utf8')) as TvChannelsPayload;
      if (parsed && Array.isArray(parsed.channels) && parsed.channels.length > 0) {
        return parsed;
      }
    } catch {
      // ignore corrupt temp cache
    }
    return null;
  }

  async function fetchNormalizedTvPayload(): Promise<TvChannelsPayload> {
    interface RawTvChannel {
      channel_name?: string;
      name?: string;
      image?: string;
      url?: string;
      country?: string;
      category?: string;
    }

    let raw: RawTvChannel[] | null = null;
    let lastErr: unknown = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetchJsonWithTimeout<RawTvChannel[]>(
          'https://livelive24.com/tv.json',
          attempt === 0 ? 10000 : 15000
        );
        if (Array.isArray(res) && res.length > 0) {
          raw = res;
          break;
        }
      } catch (err) {
        lastErr = err;
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 450));
        }
      }
    }

    if (!raw) {
      throw lastErr instanceof Error ? lastErr : new Error('Upstream TV JSON unavailable');
    }

    const channels = raw
      .filter((ch) => ch.url && isSafeHttpUrl(ch.url))
      .map((ch, idx) => {
        const name = ch.channel_name || ch.name || `Channel ${idx + 1}`;
        let playerUrl = ch.url || '';
        try {
          const parsed = new URL(playerUrl);
          if (
            parsed.hostname.endsWith('livelive24.com') &&
            parsed.pathname.includes('live24tv.html')
          ) {
            const id = (parsed.searchParams.get('id') || 'SPT1').replace(/[/\\.?&=]/g, '');
            playerUrl = `https://wideiptv.top/player/${encodeURIComponent(id || 'SPT1')}`;
          }
        } catch {
          // keep validated URL
        }

        const isHls = /\.m3u8(\?|$)/i.test(playerUrl);
        const isSportsPriority =
          (ch.category || '').toLowerCase() === 'sports' ||
          /\b(tennis|cricket|willow|sky|star|ten|ptv|eurosport|bein|espn)\b/i.test(name);
        return {
          id: `tv-${idx}`,
          name,
          image: ch.image && isSafeHttpUrl(ch.image) ? ch.image : '',
          country: ch.country || 'International',
          category: ch.category || 'Sports',
          isHls,
          isSportsPriority,
          playbackUrl:
            isHls && isAllowedHlsUrl(playerUrl)
              ? `/api/hls?url=${encodeURIComponent(playerUrl)}`
              : playerUrl,
        };
      })
      .sort((a, b) => Number(b.isSportsPriority) - Number(a.isSportsPriority))
      .map(({ isSportsPriority: _omit, ...rest }) => rest);

    const payload: TvChannelsPayload = { channels, updatedAt: new Date().toISOString() };
    setCached(TV_CACHE_KEY, payload, 5 * 60 * 1000);
    try {
      fs.writeFileSync(TV_DISK_CACHE_FILE, JSON.stringify(payload), { mode: 0o600 });
    } catch {
      // ignore temp write failure
    }
    return payload;
  }

  async function loadTvPayload(force = false): Promise<TvChannelsPayload> {
    if (!force) {
      const cached = getCached<TvChannelsPayload>(TV_CACHE_KEY);
      if (cached && cached.channels.length > 0) return cached;
    }

    if (!tvInFlightPromise) {
      tvInFlightPromise = fetchNormalizedTvPayload().finally(() => {
        tvInFlightPromise = null;
      });
    }

    try {
      return await tvInFlightPromise;
    } catch {
      const stale = getStaleCached<TvChannelsPayload>(TV_CACHE_KEY) || readDiskTvCache();
      if (stale && stale.channels.length > 0) {
        setCached(TV_CACHE_KEY, stale, 60 * 1000);
        return stale;
      }
      throw new Error('Unable to fetch Live TV channels');
    }
  }

  app.get('/api/tv', async (req, res) => {
    const force = req.query.refresh === '1';
    try {
      const payload = await loadTvPayload(force);
      res.json(payload);
    } catch {
      res.status(502).json({ error: 'Unable to fetch Live TV channels' });
    }
  });

  // 6. Safe SSRF-guarded HLS manifest & segment proxy
  app.get('/api/hls', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    let currentUrl = isAllowedHlsUrl(rawUrl);
    if (!currentUrl) {
      res.status(400).json({ error: 'Invalid or disallowed stream URL' });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      let upstreamRes: Response | null = null;
      for (let hops = 0; hops < 3; hops++) {
        const attempt = await fetch(currentUrl.toString(), {
          headers: {
            'User-Agent': UPSTREAM_HEADERS['User-Agent'],
            Referer: 'https://livelive24.com/',
            Origin: 'https://livelive24.com',
          },
          redirect: 'manual',
          signal: controller.signal,
        });

        if (attempt.status >= 300 && attempt.status < 400) {
          const location = attempt.headers.get('location');
          if (!location) break;
          const nextUrl = isAllowedHlsUrl(new URL(location, currentUrl).toString());
          if (!nextUrl) {
            res.status(403).json({ error: 'Disallowed redirect target' });
            return;
          }
          currentUrl = nextUrl;
          continue;
        }

        upstreamRes = attempt;
        break;
      }

      if (!upstreamRes || !upstreamRes.ok) {
        res.status(upstreamRes?.status || 502).json({ error: 'Stream unavailable' });
        return;
      }

      const contentType = upstreamRes.headers.get('content-type') || '';
      const isPlaylist =
        currentUrl.pathname.endsWith('.m3u8') ||
        contentType.includes('mpegurl') ||
        contentType.includes('x-mpegurl');

      res.setHeader('Cache-Control', 'no-store');

      if (isPlaylist) {
        const text = await upstreamRes.text();
        const rewritten = rewriteM3u8Content(text, currentUrl);
        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
        res.send(rewritten);
        return;
      }

      res.setHeader('Content-Type', contentType || 'video/mp2t');
      if (upstreamRes.body) {
        const nodeStream = Readable.fromWeb(
          upstreamRes.body as unknown as import('stream/web').ReadableStream
        );
        nodeStream.on('error', () => {
          if (!res.headersSent) res.status(502).end();
          else res.end();
        });
        nodeStream.pipe(res);
      } else {
        const buf = Buffer.from(await upstreamRes.arrayBuffer());
        res.send(buf);
      }
    } catch {
      if (!res.headersSent) {
        res.status(502).json({ error: 'Stream proxy error' });
      }
    } finally {
      clearTimeout(timer);
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`JK Sport TV server running on http://0.0.0.0:${PORT}`);
    setTimeout(() => {
      void loadTvPayload(false).catch(() => {});
    }, 1500);
  });
}

startServer();
