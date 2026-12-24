import { Router } from 'express';
import { z } from 'zod';
import { getDb, newId, recordAudit, sanitizeUser, saveDb } from '../db/store';
import { authenticate, optionalAuth, requireRoles } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

export const propertiesRouter = Router();

const createPropertySchema = z.object({
  name: z.string().min(2).max(120),
  addressLine1: z.string().min(3),
  city: z.string().min(2),
  state: z.string().min(2),
  postalCode: z.string().min(4),
  latitude: z.number().min(-90).max(90).default(12.9716),
  longitude: z.number().min(-180).max(180).default(77.5946),
  propertyType: z.enum(['apartment', 'villa', 'commercial', 'studio', 'penthouse']),
  yearBuilt: z.number().int().min(1900).max(2100).default(2024),
  estimatedValue: z.number().positive(),
  amenities: z.array(z.string()).default(['Smart Access', '24x7 Security']),
  description: z.string().min(5).max(1000),
  imageUrl: z.string().url().optional().default('https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80'),
});

const createUnitSchema = z.object({
  propertyId: z.string().min(1),
  unitNumber: z.string().min(1).max(24),
  floor: z.number().int().min(0).max(150).default(1),
  bedrooms: z.number().int().min(0).max(20),
  bathrooms: z.number().min(0).max(20),
  areaSqft: z.number().int().positive(),
  baseRent: z.number().positive(),
  depositAmount: z.number().min(0),
});

const createListingSchema = z.object({
  unitId: z.string().min(1),
  brokerId: z.string().optional(),
  title: z.string().min(5).max(160),
  summary: z.string().min(10).max(1000),
  askingRent: z.number().positive(),
  depositReq: z.number().min(0),
  availableFrom: z.string().min(8),
  furnished: z.boolean().default(false),
  petsAllowed: z.boolean().default(false),
});

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371.0088;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

// ------------------------------------------------------------------
// PROPERTIES (Scoped by role: Admin=all, Owner=own, Facility=assigned)
// ------------------------------------------------------------------
propertiesRouter.get('/properties', authenticate, (req, res) => {
  const db = getDb();
  const role = req.user!.role;
  let items = db.properties;

  if (role === 'owner') {
    items = items.filter((p) => p.ownerId === req.user!.id);
  } else if (role === 'facility_manager') {
    items = items.filter((p) => p.facilityMgrId === req.user!.id);
  } else if (role === 'broker') {
    const brokerPropIds = new Set(db.listings.filter((l) => l.brokerId === req.user!.id).map((l) => l.propertyId));
    items = items.filter((p) => brokerPropIds.has(p.id));
  } else if (role !== 'admin') {
    res.status(403).json({
      error: { code: 'FORBIDDEN', message: 'Use /listings to browse available properties.', requestId: req.requestId },
    });
    return;
  }

  const enriched = items.map((p) => {
    const units = db.units.filter((u) => u.propertyId === p.id);
    const owner = db.users.find((u) => u.id === p.ownerId);
    return {
      ...p,
      ownerName: owner?.fullName ?? 'Unknown Owner',
      totalUnits: units.length,
      occupiedUnits: units.filter((u) => u.status === 'occupied').length,
      listedUnits: units.filter((u) => u.status === 'listed').length,
    };
  });
  res.json({ data: enriched });
});

propertiesRouter.post('/properties', authenticate, requireRoles('owner', 'admin'), (req, res, next) => {
  try {
    const body = createPropertySchema.parse(req.body);
    const db = getDb();
    const facilityMgr = db.users.find((u) => u.role === 'facility_manager');
    const prop = {
      id: newId('prop'),
      ownerId: req.user!.role === 'admin' && req.body.ownerId ? String(req.body.ownerId) : req.user!.id,
      facilityMgrId: facilityMgr?.id,
      country: 'India',
      createdAt: new Date().toISOString(),
      ...body,
    };
    db.properties.unshift(prop);
    saveDb();

    recordAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'PROPERTY_CREATED',
      resourceType: 'property',
      resourceId: prop.id,
      requestId: req.requestId,
      details: { name: prop.name, city: prop.city },
    });

    res.status(201).json({ data: prop });
  } catch (err) {
    next(err);
  }
});

