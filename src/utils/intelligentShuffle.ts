import {Track} from '../types';

type GenreFamily =
  | 'ambient'
  | 'focus'
  | 'minimal'
  | 'electronic'
  | 'acoustic'
  | 'jazz'
  | 'classical'
  | 'hiphop'
  | 'rock'
  | 'pop'
  | 'other';

const GENRE_KEYWORDS: [GenreFamily, string[]][] = [
  ['ambient', ['ambient', 'drone', 'soundscape', 'atmospheric', 'chillout', 'new age']],
  ['focus', ['deep focus', 'focus', 'study', 'meditation', 'sleep', 'lofi', 'lo-fi', 'downtempo']],
  ['minimal', ['minimal', 'microhouse', 'dub techno', 'idm', 'experimental']],
  ['electronic', ['electronic', 'synth', 'techno', 'house', 'electro', 'trance', 'edm', 'dance', 'disco', 'drum']],
  ['acoustic', ['acoustic', 'folk', 'singer', 'unplugged', 'guitar', 'indie', 'americana']],
  ['jazz', ['jazz', 'blues', 'soul', 'funk', 'r&b', 'rnb', 'rhodes', 'bossa']],
  ['classical', ['classical', 'piano', 'orchestral', 'cello', 'violin', 'chamber', 'soundtrack']],
  ['hiphop', ['hip hop', 'hip-hop', 'rap', 'trap', 'boom bap', 'beats']],
  ['rock', ['rock', 'alt', 'metal', 'punk', 'grunge']],
  ['pop', ['pop', 'synthpop', 'dream pop', 'electropop']],
];

const GENRE_AFFINITY: Record<GenreFamily, Partial<Record<GenreFamily, number>>> = {
  ambient: {ambient: 0.96, focus: 0.9, minimal: 0.74, classical: 0.68, acoustic: 0.56, electronic: 0.52},
  focus: {focus: 0.96, ambient: 0.9, minimal: 0.72, acoustic: 0.62, jazz: 0.6, classical: 0.64, electronic: 0.48},
  minimal: {minimal: 0.96, electronic: 0.86, ambient: 0.74, focus: 0.72, pop: 0.52},
  electronic: {electronic: 0.95, minimal: 0.86, pop: 0.68, hiphop: 0.62, ambient: 0.52, focus: 0.48},
  acoustic: {acoustic: 0.95, classical: 0.76, jazz: 0.74, focus: 0.62, ambient: 0.56, rock: 0.58, pop: 0.56},
  jazz: {jazz: 0.95, acoustic: 0.74, focus: 0.64, hiphop: 0.62, classical: 0.58, electronic: 0.5},
  classical: {classical: 0.95, acoustic: 0.76, ambient: 0.68, focus: 0.64, jazz: 0.58},
  hiphop: {hiphop: 0.95, jazz: 0.62, electronic: 0.62, pop: 0.6, focus: 0.55},
  rock: {rock: 0.95, acoustic: 0.58, pop: 0.62, electronic: 0.44},
  pop: {pop: 0.95, electronic: 0.68, hiphop: 0.6, rock: 0.62, acoustic: 0.56},
  other: {other: 0.65},
};

const DEFAULT_GENRE_BPM: Record<GenreFamily, number> = {
  ambient: 74,
  focus: 70,
  minimal: 102,
  electronic: 112,
  acoustic: 82,
  jazz: 90,
  classical: 76,
  hiphop: 92,
  rock: 116,
  pop: 108,
  other: 88,
};

export function normalizeGenreFamily(rawGenre: string): GenreFamily {
  const lower = (rawGenre || '').toLowerCase().trim();
  for (const [family, keywords] of GENRE_KEYWORDS) {
    if (keywords.some((kw) => lower.includes(kw))) {
      return family;
    }
  }
  return 'other';
}

export function resolveTrackBpm(track: Track): number {
  if (typeof track.bpm === 'number' && Number.isFinite(track.bpm) && track.bpm >= 40 && track.bpm <= 220) {
    return Math.round(track.bpm);
  }
  const family = normalizeGenreFamily(track.genre);
  const base = DEFAULT_GENRE_BPM[family];
  // Deterministic subtle offset (-6..+6) based on track id so unanalyzed local tracks vary realistically
  let hash = 0;
  for (let i = 0; i < track.id.length; i++) {
    hash = (hash * 31 + track.id.charCodeAt(i)) | 0;
  }
  return base + (Math.abs(hash) % 13) - 6;
}

export function scoreGenreAffinity(
  genreA: string,
  genreB: string
): {affinity: number; matchType: 'Exact' | 'Related' | 'Bridge'} {
  const normA = (genreA || '').trim().toLowerCase();
  const normB = (genreB || '').trim().toLowerCase();
  if (normA && normB && normA === normB) {
    return {affinity: 1.0, matchType: 'Exact'};
  }
  const famA = normalizeGenreFamily(genreA);
  const famB = normalizeGenreFamily(genreB);
  if (famA === famB && famA !== 'other') {
    return {affinity: 0.94, matchType: 'Exact'};
  }
  const direct = GENRE_AFFINITY[famA]?.[famB] ?? GENRE_AFFINITY[famB]?.[famA] ?? 0.36;
  return {
    affinity: direct,
    matchType: direct >= 0.65 ? 'Related' : 'Bridge',
  };
}

