# Sonance — Beginner's Code Walkthrough (Zero Coding Knowledge Needed)

Welcome! This guide explains **every file, feature, and function** in **Sonance** using everyday language—no programming background required.

If you have ever wondered *"What do all these folders and files actually do?"* or *"How does clicking Play turn code into music?"*, read from top to bottom and you will understand the whole app.

---

## Part 1: 7 Everyday Words Used in This Guide

Think of an app like a **music studio inside your phone or computer**:

1. **File**: One single document with a specific job (just like a recipe card, a wiring diagram, or an invoice).
2. **Function**: One small, named task inside a file—like a button on a microwave (`reheat`, `defrost`, `start`).
3. **Component**: A visible building block on the screen (like a Play button, a song row, or the Settings page).
4. **State**: The app's short-term memory while it is open (which song is playing right now, whether Dark Mode is on, what time is left on the sleep timer).
5. **IndexedDB**: A built-in mini storage cabinet inside your browser that remembers your songs, playlists, and cached music even when you close the app or turn off Wi-Fi.
6. **Encryption**: Putting your saved data inside a locked digital envelope so random snooping tools cannot read it in plain text.
7. **Service Worker / PWA**: A helper that saves the app's screens and buttons on your device so Sonance opens and plays like a real phone app even with airplane mode on.

---

## Part 2: What Happens the Moment You Tap "Play"?

Here is the real-life chain reaction inside Sonance:

1. **You tap a song row** (`TrackRow.tsx`).
2. **The Brain takes charge** (`PlayerContext.tsx` calls `playTrack`).
3. **It finds the audio without needing the internet**:
   - If the song is a file from your phone/computer, `localDb.ts` pulls it from your browser's local storage cabinet.
   - If it is one of the 8 built-in songs, `localDb.ts` checks if an offline audio copy is already saved. If not, `offlineAudioEngine.ts` composes the audio live inside your browser in a fraction of a second and quietly saves a copy for next time.
4. **The Sound Shaper tunes the audio** (`PlayerContext.tsx` sends the audio through the **5-Band Equalizer**—pre-volume, 5 tone knobs, a loudness safety limiter, and a live visualizer meter).
5. **The Screen updates everywhere**: The bottom mini-player, full-screen Now Playing sheet, desktop Lock Screen card, and even your phone's real lock screen buttons all update together.
6. **Memory stays tiny**: When you skip to the next song, Sonance releases the previous song's temporary audio link (`revokeActiveObjectUrl`) so RAM never piles up.

---

## Part 3: Every Feature & Function Explained Simply

### 1. The App's Brain & Playback (`src/context/PlayerContext.tsx`)
Almost every button in the app talks to `PlayerProvider` (accessed via `usePlayer()`):

- **`playTrack`**: Starts a chosen song, remembers what playlist or list it came from, and prepares the upcoming queue (using Normal, Intelligent, or Random shuffle).
- **`togglePlayPause`**: Flips between playing and pausing the current song (and gives a tiny tap vibration if haptics are turned on).
- **`playNextInQueue` / `playPreviousInQueue`**: Skips forward or backward through the queue. If you are more than 3 seconds into a song and press Previous, it restarts the current song first—just like Spotify.
- **`seekTo` & `setVolume`**: Jumps to a specific timestamp on the progress bar or adjusts loudness.
- **`cycleRepeat`**: Switches between Repeat Off → Repeat All → Repeat One song.
- **`toggleLike`**: Adds or removes a heart on a song and saves it safely.
- **`loadAudioForTrack`**: The smart loader that checks your offline cache first, generates built-in audio locally if needed, or fetches local device files from IndexedDB while cleaning up old memory links.

---

### 2. Offline-First Music Generator (`src/utils/offlineAudioEngine.ts`)
Because Sonance works 100% offline out of the box, the 8 built-in ambient, electronic, and acoustic tracks don't need an internet music server:

