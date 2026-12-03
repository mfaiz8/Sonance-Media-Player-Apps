import React from 'react';
import {
  CheckCircle2,
  Cloud,
  Download,
  HardDrive,
  Lock,
  LogIn,
  LogOut,
  Moon,
  RefreshCw,
  Sparkles,
  Sun,
  Trash2,
  Vibrate,
  WifiOff,
} from 'lucide-react';
import {usePlayer} from '../context/PlayerContext';
import {AudioQuality, ShuffleMode} from '../types';
import {maskEmail} from '../utils/cryptoStorage';
import {formatBytes, formatTime} from '../utils/formatTime';
import {EqualizerControls} from './EqualizerModal';
import {PWAInstallButton} from './PWAInstallButton';

interface SettingsViewProps {
  onOpenSleepTimer: () => void;
}

const QUALITY_OPTIONS: {id: AudioQuality; label: string; detail: string}[] = [
  {id: 'standard', label: 'Standard', detail: '22 kHz · Low storage usage'},
  {id: 'high', label: 'High', detail: '44.1 kHz · 16-bit Studio'},
  {id: 'lossless', label: 'Lossless', detail: '48 kHz · 24-bit Master'},
];

export const SettingsView: React.FC<SettingsViewProps> = ({onOpenSleepTimer}) => {
  const {
    preferences,
    updatePreferences,
    setTheme,
    shuffleMode,
    setShuffleMode,
    user,
    cloudConfigured,
    isSyncing,
    lastSyncedAt,
    signInWithGoogle,
    signOutUser,
    syncNow,
    streamingTracks,
    offlineCachedIds,
    offlineCacheBytes,
    downloadingIds,
    cacheAllBuiltInOffline,
    clearOfflineCache,
    localTracks,
    isOnline,
    sleepTimer,
    setLockScreenOpen,
  } = usePlayer();

  const cachedBuiltInCount = streamingTracks.filter((t) =>
    offlineCachedIds.includes(t.id)
  ).length;
  const allBuiltInCached =
    streamingTracks.length > 0 && cachedBuiltInCount >= streamingTracks.length;
  const isCachingAny = downloadingIds.length > 0;

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-display font-bold text-zinc-900 dark:text-zinc-100">
          Preferences &amp; Offline Storage
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">
          Offline-first audio engine, local storage cache, equalizer, theme, and optional cloud backup.
        </p>
      </div>

      {/* Offline App & Local Storage */}
      <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <HardDrive size={20} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Offline App &amp; Local Storage
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {isOnline
                  ? 'Online · Offline Engine Active'
                  : 'Disconnected · Offline Engine Active'}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 p-3">
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Device Tracks</p>
            <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums mt-0.5">
              {localTracks.length}
            </p>
          </div>
          <div className="rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 p-3">
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Built-In Cached</p>
            <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums mt-0.5">
              {cachedBuiltInCount}/{streamingTracks.length}
            </p>
          </div>
          <div className="rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 p-3">
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Audio Cache</p>
            <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums mt-0.5">
              {offlineCacheBytes > 0 ? formatBytes(offlineCacheBytes) : '0 MB'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isCachingAny || allBuiltInCached}
            onClick={() => void cacheAllBuiltInOffline()}
            className={`min-h-[44px] px-4 rounded-xl text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
              allBuiltInCached
                ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 cursor-default'
                : 'bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white'
            }`}
          >
            {allBuiltInCached ? <CheckCircle2 size={15} /> : <Download size={15} />}
            <span>
              {allBuiltInCached
                ? 'Offline Ready'
                : isCachingAny
                  ? 'Caching Offline...'
                  : 'Cache All Offline'}
            </span>
          </button>

          <button
            type="button"
            disabled={offlineCacheBytes === 0 && offlineCachedIds.length === 0}
            onClick={() => void clearOfflineCache()}
            className="min-h-[44px] px-4 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-red-500 disabled:opacity-45 flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <Trash2 size={15} />
            <span>Clear Audio Cache</span>
          </button>
        </div>
      </section>

      {/* Cloud Synchronization (Optional Online Backup) */}
      <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Cloud size={20} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Cloud Synchronization (Optional Online Backup)
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {user
                  ? `Signed in as ${maskEmail(user.email)}`
                  : cloudConfigured
                    ? 'Optionally back up playlists, queue, likes, and EQ settings across devices when online.'
                    : 'Running in pure local offline mode. Add local Firebase settings to enable optional cloud backup.'}
              </p>
            </div>
          </div>
        </div>

        {user ? (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
            <span className="text-xs text-zinc-500 dark:text-zinc-400 font-mono">
              {!isOnline
                ? 'Offline · Saved locally'
                : lastSyncedAt
                  ? `Synced ${new Date(lastSyncedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}`
                  : 'Connected'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isSyncing || !isOnline}
                onClick={() => void syncNow()}
                className="min-h-[42px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-2"
              >
                <RefreshCw size={14} className={isSyncing ? 'animate-spin' : ''} />
                <span>{isOnline ? 'Sync Now' : 'Offline'}</span>
              </button>
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="min-h-[42px] px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5"
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={!isOnline || !cloudConfigured}
            onClick={() => void signInWithGoogle()}
            className="w-full min-h-[46px] rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 disabled:opacity-50 text-sm font-medium flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
          >
            <LogIn size={17} />
            <span>
              {!cloudConfigured
                ? 'Cloud Backup Unconfigured (Offline Mode Active)'
                : isOnline
                  ? 'Sign in with Google to Back Up Online'
                  : 'Reconnect to Sign In (Offline Ready)'}
            </span>
          </button>
        )}
      </section>

      {/* Appearance & Offline Mode */}
      <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 divide-y divide-zinc-100 dark:divide-zinc-800">
        <div className="p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {preferences.theme === 'dark' ? (
              <Moon size={18} className="text-zinc-500" />
            ) : (
              <Sun size={18} className="text-zinc-500" />
            )}
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Theme
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Minimalist light or dark surface palette
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-950">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                preferences.theme === 'light'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                  : 'text-zinc-500'
              }`}
            >
              Light
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                preferences.theme === 'dark'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                  : 'text-zinc-500'
              }`}
            >
              Dark
            </button>
          </div>
        </div>

        <div className="p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <WifiOff size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Offline-Only Mode
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Runs 100% locally with zero network requests ({cachedBuiltInCount} cached · {localTracks.length} local)
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={preferences.offlineMode}
            onClick={() =>
              updatePreferences({offlineMode: !preferences.offlineMode})
            }
            className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
              preferences.offlineMode
                ? 'bg-emerald-600'
                : 'bg-zinc-300 dark:bg-zinc-700'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                preferences.offlineMode ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Vibrate size={18} className="text-zinc-500" />
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Haptic Feedback
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Tactile vibration pulses on transport and queue actions
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={preferences.hapticsEnabled}
            onClick={() =>
              updatePreferences({hapticsEnabled: !preferences.hapticsEnabled})
            }
            className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
              preferences.hapticsEnabled
                ? 'bg-emerald-600'
                : 'bg-zinc-300 dark:bg-zinc-700'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                preferences.hapticsEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Sparkles size={18} className="text-emerald-500 shrink-0" />
              <div>
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  Intelligent Shuffle
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Analyzes genres &amp; BPM to sequence cohesive transitions instead of random jumps
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={preferences.intelligentShuffle}
              onClick={() => {
                const next = !preferences.intelligentShuffle;
                updatePreferences({intelligentShuffle: next});
                if (next && shuffleMode === 'random') {
                  setShuffleMode('intelligent');
                }
              }}
              className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                preferences.intelligentShuffle
                  ? 'bg-emerald-600'
                  : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
              aria-label="Toggle Intelligent Shuffle preference"
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  preferences.intelligentShuffle ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 pl-7">
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              Active Queue Mode
            </span>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-950">
              {(
                [
                  {id: 'off', label: 'Off'},
                  {id: 'intelligent', label: 'Intelligent'},
                  {id: 'random', label: 'Random'},
                ] as {id: ShuffleMode; label: string}[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setShuffleMode(m.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                    shuffleMode === m.id
                      ? m.id === 'intelligent'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                      : 'text-zinc-500'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Audio Playback Quality & Equalizer */}
      <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
        <div className="space-y-2.5">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Audio Fidelity
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {QUALITY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => updatePreferences({audioQuality: opt.id})}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  preferences.audioQuality === opt.id
                    ? 'border-emerald-500 bg-emerald-500/10'
                    : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {opt.label}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {opt.detail}
                </p>
              </button>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800">
          <EqualizerControls />
        </div>
      </section>

      {/* Quick Tools: Sleep Timer, Lock Screen Widget & PWA Install */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onOpenSleepTimer}
          className="min-h-[56px] p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center justify-between text-left hover:border-emerald-500 transition-colors"
        >
          <div>
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Sleep Timer
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              {sleepTimer.active
                ? sleepTimer.mode === 'end-of-track'
                  ? 'Ends after current track'
                  : `${formatTime(sleepTimer.remainingSeconds)} remaining`
                : 'Schedule gentle volume fade-out'}
            </p>
          </div>
          <Moon size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => setLockScreenOpen(true)}
          className="min-h-[56px] p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center justify-between text-left hover:border-emerald-500 transition-colors"
        >
          <div>
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Lock Screen Widget
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Persistent lock-screen media controls
            </p>
          </div>
          <Lock size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
        </button>
      </section>

      <PWAInstallButton />
    </div>
  );
};
