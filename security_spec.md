# Security Specification — Sonance Music Player

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: `users/{userId}` and all subcollections (`playlists`, `sync`) are readable and writable ONLY by the authenticated owner whose `request.auth.uid == userId` and whose email is verified (`request.auth.token.email_verified == true`).
2. **Parent Gate & Identity Integrity**: Every playlist and sync document must include `ownerId == request.auth.uid`, and `ownerId` and `createdAt` are immutable once created.
3. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
4. **Bounded Payloads & Path Safety**: Document IDs must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` chars. Strings have strict max lengths, enums are constrained (`theme`, `audioQuality`, `eqPreset`, `trackOrderMode`), and arrays are bounded (`trackIds <= 200`, `queueTrackIds <= 200`, `likedTrackIds <= 500`).
5. **No Ghost Fields**: `keys().hasAll(...) && keys().hasOnly(...)` on create, and `affectedKeys().hasOnly(...)` on update.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Cross-user profile read**: User B attempts `get` on `/users/userA`.
2. **Unverified email write**: User with `email_verified: false` attempts to create `/users/userA`.
3. **Ghost field injection**: User A creates `/users/userA` with extra `isAdmin: true` field.
4. **Identity spoofing in playlist**: User A creates `/users/userA/playlists/pl1` with `ownerId: "userB"`.
5. **Path ID poisoning**: User A creates `/users/userA/playlists/../../../etc/passwd` or 300-char ID.
6. **Timestamp forgery**: User A sets `createdAt` to a client-chosen past timestamp instead of `request.time`.
7. **Immutable field mutation**: User A updates `ownerId` or `createdAt` on an existing playlist.
8. **Invalid enum poisoning**: User A writes `audioQuality: "ultra-999k"` in `/users/userA/sync/state`.
9. **Unbounded array DoS**: User A writes `trackIds` with >200 items in a playlist.
10. **Array element type poisoning**: User A writes `trackIds: [12345]` instead of strings.
11. **Oversized string poisoning**: User A writes a 50KB `name` string in a playlist.
12. **Blanket list query**: User B runs `list` on `/users/userA/playlists`.
