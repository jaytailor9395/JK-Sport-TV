import type { MatchItem } from '../types';

export function isSafeHttpUrl(raw: string): boolean {
  if (raw.startsWith('/api/') && !raw.startsWith('//')) return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function splitCricketScore(raw: string): {
  runs: string;
  wickets: string | null;
  overs: string | null;
  crr: string | null;
} {
  const trimmed = raw.trim();
  const m = /^([^\s(]+)(?:\s*\(([^)]+)\))?/.exec(trimmed);
  if (!m) {
    return { runs: trimmed, wickets: null, overs: null, crr: null };
  }
  const scorePart = m[1] || trimmed;
  const oversPart = m[2] ? m[2].replace(/\s*ov$/i, '').trim() : null;

  let crr: string | null = null;
  const runMatch = /^(\d+)(?:\/(\d+))?$/.exec(scorePart);
  const runsNum = runMatch ? Number(runMatch[1]) : NaN;
  const wickets = runMatch?.[2] ?? null;

  if (oversPart && !Number.isNaN(runsNum) && runsNum >= 0) {
    const ovParts = oversPart.split('.');
    const wholeOvers = Number(ovParts[0]);
    const balls = ovParts[1] ? Number(ovParts[1]) : 0;
    const totalOvers = wholeOvers + (Number.isFinite(balls) ? balls / 6 : 0);
    if (totalOvers > 0.1) {
      crr = (runsNum / totalOvers).toFixed(2);
    }
  }

  return {
    runs: scorePart,
    wickets,
    overs: oversPart ? `${oversPart} ov` : null,
    crr,
  };
}

export function getPeriodLabel(sportId: string, periodNum: string): string {
  switch (sportId) {
    case 'tennis':
    case 'table_tennis':
    case 'volleyball':
    case 'darts':
      return `Set ${periodNum}`;
    case 'cricket':
      return `Inn ${periodNum}`;
    case 'basketball':
    case 'american_football':
    case 'australian_rules':
      return `Q${periodNum}`;
    case 'football':
    case 'handball':
    case 'rugby':
      return `H${periodNum}`;
    case 'hockey':
      return `P${periodNum}`;
    case 'baseball':
      return `Inn ${periodNum}`;
    case 'snooker':
    case 'billiards':
      return `Fr ${periodNum}`;
    case 'ufc':
    case 'boxing':
      return `Rd ${periodNum}`;
    default:
      return `P${periodNum}`;
  }
}

export function getSportActiveLabel(sportId: string): string {
  if (sportId === 'tennis' || sportId === 'table_tennis') return 'SRV';
  if (sportId === 'cricket') return 'BAT';
  if (sportId === 'baseball') return 'AB';
  return 'ON';
}

export function matchesFavoriteQuery(match: MatchItem, favorites: string[]): boolean {
  if (favorites.length === 0) return false;
  const hay = `${match.homeName} ${match.awayName} ${match.tournament}`.toLowerCase();
  return favorites.some((fav) => {
    const needle = fav.trim().toLowerCase();
    return needle.length >= 2 && hay.includes(needle);
  });
}

export async function shareMatchDetails(params: {
  title: string;
  subtitle?: string;
  scoreText?: string;
}): Promise<'shared' | 'copied' | 'failed'> {
  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
  const textParts = [
    `JK Sport TV: ${params.title}`,
    params.scoreText ? `Score: ${params.scoreText}` : '',
    params.subtitle || '',
    shareUrl,
  ].filter(Boolean);
  const fullText = textParts.join(' · ');

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: `JK Sport TV — ${params.title}`,
        text: fullText,
        url: shareUrl,
      });
      return 'shared';
    } catch {
      // User cancelled or WebView share restricted; fall back to clipboard
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(fullText);
      return 'copied';
    } catch {
      return 'failed';
    }
  }
  return 'failed';
}

export function updateMediaSession(params: {
  enabled: boolean;
  title: string;
  artist: string;
  onPlay?: () => void;
  onPause?: () => void;
  onStop?: () => void;
}): void {
  if (!params.enabled || typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
    return;
  }
  try {
    const ms = navigator.mediaSession;
    if (typeof MediaMetadata !== 'undefined') {
      ms.metadata = new MediaMetadata({
        title: params.title,
        artist: params.artist,
        album: 'JK Sport TV Live',
        artwork: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
      });
    }
    ms.setActionHandler('play', params.onPlay ?? null);
    ms.setActionHandler('pause', params.onPause ?? null);
    ms.setActionHandler('stop', params.onStop ?? null);
  } catch {
    // MediaSession unsupported in sandboxed context
  }
}

