import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { env } from '../config/env';
import { datesOverlap, getDb, newId, pushNotification, recordAudit, saveDb } from '../db/store';
import { authenticate, requireRoles } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

export const lifecycleRouter = Router();

// ------------------------------------------------------------------
// INQUIRIES & SITE VISITS
// ------------------------------------------------------------------
lifecycleRouter.get('/inquiries', authenticate, (req, res) => {
  const db = getDb();
  const role = req.user!.role;
  let items = db.inquiries;

  if (role === 'prospective_tenant' || role === 'active_tenant') {
    items = items.filter((i) => i.tenantId === req.user!.id);
  } else if (role === 'broker') {
    items = items.filter((i) => i.brokerId === req.user!.id);
  } else if (role === 'owner') {
    const ownPropIds = new Set(db.properties.filter((p) => p.ownerId === req.user!.id).map((p) => p.id));
    const lstIds = new Set(db.listings.filter((l) => ownPropIds.has(l.propertyId)).map((l) => l.id));
    items = items.filter((i) => lstIds.has(i.listingId));
  } else if (role !== 'admin') {
    items = [];
  }

  res.json({
    data: items.map((i) => ({
      ...i,
      listingTitle: db.listings.find((l) => l.id === i.listingId)?.title ?? 'Listing',
      tenantName: db.users.find((u) => u.id === i.tenantId)?.fullName ?? 'Tenant',
      brokerName: db.users.find((u) => u.id === i.brokerId)?.fullName ?? 'Unassigned',
    })),
  });
});

lifecycleRouter.post('/inquiries', authenticate, requireRoles('prospective_tenant', 'active_tenant', 'admin'), (req, res, next) => {
  try {
    const body = z.object({
      listingId: z.string().min(1),
      message: z.string().min(5).max(1000),
      preferredMove: z.string().optional(),
    }).parse(req.body);

    const db = getDb();
    const listing = db.listings.find((l) => l.id === body.listingId && l.status === 'active');
    if (!listing) throw new AppError(404, 'LISTING_NOT_FOUND', 'Active listing not found.');

    const now = new Date().toISOString();
    const inquiry = {
      id: newId('inq'),
      listingId: listing.id,
      tenantId: req.user!.id,
      brokerId: listing.brokerId,
      message: body.message,
      preferredMove: body.preferredMove,
      status: 'new' as const,
      createdAt: now,
      updatedAt: now,
    };
    db.inquiries.unshift(inquiry);
    if (listing.brokerId) {
      pushNotification(listing.brokerId, 'New Property Inquiry', `${req.user!.fullName} inquired about "${listing.title}".`);
    }
    saveDb();
    res.status(201).json({ data: inquiry });
  } catch (err) {
    next(err);
  }
});

lifecycleRouter.patch('/inquiries/:id', authenticate, requireRoles('broker', 'owner', 'admin'), (req, res, next) => {
  try {
    const body = z.object({ status: z.enum(['new', 'contacted', 'scheduled', 'closed']) }).parse(req.body);
    const db = getDb();
    const inq = db.inquiries.find((i) => i.id === req.params.id);
    if (!inq) throw new AppError(404, 'NOT_FOUND', 'Inquiry not found.');
    if (req.user!.role === 'broker' && inq.brokerId !== req.user!.id) {
      throw new AppError(403, 'FORBIDDEN', 'You can only update your assigned inquiries.');
    }
    inq.status = body.status;
    inq.updatedAt = new Date().toISOString();
    saveDb();
    res.json({ data: inq });
  } catch (err) {
    next(err);
  }
});

lifecycleRouter.get('/visits', authenticate, (req, res) => {
  const db = getDb();
  let items = db.siteVisits;
  if (req.user!.role === 'prospective_tenant' || req.user!.role === 'active_tenant') {
    items = items.filter((v) => v.tenantId === req.user!.id);
  } else if (req.user!.role === 'broker') {
    items = items.filter((v) => v.brokerId === req.user!.id);
  } else if (req.user!.role === 'owner') {
    const ownPropIds = new Set(db.properties.filter((p) => p.ownerId === req.user!.id).map((p) => p.id));
    const lstIds = new Set(db.listings.filter((l) => ownPropIds.has(l.propertyId)).map((l) => l.id));
    items = items.filter((v) => lstIds.has(v.listingId));
  } else if (req.user!.role !== 'admin') {
    items = [];
  }

  res.json({
    data: items.map((v) => ({
      ...v,
      listingTitle: db.listings.find((l) => l.id === v.listingId)?.title ?? 'Listing',
      tenantName: db.users.find((u) => u.id === v.tenantId)?.fullName ?? 'Tenant',
    })),
  });
});

