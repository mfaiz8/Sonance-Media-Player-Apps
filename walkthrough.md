# Security Summary

**Reviewed Files**: 28
**Issues Resolved**: 8

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Firebase Keys & Project IDs in Git | `.gitignore` / `src/firebase.ts` | 12 | `firebase-applet-config.json` containing project IDs, database ID, OAuth client ID, and web API key was unignored and statically imported, risking exposure on GitHub pushes and breaking clones without the file. | High | Fixed | Added `firebase-applet-config.json`, `.firebase/`, `.env*`, and build outputs to `.gitignore`, created `firebase-applet-config.example.json` + `.env.example` placeholders, and updated `src/firebase.ts` to load from `VITE_FIREBASE_*` env vars or optional local config gracefully. |
| PII & User ID Logging | `src/firebase.ts` | 112 | Cloud sync error handler logged user UID, email address, tenant ID, and provider emails to browser console logs and thrown errors. | Medium | Fixed | Scrubbed user identifiers, emails, and document paths from `handleFirestoreError`, emitting only operation type and boolean sign-in state. |
| Plaintext Local State & Track Metadata | `src/utils/localDb.ts` | 57 | Playback snapshots, preferences, playlist ownership metadata, and scanned track records were stored unencrypted in IndexedDB. | Medium | Fixed | Added `src/utils/cryptoStorage.ts` generating a non-extractable 256-bit `AES-GCM` `CryptoKey` in browser IndexedDB keystore and encrypting `app_state` and `local_tracks` records with per-write 96-bit random IVs. |
| Raw Filename & Path Leakage in IDs | `src/utils/audioMetadata.ts` / `src/utils/localDb.ts` | 323 | Local track IDs and directory handle keys embedded original filenames, sizes, timestamps, and folder names in plaintext. | Medium | Fixed | Hashed local track IDs and directory handle keys with `SHA-256` (`hashSensitiveId`) before storing or indexing. |
| Untrusted ID3 Cover MIME & Image URLs | `src/utils/audioMetadata.ts` / `src/components/Artwork.tsx` | 156 | Embedded ID3 cover frames accepted arbitrary MIME types and rendered image `src` strings without URI scheme filtering. | Medium | Fixed | Restricted ID3 cover parsing strictly to raster image MIMEs (`jpeg`, `png`, `webp`, `gif`) and sanitized `<img src>` URLs via `sanitizeImageUrl` to block `javascript:` and `data:image/svg+xml`. |
| Unvalidated HTTP Range Header | `server.ts` | 339 | `Range` header parsing used loose `parseInt` splitting without checking negative bounds or trailing non-numeric characters (`bytes=0-abc`). | Low | Fixed | Enforced strict `/^bytes=(\d+)-(\d*)$/` matching and `Number.isSafeInteger` bounds checking before slicing the audio buffer, returning HTTP `416` on malformed ranges. |
| Unconstrained Playlist Color Styling | `src/utils/cryptoStorage.ts` / `src/components/PlaylistDetailView.tsx` | 57 | Synced playlist `accentColor` strings were interpolated into inline CSS gradients without validating 6-digit hex format. | Low | Fixed | Added `sanitizeHexColor` validating `^#[0-9a-fA-F]{6}$` on playlist creation, Firestore load, and gradient rendering. |
| Track Route Validation & Email Masking | `server.ts` / `src/components/SettingsView.tsx` | 312 | `/api/stream/:trackId` performed direct object indexing without strict character validation or baseline defensive headers, and Settings displayed full account email addresses. | Low | Fixed | Enforced `^[a-zA-Z0-9_-]{1,64}$` validation with `Object.prototype.hasOwnProperty` lookup and security headers (`nosniff`, `no-referrer`, `Permissions-Policy`) in `server.ts`, and masked displayed account emails via `maskEmail`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| GitHub Secret Hygiene | `.gitignore` | Ignores `.env*`, `firebase-applet-config.json`, `.firebase/`, `*.key`, `*.pem`, and build artifacts while keeping clean `.example` templates tracked. |
| Client-Side Encryption at Rest | `src/utils/cryptoStorage.ts` | Uses Web Crypto `AES-GCM` (256-bit) with a non-extractable key stored in `sonance_keystore` and fresh random IVs per write. |
| Firestore Ownership & Access Rules | `firestore.rules` | Passes ESLint security-rules validation; enforces default-deny, verified email (`email_verified == true`), owner-only UID matching, field allowlists, immutable `ownerId`/`createdAt`, and bounded array sizes. |
| Offline-First Zero-Config Safety | `src/context/PlayerContext.tsx` | App builds and runs cleanly offline even when Firebase config files are omitted after cloning from GitHub. |
| Dependency Audit | `package.json` / `bun.lock` | `bun audit` found zero direct app runtime credential or injection risks (remaining 5 advisories are transitive build/lint/gRPC sub-dependencies inside `eslint`, `vite-plugin-pwa`, and `@firebase/firestore-compat`). |

