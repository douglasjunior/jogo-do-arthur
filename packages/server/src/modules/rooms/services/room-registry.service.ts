import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';

import type { KartCount, RoomDeviceSummary, RoomSummary, Seats, ServerMessage } from '../models/room-message.model.js';
import type { Room, RoomDevice, SocketMembership } from '../models/room.model.js';
import { IRoomStorePort, type StoredDevice, type StoredRoom } from '../ports/room-store.port.js';
import type { IRoomSocket } from '../ports/room-transport.port.js';

import { HostElectionService } from './host-election.service.js';


const CODE_ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ';
const CODE_LENGTH = 6;
/** 100 full rooms of 10 are 1,000 players. About 20% of them need the TURN relay, which was tested with 200. */
const MAX_ROOMS = 100;
/** Caps open rooms per creator address so one address cannot fill the server while shared networks still have room for several games. */
const MAX_ROOMS_PER_ADDRESS = 5;
/** Sliding window shared by per-address room creation and failed-join limits. */
const RATE_WINDOW_MS = 60_000;
/** Limits rapid create/close churn from one address within a minute. */
const MAX_CREATIONS_PER_WINDOW = 10;
/** Slows room-code and rejoin-token guessing from one address. */
const MAX_FAILED_JOINS_PER_WINDOW = 10;
/** Lets a player whose network dropped return to their seat without losing the room. */
const DISCONNECT_GRACE_MS = 2 * 60 * 1000;
/** A closing page may only be reloading, which takes seconds. */
const CLOSED_PAGE_GRACE_MS = 30 * 1000;

class SlidingWindow {
  private readonly timestamps: number[] = [];

  constructor(private readonly limit: number, private readonly windowMs: number) {}

  isEmpty(): boolean {
    this.prune();
    return this.timestamps.length === 0;
  }

  isFull(): boolean {
    this.prune();
    return this.timestamps.length >= this.limit;
  }

  record(): void {
    this.prune();
    this.timestamps.push(Date.now());
  }

  take(): boolean {
    if (this.isFull()) {
      return false;
    }
    this.timestamps.push(Date.now());
    return true;
  }

  private prune(): void {
    const cutoff = Date.now() - this.windowMs;
    while (this.timestamps.length > 0 && this.timestamps[0]! <= cutoff) {
      this.timestamps.shift();
    }
  }
}

