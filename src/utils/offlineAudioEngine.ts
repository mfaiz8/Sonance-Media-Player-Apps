import {AudioQuality} from '../types';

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
      [130.81, 164.81, 196.0, 246.94, 329.63],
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

function getQualitySpec(quality: AudioQuality): {sampleRate: number; bitsPerSample: number} {
  if (quality === 'standard') {
    return {sampleRate: 22050, bitsPerSample: 16};
  }
  if (quality === 'lossless') {
    return {sampleRate: 48000, bitsPerSample: 16};
  }
  return {sampleRate: 44100, bitsPerSample: 16};
}

function writeAscii(view: DataView, offset: number, text: string) {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

export function canSynthesizeOffline(trackId: string): boolean {
  return Boolean(TRACK_RECIPES[trackId]);
}

export function synthesizeOfflineWavBlob(
  trackId: string,
  quality: AudioQuality = 'high'
): Blob | null {
  const recipe = TRACK_RECIPES[trackId];
  if (!recipe) return null;

  const {sampleRate, bitsPerSample} = getQualitySpec(quality);
  const channels = 2;
  const totalSamples = Math.floor(recipe.durationSec * sampleRate);
  const bytesPerSample = bitsPerSample / 8;
  const dataSize = totalSamples * channels * bytesPerSample;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * bytesPerSample, true);
  view.setUint16(32, channels * bytesPerSample, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  const beatsPerBar = 4;
  const beatDuration = 60 / recipe.bpm;
  const barDuration = beatDuration * beatsPerBar;
  const twoPi = Math.PI * 2;
  const invSampleRate = 1 / sampleRate;
  const chordCount = recipe.chords.length;

  let offset = 44;
  for (let i = 0; i < totalSamples; i++) {
    const t = i * invSampleRate;
    const barIndex = Math.floor(t / barDuration) % chordCount;
    const barTime = t % barDuration;
    const beatIndex = Math.floor(barTime / beatDuration);
    const beatTime = barTime % beatDuration;

    const chord = recipe.chords[barIndex];
    const bassFreq = recipe.bassNotes[barIndex];

    const edgeFadeIn = t < 0.8 ? t / 0.8 : 1;
    const rem = recipe.durationSec - t;
    const edgeFadeOut = rem < 1.2 ? Math.max(0, rem / 1.2) : 1;
    const masterEnv = edgeFadeIn * edgeFadeOut;

    const barAttack = barTime < 0.14 ? barTime / 0.14 : 1;
    const barRem = barDuration - barTime;
    const barRelease = barRem < 0.25 ? Math.max(0, barRem / 0.25) : 1;
    const barEnv = barAttack * barRelease;

    let left = 0;
    let right = 0;

    const bassEnv = Math.exp(-beatTime * 1.4) * 0.45 + 0.55;
    const bass =
      Math.sin(twoPi * bassFreq * t) * 0.26 +
      Math.sin(twoPi * bassFreq * 2 * t) * 0.06;
    const bassScaled = bass * bassEnv * barEnv;
    left += bassScaled;
    right += bassScaled;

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
        const pluckEnv = Math.exp(-beatTime * 3.8);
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

    if (beatIndex % 2 === 1) {
      const bellFreq = chord[(barIndex + beatIndex) % chord.length] * 2;
      const bellEnv = Math.exp(-beatTime * 4.5) * 0.075;
      const bell = Math.sin(twoPi * bellFreq * t);
      left += bell * bellEnv * 0.85;
      right += bell * bellEnv * 1.15;
    }

    const lSample = Math.tanh(left * masterEnv * 0.9);
    const rSample = Math.tanh(right * masterEnv * 0.9);

    const lInt = Math.max(-32767, Math.min(32767, Math.round(lSample * 32767)));
    const rInt = Math.max(-32767, Math.min(32767, Math.round(rSample * 32767)));
    view.setInt16(offset, lInt, true);
    view.setInt16(offset + 2, rInt, true);
    offset += 4;
  }

  return new Blob([arrayBuffer], {type: 'audio/wav'});
}