export function clearMediaSession(): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = null;
    navigator.mediaSession.setActionHandler('play', null);
    navigator.mediaSession.setActionHandler('pause', null);
    navigator.mediaSession.setActionHandler('stop', null);
  } catch {
    // ignore
  }
}

export interface SuggestedMatch {
  match: MatchItem;
  reason: string;
  priority: number;
}

const MAJOR_EVENT_RE =
  /\b(grand slam|atp|wta|wimbledon|us open|roland garros|australian open|ipl|icc|world cup|t20|odi|premier league|champions league|la liga|serie a|bundesliga|nba|ufc|main event|pdc)\b/i;

export function getSuggestedMatches(
  pool: MatchItem[],
  favorites: string[],
  savedIds: Set<string>,
  limit = 8
): SuggestedMatch[] {
  const now = Date.now();
  const seen = new Set<string>();
  const scored: SuggestedMatch[] = [];

  for (const m of pool) {
    if (seen.has(m.id) || m.status === 'ended') continue;
    seen.add(m.id);

    let priority = 0;
    let reason = 'Top Pick';

    const isFav = matchesFavoriteQuery(m, favorites);
    const isSaved = savedIds.has(m.id);
    const isMajor = MAJOR_EVENT_RE.test(`${m.tournament} ${m.title}`);

    const hNum = Number(m.homeScore);
    const aNum = Number(m.awayScore);
    const isClose =
      m.status === 'live' &&
      !Number.isNaN(hNum) &&
      !Number.isNaN(aNum) &&
      Math.abs(hNum - aNum) <= 1;

    const startMs = Date.parse(m.startIso);
    const minsUntil = Number.isNaN(startMs) ? 9999 : (startMs - now) / 60000;
    const isStartingSoon = m.status === 'upcoming' && minsUntil >= -10 && minsUntil <= 120;

    if (isFav) {
      priority += 120;
      reason = 'Favorite';
    } else if (isSaved) {
      priority += 95;
      reason = 'Saved Pick';
    } else if (isMajor && m.status === 'live') {
      priority += 90;
      reason = 'Big Live Match';
    } else if (isClose) {
      priority += 80;
      reason = 'Close Thriller';
    } else if (m.status === 'live') {
      priority += 65;
      reason = 'Live Now';
    } else if (isMajor) {
      priority += 50;
      reason = 'Top Event';
    } else if (isStartingSoon) {
      priority += 40;
      reason = 'Starting Soon';
    } else {
      priority += 10;
    }

    if (m.status === 'live') priority += 20;
    if (isMajor) priority += 15;
    if (isClose) priority += 10;

    scored.push({ match: m, reason, priority });
  }

  scored.sort((a, b) => b.priority - a.priority);
  return scored.slice(0, limit);
}

export function getSmartSearchSuggestions(
  pool: MatchItem[],
  favorites: string[],
  query: string,
  limit = 6
): string[] {
  const q = query.trim().toLowerCase();
  const candidates: string[] = [];
  const seen = new Set<string>();

  const push = (val: string) => {
    const clean = val.trim();
    const key = clean.toLowerCase();
    if (!clean || clean.length < 2 || seen.has(key)) return;
    if (q && !key.includes(q)) return;
    seen.add(key);
    candidates.push(clean);
  };

  for (const fav of favorites) push(fav);

  const liveFirst = [...pool].sort((a, b) =>
    a.status === b.status ? 0 : a.status === 'live' ? -1 : 1
  );

  for (const m of liveFirst) {
    if (candidates.length >= limit * 2) break;
    const tourShort = m.tournament.split('.')[0]?.trim() || m.tournament;
    if (tourShort.length <= 28) push(tourShort);
    if (m.homeName && m.homeName !== 'Home') push(m.homeName);
    if (m.awayName && m.awayName !== 'Away') push(m.awayName);
  }

  return candidates.slice(0, limit);
}
