import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type AudioQuality = 'standard' | 'high' | 'lossless';

interface TrackRecipe {
  id: string;
  durationSec: number;
  bpm: number;
  chords: number[][];
  bassNotes: number[];
  timbre: 'rhodes' | 'pad' | 'pluck' | 'glass' | 'organ';
}

const TRACK_RECIPES: Record<string, TrackRecipe> = {
  'stream-01': {
    id: 'stream-01',
    durationSec: 36,
    bpm: 72,
    chords: [
      [220.0, 261.63, 329.63, 392.0, 493.88],
      [174.61, 220.0, 261.63, 329.63, 392.0],
      [196.0, 246.94, 293.66, 349.23, 440.0],
      [164.81, 196.0, 246.94, 293.66, 392.0],
    ],
    bassNotes: [110.0, 87.31, 98.0, 82.41],
    timbre: 'pad',
  },
  'stream-02': {
    id: 'stream-02',
    durationSec: 34,
    bpm: 88,
    chords: [
      [196.0, 233.08, 293.66, 349.23, 440.0],
      [155.56, 196.0, 233.08, 293.66, 392.0],
      [174.61, 207.65, 261.63, 311.13, 392.0],
      [146.83, 174.61, 220.0, 261.63, 349.23],
    ],
    bassNotes: [98.0, 77.78, 87.31, 73.42],
    timbre: 'rhodes',
  },
  'stream-03': {
    id: 'stream-03',
    durationSec: 32,
    bpm: 80,
    chords: [
      [261.63, 329.63, 392.0, 493.88, 587.33],
      [220.0, 261.63, 329.63, 392.0, 493.88],
      [174.61, 220.0, 261.63, 329.63, 440.0],
      [196.0, 246.94, 293.66, 392.0, 440.0],
    ],
    bassNotes: [130.81, 110.0, 87.31, 98.0],
    timbre: 'pluck',
  },
  'stream-04': {
    id: 'stream-04',
    durationSec: 38,
    bpm: 96,
    chords: [
      [246.94, 293.66, 369.99, 440.0, 554.37],
      [220.0, 277.18, 329.63, 415.3, 493.88],
      [196.0, 246.94, 293.66, 369.99, 440.0],
      [185.0, 220.0, 277.18, 329.63, 415.3],
    ],
    bassNotes: [123.47, 110.0, 98.0, 92.5],
    timbre: 'glass',
  },
  'stream-05': {
    id: 'stream-05',
    durationSec: 40,
    bpm: 66,
    chords: [
      [174.61, 220.0, 261.63, 329.63, 392.0],
      [164.81, 196.0, 246.94, 293.66, 392.0],
      [146.83, 174.61, 220.0, 261.63, 329.63],
      [130.81, 164.81, 196.0, 246.94, 293.66],
    ],
    bassNotes: [87.31, 82.41, 73.42, 65.41],
    timbre: 'organ',
  },
  'stream-06': {
    id: 'stream-06',
    durationSec: 32,
    bpm: 92,
    chords: [
      [293.66, 349.23, 440.0, 523.25, 659.25],
      [246.94, 293.66, 349.23, 440.0, 523.25],
      [261.63, 329.63, 392.0, 493.88, 587.33],
      [220.0, 261.63, 329.63, 392.0, 493.88],
    ],
    bassNotes: [146.83, 123.47, 130.81, 110.0],
    timbre: 'rhodes',
  },
  'stream-07': {
    id: 'stream-07',
    durationSec: 36,
    bpm: 76,
    chords: [
      [207.65, 261.63, 311.13, 392.0, 466.16],
      [174.61, 207.65, 261.63, 311.13, 392.0],
      [155.56, 196.0, 233.08, 293.66, 349.23],
      [196.0, 233.08, 293.66, 349.23, 440.0],
    ],
    bassNotes: [103.83, 87.31, 77.78, 98.0],
    timbre: 'pad',
  },
  'stream-08': {
    id: 'stream-08',
    durationSec: 34,
    bpm: 84,
    chords: [
      [233.08, 293.66, 349.23, 440.0, 523.25],
      [196.0, 233.08, 293.66, 349.23, 440.0],
      [174.61, 220.0, 261.63, 329.63, 392.0],
      [196.0, 246.94, 293.66, 392.0, 440.0],
    ],
    bassNotes: [116.54, 98.0, 87.31, 98.0],
    timbre: 'pluck',
  },
};