## PoC Verification

### 1. Missing or Ignored Firebase Config on Public GitHub Clone
#### Summary
| Field | Value |
|---|---|
| Issue Type | Exposed Config & Broken Build Without Local Secrets |
| Impact | High |
| Affected File | `src/firebase.ts:27` |
| Test Scenario | Clone public repository without `firebase-applet-config.json` or `.env` and run build/app |

#### How It Was Fixed
`src/firebase.ts` checks `VITE_FIREBASE_*` environment variables first and falls back to `import.meta.glob('../firebase-applet-config.json')`, returning `isFirebaseConfigured = false` and `null` handles when absent instead of throwing a build or runtime error.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `resolveFirebaseConfig()` checks `import.meta.env.VITE_FIREBASE_*` and `localConfigModules` | Both empty on clean clone |
| 2 | `isFirebaseConfigured` evaluates to `false`; `db`, `auth`, `googleProvider` stay `null` | No runtime exception |
| 3 | `PlayerContext` and `SettingsView` guard cloud listeners behind `isFirebaseConfigured` | App runs cleanly in Offline Mode |

#### Conclusion
**Fix Verified** - Real project IDs and keys stay gitignored while public GitHub clones compile and run offline out of the box.

### 2. Untrusted ID3 Embedded Image Payload & Unsafe URL Scheme
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsafe Embedded MIME Type / Scripted Image URI |
| Impact | Medium |
| Affected File | `src/utils/audioMetadata.ts:166`, `src/components/Artwork.tsx:19` |
| Test Scenario | Audio file carrying an ID3 `APIC` frame with MIME `image/svg+xml` or `javascript:alert(1)` cover URL |

#### How It Was Fixed
`parseId3v2` strictly checks `SAFE_COVER_MIMES.has(normalizedMime)` before creating any `Blob` or Data URI, and `Artwork` filters every `src` prop through `sanitizeImageUrl`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Untrusted `APIC` frame header decodes to `image/svg+xml` | MIME normalization runs |
| 2 | `SAFE_COVER_MIMES.has('image/svg+xml')` returns `false` | Cover data discarded |
| 3 | `sanitizeImageUrl('javascript:alert(1)')` rejects non-HTTPS/non-raster URIs | Fallback icon renders safely |

#### Conclusion
**Fix Verified** - Active script/SVG payloads in embedded audio cover tags or image URLs cannot be rendered.

### 3. Malformed HTTP `Range` Header & Route Parameter Abuse on `/api/stream/:trackId`
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unvalidated Route Parameter & Permissive `Range` Header Parsing |
| Impact | Low |
| Affected File | `server.ts:312`, `server.ts:339` |
| Test Scenario | Request `/api/stream/__proto__` or `/api/stream/stream-01` with `Range: bytes=0-abc` |

#### How It Was Fixed
`server.ts` validates `trackId` against `/^[a-zA-Z0-9_-]{1,64}$/` with `Object.prototype.hasOwnProperty.call`, and parses `Range` strictly via `/^bytes=(\d+)-(\d*)$/` plus `Number.isSafeInteger` bounds checks.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `/api/stream/__proto__` hits track route | Regex + `hasOwnProperty` reject lookup (HTTP 400/404) |
| 2 | `Range: bytes=0-abc` hits regex `/^bytes=(\d+)-(\d*)$/` | Fails strict numeric match |
| 3 | Route sends HTTP `416` with `Content-Range: bytes */<totalLength>` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Prototype key lookups and malformed byte-range slices are blocked cleanly.
