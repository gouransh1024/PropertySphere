export type UserRole =
  | 'admin'
  | 'owner'
  | 'broker'
  | 'prospective_tenant'
  | 'active_tenant'
  | 'facility_manager';

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  phone: string;
  role: UserRole;
  avatarColor: string;
  isActive: boolean;
  createdAt: string;
}

export type PublicUser = Omit<User, 'passwordHash'>;

export interface RefreshTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  revokedAt?: string;
  createdAt: string;
}

export type UnitStatus = 'vacant' | 'listed' | 'reserved' | 'occupied' | 'maintenance';
export type ListingStatus = 'draft' | 'active' | 'paused' | 'leased' | 'archived';
export type InquiryStatus = 'new' | 'contacted' | 'scheduled' | 'closed';
export type VisitStatus = 'requested' | 'confirmed' | 'completed' | 'cancelled';
export type ApplicationStatus = 'submitted' | 'under_review' | 'approved' | 'rejected' | 'withdrawn';
export type LeaseStatus = 'draft' | 'pending_signature' | 'active' | 'expiring' | 'renewed' | 'terminated' | 'expired';
export type RentStatus = 'upcoming' | 'due' | 'partial' | 'paid' | 'overdue' | 'waived';
export type DepositTxType = 'received' | 'held' | 'deduction' | 'refunded';
export type PaymentStatus = 'pending' | 'succeeded' | 'failed' | 'refunded';
export type MaintenancePriority = 'low' | 'medium' | 'high' | 'urgent';
export type MaintenanceStatus = 'open' | 'assigned' | 'in_progress' | 'resolved' | 'closed' | 'cancelled';

export interface Property {
  id: string;
  ownerId: string;
  facilityMgrId?: string;
  name: string;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  latitude: number;
  longitude: number;
  propertyType: 'apartment' | 'villa' | 'commercial' | 'studio' | 'penthouse';
  yearBuilt: number;
  estimatedValue: number;
  amenities: string[];
  description: string;
  imageUrl: string;
  createdAt: string;
}

export interface Unit {
  id: string;
  propertyId: string;
  unitNumber: string;
  floor: number;
  bedrooms: number;
  bathrooms: number;
  areaSqft: number;
  baseRent: number;
  depositAmount: number;
  status: UnitStatus;
  createdAt: string;
}

export interface Listing {
  id: string;
  unitId: string;
  propertyId: string;
  brokerId?: string;
  title: string;
  summary: string;
  askingRent: number;
  depositReq: number;
  availableFrom: string;
  status: ListingStatus;
  furnished: boolean;
  petsAllowed: boolean;
  viewsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ListingHistory {
  id: string;
  listingId: string;
  changedBy: string;
  previousStatus?: ListingStatus;
  newStatus: ListingStatus;
  previousRent?: number;
  newRent?: number;
  note: string;
  createdAt: string;
}

export interface Inquiry {
  id: string;
  listingId: string;
  tenantId: string;
  brokerId?: string;
  message: string;
  preferredMove?: string;
  status: InquiryStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SiteVisit {
  id: string;
  inquiryId?: string;
  listingId: string;
  tenantId: string;
  brokerId?: string;
  scheduledAt: string;
  status: VisitStatus;
  notes?: string;
  createdAt: string;
}

export interface Application {
  id: string;
  listingId: string;
  unitId: string;
  propertyId: string;
  ownerId: string;
  brokerId?: string;
  tenantId: string;
  monthlyIncome: number;
  desiredStart: string;
  termMonths: number;
  occupantCount: number;
  notes?: string;
  status: ApplicationStatus;
  reviewedBy?: string;
  decisionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeaseOccupant {
  fullName: string;
  relationship: string;
  isPrimary: boolean;
}

export interface Lease {
  id: string;
  unitId: string;
  propertyId: string;
  ownerId: string;
  tenantId: string;
  applicationId?: string;
  startDate: string;
  endDate: string;
  monthlyRent: number;
  securityDeposit: number;
  status: LeaseStatus;
  esignEnvelopeId?: string;
  esignSignedAt?: string;
  isSandboxEsign: boolean;
  occupants: LeaseOccupant[];
  createdAt: string;
  updatedAt: string;
}

export interface RentSchedule {
  id: string;
  leaseId: string;
  tenantId: string;
  ownerId: string;
  dueDate: string;
  amountDue: number;
  amountPaid: number;
  lateFee: number;
  status: RentStatus;
  periodLabel: string;
}

export interface DepositLedgerEntry {
  id: string;
  leaseId: string;
  txType: DepositTxType;
  amount: number;
  reason: string;
  recordedBy: string;
  createdAt: string;
}

export interface Payment {
  id: string;
  leaseId: string;
  rentScheduleId?: string;
  payerId: string;
  ownerId: string;
  amount: number;
  currency: string;
  purpose: 'rent' | 'deposit' | 'late_fee' | 'maintenance';
  provider: string;
  providerRef: string;
  idempotencyKey: string;
  status: PaymentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface MaintenanceRequest {
  id: string;
  propertyId: string;
  unitId: string;
  ownerId: string;
  leaseId?: string;
  reportedBy: string;
  assignedTo?: string;
  title: string;
  description: string;
  category: 'plumbing' | 'electrical' | 'hvac' | 'appliance' | 'structural' | 'security' | 'cleaning';
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  estimatedCost: number;
  actualCost?: number;
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentRecord {
  id: string;
  entityType: 'property' | 'unit' | 'application' | 'lease' | 'maintenance' | 'payment';
  entityId: string;
  uploadedBy: string;
  ownerId?: string;
  tenantId?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  category: string;
  isPrivate: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId?: string;
  actorRole?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  requestId?: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  title: string;
  message: string;
  channel: 'in_app' | 'email_sandbox' | 'sms_sandbox';
  read: boolean;
  createdAt: string;
}

export interface DatabaseSchema {
  users: User[];
  refreshTokens: RefreshTokenRecord[];
  properties: Property[];
  units: Unit[];
  listings: Listing[];
  listingHistory: ListingHistory[];
  inquiries: Inquiry[];
  siteVisits: SiteVisit[];
  applications: Application[];
  leases: Lease[];
  rentSchedules: RentSchedule[];
  depositLedger: DepositLedgerEntry[];
  payments: Payment[];
  maintenanceRequests: MaintenanceRequest[];
  documents: DocumentRecord[];
  auditLogs: AuditLog[];
  notifications: NotificationRecord[];
}