const audioBufferCache = new Map<string, Buffer>();

function getQualitySpec(quality: AudioQuality): {sampleRate: number; bitsPerSample: number} {
  if (quality === 'standard') {
    return {sampleRate: 22050, bitsPerSample: 16};
  }
  if (quality === 'lossless') {
    return {sampleRate: 48000, bitsPerSample: 24};
  }
  return {sampleRate: 44100, bitsPerSample: 16};
}

function synthesizeWav(recipe: TrackRecipe, quality: AudioQuality): Buffer {
  const cacheKey = `${recipe.id}:${quality}`;
  const cached = audioBufferCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const {sampleRate, bitsPerSample} = getQualitySpec(quality);
  const channels = 2;
  const totalSamples = Math.floor(recipe.durationSec * sampleRate);
  const bytesPerSample = bitsPerSample / 8;
  const dataSize = totalSamples * channels * bytesPerSample;
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF WAVE header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(channels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * channels * bytesPerSample, 28);
  buffer.writeUInt16LE(channels * bytesPerSample, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  const beatsPerBar = 4;
  const beatDuration = 60 / recipe.bpm;
  const barDuration = beatDuration * beatsPerBar;
  const twoPi = Math.PI * 2;

  let offset = 44;
  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const barIndex = Math.floor(t / barDuration) % recipe.chords.length;
    const barTime = t % barDuration;
    const beatIndex = Math.floor(barTime / beatDuration);
    const beatTime = barTime % beatDuration;

    const chord = recipe.chords[barIndex];
    const bassFreq = recipe.bassNotes[barIndex];

    // Smooth global fade in/out at track edges
    const edgeFadeIn = Math.min(1, t / 0.8);
    const edgeFadeOut = Math.min(1, (recipe.durationSec - t) / 1.2);
    const masterEnv = edgeFadeIn * edgeFadeOut;

    // Bar envelope
    const barAttack = Math.min(1, barTime / 0.14);
    const barRelease = Math.min(1, (barDuration - barTime) / 0.25);
    const barEnv = barAttack * barRelease;

    let left = 0;
    let right = 0;

    // Warm sub bass
    const bassEnv = Math.exp(-beatTime * 1.4) * 0.45 + 0.55;
    const bass =
      Math.sin(twoPi * bassFreq * t) * 0.26 +
      Math.sin(twoPi * bassFreq * 2 * t) * 0.06;
    left += bass * bassEnv * barEnv;
    right += bass * bassEnv * barEnv;

    // Chord voices with gentle stereo spread and timbre shaping
    for (let v = 0; v < chord.length; v++) {
      const freq = chord[v];
      const pan = (v / (chord.length - 1)) * 0.7 - 0.35;
      const detune = 1 + (v % 2 === 0 ? 0.0018 : -0.0018);

      let voice = 0;
      if (recipe.timbre === 'rhodes') {
        const keyDecay = Math.exp(-barTime * 0.9);
        voice =
          Math.sin(twoPi * freq * t) * 0.65 * keyDecay +
          Math.sin(twoPi * freq * 2 * t) * 0.18 * Math.exp(-barTime * 2.4) +
          Math.sin(twoPi * freq * 3 * t) * 0.05 * Math.exp(-barTime * 4.5);
      } else if (recipe.timbre === 'pluck') {
        const noteStep = beatTime;
        const pluckEnv = Math.exp(-noteStep * 3.8);
        const arpeggioActive = v === beatIndex % chord.length ? 1.0 : 0.35;
        voice =
          (Math.sin(twoPi * freq * t) * 0.7 +
            Math.sin(twoPi * freq * 2 * t) * 0.22 * pluckEnv) *
          (0.35 + 0.65 * pluckEnv) *
          arpeggioActive;
      } else if (recipe.timbre === 'glass') {
        const shimmer = 0.7 + 0.3 * Math.sin(twoPi * 0.35 * t + v);
        voice =
          (Math.sin(twoPi * freq * t) * 0.6 +
            Math.sin(twoPi * freq * 2.003 * t) * 0.22 +
            Math.sin(twoPi * freq * 3 * t) * 0.08) *
          shimmer;
      } else if (recipe.timbre === 'organ') {
        voice =
          Math.sin(twoPi * freq * t) * 0.5 +
          Math.sin(twoPi * freq * 0.5 * t) * 0.22 +
          Math.sin(twoPi * freq * 2 * t) * 0.16 +
          Math.sin(twoPi * freq * 4 * t) * 0.04;
      } else {
        // Warm pad
        const swell = Math.sin((barTime / barDuration) * Math.PI);
        voice =
          (Math.sin(twoPi * freq * t) * 0.55 +
            Math.sin(twoPi * freq * detune * t) * 0.35 +
            Math.sin(twoPi * freq * 2 * t) * 0.09) *
          (0.45 + 0.55 * swell);
      }

      const amp = 0.12 * barEnv;
      left += voice * amp * (1 - pan);
      right += voice * amp * (1 + pan);
    }

    // Subtle arpeggiated top bell on beats 1 and 3
    if (beatIndex % 2 === 1) {
      const bellFreq = chord[(barIndex + beatIndex) % chord.length] * 2;
      const bellEnv = Math.exp(-beatTime * 4.5) * 0.075;
      const bell = Math.sin(twoPi * bellFreq * t);
      left += bell * bellEnv * 0.85;
      right += bell * bellEnv * 1.15;
    }

    // Soft-clip saturation to keep peaks clean
    const lSample = Math.tanh(left * masterEnv * 0.9);
    const rSample = Math.tanh(right * masterEnv * 0.9);

    if (bitsPerSample === 24) {
      const lInt = Math.max(-8388607, Math.min(8388607, Math.round(lSample * 8388607)));
      const rInt = Math.max(-8388607, Math.min(8388607, Math.round(rSample * 8388607)));
      buffer.writeIntLE(lInt, offset, 3);
      buffer.writeIntLE(rInt, offset + 3, 3);
      offset += 6;
    } else {
      const lInt = Math.max(-32767, Math.min(32767, Math.round(lSample * 32767)));
      const rInt = Math.max(-32767, Math.min(32767, Math.round(rSample * 32767)));
      buffer.writeInt16LE(lInt, offset);
      buffer.writeInt16LE(rInt, offset + 2);
      offset += 4;
    }
  }

  // Keep cache bounded to 3 buffers for low server memory footprint
  if (audioBufferCache.size >= 3) {
    const oldestKey = audioBufferCache.keys().next().value;
    if (oldestKey) {
      audioBufferCache.delete(oldestKey);
    }
  }
  audioBufferCache.set(cacheKey, buffer);
  return buffer;
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const PORT = 3000;

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=()');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ok: true});
  });

  app.get('/api/stream/:trackId', (req, res) => {
    const {trackId} = req.params;
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(trackId)) {
      res.status(400).json({error: 'Invalid track identifier'});
      return;
    }
    const rawQuality = String(req.query.quality || 'high');
    const quality: AudioQuality =
      rawQuality === 'standard' || rawQuality === 'lossless' ? rawQuality : 'high';

    const recipe = Object.prototype.hasOwnProperty.call(TRACK_RECIPES, trackId)
      ? TRACK_RECIPES[trackId]
      : undefined;
    if (!recipe) {
      res.status(404).json({error: 'Track stream not found'});
      return;
    }

    const audioBuffer = synthesizeWav(recipe, quality);
    const totalLength = audioBuffer.length;
    const rangeHeader = req.headers.range;

    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=86400');

    if (rangeHeader) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader.trim());
      if (!match) {
        res.status(416).setHeader('Content-Range', `bytes */${totalLength}`).end();
        return;
      }
      const start = Number(match[1]);
      const end = match[2] ? Number(match[2]) : totalLength - 1;

      if (
        !Number.isSafeInteger(start) ||
        !Number.isSafeInteger(end) ||
        start < 0 ||
        start >= totalLength ||
        end >= totalLength ||
        start > end
      ) {
        res.status(416).setHeader('Content-Range', `bytes */${totalLength}`).end();
        return;
      }

      const chunkSize = end - start + 1;
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${totalLength}`);
      res.setHeader('Content-Length', String(chunkSize));
      res.end(audioBuffer.subarray(start, end + 1));
      return;
    }

    res.setHeader('Content-Length', String(totalLength));
    res.end(audioBuffer);
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: {server: httpServer},
        hmr: process.env.DISABLE_HMR === 'true' ? false : {server: httpServer},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Sonance server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
