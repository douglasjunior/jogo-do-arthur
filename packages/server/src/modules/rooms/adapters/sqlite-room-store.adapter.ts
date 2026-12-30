import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { DatabaseSync, type StatementSync } from 'node:sqlite';

import type { KartCount, Seats } from '../models/room-message.model.js';
import type { IRoomStorePort, StoredDevice, StoredRoom } from '../ports/room-store.port.js';


const SCHEMA_VERSION = 3;
const DEFAULT_DB_PATH = ':memory:';

type RoomRow = {
  readonly code: string;
  readonly karts: KartCount;
  readonly is_public: number;
  readonly version: number;
  readonly epoch: number;
  readonly host_id: string;
  readonly owner_id: string;
};

type DeviceRow = {
  readonly id: string;
  readonly seats: number;
  readonly token_hash: string;
  readonly page: number;
  readonly version: number;
};

@Injectable()
export class SqliteRoomStoreAdapter implements IRoomStorePort, OnApplicationShutdown {
  private readonly db: DatabaseSync;
  private readonly selectRoomsStmt: StatementSync;
  private readonly selectDevicesStmt: StatementSync;
  private readonly upsertRoomStmt: StatementSync;
  private readonly deleteDevicesStmt: StatementSync;
  private readonly insertDeviceStmt: StatementSync;
  private readonly deleteRoomStmt: StatementSync;
  private readonly beginStmt: StatementSync;
  private readonly commitStmt: StatementSync;
  private readonly rollbackStmt: StatementSync;
  private closed = false;

  constructor() {
    const path = process.env.ROOMS_DB_PATH?.trim() || DEFAULT_DB_PATH;
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA journal_mode = WAL');
    this.db.exec('PRAGMA synchronous = NORMAL');
    this.db.exec('PRAGMA foreign_keys = ON');
    this.ensureSchema();

    this.selectRoomsStmt = this.db.prepare(
      'SELECT code, karts, is_public, version, epoch, host_id, owner_id FROM rooms',
    );
    this.selectDevicesStmt = this.db.prepare(
      'SELECT id, seats, token_hash, page, version FROM room_devices WHERE room_code = ? ORDER BY position ASC',
    );
    this.upsertRoomStmt = this.db.prepare(`
      INSERT INTO rooms (code, karts, is_public, version, epoch, host_id, owner_id)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(code) DO UPDATE SET
        version = excluded.version,
        epoch = excluded.epoch,
        host_id = excluded.host_id,
        owner_id = excluded.owner_id
    `);
    this.deleteDevicesStmt = this.db.prepare('DELETE FROM room_devices WHERE room_code = ?');
    this.insertDeviceStmt = this.db.prepare(`
      INSERT INTO room_devices (room_code, position, id, seats, token_hash, page, version)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    this.deleteRoomStmt = this.db.prepare('DELETE FROM rooms WHERE code = ?');
    this.beginStmt = this.db.prepare('BEGIN IMMEDIATE');
    this.commitStmt = this.db.prepare('COMMIT');
    this.rollbackStmt = this.db.prepare('ROLLBACK');
  }

  onApplicationShutdown(): void {
    if (this.closed) {
      return;
    }
    this.closed = true;
    this.db.close();
  }

  loadAll(): StoredRoom[] {
    const rooms = this.selectRoomsStmt.all() as RoomRow[];
    return rooms.map((row): StoredRoom => {
      const devices = this.selectDevicesStmt.all(row.code) as DeviceRow[];
      return {
        code: row.code,
        karts: row.karts,
        isPublic: row.is_public === 1,
        version: row.version,
        epoch: row.epoch,
        hostId: row.host_id,
        ownerId: row.owner_id,
        devices: devices.map((device): StoredDevice => ({
          id: device.id,
          seats: device.seats as Seats,
          tokenHash: device.token_hash,
          page: device.page,
          version: device.version,
        })),
      };
    });
  }

  save(room: StoredRoom): void {
    this.beginStmt.run();
    try {
      this.upsertRoomStmt.run(
        room.code,
        room.karts,
        Number(room.isPublic),
        room.version,
        room.epoch,
        room.hostId,
        room.ownerId,
      );
      this.deleteDevicesStmt.run(room.code);
      for (let position = 0; position < room.devices.length; position += 1) {
        const device = room.devices[position]!;
        this.insertDeviceStmt.run(
          room.code,
          position,
          device.id,
          device.seats,
          device.tokenHash,
          device.page,
          device.version,
        );
      }
      this.commitStmt.run();
    } catch (error) {
      // SQLite already rolls back by itself on errors such as a full disk.
      if (this.db.isTransaction) {
        this.rollbackStmt.run();
      }
      throw error;
    }
  }

  remove(code: string): void {
    this.deleteRoomStmt.run(code);
  }

  private ensureSchema(): void {
    const row = this.db.prepare('PRAGMA user_version').get() as { user_version: number };
    if (row.user_version === SCHEMA_VERSION) {
      return;
    }
    this.db.exec(`
      DROP TABLE IF EXISTS room_devices;
      DROP TABLE IF EXISTS rooms;
      CREATE TABLE rooms (
        code TEXT PRIMARY KEY,
        karts INTEGER NOT NULL CHECK (karts IN (6, 10)),
        is_public INTEGER NOT NULL CHECK (is_public IN (0, 1)),
        version INTEGER NOT NULL,
        epoch INTEGER NOT NULL,
        host_id TEXT NOT NULL,
        owner_id TEXT NOT NULL
      );
      CREATE TABLE room_devices (
        room_code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
        position INTEGER NOT NULL,
        id TEXT NOT NULL,
        seats INTEGER NOT NULL,
        token_hash TEXT NOT NULL,
        page INTEGER NOT NULL,
        version INTEGER NOT NULL,
        PRIMARY KEY (room_code, id)
      );
      PRAGMA user_version = ${SCHEMA_VERSION};
    `);
  }
}
