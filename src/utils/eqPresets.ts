import {EqBands, EqPreset} from '../types';

export interface EqBandSpec {
  index: number;
  frequency: number;
  shortLabel: string;
  label: string;
  type: BiquadFilterType;
}

export const EQ_BAND_SPECS: EqBandSpec[] = [
  {index: 0, frequency: 60, shortLabel: '60', label: '60 Hz', type: 'lowshelf'},
  {index: 1, frequency: 230, shortLabel: '230', label: '230 Hz', type: 'peaking'},
  {index: 2, frequency: 910, shortLabel: '910', label: '910 Hz', type: 'peaking'},
  {index: 3, frequency: 3600, shortLabel: '3.6k', label: '3.6 kHz', type: 'peaking'},
  {index: 4, frequency: 14000, shortLabel: '14k', label: '14 kHz', type: 'highshelf'},
];

export const EQ_PRESET_LIST: {
  id: Exclude<EqPreset, 'custom'>;
  label: string;
  bands: EqBands;
  preamp: number;
}[] = [
  {id: 'flat', label: 'Flat', bands: [0, 0, 0, 0, 0], preamp: 0},
  {id: 'acoustic', label: 'Acoustic', bands: [2.5, 1.5, 1, 2.5, 3], preamp: 0},
  {id: 'bass', label: 'Bass Boost', bands: [6.5, 4, -0.5, 0.5, 1.5], preamp: -1.5},
  {id: 'vocal', label: 'Vocal', bands: [-2.5, 0, 4.5, 3.5, 1.5], preamp: 0},
  {id: 'late-night', label: 'Late Night', bands: [-3.5, 1, 1.5, -1, -4], preamp: 1},
  {id: 'electronic', label: 'Electronic', bands: [5, 2, -1.5, 2.5, 4.5], preamp: -1},
  {id: 'studio', label: 'Studio', bands: [1.5, -0.5, 0.5, 2, 2.5], preamp: 0},
];

export function getEqPresetConfig(preset: EqPreset): {bands: EqBands; preamp: number} {
  const found = EQ_PRESET_LIST.find((p) => p.id === preset);
  if (found) {
    return {bands: [...found.bands] as EqBands, preamp: found.preamp};
  }
  return {bands: [0, 0, 0, 0, 0], preamp: 0};
}