// ------------------------------------------------------------------
// UNITS
// ------------------------------------------------------------------
propertiesRouter.get('/units', authenticate, requireRoles('admin', 'owner', 'broker', 'facility_manager'), (req, res) => {
  const db = getDb();
  const propFilter = typeof req.query.propertyId === 'string' ? req.query.propertyId : undefined;
  let units = db.units;

  if (req.user!.role === 'owner') {
    const ownPropIds = new Set(db.properties.filter((p) => p.ownerId === req.user!.id).map((p) => p.id));
    units = units.filter((u) => ownPropIds.has(u.propertyId));
  } else if (req.user!.role === 'facility_manager') {
    const mgrPropIds = new Set(db.properties.filter((p) => p.facilityMgrId === req.user!.id).map((p) => p.id));
    units = units.filter((u) => mgrPropIds.has(u.propertyId));
  } else if (req.user!.role === 'broker') {
    const unitIds = new Set(db.listings.filter((l) => l.brokerId === req.user!.id).map((l) => l.unitId));
    units = units.filter((u) => unitIds.has(u.id));
  }

  if (propFilter) {
    units = units.filter((u) => u.propertyId === propFilter);
  }

  res.json({
    data: units.map((u) => ({
      ...u,
      propertyName: db.properties.find((p) => p.id === u.propertyId)?.name ?? 'Property',
    })),
  });
});

propertiesRouter.post('/units', authenticate, requireRoles('owner', 'admin'), (req, res, next) => {
  try {
    const body = createUnitSchema.parse(req.body);
    const db = getDb();
    const prop = db.properties.find((p) => p.id === body.propertyId);
    if (!prop) throw new AppError(404, 'PROPERTY_NOT_FOUND', 'Property not found.');
    if (req.user!.role === 'owner' && prop.ownerId !== req.user!.id) {
      throw new AppError(403, 'FORBIDDEN', 'You can only add units to your own properties.');
    }
    const duplicate = db.units.some((u) => u.propertyId === body.propertyId && u.unitNumber === body.unitNumber);
    if (duplicate) throw new AppError(409, 'DUPLICATE_UNIT', 'Unit number already exists in this property.');

    const unit = {
      id: newId('unit'),
      ...body,
      status: 'vacant' as const,
      createdAt: new Date().toISOString(),
    };
    db.units.unshift(unit);
    saveDb();
    res.status(201).json({ data: unit });
  } catch (err) {
    next(err);
  }
});

// ------------------------------------------------------------------
// LISTINGS (Public search + Role-scoped management)
// ------------------------------------------------------------------
propertiesRouter.get('/listings', optionalAuth, (req, res) => {
  const db = getDb();
  const q = typeof req.query.q === 'string' ? req.query.q.toLowerCase().trim() : '';
  const city = typeof req.query.city === 'string' ? req.query.city.toLowerCase().trim() : '';
  const type = typeof req.query.type === 'string' ? req.query.type.toLowerCase().trim() : '';
  const minRent = req.query.minRent ? Number(req.query.minRent) : undefined;
  const maxRent = req.query.maxRent ? Number(req.query.maxRent) : undefined;
  const minBedrooms = req.query.minBedrooms ? Number(req.query.minBedrooms) : undefined;
  const furnished = req.query.furnished === 'true' ? true : req.query.furnished === 'false' ? false : undefined;
  const lat = req.query.lat ? Number(req.query.lat) : undefined;
  const lon = req.query.lon ? Number(req.query.lon) : undefined;
  const radiusKm = req.query.radiusKm ? Number(req.query.radiusKm) : undefined;
  const mine = req.query.mine === 'true';

  let listings = db.listings.slice();

  if (mine && req.user) {
    if (req.user.role === 'owner') {
      const ownPropIds = new Set(db.properties.filter((p) => p.ownerId === req.user!.id).map((p) => p.id));
      listings = listings.filter((l) => ownPropIds.has(l.propertyId));
    } else if (req.user.role === 'broker') {
      listings = listings.filter((l) => l.brokerId === req.user!.id);
    }
  } else {
    listings = listings.filter((l) => l.status === 'active');
  }

  let results = listings.map((l) => {
    const property = db.properties.find((p) => p.id === l.propertyId)!;
    const unit = db.units.find((u) => u.id === l.unitId)!;
    const broker = db.users.find((u) => u.id === l.brokerId);
    const distanceKm =
      lat !== undefined && lon !== undefined && property
        ? Number(haversineKm(lat, lon, property.latitude, property.longitude).toFixed(2))
        : null;
    return {
      ...l,
      property,
      unit,
      broker: broker ? sanitizeUser(broker) : null,
      distanceKm,
      rentPerSqft: unit ? Math.round(l.askingRent / unit.areaSqft) : 0,
    };
  });

  if (q) {
    results = results.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q) ||
        r.property?.name.toLowerCase().includes(q) ||
        r.property?.city.toLowerCase().includes(q)
    );
  }
  if (city && city !== 'all') {
    results = results.filter((r) => r.property?.city.toLowerCase() === city);
  }
  if (type && type !== 'all') {
    results = results.filter((r) => r.property?.propertyType.toLowerCase() === type);
  }
  if (minRent !== undefined && !Number.isNaN(minRent)) {
    results = results.filter((r) => r.askingRent >= minRent);
  }
  if (maxRent !== undefined && !Number.isNaN(maxRent)) {
    results = results.filter((r) => r.askingRent <= maxRent);
  }
  if (minBedrooms !== undefined && !Number.isNaN(minBedrooms)) {
    results = results.filter((r) => (r.unit?.bedrooms ?? 0) >= minBedrooms);
  }
  if (furnished !== undefined) {
    results = results.filter((r) => r.furnished === furnished);
  }
  if (radiusKm !== undefined && lat !== undefined && lon !== undefined) {
    results = results.filter((r) => r.distanceKm !== null && r.distanceKm <= radiusKm);
  }

  res.json({
    data: results,
    meta: {
      total: results.length,
      cities: Array.from(new Set(db.properties.map((p) => p.city))),
    },
  });
});

