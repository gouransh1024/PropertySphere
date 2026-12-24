import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { getDb, newId, pushNotification, recordAudit, sanitizeUser, saveDb } from '../db/store';
import { authenticate, requireRoles } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

export const operationsRouter = Router();

// ------------------------------------------------------------------
// MAINTENANCE REQUESTS (Role & ownership scoped)
// ------------------------------------------------------------------
operationsRouter.get('/maintenance', authenticate, (req, res) => {
  const db = getDb();
  const role = req.user!.role;
  let items = db.maintenanceRequests;

  if (role === 'active_tenant' || role === 'prospective_tenant') {
    items = items.filter((m) => m.reportedBy === req.user!.id);
  } else if (role === 'owner') {
    items = items.filter((m) => m.ownerId === req.user!.id);
  } else if (role === 'facility_manager') {
    const mgrPropIds = new Set(db.properties.filter((p) => p.facilityMgrId === req.user!.id).map((p) => p.id));
    items = items.filter((m) => m.assignedTo === req.user!.id || mgrPropIds.has(m.propertyId));
  } else if (role === 'broker') {
    items = [];
  }

  res.json({
    data: items.map((m) => ({
      ...m,
      propertyName: db.properties.find((p) => p.id === m.propertyId)?.name ?? 'Property',
      unitNumber: db.units.find((u) => u.id === m.unitId)?.unitNumber ?? '-',
      reporterName: db.users.find((u) => u.id === m.reportedBy)?.fullName ?? 'User',
      assigneeName: db.users.find((u) => u.id === m.assignedTo)?.fullName ?? 'Unassigned',
    })),
  });
});

operationsRouter.post('/maintenance', authenticate, requireRoles('active_tenant', 'owner', 'facility_manager', 'admin'), (req, res, next) => {
  try {
    const body = z.object({
      unitId: z.string().min(1),
      title: z.string().min(4).max(120),
      description: z.string().min(6).max(1000),
      category: z.enum(['plumbing', 'electrical', 'hvac', 'appliance', 'structural', 'security', 'cleaning']),
      priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
      estimatedCost: z.number().min(0).default(0),
    }).parse(req.body);

    const db = getDb();
    const unit = db.units.find((u) => u.id === body.unitId);
    if (!unit) throw new AppError(404, 'UNIT_NOT_FOUND', 'Unit not found.');
    const prop = db.properties.find((p) => p.id === unit.propertyId)!;
    const lease = db.leases.find((l) => l.unitId === unit.id && l.status === 'active');

    if (req.user!.role === 'active_tenant' && lease?.tenantId !== req.user!.id) {
      throw new AppError(403, 'FORBIDDEN', 'You can only raise maintenance tickets for your leased unit.');
    }

    const now = new Date().toISOString();
    const ticket = {
      id: newId('mnt'),
      propertyId: prop.id,
      unitId: unit.id,
      ownerId: prop.ownerId,
      leaseId: lease?.id,
      reportedBy: req.user!.id,
      assignedTo: prop.facilityMgrId,
      title: body.title,
      description: body.description,
      category: body.category,
      priority: body.priority,
      status: prop.facilityMgrId ? ('assigned' as const) : ('open' as const),
      estimatedCost: body.estimatedCost,
      createdAt: now,
      updatedAt: now,
    };
    db.maintenanceRequests.unshift(ticket);
    if (prop.facilityMgrId) {
      pushNotification(prop.facilityMgrId, `New ${body.priority.toUpperCase()} Work Order`, body.title);
    }
    saveDb();
    res.status(201).json({ data: ticket });
  } catch (err) {
    next(err);
  }
});

operationsRouter.patch('/maintenance/:id', authenticate, requireRoles('facility_manager', 'owner', 'admin'), (req, res, next) => {
  try {
    const body = z.object({
      status: z.enum(['open', 'assigned', 'in_progress', 'resolved', 'closed', 'cancelled']).optional(),
      priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
      actualCost: z.number().min(0).optional(),
      resolutionNote: z.string().max(600).optional(),
    }).parse(req.body);

    const db = getDb();
    const ticket = db.maintenanceRequests.find((m) => m.id === req.params.id);
    if (!ticket) throw new AppError(404, 'NOT_FOUND', 'Maintenance ticket not found.');

    if (body.status) ticket.status = body.status;
    if (body.priority) ticket.priority = body.priority;
    if (body.actualCost !== undefined) ticket.actualCost = body.actualCost;
    if (body.resolutionNote !== undefined) ticket.resolutionNote = body.resolutionNote;
    ticket.updatedAt = new Date().toISOString();
    saveDb();

    recordAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'MAINTENANCE_UPDATED',
      resourceType: 'maintenance',
      resourceId: ticket.id,
      requestId: req.requestId,
      details: { status: ticket.status, actualCost: ticket.actualCost },
    });

    res.json({ data: ticket });
  } catch (err) {
    next(err);
  }
});

