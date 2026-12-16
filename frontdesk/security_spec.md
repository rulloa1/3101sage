# Security Specification — OYO #90631 QR Check-In & Desk Chat

## 1. Data Invariants
1. **Master Source of Truth**: Every message under `/qrSessions/{sessionId}/messages/{messageId}` belongs to an existing parent `/qrSessions/{sessionId}` document. Access is derived strictly from the parent's `guestUid` or verified admin status.
2. **PII Isolation**: Guest PII (`guestName`, `guestPhone`, `guestEmail`, `doorPin`) is readable ONLY by the owning guest (`guestUid == request.auth.uid`) or verified Front Desk admins (`isAdmin()`). Unauthenticated users and other guests receive `PERMISSION_DENIED`.
3. **Tiered Identity & Desk-Only Privileges**: Guests can never set `deskApproved: true`, assign a `doorPin`, send `senderRole: 'desk'` messages, or modify `/admins/{adminId}`. Only verified Front Desk admins can approve check-ins, issue PINs, and reply as `'desk'`.
4. **Terminal State Locking**: Once a `QrSession` reaches `status == 'closed'`, guests cannot modify the session or append new messages. Only an admin can reopen or edit a closed session.
5. **Strict Schema & Immutability**: `sessionId`, `guestUid`, and `createdAt` are immutable after creation. All strings enforce bounded `.size()`, all IDs match `^[a-zA-Z0-9_\-]+$`, and all timestamps must equal `request.time`.
6. **Atomicity Guarantee**: Creating a chat message under `/qrSessions/{sessionId}/messages/{messageId}` requires atomically updating the parent `QrSession`'s `updatedAt == request.time` in the same batch (`getAfter(...)`).

## 2. The "Dirty Dozen" Adversarial Payloads (All MUST Return `PERMISSION_DENIED`)
1. **Unauthenticated Session Create**: Creating `/qrSessions/suite-11-anon` without `request.auth`.
2. **Identity Spoofing on Create**: Guest `uid-A` creating `/qrSessions/suite-11-spoof` with `guestUid: "uid-B"`.
3. **Self-Approving Door PIN on Create**: Guest creating a session with `deskApproved: true` or `doorPin: "4829#"`.
4. **Shadow / Ghost Field Injection**: Guest creating or updating a session with an undeclared field `isVip: true`.
5. **Cross-Guest PII Read**: Guest `uid-B` attempting `get` or `list` on Guest `uid-A`'s `/qrSessions/{sessionId}`.
6. **Privilege Escalation Update**: Guest attempting to update `deskApproved` or `doorPin` on their own session.
7. **Immutable Field Tampering**: Guest attempting to change `guestUid` or `createdAt` during an update.
8. **Backdated Timestamp Spoofing**: Sending a client-crafted `createdAt` or `updatedAt` that does not equal `request.time`.
9. **Resource / ID Poisoning**: Creating a session with a 200-char ID or a 5,000-char `lastMessagePreview`.
10. **Desk Role Impersonation**: Guest creating a chat message with `senderRole: "desk"`.
11. **Terminal State Bypass**: Guest updating or posting a message to a session where `status == "closed"`.
12. **Self-Assigned Admin**: Non-admin user creating `/admins/{theirUid}` with `role: "admin"` or spoofed unverified email token.
