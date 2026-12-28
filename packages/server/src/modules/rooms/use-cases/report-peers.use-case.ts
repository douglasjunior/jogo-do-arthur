import { Inject, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';

import type { ClientMessage } from '../models/room-message.model.js';
import type { PeerLink, Room, RoomDevice } from '../models/room.model.js';
import { IHandshakeReporterPort } from '../ports/handshake-reporter.port.js';
import type { IRoomSocket } from '../ports/room-transport.port.js';
import { RoomRegistryService } from '../services/room-registry.service.js';


type ReportPeersMessage = Extract<ClientMessage, { type: 'peers.report' }>;

/** The first report of a peer may leave before the browser finds out whether the path is relayed. */
const REPORTS_TO_KNOW_PATH = 2;

@Injectable()
export class ReportPeersUseCase {
  /** How many reports in a row of each device listed each connection, kept at the last one once it was announced. */
  private readonly reportsInARow = new WeakMap<RoomDevice, Map<string, number>>();

  constructor(
    private readonly registry: RoomRegistryService,
    @Inject(IHandshakeReporterPort) private readonly handshakes: IHandshakeReporterPort,
  ) {}

  execute(socket: IRoomSocket, message: ReportPeersMessage): void {
    const membership = this.registry.membership(socket);
    if (!membership) {
      return;
    }
    const room = this.registry.room(membership.code);
    const device = room?.devices.find(candidate => candidate.id === membership.deviceId);
    if (!room || !device) {
      return;
    }
    const peers = new Map<string, PeerLink>();
    for (const peer of message.peers) {
      if (peer.deviceId !== device.id) {
        peers.set(peer.deviceId, { pingMs: peer.pingMs, relayed: peer.relayed });
      }
    }
    device.peers = peers;
    this.reportHandshakes(room, device);
  }

  /**
   * Announces each connection once per device. A device decides what it reports, so one that lists and drops a peer
   * over and over must not turn each message into an event.
   */
  private reportHandshakes(room: Room, device: RoomDevice): void {
    const previous = this.reportsInARow.get(device);
    const current = new Map<string, number>();
    for (const peer of room.devices) {
      const link = device.peers.get(peer.id);
      const connection = this.connectionOf(device, peer);
      const reports = previous?.get(connection) ?? 0;
      if (reports === REPORTS_TO_KNOW_PATH) {
        current.set(connection, reports);
        continue;
      }
      if (!link) {
        continue;
      }
      current.set(connection, reports + 1);
      if (reports + 1 === REPORTS_TO_KNOW_PATH) {
        this.handshakes.report({ id: createHash('sha256').update(connection).digest('hex'), relayed: link.relayed });
      }
    }
    this.reportsInARow.set(device, current);
  }

  /** The same from both sides of a pair and after a drop. Reloading a page makes it another connection. */
  private connectionOf(...pair: [RoomDevice, RoomDevice]): string {
    return pair.map(({ id, page }) => `${id}:${page}`).sort().join('|');
  }
}
