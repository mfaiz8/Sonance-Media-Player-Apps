import {Track} from '../types';
import {extractTrackMetadata} from './audioMetadata';
import {getSavedDirectoryHandles, saveDirectoryHandle, saveLocalTracks} from './localDb';

const AUDIO_EXTENSIONS = new Set([
  'mp3',
  'flac',
  'wav',
  'ogg',
  'm4a',
  'aac',
  'opus',
  'webm',
  'aiff',
]);

export function isSupportedAudioFile(filename: string): boolean {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  return AUDIO_EXTENSIONS.has(ext);
}

export function supportsDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

async function collectFilesFromDirectory(
  dirHandle: FileSystemDirectoryHandle,
  prefix = ''
): Promise<{file: File; folderPath: string}[]> {
  const collected: {file: File; folderPath: string}[] = [];
  const entries = (
    dirHandle as unknown as {
      values: () => AsyncIterable<FileSystemHandle>;
    }
  ).values();

  for await (const handle of entries) {
    if (handle.kind === 'file') {
      const fileHandle = handle as FileSystemFileHandle;
      const file = await fileHandle.getFile();
      if (isSupportedAudioFile(file.name) || file.type.startsWith('audio/')) {
        collected.push({file, folderPath: prefix || dirHandle.name});
      }
    } else if (handle.kind === 'directory') {
      const subDir = handle as FileSystemDirectoryHandle;
      const subPath = prefix ? `${prefix}/${subDir.name}` : subDir.name;
      const nested = await collectFilesFromDirectory(subDir, subPath);
      collected.push(...nested);
    }
  }
  return collected;
}

export async function processScannedFiles(
  items: {file: File; folderPath: string}[],
  onProgress?: (done: number, total: number) => void
): Promise<Track[]> {
  const total = items.length;
  if (total === 0) return [];

  const tracks: Track[] = [];
  const batchToSave: {track: Track; file: Blob}[] = [];

  // Process 3 files concurrently to keep memory and CPU low
  const CONCURRENCY = 3;
  for (let i = 0; i < total; i += CONCURRENCY) {
    const slice = items.slice(i, i + CONCURRENCY);
    const resolved = await Promise.all(
      slice.map(async ({file, folderPath}) => {
        const track = await extractTrackMetadata(file, folderPath);
        return {track, file};
      })
    );
    for (const pair of resolved) {
      tracks.push(pair.track);
      batchToSave.push(pair);
    }
    onProgress?.(Math.min(i + CONCURRENCY, total), total);
  }

  await saveLocalTracks(batchToSave);
  return tracks;
}

export async function scanWithDirectoryPicker(
  onProgress?: (done: number, total: number) => void
): Promise<{tracks: Track[]; folderName: string}> {
  const picker = (
    window as unknown as {
      showDirectoryPicker: (opts?: {mode?: 'read'}) => Promise<FileSystemDirectoryHandle>;
    }
  ).showDirectoryPicker;

  const dirHandle = await picker({mode: 'read'});
  await saveDirectoryHandle(dirHandle.name, dirHandle);
  const files = await collectFilesFromDirectory(dirHandle);
  const tracks = await processScannedFiles(files, onProgress);
  return {tracks, folderName: dirHandle.name};
}

export async function autoRescanSavedDirectories(
  onProgress?: (done: number, total: number) => void
): Promise<Track[]> {
  const saved = await getSavedDirectoryHandles();
  if (saved.length === 0) return [];

  const allTracks: Track[] = [];
  for (const item of saved) {
    try {
      const handleWithPerms = item.handle as unknown as {
        queryPermission?: (opts: {mode: 'read'}) => Promise<'granted' | 'denied' | 'prompt'>;
      };
      if (handleWithPerms.queryPermission) {
        const perm = await handleWithPerms.queryPermission({mode: 'read'});
        if (perm !== 'granted') continue;
      }
      const files = await collectFilesFromDirectory(item.handle);
      const tracks = await processScannedFiles(files, onProgress);
      allTracks.push(...tracks);
    } catch {
      // Skip handles whose OS permissions expired
    }
  }
  return allTracks;
}

export async function scanFileList(
  fileList: FileList | File[],
  onProgress?: (done: number, total: number) => void
): Promise<Track[]> {
  const filesArray = Array.from(fileList).filter(
    (f) => isSupportedAudioFile(f.name) || f.type.startsWith('audio/')
  );
  const mapped = filesArray.map((file) => {
    const rel = (file as File & {webkitRelativePath?: string}).webkitRelativePath || '';
    const parts = rel.split('/');
    const folderPath = parts.length > 1 ? parts.slice(0, -1).join('/') : 'Local Files';
    return {file, folderPath};
  });
  return processScannedFiles(mapped, onProgress);
}
