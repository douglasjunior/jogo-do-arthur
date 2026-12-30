import type { KartCount, Seats } from '../models/room-message.model.js';


export type StoredDevice = {
  readonly id: string;
  readonly seats: Seats;
  readonly tokenHash: string;
  readonly page: number;
  readonly version: number;
};

export type StoredRoom = {
  readonly code: string;
  readonly karts: KartCount;
  readonly isPublic: boolean;
  readonly version: number;
  readonly epoch: number;
  readonly hostId: string;
  readonly ownerId: string;
  readonly devices: readonly StoredDevice[];
};

export interface IRoomStorePort {
  loadAll(): StoredRoom[];
  save(room: StoredRoom): void;
  remove(code: string): void;
}

export const IRoomStorePort = Symbol('IRoomStorePort');
