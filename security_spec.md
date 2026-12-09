# Firestore Security Specification — Ngaran Tayam Boros Kadazandusun

## 1. Data Invariants
1. **Identity & Email Verification**: All client writes require `request.auth != null` and `request.auth.token.email_verified == true` (Google Sign-In only).
2. **RBAC / Bootstrapped Admin**: Admin access is granted strictly to UIDs present in `/admins/{uid}` OR the verified bootstrapped admin email (`joevenea@gmail.com` with `email_verified == true`). Students cannot self-assign `role: 'admin'` on `/users/{userId}` or create `/admins/{uid}`.
3. **PII Isolation (Split Collection)**: Email addresses are never stored on `/users/{userId}`. Verified emails live exclusively in `/users/{userId}/private/info`, readable and writable only by the account owner (`userId == request.auth.uid`) or Admin.
4. **Master Gate & Relational Integrity**:
   - `/users/{userId}/private/info` requires the parent `/users/{userId}` document to exist (`exists(...)` or `existsAfter(...)` during atomic batch registration).
   - `/gameSessions/{sessionId}` requires `uid == request.auth.uid` on create and verifies the player's `/users/{uid}` profile exists (`exists(...)` or `existsAfter(...)`).
5. **Immutable & Terminal Fields**:
   - `uid` and `createdAt` are immutable across all updates.
   - `createdAt` and `updatedAt` must equal `request.time`.
   - `gameSessions` have terminal `status == 'completed'`; students cannot update or delete completed scorecards after submission (only Admin may delete/moderate).
6. **Query & Boundary Safety**:
   - All `allow list` rules explicitly evaluate `resource.data.uid == request.auth.uid || isAdmin()`. No blanket `isSignedIn()` reads or lists exist.
   - Every document ID path variable is guarded with `isValidId()` (`<= 128` chars, `^[a-zA-Z0-9_\-]+$`), and all strings/numbers enforce explicit bounds.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Privilege Escalation (User Profile)**: Student (`murid1@gmail.com`) attempts `setDoc('/users/murid1', { ..., role: 'admin' })` -> **MUST DENY**.
2. **Role Tampering via Update**: Student attempts `updateDoc('/users/murid1', { role: 'admin', updatedAt: serverTimestamp() })` -> **MUST DENY**.
3. **Shadow / Ghost Field Injection**: Student creates `/users/murid1` with an extra field `isVerified: true` -> **MUST DENY**.
4. **Cross-Owner Impersonation**: Student A attempts `create` on `/gameSessions/sess_1` with `uid: 'student_B'` -> **MUST DENY**.
5. **Unverified Email Spoofing (Admin Bypass)**: Attacker signs in with token `{ email: 'joevenea@gmail.com', email_verified: false }` and tries to list `/gameSessions` or `/users` -> **MUST DENY**.
6. **PII Cross-Read**: Student A attempts `getDoc('/users/student_B/private/info')` -> **MUST DENY**.
7. **Blanket Collection Scrape (`list` Delegation Check)**: Student A runs un-filtered `getDocs(collection(db, 'gameSessions'))` without `where('uid', '==', 'student_A')` -> **MUST DENY**.
8. **Invalid Score / Resource Poisoning**: Student submits `/gameSessions/sess_bad` with `score: 9999999` or `studentName` > 80 chars -> **MUST DENY**.
9. **Path ID Poisoning**: Attacker writes to `/gameSessions/../../bad$id!` or a 200-char ID -> **MUST DENY**.
10. **Terminal Score Tampering**: Student tries to `updateDoc` their own completed `/gameSessions/sess_1` to inflate `score` -> **MUST DENY**.
11. **Timestamp Forgery / Immutable Field Mutation**: Student sets `createdAt` to a client `Timestamp` in the past or alters `createdAt` during profile update -> **MUST DENY**.
12. **Admin Escalation Direct Write**: Non-admin student tries to `setDoc('/admins/student_A', { uid: 'student_A', ... })` -> **MUST DENY**.

## 3. Verification Runner
See `firestore.rules.test.ts` (and static ESLint `@firebase/eslint-plugin-security-rules` checks via `eslint.config.js`).
