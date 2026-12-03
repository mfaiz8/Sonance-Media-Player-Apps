import React, {useState} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Download,
  Pencil,
  Pin,
  Play,
  Shuffle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {usePlayer} from '../context/PlayerContext';
import {Playlist, Track, TrackOrderMode} from '../types';
import {sanitizeHexColor} from '../utils/cryptoStorage';
import {formatTime} from '../utils/formatTime';
import {pickIntelligentStarter, resolveTrackBpm} from '../utils/intelligentShuffle';
import {Artwork} from './Artwork';

interface PlaylistDetailViewProps {
  playlist: Playlist;
  onBack: () => void;
}

const ORDER_MODES: {id: TrackOrderMode; label: string}[] = [
  {id: 'custom', label: 'Custom'},
  {id: 'title', label: 'Title'},
  {id: 'artist', label: 'Artist'},
  {id: 'duration', label: 'Duration'},
];

const ACCENT_PALETTE = ['#10b981', '#0ea5e9', '#d97706', '#6366f1', '#ec4899'];

export const PlaylistDetailView: React.FC<PlaylistDetailViewProps> = ({
  playlist,
  onBack,
}) => {
  const {
    tracks,
    currentTrack,
    preferences,
    playTrack,
    downloadPlaylistOffline,
    updatePlaylistMeta,
    deletePlaylist,
    removeTrackFromPlaylist,
    reorderPlaylistTracks,
    setPlaylistSortMode,
    setShuffleMode,
  } = usePlayer();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(playlist.name);
  const [description, setDescription] = useState(playlist.description);
  const [folder, setFolder] = useState(playlist.folder);
  const [accentColor, setAccentColor] = useState(playlist.accentColor);
  const safeAccent = sanitizeHexColor(playlist.accentColor);

  const trackMap = new Map(tracks.map((t) => [t.id, t]));
  const playlistTracks = playlist.trackIds
    .map((id) => trackMap.get(id))
    .filter((t): t is Track => Boolean(t));

  const totalSec = playlistTracks.reduce((acc, t) => acc + t.durationSec, 0);

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await updatePlaylistMeta(playlist.id, {
      name: name.trim(),
      description: description.trim(),
      folder: folder.trim() || 'Collections',
      accentColor,
    });
    setEditing(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-3 -ml-2 rounded-xl flex items-center gap-2 text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
        >
          <ArrowLeft size={18} />
          <span>Playlists</span>
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() =>
              void updatePlaylistMeta(playlist.id, {pinned: !playlist.pinned})
            }
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors ${
              playlist.pinned
                ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
            aria-label={playlist.pinned ? 'Unpin playlist' : 'Pin playlist'}
          >
            <Pin size={18} />
          </button>
          <button
            type="button"
            onClick={() => {
              setName(playlist.name);
              setDescription(playlist.description);
              setFolder(playlist.folder);
              setAccentColor(playlist.accentColor);
              setEditing(true);
            }}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
            aria-label="Edit playlist details"
          >
            <Pencil size={18} />
          </button>
          <button
            type="button"
            onClick={async () => {
              await deletePlaylist(playlist.id);
              onBack();
            }}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-red-500"
            aria-label="Delete playlist"
          >
            <Trash2 size={18} />
          </button>
        </div>
      </div>

      {/* Playlist Header */}
      <div className="flex flex-col sm:flex-row sm:items-end gap-5 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div
          className="w-28 h-28 sm:w-36 sm:h-36 rounded-3xl shrink-0 flex items-center justify-center overflow-hidden shadow-md"
          style={{
            background: `linear-gradient(135deg, ${safeAccent}40 0%, ${safeAccent}15 100%)`,
          }}
        >
          {playlistTracks[0]?.coverUrl ? (
            <Artwork
              src={playlistTracks[0].coverUrl}
              alt={playlist.name}
              tone={safeAccent}
              className="w-full h-full rounded-3xl"
              iconSize={36}
            />
          ) : (
            <span
              className="w-10 h-10 rounded-2xl"
              style={{backgroundColor: safeAccent}}
            />
          )}
        </div>

        <div className="space-y-2 flex-1 min-w-0">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {playlist.folder} · {playlistTracks.length} tracks · {formatTime(totalSec)}
          </p>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-zinc-900 dark:text-zinc-100 truncate">
            {playlist.name}
          </h1>
          {playlist.description && (
            <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-xl">
              {playlist.description}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              disabled={playlistTracks.length === 0}
              onClick={() =>
                playlistTracks[0] &&
                void playTrack(
                  playlistTracks[0].id,
                  playlistTracks.map((t) => t.id)
                )
              }
              className="min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Play size={16} className="fill-white" />
              <span>Play All</span>
            </button>
            <button
              type="button"
              disabled={playlistTracks.length === 0}
              onClick={() => {
                const targetMode = preferences.intelligentShuffle
                  ? 'intelligent'
                  : 'random';
                const starter =
                  targetMode === 'intelligent'
                    ? pickIntelligentStarter(playlistTracks)
                    : playlistTracks[Math.floor(Math.random() * playlistTracks.length)];
                if (starter) {
                  setShuffleMode(targetMode);
                  void playTrack(
                    starter.id,
                    playlistTracks.map((t) => t.id),
                    targetMode
                  );
                }
              }}
              className="min-h-[44px] px-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0 hover:border-emerald-500 transition-colors"
            >
              {preferences.intelligentShuffle ? (
                <Sparkles size={16} className="text-emerald-500" />
              ) : (
                <Shuffle size={16} />
              )}
              <span>
                {preferences.intelligentShuffle ? 'Smart Shuffle' : 'Shuffle'}
              </span>
            </button>
            <button
              type="button"
              disabled={playlistTracks.length === 0}
              onClick={() => void downloadPlaylistOffline(playlist.id)}
              className="min-h-[44px] px-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Download size={16} />
              <span>Save Offline</span>
            </button>
          </div>
        </div>
      </div>

      {/* Track Organization & Sorting Toolbar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
          Track Organization
        </span>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900">
          {ORDER_MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => void setPlaylistSortMode(playlist.id, mode.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                playlist.trackOrderMode === mode.id
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* Playlist Track List */}
      {playlistTracks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-800 p-8 text-center space-y-1">
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            No tracks in this playlist yet
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Open the menu on any song in Discover or Device Library to add it here.
          </p>
        </div>
      ) : (
        <div className="space-y-1">
          {playlistTracks.map((track, idx) => {
            const isCurrent = currentTrack?.id === track.id;
            return (
              <div
                key={`${track.id}-${idx}`}
                className={`flex items-center gap-2.5 p-2.5 rounded-2xl transition-colors ${
                  isCurrent
                    ? 'bg-emerald-500/10'
                    : 'hover:bg-zinc-100 dark:hover:bg-zinc-900/70'
                }`}
              >
                <span className="w-6 text-center font-mono text-xs text-zinc-400 tabular-nums shrink-0">
                  {idx + 1}
                </span>

                <button
                  type="button"
                  onClick={() =>
                    void playTrack(
                      track.id,
                      playlistTracks.map((t) => t.id)
                    )
                  }
                  className="flex items-center gap-3 flex-1 min-w-0 text-left min-h-[44px]"
                >
                  <Artwork
                    src={track.coverUrl}
                    alt={track.title}
                    tone={track.coverTone}
                    className="w-11 h-11 rounded-xl"
                    iconSize={16}
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium truncate ${
                        isCurrent
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-zinc-900 dark:text-zinc-100'
                      }`}
                    >
                      {track.title}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate tabular-nums">
                      {track.artist} · {track.genre} · {resolveTrackBpm(track)} BPM ·{' '}
                      {formatTime(track.durationSec)}
                    </p>
                  </div>
                </button>

                <div className="flex items-center shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() =>
                      void reorderPlaylistTracks(playlist.id, idx, idx - 1)
                    }
                    className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 disabled:opacity-25"
                    aria-label="Move track up"
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === playlistTracks.length - 1}
                    onClick={() =>
                      void reorderPlaylistTracks(playlist.id, idx, idx + 1)
                    }
                    className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 disabled:opacity-25"
                    aria-label="Move track down"
                  >
                    <ArrowDown size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void removeTrackFromPlaylist(playlist.id, track.id)
                    }
                    className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-red-500"
                    aria-label="Remove from playlist"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Metadata Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm">
          <form
            onSubmit={handleSaveMeta}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Edit Playlist</h3>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  Folder / Collection
                </label>
                <input
                  type="text"
                  maxLength={48}
                  value={folder}
                  onChange={(e) => setFolder(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  maxLength={240}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-3 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-2">
                  Accent Color
                </label>
                <div className="flex items-center gap-2.5">
                  {ACCENT_PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setAccentColor(c)}
                      className={`w-8 h-8 rounded-full transition-transform ${
                        accentColor === c
                          ? 'ring-2 ring-offset-2 ring-zinc-900 dark:ring-zinc-100 dark:ring-offset-zinc-900 scale-110'
                          : ''
                      }`}
                      style={{backgroundColor: c}}
                      aria-label={`Select color ${c}`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium"
            >
              Save Changes
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
