import { Bell, BellRing, Bookmark, MonitorPlay, Play, Radio, Star } from 'lucide-react';
import React from 'react';
import type { MatchItem } from '../types';
import { getSportActiveLabel, splitCricketScore } from '../utils/sportHelpers';
import { TeamBadge } from './TeamBadge';

interface MatchCardProps {
  match: MatchItem;
  isSaved: boolean;
  isPinnedToGrid?: boolean;
  isReminded?: boolean;
  remindersEnabled?: boolean;
  favoriteNames?: string[];
  slotNumber?: number;
  onToggleSave: (match: MatchItem) => void;
  onTogglePin?: (match: MatchItem) => void;
  onToggleReminder?: (match: MatchItem) => void;
  onWatch: (match: MatchItem) => void;
  compact?: boolean;
}

const COMPETITOR_FLAGS: Record<string, string> = {
  'carlos alcaraz': '🇪🇸', 'jannik sinner': '🇮🇹', 'novak djokovic': '🇷🇸',
  'rafael nadal': '🇪🇸', 'roger federer': '🇨🇭', 'daniil medvedev': '🇷🇺',
  'alexander zverev': '🇩🇪', 'andrey rublev': '🇷🇺', 'taylor fritz': '🇺🇸',
  'coco gauff': '🇺🇸', 'aryna sabalenka': '🇧🇾', 'iga swiatek': '🇵🇱',
  'elena rybakina': '🇰🇿', 'naomi osaka': '🇯🇵', 'jessica pegula': '🇺🇸',
  'india': '🇮🇳', 'indian': '🇮🇳', 'australia': '🇦🇺', 'australian': '🇦🇺',
  'england': '🏴', 'pakistan': '🇵🇰', 'south africa': '🇿🇦', 'new zealand': '🇳🇿',
  'sri lanka': '🇱🇰', 'bangladesh': '🇧🇩', 'afghanistan': '🇦🇫',
  'west indies': '🏝️', 'ireland': '🇮🇪', 'usa': '🇺🇸', 'united states': '🇺🇸',
  'spain': '🇪🇸', 'italy': '🇮🇹', 'france': '🇫🇷', 'germany': '🇩🇪',
  'brazil': '🇧🇷', 'argentina': '🇦🇷', 'japan': '🇯🇵', 'china': '🇨🇳',
};
function getCompetitorFlag(name: string): string | null {
  const normalized = name.trim().toLowerCase().replace(/\s+/g, ' ');
  if (COMPETITOR_FLAGS[normalized]) return COMPETITOR_FLAGS[normalized];
  const match = Object.keys(COMPETITOR_FLAGS).find((key) => normalized.includes(key) || key.includes(normalized));
  return match ? COMPETITOR_FLAGS[match] : null;
}

