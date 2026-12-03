import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {onAuthStateChanged, signInWithPopup, signOut, User} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {DEFAULT_PLAYLISTS, STREAMING_TRACKS} from '../data/catalog';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
} from '../firebase';
import {
  AudioQuality,
  EqBands,
  EqPreset,
  PlaybackPreferences,
  Playlist,
  RepeatMode,
  ShuffleMode,
  SleepTimerState,
  ThemeMode,
  Track,
  TrackOrderMode,
} from '../types';
import {EQ_BAND_SPECS, getEqPresetConfig} from '../utils/eqPresets';
import {sanitizeHexColor} from '../utils/cryptoStorage';
import {setHapticsEnabled, triggerHaptic} from '../utils/haptics';
import {
  buildIntelligentQueue,
  scoreTrackTransition,
  shuffleArrayRandom,
} from '../utils/intelligentShuffle';
import {
  clearAllLocalTracks,
  clearAllOfflineAudio,
  getAllLocalTrackMetadata,
  getAppStateValue,
  getLocalTrackBlob,
  getOfflineAudioBlob,
  getOfflineCacheBytes,
  getOfflineCachedTrackIds,
  LocalSnapshotState,
  removeLocalTrack,
  removeOfflineAudio,
  saveOfflineAudioBlob,
  setAppStateValue,
} from '../utils/localDb';
import {
  autoRescanSavedDirectories,
  scanFileList,
  scanWithDirectoryPicker,
} from '../utils/localScanner';
import {
  canSynthesizeOffline,
  synthesizeOfflineWavBlob,
} from '../utils/offlineAudioEngine';

const DEFAULT_PREFS: PlaybackPreferences = {
  theme: 'dark',
  audioQuality: 'high',
  eqPreset: 'flat',
  eqEnabled: true,
  eqBands: [0, 0, 0, 0, 0],
  eqPreamp: 0,
  eqLimiter: true,
  hapticsEnabled: true,
  offlineMode: true,
  intelligentShuffle: true,
};

function getDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web Device';
  const ua = navigator.userAgent;
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) return 'Android Mobile';
  if (/Mac/i.test(ua)) return 'Mac Desktop';
  if (/Windows/i.test(ua)) return 'Windows PC';
  return 'Web Player';
}

