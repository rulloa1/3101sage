export type SuiteStatus = 'clean' | 'cleaning' | 'dirty' | 'occupied' | 'maint';

export type WingId = '1-8' | '9-16' | '17-32' | 'garage';

export type PropertySide = 'oyo' | 'garage';

export type BuildingId = 'north' | 'south' | 'garage';

export type MapFacilityId = BuildingId;

export type NavRoute =
  | 'front-desk'
  | 'housekeeping'
  | 'reservations'
  | 'messages'
  | 'cash-folios'
  | 'property-audit'
  | 'maint-dnd'
  | 'guest-checkin'
  | 'keycard-slip'
  | 'shift-report'
  | 'property-map'
  | 'owner-showcase'
  | 'guest-portal'
  | 'copilot';

export type CopilotRoleId = 'concierge' | 'analyst' | 'dispatcher' | 'drafter';

export type CopilotModelId = 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';

export interface CopilotMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  time: string;
  model?: CopilotModelId;
  isError?: boolean;
}

export interface CopilotPersona {
  id: CopilotRoleId;
  title: string;
  shortTitle: string;
  subtitle: string;
  icon: string;
  defaultModel: CopilotModelId;
  welcomeMessage: string;
  quickPrompts: string[];
}

export interface Suite {
  id: number;
  wing: WingId;
  side?: PropertySide;
  building?: BuildingId;
  type: string;
  rate: number;
  status: SuiteStatus;
  note: string;
  guestName?: string;
  internalNote?: string;
}

export interface HousekeepingTask {
  id: number;
  wing: WingId;
  type: string;
  status: 'dirty' | 'cleaning' | 'clean';
  priority: 'normal' | 'high';
  note: string;
  staff: string;
}

export interface Reservation {
  id: string;
  guest: string;
  dates: string;
  nights: number;
  channel: string;
  roomType: string;
  suite: string;
  suiteId?: number;
  suiteState: 'ready' | 'dirty' | 'occupied' | 'unassigned';
  total: string;
  group: 'arrivals' | 'inhouse';
  note: string;
}

export interface FolioLineItem {
  id: string;
  label: string;
  oyoLabel?: string;
  amount: number;
  time: string;
  kind: 'transfer_out' | 'transfer_in' | 'adjustment';
  linkedSuiteId?: number;
  internalOnly?: boolean;
}

export interface Folio {
  id: number;
  side?: PropertySide;
  suiteType: string;
  guest: string;
  nights: number;
  rate: number;
  paid: number;
  method: string;
  hold: boolean;
  adjustments?: FolioLineItem[];
  internalTransferNote?: string;
  closedByTransferTo?: number;
}

export interface InternalTransferRecord {
  id: string;
  guestName: string;
  fromSuiteId: number;
  fromSide: PropertySide;
  toSuiteId: number;
  toSide: PropertySide;
  amountTransferred: number;
  holdTransferred: boolean;
  reason: string;
  internalOnly: boolean;
  time: string;
  actor: string;
}

export interface MaintTicket {
  id: number;
  suiteType: string;
  wing: WingId;
  kind: 'maint' | 'dnd';
  priority: 'Urgent' | 'Privacy' | 'Standard' | 'Resolved';
  issue: string;
  owner: string;
  reported: string;
  note: string;
  resolved: boolean;
}

export interface ChatMessage {
  from: 'guest' | 'desk';
  text: string;
  time: string;
}

export interface MessageThread {
  id: string;
  suiteId?: number;
  title: string;
  subtitle: string;
  tag: string;
  tagClass: string;
  preview: string;
  unread?: boolean;
  messages: ChatMessage[];
}

export interface AuditEvent {
  time: string;
  area: string;
  event: string;
  actor: string;
  state: 'verified' | 'exception';
  internalOnly?: boolean;
}

export interface KeycardSlipDraft {
  suiteId: number;
  guestName: string;
  doorPin: string;
  checkout: string;
  includeQr: boolean;
  includeContacts: boolean;
}

export interface CheckInPrefill {
  suiteId?: number;
  guestName?: string;
  nights?: number;
  channel?: string;
}
