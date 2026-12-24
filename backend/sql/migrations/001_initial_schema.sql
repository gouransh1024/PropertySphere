-- ==============================================================================
-- PropertySphere — PostgreSQL Relational Schema Migration 001
-- Assessment 03: Ownership, Units, Listing History, Applications, Leases,
-- Occupants, Rent Schedules, Deposits, Payments, Maintenance & Audit Logs
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- Enumerations
CREATE TYPE user_role AS ENUM (
  'admin',
  'owner',
  'broker',
  'prospective_tenant',
  'active_tenant',
  'facility_manager'
);

CREATE TYPE unit_status AS ENUM ('vacant', 'listed', 'reserved', 'occupied', 'maintenance');
CREATE TYPE listing_status AS ENUM ('draft', 'active', 'paused', 'leased', 'archived');
CREATE TYPE inquiry_status AS ENUM ('new', 'contacted', 'scheduled', 'closed');
CREATE TYPE visit_status AS ENUM ('requested', 'confirmed', 'completed', 'cancelled');
CREATE TYPE application_status AS ENUM ('submitted', 'under_review', 'approved', 'rejected', 'withdrawn');
CREATE TYPE lease_status AS ENUM ('draft', 'pending_signature', 'active', 'expiring', 'renewed', 'terminated', 'expired');
CREATE TYPE rent_status AS ENUM ('upcoming', 'due', 'partial', 'paid', 'overdue', 'waived');
CREATE TYPE deposit_tx_type AS ENUM ('received', 'held', 'deduction', 'refunded');
CREATE TYPE payment_status AS ENUM ('pending', 'succeeded', 'failed', 'refunded');
CREATE TYPE maintenance_priority AS ENUM ('low', 'medium', 'high', 'urgent');
CREATE TYPE maintenance_status AS ENUM ('open', 'assigned', 'in_progress', 'resolved', 'closed', 'cancelled');

