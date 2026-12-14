import { ChevronLeft, ChevronRight, Play, Radio } from 'lucide-react';
import { motion } from 'motion/react';
import React, { useRef } from 'react';
import type { MatchItem } from '../types';
import { TeamBadge } from './TeamBadge';

interface SpotlightCarouselProps {
  matches: MatchItem[];
  onWatch: (match: MatchItem) => void;
}

export const SpotlightCarousel: React.FC<SpotlightCarouselProps> = ({ matches, onWatch }) => {
  const trackRef = useRef<HTMLDivElement>(null);

  if (matches.length === 0) return null;

  const scrollByCard = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  return (
    <section aria-label="Live Spotlight" className="apk-stage-3d flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-bold tracking-wide text-slate-900 dark:text-white">
          Live Spotlight
        </h2>
        {matches.length > 1 && (
          <div className="hidden sm:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollByCard(-1)}
              aria-label="Previous spotlight match"
              className="apk-btn-3d min-h-[38px] min-w-[38px] rounded-xl text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard(1)}
              aria-label="Next spotlight match"
              className="apk-btn-3d min-h-[38px] min-w-[38px] rounded-xl text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      <div
        ref={trackRef}
        className="flex items-stretch gap-3.5 overflow-x-auto no-scrollbar snap-x snap-mandatory py-1"
      >
        {matches.map((match) => {
          const isTennis = match.sportId === 'tennis';
          const scoreLine =
            isTennis && (match.gameHome || match.gameAway)
              ? `${match.gameHome || '0'} : ${match.gameAway || '0'}`
              : `${match.homeScore} : ${match.awayScore}`;

          return (
            <motion.div
              key={match.id}
              whileHover={{ y: -4, rotateX: 2 }}
              whileTap={{ scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 420, damping: 26 }}
              className="snap-start shrink-0 w-[86vw] sm:w-[360px] rounded-2xl bg-gradient-to-br from-slate-900 via-[#111927] to-[#0A101B] border border-white/10 border-b-[4px] border-b-black/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_16px_32px_-12px_rgba(0,0,0,0.75)] p-4 text-white flex flex-col justify-between gap-4"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-300 truncate font-medium">
                  {match.tournament} · {match.sportLabel}
                </span>
                <span className="shrink-0 flex items-center gap-1 font-mono tabular-nums font-semibold text-rose-400">
                  <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    LIVE{match.clockLabel && match.clockLabel !== 'LIVE' ? ` ${match.clockLabel}` : ''}
                  </span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1 flex flex-col items-center text-center gap-1.5">
                  <TeamBadge name={match.homeName} logoUrl={match.homeLogo} size="lg" />
                  <span className="text-xs font-semibold text-slate-100 line-clamp-1">
                    {match.homeName}
                  </span>
                </div>

                <div className="shrink-0 flex flex-col items-center gap-1 px-2">
                  <span className="font-mono tabular-nums text-lg font-bold text-emerald-400">
                    {scoreLine}
                  </span>
                  {isTennis && match.periods.length > 0 && (
                    <span className="font-mono tabular-nums text-[11px] text-slate-400">
                      {match.periods.map((p) => `${p.home}-${p.away}`).join('  ')}
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1 flex flex-col items-center text-center gap-1.5">
                  <TeamBadge name={match.awayName} logoUrl={match.awayLogo} size="lg" />
                  <span className="text-xs font-semibold text-slate-100 line-clamp-1">
                    {match.awayName}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onWatch(match)}
                className="apk-btn-emerald-3d min-h-[44px] w-full rounded-xl text-slate-950 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Watch Spotlight</span>
              </button>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
};
