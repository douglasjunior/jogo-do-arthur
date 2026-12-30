import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { afterEach, beforeEach, describe, expect, it, rs } from '@rstest/core';
import { mkdtempSync, rmSync } from 'node:fs';
import { connect as netConnect, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { WebSocket } from 'ws';

import { AppModule } from './app.module.js';
import type { ServerMessage } from './modules/rooms/models/room-message.model.js';


class WsClient {
  private readonly queue: ServerMessage[] = [];
  private readonly waiters: ((message: ServerMessage) => void)[] = [];

  constructor(readonly socket: WebSocket) {
    socket.on('message', (data) => {
      const message = JSON.parse(String(data)) as ServerMessage;
      const waiter = this.waiters.shift();
      if (waiter) {
        waiter(message);
      } else {
        this.queue.push(message);
      }
    });
  }

  send(payload: unknown): void {
    this.socket.send(JSON.stringify(payload));
  }

  next(): Promise<ServerMessage> {
    const queued = this.queue.shift();
    if (queued) {
      return Promise.resolve(queued);
    }
    return new Promise<ServerMessage>(resolve => this.waiters.push(resolve));
  }
}

describe('AppModule', () => {
  let app: INestApplication;
  let base: string;
  const sockets: WebSocket[] = [];

  const connect = async (): Promise<WsClient> => {
    const socket = new WebSocket(`${base.replace('http', 'ws')}/rooms`, {
      headers: { origin: 'http://localhost:8080' },
    });
    sockets.push(socket);
    const client = new WsClient(socket);
    await new Promise<void>(resolve => socket.once('open', () => resolve()));
    return client;
  };

  beforeEach(async () => {
    app = await NestFactory.create(AppModule, { logger: false });
    await app.listen(0, '127.0.0.1');
    base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    sockets.splice(0).forEach(socket => socket.terminate());
    await app.close();
    rs.unstubAllEnvs();
  });

  it('should answer /health', async () => {
    expect((await request(app.getHttpServer()).get('/health')).body).toEqual({ status: 'ok' });
  });

  it('should survive a malformed // upgrade path without crashing and keep answering /health', async () => {
    const { port } = app.getHttpServer().address() as AddressInfo;
    const raw = netConnect({ host: '127.0.0.1', port });
    const closed = new Promise<void>(resolve => raw.once('close', () => resolve()));
    await new Promise<void>(resolve => raw.once('connect', () => resolve()));
    raw.write(
      'GET // HTTP/1.1\r\n'
      + 'Host: 127.0.0.1\r\n'
      + 'Upgrade: websocket\r\n'
      + 'Connection: Upgrade\r\n'
      + 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n'
      + 'Sec-WebSocket-Version: 13\r\n'
      + '\r\n',
    );
    await closed;

    expect((await request(app.getHttpServer()).get('/health')).body).toEqual({ status: 'ok' });
  });

  it('should create a room, join with duo seats, exchange offer and answer, enforce limits, and switch host', async () => {
    const host = await connect();
    host.send({ type: 'room.create', karts: 10, isPublic: true, version: 2, seats: 2 });
    const hostJoined = await host.next() as Extract<ServerMessage, { type: 'room.joined' }>;
    const hostState1 = await host.next() as Extract<ServerMessage, { type: 'room.state' }>;
    expect(hostJoined.type).toBe('room.joined');
    expect(hostState1).toMatchObject({
      type: 'room.state',
      code: hostJoined.code,
      version: 2,
      epoch: 1,
      hostId: hostJoined.deviceId,
      ownerId: hostJoined.deviceId,
      devices: [{ id: hostJoined.deviceId, seats: 2, online: true, page: 1, version: 2 }],
    });

    const wrongVersion = await connect();
    wrongVersion.send({ type: 'room.join', version: 1, code: hostJoined.code, seats: 1 });
    expect(await wrongVersion.next()).toEqual({ type: 'error', code: 'version-mismatch' });

    const duo1 = await connect();
    duo1.send({ type: 'room.join', version: 2, code: hostJoined.code.toLowerCase(), seats: 2 });
    const duo1Joined = await duo1.next() as Extract<ServerMessage, { type: 'room.joined' }>;
    const duo1State = await duo1.next() as Extract<ServerMessage, { type: 'room.state' }>;
    await host.next();
    expect(duo1State.devices).toHaveLength(2);

    const duo2 = await connect();
    duo2.send({ type: 'room.join', version: 2, code: hostJoined.code, seats: 2 });
    const duo2Joined = await duo2.next() as Extract<ServerMessage, { type: 'room.joined' }>;
    await Promise.all([duo2.next(), duo1.next(), host.next()]);

    const roomClients = [host, duo1, duo2];
    for (let i = 0; i < 2; i += 1) {
      const duo = await connect();
      duo.send({ type: 'room.join', version: 2, code: hostJoined.code, seats: 2 });
      expect(await duo.next()).toMatchObject({ type: 'room.joined' });
      roomClients.push(duo);
      await Promise.all(roomClients.map(client => client.next()));
    }

    const extra = await connect();
    extra.send({ type: 'room.join', version: 2, code: hostJoined.code, seats: 1 });
    expect(await extra.next()).toEqual({ type: 'error', code: 'room-full' });

    host.send({ type: 'signal.send', to: duo1Joined.deviceId, page: 1, signal: { kind: 'offer', sdp: 'v=0-offer' } });
    expect(await duo1.next()).toEqual({
      type: 'signal.received',
      from: hostJoined.deviceId,
      signal: { kind: 'offer', sdp: 'v=0-offer' },
    });

    duo1.send({ type: 'signal.send', to: hostJoined.deviceId, page: 1, signal: { kind: 'answer', sdp: 'v=0-answer' } });
    expect(await host.next()).toEqual({
      type: 'signal.received',
      from: duo1Joined.deviceId,
      signal: { kind: 'answer', sdp: 'v=0-answer' },
    });

    duo2.send({
      type: 'peers.report',
      peers: [
        { deviceId: hostJoined.deviceId, pingMs: 12, relayed: false },
        { deviceId: duo1Joined.deviceId, pingMs: 14, relayed: false },
      ],
    });
    host.send({ type: 'host.handover', epoch: 1 });

    const [hostStateAfter, duo1StateAfter, duo2StateAfter] = await Promise.all([
      host.next(),
      duo1.next(),
      duo2.next(),
    ]) as Extract<ServerMessage, { type: 'room.state' }>[];

    expect(hostStateAfter.epoch).toBe(2);
    expect(hostStateAfter.hostId).toBe(duo2Joined.deviceId);
    expect(hostStateAfter.ownerId).toBe(hostJoined.deviceId);
    expect(duo1StateAfter.hostId).toBe(duo2Joined.deviceId);
    expect(duo2StateAfter.hostId).toBe(duo2Joined.deviceId);
  });

  it('should relay a joining device’s signaling burst and accept reports for all nine peers', async () => {
    const host = await connect();
    host.send({ type: 'room.create', karts: 10, isPublic: true, version: 2, seats: 1 });
    const hostJoined = await host.next() as Extract<ServerMessage, { type: 'room.joined' }>;
    await host.next();
    const present = [{ client: host, id: hostJoined.deviceId }];

    for (let i = 0; i < 8; i += 1) {
      const client = await connect();
      client.send({ type: 'room.join', version: 2, code: hostJoined.code, seats: 1 });
      const joined = await client.next() as Extract<ServerMessage, { type: 'room.joined' }>;
      present.push({ client, id: joined.deviceId });
      await Promise.all(present.map(peer => peer.client.next()));
    }

    const last = await connect();
    last.send({ type: 'room.join', version: 2, code: hostJoined.code, seats: 1 });
    const joined = await last.next() as Extract<ServerMessage, { type: 'room.joined' }>;
    const state = await last.next() as Extract<ServerMessage, { type: 'room.state' }>;
    expect(state.karts).toBe(10);
    expect(state.devices).toHaveLength(10);
    await Promise.all(present.map(peer => peer.client.next()));

    const offer = { kind: 'offer', sdp: 'v=0' };
    const answer = { kind: 'answer', sdp: 'v=0' };
    const candidates = Array.from({ length: 24 }, (_, i) => ({ kind: 'candidate', candidate: `candidate:${i}`, mid: '0' }));
    for (const { id } of present) {
      for (const signal of [offer, ...candidates]) last.send({ type: 'signal.send', to: id, page: 1, signal });
    }
    last.send({ type: 'peers.report', peers: present.map(({ id }) => ({ deviceId: id, pingMs: 12, relayed: false })) });

    for (const { client } of present) {
      for (const signal of [offer, ...candidates]) {
        expect(await client.next()).toEqual({ type: 'signal.received', from: joined.deviceId, signal });
      }
      client.send({ type: 'signal.send', to: joined.deviceId, page: 1, signal: answer });
    }
    for (const { id } of present) {
      expect(await last.next()).toEqual({ type: 'signal.received', from: id, signal: answer });
    }
    last.send({ type: 'signal.send', to: hostJoined.deviceId, page: 1, signal: candidates[0] });
    expect(await host.next()).toEqual({ type: 'signal.received', from: joined.deviceId, signal: candidates[0] });
  });

  it('should preserve the room and its kart count across a restart and host page reload', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'jogo-app-'));
    const dbPath = join(dir, 'rooms.db');
    rs.stubEnv('ROOMS_DB_PATH', dbPath);

    let firstApp: INestApplication | undefined;
    let secondApp: INestApplication | undefined;
    const extraSockets: WebSocket[] = [];
    const connectTo = async (target: INestApplication): Promise<WsClient> => {
      const { port } = target.getHttpServer().address() as AddressInfo;
      const socket = new WebSocket(`ws://127.0.0.1:${port}/rooms`, {
        headers: { origin: 'http://localhost:8080' },
      });
      extraSockets.push(socket);
      const client = new WsClient(socket);
      await new Promise<void>(resolve => socket.once('open', () => resolve()));
      return client;
    };

    try {
      firstApp = await NestFactory.create(AppModule, { logger: false });
      await firstApp.listen(0, '127.0.0.1');

      const host = await connectTo(firstApp);
      host.send({ type: 'room.create', karts: 10, isPublic: true, version: 2, seats: 1 });
      const hostJoined = await host.next() as Extract<ServerMessage, { type: 'room.joined' }>;
      await host.next();

      const guest = await connectTo(firstApp);
      guest.send({ type: 'room.join', version: 2, code: hostJoined.code, seats: 1 });
      const guestJoined = await guest.next() as Extract<ServerMessage, { type: 'room.joined' }>;
      await Promise.all([guest.next(), host.next()]);

      // Hand over once so epoch > 1, then shut down with both sockets live.
      host.send({ type: 'host.handover', epoch: 1 });
      await Promise.all([host.next(), guest.next()]);

      await firstApp.close();
      firstApp = undefined;

      secondApp = await NestFactory.create(AppModule, { logger: false });
      await secondApp.listen(0, '127.0.0.1');

      const rejoinedGuest = await connectTo(secondApp);
      rejoinedGuest.send({
        type: 'room.rejoin',
        version: 2,
        code: hostJoined.code,
        deviceId: guestJoined.deviceId,
        token: guestJoined.token,
        reloaded: true,
      });
      const rejoinAck = await rejoinedGuest.next() as Extract<ServerMessage, { type: 'room.joined' }>;
      const state = await rejoinedGuest.next() as Extract<ServerMessage, { type: 'room.state' }>;

      expect(rejoinAck).toMatchObject({
        type: 'room.joined',
        code: hostJoined.code,
        deviceId: guestJoined.deviceId,
        token: guestJoined.token,
      });
      expect(state).toMatchObject({
        type: 'room.state',
        code: hostJoined.code,
        karts: 10,
        version: 2,
        epoch: 3,
        hostId: guestJoined.deviceId,
        ownerId: hostJoined.deviceId,
        devices: [
          { id: hostJoined.deviceId, online: false, version: 2 },
          { id: guestJoined.deviceId, online: true, page: 2, version: 2 },
        ],
      });
    } finally {
      extraSockets.splice(0).forEach(socket => socket.terminate());
      await firstApp?.close();
      await secondApp?.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