- **`canSynthesizeOffline`**: Answers "Yes/No" for whether a song ID has a built-in sound recipe.
- **`synthesizeOfflineWavBlob`**: Acts like a tiny digital synthesizer orchestra—it combines bass notes, warm chords, Rhodes keys, plucks, or bells sample-by-sample and packages them into a crisp stereo `.wav` audio file right inside your browser (at Standard 22 kHz, High 44.1 kHz, or Lossless 48 kHz quality).
- **`cacheAllBuiltInOffline` & `clearOfflineCache`** (in `PlayerContext.tsx`): Pre-builds and saves all 8 built-in songs into IndexedDB with one tap, or deletes them to free up space.

---

### 3. The 5-Band Graphic Equalizer (`src/utils/eqPresets.ts`, `src/components/EqualizerModal.tsx`, `PlayerContext.tsx`)
Think of the Equalizer as a studio mixing desk with 5 tone sliders (`60 Hz` deep bass, `230 Hz` warmth, `910 Hz` vocals/midrange, `3.6 kHz` crispness, and `14 kHz` air/sparkle):

- **`initAudioGraph`**: Connects the music player through a pipeline of virtual audio hardware: **Preamp Volume → 5 Tone Filters → Safety Limiter → Live Bar Analyzer → Your Speakers**.
- **`setEqPreset`**: Applies one of 7 ready-made sound profiles (`Flat`, `Acoustic`, `Bass Boost`, `Vocal`, `Late Night`, `Electronic`, `Studio`).
- **`setEqBand`**: Moves one single slider between `-12 dB` (quieter) and `+12 dB` (louder) and switches the preset label to `Custom`.
- **`resetEqualizer`**: Snaps every slider back to zero (`Flat`).
- **`getAnalyserNode`**: Shares live sound-wave measurements so the Equalizer window can draw bouncing frequency bars.

---

### 4. Intelligent Shuffle — Your Smart DJ (`src/utils/intelligentShuffle.ts`)
Normal shuffle picks songs blindly like pulling names out of a hat, which can jump awkwardly from sleepy acoustic guitar straight into fast techno. Intelligent Shuffle acts like a DJ who reads the room:

- **`normalizeGenreFamily`**: Groups messy genre tags (like `"chillout"`, `"ambient"`, `"lofi"`, `"synthpop"`) into clean musical families (`ambient`, `focus`, `electronic`, `acoustic`, `jazz`, etc.).
- **`resolveTrackBpm`**: Reads a song's tempo in **Beats Per Minute (BPM)**—either from its file tag/scanner or a realistic estimate based on its style.
- **`scoreGenreAffinity`**: Checks a compatibility chart (for example, `Ambient` blends naturally with `Deep Focus`, while `Acoustic` blends nicely with `Jazz` or `Classical`).
- **`scoreTrackTransition`**: Grades how smooth it sounds to play Song B right after Song A (from `10` to `99` points). It rewards close BPM speeds, half-time/double-time rhythm matches (e.g., `70 BPM` into `140 BPM`), and genre compatibility, while gently avoiding playing the exact same artist back-to-back.
- **`buildIntelligentQueue`**: Orders the whole queue using those scores—even peeking one step ahead so no awkward outlier song gets stranded at the very end.
- **`pickIntelligentStarter` & `shuffleArrayRandom`**: Picks a strong opening song when starting a playlist in Intelligent mode, or performs a classic pure random shuffle when `Random` mode is chosen.

---

### 5. Local Device Music Scanner (`src/utils/localScanner.ts`, `src/utils/audioMetadata.ts`)
Lets you load your own `.mp3`, `.flac`, `.wav`, `.aac`, `.m4a`, `.ogg`, `.opus`, `.webm`, or `.aiff` files straight from your device:

- **`supportsDirectoryPicker` & `scanWithDirectoryPicker`**: Checks if your browser lets you pick a whole folder (available on desktop Chrome/Edge and supported Android browsers) and remembers permission so **Auto-Rescan** works later.
- **`scanFileList`**: Fallback importer for drag-and-drop or Safari/iOS file & folder selection.
- **`processScannedFiles`**: Scans 3 files at a time so your device stays fast and cool without running out of memory.
- **`extractTrackMetadata`**: Opens just the tiny header at the front of each audio file (not the whole file into memory) to read its **Title, Artist, Album, Genre, BPM**, and **Cover Photo**, plus measures its **duration** and estimates **BPM** from audio beats if the tag is missing.

---

