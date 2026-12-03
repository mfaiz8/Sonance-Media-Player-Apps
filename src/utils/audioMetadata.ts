import {Track} from '../types';
import {hashSensitiveId} from './cryptoStorage';

const SAFE_COVER_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const TONES = ['#10b981', '#0ea5e9', '#d97706', '#6366f1', '#ec4899', '#14b8a6'];

const ID3V1_GENRES: Record<number, string> = {
  0: 'Blues',
  1: 'Classic Rock',
  2: 'Country',
  3: 'Dance',
  4: 'Disco',
  5: 'Funk',
  6: 'Grunge',
  7: 'Hip-Hop',
  8: 'Jazz',
  9: 'Metal',
  10: 'New Age',
  12: 'Other',
  13: 'Pop',
  14: 'R&B',
  15: 'Rap',
  17: 'Rock',
  18: 'Techno',
  20: 'Alternative',
  26: 'Ambient',
  32: 'Classical',
  35: 'House',
  52: 'Electronic',
  80: 'Folk',
  99: 'Acoustic',
  127: 'Synthpop',
};

function normalizeGenreTag(raw: string | undefined, filename: string, folderPath: string): string {
  const trimmed = (raw || '').trim();
  if (trimmed) {
    const id3Num = trimmed.match(/^\(?(\d{1,3})\)?$/);
    if (id3Num) {
      const mapped = ID3V1_GENRES[parseInt(id3Num[1], 10)];
      if (mapped) return mapped;
    }
    return trimmed.replace(/^\(\d+\)\s*/, '').trim() || trimmed;
  }

  const haystack = `${filename} ${folderPath}`.toLowerCase();
  if (/ambient|drone|atmos|pad|sleep/.test(haystack)) return 'Ambient';
  if (/focus|lofi|lo-fi|study|chill/.test(haystack)) return 'Deep Focus';
  if (/acoustic|guitar|folk|unplugged/.test(haystack)) return 'Acoustic';
  if (/minimal|idm/.test(haystack)) return 'Minimal';
  if (/techno|house|synth|electro|edm|dance/.test(haystack)) return 'Electronic';
  if (/jazz|rhodes|blues|soul/.test(haystack)) return 'Jazz';
  if (/classical|piano|cello|violin|orchestra/.test(haystack)) return 'Classical';
  if (/hip[\s_-]?hop|rap|beat|trap/.test(haystack)) return 'Hip-Hop';
  return 'Local Audio';
}

function decodeTextFrame(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  const encoding = bytes[0];
  const payload = bytes.slice(1);
  try {
    if (encoding === 1 || encoding === 2) {
      return new TextDecoder(encoding === 1 ? 'utf-16' : 'utf-16be')
        .decode(payload)
        .replace(/\0/g, '')
        .trim();
    }
    if (encoding === 3) {
      return new TextDecoder('utf-8').decode(payload).replace(/\0/g, '').trim();
    }
    return new TextDecoder('iso-8859-1').decode(payload).replace(/\0/g, '').trim();
  } catch {
    return '';
  }
}

function parseSynchsafeInt(b0: number, b1: number, b2: number, b3: number): number {
  return ((b0 & 0x7f) << 21) | ((b1 & 0x7f) << 14) | ((b2 & 0x7f) << 7) | (b3 & 0x7f);
}

