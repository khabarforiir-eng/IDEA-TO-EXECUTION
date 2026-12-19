# Security Specification — I2E Lifecycle Management System

## 1. Data Invariants
1. **Owner-Isolated Workspace**: Every `projects/{projectId}` and `methodologyVersions/{versionId}` document belongs to an immutable `ownerId == request.auth.uid`.
2. **Master Gate Sync**: Every subcollection document inside `projects/{projectId}/**` checks `get(/databases/$(database)/documents/projects/$(projectId)).data.ownerId == request.auth.uid` (or `isAdmin()`), ensuring instant revocation if parent ownership changes or parent is deleted.
3. **Email Verification Required**: All writes require `request.auth.token.email_verified == true`.
4. **Strict Immutability**: `ownerId`, `projectId`, and `createdAt` can never be mutated on update.
5. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time`.
6. **Audit Log Immutability**: `auditLogs` are strictly append-only (`update` and `delete` forbidden for non-admins).
7. **Terminal Project Locking**: Once a project reaches `status == 'closed'`, non-admin updates are blocked.
8. **AI Authority Ceiling**: In `methodologyVersions`, `aiMaxLevel` can only be `AI-1`, `AI-2`, or `AI-3` (`AI-4` autonomous decision-making is prohibited by I2E-MTH-001 Chapter 7.2).

## 2. The Dirty Dozen Adversarial Payloads
1. **Identity Spoofing on Create**: `projects/p1` with `ownerId: "victim_uid"` while signed in as `attacker_uid` → `PERMISSION_DENIED`.
2. **Unverified Email Write**: `projects/p1` created with `email_verified: false` → `PERMISSION_DENIED`.
3. **Shadow Field Injection**: `projects/p1` with extra field `isApprovedByBoard: true` → `PERMISSION_DENIED`.
4. **ID Poisoning**: Document path `/projects/` with 200-char ID or invalid characters `../bad` → `PERMISSION_DENIED`.
5. **Client Timestamp Forgery**: `createdAt` set to a past client date instead of `request.time` → `PERMISSION_DENIED`.
6. **Subcollection Orphan Write**: Creating `/projects/nonexistent/risks/r1` → `PERMISSION_DENIED`.
7. **Cross-Tenant List Scraping**: `list` on `/projects` without `where('ownerId', '==', uid)` → `PERMISSION_DENIED`.
8. **Immutable Field Mutation**: Updating `projects/p1.methodologyVersionId` or `ownerId` → `PERMISSION_DENIED`.
9. **AI-4 Privilege Escalation**: Setting `methodologyVersions/v1.aiMaxLevel = "AI-4"` → `PERMISSION_DENIED`.
10. **Audit Log Tampering**: Updating or deleting an existing `/projects/p1/auditLogs/l1` entry → `PERMISSION_DENIED`.
11. **Value Poisoning on Update**: Updating `risks/r1.probability = 99` or `score = 500` → `PERMISSION_DENIED`.
12. **PII Leak**: Reading `/users/other_uid/private/profile` as a non-owner → `PERMISSION_DENIED`.
