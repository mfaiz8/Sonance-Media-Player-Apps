# Sonance — User Manual

Welcome to **Sonance**, a minimalist, offline-first music and local media player designed for crisp audio playback, low memory usage, and seamless mobile/desktop control.

---

## 1. Navigation & Layout

Sonance adapts cleanly across mobile phones, tablets, and desktops:

- **Discover**: Browse the built-in curated catalog, search tracks by title, artist, album, or genre, trigger voice commands, and cache the entire built-in library for offline listening.
- **Device**: Scan folders or audio files stored locally on your device.
- **Playlists**: Create, organize, pin, sort, and download custom playlists.
- **Settings**: Manage offline storage & cache, optional cloud backup, theme, haptics, Intelligent Shuffle defaults, audio fidelity, equalizer, sleep timer, lock-screen widget, and PWA installation.

On desktop, the right studio rail displays a live **Lock Screen Preview** and **Up Next** queue panel. On mobile, quick actions appear in the top header and persistent **Mini-Player** above the bottom navigation bar.

---

## 2. Offline-First Mode & Audio Cache

Sonance runs in **Offline-Only Mode** by default (`Offline App Mode`), so every core feature works without an internet connection:

- **Built-In Tracks**: All 8 built-in tracks synthesize and play directly on your device even when disconnected.
- **One-Tap Full Cache**: Tap **Cache All Offline** on the **Discover** page or inside **Settings → Offline App & Local Storage** to pre-generate and store all built-in tracks in IndexedDB (`Offline Ready`).
- **Per-Track / Playlist Caching**: Tap the download button on any track row or playlist header to save or remove its cached offline audio copy.
- **Clear Cache**: Open **Settings → Offline App & Local Storage → Clear Audio Cache** to reclaim local browser storage.

---

## 3. Scanning Local Device Music

Open the **Device** tab to index audio files stored on your phone or computer:

- **Supported Formats**: `MP3`, `FLAC`, `WAV`, `AAC`, `M4A`, `OGG`, `OPUS`, `WEBM`, and `AIFF`.
- **Scan Device Folder** *(Chromium browsers)*: Grants read permission once so **Auto-Rescan** can quickly refresh tracks on later visits.
- **Import Folder / Select Audio Files / Drag & Drop**: Works across mobile and desktop browsers, including Safari/iOS.
- **Automatic Metadata & BPM Detection**: Extracts ID3v2 title, artist, album, genre, and embedded cover art, then estimates track tempo (`BPM`) locally.
- **Low-Memory Playback**: Audio blobs remain in IndexedDB and are loaded one track at a time on demand, releasing previous object URLs automatically.
- **Format Filter & Cleanup**: Filter scanned tracks by codec badge (`FLAC`, `WAV`, `MP3`, etc.) or tap **Clear Index** to remove local entries.

---

## 4. Playback Controls, Now Playing & Lock Screen Widget

### Mini-Player & Expanded Now Playing Sheet
- Tap the bottom **Mini-Player** to open the full-screen **Now Playing** sheet.
- Controls include **Play / Pause**, **Previous / Next**, **Seek Scrubber**, **Like (Heart)**, **Repeat** (`Off` → `Repeat All` → `Repeat One`), **Shuffle Cycle**, **Volume Slider**, **Equalizer**, **Sleep Timer**, and **Queue**.

### Lock Screen Widget & OS Media Controls
- Tap the **Lock** icon (mobile header or Settings) to open the full-screen **Lock Screen Widget** displaying current time, date, cover art, progress bar, and tactile transport controls.
- Sonance integrates with your device's native **Media Session** controls so play, pause, skip, and seek work from iOS/Android lock screens, Bluetooth headphones, and desktop media keys.

---

## 5. Queue Management & Intelligent Shuffle

Open the **Queue Drawer** from the player bar or Now Playing sheet to view and manage upcoming tracks:

- **Reorder & Edit**: Move tracks **Up / Down**, remove individual items, or **Clear Queue**.
- **Resequence Flow**: When **Intelligent Shuffle** is active, tap **Resequence** in the Queue Drawer to recalculate the optimal transition path starting from the active track.

### Shuffle Modes
Cycle shuffle mode using the shuffle button (or choose directly in **Settings → Active Queue Mode**):

1. **Intelligent Shuffle (Sparkles icon)**: Analyzes **genre affinity**, **BPM proximity**, and **half/double-time harmonic bridges** (plus artist variety spacing) so consecutive tracks flow smoothly. Each queued track displays its transition match score (`% Match`) and explanation badge (e.g., `72 → 76 BPM · Deep Focus → Ambient`).
2. **Random Shuffle**: Uniform Fisher-Yates random ordering.
3. **Shuffle Off**: Restores standard sequential order.

