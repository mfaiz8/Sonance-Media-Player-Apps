# Sonance — Code & Architecture Manual

This manual documents the technical architecture, directory layout, audio/DSP pipeline, offline storage encryption, Intelligent Shuffle algorithm, and security boundaries of **Sonance**.

---

## 1. Technology Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide Icons, Motion (`motion/react`)
- **Build & PWA**: Vite 8 + `vite-plugin-pwa` (Workbox `generateSW`, `autoUpdate`, offline precache + runtime caching)
- **Audio Engine**: HTML5 `<audio>` + Web Audio API (`AudioContext`, `GainNode`, 5x `BiquadFilterNode`, `DynamicsCompressorNode`, `AnalyserNode`) + Media Session API
- **Offline Storage & Crypto**: IndexedDB (`sonance_media_db`, `sonance_keystore`) + Web Crypto API (`AES-GCM` 256-bit non-extractable keys, `SHA-256`)
- **Backend Server**: Express (`server.ts`) serving `/api/health`, range-capable `/api/stream/:trackId` fallback synthesis, and Vite middleware / static `dist/`
- **Optional Cloud Sync**: Firebase Authentication (Google Sign-In) + Cloud Firestore with multi-tab `persistentLocalCache`

---

## 2. Project Directory Structure

```text
├── .env.example                        # Safe environment variable placeholders
├── .gitignore                          # Excludes .env*, firebase-applet-config.json, dist/, dev-dist/
├── firebase-applet-config.example.json # Sanitized template for local Firebase web config
├── firestore.rules                     # Strict owner-only Firestore security rules
├── security_spec.md                    # Data invariants and negative payload test cases
├── server.ts                           # Express HTTP + Vite dev middleware + /api/stream/:trackId
├── vite.config.ts                      # Vite + PWA manifest + Workbox caching rules
├── index.html                          # Entry HTML with PWA meta tags and font links
├── public/                             # PWA SVG/PNG/maskable/Apple touch icons
└── src/
    ├── App.tsx                         # Main responsive shell (rails, mobile nav, mini-player, modals)
    ├── main.tsx                        # React mount + service worker registration (registerSW)
    ├── index.css                       # Tailwind v4 theme variables & range slider styling
    ├── types.ts                        # Shared domain TypeScript types & unions
    ├── firebase.ts                     # Optional Firebase bootstrap & PII-scrubbed error handler
    ├── data/
    │   └── catalog.ts                  # Built-in 8-track catalog & default playlists
    ├── context/
    │   └── PlayerContext.tsx           # Global playback, Web Audio EQ, queue, scanner, sync & timer state
    ├── hooks/
    │   ├── usePWAInstall.ts            # beforeinstallprompt + iOS/standalone detection
    │   └── useVoiceSearch.ts           # Web Speech API continuous/single utterance hook
    ├── components/
    │   ├── Artwork.tsx                 # Sanitized cover image / procedural disc fallback
    │   ├── DiscoverView.tsx            # Catalog search, voice input, offline cache banner, playlists
    │   ├── EqualizerModal.tsx          # EqualizerControls + modal sheet with live SVG EQ curve
    │   ├── ErrorBoundary.tsx           # Top-level React error boundary
    │   ├── LocalLibraryView.tsx        # Directory/file scanner UI, dropzone, format filter
    │   ├── LockScreenWidget.tsx        # Desktop lock-screen card & mobile full-screen lock overlay
    │   ├── NowPlayingSheet.tsx         # Expanded player sheet with progress scrubber & controls
    │   ├── PlaylistDetailView.tsx      # Playlist header, sorting, reordering, offline cache, delete
    │   ├── PlaylistPickerModal.tsx     # Modal for assigning any track to a playlist
    │   ├── PlaylistsView.tsx           # Playlist folder grouping, creation, pinning, ordering
    │   ├── PWAInstallButton.tsx        # Adaptive install CTA + iOS Share sheet guide
    │   ├── QueueDrawer.tsx             # Active queue drawer with transition match scores
    │   ├── SettingsView.tsx            # Offline storage, cloud sync, EQ, shuffle, theme, sleep/lock links
    │   ├── SleepTimerModal.tsx         # Countdown & end-of-track sleep timer modal
    │   └── TrackRow.tsx                # Reusable track row with play, queue, like, offline, BPM badge
    └── utils/
        ├── audioMetadata.ts            # ID3v2 parser, safe APIC MIME filter, onset-flux BPM estimator
        ├── cryptoStorage.ts            # Non-extractable AES-256-GCM keystore, SHA-256 hashing, URL sanitizer
        ├── eqPresets.ts                # 5-band EQ filter specs & 7 factory presets
        ├── formatTime.ts               # mm:ss duration and human byte formatting
        ├── haptics.ts                  # navigator.vibrate wrapper honoring user preference
        ├── intelligentShuffle.ts       # Genre affinity, BPM/harmonic scoring & 1-step lookahead queue builder
        ├── localDb.ts                  # Encrypted IndexedDB persistence for tracks, blobs, handles, state
        ├── localScanner.ts             # File System Access API recursive scanner & fallback FileList importer
        └── offlineAudioEngine.ts       # Client-side deterministic stereo WAV synthesis engine
```

