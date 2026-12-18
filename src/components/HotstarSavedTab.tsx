import { BellRing, Bookmark, Flame, ListVideo, Play, Star, Trash2, X } from 'lucide-react';
import React from 'react';
import type { MatchItem, MatchReminder, OttChannel } from '../types';
import { MatchCard } from './MatchCard';
import { TeamBadge } from './TeamBadge';

interface HotstarSavedTabProps {
  savedMatches: MatchItem[];
  favoriteNames: string[];
  reminders: MatchReminder[];
  starredChannels: OttChannel[];
  pinnedIdSet: Set<string>;
  reminderIdSet: Set<string>;
  remindersEnabled: boolean;
  allMatches: MatchItem[];
  onClearSavedMatches: () => void;
  onToggleSaveMatch: (m: MatchItem) => void;
  onTogglePinMatch: (m: MatchItem) => void;
  onToggleReminder: (m: MatchItem) => void;
  onRemoveReminder: (matchId: string) => void;
  onToggleFavoriteName: (name: string) => void;
  onToggleFavoriteChannel: (ch: OttChannel) => void;
  onWatchMatch: (m: MatchItem) => void;
  onWatchChannel: (ch: OttChannel) => void;
  onBrowseMatches: () => void;
}

export const HotstarSavedTab: React.FC<HotstarSavedTabProps> = ({
  savedMatches,
  favoriteNames,
  reminders,
  starredChannels,
  pinnedIdSet,
  reminderIdSet,
  remindersEnabled,
  allMatches,
  onClearSavedMatches,
  onToggleSaveMatch,
  onTogglePinMatch,
  onToggleReminder,
  onRemoveReminder,
  onToggleFavoriteName,
  onToggleFavoriteChannel,
  onWatchMatch,
  onWatchChannel,
  onBrowseMatches,
}) => {
  return (
    <div className="flex flex-col gap-6">
      {/* 1. "My Space & Watchlist" Header Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-cyan-400/20 bg-gradient-to-br from-[#0F1B35] via-[#091224] to-[#060913] p-5 sm:p-6 shadow-[0_20px_44px_-16px_rgba(0,0,0,0.82)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-12 w-60 h-60 rounded-full opacity-25 blur-3xl bg-[#00C2FF]"
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 border border-cyan-400/30 px-2.5 py-0.5 text-[10px] font-mono font-bold text-cyan-300 uppercase tracking-wider">
              <Bookmark className="w-3 h-3" />
              <span>My Space &amp; Watchlist</span>
            </div>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Saved &amp; Following
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-300">
              Your pinned matches, favorite teams, starred playlist channels, and alerts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="rounded-xl bg-white/10 border border-white/10 px-3 py-1.5 text-xs font-mono font-bold text-cyan-300">
              {savedMatches.length} Matches
            </span>
            <span className="rounded-xl bg-white/10 border border-white/10 px-3 py-1.5 text-xs font-mono font-bold text-amber-300">
              {starredChannels.length} Channels
            </span>
            <span className="rounded-xl bg-white/10 border border-white/10 px-3 py-1.5 text-xs font-mono font-bold text-emerald-300">
              {reminders.length} Alerts
            </span>
            {savedMatches.length > 0 && (
              <button
                type="button"
                onClick={onClearSavedMatches}
                className="min-h-[36px] px-3 rounded-xl bg-rose-500/20 border border-rose-400/30 text-xs font-bold text-rose-300 flex items-center gap-1.5 cursor-pointer hover:bg-rose-500/30"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Saved</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 2. Favorite Teams & Players */}
      {favoriteNames.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white flex items-center gap-2">
            <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
            <span>Following Teams &amp; Players</span>
          </h2>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
            {favoriteNames.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => onToggleFavoriteName(name)}
                className="apk-card-3d shrink-0 min-h-[38px] px-3.5 rounded-full text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2 cursor-pointer"
              >
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>{name}</span>
                <X className="w-3.5 h-3.5 text-slate-400" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 3. Starred Playlist Channels Rail */}
      {starredChannels.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white flex items-center gap-2">
            <ListVideo className="w-4 h-4 text-cyan-400" />
            <span>Starred Playlist Channels ({starredChannels.length})</span>
          </h2>
          <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar py-1">
            {starredChannels.map((ch) => (
              <div
                key={`saved-pl-${ch.id}`}
                onClick={() => onWatchChannel(ch)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onWatchChannel(ch);
                  }
                }}
                className="shrink-0 w-[204px] apk-card-3d rounded-2xl p-3 flex items-center justify-between gap-2.5 cursor-pointer hover:border-cyan-400/40"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <TeamBadge name={ch.name} logoUrl={ch.logo} size="md" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{ch.name}</div>
                    <div className="text-[10px] text-sky-600 dark:text-cyan-400 font-semibold truncate">
                      ▶ {ch.group || 'Watch Channel'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavoriteChannel(ch);
                  }}
                  aria-label="Unstar channel"
                  className="p-1 text-amber-400 cursor-pointer shrink-0"
                >
                  <Star className="w-4 h-4 fill-current" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Active Match Reminders */}
      {reminders.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white flex items-center gap-2">
            <BellRing className="w-4 h-4 text-emerald-400" />
            <span>Active Reminders ({reminders.length})</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {reminders.map((rem) => {
              const linkedMatch = allMatches.find((x) => x.id === rem.matchId);
              return (
                <div
                  key={`saved-rem-${rem.matchId}`}
                  className="apk-card-3d rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                      {rem.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {rem.sportLabel} ·{' '}
                      {new Date(rem.startIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {linkedMatch && (
                      <button
                        type="button"
                        onClick={() => onWatchMatch(linkedMatch)}
                        className="apk-btn-emerald-3d min-h-[34px] px-3 rounded-xl text-[11px] font-bold text-slate-950 flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Open</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemoveReminder(rem.matchId)}
                      aria-label={`Remove reminder for ${rem.title}`}
                      className="apk-btn-3d min-h-[34px] min-w-[34px] rounded-xl text-rose-500 flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 5. Saved Matches List */}
      <section className="flex flex-col gap-3">
        <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white flex items-center gap-2">
          <Bookmark className="w-4 h-4 text-cyan-400" />
          <span>Saved Matches ({savedMatches.length})</span>
        </h2>

        {savedMatches.length === 0 ? (
          <div className="apk-card-3d rounded-3xl p-8 text-center flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-400">
              <Bookmark className="w-6 h-6" />
            </div>
            <p className="text-base font-bold text-slate-900 dark:text-white">
              Your Watchlist is empty
            </p>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md">
              Tap the Bookmark icon on any match or Star any playlist channel to access them in one tap here.
            </p>
            <button
              type="button"
              onClick={onBrowseMatches}
              className="apk-btn-emerald-3d min-h-[44px] px-6 rounded-2xl text-slate-950 text-xs sm:text-sm font-extrabold flex items-center gap-2 cursor-pointer mt-1"
            >
              <Flame className="w-4 h-4" />
              <span>Explore Live Matches</span>
            </button>
          </div>
        ) : (
          <div className="apk-card-3d rounded-2xl divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden">
            {savedMatches.map((match) => (
              <MatchCard
                key={match.id}
                match={match}
                isSaved
                isPinnedToGrid={pinnedIdSet.has(match.id)}
                isReminded={reminderIdSet.has(match.id)}
                remindersEnabled={remindersEnabled}
                favoriteNames={favoriteNames}
                onToggleSave={onToggleSaveMatch}
                onTogglePin={onTogglePinMatch}
                onToggleReminder={onToggleReminder}
                onWatch={onWatchMatch}
                compact
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
