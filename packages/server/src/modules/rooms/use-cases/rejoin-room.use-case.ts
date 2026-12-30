import { Injectable } from '@nestjs/common';

import type { ClientMessage } from '../models/room-message.model.js';
import type { IRoomSocket } from '../ports/room-transport.port.js';
import { IceServersService } from '../services/ice-servers.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';


type RejoinRoomMessage = Extract<ClientMessage, { type: 'room.rejoin' }>;

@Injectable()
export class RejoinRoomUseCase {
  constructor(
    private readonly registry: RoomRegistryService,
    private readonly iceServers: IceServersService,
  ) {}

  execute(socket: IRoomSocket, message: RejoinRoomMessage): boolean {
    if (this.registry.isJoinRateLimited(socket.address)) {
      socket.send({ type: 'error', code: 'too-many-attempts' });
      return false;
    }
    const room = this.registry.room(message.code);
    if (!room) {
      this.registry.recordFailedJoin(socket.address);
      socket.send({ type: 'error', code: 'room-not-found' });
      return false;
    }
    const device = room.devices.find(candidate => candidate.id === message.deviceId);
    if (!device || !this.registry.verifyToken(device.tokenHash, message.token)) {
      this.registry.recordFailedJoin(socket.address);
      socket.send({ type: 'error', code: 'rejoin-refused' });
      return false;
    }
    if (device.disconnectTimer) {
      clearTimeout(device.disconnectTimer);
      device.disconnectTimer = null;
    }
    if (device.socket) {
      const previous = device.socket;
      this.registry.detachSocket(previous);
      previous.close(1000, 'replaced');
    }
    device.version = message.version;
    if (message.version > room.version) {
      room.version = message.version;
    }
    if (message.reloaded) {
      device.page += 1;
      device.synced = false;
      device.peers = new Map();
      if (room.hostId === device.id) {
        // The new page numbers its screens from the start, and guests only accept that in a new epoch.
        this.registry.reloadHost(room);
      }
    }
    if (device.id !== room.hostId && !this.registry.onlineDevices(room).length) {
      this.registry.appointHost(room, device.id);
    }
    device.socket = socket;
    this.registry.attachSocket(socket, room.code, device.id);
    socket.send({
      type: 'room.joined',
      code: room.code,
      deviceId: device.id,
      token: message.token,
      iceServers: this.iceServers.stunOnly(),
    });
    this.registry.broadcastState(room);
    return true;
  }
}
