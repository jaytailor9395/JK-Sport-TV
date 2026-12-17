import { Mic, MicOff, Play, Radio, Search, Star, Tv, X } from 'lucide-react';
import { motion } from 'motion/react';
import React, { useMemo } from 'react';
import type { TvChannel } from '../types';
import { TeamBadge } from './TeamBadge';

interface HotstarLiveTvTabProps {
  tvChannels: TvChannel[];
  filteredTv: TvChannel[];
  tvCountries: string[];
  selectedCountry: string;
  onSelectCountry: (country: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  voiceSearchEnabled: boolean;
  voiceListening: boolean;
  onVoiceSearch: () => void;
  favoriteTvIds: Set<string>;
  onToggleFavoriteTv: (id: string) => void;
  loadingTv: boolean;
  tvError: string | null;
  onRetry: () => void;
  onOpenChannel: (ch: TvChannel) => void;
}

const SPOTLIGHT_REGEX = /willow|star sports|sky sports|espn|bein|tnt|sony|dazn|fox sports|euro/i;

export const HotstarLiveTvTab: React.FC<HotstarLiveTvTabProps> = ({
  tvChannels,
  filteredTv,
  tvCountries,
  selectedCountry,
  onSelectCountry,
  searchQuery,
  onSearchChange,
  voiceSearchEnabled,
  voiceListening,
  onVoiceSearch,
  favoriteTvIds,
  onToggleFavoriteTv,
  loadingTv,
  tvError,
  onRetry,
  onOpenChannel,
}) => {
  const starredChannels = useMemo(
    () => tvChannels.filter((c) => favoriteTvIds.has(c.id)),
    [tvChannels, favoriteTvIds]
  );

  const featuredNetworks = useMemo(() => {
    const matched = tvChannels.filter((c) => SPOTLIGHT_REGEX.test(c.name));
    return (matched.length >= 6 ? matched : tvChannels).slice(0, 12);
  }, [tvChannels]);

  const spotlightChannel = featuredNetworks[0] || filteredTv[0] || null;

  const displayList = useMemo(() => {
    const base =
      selectedCountry === '__favorites__'
        ? filteredTv.filter((c) => favoriteTvIds.has(c.id))
        : filteredTv;
    return [...base].sort((a, b) => Number(favoriteTvIds.has(b.id)) - Number(favoriteTvIds.has(a.id)));
  }, [filteredTv, selectedCountry, favoriteTvIds]);

  return (
    <div className="flex flex-col gap-5">
      {/* 1. Hotstar Spotlight Live TV Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-cyan-400/20 bg-gradient-to-br from-[#0F1B35] via-[#091224] to-[#060913] p-5 sm:p-6 shadow-[0_20px_44px_-16px_rgba(0,0,0,0.82)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-12 w-60 h-60 rounded-full opacity-25 blur-3xl bg-[#00C2FF]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 -left-12 w-56 h-56 rounded-full opacity-20 blur-3xl bg-[#FF2438]"
        />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FF2438]/20 border border-[#FF2438]/40 px-2.5 py-0.5 text-[10px] font-mono font-bold text-[#FF4D5E] uppercase tracking-wider">
              <Radio className="w-3 h-3" />
              <span>24/7 Live Sports &amp; Global Networks</span>
            </div>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Live Sports TV
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-300">
              {displayList.length} channels live now · {starredChannels.length} starred · Ad-free HD player
            </p>
          </div>

          {spotlightChannel && (
            <button
              type="button"
              onClick={() => onOpenChannel(spotlightChannel)}
              className="apk-btn-emerald-3d min-h-[46px] px-5 rounded-2xl text-slate-950 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span className="truncate max-w-[200px]">Watch {spotlightChannel.name}</span>
            </button>
          )}
        </div>
      </section>

      {/* 2. Search + Voice + Country Filter Row */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={`Search ${tvChannels.length} channels (Willow, Sky, Star, ESPN)...`}
              className="apk-well-3d w-full h-11 pl-10 pr-9 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/50"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear channel search"
                className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[34px] min-w-[34px] flex items-center justify-center text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          {voiceSearchEnabled && (
            <button
              type="button"
              onClick={onVoiceSearch}
              aria-label="Voice search channels"
              className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center shrink-0 cursor-pointer ${
                voiceListening
                  ? 'apk-btn-emerald-3d text-slate-950 animate-pulse'
                  : 'apk-btn-3d text-slate-700 dark:text-cyan-300'
              }`}
            >
              {voiceListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          )}
        </div>

        <select
          aria-label="Filter TV channels by country"
          value={selectedCountry === '__favorites__' ? '' : selectedCountry}
          onChange={(e) => onSelectCountry(e.target.value)}
          className="apk-btn-3d h-11 px-3.5 rounded-xl text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 cursor-pointer shrink-0"
        >
          <option value="">All Countries ({tvChannels.length})</option>
          {tvCountries.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* 3. Hotstar Quick Country & Favorites Strip */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
        <button
          type="button"
          onClick={() => onSelectCountry('')}
          className={`min-h-[36px] px-3.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
            selectedCountry === ''
              ? 'apk-btn-emerald-3d text-slate-950'
              : 'apk-btn-3d text-slate-700 dark:text-slate-200'
          }`}
        >
          All Channels ({tvChannels.length})
        </button>

        <button
          type="button"
          onClick={() => onSelectCountry(selectedCountry === '__favorites__' ? '' : '__favorites__')}
          className={`min-h-[36px] px-3.5 rounded-full text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
            selectedCountry === '__favorites__'
              ? 'apk-btn-emerald-3d text-slate-950'
              : 'apk-btn-3d text-slate-700 dark:text-amber-300'
          }`}
        >
          <Star className={`w-3.5 h-3.5 ${selectedCountry === '__favorites__' ? 'fill-current' : 'fill-amber-400 text-amber-400'}`} />
          <span>Starred ({starredChannels.length})</span>
        </button>

        {tvCountries.slice(0, 12).map((country) => (
          <button
            key={country}
            type="button"
            onClick={() => onSelectCountry(selectedCountry === country ? '' : country)}
            className={`min-h-[36px] px-3.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCountry === country
                ? 'apk-btn-emerald-3d text-slate-950'
                : 'apk-btn-3d text-slate-700 dark:text-slate-200'
            }`}
          >
            {country}
          </button>
        ))}
      </div>

      {/* 4. Top Sports Networks Horizontal Rail */}
      {featuredNetworks.length > 0 && !searchQuery && selectedCountry === '' && (
        <section aria-label="Featured Sports Networks" className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg sm:text-xl font-bold tracking-wide text-slate-950 dark:text-white flex items-center gap-2">
              <Tv className="w-4 h-4 text-cyan-400" />
              <span>Featured Networks</span>
            </h2>
            <span className="text-[11px] font-mono text-sky-600 dark:text-cyan-400 font-semibold">
              1-Tap Stream
            </span>
          </div>

          <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar py-1">
            {featuredNetworks.map((ch) => {
              const isFav = favoriteTvIds.has(ch.id);
              return (
                <div
                  key={`feat-tv-${ch.id}`}
                  onClick={() => onOpenChannel(ch)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenChannel(ch);
                    }
                  }}
                  className="shrink-0 w-[144px] apk-card-3d rounded-2xl p-3 flex flex-col items-center text-center gap-2 cursor-pointer hover:border-cyan-400/40 transition-colors relative"
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavoriteTv(ch.id);
                    }}
                    aria-label={isFav ? 'Unstar channel' : 'Star channel'}
                    className="absolute top-2 right-2 p-1 rounded-lg text-slate-400 hover:text-amber-400 cursor-pointer"
                  >
                    <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-amber-400 text-amber-400' : ''}`} />
                  </button>
                  <div className="w-14 h-14 rounded-2xl bg-[#060913]/95 border border-white/10 p-2 flex items-center justify-center overflow-hidden">
                    {ch.image ? (
                      <img src={ch.image} alt={ch.name} loading="lazy" className="w-full h-full object-contain" />
                    ) : (
                      <Tv className="w-6 h-6 text-cyan-400" />
                    )}
                  </div>
                  <div className="w-full min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{ch.name}</div>
                    <div className="text-[10px] text-[#FF4D5E] font-mono font-bold mt-0.5">LIVE TV</div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 5. Error / Loading / All Channels Grid */}
      {tvError && !loadingTv && tvChannels.length === 0 && (
        <div className="apk-card-3d border-rose-500/30 rounded-2xl p-6 text-center flex flex-col items-center gap-3">
          <p className="text-sm text-rose-600 dark:text-rose-300">{tvError}</p>
          <button
            type="button"
            onClick={onRetry}
            className="apk-btn-emerald-3d min-h-[44px] px-5 rounded-xl text-slate-950 text-sm font-bold cursor-pointer"
          >
            Retry Channels
          </button>
        </div>
      )}

