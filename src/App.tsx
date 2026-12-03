import React, {useState} from 'react';
import {
  Compass,
  HardDrive,
  Library,
  ListMusic,
  Lock,
  Moon,
  Pause,
  Play,
  Settings,
  Shuffle,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Sun,
  WifiOff,
} from 'lucide-react';
import {Artwork} from './components/Artwork';
import {DiscoverView} from './components/DiscoverView';
import {EqualizerModal} from './components/EqualizerModal';
import {ErrorBoundary} from './components/ErrorBoundary';
import {LocalLibraryView} from './components/LocalLibraryView';
import {
  LockScreenPreviewCard,
  LockScreenWidgetOverlay,
} from './components/LockScreenWidget';
import {NowPlayingSheet} from './components/NowPlayingSheet';
import {PlaylistPickerModal} from './components/PlaylistPickerModal';
import {PlaylistsView} from './components/PlaylistsView';
import {PWAInstallButton} from './components/PWAInstallButton';
import {QueueDrawer} from './components/QueueDrawer';
import {SettingsView} from './components/SettingsView';
import {SleepTimerModal} from './components/SleepTimerModal';
import {PlayerProvider, usePlayer} from './context/PlayerContext';
import {AppTab} from './types';
import {formatTime} from './utils/formatTime';
import {resolveTrackBpm} from './utils/intelligentShuffle';

const NAV_ITEMS: {id: AppTab; label: string; icon: React.FC<{size?: number; className?: string}>}[] = [
  {id: 'discover', label: 'Discover', icon: Compass},
  {id: 'library', label: 'Device', icon: HardDrive},
  {id: 'playlists', label: 'Playlists', icon: Library},
  {id: 'settings', label: 'Settings', icon: Settings},
];

