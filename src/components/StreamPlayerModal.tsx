import * as dashjs from 'dashjs';
import Hls from 'hls.js';
import {
  Activity,
  AlertCircle,
  ExternalLink,
  Eye,
  EyeOff,
  Headphones,
  MapPin,
  Maximize2,
  Minimize2,
  PictureInPicture,
  PictureInPicture2,
  RefreshCw,
  Share2,
  Star,
  SunMedium,
  Tv,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppSettings,
  MatchDetailResponse,
  MatchItem,
  PlayerSession,
  StreamServer,
} from '../types';
import { fetchApiJson, resolvePlaybackUrl } from '../utils/api';
import {
  clearMediaSession,
  getPeriodLabel,
  getSportActiveLabel,
  isSafeHttpUrl,
  shareMatchDetails,
  splitCricketScore,
  updateMediaSession,
} from '../utils/sportHelpers';
import { StreamScoreHud } from './StreamScoreHud';
import { TeamBadge } from './TeamBadge';

interface StreamPlayerModalProps {
  session: PlayerSession | null;
  minimized: boolean;
  settings: AppSettings;
  favoriteNames: string[];
  allMatches: MatchItem[];
  onToggleFavoriteName: (name: string) => void;
  onToggleAudioOnly: () => void;
  onToggleMinimize: () => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

function appendVaultCompatParam(rawUrl: string, mode: 'auto' | '1'): string {
  if (!rawUrl.includes('/api/v2/m/')) return rawUrl;
  const sep = rawUrl.includes('?') ? '&' : '?';
  if (rawUrl.includes('compat=')) {
    return rawUrl.replace(/compat=[^&]+/, `compat=${mode}`);
  }
  return `${rawUrl}${sep}compat=${mode}`;
}

export const StreamPlayerModal: React.FC<StreamPlayerModalProps> = ({
  session,
  minimized,
  settings,
  favoriteNames,
  allMatches,
  onToggleFavoriteName,
  onToggleAudioOnly,
  onToggleMinimize,
  onNotify,
  onClose,
}) => {
  const [detail, setDetail] = useState<MatchDetailResponse | null>(null);
  const [servers, setServers] = useState<StreamServer[]>([]);
  const [activeServerIdx, setActiveServerIdx] = useState(0);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [failoverBanner, setFailoverBanner] = useState<string | null>(null);
  const [streamReady, setStreamReady] = useState(false);
  const [showTracker, setShowTracker] = useState(false);
  const [showHud, setShowHud] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [compatForced, setCompatForced] = useState(false);

  // Gesture controls state (brightness, volume, gesture HUD toast)
  const [brightness, setBrightness] = useState(1);
  const [volume, setVolume] = useState(1);
  const [gestureBadge, setGestureBadge] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const dashRef = useRef<dashjs.MediaPlayerClass | null>(null);

  // Refs prevent volume/settings updates from destroying & restarting active streams
  const volumeRef = useRef(volume);
  const serversRef = useRef(servers);
  const activeServerIdxRef = useRef(activeServerIdx);
  const autoFailoverRef = useRef(settings.autoFailover);

  useEffect(() => {
    volumeRef.current = volume;
    if (videoRef.current) {
      videoRef.current.volume = volume;
    }
  }, [volume]);

  useEffect(() => {
    serversRef.current = servers;
  }, [servers]);

  useEffect(() => {
    activeServerIdxRef.current = activeServerIdx;
  }, [activeServerIdx]);

  useEffect(() => {
    autoFailoverRef.current = settings.autoFailover;
  }, [settings.autoFailover]);

  const gestureRef = useRef<{
    side: 'left' | 'right';
    startY: number;
    startVal: number;
    moved: boolean;
  } | null>(null);
  const lastTapRef = useRef<{ time: number; side: 'left' | 'right' } | null>(null);

  useEffect(() => {
    if (!session || minimized) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onToggleMinimize();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [session, minimized, onToggleMinimize]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!gestureBadge) return;
    const t = window.setTimeout(() => setGestureBadge(null), 1100);
    return () => window.clearTimeout(t);
  }, [gestureBadge]);

  useEffect(() => {
    if (!failoverBanner) return;
    const t = window.setTimeout(() => setFailoverBanner(null), 4000);
    return () => window.clearTimeout(t);
  }, [failoverBanner]);