---

## 3. Global State & Web Audio DSP Pipeline (`PlayerContext.tsx`)

`PlayerProvider` coordinates playback, persistence, and UI modals cleanly without storing heavy audio blobs in React state:

1. **Lazy Object-URL Lifecycle**:
   - `activeObjectUrlRef` holds at most **one** active `blob:` URL for the currently loaded `<audio>` element.
   - Switching tracks revokes the previous URL immediately (`URL.revokeObjectURL`) to maintain minimal background memory usage.
2. **Audio Source Resolution (`loadAudioForTrack`)**:
   - **Local Track (`local-*`)**: Fetches the `Blob` on demand from IndexedDB (`getLocalTrackBlob`).
   - **Built-In Catalog (`stream-*`)**: Checks IndexedDB `offline_audio` first (`getOfflineAudioBlob`). If uncached and `offlineMode || !isOnline`, calls `synthesizeOfflineWavBlob()` synchronously in memory, begins playback immediately, and persists the synthesized WAV to IndexedDB asynchronously. Only fetches `/api/stream/:trackId` when online and `offlineMode === false`.
3. **5-Band Equalizer DSP Graph (`initAudioGraph`)**:
   ```text
   HTMLAudioElement
     └─► MediaElementAudioSourceNode
           └─► GainNode (preamp: -6..+6 dB when EQ enabled, 0 dB when bypassed)
                 └─► BiquadFilterNode[0] (60 Hz, lowshelf)
                       └─► BiquadFilterNode[1] (230 Hz, peaking, Q=1.2)
                             └─► BiquadFilterNode[2] (910 Hz, peaking, Q=1.2)
                                   └─► BiquadFilterNode[3] (3.6 kHz, peaking, Q=1.2)
                                         └─► BiquadFilterNode[4] (14 kHz, highshelf)
                                               └─► DynamicsCompressorNode (optional soft limiter)
                                                     └─► AnalyserNode (fftSize=64)
                                                           └─► AudioContext.destination
   ```
   Bypassing EQ sets filter gains to `0 dB` and preamp gain to `1.0` cleanly without tearing down or glitching active audio nodes.

---

## 4. Offline Audio Synthesis & PWA Caching

- **`src/utils/offlineAudioEngine.ts`**: Mirrors the 8 `TRACK_RECIPES` (`stream-01` through `stream-08`) with stereo PCM synthesis (`22.05 kHz / 16-bit`, `44.1 kHz / 16-bit`, or `48 kHz / 24-bit`) across 5 timbres (`pad`, `rhodes`, `pluck`, `glass`, `organ`) and soft-clip `Math.tanh` saturation.
- **`vite.config.ts`**: Configures `VitePWA` with:
  - `navigateFallback: '/index.html'` (excluding `/api/`)
  - `cleanupOutdatedCaches: true`, `clientsClaim: true`, `skipWaiting: true`
  - `CacheFirst` runtime caching for `/src/assets/images/*`, `/api/stream/*`, and Google Fonts.
