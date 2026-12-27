import { Logger } from '@nestjs/common';
import type { HttpAdapterHost } from '@nestjs/core';
import { afterEach, beforeEach, describe, expect, it, rs } from '@rstest/core';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { WebSocket } from 'ws';

import type { IRoomSocket } from '../ports/room-transport.port.js';

import { WsRoomTransportAdapter } from './ws-room-transport.adapter.js';


describe('WsRoomTransportAdapter', () => {
  let httpServer: Server;
  let adapter: WsRoomTransportAdapter;
  let port: number;
  let accepted: IRoomSocket[];
  const sockets: WebSocket[] = [];

  const open = (path: string, origin?: string, forwardedFor?: string) => {
    const headers = {
      ...origin ? { origin } : {},
      ...forwardedFor ? { 'x-forwarded-for': forwardedFor } : {},
    };
    const socket = new WebSocket(`ws://127.0.0.1:${port}${path}`, { headers });
    sockets.push(socket);
    return socket;
  };
  const outcome = (socket: WebSocket) =>
    new Promise<string>((done) => {
      socket.once('open', () => done('open'));
      socket.once('unexpected-response', (_req, res) => done(`http-${res.statusCode}`));
      socket.once('error', () => done('error'));
    });
  const start = () => {
    adapter = new WsRoomTransportAdapter({ httpAdapter: { getHttpServer: () => httpServer } } as HttpAdapterHost);
    accepted = [];
    adapter.onConnection(socket => accepted.push(socket));
    adapter.onModuleInit();
  };

  let warn: ReturnType<typeof rs.spyOn>;

  beforeEach(async () => {
    warn = rs.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    httpServer = createServer((_req, res) => res.end());
    await new Promise<void>(done => httpServer.listen(0, '127.0.0.1', done));
    port = (httpServer.address() as AddressInfo).port;
    start();
  });

  afterEach(async () => {
    rs.useRealTimers();
    rs.unstubAllEnvs();
    rs.restoreAllMocks();
    for (const socket of sockets.splice(0)) {
      socket.terminate();
    }
    await adapter.onModuleDestroy();
    await new Promise<void>(done => httpServer.close(() => done()));
  });

  it('should accept listed origins and local or private network origins outside production', async () => {
    expect(await outcome(open('/rooms', 'https://douglasjunior.work'))).toBe('open');
    expect(await outcome(open('/rooms', 'http://localhost:8080'))).toBe('open');
    expect(await outcome(open('/rooms', 'http://127.0.0.1:8080'))).toBe('open');
    expect(await outcome(open('/rooms', 'http://[::1]:8080'))).toBe('open');
    expect(await outcome(open('/rooms', 'http://ipad.local:8080'))).toBe('open');
    expect(await outcome(open('/rooms', 'http://10.0.0.5:8080'))).toBe('open');
    expect(await outcome(open('/rooms', 'http://172.16.0.5:8080'))).toBe('open');
    expect(await outcome(open('/rooms', 'http://192.168.1.20:8080'))).toBe('open');
    expect(accepted).toHaveLength(8);
  });

  it.each([
    undefined,
    'https://evil.example',
    'not a url',
    'ftp://localhost:8080',
    'http://999.0.0.1:8080',
    'http://172.32.0.1:8080',
  ])('should refuse disallowed origin %s', async (origin) => {
    expect(await outcome(open('/rooms', origin))).toBe('http-403');
    expect(accepted).toHaveLength(0);
  });

  it('should refuse localhost in production unless explicitly listed in ALLOWED_ORIGINS', async () => {
    rs.stubEnv('NODE_ENV', 'production');
    rs.stubEnv('ALLOWED_ORIGINS', 'https://game.example/');
    await adapter.onModuleDestroy();
    start();

    expect(await outcome(open('/rooms', 'http://localhost:8080'))).toBe('http-403');
    expect(await outcome(open('/rooms', 'https://game.example'))).toBe('open');
  });

  it('should destroy an upgrade to any other path and accept query strings on /rooms', async () => {
    expect(await outcome(open('/other', 'https://douglasjunior.work'))).toBe('error');
    expect(await outcome(open('/rooms?v=1', 'https://douglasjunior.work'))).toBe('open');
  });

  it('should exchange JSON messages, pass non-JSON text as raw text, and report close', async () => {
    const socket = open('/rooms', 'https://douglasjunior.work');
    await outcome(socket);
    const roomSocket = accepted[0]!;
    const received: unknown[] = [];
    const unsubMsg = roomSocket.onMessage(data => received.push(data));
    const unsubUnusedClose = roomSocket.onClose(() => undefined);
    unsubUnusedClose();
    const closed = new Promise<void>(done => roomSocket.onClose(done));
    const reply = new Promise<string>(done => socket.once('message', data => done(String(data))));

    socket.send('{"type":"room.leave"}');
    socket.send('not json');
    roomSocket.send({ type: 'error', code: 'room-full' });

    expect(await reply).toBe('{"type":"error","code":"room-full"}');
    await rs.waitFor(() => expect(received).toEqual([{ type: 'room.leave' }, 'not json']));
    unsubMsg();
    roomSocket.close(1000, 'bye');
    await closed;
    roomSocket.send({ type: 'error', code: 'room-full' });
  });

  it('should allow a burst of 100 messages and close with 1008 once 256 are exceeded, ignoring queued messages', async () => {
    const burstSocket = open('/rooms', 'https://douglasjunior.work');
    await outcome(burstSocket);
    const burstReceived: unknown[] = [];
    accepted[0]!.onMessage(data => burstReceived.push(data));

    for (let i = 0; i < 100; i += 1) {
      burstSocket.send('{"type":"turn.request"}');
    }
    await rs.waitFor(() => expect(burstReceived).toHaveLength(100));

    const limitedSocket = open('/rooms', 'https://douglasjunior.work');
    await outcome(limitedSocket);
    const limitedReceived: unknown[] = [];
    accepted[1]!.onMessage(data => limitedReceived.push(data));
    const closeCode = new Promise<number>(done => limitedSocket.once('close', code => done(code)));

    for (let i = 0; i < 270; i += 1) {
      limitedSocket.send('{"type":"turn.request"}');
    }

    expect(await closeCode).toBe(1008);
    expect(limitedReceived).toHaveLength(256);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('room_rate_limited'));
  });

  it('should keep sockets that answer pings, terminate silent ones, and sweep idle addresses', async () => {
    rs.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    await adapter.onModuleDestroy();
    start();

    const answering = open('/rooms', 'https://douglasjunior.work');
    const silent = open('/rooms', 'https://douglasjunior.work');
    await Promise.all([outcome(answering), outcome(silent)]);
    silent.pong = () => undefined;
    (silent as unknown as { _receiver: { removeAllListeners: (event: string) => void } })._receiver.removeAllListeners('ping');
    const terminated = new Promise<void>(done => silent.once('close', () => done()));

    rs.advanceTimersByTime(25_000);
    const { server, alive } = adapter as unknown as { server: { clients: Set<WebSocket> }; alive: WeakSet<WebSocket> };
    await rs.waitFor(() => expect([...server.clients].filter(client => alive.has(client))).toHaveLength(1));

    rs.advanceTimersByTime(25_000);
    await terminated;

    answering.close();
    await rs.waitFor(() => expect(server.clients.size).toBe(0));
    rs.advanceTimersByTime(120_000);
    const { addresses } = adapter as unknown as { addresses: Map<string, unknown> };
    expect(addresses.size).toBe(0);
  });

  it('should extract client address from X-Forwarded-For using TRUSTED_PROXY_HOPS', async () => {
    rs.stubEnv('TRUSTED_PROXY_HOPS', '2');
    await adapter.onModuleDestroy();
    start();

    await outcome(open('/rooms', 'https://douglasjunior.work', '198.51.100.1, 203.0.113.9, 10.0.0.1'));
    await outcome(open('/rooms', 'https://douglasjunior.work', '198.51.100.2'));
    expect(accepted[0]?.address).toBe('203.0.113.9');
    expect(accepted[1]?.address).toBe('127.0.0.1');
  });

  it('should enforce per-address socket limit and global capacity limit', async () => {
    const opened = await Promise.all(Array.from({ length: 20 }, () => outcome(open('/rooms', 'https://douglasjunior.work'))));
    expect(opened.every(status => status === 'open')).toBe(true);
    expect(await outcome(open('/rooms', 'https://douglasjunior.work'))).toBe('http-429');

    const { server } = adapter as unknown as { server: { clients: Set<unknown> } };
    rs.spyOn(server.clients, 'size', 'get').mockReturnValue(2_000);
    expect(await outcome(open('/rooms', 'https://douglasjunior.work'))).toBe('http-503');
  });

  it('should reject oversized frames with a socket error log', async () => {
    const socket = open('/rooms', 'https://douglasjunior.work');
    await outcome(socket);
    const closed = new Promise<number>(done => socket.once('close', code => done(code)));
    socket.send('x'.repeat(64 * 1024 + 1));
    expect(await closed).toBe(1009);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('room_socket_error'));
  });

  it('should unsubscribe connection listeners cleanly', async () => {
    const extra = rs.fn();
    const unsub = adapter.onConnection(extra);
    unsub();
    await outcome(open('/rooms', 'https://douglasjunior.work'));
    expect(extra).not.toHaveBeenCalled();
  });

  it('should drop socket listeners before terminating on module destroy', async () => {
    const socket = open('/rooms', 'https://douglasjunior.work');
    await outcome(socket);
    const onClose = rs.fn();
    const onMessage = rs.fn();
    accepted[0]!.onClose(onClose);
    accepted[0]!.onMessage(onMessage);

    await adapter.onModuleDestroy();
    expect(onClose).not.toHaveBeenCalled();
    expect(onMessage).not.toHaveBeenCalled();
  });
});
