/**
 * Security test specification runner documenting the "Dirty Dozen" payloads
 * expected to fail with PERMISSION_DENIED against firestore.rules.
 *
 * Run against the Firebase Emulator Suite using:
 *   @firebase/rules-unit-testing
 */
export const DIRTY_DOZEN_EXPECTATIONS = [
  { id: 1, name: "Cross-user read", path: "users/userB/medicines/med-1", op: "get", expect: "DENY" },
  { id: 2, name: "Owner spoofing on create", path: "users/userA/appointments/apt-1", op: "create", payload: { ownerId: "userB" }, expect: "DENY" },
  { id: 3, name: "Shadow field injection", path: "users/userA/medicines/med-1", op: "create", payload: { isAdmin: true }, expect: "DENY" },
  { id: 4, name: "Unverified email write", path: "users/userA", op: "create", auth: { email_verified: false }, expect: "DENY" },
  { id: 5, name: "Orphan subcollection write", path: "users/userA/medicines/med-1", op: "create", parentMissing: true, expect: "DENY" },
  { id: 6, name: "ID poisoning", path: "users/userA/medicines/invalid$id", op: "create", expect: "DENY" },
  { id: 7, name: "Timestamp forgery", path: "users/userA/chatMessages/m-1", op: "create", payload: { createdAt: "2020-01-01T00:00:00Z" }, expect: "DENY" },
  { id: 8, name: "Immutable ownerId mutation", path: "users/userA/medicines/med-1", op: "update", payload: { ownerId: "userB" }, expect: "DENY" },
  { id: 9, name: "Terminal state reversal", path: "users/userA/vaccinations/vac-1", op: "update", existingStatus: "Completed", payload: { status: "Missed" }, expect: "DENY" },
  { id: 10, name: "Blanket list scraping", path: "users/userB/bloodRequests", op: "list", expect: "DENY" },
  { id: 11, name: "Value poisoning on units", path: "users/userA/bloodRequests/br-1", op: "update", payload: { units: 9999 }, expect: "DENY" },
  { id: 12, name: "Write to test/connection", path: "test/connection", op: "write", expect: "DENY" },
] as const;