- **`server.ts`**: Provides HTTP Range-capable (`206 Partial Content`) fallback streaming at `/api/stream/:trackId` with bounded 3-buffer LRU caching, strict `^[a-zA-Z0-9_-]{1,64}$` param validation, and security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`).

---

## 5. Local Media Scanning & BPM Detection

- **`src/utils/localScanner.ts`**:
  - Supports both `window.showDirectoryPicker({ mode: 'read' })` (persisting directory handles in IndexedDB for one-tap `Auto-Rescan`) and `<input webkitdirectory>` / multi-file drag-and-drop.
  - Processes files with bounded concurrency (`CONCURRENCY = 3`) to avoid memory spikes on large folders.
- **`src/utils/audioMetadata.ts`**:
  - Reads only the ID3v2 header slice (`<= 512 KB`) to decode `TIT2`, `TPE1`, `TALB`, `TCON`, `TBPM`, and `APIC` cover frames (`< 300 KB`).
  - Filters embedded `APIC` MIME types strictly against `image/jpeg`, `image/png`, `image/webp`, and `image/gif`.
  - Runs an onset energy-flux autocorrelation estimator (`estimateBpmFromAudioBlob`) on at most the first `1.5 MB` / `24 s` of audio when `TBPM` is absent.

---

## 6. Intelligent Shuffle Algorithm (`src/utils/intelligentShuffle.ts`)

When `shuffleMode === 'intelligent'`, `buildIntelligentQueue` builds a cohesive sequence rather than pure uniform randomization:

1. **Genre Family Normalization (`normalizeGenreFamily`)**: Maps arbitrary genre tags into 10 families (`ambient`, `focus`, `minimal`, `electronic`, `acoustic`, `jazz`, `classical`, `hiphop`, `rock`, `pop`, plus `other`) and looks up compatibility in `GENRE_AFFINITY`.
2. **Tempo & Harmonic Scoring (`scoreTrackTransition`)**:
   - Uses explicit `track.bpm` (or deterministic genre-family tempo estimation via `resolveTrackBpm`).
   - Evaluates smooth tempo proximity (`exp(-(ΔBPM / 16)^2)`) and detects half-time / double-time harmonic matches (`|bpmA - 2*bpmB| <= 6`), weighting tempo (`54%`), genre affinity (`42%`), baseline (`4%`), and artist anti-clumping penalties.
3. **1-Step Lookahead & Controlled Variety**: Scores each candidate plus `0.18 * bestNextTransitionScore` to prevent stranding outlier tracks at the tail of the queue, and selects among top contenders within `4.5` points so repeated shuffles remain fresh without jarring transitions.

---

## 7. Security, Privacy & Encryption Design

- **At-Rest Encryption (`src/utils/cryptoStorage.ts`, `src/utils/localDb.ts`)**:
  - Generates a **non-extractable** (`extractable: false`) 256-bit `AES-GCM` `CryptoKey` in `sonance_keystore` IndexedDB.
  - Wraps `app_state` snapshots (`playlists`, `queueTrackIds`, `likedTrackIds`, `preferences`) and `local_tracks` metadata in `{ __enc: 1, alg: 'AES-GCM', iv, ct }` envelopes with a fresh 96-bit random IV per write.
  - Hashes local track IDs (`local-<sha256>`) and directory handle keys via `hashSensitiveId` so raw filenames and folder paths are not used as plaintext keys.
- **XSS & URI Sanitization (`src/components/Artwork.tsx`)**:
  - Filters cover image URLs through `sanitizeImageUrl`, allowing only root-relative assets (`/...`), `blob:`, `https://`, and raster base64 data URIs while blocking `javascript:` and `data:image/svg+xml`.
- **GitHub-Safe Firebase Loading (`src/firebase.ts`)**:
  - Reads `VITE_FIREBASE_*` environment variables first, or falls back to `import.meta.glob('../firebase-applet-config.json', { eager: true })`.
  - Both `.env*` and `firebase-applet-config.json` are excluded in `.gitignore`, and the app runs cleanly offline with `isFirebaseConfigured === false` when neither is present.
  - `handleFirestoreError` strips user UIDs, emails, and document paths from browser console logs; `SettingsView` masks displayed emails via `maskEmail`.
- **Firestore Security Rules (`firestore.rules`)**:
  - Default-deny root rule, strict `request.auth.uid == userId` and `email_verified == true` checks, schema key allowlists (`hasAll`/`hasOnly`), `request.time` timestamp enforcement, immutable `ownerId`/`createdAt`, and bounded array caps (`trackIds <= 200`, `queueTrackIds <= 200`, `likedTrackIds <= 500`).