@Injectable()
export class RoomRegistryService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RoomRegistryService.name);
  private readonly rooms = new Map<string, Room>();
  private readonly creatorByRoom = new Map<string, string>();
  private readonly changeListeners = new Set<() => void>();
  private readonly membershipBySocket = new Map<IRoomSocket, SocketMembership>();
  private readonly creationsByAddress = new Map<string, SlidingWindow>();
  private readonly failedJoinsByAddress = new Map<string, SlidingWindow>();

  constructor(
    private readonly hostElection: HostElectionService,
    @Inject(IRoomStorePort) private readonly store: IRoomStorePort,
  ) {}

  onModuleInit(): void {
    for (const stored of this.store.loadAll()) {
      if (stored.devices.length === 0) {
        this.store.remove(stored.code);
        continue;
      }
      const devices: RoomDevice[] = stored.devices.map(device => ({
        id: device.id,
        seats: device.seats,
        tokenHash: device.tokenHash,
        page: device.page,
        version: device.version,
        socket: null,
        synced: false,
        peers: new Map(),
        disconnectTimer: null,
      }));
      const room: Room = {
        code: stored.code,
        karts: stored.karts,
        isPublic: stored.isPublic,
        version: stored.version,
        epoch: stored.epoch,
        hostId: stored.hostId,
        ownerId: stored.ownerId,
        devices,
        hostMissingReports: new Map(),
      };
      this.rooms.set(room.code, room);
      for (const device of devices) {
        this.scheduleDisconnect(room, device);
      }
    }
  }

  onModuleDestroy(): void {
    for (const room of this.rooms.values()) {
      for (const device of room.devices) {
        if (device.disconnectTimer) {
          clearTimeout(device.disconnectTimer);
          device.disconnectTimer = null;
        }
      }
    }
    this.rooms.clear();
    this.creatorByRoom.clear();
    this.membershipBySocket.clear();
  }

  room(code: string): Room | undefined {
    return this.rooms.get(code.trim().toUpperCase());
  }

  /** The public rooms with someone connected. */
  openRooms(): RoomSummary[] {
    return [...this.rooms.values()]
      .filter(room => room.isPublic && this.isActive(room))
      .map(room => ({ code: room.code, karts: room.karts, players: this.seatCount(room) }));
  }

  onRoomsChange(listener: () => void): () => void {
    this.changeListeners.add(listener);
    return () => this.changeListeners.delete(listener);
  }

  activeRoomCount(): number {
    return [...this.rooms.values()].filter(room => this.isActive(room)).length;
  }

  roomCount(): number {
    return this.rooms.size;
  }

  isServerFull(): boolean {
    return this.rooms.size >= MAX_ROOMS;
  }

  hasMaxRooms(address: string): boolean {
    let open = 0;
    for (const creator of this.creatorByRoom.values()) {
      if (creator === address) {
        open += 1;
      }
    }
    return open >= MAX_ROOMS_PER_ADDRESS;
  }

  takeRoomCreation(address: string): boolean {
    this.pruneWindows(this.creationsByAddress);
    const window = this.creationsByAddress.get(address) ?? new SlidingWindow(MAX_CREATIONS_PER_WINDOW, RATE_WINDOW_MS);
    this.creationsByAddress.set(address, window);
    return window.take();
  }

  isJoinRateLimited(address: string): boolean {
    const window = this.failedJoinsByAddress.get(address);
    if (!window) {
      return false;
    }
    if (window.isEmpty()) {
      this.failedJoinsByAddress.delete(address);
      return false;
    }
    return window.isFull();
  }

  recordFailedJoin(address: string): void {
    this.pruneWindows(this.failedJoinsByAddress);
    const window = this.failedJoinsByAddress.get(address) ?? new SlidingWindow(MAX_FAILED_JOINS_PER_WINDOW, RATE_WINDOW_MS);
    this.failedJoinsByAddress.set(address, window);
    window.record();
  }

  membership(socket: IRoomSocket): SocketMembership | undefined {
    return this.membershipBySocket.get(socket);
  }

  attachSocket(socket: IRoomSocket, code: string, deviceId: string): void {
    this.membershipBySocket.set(socket, { code, deviceId });
  }

  detachSocket(socket: IRoomSocket): SocketMembership | undefined {
    const membership = this.membershipBySocket.get(socket);
    this.membershipBySocket.delete(socket);
    return membership;
  }

  createRoom(
    version: number,
    karts: KartCount,
    isPublic: boolean,
    seats: Seats,
    socket: IRoomSocket,
  ): { readonly room: Room; readonly device: RoomDevice; readonly token: string } {
    const code = this.generateCode();
    const { device, token } = this.createDevice(version, seats, socket);
    const room: Room = {
      code,
      karts,
      isPublic,
      version,
      epoch: 1,
      hostId: device.id,
      ownerId: device.id,
      devices: [device],
      hostMissingReports: new Map(),
    };
    this.rooms.set(code, room);
    this.creatorByRoom.set(code, socket.address);
    this.attachSocket(socket, code, device.id);
    return { room, device, token };
  }

  addDevice(
    room: Room,
    version: number,
    seats: Seats,
    socket: IRoomSocket,
  ): { readonly device: RoomDevice; readonly token: string } {
    const { device, token } = this.createDevice(version, seats, socket);
    if (!this.onlineDevices(room).length) {
      this.appointHost(room, device.id);
    }
    room.devices.push(device);
    this.attachSocket(socket, room.code, device.id);
    return { device, token };
  }

  seatCount(room: Room): number {
    return room.devices.reduce((total, device) => total + device.seats, 0);
  }

  onlineDevices(room: Room): RoomDevice[] {
    return room.devices.filter(device => device.socket !== null);
  }

  verifyToken(expectedHash: string, actualToken: string): boolean {
    const expectedBuf = Buffer.from(expectedHash);
    const actualBuf = Buffer.from(this.hashToken(actualToken));
    return expectedBuf.length === actualBuf.length && timingSafeEqual(expectedBuf, actualBuf);
  }

  scheduleDisconnect(room: Room, device: RoomDevice, pageClosed = false): void {
    if (device.disconnectTimer) {
      clearTimeout(device.disconnectTimer);
    }
    device.disconnectTimer = setTimeout(() => {
      device.disconnectTimer = null;
      this.removeDevice(room, device.id);
    }, pageClosed ? CLOSED_PAGE_GRACE_MS : DISCONNECT_GRACE_MS);
  }

  reloadHost(room: Room): void {
    const next = this.hostElection.selectNextHost(room);
    this.appointHost(room, next?.synced ? next.id : room.hostId);
  }

  appointHost(room: Room, nextHostId: string): void {
    room.hostId = nextHostId;
    room.epoch += 1;
    room.hostMissingReports.clear();
  }

  removeDevice(room: Room, deviceId: string): void {
    const index = room.devices.findIndex(device => device.id === deviceId);
    if (index === -1) {
      return;
    }
    const [removed] = room.devices.splice(index, 1);
    if (removed!.disconnectTimer) {
      clearTimeout(removed!.disconnectTimer);
      removed!.disconnectTimer = null;
    }
    if (removed!.socket) {
      this.detachSocket(removed!.socket);
      removed!.socket = null;
    }
    room.hostMissingReports.delete(deviceId);
    for (const remaining of room.devices) {
      remaining.peers.delete(deviceId);
    }

    if (room.devices.length === 0) {
      this.forgetRoom(room);
      return;
    }

    if (room.ownerId === deviceId) {
      room.ownerId = room.devices[0]!.id;
    }

    if (room.hostId === deviceId) {
      const nextHost = this.hostElection.selectNextHost(room, removed!.version);
      this.appointHost(room, (nextHost ?? room.devices[0]!).id);
    }

    this.broadcastState(room);
  }

  broadcastState(room: Room): void {
    this.persist(() => this.store.save(this.toStoredRoom(room)));
    const message: ServerMessage = {
      type: 'room.state',
      code: room.code,
      karts: room.karts,
      isPublic: room.isPublic,
      version: room.version,
      epoch: room.epoch,
      hostId: room.hostId,
      ownerId: room.ownerId,
      devices: room.devices.map((device): RoomDeviceSummary => ({
        id: device.id,
        seats: device.seats,
        online: device.socket !== null,
        page: device.page,
        version: device.version,
      })),
    };
    for (const device of room.devices) {
      device.socket?.send(message);
    }
    this.changeListeners.forEach(listener => listener());
  }

  /** The open rooms live in memory, so a failing disk only costs their recovery after a restart. */
  private persist(write: () => void): void {
    try {
      write();
    } catch (error) {
      this.logger.error('Could not update the stored rooms', error instanceof Error ? error.stack : undefined);
    }
  }

  private isActive(room: Room): boolean {
    return room.devices.some(device => device.socket !== null);
  }

  private toStoredRoom(room: Room): StoredRoom {
    return {
      code: room.code,
      karts: room.karts,
      isPublic: room.isPublic,
      version: room.version,
      epoch: room.epoch,
      hostId: room.hostId,
      ownerId: room.ownerId,
      devices: room.devices.map((device): StoredDevice => ({
        id: device.id,
        seats: device.seats,
        tokenHash: device.tokenHash,
        page: device.page,
        version: device.version,
      })),
    };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private pruneWindows(windows: Map<string, SlidingWindow>): void {
    for (const [address, window] of windows) {
      if (window.isEmpty()) {
        windows.delete(address);
      }
    }
  }

  private forgetRoom(room: Room): void {
    this.rooms.delete(room.code);
    this.creatorByRoom.delete(room.code);
    this.persist(() => this.store.remove(room.code));
    this.changeListeners.forEach(listener => listener());
  }

  private createDevice(
    version: number,
    seats: Seats,
    socket: IRoomSocket,
  ): { readonly device: RoomDevice; readonly token: string } {
    const token = randomBytes(24).toString('base64url');
    return {
      token,
      device: {
        id: randomUUID(),
        seats,
        tokenHash: this.hashToken(token),
        page: 1,
        version,
        socket,
        synced: false,
        peers: new Map(),
        disconnectTimer: null,
      },
    };
  }

  private generateCode(): string {
    let code = '';
    do {
      code = '';
      for (let index = 0; index < CODE_LENGTH; index += 1) {
        code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
      }
    } while (this.rooms.has(code));
    return code;
  }
}
