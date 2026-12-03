import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  ListMusic,
  Play,
  RefreshCw,
  Shuffle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {usePlayer} from '../context/PlayerContext';
import {ShuffleMode} from '../types';
import {formatTime} from '../utils/formatTime';
import {resolveTrackBpm, scoreTrackTransition} from '../utils/intelligentShuffle';
import {Artwork} from './Artwork';

const SHUFFLE_MODES: {id: ShuffleMode; label: string}[] = [
  {id: 'off', label: 'Off'},
  {id: 'intelligent', label: 'Intelligent'},
  {id: 'random', label: 'Random'},
];

export const QueueDrawer: React.FC = () => {
  const {
    tracks,
    queueTrackIds,
    historyTrackIds,
    currentTrack,
    shuffleMode,
    setShuffleMode,
    resequenceIntelligentQueue,
    queueOpen,
    setQueueOpen,
    playTrack,
    removeFromQueue,
    moveQueueItem,
    clearQueue,
  } = usePlayer();

  if (!queueOpen) return null;

  const trackMap = new Map(tracks.map((t) => [t.id, t]));
  const currentIdx = currentTrack ? queueTrackIds.indexOf(currentTrack.id) : -1;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-sm">
      <div
        className="flex-1"
        onClick={() => setQueueOpen(false)}
        aria-hidden="true"
      />
      <aside className="w-full sm:max-w-md h-full bg-white dark:bg-zinc-950 border-l border-zinc-200 dark:border-zinc-800 flex flex-col shadow-2xl">
        <header className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ListMusic size={20} className="text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Playback Queue
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            {queueTrackIds.length > 1 && (
              <button
                type="button"
                onClick={clearQueue}
                className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
              >
                Clear Up Next
              </button>
            )}
            <button
              type="button"
              onClick={() => setQueueOpen(false)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              aria-label="Close queue"
            >
              <X size={20} />
            </button>
          </div>
        </header>

        {/* Shuffle & Transition Mode Strip */}
        <div className="px-5 py-3 border-b border-zinc-200 dark:border-zinc-800/80 bg-zinc-50/80 dark:bg-zinc-900/50 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300">
              {shuffleMode === 'intelligent' ? (
                <Sparkles size={14} className="text-emerald-500" />
              ) : (
                <Shuffle size={14} className="text-zinc-400" />
              )}
              <span>Shuffle Mode</span>
            </div>

            {shuffleMode === 'intelligent' && queueTrackIds.length > 2 && (
              <button
                type="button"
                onClick={resequenceIntelligentQueue}
                className="min-h-[32px] px-2.5 rounded-lg text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw size={12} />
                <span>Resequence</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-zinc-200/70 dark:bg-zinc-900">
            {SHUFFLE_MODES.map((mode) => {
              const active = shuffleMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setShuffleMode(mode.id)}
                  className={`min-h-[36px] px-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-1.5 ${
                    active
                      ? mode.id === 'intelligent'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {mode.id === 'intelligent' && <Sparkles size={12} />}
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>

          {shuffleMode === 'intelligent' && (
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Ordered by genre affinity and BPM continuity for natural transitions.
            </p>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {currentTrack && (
            <section className="space-y-2">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 px-1">
                Now Playing
              </p>
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
                <Artwork
                  src={currentTrack.coverUrl}
                  alt={currentTrack.title}
                  tone={currentTrack.coverTone}
                  className="w-12 h-12 rounded-xl"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300 truncate">
                    {currentTrack.title}
                  </p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 truncate tabular-nums">
                    {currentTrack.artist} · {currentTrack.genre} · {resolveTrackBpm(currentTrack)} BPM ·{' '}
                    {formatTime(currentTrack.durationSec)}
                  </p>
                </div>
              </div>
            </section>
          )}

          <section className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Queue Order ({queueTrackIds.length})
              </p>
            </div>

            {queueTrackIds.length === 0 ? (
              <p className="text-sm text-zinc-500 dark:text-zinc-400 px-1 py-6 text-center">
                Your queue is empty. Tap any track to start listening.
              </p>
            ) : (
              <div className="space-y-1">
                {queueTrackIds.map((id, idx) => {
                  const track = trackMap.get(id);
                  if (!track) return null;
                  const isActive = idx === currentIdx;
                  const prevTrack = idx > 0 ? trackMap.get(queueTrackIds[idx - 1]) : undefined;
                  const transition =
                    shuffleMode === 'intelligent' && prevTrack && idx > currentIdx
                      ? scoreTrackTransition(prevTrack, track)
                      : null;

                  return (
                    <div key={`${id}-${idx}`} className="space-y-0.5">
                      {transition && (
                        <div className="px-3 pt-1 flex items-center justify-between text-[11px] text-emerald-600 dark:text-emerald-400/90 tabular-nums">
                          <span className="truncate">{transition.reason}</span>
                          <span className="font-mono shrink-0 ml-2">{transition.score}% flow</span>
                        </div>
                      )}
                      <div
                        className={`flex items-center gap-2.5 p-2 rounded-xl transition-colors ${
                          isActive
                            ? 'bg-zinc-100 dark:bg-zinc-900'
                            : 'hover:bg-zinc-100/70 dark:hover:bg-zinc-900/60'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => void playTrack(track.id)}
                          className="flex items-center gap-3 flex-1 min-w-0 text-left min-h-[44px]"
                        >
                          <Artwork
                            src={track.coverUrl}
                            alt={track.title}
                            tone={track.coverTone}
                            className="w-10 h-10 rounded-lg"
                            iconSize={16}
                          />
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-sm font-medium truncate ${
                                isActive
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
                            onClick={() => moveQueueItem(idx, idx - 1)}
                            className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 disabled:opacity-25"
                            aria-label={`Move ${track.title} up`}
                          >
                            <ArrowUp size={15} />
                          </button>
                          <button
                            type="button"
                            disabled={idx === queueTrackIds.length - 1}
                            onClick={() => moveQueueItem(idx, idx + 1)}
                            className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 disabled:opacity-25"
                            aria-label={`Move ${track.title} down`}
                          >
                            <ArrowDown size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFromQueue(idx)}
                            className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-red-500"
                            aria-label={`Remove ${track.title} from queue`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {historyTrackIds.length > 0 && (
            <section className="space-y-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 px-1">
                Recently Played
              </p>
              <div className="space-y-1">
                {historyTrackIds.slice(0, 6).map((id, idx) => {
                  const track = trackMap.get(id);
                  if (!track) return null;
                  return (
                    <button
                      key={`hist-${id}-${idx}`}
                      type="button"
                      onClick={() => void playTrack(track.id)}
                      className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-900 text-left min-h-[44px]"
                    >
                      <Play size={14} className="text-zinc-400 shrink-0" />
                      <span className="text-sm text-zinc-700 dark:text-zinc-300 truncate flex-1">
                        {track.title}
                      </span>
                      <span className="text-xs text-zinc-400 truncate max-w-[110px]">
                        {track.artist}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </aside>
    </div>
  );
};
