import {
  ChevronRight,
  Clock,
  Film,
  FolderOpen,
  LayoutGrid,
  ListVideo,
  Mic,
  MicOff,
  Play,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Star,
  Trash2,
  Tv,
  Upload,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { OttChannel, OttPlaylist } from '../types';
import { TeamBadge } from './TeamBadge';

interface OttPlaylistsTabProps {
  playlists: OttPlaylist[];
  activePlaylistId: string;
  onSelectPlaylist: (id: string) => void;
  onDeletePlaylist: (id: string) => void;
  onRefreshPlaylist: (pl: OttPlaylist) => Promise<void>;
  onImportM3uUrl: (name: string, url: string) => Promise<void>;
  onImportXtream: (name: string, serverUrl: string, username: string, password: string) => Promise<void>;
  onParseM3uText: (name: string, content: string) => Promise<void>;
  favoriteChannelIds: Set<string>;
  recentChannelIds: string[];
  onToggleFavoriteChannel: (channel: OttChannel) => void;
  onPlayChannelFullscreen: (channel: OttChannel, playlistName: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  voiceSearchEnabled: boolean;
  voiceListening: boolean;
  onVoiceSearch: () => void;
}

type AddModalSource = 'm3u' | 'xtream' | 'file';

export const OttPlaylistsTab: React.FC<OttPlaylistsTabProps> = ({
  playlists,
  activePlaylistId,
  onSelectPlaylist,
  onDeletePlaylist,
  onRefreshPlaylist,
  onImportM3uUrl,
  onImportXtream,
  onParseM3uText,
  favoriteChannelIds,
  recentChannelIds,
  onToggleFavoriteChannel,
  onPlayChannelFullscreen,
  searchQuery,
  onSearchChange,
  voiceSearchEnabled,
  voiceListening,
  onVoiceSearch,
}) => {
  const activePlaylist = useMemo(
    () => playlists.find((p) => p.id === activePlaylistId) || playlists[0] || null,
    [playlists, activePlaylistId]
  );

  const [selectedGroup, setSelectedGroup] = useState<string>('__all__');
  const [visibleLimit, setVisibleLimit] = useState<number>(60);
  const [visibleCategoryCount, setVisibleCategoryCount] = useState<number>(6);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);

  // Add Playlist modal state
  const [addOpen, setAddOpen] = useState(false);
  const [addMode, setAddMode] = useState<AddModalSource>('m3u');
  const [plName, setPlName] = useState('');
  const [m3uUrl, setM3uUrl] = useState('');
  const [xtServer, setXtServer] = useState('');
  const [xtUser, setXtUser] = useState('');
  const [xtPass, setXtPass] = useState('');
  const [rawM3uText, setRawM3uText] = useState('');
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setSelectedGroup('__all__');
    setVisibleLimit(60);
    setVisibleCategoryCount(6);
  }, [activePlaylist?.id]);

  useEffect(() => {
    setVisibleLimit(60);
  }, [selectedGroup, searchQuery]);

  // Clean category buckets sorted cleanly
  const categoryBuckets = useMemo(() => {
    const map = new Map<string, OttChannel[]>();
    const list = activePlaylist?.channels || [];
    for (const ch of list) {
      const grp = (ch.group || 'General').trim() || 'General';
      const arr = map.get(grp);
      if (arr) arr.push(ch);
      else map.set(grp, [ch]);
    }
    return Array.from(map.entries())
      .map(([name, channels]) => ({ name, channels, count: channels.length }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [activePlaylist]);

  const favCountInPlaylist = useMemo(() => {
    if (!activePlaylist) return 0;
    return activePlaylist.channels.filter((c) => favoriteChannelIds.has(c.id)).length;
  }, [activePlaylist, favoriteChannelIds]);

  const recentSet = useMemo(() => new Set(recentChannelIds), [recentChannelIds]);
  const recentCountInPlaylist = useMemo(() => {
    if (!activePlaylist) return 0;
    return activePlaylist.channels.filter((c) => recentSet.has(c.id)).length;
  }, [activePlaylist, recentSet]);

  const visibleChannels = useMemo(() => {
    if (!activePlaylist) return [];
    const q = searchQuery.trim().toLowerCase();
    return activePlaylist.channels.filter((ch) => {
      if (selectedGroup === '__fav__' && !favoriteChannelIds.has(ch.id)) return false;
      if (selectedGroup === '__recent__' && !recentSet.has(ch.id)) return false;
      if (
        selectedGroup !== '__all__' &&
        selectedGroup !== '__categories__' &&
        selectedGroup !== '__fav__' &&
        selectedGroup !== '__recent__' &&
        ch.group !== selectedGroup
      ) {
        return false;
      }
      if (q) {
        const hay = `${ch.num} ${ch.name} ${ch.group} ${ch.country}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activePlaylist, selectedGroup, searchQuery, favoriteChannelIds, recentSet]);

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setRawM3uText(text);
      if (!plName.trim()) {
        setPlName(file.name.replace(/\.(m3u8?|txt)$/i, ''));
      }
      setImportError(null);
    } catch {
      setImportError('Unable to read selected file');
    }
  };

  const submitImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportError(null);
    setImporting(true);
    try {
      if (addMode === 'm3u') {
        await onImportM3uUrl(plName.trim() || 'M3U Playlist', m3uUrl.trim());
        setM3uUrl('');
      } else if (addMode === 'xtream') {
        await onImportXtream(
          plName.trim() || 'Xtream Portal',
          xtServer.trim(),
          xtUser.trim(),
          xtPass.trim()
        );
        setXtPass('');
      } else {
        await onParseM3uText(plName.trim() || 'Local M3U', rawM3uText);
        setRawM3uText('');
      }
      setPlName('');
      setAddOpen(false);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to import playlist');
    } finally {
      setImporting(false);
    }
  };

  const renderChannelCard = (ch: OttChannel) => {
    const isStarred = favoriteChannelIds.has(ch.id);
    const formatLabel = ch.isDash ? 'DASH' : ch.isHls ? 'HLS' : 'TV';
    return (
      <div
        key={ch.id}
        onClick={() => onPlayChannelFullscreen(ch, activePlaylist?.name || 'OTT Playlist')}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onPlayChannelFullscreen(ch, activePlaylist?.name || 'OTT Playlist');
          }
        }}
        className="group apk-card-3d rounded-2xl p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:border-cyan-400/40 transition-all"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <TeamBadge name={ch.name} logoUrl={ch.logo} size="md" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-cyan-400 transition-colors">
              {ch.name}
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              <span className="font-mono text-cyan-600 dark:text-cyan-400 font-semibold">
                #{String(ch.num).padStart(3, '0')}
              </span>
              <span className="truncate">{ch.group}</span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-white/[0.07] text-slate-600 dark:text-slate-300 font-semibold shrink-0">
                {formatLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavoriteChannel(ch);
            }}
            aria-label={isStarred ? `Unstar ${ch.name}` : `Star ${ch.name}`}
            className={`min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
              isStarred
                ? 'text-amber-400 bg-amber-400/15'
                : 'text-slate-400 hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
            }`}
          >
            <Star className={`w-4 h-4 ${isStarred ? 'fill-current' : ''}`} />
          </button>
          <span
            aria-hidden="true"
            className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-400/30 text-cyan-500 dark:text-cyan-300 flex items-center justify-center group-hover:bg-cyan-400 group-hover:text-slate-950 transition-colors"
          >
            <Play className="w-4 h-4 fill-current" />
          </span>
        </div>
      </div>
    );
  };

  const hasSearch = searchQuery.trim().length > 0;
  const showOverviewByCategory = !hasSearch && selectedGroup === '__all__';
  const showCategoryDirectory = !hasSearch && selectedGroup === '__categories__';

  return (
    <div className="flex flex-col gap-5">
      {/* Clean Studio Header */}
      <section className="relative overflow-hidden rounded-3xl border border-cyan-400/20 bg-gradient-to-br from-[#0F1B35] via-[#0A1326] to-[#060913] p-5 shadow-[0_18px_40px_-16px_rgba(0,0,0,0.75)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-12 w-64 h-64 rounded-full opacity-20 blur-3xl bg-[#00C2FF]"
        />
        <div className="relative z-10 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-cyan-300">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>E2EE Encrypted TV Playlists</span>
              </div>
              <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                {activePlaylist ? activePlaylist.name : 'OTT Playlists'}
              </h1>
              {activePlaylist && (
                <p className="text-xs text-slate-400 mt-0.5">
                  {activePlaylist.channels.length} channels · {categoryBuckets.length} categories · Built-in TV Player
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setImportError(null);
                setAddOpen(true);
              }}
              className="apk-btn-emerald-3d min-h-[42px] px-4 rounded-xl text-slate-950 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Playlist</span>
            </button>
          </div>

          {/* Playlist Switcher + Clean Search */}
          {playlists.length > 0 && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-white/10">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                {playlists.map((pl) => {
                  const active = pl.id === activePlaylist?.id;
                  return (
                    <div
                      key={pl.id}
                      className={`shrink-0 flex items-center gap-1 rounded-xl border p-1 transition-all ${
                        active
                          ? 'bg-cyan-400/20 border-cyan-400/45 text-white'
                          : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.08]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectPlaylist(pl.id)}
                        className="px-2.5 py-1 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Tv className="w-3.5 h-3.5 text-cyan-400" />
                        <span>{pl.name}</span>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-black/35 text-cyan-300 tabular-nums">
                          {pl.channels.length}
                        </span>
                      </button>
                      {active && pl.sourceType !== 'local' && (
                        <button
                          type="button"
                          onClick={async () => {
                            setRefreshingId(pl.id);
                            try {
                              await onRefreshPlaylist(pl);
                            } finally {
                              setRefreshingId(null);
                            }
                          }}
                          aria-label={`Reload ${pl.name}`}
                          className="p-1.5 rounded-lg hover:bg-white/10 text-cyan-300 cursor-pointer"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${refreshingId === pl.id ? 'animate-spin' : ''}`}
                          />
                        </button>
                      )}
                      {active && (
                        <button
                          type="button"
                          onClick={() => onDeletePlaylist(pl.id)}
                          aria-label={`Remove ${pl.name}`}
                          className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 sm:w-72 shrink-0">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Search channel or category..."
                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-black/40 border border-white/15 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/50"
                  />
                </div>
                {voiceSearchEnabled && (
                  <button
                    type="button"
                    onClick={onVoiceSearch}
                    aria-label="Voice channel search"
                    className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center cursor-pointer ${
                      voiceListening
                        ? 'apk-btn-emerald-3d text-slate-950 animate-pulse'
                        : 'bg-white/10 border border-white/15 text-white'
                    }`}
                  >
                    {voiceListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Empty State */}
      {!activePlaylist ? (
        <div className="apk-card-3d rounded-3xl p-8 text-center flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-400">
            <ListVideo className="w-8 h-8" />
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
              Add Your OTT Playlist
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Import an M3U/M3U8 link, Xtream API portal, or playlist file. Channels are auto-grouped by category and play cleanly inside the built-in TV player.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="apk-btn-emerald-3d min-h-[46px] px-6 rounded-2xl text-slate-950 text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add M3U / Xtream</span>
          </button>
        </div>
      ) : (
        <>
          {/* Clean Horizontal Category Selector Rail */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setSelectedGroup('__all__')}
              className={`shrink-0 min-h-[38px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                selectedGroup === '__all__'
                  ? 'apk-btn-emerald-3d text-slate-950'
                  : 'apk-btn-3d text-slate-700 dark:text-slate-200'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>By Category</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedGroup('__categories__')}
              className={`shrink-0 min-h-[38px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                selectedGroup === '__categories__'
                  ? 'apk-btn-emerald-3d text-slate-950'
                  : 'apk-btn-3d text-slate-700 dark:text-slate-200'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>All Categories ({categoryBuckets.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedGroup('__fav__')}
              className={`shrink-0 min-h-[38px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                selectedGroup === '__fav__'
                  ? 'apk-btn-emerald-3d text-slate-950'
                  : 'apk-btn-3d text-slate-700 dark:text-slate-200'
              }`}
            >
              <Star className="w-3.5 h-3.5 text-amber-400" />
              <span>Starred ({favCountInPlaylist})</span>
            </button>

            {recentCountInPlaylist > 0 && (
              <button
                type="button"
                onClick={() => setSelectedGroup('__recent__')}
                className={`shrink-0 min-h-[38px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                  selectedGroup === '__recent__'
                    ? 'apk-btn-emerald-3d text-slate-950'
                    : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-cyan-400" />
                <span>Recent ({recentCountInPlaylist})</span>
              </button>
            )}

            {categoryBuckets.slice(0, 14).map((cat) => {
              const active = selectedGroup === cat.name;
              return (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => setSelectedGroup(cat.name)}
                  className={`shrink-0 min-h-[38px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all ${
                    active
                      ? 'apk-btn-emerald-3d text-slate-950 font-bold'
                      : 'apk-btn-3d text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="truncate max-w-[150px]">{cat.name}</span>
                  <span className="font-mono text-[10px] opacity-75">{cat.count}</span>
                </button>
              );
            })}
          </div>

          {/* MODE A: Clean Category Directory Cards */}
          {showCategoryDirectory ? (
            <section className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Browse All {categoryBuckets.length} Categories
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {categoryBuckets.map((cat) => (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => setSelectedGroup(cat.name)}
                    className="apk-card-3d rounded-2xl p-4 flex items-center justify-between gap-3 text-left hover:border-cyan-400/40 transition-all cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {cat.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {cat.count} {cat.count === 1 ? 'channel' : 'channels'}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-cyan-400 shrink-0" />
                  </button>
                ))}
              </div>
            </section>
          ) : showOverviewByCategory ? (
            /* MODE B: Clean Category-Wise Grouped Sections (Calm, Spacious, Zero Clutter) */
            <div className="flex flex-col gap-6">
              {categoryBuckets.slice(0, visibleCategoryCount).map((cat) => (
                <section key={cat.name} className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate">
                        {cat.name}
                      </h2>
                      <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-lg bg-cyan-500/12 text-cyan-600 dark:text-cyan-300 shrink-0">
                        {cat.count}
                      </span>
                    </div>
                    {cat.count > 6 && (
                      <button
                        type="button"
                        onClick={() => setSelectedGroup(cat.name)}
                        className="text-xs font-bold text-cyan-600 dark:text-cyan-300 hover:underline flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <span>View all</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {cat.channels.slice(0, 6).map(renderChannelCard)}
                  </div>
                </section>
              ))}

              {visibleCategoryCount < categoryBuckets.length && (
                <div className="pt-1 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCategoryCount((n) => n + 8)}
                    className="apk-btn-3d min-h-[44px] px-6 rounded-2xl text-xs font-bold text-cyan-600 dark:text-cyan-300 cursor-pointer"
                  >
                    Show More Categories ({categoryBuckets.length - visibleCategoryCount} remaining)
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* MODE C: Filtered Category / Favorites / Recent / Search Results Grid */
            <section className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {selectedGroup !== '__all__' && (
                    <button
                      type="button"
                      onClick={() => setSelectedGroup('__all__')}
                      className="apk-btn-3d min-h-[34px] px-3 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      All Categories
                    </button>
                  )}
                  <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate">
                    {hasSearch
                      ? `Search: "${searchQuery.trim()}"`
                      : selectedGroup === '__fav__'
                        ? 'Starred Channels'
                        : selectedGroup === '__recent__'
                          ? 'Recently Watched'
                          : selectedGroup}
                  </h2>
                </div>
                <span className="font-mono text-xs font-bold text-cyan-600 dark:text-cyan-300 shrink-0">
                  {visibleChannels.length} channels
                </span>
              </div>

              {visibleChannels.length === 0 ? (
                <div className="apk-card-3d rounded-2xl p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  No channels match this category or search filter.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {visibleChannels.slice(0, visibleLimit).map(renderChannelCard)}
                  </div>

                  {visibleLimit < visibleChannels.length && (
                    <div className="pt-2 flex justify-center">
                      <button
                        type="button"
                        onClick={() => setVisibleLimit((n) => n + 90)}
                        className="apk-btn-3d min-h-[44px] px-6 rounded-2xl text-xs font-bold text-cyan-600 dark:text-cyan-300 cursor-pointer"
                      >
                        Load More Channels ({visibleChannels.length - visibleLimit} remaining)
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>
          )}
        </>
      )}

      {/* ADD PLAYLIST MODAL */}
      <AnimatePresence>
        {addOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Add OTT Playlist"
          >
            <motion.div
              initial={{ y: 40, opacity: 0, scale: 0.97 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 30, opacity: 0, scale: 0.97 }}
              className="w-full sm:max-w-lg apk-card-3d rounded-t-3xl sm:rounded-3xl p-5 flex flex-col gap-4 border border-cyan-400/25"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
                    Add Playlist Source
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Credentials &amp; URLs stay encrypted inside E2EE vault tokens.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  aria-label="Close modal"
                  className="apk-btn-3d min-h-[40px] min-w-[40px] rounded-xl text-slate-600 dark:text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="apk-well-3d p-1 rounded-2xl grid grid-cols-3 gap-1">
                {[
                  { id: 'm3u' as const, label: 'M3U URL', icon: Film },
                  { id: 'xtream' as const, label: 'Xtream API', icon: Server },
                  { id: 'file' as const, label: 'File / Paste', icon: Upload },
                ].map((t) => {
                  const IconC = t.icon;
                  const active = addMode === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setAddMode(t.id);
                        setImportError(null);
                      }}
                      className={`min-h-[40px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                        active
                          ? 'apk-btn-emerald-3d text-slate-950'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <IconC className="w-3.5 h-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              <form onSubmit={(e) => void submitImport(e)} className="flex flex-col gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Playlist Name
                  </label>
                  <input
                    type="text"
                    value={plName}
                    onChange={(e) => setPlName(e.target.value)}
                    placeholder="e.g. Live Sports, Regional TV..."
                    className="apk-well-3d w-full h-11 px-3.5 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-400/50"
                  />
                </div>

                {addMode === 'm3u' && (
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      M3U / M3U8 Playlist URL
                    </label>
                    <input
                      type="url"
                      required
                      value={m3uUrl}
                      onChange={(e) => setM3uUrl(e.target.value)}
                      placeholder="https://provider.example/playlist.m3u8"
                      className="apk-well-3d w-full h-11 px-3.5 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-400/50"
                    />
                  </div>
                )}

                {addMode === 'xtream' && (
                  <>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Server Host URL
                      </label>
                      <input
                        type="text"
                        required
                        value={xtServer}
                        onChange={(e) => setXtServer(e.target.value)}
                        placeholder="http://portal.example:8080"
                        className="apk-well-3d w-full h-11 px-3.5 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-400/50"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                          Username
                        </label>
                        <input
                          type="text"
                          required
                          value={xtUser}
                          onChange={(e) => setXtUser(e.target.value)}
                          placeholder="Username"
                          className="apk-well-3d w-full h-11 px-3.5 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-400/50"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                          Password
                        </label>
                        <input
                          type="password"
                          required
                          value={xtPass}
                          onChange={(e) => setXtPass(e.target.value)}
                          placeholder="Password"
                          className="apk-well-3d w-full h-11 px-3.5 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-400/50"
                        />
                      </div>
                    </div>
                  </>
                )}

                {addMode === 'file' && (
                  <div className="flex flex-col gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".m3u,.m3u8,.txt"
                      onChange={(e) => void handleFilePick(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="apk-btn-3d min-h-[42px] px-4 rounded-xl text-xs font-bold text-cyan-600 dark:text-cyan-300 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Choose .m3u / .m3u8 File</span>
                    </button>
                    <textarea
                      rows={5}
                      value={rawM3uText}
                      onChange={(e) => setRawM3uText(e.target.value)}
                      placeholder={'#EXTM3U\n#EXTINF:-1 group-title="Sports",Channel HD\nhttps://...'}
                      className="apk-well-3d w-full p-3 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-400/50"
                    />
                  </div>
                )}

                {importError && (
                  <p role="alert" className="text-xs font-semibold text-rose-500">
                    {importError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={importing}
                  className="apk-btn-emerald-3d min-h-[46px] px-5 rounded-xl text-slate-950 text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 mt-1"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{importing ? 'Encrypting & Importing...' : 'Import Secure Playlist'}</span>
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