---

## 6. Custom Playlists & Organization

Open the **Playlists** tab to manage collections:

- **Create Playlist**: Set a name, description, folder/group label, and accent color.
- **Organize Folders**: Group playlists by folder, reorder playlists up/down, and **Pin** favorites to the desktop sidebar and quick-access strip.
- **Track Sorting & Ordering**: Switch each playlist between **Custom Order** (with manual move up/down buttons), **Title**, **Artist**, **Duration**, or **Recently Added**.
- **Add Any Track**: Use the `+` / **Add to Playlist** action on any track row in Discover or Device Library.

---

## 7. 5-Band Graphic Equalizer

Open the **Equalizer** from the Now Playing sheet (`EQ` button), the Equalizer tab in **Settings**, or by voice:

- **Bypass / Power Switch**: Instantly A/B test flat vs. processed audio.
- **Presets**: Choose **Flat**, **Acoustic**, **Bass Boost**, **Vocal**, **Late Night**, **Electronic**, or **Studio**, or drag any slider to enter **Custom**.
- **5 Frequency Bands (`-12 dB` to `+12 dB`)**: `60 Hz` (Low Shelf), `230 Hz`, `910 Hz`, `3.6 kHz` (Peaking), and `14 kHz` (High Shelf).
- **Preamp (`-6 dB` to `+6 dB`) & Soft Limiter**: Balance overall loudness and prevent clipping on heavy bass boosts.
- **Interactive Response Curve**: Live SVG frequency curve and real-time audio spectrum meter reflect active boosts/cuts.

---

## 8. Sleep Timer

Tap the **Moon** icon (top header, Now Playing sheet, or Settings) to schedule playback fade-out:

- **Quick Presets**: `5`, `15`, `30`, `45`, `60` minutes, or **End of Track**.
- **Custom Duration**: Drag the slider from `1` to `120` minutes.
- **Gentle Fade-Out**: During the final `10` seconds of a timed countdown, volume fades down smoothly before pausing and restoring your original volume level.

---

## 9. Voice Search & Spoken Commands

Tap the **Microphone** button in the **Discover** search bar *(requires browser Speech Recognition and microphone permission)* and speak commands such as:

| Spoken Phrase | Action |
|---|---|
| `"Play"` / `"Resume"` | Resumes playback |
| `"Pause"` / `"Stop"` | Pauses playback |
| `"Next"` / `"Next track"` / `"Skip"` | Skips to the next queued track |
| `"Previous"` / `"Back"` | Returns to the previous track |
| `"Intelligent shuffle"` / `"Smart shuffle"` | Enables Intelligent Shuffle |
| `"Random shuffle"` / `"Shuffle off"` | Switches to Random Shuffle or turns Shuffle off |
| `"Open equalizer"` / `"Bass boost"` / `"Flat EQ"` | Opens Equalizer, selects Bass Boost, or resets EQ |
| `"Dark mode"` / `"Light mode"` | Switches color theme |
| `"Offline mode on"` / `"Offline mode off"` | Toggles Offline-Only Mode |
| `"Sleep timer 20"` | Starts a 20-minute sleep timer |
| `"Play <track, artist, or genre>"` | Plays the matching track immediately or filters search |

---

## 10. Themes, Audio Fidelity, Haptics & Install (PWA)

- **Light / Dark Theme**: Toggle anytime via the Sun/Moon button or **Settings → Theme**.
- **Audio Fidelity**: Choose **Standard** (`22 kHz / 16-bit`), **High** (`44.1 kHz / 16-bit`), or **Lossless** (`48 kHz / 24-bit`) for synthesized/cached catalog playback.
- **Haptic Feedback**: Enable or disable tactile vibration pulses (`navigator.vibrate`) in Settings.
- **Install App (PWA)**:
  - **Android / Desktop**: Click **Install App** in the sidebar or Settings, or use the browser address-bar install prompt.
  - **iPhone / iPad (Safari)**: Tap **Share → Add to Home Screen** (or follow the in-app **Install on iOS** guide).

---

## 11. Optional Cloud Synchronization

Cloud backup is **100% optional** and disabled automatically when offline or unconfigured:

- If Firebase is configured locally, you can sign in with Google in **Settings → Cloud Synchronization** when online to back up playlists, queue, liked tracks, theme, EQ settings, and preferences across devices.
- Signed-in email addresses are masked in the UI, and all local playback state remains encrypted on your device.
