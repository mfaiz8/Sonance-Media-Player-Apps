import {AudioQuality, PlaybackPreferences, Playlist, ShuffleMode, Track} from '../types';
import {
  decryptJson,
  EncryptedEnvelope,
  encryptJson,
  hashSensitiveId,
} from './cryptoStorage';

const DB_NAME = 'sonance_media_db';
const DB_VERSION = 1;

interface StoredLocalTrack {
  id: string;
  track?: Track;
  encryptedTrack?: EncryptedEnvelope | Track;
  file: Blob;
}

interface StoredOfflineAudio {
  key: string;
  trackId: string;
  quality: AudioQuality;
  blob: Blob;
  savedAt: number;
}

interface StoredDirHandle {
  id: string;
  name?: string;
  handle: FileSystemDirectoryHandle;
  lastScannedAt: number;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('local_tracks')) {
        db.createObjectStore('local_tracks', {keyPath: 'id'});
      }
      if (!db.objectStoreNames.contains('offline_audio')) {
        db.createObjectStore('offline_audio', {keyPath: 'key'});
      }
      if (!db.objectStoreNames.contains('dir_handles')) {
        db.createObjectStore('dir_handles', {keyPath: 'id'});
      }
      if (!db.objectStoreNames.contains('app_state')) {
        db.createObjectStore('app_state', {keyPath: 'key'});
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalTracks(entries: {track: Track; file: Blob}[]): Promise<void> {
  const prepared = await Promise.all(
    entries.map(async (item) => ({
      id: item.track.id,
      encryptedTrack: await encryptJson(item.track),
      file: item.file,
    }))
  );
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('local_tracks', 'readwrite');
    const store = tx.objectStore('local_tracks');
    for (const item of prepared) {
      store.put(item satisfies StoredLocalTrack);
    }
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function getAllLocalTrackMetadata(): Promise<Track[]> {
  const db = await openDatabase();
  const items = await new Promise<StoredLocalTrack[]>((resolve, reject) => {
    const tx = db.transaction('local_tracks', 'readonly');
    const store = tx.objectStore('local_tracks');
    const req = store.getAll();
    req.onsuccess = () => {
      db.close();
      resolve((req.result as StoredLocalTrack[]) || []);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });

  const decrypted = await Promise.all(
    items.map((item) => decryptJson<Track>(item.encryptedTrack ?? item.track))
  );
  return decrypted.filter((t): t is Track => Boolean(t));
}

export async function getLocalTrackBlob(trackId: string): Promise<Blob | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('local_tracks', 'readonly');
    const req = tx.objectStore('local_tracks').get(trackId);
    req.onsuccess = () => {
      const item = req.result as StoredLocalTrack | undefined;
      db.close();
      resolve(item ? item.file : null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

export async function removeLocalTrack(trackId: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('local_tracks', 'readwrite');
    tx.objectStore('local_tracks').delete(trackId);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function clearAllLocalTracks(): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('local_tracks', 'readwrite');
    tx.objectStore('local_tracks').clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function saveDirectoryHandle(name: string, handle: FileSystemDirectoryHandle): Promise<void> {
  const opaqueId = await hashSensitiveId(name);
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('dir_handles', 'readwrite');
    tx.objectStore('dir_handles').put({
      id: opaqueId,
      handle,
      lastScannedAt: Date.now(),
    } satisfies StoredDirHandle);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function getSavedDirectoryHandles(): Promise<StoredDirHandle[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('dir_handles', 'readonly');
    const req = tx.objectStore('dir_handles').getAll();
    req.onsuccess = () => {
      db.close();
      resolve((req.result as StoredDirHandle[]) || []);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

export async function saveOfflineAudioBlob(
  trackId: string,
  quality: AudioQuality,
  blob: Blob
): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('offline_audio', 'readwrite');
    tx.objectStore('offline_audio').put({
      key: `${trackId}:${quality}`,
      trackId,
      quality,
      blob,
      savedAt: Date.now(),
    } satisfies StoredOfflineAudio);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function getOfflineAudioBlob(
  trackId: string,
  preferredQuality?: AudioQuality
): Promise<Blob | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('offline_audio', 'readonly');
    const req = tx.objectStore('offline_audio').getAll();
    req.onsuccess = () => {
      const items = (req.result as StoredOfflineAudio[]) || [];
      db.close();
      const exact = preferredQuality
        ? items.find((i) => i.trackId === trackId && i.quality === preferredQuality)
        : undefined;
      const anyMatch = items.find((i) => i.trackId === trackId);
      resolve(exact?.blob ?? anyMatch?.blob ?? null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

export async function getOfflineCachedTrackIds(): Promise<string[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('offline_audio', 'readonly');
    const req = tx.objectStore('offline_audio').getAll();
    req.onsuccess = () => {
      const items = (req.result as StoredOfflineAudio[]) || [];
      db.close();
      resolve(Array.from(new Set(items.map((i) => i.trackId))));
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

export async function removeOfflineAudio(trackId: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('offline_audio', 'readwrite');
    const store = tx.objectStore('offline_audio');
    const req = store.getAllKeys();
    req.onsuccess = () => {
      const keys = (req.result as string[]) || [];
      for (const k of keys) {
        if (k.startsWith(`${trackId}:`)) {
          store.delete(k);
        }
      }
    };
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function clearAllOfflineAudio(): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('offline_audio', 'readwrite');
    tx.objectStore('offline_audio').clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function getOfflineCacheBytes(): Promise<number> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('offline_audio', 'readonly');
    const req = tx.objectStore('offline_audio').getAll();
    req.onsuccess = () => {
      const items = (req.result as StoredOfflineAudio[]) || [];
      db.close();
      const total = items.reduce((sum, item) => sum + (item.blob?.size || 0), 0);
      resolve(total);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

export async function setAppStateValue<T>(key: string, value: T): Promise<void> {
  const encrypted = await encryptJson(value);
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('app_state', 'readwrite');
    tx.objectStore('app_state').put({key, value: encrypted});
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function getAppStateValue<T>(key: string): Promise<T | null> {
  const db = await openDatabase();
  const raw = await new Promise<unknown>((resolve, reject) => {
    const tx = db.transaction('app_state', 'readonly');
    const req = tx.objectStore('app_state').get(key);
    req.onsuccess = () => {
      db.close();
      const row = req.result as {key: string; value: unknown} | undefined;
      resolve(row ? row.value : null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });

  if (!raw) return null;
  return decryptJson<T>(raw);
}

export interface LocalSnapshotState {
  playlists: Playlist[];
  queueTrackIds: string[];
  likedTrackIds: string[];
  currentTrackId: string;
  positionSec: number;
  shuffleMode?: ShuffleMode;
  preferences: PlaybackPreferences;
}