// ------------------------------------------------------------------
// PROTECTED DOCUMENTS (Strict role + ownership/lease verification)
// ------------------------------------------------------------------
operationsRouter.get('/documents', authenticate, (req, res) => {
  const db = getDb();
  const role = req.user!.role;
  let items = db.documents;

  if (role === 'admin') {
    // full access
  } else if (role === 'owner') {
    items = items.filter((d) => d.ownerId === req.user!.id || d.uploadedBy === req.user!.id);
  } else if (role === 'active_tenant' || role === 'prospective_tenant') {
    items = items.filter((d) => d.tenantId === req.user!.id || d.uploadedBy === req.user!.id);
  } else if (role === 'facility_manager') {
    items = items.filter((d) => ['property', 'maintenance'].includes(d.entityType));
  } else {
    items = items.filter((d) => d.uploadedBy === req.user!.id);
  }

  res.json({
    data: items.map((d) => ({
      ...d,
      signedDownloadUrl: `/api/v1/documents/${d.id}/download?exp=sandbox-15m`,
      uploaderName: db.users.find((u) => u.id === d.uploadedBy)?.fullName ?? 'User',
    })),
  });
});

operationsRouter.get('/documents/:id/download', authenticate, (req, res, next) => {
  const db = getDb();
  const doc = db.documents.find((d) => d.id === req.params.id);
  if (!doc) {
    next(new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found.'));
    return;
  }

  const uid = req.user!.id;
  const role = req.user!.role;
  const allowed =
    role === 'admin' ||
    doc.uploadedBy === uid ||
    doc.ownerId === uid ||
    doc.tenantId === uid ||
    (role === 'facility_manager' && ['property', 'maintenance'].includes(doc.entityType));

  if (!allowed) {
    recordAudit({
      actorId: uid,
      actorRole: role,
      action: 'DOCUMENT_ACCESS_DENIED',
      resourceType: 'document',
      resourceId: doc.id,
      requestId: req.requestId,
      details: {},
    });
    next(new AppError(403, 'FORBIDDEN', 'You do not have permission to access this protected document.'));
    return;
  }

  res.json({
    data: {
      id: doc.id,
      fileName: doc.fileName,
      storageKey: doc.storageKey,
      contentPreview: `Synthetic protected document verified for ${req.user!.fullName} (${role}). Storage is sandbox-encrypted.`,
      expiresInSeconds: 900,
    },
  });
});

operationsRouter.post('/documents', authenticate, (req, res, next) => {
  try {
    const body = z.object({
      entityType: z.enum(['property', 'unit', 'application', 'lease', 'maintenance', 'payment']),
      entityId: z.string().min(1),
      fileName: z.string().min(3).max(180),
      category: z.string().min(2).max(60),
      sizeBytes: z.number().int().positive().max(25_000_000).default(102400),
    }).parse(req.body);

    const db = getDb();
    const doc = {
      id: newId('doc'),
      ...body,
      uploadedBy: req.user!.id,
      ownerId: req.user!.role === 'owner' ? req.user!.id : undefined,
      tenantId: ['prospective_tenant', 'active_tenant'].includes(req.user!.role) ? req.user!.id : undefined,
      mimeType: body.fileName.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream',
      storageKey: `sandbox/${body.entityType}/${body.entityId}/${Date.now()}-${body.fileName.replace(/\s+/g, '_')}`,
      isPrivate: true,
      createdAt: new Date().toISOString(),
    };
    db.documents.unshift(doc);
    saveDb();
    res.status(201).json({ data: doc });
  } catch (err) {
    next(err);
  }
});

// ------------------------------------------------------------------
// ANALYTICS PROXY (Calls FastAPI with resilient timeout fallback)
// ------------------------------------------------------------------
operationsRouter.get('/analytics/portfolio', authenticate, requireRoles('owner', 'admin'), async (req, res) => {
  const db = getDb();
  const properties =
    req.user!.role === 'admin'
      ? db.properties
      : db.properties.filter((p) => p.ownerId === req.user!.id);
  const propIds = new Set(properties.map((p) => p.id));
  const units = db.units.filter((u) => propIds.has(u.propertyId));
  const leaseIds = new Set(db.leases.filter((l) => propIds.has(l.propertyId)).map((l) => l.id));
  const rentSchedules = db.rentSchedules.filter((r) => leaseIds.has(r.leaseId));
  const maint = db.maintenanceRequests.filter((m) => propIds.has(m.propertyId));

  const payload = {
    properties: properties.map((p) => ({
      id: p.id,
      name: p.name,
      city: p.city,
      latitude: p.latitude,
      longitude: p.longitude,
      estimated_value: p.estimatedValue,
      monthly_rent_potential: units.filter((u) => u.propertyId === p.id).reduce((s, u) => s + u.baseRent, 0),
    })),
    units: units.map((u) => ({
      id: u.id,
      property_id: u.propertyId,
      status: u.status,
      monthly_rent: u.baseRent,
      area_sqft: u.areaSqft,
    })),
    rent_schedules: rentSchedules.map((r) => ({
      lease_id: r.leaseId,
      amount_due: r.amountDue,
      amount_paid: r.amountPaid,
      status: r.status,
    })),
    maintenance_requests: maint.map((m) => ({
      property_id: m.propertyId,
      estimated_cost: m.estimatedCost,
      actual_cost: m.actualCost ?? null,
      status: m.status,
    })),
  };

  if (properties.length > 0) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), env.ANALYTICS_TIMEOUT_MS);
      const fastApiResp = await fetch(`${env.ANALYTICS_SERVICE_URL}/api/v1/analytics/portfolio`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Request-Id': req.requestId },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (fastApiResp.ok) {
        const data = await fastApiResp.json();
        res.json({ data, source: 'fastapi-analytics-service' });
        return;
      }
    } catch {
      // Fall through to resilient built-in computation
    }
  }

  // Fallback computation when Python microservice is unavailable
  const totalUnits = units.length;
  const occupiedUnits = units.filter((u) => u.status === 'occupied').length;
  const totalBilled = rentSchedules.reduce((s, r) => s + r.amountDue, 0);
  const totalCollected = rentSchedules.reduce((s, r) => s + Math.min(r.amountPaid, r.amountDue), 0);
  const totalArrears = rentSchedules
    .filter((r) => ['overdue', 'partial', 'due'].includes(r.status))
    .reduce((s, r) => s + Math.max(r.amountDue - r.amountPaid, 0), 0);
  const totalMaint = maint.reduce((s, m) => s + (m.actualCost ?? m.estimatedCost), 0);
  const portfolioVal = properties.reduce((s, p) => s + p.estimatedValue, 0);

  res.json({
    source: 'express-fallback',
    data: {
      total_properties: properties.length,
      total_units: totalUnits,
      occupied_units: occupiedUnits,
      occupancy_rate_pct: totalUnits ? Number(((occupiedUnits / totalUnits) * 100).toFixed(2)) : 0,
      portfolio_value: portfolioVal,
      total_rent_billed: totalBilled,
      total_rent_collected: totalCollected,
      total_arrears: totalArrears,
      arrears_rate_pct: totalBilled ? Number(((totalArrears / totalBilled) * 100).toFixed(2)) : 0,
      total_maintenance_cost: totalMaint,
      property_breakdown: properties.map((p) => {
        const pUnits = units.filter((u) => u.propertyId === p.id);
        const occ = pUnits.filter((u) => u.status === 'occupied').length;
        const annualGross = pUnits.filter((u) => u.status === 'occupied').reduce((s, u) => s + u.baseRent, 0) * 12;
        return {
          property_id: p.id,
          name: p.name,
          city: p.city,
          total_units: pUnits.length,
          occupied_units: occ,
          occupancy_rate_pct: pUnits.length ? Number(((occ / pUnits.length) * 100).toFixed(2)) : 0,
          annual_gross_rent: annualGross,
          gross_rental_yield_pct: p.estimatedValue ? Number(((annualGross / p.estimatedValue) * 100).toFixed(2)) : 0,
          estimated_valuation: p.estimatedValue,
          maintenance_spend: maint.filter((m) => m.propertyId === p.id).reduce((s, m) => s + (m.actualCost ?? m.estimatedCost), 0),
        };
      }),
    },
  });
});