export interface TransitionScore {
  score: number;
  fromBpm: number;
  toBpm: number;
  bpmDelta: number;
  harmonicMatch: boolean;
  genreMatch: 'Exact' | 'Related' | 'Bridge';
  reason: string;
}

export function scoreTrackTransition(
  fromTrack: Track,
  toTrack: Track,
  recentTracks: Track[] = []
): TransitionScore {
  const fromBpm = resolveTrackBpm(fromTrack);
  const toBpm = resolveTrackBpm(toTrack);
  const bpmDelta = Math.abs(fromBpm - toBpm);
  const halfDoubleDelta = Math.min(
    Math.abs(fromBpm - toBpm * 2),
    Math.abs(fromBpm * 2 - toBpm)
  );
  const harmonicMatch = bpmDelta > 18 && halfDoubleDelta <= 6;

  // Smooth tempo curve: near-identical BPM gets 1.0, harmonic half/double-time gets 0.78
  const rawBpmScore = Math.exp(-Math.pow(bpmDelta / 16, 2));
  const bpmScore = harmonicMatch ? Math.max(rawBpmScore, 0.78) : rawBpmScore;

  const {affinity, matchType} = scoreGenreAffinity(fromTrack.genre, toTrack.genre);

  // Subtle anti-clumping variety adjustment
  let varietyAdjust = 0;
  if (toTrack.artist.toLowerCase() === fromTrack.artist.toLowerCase()) {
    varietyAdjust -= 0.14;
  }
  if (recentTracks.slice(0, 2).some((t) => t.artist.toLowerCase() === toTrack.artist.toLowerCase())) {
    varietyAdjust -= 0.06;
  }

  const combined = bpmScore * 0.54 + affinity * 0.42 + 0.04 + varietyAdjust;
  const score = Math.max(10, Math.min(99, Math.round(combined * 100)));

  const deltaLabel =
    bpmDelta === 0
      ? 'Tempo lock'
      : harmonicMatch
        ? 'Half/double-time bridge'
        : `${fromBpm} → ${toBpm} BPM`;
  const genreLabel =
    matchType === 'Exact'
      ? toTrack.genre
      : matchType === 'Related'
        ? `${fromTrack.genre} → ${toTrack.genre}`
        : `Cross-genre blend`;

  return {
    score,
    fromBpm,
    toBpm,
    bpmDelta,
    harmonicMatch,
    genreMatch: matchType,
    reason: `${deltaLabel} · ${genreLabel}`,
  };
}

export function buildIntelligentQueue(
  anchorTrackId: string | null,
  candidateIds: string[],
  trackMap: Map<string, Track>
): string[] {
  const uniqueIds = Array.from(new Set(candidateIds)).filter((id) => trackMap.has(id));
  if (uniqueIds.length <= 1) return uniqueIds;

  const pool = new Set(uniqueIds);
  const ordered: string[] = [];

  let currentId = anchorTrackId && pool.has(anchorTrackId) ? anchorTrackId : null;
  if (!currentId) {
    const starter = pickIntelligentStarter(
      uniqueIds.map((id) => trackMap.get(id)!).filter(Boolean)
    );
    currentId = starter?.id ?? uniqueIds[0];
  }

  ordered.push(currentId);
  pool.delete(currentId);

  const recent: Track[] = [trackMap.get(currentId)!];

  while (pool.size > 0) {
    const fromTrack = trackMap.get(ordered[ordered.length - 1])!;
    const scored = Array.from(pool).map((id) => {
      const candidate = trackMap.get(id)!;
      const base = scoreTrackTransition(fromTrack, candidate, recent).score;

      // 1-step lookahead so we don't strand an outlier track at the end
      let lookaheadBonus = 0;
      if (pool.size > 1) {
        let bestNext = 0;
        for (const nextId of pool) {
          if (nextId === id) continue;
          const nextTrack = trackMap.get(nextId)!;
          const s = scoreTrackTransition(candidate, nextTrack, [candidate, fromTrack]).score;
          if (s > bestNext) bestNext = s;
        }
        lookaheadBonus = bestNext * 0.18;
      }

      return {id, total: base + lookaheadBonus};
    });

    scored.sort((a, b) => b.total - a.total);

    // Controlled natural variation among near-tied cohesive candidates
    const top = scored[0];
    const closeContenders = scored.filter((c) => top.total - c.total <= 4.5).slice(0, 2);
    const chosen =
      closeContenders.length > 1 && Math.random() < 0.28
        ? closeContenders[1]
        : top;

    ordered.push(chosen.id);
    pool.delete(chosen.id);
    const chosenTrack = trackMap.get(chosen.id);
    if (chosenTrack) {
      recent.unshift(chosenTrack);
      if (recent.length > 3) recent.pop();
    }
  }

  return ordered;
}

export function pickIntelligentStarter(tracks: Track[]): Track | null {
  if (tracks.length === 0) return null;
  if (tracks.length === 1) return tracks[0];

  const ranked = tracks
    .map((candidate) => {
      let sum = 0;
      for (const other of tracks) {
        if (other.id === candidate.id) continue;
        sum += scoreTrackTransition(candidate, other).score;
      }
      return {track: candidate, avg: sum / (tracks.length - 1)};
    })
    .sort((a, b) => b.avg - a.avg);

  const topSlice = ranked.slice(0, Math.min(3, ranked.length));
  return topSlice[Math.floor(Math.random() * topSlice.length)].track;
}

export function shuffleArrayRandom<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