### 6. Custom Playlists & Queue (`PlayerContext.tsx`, `PlaylistsView.tsx`, `PlaylistDetailView.tsx`, `QueueDrawer.tsx`)
- **`createPlaylist`, `updatePlaylistMeta`, `deletePlaylist`**: Create new collections with custom colors and folder groups, rename/pin them, or delete them.
- **`addTrackToPlaylist`, `removeTrackFromPlaylist`, `reorderPlaylistTracks`**: Add songs to playlists, remove them, or move songs up/down.
- **`setPlaylistSortMode` & `movePlaylistOrder`**: Sort songs inside a playlist by Custom order, Title, Artist, Duration, or Recently Added, and arrange playlist order.
- **`addToQueue`, `playNextItem`, `removeFromQueue`, `moveQueueItem`, `clearQueue`**: Manage what plays next, insert a track right after the current song, or reorder upcoming tracks.

---

### 7. Sleep Timer, Haptics & Voice Commands (`SleepTimerModal.tsx`, `haptics.ts`, `useVoiceSearch.ts`, `PlayerContext.tsx`)
- **`startSleepTimer` & `cancelSleepTimer`**: Counts down `5–60` minutes (or a custom `1–120` minutes, or `End of Track`), gently lowers volume over the final `10` seconds, pauses playback, and restores your original volume.
- **`triggerHaptic` & `setHapticsEnabled`**: Triggers tiny, crisp phone vibrations (`selection`, `light`, `medium`, `heavy`, `success`) when pressing buttons.
- **`useVoiceSearch` & `interpretVoiceCommand`**: Listens through your microphone and translates spoken phrases like `"pause"`, `"next track"`, `"intelligent shuffle"`, `"open equalizer"`, `"bass boost"`, `"dark mode"`, `"sleep timer 20"`, or `"play <song name>"` into instant actions.

---

### 8. Security, Encryption & Privacy (`src/utils/cryptoStorage.ts`, `src/utils/localDb.ts`, `src/firebase.ts`)
Even though Sonance runs offline on your device, it protects your personal information like a vault:

- **`encryptJson` & `decryptJson`**: Creates a special **non-extractable** 256-bit `AES-GCM` digital key locked inside your browser (`sonance_keystore`). Every time your playlists, queue, liked songs, or scanned track info are saved to IndexedDB, they are scrambled into unreadable ciphertext with a fresh random key tag (`iv`).
- **`hashSensitiveId`**: Scrambles local file names, timestamps, and folder names into one-way `SHA-256` fingerprints so private filenames are not stored as raw IDs.
- **`sanitizeImageUrl`**: Double-checks every album cover image link before showing it on screen so malicious scripts disguised inside audio files can never run.
- **`maskEmail`**: Hides the middle of your email address on screen (turning a personal email into `ab***@domain.com`).
- **Safe Cloud Backup (`src/firebase.ts`)**: Firebase keys and project IDs live in gitignored config files so nothing sensitive gets uploaded to GitHub. If those optional cloud settings aren't present, the app runs 100% locally offline with zero errors.

---

## Part 4: Complete File-by-File Map (Every File in the Project)

### A. Project Settings & GitHub Safety Files (Root Folder)
| File | What It Does in Plain English |
|---|---|
| `README.md` | The front-page introduction you see on GitHub, linking to all manuals and quick-start steps. |
| `package.json` | The shopping list of tools and add-ons (React, Tailwind, Vite, Firebase, Lucide icons) and shortcut commands (`npm run dev`, `npm run build`). |
| `index.html` | The skeleton webpage that loads the title, app icons, theme colors, fonts, and starts the React app. |
| `metadata.json` | Tells AI Studio the app's name (`Sonance`), description, and that it may ask for microphone permission (for Voice Search). |
| `vite.config.ts` | The factory machine that bundles all code for production and creates the offline Service Worker (`VitePWA`) + mobile install manifest. |
| `tsconfig.json` | Rules for TypeScript (the spell-checker that catches typos and mismatched data before the app runs). |
| `eslint.config.mjs` | Extra rulebook used when checking security rules formatting. |
| `.gitignore` | A "Do Not Upload to GitHub" list—hides `.env*`, `firebase-applet-config.json`, private keys, and temporary build folders. |
| `.env.example` | An empty fill-in-the-blank template showing which optional environment settings exist (with zero real secrets). |
| `firebase-applet-config.example.json` | A safe blank template showing how optional Firebase cloud settings are formatted for anyone who downloads the code from GitHub. |
| `firestore.rules` | The security guard rules on Google Cloud Firestore ensuring only the signed-in owner can read or change their own synced playlists and settings. |
| `firebase-blueprint.json` | A blueprint map of the database structure (User profile, Playlists, and Sync State). |
| `security_spec.md` | A checklist of security promises and test attacks that the Firestore rules block. |
| `walkthrough.md` | A security audit summary proving how secrets, IDs, encryption, and inputs were checked and protected. |
| `server.ts` | The optional lightweight Express server that delivers the app on port `3000` and serves backup `/api/stream/:trackId` WAV audio when online. |