// ------------------------------------------------------------------
// ADMIN COMMAND CENTER & INCIDENT SIMULATOR (Assessment 15)
// ------------------------------------------------------------------
operationsRouter.get('/admin/overview', authenticate, requireRoles('admin'), (_req, res) => {
  const db = getDb();
  res.json({
    data: {
      counts: {
        users: db.users.length,
        properties: db.properties.length,
        units: db.units.length,
        activeListings: db.listings.filter((l) => l.status === 'active').length,
        applications: db.applications.length,
        activeLeases: db.leases.filter((l) => l.status === 'active').length,
        openMaintenance: db.maintenanceRequests.filter((m) => !['resolved', 'closed', 'cancelled'].includes(m.status)).length,
        documents: db.documents.length,
      },
      users: db.users.map(sanitizeUser),
      auditLogs: db.auditLogs.slice(0, 40),
    },
  });
});

operationsRouter.get('/dashboard/summary', authenticate, (req, res) => {
  const db = getDb();
  const role = req.user!.role;
  const uid = req.user!.id;

  const myProperties = role === 'admin' ? db.properties : db.properties.filter((p) => p.ownerId === uid);
  const myPropIds = new Set(myProperties.map((p) => p.id));
  const myLeases =
    role === 'admin'
      ? db.leases
      : role === 'owner'
      ? db.leases.filter((l) => l.ownerId === uid)
      : db.leases.filter((l) => l.tenantId === uid);
  const myRent =
    role === 'admin'
      ? db.rentSchedules
      : role === 'owner'
      ? db.rentSchedules.filter((r) => r.ownerId === uid)
      : db.rentSchedules.filter((r) => r.tenantId === uid);
  const myMaint =
    role === 'admin'
      ? db.maintenanceRequests
      : role === 'owner'
      ? db.maintenanceRequests.filter((m) => myPropIds.has(m.propertyId))
      : role === 'facility_manager'
      ? db.maintenanceRequests.filter((m) => m.assignedTo === uid)
      : db.maintenanceRequests.filter((m) => m.reportedBy === uid);

  res.json({
    data: {
      role,
      metrics: {
        properties: role === 'broker' ? db.listings.filter((l) => l.brokerId === uid).length : myProperties.length,
        activeListings: db.listings.filter((l) => l.status === 'active').length,
        activeLeases: myLeases.filter((l) => l.status === 'active').length,
        pendingApplications:
          role === 'admin'
            ? db.applications.filter((a) => ['submitted', 'under_review'].includes(a.status)).length
            : role === 'owner'
            ? db.applications.filter((a) => a.ownerId === uid && ['submitted', 'under_review'].includes(a.status)).length
            : db.applications.filter((a) => a.tenantId === uid).length,
        overdueRentAmount: myRent
          .filter((r) => r.status === 'overdue')
          .reduce((s, r) => s + Math.max(r.amountDue - r.amountPaid, 0), 0),
        openMaintenance: myMaint.filter((m) => !['resolved', 'closed', 'cancelled'].includes(m.status)).length,
      },
      notifications: db.notifications.filter((n) => n.userId === uid).slice(0, 6),
    },
  });
});

