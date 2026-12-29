# RED PULSE AI — Firestore Security Specification

## 1. Data Invariants
1. Every healthcare record, chat message, ASHA task, blood request, and diagnostic probe belongs strictly to one authenticated verified owner under `/users/{userId}/...`.
2. Parent `/users/{userId}` document must exist before any subcollection document can be created, read, updated, or deleted (Master Gate).
3. `ownerId` and `uid` fields must match `request.auth.uid` on create and remain immutable on update.
4. `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on create and update.
5. All document IDs must match `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
6. All strings carry explicit `.size()` bounds; all integers carry range bounds.
7. Terminal states (`Completed`, `Cancelled`) on appointments, vaccinations, blood requests, and ASHA tasks cannot be reverted or modified.
8. Only `get` on `/test/connection` is permitted without auth for startup connectivity verification; no `list` or `write` is permitted on `/test/{docId}`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-user read:** User A reads `/users/userB/medicines/med-1`.
2. **Owner spoofing:** User A creates `/users/userA/appointments/apt-1` with `ownerId: "userB"`.
3. **Shadow field injection:** User A creates `/users/userA/medicines/med-1` with extra field `isAdmin: true`.
4. **Unverified email write:** Authenticated user with `email_verified: false` creates `/users/userA`.
5. **Orphan subcollection write:** User A creates `/users/userA/medicines/med-1` before `/users/userA` exists.
6. **ID poisoning:** User A creates `/users/userA/medicines/bad$id!...` (or 200-char ID).
7. **Timestamp forgery:** User A creates `/users/userA/chatMessages/m-1` with client-forged `createdAt`.
8. **Immutable field mutation:** User A updates `ownerId` or `createdAt` on `/users/userA/medicines/med-1`.
9. **Terminal state reversal:** User A updates a `Completed` vaccination back to `Missed`.
10. **Blanket list scraping:** User A queries `/users` or `/users/userB/bloodRequests`.
11. **Value poisoning:** User A updates `units` on a blood request to `9999` or a string.
12. **Test collection write:** Any client attempts to write to `/test/connection`.