-- Users & Auth Sessions (Refresh Token Rotation & Revocation)
CREATE TABLE users (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email           TEXT NOT NULL UNIQUE,
  password_hash   TEXT NOT NULL,
  full_name       TEXT NOT NULL,
  phone           TEXT,
  role            user_role NOT NULL DEFAULT 'prospective_tenant',
  avatar_color    TEXT NOT NULL DEFAULT '#a78bfa',
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE refresh_tokens (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash      TEXT NOT NULL UNIQUE,
  expires_at      TIMESTAMPTZ NOT NULL,
  revoked_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_refresh_tokens_user ON refresh_tokens(user_id);

-- Properties & Ownership
CREATE TABLE properties (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id        UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  facility_mgr_id UUID REFERENCES users(id) ON DELETE SET NULL,
  name            TEXT NOT NULL,
  address_line1   TEXT NOT NULL,
  city            TEXT NOT NULL,
  state           TEXT NOT NULL,
  postal_code     TEXT NOT NULL,
  country         TEXT NOT NULL DEFAULT 'India',
  latitude        NUMERIC(9,6) NOT NULL,
  longitude       NUMERIC(9,6) NOT NULL,
  property_type   TEXT NOT NULL CHECK (property_type IN ('apartment', 'villa', 'commercial', 'studio', 'penthouse')),
  year_built      INT CHECK (year_built >= 1900 AND year_built <= 2100),
  estimated_value NUMERIC(14,2) NOT NULL CHECK (estimated_value >= 0),
  amenities       TEXT[] NOT NULL DEFAULT '{}',
  description     TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_properties_owner ON properties(owner_id);
CREATE INDEX idx_properties_geo ON properties(latitude, longitude);
CREATE INDEX idx_properties_city ON properties(city);

-- Units
CREATE TABLE units (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id     UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  unit_number     TEXT NOT NULL,
  floor           INT NOT NULL DEFAULT 1,
  bedrooms        INT NOT NULL CHECK (bedrooms >= 0),
  bathrooms       NUMERIC(3,1) NOT NULL CHECK (bathrooms >= 0),
  area_sqft       INT NOT NULL CHECK (area_sqft > 0),
  base_rent       NUMERIC(12,2) NOT NULL CHECK (base_rent > 0),
  deposit_amount  NUMERIC(12,2) NOT NULL CHECK (deposit_amount >= 0),
  status          unit_status NOT NULL DEFAULT 'vacant',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(property_id, unit_number)
);
CREATE INDEX idx_units_property ON units(property_id);
CREATE INDEX idx_units_status ON units(status);

-- Listings & Listing History
CREATE TABLE listings (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id         UUID NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  broker_id       UUID REFERENCES users(id) ON DELETE SET NULL,
  title           TEXT NOT NULL,
  summary         TEXT NOT NULL,
  asking_rent     NUMERIC(12,2) NOT NULL CHECK (asking_rent > 0),
  deposit_req     NUMERIC(12,2) NOT NULL CHECK (deposit_req >= 0),
  available_from  DATE NOT NULL,
  status          listing_status NOT NULL DEFAULT 'active',
  furnished       BOOLEAN NOT NULL DEFAULT FALSE,
  pets_allowed    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_listings_status ON listings(status);
CREATE INDEX idx_listings_broker ON listings(broker_id);
CREATE INDEX idx_listings_rent ON listings(asking_rent);

CREATE TABLE listing_history (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id      UUID NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  changed_by      UUID NOT NULL REFERENCES users(id),
  previous_status listing_status,
  new_status      listing_status NOT NULL,
  previous_rent   NUMERIC(12,2),
  new_rent        NUMERIC(12,2),
  note            TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Inquiries & Site Visits
CREATE TABLE inquiries (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id      UUID NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  tenant_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  broker_id       UUID REFERENCES users(id) ON DELETE SET NULL,
  message         TEXT NOT NULL,
  preferred_move  DATE,
  status          inquiry_status NOT NULL DEFAULT 'new',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_inquiries_tenant ON inquiries(tenant_id);
CREATE INDEX idx_inquiries_broker ON inquiries(broker_id);

CREATE TABLE site_visits (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inquiry_id      UUID REFERENCES inquiries(id) ON DELETE SET NULL,
  listing_id      UUID NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  tenant_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  broker_id       UUID REFERENCES users(id) ON DELETE SET NULL,
  scheduled_at    TIMESTAMPTZ NOT NULL,
  status          visit_status NOT NULL DEFAULT 'requested',
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Rental Applications (Prevent duplicate active applications per tenant + listing)
CREATE TABLE applications (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id      UUID NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  unit_id         UUID NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  tenant_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  monthly_income  NUMERIC(12,2) NOT NULL CHECK (monthly_income >= 0),
  desired_start   DATE NOT NULL,
  term_months     INT NOT NULL CHECK (term_months BETWEEN 1 AND 60),
  occupant_count  INT NOT NULL CHECK (occupant_count BETWEEN 1 AND 12),
  notes           TEXT,
  status          application_status NOT NULL DEFAULT 'submitted',
  reviewed_by     UUID REFERENCES users(id) ON DELETE SET NULL,
  decision_note   TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uq_active_application_per_tenant_listing
  ON applications(listing_id, tenant_id)
  WHERE status IN ('submitted', 'under_review', 'approved');

-- Leases & Occupants
-- CRITICAL DOMAIN INVARIANT (Assessment 15 & Capstone Challenge):
-- A unit CANNOT have overlapping active/pending_signature/expiring leases.
CREATE TABLE leases (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id           UUID NOT NULL REFERENCES units(id) ON DELETE RESTRICT,
  owner_id          UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  tenant_id         UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  application_id    UUID REFERENCES applications(id) ON DELETE SET NULL,
  start_date        DATE NOT NULL,
  end_date          DATE NOT NULL,
  monthly_rent      NUMERIC(12,2) NOT NULL CHECK (monthly_rent > 0),
  security_deposit  NUMERIC(12,2) NOT NULL CHECK (security_deposit >= 0),
  status            lease_status NOT NULL DEFAULT 'draft',
  esign_envelope_id TEXT,
  esign_signed_at   TIMESTAMPTZ,
  is_sandbox_esign  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_date > start_date),
  CONSTRAINT no_overlapping_active_leases EXCLUDE USING gist (
    unit_id WITH =,
    daterange(start_date, end_date, '[]') WITH &&
  ) WHERE (status IN ('pending_signature', 'active', 'expiring'))
);
CREATE INDEX idx_leases_unit ON leases(unit_id);
CREATE INDEX idx_leases_tenant ON leases(tenant_id);
CREATE INDEX idx_leases_owner ON leases(owner_id);

CREATE TABLE lease_occupants (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lease_id        UUID NOT NULL REFERENCES leases(id) ON DELETE CASCADE,
  full_name       TEXT NOT NULL,
  relationship    TEXT NOT NULL,
  is_primary      BOOLEAN NOT NULL DEFAULT FALSE
);

-- Rent Schedules & Deposits
CREATE TABLE rent_schedules (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lease_id        UUID NOT NULL REFERENCES leases(id) ON DELETE CASCADE,
  tenant_id       UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  due_date        DATE NOT NULL,
  amount_due      NUMERIC(12,2) NOT NULL CHECK (amount_due > 0),
  amount_paid     NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (amount_paid >= 0),
  late_fee        NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (late_fee >= 0),
  status          rent_status NOT NULL DEFAULT 'upcoming',
  period_label    TEXT NOT NULL,
  UNIQUE(lease_id, due_date)
);
CREATE INDEX idx_rent_status_due ON rent_schedules(status, due_date);

CREATE TABLE deposit_ledger (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lease_id        UUID NOT NULL REFERENCES leases(id) ON DELETE CASCADE,
  tx_type         deposit_tx_type NOT NULL,
  amount          NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  reason          TEXT NOT NULL,
  recorded_by     UUID NOT NULL REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Payments (Idempotency Key + Sandbox Webhook Verification)
CREATE TABLE payments (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lease_id          UUID NOT NULL REFERENCES leases(id) ON DELETE RESTRICT,
  rent_schedule_id  UUID REFERENCES rent_schedules(id) ON DELETE SET NULL,
  payer_id          UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  amount            NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  currency          TEXT NOT NULL DEFAULT 'INR',
  purpose           TEXT NOT NULL CHECK (purpose IN ('rent', 'deposit', 'late_fee', 'maintenance')),
  provider          TEXT NOT NULL DEFAULT 'sandbox-pay',
  provider_ref      TEXT,
  idempotency_key   TEXT NOT NULL UNIQUE,
  status            payment_status NOT NULL DEFAULT 'pending',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_payments_lease ON payments(lease_id);
CREATE INDEX idx_payments_payer ON payments(payer_id);

-- Maintenance Requests
CREATE TABLE maintenance_requests (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id     UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  unit_id         UUID NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  lease_id        UUID REFERENCES leases(id) ON DELETE SET NULL,
  reported_by     UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  assigned_to     UUID REFERENCES users(id) ON DELETE SET NULL,
  title           TEXT NOT NULL,
  description     TEXT NOT NULL,
  category        TEXT NOT NULL CHECK (category IN ('plumbing', 'electrical', 'hvac', 'appliance', 'structural', 'security', 'cleaning')),
  priority        maintenance_priority NOT NULL DEFAULT 'medium',
  status          maintenance_status NOT NULL DEFAULT 'open',
  estimated_cost  NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (estimated_cost >= 0),
  actual_cost     NUMERIC(12,2) CHECK (actual_cost IS NULL OR actual_cost >= 0),
  resolution_note TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_maintenance_status ON maintenance_requests(status);
CREATE INDEX idx_maintenance_assigned ON maintenance_requests(assigned_to);

-- Protected Documents
CREATE TABLE documents (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type     TEXT NOT NULL CHECK (entity_type IN ('property', 'unit', 'application', 'lease', 'maintenance', 'payment')),
  entity_id       UUID NOT NULL,
  uploaded_by     UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  owner_id        UUID REFERENCES users(id) ON DELETE SET NULL,
  tenant_id       UUID REFERENCES users(id) ON DELETE SET NULL,
  file_name       TEXT NOT NULL,
  mime_type       TEXT NOT NULL,
  size_bytes      INT NOT NULL CHECK (size_bytes > 0),
  storage_key     TEXT NOT NULL UNIQUE,
  category        TEXT NOT NULL,
  is_private      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_documents_entity ON documents(entity_type, entity_id);

-- Audit Logs (Immutable record of critical state transitions & security events)
CREATE TABLE audit_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id        UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_role      TEXT,
  action          TEXT NOT NULL,
  resource_type   TEXT NOT NULL,
  resource_id     TEXT,
  request_id      TEXT,
  details         JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at DESC);