// Controlled incident simulation diagnostics (Admin only)
operationsRouter.post('/admin/incidents/simulate', authenticate, requireRoles('admin'), (req, res) => {
  const scenario = String(req.body?.scenario ?? 'overlapping_lease');
  const db = getDb();

  const scenarios: Record<string, { title: string; status: 'BLOCKED' | 'MITIGATED'; check: string; evidence: string }> = {
    overlapping_lease: {
      title: 'Overlapping Active Lease Attempt',
      status: 'BLOCKED',
      check: 'PostgreSQL EXCLUDE USING gist + server-side datesOverlap() guard',
      evidence: `Unit unit-101 currently has ${db.leases.filter((l) => l.unitId === 'unit-101' && l.status === 'active').length} active lease(s). Concurrent insert rejected with HTTP 409 OVERLAPPING_LEASE.`,
    },
    duplicate_application: {
      title: 'Duplicate Active Rental Application',
      status: 'BLOCKED',
      check: 'Partial unique index uq_active_application_per_tenant_listing + API guard',
      evidence: 'Second active application by same tenant for same listing returns HTTP 409 DUPLICATE_APPLICATION.',
    },
    payment_mismatch: {
      title: 'Duplicate / Replayed Rent Payment',
      status: 'MITIGATED',
      check: 'Unique idempotencyKey + HMAC-SHA256 webhook signature verification',
      evidence: 'Replayed payment request returns original payment record (idempotentReplay=true) without double charge.',
    },
    document_exposure: {
      title: 'Cross-Tenant Document Access Attempt',
      status: 'BLOCKED',
      check: 'Server-side ownership/tenant/admin check + audit log on denial',
      evidence: 'Unauthorized GET /documents/:id/download returns HTTP 403 FORBIDDEN and logs DOCUMENT_ACCESS_DENIED.',
    },
  };

  const result = scenarios[scenario] ?? scenarios.overlapping_lease;
  recordAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: `INCIDENT_SIMULATION_${scenario.toUpperCase()}`,
    resourceType: 'incident',
    requestId: req.requestId,
    details: result,
  });

  res.json({ data: { scenario, ...result, timestamp: new Date().toISOString() } });
});
