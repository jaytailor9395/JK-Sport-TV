import {
  Bell,
  BellRing,
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Flame,
  LayoutGrid,
  Play,
  Radio,
  Sparkles,
  Tv,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { FeaturedEvent, MatchItem, ScheduleFilter, SportSummary, TvChannel } from '../types';
import { matchesFavoriteQuery } from '../utils/sportHelpers';
import { SportIcon } from './SportIcon';
import { TeamBadge } from './TeamBadge';

interface HotstarHomeProps {
  visibleSports: SportSummary[];
  selectedSport: string;
  onSelectSport: (id: string) => void;
  scheduleFilter: ScheduleFilter;
  onSelectSchedule: (f: ScheduleFilter) => void;
  totalLiveVisible: number;
  matches: MatchItem[];
  filteredMatches: MatchItem[];
  liveMatchesList: MatchItem[];
  suggestedMatches: Array<{ match: MatchItem; reason: string }>;
  featuredEvents: FeaturedEvent[];
  tvChannels: TvChannel[];
  savedIds: Set<string>;
  reminderIds: Set<string>;
  favoriteNames: string[];
  multiViewActiveCount: number;
  loadingMatches: boolean;
  matchesError: string | null;
  onOpenMatch: (m: MatchItem) => void;
  onOpenFeatured: (ev: FeaturedEvent) => void;
  onOpenTvChannel: (ch: TvChannel) => void;
  onGoToTvTab: () => void;
  onToggleSave: (m: MatchItem) => void;
  onToggleReminder: (m: MatchItem) => void;
  onOpenMultiViewOrganizer: () => void;
  onRetry: () => void;
  multiViewWallSlot?: React.ReactNode;
  tournamentScheduleSlot: React.ReactNode;
  tournamentCount: number;
  heroAutoSlide?: boolean;
}

export const HotstarHome: React.FC<HotstarHomeProps> = ({
  visibleSports,
  selectedSport,
  onSelectSport,
  scheduleFilter,
  onSelectSchedule,
  totalLiveVisible,
  matches,
  filteredMatches,
  liveMatchesList,
  suggestedMatches,
  featuredEvents,
  tvChannels,
  savedIds,
  reminderIds,
  favoriteNames,
  multiViewActiveCount,
  loadingMatches,
  matchesError,
  onOpenMatch,
  onOpenFeatured,
  onOpenTvChannel,
  onGoToTvTab,
  onToggleSave,
  onToggleReminder,
  onOpenMultiViewOrganizer,
  onRetry,
  multiViewWallSlot,
  tournamentScheduleSlot,
  tournamentCount,
  heroAutoSlide = true,
}) => {
  const [heroIdx, setHeroIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [showAllTournaments, setShowAllTournaments] = useState(false);
  const swipeStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const [dragOffsetX, setDragOffsetX] = useState(0);

  // Build Hero Slides from Top Live / Big Matches
  const heroSlides = useMemo(() => {
    const picked: MatchItem[] = [];
    const seen = new Set<string>();
    for (const s of suggestedMatches) {
      if (!seen.has(s.match.id) && picked.length < 5) {
        seen.add(s.match.id);
        picked.push(s.match);
      }
    }
    for (const m of liveMatchesList) {
      if (!seen.has(m.id) && picked.length < 5) {
        seen.add(m.id);
        picked.push(m);
      }
    }
    for (const m of filteredMatches) {
      if (!seen.has(m.id) && picked.length < 5) {
        seen.add(m.id);
        picked.push(m);
      }
    }
    return picked;
  }, [suggestedMatches, liveMatchesList, filteredMatches]);

  const safeHeroIdx = heroSlides.length > 0 ? heroIdx % heroSlides.length : 0;
  const currentHero = heroSlides[safeHeroIdx] || null;

  // Upcoming matches rail
  const upcomingMatches = useMemo(
    () =>
      filteredMatches
        .filter((m) => m.status === 'upcoming')
        .slice(0, 14),
    [filteredMatches]
  );

  // Top Sports TV quick strip (first 12 crisp channels)
  const topTvRail = useMemo(() => tvChannels.slice(0, 12), [tvChannels]);

  const scheduleCycleLabel: Record<ScheduleFilter, string> = {
    all: 'All Dates',
    live: 'Live Only',
    today: 'Today',
    tomorrow: 'Tomorrow',
  };

  const cycleSchedule = () => {
    const order: ScheduleFilter[] = ['all', 'live', 'today', 'tomorrow'];
    const next = order[(order.indexOf(scheduleFilter) + 1) % order.length];
    onSelectSchedule(next);
  };

  useEffect(() => {
    if (!heroAutoSlide || heroPaused || heroSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setHeroIdx((i) => (i + 1) % heroSlides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [heroAutoSlide, heroPaused, heroSlides.length]);

  const handleHeroTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    setHeroPaused(true);
    swipeStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      time: Date.now(),
    };
  };

  const handleHeroTouchMove = (e: React.TouchEvent) => {
    const start = swipeStartRef.current;
    if (!start || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - start.x;
    const dy = e.touches[0].clientY - start.y;
    if (Math.abs(dx) > Math.abs(dy) * 1.15 && Math.abs(dx) > 8) {
      setDragOffsetX(Math.max(-90, Math.min(90, dx * 0.45)));
    }
  };

  const handleHeroTouchEnd = (e: React.TouchEvent) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    setDragOffsetX(0);
    window.setTimeout(() => setHeroPaused(false), 1200);
    if (!start || heroSlides.length <= 1 || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) * 1.1) {
      if (dx < 0) {
        setHeroIdx((i) => (i + 1) % heroSlides.length);
      } else {
        setHeroIdx((i) => (i - 1 + heroSlides.length) % heroSlides.length);
      }
    }
  };

  const handleHeroPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    swipeStartRef.current = { x: e.clientX, y: e.clientY, time: Date.now() };
  };

  const handleHeroPointerUp = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || heroSlides.length <= 1) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) {
        setHeroIdx((i) => (i + 1) % heroSlides.length);
      } else {
        setHeroIdx((i) => (i - 1 + heroSlides.length) % heroSlides.length);
      }
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Sleek Single-Line Sport & Quick Control Bar */}
      <div className="flex items-center justify-between gap-2.5">
        <div
          className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 flex-1 min-w-0"
          role="tablist"
          aria-label="Sports categories"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedSport === 'all'}
            onClick={() => onSelectSport('all')}
            className={`min-h-[38px] px-3.5 rounded-full text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-transform active:scale-95 ${
              selectedSport === 'all'
                ? 'apk-btn-emerald-3d text-slate-950'
                : 'apk-btn-3d text-slate-700 dark:text-slate-200'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>All</span>
            {totalLiveVisible > 0 && (
              <span className="font-mono text-[11px] opacity-85">{totalLiveVisible}</span>
            )}
          </button>

          {visibleSports.map((sport) => {
            const active = selectedSport === sport.id;
            return (
              <button
                key={sport.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectSport(sport.id)}
                className={`min-h-[38px] px-3.5 rounded-full text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-transform active:scale-95 ${
                  active
                    ? 'apk-btn-emerald-3d text-slate-950'
                    : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                }`}
              >
                <SportIcon sportId={sport.id} className="w-3.5 h-3.5" />
                <span>{sport.label}</span>
                {sport.liveCount > 0 && (
                  <span className="font-mono text-[11px] opacity-85">{sport.liveCount}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={cycleSchedule}
            title="Switch schedule filter"
            className="apk-btn-3d min-h-[38px] px-3 rounded-full text-[11px] font-bold text-slate-700 dark:text-cyan-300 whitespace-nowrap cursor-pointer"
          >
            {scheduleCycleLabel[scheduleFilter]}
          </button>
          <button
            type="button"
            onClick={onOpenMultiViewOrganizer}
            title="Multi-View Wall"
            className={`min-h-[38px] px-3 rounded-full text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              multiViewActiveCount > 0
                ? 'apk-btn-emerald-3d text-slate-950'
                : 'apk-btn-3d text-slate-700 dark:text-slate-200'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {multiViewActiveCount > 0 ? `Multi (${multiViewActiveCount})` : 'Multi-View'}
            </span>
          </button>
        </div>
      </div>

      {/* Optional Multi-View Wall (Only when user enables it) */}
      {multiViewWallSlot}

      {/* Error State */}
      {matchesError && matches.length === 0 && (
        <div className="apk-card-3d rounded-3xl p-8 text-center flex flex-col items-center gap-3">
          <p className="text-sm text-rose-500 font-semibold">{matchesError}</p>
          <button
            type="button"
            onClick={onRetry}
            className="apk-btn-emerald-3d min-h-[44px] px-6 rounded-xl text-slate-950 text-sm font-bold cursor-pointer"
          >
            Retry Feed
          </button>
        </div>
      )}

      {/* Loading Skeleton Hero */}
      {loadingMatches && matches.length === 0 && !currentHero && (
        <div className="rounded-3xl apk-card-3d h-64 sm:h-72 animate-pulse p-6 flex flex-col justify-end gap-3">
          <div className="h-4 w-36 bg-white/10 rounded-full" />
          <div className="h-8 w-3/4 bg-white/10 rounded-xl" />
          <div className="h-11 w-40 bg-cyan-500/20 rounded-xl" />
        </div>
      )}

      {/* 2. JioHotstar-Style Full-Bleed Swipeable Hero Spotlight Banner */}
      {currentHero && (
        <section
          aria-label="Featured Spotlight"
          onTouchStart={handleHeroTouchStart}
          onTouchMove={handleHeroTouchMove}
          onTouchEnd={handleHeroTouchEnd}
          onPointerDown={handleHeroPointerDown}
          onPointerUp={handleHeroPointerUp}
          onMouseEnter={() => setHeroPaused(true)}
          onMouseLeave={() => setHeroPaused(false)}
          style={{ touchAction: 'pan-y' }}
          className="relative select-none"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={currentHero.id}
              initial={{ opacity: 0.4, scale: 0.99 }}
              animate={{ opacity: 1, scale: 1, x: dragOffsetX }}
              exit={{ opacity: 0.4 }}
              transition={{ duration: 0.2 }}
              className="relative overflow-hidden rounded-3xl border border-cyan-400/20 bg-gradient-to-br from-[#0F1B35] via-[#091224] to-[#060913] p-5 sm:p-7 shadow-[0_24px_48px_-16px_rgba(0,0,0,0.85)]"
            >
              {/* Cinematic 4-Color Ambient Banner Backdrop */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 -left-16 w-72 h-72 rounded-full opacity-30 blur-3xl bg-[#00C2FF]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-24 -right-12 w-72 h-72 rounded-full opacity-25 blur-3xl bg-[#FF2438]"
              />

              <div className="relative z-10 flex flex-col gap-5">
                {/* Top Hero Metadata */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {currentHero.status === 'live' ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF2438]/20 border border-[#FF2438]/40 px-2.5 py-0.5 text-[11px] font-mono font-bold text-[#FF4D5E]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#FF2438] animate-pulse" />
                        LIVE{currentHero.clockLabel && currentHero.clockLabel !== 'LIVE' ? ` · ${currentHero.clockLabel}` : ''}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 px-2.5 py-0.5 text-[11px] font-mono font-bold text-cyan-300">
                        {currentHero.clockLabel || 'FEATURED'}
                      </span>
                    )}
                    <span className="text-xs font-semibold text-slate-300 truncate">
                      {currentHero.sportLabel} · {currentHero.tournament}
                    </span>
                  </div>

                  {heroSlides.length > 1 && (
                    <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setHeroIdx((i) => (i - 1 + heroSlides.length) % heroSlides.length)}
                        aria-label="Previous hero match"
                        className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setHeroIdx((i) => (i + 1) % heroSlides.length)}
                        aria-label="Next hero match"
                        className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Matchup VS Hero Showcase */}
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6 py-2">
                  <div className="flex flex-col items-center sm:items-start gap-2 min-w-0">
                    <TeamBadge name={currentHero.homeName} logoUrl={currentHero.homeLogo} size="lg" />
                    <div className="text-sm sm:text-lg font-extrabold text-white text-center sm:text-left line-clamp-2 leading-tight">
                      {currentHero.homeName}
                    </div>
                  </div>

                  <div className="flex flex-col items-center justify-center px-3">
                    <div className="font-mono tabular-nums text-2xl sm:text-4xl font-black tracking-tight text-white">
                      {currentHero.sportId === 'tennis' && (currentHero.gameHome || currentHero.gameAway)
                        ? `${currentHero.gameHome || '0'} : ${currentHero.gameAway || '0'}`
                        : `${currentHero.homeScore} : ${currentHero.awayScore}`}
                    </div>
                    {currentHero.periods.length > 0 && (
                      <div className="mt-1 font-mono tabular-nums text-[11px] text-cyan-300 font-semibold">
                        {currentHero.periods.map((p) => `${p.home}-${p.away}`).join('  ')}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col items-center sm:items-end gap-2 min-w-0">
                    <TeamBadge name={currentHero.awayName} logoUrl={currentHero.awayLogo} size="lg" />
                    <div className="text-sm sm:text-lg font-extrabold text-white text-center sm:text-right line-clamp-2 leading-tight">
                      {currentHero.awayName}
                    </div>
                  </div>
                </div>

                {/* Hero Action Bar + Pager Dots */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2.5 flex-1 sm:flex-initial">
                    <button
                      type="button"
                      onClick={() => onOpenMatch(currentHero)}
                      className="apk-btn-emerald-3d min-h-[46px] px-6 rounded-xl text-slate-950 text-sm font-extrabold flex items-center justify-center gap-2 flex-1 sm:flex-initial cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Watch Now</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleSave(currentHero)}
                      aria-label={savedIds.has(currentHero.id) ? 'Remove from Watchlist' : 'Add to Watchlist'}
                      className={`min-h-[46px] min-w-[46px] rounded-xl flex items-center justify-center cursor-pointer border ${
                        savedIds.has(currentHero.id)
                          ? 'bg-cyan-400/20 border-cyan-400/50 text-cyan-300'
                          : 'bg-white/10 border-white/15 text-white hover:bg-white/15'
                      }`}
                    >
                      <Bookmark className={`w-4 h-4 ${savedIds.has(currentHero.id) ? 'fill-current' : ''}`} />
                    </button>

                    {currentHero.status !== 'live' && (
                      <button
                        type="button"
                        onClick={() => onToggleReminder(currentHero)}
                        aria-label="Toggle match reminder"
                        className={`min-h-[46px] min-w-[46px] rounded-xl flex items-center justify-center cursor-pointer border ${
                          reminderIds.has(currentHero.id)
                            ? 'bg-amber-400/20 border-amber-400/50 text-amber-300'
                            : 'bg-white/10 border-white/15 text-white hover:bg-white/15'
                        }`}
                      >
                        {reminderIds.has(currentHero.id) ? (
                          <BellRing className="w-4 h-4" />
                        ) : (
                          <Bell className="w-4 h-4" />
                        )}
                      </button>
                    )}
                  </div>

                  {heroSlides.length > 1 && (
                    <div className="flex items-center gap-1.5 mx-auto sm:mx-0">
                      {heroSlides.map((slide, idx) => (
                        <button
                          key={slide.id}
                          type="button"
                          onClick={() => setHeroIdx(idx)}
                          aria-label={`Slide ${idx + 1}`}
                          className={`h-1.5 rounded-full transition-all cursor-pointer ${
                            idx === safeHeroIdx ? 'w-6 bg-cyan-400' : 'w-1.5 bg-white/30'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </section>
      )}

      {/* 3. RAIL 1: Live Now (Hotstar Side-Scrolling Clean Cards) */}
      {liveMatchesList.length > 0 && scheduleFilter !== 'tomorrow' && (
        <section aria-label="Live Now" className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold tracking-wide text-slate-950 dark:text-white flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#FF2438] animate-pulse" />
              <span>Live Now</span>
            </h2>
            <span className="text-xs font-mono font-semibold text-sky-600 dark:text-cyan-400">
              {liveMatchesList.length} Streaming
            </span>
          </div>

          <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar snap-x py-1">
            {liveMatchesList.slice(0, 16).map((m) => {
              const saved = savedIds.has(m.id);
              return (
                <div
                  key={`live-rail-${m.id}`}
                  onClick={() => onOpenMatch(m)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenMatch(m);
                    }
                  }}
                  className="snap-start shrink-0 w-[246px] sm:w-[266px] apk-card-3d rounded-2xl p-3.5 flex flex-col justify-between gap-3 cursor-pointer hover:border-cyan-400/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-[#FF4D5E] uppercase">
                      <Radio className="w-3 h-3" />
                      <span>LIVE {m.clockLabel && m.clockLabel !== 'LIVE' ? `· ${m.clockLabel}` : ''}</span>
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleSave(m);
                      }}
                      aria-label="Save match"
                      className={`p-1 rounded-lg cursor-pointer ${
                        saved ? 'text-cyan-400' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${saved ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <TeamBadge name={m.homeName} logoUrl={m.homeLogo} size="sm" />
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {m.homeName}
                        </span>
                      </div>
                      <span className="font-mono font-extrabold text-sm text-cyan-600 dark:text-cyan-400 shrink-0">
                        {m.homeScore}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <TeamBadge name={m.awayName} logoUrl={m.awayLogo} size="sm" />
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {m.awayName}
                        </span>
                      </div>
                      <span className="font-mono font-extrabold text-sm text-cyan-600 dark:text-cyan-400 shrink-0">
                        {m.awayScore}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200 dark:border-white/[0.06] text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="truncate">{m.tournament}</span>
                    <span className="shrink-0 font-bold text-sky-600 dark:text-cyan-400 flex items-center gap-1">
                      <Play className="w-3 h-3 fill-current" /> Watch
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. RAIL 2: Top Sports TV Channels (Hotstar Channel Rail) */}
      {topTvRail.length > 0 && (
        <section aria-label="Top Sports TV" className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold tracking-wide text-slate-950 dark:text-white flex items-center gap-2">
              <Tv className="w-4 h-4 text-cyan-400" />
              <span>Top Sports TV</span>
            </h2>
            <button
              type="button"
              onClick={onGoToTvTab}
              className="text-xs font-bold text-sky-600 dark:text-cyan-400 hover:underline cursor-pointer"
            >
              See All ({tvChannels.length}) →
            </button>
          </div>

          <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar py-1">
            {topTvRail.map((ch) => (
              <button
                key={`tv-rail-${ch.id}`}
                type="button"
                onClick={() => onOpenTvChannel(ch)}
                className="shrink-0 w-[132px] apk-card-3d rounded-2xl p-3 flex flex-col items-center text-center gap-2 cursor-pointer hover:border-cyan-400/40 transition-colors"
              >
                <div className="w-14 h-14 rounded-2xl bg-[#060913]/90 border border-white/10 p-2 flex items-center justify-center overflow-hidden">
                  {ch.image ? (
                    <img
                      src={ch.image}
                      alt={ch.name}
                      loading="lazy"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <Tv className="w-6 h-6 text-cyan-400" />
                  )}
                </div>
                <div className="w-full min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {ch.name}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {ch.country || 'Sports TV'}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 5. RAIL 3: Top Picks & Featured Broadcasts */}
      {(suggestedMatches.length > 0 || featuredEvents.length > 0) && scheduleFilter !== 'tomorrow' && (
        <section aria-label="Top Picks For You" className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold tracking-wide text-slate-950 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Top Picks For You</span>
            </h2>
          </div>

          <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar py-1">
            {suggestedMatches.map(({ match: m, reason }) => {
              const isFav = matchesFavoriteQuery(m, favoriteNames);
              const badgeColor =
                isFav
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                  : m.status === 'live'
                    ? 'bg-[#FF2438]/15 text-[#E11D48] dark:text-[#FF4D5E] border-[#FF2438]/30'
                    : 'bg-cyan-500/15 text-sky-700 dark:text-cyan-300 border-cyan-500/30';

              return (
                <button
                  key={`pick-${m.id}`}
                  type="button"
                  onClick={() => onOpenMatch(m)}
                  className="shrink-0 w-[238px] apk-card-3d rounded-2xl p-3.5 text-left flex flex-col justify-between gap-2.5 cursor-pointer hover:border-cyan-400/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${badgeColor}`}>
                      {reason}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400 truncate">
                      {m.sportLabel}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                    {m.homeName} vs {m.awayName}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="truncate">{m.tournament}</span>
                    <span className="font-mono font-bold text-sky-600 dark:text-cyan-400 shrink-0">
                      {m.homeScore}:{m.awayScore}
                    </span>
                  </div>
                </button>
              );
            })}

            {featuredEvents.slice(0, 6).map((ev, i) => (
              <button
                key={`feat-${ev.id}-${i}`}
                type="button"
                onClick={() => onOpenFeatured(ev)}
                className="shrink-0 w-[228px] apk-card-3d rounded-2xl p-3.5 text-left flex flex-col justify-between gap-2.5 cursor-pointer hover:border-cyan-400/40 transition-colors"
              >
                <span className="self-start rounded-md bg-emerald-400/15 border border-emerald-400/30 text-emerald-300 px-2 py-0.5 text-[10px] font-bold uppercase">
                  Featured Feed
                </span>
                <div className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                  {ev.title}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {ev.category} · {ev.timeLabel}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 6. RAIL 4: Upcoming Schedule */}
      {upcomingMatches.length > 0 && (
        <section aria-label="Upcoming Matches" className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold tracking-wide text-slate-950 dark:text-white">
              Coming Up Next
            </h2>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {upcomingMatches.length} Scheduled
            </span>
          </div>

          <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar py-1">
            {upcomingMatches.map((m) => {
              const reminded = reminderIds.has(m.id);
              return (
                <div
                  key={`up-${m.id}`}
                  onClick={() => onOpenMatch(m)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenMatch(m);
                    }
                  }}
                  className="shrink-0 w-[236px] apk-card-3d rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-slate-200 dark:bg-white/10 px-2 py-0.5 text-[10px] font-mono font-bold text-sky-700 dark:text-cyan-300">
                      {m.clockLabel || 'SOON'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleReminder(m);
                      }}
                      aria-label="Remind me"
                      className={`p-1 rounded-lg cursor-pointer ${
                        reminded ? 'text-amber-400' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {reminded ? <BellRing className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2">
                    {m.homeName} vs {m.awayName}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {m.sportLabel} · {m.tournament}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 7. Optional Collapsible Full Tournament Directory (Cleanly Tucked Below) */}
      <div className="pt-1">
        <button
          type="button"
          onClick={() => setShowAllTournaments((v) => !v)}
          className="w-full apk-btn-3d min-h-[46px] px-4 rounded-2xl text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center justify-between cursor-pointer"
        >
          <span>
            Browse All Tournaments ({tournamentCount} leagues · {filteredMatches.length} matches)
          </span>
          {showAllTournaments ? (
            <ChevronUp className="w-4 h-4 text-cyan-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-cyan-400" />
          )}
        </button>

        {showAllTournaments && <div className="mt-4">{tournamentScheduleSlot}</div>}
      </div>
    </div>
  );
};