lifecycleRouter.post('/visits', authenticate, requireRoles('prospective_tenant', 'active_tenant', 'broker', 'admin'), (req, res, next) => {
  try {
    const body = z.object({
      listingId: z.string().min(1),
      inquiryId: z.string().optional(),
      scheduledAt: z.string().min(8),
      notes: z.string().max(500).optional(),
    }).parse(req.body);
    const db = getDb();
    const listing = db.listings.find((l) => l.id === body.listingId);
    if (!listing) throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found.');

    const visit = {
      id: newId('vis'),
      inquiryId: body.inquiryId,
      listingId: listing.id,
      tenantId: req.user!.id,
      brokerId: listing.brokerId,
      scheduledAt: body.scheduledAt,
      status: 'requested' as const,
      notes: body.notes,
      createdAt: new Date().toISOString(),
    };
    db.siteVisits.unshift(visit);
    saveDb();
    res.status(201).json({ data: visit });
  } catch (err) {
    next(err);
  }
});

lifecycleRouter.patch('/visits/:id', authenticate, requireRoles('broker', 'owner', 'admin'), (req, res, next) => {
  try {
    const body = z.object({ status: z.enum(['requested', 'confirmed', 'completed', 'cancelled']) }).parse(req.body);
    const db = getDb();
    const visit = db.siteVisits.find((v) => v.id === req.params.id);
    if (!visit) throw new AppError(404, 'NOT_FOUND', 'Site visit not found.');
    visit.status = body.status;
    saveDb();
    res.json({ data: visit });
  } catch (err) {
    next(err);
  }
});

// ------------------------------------------------------------------
// APPLICATIONS (Duplicate Guard + Owner Approval -> Lease Draft)
// ------------------------------------------------------------------
lifecycleRouter.get('/applications', authenticate, (req, res) => {
  const db = getDb();
  const role = req.user!.role;
  let items = db.applications;

  if (role === 'prospective_tenant' || role === 'active_tenant') {
    items = items.filter((a) => a.tenantId === req.user!.id);
  } else if (role === 'owner') {
    items = items.filter((a) => a.ownerId === req.user!.id);
  } else if (role === 'broker') {
    items = items.filter((a) => a.brokerId === req.user!.id);
  } else if (role !== 'admin') {
    items = [];
  }

  res.json({
    data: items.map((a) => ({
      ...a,
      listingTitle: db.listings.find((l) => l.id === a.listingId)?.title ?? 'Listing',
      unitNumber: db.units.find((u) => u.id === a.unitId)?.unitNumber ?? '-',
      tenantName: db.users.find((u) => u.id === a.tenantId)?.fullName ?? 'Applicant',
      tenantEmail: db.users.find((u) => u.id === a.tenantId)?.email ?? '',
    })),
  });
});

lifecycleRouter.post('/applications', authenticate, requireRoles('prospective_tenant', 'active_tenant', 'admin'), (req, res, next) => {
  try {
    const body = z.object({
      listingId: z.string().min(1),
      monthlyIncome: z.number().nonnegative(),
      desiredStart: z.string().min(8),
      termMonths: z.number().int().min(1).max(60).default(12),
      occupantCount: z.number().int().min(1).max(12).default(1),
      notes: z.string().max(1000).optional(),
    }).parse(req.body);

    const db = getDb();
    const listing = db.listings.find((l) => l.id === body.listingId && l.status === 'active');
    if (!listing) throw new AppError(404, 'LISTING_NOT_FOUND', 'Active listing not found.');
    const property = db.properties.find((p) => p.id === listing.propertyId);
    if (!property) throw new AppError(404, 'PROPERTY_NOT_FOUND', 'Property not found.');

    // CRITICAL GUARD: Prevent duplicate active applications per tenant + listing
    const duplicate = db.applications.some(
      (a) =>
        a.listingId === listing.id &&
        a.tenantId === req.user!.id &&
        ['submitted', 'under_review', 'approved'].includes(a.status)
    );
    if (duplicate) {
      throw new AppError(
        409,
        'DUPLICATE_APPLICATION',
        'You already have an active application for this listing.'
      );
    }

    const now = new Date().toISOString();
    const application = {
      id: newId('app'),
      ...body,
      listingId: listing.id,
      unitId: listing.unitId,
      propertyId: listing.propertyId,
      ownerId: property.ownerId,
      brokerId: listing.brokerId,
      tenantId: req.user!.id,
      status: 'submitted' as const,
      createdAt: now,
      updatedAt: now,
    };
    db.applications.unshift(application);
    pushNotification(property.ownerId, 'New Rental Application', `${req.user!.fullName} applied for "${listing.title}".`);
    saveDb();

    recordAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'APPLICATION_SUBMITTED',
      resourceType: 'application',
      resourceId: application.id,
      requestId: req.requestId,
      details: { listingId: listing.id },
    });

    res.status(201).json({ data: application });
  } catch (err) {
    next(err);
  }
});