async function parseId3v2(file: Blob): Promise<{
  title?: string;
  artist?: string;
  album?: string;
  genre?: string;
  bpm?: number;
  coverUrl?: string;
}> {
  const result: {
    title?: string;
    artist?: string;
    album?: string;
    genre?: string;
    bpm?: number;
    coverUrl?: string;
  } = {};

  try {
    const headerSlice = new Uint8Array(await file.slice(0, 10).arrayBuffer());
    if (
      headerSlice.length < 10 ||
      headerSlice[0] !== 0x49 ||
      headerSlice[1] !== 0x44 ||
      headerSlice[2] !== 0x33
    ) {
      return result;
    }

    const majorVersion = headerSlice[3];
    const tagSize = parseSynchsafeInt(
      headerSlice[6],
      headerSlice[7],
      headerSlice[8],
      headerSlice[9]
    );
    const readSize = Math.min(tagSize + 10, 512 * 1024);
    const buffer = new Uint8Array(await file.slice(0, readSize).arrayBuffer());

    let offset = 10;
    while (offset + 10 < buffer.length) {
      const frameId = String.fromCharCode(
        buffer[offset],
        buffer[offset + 1],
        buffer[offset + 2],
        buffer[offset + 3]
      );
      if (!/^[A-Z0-9]{4}$/.test(frameId)) break;

      const frameSize =
        majorVersion === 4
          ? parseSynchsafeInt(
              buffer[offset + 4],
              buffer[offset + 5],
              buffer[offset + 6],
              buffer[offset + 7]
            )
          : (buffer[offset + 4] << 24) |
            (buffer[offset + 5] << 16) |
            (buffer[offset + 6] << 8) |
            buffer[offset + 7];

      if (frameSize <= 0 || offset + 10 + frameSize > buffer.length) break;

      const frameData = buffer.slice(offset + 10, offset + 10 + frameSize);
      if (frameId === 'TIT2') result.title = decodeTextFrame(frameData);
      else if (frameId === 'TPE1') result.artist = decodeTextFrame(frameData);
      else if (frameId === 'TALB') result.album = decodeTextFrame(frameData);
      else if (frameId === 'TCON') result.genre = decodeTextFrame(frameData);
      else if (frameId === 'TBPM') {
        const parsed = parseFloat(decodeTextFrame(frameData));
        if (Number.isFinite(parsed) && parsed >= 40 && parsed <= 220) {
          result.bpm = Math.round(parsed);
        }
      } else if (frameId === 'APIC' && frameSize < 300 * 1024) {
        let p = 1;
        while (p < frameData.length && frameData[p] !== 0) p++;
        const rawMime = new TextDecoder('ascii').decode(frameData.slice(1, p)).toLowerCase().trim();
        const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
        p += 2; // skip null + picture type
        const encoding = frameData[0];
        if (encoding === 1 || encoding === 2) {
          while (p + 1 < frameData.length && !(frameData[p] === 0 && frameData[p + 1] === 0)) {
            p += 2;
          }
          p += 2;
        } else {
          while (p < frameData.length && frameData[p] !== 0) p++;
          p += 1;
        }
        if (p < frameData.length && SAFE_COVER_MIMES.has(normalizedMime)) {
          const imgBytes = frameData.slice(p);
          const blob = new Blob([imgBytes], {type: normalizedMime});
          result.coverUrl = await new Promise<string>((res) => {
            const reader = new FileReader();
            reader.onload = () => res(typeof reader.result === 'string' ? reader.result : '');
            reader.onerror = () => res('');
            reader.readAsDataURL(blob);
          });
        }
      }

      offset += 10 + frameSize;
    }
  } catch {
    // Graceful fallback to filename metadata
  }

  return result;
}

async function estimateBpmFromAudioBlob(file: Blob): Promise<number | undefined> {
  if (typeof window === 'undefined') return undefined;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!AudioCtx) return undefined;

  // Analyze at most first 1.5 MB to preserve low memory during directory scans
  const maxSlice = Math.min(file.size, 1_500_000);
  let ctx: AudioContext | null = null;

  try {
    const arrayBuf = await file.slice(0, maxSlice).arrayBuffer();
    ctx = new AudioCtx();
    const audioBuffer = await Promise.race<AudioBuffer | null>([
      ctx.decodeAudioData(arrayBuf).catch(() => null),
      new Promise<null>((res) => window.setTimeout(() => res(null), 1800)),
    ]);
    if (!audioBuffer || audioBuffer.length < audioBuffer.sampleRate * 3) {
      return undefined;
    }

    const channel = audioBuffer.getChannelData(0);
    const sampleRate = audioBuffer.sampleRate;
    const maxSamples = Math.min(channel.length, sampleRate * 24);
    const hopSize = Math.max(256, Math.floor(sampleRate / 43)); // ~43 energy frames/sec
    const frameCount = Math.floor(maxSamples / hopSize);
    if (frameCount < 120) return undefined;

    const flux = new Float32Array(frameCount);
    let prevRms = 0;
    for (let f = 0; f < frameCount; f++) {
      let sum = 0;
      const start = f * hopSize;
      for (let i = 0; i < hopSize; i++) {
        const s = channel[start + i];
        sum += s * s;
      }
      const rms = Math.sqrt(sum / hopSize);
      flux[f] = Math.max(0, rms - prevRms);
      prevRms = rms;
    }

    const fps = sampleRate / hopSize;
    const minLag = Math.max(4, Math.floor((60 / 168) * fps));
    const maxLag = Math.min(frameCount - 1, Math.ceil((60 / 60) * fps));

    let bestLag = 0;
    let bestCorr = -1;
    for (let lag = minLag; lag <= maxLag; lag++) {
      let corr = 0;
      const limit = frameCount - lag;
      for (let i = 0; i < limit; i++) {
        corr += flux[i] * flux[i + lag];
      }
      corr /= Math.max(1, limit);
      if (corr > bestCorr) {
        bestCorr = corr;
        bestLag = lag;
      }
    }

    if (bestLag <= 0 || bestCorr <= 0) return undefined;
    let bpm = (60 * fps) / bestLag;
    while (bpm < 62) bpm *= 2;
    while (bpm > 168) bpm /= 2;
    return Math.round(bpm);
  } catch {
    return undefined;
  } finally {
    if (ctx) {
      void ctx.close().catch(() => {});
    }
  }
}

