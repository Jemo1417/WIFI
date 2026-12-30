# Security Specification (Phase 0 — Payload-First Security TDD)

## 1. Data Invariants
1. **Strict Ownership Isolation**: A `/userSettings/{userId}` document can only be read (`get`), created, or updated by the verified authenticated user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. **No Collection Listing / Scraping**: `allow list: if false;` on `/userSettings` prevents any user from enumerating other users' settings or PII (email/phone inside `security.emergencyAlerts`).
3. **Permanent Non-Erasure Invariant**: `allow delete: if false;` guarantees saved settings cannot be deleted via the client SDK.
4. **Immutable Ownership & Creation Time**: `ownerId` and `createdAt` can never change after creation, and `createdAt` / `updatedAt` must equal `request.time`.
5. **Strict Key & Volumetric Bounds**: No unknown ("ghost") fields are permitted; every string and list has explicit `.size()` caps to prevent resource exhaustion / Denial of Wallet attacks.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /userSettings/uid_1` with `auth == null`.
2. **Cross-User PII Read**: `GET /userSettings/uid_victim` authenticated as `uid_attacker`.
3. **Collection Scrape**: `LIST /userSettings` authenticated as any verified user.
4. **Unverified Email Write**: `CREATE /userSettings/uid_1` with `email_verified: false`.
5. **Identity Spoofing on Create**: `CREATE /userSettings/uid_1` as `uid_1` with `ownerId: "uid_victim"`.
6. **Ghost / Shadow Field Injection**: `CREATE /userSettings/uid_1` including extra field `isAdmin: true`.
7. **ID Poisoning**: `CREATE /userSettings/invalid$id!with*bad#chars` or 200-char ID.
8. **Immutable Owner Tampering**: `UPDATE /userSettings/uid_1` attempting to change `ownerId`.
9. **Immutable Timestamp Tampering**: `UPDATE /userSettings/uid_1` attempting to change `createdAt` or spoof `updatedAt` to a past timestamp instead of `request.time`.
10. **Value Poisoning (Oversized String)**: `UPDATE /userSettings/uid_1` with `routerModel` of 500 chars (`> 100`) or invalid `theme: "neon"`.
11. **Array Overflow Attack**: `UPDATE /userSettings/uid_1` with `devices` list containing 100 elements (`> 60`) or invalid element type.
12. **Settings Deletion Attack**: `DELETE /userSettings/uid_1` even by the document owner `uid_1`.
