import type { MatchItem } from '../types';

export function isSafeHttpUrl(raw: string): boolean {
  if (raw.startsWith('/api/hls?')) return true;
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
