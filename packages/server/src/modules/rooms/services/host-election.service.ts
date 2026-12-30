import { Injectable } from '@nestjs/common';

import type { PeerLink, Room, RoomDevice } from '../models/room.model.js';


const HOST_MISSING_WINDOW_MS = 5_000;

type CandidateScore = {
  readonly device: RoomDevice;
  readonly directCount: number;
  readonly totalCount: number;
  readonly worstPing: number;
};

@Injectable()
export class HostElectionService {
  /**
   * Picks the next host among online devices other than the current one. While a race runs, only the devices that hold
   * its state can continue it. Then come those on the outgoing host's version, most reachable online peers with direct
   * links counting first, lowest worst ping, and joining order.
   */
  selectNextHost(room: Room, outgoingVersion?: number): RoomDevice | undefined {
    const online = room.devices.filter(device => device.socket !== null);
    const synced = online.filter(device => device.synced);
    const candidates = (synced.length ? synced : online).filter(device => device.id !== room.hostId);
    if (candidates.length === 0) {
      return undefined;
    }

    const hostVersion = outgoingVersion ?? room.devices.find(device => device.id === room.hostId)?.version;
    const sameVersion = hostVersion === undefined
      ? []
      : candidates.filter(device => device.version === hostVersion);
    const pool = sameVersion.length > 0 ? sameVersion : candidates;

    let best = this.scoreCandidate(pool[0]!, online);
    for (let index = 1; index < pool.length; index += 1) {
      const challenger = this.scoreCandidate(pool[index]!, online);
      if (this.isBetter(challenger, best)) {
        best = challenger;
      }
    }
    return best.device;
  }

  shouldReplaceHostOnMissing(room: Room, now = Date.now()): boolean {
    const onlineIds = new Set(room.devices.filter(device => device.socket !== null).map(device => device.id));
    for (const [reporterId, reportedAt] of room.hostMissingReports) {
      if (now - reportedAt > HOST_MISSING_WINDOW_MS || !onlineIds.has(reporterId) || reporterId === room.hostId) {
        room.hostMissingReports.delete(reporterId);
      }
    }

    const reportCount = room.hostMissingReports.size;
    if (reportCount === 0) {
      return false;
    }

    const hostOnline = onlineIds.has(room.hostId);
    if (!hostOnline) {
      return true;
    }

    const otherOnlineCount = onlineIds.size - 1;
    return reportCount > otherOnlineCount / 2;
  }

  private scoreCandidate(candidate: RoomDevice, online: readonly RoomDevice[]): CandidateScore {
    let directCount = 0;
    let totalCount = 0;
    let worstPing = 0;

    for (const other of online) {
      if (other.id === candidate.id) {
        continue;
      }
      const link = this.resolveLink(candidate, other);
      if (!link) {
        continue;
      }
      totalCount += 1;
      if (!link.relayed) {
        directCount += 1;
      }
      if (link.pingMs > worstPing) {
        worstPing = link.pingMs;
      }
    }

    return {
      device: candidate,
      directCount,
      totalCount,
      worstPing: totalCount > 0 ? worstPing : Number.POSITIVE_INFINITY,
    };
  }

  private resolveLink(a: RoomDevice, b: RoomDevice): PeerLink | undefined {
    const fromA = a.peers.get(b.id);
    const fromB = b.peers.get(a.id);
    if (!fromA) {
      return fromB;
    }
    if (!fromB) {
      return fromA;
    }
    if (fromA.relayed !== fromB.relayed) {
      return fromA.relayed ? fromB : fromA;
    }
    return {
      relayed: fromA.relayed,
      pingMs: Math.min(fromA.pingMs, fromB.pingMs),
    };
  }

  private isBetter(challenger: CandidateScore, current: CandidateScore): boolean {
    if (challenger.directCount !== current.directCount) {
      return challenger.directCount > current.directCount;
    }
    if (challenger.totalCount !== current.totalCount) {
      return challenger.totalCount > current.totalCount;
    }
    return challenger.worstPing < current.worstPing;
  }
}
