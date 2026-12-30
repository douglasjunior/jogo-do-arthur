import { Inject, Injectable } from '@nestjs/common';

import type { ClientMessage } from '../models/room-message.model.js';
import { IPublishedGamePort } from '../ports/published-game.port.js';
import type { IRoomSocket } from '../ports/room-transport.port.js';
import { IceServersService } from '../services/ice-servers.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';


type CreateRoomMessage = Extract<ClientMessage, { type: 'room.create' }>;

@Injectable()
export class CreateRoomUseCase {
  constructor(
    private readonly registry: RoomRegistryService,
    private readonly iceServers: IceServersService,
    @Inject(IPublishedGamePort) private readonly publishedGame: IPublishedGamePort,
  ) {}

  execute(socket: IRoomSocket, message: CreateRoomMessage): boolean {
    if (message.version < (this.publishedGame.version() ?? 0)) {
      socket.send({ type: 'error', code: 'version-mismatch' });
      return false;
    }
    if (this.registry.isServerFull()) {
      socket.send({ type: 'error', code: 'server-full' });
      return false;
    }
    if (!this.registry.takeRoomCreation(socket.address)) {
      socket.send({ type: 'error', code: 'too-many-attempts' });
      return false;
    }
    const { room, device, token } = this.registry.createRoom(
      message.version,
      message.karts,
      message.isPublic,
      message.seats,
      socket,
    );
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