lifecycleRouter.patch('/applications/:id/decision', authenticate, requireRoles('owner', 'admin'), (req, res, next) => {
  try {
    const body = z.object({
      decision: z.enum(['under_review', 'approved', 'rejected']),
      decisionNote: z.string().max(500).optional(),
    }).parse(req.body);

    const db = getDb();
    const appRec = db.applications.find((a) => a.id === req.params.id);
    if (!appRec) throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
    if (req.user!.role === 'owner' && appRec.ownerId !== req.user!.id) {
      throw new AppError(403, 'FORBIDDEN', 'Only the property owner or admin can decide this application.');
    }

    appRec.status = body.decision;
    appRec.reviewedBy = req.user!.id;
    appRec.decisionNote = body.decisionNote;
    appRec.updatedAt = new Date().toISOString();

    let generatedLease = null;
    if (body.decision === 'approved') {
      const unit = db.units.find((u) => u.id === appRec.unitId)!;
      const start = new Date(appRec.desiredStart);
      const end = new Date(start);
      end.setMonth(end.getMonth() + appRec.termMonths);
      end.setDate(end.getDate() - 1);
      const startIso = start.toISOString().slice(0, 10);
      const endIso = end.toISOString().slice(0, 10);

      const conflict = db.leases.some(
        (l) =>
          l.unitId === appRec.unitId &&
          ['pending_signature', 'active', 'expiring'].includes(l.status) &&
          datesOverlap(l.startDate, l.endDate, startIso, endIso)
      );
      if (conflict) {
        throw new AppError(
          409,
          'OVERLAPPING_LEASE',
          'Cannot approve application: unit already has an overlapping pending or active lease.'
        );
      }

      const now = new Date().toISOString();
      const tenant = db.users.find((u) => u.id === appRec.tenantId);
      generatedLease = {
        id: newId('lse'),
        unitId: appRec.unitId,
        propertyId: appRec.propertyId,
        ownerId: appRec.ownerId,
        tenantId: appRec.tenantId,
        applicationId: appRec.id,
        startDate: startIso,
        endDate: endIso,
        monthlyRent: unit.baseRent,
        securityDeposit: unit.depositAmount,
        status: 'pending_signature' as const,
        esignEnvelopeId: `env_sandbox_${crypto.randomBytes(4).toString('hex')}`,
        isSandboxEsign: true,
        occupants: [{ fullName: tenant?.fullName ?? 'Tenant', relationship: 'Primary Tenant', isPrimary: true }],
        createdAt: now,
        updatedAt: now,
      };
      db.leases.unshift(generatedLease);
      unit.status = 'reserved';
      pushNotification(
        appRec.tenantId,
        'Application Approved · Sandbox E-Sign Ready',
        'Your rental application is approved! Sign the sandbox lease agreement to activate your tenancy.'
      );
    }

    saveDb();
    recordAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: `APPLICATION_${body.decision.toUpperCase()}`,
      resourceType: 'application',
      resourceId: appRec.id,
      requestId: req.requestId,
      details: { leaseId: generatedLease?.id },
    });

    res.json({ data: { application: appRec, lease: generatedLease } });
  } catch (err) {
    next(err);
  }
});