function formatStartTime(iso: string): string {
  if (!iso) return 'Scheduled';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Scheduled';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export const MatchCard: React.FC<MatchCardProps> = ({
  match,
  isSaved,
  isPinnedToGrid = false,
  isReminded = false,
  remindersEnabled = true,
  favoriteNames = [],
  slotNumber,
  onToggleSave,
  onTogglePin,
  onToggleReminder,
  onWatch,
  compact = true,
}) => {
  const isLive = match.status === 'live';
  const isUpcoming = match.status === 'upcoming';
  const isTennis = match.sportId === 'tennis' || match.sportId === 'table_tennis';
  const isCricket = match.sportId === 'cricket';
  const hasTennisPoints = Boolean(match.gameHome || match.gameAway);
  const hasTennisSets = match.periods.length > 0;
  const hasScore = match.homeScore !== '–' || match.awayScore !== '–';
  const kickoff = formatStartTime(match.startIso);
  const activeTag = getSportActiveLabel(match.sportId);

  const homeCricket = isCricket ? splitCricketScore(match.homeScore) : null;
  const awayCricket = isCricket ? splitCricketScore(match.awayScore) : null;

  const isHomeFav = favoriteNames.some(
    (f) => f.trim().length >= 2 && match.homeName.toLowerCase().includes(f.trim().toLowerCase())
  );
  const isAwayFav = favoriteNames.some(
    (f) => f.trim().length >= 2 && match.awayName.toLowerCase().includes(f.trim().toLowerCase())
  );

  const swipeRef = React.useRef<{ x: number; y: number } | null>(null);
  const [swipeOffset, setSwipeOffset] = React.useState(0);

  const onPointerDown = (e: React.PointerEvent) => {
    if (!isLive || !onTogglePin) return;
    if ((e.target as HTMLElement).closest('button')) return;
    swipeRef.current = { x: e.clientX, y: e.clientY };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!swipeRef.current || !isLive || !onTogglePin) return;
    const dx = e.clientX - swipeRef.current.x;
    const dy = e.clientY - swipeRef.current.y;
    if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) {
      setSwipeOffset(Math.max(-72, Math.min(72, dx)));
    }
  };

  const onPointerUp = () => {
    if (!swipeRef.current) return;
    swipeRef.current = null;
    if (isLive && onTogglePin) {
      if (swipeOffset >= 52 && !isPinnedToGrid) {
        onTogglePin(match);
      } else if (swipeOffset <= -52 && isPinnedToGrid) {
        onTogglePin(match);
      }
    }
    setSwipeOffset(0);
  };

  return (
    <div
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        swipeRef.current = null;
        setSwipeOffset(0);
      }}
      style={swipeOffset ? { transform: `translateX(${swipeOffset}px)` } : undefined}
      className={`touch-pan-y flex items-center justify-between gap-2.5 transition-all ${
        compact
          ? 'jk-match-row group/match relative px-3.5 py-3 border-b border-slate-200/70 dark:border-white/[0.055] hover:bg-emerald-50/60 dark:hover:bg-emerald-400/[0.035] transition-colors'
          : 'apk-card-3d rounded-2xl border border-slate-200/70 dark:border-white/[0.08] p-4 shadow-[0_12px_32px_rgba(2,6,23,0.08)]'
      }`}
    >
      <button
        type="button"
        onClick={() => onWatch(match)}
        className="min-w-0 flex-1 text-left flex items-center gap-3 active:opacity-80 transition-opacity cursor-pointer"
      >
        <div className="w-12 shrink-0 flex flex-col items-start justify-center">
          {isLive ? (
            <span className="flex items-center gap-1 text-[11px] font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400">
              <Radio className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {match.clockLabel && match.clockLabel !== 'LIVE' ? match.clockLabel : 'LIVE'}
              </span>
            </span>
          ) : (
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {kickoff}
            </span>
          )}
          <span className="text-[10px] text-slate-400 dark:text-slate-500 truncate max-w-full mt-0.5">
            {match.sportLabel}
          </span>
        </div>

        <div className="min-w-0 flex-1 flex flex-col gap-1.5">
          {/* Home / Player 1 */}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex items-center gap-2 flex-1">
              <TeamBadge name={match.homeName} logoUrl={match.homeLogo} size="sm" />\n              {getCompetitorFlag(match.homeName) && <span className="shrink-0 text-base leading-none" aria-label="Competitor country">{getCompetitorFlag(match.homeName)}</span>}
              <span
                className={`text-sm font-semibold truncate ${
                  match.servingTeam === 'home'
                    ? 'text-slate-950 dark:text-white'
                    : 'text-slate-800 dark:text-slate-200'
                }`}
              >
                {match.homeName}
              </span>
              {isHomeFav && (
                <Star className="w-3 h-3 shrink-0 fill-amber-400 text-amber-400" aria-label="Favorite" />
              )}
              {match.servingTeam === 'home' && isLive && (
                <span className="shrink-0 text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {activeTag}
                </span>
              )}
            </div>

            {isTennis ? (
              <div className="shrink-0 flex items-center gap-2 font-mono tabular-nums text-xs">
                {hasTennisSets &&
                  match.periods.map((p, idx) => (
                    <span
                      key={idx}
                      className="w-3.5 text-center text-slate-600 dark:text-slate-300 font-semibold"
                    >
                      {p.home}
                    </span>
                  ))}
                {hasTennisPoints ? (
                  <span className="w-6 text-right font-bold text-emerald-600 dark:text-emerald-400">
                    {match.gameHome || '0'}
                  </span>
                ) : (
                  !hasTennisSets && (
                    <span className="text-slate-400 font-semibold">
                      {match.homeScore !== '–' ? match.homeScore : '–'}
                    </span>
                  )
                )}
              </div>
            ) : isCricket && homeCricket ? (
              <div className="shrink-0 flex items-baseline gap-1 font-mono tabular-nums">
                <span
                  className={`text-xs font-bold ${
                    isLive && hasScore
                      ? 'text-slate-950 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {hasScore ? homeCricket.runs : '–'}
                </span>
                {homeCricket.overs && (
                  <span className="text-[10px] text-slate-400">
                    {homeCricket.overs}
                    {homeCricket.crr ? ` · ${homeCricket.crr}` : ''}
                  </span>
                )}
              </div>
            ) : (
              <div className="shrink-0 flex items-center gap-1.5 font-mono tabular-nums">
                <span
                  className={`text-xs font-bold ${
                    isLive && hasScore
                      ? 'text-slate-950 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {hasScore ? match.homeScore : '–'}
                </span>
              </div>
            )}
          </div>

          {/* Away / Player 2 */}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex items-center gap-2 flex-1">
              <TeamBadge name={match.awayName} logoUrl={match.awayLogo} size="sm" />\n              {getCompetitorFlag(match.awayName) && <span className="shrink-0 text-base leading-none" aria-label="Competitor country">{getCompetitorFlag(match.awayName)}</span>}
              <span
                className={`text-sm font-semibold truncate ${
                  match.servingTeam === 'away'
                    ? 'text-slate-950 dark:text-white'
                    : 'text-slate-800 dark:text-slate-200'
                }`}
              >
                {match.awayName}
              </span>
              {isAwayFav && (
                <Star className="w-3 h-3 shrink-0 fill-amber-400 text-amber-400" aria-label="Favorite" />
              )}
              {match.servingTeam === 'away' && isLive && (
                <span className="shrink-0 text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {activeTag}
                </span>
              )}
            </div>

            {isTennis ? (
              <div className="shrink-0 flex items-center gap-2 font-mono tabular-nums text-xs">
                {hasTennisSets &&
                  match.periods.map((p, idx) => (
                    <span
                      key={idx}
                      className="w-3.5 text-center text-slate-600 dark:text-slate-300 font-semibold"
                    >
                      {p.away}
                    </span>
                  ))}
                {hasTennisPoints ? (
                  <span className="w-6 text-right font-bold text-emerald-600 dark:text-emerald-400">
                    {match.gameAway || '0'}
                  </span>
                ) : (
                  !hasTennisSets && (
                    <span className="text-slate-400 font-semibold">
                      {match.awayScore !== '–' ? match.awayScore : '–'}
                    </span>
                  )
                )}
              </div>
            ) : isCricket && awayCricket ? (
              <div className="shrink-0 flex items-baseline gap-1 font-mono tabular-nums">
                <span
                  className={`text-xs font-bold ${
                    isLive && hasScore
                      ? 'text-slate-950 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {hasScore ? awayCricket.runs : '–'}
                </span>
                {awayCricket.overs && (
                  <span className="text-[10px] text-slate-400">
                    {awayCricket.overs}
                    {awayCricket.crr ? ` · ${awayCricket.crr}` : ''}
                  </span>
                )}
              </div>
            ) : (
              <div className="shrink-0 flex items-center gap-1.5 font-mono tabular-nums">
                <span
                  className={`text-xs font-bold ${
                    isLive && hasScore
                      ? 'text-slate-950 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {hasScore ? match.awayScore : '–'}
                </span>
              </div>
            )}
          </div>
        </div>
      </button>

      <div className="shrink-0 flex items-center gap-1.5">
        {isLive && onTogglePin && (
          <button
            type="button"
            onClick={() => onTogglePin(match)}
            aria-label={isPinnedToGrid ? 'Remove from front stream grid' : 'Pin to front stream grid'}
            aria-pressed={isPinnedToGrid}
            title={isPinnedToGrid ? 'In Multi-View' : 'Pin to Multi-View'}
            className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl flex items-center justify-center gap-1 cursor-pointer ${
              isPinnedToGrid
                ? 'apk-btn-emerald-3d text-slate-950 font-bold'
                : 'apk-btn-3d text-slate-600 dark:text-slate-300'
            }`}
          >
            <MonitorPlay className="w-4 h-4" />
            {slotNumber !== undefined && (
              <span className="font-mono text-[11px] font-bold">#{slotNumber}</span>
            )}
          </button>
        )}

        {isUpcoming && remindersEnabled && onToggleReminder && (
          <button
            type="button"
            onClick={() => onToggleReminder(match)}
            aria-label={isReminded ? 'Cancel match reminder' : 'Remind before kickoff'}
            aria-pressed={isReminded}
            title={isReminded ? 'Reminder set' : 'Remind me 5 min before start'}
            className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center cursor-pointer ${
              isReminded
                ? 'apk-btn-emerald-3d text-slate-950'
                : 'apk-btn-3d text-slate-600 dark:text-slate-300'
            }`}
          >
            {isReminded ? <BellRing className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
          </button>
        )}

        <button
          type="button"
          onClick={() => onWatch(match)}
          aria-label={`Watch ${match.title}`}
          className={`min-h-[44px] min-w-[44px] px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer ${
            isLive
              ? 'apk-btn-emerald-3d text-slate-950'
              : 'apk-btn-3d text-slate-700 dark:text-slate-100'
          }`}
        >
          <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
          <span className="hidden sm:inline">{isLive ? 'Live' : 'Feed'}</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleSave(match)}
          aria-label={isSaved ? 'Remove saved match' : 'Save match'}
          aria-pressed={isSaved}
          className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center cursor-pointer ${
            isSaved
              ? 'apk-btn-emerald-3d text-slate-950'
              : 'apk-btn-3d text-slate-500 dark:text-slate-300'
          }`}
        >
          <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
        </button>
      </div>
    </div>
  );
};
