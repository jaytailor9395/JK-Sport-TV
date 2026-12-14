import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { Readable } from 'stream';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import zlib from 'zlib';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const REQUEST_TIMEOUT_MS = 25000;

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

function collectApkKitEntries(rootDir: string): Array<{ name: string; data: Buffer }> {
  const allowedRootFiles = [
    'package.json',
    'tsconfig.json',
    'vite.config.ts',
    'capacitor.config.json',
    'index.html',
    'server.ts',
    'metadata.json',
    '.env.example',
    'APK_BUILD_GUIDE.md',
    'build-apk.sh',
    'build-apk.bat',
  ];
  const allowedDirs = ['src', 'public', '.github'];
  const entries: Array<{ name: string; data: Buffer }> = [];

  for (const rel of allowedRootFiles) {
    const abs = path.join(rootDir, rel);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      entries.push({ name: `JK-Sport-TV/${rel}`, data: fs.readFileSync(abs) });
    }
  }

  const walk = (dirRel: string) => {
    const absDir = path.join(rootDir, dirRel);
    if (!fs.existsSync(absDir)) return;
    for (const item of fs.readdirSync(absDir, { withFileTypes: true })) {
      if (item.name === 'node_modules' || item.name === 'dist' || item.name === '.git') continue;
      const itemRel = path.join(dirRel, item.name);
      const itemAbs = path.join(rootDir, itemRel);
      if (item.isDirectory()) {
        walk(itemRel);
      } else if (item.isFile()) {
        entries.push({ name: `JK-Sport-TV/${itemRel}`, data: fs.readFileSync(itemAbs) });
      }
    }
  };

  for (const dir of allowedDirs) {
    walk(dir);
  }
  return entries;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());

  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Downloadable APK Build Kit ZIP (complete source + Capacitor + GitHub Actions APK compiler + scripts)
  app.get('/api/apk-kit.zip', (_req, res) => {
    try {
      const entries = collectApkKitEntries(__dirname);
      const zipBuffer = createZipBuffer(entries);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="JK-Sport-TV-APK-Kit.zip"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(zipBuffer);
    } catch {
      res.status(500).json({ error: 'Failed to create APK kit ZIP' });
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

  // 5. Global Sports & Live TV channels
  app.get('/api/tv', async (req, res) => {
    const force = req.query.refresh === '1';
    const cacheKey = 'sports_tv_channels_all';
    if (!force) {
      const cached = getCached<unknown>(cacheKey);
      if (cached) {
        res.json(cached);
        return;
      }
    }

    try {
      interface RawTvChannel {
        channel_name?: string;
        name?: string;
        image?: string;
        url?: string;
        country?: string;
        category?: string;
      }

      const raw = await fetchJsonWithTimeout<RawTvChannel[]>('https://livelive24.com/tv.json');
      const channels = (Array.isArray(raw) ? raw : [])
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
              const id = (parsed.searchParams.get('id') || 'SPT1').replace(
                /[/\\.?&=]/g,
                ''
              );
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

      const payload = { channels, updatedAt: new Date().toISOString() };
      setCached(cacheKey, payload, 5 * 60 * 1000);
      res.json(payload);
    } catch (error) {
      const stale = getStaleCached<{ channels?: unknown[] }>(cacheKey);
      if (stale && Array.isArray(stale.channels) && stale.channels.length > 0) {
        res.setHeader('X-JK-TV-Cache', 'stale');
        res.json(stale);
        return;
      }
      console.error('[JK Sport TV] Live TV upstream request failed:', error);
      res.status(502).json({
        error: 'Live TV source is temporarily unavailable',
        retryable: true,
      });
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
  });
}

startServer();