---

### B. Documentation (`docs/` Folder)
| File | What It Does in Plain English |
|---|---|
| `docs/USER_MANUAL.md` | Step-by-step instructions for listeners on how to use every button and feature. |
| `docs/CODE_MANUAL.md` | Technical reference for software developers (architecture, audio DSP chain, algorithms). |
| `docs/BEGINNERS_CODE_WALKTHROUGH.md` | **This document**—every file, feature, and function explained for non-coders. |

---

### C. Images & App Icons (`public/` and `src/assets/images/`)
| File / Folder | What It Does in Plain English |
|---|---|
| `public/icon.svg`, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `apple-touch-icon.png` | The Sonance app icons used on Android home screens, iPhones, browser tabs, and desktop shortcuts. |
| `src/assets/images/*.jpg` | The 5 custom album cover artworks bundled right into the app so cover art appears instantly offline. |

---

### D. Core Engine (`src/` Root Files)
| File | What It Does in Plain English |
|---|---|
| `src/main.tsx` | Turns on the app inside `index.html` and activates the offline Service Worker (`registerSW`). |
| `src/App.tsx` | The main frame of the app: desktop sidebars, mobile top header & bottom tabs, persistent mini-player bar, and popup containers. |
| `src/index.css` | Global styling rules, Dark/Light theme colors, and custom slider bar designs. |
| `src/types.ts` | Definitions of what a `Track`, `Playlist`, `PlaybackPreferences`, `EqPreset`, `ShuffleMode`, and `SleepTimerState` look like so every file agrees on the same format. |
| `src/firebase.ts` | Safely connects optional Google Sign-In and Firestore cloud backup if local config exists, and stays quietly inactive offline without crashing if unconfigured. |
| `src/data/catalog.ts` | Holds the 8 built-in songs (`STREAMING_TRACKS`) and 3 starter playlists (`DEFAULT_PLAYLISTS`). |
| `src/context/PlayerContext.tsx` | The central control hub managing playback, EQ sound shaping, queue, playlists, local scanner state, sleep timer, voice commands, and optional cloud sync. |

---

### E. Reusable Hooks (`src/hooks/` Folder)
| File | What It Does in Plain English |
|---|---|
| `src/hooks/usePWAInstall.ts` | Watches if the browser offers an "Install App" prompt (or detects iPhone Safari) so Sonance can show the right install button. |
| `src/hooks/useVoiceSearch.ts` | Turns the device microphone on/off and converts your spoken words into text using the browser's Speech Recognition API. |

---

