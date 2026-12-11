# Daily Socializor — Security Specification

## 1. Data Invariants
1. **Owner-Only Preferences**: `/users/{userId}` documents belong strictly to `request.auth.uid == userId` and never expose PII (`email`, `phone`, `address`) to other users.
2. **Owner-Only Saved Articles**: `/users/{userId}/bookmarks/{bookmarkId}` can only be read, listed, created, or deleted by `request.auth.uid == userId`, with `ownerId == request.auth.uid` enforced on both writes and list queries.
3. **Verified Comment Authorship**: `/comments/{commentId}` creation requires an authenticated user with `email_verified == true` and `authorId == request.auth.uid`.
4. **Immutable Ownership & Timestamps**: `createdAt`, `authorId`, `articleId`, and `ownerId` cannot be mutated after creation; timestamps must equal `request.time`.
5. **Bounded Payloads**: Every string field has strict `.size()` bounds and every document ID matches `^[a-zA-Z0-9_\-]+$` (<= 128 chars).

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Cross-user preference read**: User B attempts `get(/users/userA)`.
2. **Cross-user preference write**: User B writes `/users/userA` with `uid: "userB"`.
3. **Shadow field on preferences**: User A creates `/users/userA` with extra field `isAdmin: true`.
4. **Unverified email comment**: Authenticated user with `email_verified: false` creates `/comments/c1`.
5. **Spoofed comment author**: User A creates `/comments/c2` with `authorId: "userB"`.
6. **Oversized comment body**: User A creates `/comments/c3` with 2,500-char `body` (> 1000 limit).
7. **Malicious document ID**: User A creates `/comments/../../etc/passwd` (fails `isValidId`).
8. **Client-forged timestamp**: User A creates `/comments/c4` with `createdAt` in the past instead of `request.time`.
9. **Unauthorized comment edit**: User B updates `/comments/c1` owned by User A.
10. **Immutable field tampering**: User A updates `/comments/c1` changing `articleId` or `createdAt`.
11. **Cross-user bookmark list**: User B lists `/users/userA/bookmarks`.
12. **Unbounded categories array**: User A writes `/users/userA` with 25 entries in `preferredCategories` (> 8 limit).
