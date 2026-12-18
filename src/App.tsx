import {
  BellRing,
  Bookmark,
  Eye,
  EyeOff,
  Fingerprint,
  Flame,
  Headphones,
  LayoutGrid,
  ListOrdered,
  ListVideo,
  Menu,
  Mic,
  MicOff,
  Moon,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Tv,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HotstarHome } from './components/HotstarHome';
import { HotstarSavedTab } from './components/HotstarSavedTab';
import { IdleScreensaverOverlay } from './components/IdleScreensaverOverlay';
import { JkBrandLogo } from './components/JkBrandLogo';
import { LiveLineupOrganizer } from './components/LiveLineupOrganizer';
import { LiveStreamTile } from './components/LiveStreamTile';
import { MatchCard } from './components/MatchCard';
import { OttPlaylistsTab } from './components/OttPlaylistsTab';
import { PrivacyConsentModal } from './components/PrivacyConsentModal';
import { SecurityLockModal } from './components/SecurityLockModal';
import { type FrontStreamOption, SettingsPanel } from './components/SettingsPanel';
import { SplashScreen } from './components/SplashScreen';
import { SportIcon } from './components/SportIcon';
import { StreamPlayerModal } from './components/StreamPlayerModal';
import { TournamentGroup } from './components/TournamentGroup';
import {
  type AppSettings,
  type AppTab,
  DEFAULT_APP_SETTINGS,
  type FeaturedEvent,
  type MatchItem,
  type MatchReminder,
  type MultiViewLayout,
  type OttChannel,
  type OttPlaylist,
  type PlayerSession,
  type ScheduleFilter,
  type SportSummary,
  type ThemeMode,
} from './types';
import {
  fetchApiJson,
  importM3uPlaylistE2ee,
  importXtreamPlaylistE2ee,
  parseM3uTextE2ee,
} from './utils/api';
import {
  type PinLockRecord,
  createPinLockRecord,
  getRegisteredBiometricCredId,
  isBiometricPlatformAvailable,
  loadEncryptedVaultItem,
  registerBiometricCredential,
  saveEncryptedVaultItem,
} from './utils/e2eeClient';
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
const OTT_PLAYLISTS_VAULT_KEY = 'jksport_ott_playlists_v2';
const FAVORITE_CHANNELS_KEY = 'jksport_fav_channels_v2';
const RECENT_CHANNELS_KEY = 'jksport_recent_channels_v2';
const PIN_LOCK_STORAGE_KEY = 'jksport_pin_lock_v2';
const REMINDERS_STORAGE_KEY = 'jksport_reminders_v1';
const PRIVACY_ACCEPTED_KEY = 'jksport_privacy_accepted_v1';
const APP_VERSION_LABEL = 'v2.0.0';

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
  const [privacyAccepted, setPrivacyAccepted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(PRIVACY_ACCEPTED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [privacyViewerOpen, setPrivacyViewerOpen] = useState(false);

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
  const [playlists, setPlaylists] = useState<OttPlaylist[]>([]);
  const [activePlaylistId, setActivePlaylistId] = useState<string>('');
  const [playlistsHydrated, setPlaylistsHydrated] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState('');

  const [loadingMatches, setLoadingMatches] = useState(true);
  const [matchesError, setMatchesError] = useState<string | null>(null);

  const [savedMatches, setSavedMatches] = useState<MatchItem[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as MatchItem[]) : [];
    } catch {
      return [];
    }
  });

  const [favoriteChannels, setFavoriteChannels] = useState<OttChannel[]>(() => {
    try {
      const raw = localStorage.getItem(FAVORITE_CHANNELS_KEY);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(parsed)
        ? (parsed as OttChannel[]).filter((c) => c && typeof c.id === 'string' && !c.id.startsWith('tv-'))
        : [];
    } catch {
      return [];
    }
  });

  const [recentChannelIds, setRecentChannelIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_CHANNELS_KEY);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });

  const [pinRecord, setPinRecord] = useState<PinLockRecord | null>(() => {
    try {
      const raw = localStorage.getItem(PIN_LOCK_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as PinLockRecord) : null;
    } catch {
      return null;
    }
  });
  const [isVaultLocked, setIsVaultLocked] = useState<boolean>(() => {
    try {
      const rawSettings = localStorage.getItem(SETTINGS_STORAGE_KEY);
      const rawPin = localStorage.getItem(PIN_LOCK_STORAGE_KEY);
      const parsedSettings = rawSettings ? (JSON.parse(rawSettings) as Partial<AppSettings>) : null;
      return Boolean(parsedSettings?.fingerprintLockEnabled && rawPin);
    } catch {
      return false;
    }
  });
  const [pinSetupOpen, setPinSetupOpen] = useState(false);
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [biometricConfigured, setBiometricConfigured] = useState(() =>
    Boolean(getRegisteredBiometricCredId())
  );
  const [tabBackgrounded, setTabBackgrounded] = useState(false);

  const [playerSession, setPlayerSession] = useState<PlayerSession | null>(null);
  const [playerMinimized, setPlayerMinimized] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const mainRef = useRef<HTMLElement | null>(null);
  const lastSyncMsRef = useRef<number>(Date.now());
  const hiddenAtRef = useRef<number | null>(null);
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

  useEffect(() => {
    void isBiometricPlatformAvailable().then(setBiometricSupported);
  }, []);

  useEffect(() => {
    let cancelled = false;
    try {
      localStorage.removeItem('jk_sports_tv_cache');
    } catch {
      // ignore storage cleanup errors
    }
    (async () => {
      const saved = await loadEncryptedVaultItem<OttPlaylist[]>(OTT_PLAYLISTS_VAULT_KEY, []);
      if (cancelled) return;
      const userPlaylists = Array.isArray(saved)
        ? saved.filter(
            (p) =>
              p &&
              p.sourceType !== 'starter' &&
              p.id !== 'starter-sports-pack' &&
              p.id !== 'starter-sports'
          )
        : [];
      if (userPlaylists.length > 0) {
        setPlaylists(userPlaylists);
        setActivePlaylistId(userPlaylists[0].id);
      }
      setPlaylistsHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!playlistsHydrated) return;
    void saveEncryptedVaultItem(OTT_PLAYLISTS_VAULT_KEY, playlists);
  }, [playlists, playlistsHydrated]);

  useEffect(() => {
    loadSportsSummary(false);
    loadFeatured(false);
  }, [loadSportsSummary, loadFeatured]);

  useEffect(() => {
    if (activeTab === 'matches') {
      loadMatches(selectedSport, enabledSports, false);
    }
  }, [activeTab, selectedSport, enabledSports, loadMatches]);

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

  // Foreground wakeup sync + auto-lock timeout + screen shield
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
        setTabBackgrounded(true);
        return;
      }
      setTabBackgrounded(false);
      if (
        hiddenAtRef.current !== null &&
        settings.fingerprintLockEnabled &&
        pinRecord &&
        Date.now() - hiddenAtRef.current >= settings.lockTimeoutSec * 1000
      ) {
        setIsVaultLocked(true);
      }
      hiddenAtRef.current = null;

      if (Date.now() - lastSyncMsRef.current > 45000) {
        loadSportsSummary(true);
        loadFeatured(true);
        loadMatches(selectedSport, enabledSports, true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [
    selectedSport,
    enabledSports,
    loadMatches,
    loadSportsSummary,
    loadFeatured,
    settings.fingerprintLockEnabled,
    settings.lockTimeoutSec,
    pinRecord,
  ]);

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
    const order: AppTab[] = ['matches', 'playlists', 'saved', 'settings'];
    const onKeyDown = (e: KeyboardEvent) => {
      if (playerSession || lineupModalOpen || drawerOpen || isVaultLocked || pinSetupOpen) return;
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
  }, [settings.tvRemoteMode, activeTab, playerSession, lineupModalOpen, drawerOpen, isVaultLocked, pinSetupOpen]);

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
    if (activeTab === 'playlists') {
      const activePl = playlists.find((p) => p.id === activePlaylistId) || playlists[0];
      if (activePl?.sourceType === 'm3u') {
        void handleRefreshPlaylist(activePl);
      }
    } else {
      loadMatches(selectedSport, enabledSports, true);
    }
  };

  const savedIds = useMemo(() => new Set(savedMatches.map((m) => m.id)), [savedMatches]);
  const favoriteChannelIds = useMemo(
    () => new Set(favoriteChannels.map((c) => c.id)),
    [favoriteChannels]
  );
  const allPlaylistChannels = useMemo(
    () => (playlists.find((p) => p.id === activePlaylistId) || playlists[0])?.channels || [],
    [playlists, activePlaylistId]
  );
  const pinnedIdSet = useMemo(() => new Set(pinnedStreamIds), [pinnedStreamIds]);
  const reminderIdSet = useMemo(() => new Set(reminders.map((r) => r.matchId)), [reminders]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITE_CHANNELS_KEY, JSON.stringify(favoriteChannels));
    } catch {
      // ignore storage errors
    }
  }, [favoriteChannels]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_CHANNELS_KEY, JSON.stringify(recentChannelIds));
    } catch {
      // ignore storage errors
    }
  }, [recentChannelIds]);

  const toggleFavoriteChannel = useCallback((ch: OttChannel) => {
    setFavoriteChannels((prev) => {
      const exists = prev.some((c) => c.id === ch.id);
      return exists ? prev.filter((c) => c.id !== ch.id) : [ch, ...prev];
    });
  }, []);

  const handleImportM3uUrl = async (name: string, url: string) => {
    const res = await importM3uPlaylistE2ee(url);
    const pl: OttPlaylist = {
      id: `m3u-${Date.now()}`,
      name,
      sourceType: 'm3u',
      sourceSummary: url,
      updatedAt: res.updatedAt || new Date().toISOString(),
      channels: res.channels,
    };
    setPlaylists((prev) => [pl, ...prev]);
    setActivePlaylistId(pl.id);
    notify(`Imported ${res.channels.length} channels into ${name}`);
  };

  const handleImportXtream = async (
    name: string,
    serverUrl: string,
    username: string,
    password: string
  ) => {
    const res = await importXtreamPlaylistE2ee({ serverUrl, username, password });
    const pl: OttPlaylist = {
      id: `xt-${Date.now()}`,
      name,
      sourceType: 'xtream',
      sourceSummary: `${serverUrl} (${username})`,
      expiresAt: res.expiresAt,
      updatedAt: res.updatedAt || new Date().toISOString(),
      channels: res.channels,
    };
    setPlaylists((prev) => [pl, ...prev]);
    setActivePlaylistId(pl.id);
    notify(`Connected Xtream portal (${res.channels.length} channels)`);
  };

  const handleParseM3uText = async (name: string, content: string) => {
    const res = await parseM3uTextE2ee(content);
    const pl: OttPlaylist = {
      id: `local-${Date.now()}`,
      name,
      sourceType: 'local',
      sourceSummary: 'Local M3U File',
      updatedAt: res.updatedAt || new Date().toISOString(),
      channels: res.channels,
    };
    setPlaylists((prev) => [pl, ...prev]);
    setActivePlaylistId(pl.id);
    notify(`Loaded ${res.channels.length} channels from ${name}`);
  };

  const handleRefreshPlaylist = async (pl: OttPlaylist) => {
    if (pl.sourceType === 'm3u') {
      const res = await importM3uPlaylistE2ee(pl.sourceSummary);
      setPlaylists((prev) =>
        prev.map((item) =>
          item.id === pl.id
            ? { ...item, channels: res.channels, updatedAt: res.updatedAt || new Date().toISOString() }
            : item
        )
      );
      notify(`Reloaded ${res.channels.length} channels`);
    }
  };

  const handleDeletePlaylist = (id: string) => {
    setPlaylists((prev) => {
      const remaining = prev.filter((p) => p.id !== id);
      if (activePlaylistId === id) {
        setActivePlaylistId(remaining[0]?.id || '');
      }
      return remaining;
    });
    notify('Playlist removed from encrypted vault');
  };

  const handleToggleSecurityLock = () => {
    if (settings.fingerprintLockEnabled) {
      updateSetting('fingerprintLockEnabled', false);
      setIsVaultLocked(false);
      notify('App lock disabled');
      return;
    }
    if (pinRecord) {
      updateSetting('fingerprintLockEnabled', true);
      notify('Fingerprint & PIN vault lock enabled');
    } else {
      setPinSetupOpen(true);
    }
  };

  const handleSetupPinComplete = async (newPin: string) => {
    const record = await createPinLockRecord(newPin);
    setPinRecord(record);
    try {
      localStorage.setItem(PIN_LOCK_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // ignore storage errors
    }
    updateSetting('fingerprintLockEnabled', true);
    setPinSetupOpen(false);
    notify('SHA-256 Security PIN saved & Vault Lock active');
  };

  const handleEnrollBiometric = async () => {
    const res = await registerBiometricCredential();
    if (res.ok) {
      setBiometricConfigured(true);
      updateSetting('biometricUnlockPreferred', true);
      if (!pinRecord) {
        setPinSetupOpen(true);
      } else {
        updateSetting('fingerprintLockEnabled', true);
      }
      notify('Fingerprint / Passkey linked to Security Vault');
    } else {
      notify(res.error || 'Fingerprint setup unavailable in browser frame');
    }
  };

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

  const openPlaylistChannelPlayer = (ch: OttChannel, playlistName = 'OTT Playlist') => {
    setUnmutedStreamId(null);
    setPlayerMinimized(false);
    setRecentChannelIds((prev) => [ch.id, ...prev.filter((id) => id !== ch.id)].slice(0, 30));
    setPlayerSession({
      mode: 'playlist',
      title: ch.name,
      subtitle: `${playlistName} · ${ch.group}`,
      servers: [
        {
          id: ch.id,
          label: 'JK TV Player',
          quality: ch.isDash ? 'DASH' : ch.isHls ? 'HLS' : 'TV',
          isHls: ch.isHls,
          isDash: ch.isDash,
          licenseUrl: ch.licenseUrl,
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
    { id: 'playlists', label: 'Playlists', icon: ListVideo },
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
      className={`relative min-h-[100dvh] bg-slate-100 text-slate-900 dark:bg-[#060913] dark:text-[#F3F5F8] flex flex-col transition-colors ${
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
      {showSplash && (
        <SplashScreen
          appVersion={APP_VERSION_LABEL}
          onFinish={() => setShowSplash(false)}
        />
      )}
      <PrivacyConsentModal
        open={!showSplash && !isVaultLocked && (!privacyAccepted || privacyViewerOpen)}
        readOnly={privacyAccepted && privacyViewerOpen}
        appVersion={APP_VERSION_LABEL}
        onAccept={() => {
          try {
            localStorage.setItem(PRIVACY_ACCEPTED_KEY, '1');
          } catch {
            // ignore storage errors
          }
          setPrivacyAccepted(true);
          setPrivacyViewerOpen(false);
        }}
        onClose={() => setPrivacyViewerOpen(false)}
      />
      <SecurityLockModal
        open={!showSplash && (isVaultLocked || pinSetupOpen)}
        mode={pinSetupOpen ? 'setup' : 'unlock'}
        pinRecord={pinRecord}
        biometricConfigured={biometricConfigured}
        biometricPreferred={settings.biometricUnlockPreferred}
        onUnlocked={() => setIsVaultLocked(false)}
        onSetupPinComplete={handleSetupPinComplete}
        onCancelSetup={() => setPinSetupOpen(false)}
      />
      {settings.screenShieldEnabled && tabBackgrounded && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[95] bg-[#060913]/95 backdrop-blur-2xl"
        />
      )}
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
              onClick={() => setMobileSearchOpen((s) => !s)}
              aria-label="Search matches or TV"
              className="apk-btn-3d min-h-[42px] min-w-[42px] rounded-xl text-slate-800 dark:text-slate-100 flex items-center justify-center cursor-pointer"
            >
              {mobileSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Toggle light/dark theme' : 'Toggle dark theme'}
              className="apk-btn-3d min-h-[42px] min-w-[42px] rounded-xl text-slate-800 dark:text-slate-100 flex items-center justify-center cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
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
        <AnimatePresence>
          {mobileSearchOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="max-w-7xl mx-auto px-6 pb-3 overflow-hidden"
            >
              <div className="flex items-center gap-2 max-w-xl ml-auto">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search players, teams, tournaments, TV channels..."
                    className="apk-well-3d w-full h-11 pl-10 pr-9 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/50"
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
                    className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center shrink-0 cursor-pointer ${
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

      {/* Mobile Native 3D Android APK Top App Bar */}
      <header className="lg:hidden sticky top-0 z-30 apk-bar-3d backdrop-blur-md">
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

      {/* Main Content (native momentum scroll on mobile & desktop) */}
      <main
        ref={mainRef}
        className="flex-1 w-full max-w-7xl mx-auto px-4 lg:px-6 pt-4 pb-24 lg:pb-12"
      >
        {/* TAB 1: JK PRO HOME VIEW */}
        {activeTab === 'matches' && (
          <HotstarHome
            visibleSports={visibleSports}
            selectedSport={selectedSport}
            onSelectSport={setSelectedSport}
            scheduleFilter={scheduleFilter}
            onSelectSchedule={setScheduleFilter}
            totalLiveVisible={totalLiveVisible}
            matches={matches}
            filteredMatches={filteredMatches}
            liveMatchesList={liveMatchesList}
            suggestedMatches={suggestedMatches}
            featuredEvents={visibleFeatured}
            playlistChannels={allPlaylistChannels}
            savedIds={savedIds}
            reminderIds={reminderIdSet}
            favoriteNames={favoriteNames}
            multiViewActiveCount={frontLiveStreams.length}
            loadingMatches={loadingMatches}
            matchesError={matchesError}
            onOpenMatch={openMatchPlayer}
            onOpenFeatured={openFeaturedPlayer}
            onOpenPlaylistChannel={(ch) => openPlaylistChannelPlayer(ch, 'Playlist Quick Rail')}
            onGoToPlaylistsTab={() => setActiveTab('playlists')}
            onToggleSave={toggleSaveMatch}
            onToggleReminder={toggleReminder}
            onOpenMultiViewOrganizer={() => setLineupModalOpen(true)}
            onRetry={() => loadMatches(selectedSport, enabledSports, true)}
            tournamentCount={tournamentGroups.length}
            heroAutoSlide={settings.heroAutoSlide}
            multiViewWallSlot={
              frontLiveStreams.length > 0 ? (
                <section aria-label="Live Multi-Stream Wall" className="apk-stage-3d flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <h2 className="font-display text-xl font-bold tracking-wide text-slate-900 dark:text-white">
                      Live Multi-View ({frontLiveStreams.length} / {allCategoryLiveMatches.length} Live)
                    </h2>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={cycleLayoutPreset}
                        className="apk-btn-3d min-h-[38px] px-3 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 cursor-pointer"
                      >
                        <LayoutGrid className="w-3.5 h-3.5 text-cyan-400" />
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
                        onClick={() => setFrontStreamLimit('off')}
                        className="apk-btn-3d min-h-[38px] px-3 rounded-xl text-xs font-bold text-rose-400 cursor-pointer"
                      >
                        Close Multi-View
                      </button>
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
              ) : undefined
            }
            tournamentScheduleSlot={
              tournamentGroups.length === 0 ? (
                <div className="apk-card-3d rounded-2xl p-8 text-center text-sm text-slate-400">
                  No matches match your current filter.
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
              )
            }
          />
        )}

        {/* TAB 2: OTT NAVIGATOR PLAYLISTS */}
        {activeTab === 'playlists' && (
          <OttPlaylistsTab
            playlists={playlists}
            activePlaylistId={activePlaylistId}
            onSelectPlaylist={setActivePlaylistId}
            onDeletePlaylist={handleDeletePlaylist}
            onRefreshPlaylist={handleRefreshPlaylist}
            onImportM3uUrl={handleImportM3uUrl}
            onImportXtream={handleImportXtream}
            onParseM3uText={handleParseM3uText}
            favoriteChannelIds={favoriteChannelIds}
            recentChannelIds={recentChannelIds}
            onToggleFavoriteChannel={toggleFavoriteChannel}
            onPlayChannelFullscreen={openPlaylistChannelPlayer}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            voiceSearchEnabled={settings.voiceSearchEnabled}
            voiceListening={voiceListening}
            onVoiceSearch={handleVoiceSearch}
          />
        )}

        {/* TAB 3: SAVED / MY SPACE */}
        {activeTab === 'saved' && (
          <HotstarSavedTab
            savedMatches={savedMatches}
            favoriteNames={favoriteNames}
            reminders={reminders}
            starredChannels={favoriteChannels}
            pinnedIdSet={pinnedIdSet}
            reminderIdSet={reminderIdSet}
            remindersEnabled={settings.remindersEnabled}
            allMatches={allEnabledMatches.length > 0 ? allEnabledMatches : matches}
            onClearSavedMatches={() => setSavedMatches([])}
            onToggleSaveMatch={toggleSaveMatch}
            onTogglePinMatch={togglePinMatch}
            onToggleReminder={toggleReminder}
            onRemoveReminder={(id) => setReminders((prev) => prev.filter((r) => r.matchId !== id))}
            onToggleFavoriteName={handleToggleFavoriteName}
            onToggleFavoriteChannel={toggleFavoriteChannel}
            onWatchMatch={openMatchPlayer}
            onWatchChannel={(ch) => openPlaylistChannelPlayer(ch, 'Starred Channels')}
            onBrowseMatches={() => setActiveTab('matches')}
          />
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
            appVersion={APP_VERSION_LABEL}
            onOpenPrivacyPolicy={() => setPrivacyViewerOpen(true)}
            hasPinLock={Boolean(pinRecord)}
            biometricSupported={biometricSupported}
            biometricConfigured={biometricConfigured}
            onToggleSecurityLock={handleToggleSecurityLock}
            onOpenPinSetup={() => setPinSetupOpen(true)}
            onEnrollBiometric={handleEnrollBiometric}
            onLockNow={() => setIsVaultLocked(true)}
          />
        )}
      </main>

      {/* Progressive Two-Stage Idle Mode Easter Egg */}
      <IdleScreensaverOverlay
        theme={theme}
        paused={
          showSplash ||
          isVaultLocked ||
          pinSetupOpen ||
          !privacyAccepted ||
          privacyViewerOpen ||
          drawerOpen ||
          lineupModalOpen ||
          Boolean(playerSession && !playerMinimized)
        }
      />

      {/* Mobile Solid Anchored 3D Android APK Bottom Navigation Bar */}
      <nav
        aria-label="Primary mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 apk-bar-3d border-t border-slate-200 dark:border-white/[0.08] px-2 pt-1.5 pb-safe grid grid-cols-4 items-center gap-1"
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

      {/* Slide-Out JK Pro Side Menu Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="JK Sport TV Menu">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              drag="x"
              dragConstraints={{ left: -280, right: 0 }}
              dragElastic={0.1}
              onDragEnd={(_, info) => {
                if (info.offset.x < -70 || info.velocity.x < -300) {
                  setDrawerOpen(false);
                }
              }}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              className="relative z-10 w-[85vw] max-w-[330px] h-full bg-white dark:bg-gradient-to-b dark:from-[#0D1528] dark:via-[#080E1E] dark:to-[#060913] border-r border-slate-200 dark:border-cyan-400/20 rounded-r-3xl flex flex-col justify-between overflow-hidden shadow-2xl"
            >
              <div className="h-[3px] w-full jk-spectrum-line shrink-0" />

              <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-5">
                {/* JK Pro Brand Hero Card */}
                <div className="rounded-2xl border border-slate-200 dark:border-cyan-400/20 bg-slate-50 dark:bg-gradient-to-br dark:from-[#12203E] dark:to-[#070B17] p-3.5 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <JkBrandLogo withFrame className="w-10 h-10 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-display text-xl font-bold leading-none text-slate-950 dark:text-white truncate">
                          JK Sport TV
                        </div>
                        <div className="text-[10px] font-mono uppercase tracking-wider text-sky-600 dark:text-cyan-400 font-bold mt-1">
                          JK Pro Edition
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDrawerOpen(false)}
                      aria-label="Close menu"
                      className="apk-btn-3d min-h-[38px] min-w-[38px] rounded-xl text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] font-mono font-bold">
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF2438]/15 border border-[#FF2438]/30 px-2.5 py-1 text-[#E11D48] dark:text-[#FF4D5E]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FF2438] animate-pulse" />
                      {allCategoryLiveMatches.length} Live
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/15 border border-cyan-400/30 px-2.5 py-1 text-sky-700 dark:text-cyan-300">
                      <ListVideo className="w-3 h-3" />
                      {allPlaylistChannels.length} Channels
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-400/15 border border-amber-400/30 px-2.5 py-1 text-amber-700 dark:text-amber-300">
                      <Bookmark className="w-3 h-3" />
                      {savedMatches.length}
                    </span>
                  </div>
                </div>

                {/* Primary Destinations */}
                <div className="flex flex-col gap-1.5">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400 px-1 mb-0.5">
                    Browse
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
                        className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-between cursor-pointer ${
                          active
                            ? 'apk-btn-emerald-3d text-slate-950'
                            : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <IconComp className={`w-4 h-4 ${active ? 'text-slate-950' : 'text-cyan-400'}`} />
                          <span>{item.label}</span>
                        </span>
                        {item.id === 'matches' && (
                          <span className="font-mono text-xs">{totalLiveVisible}</span>
                        )}
                        {item.id === 'playlists' && allPlaylistChannels.length > 0 && (
                          <span className="font-mono text-xs">{allPlaylistChannels.length}</span>
                        )}
                        {item.id === 'saved' && savedMatches.length > 0 && (
                          <span className="font-mono text-xs">{savedMatches.length}</span>
                        )}
                      </button>
                    );
                  })}
                  {settings.fingerprintLockEnabled && pinRecord && (
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        setIsVaultLocked(true);
                      }}
                      className="apk-btn-3d min-h-[42px] px-3.5 rounded-xl text-xs font-bold text-emerald-500 flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <Fingerprint className="w-4 h-4" />
                        <span>Lock App Vault</span>
                      </span>
                      <span className="font-mono text-[10px]">SHA-256</span>
                    </button>
                  )}
                </div>

                {/* Quick Sports Categories Jump */}
                <div className="flex flex-col gap-2">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400 px-1">
                    Sports Categories
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSport('all');
                        setActiveTab('matches');
                        setDrawerOpen(false);
                      }}
                      className={`min-h-[34px] px-3 rounded-full text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                        selectedSport === 'all' && activeTab === 'matches'
                          ? 'apk-btn-emerald-3d text-slate-950'
                          : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <Flame className="w-3 h-3" />
                      <span>All</span>
                    </button>
                    {visibleSports.map((sp) => (
                      <button
                        key={`drawer-sp-${sp.id}`}
                        type="button"
                        onClick={() => {
                          setSelectedSport(sp.id);
                          setActiveTab('matches');
                          setDrawerOpen(false);
                        }}
                        className={`min-h-[34px] px-3 rounded-full text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                          selectedSport === sp.id && activeTab === 'matches'
                            ? 'apk-btn-emerald-3d text-slate-950'
                            : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <SportIcon sportId={sp.id} className="w-3 h-3" />
                        <span>{sp.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Pro Controls */}
                <div className="flex flex-col gap-2">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400 px-1">
                    Quick Controls
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      setLineupModalOpen(true);
                    }}
                    className="apk-btn-3d min-h-[42px] px-3.5 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center justify-between cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <ListOrdered className="w-4 h-4 text-cyan-400" />
                      <span>Select &amp; Order Live</span>
                    </span>
                    <span className="font-mono text-cyan-400">{allCategoryLiveMatches.length}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => updateSetting('heroAutoSlide', !settings.heroAutoSlide)}
                    className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-between cursor-pointer ${
                      settings.heroAutoSlide
                        ? 'apk-btn-emerald-3d text-slate-950'
                        : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4" />
                      <span>Hero Auto-Slide</span>
                    </span>
                    <span className="font-mono">{settings.heroAutoSlide ? 'ON' : 'OFF'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleGlobalHud}
                    className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-between cursor-pointer ${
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
                    className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-between cursor-pointer ${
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
                    className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-between cursor-pointer ${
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
                    className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-between cursor-pointer ${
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
                    className="apk-btn-3d min-h-[42px] px-3.5 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center justify-between cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      {theme === 'dark' ? <Moon className="w-4 h-4 text-cyan-400" /> : <Sun className="w-4 h-4 text-amber-500" />}
                      <span>Display Theme</span>
                    </span>
                    <span className="font-mono uppercase">{theme}</span>
                  </button>
                </div>
              </div>

              <div className="p-3.5 border-t border-slate-200 dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#050811] flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setPrivacyViewerOpen(true);
                  }}
                  className="apk-btn-3d min-h-[40px] px-3 rounded-xl text-xs font-bold text-slate-800 dark:text-cyan-300 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-cyan-400" />
                  <span>Privacy Policy &amp; Terms</span>
                </button>
                <div className="text-[11px] text-center text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                  JK Sport TV {APP_VERSION_LABEL} · JK Stream Engine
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