const PlayerShell: React.FC = () => {
  const {
    tracks,
    playlists,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    queueTrackIds,
    shuffleMode,
    preferences,
    sleepTimer,
    isOnline,
    toastMessage,
    setTheme,
    togglePlayPause,
    toggleShuffle,
    playNextInQueue,
    playTrack,
    seekTo,
    setNowPlayingExpanded,
    setQueueOpen,
    setLockScreenOpen,
    setEqualizerOpen,
  } = usePlayer();

  const [activeTab, setActiveTab] = useState<AppTab>('discover');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [sleepModalOpen, setSleepModalOpen] = useState(false);
  const [pickerTrackId, setPickerTrackId] = useState<string | null>(null);

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const pinnedPlaylists = playlists.filter((p) => p.pinned);
  const trackMap = new Map(tracks.map((t) => [t.id, t]));
  const currentQueueIdx = currentTrack ? queueTrackIds.indexOf(currentTrack.id) : -1;
  const upcomingIds =
    currentQueueIdx >= 0
      ? queueTrackIds.slice(currentQueueIdx + 1, currentQueueIdx + 5)
      : queueTrackIds.slice(0, 4);

  const openPlaylistFromAnywhere = (playlistId: string) => {
    setSelectedPlaylistId(playlistId);
    setActiveTab('playlists');
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 flex flex-col md:flex-row">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden md:flex md:w-60 lg:w-64 shrink-0 flex-col justify-between border-r border-zinc-200 dark:border-zinc-800/90 bg-white/70 dark:bg-zinc-950 p-5 pb-24 sticky top-0 h-screen">
        <div className="space-y-6">
          <div className="flex items-center justify-between px-2">
            <span className="text-xl font-display font-bold tracking-tight text-zinc-900 dark:text-zinc-100 whitespace-nowrap shrink-0">
              Sonance
            </span>
            <button
              type="button"
              onClick={() => setTheme(preferences.theme === 'dark' ? 'light' : 'dark')}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
              aria-label="Toggle light or dark theme"
            >
              {preferences.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>

          <nav className="space-y-1" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    if (item.id !== 'playlists') setSelectedPlaylistId(null);
                  }}
                  className={`w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                  }`}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {pinnedPlaylists.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-zinc-200 dark:border-zinc-800/80">
              <p className="px-3 text-xs font-medium text-zinc-400 dark:text-zinc-500">
                Pinned Playlists
              </p>
              <div className="space-y-0.5">
                {pinnedPlaylists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => openPlaylistFromAnywhere(pl.id)}
                    className="w-full min-h-[40px] px-3 rounded-xl flex items-center gap-2.5 text-left text-sm text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{backgroundColor: pl.accentColor}}
                    />
                    <span className="truncate">{pl.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-2.5">
          {(preferences.offlineMode || !isOnline) && (
            <div className="px-3 py-2 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs flex items-center gap-2">
              <WifiOff size={14} className="shrink-0" />
              <span className="truncate">
                {!isOnline ? 'Offline · Local Audio Active' : 'Offline App Mode'}
              </span>
            </div>
          )}
          <PWAInstallButton />
        </div>
      </aside>

      {/* Main Content Stage */}
      <main className="flex-1 min-w-0 pb-32 md:pb-24">
        {/* Mobile Non-Sticky Top Bar (respects 15% sticky cap) */}
        <header className="md:hidden flex items-center justify-between gap-3 px-4 pt-safe pt-3 pb-2">
          <span className="text-lg font-display font-bold tracking-tight text-zinc-900 dark:text-zinc-100 whitespace-nowrap shrink-0">
            Sonance
          </span>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setSleepModalOpen(true)}
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors ${
                sleepTimer.active
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
              aria-label="Sleep Timer"
            >
              <Moon size={18} />
            </button>
            <button
              type="button"
              onClick={() => setLockScreenOpen(true)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 dark:text-zinc-400"
              aria-label="Open Lock Screen Widget"
            >
              <Lock size={18} />
            </button>
            <button
              type="button"
              onClick={() => setQueueOpen(true)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 dark:text-zinc-400"
              aria-label="Open Queue"
            >
              <ListMusic size={18} />
            </button>
            <button
              type="button"
              onClick={() => setTheme(preferences.theme === 'dark' ? 'light' : 'dark')}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 dark:text-zinc-400"
              aria-label="Toggle theme"
            >
              {preferences.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>

        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-7">
          {activeTab === 'discover' && (
            <DiscoverView
              onSelectPlaylist={openPlaylistFromAnywhere}
              onAddToPlaylist={(trackId) => setPickerTrackId(trackId)}
            />
          )}
          {activeTab === 'library' && (
            <LocalLibraryView
              onAddToPlaylist={(trackId) => setPickerTrackId(trackId)}
            />
          )}
          {activeTab === 'playlists' && (
            <PlaylistsView
              selectedPlaylistId={selectedPlaylistId}
              onSelectPlaylist={setSelectedPlaylistId}
            />
          )}
          {activeTab === 'settings' && (
            <SettingsView onOpenSleepTimer={() => setSleepModalOpen(true)} />
          )}
        </div>
      </main>

      {/* Desktop Right Studio Rail (Lock Screen Widget + Queue Preview) */}
      <aside className="hidden xl:flex xl:w-80 shrink-0 flex-col gap-5 border-l border-zinc-200 dark:border-zinc-800/90 bg-white/50 dark:bg-zinc-950 p-5 pb-24 sticky top-0 h-screen overflow-y-auto">
        <LockScreenPreviewCard />

        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
              <span>Up Next</span>
              {shuffleMode === 'intelligent' && (
                <Sparkles size={12} className="text-emerald-500" />
              )}
            </span>
            <button
              type="button"
              onClick={() => setQueueOpen(true)}
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              Manage
            </button>
          </div>

          {upcomingIds.length === 0 ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 py-2">
              Queue ends after current track.
            </p>
          ) : (
            <div className="space-y-1.5">
              {upcomingIds.map((id, i) => {
                const t = trackMap.get(id);
                if (!t) return null;
                return (
                  <button
                    key={`${id}-${i}`}
                    type="button"
                    onClick={() => void playTrack(t.id)}
                    className="w-full flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left transition-colors"
                  >
                    <Artwork
                      src={t.coverUrl}
                      alt={t.title}
                      tone={t.coverTone}
                      className="w-9 h-9 rounded-lg"
                      iconSize={14}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {t.title}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate tabular-nums">
                        {t.genre} · {resolveTrackBpm(t)} BPM
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setSleepModalOpen(true)}
          className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center justify-between text-left hover:border-emerald-500 transition-colors"
        >
          <div>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Sleep Timer
            </p>
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5 tabular-nums">
              {sleepTimer.active
                ? sleepTimer.mode === 'end-of-track'
                  ? 'Ends after track'
                  : formatTime(sleepTimer.remainingSeconds)
                : 'Off'}
            </p>
          </div>
          <Moon size={18} className="text-emerald-600 dark:text-emerald-400" />
        </button>
      </aside>

      {/* Desktop Persistent Bottom Player Bar */}
      {currentTrack && (
        <div className="hidden md:flex fixed bottom-0 left-0 right-0 z-30 h-[72px] bg-white/90 dark:bg-zinc-950/90 backdrop-blur-xl border-t border-zinc-200 dark:border-zinc-800 px-6 items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setNowPlayingExpanded(true)}
            className="flex items-center gap-3 min-w-0 w-64 text-left hover:opacity-85 transition-opacity"
          >
            <Artwork
              src={currentTrack.coverUrl}
              alt={currentTrack.title}
              tone={currentTrack.coverTone}
              className="w-11 h-11 rounded-xl"
              iconSize={16}
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                {currentTrack.title}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {currentTrack.artist}
              </p>
            </div>
          </button>

          <div className="flex-1 max-w-xl flex flex-col items-center gap-1">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={toggleShuffle}
                className={`relative min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg transition-colors ${
                  shuffleMode === 'intelligent'
                    ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
                    : shuffleMode === 'random'
                      ? 'text-zinc-900 dark:text-zinc-100 bg-zinc-200/80 dark:bg-zinc-800'
                      : 'text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
                aria-label={`Shuffle mode: ${shuffleMode}`}
                title={`Shuffle: ${shuffleMode === 'intelligent' ? 'Intelligent (Genre & BPM)' : shuffleMode === 'random' ? 'Random' : 'Off'}`}
              >
                <Shuffle size={16} />
                {shuffleMode === 'intelligent' && (
                  <Sparkles size={9} className="absolute top-1.5 right-1.5 text-emerald-500" />
                )}
              </button>
              <button
                type="button"
                onClick={() => void togglePlayPause()}
                className="h-9 w-9 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center hover:scale-105 transition-transform"
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? (
                  <Pause size={16} className="fill-current" />
                ) : (
                  <Play size={16} className="fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => void playNextInQueue()}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100"
                aria-label="Next track"
              >
                <SkipForward size={18} />
              </button>
            </div>

            <div className="w-full flex items-center gap-2.5">
              <span className="text-[11px] font-mono text-zinc-500 tabular-nums w-9 text-right">
                {formatTime(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(1, duration)}
                step={0.5}
                value={Math.min(currentTime, duration)}
                onChange={(e) => seekTo(Number(e.target.value))}
                className="flex-1 sonance-slider"
                aria-label="Playback scrubber"
              />
              <span className="text-[11px] font-mono text-zinc-500 tabular-nums w-9">
                {formatTime(duration)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-1.5 w-64">
            <button
              type="button"
              onClick={() => setEqualizerOpen(true)}
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors ${
                preferences.eqEnabled && preferences.eqPreset !== 'flat'
                  ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
              aria-label="Open Studio Equalizer"
              title="Studio Equalizer"
            >
              <SlidersHorizontal size={18} />
            </button>
            <button
              type="button"
              onClick={() => setSleepModalOpen(true)}
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors ${
                sleepTimer.active
                  ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
              aria-label="Sleep timer"
            >
              <Moon size={18} />
            </button>
            <button
              type="button"
              onClick={() => setLockScreenOpen(true)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              aria-label="Open Lock Screen Widget"
            >
              <Lock size={18} />
            </button>
            <button
              type="button"
              onClick={() => setQueueOpen(true)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              aria-label="Open Queue"
            >
              <ListMusic size={18} />
            </button>
          </div>
        </div>
      )}

      {/* Mobile Compact Bottom Dock (Mini-Player + 4-Tab Nav <= 13% viewport height) */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-lg border-t border-zinc-200 dark:border-zinc-800 pb-safe">
        {currentTrack && (
          <div className="relative h-[52px] px-3 flex items-center justify-between gap-2.5 border-b border-zinc-100 dark:border-zinc-900">
            <div
              className="absolute top-0 left-0 h-[2px] bg-emerald-500 transition-[width] duration-150"
              style={{width: `${progressPct}%`}}
            />
            <button
              type="button"
              onClick={() => setNowPlayingExpanded(true)}
              className="flex items-center gap-2.5 flex-1 min-w-0 text-left h-full"
            >
              <Artwork
                src={currentTrack.coverUrl}
                alt={currentTrack.title}
                tone={currentTrack.coverTone}
                className="w-9 h-9 rounded-lg"
                iconSize={14}
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  {currentTrack.title}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                  {currentTrack.artist}
                </p>
              </div>
            </button>
            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => void togglePlayPause()}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-900 dark:text-zinc-100"
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <Pause size={18} /> : <Play size={18} className="ml-0.5" />}
              </button>
              <button
                type="button"
                onClick={() => void playNextInQueue()}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-300"
                aria-label="Next track"
              >
                <SkipForward size={18} />
              </button>
            </div>
          </div>
        )}

        <nav className="grid grid-cols-4 h-14 items-center" aria-label="Mobile navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id !== 'playlists') setSelectedPlaylistId(null);
                }}
                className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                <Icon size={20} />
                <span className="text-[10px] font-medium tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Interactive Drawers & Overlays */}
      <NowPlayingSheet onOpenSleepTimer={() => setSleepModalOpen(true)} />
      <EqualizerModal />
      <QueueDrawer />
      <SleepTimerModal open={sleepModalOpen} onClose={() => setSleepModalOpen(false)} />
      <PlaylistPickerModal
        trackId={pickerTrackId}
        onClose={() => setPickerTrackId(null)}
      />
      <LockScreenWidgetOverlay />

      {/* Ephemeral Action Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium shadow-xl max-w-[90vw] truncate"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <PlayerProvider>
        <PlayerShell />
      </PlayerProvider>
    </ErrorBoundary>
  );
}
