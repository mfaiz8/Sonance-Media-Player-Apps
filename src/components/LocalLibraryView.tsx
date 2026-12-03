import React, {useMemo, useRef, useState} from 'react';
import {
  FileAudio,
  FolderOpen,
  HardDrive,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import {usePlayer} from '../context/PlayerContext';
import {formatBytes} from '../utils/formatTime';
import {supportsDirectoryPicker} from '../utils/localScanner';
import {TrackRow} from './TrackRow';

interface LocalLibraryViewProps {
  onAddToPlaylist: (trackId: string) => void;
}

export const LocalLibraryView: React.FC<LocalLibraryViewProps> = ({onAddToPlaylist}) => {
  const {
    localTracks,
    isScanningLocal,
    scanProgress,
    scanLocalDirectory,
    scanLocalFilesFallback,
    rescanSavedFolders,
    clearLocalLibrary,
  } = usePlayer();

  const [formatFilter, setFormatFilter] = useState('All');
  const [dragging, setDragging] = useState(false);

  const filesInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const formats = useMemo(() => {
    const set = new Set(localTracks.map((t) => t.formatLabel));
    return ['All', ...Array.from(set)];
  }, [localTracks]);

  const filtered = useMemo(() => {
    if (formatFilter === 'All') return localTracks;
    return localTracks.filter((t) => t.formatLabel === formatFilter);
  }, [formatFilter, localTracks]);

  const totalBytes = useMemo(
    () => localTracks.reduce((acc, t) => acc + (t.fileSizeBytes || 0), 0),
    [localTracks]
  );

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void scanLocalFilesFallback(e.dataTransfer.files);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-display font-bold text-zinc-900 dark:text-zinc-100">
            Device Media Scanner
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            Automatically index locally stored MP3, FLAC, WAV, AAC, and OGG files with zero RAM bloat.
          </p>
        </div>

        {localTracks.length > 0 && (
          <button
            type="button"
            onClick={() => void clearLocalLibrary()}
            className="min-h-[44px] px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-red-500 flex items-center gap-2 shrink-0"
          >
            <Trash2 size={15} />
            <span>Clear Index</span>
          </button>
        )}
      </div>

      {/* Scanner Dropzone & Triggers */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`rounded-3xl border p-6 transition-colors space-y-4 ${
          dragging
            ? 'border-emerald-500 bg-emerald-500/10'
            : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
        }`}
      >
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <HardDrive size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {localTracks.length > 0
                ? `${localTracks.length} Local Track${localTracks.length === 1 ? '' : 's'} Indexed`
                : 'Scan Your Music Folder'}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {localTracks.length > 0
                ? `${formatBytes(totalBytes) || 'Indexed'} · Audio streams directly from disk on demand`
                : 'Grant folder access once for automatic re-scanning, or drop audio files anywhere here.'}
            </p>
          </div>
        </div>

        {isScanningLocal && scanProgress && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
              <span>Scanning audio metadata...</span>
              <span>
                {scanProgress.done} / {scanProgress.total || '?'}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-[width] duration-150"
                style={{
                  width:
                    scanProgress.total > 0
                      ? `${Math.round((scanProgress.done / scanProgress.total) * 100)}%`
                      : '40%',
                }}
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          {supportsDirectoryPicker() && (
            <button
              type="button"
              disabled={isScanningLocal}
              onClick={() => void scanLocalDirectory()}
              className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <FolderOpen size={17} />
              <span>Scan Device Folder</span>
            </button>
          )}

          <button
            type="button"
            disabled={isScanningLocal}
            onClick={() => folderInputRef.current?.click()}
            className="min-h-[44px] px-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 hover:border-emerald-500 text-zinc-800 dark:text-zinc-200 text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <FolderOpen size={17} />
            <span>Import Folder</span>
          </button>

          <button
            type="button"
            disabled={isScanningLocal}
            onClick={() => filesInputRef.current?.click()}
            className="min-h-[44px] px-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 hover:border-emerald-500 text-zinc-800 dark:text-zinc-200 text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Upload size={17} />
            <span>Select Audio Files</span>
          </button>

          {supportsDirectoryPicker() && (
            <button
              type="button"
              disabled={isScanningLocal}
              onClick={() => void rescanSavedFolders()}
              className="min-h-[44px] px-3.5 rounded-xl text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <RefreshCw size={16} className={isScanningLocal ? 'animate-spin' : ''} />
              <span>Auto-Rescan</span>
            </button>
          )}
        </div>

        <input
          ref={filesInputRef}
          type="file"
          multiple
          accept="audio/*,.flac,.wav,.mp3,.m4a,.aac,.ogg,.opus"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              void scanLocalFilesFallback(e.target.files);
              e.target.value = '';
            }
          }}
        />
        <input
          ref={folderInputRef}
          type="file"
          multiple
          webkitdirectory=""
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              void scanLocalFilesFallback(e.target.files);
              e.target.value = '';
            }
          }}
        />
      </div>

      {/* Format Filter + Scanned Tracks */}
      {localTracks.length > 0 ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              On This Device ({filtered.length})
            </h2>
            {formats.length > 2 && (
              <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900">
                {formats.map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setFormatFilter(fmt)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      formatFilter === fmt
                        ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1">
            {filtered.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                indexLabel={idx + 1}
                queueContextIds={filtered.map((t) => t.id)}
                onAddToPlaylist={onAddToPlaylist}
                showRemoveLocal
              />
            ))}
          </div>
        </section>
      ) : (
        <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-800 p-8 text-center space-y-2">
          <FileAudio size={28} className="mx-auto text-zinc-400" />
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            No local audio files scanned yet
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
            Select your device&apos;s Music or Downloads folder to extract ID3 artwork, BPM, and play 100% offline.
          </p>
        </div>
      )}
    </div>
  );
};
