# Sonance — Offline-First Minimalist Music & Media Player

**Sonance** is an offline-first minimalist music and local media player built as an installable Progressive Web App (PWA) with light and dark themes, local device audio scanning, in-browser WAV audio synthesis, a 5-band graphic equalizer, genre + BPM Intelligent Shuffle, customizable playlists, queue management, sleep timer, voice search, haptic feedback, and optional cloud backup.

## Documentation

- **[User Manual](docs/USER_MANUAL.md)** — End-user guide for offline playback, device media scanning, playlists, Intelligent Shuffle, 5-band equalizer, sleep timer, voice commands, and PWA installation.
- **[Beginner's Code Walkthrough](docs/BEGINNERS_CODE_WALKTHROUGH.md)** — Plain-English explanation of every file, feature, and function for readers with zero coding background.
- **[Code Manual](docs/CODE_MANUAL.md)** — Developer architecture reference covering state management, Web Audio DSP graph, offline synthesis engine, AES-256-GCM local encryption, Intelligent Shuffle scoring, and Firebase security rules.

## Key Capabilities

- **100% Offline-First Playback**: Runs locally out of the box (`Offline-Only Mode` enabled by default) with deterministic client-side WAV synthesis and IndexedDB caching plus full Workbox service-worker precaching.
- **Local Device Media Scanner**: Indexes local `MP3`, `FLAC`, `WAV`, `AAC`, `M4A`, `OGG`, `OPUS`, `WEBM`, and `AIFF` files with ID3v2 tag/artwork extraction and automatic BPM estimation.
- **5-Band Graphic Equalizer**: Real-time Web Audio DSP chain (`60 Hz`, `230 Hz`, `910 Hz`, `3.6 kHz`, `14 kHz`), preamp (`-6` to `+6 dB`), soft-knee limiter, 7 presets, and interactive response curve.
- **Intelligent Shuffle**: Sequences queue order using genre-family affinity, BPM proximity, half/double-time harmonic matching, and 1-step lookahead transition scoring.
- **Encrypted Local Storage & GitHub-Safe Config**: Local metadata and app snapshots are encrypted at rest with a non-extractable Web Crypto `AES-GCM` 256-bit key, local file IDs are `SHA-256` hashed, and environment/Firebase configs are gitignored with clean `.example` templates.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Build & Type Check

```bash
npm run lint
npm run build
npm start
```

## Optional Cloud Backup Configuration

Sonance runs completely offline without any external keys. To enable optional Google Sign-In + Firestore cross-device sync locally:

1. Copy `.env.example` to `.env.local` and fill in your `VITE_FIREBASE_*` keys, **or** copy `firebase-applet-config.example.json` to `firebase-applet-config.json`.
2. Deploy `firestore.rules` to your Firebase project if using Firestore backup.
3. Never commit `.env*` or `firebase-applet-config.json` (both are already listed in `.gitignore`).
