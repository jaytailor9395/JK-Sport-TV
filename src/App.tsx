import {
  BellRing,
  Bookmark,
  Eye,
  EyeOff,
  Flame,
  Headphones,
  LayoutGrid,
  ListOrdered,
  Menu,
  Mic,
  MicOff,
  MonitorPlay,
  Moon,
  Play,
  RefreshCw,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  Tv,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { JkBrandLogo } from './components/JkBrandLogo';
import { LiveLineupOrganizer } from './components/LiveLineupOrganizer';
import { LiveStreamTile } from './components/LiveStreamTile';
import { MatchCard } from './components/MatchCard';
import { type FrontStreamOption, SettingsPanel } from './components/SettingsPanel';
import { SplashScreen } from './components/SplashScreen';
import { SportIcon } from './components/SportIcon';
import { SpotlightCarousel } from './components/SpotlightCarousel';
import { StreamPlayerModal } from './components/StreamPlayerModal';
import { TeamBadge } from './components/TeamBadge';
import { TournamentGroup } from './components/TournamentGroup';
import {
  type AppSettings,
  type AppTab,
  DEFAULT_APP_SETTINGS,
  type FeaturedEvent,
  type MatchItem,
  type MatchReminder,
  type MultiViewLayout,
  type PlayerSession,
  type ScheduleFilter,
  type SportSummary,
  type ThemeMode,
  type TvChannel,
} from './types';
import { fetchApiJson } from './utils/api';
import {
  getSmartSearchSuggestions,
  getSuggestedMatches,
  matchesFavoriteQuery,
} from './utils/sportHelpers';

const SAVED_STORAGE_KEY = 'arena24_saved_matches_v1';
const ENABLED_SPORTS_KEY = 'arena24_enabled_sports_v1';
const DEFAULT_SPORT_KEY = 'arena24_default_sport_v1';
const THEME_STORAGE_KEY = 'arena24_theme_v1';
const FRONT_STREAMS_KEY = 'arena24_front_streams_v1';
const AUTOSTREAM_OFF_MIGRATED_KEY = 'jksport_autostream_off_v2';
const PINNED_STREAMS_KEY = 'arena24_pinned_streams_v1';
const SHOW_FRONT_HUD_KEY = 'arena24_show_front_hud_v1';
const SETTINGS_STORAGE_KEY = 'jksport_settings_v1';
const FAVORITES_STORAGE_KEY = 'jksport_favorites_v1';
const REMINDERS_STORAGE_KEY = 'jksport_reminders_v1';

const FRONT_STREAM_OPTIONS: Array<{ id: FrontStreamOption; label: string }> = [
  { id: 'off', label: 'Off' },
  { id: '1', label: '1' },
  { id: '2', label: '2' },
  { id: '3', label: '3' },
  { id: '4', label: '4' },
  { id: '6', label: '6' },
  { id: 'auto', label: 'All Live' },
];

const ALL_SPORTS_FALLBACK: SportSummary[] = [
  { id: 'tennis', label: 'Tennis', group: 'court', totalCount: 0, liveCount: 0 },
  { id: 'cricket', label: 'Cricket', group: 'popular', totalCount: 0, liveCount: 0 },
  { id: 'football', label: 'Football', group: 'popular', totalCount: 0, liveCount: 0 },
  { id: 'basketball', label: 'Basketball', group: 'court', totalCount: 0, liveCount: 0 },
  { id: 'volleyball', label: 'Volleyball', group: 'court', totalCount: 0, liveCount: 0 },
  { id: 'hockey', label: 'Hockey', group: 'popular', totalCount: 0, liveCount: 0 },
  { id: 'handball', label: 'Handball', group: 'court', totalCount: 0, liveCount: 0 },
  { id: 'ufc', label: 'UFC', group: 'combat', totalCount: 0, liveCount: 0 },
  { id: 'boxing', label: 'Boxing', group: 'combat', totalCount: 0, liveCount: 0 },
  { id: 'snooker', label: 'Snooker', group: 'precision', totalCount: 0, liveCount: 0 },
  { id: 'baseball', label: 'Baseball', group: 'popular', totalCount: 0, liveCount: 0 },
  { id: 'rugby', label: 'Rugby', group: 'popular', totalCount: 0, liveCount: 0 },
  { id: 'american_football', label: 'American Football', group: 'popular', totalCount: 0, liveCount: 0 },
  { id: 'australian_rules', label: 'Aussie Rules', group: 'popular', totalCount: 0, liveCount: 0 },
  { id: 'table_tennis', label: 'Table Tennis', group: 'court', totalCount: 0, liveCount: 0 },
  { id: 'billiards', label: 'Billiards', group: 'precision', totalCount: 0, liveCount: 0 },
  { id: 'darts', label: 'Darts', group: 'precision', totalCount: 0, liveCount: 0 },
];

function isSameLocalDay(iso: string, offsetDays: number): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const target = new Date();
  target.setDate(target.getDate() + offsetDays);
  return (
    d.getFullYear() === target.getFullYear() &&
    d.getMonth() === target.getMonth() &&
    d.getDate() === target.getDate()
  );
}

interface SpeechRecognitionAlternativeLike {
  transcript?: string;
}

