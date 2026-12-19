import Hls from 'hls.js';
import {
  AlertCircle,
  Crown,
  Eye,
  EyeOff,
  GripVertical,
  Headphones,
  Maximize2,
  PinOff,
  RefreshCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { motion } from 'motion/react';
import React, { useEffect, useRef, useState } from 'react';
import type { MatchDetailResponse, MatchItem, StreamServer } from '../types';
import { fetchApiJson, resolvePlaybackUrl } from '../utils/api';
import { fetchDirectMatchDetail } from '../utils/nativeUpstream';
import { isSafeHttpUrl } from '../utils/sportHelpers';
import { StreamScoreHud } from './StreamScoreHud';

interface LiveStreamTileProps {
  match: MatchItem;
  slotIndex: number;
  totalSlots: number;
  isUnmuted: boolean;
  showHud: boolean;
  autoFailover?: boolean;
  dataSaver?: boolean;
  audioOnly?: boolean;
  isMasterPrimary?: boolean;
  showPromoteMaster?: boolean;
  onToggleTileHud: (matchId: string) => void;
  onRequestUnmute: (matchId: string) => void;
  onExpand: (match: MatchItem) => void;
  onUnpin?: (matchId: string) => void;
  onMoveToSlot: (matchId: string, targetIndex: number) => void;
  onTileDragStart: (matchId: string) => void;
  onTileDropOn: (targetIndex: number) => void;
  isDropTarget?: boolean;
  isPinned?: boolean;
  compact?: boolean;
}

export const LiveStreamTile: React.FC<LiveStreamTileProps> = ({
  match,
  slotIndex,
  totalSlots,
  isUnmuted,
  showHud,
  autoFailover = true,
  dataSaver = false,
  audioOnly = false,
  isMasterPrimary = false,
  showPromoteMaster = false,
  onToggleTileHud,
  onRequestUnmute,
  onExpand,
  onUnpin,
  onMoveToSlot,
  onTileDragStart,
  onTileDropOn,
  isDropTarget = false,
  isPinned = false,
  compact = false,
}) => {
  const [detail, setDetail] = useState<MatchDetailResponse | null>(null);
  const [servers, setServers] = useState<StreamServer[]>(match.fallbackServers || []);
  const [serverIdx, setServerIdx] = useState(0);
  const [loading, setLoading] = useState(!match.fallbackServers?.length);
  const [error, setError] = useState<string | null>(null);
  const [failoverNotice, setFailoverNotice] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (match.fallbackServers && match.fallbackServers.length > 0) {
      setServers(match.fallbackServers);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const fetchDetail = async (isInitial: boolean) => {
      if (isInitial) {
        setLoading(true);
        setError(null);
      }
      try {
        const data = await fetchApiJson<MatchDetailResponse>(
          `/api/match/${encodeURIComponent(match.id)}`,
          () => fetchDirectMatchDetail(match.id)
        );
        if (cancelled) return;
        setDetail(data);
        if (isInitial) {
          setServers(data.servers || []);
          if (!data.servers || data.servers.length === 0) {
            setError('Stream offline');
          }
        }
      } catch {
        if (cancelled) return;
        if (isInitial) setError('Stream unavailable');
      } finally {
        if (!cancelled && isInitial) setLoading(false);
      }
    };

    fetchDetail(true);
    const pollId = window.setInterval(() => fetchDetail(false), 15000);

    return () => {
      cancelled = true;
      window.clearInterval(pollId);
    };
  }, [match.id, match.fallbackServers, reloadTick]);

  const activeServer = servers[serverIdx] || null;

  useEffect(() => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    const videoEl = videoRef.current;
    if (!activeServer || !activeServer.isHls || !videoEl || !isSafeHttpUrl(activeServer.playbackUrl)) {
      return;
    }

    setError(null);
    setReady(false);

    const resolvedPlaybackUrl = resolvePlaybackUrl(activeServer.playbackUrl);

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: !dataSaver,
        backBufferLength: dataSaver ? 8 : 20,
        maxBufferLength: dataSaver ? 10 : 30,
        startLevel: dataSaver ? 0 : -1,
        capLevelToPlayerSize: dataSaver,
      });
      hlsRef.current = hls;
      hls.loadSource(resolvedPlaybackUrl);
      hls.attachMedia(videoEl);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (dataSaver && hls.levels.length > 0) {
          hls.currentLevel = 0;
        }
        setReady(true);
        videoEl.play().catch(() => {});
      });

      let networkRetries = 0;
      let mediaRetries = 0;
      hls.on(Hls.Events.ERROR, (_ev, data) => {
        if (!data.fatal) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR && networkRetries < 2) {
          networkRetries += 1;
          hls.startLoad();
          return;
        }
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR && mediaRetries < 2) {
          mediaRetries += 1;
          hls.recoverMediaError();
          return;
        }
        if (autoFailover && serverIdx + 1 < servers.length) {
          const nextIdx = serverIdx + 1;
          setFailoverNotice(`Auto-switched to S${nextIdx + 1}`);
          setServerIdx(nextIdx);
        } else {
          setError('Feed interrupted. Check the source or retry.');
        }
      });

      return () => {
        hls.destroy();
        hlsRef.current = null;
      };
    }

    if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
      videoEl.src = resolvedPlaybackUrl;
      const onMeta = () => {
        setReady(true);
        videoEl.play().catch(() => {});
      };
      const onErr = () => {
        if (autoFailover && serverIdx + 1 < servers.length) {
          setServerIdx((i) => i + 1);
        } else {
          setError('Feed interrupted');
        }
      };
      videoEl.addEventListener('loadedmetadata', onMeta);
      videoEl.addEventListener('error', onErr);
      return () => {
        videoEl.removeEventListener('loadedmetadata', onMeta);
        videoEl.removeEventListener('error', onErr);
      };
    }
  }, [activeServer, reloadTick, serverIdx, servers.length, autoFailover, dataSaver]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = !isUnmuted;
    }
  }, [isUnmuted]);

  useEffect(() => {
    if (!failoverNotice) return;
    const t = window.setTimeout(() => setFailoverNotice(null), 3500);
    return () => window.clearTimeout(t);
  }, [failoverNotice]);

  const hudHomeName = detail?.homeName || match.homeName;
  const hudAwayName = detail?.awayName || match.awayName;
  const hudHomeScore = detail?.homeScore || match.homeScore;
  const hudAwayScore = detail?.awayScore || match.awayScore;
  const hudGameHome = detail?.gameHome ?? match.gameHome;
  const hudGameAway = detail?.gameAway ?? match.gameAway;
  const hudServing = detail?.servingTeam ?? match.servingTeam;
  const hudClock = detail?.clockLabel || match.clockLabel;
  const hudPeriods = detail?.periods?.length ? detail.periods : match.periods;

  const handleFooterPointerDown = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, select')) return;
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleFooterPointerUp = (e: React.PointerEvent) => {
    if (!swipeStartRef.current) return;
    const dx = e.clientX - swipeStartRef.current.x;
    const dy = e.clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0 && slotIndex < totalSlots - 1) {
        onMoveToSlot(match.id, slotIndex + 1);
      } else if (dx > 0 && slotIndex > 0) {
        onMoveToSlot(match.id, slotIndex - 1);
      }
    }
  };

  return (
    <motion.article
      layout="position"
      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
      draggable={totalSlots > 1}
      onDragStart={() => onTileDragStart(match.id)}
      onDragOver={(e) => {
        if (totalSlots > 1) e.preventDefault();
      }}
      onDrop={(e) => {
        e.preventDefault();
        onTileDropOn(slotIndex);
      }}
      className={`apk-card-3d rounded-2xl border border-slate-200/70 dark:border-white/[0.09] shadow-[0_16px_40px_rgba(2,6,23,0.16)] overflow-hidden flex flex-col transition-all hover:border-emerald-400/40 hover:shadow-[0_18px_44px_rgba(16,185,129,0.12)] ${
        isDropTarget ? 'border-emerald-500 ring-2 ring-emerald-500/60' : ''
      } ${isMasterPrimary ? 'lg:col-span-2 ring-1 ring-emerald-500/35' : ''}`}
    >
      {/* 16:9 Live Video Stage + Optional Top Live Score HUD Overlay */}
      <div className="relative w-full aspect-video bg-black overflow-hidden">
        {loading ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-300">
            <RefreshCw className="w-6 h-6 animate-spin text-emerald-400" />
            <span className="text-xs">Connecting stream...</span>
          </div>
        ) : activeServer && !error ? (
          activeServer.isHls ? (
            <>
              <video
                ref={videoRef}
                playsInline
                autoPlay
                muted={!isUnmuted}
                className={`w-full h-full object-cover bg-black ${audioOnly ? 'opacity-10' : ''}`}
              />
              {audioOnly && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-950/95 via-slate-900/90 to-emerald-950/80 text-white px-4 text-center">
                  <div className="apk-btn-emerald-3d w-11 h-11 rounded-2xl flex items-center justify-center text-slate-950">
                    <Headphones className="w-5 h-5" />
                  </div>
                  <div className="text-xs font-bold">Audio Commentary Mode</div>
                  <div className="text-[11px] text-slate-300">
                    {isUnmuted ? 'Playing live audio' : 'Tap speaker icon for audio'}
                  </div>
                </div>
              )}
              {!ready && !audioOnly && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/40">
                  <RefreshCw className="w-6 h-6 animate-spin text-emerald-400" />
                </div>
              )}
            </>
          ) : isSafeHttpUrl(activeServer.playbackUrl) ? (
            <iframe
              src={activeServer.playbackUrl}
              title={match.title}
              allowFullScreen
              allow="autoplay; fullscreen; encrypted-media"
              referrerPolicy="strict-origin-when-cross-origin"
              loading="eager"
              className="w-full h-full border-0 bg-black"
            />
          ) : null
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 px-4 text-center">
            <AlertCircle className="w-6 h-6 text-amber-400" />
            <span className="text-xs text-slate-200">{error || 'No active video feed'}</span>
            <button
              type="button"
              onClick={() => setReloadTick((t) => t + 1)}
              className="apk-btn-emerald-3d min-h-[38px] px-3.5 rounded-xl text-slate-950 text-xs font-bold cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {failoverNotice && (
          <div className="absolute bottom-2.5 left-2.5 z-20 rounded-lg bg-black/80 border border-emerald-500/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
            {failoverNotice}
          </div>
        )}

        {/* Sport-Wise Live Score & Service Overlay AT TOP OF STREAM */}
        {showHud && (
          <div className="absolute top-0 left-0 right-0 z-10">
            <StreamScoreHud
              sportId={match.sportId}
              sportLabel={match.sportLabel}
              homeName={hudHomeName}
              awayName={hudAwayName}
              homeScore={hudHomeScore}
              awayScore={hudAwayScore}
              gameHome={hudGameHome}
              gameAway={hudGameAway}
              servingTeam={hudServing}
              clockLabel={hudClock}
              periods={hudPeriods}
              compact={compact}
            />
          </div>
        )}

        {/* Bottom-right Quick Stage Controls */}
        <div className="absolute bottom-2.5 right-2.5 z-10 flex items-center gap-1.5">
          {showPromoteMaster && slotIndex > 0 && (
            <button
              type="button"
              onClick={() => onMoveToSlot(match.id, 0)}
              aria-label="Make main Master Screen"
              title="Move to Master #1"
              className="min-h-[38px] px-2.5 rounded-xl border border-white/15 border-b-[3px] border-b-black/80 bg-black/75 hover:bg-black/90 text-amber-300 backdrop-blur-md flex items-center gap-1 text-[11px] font-bold cursor-pointer active:translate-y-0.5 transition-all"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>Main</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onToggleTileHud(match.id)}
            aria-label={showHud ? 'Hide scoreboard overlay' : 'Show scoreboard overlay'}
            title={showHud ? 'Hide Scoreboard' : 'Show Scoreboard'}
            className={`min-h-[38px] min-w-[38px] rounded-xl border border-white/15 border-b-[3px] border-b-black/80 backdrop-blur-md flex items-center justify-center cursor-pointer active:translate-y-0.5 transition-all ${
              showHud
                ? 'bg-black/75 text-emerald-400 hover:bg-black/90'
                : 'bg-black/75 text-slate-300 hover:bg-black/90'
            }`}
          >
            {showHud ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          </button>

          {activeServer?.isHls && (
            <button
              type="button"
              onClick={() => onRequestUnmute(match.id)}
              aria-label={isUnmuted ? 'Mute stream' : 'Unmute stream'}
              className={`min-h-[38px] min-w-[38px] px-2.5 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                isUnmuted
                  ? 'apk-btn-emerald-3d text-slate-950'
                  : 'border border-white/15 border-b-[3px] border-b-black/80 bg-black/75 text-white hover:bg-black/90 backdrop-blur-md active:translate-y-0.5 transition-all'
              }`}
            >
              {isUnmuted ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => onExpand(match)}
            aria-label={`Open full player for ${match.title}`}
            className="min-h-[38px] min-w-[38px] rounded-xl border border-white/15 border-b-[3px] border-b-black/80 bg-black/75 hover:bg-black/90 text-white backdrop-blur-md flex items-center justify-center cursor-pointer active:translate-y-0.5 transition-all"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tile Footer */}
      <div
        onPointerDown={handleFooterPointerDown}
        onPointerUp={handleFooterPointerUp}
        className="touch-pan-y px-3 py-2.5 flex items-center justify-between gap-2 border-t border-slate-200 dark:border-white/[0.06]"
      >
        <div className="min-w-0 flex items-center gap-2">
          {totalSlots > 1 && (
            <span
              title="Drag tile or swipe footer to move slot"
              className="text-slate-400 dark:text-slate-500 shrink-0 cursor-grab"
            >
              <GripVertical className="w-4 h-4" />
            </span>
          )}
          <span className="font-mono tabular-nums text-xs font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
            {isMasterPrimary ? 'MAIN #1' : `#${slotIndex + 1}`}
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {match.title}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {match.sportLabel} · {match.tournament}
            </div>
          </div>
        </div>

        <div className="shrink-0 flex items-center gap-1.5">
          {totalSlots > 1 && (
            <select
              aria-label={`Move ${match.title} to slot`}
              value={slotIndex}
              onChange={(e) => onMoveToSlot(match.id, Number(e.target.value))}
              className="apk-btn-3d h-8 px-1.5 rounded-lg text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {Array.from({ length: totalSlots }).map((_, idx) => (
                <option key={idx} value={idx}>
                  #{idx + 1}
                </option>
              ))}
            </select>
          )}

          {servers.length > 1 &&
            servers.slice(0, 3).map((srv, idx) => (
              <button
                key={srv.id}
                type="button"
                onClick={() => {
                  setError(null);
                  setFailoverNotice(null);
                  setServerIdx(idx);
                }}
                className={`min-h-[32px] px-2 rounded-lg text-[11px] font-bold cursor-pointer ${
                  idx === serverIdx
                    ? 'apk-btn-emerald-3d text-slate-950'
                    : 'apk-btn-3d text-slate-600 dark:text-slate-300'
                }`}
              >
                S{idx + 1}
              </button>
            ))}

          {isPinned && onUnpin && (
            <button
              type="button"
              onClick={() => onUnpin(match.id)}
              aria-label="Remove from Multi-View"
              title="Unpin stream"
              className="apk-btn-3d min-h-[32px] min-w-[32px] rounded-lg text-slate-600 dark:text-slate-300 hover:text-rose-500 flex items-center justify-center cursor-pointer"
            >
              <PinOff className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </motion.article>
  );
};
