import React from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Download,
  Heart,
  ListMusic,
  Lock,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {usePlayer} from '../context/PlayerContext';
import {EQ_PRESET_LIST} from '../utils/eqPresets';
import {formatTime} from '../utils/formatTime';
import {resolveTrackBpm, scoreTrackTransition} from '../utils/intelligentShuffle';
import {Artwork} from './Artwork';

interface NowPlayingSheetProps {
  onOpenSleepTimer: () => void;
}

export const NowPlayingSheet: React.FC<NowPlayingSheetProps> = ({onOpenSleepTimer}) => {
  const {
    tracks,
    queueTrackIds,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    shuffleMode,
    likedTrackIds,
    offlineCachedIds,
    preferences,
    sleepTimer,
    repeatMode,
    nowPlayingExpanded,
    setNowPlayingExpanded,
    setQueueOpen,
    setLockScreenOpen,
    setEqualizerOpen,
    togglePlayPause,
    playNextInQueue,
    playPreviousInQueue,
    seekTo,
    setVolume,
    toggleShuffle,
    setShuffleMode,
    cycleRepeat,
    toggleLike,
    downloadForOffline,
    removeOfflineCache,
    setEqPreset,
  } = usePlayer();

  if (!nowPlayingExpanded || !currentTrack) return null;

  const isLiked = likedTrackIds.includes(currentTrack.id);
  const isCached =
    currentTrack.source === 'local' || offlineCachedIds.includes(currentTrack.id);
  const currentIdx = queueTrackIds.indexOf(currentTrack.id);
  const nextTrackId = currentIdx >= 0 ? queueTrackIds[currentIdx + 1] : undefined;
  const nextTrack = nextTrackId ? tracks.find((t) => t.id === nextTrackId) : undefined;
  const nextTransition =
    shuffleMode === 'intelligent' && nextTrack
      ? scoreTrackTransition(currentTrack, nextTrack)
      : null;

  return (
    <div className="fixed inset-0 z-50 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 flex flex-col overflow-y-auto">
      <div className="max-w-lg w-full mx-auto flex-1 flex flex-col justify-between px-6 py-5 gap-5">
        {/* Sheet Header */}
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setNowPlayingExpanded(false)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-900"
            aria-label="Collapse player"
          >
            <ChevronDown size={22} />
          </button>
          <div className="text-center min-w-0">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 truncate">
              {currentTrack.album}
            </p>
            <p className="text-xs text-zinc-400 dark:text-zinc-500 truncate tabular-nums">
              {currentTrack.genre} · {resolveTrackBpm(currentTrack)} BPM · {currentTrack.formatLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setNowPlayingExpanded(false);
              setLockScreenOpen(true);
            }}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-900"
            aria-label="Open Lock Screen Widget"
            title="Open Lock Screen Widget"
          >
            <Lock size={19} />
          </button>
        </header>

        {/* Center Artwork */}
        <div className="flex items-center justify-center py-2">
          <Artwork
            src={currentTrack.coverUrl}
            alt={currentTrack.title}
            tone={currentTrack.coverTone}
            className="w-64 h-64 sm:w-80 sm:h-80 rounded-3xl shadow-2xl"
            iconSize={56}
          />
        </div>

        {/* Title, Artist & Favorite */}
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <h2 className="text-xl sm:text-2xl font-display font-bold truncate">
                {currentTrack.title}
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 truncate mt-0.5">
                {currentTrack.artist}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {currentTrack.source === 'stream' && (
                <button
                  type="button"
                  onClick={() =>
                    isCached
                      ? void removeOfflineCache(currentTrack.id)
                      : void downloadForOffline(currentTrack.id)
                  }
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-900"
                  aria-label={isCached ? 'Saved offline' : 'Download offline'}
                >
                  {isCached ? (
                    <CheckCircle2 size={21} className="text-emerald-500" />
                  ) : (
                    <Download size={21} />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => toggleLike(currentTrack.id)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-900"
                aria-label="Toggle favorite"
              >
                <Heart
                  size={22}
                  className={isLiked ? 'fill-emerald-500 text-emerald-500' : ''}
                />
              </button>
            </div>
          </div>

          {/* Scrubber */}
          <div className="space-y-1.5">
            <input
              type="range"
              min={0}
              max={Math.max(1, duration)}
              step={0.5}
              value={Math.min(currentTime, duration)}
              onChange={(e) => seekTo(Number(e.target.value))}
              className="w-full sonance-slider"
              aria-label="Seek audio position"
            />
            <div className="flex justify-between text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Main Transport Controls */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={toggleShuffle}
              className={`relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors ${
                shuffleMode === 'intelligent'
                  ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/12'
                  : shuffleMode === 'random'
                    ? 'text-zinc-900 dark:text-zinc-100 bg-zinc-200 dark:bg-zinc-800'
                    : 'text-zinc-500 dark:text-zinc-400'
              }`}
              aria-label={`Shuffle mode: ${shuffleMode}`}
              title={`Shuffle: ${shuffleMode === 'intelligent' ? 'Intelligent (Genre & BPM)' : shuffleMode === 'random' ? 'Random' : 'Off'}`}
            >
              <Shuffle size={20} />
              {shuffleMode === 'intelligent' && (
                <Sparkles size={10} className="absolute top-2 right-2 text-emerald-500" />
              )}
            </button>

            <button
              type="button"
              onClick={() => void playPreviousInQueue()}
              className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-2xl text-zinc-900 dark:text-zinc-100 hover:bg-zinc-200/70 dark:hover:bg-zinc-900 active:scale-95 transition-transform"
              aria-label="Previous track"
            >
              <SkipBack size={26} />
            </button>

            <button
              type="button"
              onClick={() => void togglePlayPause()}
              className="h-16 w-16 flex items-center justify-center rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 shadow-xl active:scale-95 transition-transform"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause size={26} className="fill-current" />
              ) : (
                <Play size={26} className="fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => void playNextInQueue()}
              className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-2xl text-zinc-900 dark:text-zinc-100 hover:bg-zinc-200/70 dark:hover:bg-zinc-900 active:scale-95 transition-transform"
              aria-label="Next track"
            >
              <SkipForward size={26} />
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors ${
                repeatMode !== 'off'
                  ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
              aria-label={`Repeat mode: ${repeatMode}`}
            >
              {repeatMode === 'one' ? <Repeat1 size={20} /> : <Repeat size={20} />}
            </button>
          </div>

          {/* Intelligent Shuffle Flow Strip */}
          {shuffleMode !== 'off' && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-900/90 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                {shuffleMode === 'intelligent' ? (
                  <Sparkles size={14} className="text-emerald-500 shrink-0" />
                ) : (
                  <Shuffle size={14} className="text-zinc-400 shrink-0" />
                )}
                <span className="truncate text-zinc-700 dark:text-zinc-300 tabular-nums">
                  {nextTransition
                    ? `Up next: ${nextTransition.reason} (${nextTransition.score}%)`
                    : shuffleMode === 'intelligent'
                      ? 'Intelligent Shuffle · Genre & BPM flow'
                      : 'Random Shuffle active'}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setShuffleMode(
                    shuffleMode === 'intelligent' ? 'random' : 'intelligent'
                  )
                }
                className="px-2 py-1 rounded-lg bg-white dark:bg-zinc-800 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 shrink-0 shadow-xs"
              >
                {shuffleMode === 'intelligent' ? 'Smart' : 'Random'}
              </button>
            </div>
          )}

          {/* Volume & Utility Row */}
          <div className="space-y-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <div className="flex items-center gap-3">
              <Volume2 size={17} className="text-zinc-500 shrink-0" />
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="flex-1 sonance-slider"
                aria-label="Volume"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar flex-1 min-w-0">
                {EQ_PRESET_LIST.map((eq) => (
                  <button
                    key={eq.id}
                    type="button"
                    onClick={() => setEqPreset(eq.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      preferences.eqEnabled && preferences.eqPreset === eq.id
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-900'
                    }`}
                  >
                    {eq.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setEqualizerOpen(true)}
                className={`min-h-[38px] px-2.5 rounded-lg text-xs font-medium flex items-center gap-1.5 shrink-0 transition-colors ${
                  preferences.eqPreset === 'custom' && preferences.eqEnabled
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-zinc-200/70 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-800'
                }`}
                aria-label="Open Studio Equalizer"
              >
                <SlidersHorizontal size={14} />
                <span>{preferences.eqPreset === 'custom' ? 'Custom' : 'EQ'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onOpenSleepTimer}
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 transition-colors ${
                  sleepTimer.active
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                <Moon size={15} />
                <span className="tabular-nums">
                  {sleepTimer.active
                    ? sleepTimer.mode === 'end-of-track'
                      ? 'Sleep: Track End'
                      : `Sleep: ${formatTime(sleepTimer.remainingSeconds)}`
                    : 'Sleep Timer'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setNowPlayingExpanded(false);
                  setQueueOpen(true);
                }}
                className="min-h-[44px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 flex items-center justify-center gap-2"
              >
                <ListMusic size={15} />
                <span>Manage Queue</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