  // Resolve match servers + poll live details every 15s
  useEffect(() => {
    if (!session) {
      setDetail(null);
      setServers([]);
      setStreamError(null);
      setShowTracker(false);
      setCompatForced(false);
      clearMediaSession();
      return;
    }

    setActiveServerIdx(0);
    setStreamError(null);
    setFailoverBanner(null);
    setStreamReady(false);
    setShowTracker(false);
    setShowHud(true);
    setCompatForced(false);

    if (session.mode === 'match' && session.matchId) {
      let cancelled = false;
      const matchId = session.matchId;

      const fetchDetail = async (isInitial: boolean) => {
        if (isInitial) {
          setLoadingDetail(true);
          setDetail(null);
          setServers([]);
        }
        try {
          const data = await fetchApiJson<MatchDetailResponse>(
            `/api/match/${encodeURIComponent(matchId)}`
          );
          if (cancelled) return;
          setDetail(data);
          if (isInitial) {
            setServers(data.servers || []);
            if (!data.servers || data.servers.length === 0) {
              setStreamError('No live video feed is currently active for this match.');
            }
          }
        } catch {
          if (!cancelled && isInitial) {
            setStreamError('Could not resolve match stream servers. Please try again.');
          }
        } finally {
          if (!cancelled && isInitial) setLoadingDetail(false);
        }
      };

      fetchDetail(true);
      const pollId = window.setInterval(() => fetchDetail(false), 15000);

      return () => {
        cancelled = true;
        window.clearInterval(pollId);
      };
    }

    setDetail(null);
    setLoadingDetail(false);
    setServers(session.servers || []);
    if (!session.servers || session.servers.length === 0) {
      setStreamError('No broadcast servers available for this channel.');
    }
  }, [session, reloadKey]);

  const activeServer = servers[activeServerIdx] || null;
  const isPlaylistMode = session?.mode === 'playlist';
  const useBuiltInTvPlayer = Boolean(
    activeServer && (activeServer.isHls || activeServer.isDash || isPlaylistMode)
  );

  // Bind MediaSession lock-screen controls
  useEffect(() => {
    if (!session) return;
    if (!settings.mediaSessionEnabled) {
      clearMediaSession();
      return;
    }
    updateMediaSession({
      enabled: true,
      title: session.title,
      artist: session.subtitle || 'JK Sport TV',
      onPlay: () => {
        videoRef.current?.play().catch(() => {});
      },
      onPause: () => {
        videoRef.current?.pause();
      },
      onStop: () => onClose(),
    });
    return () => clearMediaSession();
  }, [session, settings.mediaSessionEnabled, onClose]);

  const activeServerId = activeServer?.id || '';
  const activeServerUrl = activeServer?.playbackUrl || '';
  const activeServerIsHls = Boolean(activeServer?.isHls);
  const activeServerIsDash = Boolean(activeServer?.isDash);
  const activeServerLicenseUrl = activeServer?.licenseUrl || '';
  const activeServerLabel = activeServer?.label || 'TV Stream';

  // Reset compat flag when switching server or retrying
  useEffect(() => {
    setCompatForced(false);
  }, [activeServerId, activeServerUrl, reloadKey]);