// ------------------------------------------------------------------
// LEASES (Overlapping Lease Prevention + Sandbox E-Sign + Renewal)
// ------------------------------------------------------------------
lifecycleRouter.get('/leases', authenticate, (req, res) => {
  const db = getDb();
  const role = req.user!.role;
  let items = db.leases;

  if (role === 'owner') {
    items = items.filter((l) => l.ownerId === req.user!.id);
  } else if (role === 'active_tenant' || role === 'prospective_tenant') {
    items = items.filter((l) => l.tenantId === req.user!.id);
  } else if (role === 'facility_manager') {
    const mgrPropIds = new Set(db.properties.filter((p) => p.facilityMgrId === req.user!.id).map((p) => p.id));
    items = items.filter((l) => mgrPropIds.has(l.propertyId));
  } else if (role === 'broker') {
    const brokerPropIds = new Set(db.listings.filter((l) => l.brokerId === req.user!.id).map((l) => l.propertyId));
    items = items.filter((l) => brokerPropIds.has(l.propertyId));
  }

  res.json({
    data: items.map((l) => ({
      ...l,
      propertyName: db.properties.find((p) => p.id === l.propertyId)?.name ?? 'Property',
      unitNumber: db.units.find((u) => u.id === l.unitId)?.unitNumber ?? '-',
      tenantName: db.users.find((u) => u.id === l.tenantId)?.fullName ?? 'Tenant',
      ownerName: db.users.find((u) => u.id === l.ownerId)?.fullName ?? 'Owner',
    })),
  });
});

lifecycleRouter.post('/leases', authenticate, requireRoles('owner', 'admin'), (req, res, next) => {
  try {
    const body = z.object({
      unitId: z.string().min(1),
      tenantId: z.string().min(1),
      startDate: z.string().min(8),
      endDate: z.string().min(8),
      monthlyRent: z.number().positive(),
      securityDeposit: z.number().min(0),
    }).parse(req.body);

    if (new Date(body.endDate) <= new Date(body.startDate)) {
      throw new AppError(400, 'INVALID_LEASE_DATES', 'endDate must be after startDate.');
    }

    const db = getDb();
    const unit = db.units.find((u) => u.id === body.unitId);
    if (!unit) throw new AppError(404, 'UNIT_NOT_FOUND', 'Unit not found.');
    const prop = db.properties.find((p) => p.id === unit.propertyId)!;
    if (req.user!.role === 'owner' && prop.ownerId !== req.user!.id) {
      throw new AppError(403, 'FORBIDDEN', 'You can only create leases for your own units.');
    }

    // CRITICAL DOMAIN INVARIANT (Assessment 15 & Capstone Challenge)
    const overlap = db.leases.some(
      (l) =>
        l.unitId === body.unitId &&
        ['pending_signature', 'active', 'expiring'].includes(l.status) &&
        datesOverlap(l.startDate, l.endDate, body.startDate, body.endDate)
    );
    if (overlap) {
      recordAudit({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'OVERLAPPING_LEASE_BLOCKED',
        resourceType: 'unit',
        resourceId: body.unitId,
        requestId: req.requestId,
        details: { attemptedStart: body.startDate, attemptedEnd: body.endDate },
      });
      throw new AppError(
        409,
        'OVERLAPPING_LEASE',
        'A unit cannot have overlapping active or pending leases.'
      );
    }

    const tenant = db.users.find((u) => u.id === body.tenantId);
    const now = new Date().toISOString();
    const lease = {
      id: newId('lse'),
      unitId: unit.id,
      propertyId: prop.id,
      ownerId: prop.ownerId,
      tenantId: body.tenantId,
      startDate: body.startDate,
      endDate: body.endDate,
      monthlyRent: body.monthlyRent,
      securityDeposit: body.securityDeposit,
      status: 'pending_signature' as const,
      esignEnvelopeId: `env_sandbox_${crypto.randomBytes(4).toString('hex')}`,
      isSandboxEsign: true,
      occupants: [{ fullName: tenant?.fullName ?? 'Primary Tenant', relationship: 'Primary Tenant', isPrimary: true }],
      createdAt: now,
      updatedAt: now,
    };
    db.leases.unshift(lease);
    saveDb();
    res.status(201).json({ data: lease });
  } catch (err) {
    next(err);
  }
});

