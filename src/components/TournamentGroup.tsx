import { ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import React, { useState } from 'react';
import type { MatchItem } from '../types';
import { MatchCard } from './MatchCard';
import { SportIcon } from './SportIcon';

interface TournamentGroupProps {
  tournament: string;
  sportId: string;
  sportLabel: string;
  matches: MatchItem[];
  savedIds: Set<string>;
  pinnedIds?: Set<string>;
  reminderIds?: Set<string>;
  remindersEnabled?: boolean;
  favoriteNames?: string[];
  slotNumberMap?: Map<string, number>;
  onToggleSave: (match: MatchItem) => void;
  onTogglePin?: (match: MatchItem) => void;
  onToggleReminder?: (match: MatchItem) => void;
  onWatch: (match: MatchItem) => void;
  defaultExpanded?: boolean;
}

export const TournamentGroup: React.FC<TournamentGroupProps> = ({
  tournament,
  sportId,
  sportLabel,
  matches,
  savedIds,
  pinnedIds,
  reminderIds,
  remindersEnabled = true,
  favoriteNames = [],
  slotNumberMap,
  onToggleSave,
  onTogglePin,
  onToggleReminder,
  onWatch,
  defaultExpanded = true,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const liveCount = matches.filter((m) => m.status === 'live').length;

  return (
    <motion.section
      layout="position"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
      className="apk-card-3d rounded-2xl overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        aria-expanded={expanded}
        className="w-full min-h-[50px] px-4 py-2.5 bg-slate-50/70 dark:bg-white/[0.02] border-b border-slate-200 dark:border-white/[0.07] flex items-center justify-between gap-3 text-left cursor-pointer active:opacity-85"
      >
        <div className="min-w-0 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl apk-btn-3d flex items-center justify-center shrink-0">
            <SportIcon
              sportId={sportId}
              className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
            />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
              {tournament}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {sportLabel} · <span className="font-mono tabular-nums">{matches.length}</span>{' '}
              {matches.length === 1 ? 'match' : 'matches'}
              {liveCount > 0 ? ` · ${liveCount} live` : ''}
            </p>
          </div>
        </div>

        <motion.div
          animate={{ rotate: expanded ? 180 : 0 }}
          transition={{ type: 'spring', stiffness: 460, damping: 28 }}
          className="shrink-0 text-slate-400"
        >
          <ChevronDown className="w-4 h-4" />
        </motion.div>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="divide-y divide-slate-100 dark:divide-white/[0.06]"
          >
            {matches.map((match) => (
              <MatchCard
                key={match.id}
                match={match}
                isSaved={savedIds.has(match.id)}
                isPinnedToGrid={pinnedIds?.has(match.id)}
                isReminded={reminderIds?.has(match.id)}
                remindersEnabled={remindersEnabled}
                favoriteNames={favoriteNames}
                slotNumber={slotNumberMap?.get(match.id)}
                onToggleSave={onToggleSave}
                onTogglePin={onTogglePin}
                onToggleReminder={onToggleReminder}
                onWatch={onWatch}
                compact
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
};