      {loadingTv && tvChannels.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-32 rounded-2xl apk-card-3d animate-pulse" />
          ))}
        </div>
      ) : displayList.length === 0 ? (
        <div className="apk-card-3d rounded-2xl p-8 text-center">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            No TV channels match your current filter.
          </p>
          <button
            type="button"
            onClick={() => {
              onSearchChange('');
              onSelectCountry('');
            }}
            className="mt-3 apk-btn-3d min-h-[38px] px-4 rounded-xl text-xs font-bold text-sky-600 dark:text-cyan-400 cursor-pointer"
          >
            Show All Channels
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {displayList.map((ch) => {
            const isFav = favoriteTvIds.has(ch.id);
            return (
              <motion.div
                key={ch.id}
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.985 }}
                transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                className="apk-card-3d rounded-2xl p-4 flex flex-col justify-between gap-3.5 hover:border-cyan-400/35 transition-colors"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <TeamBadge name={ch.name} logoUrl={ch.image} size="lg" />
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {ch.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {ch.country} · {ch.category}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleFavoriteTv(ch.id)}
                    aria-label={isFav ? `Remove ${ch.name} from starred channels` : `Star ${ch.name}`}
                    className={`min-h-[34px] min-w-[34px] rounded-xl flex items-center justify-center shrink-0 cursor-pointer ${
                      isFav
                        ? 'bg-amber-400/20 text-amber-400 border border-amber-400/40'
                        : 'apk-btn-3d text-slate-400 hover:text-amber-400'
                    }`}
                  >
                    <Star className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenChannel(ch)}
                  className="apk-btn-emerald-3d min-h-[42px] w-full rounded-xl text-slate-950 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Watch Channel</span>
                </button>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};
