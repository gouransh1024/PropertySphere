import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import crypto from 'crypto';
import { createApp } from '../app';
import { resetDb, setPersistToDisk } from '../db/store';
import { env } from '../config/env';

setPersistToDisk(false);
const app = createApp();

async function login(email: string, password: string): Promise<string> {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password });
  expect(res.status).toBe(200);
  return res.body.data.accessToken as string;
}

describe('PropertySphere API — Core, RBAC, Lifecycle & Incident Guards', () => {
  beforeEach(() => {
    resetDb();
  });

  it('returns health and readiness metadata with X-Request-Id', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.headers['x-request-id']).toBeTruthy();

    const ready = await request(app).get('/ready');
    expect(ready.status).toBe(200);
    expect(ready.body.status).toBe('ready');
  });

  it('rejects invalid login credentials cleanly without stack trace', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@propertysphere.io', password: 'wrong-password' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(res.body.error.stack).toBeUndefined();
  });

  it('enforces RBAC: tenant cannot access admin overview or owner property APIs', async () => {
    const tenantToken = await login('tenant@propertysphere.io', 'Tenant@1234');
    const adminRes = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${tenantToken}`);
    expect(adminRes.status).toBe(403);

    const propsRes = await request(app)
      .get('/api/v1/properties')
      .set('Authorization', `Bearer ${tenantToken}`);
    expect(propsRes.status).toBe(403);
  });

  it('enforces owner resource isolation on protected documents', async () => {
    const owner2Token = await login('owner2@propertysphere.io', 'Owner@1234');
    const res = await request(app)
      .get('/api/v1/documents/doc-001/download')
      .set('Authorization', `Bearer ${owner2Token}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('blocks duplicate active rental applications for the same listing', async () => {
    const prospectToken = await login('prospect@propertysphere.io', 'Tenant@1234');
    const dup = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${prospectToken}`)
      .send({
        listingId: 'lst-102',
        monthlyIncome: 190000,
        desiredStart: '2027-01-15',
        termMonths: 12,
        occupantCount: 2,
      });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('DUPLICATE_APPLICATION');
  });

  it('blocks overlapping active leases on the same unit (Capstone Invariant)', async () => {
    const ownerToken = await login('owner@propertysphere.io', 'Owner@1234');
    const overlap = await request(app)
      .post('/api/v1/leases')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        unitId: 'unit-101',
        tenantId: 'usr-tenant-p01',
        startDate: '2026-12-01',
        endDate: '2027-11-30',
        monthlyRent: 48000,
        securityDeposit: 144000,
      });
    expect(overlap.status).toBe(409);
    expect(overlap.body.error.code).toBe('OVERLAPPING_LEASE');
  });

  it('processes sandbox payments idempotently without double charging', async () => {
    const tenantToken = await login('tenant@propertysphere.io', 'Tenant@1234');
    const payload = {
      leaseId: 'lse-001',
      rentScheduleId: 'rent-003',
      amount: 46000,
      purpose: 'rent',
      idempotencyKey: 'idem-test-dec-2026-unique',
    };
    const first = await request(app)
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${tenantToken}`)
      .send(payload);
    expect(first.status).toBe(201);
    expect(first.body.idempotentReplay).toBe(false);

    const replay = await request(app)
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${tenantToken}`)
      .send(payload);
    expect(replay.status).toBe(200);
    expect(replay.body.idempotentReplay).toBe(true);
    expect(replay.body.data.id).toBe(first.body.data.id);
  });

  it('verifies HMAC-SHA256 webhook signatures and rejects tampered payloads', async () => {
    const body = { event: 'payment.succeeded', paymentId: 'pay-001' };
    const bad = await request(app)
      .post('/api/v1/webhooks/payments')
      .set('x-sandbox-signature', 'invalid-signature')
      .send(body);
    expect(bad.status).toBe(401);

    const sig = crypto
      .createHmac('sha256', env.PAYMENT_WEBHOOK_SECRET)
      .update(JSON.stringify(body))
      .digest('hex');
    const ok = await request(app)
      .post('/api/v1/webhooks/payments')
      .set('x-sandbox-signature', sig)
      .send(body);
    expect(ok.status).toBe(200);
    expect(ok.body.verified).toBe(true);
  });

  it('allows facility manager to update maintenance ticket status and cost', async () => {
    const facilityToken = await login('facility@propertysphere.io', 'Facility@1234');
    const res = await request(app)
      .patch('/api/v1/maintenance/mnt-001')
      .set('Authorization', `Bearer ${facilityToken}`)
      .send({ status: 'resolved', actualCost: 2900, resolutionNote: 'Recalibrated sensor firmware.' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('resolved');
    expect(res.body.data.actualCost).toBe(2900);
  });
});
