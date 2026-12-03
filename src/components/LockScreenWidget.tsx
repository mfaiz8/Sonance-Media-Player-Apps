import React, {useEffect, useState} from 'react';
import {
  Lock,
  Moon,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Unlock,
} from 'lucide-react';
import {usePlayer} from '../context/PlayerContext';
import {formatTime} from '../utils/formatTime';
import {Artwork} from './Artwork';

export const LockScreenWidgetOverlay: React.FC = () => {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    sleepTimer,
    preferences,
    lockScreenOpen,
    setLockScreenOpen,
    togglePlayPause,
    playNextInQueue,
    playPreviousInQueue,
    seekTo,
  } = usePlayer();

  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    if (!lockScreenOpen) return;
    const id = window.setInterval(() => setClock(new Date()), 10000);
    return () => window.clearInterval(id);
  }, [lockScreenOpen]);

  if (!lockScreenOpen || !currentTrack) return null;

  const timeString = clock.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
  const dateString = clock.toLocaleDateString([], {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-zinc-950 text-zinc-50 p-6 sm:p-10 select-none overflow-hidden">
      {/* Measured ambient artwork backdrop */}
      {currentTrack.coverUrl && (
        <img
          src={currentTrack.coverUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-25 blur-3xl scale-110 pointer-events-none"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/55 to-black/85 pointer-events-none" />

      {/* Top Lock Clock */}
      <div className="relative z-10 text-center pt-6 sm:pt-10 space-y-1">
        <div className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
          <Lock size={13} />
          <span>Persistent Lock Screen Widget</span>
        </div>
        <p className="text-6xl sm:text-7xl font-display font-semibold tracking-tight tabular-nums text-white">
          {timeString}
        </p>
        <p className="text-sm text-zinc-300">{dateString}</p>
      </div>

      {/* Center Interactive Media Control Card */}
      <div className="relative z-10 w-full max-w-md mx-auto rounded-3xl bg-zinc-900/85 backdrop-blur-xl border border-white/10 p-5 shadow-2xl space-y-4">
        <div className="flex items-center gap-4">
          <Artwork
            src={currentTrack.coverUrl}
            alt={currentTrack.title}
            tone={currentTrack.coverTone}
            className="w-16 h-16 rounded-2xl shadow-md"
            iconSize={24}
          />
          <div className="min-w-0 flex-1">
            <p className="text-base font-semibold text-white truncate">
              {currentTrack.title}
            </p>
            <p className="text-sm text-zinc-400 truncate">
              {currentTrack.artist} · {currentTrack.album}
            </p>
            <p className="text-xs text-zinc-400 mt-1 flex items-center gap-2">
              <span>
                {preferences.audioQuality === 'lossless'
                  ? '48 kHz Lossless'
                  : preferences.audioQuality === 'high'
                    ? '320 kbps High'
                    : 'Standard'}
              </span>
              {sleepTimer.active && (
                <span className="inline-flex items-center gap-1 text-emerald-400 font-mono tabular-nums">
                  <Moon size={12} />
                  {sleepTimer.mode === 'end-of-track'
                    ? 'Track End'
                    : formatTime(sleepTimer.remainingSeconds)}
                </span>
              )}
            </p>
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
            aria-label="Lock screen playback progress"
          />
          <div className="flex justify-between text-xs font-mono text-zinc-400 tabular-nums">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Tactile Lock Screen Transport */}
        <div className="flex items-center justify-center gap-6 pt-1">
          <button
            type="button"
            onClick={() => void playPreviousInQueue()}
            className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-2xl text-zinc-200 hover:bg-white/10 active:scale-95 transition-transform"
            aria-label="Previous track"
          >
            <SkipBack size={24} />
          </button>
          <button
            type="button"
            onClick={() => void togglePlayPause()}
            className="h-14 w-14 flex items-center justify-center rounded-full bg-white text-zinc-950 hover:bg-zinc-200 active:scale-95 transition-transform shadow-lg"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? (
              <Pause size={24} className="fill-zinc-950" />
            ) : (
              <Play size={24} className="fill-zinc-950 ml-0.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => void playNextInQueue()}
            className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-2xl text-zinc-200 hover:bg-white/10 active:scale-95 transition-transform"
            aria-label="Next track"
          >
            <SkipForward size={24} />
          </button>
        </div>
      </div>

      {/* Unlock Action */}
      <div className="relative z-10 pb-6 flex justify-center">
        <button
          type="button"
          onClick={() => setLockScreenOpen(false)}
          className="min-h-[48px] px-6 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 text-sm font-medium text-white flex items-center gap-2 transition-colors"
        >
          <Unlock size={16} />
          <span>Unlock to Player</span>
        </button>
      </div>
    </div>
  );
};

export const LockScreenPreviewCard: React.FC = () => {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    togglePlayPause,
    playNextInQueue,
    playPreviousInQueue,
    setLockScreenOpen,
  } = usePlayer();

  if (!currentTrack) return null;

  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100/80 dark:bg-zinc-900/90 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400 flex items-center gap-1.5">
          <Lock size={13} />
          <span>Lock Screen Widget</span>
        </span>
        <button
          type="button"
          onClick={() => setLockScreenOpen(true)}
          className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap"
        >
          Full Screen
        </button>
      </div>

      <div className="flex items-center gap-3">
        <Artwork
          src={currentTrack.coverUrl}
          alt={currentTrack.title}
          tone={currentTrack.coverTone}
          className="w-11 h-11 rounded-xl"
          iconSize={16}
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
            {currentTrack.title}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
            {currentTrack.artist}
          </p>
        </div>
      </div>

      <div className="h-1 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
        <div
          className="h-full bg-emerald-500 transition-[width] duration-150"
          style={{width: `${pct}%`}}
        />
      </div>

      <div className="flex items-center justify-between pt-0.5">
        <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void playPreviousInQueue()}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800"
            aria-label="Previous track"
          >
            <SkipBack size={16} />
          </button>
          <button
            type="button"
            onClick={() => void togglePlayPause()}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={() => void playNextInQueue()}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800"
            aria-label="Next track"
          >
            <SkipForward size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};