### F. Visual Screens & Pop-Ups (`src/components/` Folder)
| File | What It Does in Plain English |
|---|---|
| `Artwork.tsx` | Displays album cover artwork safely (cleaning image links first) or draws a clean glowing vinyl disc placeholder if no art exists. |
| `DiscoverView.tsx` | The home screen: search box, voice microphone button, "Cache All Offline" button, built-in catalog list, and starter playlists. |
| `LocalLibraryView.tsx` | The "Device" screen: drag-and-drop box, folder/file scan buttons, progress bar, format filter chips (`FLAC`, `WAV`, `MP3`), and scanned tracks list. |
| `PlaylistsView.tsx` | The "Playlists" library: create-playlist form, folder groups, pin/reorder buttons, and clickable playlist cards. |
| `PlaylistDetailView.tsx` | Inside one playlist: shows track count, total time, Play/Intelligent Shuffle buttons, Download Offline button, sort menu, and track reordering. |
| `PlaylistPickerModal.tsx` | The quick pop-up menu asking *"Which playlist should I add this song to?"*. |
| `TrackRow.tsx` | One clean song row showing cover art, title, artist, genre, BPM badge, duration, offline badge, Like heart, Play Next, Add to Queue, and Add to Playlist buttons. |
| `NowPlayingSheet.tsx` | The full-screen player sheet with large album art, progress scrubber, Play/Pause/Skip, Shuffle/Repeat, Volume slider, and quick buttons for EQ, Sleep Timer, Lock Screen, and Queue. |
| `QueueDrawer.tsx` | The slide-over "Up Next" panel showing which track plays next, Intelligent Shuffle transition match scores (`% Match`), **Resequence** button, and move/remove controls. |
| `EqualizerModal.tsx` | The Equalizer studio (`EqualizerControls` + pop-up sheet) featuring the power toggle, 7 preset buttons, interactive frequency line graph, live spectrum bars, 5 band sliders, Preamp, and Limiter switch. |
| `SleepTimerModal.tsx` | The Sleep Timer pop-up with quick presets (`5`–`60` min, `End of Track`) and a `1`–`120` min custom slider. |
| `LockScreenWidget.tsx` | Renders both the desktop right-rail lock-screen preview card and the full-screen phone lock-screen overlay with clock, artwork, progress bar, and big tactile controls. |
| `SettingsView.tsx` | The Settings screen: Offline Storage & Audio Cache controls, Offline-Only switch, optional Cloud Backup sign-in, Light/Dark theme picker, Haptics toggle, Intelligent Shuffle settings, Audio Fidelity picker, built-in Equalizer, Sleep Timer/Lock Screen shortcuts, and Install button. |
| `PWAInstallButton.tsx` | Shows the "Install App" button (on Android/Desktop) or an easy step-by-step Safari guide popup (on iOS). |
| `ErrorBoundary.tsx` | A safety net around the entire app—if an unexpected screen glitch ever happens, it shows a friendly **Reload Player** button instead of a blank screen. |

---

### G. Behind-the-Scenes Toolboxes (`src/utils/` Folder)
| File | What It Does in Plain English |
|---|---|
| `offlineAudioEngine.ts` | Generates clean stereo `.wav` music tracks right inside the browser so built-in tracks work with zero internet. |
| `localDb.ts` | Saves and retrieves scanned song files, cached offline tracks, folder permissions, and app settings inside browser IndexedDB. |
| `cryptoStorage.ts` | Locks saved app data and track info using `AES-GCM` 256-bit encryption, hashes file IDs with `SHA-256`, sanitizes cover image URLs, and masks email addresses. |
| `localScanner.ts` | Walks through folders and audio files you pick on your device and sends them in small batches to extract tags. |
| `audioMetadata.ts` | Reads ID3 tags (Title, Artist, Album, Genre, BPM, Cover Image) from audio files and estimates BPM from beat energy when tags don't have it. |
| `eqPresets.ts` | Stores the 5 EQ band frequencies (`60 Hz` to `14 kHz`) and the 7 factory sound presets (`Flat` through `Studio`). |
| `intelligentShuffle.ts` | Scores song-to-song compatibility by genre and BPM to weave smooth playlists instead of jarring random jumps. |
| `haptics.ts` | Sends short vibration pulses to supported mobile devices when tapping controls. |
| `formatTime.ts` | Converts raw seconds into tidy `0:36` clock labels (`formatTime`) and raw file sizes into `2.4 MB` (`formatBytes`). |

---

## Part 5: How to Read the Code Yourself (Quick Tip)

If you want to explore the code on your own:
1. Start at **`src/App.tsx`** to see how the screen layout is put together.
2. Open **`src/components/TrackRow.tsx`** to see how a single button click calls `playTrack(track.id)`.
3. Follow `playTrack` into **`src/context/PlayerContext.tsx`** to watch how the app loads the audio, starts the equalizer, and updates the screen.
4. Check **`src/utils/`** whenever you want to see one focused superpower (like `intelligentShuffle.ts` or `offlineAudioEngine.ts`) in under 300 lines!
