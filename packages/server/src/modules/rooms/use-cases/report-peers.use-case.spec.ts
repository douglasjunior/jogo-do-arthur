import { afterEach, beforeEach, describe, expect, it } from '@rstest/core';

import type { RoomDevice } from '../models/room.model.js';
import { HostElectionService } from '../services/host-election.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';
import { FakeHandshakeReporter } from '../testing/fake-handshake-reporter.js';
import { FakeRoomStore } from '../testing/fake-room-store.js';
import { FakeRoomSocket } from '../testing/fake-room-transport.js';

import { ReportPeersUseCase } from './report-peers.use-case.js';


describe('ReportPeersUseCase', () => {
  let registry: RoomRegistryService;
  let handshakes: FakeHandshakeReporter;
  let useCase: ReportPeersUseCase;

  beforeEach(() => {
    registry = new RoomRegistryService(new HostElectionService(), new FakeRoomStore());
    handshakes = new FakeHandshakeReporter();
    useCase = new ReportPeersUseCase(registry, handshakes);
  });

  afterEach(() => {
    registry.onModuleDestroy();
  });

  it('should replace the previous peer report and ignore self entries', () => {
    const s1 = new FakeRoomSocket();
    const { device } = registry.createRoom(1, 6, true, 1, s1);

    useCase.execute(s1, {
      type: 'peers.report',
      peers: [
        { deviceId: device.id, pingMs: 0, relayed: false },
        { deviceId: 'peer-a', pingMs: 25, relayed: false },
      ],
    });
    expect([...device.peers.entries()]).toEqual([['peer-a', { pingMs: 25, relayed: false }]]);

    useCase.execute(s1, {
      type: 'peers.report',
      peers: [{ deviceId: 'peer-b', pingMs: 40, relayed: true }],
    });
    expect([...device.peers.entries()]).toEqual([['peer-b', { pingMs: 40, relayed: true }]]);
  });

  it('should ignore sockets without an active device', () => {
    useCase.execute(new FakeRoomSocket(), { type: 'peers.report', peers: [] });
    const orphan = new FakeRoomSocket();
    registry.attachSocket(orphan, 'ZZZZZZ', 'missing');
    useCase.execute(orphan, { type: 'peers.report', peers: [] });
  });

  describe('handshakes', () => {
    let first: { device: RoomDevice; socket: FakeRoomSocket };
    let second: { device: RoomDevice; socket: FakeRoomSocket };

    beforeEach(() => {
      const [host, guest] = [new FakeRoomSocket(), new FakeRoomSocket()];
      const { room, device } = registry.createRoom(1, 6, true, 1, host);
      first = { device, socket: host };
      second = { device: registry.addDevice(room, 1, 1, guest).device, socket: guest };
    });

    const report = (from: typeof first, to: typeof first, relayed = false) => {
      useCase.execute(from.socket, { type: 'peers.report', peers: [{ deviceId: to.device.id, pingMs: 20, relayed }] });
    };

    it('should report a connection once, with the path of the second report', () => {
      report(first, second, false);
      expect(handshakes.reported).toEqual([]);

      report(first, second, true);
      report(first, second, true);

      expect(handshakes.reported).toEqual([{ id: expect.stringMatching(/^[0-9a-f]{64}$/), relayed: true }]);
    });

    it('should give the same id from both sides', () => {
      report(first, second);
      report(first, second);
      report(second, first);
      report(second, first);

      expect(handshakes.reported).toHaveLength(2);
      expect(new Set(handshakes.reported.map(({ id }) => id)).size).toBe(1);
    });

    it('should not report again a connection that keeps dropping and coming back', () => {
      for (let index = 0; index < 5; index += 1) {
        report(first, second);
        report(first, second);
        useCase.execute(first.socket, { type: 'peers.report', peers: [] });
      }

      expect(handshakes.reported).toHaveLength(1);
    });

    it('should wait for two reports in a row', () => {
      report(first, second);
      useCase.execute(first.socket, { type: 'peers.report', peers: [] });
      report(first, second);

      expect(handshakes.reported).toEqual([]);
    });

    it('should give another id when a page reloads, even without a report in between', () => {
      report(first, second);
      report(first, second);
      second.device.page += 1;
      report(first, second);
      report(first, second);

      expect(new Set(handshakes.reported.map(({ id }) => id)).size).toBe(2);
    });

    it('should not report a peer that is not in the room', () => {
      for (let index = 0; index < 3; index += 1) {
        useCase.execute(first.socket, { type: 'peers.report', peers: [{ deviceId: 'stranger', pingMs: 20, relayed: false }] });
      }

      expect(handshakes.reported).toEqual([]);
    });
  });
});
