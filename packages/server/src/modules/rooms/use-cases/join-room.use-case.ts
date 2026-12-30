import { Inject, Injectable } from '@nestjs/common';

import { type ClientMessage } from '../models/room-message.model.js';
import { IPublishedGamePort } from '../ports/published-game.port.js';
import type { IRoomSocket } from '../ports/room-transport.port.js';
import { IceServersService } from '../services/ice-servers.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';


type JoinRoomMessage = Extract<ClientMessage, { type: 'room.join' }>;

@Injectable()
export class JoinRoomUseCase {
  constructor(
    private readonly registry: RoomRegistryService,
    private readonly iceServers: IceServersService,
    @Inject(IPublishedGamePort) private readonly publishedGame: IPublishedGamePort,
  ) {}

  async execute(socket: IRoomSocket, message: JoinRoomMessage): Promise<boolean> {
    if (this.registry.isJoinRateLimited(socket.address)) {
      socket.send({ type: 'error', code: 'too-many-attempts' });
      return false;
    }
    let published = this.publishedGame.version();
    if (published !== null && message.version > published) {
      published = await this.publishedGame.refresh();
      if (!socket.isOpen) {
        return false;
      }
    }
    if (published !== null && message.version > published) {
      socket.send({ type: 'error', code: 'version-mismatch' });
      return false;
    }
    const room = this.registry.room(message.code);
    if (!room) {
      this.registry.recordFailedJoin(socket.address);
      socket.send({ type: 'error', code: 'room-not-found' });
      return false;
    }
    if (message.version < room.version) {
      socket.send({ type: 'error', code: 'version-mismatch' });
      return false;
    }
    if (this.registry.seatCount(room) + message.seats > room.karts) {
      socket.send({ type: 'error', code: 'room-full' });
      return false;
    }
    const { device, token } = this.registry.addDevice(room, message.version, message.seats, socket);
    if (message.version > room.version) {
      room.version = message.version;
    }
    socket.send({
      type: 'room.joined',
      code: room.code,
      deviceId: device.id,
      token,
      iceServers: this.iceServers.stunOnly(),
    });
    this.registry.broadcastState(room);
    return true;
  }
}
