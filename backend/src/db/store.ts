import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { DatabaseSchema, AuditLog, PublicUser, User } from '../types/domain';
import { createSeedDatabase } from './seed';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'runtime-db.json');

let memoryDb: DatabaseSchema | null = null;
let persistToDisk = process.env.NODE_ENV !== 'test';

export function setPersistToDisk(enabled: boolean) {
  persistToDisk = enabled;
}

export function getDb(): DatabaseSchema {
  if (memoryDb) return memoryDb;

  if (persistToDisk && fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      memoryDb = JSON.parse(raw) as DatabaseSchema;
      return memoryDb;
    } catch {
      // Fallback to fresh seed if corrupted
    }
  }

  memoryDb = createSeedDatabase();
  saveDb();
  return memoryDb;
}

export function resetDb(): DatabaseSchema {
  memoryDb = createSeedDatabase();
  saveDb();
  return memoryDb;
}

export function saveDb(): void {
  if (!persistToDisk || !memoryDb) return;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(memoryDb, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export function sanitizeUser(user: User): PublicUser {
  const { passwordHash: _passwordHash, ...safe } = user;
  return safe;
}

export function recordAudit(entry: Omit<AuditLog, 'id' | 'createdAt'>): void {
  const db = getDb();
  db.auditLogs.unshift({
    id: newId('aud'),
    createdAt: new Date().toISOString(),
    ...entry,
  });
  if (db.auditLogs.length > 500) {
    db.auditLogs = db.auditLogs.slice(0, 500);
  }
  saveDb();
}

export function pushNotification(userId: string, title: string, message: string): void {
  const db = getDb();
  db.notifications.unshift({
    id: newId('not'),
    userId,
    title,
    message,
    channel: 'in_app',
    read: false,
    createdAt: new Date().toISOString(),
  });
  saveDb();
}

export function datesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return new Date(startA).getTime() <= new Date(endB).getTime() &&
         new Date(startB).getTime() <= new Date(endA).getTime();
}
