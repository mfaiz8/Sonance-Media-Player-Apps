import React, {useMemo, useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Folder,
  Pin,
  Plus,
  X,
} from 'lucide-react';
import {usePlayer} from '../context/PlayerContext';
import {Playlist} from '../types';
import {Artwork} from './Artwork';
import {PlaylistDetailView} from './PlaylistDetailView';

interface PlaylistsViewProps {
  selectedPlaylistId: string | null;
  onSelectPlaylist: (id: string | null) => void;
}

const COLORS = ['#10b981', '#0ea5e9', '#d97706', '#6366f1', '#ec4899'];

export const PlaylistsView: React.FC<PlaylistsViewProps> = ({
  selectedPlaylistId,
  onSelectPlaylist,
}) => {
  const {playlists, tracks, createPlaylist, movePlaylistOrder} = usePlayer();
  const [selectedFolder, setSelectedFolder] = useState('All');
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [folder, setFolder] = useState('Collections');
  const [accentColor, setAccentColor] = useState('#10b981');

  const folders = useMemo(() => {
    const unique = Array.from(new Set(playlists.map((p) => p.folder).filter(Boolean)));
    return ['All', ...unique];
  }, [playlists]);

  const filteredPlaylists = useMemo(() => {
    if (selectedFolder === 'All') return playlists;
    return playlists.filter((p) => p.folder === selectedFolder);
  }, [playlists, selectedFolder]);

  const activePlaylist: Playlist | undefined = playlists.find(
    (p) => p.id === selectedPlaylistId
  );

  if (activePlaylist) {
    return (
      <PlaylistDetailView
        playlist={activePlaylist}
        onBack={() => onSelectPlaylist(null)}
      />
    );
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const pl = await createPlaylist({name, description, folder, accentColor});
    setName('');
    setDescription('');
    setShowCreate(false);
    onSelectPlaylist(pl.id);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-zinc-900 dark:text-zinc-100">
            Playlists
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">
            Organize collections by folder, custom order, and offline availability.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium flex items-center gap-2 shrink-0 whitespace-nowrap"
        >
          <Plus size={17} />
          <span>New Playlist</span>
        </button>
      </div>

      {/* Folder Filter Tabs */}
      {folders.length > 2 && (
        <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 overflow-x-auto no-scrollbar w-fit max-w-full">
          {folders.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setSelectedFolder(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                selectedFolder === f
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      )}

      {/* Playlists List */}
      <div className="space-y-2">
        {filteredPlaylists.map((pl, idx) => {
          const coverTrack = tracks.find((t) => pl.trackIds.includes(t.id));
          return (
            <div
              key={pl.id}
              className="flex items-center gap-3 p-3 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800/90 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
            >
              <button
                type="button"
                onClick={() => onSelectPlaylist(pl.id)}
                className="flex items-center gap-3.5 flex-1 min-w-0 text-left min-h-[56px]"
              >
                <Artwork
                  src={coverTrack?.coverUrl}
                  alt={pl.name}
                  tone={pl.accentColor}
                  className="w-14 h-14 rounded-xl"
                  iconSize={20}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {pl.name}
                    </p>
                    {pl.pinned && (
                      <Pin size={13} className="text-emerald-500 shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5 flex items-center gap-1.5">
                    <Folder size={12} className="shrink-0" />
                    <span>{pl.folder}</span>
                    <span aria-hidden="true">·</span>
                    <span>{pl.trackIds.length} tracks</span>
                  </p>
                </div>
              </button>

              {selectedFolder === 'All' && (
                <div className="flex items-center shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => void movePlaylistOrder(pl.id, 'up')}
                    className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 disabled:opacity-25"
                    aria-label={`Move ${pl.name} up`}
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === filteredPlaylists.length - 1}
                    onClick={() => void movePlaylistOrder(pl.id, 'down')}
                    className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 disabled:opacity-25"
                    aria-label={`Move ${pl.name} down`}
                  >
                    <ArrowDown size={15} />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => onSelectPlaylist(pl.id)}
                className="min-h-[44px] min-w-[36px] flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                aria-label={`Open ${pl.name}`}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          );
        })}
      </div>

      {/* Create Playlist Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm">
          <form
            onSubmit={handleCreate}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Create Playlist</h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  Playlist Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Night Train Ambient"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  Folder / Category
                </label>
                <input
                  type="text"
                  maxLength={48}
                  value={folder}
                  onChange={(e) => setFolder(e.target.value)}
                  placeholder="Focus & Study"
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
                  placeholder="Optional mood or notes..."
                  className="w-full p-3 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-2">
                  Accent Color
                </label>
                <div className="flex items-center gap-2.5">
                  {COLORS.map((c) => (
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
                      aria-label={`Color ${c}`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium"
            >
              Create Playlist
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
