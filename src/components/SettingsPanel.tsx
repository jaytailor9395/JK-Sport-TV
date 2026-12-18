import {
  Bell,
  BellOff,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Fingerprint,
  Flame,
  GitBranch,
  Hand,
  Headphones,
  KeyRound,
  LayoutGrid,
  Lock,
  LogOut,
  Mic,
  Moon,
  PictureInPicture,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Star,
  Sun,
  Trash2,
  Tv,
  Upload,
  Wifi,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import React, { useEffect, useRef, useState } from 'react';
import type {
  AppSettings,
  LockTimeoutSec,
  MatchItem,
  MatchReminder,
  MultiViewLayout,
  SportSummary,
  SyncIntervalSec,
  ThemeMode,
  VideoQualityPref,
} from '../types';
import { JkBrandLogo } from './JkBrandLogo';
import { LiveLineupOrganizer } from './LiveLineupOrganizer';
import { SportIcon } from './SportIcon';
import { apiUrl } from '../utils/api';
import { isTrustedOAuthOrigin } from '../utils/oauthOrigin';

export type FrontStreamOption = 'off' | '1' | '2' | '3' | '4' | '6' | 'auto';
type SettingsSubTab = 'player' | 'sports' | 'alerts' | 'app';

interface SettingsPanelProps {
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
  settings: AppSettings;
  onUpdateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  onResetAllSettings: () => void;
  frontStreamLimit: FrontStreamOption;
  setFrontStreamLimit: (val: FrontStreamOption) => void;
  frontStreamOptions: Array<{ id: FrontStreamOption; label: string }>;
  showFrontHud: boolean;
  onToggleGlobalHud: () => void;
  allCategoryLiveMatches: MatchItem[];
  visibleSports: SportSummary[];
  pinnedStreamIds: string[];
  onChangePinnedOrder: (ids: string[]) => void;
  onMoveToSlot: (matchId: string, targetIdx: number) => void;
  onToggleMatchInLineup: (matchId: string) => void;
  onResetPinnedOrder: () => void;
  sports: SportSummary[];
  enabledSports: string[];
  defaultSport: string;
  sportLimitNotice: string | null;
  onToggleSportVisibility: (sportId: string) => void;
  onApplySportPreset: (ids: string[], nextDefault: string) => void;
  onChangeDefaultSport: (sportId: string) => void;
  onViewMatches: () => void;
  favoriteNames: string[];
  onAddFavoriteName: (name: string) => void;
  onRemoveFavoriteName: (name: string) => void;
  onClearFavorites: () => void;
  reminders: MatchReminder[];
  onRemoveReminder: (matchId: string) => void;
  onClearReminders: () => void;
  onEnableBrowserNotifications: () => void;
  appVersion?: string;
  onOpenPrivacyPolicy?: () => void;
  hasPinLock: boolean;
  biometricSupported: boolean;
  biometricConfigured: boolean;
  onToggleSecurityLock: () => void;
  onOpenPinSetup: () => void;
  onEnrollBiometric: () => Promise<void>;
  onLockNow: () => void;
}

const LAYOUT_OPTIONS: Array<{ id: MultiViewLayout; label: string; desc: string }> = [
  { id: 'auto', label: 'Auto Grid', desc: 'Adapts 1–3 cols' },
  { id: 'master', label: 'Master 1+N', desc: 'Big #1 + Mini slots' },
  { id: 'split2', label: '2-Col Split', desc: 'Side-by-side 2x2' },
  { id: 'compact', label: '3-Col Wall', desc: 'Dense stadium wall' },
];

const SYNC_OPTIONS: Array<{ value: SyncIntervalSec; label: string }> = [
  { value: 15, label: '15s Fast' },
  { value: 30, label: '30s Normal' },
  { value: 60, label: '60s Saver' },
  { value: 0, label: 'Off' },
];

const QUALITY_OPTIONS: Array<{ value: VideoQualityPref; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: '1080p', label: '1080p Full HD' },
  { value: '720p', label: '720p HD' },
  { value: '480p', label: '480p SD' },
  { value: '360p', label: '360p Saver' },
];

interface ToggleTileProps {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}

