# Splitwise Club Security Specification

## Data Invariants

1. **No Stored Balances**: Net balances, simplified debt transfers, and category spending summaries are computed dynamically from `groups/{groupId}/transactions` inside `src/domain/balanceMath.ts`.
2. **PII Isolation**: User email addresses exist solely under `users/{uid}` and are readable only by `request.auth.uid == uid`. List queries on `users` are denied.
3. **Membership-Gated Access**: A user can read or write a group, its members, and its transactions only if their UID is present in `groups/{groupId}.memberUids`.
4. **Atomic Invite Code Joining**: `inviteCodes/{code}` supports point `get` lookups only (no `list`). Joining a group requires updating `memberUids` and creating `groups/{groupId}/members/{uid}` in the same batch (`existsAfter`).
5. **Exact Integer Money**: All transaction amounts (`amountPaise`) and split entries (`splits[].paise`) are non-negative integers with strict upper bounds (`<= 1,000,000,000` paise / `₹1 crore`).
6. **Immutable Metadata**: `currency`, `inviteCode`, `adminUid`, `createdByUid`, `createdAt`, and `joinedAt` cannot be modified after creation.

## Dirty Dozen Rejection Cases

1. Reading another user's `users/{otherUid}` profile (PII leak) → DENIED.
2. Listing all documents in `users` → DENIED.
3. Listing all documents in `inviteCodes` → DENIED.
4. Reading a group or its transactions when caller is not in `memberUids` → DENIED.
5. Creating a group with `adminUid` set to another user's UID → DENIED.
6. Injecting a shadow field (e.g. `isAdmin: true`) into a group, member, or transaction → DENIED via `hasOnly`.
7. Creating a group with `currency: "USD"` instead of `"INR"` → DENIED.
8. Creating a transaction with a floating-point or negative `amountPaise` → DENIED.
9. Creating a transaction with a malformed `date` string (not `YYYY-MM-DD`) → DENIED.
10. Modifying `createdByUid` or `createdAt` during a transaction update → DENIED.
11. Self-promoting a joining member's `role` to `"admin"` → DENIED.
12. Deleting a group as a non-admin member → DENIED.

## Production Hardening Note

For club demos using Email/Password signup without immediate inbox verification, rules check `request.auth != null`. Before broad production rollout, consider adding `&& request.auth.token.email_verified == true` for write operations on email-password accounts, and review the rules in the Firebase Console.
