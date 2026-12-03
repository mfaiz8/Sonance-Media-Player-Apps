import React, {useState} from 'react';
import {
  CheckCircle2,
  Download,
  Heart,
  ListEnd,
  ListPlus,
  Loader2,
  MoreHorizontal,
  Pause,
  Play,
  PlusCircle,
  Trash2,
} from 'lucide-react';
import {usePlayer} from '../context/PlayerContext';
import {Track} from '../types';
import {formatTime} from '../utils/formatTime';
import {resolveTrackBpm} from '../utils/intelligentShuffle';
import {Artwork} from './Artwork';

interface TrackRowProps {
  track: Track;
  queueContextIds?: string[];
  onAddToPlaylist?: (trackId: string) => void;
  showRemoveLocal?: boolean;
  indexLabel?: number;
}

export const TrackRow: React.FC<TrackRowProps> = ({
  track,
  queueContextIds,
  onAddToPlaylist,
  showRemoveLocal = false,
  indexLabel,
}) => {
  const {
    currentTrack,
    isPlaying,
    likedTrackIds,
    offlineCachedIds,
    downloadingIds,
    playTrack,
    togglePlayPause,
    toggleLike,
    downloadForOffline,
    removeOfflineCache,
    addToQueue,
    playNextItem,
    deleteLocalTrackItem,
  } = usePlayer();

  const [menuOpen, setMenuOpen] = useState(false);

  const isCurrent = currentTrack?.id === track.id;
  const isLiked = likedTrackIds.includes(track.id);
  const isCached = track.source === 'local' || offlineCachedIds.includes(track.id);
  const isDownloading = downloadingIds.includes(track.id);

  const handleRowPlay = () => {
    if (isCurrent) {
      void togglePlayPause();
    } else {
      void playTrack(track.id, queueContextIds);
    }
  };

  return (
    <div
      className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-2xl transition-colors ${
        isCurrent
          ? 'bg-emerald-500/10 dark:bg-emerald-500/12'
          : 'hover:bg-zinc-100 dark:hover:bg-zinc-900/80'
      }`}
    >
      {typeof indexLabel === 'number' && (
        <span className="w-5 text-center font-mono text-xs text-zinc-400 dark:text-zinc-500 shrink-0 tabular-nums">
          {indexLabel}
        </span>
      )}

      <button
        type="button"
        onClick={handleRowPlay}
        className="relative shrink-0 rounded-xl overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        aria-label={isCurrent && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
      >
        <Artwork
          src={track.coverUrl}
          alt={track.title}
          tone={track.coverTone}
          className="w-12 h-12 rounded-xl"
          iconSize={18}
        />
        <span
          className={`absolute inset-0 flex items-center justify-center bg-black/45 transition-opacity ${
            isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          {isCurrent && isPlaying ? (
            <Pause size={18} className="text-white fill-white" />
          ) : (
            <Play size={18} className="text-white fill-white ml-0.5" />
          )}
        </span>
      </button>

      <button
        type="button"
        onClick={handleRowPlay}
        className="flex-1 min-w-0 text-left py-1 focus-visible:outline-none"
      >
        <div className="flex items-center gap-2 min-w-0">
          <p
            className={`text-sm font-medium truncate ${
              isCurrent
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-zinc-900 dark:text-zinc-100'
            }`}
          >
            {track.title}
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
          <span className="truncate">{track.artist}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0">{track.genre}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono shrink-0 tabular-nums">{resolveTrackBpm(track)} BPM</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono shrink-0 tabular-nums">{formatTime(track.durationSec)}</span>
          {track.source === 'local' ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-600 dark:text-emerald-400 shrink-0">On Device</span>
            </>
          ) : isCached ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-600 dark:text-emerald-400 shrink-0">Offline Ready</span>
            </>
          ) : null}
        </div>
      </button>

      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={() => toggleLike(track.id)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors"
          aria-label={isLiked ? 'Remove from favorites' : 'Save to favorites'}
        >
          <Heart
            size={18}
            className={isLiked ? 'fill-emerald-500 text-emerald-500' : ''}
          />
        </button>

        {track.source === 'stream' && (
          <button
            type="button"
            disabled={isDownloading}
            onClick={() =>
              isCached ? void removeOfflineCache(track.id) : void downloadForOffline(track.id)
            }
            className="hidden sm:flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors"
            aria-label={isCached ? 'Remove offline download' : 'Download for offline listening'}
          >
            {isDownloading ? (
              <Loader2 size={18} className="animate-spin text-emerald-500" />
            ) : isCached ? (
              <CheckCircle2 size={18} className="text-emerald-500" />
            ) : (
              <Download size={18} />
            )}
          </button>
        )}

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors"
            aria-label={`More options for ${track.title}`}
          >
            <MoreHorizontal size={18} />
          </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setMenuOpen(false)}
                aria-hidden="true"
              />
              <div className="absolute right-0 top-11 z-40 w-52 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xl py-1.5 text-sm">
                <button
                  type="button"
                  onClick={() => {
                    playNextItem(track.id);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <ListPlus size={16} />
                  <span>Play Next</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    addToQueue(track.id);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <ListEnd size={16} />
                  <span>Add to Queue</span>
                </button>
                {onAddToPlaylist && (
                  <button
                    type="button"
                    onClick={() => {
                      onAddToPlaylist(track.id);
                      setMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <PlusCircle size={16} />
                    <span>Add to Playlist</span>
                  </button>
                )}
                {track.source === 'stream' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (isCached) void removeOfflineCache(track.id);
                      else void downloadForOffline(track.id);
                      setMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    {isCached ? <CheckCircle2 size={16} className="text-emerald-500" /> : <Download size={16} />}
                    <span>{isCached ? 'Remove Offline Copy' : 'Download Offline'}</span>
                  </button>
                )}
                {showRemoveLocal && track.source === 'local' && (
                  <button
                    type="button"
                    onClick={() => {
                      void deleteLocalTrackItem(track.id);
                      setMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left text-red-600 dark:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Trash2 size={16} />
                    <span>Remove from Index</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
