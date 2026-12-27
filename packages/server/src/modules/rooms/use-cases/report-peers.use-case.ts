import { Injectable } from '@nestjs/common';

import type { ClientMessage } from '../models/room-message.model.js';
import type { PeerLink } from '../models/room.model.js';
import type { IRoomSocket } from '../ports/room-transport.port.js';
import { RoomRegistryService } from '../services/room-registry.service.js';


type ReportPeersMessage = Extract<ClientMessage, { type: 'peers.report' }>;

@Injectable()
export class ReportPeersUseCase {
  constructor(private readonly registry: RoomRegistryService) {}

  execute(socket: IRoomSocket, message: ReportPeersMessage): void {
    const membership = this.registry.membership(socket);
    if (!membership) {
      return;
    }
    const room = this.registry.room(membership.code);
    const device = room?.devices.find(candidate => candidate.id === membership.deviceId);
    if (!device) {
      return;
    }
    const peers = new Map<string, PeerLink>();
    for (const peer of message.peers) {
      if (peer.deviceId !== device.id) {
        peers.set(peer.deviceId, { pingMs: peer.pingMs, relayed: peer.relayed });
      }
    }
    device.peers = peers;
  }
}
