export type AppTab = 'matches' | 'playlists' | 'saved' | 'settings';

export type ScheduleFilter = 'all' | 'live' | 'today' | 'tomorrow';

export type ThemeMode = 'dark' | 'light';

export type MultiViewLayout = 'auto' | 'master' | 'split2' | 'compact';

export type SyncIntervalSec = 0 | 15 | 30 | 60;

export type VideoQualityPref = 'auto' | '1080p' | '720p' | '480p' | '360p';

export type LockTimeoutSec = 0 | 30 | 60 | 300;

export interface AppSettings {
  multiViewLayout: MultiViewLayout;
  autoFailover: boolean;
  pipEnabled: boolean;
  gestureControls: boolean;
  dataSaver: boolean;
  audioOnly: boolean;
  voiceSearchEnabled: boolean;
  tvRemoteMode: boolean;
  mediaSessionEnabled: boolean;
  favoritesEnabled: boolean;
  remindersEnabled: boolean;
  notificationsAllowed: boolean;
  syncIntervalSec: SyncIntervalSec;
  heroAutoSlide: boolean;
  preferredQuality: VideoQualityPref;
  fingerprintLockEnabled: boolean;
  biometricUnlockPreferred: boolean;
  screenShieldEnabled: boolean;
  lockTimeoutSec: LockTimeoutSec;
  e2eeStrictMode: boolean;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  multiViewLayout: 'auto',
  autoFailover: true,
  pipEnabled: true,
  gestureControls: true,
  dataSaver: false,
  audioOnly: false,
  voiceSearchEnabled: true,
  tvRemoteMode: false,
  mediaSessionEnabled: true,
  favoritesEnabled: true,
  remindersEnabled: true,
  notificationsAllowed: false,
  syncIntervalSec: 30,
  heroAutoSlide: true,
  preferredQuality: 'auto',
  fingerprintLockEnabled: false,
  biometricUnlockPreferred: true,
  screenShieldEnabled: true,
  lockTimeoutSec: 0,
  e2eeStrictMode: true,
};

export interface MatchReminder {
  matchId: string;
  title: string;
  sportLabel: string;
  startIso: string;
  notified?: boolean;
}

export interface SportSummary {
  id: string;
  label: string;
  group: 'popular' | 'court' | 'combat' | 'precision';
  totalCount: number;
  liveCount: number;
}

export interface MatchItem {
  id: string;
  numericId: number;
  kind: 'sportplus' | 'featured';
  sportId: string;
  sportLabel: string;
  tournament: string;
  title: string;
  homeName: string;
  awayName: string;
  homeLogo: string;
  awayLogo: string;
  homeScore: string;
  awayScore: string;
  setsHome: string;
  setsAway: string;
  gameHome: string;
  gameAway: string;
  servingTeam: 'home' | 'away' | null;
  status: 'live' | 'upcoming' | 'ended';
  startIso: string;
  clockLabel: string;
  periods: Array<{ period: string; home: string; away: string }>;
  fallbackServers?: StreamServer[];
}

export interface StreamServer {
  id: string;
  label: string;
  quality: string;
  isHls: boolean;
  isDash?: boolean;
  playbackUrl: string;
  licenseUrl?: string;
}

export interface MatchDetailResponse {
  id: string;
  title: string;
  homeName: string;
  awayName: string;
  homeLogo: string;
  awayLogo: string;
  homeScore: string;
  awayScore: string;
  setsHome: string;
  setsAway: string;
  gameHome: string;
  gameAway: string;
  servingTeam: 'home' | 'away' | null;
  periods: Array<{ period: string; home: string; away: string }>;
  status: 'live' | 'upcoming' | 'ended';
  matchStatus?: string;
  venue?: string;
  description?: string;
  clockLabel: string;
  trackerUrl: string | null;
  servers: StreamServer[];
}

export interface FeaturedEvent {
  id: string;
  title: string;
  sportId: string;
  category: string;
  subtitle: string;
  timeLabel: string;
  servers: StreamServer[];
}

export interface TvChannel {
  id: string;
  name: string;
  image: string;
  country: string;
  category: string;
  isHls: boolean;
  playbackUrl: string;
}

export interface OttChannel {
  id: string;
  num: number;
  name: string;
  group: string;
  logo: string;
  country: string;
  isHls: boolean;
  isDash?: boolean;
  playbackUrl: string;
  licenseUrl?: string;
}

export interface OttPlaylist {
  id: string;
  name: string;
  sourceType: 'm3u' | 'xtream' | 'local' | 'starter';
  sourceSummary: string;
  expiresAt?: string;
  updatedAt: string;
  channels: OttChannel[];
}

export interface PlayerSession {
  mode: 'match' | 'featured' | 'playlist';
  title: string;
  subtitle: string;
  matchId?: string;
  initialMatch?: MatchItem;
  servers?: StreamServer[];
}