function probeAudioDuration(file: Blob): Promise<number> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = 'metadata';

    const cleanup = (dur: number) => {
      URL.revokeObjectURL(objectUrl);
      audio.src = '';
      resolve(Number.isFinite(dur) && dur > 0 ? Math.round(dur) : 180);
    };

    const timer = window.setTimeout(() => cleanup(180), 2500);

    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      cleanup(audio.duration);
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      cleanup(180);
    };
    audio.src = objectUrl;
  });
}

function parseFilename(rawName: string): {title: string; artist: string} {
  const withoutExt = rawName.replace(/\.[^/.]+$/, '').trim();
  const cleaned = withoutExt.replace(/^\d+[\s._-]+/, '');
  const parts = cleaned.split(/\s+-\s+/);
  if (parts.length >= 2) {
    return {
      artist: parts[0].trim() || 'Local Artist',
      title: parts.slice(1).join(' - ').trim() || cleaned,
    };
  }
  return {
    artist: 'Device Library',
    title: cleaned || 'Untitled Audio',
  };
}

function getFormatInfo(filename: string): {formatLabel: string; sampleRateLabel: string} {
  const ext = filename.split('.').pop()?.toLowerCase() || 'audio';
  if (ext === 'flac') return {formatLabel: 'FLAC', sampleRateLabel: 'Lossless Local'};
  if (ext === 'wav') return {formatLabel: 'WAV', sampleRateLabel: 'Uncompressed PCM'};
  if (ext === 'm4a' || ext === 'aac') return {formatLabel: 'AAC', sampleRateLabel: '256 kbps Local'};
  if (ext === 'ogg' || ext === 'opus') return {formatLabel: ext.toUpperCase(), sampleRateLabel: 'VBR Local'};
  return {formatLabel: ext.toUpperCase(), sampleRateLabel: '320 kbps Local'};
}

export async function extractTrackMetadata(
  file: File,
  folderPath = 'Device Storage'
): Promise<Track> {
  const [id3, durationSec] = await Promise.all([parseId3v2(file), probeAudioDuration(file)]);
  const detectedBpm = id3.bpm ?? (await estimateBpmFromAudioBlob(file));
  const fallback = parseFilename(file.name);
  const {formatLabel, sampleRateLabel} = getFormatInfo(file.name);
  const resolvedGenre = normalizeGenreTag(id3.genre, file.name, folderPath);

  const hashedId = await hashSensitiveId(
    `${file.name}:${file.size}:${file.lastModified}`,
    20
  );

  const toneIndex =
    Math.abs(file.name.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)) % TONES.length;

  return {
    id: `local-${hashedId}`,
    title: id3.title || fallback.title,
    artist: id3.artist || fallback.artist,
    album: id3.album || folderPath || 'On This Device',
    durationSec,
    source: 'local',
    coverUrl: id3.coverUrl || undefined,
    coverTone: TONES[toneIndex],
    formatLabel,
    sampleRateLabel,
    genre: resolvedGenre,
    bpm: detectedBpm,
    addedAt: file.lastModified || Date.now(),
    fileSizeBytes: file.size,
    folderPath,
  };
}