interface SpeechRecognitionResultLike {
  0?: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results?: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppSettings>;
        return { ...DEFAULT_APP_SETTINGS, ...parsed };
      }
    } catch {
      // fallback
    }
    return DEFAULT_APP_SETTINGS;
  });

  const [enabledSports, setEnabledSports] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(ENABLED_SPORTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.filter((x): x is string => typeof x === 'string');
        }
      }
    } catch {
      // fallback
    }
    return ['tennis'];
  });

  const [defaultSport, setDefaultSport] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(DEFAULT_SPORT_KEY);
      if (saved) return saved;
    } catch {
      // fallback
    }
    return 'tennis';
  });

  const [selectedSport, setSelectedSport] = useState<string>(() => {
    try {
      const rawEnabled = localStorage.getItem(ENABLED_SPORTS_KEY);
      const parsedEnabled = rawEnabled ? (JSON.parse(rawEnabled) as string[]) : ['tennis'];
      const savedDefault = localStorage.getItem(DEFAULT_SPORT_KEY) || 'tennis';
      if (Array.isArray(parsedEnabled) && parsedEnabled.length > 0) {
        if (parsedEnabled.includes(savedDefault)) return savedDefault;
        return parsedEnabled.length === 1 ? parsedEnabled[0] : 'all';
      }
    } catch {
      // fallback
    }
    return 'tennis';
  });

  const [frontStreamLimit, setFrontStreamLimit] = useState<FrontStreamOption>(() => {
    try {
      const migrated = localStorage.getItem(AUTOSTREAM_OFF_MIGRATED_KEY);
      if (migrated !== '1') {
        localStorage.setItem(AUTOSTREAM_OFF_MIGRATED_KEY, '1');
        localStorage.setItem(FRONT_STREAMS_KEY, 'off');
        return 'off';
      }
      const saved = localStorage.getItem(FRONT_STREAMS_KEY) as FrontStreamOption | null;
      if (saved && ['off', '1', '2', '3', '4', '6', 'auto'].includes(saved)) {
        return saved;
      }
    } catch {
      // fallback
    }
    return 'off';
  });

  const [pinnedStreamIds, setPinnedStreamIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(PINNED_STREAMS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          return Array.from(new Set(parsed.filter((x): x is string => typeof x === 'string')));
        }
      }
    } catch {
      // fallback
    }
    return [];
  });

  const [favoriteNames, setFavoriteNames] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          return parsed.filter((x): x is string => typeof x === 'string' && x.trim().length >= 2);
        }
      }
    } catch {
      // fallback
    }
    return [];
  });

  const [reminders, setReminders] = useState<MatchReminder[]>(() => {
    try {
      const raw = localStorage.getItem(REMINDERS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          return parsed.filter(
            (r): r is MatchReminder =>
              Boolean(r && typeof r === 'object' && 'matchId' in r && 'title' in r)
          );
        }
      }
    } catch {
      // fallback
    }
    return [];
  });

  const [unmutedStreamId, setUnmutedStreamId] = useState<string | null>(null);
  const [showFrontHud, setShowFrontHud] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(SHOW_FRONT_HUD_KEY);
      return saved === 'false' ? false : true;
    } catch {
      return true;
    }
  });
  const [tileHudOverrides, setTileHudOverrides] = useState<Record<string, boolean>>({});
  const [draggedTileId, setDraggedTileId] = useState<string | null>(null);
  const [lineupModalOpen, setLineupModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('matches');
  const [scheduleFilter, setScheduleFilter] = useState<ScheduleFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);
  const [sportLimitNotice, setSportLimitNotice] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeAlertReminder, setActiveAlertReminder] = useState<MatchReminder | null>(null);

  const [sports, setSports] = useState<SportSummary[]>(ALL_SPORTS_FALLBACK);
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [allEnabledMatches, setAllEnabledMatches] = useState<MatchItem[]>([]);
  const [featuredEvents, setFeaturedEvents] = useState<FeaturedEvent[]>([]);
  const [tvChannels, setTvChannels] = useState<TvChannel[]>(() => {
    try {
      const raw = localStorage.getItem('jksport_tv_cache_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed as TvChannel[];
        }
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [selectedCountry, setSelectedCountry] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState('');

  const [loadingMatches, setLoadingMatches] = useState(true);
  const [loadingTv, setLoadingTv] = useState(false);
  const [matchesError, setMatchesError] = useState<string | null>(null);
  const [tvError, setTvError] = useState<string | null>(null);
  const tvInFlightRef = useRef<Promise<void> | null>(null);

  const [savedMatches, setSavedMatches] = useState<MatchItem[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as MatchItem[]) : [];
    } catch {
      return [];
    }
  });

  const [playerSession, setPlayerSession] = useState<PlayerSession | null>(null);
  const [playerMinimized, setPlayerMinimized] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const mainRef = useRef<HTMLElement | null>(null);
  const lastSyncMsRef = useRef<number>(Date.now());
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  }, [activeTab]);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(ENABLED_SPORTS_KEY, JSON.stringify(enabledSports));
      localStorage.setItem(DEFAULT_SPORT_KEY, defaultSport);
    } catch {
      // ignore
    }
  }, [enabledSports, defaultSport]);

  useEffect(() => {
    try {
      localStorage.setItem(FRONT_STREAMS_KEY, frontStreamLimit);
      localStorage.setItem(PINNED_STREAMS_KEY, JSON.stringify(pinnedStreamIds));
      localStorage.setItem(SHOW_FRONT_HUD_KEY, String(showFrontHud));
    } catch {
      // ignore
    }
  }, [frontStreamLimit, pinnedStreamIds, showFrontHud]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favoriteNames));
    } catch {
      // ignore
    }
  }, [favoriteNames]);

  useEffect(() => {
    try {
      localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(reminders));
    } catch {
      // ignore
    }
  }, [reminders]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedMatches));
    } catch {
      // ignore
    }
  }, [savedMatches]);

  useEffect(() => {
    if (enabledSports.length === 0) return;
    if (!enabledSports.includes(defaultSport)) {
      setDefaultSport(enabledSports[0]);
    }
    if (selectedSport === 'all' && enabledSports.length === 1) {
      setSelectedSport(enabledSports[0]);
    } else if (selectedSport !== 'all' && !enabledSports.includes(selectedSport)) {
      setSelectedSport(enabledSports.length === 1 ? enabledSports[0] : 'all');
    }
  }, [enabledSports, defaultSport, selectedSport]);

  const updateSetting = useCallback(<K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }, []);

  const resetAllSettings = useCallback(() => {
    setSettings(DEFAULT_APP_SETTINGS);
    setTheme('dark');
    setEnabledSports(['tennis']);
    setDefaultSport('tennis');
    setSelectedSport('tennis');
    setFrontStreamLimit('4');
    setShowFrontHud(true);
    setTileHudOverrides({});
    notify('All settings reset to default (Tennis startup)');
  }, [notify]);

  const visibleSports = useMemo(() => {
    const enabledSet = new Set(enabledSports);
    return sports.filter((s) => enabledSet.has(s.id));
  }, [sports, enabledSports]);

  const loadSportsSummary = useCallback(async (force = false) => {
    try {
      const data = await fetchApiJson<{ categories?: SportSummary[] }>(
        `/api/sports${force ? '?refresh=1' : ''}`
      );
      if (Array.isArray(data.categories) && data.categories.length > 0) {
        setSports(data.categories);
      }
    } catch {
      // retain existing
    }
  }, []);

  const loadMatches = useCallback(
    async (sportScope: string, enabledList: string[], force = false) => {
      setLoadingMatches(true);
      setMatchesError(null);
      try {
        const refreshParam = force ? 'refresh=1' : '';
        const path =
          sportScope === 'all'
            ? `/api/matches/selected?sports=${encodeURIComponent(enabledList.join(','))}${
                refreshParam ? `&${refreshParam}` : ''
              }`
            : `/api/matches/${encodeURIComponent(sportScope)}${
                refreshParam ? `?${refreshParam}` : ''
              }`;
        const data = await fetchApiJson<{ items?: MatchItem[] }>(path);
        const loaded = Array.isArray(data.items) ? data.items : [];
        setMatches(loaded);
        if (sportScope === 'all' || enabledList.length === 1) {
          setAllEnabledMatches(loaded);
        } else {
          const allPath = `/api/matches/selected?sports=${encodeURIComponent(
            enabledList.join(',')
          )}${refreshParam ? `&${refreshParam}` : ''}`;
          fetchApiJson<{ items?: MatchItem[] }>(allPath)
            .then((allData) => {
              if (allData && Array.isArray(allData.items)) {
                setAllEnabledMatches(allData.items);
              }
            })
            .catch(() => {});
        }
        lastSyncMsRef.current = Date.now();
        setLastSyncedAt(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        );
      } catch {
        setMatchesError('Unable to load live matches right now. Tap Retry to reconnect.');
      } finally {
        setLoadingMatches(false);
      }
    },
    []
  );

  const loadFeatured = useCallback(async (force = false) => {
    try {
      const data = await fetchApiJson<{ items?: FeaturedEvent[] }>(
        `/api/featured${force ? '?refresh=1' : ''}`
      );
      if (Array.isArray(data.items)) {
        setFeaturedEvents(data.items);
      }
    } catch {
      // optional
    }
  }, []);

  const loadTvChannels = useCallback(async (force = false) => {
    if (tvInFlightRef.current) {
      return tvInFlightRef.current;
    }
    const task = (async () => {
      setLoadingTv(true);
      setTvError(null);
      try {
        const data = await fetchApiJson<{ channels?: TvChannel[] }>(
          `/api/tv${force ? '?refresh=1' : ''}`
        );
        const list = Array.isArray(data.channels) ? data.channels : [];
        if (list.length > 0) {
          setTvChannels(list);
          try {
            localStorage.setItem('jksport_tv_cache_v1', JSON.stringify(list));
          } catch {
            // ignore storage quota
          }
        }
      } catch {
        setTvChannels((current) => {
          if (current.length === 0) {
            setTvError('Unable to load Live TV channels right now.');
          }
          return current;
        });
      } finally {
        setLoadingTv(false);
        tvInFlightRef.current = null;
      }
    })();
    tvInFlightRef.current = task;
    return task;
  }, []);

  useEffect(() => {
    loadSportsSummary(false);
    loadFeatured(false);
    const tvWarmTimer = window.setTimeout(() => {
      void loadTvChannels(false);
    }, 300);
    return () => window.clearTimeout(tvWarmTimer);
  }, [loadSportsSummary, loadFeatured, loadTvChannels]);

  useEffect(() => {
    if (activeTab === 'matches') {
      loadMatches(selectedSport, enabledSports, false);
    } else if (activeTab === 'tv' && (tvChannels.length === 0 || tvError)) {
      void loadTvChannels(true);
    }
  }, [activeTab, selectedSport, enabledSports, loadMatches, loadTvChannels, tvChannels.length, tvError]);

  // Configurable Auto-Sync Interval (15s / 30s / 60s / Off)
  useEffect(() => {
    if (settings.syncIntervalSec === 0 || activeTab !== 'matches') return;
    const ms = settings.syncIntervalSec * 1000;
    const id = window.setInterval(() => {
      loadMatches(selectedSport, enabledSports, true);
      loadSportsSummary(true);
    }, ms);
    return () => window.clearInterval(id);
  }, [settings.syncIntervalSec, activeTab, selectedSport, enabledSports, loadMatches, loadSportsSummary]);

  // Foreground wakeup sync
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastSyncMsRef.current > 45000) {
        loadSportsSummary(true);
        loadFeatured(true);
        loadMatches(selectedSport, enabledSports, true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [selectedSport, enabledSports, loadMatches, loadSportsSummary, loadFeatured]);

  // Reminder Watcher (checks every 20s whether any reminded match starts within 5 min or went live)
  useEffect(() => {
    if (!settings.remindersEnabled || reminders.length === 0) return;

    const checkReminders = () => {
      const now = Date.now();
      const liveById = new Map<string, MatchItem>();
      for (const m of allEnabledMatches) liveById.set(m.id, m);
      for (const m of matches) liveById.set(m.id, m);

      let updated = false;
      const nextReminders = reminders.map((rem) => {
        if (rem.notified) return rem;
        const matchObj = liveById.get(rem.matchId);
        const startMs = Date.parse(rem.startIso);
        const within5Min = !Number.isNaN(startMs) && startMs - now <= 5 * 60 * 1000 && now - startMs <= 30 * 60 * 1000;
        const justWentLive = matchObj?.status === 'live';

        if (justWentLive || within5Min) {
          updated = true;
          setActiveAlertReminder(rem);
          if (
            settings.notificationsAllowed &&
            typeof Notification !== 'undefined' &&
            Notification.permission === 'granted'
          ) {
            try {
              new Notification(`JK Sport TV: ${rem.title}`, {
                body: justWentLive
                  ? `${rem.sportLabel} match is LIVE now!`
                  : `${rem.sportLabel} match starting soon`,
                icon: '/icon.svg',
              });
            } catch {
              // ignore notification error in sandboxed frames
            }
          }
          return { ...rem, notified: true };
        }
        return rem;
      });

      if (updated) {
        setReminders(nextReminders);
      }
    };

    checkReminders();
    const id = window.setInterval(checkReminders, 20000);
    return () => window.clearInterval(id);
  }, [
    settings.remindersEnabled,
    settings.notificationsAllowed,
    reminders,
    allEnabledMatches,
    matches,
  ]);

  // Android TV / D-Pad Keyboard Remote Tab Navigation
  useEffect(() => {
    if (!settings.tvRemoteMode) return;
    const order: AppTab[] = ['matches', 'tv', 'saved', 'settings'];
    const onKeyDown = (e: KeyboardEvent) => {
      if (playerSession || lineupModalOpen || drawerOpen) return;
      const activeEl = document.activeElement;
      if (activeEl && ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeEl.tagName)) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const idx = order.indexOf(activeTab);
        const nextIdx =
          e.key === 'ArrowRight'
            ? (idx + 1) % order.length
            : (idx - 1 + order.length) % order.length;
        setActiveTab(order[nextIdx]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settings.tvRemoteMode, activeTab, playerSession, lineupModalOpen, drawerOpen]);

  const handleVoiceSearch = () => {
    if (voiceListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setVoiceListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      notify('Voice search is unavailable in this browser');
      return;
    }

    try {
      const rec = new SpeechRec();
      recognitionRef.current = rec;
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setVoiceListening(true);
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript?.trim() || '';
        if (transcript) {
          setSearchQuery(transcript);
          setMobileSearchOpen(true);
          notify(`Searching "${transcript}"`);
        }
      };
      rec.onerror = () => {
        setVoiceListening(false);
        notify('Voice recognition unavailable');
      };
      rec.onend = () => {
        setVoiceListening(false);
      };
      rec.start();
    } catch {
      setVoiceListening(false);
      notify('Could not start voice search');
    }
  };

  const handleManualRefresh = () => {
    loadSportsSummary(true);
    loadFeatured(true);
    if (activeTab === 'tv') {
      loadTvChannels(true);
    } else {
      loadMatches(selectedSport, enabledSports, true);
    }
  };

  const savedIds = useMemo(() => new Set(savedMatches.map((m) => m.id)), [savedMatches]);
  const pinnedIdSet = useMemo(() => new Set(pinnedStreamIds), [pinnedStreamIds]);
  const reminderIdSet = useMemo(() => new Set(reminders.map((r) => r.matchId)), [reminders]);

  const toggleSaveMatch = useCallback((match: MatchItem) => {
    setSavedMatches((prev) => {
      const exists = prev.some((m) => m.id === match.id);
      if (exists) return prev.filter((m) => m.id !== match.id);
      return [match, ...prev];
    });
  }, []);

  const togglePinMatch = useCallback((match: MatchItem) => {
    setPinnedStreamIds((prev) => {
      if (prev.includes(match.id)) return prev.filter((id) => id !== match.id);
      return [...prev, match.id];
    });
    setFrontStreamLimit((cur) => (cur === 'off' ? '4' : cur));
  }, []);

  const toggleReminder = useCallback(
    (match: MatchItem) => {
      setReminders((prev) => {
        const exists = prev.some((r) => r.matchId === match.id);
        if (exists) {
          notify('Reminder removed');
          return prev.filter((r) => r.matchId !== match.id);
        }
        notify(`Reminder set for ${match.title}`);
        return [
          {
            matchId: match.id,
            title: match.title,
            sportLabel: match.sportLabel,
            startIso: match.startIso,
            notified: false,
          },
          ...prev,
        ];
      });
    },
    [notify]
  );

  const handleToggleFavoriteName = useCallback(
    (name: string) => {
      const clean = name.trim();
      if (clean.length < 2) return;
      setFavoriteNames((prev) => {
        const exists = prev.some((f) => f.toLowerCase() === clean.toLowerCase());
        if (exists) {
          notify(`Unfollowed ${clean}`);
          return prev.filter((f) => f.toLowerCase() !== clean.toLowerCase());
        }
        notify(`Following ${clean}`);
        return [clean, ...prev];
      });
    },
    [notify]
  );

  const handleEnableBrowserNotifications = async () => {
    if (typeof Notification === 'undefined') {
      notify('System notifications unsupported in this browser');
      return;
    }
    if (settings.notificationsAllowed) {
      updateSetting('notificationsAllowed', false);
      return;
    }
    try {
      const res = await Notification.requestPermission();
      if (res === 'granted') {
        updateSetting('notificationsAllowed', true);
        notify('System alerts enabled');
      } else {
        notify('Notification permission denied by browser');
      }
    } catch {
      notify('Unable to request notification permission');
    }
  };

  const toggleSportVisibility = (sportId: string) => {
    setSportLimitNotice(null);
    setEnabledSports((prev) => {
      const exists = prev.includes(sportId);
      if (exists) {
        if (prev.length === 1) {
          setSportLimitNotice('At least 1 sport must remain active.');
          return prev;
        }
        return prev.filter((id) => id !== sportId);
      }
      return [...prev, sportId];
    });
  };

  const applySportPreset = (presetIds: string[], nextDefault: string) => {
    setSportLimitNotice(null);
    setEnabledSports(presetIds);
    setDefaultSport(nextDefault);
    setSelectedSport(presetIds.length === 1 ? presetIds[0] : nextDefault);
  };

  const filteredMatches = useMemo(() => {
    const enabledSet = new Set(enabledSports);
    const q = searchQuery.trim().toLowerCase();
    return matches.filter((m) => {
      if (!enabledSet.has(m.sportId)) return false;
      if (scheduleFilter === 'live' && m.status !== 'live') return false;
      if (scheduleFilter === 'today' && m.status !== 'live' && !isSameLocalDay(m.startIso, 0)) {
        return false;
      }
      if (scheduleFilter === 'tomorrow' && !isSameLocalDay(m.startIso, 1)) {
        return false;
      }
      if (q) {
        const hay = `${m.title} ${m.tournament} ${m.sportLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [matches, enabledSports, scheduleFilter, searchQuery]);

  const liveMatchesList = useMemo(
    () => filteredMatches.filter((m) => m.status === 'live'),
    [filteredMatches]
  );

  // Favorite teams/players live or upcoming across enabled categories
  const followingMatches = useMemo(() => {
    if (!settings.favoritesEnabled || favoriteNames.length === 0) return [];
    const pool = allEnabledMatches.length > 0 ? allEnabledMatches : matches;
    const seen = new Set<string>();
    const out: MatchItem[] = [];
    for (const m of pool) {
      if (!seen.has(m.id) && matchesFavoriteQuery(m, favoriteNames)) {
        seen.add(m.id);
        out.push(m);
      }
    }
    return out.slice(0, 6);
  }, [settings.favoritesEnabled, favoriteNames, allEnabledMatches, matches]);

  // Pro Suggested Matches ranked across Favorites, Live Thrillers, Big Events & Kickoffs
  const suggestedMatches = useMemo(() => {
    const pool = filteredMatches.length > 0 ? filteredMatches : allEnabledMatches;
    return getSuggestedMatches(pool, favoriteNames, savedIds, 8);
  }, [filteredMatches, allEnabledMatches, favoriteNames, savedIds]);

  const smartSearchPills = useMemo(() => {
    const pool = allEnabledMatches.length > 0 ? allEnabledMatches : matches;
    return getSmartSearchSuggestions(pool, favoriteNames, searchQuery, 6);
  }, [allEnabledMatches, matches, favoriteNames, searchQuery]);

  const allCategoryLiveMatches = useMemo(() => {
    const enabledSet = new Set(enabledSports);
    const source = allEnabledMatches.length > 0 ? allEnabledMatches : matches;
    const map = new Map<string, MatchItem>();
    for (const m of source) {
      if (m.status === 'live' && enabledSet.has(m.sportId)) {
        map.set(m.id, m);
      }
    }
    for (const m of matches) {
      if (m.status === 'live' && enabledSet.has(m.sportId)) {
        map.set(m.id, m);
      }
    }
    return Array.from(map.values());
  }, [allEnabledMatches, matches, enabledSports]);

  const frontLiveStreams = useMemo(() => {
    if (frontStreamLimit === 'off' || scheduleFilter === 'tomorrow') return [];

    if (pinnedStreamIds.length > 0) {
      const liveMap = new Map<string, MatchItem>();
      for (const m of allCategoryLiveMatches) {
        liveMap.set(m.id, m);
      }
      const selectedLive: MatchItem[] = [];
      const seenPinned = new Set<string>();
      for (const id of pinnedStreamIds) {
        if (seenPinned.has(id)) continue;
        const match = liveMap.get(id);
        if (match) {
          seenPinned.add(id);
          selectedLive.push(match);
        }
      }
      if (selectedLive.length > 0) {
        return selectedLive.slice(0, 12);
      }
    }

    const maxCount =
      frontStreamLimit === 'auto' ? Math.min(liveMatchesList.length, 12) : Number(frontStreamLimit);
    if (!maxCount || liveMatchesList.length === 0) return [];
    return liveMatchesList.slice(0, maxCount);
  }, [frontStreamLimit, scheduleFilter, liveMatchesList, allCategoryLiveMatches, pinnedStreamIds]);

  const frontSlotNumberMap = useMemo(() => {
    const map = new Map<string, number>();
    frontLiveStreams.forEach((m, idx) => map.set(m.id, idx + 1));
    return map;
  }, [frontLiveStreams]);

  const handleToggleGlobalHud = useCallback(() => {
    setShowFrontHud((prev) => {
      const next = !prev;
      setTileHudOverrides({});
      return next;
    });
  }, []);

  const handleToggleTileHud = useCallback(
    (matchId: string) => {
      setTileHudOverrides((prev) => {
        const current = prev[matchId] ?? showFrontHud;
        return { ...prev, [matchId]: !current };
      });
    },
    [showFrontHud]
  );

  const handleMoveToSlot = useCallback(
    (matchId: string, targetIndex: number) => {
      setPinnedStreamIds((prev) => {
        const base =
          prev.length > 0 ? [...prev] : frontLiveStreams.map((m) => m.id);
        const existingIdx = base.indexOf(matchId);
        if (existingIdx !== -1) {
          base.splice(existingIdx, 1);
        }
        const boundedIdx = Math.max(0, Math.min(targetIndex, base.length));
        base.splice(boundedIdx, 0, matchId);
        return base;
      });
      setFrontStreamLimit((cur) => (cur === 'off' ? 'auto' : cur));
    },
    [frontLiveStreams]
  );

  const handleToggleMatchInLineup = useCallback((matchId: string) => {
    setPinnedStreamIds((prev) => {
      if (prev.includes(matchId)) {
        return prev.filter((id) => id !== matchId);
      }
      return [...prev, matchId];
    });
    setFrontStreamLimit((cur) => (cur === 'off' ? 'auto' : cur));
  }, []);

  // Multi-View grid classes respecting Master 1+N / Auto / 2-Col / 3-Col
  const frontGridClass = useMemo(() => {
    const n = frontLiveStreams.length;
    if (n <= 1) return 'grid-cols-1 max-w-3xl';
    if (settings.multiViewLayout === 'master') {
      return 'grid-cols-1 lg:grid-cols-2';
    }
    if (settings.multiViewLayout === 'split2') {
      return 'grid-cols-1 sm:grid-cols-2';
    }
    if (settings.multiViewLayout === 'compact') {
      return 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3';
    }
    if (n === 2) return 'grid-cols-1 md:grid-cols-2';
    if (n === 3) return 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3';
    if (n === 4) return 'grid-cols-1 sm:grid-cols-2';
    return 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3';
  }, [frontLiveStreams.length, settings.multiViewLayout]);

  const spotlightMatches = useMemo(() => liveMatchesList.slice(0, 6), [liveMatchesList]);

  const tournamentGroups = useMemo(() => {
    const map = new Map<
      string,
      { tournament: string; sportId: string; sportLabel: string; matches: MatchItem[] }
    >();
    for (const m of filteredMatches) {
      const key = `${m.sportId}::${m.tournament}`;
      const existing = map.get(key);
      if (existing) {
        existing.matches.push(m);
      } else {
        map.set(key, {
          tournament: m.tournament,
          sportId: m.sportId,
          sportLabel: m.sportLabel,
          matches: [m],
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      const aLive = a.matches.some((m) => m.status === 'live');
      const bLive = b.matches.some((m) => m.status === 'live');
      if (aLive && !bLive) return -1;
      if (!aLive && bLive) return 1;
      return b.matches.length - a.matches.length;
    });
  }, [filteredMatches]);

  const visibleFeatured = useMemo(() => {
    const enabledSet = new Set(enabledSports);
    const q = searchQuery.trim().toLowerCase();
    return featuredEvents.filter((ev) => {
      if (!enabledSet.has(ev.sportId)) return false;
      if (selectedSport !== 'all' && ev.sportId !== selectedSport) return false;
      if (q) {
        const hay = `${ev.title} ${ev.category} ${ev.subtitle}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [featuredEvents, enabledSports, selectedSport, searchQuery]);

  const tvCountries = useMemo(() => {
    const set = new Set<string>();
    for (const ch of tvChannels) {
      if (ch.country) set.add(ch.country);
    }
    return Array.from(set).sort();
  }, [tvChannels]);

  const filteredTv = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tvChannels.filter((ch) => {
      if (selectedCountry && ch.country !== selectedCountry) return false;
      if (q) {
        const hay = `${ch.name} ${ch.country} ${ch.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tvChannels, selectedCountry, searchQuery]);

  const totalLiveVisible = useMemo(
    () => visibleSports.reduce((sum, s) => sum + s.liveCount, 0),
    [visibleSports]
  );

  const openMatchPlayer = (match: MatchItem) => {
    setUnmutedStreamId(null);
    setPlayerMinimized(false);
    if (match.fallbackServers && match.fallbackServers.length > 0) {
      setPlayerSession({
        mode: 'featured',
        title: match.title,
        subtitle: `${match.tournament} · ${match.sportLabel}`,
        initialMatch: match,
        servers: match.fallbackServers,
      });
      return;
    }
    setPlayerSession({
      mode: 'match',
      title: match.title,
      subtitle: `${match.tournament} · ${match.sportLabel}`,
      matchId: match.id,
      initialMatch: match,
    });
  };

  const openFeaturedPlayer = (ev: FeaturedEvent) => {
    setUnmutedStreamId(null);
    setPlayerMinimized(false);
    setPlayerSession({
      mode: 'featured',
      title: ev.title,
      subtitle: `${ev.category} · ${ev.subtitle}`,
      servers: ev.servers,
    });
  };

  const openTvPlayer = (ch: TvChannel) => {
    setUnmutedStreamId(null);
    setPlayerMinimized(false);
    setPlayerSession({
      mode: 'tv',
      title: ch.name,
      subtitle: `${ch.country} · ${ch.category}`,
      servers: [
        {
          id: ch.id,
          label: 'Live Feed',
          quality: 'HD',
          isHls: ch.isHls,
          playbackUrl: ch.playbackUrl,
        },
      ],
    });
  };

  const handleRequestUnmute = useCallback((matchId: string) => {
    setUnmutedStreamId((prev) => (prev === matchId ? null : matchId));
  }, []);

  const activeHeading = useMemo(() => {
    if (selectedSport === 'all') {
      return enabledSports.length === 1
        ? visibleSports[0]?.label || 'Live Matches'
        : 'Live Sports';
    }
    return visibleSports.find((s) => s.id === selectedSport)?.label || 'Live Matches';
  }, [selectedSport, enabledSports.length, visibleSports]);

  const navItems: Array<{ id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'matches', label: 'Matches', icon: Flame },
    { id: 'tv', label: 'Live TV', icon: Tv },
    { id: 'saved', label: 'Saved', icon: Bookmark },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const cycleLayoutPreset = () => {
    const order: MultiViewLayout[] = ['auto', 'master', 'split2', 'compact'];
    const idx = order.indexOf(settings.multiViewLayout);
    const next = order[(idx + 1) % order.length];
    updateSetting('multiViewLayout', next);
    const names: Record<MultiViewLayout, string> = {
      auto: 'Auto Grid',
      master: 'Master 1+N',
      split2: '2-Col Split',
      compact: '3-Col Wall',
    };
    notify(`Layout: ${names[next]}`);
  };

  const layoutLabel: Record<MultiViewLayout, string> = {
    auto: 'Auto Grid',
    master: 'Master 1+N',
    split2: '2-Col Split',
    compact: '3-Col Wall',
  };

  return (
    <div
      className={`relative h-[100dvh] overflow-hidden lg:h-auto lg:min-h-screen lg:overflow-visible bg-slate-100 text-slate-900 dark:bg-[#060913] dark:text-[#F3F5F8] flex flex-col transition-colors ${
        settings.tvRemoteMode ? 'tv-remote-mode' : ''
      }`}
    >
      {/* Subtle Midnight Ambient Corner Aura Matching Splash */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 hidden dark:block opacity-75"
        style={{
          background:
            'radial-gradient(620px circle at 0% 0%, rgba(0, 194, 255, 0.08), transparent 60%), radial-gradient(560px circle at 100% 0%, rgba(255, 36, 56, 0.06), transparent 55%), radial-gradient(680px circle at 90% 100%, rgba(0, 216, 96, 0.06), transparent 60%)',
        }}
      />
      {showSplash && <SplashScreen onFinish={() => setShowSplash(false)} />}
      {/* Desktop 3D Native App Top Bar */}
      <header className="hidden lg:block sticky top-0 z-30 apk-bar-3d backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open app menu"
              className="apk-btn-3d min-h-[42px] min-w-[42px] rounded-xl text-slate-700 dark:text-slate-100 flex items-center justify-center cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('matches')}
              className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer"
            >
              <JkBrandLogo withFrame className="w-10 h-10 shrink-0" />
              <div>
                <div className="font-display text-2xl font-bold tracking-tight leading-none text-slate-950 dark:text-white">
                  JK Sport TV
                </div>
                <div className="text-[10px] font-mono uppercase tracking-widest text-sky-600 dark:text-cyan-400 font-semibold mt-0.5">
                  Pro Live &amp; Sports TV
                </div>
              </div>
            </button>
          </div>

          <nav className="apk-well-3d p-1 rounded-2xl flex items-center gap-1" aria-label="Main navigation">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              const IconComp = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative min-h-[40px] px-4 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'text-slate-950'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.div
                      layoutId="desktop-apk-tab-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                      className="absolute inset-0 apk-btn-emerald-3d rounded-xl"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    <IconComp className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleManualRefresh}
              className="apk-btn-3d min-h-[42px] px-3.5 rounded-xl text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingMatches ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>
          </div>
        </div>
        <div className="h-[2px] w-full jk-spectrum-line opacity-85" />
      </header>

      {/* Mobile Native 3D Android APK Top App Bar */}
      <header className="lg:hidden shrink-0 z-30 apk-bar-3d backdrop-blur-md">
        <div className="px-3.5 h-15 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu drawer"
              className="apk-btn-3d min-h-[42px] min-w-[42px] rounded-xl text-slate-700 dark:text-slate-100 flex items-center justify-center shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('matches')}
              className="flex items-center gap-2 min-w-0 text-left shrink-0"
            >
              <JkBrandLogo withFrame className="w-9 h-9 shrink-0" />
              <div className="min-w-0">
                <div className="font-display text-xl font-bold tracking-tight leading-none text-slate-950 dark:text-white truncate">
                  JK Sport TV
                </div>
                <div className="text-[9px] font-mono uppercase tracking-widest text-sky-600 dark:text-cyan-400 font-semibold mt-0.5">
                  {totalLiveVisible} Live
                </div>
              </div>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileSearchOpen((s) => !s)}
              aria-label="Toggle search"
              className="apk-btn-3d min-h-[42px] min-w-[42px] rounded-xl text-slate-700 dark:text-slate-200 flex items-center justify-center"
            >
              {mobileSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleManualRefresh}
              aria-label="Refresh feed"
              className="apk-btn-3d min-h-[42px] min-w-[42px] rounded-xl text-slate-700 dark:text-slate-200 flex items-center justify-center"
            >
              <RefreshCw className={`w-4 h-4 ${loadingMatches ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileSearchOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="px-3.5 pb-3 overflow-hidden"
            >
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search players, teams, tournaments..."
                    className="apk-well-3d w-full h-11 pl-10 pr-9 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {settings.voiceSearchEnabled && (
                  <button
                    type="button"
                    onClick={handleVoiceSearch}
                    aria-label="Voice search"
                    className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center shrink-0 ${
                      voiceListening
                        ? 'apk-btn-emerald-3d text-slate-950 animate-pulse'
                        : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {voiceListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="h-[2px] w-full jk-spectrum-line opacity-85" />
      </header>

      {/* Active Match Reminder Alert Banner */}
      <AnimatePresence>
        {activeAlertReminder && (
          <motion.div
            initial={{ y: -24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -24, opacity: 0 }}
            className="max-w-7xl w-full mx-auto px-4 lg:px-6 pt-3"
          >
            <div className="apk-card-3d rounded-2xl px-4 py-3 border-emerald-500/40 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="apk-btn-emerald-3d w-9 h-9 rounded-xl flex items-center justify-center text-slate-950 shrink-0">
                  <BellRing className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-950 dark:text-white truncate">
                    Match Alert: {activeAlertReminder.title}
                  </div>
                  <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                    {activeAlertReminder.sportLabel} · Ready to watch
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const m =
                      allEnabledMatches.find((x) => x.id === activeAlertReminder.matchId) ||
                      matches.find((x) => x.id === activeAlertReminder.matchId);
                    if (m) openMatchPlayer(m);
                    else setActiveTab('matches');
                    setActiveAlertReminder(null);
                  }}
                  className="apk-btn-emerald-3d min-h-[38px] px-3.5 rounded-xl text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Watch Now
                </button>
                <button
                  type="button"
                  onClick={() => setActiveAlertReminder(null)}
                  aria-label="Dismiss reminder"
                  className="apk-btn-3d min-h-[38px] min-w-[38px] rounded-xl text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content (scrolls cleanly above bottom navigator on mobile) */}
      <main
        ref={mainRef}
        className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain lg:overflow-visible w-full max-w-7xl mx-auto px-4 lg:px-6 pt-4 pb-6 lg:pb-12"
      >
        {/* TAB 1: MATCHES VIEW */}
        {activeTab === 'matches' && (
          <div className="flex flex-col gap-5">
            {/* Title + Controls Row */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white">
                  {activeHeading}
                </h1>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">
                    {totalLiveVisible}
                  </span>{' '}
                  live now · Showing {visibleSports.map((s) => s.label).join(', ')}
                  {lastSyncedAt ? ` · Synced ${lastSyncedAt}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="hidden lg:flex items-center gap-1.5">
                  <div className="relative w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search matches, leagues..."
                      className="apk-well-3d w-full h-11 pl-10 pr-8 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white p-1"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {settings.voiceSearchEnabled && (
                    <button
                      type="button"
                      onClick={handleVoiceSearch}
                      aria-label="Voice search"
                      title="Voice search"
                      className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center cursor-pointer ${
                        voiceListening
                          ? 'apk-btn-emerald-3d text-slate-950 animate-pulse'
                          : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {voiceListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                  aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                  className="apk-btn-3d min-h-[44px] min-w-[44px] rounded-xl text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className="apk-btn-3d min-h-[44px] px-3.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Sports ({enabledSports.length})</span>
                </button>
              </div>
            </div>

            {/* Enabled Sports Switcher Tabs */}
            {visibleSports.length > 1 && (
              <div
                className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1"
                role="tablist"
                aria-label="Enabled sports"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedSport === 'all'}
                  onClick={() => setSelectedSport('all')}
                  className={`min-h-[42px] px-4 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedSport === 'all'
                      ? 'apk-btn-emerald-3d text-slate-950'
                      : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>All Selected</span>
                  <span className="font-mono tabular-nums opacity-80">{totalLiveVisible}</span>
                </button>

                {visibleSports.map((sport) => {
                  const active = selectedSport === sport.id;
                  return (
                    <button
                      key={sport.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedSport(sport.id)}
                      className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'apk-btn-emerald-3d text-slate-950'
                          : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <SportIcon sportId={sport.id} className="w-3.5 h-3.5" />
                      <span>{sport.label}</span>
                      {sport.liveCount > 0 && (
                        <span className="font-mono tabular-nums opacity-80">{sport.liveCount}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Schedule Date Tabs + Front Stream Quick Selector */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="apk-well-3d inline-flex items-center p-1 rounded-2xl overflow-x-auto no-scrollbar max-w-full">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'live', label: 'Live Now' },
                    { id: 'today', label: 'Today' },
                    { id: 'tomorrow', label: 'Tomorrow' },
                  ] as Array<{ id: ScheduleFilter; label: string }>
                ).map((tab) => {
                  const active = scheduleFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setScheduleFilter(tab.id)}
                      className={`relative min-h-[38px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'text-slate-950 dark:text-white'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {active && (
                        <motion.div
                          layoutId="schedule-filter-pill"
                          transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                          className="absolute inset-0 apk-btn-3d rounded-xl"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar max-w-full py-0.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1 shrink-0">
                  <MonitorPlay className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Front Streams</span>
                </span>
                <div className="apk-well-3d inline-flex items-center p-1 rounded-2xl">
                  {FRONT_STREAM_OPTIONS.map((opt) => {
                    const active = frontStreamLimit === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFrontStreamLimit(opt.id)}
                        className={`relative min-h-[34px] px-2.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          active
                            ? 'text-slate-950'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {active && (
                          <motion.div
                            layoutId="front-stream-pill"
                            transition={{ type: 'spring', stiffness: 480, damping: 32 }}
                            className="absolute inset-0 apk-btn-emerald-3d rounded-xl"
                          />
                        )}
                        <span className="relative z-10">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
                {frontLiveStreams.length === 0 && allCategoryLiveMatches.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setLineupModalOpen(true)}
                    className="apk-btn-3d min-h-[42px] px-3 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ListOrdered className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Live List ({allCategoryLiveMatches.length})</span>
                  </button>
                )}
              </div>
            </div>

            {/* Following Teams & Players Strip (when active matches found) */}
            {followingMatches.length > 0 && (
              <section aria-label="Following matches" className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold tracking-wide text-slate-900 dark:text-slate-200 flex items-center gap-1.5">
                    <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                    <span>Following Now ({followingMatches.length})</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('settings')}
                    className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 cursor-pointer"
                  >
                    Manage Favorites
                  </button>
                </div>
                <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
                  {followingMatches.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => openMatchPlayer(m)}
                      className="apk-card-3d rounded-xl px-3.5 py-2.5 min-w-[240px] max-w-[280px] shrink-0 text-left flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400 uppercase">
                          {m.sportLabel} · {m.status === 'live' ? 'LIVE' : 'Upcoming'}
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate mt-0.5">
                          {m.title}
                        </div>
                      </div>
                      <span className="font-mono font-bold text-xs text-slate-800 dark:text-slate-200 shrink-0">
                        {m.homeScore}:{m.awayScore}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* AUTO-ADJUSTING FRONT MULTI-STREAM LIVE VIDEO GRID */}
            {frontLiveStreams.length > 0 ? (
              <section aria-label="Live Multi-Stream Wall" className="apk-stage-3d flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <h2 className="font-display text-xl font-bold tracking-wide text-slate-900 dark:text-white">
                      Live Multi-View ({frontLiveStreams.length} / {allCategoryLiveMatches.length} Live)
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={cycleLayoutPreset}
                      className="apk-btn-3d min-h-[38px] px-3 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 cursor-pointer"
                    >
                      <LayoutGrid className="w-3.5 h-3.5 text-emerald-500" />
                      <span>{layoutLabel[settings.multiViewLayout]}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleGlobalHud}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                        showFrontHud
                          ? 'apk-btn-emerald-3d text-slate-950'
                          : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {showFrontHud ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span>{showFrontHud ? 'Scoreboard: On' : 'Scoreboard: Off'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setLineupModalOpen(true)}
                      className="apk-btn-3d min-h-[38px] px-3 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 cursor-pointer"
                    >
                      <ListOrdered className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Select &amp; Order ({allCategoryLiveMatches.length})</span>
                    </button>

                    {pinnedStreamIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setPinnedStreamIds([])}
                        className="apk-btn-3d min-h-[38px] px-3 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        Auto Order
                      </button>
                    )}
                  </div>
                </div>

                <div className={`grid gap-3.5 ${frontGridClass}`}>
                  {frontLiveStreams.map((match, idx) => (
                    <LiveStreamTile
                      key={match.id}
                      match={match}
                      slotIndex={idx}
                      totalSlots={frontLiveStreams.length}
                      isUnmuted={unmutedStreamId === match.id}
                      showHud={tileHudOverrides[match.id] ?? showFrontHud}
                      autoFailover={settings.autoFailover}
                      dataSaver={settings.dataSaver}
                      audioOnly={settings.audioOnly}
                      isMasterPrimary={
                        settings.multiViewLayout === 'master' && idx === 0 && frontLiveStreams.length > 1
                      }
                      showPromoteMaster={
                        settings.multiViewLayout === 'master' && frontLiveStreams.length > 1
                      }
                      onToggleTileHud={handleToggleTileHud}
                      onRequestUnmute={handleRequestUnmute}
                      onExpand={openMatchPlayer}
                      onMoveToSlot={handleMoveToSlot}
                      onTileDragStart={(id) => setDraggedTileId(id)}
                      onTileDropOn={(targetIdx) => {
                        if (draggedTileId) {
                          handleMoveToSlot(draggedTileId, targetIdx);
                        }
                        setDraggedTileId(null);
                      }}
                      isDropTarget={Boolean(draggedTileId && draggedTileId !== match.id)}
                      isPinned={pinnedIdSet.has(match.id)}
                      onUnpin={(id) =>
                        setPinnedStreamIds((prev) => prev.filter((item) => item !== id))
                      }
                      compact={frontLiveStreams.length >= 3}
                    />
                  ))}
                </div>
              </section>
            ) : (
              spotlightMatches.length > 0 &&
              scheduleFilter !== 'tomorrow' && (
                <SpotlightCarousel matches={spotlightMatches} onWatch={openMatchPlayer} />
              )
            )}

            {/* Featured Broadcast Feeds */}
            {visibleFeatured.length > 0 && scheduleFilter !== 'tomorrow' && (
              <section aria-label="Featured streams" className="flex flex-col gap-2.5">
                <h2 className="font-display text-lg font-bold tracking-wide text-slate-900 dark:text-slate-200">
                  Featured Event Feeds
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {visibleFeatured.slice(0, 6).map((ev, idx) => (
                    <motion.div
                      key={`${ev.id}-${idx}`}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.985 }}
                      transition={{ type: 'spring', stiffness: 440, damping: 28 }}
                      className="apk-card-3d rounded-2xl p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {ev.category} · {ev.timeLabel}
                        </div>
                        <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {ev.title}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openFeaturedPlayer(ev)}
                        className="apk-btn-emerald-3d min-h-[42px] px-3.5 rounded-xl text-slate-950 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Watch</span>
                      </button>
                    </motion.div>
                  ))}
                </div>
              </section>
            )}

            {/* Error State */}
            {matchesError && (
              <div className="apk-card-3d border-rose-500/30 rounded-2xl p-6 text-center flex flex-col items-center gap-3">
                <p className="text-sm text-rose-600 dark:text-rose-300">{matchesError}</p>
                <button
                  type="button"
                  onClick={() => loadMatches(selectedSport, enabledSports, true)}
                  className="apk-btn-emerald-3d min-h-[44px] px-5 rounded-xl text-slate-950 text-sm font-bold cursor-pointer"
                >
                  Retry Feed
                </button>
              </div>
            )}

            {/* Smart Search Quick Suggestions (live tournaments, teams & favorites) */}
            {smartSearchPills.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1 shrink-0">
                  <Sparkles className="w-3 h-3 text-emerald-500" />
                  <span>Quick Picks</span>
                </span>
                {smartSearchPills.map((term) => {
                  const active = searchQuery.toLowerCase() === term.toLowerCase();
                  return (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setSearchQuery(active ? '' : term)}
                      className={`min-h-[32px] px-3 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'apk-btn-emerald-3d text-slate-950'
                          : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {term}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Pro Suggested Matches Strip (Before Match Schedule List) */}
            {suggestedMatches.length > 0 && (
              <section aria-label="Suggested matches for you" className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold tracking-wide text-slate-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-emerald-500" />
                    <span>Suggested For You</span>
                  </h2>
                  <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                    Top {suggestedMatches.length} Pro Picks
                  </span>
                </div>

                <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1">
                  {suggestedMatches.map(({ match: m, reason }) => {
                    const isLive = m.status === 'live';
                    return (
                      <div
                        key={`sug-${m.id}`}
                        className="apk-card-3d rounded-2xl p-3.5 min-w-[265px] max-w-[295px] shrink-0 flex flex-col justify-between gap-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                            <Sparkles className="w-2.5 h-2.5" />
                            <span>{reason}</span>
                          </span>
                          <span
                            className={`text-[10px] font-mono font-bold flex items-center gap-1 ${
                              isLive ? 'text-rose-500' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {isLive && (
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                            )}
                            <span>{m.clockLabel || m.sportLabel}</span>
                          </span>
                        </div>

                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {m.sportLabel} · {m.tournament}
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <TeamBadge name={m.homeName} logoUrl={m.homeLogo} size="sm" />
                              <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {m.homeName}
                              </span>
                            </div>
                            <span className="font-mono font-bold text-xs text-slate-900 dark:text-emerald-400 shrink-0">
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
                            <span className="font-mono font-bold text-xs text-slate-900 dark:text-emerald-400 shrink-0">
                              {m.awayScore}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleToggleFavoriteName(m.homeName)}
                            className="apk-btn-3d min-h-[34px] px-2.5 rounded-xl text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer"
                          >
                            <Star
                              className={`w-3 h-3 ${
                                matchesFavoriteQuery(m, favoriteNames)
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-400'
                              }`}
                            />
                            <span>Follow</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openMatchPlayer(m)}
                            className="apk-btn-emerald-3d min-h-[34px] px-3.5 rounded-xl text-slate-950 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>Watch</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Schedule Section Header */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <h2 className="font-display text-lg font-bold tracking-wide text-slate-900 dark:text-slate-200">
                Match Schedule &amp; Live Scores
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {tournamentGroups.length} tournaments · {filteredMatches.length} matches
              </span>
            </div>

            {/* Tournament-Wise Grouped Compact Match Rows */}
            {loadingMatches && matches.length === 0 ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-44 rounded-2xl apk-card-3d animate-pulse p-4 flex flex-col justify-between"
                  >
                    <div className="h-4 w-1/2 bg-slate-200 dark:bg-white/10 rounded" />
                    <div className="h-12 w-full bg-slate-200 dark:bg-white/10 rounded" />
                    <div className="h-12 w-full bg-slate-200 dark:bg-white/10 rounded" />
                  </div>
                ))}
              </div>
            ) : tournamentGroups.length === 0 && !matchesError ? (
              <div className="apk-card-3d rounded-2xl p-10 text-center flex flex-col items-center gap-3">
                <p className="text-base font-semibold text-slate-900 dark:text-white">
                  No matches match your filter
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Try switching to All dates or enabling more sports in Settings.
                </p>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setScheduleFilter('all');
                      setSearchQuery('');
                    }}
                    className="apk-btn-3d min-h-[44px] px-4 rounded-xl text-slate-800 dark:text-slate-100 text-sm font-bold cursor-pointer"
                  >
                    Show All Dates
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('settings')}
                    className="apk-btn-emerald-3d min-h-[44px] px-4 rounded-xl text-slate-950 text-sm font-bold cursor-pointer"
                  >
                    Open Settings
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                {tournamentGroups.map((group) => (
                  <TournamentGroup
                    key={`${group.sportId}-${group.tournament}`}
                    tournament={group.tournament}
                    sportId={group.sportId}
                    sportLabel={group.sportLabel}
                    matches={group.matches}
                    savedIds={savedIds}
                    pinnedIds={pinnedIdSet}
                    reminderIds={reminderIdSet}
                    remindersEnabled={settings.remindersEnabled}
                    favoriteNames={favoriteNames}
                    slotNumberMap={frontSlotNumberMap}
                    onToggleSave={toggleSaveMatch}
                    onTogglePin={togglePinMatch}
                    onToggleReminder={toggleReminder}
                    onWatch={openMatchPlayer}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: LIVE TV */}
        {activeTab === 'tv' && (
          <div className="flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white">
                  Live Sports &amp; Global TV
                </h1>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {filteredTv.length} channels available · Ad-free direct player
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="hidden lg:flex items-center gap-1.5">
                  <div className="relative w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search channels..."
                      className="apk-well-3d w-full h-11 pl-10 pr-8 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                    />
                  </div>
                  {settings.voiceSearchEnabled && (
                    <button
                      type="button"
                      onClick={handleVoiceSearch}
                      aria-label="Voice search channels"
                      className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center cursor-pointer ${
                        voiceListening
                          ? 'apk-btn-emerald-3d text-slate-950 animate-pulse'
                          : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {voiceListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </button>
                  )}
                </div>

                <select
                  aria-label="Filter TV channels by country"
                  value={selectedCountry}
                  onChange={(e) => setSelectedCountry(e.target.value)}
                  className="apk-btn-3d h-11 px-3.5 rounded-xl text-sm font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <option value="">All Countries</option>
                  {tvCountries.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {tvError && !loadingTv && tvChannels.length === 0 && (
              <div className="apk-card-3d border-rose-500/30 rounded-2xl p-6 text-center flex flex-col items-center gap-3">
                <p className="text-sm text-rose-600 dark:text-rose-300">{tvError}</p>
                <button
                  type="button"
                  onClick={() => loadTvChannels(true)}
                  className="apk-btn-emerald-3d min-h-[44px] px-5 rounded-xl text-slate-950 text-sm font-bold cursor-pointer"
                >
                  Retry Channels
                </button>
              </div>
            )}

            {loadingTv && tvChannels.length === 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="h-28 rounded-2xl apk-card-3d animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                {filteredTv.map((ch) => (
                  <motion.div
                    key={ch.id}
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.985 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                    className="apk-card-3d rounded-2xl p-4 flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <TeamBadge name={ch.name} logoUrl={ch.image} size="lg" />
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {ch.name}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {ch.country} · {ch.category}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openTvPlayer(ch)}
                      className="apk-btn-emerald-3d min-h-[44px] w-full rounded-xl text-slate-950 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Watch Channel</span>
                    </button>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: SAVED MATCHES */}
        {activeTab === 'saved' && (
          <div className="flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white">
                  Saved Matches
                </h1>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Pinned matches stored locally on your device for instant 1-tap playback
                </p>
              </div>
              {savedMatches.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSavedMatches([])}
                  className="apk-btn-3d min-h-[40px] px-3.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            {savedMatches.length === 0 ? (
              <div className="apk-card-3d rounded-2xl p-10 text-center">
                <p className="text-base font-semibold text-slate-900 dark:text-white">
                  No saved matches yet
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Tap the bookmark button on any match row to pin it here.
                </p>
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
                    remindersEnabled={settings.remindersEnabled}
                    favoriteNames={favoriteNames}
                    onToggleSave={toggleSaveMatch}
                    onTogglePin={togglePinMatch}
                    onToggleReminder={toggleReminder}
                    onWatch={openMatchPlayer}
                    compact
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: SETTINGS */}
        {activeTab === 'settings' && (
          <SettingsPanel
            theme={theme}
            setTheme={setTheme}
            settings={settings}
            onUpdateSetting={updateSetting}
            onResetAllSettings={resetAllSettings}
            frontStreamLimit={frontStreamLimit}
            setFrontStreamLimit={setFrontStreamLimit}
            frontStreamOptions={FRONT_STREAM_OPTIONS}
            showFrontHud={showFrontHud}
            onToggleGlobalHud={handleToggleGlobalHud}
            allCategoryLiveMatches={allCategoryLiveMatches}
            visibleSports={visibleSports}
            pinnedStreamIds={pinnedStreamIds}
            onChangePinnedOrder={(ids) => {
              setPinnedStreamIds(ids);
              if (ids.length > 0) {
                setFrontStreamLimit((cur) => (cur === 'off' ? 'auto' : cur));
              }
            }}
            onMoveToSlot={handleMoveToSlot}
            onToggleMatchInLineup={handleToggleMatchInLineup}
            onResetPinnedOrder={() => setPinnedStreamIds([])}
            sports={sports}
            enabledSports={enabledSports}
            defaultSport={defaultSport}
            sportLimitNotice={sportLimitNotice}
            onToggleSportVisibility={toggleSportVisibility}
            onApplySportPreset={applySportPreset}
            onChangeDefaultSport={(sId) => {
              setDefaultSport(sId);
              setSelectedSport(sId);
            }}
            onViewMatches={() => setActiveTab('matches')}
            favoriteNames={favoriteNames}
            onAddFavoriteName={handleToggleFavoriteName}
            onRemoveFavoriteName={handleToggleFavoriteName}
            onClearFavorites={() => setFavoriteNames([])}
            reminders={reminders}
            onRemoveReminder={(id) =>
              setReminders((prev) => prev.filter((r) => r.matchId !== id))
            }
            onClearReminders={() => setReminders([])}
            onEnableBrowserNotifications={handleEnableBrowserNotifications}
          />
        )}
      </main>

      {/* Mobile Solid Anchored 3D Android APK Bottom Navigation Bar */}
      <nav
        aria-label="Primary mobile navigation"
        className="lg:hidden shrink-0 z-40 apk-bar-3d border-t border-slate-200 dark:border-white/[0.08] px-2 pt-1.5 pb-safe grid grid-cols-4 items-center gap-1"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          const IconComp = item.icon;
          return (
            <motion.button
              key={item.id}
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => setActiveTab(item.id)}
              className={`relative min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                active ? 'text-slate-950' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {active && (
                <motion.div
                  layoutId="mobile-apk-dock-pill"
                  transition={{ type: 'spring', stiffness: 460, damping: 30 }}
                  className="absolute inset-0 apk-btn-emerald-3d rounded-xl"
                />
              )}
              <IconComp className="relative z-10 w-5 h-5" />
              <span className="relative z-10 text-[10px] font-bold tracking-tight">
                {item.label}
              </span>
            </motion.button>
          );
        })}
      </nav>

      {/* Transient Toast Pill */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 20, opacity: 0 }}
            className="fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-2xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 px-4 py-2 text-xs font-bold shadow-xl pointer-events-none"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-20 lg:bottom-5 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 shadow-lg">
          <WifiOff className="w-4 h-4" />
          <span>Offline — Reconnect to update live scores</span>
        </div>
      )}

      {/* Slide-Out Native 3D Android APK Menu Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="JK Sport TV Menu">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              className="relative z-10 w-[84vw] max-w-[320px] h-full apk-card-3d rounded-r-3xl p-4 flex flex-col justify-between gap-4 overflow-y-auto"
            >
              <div className="flex flex-col gap-5">
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-white/[0.08]">
                  <div className="flex items-center gap-2.5">
                    <JkBrandLogo withFrame className="w-10 h-10 shrink-0" />
                    <div>
                      <div className="font-display text-xl font-bold leading-none text-slate-950 dark:text-white">
                        JK Sport TV
                      </div>
                      <div className="text-[11px] font-mono text-sky-600 dark:text-cyan-400 font-semibold mt-0.5">
                        {allCategoryLiveMatches.length} Live Matches
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label="Close menu"
                    className="apk-btn-3d min-h-[40px] min-w-[40px] rounded-xl text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 px-1">
                    App Sections
                  </div>
                  {navItems.map((item) => {
                    const active = activeTab === item.id;
                    const IconComp = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveTab(item.id);
                          setDrawerOpen(false);
                        }}
                        className={`min-h-[46px] px-3.5 rounded-xl text-sm font-bold flex items-center justify-between cursor-pointer ${
                          active
                            ? 'apk-btn-emerald-3d text-slate-950'
                            : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <IconComp className="w-4 h-4" />
                          <span>{item.label}</span>
                        </span>
                        {item.id === 'matches' && (
                          <span className="font-mono text-xs">{totalLiveVisible}</span>
                        )}
                        {item.id === 'saved' && savedMatches.length > 0 && (
                          <span className="font-mono text-xs">{savedMatches.length}</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col gap-2">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 px-1">
                    Quick APK Tools
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      setLineupModalOpen(true);
                    }}
                    className="apk-btn-3d min-h-[44px] px-3.5 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center justify-between cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <ListOrdered className="w-4 h-4 text-emerald-500" />
                      <span>Select &amp; Order Live</span>
                    </span>
                    <span className="font-mono">{allCategoryLiveMatches.length}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleGlobalHud}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-between cursor-pointer ${
                      showFrontHud
                        ? 'apk-btn-emerald-3d text-slate-950'
                        : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      {showFrontHud ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      <span>Scoreboard Overlay</span>
                    </span>
                    <span className="font-mono">{showFrontHud ? 'ON' : 'OFF'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => updateSetting('dataSaver', !settings.dataSaver)}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-between cursor-pointer ${
                      settings.dataSaver
                        ? 'apk-btn-emerald-3d text-slate-950'
                        : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Wifi className="w-4 h-4" />
                      <span>Data Saver</span>
                    </span>
                    <span className="font-mono">{settings.dataSaver ? 'ON' : 'OFF'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => updateSetting('audioOnly', !settings.audioOnly)}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-between cursor-pointer ${
                      settings.audioOnly
                        ? 'apk-btn-emerald-3d text-slate-950'
                        : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Headphones className="w-4 h-4" />
                      <span>Audio-Only Mode</span>
                    </span>
                    <span className="font-mono">{settings.audioOnly ? 'ON' : 'OFF'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => updateSetting('tvRemoteMode', !settings.tvRemoteMode)}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-between cursor-pointer ${
                      settings.tvRemoteMode
                        ? 'apk-btn-emerald-3d text-slate-950'
                        : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Tv className="w-4 h-4" />
                      <span>Android TV Mode</span>
                    </span>
                    <span className="font-mono">{settings.tvRemoteMode ? 'ON' : 'OFF'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                    className="apk-btn-3d min-h-[44px] px-3.5 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center justify-between cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      {theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                      <span>Display Theme</span>
                    </span>
                    <span className="font-mono uppercase">{theme}</span>
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-white/[0.08] flex flex-col gap-2">
                <div className="text-[11px] text-center text-slate-500 dark:text-slate-400">
                  JK Sport TV · Kotlin Native &amp; Live Engine
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Front Live Lineup & Category Slot Organizer Modal */}
      <AnimatePresence>
        {lineupModalOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end lg:items-center justify-center lg:p-6"
            role="dialog"
            aria-modal="true"
            aria-label="Live Match Lineup Organizer"
          >
            <motion.div
              initial={{ y: 40, opacity: 0, scale: 0.97 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 30, opacity: 0, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              className="w-full lg:max-w-3xl max-h-[90vh] apk-card-3d rounded-t-3xl lg:rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="px-4 py-3.5 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                    Live Stream Lineup ({allCategoryLiveMatches.length} Live Matches)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Select matches by category, swipe to add/remove, and drag into any slot #.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLineupModalOpen(false)}
                  aria-label="Close lineup organizer"
                  className="apk-btn-3d min-h-[44px] min-w-[44px] rounded-xl text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 overflow-y-auto flex-1 pb-safe">
                <LiveLineupOrganizer
                  liveMatches={allCategoryLiveMatches}
                  visibleSports={visibleSports}
                  orderedStreamIds={pinnedStreamIds}
                  onChangeOrder={(ids) => {
                    setPinnedStreamIds(ids);
                    if (ids.length > 0) {
                      setFrontStreamLimit((cur) => (cur === 'off' ? 'auto' : cur));
                    }
                  }}
                  onMoveToSlot={handleMoveToSlot}
                  onToggleMatchInLineup={handleToggleMatchInLineup}
                  onResetOrder={() => setPinnedStreamIds([])}
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Video Player Modal + Floating Mini Player */}
      <StreamPlayerModal
        session={playerSession}
        minimized={playerMinimized}
        settings={settings}
        favoriteNames={favoriteNames}
        allMatches={allEnabledMatches.length > 0 ? allEnabledMatches : matches}
        onToggleFavoriteName={handleToggleFavoriteName}
        onToggleAudioOnly={() => updateSetting('audioOnly', !settings.audioOnly)}
        onToggleMinimize={() => setPlayerMinimized((m) => !m)}
        onNotify={notify}
        onClose={() => {
          setPlayerSession(null);
          setPlayerMinimized(false);
        }}
      />
    </div>
  );
}
