import { Radio } from 'lucide-react';
import React from 'react';
import type { MatchItem } from '../types';
import { getSportActiveLabel, splitCricketScore } from '../utils/sportHelpers';

interface StreamScoreHudProps {
  sportId: string;
  sportLabel: string;
  homeName: string;
  awayName: string;
  homeScore: string;
  awayScore: string;
  gameHome?: string;
  gameAway?: string;
  servingTeam?: 'home' | 'away' | null;
  clockLabel?: string;
  periods?: Array<{ period: string; home: string; away: string }>;
  compact?: boolean;
}

export const StreamScoreHud: React.FC<StreamScoreHudProps> = ({
  sportId,
  sportLabel,
  homeName,
  awayName,
  homeScore,
  awayScore,
  gameHome = '',
  gameAway = '',
  servingTeam = null,
  clockLabel = '',
  periods = [],
  compact = false,
}) => {
  const isTennisLike = sportId === 'tennis' || sportId === 'table_tennis';
  const isCricket = sportId === 'cricket';
  const hasTennisPoints = Boolean(gameHome || gameAway);
  const activeTag = getSportActiveLabel(sportId);

  const homeCricket = isCricket ? splitCricketScore(homeScore) : null;
  const awayCricket = isCricket ? splitCricketScore(awayScore) : null;
  const activeCrr =
    servingTeam === 'away'
      ? awayCricket?.crr || homeCricket?.crr
      : homeCricket?.crr || awayCricket?.crr;

  return (
    <div
      className={`pointer-events-none w-full bg-gradient-to-b from-black/90 via-black/65 to-transparent text-white ${
        compact ? 'px-2.5 pt-2 pb-4' : 'px-3.5 pt-3 pb-6'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 max-w-[360px] rounded-xl bg-black/75 backdrop-blur-md border border-white/15 px-2.5 py-1.5 flex flex-col gap-1">
          {/* Sport + Clock/Run-Rate header */}
          <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums text-slate-300 border-b border-white/10 pb-0.5">
            <span className="truncate font-sans font-semibold text-emerald-400">
              {sportLabel}
              {clockLabel && clockLabel !== 'LIVE' ? ` · ${clockLabel}` : ''}
              {isCricket && activeCrr ? ` · CRR ${activeCrr}` : ''}
            </span>
            <span className="flex items-center gap-1 text-rose-400 font-bold shrink-0">
              <Radio className="w-2.5 h-2.5" aria-hidden="true" />
              <span>LIVE</span>
            </span>
          </div>

          {/* Row 1: Home / Player 1 */}
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0 flex items-center gap-1.5 flex-1">
              <span
                aria-label={servingTeam === 'home' ? activeTag : undefined}
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  servingTeam === 'home' ? 'bg-emerald-400' : 'bg-transparent'
                }`}
              />
              <span
                className={`truncate ${
                  servingTeam === 'home' ? 'font-bold text-white' : 'font-medium text-slate-200'
                }`}
              >
                {homeName}
              </span>
              {servingTeam === 'home' && (
                <span className="shrink-0 text-[9px] font-mono font-bold text-emerald-400">
                  {activeTag}
                </span>
              )}
            </div>

            {isTennisLike ? (
              <div className="shrink-0 flex items-center gap-1.5 font-mono tabular-nums">
                {periods.map((p, i) => (
                  <span key={i} className="w-3 text-center text-[11px] text-slate-300">
                    {p.home}
                  </span>
                ))}
                <span className="min-w-[22px] text-right font-bold text-emerald-400 bg-white/10 rounded px-1">
                  {hasTennisPoints ? gameHome || '0' : homeScore}
                </span>
              </div>
            ) : isCricket && homeCricket ? (
              <div className="shrink-0 flex items-baseline gap-1 font-mono tabular-nums">
                <span className="font-bold text-white">{homeCricket.runs}</span>
                {homeCricket.overs && (
                  <span className="text-[10px] text-slate-300">({homeCricket.overs})</span>
                )}
              </div>
            ) : (
              <div className="shrink-0 flex items-center gap-1.5 font-mono tabular-nums">
                {periods.slice(-3).map((p, i) => (
                  <span key={i} className="text-[10px] text-slate-400">
                    {p.home}
                  </span>
                ))}
                <span className="min-w-[20px] text-right font-bold text-emerald-400 bg-white/10 rounded px-1">
                  {homeScore}
                </span>
              </div>
            )}
          </div>

          {/* Row 2: Away / Player 2 */}
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0 flex items-center gap-1.5 flex-1">
              <span
                aria-label={servingTeam === 'away' ? activeTag : undefined}
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  servingTeam === 'away' ? 'bg-emerald-400' : 'bg-transparent'
                }`}
              />
              <span
                className={`truncate ${
                  servingTeam === 'away' ? 'font-bold text-white' : 'font-medium text-slate-200'
                }`}
              >
                {awayName}
              </span>
              {servingTeam === 'away' && (
                <span className="shrink-0 text-[9px] font-mono font-bold text-emerald-400">
                  {activeTag}
                </span>
              )}
            </div>

            {isTennisLike ? (
              <div className="shrink-0 flex items-center gap-1.5 font-mono tabular-nums">
                {periods.map((p, i) => (
                  <span key={i} className="w-3 text-center text-[11px] text-slate-300">
                    {p.away}
                  </span>
                ))}
                <span className="min-w-[22px] text-right font-bold text-emerald-400 bg-white/10 rounded px-1">
                  {hasTennisPoints ? gameAway || '0' : awayScore}
                </span>
              </div>
            ) : isCricket && awayCricket ? (
              <div className="shrink-0 flex items-baseline gap-1 font-mono tabular-nums">
                <span className="font-bold text-white">{awayCricket.runs}</span>
                {awayCricket.overs && (
                  <span className="text-[10px] text-slate-300">({awayCricket.overs})</span>
                )}
              </div>
            ) : (
              <div className="shrink-0 flex items-center gap-1.5 font-mono tabular-nums">
                {periods.slice(-3).map((p, i) => (
                  <span key={i} className="text-[10px] text-slate-400">
                    {p.away}
                  </span>
                ))}
                <span className="min-w-[20px] text-right font-bold text-emerald-400 bg-white/10 rounded px-1">
                  {awayScore}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export type HudMatchInput = Pick<
  MatchItem,
  | 'sportId'
  | 'sportLabel'
  | 'homeName'
  | 'awayName'
  | 'homeScore'
  | 'awayScore'
  | 'gameHome'
  | 'gameAway'
  | 'servingTeam'
  | 'clockLabel'
  | 'periods'
>;
