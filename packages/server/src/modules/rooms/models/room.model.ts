import type { IRoomSocket } from '../ports/room-transport.port.js';

import type { KartCount, Seats } from './room-message.model.js';


export type PeerLink = {
  readonly pingMs: number;
  readonly relayed: boolean;
};

export type RoomDevice = {
  readonly id: string;
  readonly seats: Seats;
  readonly tokenHash: string;
  /** Grows when the device reloads the game, because the page that held its peer connections is gone. */
  page: number;
  version: number;
  socket: IRoomSocket | null;
  synced: boolean;
  peers: Map<string, PeerLink>;
  disconnectTimer: ReturnType<typeof setTimeout> | null;
};

export type Room = {
  readonly karts: KartCount;
  /** A private room is not in the list, so only its code or link leads to it. */
  readonly isPublic: boolean;
  readonly code: string;
  version: number;
  epoch: number;
  hostId: string;
  ownerId: string;
  readonly devices: RoomDevice[];
  readonly hostMissingReports: Map<string, number>;
};

export type SocketMembership = {
  readonly code: string;
  readonly deviceId: string;
};