const ToggleTile: React.FC<ToggleTileProps> = ({
  icon: Icon,
  title,
  description,
  checked,
  onToggle,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={onToggle}
    className={`min-h-[62px] px-3.5 py-2.5 rounded-xl text-left flex items-center justify-between gap-3 cursor-pointer ${
      checked
        ? 'apk-btn-emerald-3d text-slate-950'
        : 'apk-btn-3d text-slate-800 dark:text-slate-100'
    }`}
  >
    <div className="min-w-0 flex items-center gap-2.5">
      <Icon className={`w-4 h-4 shrink-0 ${checked ? 'text-slate-950' : 'text-cyan-400'}`} />
      <div className="min-w-0">
        <div className="text-xs sm:text-sm font-bold truncate">{title}</div>
        <div
          className={`text-[11px] truncate ${
            checked ? 'text-slate-900/80' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {description}
        </div>
      </div>
    </div>
    <div
      className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
        checked ? 'bg-slate-950 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
      }`}
    >
      <span
        className={`w-4 h-4 rounded-full ${
          checked ? 'bg-emerald-400' : 'bg-white dark:bg-slate-300'
        }`}
      />
    </div>
  </button>
);

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  theme,
  setTheme,
  settings,
  onUpdateSetting,
  onResetAllSettings,
  frontStreamLimit,
  setFrontStreamLimit,
  frontStreamOptions,
  showFrontHud,
  onToggleGlobalHud,
  allCategoryLiveMatches,
  visibleSports,
  pinnedStreamIds,
  onChangePinnedOrder,
  onMoveToSlot,
  onToggleMatchInLineup,
  onResetPinnedOrder,
  sports,
  enabledSports,
  defaultSport,
  sportLimitNotice,
  onToggleSportVisibility,
  onApplySportPreset,
  onChangeDefaultSport,
  onViewMatches,
  favoriteNames,
  onAddFavoriteName,
  onRemoveFavoriteName,
  onClearFavorites,
  reminders,
  onRemoveReminder,
  onClearReminders,
  onEnableBrowserNotifications,
  appVersion,
  onOpenPrivacyPolicy,
  hasPinLock,
  biometricSupported,
  biometricConfigured,
  onToggleSecurityLock,
  onOpenPinSetup,
  onEnrollBiometric,
  onLockNow,
}) => {
  const [subTab, setSubTab] = useState<SettingsSubTab>('player');
  const [favInput, setFavInput] = useState('');
  const [copiedGradleCmd, setCopiedGradleCmd] = useState(false);
  const [copiedCallback, setCopiedCallback] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [zipStatus, setZipStatus] = useState<string | null>(null);
  const [githubRepo, setGithubRepo] = useState<string>(() => {
    try {
      return localStorage.getItem('jk_github_repo') || 'jaytailor9395/JK-Sport-TV';
    } catch {
      return 'jaytailor9395/JK-Sport-TV';
    }
  });
  const [authStatus, setAuthStatus] = useState<{
    configured: boolean;
    connected: boolean;
    source?: 'session' | 'env' | null;
    callbackUrl?: string;
    user: { login: string | null; avatarUrl: string | null } | null;
  } | null>(null);
  const [tokenInput, setTokenInput] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [connectingToken, setConnectingToken] = useState(false);
  const [connectingGh, setConnectingGh] = useState(false);
  const [startingDeviceFlow, setStartingDeviceFlow] = useState(false);
  const [copiedUserCode, setCopiedUserCode] = useState(false);
  const [deviceFlow, setDeviceFlow] = useState<{
    userCode: string;
    verificationUri: string;
    intervalSec: number;
  } | null>(null);
  const [pushingBuild, setPushingBuild] = useState(false);
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [pushError, setPushError] = useState<string | null>(null);
  const [checkingGh, setCheckingGh] = useState(false);
  const [ghStatus, setGhStatus] = useState<{
    repo: string;
    latestRelease: {
      tagName: string;
      name: string;
      publishedAt: string;
      apkName: string | null;
      apkAssetId: number | null;
      apkSizeBytes: number | null;
    } | null;
    latestRun: {
      id: number;
      name: string;
      status: string;
      conclusion: string | null;
      updatedAt: string;
      currentStep: string | null;
      stepsCompleted: number;
      stepsTotal: number;
    } | null;
    hasApkInRepo: boolean;
  } | null>(null);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const deviceTimerRef = useRef<number | null>(null);
  const deviceActiveRef = useRef(false);
  const autoBuildPendingRef = useRef(false);

  const stopOAuthPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const stopDevicePolling = () => {
    if (deviceTimerRef.current !== null) {
      window.clearTimeout(deviceTimerRef.current);
      deviceTimerRef.current = null;
    }
  };

  const loadAuthStatus = async () => {
    try {
      const res = await fetch(apiUrl('/api/auth/status'), {
        credentials: 'include',
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        setAuthStatus(data);
        if (data?.user?.login && githubRepo === 'jaytailor9395/JK-Sport-TV') {
          const saved = (() => {
            try {
              return localStorage.getItem('jk_github_repo');
            } catch {
              return null;
            }
          })();
          if (!saved) {
            setGithubRepo(`${data.user.login}/JK-Sport-TV`);
          }
        }
      }
    } catch {
      // ignore transient error
    }
  };

  const checkGithubReleaseStatus = async (targetRepo = githubRepo) => {
    const cleaned = targetRepo.trim() || 'jaytailor9395/JK-Sport-TV';
    try {
      localStorage.setItem('jk_github_repo', cleaned);
    } catch {
      // ignore storage errors
    }
    setCheckingGh(true);
    try {
      const res = await fetch(
        apiUrl(`/api/github-release-status?repo=${encodeURIComponent(cleaned)}`),
        { credentials: 'include', cache: 'no-store' }
      );
      if (res.ok) {
        const data = await res.json();
        setGhStatus(data);
      }
    } catch {
      // ignore network error
    } finally {
      setCheckingGh(false);
    }
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopOAuthPolling();
        popupRef.current = null;
        setConnectingGh(false);
        setPushError(null);
        void loadAuthStatus();
        void checkGithubReleaseStatus(githubRepo);
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopOAuthPolling();
        popupRef.current = null;
        setConnectingGh(false);
        setPushError(event.data.error || 'GitHub authorization failed');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopOAuthPolling();
      deviceActiveRef.current = false;
      stopDevicePolling();
    };
  }, [githubRepo]);

  useEffect(() => {
    void loadAuthStatus();
  }, []);

  useEffect(() => {
    if (subTab === 'app') {
      void loadAuthStatus();
      void checkGithubReleaseStatus(githubRepo);
    }
  }, [subTab]);

  useEffect(() => {
    if (subTab !== 'app') return;
    const isBuilding =
      ghStatus?.latestRun?.status === 'queued' || ghStatus?.latestRun?.status === 'in_progress';
    if (!isBuilding) return;
    const timer = window.setInterval(() => {
      void checkGithubReleaseStatus(githubRepo);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [subTab, ghStatus?.latestRun?.status, githubRepo]);

  const handleConnectGitHub = async () => {
    setPushError(null);
    setConnectingGh(true);
    try {
      const res = await fetch(apiUrl('/api/auth/url'), {
        credentials: 'include',
        cache: 'no-store',
      });
      const data = (await res.json()) as { url?: string; error?: string; missingConfig?: boolean };
      if (!res.ok || !data.url) {
        setConnectingGh(false);
        setPushError(data.error || 'Unable to start GitHub connection.');
        void loadAuthStatus();
        return;
      }

      const popup = window.open(data.url, 'oauth_popup', 'width=620,height=720');
      if (!popup) {
        setConnectingGh(false);
        setPushError('Popup blocked! Allow popups for this page to sign in with GitHub.');
        return;
      }

      popupRef.current = popup;
      stopOAuthPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopOAuthPolling();
        popupRef.current = null;
        setConnectingGh(false);
        await loadAuthStatus();
      }, 500);
    } catch {
      setConnectingGh(false);
      setPushError('Network error while connecting GitHub.');
    }
  };

  const pollDeviceOnce = async () => {
    if (!deviceActiveRef.current) return;
    try {
      const res = await fetch(apiUrl('/api/auth/device/poll'), {
        method: 'POST',
        credentials: 'include',
      });
      const data = (await res.json()) as {
        status?: string;
        intervalSec?: number;
        error?: string;
        user?: { login: string | null; avatarUrl: string | null };
      };
      if (!deviceActiveRef.current) return;

      if (data.status === 'connected') {
        deviceActiveRef.current = false;
        stopDevicePolling();
        setDeviceFlow(null);
        setPushError(null);
        await loadAuthStatus();
        const nextRepo =
          data.user?.login && githubRepo === 'jaytailor9395/JK-Sport-TV'
            ? `${data.user.login}/JK-Sport-TV`
            : githubRepo;
        if (autoBuildPendingRef.current) {
          autoBuildPendingRef.current = false;
          await handleOneClickPushAndBuild(nextRepo);
        } else {
          setPushMessage(
            data.user?.login
              ? `Connected as @${data.user.login} (saved for 30 days)!`
              : 'GitHub connected (saved for 30 days)!'
          );
          void checkGithubReleaseStatus(nextRepo);
        }
        return;
      }

      if (data.status === 'pending') {
        const nextDelay = Math.max(5, data.intervalSec || 5) * 1000;
        deviceTimerRef.current = window.setTimeout(() => {
          void pollDeviceOnce();
        }, nextDelay);
        return;
      }

      deviceActiveRef.current = false;
      autoBuildPendingRef.current = false;
      stopDevicePolling();
      setDeviceFlow(null);
      setPushError(data.error || 'Code expired or authorization was denied. Generate a new code.');
    } catch {
      if (!deviceActiveRef.current) return;
      deviceTimerRef.current = window.setTimeout(() => {
        void pollDeviceOnce();
      }, 6000);
    }
  };

  const handleStartDeviceFlow = async (autoBuild = true) => {
    setPushError(null);
    setPushMessage(null);
    setStartingDeviceFlow(true);
    deviceActiveRef.current = false;
    autoBuildPendingRef.current = autoBuild;
    stopDevicePolling();
    try {
      const res = await fetch(apiUrl('/api/auth/device/start'), {
        method: 'POST',
        credentials: 'include',
      });
      const data = (await res.json()) as {
        userCode?: string;
        verificationUri?: string;
        intervalSec?: number;
        error?: string;
      };
      if (!res.ok || !data.userCode || !data.verificationUri) {
        throw new Error(data.error || 'Unable to start GitHub Quick Connect.');
      }
      const safeUri = data.verificationUri.startsWith('https://github.com/')
        ? data.verificationUri
        : 'https://github.com/login/device';

      setDeviceFlow({
        userCode: data.userCode,
        verificationUri: safeUri,
        intervalSec: Math.max(5, data.intervalSec || 5),
      });
      navigator.clipboard?.writeText(data.userCode).catch(() => {});
      setCopiedUserCode(true);
      window.setTimeout(() => setCopiedUserCode(false), 2500);

      deviceActiveRef.current = true;
      const initialDelay = Math.max(5, data.intervalSec || 5) * 1000;
      deviceTimerRef.current = window.setTimeout(() => {
        void pollDeviceOnce();
      }, initialDelay);
    } catch (err) {
      autoBuildPendingRef.current = false;
      setPushError(err instanceof Error ? err.message : 'Unable to start Quick Connect.');
    } finally {
      setStartingDeviceFlow(false);
    }
  };

  const handleCopyUserCode = () => {
    if (!deviceFlow?.userCode) return;
    navigator.clipboard?.writeText(deviceFlow.userCode).catch(() => {});
    setCopiedUserCode(true);
    window.setTimeout(() => setCopiedUserCode(false), 2000);
  };

  const handleCancelDeviceFlow = () => {
    deviceActiveRef.current = false;
    stopDevicePolling();
    setDeviceFlow(null);
  };

  const handleDisconnectGitHub = async () => {
    try {
      deviceActiveRef.current = false;
      stopDevicePolling();
      setDeviceFlow(null);
      await fetch(apiUrl('/api/auth/logout'), {
        method: 'POST',
        credentials: 'include',
      });
      setPushMessage(null);
      await loadAuthStatus();
    } catch {
      // ignore
    }
  };

  const handleConnectToken = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanedToken = tokenInput.trim();
    if (!cleanedToken) {
      setPushError('Paste your GitHub Personal Access Token first (ghp_... or github_pat_...).');
      return;
    }

    setPushError(null);
    setPushMessage(null);
    setConnectingToken(true);
    try {
      const res = await fetch(apiUrl('/api/auth/token'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: cleanedToken,
          repo: githubRepo.trim() || 'jaytailor9395/JK-Sport-TV',
        }),
      });
      const data = (await res.json()) as {
        connected?: boolean;
        error?: string;
        user?: { login: string | null; avatarUrl: string | null };
      };
      if (!res.ok || !data.connected) {
        throw new Error(data.error || 'Unable to verify GitHub token.');
      }

      setTokenInput('');
      setShowToken(false);
      await loadAuthStatus();
      const nextRepo =
        data.user?.login && githubRepo === 'jaytailor9395/JK-Sport-TV'
          ? `${data.user.login}/JK-Sport-TV`
          : githubRepo;
      setConnectingToken(false);
      await handleOneClickPushAndBuild(nextRepo);
    } catch (err) {
      setConnectingToken(false);
      setPushError(err instanceof Error ? err.message : 'GitHub token connection failed.');
    }
  };

  const handleOneClickPushAndBuild = async (overrideRepo?: string) => {
    setPushError(null);
    setPushMessage(null);
    setPushingBuild(true);
    try {
      const cleaned = (overrideRepo || githubRepo).trim() || 'jaytailor9395/JK-Sport-TV';
      const res = await fetch(apiUrl('/api/github/one-click-push-build'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repo: cleaned }),
      });
      const data = (await res.json()) as {
        error?: string;
        repo?: string;
        branch?: string;
        commitSha?: string;
        filesPushed?: number;
      };
      if (!res.ok) {
        if (res.status === 401) {
          void loadAuthStatus();
        }
        throw new Error(data.error || 'Push & APK build failed.');
      }
      setPushMessage(
        `Pushed ${data.filesPushed || 0} files to ${data.repo} (${data.commitSha?.slice(0, 7)}) — Signed APK build started automatically!`
      );
      window.setTimeout(() => void checkGithubReleaseStatus(cleaned), 2000);
    } catch (err) {
      setPushError(err instanceof Error ? err.message : '1-Click push failed.');
    } finally {
      setPushingBuild(false);
    }
  };

  const handleTriggerRebuildOnly = async () => {
    setPushError(null);
    setPushingBuild(true);
    try {
      const cleaned = githubRepo.trim() || 'jaytailor9395/JK-Sport-TV';
      const res = await fetch(apiUrl('/api/github/trigger-build'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repo: cleaned }),
      });
      const data = (await res.json()) as { error?: string; repo?: string; branch?: string };
      if (!res.ok) {
        if (res.status === 401) {
          void loadAuthStatus();
        }
        throw new Error(data.error || 'Unable to trigger build');
      }
      setPushMessage(`APK rebuild triggered on ${data.repo} (${data.branch}).`);
      window.setTimeout(() => void checkGithubReleaseStatus(cleaned), 2000);
    } catch (err) {
      setPushError(err instanceof Error ? err.message : 'Rebuild trigger failed.');
    } finally {
      setPushingBuild(false);
    }
  };

  const clientCallbackUrl = `${window.location.origin}/auth/callback`;
  const handleCopyCallback = () => {
    navigator.clipboard?.writeText(clientCallbackUrl).catch(() => {});
    setCopiedCallback(true);
    window.setTimeout(() => setCopiedCallback(false), 2000);
  };

  const kotlinBuildCmd = `gradle -p android-kotlin assembleRelease --no-daemon`;

  const handleCopyGradleCmd = () => {
    navigator.clipboard?.writeText(kotlinBuildCmd).catch(() => {});
    setCopiedGradleCmd(true);
    window.setTimeout(() => setCopiedGradleCmd(false), 2000);
  };

  const handleDownloadKotlinZip = async () => {
    const filename = 'JK-Sport-TV-Kotlin-Android.zip';
    setDownloadingZip(true);
    setZipStatus(null);
    try {
      const res = await fetch(apiUrl('/api/kotlin-apk-kit.zip'), { cache: 'no-store' });
      if (!res.ok) throw new Error('Download failed');
      const buf = await res.arrayBuffer();
      const view = new Uint8Array(buf);
      if (view.length < 4 || view[0] !== 0x50 || view[1] !== 0x4b) {
        throw new Error('Invalid ZIP data');
      }
      const blob = new Blob([buf], { type: 'application/zip' });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      setZipStatus(`${filename} downloaded cleanly!`);
    } catch {
      setZipStatus('Download blocked in preview — use AI Studio Export/Download.');
    } finally {
      setDownloadingZip(false);
    }
  };

  const submitFavorite = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = favInput.trim();
    if (cleaned.length < 2) return;
    onAddFavoriteName(cleaned);
    setFavInput('');
  };

  const subTabs: Array<{
    id: SettingsSubTab;
    label: string;
    badge?: string | number;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'player', label: 'Player', icon: SlidersHorizontal },
    { id: 'sports', label: 'Sports', badge: enabledSports.length, icon: Flame },
    {
      id: 'alerts',
      label: 'Alerts',
      badge: favoriteNames.length + reminders.length || undefined,
      icon: Bell,
    },
    { id: 'app', label: 'App & APK', icon: Smartphone },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* JK Pro "My Space & Pro Settings" Profile Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-cyan-400/20 bg-gradient-to-br from-[#0F1B35] via-[#091224] to-[#060913] p-5 sm:p-6 shadow-[0_20px_44px_-16px_rgba(0,0,0,0.82)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -left-12 w-56 h-56 rounded-full opacity-25 blur-3xl bg-[#00C2FF]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 -right-12 w-56 h-56 rounded-full opacity-20 blur-3xl bg-[#FFD60A]"
        />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <JkBrandLogo withFrame className="w-12 h-12 shrink-0" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  App Settings
                </h1>
                <span className="rounded-full bg-cyan-400/20 border border-cyan-400/35 px-2.5 py-0.5 text-[10px] font-mono font-bold text-cyan-300 uppercase">
                  JK Pro
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-300">
                {enabledSports.length} sports · Quality {settings.preferredQuality.toUpperCase()} · {favoriteNames.length + reminders.length} alerts · Multi-View {frontStreamLimit === 'off' ? 'Off' : frontStreamLimit}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onResetAllSettings}
            className="min-h-[40px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-cyan-300" />
            <span>Reset Defaults</span>
          </button>
        </div>
      </section>

      {/* Clean Settings Sub-Tabs Switcher */}
      <div
        role="tablist"
        aria-label="Settings categories"
        className="apk-well-3d p-1.5 rounded-2xl grid grid-cols-4 gap-1"
      >
        {subTabs.map((tab) => {
          const active = subTab === tab.id;
          const IconComp = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(tab.id)}
              className={`relative min-h-[44px] px-2 sm:px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                active
                  ? 'text-slate-950'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              {active && (
                <motion.div
                  layoutId="settings-subtab-pill"
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  className="absolute inset-0 apk-btn-emerald-3d rounded-xl"
                />
              )}
              <IconComp className="relative z-10 w-3.5 h-3.5 shrink-0" />
              <span className="relative z-10 truncate">{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`relative z-10 hidden sm:inline-flex font-mono text-[10px] px-1.5 py-0.5 rounded-md ${
                    active
                      ? 'bg-slate-950/15 text-slate-950'
                      : 'bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: PLAYER & MULTI-VIEW */}
      {subTab === 'player' && (
        <div className="flex flex-col gap-5">
          <section className="apk-card-3d rounded-2xl p-5 flex flex-col gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                  Front Multi-View &amp; Layout ({allCategoryLiveMatches.length} Live Now)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Choose stream count, Master 1+N or split layout, and drag/swipe matches into slots.
                </p>
              </div>

              <button
                type="button"
                onClick={onToggleGlobalHud}
                className={`min-h-[42px] px-4 rounded-xl text-xs font-bold flex items-center gap-2 shrink-0 cursor-pointer ${
                  showFrontHud
                    ? 'apk-btn-emerald-3d text-slate-950'
                    : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                }`}
              >
                {showFrontHud ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                <span>Scoreboard Overlay: {showFrontHud ? 'Visible' : 'Hidden'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {frontStreamOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFrontStreamLimit(opt.id)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold cursor-pointer ${
                    frontStreamLimit === opt.id
                      ? 'apk-btn-emerald-3d text-slate-950'
                      : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {opt.id === 'off'
                    ? 'Off (Spotlight)'
                    : opt.id === 'auto'
                      ? 'All Live'
                      : `${opt.label} ${opt.label === '1' ? 'Stream' : 'Streams'}`}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-2">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <LayoutGrid className="w-3.5 h-3.5 text-emerald-500" />
                <span>Multi-View Screen Layout</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {LAYOUT_OPTIONS.map((opt) => {
                  const active = settings.multiViewLayout === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateSetting('multiViewLayout', opt.id)}
                      className={`min-h-[54px] px-3 py-2 rounded-xl text-left cursor-pointer ${
                        active
                          ? 'apk-btn-emerald-3d text-slate-950'
                          : 'apk-btn-3d text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      <div className="text-xs font-bold">{opt.label}</div>
                      <div
                        className={`text-[11px] ${
                          active ? 'text-slate-900/80' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {opt.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-white/[0.07]">
              <LiveLineupOrganizer
                liveMatches={allCategoryLiveMatches}
                visibleSports={visibleSports}
                orderedStreamIds={pinnedStreamIds}
                onChangeOrder={onChangePinnedOrder}
                onMoveToSlot={onMoveToSlot}
                onToggleMatchInLineup={onToggleMatchInLineup}
                onResetOrder={onResetPinnedOrder}
              />
            </div>
          </section>

          <section className="apk-card-3d rounded-2xl p-5 flex flex-col gap-4">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                Video Player, Failover &amp; Data Saver
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Control server auto-switching, floating PiP, swipe gestures, data usage, and lock-screen bar.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              <ToggleTile
                icon={ShieldCheck}
                title="Auto Server Switch"
                description="Jump to backup feed if stream drops"
                checked={settings.autoFailover}
                onToggle={() => onUpdateSetting('autoFailover', !settings.autoFailover)}
              />
              <ToggleTile
                icon={Wifi}
                title="Data Saver Mode"
                description="Cap HLS bandwidth for mobile data"
                checked={settings.dataSaver}
                onToggle={() => onUpdateSetting('dataSaver', !settings.dataSaver)}
              />
              <ToggleTile
                icon={Headphones}
                title="Audio-Only Mode"
                description="Play commentary without video"
                checked={settings.audioOnly}
                onToggle={() => onUpdateSetting('audioOnly', !settings.audioOnly)}
              />
              <ToggleTile
                icon={PictureInPicture}
                title="Picture-in-Picture"
                description="Floating OS video window support"
                checked={settings.pipEnabled}
                onToggle={() => onUpdateSetting('pipEnabled', !settings.pipEnabled)}
              />
              <ToggleTile
                icon={Hand}
                title="Gesture Controls"
                description="Swipe brightness/volume + double-tap"
                checked={settings.gestureControls}
                onToggle={() => onUpdateSetting('gestureControls', !settings.gestureControls)}
              />
              <ToggleTile
                icon={RefreshCw}
                title="Lock-Screen Controls"
                description="Notification media play/pause bar"
                checked={settings.mediaSessionEnabled}
                onToggle={() => onUpdateSetting('mediaSessionEnabled', !settings.mediaSessionEnabled)}
              />
              <ToggleTile
                icon={Flame}
                title="Hero Auto-Slide"
                description="Cycle spotlight matches every 6s"
                checked={settings.heroAutoSlide}
                onToggle={() => onUpdateSetting('heroAutoSlide', !settings.heroAutoSlide)}
              />
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-white/[0.06] flex flex-col gap-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Preferred Stream Quality
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {QUALITY_OPTIONS.map((q) => (
                  <button
                    key={q.value}
                    type="button"
                    onClick={() => onUpdateSetting('preferredQuality', q.value)}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold cursor-pointer ${
                      settings.preferredQuality === q.value
                        ? 'apk-btn-emerald-3d text-slate-950'
                        : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: ALL 17 SPORTS */}
      {subTab === 'sports' && (
        <section className="apk-card-3d rounded-2xl p-5 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                Visible Sports ({enabledSports.length} of {sports.length} selected)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Enable Tennis, Cricket, Football, UFC, Basketball, or all 17 sports.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onApplySportPreset(['tennis'], 'tennis')}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-bold cursor-pointer ${
                  enabledSports.length === 1 && enabledSports[0] === 'tennis'
                    ? 'apk-btn-emerald-3d text-slate-950'
                    : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                }`}
              >
                Tennis Only
              </button>
              <button
                type="button"
                onClick={() => onApplySportPreset(['tennis', 'cricket'], 'tennis')}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-bold cursor-pointer ${
                  enabledSports.length === 2 &&
                  enabledSports.includes('tennis') &&
                  enabledSports.includes('cricket')
                    ? 'apk-btn-emerald-3d text-slate-950'
                    : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                }`}
              >
                Tennis + Cricket
              </button>
              <button
                type="button"
                onClick={() =>
                  onApplySportPreset(
                    sports.map((s) => s.id),
                    defaultSport
                  )
                }
                className={`min-h-[38px] px-3 rounded-xl text-xs font-bold cursor-pointer ${
                  enabledSports.length === sports.length
                    ? 'apk-btn-emerald-3d text-slate-950'
                    : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                }`}
              >
                All 17 Sports
              </button>
            </div>
          </div>

          {sportLimitNotice && (
            <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
              {sportLimitNotice}
            </p>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {sports.map((sport) => {
              const checked = enabledSports.includes(sport.id);
              return (
                <button
                  key={sport.id}
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  onClick={() => onToggleSportVisibility(sport.id)}
                  className={`min-h-[52px] px-3.5 py-2.5 rounded-xl text-left flex items-center justify-between gap-2 cursor-pointer ${
                    checked
                      ? 'apk-btn-emerald-3d text-slate-950'
                      : 'apk-btn-3d text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-2.5">
                    <SportIcon
                      sportId={sport.id}
                      className={`w-4 h-4 shrink-0 ${
                        checked ? 'text-slate-950' : 'text-slate-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold truncate">{sport.label}</div>
                      <div
                        className={`text-[11px] font-mono tabular-nums ${
                          checked ? 'text-slate-900/80' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {sport.liveCount} live
                      </div>
                    </div>
                  </div>

                  <div
                    className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                      checked
                        ? 'bg-slate-950 text-emerald-400'
                        : 'border border-slate-300 dark:border-white/20'
                    }`}
                  >
                    {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <label
                htmlFor="defaultSportSelect"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Default Startup Sport
              </label>
              <select
                id="defaultSportSelect"
                value={defaultSport}
                onChange={(e) => onChangeDefaultSport(e.target.value)}
                className="apk-btn-3d h-10 px-3 rounded-xl text-xs font-bold text-slate-900 dark:text-white cursor-pointer"
              >
                {visibleSports.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={onViewMatches}
              className="apk-btn-emerald-3d min-h-[44px] px-5 rounded-xl text-slate-950 text-sm font-bold cursor-pointer"
            >
              View Selected Matches
            </button>
          </div>
        </section>
      )}

      {/* TAB 3: FAVORITES & REMINDERS */}
      {subTab === 'alerts' && (
        <div className="flex flex-col gap-5">
          <section className="apk-card-3d rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                  Favorite Teams &amp; Players ({favoriteNames.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Pin favorite stars or clubs across Cricket, Tennis, Football, and all 17 sports.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateSetting('favoritesEnabled', !settings.favoritesEnabled)}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold cursor-pointer ${
                    settings.favoritesEnabled
                      ? 'apk-btn-emerald-3d text-slate-950'
                      : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                  }`}
                >
                  Following Strip: {settings.favoritesEnabled ? 'On' : 'Off'}
                </button>
                {favoriteNames.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearFavorites}
                    className="apk-btn-3d min-h-[38px] px-3 rounded-xl text-xs font-bold text-rose-500 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <form onSubmit={submitFavorite} className="flex items-center gap-2">
              <input
                type="text"
                value={favInput}
                onChange={(e) => setFavInput(e.target.value)}
                placeholder="Add player or team (e.g. Alcaraz, India, Arsenal)..."
                className="apk-well-3d flex-1 h-11 px-3.5 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
              />
              <button
                type="submit"
                className="apk-btn-emerald-3d min-h-[44px] px-4 rounded-xl text-slate-950 text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Follow</span>
              </button>
            </form>

            {favoriteNames.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {favoriteNames.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => onRemoveFavoriteName(name)}
                    className="apk-btn-3d min-h-[36px] px-3 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span>{name}</span>
                    <X className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="apk-card-3d rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                  Match Reminders ({reminders.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tap the Bell icon on any upcoming match to get alerted before kickoff or when live.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateSetting('remindersEnabled', !settings.remindersEnabled)}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    settings.remindersEnabled
                      ? 'apk-btn-emerald-3d text-slate-950'
                      : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {settings.remindersEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                  <span>Reminders: {settings.remindersEnabled ? 'On' : 'Off'}</span>
                </button>
                <button
                  type="button"
                  onClick={onEnableBrowserNotifications}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold cursor-pointer ${
                    settings.notificationsAllowed
                      ? 'apk-btn-emerald-3d text-slate-950'
                      : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                  }`}
                >
                  System Popups: {settings.notificationsAllowed ? 'Allowed' : 'Enable'}
                </button>
                {reminders.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearReminders}
                    className="apk-btn-3d min-h-[38px] px-3 rounded-xl text-xs font-bold text-rose-500 cursor-pointer"
                  >
                    Clear All
                  </button>
                )}
              </div>
            </div>

            {reminders.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {reminders.map((rem) => (
                  <div
                    key={rem.matchId}
                    className="apk-well-3d rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-white truncate">
                        {rem.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {rem.sportLabel} · {new Date(rem.startIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveReminder(rem.matchId)}
                      aria-label={`Remove reminder for ${rem.title}`}
                      className="apk-btn-3d min-h-[34px] min-w-[34px] rounded-lg text-rose-500 flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="apk-well-3d rounded-xl px-4 py-4 text-xs text-slate-500 dark:text-slate-400 text-center">
                No match reminders queued yet. Tap the Bell icon on any upcoming match card.
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: SECURITY, DISPLAY, ANDROID TV & APK BUILDER */}
      {subTab === 'app' && (
        <div className="flex flex-col gap-5">
          {/* Fingerprint Lock, E2EE & Anti-Reverse-Engineering Vault */}
          <section className="apk-card-3d rounded-2xl p-5 flex flex-col gap-4 border border-cyan-400/20">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="apk-btn-emerald-3d w-11 h-11 rounded-2xl text-slate-950 flex items-center justify-center shrink-0">
                  <Fingerprint className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                      Fingerprint Lock &amp; E2EE Security Vault
                    </h2>
                    <span className="rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2 py-0.5 text-[10px] font-mono font-bold text-emerald-500 uppercase">
                      SHA-256 · AES-GCM
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    ECDH P-256 end-to-end encrypted feeds, opaque URL tokens, R8 anti-decompile shield, and biometric app lock.
                  </p>
                </div>
              </div>

              {settings.fingerprintLockEnabled && hasPinLock && (
                <button
                  type="button"
                  onClick={onLockNow}
                  className="apk-btn-3d min-h-[40px] px-3.5 rounded-xl text-xs font-bold text-cyan-600 dark:text-cyan-300 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Lock Now</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              <ToggleTile
                icon={Fingerprint}
                title="App Fingerprint / PIN Lock"
                description={
                  hasPinLock ? 'Lock active with SHA-256 PIN' : 'Tap to set PIN & Fingerprint lock'
                }
                checked={settings.fingerprintLockEnabled}
                onToggle={onToggleSecurityLock}
              />
              <ToggleTile
                icon={Shield}
                title="Screen Capture Shield"
                description="Block screenshots / recent-apps preview"
                checked={settings.screenShieldEnabled}
                onToggle={() => onUpdateSetting('screenShieldEnabled', !settings.screenShieldEnabled)}
              />
              <ToggleTile
                icon={ShieldCheck}
                title="E2EE Strict Tunnel"
                description="ECDH P-256 + HKDF-SHA256 + replay check"
                checked={settings.e2eeStrictMode}
                onToggle={() => onUpdateSetting('e2eeStrictMode', !settings.e2eeStrictMode)}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-200 dark:border-white/[0.06]">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenPinSetup}
                  className="apk-btn-3d min-h-[38px] px-3.5 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{hasPinLock ? 'Change Security PIN' : 'Set 4–6 Digit PIN'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void onEnrollBiometric()}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    biometricConfigured
                      ? 'apk-btn-emerald-3d text-slate-950'
                      : 'apk-btn-3d text-slate-800 dark:text-cyan-300'
                  }`}
                >
                  <Fingerprint className="w-3.5 h-3.5" />
                  <span>
                    {biometricConfigured
                      ? 'Fingerprint Linked'
                      : biometricSupported
                        ? 'Link Fingerprint / Passkey'
                        : 'Link Biometric Sensor'}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
                  Auto-Lock:
                </span>
                {(
                  [
                    { value: 0, label: 'Instant' },
                    { value: 30, label: '30s' },
                    { value: 60, label: '1m' },
                    { value: 300, label: '5m' },
                  ] as Array<{ value: LockTimeoutSec; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onUpdateSetting('lockTimeoutSec', opt.value)}
                    className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                      settings.lockTimeoutSec === opt.value
                        ? 'apk-btn-emerald-3d text-slate-950'
                        : 'apk-btn-3d text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="apk-card-3d rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                  Display, Voice Search &amp; Android TV Mode
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Theme mode, live sync frequency, microphone search, and Smart TV D-Pad navigation.
                </p>
              </div>

              <div className="apk-well-3d inline-flex items-center p-1 rounded-2xl self-start">
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    theme === 'dark'
                      ? 'apk-btn-emerald-3d text-slate-950'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>Dark</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    theme === 'light'
                      ? 'apk-btn-emerald-3d text-slate-950'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>Light</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <ToggleTile
                icon={Mic}
                title="Voice Search"
                description="Mic button in header search bars"
                checked={settings.voiceSearchEnabled}
                onToggle={() => onUpdateSetting('voiceSearchEnabled', !settings.voiceSearchEnabled)}
              />
              <ToggleTile
                icon={Tv}
                title="Android TV / D-Pad Mode"
                description="Large focus rings & remote arrow keys"
                checked={settings.tvRemoteMode}
                onToggle={() => onUpdateSetting('tvRemoteMode', !settings.tvRemoteMode)}
              />
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Live Auto-Refresh Interval
              </span>
              <div className="apk-well-3d inline-flex items-center p-1 rounded-2xl">
                {SYNC_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onUpdateSetting('syncIntervalSec', opt.value)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-bold cursor-pointer ${
                      settings.syncIntervalSec === opt.value
                        ? 'apk-btn-emerald-3d text-slate-950'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {onOpenPrivacyPolicy && (
              <div className="pt-3 border-t border-slate-200 dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-cyan-400" />
                    <span>Privacy Policy, Source Attribution &amp; Terms</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Entertainment disclaimer · External public stream sources · App {appVersion || 'v2.0.0'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenPrivacyPolicy}
                  className="apk-btn-3d min-h-[40px] px-4 rounded-xl text-xs font-bold text-cyan-600 dark:text-cyan-300 shrink-0 cursor-pointer"
                >
                  View Policy &amp; Terms
                </button>
              </div>
            )}
          </section>

          <section className="apk-card-3d rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="apk-btn-emerald-3d w-11 h-11 rounded-2xl text-slate-950 flex items-center justify-center shrink-0">
                  <GitBranch className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                    In-App 1-Click GitHub Push &amp; APK Builder
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Push code, build signed <strong className="text-slate-900 dark:text-white">JK-Sport-TV-v2.0.&lt;run&gt;.apk</strong>, commit to <code className="font-mono text-emerald-500">apk/</code>, publish Releases, and download — 100% inside this app.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {authStatus?.connected && authStatus.user?.login && (
                  <button
                    type="button"
                    onClick={() => void handleDisconnectGitHub()}
                    title="Switch / Disconnect GitHub token"
                    className="apk-btn-3d min-h-[38px] px-3 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5 text-rose-500" />
                    <span>@{authStatus.user.login}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void checkGithubReleaseStatus(githubRepo)}
                  disabled={checkingGh}
                  className="apk-btn-3d min-h-[38px] px-3.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${checkingGh ? 'animate-spin' : ''}`} />
                  <span>{checkingGh ? 'Syncing...' : 'Refresh'}</span>
                </button>
              </div>
            </div>

            {!authStatus?.connected ? (
              <div className="apk-well-3d p-4 rounded-xl flex flex-col gap-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Connect with GitHub Token (Direct — No OAuth Setup Needed)
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Tap Create Token (pre-ticks <strong className="text-slate-800 dark:text-slate-200">repo</strong> +{' '}
                      <strong className="text-slate-800 dark:text-slate-200">workflow</strong>), paste code below, and your APK builds immediately.
                    </div>
                  </div>
                  <a
                    href="https://github.com/settings/tokens/new?description=JK-Sport-TV-APK-Builder&scopes=repo,workflow"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="apk-btn-3d min-h-[38px] px-3.5 rounded-xl text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Create GitHub Token</span>
                  </a>
                </div>

                <form onSubmit={(e) => void handleConnectToken(e)} className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1 flex items-center">
                    <input
                      type={showToken ? 'text' : 'password'}
                      value={tokenInput}
                      onChange={(e) => setTokenInput(e.target.value)}
                      placeholder="Paste GitHub token (ghp_... or github_pat_...)"
                      autoComplete="off"
                      spellCheck={false}
                      className="apk-well-3d w-full min-h-[44px] pl-3.5 pr-10 rounded-xl text-xs font-mono text-slate-900 dark:text-white bg-transparent outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowToken((prev) => !prev)}
                      aria-label={showToken ? 'Hide token' : 'Show token'}
                      className="absolute right-2.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={connectingToken || pushingBuild || !tokenInput.trim()}
                    className="apk-btn-emerald-3d min-h-[44px] px-5 rounded-xl text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>
                      {connectingToken
                        ? 'Verifying Token...'
                        : pushingBuild
                          ? 'Pushing & Building...'
                          : 'Connect Token & Build APK'}
                    </span>
                  </button>
                </form>

                <details className="pt-2 border-t border-slate-200 dark:border-white/[0.06]">
                  <summary className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 cursor-pointer select-none">
                    Or connect via GitHub OAuth (8-Digit Code / Popup)
                  </summary>
                  <div className="mt-3 flex flex-col gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleStartDeviceFlow(true)}
                        disabled={startingDeviceFlow || connectingGh}
                        className="apk-btn-3d min-h-[38px] px-3.5 rounded-xl text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-emerald-500" />
                        <span>{startingDeviceFlow ? 'Generating Code...' : '8-Digit Code Login'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleConnectGitHub()}
                        disabled={connectingGh || startingDeviceFlow}
                        className="apk-btn-3d min-h-[38px] px-3.5 rounded-xl text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <GitBranch className="w-3.5 h-3.5 text-emerald-500" />
                        <span>{connectingGh ? 'Connecting...' : 'Popup Login'}</span>
                      </button>
                    </div>

                    {deviceFlow && (
                      <div className="p-3.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 flex flex-col gap-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            Enter this 8-digit code on GitHub:
                          </div>
                          <button
                            type="button"
                            onClick={handleCancelDeviceFlow}
                            className="apk-btn-3d min-h-[30px] px-2.5 rounded-lg text-[11px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                            <span>Cancel</span>
                          </button>
                        </div>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <div className="apk-well-3d px-4 py-2.5 rounded-xl font-mono text-lg sm:text-xl font-extrabold tracking-[0.2em] text-emerald-500 text-center select-all">
                            {deviceFlow.userCode}
                          </div>
                          <button
                            type="button"
                            onClick={handleCopyUserCode}
                            className="apk-btn-3d min-h-[42px] px-3.5 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            {copiedUserCode ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedUserCode ? 'Code Copied' : 'Copy Code'}</span>
                          </button>
                          <a
                            href={deviceFlow.verificationUri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="apk-btn-emerald-3d min-h-[42px] px-4 rounded-xl text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Open github.com/login/device</span>
                          </a>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <code className="apk-well-3d flex-1 px-2.5 py-1.5 rounded-lg font-mono text-[11px] text-emerald-500 truncate">
                        {clientCallbackUrl}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopyCallback}
                        className="apk-btn-3d min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedCallback ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedCallback ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                </details>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={githubRepo}
                  onChange={(e) => setGithubRepo(e.target.value)}
                  placeholder="owner/repository"
                  className="apk-well-3d flex-1 min-h-[44px] px-3.5 rounded-xl text-xs font-mono text-slate-900 dark:text-white bg-transparent outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleOneClickPushAndBuild()}
                  disabled={pushingBuild}
                  className="apk-btn-emerald-3d min-h-[44px] px-5 rounded-xl text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-60"
                >
                  <Upload className={`w-4 h-4 ${pushingBuild ? 'animate-bounce' : ''}`} />
                  <span>{pushingBuild ? 'Pushing & Starting Build...' : '1-Click Push & Build APK'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleTriggerRebuildOnly()}
                  disabled={pushingBuild}
                  className="apk-btn-3d min-h-[44px] px-3.5 rounded-xl text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
                >
                  <Play className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Rebuild</span>
                </button>
              </div>
            )}

            {pushMessage && (
              <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {pushMessage}
              </p>
            )}
            {pushError && (
              <div role="alert" className="apk-well-3d p-3 rounded-xl border border-rose-500/35 flex flex-col gap-2">
                <p className="text-xs font-semibold text-rose-500">{pushError}</p>
                {authStatus?.connected && (
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href="https://github.com/settings/tokens/new?description=JK-Sport-TV-APK-Builder&scopes=repo,workflow"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="apk-btn-3d min-h-[34px] px-3 rounded-lg text-[11px] font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3 h-3 text-emerald-500" />
                      <span>Create Classic Token (repo + workflow)</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleDisconnectGitHub()}
                      className="apk-btn-emerald-3d min-h-[34px] px-3 rounded-lg text-[11px] font-bold text-slate-950 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <KeyRound className="w-3 h-3" />
                      <span>Switch / Paste Token</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {ghStatus?.latestRun && (
              <div className="apk-well-3d p-3.5 rounded-xl flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Build Status:{' '}
                    <span
                      className={
                        ghStatus.latestRun.conclusion === 'success'
                          ? 'text-emerald-500'
                          : ghStatus.latestRun.status === 'completed'
                            ? 'text-rose-500'
                            : 'text-amber-500'
                      }
                    >
                      {ghStatus.latestRun.status === 'completed'
                        ? (ghStatus.latestRun.conclusion || 'completed').toUpperCase()
                        : ghStatus.latestRun.status.replace('_', ' ').toUpperCase()}
                    </span>
                  </span>
                  {ghStatus.latestRun.stepsTotal > 0 && (
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      Step {ghStatus.latestRun.stepsCompleted}/{ghStatus.latestRun.stepsTotal}
                    </span>
                  )}
                </div>
                {ghStatus.latestRun.currentStep && (
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                    {ghStatus.latestRun.currentStep}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href={
                  ghStatus?.latestRelease?.apkAssetId
                    ? apiUrl(
                        `/api/github/download-apk?repo=${encodeURIComponent(
                          ghStatus.repo
                        )}&source=release&assetId=${ghStatus.latestRelease.apkAssetId}&filename=${encodeURIComponent(
                          ghStatus.latestRelease.apkName || 'JK-Sport-TV-latest.apk'
                        )}`
                      )
                    : apiUrl(
                        `/api/github/download-apk?repo=${encodeURIComponent(
                          githubRepo.trim() || 'jaytailor9395/JK-Sport-TV'
                        )}&source=repo&filename=JK-Sport-TV-latest.apk`
                      )
                }
                download={ghStatus?.latestRelease?.apkName || 'JK-Sport-TV-latest.apk'}
                className="apk-well-3d p-3 rounded-xl flex items-center justify-between gap-2 hover:border-emerald-500/40 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-500">
                    Release APK (In-App Download)
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate mt-0.5">
                    {ghStatus?.latestRelease?.apkName ||
                      (ghStatus?.latestRelease?.tagName
                        ? `${ghStatus.latestRelease.tagName} APK`
                        : 'Waiting for first v2.0 build')}
                  </div>
                </div>
                <Download className="w-4 h-4 text-emerald-500 shrink-0" />
              </a>

              <a
                href={apiUrl(
                  `/api/github/download-apk?repo=${encodeURIComponent(
                    githubRepo.trim() || 'jaytailor9395/JK-Sport-TV'
                  )}&source=repo&filename=JK-Sport-TV-latest.apk`
                )}
                download="JK-Sport-TV-latest.apk"
                className="apk-well-3d p-3 rounded-xl flex items-center justify-between gap-2 hover:border-emerald-500/40 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-500">
                    Repo APK (apk/ Folder)
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate mt-0.5">
                    {ghStatus?.hasApkInRepo
                      ? 'JK-Sport-TV-latest.apk (Ready)'
                      : 'apk/JK-Sport-TV-latest.apk'}
                  </div>
                </div>
                <Download className="w-4 h-4 text-emerald-500 shrink-0" />
              </a>
            </div>
          </section>

          <section className="apk-card-3d rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="apk-btn-emerald-3d w-11 h-11 rounded-2xl text-slate-950 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                    Pure Native Kotlin Android Studio &amp; APK
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    100% Native Jetpack Compose + Material 3 + Media3 ExoPlayer HLS + OkHttp (Zero PWA / Zero Capacitor).
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleDownloadKotlinZip}
                disabled={downloadingZip}
                className="apk-btn-emerald-3d min-h-[44px] px-5 rounded-xl text-slate-950 text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                <span>{downloadingZip ? 'Preparing...' : 'Download Kotlin Project (.zip)'}</span>
              </button>
            </div>

            {zipStatus && (
              <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {zipStatus}
              </p>
            )}

            <div className="pt-3 border-t border-slate-200 dark:border-white/[0.06] flex flex-col gap-3">
              <div className="apk-well-3d p-3.5 rounded-xl text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                GitHub Actions workflow <code className="font-mono text-emerald-500">.github/workflows/build-kotlin-apk.yml</code> commits <strong className="text-slate-900 dark:text-white">apk/JK-Sport-TV-v2.0.&lt;run&gt;.apk</strong> directly into the GitHub repo AND publishes it to GitHub Releases with <code className="font-mono text-emerald-500">CHANGELOG.md</code> notes and auto-incrementing versionCode for seamless updates.
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Local Kotlin APK Build Command (Gradle 8.9 / JDK 17)
                </span>
                <button
                  type="button"
                  onClick={handleCopyGradleCmd}
                  className="apk-btn-3d min-h-[36px] px-3 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedGradleCmd ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedGradleCmd ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="apk-well-3d p-3.5 rounded-xl text-slate-800 dark:text-slate-200 text-xs font-mono overflow-x-auto leading-relaxed">
                {kotlinBuildCmd}
              </pre>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