propertiesRouter.get('/listings/:id', optionalAuth, (req, res, next) => {
  const db = getDb();
  const listing = db.listings.find((l) => l.id === req.params.id);
  if (!listing) {
    next(new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found.'));
    return;
  }
  listing.viewsCount += 1;
  saveDb();

  const property = db.properties.find((p) => p.id === listing.propertyId);
  const unit = db.units.find((u) => u.id === listing.unitId);
  const broker = db.users.find((u) => u.id === listing.brokerId);
  const history = db.listingHistory.filter((h) => h.listingId === listing.id);

  res.json({
    data: {
      ...listing,
      property,
      unit,
      broker: broker ? sanitizeUser(broker) : null,
      history,
    },
  });
});

propertiesRouter.post('/listings', authenticate, requireRoles('owner', 'broker', 'admin'), (req, res, next) => {
  try {
    const body = createListingSchema.parse(req.body);
    const db = getDb();
    const unit = db.units.find((u) => u.id === body.unitId);
    if (!unit) throw new AppError(404, 'UNIT_NOT_FOUND', 'Unit not found.');
    const prop = db.properties.find((p) => p.id === unit.propertyId);
    if (!prop) throw new AppError(404, 'PROPERTY_NOT_FOUND', 'Property not found.');

    if (req.user!.role === 'owner' && prop.ownerId !== req.user!.id) {
      throw new AppError(403, 'FORBIDDEN', 'You can only list units in your own properties.');
    }

    // Prevent listing an occupied unit
    const hasActiveLease = db.leases.some(
      (l) => l.unitId === unit.id && ['active', 'expiring', 'pending_signature'].includes(l.status)
    );
    if (hasActiveLease) {
      throw new AppError(409, 'UNIT_UNAVAILABLE', 'Cannot publish listing for a unit with an active or pending lease.');
    }

    const now = new Date().toISOString();
    const defaultBroker = db.users.find((u) => u.role === 'broker')?.id;
    const listing = {
      id: newId('lst'),
      unitId: unit.id,
      propertyId: prop.id,
      brokerId: req.user!.role === 'broker' ? req.user!.id : body.brokerId ?? defaultBroker,
      title: body.title,
      summary: body.summary,
      askingRent: body.askingRent,
      depositReq: body.depositReq,
      availableFrom: body.availableFrom,
      status: 'active' as const,
      furnished: body.furnished,
      petsAllowed: body.petsAllowed,
      viewsCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    unit.status = 'listed';
    db.listings.unshift(listing);
    db.listingHistory.unshift({
      id: newId('lhist'),
      listingId: listing.id,
      changedBy: req.user!.id,
      newStatus: 'active',
      newRent: listing.askingRent,
      note: 'Listing created and published.',
      createdAt: now,
    });
    saveDb();

    recordAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'LISTING_CREATED',
      resourceType: 'listing',
      resourceId: listing.id,
      requestId: req.requestId,
      details: { unitId: unit.id, askingRent: listing.askingRent },
    });

    res.status(201).json({ data: listing });
  } catch (err) {
    next(err);
  }
});