interface PlayerContextValue {
  tracks: Track[];
  localTracks: Track[];
  streamingTracks: Track[];
  playlists: Playlist[];
  likedTrackIds: string[];
  offlineCachedIds: string[];
  offlineCacheBytes: number;
  downloadingIds: string[];
  queueTrackIds: string[];
  historyTrackIds: string[];
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  shuffle: boolean;
  shuffleMode: ShuffleMode;
  repeatMode: RepeatMode;
  preferences: PlaybackPreferences;
  sleepTimer: SleepTimerState;
  isOnline: boolean;
  isScanningLocal: boolean;
  scanProgress: {done: number; total: number} | null;
  toastMessage: string | null;
  user: User | null;
  authReady: boolean;
  cloudConfigured: boolean;
  isSyncing: boolean;
  lastSyncedAt: number | null;
  lockScreenOpen: boolean;
  setLockScreenOpen: (open: boolean) => void;
  nowPlayingExpanded: boolean;
  setNowPlayingExpanded: (open: boolean) => void;
  queueOpen: boolean;
  setQueueOpen: (open: boolean) => void;
  equalizerOpen: boolean;
  setEqualizerOpen: (open: boolean) => void;
  setEqPreset: (preset: EqPreset) => void;
  setEqBand: (bandIndex: number, gainDb: number) => void;
  resetEqualizer: () => void;
  getAnalyserNode: () => AnalyserNode | null;
  playTrack: (
    trackId: string,
    queueContextIds?: string[],
    overrideShuffleMode?: ShuffleMode
  ) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  playNextInQueue: () => Promise<void>;
  playPreviousInQueue: () => Promise<void>;
  seekTo: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleShuffle: () => void;
  setShuffleMode: (mode: ShuffleMode) => void;
  resequenceIntelligentQueue: () => void;
  cycleRepeat: () => void;
  addToQueue: (trackId: string) => void;
  playNextItem: (trackId: string) => void;
  removeFromQueue: (index: number) => void;
  moveQueueItem: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;
  toggleLike: (trackId: string) => void;
  downloadForOffline: (trackId: string) => Promise<void>;
  removeOfflineCache: (trackId: string) => Promise<void>;
  downloadPlaylistOffline: (playlistId: string) => Promise<void>;
  cacheAllBuiltInOffline: () => Promise<void>;
  clearOfflineCache: () => Promise<void>;
  createPlaylist: (data: {
    name: string;
    description: string;
    folder: string;
    accentColor: string;
  }) => Promise<Playlist>;
  updatePlaylistMeta: (
    playlistId: string,
    patch: Partial<Pick<Playlist, 'name' | 'description' | 'folder' | 'accentColor' | 'pinned'>>
  ) => Promise<void>;
  deletePlaylist: (playlistId: string) => Promise<void>;
  addTrackToPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  reorderPlaylistTracks: (
    playlistId: string,
    fromIndex: number,
    toIndex: number
  ) => Promise<void>;
  setPlaylistSortMode: (playlistId: string, mode: TrackOrderMode) => Promise<void>;
  movePlaylistOrder: (playlistId: string, direction: 'up' | 'down') => Promise<void>;
  scanLocalDirectory: () => Promise<void>;
  scanLocalFilesFallback: (files: FileList | File[]) => Promise<void>;
  rescanSavedFolders: () => Promise<void>;
  deleteLocalTrackItem: (trackId: string) => Promise<void>;
  clearLocalLibrary: () => Promise<void>;
  updatePreferences: (patch: Partial<PlaybackPreferences>) => void;
  setTheme: (theme: ThemeMode) => void;
  startSleepTimer: (mode: 'minutes' | 'end-of-track', minutes?: number) => void;
  cancelSleepTimer: () => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  syncNow: () => Promise<void>;
  interpretVoiceCommand: (
    transcript: string,
    onSearchApply: (q: string) => void
  ) => void;
  showToast: (msg: string) => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export const PlayerProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [localTracks, setLocalTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>(DEFAULT_PLAYLISTS);
  const [likedTrackIds, setLikedTrackIds] = useState<string[]>(['stream-01', 'stream-03']);
  const [offlineCachedIds, setOfflineCachedIds] = useState<string[]>([]);
  const [offlineCacheBytes, setOfflineCacheBytes] = useState<number>(0);
  const [downloadingIds, setDownloadingIds] = useState<string[]>([]);
  const [queueTrackIds, setQueueTrackIds] = useState<string[]>(
    STREAMING_TRACKS.map((t) => t.id)
  );
  const [historyTrackIds, setHistoryTrackIds] = useState<string[]>([]);
  const [currentTrackId, setCurrentTrackId] = useState<string>('stream-01');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(36);
  const [volume, setVolumeState] = useState(0.85);
  const [shuffleMode, setShuffleModeState] = useState<ShuffleMode>('off');
  const shuffle = shuffleMode !== 'off';
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
  const [preferences, setPreferences] = useState<PlaybackPreferences>(DEFAULT_PREFS);
  const [sleepTimer, setSleepTimer] = useState<SleepTimerState>({
    active: false,
    mode: 'minutes',
    totalSeconds: 0,
    remainingSeconds: 0,
  });
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isScanningLocal, setIsScanningLocal] = useState(false);
  const [scanProgress, setScanProgress] = useState<{done: number; total: number} | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [lockScreenOpen, setLockScreenOpen] = useState(false);
  const [nowPlayingExpanded, setNowPlayingExpanded] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [equalizerOpen, setEqualizerOpen] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);
  const loadedSourceKeyRef = useRef<string>('');
  const audioCtxRef = useRef<AudioContext | null>(null);
  const eqGraphRef = useRef<{
    preamp: GainNode;
    filters: BiquadFilterNode[];
    compressor: DynamicsCompressorNode;
    analyser: AnalyserNode;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const hydrationDoneRef = useRef(false);
  const isRemoteSyncUpdateRef = useRef(false);

  const tracks = useMemo(() => {
    const map = new Map<string, Track>();
    for (const t of STREAMING_TRACKS) map.set(t.id, t);
    for (const t of localTracks) map.set(t.id, t);
    return Array.from(map.values());
  }, [localTracks]);

  const trackMap = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);

  const currentTrack = useMemo(
    () => tracks.find((t) => t.id === currentTrackId) ?? tracks[0] ?? null,
    [tracks, currentTrackId]
  );

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 3200);
  }, []);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', preferences.theme === 'dark' ? '#09090b' : '#fafafa');
    }
    setHapticsEnabled(preferences.hapticsEnabled);
  }, [preferences.theme, preferences.hapticsEnabled]);

  // Network connectivity status
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Hydrate persisted state & local library from IndexedDB on boot
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [storedLocal, cachedIds, cacheBytes, snapshot] = await Promise.all([
          getAllLocalTrackMetadata(),
          getOfflineCachedTrackIds(),
          getOfflineCacheBytes(),
          getAppStateValue<LocalSnapshotState>('snapshot_v1'),
        ]);
        if (cancelled) return;
        setLocalTracks(storedLocal);
        setOfflineCachedIds(cachedIds);
        setOfflineCacheBytes(cacheBytes);

        if (snapshot) {
          if (snapshot.playlists?.length) setPlaylists(snapshot.playlists);
          if (snapshot.queueTrackIds?.length) setQueueTrackIds(snapshot.queueTrackIds);
          if (snapshot.likedTrackIds) setLikedTrackIds(snapshot.likedTrackIds);
          if (snapshot.currentTrackId) setCurrentTrackId(snapshot.currentTrackId);
          if (typeof snapshot.positionSec === 'number') setCurrentTime(snapshot.positionSec);
          if (
            snapshot.shuffleMode === 'off' ||
            snapshot.shuffleMode === 'intelligent' ||
            snapshot.shuffleMode === 'random'
          ) {
            setShuffleModeState(snapshot.shuffleMode);
          }
          if (snapshot.preferences) setPreferences({...DEFAULT_PREFS, ...snapshot.preferences});
        }
        hydrationDoneRef.current = true;

        // Automatic background rescan of previously granted device folders
        const rescanned = await autoRescanSavedDirectories();
        if (!cancelled && rescanned.length > 0) {
          setLocalTracks((prev) => {
            const byId = new Map(prev.map((t) => [t.id, t]));
            for (const item of rescanned) byId.set(item.id, item);
            return Array.from(byId.values());
          });
        }
      } catch {
        hydrationDoneRef.current = true;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Persist local snapshot to IndexedDB whenever state changes
  useEffect(() => {
    if (!hydrationDoneRef.current) return;
    const payload: LocalSnapshotState = {
      playlists,
      queueTrackIds,
      likedTrackIds,
      currentTrackId,
      positionSec: Math.floor(currentTime),
      shuffleMode,
      preferences,
    };
    const timer = window.setTimeout(() => {
      void setAppStateValue('snapshot_v1', payload);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [playlists, queueTrackIds, likedTrackIds, currentTrackId, shuffleMode, preferences, currentTime]);

  const applyEqToGraph = useCallback(
    (prefs: PlaybackPreferences) => {
      const graph = eqGraphRef.current;
      if (!graph) return;
      if (!prefs.eqEnabled) {
        graph.preamp.gain.value = 1;
        graph.filters.forEach((f) => {
          f.gain.value = 0;
        });
      } else {
        graph.preamp.gain.value = Math.pow(10, prefs.eqPreamp / 20);
        graph.filters.forEach((f, idx) => {
          f.gain.value = prefs.eqBands[idx] ?? 0;
        });
      }
      if (prefs.eqLimiter) {
        graph.compressor.threshold.value = -2;
        graph.compressor.knee.value = 6;
        graph.compressor.ratio.value = 12;
        graph.compressor.attack.value = 0.003;
        graph.compressor.release.value = 0.15;
      } else {
        graph.compressor.threshold.value = 0;
        graph.compressor.ratio.value = 1;
      }
    },
    []
  );

  // Lazily setup Web Audio 5-band Equalizer + Preamp + Limiter + Analyser on first play gesture
  const ensureAudioGraph = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || audioCtxRef.current) return;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const source = ctx.createMediaElementSource(audio);
      const preamp = ctx.createGain();

      const filters = EQ_BAND_SPECS.map((spec) => {
        const filter = ctx.createBiquadFilter();
        filter.type = spec.type;
        filter.frequency.value = spec.frequency;
        filter.Q.value = 1.05;
        return filter;
      });

      const compressor = ctx.createDynamicsCompressor();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.78;

      source.connect(preamp);
      let head: AudioNode = preamp;
      for (const filter of filters) {
        head.connect(filter);
        head = filter;
      }
      head.connect(compressor);
      compressor.connect(analyser);
      analyser.connect(ctx.destination);

      audioCtxRef.current = ctx;
      eqGraphRef.current = {preamp, filters, compressor, analyser};
      applyEqToGraph(preferences);
    } catch {
      // Fallback safely to direct <audio> output
    }
  }, [applyEqToGraph, preferences]);

  // Apply live EQ changes
  useEffect(() => {
    applyEqToGraph(preferences);
  }, [
    applyEqToGraph,
    preferences,
    preferences.eqEnabled,
    preferences.eqBands,
    preferences.eqPreamp,
    preferences.eqLimiter,
  ]);

  const getAnalyserNode = useCallback(() => eqGraphRef.current?.analyser ?? null, []);

  const revokeActiveObjectUrl = useCallback(() => {
    if (activeObjectUrlRef.current) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
      activeObjectUrlRef.current = null;
    }
  }, []);

  // Load audio source lazily (strictly 1 ObjectURL active at a time for low memory)
  const loadAudioForTrack = useCallback(
    async (track: Track, quality: AudioQuality): Promise<boolean> => {
      const audio = audioRef.current;
      if (!audio) return false;

      const desiredKey = `${track.id}:${quality}:${preferences.offlineMode ? 'off' : 'on'}`;
      if (loadedSourceKeyRef.current === desiredKey && audio.src) {
        return true;
      }

      revokeActiveObjectUrl();

      if (track.source === 'local') {
        const blob = await getLocalTrackBlob(track.id);
        if (!blob) {
          showToast('Local file is unavailable. Re-scan your device folder.');
          return false;
        }
        const objUrl = URL.createObjectURL(blob);
        activeObjectUrlRef.current = objUrl;
        audio.src = objUrl;
        loadedSourceKeyRef.current = desiredKey;
        return true;
      }

      // Check offline cache first for uninterrupted playback & zero data usage
      const offlineBlob = await getOfflineAudioBlob(track.id, quality);
      if (offlineBlob) {
        const objUrl = URL.createObjectURL(offlineBlob);
        activeObjectUrlRef.current = objUrl;
        audio.src = objUrl;
        loadedSourceKeyRef.current = desiredKey;
        return true;
      }

      // Offline-first local synthesis for built-in tracks when offline or in Offline App mode
      if (preferences.offlineMode || !isOnline) {
        if (canSynthesizeOffline(track.id)) {
          const synthBlob = synthesizeOfflineWavBlob(track.id, quality);
          if (synthBlob) {
            const objUrl = URL.createObjectURL(synthBlob);
            activeObjectUrlRef.current = objUrl;
            audio.src = objUrl;
            loadedSourceKeyRef.current = desiredKey;
            void saveOfflineAudioBlob(track.id, quality, synthBlob).then(async () => {
              setOfflineCachedIds((prev) =>
                prev.includes(track.id) ? prev : [...prev, track.id]
              );
              setOfflineCacheBytes(await getOfflineCacheBytes());
            });
            return true;
          }
        }
        showToast('Track is not cached yet. Play local files or cache tracks online.');
        return false;
      }

      audio.src = `/api/stream/${encodeURIComponent(track.id)}?quality=${quality}`;
      loadedSourceKeyRef.current = desiredKey;
      return true;
    },
    [isOnline, preferences.offlineMode, revokeActiveObjectUrl, showToast]
  );

  // Create single shared <audio> element once
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.crossOrigin = 'anonymous';
    audio.volume = volume;
    audioRef.current = audio;

    return () => {
      audio.pause();
      audio.src = '';
      revokeActiveObjectUrl();
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const playTrack = useCallback(
    async (
      trackId: string,
      queueContextIds?: string[],
      overrideShuffleMode?: ShuffleMode
    ) => {
      const target = tracks.find((t) => t.id === trackId);
      if (!target || !audioRef.current) return;

      triggerHaptic('medium');

      const effectiveShuffle = overrideShuffleMode ?? shuffleMode;
      if (queueContextIds && queueContextIds.length > 0) {
        if (effectiveShuffle === 'intelligent') {
          const ordered = buildIntelligentQueue(trackId, queueContextIds, trackMap);
          setQueueTrackIds(ordered);
        } else if (effectiveShuffle === 'random') {
          const others = shuffleArrayRandom(
            queueContextIds.filter((id) => id !== trackId)
          );
          setQueueTrackIds([trackId, ...others]);
        } else {
          setQueueTrackIds(queueContextIds);
        }
      } else if (!queueTrackIds.includes(trackId)) {
        setQueueTrackIds((prev) => [trackId, ...prev]);
      }

      if (currentTrackId && currentTrackId !== trackId) {
        setHistoryTrackIds((prev) => [currentTrackId, ...prev.slice(0, 29)]);
      }

      setCurrentTrackId(trackId);
      setCurrentTime(0);
      setDuration(target.durationSec);

      const loaded = await loadAudioForTrack(target, preferences.audioQuality);
      if (!loaded) {
        setIsPlaying(false);
        return;
      }

      ensureAudioGraph();
      if (audioCtxRef.current?.state === 'suspended') {
        await audioCtxRef.current.resume().catch(() => {});
      }

      try {
        audioRef.current.volume = volume;
        await audioRef.current.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
        showToast('Tap play again to start audio playback.');
      }
    },
    [
      currentTrackId,
      ensureAudioGraph,
      loadAudioForTrack,
      preferences.audioQuality,
      queueTrackIds,
      showToast,
      shuffleMode,
      trackMap,
      tracks,
      volume,
    ]
  );

  const togglePlayPause = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;

    triggerHaptic('medium');

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    if (!audio.src || loadedSourceKeyRef.current === '') {
      const loaded = await loadAudioForTrack(currentTrack, preferences.audioQuality);
      if (!loaded) return;
      if (currentTime > 0 && currentTime < currentTrack.durationSec - 1) {
        audio.currentTime = currentTime;
      }
    }

    ensureAudioGraph();
    if (audioCtxRef.current?.state === 'suspended') {
      await audioCtxRef.current.resume().catch(() => {});
    }

    try {
      audio.volume = volume;
      await audio.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  }, [
    currentTime,
    currentTrack,
    ensureAudioGraph,
    isPlaying,
    loadAudioForTrack,
    preferences.audioQuality,
    volume,
  ]);

  const playNextInQueue = useCallback(async () => {
    if (queueTrackIds.length === 0) return;
    triggerHaptic('light');

    if (repeatMode === 'one' && currentTrack) {
      await playTrack(currentTrack.id);
      return;
    }

    const currentIndex = queueTrackIds.indexOf(currentTrackId);
    const nextIndex = currentIndex + 1;

    if (nextIndex < queueTrackIds.length) {
      await playTrack(queueTrackIds[nextIndex]);
      return;
    }

    if (repeatMode === 'all') {
      if (shuffleMode === 'intelligent' && queueTrackIds.length > 1 && currentTrack) {
        // Choose the best cohesive next track from the full queue, then re-sequence from it
        const others = queueTrackIds.filter((id) => id !== currentTrack.id);
        const recent = historyTrackIds
          .slice(0, 2)
          .map((id) => trackMap.get(id))
          .filter((t): t is Track => Boolean(t));
        const bestNext = others
          .map((id) => ({
            id,
            score: trackMap.get(id)
              ? scoreTrackTransition(currentTrack, trackMap.get(id)!, recent).score
              : 0,
          }))
          .sort((a, b) => b.score - a.score)[0]?.id;
        const starterId = bestNext ?? queueTrackIds[0];
        const reordered = buildIntelligentQueue(starterId, queueTrackIds, trackMap);
        await playTrack(starterId, reordered, 'off');
        return;
      }
      if (shuffleMode === 'random' && queueTrackIds.length > 1) {
        const others = shuffleArrayRandom(
          queueTrackIds.filter((id) => id !== currentTrackId)
        );
        const nextId = others[0] ?? queueTrackIds[0];
        await playTrack(nextId, [nextId, ...others.slice(1)], 'off');
        return;
      }
      await playTrack(queueTrackIds[0]);
    } else {
      audioRef.current?.pause();
      setIsPlaying(false);
    }
  }, [
    currentTrack,
    currentTrackId,
    historyTrackIds,
    playTrack,
    queueTrackIds,
    repeatMode,
    shuffleMode,
    trackMap,
  ]);

  const playPreviousInQueue = useCallback(async () => {
    const audio = audioRef.current;
    triggerHaptic('light');
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    if (historyTrackIds.length > 0) {
      const prevId = historyTrackIds[0];
      setHistoryTrackIds((prev) => prev.slice(1));
      await playTrack(prevId);
      return;
    }

    const idx = queueTrackIds.indexOf(currentTrackId);
    if (idx > 0) {
      await playTrack(queueTrackIds[idx - 1]);
    } else if (queueTrackIds.length > 0) {
      await playTrack(queueTrackIds[queueTrackIds.length - 1]);
    }
  }, [currentTrackId, historyTrackIds, playTrack, queueTrackIds]);

  const seekTo = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const clamped = Math.max(0, Math.min(seconds, audio.duration || duration || 0));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, [duration]);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
  }, []);

  // Attach audio element listeners
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime || 0);
    };
    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onEnded = () => {
      if (sleepTimer.active && sleepTimer.mode === 'end-of-track') {
        setIsPlaying(false);
        setSleepTimer({active: false, mode: 'minutes', totalSeconds: 0, remainingSeconds: 0});
        showToast('Sleep timer finished at end of track.');
        return;
      }
      void playNextInQueue();
    };
    const onPause = () => setIsPlaying(false);
    const onPlay = () => setIsPlaying(true);

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('play', onPlay);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('play', onPlay);
    };
  }, [playNextInQueue, showToast, sleepTimer.active, sleepTimer.mode]);

  // Sleep Timer countdown with 10-second gentle fade-out
  useEffect(() => {
    if (!sleepTimer.active || sleepTimer.mode !== 'minutes') return;
    const interval = window.setInterval(() => {
      setSleepTimer((prev) => {
        if (!prev.active || prev.mode !== 'minutes') return prev;
        const nextRem = prev.remainingSeconds - 1;
        if (nextRem <= 10 && nextRem > 0 && audioRef.current) {
          audioRef.current.volume = volume * (nextRem / 10);
        }
        if (nextRem <= 0) {
          if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.volume = volume;
          }
          setIsPlaying(false);
          showToast('Sleep timer paused playback.');
          return {active: false, mode: 'minutes', totalSeconds: 0, remainingSeconds: 0};
        }
        return {...prev, remainingSeconds: nextRem};
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [sleepTimer.active, sleepTimer.mode, showToast, volume]);

  // Persistent OS Lock Screen Controls via Media Session API
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !currentTrack) {
      return;
    }
    const ms = navigator.mediaSession;
    try {
      ms.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album,
        artwork: currentTrack.coverUrl
          ? [
              {src: currentTrack.coverUrl, sizes: '512x512', type: 'image/jpeg'},
            ]
          : [{src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png'}],
      });
      ms.playbackState = isPlaying ? 'playing' : 'paused';
      ms.setActionHandler('play', () => void togglePlayPause());
      ms.setActionHandler('pause', () => void togglePlayPause());
      ms.setActionHandler('previoustrack', () => void playPreviousInQueue());
      ms.setActionHandler('nexttrack', () => void playNextInQueue());
      ms.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') seekTo(details.seekTime);
      });
      ms.setActionHandler('seekbackward', (details) => {
        seekTo(currentTime - (details.seekOffset || 10));
      });
      ms.setActionHandler('seekforward', (details) => {
        seekTo(currentTime + (details.seekOffset || 10));
      });
    } catch {
      // Ignore MediaSession errors on unsupported platforms
    }
  }, [
    currentTrack,
    currentTime,
    isPlaying,
    playNextInQueue,
    playPreviousInQueue,
    seekTo,
    togglePlayPause,
  ]);

  // Update Media Session position state
  useEffect(() => {
    if (
      typeof navigator === 'undefined' ||
      !('mediaSession' in navigator) ||
      !('setPositionState' in navigator.mediaSession)
    ) {
      return;
    }
    try {
      if (duration > 0 && currentTime <= duration) {
        navigator.mediaSession.setPositionState({
          duration,
          playbackRate: 1,
          position: currentTime,
        });
      }
    } catch {
      // Ignore invalid position state
    }
  }, [currentTime, duration]);

  // Firebase Auth & Cloud Sync Listeners (skipped gracefully when unconfigured)
  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) {
      setAuthReady(true);
      return;
    }
    const firestoreDb = db;
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (firebaseUser) {
        const userRef = doc(firestoreDb, 'users', firebaseUser.uid);
        try {
          const existingSnap = await getDoc(userRef);
          if (!existingSnap.exists()) {
            await setDoc(userRef, {
              uid: firebaseUser.uid,
              displayName: (firebaseUser.displayName || 'Listener').slice(0, 100),
              email: firebaseUser.email || 'user@example.com',
              photoURL: (firebaseUser.photoURL || '').slice(0, 512),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            await updateDoc(userRef, {
              displayName: (firebaseUser.displayName || 'Listener').slice(0, 100),
              email: firebaseUser.email || 'user@example.com',
              photoURL: (firebaseUser.photoURL || '').slice(0, 512),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `users/${firebaseUser.uid}`);
        }
      }
    });
    return () => unsub();
  }, []);

  // Subscribe to cloud playlists & sync state when signed in
  useEffect(() => {
    if (!authReady || !user || !db) return;
    const firestoreDb = db;

    const playlistsPath = `users/${user.uid}/playlists`;
    const syncPath = `users/${user.uid}/sync/state`;

    const unsubPlaylists = onSnapshot(
      collection(firestoreDb, playlistsPath),
      (snapshot) => {
        if (snapshot.empty) {
          // Seed default playlists to user's cloud account on first login
          void Promise.all(
            playlists.map((pl, idx) =>
              setDoc(doc(firestoreDb, playlistsPath, pl.id), {
                id: pl.id,
                ownerId: user.uid,
                name: pl.name.slice(0, 80),
                description: pl.description.slice(0, 240),
                folder: pl.folder.slice(0, 48),
                accentColor: pl.accentColor.slice(0, 24),
                sortOrder: idx,
                trackOrderMode: pl.trackOrderMode,
                pinned: pl.pinned,
                trackIds: pl.trackIds.slice(0, 200),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `${playlistsPath}/${pl.id}`))
            )
          );
          return;
        }

        const loaded: Playlist[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id),
            ownerId: String(data.ownerId),
            name: String(data.name),
            description: String(data.description || ''),
            folder: String(data.folder || 'General'),
            accentColor: sanitizeHexColor(String(data.accentColor || '#10b981')),
            sortOrder: Number(data.sortOrder ?? 0),
            trackOrderMode: (data.trackOrderMode || 'custom') as TrackOrderMode,
            pinned: Boolean(data.pinned),
            trackIds: Array.isArray(data.trackIds) ? data.trackIds : [],
            createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
            updatedAtMs: data.updatedAt?.toMillis?.() ?? Date.now(),
          };
        });
        loaded.sort((a, b) => a.sortOrder - b.sortOrder);
        setPlaylists(loaded);
        setLastSyncedAt(Date.now());
      },
      (error) => handleFirestoreError(error, OperationType.LIST, playlistsPath)
    );

    const unsubSync = onSnapshot(
      doc(firestoreDb, syncPath),
      (snap) => {
        if (!snap.exists()) {
          void setDoc(doc(firestoreDb, syncPath), {
            ownerId: user.uid,
            currentTrackId,
            positionSec: Math.floor(currentTime),
            queueTrackIds: queueTrackIds.slice(0, 200),
            likedTrackIds: likedTrackIds.slice(0, 500),
            theme: preferences.theme,
            audioQuality: preferences.audioQuality,
            eqPreset: preferences.eqPreset,
            eqEnabled: preferences.eqEnabled,
            eqBands: preferences.eqBands,
            eqPreamp: preferences.eqPreamp,
            eqLimiter: preferences.eqLimiter,
            hapticsEnabled: preferences.hapticsEnabled,
            offlineMode: preferences.offlineMode,
            intelligentShuffle: preferences.intelligentShuffle,
            deviceName: getDeviceLabel(),
            updatedAt: serverTimestamp(),
          }).catch((err) => handleFirestoreError(err, OperationType.CREATE, syncPath));
          return;
        }

        const data = snap.data();
        isRemoteSyncUpdateRef.current = true;
        if (Array.isArray(data.likedTrackIds)) setLikedTrackIds(data.likedTrackIds);
        if (Array.isArray(data.queueTrackIds) && data.queueTrackIds.length > 0) {
          setQueueTrackIds(data.queueTrackIds);
        }
        if (data.theme && data.audioQuality && data.eqPreset) {
          const validBands =
            Array.isArray(data.eqBands) && data.eqBands.length === 5
              ? (data.eqBands.map((n) => Number(n) || 0) as EqBands)
              : getEqPresetConfig(data.eqPreset).bands;
          setPreferences((prev) => ({
            ...prev,
            theme: data.theme,
            audioQuality: data.audioQuality,
            eqPreset: data.eqPreset,
            eqEnabled: typeof data.eqEnabled === 'boolean' ? data.eqEnabled : prev.eqEnabled,
            eqBands: validBands,
            eqPreamp: typeof data.eqPreamp === 'number' ? data.eqPreamp : prev.eqPreamp,
            eqLimiter: typeof data.eqLimiter === 'boolean' ? data.eqLimiter : prev.eqLimiter,
            hapticsEnabled: Boolean(data.hapticsEnabled),
            offlineMode: Boolean(data.offlineMode),
            intelligentShuffle:
              typeof data.intelligentShuffle === 'boolean'
                ? data.intelligentShuffle
                : prev.intelligentShuffle,
          }));
        }
        if (typeof data.currentTrackId === 'string' && data.currentTrackId && !isPlaying) {
          setCurrentTrackId(data.currentTrackId);
          if (typeof data.positionSec === 'number') setCurrentTime(data.positionSec);
        }
        setLastSyncedAt(Date.now());
        window.setTimeout(() => {
          isRemoteSyncUpdateRef.current = false;
        }, 250);
      },
      (error) => handleFirestoreError(error, OperationType.GET, syncPath)
    );

    return () => {
      unsubPlaylists();
      unsubSync();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.uid]);

  const pushSyncState = useCallback(
    async (
      partial: Partial<{
        currentTrackId: string;
        positionSec: number;
        queueTrackIds: string[];
        likedTrackIds: string[];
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
      }>,
      force = false
    ) => {
      if (!user || !db || isRemoteSyncUpdateRef.current) return;
      if (!force && (preferences.offlineMode || !isOnline)) return;
      const syncRef = doc(db, 'users', user.uid, 'sync', 'state');
      try {
        setIsSyncing(true);
        await updateDoc(syncRef, {
          ...partial,
          deviceName: getDeviceLabel(),
          updatedAt: serverTimestamp(),
        });
        setLastSyncedAt(Date.now());
      } catch (error) {
        // Fallback if doc hasn't been created yet
        try {
          await setDoc(syncRef, {
            ownerId: user.uid,
            currentTrackId: partial.currentTrackId ?? currentTrackId,
            positionSec: partial.positionSec ?? Math.floor(currentTime),
            queueTrackIds: (partial.queueTrackIds ?? queueTrackIds).slice(0, 200),
            likedTrackIds: (partial.likedTrackIds ?? likedTrackIds).slice(0, 500),
            theme: partial.theme ?? preferences.theme,
            audioQuality: partial.audioQuality ?? preferences.audioQuality,
            eqPreset: partial.eqPreset ?? preferences.eqPreset,
            eqEnabled: partial.eqEnabled ?? preferences.eqEnabled,
            eqBands: partial.eqBands ?? preferences.eqBands,
            eqPreamp: partial.eqPreamp ?? preferences.eqPreamp,
            eqLimiter: partial.eqLimiter ?? preferences.eqLimiter,
            hapticsEnabled: partial.hapticsEnabled ?? preferences.hapticsEnabled,
            offlineMode: partial.offlineMode ?? preferences.offlineMode,
            intelligentShuffle: partial.intelligentShuffle ?? preferences.intelligentShuffle,
            deviceName: getDeviceLabel(),
            updatedAt: serverTimestamp(),
          });
          setLastSyncedAt(Date.now());
        } catch (innerErr) {
          handleFirestoreError(innerErr ?? error, OperationType.WRITE, `users/${user.uid}/sync/state`);
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [currentTime, currentTrackId, isOnline, likedTrackIds, preferences, queueTrackIds, user]
  );

  // Periodic playback state sync when authenticated
  useEffect(() => {
    if (!user) return;
    const timer = window.setTimeout(() => {
      void pushSyncState({
        currentTrackId,
        positionSec: Math.floor(currentTime),
        queueTrackIds: queueTrackIds.slice(0, 200),
      });
    }, 2500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrackId, queueTrackIds.join(','), user?.uid]);

  const setShuffleMode = useCallback(
    (mode: ShuffleMode) => {
      triggerHaptic('selection');
      setShuffleModeState(mode);

      if (mode === 'intelligent') {
        setQueueTrackIds((prev) => {
          if (prev.length <= 2) return prev;
          const anchor = prev.includes(currentTrackId) ? currentTrackId : prev[0];
          return buildIntelligentQueue(anchor, prev, trackMap);
        });
        showToast('Intelligent Shuffle on — queued by genre & BPM flow.');
      } else if (mode === 'random') {
        setQueueTrackIds((prev) => {
          if (prev.length <= 2) return prev;
          const anchor = prev.includes(currentTrackId) ? currentTrackId : prev[0];
          const others = shuffleArrayRandom(prev.filter((id) => id !== anchor));
          return [anchor, ...others];
        });
        showToast('Random shuffle on.');
      } else {
        showToast('Shuffle off.');
      }
    },
    [currentTrackId, showToast, trackMap]
  );

  const resequenceIntelligentQueue = useCallback(() => {
    triggerHaptic('medium');
    setShuffleModeState('intelligent');
    setQueueTrackIds((prev) => {
      if (prev.length <= 2) return prev;
      const anchor = prev.includes(currentTrackId) ? currentTrackId : prev[0];
      return buildIntelligentQueue(anchor, prev, trackMap);
    });
    showToast('Resequenced queue by genre & BPM transitions.');
  }, [currentTrackId, showToast, trackMap]);

  const toggleShuffle = useCallback(() => {
    const nextMode: ShuffleMode =
      shuffleMode === 'off'
        ? 'intelligent'
        : shuffleMode === 'intelligent'
          ? 'random'
          : 'off';
    setShuffleMode(nextMode);
  }, [setShuffleMode, shuffleMode]);

  const cycleRepeat = useCallback(() => {
    triggerHaptic('selection');
    setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'));
  }, []);

  const addToQueue = useCallback(
    (trackId: string) => {
      triggerHaptic('success');
      setQueueTrackIds((prev) => [...prev, trackId]);
      showToast('Added to playback queue.');
    },
    [showToast]
  );

  const playNextItem = useCallback(
    (trackId: string) => {
      triggerHaptic('success');
      setQueueTrackIds((prev) => {
        const filtered = prev.filter((id) => id !== trackId);
        const curIdx = filtered.indexOf(currentTrackId);
        const insertAt = curIdx >= 0 ? curIdx + 1 : 0;
        const copy = [...filtered];
        copy.splice(insertAt, 0, trackId);
        return copy;
      });
      showToast('Playing next.');
    },
    [currentTrackId, showToast]
  );

  const removeFromQueue = useCallback((index: number) => {
    triggerHaptic('light');
    setQueueTrackIds((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const moveQueueItem = useCallback((fromIndex: number, toIndex: number) => {
    triggerHaptic('selection');
    setQueueTrackIds((prev) => {
      if (toIndex < 0 || toIndex >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy;
    });
  }, []);

  const clearQueue = useCallback(() => {
    triggerHaptic('medium');
    setQueueTrackIds(currentTrack ? [currentTrack.id] : []);
    showToast('Cleared upcoming queue.');
  }, [currentTrack, showToast]);

  const toggleLike = useCallback(
    (trackId: string) => {
      triggerHaptic('medium');
      setLikedTrackIds((prev) => {
        const next = prev.includes(trackId)
          ? prev.filter((id) => id !== trackId)
          : [trackId, ...prev];
        void pushSyncState({likedTrackIds: next.slice(0, 500)});
        return next;
      });
    },
    [pushSyncState]
  );

  const downloadForOffline = useCallback(
    async (trackId: string) => {
      const track = tracks.find((t) => t.id === trackId);
      if (!track || track.source === 'local') return;

      triggerHaptic('light');
      setDownloadingIds((prev) => [...prev, trackId]);
      try {
        let blob: Blob | null = null;
        if (!preferences.offlineMode && isOnline) {
          try {
            const response = await fetch(
              `/api/stream/${encodeURIComponent(trackId)}?quality=${preferences.audioQuality}`
            );
            if (response.ok) {
              blob = await response.blob();
            }
          } catch {
            // Fall through to local offline synthesis
          }
        }

        if (!blob && canSynthesizeOffline(trackId)) {
          blob = synthesizeOfflineWavBlob(trackId, preferences.audioQuality);
        }

        if (!blob) throw new Error('Unable to generate offline copy');

        await saveOfflineAudioBlob(trackId, preferences.audioQuality, blob);
        setOfflineCachedIds((prev) => Array.from(new Set([...prev, trackId])));
        setOfflineCacheBytes(await getOfflineCacheBytes());
        triggerHaptic('success');
        showToast(`Saved "${track.title}" for offline playback.`);
      } catch {
        showToast('Could not save offline copy.');
      } finally {
        setDownloadingIds((prev) => prev.filter((id) => id !== trackId));
      }
    },
    [isOnline, preferences.audioQuality, preferences.offlineMode, showToast, tracks]
  );

  const removeOfflineCache = useCallback(
    async (trackId: string) => {
      triggerHaptic('light');
      await removeOfflineAudio(trackId);
      setOfflineCachedIds((prev) => prev.filter((id) => id !== trackId));
      setOfflineCacheBytes(await getOfflineCacheBytes());
      showToast('Removed offline copy.');
    },
    [showToast]
  );

  const downloadPlaylistOffline = useCallback(
    async (playlistId: string) => {
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl) return;
      const toFetch = pl.trackIds.filter(
        (id) => !id.startsWith('local-') && !offlineCachedIds.includes(id)
      );
      if (toFetch.length === 0) {
        showToast('All playlist tracks are already available offline.');
        return;
      }
      for (const id of toFetch) {
        await downloadForOffline(id);
      }
    },
    [downloadForOffline, offlineCachedIds, playlists, showToast]
  );

  const cacheAllBuiltInOffline = useCallback(async () => {
    const uncached = STREAMING_TRACKS.filter((t) => !offlineCachedIds.includes(t.id));
    if (uncached.length === 0) {
      showToast('All built-in tracks are already cached offline.');
      return;
    }
    triggerHaptic('medium');
    for (const track of uncached) {
      await downloadForOffline(track.id);
      await new Promise((r) => window.setTimeout(r, 0));
    }
    triggerHaptic('success');
    showToast('Full built-in library cached for instant offline playback.');
  }, [downloadForOffline, offlineCachedIds, showToast]);

  const clearOfflineCache = useCallback(async () => {
    triggerHaptic('medium');
    await clearAllOfflineAudio();
    setOfflineCachedIds([]);
    setOfflineCacheBytes(0);
    showToast('Cleared cached offline audio.');
  }, [showToast]);

  const createPlaylist = useCallback(
    async (data: {name: string; description: string; folder: string; accentColor: string}) => {
      triggerHaptic('success');
      const id = `pl-${Date.now().toString(36)}`;
      const now = Date.now();
      const newPlaylist: Playlist = {
        id,
        ownerId: user?.uid || 'local',
        name: data.name.trim().slice(0, 80) || 'Untitled Playlist',
        description: data.description.trim().slice(0, 240),
        folder: data.folder.trim().slice(0, 48) || 'Collections',
        accentColor: sanitizeHexColor(data.accentColor),
        sortOrder: playlists.length,
        trackOrderMode: 'custom',
        pinned: false,
        trackIds: [],
        createdAtMs: now,
        updatedAtMs: now,
      };
      setPlaylists((prev) => [...prev, newPlaylist]);

      if (user && db) {
        const path = `users/${user.uid}/playlists/${id}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'playlists', id), {
            id: newPlaylist.id,
            ownerId: user.uid,
            name: newPlaylist.name,
            description: newPlaylist.description,
            folder: newPlaylist.folder,
            accentColor: newPlaylist.accentColor,
            sortOrder: newPlaylist.sortOrder,
            trackOrderMode: newPlaylist.trackOrderMode,
            pinned: newPlaylist.pinned,
            trackIds: newPlaylist.trackIds,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
      showToast(`Created "${newPlaylist.name}".`);
      return newPlaylist;
    },
    [playlists.length, showToast, user]
  );

  const updatePlaylistMeta = useCallback(
    async (
      playlistId: string,
      patch: Partial<Pick<Playlist, 'name' | 'description' | 'folder' | 'accentColor' | 'pinned'>>
    ) => {
      triggerHaptic('light');
      setPlaylists((prev) =>
        prev.map((pl) => (pl.id === playlistId ? {...pl, ...patch, updatedAtMs: Date.now()} : pl))
      );
      if (user && db) {
        const pl = playlists.find((p) => p.id === playlistId);
        if (!pl) return;
        const path = `users/${user.uid}/playlists/${playlistId}`;
        try {
          await updateDoc(doc(db, 'users', user.uid, 'playlists', playlistId), {
            name: (patch.name ?? pl.name).slice(0, 80),
            description: (patch.description ?? pl.description).slice(0, 240),
            folder: (patch.folder ?? pl.folder).slice(0, 48),
            accentColor: patch.accentColor ?? pl.accentColor,
            pinned: patch.pinned ?? pl.pinned,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }
    },
    [playlists, user]
  );

  const deletePlaylist = useCallback(
    async (playlistId: string) => {
      triggerHaptic('medium');
      setPlaylists((prev) => prev.filter((pl) => pl.id !== playlistId));
      if (user && db) {
        const path = `users/${user.uid}/playlists/${playlistId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'playlists', playlistId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      }
      showToast('Playlist deleted.');
    },
    [showToast, user]
  );

  const syncPlaylistTracks = useCallback(
    async (playlistId: string, nextTrackIds: string[], nextMode: TrackOrderMode) => {
      if (!user || !db) return;
      const path = `users/${user.uid}/playlists/${playlistId}`;
      try {
        await updateDoc(doc(db, 'users', user.uid, 'playlists', playlistId), {
          trackIds: nextTrackIds.slice(0, 200),
          trackOrderMode: nextMode,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user]
  );

  const addTrackToPlaylist = useCallback(
    async (playlistId: string, trackId: string) => {
      triggerHaptic('success');
      let updatedIds: string[] = [];
      let mode: TrackOrderMode = 'custom';
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          if (pl.trackIds.includes(trackId)) {
            updatedIds = pl.trackIds;
            mode = pl.trackOrderMode;
            return pl;
          }
          updatedIds = [...pl.trackIds, trackId];
          mode = pl.trackOrderMode;
          return {...pl, trackIds: updatedIds, updatedAtMs: Date.now()};
        })
      );
      await syncPlaylistTracks(playlistId, updatedIds, mode);
      showToast('Added track to playlist.');
    },
    [showToast, syncPlaylistTracks]
  );

  const removeTrackFromPlaylist = useCallback(
    async (playlistId: string, trackId: string) => {
      triggerHaptic('light');
      let updatedIds: string[] = [];
      let mode: TrackOrderMode = 'custom';
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          updatedIds = pl.trackIds.filter((id) => id !== trackId);
          mode = pl.trackOrderMode;
          return {...pl, trackIds: updatedIds, updatedAtMs: Date.now()};
        })
      );
      await syncPlaylistTracks(playlistId, updatedIds, mode);
    },
    [syncPlaylistTracks]
  );

  const reorderPlaylistTracks = useCallback(
    async (playlistId: string, fromIndex: number, toIndex: number) => {
      triggerHaptic('selection');
      let updatedIds: string[] = [];
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          if (toIndex < 0 || toIndex >= pl.trackIds.length) {
            updatedIds = pl.trackIds;
            return pl;
          }
          const copy = [...pl.trackIds];
          const [moved] = copy.splice(fromIndex, 1);
          copy.splice(toIndex, 0, moved);
          updatedIds = copy;
          return {...pl, trackIds: copy, trackOrderMode: 'custom', updatedAtMs: Date.now()};
        })
      );
      await syncPlaylistTracks(playlistId, updatedIds, 'custom');
    },
    [syncPlaylistTracks]
  );

  const setPlaylistSortMode = useCallback(
    async (playlistId: string, mode: TrackOrderMode) => {
      triggerHaptic('selection');
      const target = playlists.find((p) => p.id === playlistId);
      if (!target) return;
      const trackLookup = new Map(tracks.map((t) => [t.id, t]));
      const sortedIds = [...target.trackIds];
      if (mode !== 'custom') {
        sortedIds.sort((aId, bId) => {
          const a = trackLookup.get(aId);
          const b = trackLookup.get(bId);
          if (!a || !b) return 0;
          if (mode === 'title') return a.title.localeCompare(b.title);
          if (mode === 'artist') return a.artist.localeCompare(b.artist);
          if (mode === 'duration') return a.durationSec - b.durationSec;
          return b.addedAt - a.addedAt;
        });
      }
      setPlaylists((prev) =>
        prev.map((pl) =>
          pl.id === playlistId
            ? {...pl, trackIds: sortedIds, trackOrderMode: mode, updatedAtMs: Date.now()}
            : pl
        )
      );
      await syncPlaylistTracks(playlistId, sortedIds, mode);
    },
    [playlists, syncPlaylistTracks, tracks]
  );

  const movePlaylistOrder = useCallback(
    async (playlistId: string, direction: 'up' | 'down') => {
      triggerHaptic('selection');
      const idx = playlists.findIndex((p) => p.id === playlistId);
      if (idx === -1) return;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= playlists.length) return;

      const copy = [...playlists];
      const [moved] = copy.splice(idx, 1);
      copy.splice(swapIdx, 0, moved);
      const reindexed = copy.map((pl, i) => ({...pl, sortOrder: i}));
      setPlaylists(reindexed);

      if (user && db) {
        const firestoreDb = db;
        try {
          await Promise.all(
            reindexed.map((pl) =>
              updateDoc(doc(firestoreDb, 'users', user.uid, 'playlists', pl.id), {
                sortOrder: pl.sortOrder,
                updatedAt: serverTimestamp(),
              })
            )
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/playlists`);
        }
      }
    },
    [playlists, user]
  );

  const mergeScannedTracks = useCallback(
    (incoming: Track[]) => {
      if (incoming.length === 0) return;
      setLocalTracks((prev) => {
        const byId = new Map(prev.map((t) => [t.id, t]));
        for (const item of incoming) byId.set(item.id, item);
        return Array.from(byId.values());
      });
    },
    []
  );

  const scanLocalDirectory = useCallback(async () => {
    triggerHaptic('medium');
    setIsScanningLocal(true);
    setScanProgress({done: 0, total: 0});
    try {
      const {tracks: found, folderName} = await scanWithDirectoryPicker((done, total) =>
        setScanProgress({done, total})
      );
      mergeScannedTracks(found);
      triggerHaptic('success');
      showToast(
        found.length > 0
          ? `Indexed ${found.length} audio file${found.length === 1 ? '' : 's'} from "${folderName}".`
          : `No audio files found in "${folderName}".`
      );
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        // User cancelled picker
      } else {
        showToast('Folder picker blocked here. Use "Select Audio Files" instead.');
      }
    } finally {
      setIsScanningLocal(false);
      setScanProgress(null);
    }
  }, [mergeScannedTracks, showToast]);

  const scanLocalFilesFallback = useCallback(
    async (files: FileList | File[]) => {
      triggerHaptic('medium');
      setIsScanningLocal(true);
      setScanProgress({done: 0, total: files.length});
      try {
        const found = await scanFileList(files, (done, total) =>
          setScanProgress({done, total})
        );
        mergeScannedTracks(found);
        triggerHaptic('success');
        showToast(
          found.length > 0
            ? `Added ${found.length} local audio track${found.length === 1 ? '' : 's'}.`
            : 'No supported audio files selected.'
        );
      } finally {
        setIsScanningLocal(false);
        setScanProgress(null);
      }
    },
    [mergeScannedTracks, showToast]
  );

  const rescanSavedFolders = useCallback(async () => {
    triggerHaptic('light');
    setIsScanningLocal(true);
    try {
      const found = await autoRescanSavedDirectories((done, total) =>
        setScanProgress({done, total})
      );
      mergeScannedTracks(found);
      showToast(
        found.length > 0
          ? `Refreshed ${found.length} local tracks.`
          : 'No previously granted folders ready for auto-scan.'
      );
    } finally {
      setIsScanningLocal(false);
      setScanProgress(null);
    }
  }, [mergeScannedTracks, showToast]);

  const deleteLocalTrackItem = useCallback(
    async (trackId: string) => {
      triggerHaptic('light');
      await removeLocalTrack(trackId);
      setLocalTracks((prev) => prev.filter((t) => t.id !== trackId));
      showToast('Removed local track from index.');
    },
    [showToast]
  );

  const clearLocalLibrary = useCallback(async () => {
    triggerHaptic('medium');
    await clearAllLocalTracks();
    setLocalTracks([]);
    showToast('Cleared local media index.');
  }, [showToast]);

  const updatePreferences = useCallback(
    (patch: Partial<PlaybackPreferences>) => {
      triggerHaptic('selection');
      setPreferences((prev) => {
        const next = {...prev, ...patch};
        void pushSyncState(patch);
        return next;
      });
      if (patch.audioQuality && currentTrack?.source === 'stream') {
        loadedSourceKeyRef.current = '';
      }
    },
    [currentTrack?.source, pushSyncState]
  );

  const setTheme = useCallback(
    (theme: ThemeMode) => updatePreferences({theme}),
    [updatePreferences]
  );

  const setEqPreset = useCallback(
    (preset: EqPreset) => {
      if (preset === 'custom') {
        updatePreferences({eqPreset: 'custom', eqEnabled: true});
        return;
      }
      const cfg = getEqPresetConfig(preset);
      updatePreferences({
        eqPreset: preset,
        eqEnabled: true,
        eqBands: cfg.bands,
        eqPreamp: cfg.preamp,
      });
    },
    [updatePreferences]
  );

  const setEqBand = useCallback(
    (bandIndex: number, gainDb: number) => {
      const clamped = Math.max(-12, Math.min(12, Math.round(gainDb * 2) / 2));
      setPreferences((prev) => {
        const nextBands = [...prev.eqBands] as EqBands;
        nextBands[bandIndex] = clamped;
        const next = {...prev, eqEnabled: true, eqPreset: 'custom' as EqPreset, eqBands: nextBands};
        void pushSyncState({eqEnabled: true, eqPreset: 'custom', eqBands: nextBands});
        return next;
      });
    },
    [pushSyncState]
  );

  const resetEqualizer = useCallback(() => {
    triggerHaptic('medium');
    updatePreferences({
      eqEnabled: true,
      eqPreset: 'flat',
      eqBands: [0, 0, 0, 0, 0],
      eqPreamp: 0,
      eqLimiter: true,
    });
    showToast('Equalizer reset to Flat.');
  }, [showToast, updatePreferences]);

  const startSleepTimer = useCallback(
    (mode: 'minutes' | 'end-of-track', minutes = 15) => {
      triggerHaptic('success');
      if (mode === 'end-of-track') {
        setSleepTimer({active: true, mode: 'end-of-track', totalSeconds: 0, remainingSeconds: 0});
        showToast('Sleep timer set for end of current track.');
        return;
      }
      const totalSeconds = Math.max(1, Math.round(minutes)) * 60;
      setSleepTimer({active: true, mode: 'minutes', totalSeconds, remainingSeconds: totalSeconds});
      showToast(`Sleep timer set for ${minutes} min.`);
    },
    [showToast]
  );

  const cancelSleepTimer = useCallback(() => {
    triggerHaptic('light');
    if (audioRef.current) audioRef.current.volume = volume;
    setSleepTimer({active: false, mode: 'minutes', totalSeconds: 0, remainingSeconds: 0});
    showToast('Sleep timer cancelled.');
  }, [showToast, volume]);

  const signInWithGoogle = useCallback(async () => {
    triggerHaptic('medium');
    if (!isFirebaseConfigured || !auth || !googleProvider) {
      showToast('Cloud backup requires local Firebase config (.env.local).');
      return;
    }
    try {
      await signInWithPopup(auth, googleProvider);
      triggerHaptic('success');
      showToast('Signed in. Cloud library sync active.');
    } catch {
      showToast('Google sign-in was cancelled or blocked.');
    }
  }, [showToast]);

  const signOutUser = useCallback(async () => {
    triggerHaptic('light');
    if (!auth) return;
    await signOut(auth);
    showToast('Signed out of cloud sync.');
  }, [showToast]);

  const syncNow = useCallback(async () => {
    if (!isOnline) {
      showToast('You are offline. Changes are safely saved locally on device.');
      return;
    }
    if (!user) {
      await signInWithGoogle();
      return;
    }
    triggerHaptic('medium');
    await pushSyncState(
      {
        currentTrackId,
        positionSec: Math.floor(currentTime),
        queueTrackIds: queueTrackIds.slice(0, 200),
        likedTrackIds: likedTrackIds.slice(0, 500),
        theme: preferences.theme,
        audioQuality: preferences.audioQuality,
        eqPreset: preferences.eqPreset,
        eqEnabled: preferences.eqEnabled,
        eqBands: preferences.eqBands,
        eqPreamp: preferences.eqPreamp,
        eqLimiter: preferences.eqLimiter,
        hapticsEnabled: preferences.hapticsEnabled,
        offlineMode: preferences.offlineMode,
        intelligentShuffle: preferences.intelligentShuffle,
      },
      true
    );
    triggerHaptic('success');
    showToast('All playlists, queue, and settings synced.');
  }, [
    currentTime,
    currentTrackId,
    isOnline,
    likedTrackIds,
    preferences,
    pushSyncState,
    queueTrackIds,
    showToast,
    signInWithGoogle,
    user,
  ]);

  const interpretVoiceCommand = useCallback(
    (transcript: string, onSearchApply: (q: string) => void) => {
      const lower = transcript.toLowerCase().trim();
      if (!lower) return;

      if (lower === 'pause' || lower === 'stop' || lower.includes('pause music')) {
        if (isPlaying) void togglePlayPause();
        showToast('Voice: Paused playback');
        return;
      }
      if (lower === 'play' || lower === 'resume' || lower.includes('resume music')) {
        if (!isPlaying) void togglePlayPause();
        showToast('Voice: Resumed playback');
        return;
      }
      if (lower.includes('next track') || lower === 'next' || lower === 'skip') {
        void playNextInQueue();
        showToast('Voice: Skipped to next track');
        return;
      }
      if (lower.includes('previous') || lower === 'back') {
        void playPreviousInQueue();
        showToast('Voice: Previous track');
        return;
      }
      if (lower.includes('dark mode') || lower.includes('dark theme')) {
        setTheme('dark');
        showToast('Voice: Switched to dark theme');
        return;
      }
      if (lower.includes('light mode') || lower.includes('light theme')) {
        setTheme('light');
        showToast('Voice: Switched to light theme');
        return;
      }
      if (lower.includes('offline')) {
        const enable = !lower.includes('off') && !lower.includes('disable');
        updatePreferences({offlineMode: enable});
        showToast(`Voice: Offline mode ${enable ? 'enabled' : 'disabled'}`);
        return;
      }
      if (lower.includes('intelligent shuffle') || lower.includes('smart shuffle')) {
        setShuffleMode('intelligent');
        return;
      }
      if (lower.includes('random shuffle')) {
        setShuffleMode('random');
        return;
      }
      if (lower.includes('shuffle off') || lower.includes('disable shuffle')) {
        setShuffleMode('off');
        return;
      }
      if (lower === 'shuffle') {
        toggleShuffle();
        return;
      }
      if (lower.includes('open equalizer') || lower === 'equalizer' || lower === 'eq') {
        setEqualizerOpen(true);
        showToast('Voice: Opened Equalizer Studio');
        return;
      }
      if (lower.includes('bass boost')) {
        setEqPreset('bass');
        showToast('Voice: Bass Boost equalizer enabled');
        return;
      }
      if (lower.includes('flat eq') || lower.includes('reset equalizer')) {
        resetEqualizer();
        return;
      }
      const sleepMatch = lower.match(/sleep(?:\s+timer)?\s+(\d+)/);
      if (sleepMatch) {
        const mins = parseInt(sleepMatch[1], 10);
        if (mins > 0) {
          startSleepTimer('minutes', mins);
          return;
        }
      }
      if (lower.startsWith('play ')) {
        const query = lower.replace(/^play\s+/, '').trim();
        const match = tracks.find(
          (t) =>
            t.title.toLowerCase().includes(query) ||
            t.artist.toLowerCase().includes(query) ||
            t.genre.toLowerCase().includes(query)
        );
        if (match) {
          void playTrack(match.id);
          showToast(`Voice: Playing "${match.title}"`);
          return;
        }
        onSearchApply(query);
        showToast(`Voice search: "${query}"`);
        return;
      }

      onSearchApply(transcript.trim());
      showToast(`Voice search: "${transcript.trim()}"`);
    },
    [
      isPlaying,
      playNextInQueue,
      playPreviousInQueue,
      playTrack,
      resetEqualizer,
      setEqPreset,
      setShuffleMode,
      setTheme,
      showToast,
      startSleepTimer,
      togglePlayPause,
      toggleShuffle,
      tracks,
      updatePreferences,
    ]
  );

  const value: PlayerContextValue = {
    tracks,
    localTracks,
    streamingTracks: STREAMING_TRACKS,
    playlists,
    likedTrackIds,
    offlineCachedIds,
    offlineCacheBytes,
    downloadingIds,
    queueTrackIds,
    historyTrackIds,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    shuffle,
    shuffleMode,
    repeatMode,
    preferences,
    sleepTimer,
    isOnline,
    isScanningLocal,
    scanProgress,
    toastMessage,
    user,
    authReady,
    cloudConfigured: isFirebaseConfigured,
    isSyncing,
    lastSyncedAt,
    lockScreenOpen,
    setLockScreenOpen,
    nowPlayingExpanded,
    setNowPlayingExpanded,
    queueOpen,
    setQueueOpen,
    equalizerOpen,
    setEqualizerOpen,
    setEqPreset,
    setEqBand,
    resetEqualizer,
    getAnalyserNode,
    playTrack,
    togglePlayPause,
    playNextInQueue,
    playPreviousInQueue,
    seekTo,
    setVolume,
    toggleShuffle,
    setShuffleMode,
    resequenceIntelligentQueue,
    cycleRepeat,
    addToQueue,
    playNextItem,
    removeFromQueue,
    moveQueueItem,
    clearQueue,
    toggleLike,
    downloadForOffline,
    removeOfflineCache,
    downloadPlaylistOffline,
    cacheAllBuiltInOffline,
    clearOfflineCache,
    createPlaylist,
    updatePlaylistMeta,
    deletePlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    reorderPlaylistTracks,
    setPlaylistSortMode,
    movePlaylistOrder,
    scanLocalDirectory,
    scanLocalFilesFallback,
    rescanSavedFolders,
    deleteLocalTrackItem,
    clearLocalLibrary,
    updatePreferences,
    setTheme,
    startSleepTimer,
    cancelSleepTimer,
    signInWithGoogle,
    signOutUser,
    syncNow,
    interpretVoiceCommand,
    showToast,
  };

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
};

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within PlayerProvider');
  return ctx;
}
