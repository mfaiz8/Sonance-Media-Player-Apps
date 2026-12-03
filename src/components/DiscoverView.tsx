import React, {useMemo, useState} from 'react';
import {CheckCircle2, Download, Mic, MicOff, Play, Search, X} from 'lucide-react';
import {usePlayer} from '../context/PlayerContext';
import {useVoiceSearch} from '../hooks/useVoiceSearch';
import {Artwork} from './Artwork';
import {TrackRow} from './TrackRow';

interface DiscoverViewProps {
  onSelectPlaylist: (playlistId: string) => void;
  onAddToPlaylist: (trackId: string) => void;
}

const GENRES = ['All', 'Ambient', 'Electronic', 'Acoustic', 'Minimal', 'Deep Focus'];

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  onSelectPlaylist,
  onAddToPlaylist,
}) => {
  const {
    tracks,
    streamingTracks,
    playlists,
    currentTrack,
    interpretVoiceCommand,
    preferences,
    isOnline,
    offlineCachedIds,
    downloadingIds,
    cacheAllBuiltInOffline,
  } = usePlayer();

  const [query, setQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('All');

  const voice = useVoiceSearch((transcript) => {
    interpretVoiceCommand(transcript, (searchQ) => setQuery(searchQ));
  });

  const filteredTracks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tracks.filter((t) => {
      if (selectedGenre !== 'All' && t.genre.toLowerCase() !== selectedGenre.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q) ||
        t.genre.toLowerCase().includes(q)
      );
    });
  }, [query, selectedGenre, tracks]);

  const queueIds = useMemo(() => filteredTracks.map((t) => t.id), [filteredTracks]);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Morning Listening';
    if (hour < 18) return 'Afternoon Focus';
    return 'Evening Sessions';
  }, []);

  return (
    <div className="space-y-8">
      {/* Search + Voice Search Bar */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none"
            />
            <input
              type="search"
              value={voice.isListening ? voice.interimText || 'Listening...' : query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tracks, artists, albums, or local audio..."
              className="w-full min-h-[46px] pl-10 pr-10 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500 transition-colors"
              aria-label="Search music library"
            />
            {query && !voice.isListening && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={voice.isListening ? voice.stopListening : voice.startListening}
            className={`min-h-[46px] min-w-[46px] px-3.5 rounded-2xl border flex items-center justify-center gap-2 text-sm font-medium transition-colors shrink-0 ${
              voice.isListening
                ? 'bg-emerald-600 border-emerald-500 text-white'
                : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-emerald-500'
            }`}
            aria-label={voice.isListening ? 'Stop voice search' : 'Start voice search'}
            title="Voice search & commands (e.g. 'Play Still Water' or 'Sleep timer 15')"
          >
            {voice.isListening ? <MicOff size={18} /> : <Mic size={18} />}
            <span className="hidden sm:inline">
              {voice.isListening ? 'Listening' : 'Voice'}
            </span>
          </button>
        </div>

        {(voice.errorMessage || voice.isListening) && (
          <p className="text-xs text-zinc-500 dark:text-zinc-400 px-1">
            {voice.errorMessage ||
              'Try saying "Play Still Water", "Search ambient", "Pause", or "Sleep timer 15".'}
          </p>
        )}
      </div>

      {/* Hero / Featured Mixes */}
      {!query && (
        <section className="space-y-3.5">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              {greeting}
            </h1>
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {preferences.offlineMode || !isOnline
                  ? `Offline App · ${offlineCachedIds.length}/${streamingTracks.length} cached`
                  : preferences.audioQuality === 'lossless'
                    ? '48 kHz Lossless'
                    : preferences.audioQuality === 'high'
                      ? '320 kbps High'
                      : 'Standard'}
              </span>
              {offlineCachedIds.length < streamingTracks.length ? (
                <button
                  type="button"
                  disabled={downloadingIds.length > 0}
                  onClick={() => void cacheAllBuiltInOffline()}
                  className="min-h-[36px] px-3 rounded-xl bg-emerald-600/12 hover:bg-emerald-600/20 text-emerald-700 dark:text-emerald-400 text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  <Download size={13} />
                  <span>{downloadingIds.length > 0 ? 'Caching...' : 'Cache All Offline'}</span>
                </button>
              ) : (
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 size={13} />
                  <span>Offline Ready</span>
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {playlists.slice(0, 3).map((pl) => {
              const firstTrack = tracks.find((t) => pl.trackIds.includes(t.id));
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => onSelectPlaylist(pl.id)}
                  className="group flex items-center gap-3.5 p-3 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800/90 hover:border-zinc-300 dark:hover:border-zinc-700 text-left transition-colors min-h-[76px]"
                >
                  <Artwork
                    src={firstTrack?.coverUrl}
                    alt={pl.name}
                    tone={pl.accentColor}
                    className="w-14 h-14 rounded-xl"
                    iconSize={20}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {pl.name}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {pl.folder} · {pl.trackIds.length} tracks
                    </p>
                  </div>
                  <span className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    <Play size={14} className="fill-white ml-0.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Genre Segmented Tabs + Track Catalog */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {query ? `Results (${filteredTracks.length})` : 'Curated & Library Tracks'}
          </h2>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 overflow-x-auto no-scrollbar max-w-full">
            {GENRES.map((genre) => (
              <button
                key={genre}
                type="button"
                onClick={() => setSelectedGenre(genre)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  selectedGenre === genre
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                {genre}
              </button>
            ))}
          </div>
        </div>

        {filteredTracks.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center space-y-2">
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              No matching audio tracks
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Try a different keyword, clear filters, or scan local audio files from your device.
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {filteredTracks.map((track, i) => (
              <TrackRow
                key={track.id}
                track={track}
                indexLabel={currentTrack?.id === track.id ? undefined : i + 1}
                queueContextIds={queueIds}
                onAddToPlaylist={onAddToPlaylist}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
