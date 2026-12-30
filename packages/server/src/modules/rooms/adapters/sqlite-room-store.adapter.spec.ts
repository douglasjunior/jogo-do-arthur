import { afterEach, describe, expect, it, rs } from '@rstest/core';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import type { StoredRoom } from '../ports/room-store.port.js';

import { SqliteRoomStoreAdapter } from './sqlite-room-store.adapter.js';


function makeRoom(overrides: Partial<StoredRoom> = {}): StoredRoom {
  return {
    code: 'BCDFGH',
    karts: 10,
    isPublic: true,
    version: 3,
    epoch: 2,
    hostId: 'dev-1',
    ownerId: 'dev-1',
    devices: [
      { id: 'dev-1', seats: 2, tokenHash: 'hash-1', page: 1, version: 3 },
      { id: 'dev-2', seats: 1, tokenHash: 'hash-2', page: 2, version: 2 },
    ],
    ...overrides,
  };
}

describe('SqliteRoomStoreAdapter', () => {
  const tempDirs: string[] = [];
  const adapters: SqliteRoomStoreAdapter[] = [];

  const createTempDbPath = (): string => {
    const dir = mkdtempSync(join(tmpdir(), 'jogo-rooms-'));
    tempDirs.push(dir);
    return join(dir, 'rooms.db');
  };

  const openAdapter = (dbPath?: string): SqliteRoomStoreAdapter => {
    if (dbPath === undefined) {
      rs.stubEnv('ROOMS_DB_PATH', '');
    } else {
      rs.stubEnv('ROOMS_DB_PATH', dbPath);
    }
    const adapter = new SqliteRoomStoreAdapter();
    adapters.push(adapter);
    return adapter;
  };

  afterEach(() => {
    for (const adapter of adapters.splice(0)) {
      adapter.onApplicationShutdown();
    }
    rs.unstubAllEnvs();
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should use an in-memory database when ROOMS_DB_PATH is unset or blank', () => {
    const store = openAdapter(undefined);
    const room = makeRoom({ isPublic: false });
    store.save(room);

    expect(store.loadAll()).toEqual([room]);
    store.onApplicationShutdown();
    store.onApplicationShutdown();
  });

  it('should persist rooms and device order across reopens and update rooms in place', () => {
    const dbPath = createTempDbPath();
    const first = openAdapter(dbPath);
    const initial = makeRoom();
    first.save(initial);

    const updated = makeRoom({
      version: 4,
      epoch: 3,
      hostId: 'dev-2',
      devices: [
        { id: 'dev-2', seats: 1, tokenHash: 'hash-2', page: 3, version: 4 },
        { id: 'dev-1', seats: 2, tokenHash: 'hash-1', page: 1, version: 3 },
      ],
    });
    first.save(updated);
    first.onApplicationShutdown();

    const reopened = openAdapter(dbPath);
    expect(reopened.loadAll()).toEqual([updated]);
  });

  it('should cascade device deletion when removing a room', () => {
    const dbPath = createTempDbPath();
    const store = openAdapter(dbPath);
    store.save(makeRoom());
    store.remove('BCDFGH');

    expect(store.loadAll()).toEqual([]);
    store.onApplicationShutdown();

    const raw = new DatabaseSync(dbPath);
    try {
      const count = raw.prepare('SELECT COUNT(*) AS count FROM room_devices').get() as { count: number };
      expect(count.count).toBe(0);
    } finally {
      raw.close();
    }
  });

  it('should roll back the transaction if saving a room fails', () => {
    const dbPath = createTempDbPath();
    const store = openAdapter(dbPath);
    const initial = makeRoom();
    store.save(initial);

    const broken = makeRoom({
      epoch: 9,
      devices: [
        { id: 'dup', seats: 1, tokenHash: 'h1', page: 1, version: 3 },
        { id: 'dup', seats: 1, tokenHash: 'h2', page: 1, version: 3 },
      ],
    });
    expect(() => store.save(broken)).toThrow();
    expect(store.loadAll()).toEqual([initial]);
  });

  it('should drop and recreate tables when the database has a different schema version', () => {
    const dbPath = createTempDbPath();
    const legacy = new DatabaseSync(dbPath);
    try {
      legacy.exec(`
        CREATE TABLE rooms (
          code TEXT PRIMARY KEY, version INTEGER NOT NULL, epoch INTEGER NOT NULL,
          host_id TEXT NOT NULL, owner_id TEXT NOT NULL
        );
        CREATE TABLE room_devices (
          room_code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
          position INTEGER NOT NULL, id TEXT NOT NULL, seats INTEGER NOT NULL,
          token_hash TEXT NOT NULL, page INTEGER NOT NULL, version INTEGER NOT NULL,
          PRIMARY KEY (room_code, id)
        );
        INSERT INTO rooms VALUES ('BCDFGH', 3, 1, 'dev-1', 'dev-1');
        INSERT INTO room_devices VALUES ('BCDFGH', 0, 'dev-1', 1, 'hash-1', 1, 3);
        PRAGMA user_version = 1;
      `);
    } finally {
      legacy.close();
    }

    const store = openAdapter(dbPath);
    expect(store.loadAll()).toEqual([]);

    const fresh = makeRoom();
    store.save(fresh);
    store.onApplicationShutdown();

    const reopened = openAdapter(dbPath);
    expect(reopened.loadAll()).toEqual([fresh]);
  });
});
