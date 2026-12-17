# Firestore Security Specification

## 1. Data Invariants

1. **Strict Ownership**: Every `SavedPlace` document under `/users/{userId}/savedPlaces/{placeCode}` belongs exclusively to `userId` (`ownerId == request.auth.uid == userId`).
2. **Verified Identity**: Only authenticated users with a verified email (`request.auth.token.email_verified == true`) may create, update, or delete saved places.
3. **Path-Payload Synchronization**: The document ID `{placeCode}` must match `incoming().placeCode`, and `{userId}` must match `request.auth.uid`.
4. **Strict Schema & Bounds**: No extra shadow fields are permitted (`hasOnly`), string lengths adhere strictly to `firebase-blueprint.json` limits, and coordinates are bounded to valid WGS84 ranges (`latitude` in `[-90, 90]`, `longitude` in `[-180, 180]`).
5. **Immutable Provenance & Server Time**: `ownerId`, `placeCode`, and `createdAt` cannot be modified after creation, and `createdAt` must equal `request.time`.

## 2. The "Dirty Dozen" Payloads

1. Unauthenticated write attempt (`request.auth == null`) -> `PERMISSION_DENIED`
2. Unverified email write attempt (`email_verified: false`) -> `PERMISSION_DENIED`
3. Cross-user read/write (`/users/otherUid/savedPlaces/kaunas`) -> `PERMISSION_DENIED`
4. Identity spoofing (`ownerId: "victim-uid"` under caller's path) -> `PERMISSION_DENIED`
5. Shadow field injection (`{ ..., isAdmin: true }`) -> `PERMISSION_DENIED`
6. Path-ID poisoning (`placeCode` containing `../` or 1.5KB junk) -> `PERMISSION_DENIED`
7. Oversized `name` string (`> 160` characters) -> `PERMISSION_DENIED`
8. Invalid `kind` enum (`kind: "airport"`) -> `PERMISSION_DENIED`
9. Out-of-bounds coordinates (`latitude: 250`) -> `PERMISSION_DENIED`
10. Client-forged `createdAt` timestamp (not `request.time`) -> `PERMISSION_DENIED`
11. Mismatched `placeCode` field vs document ID (`docId: "vilnius"`, `placeCode: "kaunas"`) -> `PERMISSION_DENIED`
12. Update attempting to mutate immutable `ownerId` or `placeCode` -> `PERMISSION_DENIED`
