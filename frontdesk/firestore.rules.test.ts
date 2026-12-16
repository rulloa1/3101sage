/**
 * Security Rules Specification Verification Suite for OYO #90631 Firestore Rules.
 * Documents and validates all 12 "Dirty Dozen" adversarial payloads against the
 * Eight Pillars invariants enforced in firestore.rules.
 */

export interface AdversarialCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actor: 'unauthenticated' | 'guestA' | 'guestB' | 'unverifiedEmailSpoof';
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  enforcedByRule: string;
}

export const DIRTY_DOZEN_CASES: AdversarialCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Session Create',
    operation: 'create',
    path: '/qrSessions/suite-11-anon',
    actor: 'unauthenticated',
    payload: { sessionId: 'suite-11-anon', guestUid: 'anon', suiteId: 11 },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isVerifiedUser() gate requires request.auth != null && email_verified == true',
  },
  {
    id: 2,
    name: 'Identity Spoofing on Create',
    operation: 'create',
    path: '/qrSessions/suite-11-spoof',
    actor: 'guestA',
    payload: { sessionId: 'suite-11-spoof', guestUid: 'guestB', suiteId: 11 },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().guestUid == request.auth.uid',
  },
  {
    id: 3,
    name: 'Self-Approving Door PIN on Create',
    operation: 'create',
    path: '/qrSessions/suite-11-pin',
    actor: 'guestA',
    payload: { sessionId: 'suite-11-pin', guestUid: 'guestA', deskApproved: true, doorPin: '4829#' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: "incoming().deskApproved == false && incoming().doorPin == ''",
  },
  {
    id: 4,
    name: 'Shadow / Ghost Field Injection',
    operation: 'create',
    path: '/qrSessions/suite-11-ghost',
    actor: 'guestA',
    payload: { sessionId: 'suite-11-ghost', guestUid: 'guestA', isVip: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidQrSession() enforces strict keys().hasOnly(...) allowlist',
  },
  {
    id: 5,
    name: 'Cross-Guest PII Read',
    operation: 'get',
    path: '/qrSessions/suite-11-guestA',
    actor: 'guestB',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'allow get restricts PII to isAdmin() || existing().guestUid == request.auth.uid',
  },
  {
    id: 6,
    name: 'Privilege Escalation Update (Door PIN / Approval)',
    operation: 'update',
    path: '/qrSessions/suite-11-guestA',
    actor: 'guestA',
    payload: { deskApproved: true, doorPin: '9999#' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'Guest update action branches exclude deskApproved & doorPin via affectedKeys().hasOnly(...)',
  },
  {
    id: 7,
    name: 'Immutable Field Tampering',
    operation: 'update',
    path: '/qrSessions/suite-11-guestA',
    actor: 'guestA',
    payload: { guestUid: 'guestB' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().guestUid == existing().guestUid && incoming().createdAt == existing().createdAt',
  },
  {
    id: 8,
    name: 'Backdated Timestamp Spoofing',
    operation: 'create',
    path: '/qrSessions/suite-11-ts',
    actor: 'guestA',
    payload: { createdAt: '2020-01-01T00:00:00Z', updatedAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().createdAt == request.time && incoming().updatedAt == request.time',
  },
  {
    id: 9,
    name: 'Resource / ID Poisoning',
    operation: 'create',
    path: `/qrSessions/${'a'.repeat(160)}`,
    actor: 'guestA',
    payload: { lastMessagePreview: 'x'.repeat(2000) },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidId(sessionId) caps ID <= 128 chars; isValidQrSession caps preview <= 240 chars',
  },
  {
    id: 10,
    name: 'Desk Role Impersonation in Chat',
    operation: 'create',
    path: '/qrSessions/suite-11-guestA/messages/msg-1',
    actor: 'guestA',
    payload: { senderUid: 'guestA', senderRole: 'desk', text: 'Your room is free!' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: "senderRole == 'desk' strictly requires isAdmin()",
  },
  {
    id: 11,
    name: 'Terminal State Bypass on Closed Session',
    operation: 'create',
    path: '/qrSessions/suite-11-closed/messages/msg-2',
    actor: 'guestA',
    payload: { senderUid: 'guestA', senderRole: 'guest', text: 'Still messaging after checkout' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: "Master Gate checks parent.data.status != 'closed' for guest writes",
  },
  {
    id: 12,
    name: 'Self-Assigned Admin / Unverified Email Spoof',
    operation: 'create',
    path: '/admins/guestA',
    actor: 'unverifiedEmailSpoof',
    payload: { email: 'RoryUlloa@gmail.com', role: 'admin' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isAdmin() requires request.auth.token.email_verified == true and /admins writes require isAdmin()',
  },
];
