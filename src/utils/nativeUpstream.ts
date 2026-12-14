import { Capacitor, CapacitorHttp } from '@capacitor/core';
import type {
  FeaturedEvent,
  MatchDetailResponse,
  MatchItem,
  SportSummary,
  StreamServer,
  TvChannel,
} from '../types';

const SPORTS_CATALOG: Array<{ id: string; label: string; group: SportSummary['group'] }> = [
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

const LIVELIVE_FILES = [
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

function isSafeHttp(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function fetchJsonDirect<T>(url: string, timeoutMs = 25000): Promise<T> {
  if (Capacitor.isNativePlatform()) {
    const response = await CapacitorHttp.get({
      url,
      headers: { Accept: 'application/json, text/plain, */*' },
      connectTimeout: timeoutMs,
      readTimeout: timeoutMs,
      responseType: 'json',
    });
    if (response.status < 200 || response.status >= 300) {
      throw new Error(`HTTP ${response.status}`);
    }
    return (typeof response.data === 'string'
      ? JSON.parse(response.data)
      : response.data) as T;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json, text/plain, */*' },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

interface RawSportPlusMatch {
  id: number;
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

function normalizeStatus(status?: string): 'live' | 'upcoming' | 'ended' {
  const s = (status || '').toLowerCase();
  if (s === 'live' || s === 'inprogress' || s === 'in_progress') return 'live';
  if (s === 'ended' || s === 'finished' || s === 'closed') return 'ended';
  return 'upcoming';
}

function extractScore(match: RawSportPlusMatch) {
  const homeId = match.home?.pk_id ? String(match.home.pk_id) : '';
  const awayId = match.away?.pk_id ? String(match.away.pk_id) : '';
  let homeScore = '–';
  let awayScore = '–';
  let setsHome = '';
  let setsAway = '';
  let gameHome = '';
  let gameAway = '';
  let servingTeam: 'home' | 'away' | null = null;
  const periods: MatchItem['periods'] = [];

  if (Array.isArray(match.score) && match.score.length > 0) {
    for (const entry of match.score) {
      if (entry.serving !== undefined && entry.serving !== null && !servingTeam) {
        const srv = String(entry.serving);
        if (srv === homeId) servingTeam = 'home';
        else if (srv === awayId) servingTeam = 'away';
      }
      const pVal = entry.p !== undefined ? Number(entry.p) : periods.length;
      if (pVal === 0) {
        if (homeId && entry[homeId] != null) setsHome = String(entry[homeId]);
        if (awayId && entry[awayId] != null) setsAway = String(entry[awayId]);
        const ss = entry.ss as Record<string, unknown> | undefined;
        if (ss && typeof ss === 'object') {
          if (homeId && ss[homeId] != null) gameHome = String(ss[homeId]);
          if (awayId && ss[awayId] != null) gameAway = String(ss[awayId]);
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
    if (homeId && latest[homeId] != null) homeScore = String(latest[homeId]);
    if (awayId && latest[awayId] != null) awayScore = String(latest[awayId]);
  }

  return { homeScore, awayScore, setsHome, setsAway, gameHome, gameAway, servingTeam, periods };
}

export async function fetchDirectMatches(sportId: string): Promise<{ items: MatchItem[] }> {
  const sportLabel = SPORTS_CATALOG.find((s) => s.id === sportId)?.label || sportId;
  try {
    const data = await fetchJsonDirect<RawSportPlusResponse>(
      `https://api.sportplustv.live/v5/matches/index?sport_id=${encodeURIComponent(sportId)}&lang=en&offset=3600`
    );
    const tournaments = data.resolve?.mapTournaments || {};
    const items = (Array.isArray(data.items) ? data.items : []).map((m): MatchItem => {
      const homeName = m.home?.name || 'Home';
      const awayName = m.away?.name || 'Away';
      const homePkId = m.home?.pk_id;
      const awayPkId = m.away?.pk_id;
      const tournament =
        (m.tournament_id && tournaments[String(m.tournament_id)]?.name) || `${sportLabel} Match`;
      const score = extractScore(m);
      const status = normalizeStatus(m.status);
      let clockLabel = '';
      if (status === 'live') {
        if (sportId === 'tennis' && score.periods.length > 0) {
          clockLabel = `Set ${score.periods.length}`;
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
        tournament,
        title: `${homeName} vs ${awayName}`,
        homeName,
        awayName,
        homeLogo: homePkId ? `https://cdn2.ovbstdn.com/onexbet/pk${encodeURIComponent(String(homePkId))}.png` : '',
        awayLogo: awayPkId ? `https://cdn2.ovbstdn.com/onexbet/pk${encodeURIComponent(String(awayPkId))}.png` : '',
        homeScore: score.homeScore,
        awayScore: score.awayScore,
        setsHome: score.setsHome,
        setsAway: score.setsAway,
        gameHome: score.gameHome,
        gameAway: score.gameAway,
        servingTeam: score.servingTeam,
        status,
        startIso: m.start || new Date().toISOString(),
        clockLabel,
        periods: score.periods,
      };
    });
    const order = { live: 0, upcoming: 1, ended: 2 };
    items.sort((a, b) => {
      const diff = order[a.status] - order[b.status];
      return diff !== 0 ? diff : a.startIso.localeCompare(b.startIso);
    });
    return { items };
  } catch {
    return { items: [] };
  }
}

export async function fetchDirectSelectedMatches(sportIds: string[]): Promise<{ items: MatchItem[] }> {
  const settled = await Promise.allSettled(sportIds.map((id) => fetchDirectMatches(id)));
  const items = settled.flatMap((r) => (r.status === 'fulfilled' ? r.value.items : []));
  const order = { live: 0, upcoming: 1, ended: 2 };
  items.sort((a, b) => {
    const diff = order[a.status] - order[b.status];
    return diff !== 0 ? diff : a.startIso.localeCompare(b.startIso);
  });
  return { items };
}

export async function fetchDirectSports(): Promise<{ categories: SportSummary[] }> {
  const settled = await Promise.allSettled(
    SPORTS_CATALOG.map(async (s): Promise<SportSummary> => {
      const { items } = await fetchDirectMatches(s.id);
      return {
        id: s.id,
        label: s.label,
        group: s.group,
        totalCount: items.length,
        liveCount: items.filter((m) => m.status === 'live').length,
      };
    })
  );
  const categories = settled.map((r, idx) =>
    r.status === 'fulfilled'
      ? r.value
      : { ...SPORTS_CATALOG[idx], totalCount: 0, liveCount: 0 }
  );
  return { categories };
}

export async function fetchDirectMatchDetail(matchId: string): Promise<MatchDetailResponse> {
  interface UpstreamDetail {
    item?: {
      id: number;
      status?: string;
      match_status?: string;
      description?: string;
      location?: string;
      time_sec?: number;
      home?: { pk_id?: number; name?: string };
      away?: { pk_id?: number; name?: string };
      score?: Array<Record<string, unknown>>;
      ls?: string[];
      sp?: Array<{ url?: string }>;
    };
  }
  const data = await fetchJsonDirect<UpstreamDetail>(
    `https://api.onsport365.live/v5/matches/view?lang=en&id=${encodeURIComponent(matchId)}`
  );
  if (!data.item) throw new Error('Not found');
  const item = data.item;
  const servers: StreamServer[] = (Array.isArray(item.ls) ? item.ls : [])
    .filter((u) => typeof u === 'string' && isSafeHttp(u))
    .map((url, idx) => ({
      id: `srv-${idx + 1}`,
      label: `Server ${idx + 1}`,
      quality: idx === 0 ? 'HD' : 'Backup',
      isHls: /\.m3u8(\?|$)/i.test(url),
      playbackUrl: url,
    }));
  const homeId = item.home?.pk_id ? String(item.home.pk_id) : '';
  const awayId = item.away?.pk_id ? String(item.away.pk_id) : '';
  const score = extractScore({
    id: item.id,
    home: item.home,
    away: item.away,
    score: item.score,
  });
  return {
    id: String(item.id),
    title: `${item.home?.name || 'Home'} vs ${item.away?.name || 'Away'}`,
    homeName: item.home?.name || 'Home',
    awayName: item.away?.name || 'Away',
    homeLogo: homeId ? `https://cdn2.ovbstdn.com/onexbet/pk${encodeURIComponent(homeId)}.png` : '',
    awayLogo: awayId ? `https://cdn2.ovbstdn.com/onexbet/pk${encodeURIComponent(awayId)}.png` : '',
    homeScore: score.homeScore,
    awayScore: score.awayScore,
    setsHome: score.setsHome,
    setsAway: score.setsAway,
    gameHome: score.gameHome,
    gameAway: score.gameAway,
    servingTeam: score.servingTeam,
    periods: score.periods,
    status: normalizeStatus(item.status),
    matchStatus: typeof item.match_status === 'string' ? item.match_status : '',
    venue: typeof item.location === 'string' ? item.location : '',
    description: typeof item.description === 'string' ? item.description : '',
    clockLabel:
      item.status === 'live' && item.time_sec && item.time_sec > 0
        ? `${Math.floor(item.time_sec / 60)}'`
        : item.status === 'live'
          ? 'LIVE'
          : '',
    trackerUrl:
      Array.isArray(item.sp) && item.sp[0]?.url && isSafeHttp(item.sp[0].url)
        ? item.sp[0].url
        : null,
    servers,
  };
}

export async function fetchDirectFeatured(): Promise<{ items: FeaturedEvent[] }> {
  interface RawFeatured {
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
    LIVELIVE_FILES.map(async (entry) => {
      const list = await fetchJsonDirect<RawFeatured[]>(`https://livelive24.com/api/${entry.file}`);
      if (!Array.isArray(list)) return [];
      return list.map((ev, idx): FeaturedEvent => {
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
        const servers = rawStreams
          .filter((s) => s.url && isSafeHttp(s.url))
          .map((s) => ({
            id: s.id,
            label: s.label,
            quality: s.quality,
            isHls: /\.m3u8(\?|$)/i.test(s.url),
            playbackUrl: s.url,
          }));
        return {
          id: `${entry.file}-${idx}-${ev.match_id || 'ev'}`,
          title,
          sportId: resolvedSportId,
          category: entry.category,
          subtitle: ev.playing || ev.date || ev.time || 'Live Broadcast',
          timeLabel: ev.time || ev.date || 'Live',
          servers,
        };
      });
    })
  );
  const items = settled
    .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
    .filter((item) => item.servers.length > 0 && !/^teste$/i.test(item.title.trim()));
  return { items };
}

export async function fetchDirectTvChannels(): Promise<{ channels: TvChannel[] }> {
  interface RawTv {
    channel_name?: string;
    name?: string;
    image?: string;
    url?: string;
    country?: string;
    category?: string;
  }
  const raw = await fetchJsonDirect<RawTv[]>('https://livelive24.com/tv.json');
  const channels = (Array.isArray(raw) ? raw : [])
    .filter((ch) => ch.url && isSafeHttp(ch.url))
    .map((ch, idx): TvChannel & { isSportsPriority: boolean } => {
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
        // keep URL
      }
      const isSportsPriority =
        (ch.category || '').toLowerCase() === 'sports' ||
        /\b(tennis|cricket|willow|sky|star|ten|ptv|eurosport|bein|espn)\b/i.test(name);
      return {
        id: `tv-${idx}`,
        name,
        image: ch.image && isSafeHttp(ch.image) ? ch.image : '',
        country: ch.country || 'International',
        category: ch.category || 'Sports',
        isHls: /\.m3u8(\?|$)/i.test(playerUrl),
        playbackUrl: playerUrl,
        isSportsPriority,
      };
    })
    .sort((a, b) => Number(b.isSportsPriority) - Number(a.isSportsPriority))
    .map(({ isSportsPriority: _omit, ...rest }) => rest);
  return { channels };
}