  // Unified Built-In Video Player Engine (HLS + HEVC FFmpeg Relay + MPEG-DASH ClearKey + Direct MP4/TS)
  useEffect(() => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    if (dashRef.current) {
      try {
        dashRef.current.reset();
      } catch {
        // ignore reset errors
      }
      dashRef.current = null;
    }

    const videoEl = videoRef.current;
    if (
      !activeServerUrl ||
      !videoEl ||
      !isSafeHttpUrl(activeServerUrl) ||
      (!activeServerIsHls && !activeServerIsDash && !isPlaylistMode)
    ) {
      return;
    }

    let cancelled = false;
    setStreamError(null);
    setStreamReady(false);
    videoEl.volume = volumeRef.current;

    const handleFatalOrFailover = (fallbackMessage: string) => {
      if (cancelled) return;
      const curServers = serversRef.current;
      const curIdx = activeServerIdxRef.current;
      if (autoFailoverRef.current && curIdx + 1 < curServers.length) {
        const nextIdx = curIdx + 1;
        setFailoverBanner(
          `Feed dropped · Switched to ${curServers[nextIdx]?.label || `Server ${nextIdx + 1}`}`
        );
        setActiveServerIdx(nextIdx);
      } else {
        setStreamError(
          curServers.length > 1
            ? `Stream failed on ${activeServerLabel}. Switch to another server below.`
            : fallbackMessage
        );
      }
    };

    const startHlsPlayback = (targetUrl: string) => {
      if (cancelled) return;
      if (Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: false,
          backBufferLength: settings.dataSaver ? 10 : 30,
          maxBufferLength: settings.dataSaver ? 14 : 36,
          maxMaxBufferLength: 60,
          startLevel: settings.dataSaver ? 0 : -1,
          capLevelToPlayerSize: settings.dataSaver,
          manifestLoadingTimeOut: 22000,
          manifestLoadingMaxRetry: 4,
          manifestLoadingRetryDelay: 1200,
          levelLoadingTimeOut: 22000,
          levelLoadingMaxRetry: 4,
          levelLoadingRetryDelay: 1200,
          fragLoadingTimeOut: 22000,
          fragLoadingMaxRetry: 5,
          fragLoadingRetryDelay: 1000,
        });
        hlsRef.current = hls;

        let networkRecoveries = 0;
        let mediaRecoveries = 0;

        hls.loadSource(targetUrl);
        hls.attachMedia(videoEl);

        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          if (cancelled) return;
          if (settings.dataSaver && hls.levels.length > 0) {
            hls.currentLevel = 0;
          }
          setStreamReady(true);
          videoEl.play().catch(() => {});
        });

        hls.on(Hls.Events.FRAG_BUFFERED, () => {
          if (!cancelled) setStreamReady(true);
        });

        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (cancelled || !data.fatal) return;

          const detailStr = String(data.details || '').toLowerCase();
          const codecOrParseFail =
            detailStr.includes('codec') ||
            detailStr.includes('manifestparsing') ||
            detailStr.includes('bufferaddcodec') ||
            detailStr.includes('bufferincompatible') ||
            detailStr.includes('remuxalloc');

          // If HEVC/unsupported codec or raw TS hits, seamlessly switch to server H.264/AAC relay
          if (
            (codecOrParseFail || networkRecoveries >= 2 || mediaRecoveries >= 2) &&
            !compatForced &&
            activeServerUrl.includes('/api/v2/m/')
          ) {
            setCompatForced(true);
            return;
          }

          if (data.type === Hls.ErrorTypes.NETWORK_ERROR && networkRecoveries < 3) {
            networkRecoveries += 1;
            hls.startLoad();
            return;
          }

          if (data.type === Hls.ErrorTypes.MEDIA_ERROR && mediaRecoveries < 2) {
            mediaRecoveries += 1;
            hls.recoverMediaError();
            return;
          }

          if (!compatForced && activeServerUrl.includes('/api/v2/m/')) {
            setCompatForced(true);
            return;
          }

          handleFatalOrFailover('Stream playback failed. Tap Retry Stream to reconnect.');
        });
        return;
      }

      if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
        videoEl.src = targetUrl;
        const onLoaded = () => {
          if (cancelled) return;
          setStreamReady(true);
          videoEl.play().catch(() => {});
        };
        const onErr = () => {
          if (cancelled) return;
          if (!compatForced && activeServerUrl.includes('/api/v2/m/')) {
            setCompatForced(true);
          } else {
            handleFatalOrFailover('Unable to load HLS stream on this device.');
          }
        };
        videoEl.addEventListener('loadedmetadata', onLoaded);
        videoEl.addEventListener('error', onErr);
        return;
      }

      setStreamError('HLS playback is not supported in this browser.');
    };

    const startDashPlayback = (mpdUrl: string, licenseUrl?: string) => {
      if (cancelled) return;
      try {
        const player = dashjs.MediaPlayer().create();
        dashRef.current = player;

        player.updateSettings({
          streaming: {
            buffer: {
              fastSwitchEnabled: true,
            },
            retryAttempts: {
              MPD: 3,
              MediaSegment: 4,
              InitializationSegment: 3,
            },
          },
        });

        if (licenseUrl && isSafeHttpUrl(licenseUrl)) {
          player.setProtectionData({
            'org.w3.clearkey': {
              serverURL: resolvePlaybackUrl(licenseUrl),
            },
          });
        }

        player.on(dashjs.MediaPlayer.events.CAN_PLAY, () => {
          if (!cancelled) setStreamReady(true);
        });
        player.on(dashjs.MediaPlayer.events.STREAM_INITIALIZED, () => {
          if (!cancelled) {
            setStreamReady(true);
            videoEl.play().catch(() => {});
          }
        });
        player.on(dashjs.MediaPlayer.events.ERROR, (ev) => {
          if (cancelled) return;
          const errObj = ev as { error?: { message?: string; code?: number } };
          const msg = (errObj?.error?.message || '').toLowerCase();
          if (msg.includes('keysystem') || msg.includes('drm') || msg.includes('widevine')) {
            handleFatalOrFailover(
              'This channel requires Widevine DRM hardware protection not supported in web preview.'
            );
          } else {
            handleFatalOrFailover('DASH stream playback failed. Please retry.');
          }
        });

        player.initialize(videoEl, mpdUrl, true);
      } catch {
        handleFatalOrFailover('Unable to initialize DASH TV player.');
      }
    };

    const launch = async () => {
      const baseUrl = resolvePlaybackUrl(activeServerUrl);
      const compatMode: 'auto' | '1' = compatForced ? '1' : 'auto';

      if (activeServerIsDash && !compatForced) {
        startDashPlayback(baseUrl, activeServerLicenseUrl);
        return;
      }

      // Extensionless / PHP / dynamic playlist URLs: probe content-type header once cleanly
      if (isPlaylistMode && !activeServerIsHls && !activeServerIsDash && !compatForced) {
        const probeCtrl = new AbortController();
        const probeTimer = window.setTimeout(() => probeCtrl.abort(), 9000);
        try {
          const probeRes = await fetch(appendVaultCompatParam(baseUrl, 'auto'), {
            method: 'GET',
            signal: probeCtrl.signal,
            cache: 'no-store',
          });
          const ct = (probeRes.headers.get('content-type') || '').toLowerCase();
          probeCtrl.abort();

          if (cancelled) return;

          if (ct.includes('dash+xml') || ct.includes('application/xml')) {
            startDashPlayback(baseUrl, activeServerLicenseUrl);
            return;
          }
          if (ct.includes('video/mp4') || ct.includes('video/webm')) {
            videoEl.src = baseUrl;
            const onCanPlay = () => {
              if (!cancelled) {
                setStreamReady(true);
                videoEl.play().catch(() => {});
              }
            };
            const onErr = () => {
              if (!cancelled && !compatForced) setCompatForced(true);
            };
            videoEl.addEventListener('canplay', onCanPlay, { once: true });
            videoEl.addEventListener('error', onErr, { once: true });
            return;
          }
          if (ct.includes('mpegurl') || ct.includes('x-mpegurl')) {
            startHlsPlayback(appendVaultCompatParam(baseUrl, 'auto'));
            return;
          }
          // Raw TS or octet-stream -> run through built-in H.264/AAC relay
          startHlsPlayback(appendVaultCompatParam(baseUrl, '1'));
          return;
        } catch {
          if (cancelled) return;
          startHlsPlayback(appendVaultCompatParam(baseUrl, 'auto'));
          return;
        } finally {
          window.clearTimeout(probeTimer);
        }
      }

      const hlsUrl = isPlaylistMode
        ? appendVaultCompatParam(baseUrl, compatMode)
        : baseUrl;
      startHlsPlayback(hlsUrl);
    };

    void launch();

    return () => {
      cancelled = true;
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      if (dashRef.current) {
        try {
          dashRef.current.reset();
        } catch {
          // ignore
        }
        dashRef.current = null;
      }
    };
  }, [
    activeServerUrl,
    activeServerIsHls,
    activeServerIsDash,
    activeServerLicenseUrl,
    activeServerLabel,
    isPlaylistMode,
    reloadKey,
    compatForced,
    settings.dataSaver,
  ]);

  const displayHomeName = detail?.homeName || session?.initialMatch?.homeName || '';
  const displayAwayName = detail?.awayName || session?.initialMatch?.awayName || '';
  const displayHomeLogo = detail?.homeLogo || session?.initialMatch?.homeLogo || '';
  const displayAwayLogo = detail?.awayLogo || session?.initialMatch?.awayLogo || '';
  const displayHomeScore = detail?.homeScore || session?.initialMatch?.homeScore || '–';
  const displayAwayScore = detail?.awayScore || session?.initialMatch?.awayScore || '–';
  const gameHome = detail?.gameHome ?? session?.initialMatch?.gameHome ?? '';
  const gameAway = detail?.gameAway ?? session?.initialMatch?.gameAway ?? '';
  const servingTeam = detail?.servingTeam ?? session?.initialMatch?.servingTeam ?? null;
  const clockLabel = detail?.clockLabel || session?.initialMatch?.clockLabel || '';
  const periods = detail?.periods?.length ? detail.periods : session?.initialMatch?.periods || [];
  const sportId = session?.initialMatch?.sportId || '';
  const sportLabel = session?.initialMatch?.sportLabel || 'Live';
  const isTennis = sportId === 'tennis' || sportId === 'table_tennis';
  const isCricket = sportId === 'cricket';
  const hasMatchHud = Boolean(displayHomeName && displayAwayName && session?.mode !== 'playlist');

  const homeCricket = isCricket ? splitCricketScore(displayHomeScore) : null;
  const awayCricket = isCricket ? splitCricketScore(displayAwayScore) : null;

  // Real feed recent/upcoming schedule form for either participant across loaded matches
  const relatedMatches = useMemo(() => {
    if (!displayHomeName || !displayAwayName || allMatches.length === 0) return [];
    const hLower = displayHomeName.toLowerCase();
    const aLower = displayAwayName.toLowerCase();
    return allMatches
      .filter((m) => {
        if (session?.matchId && m.id === session.matchId) return false;
        const mh = m.homeName.toLowerCase();
        const ma = m.awayName.toLowerCase();
        return mh === hLower || ma === hLower || mh === aLower || ma === aLower;
      })
      .slice(0, 4);
  }, [allMatches, displayHomeName, displayAwayName, session?.matchId]);

  if (!session) return null;

  const toggleFullscreen = () => {
    const el = stageRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const triggerNativePip = async () => {
    const videoEl = videoRef.current;
    if (!videoEl || !document.pictureInPictureEnabled) {
      onToggleMinimize();
      return;
    }
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await videoEl.requestPictureInPicture();
      }
    } catch {
      onToggleMinimize();
    }
  };

  const handleShare = async () => {
    const scoreStr = hasMatchHud
      ? isTennis && (gameHome || gameAway)
        ? `${displayHomeName} vs ${displayAwayName} (${gameHome}:${gameAway})`
        : `${displayHomeName} ${displayHomeScore} - ${displayAwayScore} ${displayAwayName}`
      : undefined;
    const result = await shareMatchDetails({
      title: session.title,
      subtitle: session.subtitle,
      scoreText: scoreStr,
    });
    if (result === 'copied') onNotify('Match link & score copied');
    else if (result === 'failed') onNotify('Unable to share on this browser');
  };

  // Gesture controls handlers on video stage
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!settings.gestureControls || minimized || !useBuiltInTvPlayer) return;
    if ((e.target as HTMLElement).closest('button, a')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const side: 'left' | 'right' = relX < rect.width / 2 ? 'left' : 'right';
    gestureRef.current = {
      side,
      startY: e.clientY,
      startVal: side === 'left' ? brightness : volume,
      moved: false,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!gestureRef.current || !settings.gestureControls) return;
    const dy = gestureRef.current.startY - e.clientY;
    if (Math.abs(dy) < 10 && !gestureRef.current.moved) return;
    gestureRef.current.moved = true;
    const delta = dy / 180;
    if (gestureRef.current.side === 'left') {
      const next = Math.max(0.45, Math.min(1.25, gestureRef.current.startVal + delta));
      setBrightness(next);
      setGestureBadge(`Brightness ${Math.round(((next - 0.45) / 0.8) * 100)}%`);
    } else {
      const next = Math.max(0, Math.min(1, gestureRef.current.startVal + delta));
      setVolume(next);
      if (videoRef.current) {
        videoRef.current.volume = next;
        videoRef.current.muted = next === 0;
      }
      setGestureBadge(`Volume ${Math.round(next * 100)}%`);
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!gestureRef.current) return;
    const { moved, side } = gestureRef.current;
    gestureRef.current = null;
    if (moved || (e.target as HTMLElement).closest('button, a')) return;

    const now = Date.now();
    if (lastTapRef.current && now - lastTapRef.current.time < 280 && lastTapRef.current.side === side) {
      lastTapRef.current = null;
      if (side === 'left' && videoRef.current) {
        videoRef.current.muted = !videoRef.current.muted;
        setGestureBadge(videoRef.current.muted ? 'Muted' : 'Unmuted');
      } else {
        toggleFullscreen();
      }
    } else {
      lastTapRef.current = { time: now, side };
    }
  };

  const homeFav = Boolean(
    displayHomeName &&
      favoriteNames.some((f) => f.toLowerCase() === displayHomeName.toLowerCase())
  );
  const awayFav = Boolean(
    displayAwayName &&
      favoriteNames.some((f) => f.toLowerCase() === displayAwayName.toLowerCase())
  );
  const canNativePip =
    settings.pipEnabled &&
    useBuiltInTvPlayer &&
    typeof document !== 'undefined' &&
    Boolean(document.pictureInPictureEnabled);

  return (
    <div
      className={
        minimized
          ? 'fixed bottom-24 left-3 right-3 sm:left-auto sm:right-5 lg:bottom-5 z-50 sm:w-[370px] pointer-events-auto'
          : 'fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end lg:items-center justify-center lg:p-6'
      }
      role="dialog"
      aria-modal={!minimized}
      aria-label={session.title}
    >
      <motion.div
        layout
        initial={{ y: 36, opacity: 0, scale: 0.97 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 30 }}
        className={
          minimized
            ? 'w-full apk-dock-3d rounded-2xl overflow-hidden flex items-center gap-3 p-2'
            : 'w-full lg:max-w-4xl max-h-[95vh] apk-card-3d rounded-t-3xl lg:rounded-2xl overflow-hidden flex flex-col'
        }
      >
        {!minimized && (
          <>
            <div className="lg:hidden pt-2.5 pb-1 flex justify-center">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-white/20" />
            </div>

            <div className="px-4 py-2.5 lg:py-3 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <h2 className="font-display text-xl font-bold tracking-wide text-slate-900 dark:text-white truncate">
                  {session.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {session.subtitle}
                  {detail?.venue ? ` · ${detail.venue}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleShare}
                  aria-label="Share match"
                  title="Share match"
                  className="apk-btn-3d min-h-[42px] min-w-[42px] rounded-xl text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                </button>

                {useBuiltInTvPlayer && (
                  <button
                    type="button"
                    onClick={onToggleAudioOnly}
                    aria-label={settings.audioOnly ? 'Show video feed' : 'Switch to Audio-Only mode'}
                    title={settings.audioOnly ? 'Show Video' : 'Audio-Only Data Saver'}
                    className={`min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center cursor-pointer ${
                      settings.audioOnly
                        ? 'apk-btn-emerald-3d text-slate-950'
                        : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <Headphones className="w-4 h-4" />
                  </button>
                )}

                {hasMatchHud && (
                  <button
                    type="button"
                    onClick={() => setShowHud((h) => !h)}
                    aria-label={showHud ? 'Hide live score overlay' : 'Show live score overlay'}
                    title={showHud ? 'Hide Score HUD' : 'Show Score HUD'}
                    className={`min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center cursor-pointer ${
                      showHud
                        ? 'apk-btn-emerald-3d text-slate-950'
                        : 'apk-btn-3d text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {showHud ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                )}

                {canNativePip && (
                  <button
                    type="button"
                    onClick={triggerNativePip}
                    aria-label="System Picture in Picture"
                    title="Floating PiP Window"
                    className="apk-btn-3d min-h-[42px] min-w-[42px] rounded-xl text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
                  >
                    <PictureInPicture className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={onToggleMinimize}
                  aria-label="Minimize to mini player"
                  title="In-app mini player"
                  className="apk-btn-3d min-h-[42px] min-w-[42px] rounded-xl text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <PictureInPicture2 className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close player"
                  className="apk-btn-3d min-h-[42px] min-w-[42px] rounded-xl text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
          </>
        )}

        {/* Video Container */}
        <div
          className={
            minimized ? 'w-28 shrink-0 rounded-xl overflow-hidden bg-black' : 'overflow-y-auto flex-1 pb-safe'
          }
        >
          <div
            ref={stageRef}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            style={{ filter: brightness !== 1 ? `brightness(${brightness})` : undefined }}
            className="relative w-full aspect-video bg-black flex items-center justify-center touch-pan-x"
          >
            {loadingDetail ? (
              <div className="flex flex-col items-center gap-2 text-slate-300">
                <RefreshCw className={`${minimized ? 'w-4 h-4' : 'w-7 h-7'} animate-spin text-emerald-400`} />
                {!minimized && <span className="text-sm font-medium">Connecting stream servers...</span>}
              </div>
            ) : activeServer && !streamError ? (
              useBuiltInTvPlayer ? (
                <>
                  <video
                    ref={videoRef}
                    controls={!minimized && !settings.audioOnly}
                    playsInline
                    autoPlay
                    className={`w-full h-full object-contain bg-black ${settings.audioOnly ? 'opacity-5' : ''}`}
                  />
                  {settings.audioOnly && !minimized && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950/80 text-white p-6 text-center">
                      <div className="apk-btn-emerald-3d w-14 h-14 rounded-2xl flex items-center justify-center text-slate-950">
                        <Headphones className="w-7 h-7" />
                      </div>
                      <div>
                        <div className="font-display text-xl font-bold">Audio-Only Commentary Mode</div>
                        <div className="text-xs text-slate-300 mt-1">
                          Saving mobile data · Live audio active
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onToggleAudioOnly}
                        className="apk-btn-3d min-h-[40px] px-4 rounded-xl text-xs font-bold text-white cursor-pointer"
                      >
                        Resume Video
                      </button>
                    </div>
                  )}
                  {!streamReady && !settings.audioOnly && (
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/55">
                      <RefreshCw className={`${minimized ? 'w-4 h-4' : 'w-7 h-7'} animate-spin text-cyan-400`} />
                      {!minimized && compatForced && (
                        <span className="text-[11px] font-medium text-cyan-200">
                          Optimizing stream compatibility...
                        </span>
                      )}
                    </div>
                  )}
                </>
              ) : isSafeHttpUrl(activeServer.playbackUrl) ? (
                <iframe
                  src={activeServer.playbackUrl}
                  title={session.title}
                  allowFullScreen
                  allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                  referrerPolicy="no-referrer"
                  className="w-full h-full border-0 bg-black"
                />
              ) : null
            ) : (
              <div className={`${minimized ? 'p-1' : 'px-6 max-w-md'} text-center flex flex-col items-center gap-2`}>
                <AlertCircle className={`${minimized ? 'w-5 h-5' : 'w-8 h-8'} text-amber-400`} />
                {!minimized && (
                  <>
                    <p className="text-sm text-slate-200">
                      {streamError || 'Broadcast feed is not live yet.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setReloadKey((k) => k + 1)}
                      className="apk-btn-emerald-3d min-h-[44px] px-5 rounded-xl text-slate-950 text-sm font-bold cursor-pointer"
                    >
                      Retry Stream
                    </button>
                  </>
                )}
              </div>
            )}

            {/* Gesture Brightness / Volume HUD Badge */}
            {!minimized && gestureBadge && (
              <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
                <div className="rounded-2xl bg-black/80 border border-white/15 px-4 py-2 text-sm font-mono font-bold text-white flex items-center gap-2">
                  {gestureBadge.startsWith('Brightness') ? (
                    <SunMedium className="w-4 h-4 text-amber-400" />
                  ) : gestureBadge.startsWith('Mute') ? (
                    <VolumeX className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-emerald-400" />
                  )}
                  <span>{gestureBadge}</span>
                </div>
              </div>
            )}

            {!minimized && failoverBanner && (
              <div className="pointer-events-none absolute bottom-3 left-3 z-20 rounded-xl bg-black/85 border border-emerald-500/40 px-3 py-1.5 text-xs font-semibold text-emerald-300">
                {failoverBanner}
              </div>
            )}

            {!minimized && showHud && hasMatchHud && (
              <div className="absolute top-0 left-0 right-0 z-10 pr-14">
                <StreamScoreHud
                  sportId={sportId}
                  sportLabel={sportLabel}
                  homeName={displayHomeName}
                  awayName={displayAwayName}
                  homeScore={displayHomeScore}
                  awayScore={displayAwayScore}
                  gameHome={gameHome}
                  gameAway={gameAway}
                  servingTeam={servingTeam}
                  clockLabel={clockLabel}
                  periods={periods}
                />
              </div>
            )}

            {!minimized && activeServer && !loadingDetail && (
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                className="absolute top-3 right-3 z-20 min-h-[40px] min-w-[40px] rounded-xl bg-black/70 border border-white/15 border-b-[3px] border-b-black/80 text-white hover:bg-black/90 flex items-center justify-center cursor-pointer"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            )}
          </div>

          {!minimized && (
            <div className="p-4 flex flex-col gap-4">
              {settings.gestureControls && useBuiltInTvPlayer && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
                  <span>Gestures: Swipe left for brightness · Swipe right for volume · Double-tap fullscreen</span>
                  {settings.dataSaver && (
                    <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                      Data Saver On
                    </span>
                  )}
                </div>
              )}

              {servers.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
                      {isPlaylistMode ? 'Player' : 'Streams'}
                    </span>
                    {servers.map((srv, idx) => (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => {
                          setStreamError(null);
                          setFailoverBanner(null);
                          setActiveServerIdx(idx);
                        }}
                        className={`min-h-[42px] px-4 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                          idx === activeServerIdx
                            ? 'apk-btn-emerald-3d text-slate-950'
                            : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {srv.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    {detail?.trackerUrl && (
                      <button
                        type="button"
                        onClick={() => setShowTracker((s) => !s)}
                        className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                          showTracker
                            ? 'apk-btn-emerald-3d text-slate-950'
                            : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <Activity className="w-3.5 h-3.5" />
                        <span>{showTracker ? 'Hide Live Tracker' : 'Live Match Tracker'}</span>
                      </button>
                    )}

                    {/* Only offer external player link for non-playlist web match embeds if needed; playlists always play strictly in-app */}
                    {!isPlaylistMode && activeServer && !activeServer.isHls && isSafeHttpUrl(activeServer.playbackUrl) && (
                      <a
                        href={activeServer.playbackUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="apk-btn-3d min-h-[42px] px-3.5 rounded-xl text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open Player</span>
                      </a>
                    )}
                  </div>
                </div>
              )}

              {showTracker && detail?.trackerUrl && isSafeHttpUrl(detail.trackerUrl) && (
                <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-[#0A0D12] h-72">
                  <iframe
                    src={detail.trackerUrl}
                    title="Live Match Tracker"
                    referrerPolicy="no-referrer"
                    className="w-full h-full border-0"
                  />
                </div>
              )}

              {/* Sport-wise Live Match Summary + Follow Favorites + Venue */}
              {(displayHomeName || displayAwayName) && (
                <div className="apk-well-3d rounded-2xl p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <TeamBadge name={displayHomeName} logoUrl={displayHomeLogo} size="md" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {displayHomeName}
                          {servingTeam === 'home' && (
                            <span className="ml-1.5 text-[10px] font-mono text-emerald-500">
                              {getSportActiveLabel(sportId)}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleFavoriteName(displayHomeName)}
                          className="text-[11px] text-slate-500 dark:text-slate-400 hover:text-emerald-500 flex items-center gap-1 cursor-pointer mt-0.5"
                        >
                          <Star
                            className={`w-3 h-3 ${homeFav ? 'fill-amber-400 text-amber-400' : ''}`}
                          />
                          <span>{homeFav ? 'Following' : 'Follow'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="font-mono tabular-nums text-base sm:text-lg font-bold text-emerald-600 dark:text-emerald-400 shrink-0 text-center">
                      {isTennis && (gameHome || gameAway)
                        ? `${gameHome || '0'} : ${gameAway || '0'}`
                        : isCricket
                          ? `${homeCricket?.runs || '–'} vs ${awayCricket?.runs || '–'}`
                          : `${displayHomeScore} : ${displayAwayScore}`}
                      {isCricket && (homeCricket?.crr || awayCricket?.crr) && (
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
                          CRR {servingTeam === 'away' ? awayCricket?.crr || homeCricket?.crr : homeCricket?.crr || awayCricket?.crr}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-2 min-w-0 flex-1">
                      <div className="min-w-0 text-right">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {servingTeam === 'away' && (
                            <span className="mr-1.5 text-[10px] font-mono text-emerald-500">
                              {getSportActiveLabel(sportId)}
                            </span>
                          )}
                          {displayAwayName}
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleFavoriteName(displayAwayName)}
                          className="text-[11px] text-slate-500 dark:text-slate-400 hover:text-emerald-500 inline-flex items-center gap-1 cursor-pointer mt-0.5"
                        >
                          <span>{awayFav ? 'Following' : 'Follow'}</span>
                          <Star
                            className={`w-3 h-3 ${awayFav ? 'fill-amber-400 text-amber-400' : ''}`}
                          />
                        </button>
                      </div>
                      <TeamBadge name={displayAwayName} logoUrl={displayAwayLogo} size="md" />
                    </div>
                  </div>

                  {periods.length > 0 && (
                    <div className="pt-3 border-t border-slate-200 dark:border-white/[0.06] flex items-center gap-4 overflow-x-auto no-scrollbar text-xs">
                      {periods.map((p, idx) => (
                        <div
                          key={idx}
                          className="shrink-0 flex items-center gap-1.5 font-mono tabular-nums text-slate-700 dark:text-slate-300"
                        >
                          <span className="text-slate-400 dark:text-slate-500">
                            {getPeriodLabel(sportId, p.period)}
                          </span>
                          <span className="font-semibold">
                            {p.home}-{p.away}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {(detail?.venue || detail?.matchStatus || detail?.description) && (
                    <div className="pt-2.5 border-t border-slate-200 dark:border-white/[0.06] flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      {detail.venue && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-emerald-500" />
                          <span>{detail.venue}</span>
                        </span>
                      )}
                      {detail.matchStatus && <span>Status: {detail.matchStatus}</span>}
                      {detail.description && <span className="truncate">{detail.description}</span>}
                    </div>
                  )}
                </div>
              )}

              {/* Other Recent / Upcoming Matches for Either Participant from Live Feed */}
              {relatedMatches.length > 0 && (
                <div className="flex flex-col gap-2">
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Other Matches in Current Feed
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {relatedMatches.map((rm) => (
                      <div
                        key={rm.id}
                        className="apk-well-3d rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white truncate">
                            {rm.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {rm.tournament}
                          </div>
                        </div>
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                          {rm.homeScore}:{rm.awayScore}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {session.mode === 'playlist' && (
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Tv className="w-4 h-4 shrink-0 text-cyan-400" />
                  <span>Playing inside JK Sport TV encrypted player · E2EE token vault active.</span>
                </div>
              )}
            </div>
          )}
        </div>

        {minimized && (
          <>
            <button
              type="button"
              onClick={onToggleMinimize}
              className="min-w-0 flex-1 text-left cursor-pointer"
            >
              <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                {session.title}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {session.subtitle}
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onToggleMinimize}
                aria-label="Expand player"
                className="apk-btn-3d min-h-[40px] min-w-[40px] rounded-xl text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close mini player"
                className="apk-btn-3d min-h-[40px] min-w-[40px] rounded-xl text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
};