// Sandbox E-Signature Activation (clearly non-legally-binding!)
lifecycleRouter.post('/leases/:id/sign-sandbox', authenticate, (req, res, next) => {
  try {
    const db = getDb();
    const lease = db.leases.find((l) => l.id === req.params.id);
    if (!lease) throw new AppError(404, 'LEASE_NOT_FOUND', 'Lease not found.');
    if (
      req.user!.role !== 'admin' &&
      lease.tenantId !== req.user!.id &&
      lease.ownerId !== req.user!.id
    ) {
      throw new AppError(403, 'FORBIDDEN', 'Only the lease tenant, owner, or admin can sign this sandbox agreement.');
    }
    if (lease.status !== 'pending_signature' && lease.status !== 'draft') {
      throw new AppError(409, 'INVALID_TRANSITION', `Cannot sign a lease in status "${lease.status}".`);
    }

    const now = new Date().toISOString();
    lease.status = 'active';
    lease.esignSignedAt = now;
    lease.isSandboxEsign = true;
    lease.updatedAt = now;

    const unit = db.units.find((u) => u.id === lease.unitId);
    if (unit) unit.status = 'occupied';
    db.listings.filter((l) => l.unitId === lease.unitId && l.status === 'active').forEach((l) => (l.status = 'leased'));

    const tenant = db.users.find((u) => u.id === lease.tenantId);
    if (tenant && tenant.role === 'prospective_tenant') {
      tenant.role = 'active_tenant';
    }

    // Generate first 3 monthly rent schedules if not yet created
    const existingSchedules = db.rentSchedules.some((r) => r.leaseId === lease.id);
    if (!existingSchedules) {
      const start = new Date(lease.startDate);
      for (let i = 0; i < 3; i++) {
        const d = new Date(start);
        d.setMonth(d.getMonth() + i);
        const label = d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
        db.rentSchedules.push({
          id: newId('rent'),
          leaseId: lease.id,
          tenantId: lease.tenantId,
          ownerId: lease.ownerId,
          dueDate: d.toISOString().slice(0, 10),
          amountDue: lease.monthlyRent,
          amountPaid: 0,
          lateFee: 0,
          status: i === 0 ? 'due' : 'upcoming',
          periodLabel: label,
        });
      }
      db.depositLedger.push({
        id: newId('dep'),
        leaseId: lease.id,
        txType: 'held',
        amount: lease.securityDeposit,
        reason: 'Initial security deposit recorded on sandbox lease activation',
        recordedBy: req.user!.id,
        createdAt: now,
      });
    }

    saveDb();
    recordAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'LEASE_ACTIVATED_SANDBOX_ESIGN',
      resourceType: 'lease',
      resourceId: lease.id,
      requestId: req.requestId,
      details: { legallyBinding: false, envelopeId: lease.esignEnvelopeId },
    });

    res.json({
      data: lease,
      notice: 'Sandbox e-signature recorded for educational demo. This is NOT legally binding.',
    });
  } catch (err) {
    next(err);
  }
});

lifecycleRouter.post('/leases/:id/renew', authenticate, requireRoles('owner', 'admin'), (req, res, next) => {
  try {
    const body = z.object({
      months: z.number().int().min(1).max(36).default(12),
      newMonthlyRent: z.number().positive().optional(),
    }).parse(req.body);

    const db = getDb();
    const lease = db.leases.find((l) => l.id === req.params.id);
    if (!lease) throw new AppError(404, 'LEASE_NOT_FOUND', 'Lease not found.');
    if (req.user!.role === 'owner' && lease.ownerId !== req.user!.id) {
      throw new AppError(403, 'FORBIDDEN', 'Only the owner or admin can renew this lease.');
    }

    const oldEnd = new Date(lease.endDate);
    oldEnd.setMonth(oldEnd.getMonth() + body.months);
    lease.endDate = oldEnd.toISOString().slice(0, 10);
    if (body.newMonthlyRent) lease.monthlyRent = body.newMonthlyRent;
    lease.status = 'active';
    lease.updatedAt = new Date().toISOString();
    saveDb();

    recordAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'LEASE_RENEWED',
      resourceType: 'lease',
      resourceId: lease.id,
      requestId: req.requestId,
      details: { months: body.months, newEndDate: lease.endDate },
    });

    res.json({ data: lease });
  } catch (err) {
    next(err);
  }
});

// ------------------------------------------------------------------
// RENT SCHEDULES, DEPOSITS & PAYMENTS (Idempotency + Webhook HMAC)
// ------------------------------------------------------------------
lifecycleRouter.get('/rent-schedules', authenticate, (req, res) => {
  const db = getDb();
  let items = db.rentSchedules;
  if (req.user!.role === 'active_tenant' || req.user!.role === 'prospective_tenant') {
    items = items.filter((r) => r.tenantId === req.user!.id);
  } else if (req.user!.role === 'owner') {
    items = items.filter((r) => r.ownerId === req.user!.id);
  } else if (req.user!.role !== 'admin') {
    items = [];
  }
  res.json({ data: items });
});

