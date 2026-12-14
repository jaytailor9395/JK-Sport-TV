import {
  Bell,
  BellOff,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  Flame,
  Hand,
  Headphones,
  LayoutGrid,
  Mic,
  Moon,
  PictureInPicture,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Star,
  Sun,
  Trash2,
  Tv,
  Wifi,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import React, { useState } from 'react';
import type {
  AppSettings,
  MatchItem,
  MatchReminder,
  MultiViewLayout,
  SportSummary,
  SyncIntervalSec,
  ThemeMode,
} from '../types';
import { LiveLineupOrganizer } from './LiveLineupOrganizer';
import { SportIcon } from './SportIcon';
import { apiUrl, getStoredApkServerUrl, setCustomApiBaseUrl } from '../utils/api';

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
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  onInstallApp: () => void;
  showIOSGuide: boolean;
  onToggleIOSGuide: () => void;
  apkCommands: string;
  copiedCmd: boolean;
  onCopyApkCommands: () => void;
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
      <Icon className={`w-4 h-4 shrink-0 ${checked ? 'text-slate-950' : 'text-emerald-500'}`} />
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
  isInstallable,
  isInstalled,
  isIOS,
  onInstallApp,
  showIOSGuide,
  onToggleIOSGuide,
  apkCommands,
  copiedCmd,
  onCopyApkCommands,
}) => {
  const [subTab, setSubTab] = useState<SettingsSubTab>('player');
  const [favInput, setFavInput] = useState('');
  const [apiBaseInput, setApiBaseInput] = useState(() => getStoredApkServerUrl());
  const [apiBaseSaved, setApiBaseSaved] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [zipStatus, setZipStatus] = useState<string | null>(null);

  const handleSaveApiBase = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomApiBaseUrl(apiBaseInput);
    setApiBaseSaved(true);
    window.setTimeout(() => setApiBaseSaved(false), 2000);
  };

  const handleDownloadApkKit = async () => {
    setDownloadingZip(true);
    setZipStatus(null);
    try {
      const res = await fetch(apiUrl('/api/apk-kit.zip'), { cache: 'no-store' });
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
      a.download = 'JK-Sport-TV-APK-Kit.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      setZipStatus('ZIP downloaded cleanly!');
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
      {/* Settings Page Title + Reset */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white">
            App Settings
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Organized cleanly into Player, Sports, Alerts, and App &amp; APK tabs.
          </p>
        </div>

        <button
          type="button"
          onClick={onResetAllSettings}
          className="apk-btn-3d min-h-[40px] px-3.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Defaults</span>
        </button>
      </div>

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

      {/* TAB 4: DISPLAY, ANDROID TV & APK BUILDER */}
      {subTab === 'app' && (
        <div className="flex flex-col gap-5">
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
          </section>

          <section className="apk-card-3d rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="apk-btn-emerald-3d w-11 h-11 rounded-2xl text-slate-950 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                    Install JK Sport TV on Android &amp; Build APK
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Install from Chrome or export the native Capacitor `.apk` project ZIP.
                  </p>
                </div>
              </div>

              {isInstalled ? (
                <span className="apk-btn-emerald-3d min-h-[44px] px-4 rounded-xl text-slate-950 text-sm font-bold inline-flex items-center gap-2 shrink-0">
                  <Check className="w-4 h-4" />
                  <span>Running as App</span>
                </span>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={onInstallApp}
                  className="apk-btn-emerald-3d min-h-[44px] px-5 rounded-xl text-slate-950 text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Install Android App</span>
                </button>
              ) : isIOS ? (
                <button
                  type="button"
                  onClick={onToggleIOSGuide}
                  className="apk-btn-3d min-h-[44px] px-5 rounded-xl text-slate-900 dark:text-white text-sm font-bold shrink-0 cursor-pointer"
                >
                  iOS Install Steps
                </button>
              ) : (
                <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                  Open in Android Chrome to install
                </span>
              )}
            </div>

            {showIOSGuide && (
              <div className="apk-well-3d p-3.5 rounded-xl text-xs text-slate-600 dark:text-slate-300">
                1. Tap <strong>Share</strong> in Safari. 2. Tap{' '}
                <strong>Add to Home Screen</strong>.
              </div>
            )}

            <div className="pt-3 border-t border-slate-200 dark:border-white/[0.06] flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Complete APK Project ZIP (GitHub Cloud APK + Windows/Mac Scripts)
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Includes CapacitorHttp native fallback, 1-click scripts, and GitHub Actions APK compiler.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadApkKit}
                  disabled={downloadingZip}
                  className="apk-btn-emerald-3d min-h-[44px] px-4 rounded-xl text-slate-950 text-xs font-bold inline-flex items-center gap-2 shrink-0 cursor-pointer disabled:opacity-60"
                >
                  <Download className="w-4 h-4" />
                  <span>{downloadingZip ? 'Preparing ZIP...' : 'Download APK Kit (.zip)'}</span>
                </button>
              </div>
              {zipStatus && (
                <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  {zipStatus}
                </p>
              )}

              <form onSubmit={handleSaveApiBase} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="url"
                  value={apiBaseInput}
                  onChange={(e) => setApiBaseInput(e.target.value)}
                  placeholder="Optional APK Live Server URL (https://...)"
                  className="apk-well-3d flex-1 h-10 px-3 rounded-xl text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                />
                <button
                  type="submit"
                  className="apk-btn-3d min-h-[40px] px-3.5 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 shrink-0 cursor-pointer"
                >
                  {apiBaseSaved ? 'Saved for APK' : 'Save APK URL'}
                </button>
              </form>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Android APK Build Commands (Capacitor)
                </span>
                <button
                  type="button"
                  onClick={onCopyApkCommands}
                  className="apk-btn-3d min-h-[36px] px-3 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedCmd ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedCmd ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="apk-well-3d p-3.5 rounded-xl text-slate-800 dark:text-slate-200 text-xs font-mono overflow-x-auto leading-relaxed">
                {apkCommands}
              </pre>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
