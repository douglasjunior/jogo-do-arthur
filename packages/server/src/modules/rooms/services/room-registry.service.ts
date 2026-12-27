import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';

import type { RoomDeviceSummary, Seats, ServerMessage } from '../models/room-message.model.js';
import type { Room, RoomDevice, SocketMembership } from '../models/room.model.js';
import type { IRoomSocket } from '../ports/room-transport.port.js';

import { HostElectionService } from './host-election.service.js';


const CODE_ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ';
const CODE_LENGTH = 6;
const MAX_ROOMS = 500;
const RATE_WINDOW_MS = 60_000;
const MAX_CREATIONS_PER_WINDOW = 10;
const MAX_FAILED_JOINS_PER_WINDOW = 10;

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
export class RoomRegistryService implements OnModuleDestroy {
  private readonly rooms = new Map<string, Room>();
  private readonly membershipBySocket = new Map<IRoomSocket, SocketMembership>();
  private readonly creationsByAddress = new Map<string, SlidingWindow>();
  private readonly failedJoinsByAddress = new Map<string, SlidingWindow>();

  constructor(private readonly hostElection: HostElectionService) {}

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
    this.membershipBySocket.clear();
  }

  room(code: string): Room | undefined {
    return this.rooms.get(code.trim().toUpperCase());
  }

  roomCount(): number {
    return this.rooms.size;
  }

  isServerFull(): boolean {
    return this.rooms.size >= MAX_ROOMS;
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

  createRoom(version: number, seats: Seats, socket: IRoomSocket): { readonly room: Room; readonly device: RoomDevice } {
    const code = this.generateCode();
    const device = this.createDevice(seats, socket);
    const room: Room = {
      code,
      version,
      epoch: 1,
      hostId: device.id,
      ownerId: device.id,
      devices: [device],
      hostMissingReports: new Map(),
    };
    this.rooms.set(code, room);
    this.attachSocket(socket, code, device.id);
    return { room, device };
  }

  addDevice(room: Room, seats: Seats, socket: IRoomSocket): RoomDevice {
    const device = this.createDevice(seats, socket);
    room.devices.push(device);
    this.attachSocket(socket, room.code, device.id);
    return device;
  }

  seatCount(room: Room): number {
    return room.devices.reduce((total, device) => total + device.seats, 0);
  }

  onlineDevices(room: Room): RoomDevice[] {
    return room.devices.filter(device => device.socket !== null);
  }

  verifyToken(expected: string, actual: string): boolean {
    const expectedBuf = Buffer.from(expected);
    const actualBuf = Buffer.from(actual);
    return expectedBuf.length === actualBuf.length && timingSafeEqual(expectedBuf, actualBuf);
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
      this.rooms.delete(room.code);
      return;
    }

    if (room.ownerId === deviceId) {
      room.ownerId = room.devices[0]!.id;
    }

    if (room.hostId === deviceId) {
      const nextHost = this.hostElection.selectNextHost(room);
      if (!nextHost) {
        this.destroyRoom(room);
        return;
      }
      this.appointHost(room, nextHost.id);
    }

    this.broadcastState(room);
  }

  broadcastState(room: Room): void {
    const message: ServerMessage = {
      type: 'room.state',
      code: room.code,
      version: room.version,
      epoch: room.epoch,
      hostId: room.hostId,
      ownerId: room.ownerId,
      devices: room.devices.map((device): RoomDeviceSummary => ({
        id: device.id,
        seats: device.seats,
        online: device.socket !== null,
        page: device.page,
      })),
    };
    for (const device of room.devices) {
      device.socket?.send(message);
    }
  }

  private pruneWindows(windows: Map<string, SlidingWindow>): void {
    for (const [address, window] of windows) {
      if (window.isEmpty()) {
        windows.delete(address);
      }
    }
  }

  private destroyRoom(room: Room): void {
    for (const device of room.devices) {
      if (device.disconnectTimer) {
        clearTimeout(device.disconnectTimer);
        device.disconnectTimer = null;
      }
    }
    this.rooms.delete(room.code);
  }

  private createDevice(seats: Seats, socket: IRoomSocket): RoomDevice {
    return {
      id: randomUUID(),
      seats,
      token: randomBytes(24).toString('base64url'),
      page: 1,
      socket,
      peers: new Map(),
      disconnectTimer: null,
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