lifecycleRouter.get('/deposits', authenticate, (req, res) => {
  const db = getDb();
  let items = db.depositLedger;
  if (req.user!.role !== 'admin') {
    const allowedLeaseIds = new Set(
      db.leases
        .filter((l) => l.ownerId === req.user!.id || l.tenantId === req.user!.id)
        .map((l) => l.id)
    );
    items = items.filter((d) => allowedLeaseIds.has(d.leaseId));
  }
  res.json({ data: items });
});

lifecycleRouter.get('/payments', authenticate, (req, res) => {
  const db = getDb();
  let items = db.payments;
  if (req.user!.role === 'active_tenant' || req.user!.role === 'prospective_tenant') {
    items = items.filter((p) => p.payerId === req.user!.id);
  } else if (req.user!.role === 'owner') {
    items = items.filter((p) => p.ownerId === req.user!.id);
  } else if (req.user!.role !== 'admin') {
    items = [];
  }
  res.json({ data: items });
});

lifecycleRouter.post('/payments', authenticate, requireRoles('active_tenant', 'prospective_tenant', 'admin'), (req, res, next) => {
  try {
    const body = z.object({
      leaseId: z.string().min(1),
      rentScheduleId: z.string().optional(),
      amount: z.number().positive(),
      purpose: z.enum(['rent', 'deposit', 'late_fee', 'maintenance']).default('rent'),
      idempotencyKey: z.string().min(6).max(120),
    }).parse(req.body);

    const db = getDb();
    // IDEMPOTENCY CHECK: Safe retry without double charging
    const existing = db.payments.find((p) => p.idempotencyKey === body.idempotencyKey);
    if (existing) {
      res.status(200).json({ data: existing, idempotentReplay: true });
      return;
    }

    const lease = db.leases.find((l) => l.id === body.leaseId);
    if (!lease) throw new AppError(404, 'LEASE_NOT_FOUND', 'Lease not found.');
    if (req.user!.role !== 'admin' && lease.tenantId !== req.user!.id) {
      throw new AppError(403, 'FORBIDDEN', 'You can only pay against your own lease.');
    }

    const now = new Date().toISOString();
    const payment = {
      id: newId('pay'),
      leaseId: lease.id,
      rentScheduleId: body.rentScheduleId,
      payerId: req.user!.id,
      ownerId: lease.ownerId,
      amount: body.amount,
      currency: 'INR',
      purpose: body.purpose,
      provider: 'sandbox-pay',
      providerRef: `sbx_${crypto.randomBytes(5).toString('hex')}`,
      idempotencyKey: body.idempotencyKey,
      status: 'succeeded' as const,
      createdAt: now,
      updatedAt: now,
    };
    db.payments.unshift(payment);

    if (body.rentScheduleId) {
      const sched = db.rentSchedules.find((r) => r.id === body.rentScheduleId);
      if (sched) {
        sched.amountPaid = Math.min(sched.amountDue + sched.lateFee, sched.amountPaid + body.amount);
        sched.status = sched.amountPaid >= sched.amountDue ? 'paid' : 'partial';
      }
    }

    pushNotification(lease.ownerId, 'Sandbox Payment Received', `Received ₹${body.amount.toLocaleString('en-IN')} (${body.purpose}).`);
    saveDb();

    recordAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'PAYMENT_SUCCEEDED_SANDBOX',
      resourceType: 'payment',
      resourceId: payment.id,
      requestId: req.requestId,
      details: { amount: payment.amount, idempotencyKey: payment.idempotencyKey },
    });

    res.status(201).json({ data: payment, idempotentReplay: false });
  } catch (err) {
    next(err);
  }
});

// HMAC-SHA256 Webhook verification endpoint (Assessment 08)
lifecycleRouter.post('/webhooks/payments', (req, res, next) => {
  try {
    const signature = String(req.headers['x-sandbox-signature'] ?? '');
    const payload = JSON.stringify(req.body ?? {});
    const expected = crypto
      .createHmac('sha256', env.PAYMENT_WEBHOOK_SECRET)
      .update(payload)
      .digest('hex');

    if (!signature || signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
      throw new AppError(401, 'INVALID_WEBHOOK_SIGNATURE', 'Webhook HMAC signature verification failed.');
    }

    recordAudit({
      actorRole: 'system-webhook',
      action: 'PAYMENT_WEBHOOK_VERIFIED',
      resourceType: 'webhook',
      requestId: req.requestId,
      details: { event: req.body?.event ?? 'unknown' },
    });

    res.json({ received: true, verified: true });
  } catch (err) {
    next(err);
  }
});
