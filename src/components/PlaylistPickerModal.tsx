import React, {useState} from 'react';
import {Check, Plus, X} from 'lucide-react';
import {usePlayer} from '../context/PlayerContext';

interface PlaylistPickerModalProps {
  trackId: string | null;
  onClose: () => void;
}

export const PlaylistPickerModal: React.FC<PlaylistPickerModalProps> = ({
  trackId,
  onClose,
}) => {
  const {playlists, addTrackToPlaylist, createPlaylist} = usePlayer();
  const [newName, setNewName] = useState('');

  if (!trackId) return null;

  const handleCreateAndAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const pl = await createPlaylist({
      name: newName.trim(),
      description: '',
      folder: 'Collections',
      accentColor: '#10b981',
    });
    await addTrackToPlaylist(pl.id, trackId);
    setNewName('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 pb-8 sm:pb-6 shadow-2xl space-y-4">
        <div className="w-10 h-1.5 bg-zinc-300 dark:bg-zinc-700 rounded-full mx-auto sm:hidden" />

        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Add to Playlist
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
            aria-label="Close playlist picker"
          >
            <X size={20} />
          </button>
        </div>

        <div className="max-h-64 overflow-y-auto space-y-1.5">
          {playlists.map((pl) => {
            const alreadyIn = pl.trackIds.includes(trackId);
            return (
              <button
                key={pl.id}
                type="button"
                onClick={async () => {
                  if (!alreadyIn) {
                    await addTrackToPlaylist(pl.id, trackId);
                  }
                  onClose();
                }}
                className="w-full min-h-[52px] px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-3.5 h-3.5 rounded-sm shrink-0"
                    style={{backgroundColor: pl.accentColor}}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {pl.name}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {pl.folder} · {pl.trackIds.length} tracks
                    </p>
                  </div>
                </div>
                {alreadyIn && <Check size={18} className="text-emerald-500 shrink-0" />}
              </button>
            );
          })}
        </div>

        <form
          onSubmit={handleCreateAndAdd}
          className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-2"
        >
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New playlist name..."
            className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={!newName.trim()}
            className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-sm font-medium flex items-center gap-1.5 shrink-0"
          >
            <Plus size={16} />
            <span>Create</span>
          </button>
        </form>
      </div>
    </div>
  );
};
