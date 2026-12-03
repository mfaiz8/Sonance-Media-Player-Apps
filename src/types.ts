export type ThemeMode = 'dark' | 'light';
export type AudioQuality = 'standard' | 'high' | 'lossless';
export type EqPreset =
  | 'flat'
  | 'acoustic'
  | 'bass'
  | 'vocal'
  | 'late-night'
  | 'electronic'
  | 'studio'
  | 'custom';
export type EqBands = [number, number, number, number, number];
export type RepeatMode = 'off' | 'all' | 'one';
export type ShuffleMode = 'off' | 'intelligent' | 'random';
export type TrackOrderMode = 'custom' | 'title' | 'artist' | 'duration' | 'recent';
export type AppTab = 'discover' | 'library' | 'playlists' | 'settings';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  source: 'stream' | 'local';
  coverUrl?: string;
  coverTone?: string;
  formatLabel: string;
  sampleRateLabel: string;
  genre: string;
  bpm?: number;
  addedAt: number;
  fileSizeBytes?: number;
  folderPath?: string;
}

export interface Playlist {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  folder: string;
  accentColor: string;
  sortOrder: number;
  trackOrderMode: TrackOrderMode;
  pinned: boolean;
  trackIds: string[];
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PlaybackPreferences {
  theme: ThemeMode;
  audioQuality: AudioQuality;
  eqPreset: EqPreset;
  eqEnabled: boolean;
  eqBands: EqBands;
  eqPreamp: number;
  eqLimiter: boolean;
  hapticsEnabled: boolean;
  offlineMode: boolean;
  intelligentShuffle: boolean;
}

export interface SleepTimerState {
  active: boolean;
  mode: 'minutes' | 'end-of-track';
  totalSeconds: number;
  remainingSeconds: number;
}
