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
    expect(roomSocket.isOpen).toBe(true);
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
    expect(roomSocket.isOpen).toBe(false);
    await closed;
    roomSocket.send({ type: 'error', code: 'room-full' });
  });

  it('should allow a burst of 100 messages, close with 1008 once 512 are exceeded, block the address for 10 minutes, and keep other sockets open', async () => {
    rs.useFakeTimers({ toFake: ['Date'] });
    rs.setSystemTime(1_000_000);
    rs.stubEnv('TRUSTED_PROXY_HOPS', '1');
    await adapter.onModuleDestroy();
    start();

    const burstSocket = open('/rooms', 'https://douglasjunior.work', '198.51.100.1');
    await outcome(burstSocket);
    const burstReceived: unknown[] = [];
    accepted[0]!.onMessage(data => burstReceived.push(data));

    for (let i = 0; i < 100; i += 1) {
      burstSocket.send('{"type":"turn.request"}');
    }
    await rs.waitFor(() => expect(burstReceived).toHaveLength(100));

    const limitedSocket = open('/rooms', 'https://douglasjunior.work', '198.51.100.1');
    await outcome(limitedSocket);
    const limitedReceived: unknown[] = [];
    accepted[1]!.onMessage(data => limitedReceived.push(data));
    const closeCode = new Promise<number>(done => limitedSocket.once('close', code => done(code)));

    for (let i = 0; i < 530; i += 1) {
      limitedSocket.send('{"type":"turn.request"}');
    }

    expect(await closeCode).toBe(1008);
    expect(limitedReceived).toHaveLength(512);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('room_rate_limited'));

    // New connections from the abusive address get 429 during the block, while existing sockets and other addresses work.
    expect(await outcome(open('/rooms', 'https://douglasjunior.work', '198.51.100.1'))).toBe('http-429');
    expect(await outcome(open('/rooms', 'https://douglasjunior.work', '198.51.100.2'))).toBe('open');
    burstSocket.send('{"type":"turn.request"}');
    await rs.waitFor(() => expect(burstReceived).toHaveLength(101));

    // The address stays blocked until the 10 minutes are over.
    rs.setSystemTime(1_599_999);
    expect(await outcome(open('/rooms', 'https://douglasjunior.work', '198.51.100.1'))).toBe('http-429');
    rs.setSystemTime(1_600_000);
    expect(await outcome(open('/rooms', 'https://douglasjunior.work', '198.51.100.1'))).toBe('open');
  });

  it('should enforce the per-connection byte rate (1 MB burst then 64 KB/s) and block the address when exceeded', async () => {
    rs.useFakeTimers({ toFake: ['Date'] });
    rs.setSystemTime(2_000_000);
    await adapter.onModuleDestroy();
    start();

    const steady = open('/rooms', 'https://douglasjunior.work');
    await outcome(steady);
    const steadyReceived: unknown[] = [];
    accepted[0]!.onMessage(data => steadyReceived.push(data));
    const chunk60Kb = JSON.stringify({ type: 'turn.request', pad: 'a'.repeat(60 * 1024) });

    // 16 frames (~960 KB) fit within the 1 MB burst; after 1 s (+64 KB), another 60 KB frame also fits.
    for (let i = 0; i < 16; i += 1) {
      steady.send(chunk60Kb);
    }
    await rs.waitFor(() => expect(steadyReceived).toHaveLength(16));
    rs.setSystemTime(2_001_000);
    steady.send(chunk60Kb);
    await rs.waitFor(() => expect(steadyReceived).toHaveLength(17));

    // Exceeding the 1 MB burst closes with 1008 and blocks the address while existing sockets stay open.
    const flooder = open('/rooms', 'https://douglasjunior.work');
    await outcome(flooder);
    const flooderReceived: unknown[] = [];
    accepted[1]!.onMessage(data => flooderReceived.push(data));
    const closeCode = new Promise<number>(done => flooder.once('close', code => done(code)));

    for (let i = 0; i < 18; i += 1) {
      flooder.send(chunk60Kb);
    }

    expect(await closeCode).toBe(1008);
    expect(flooderReceived).toHaveLength(17);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('reason=bytes'));
    expect(await outcome(open('/rooms', 'https://douglasjunior.work'))).toBe('http-429');

    steady.send('{"type":"turn.request"}');
    await rs.waitFor(() => expect(steadyReceived).toHaveLength(18));
  });

  it('should terminate a slow consumer whose bufferedAmount exceeds 1 MB without blocking its address', async () => {
    const healthy = open('/rooms', 'https://douglasjunior.work');
    const slow = open('/rooms', 'https://douglasjunior.work');
    await Promise.all([outcome(healthy), outcome(slow)]);
    const healthyReceived: unknown[] = [];
    accepted[0]!.onMessage(data => healthyReceived.push(data));
    const slowClosed = new Promise<void>(done => accepted[1]!.onClose(done));

    const { server } = adapter as unknown as { server: { clients: Set<WebSocket> } };
    const slowServerSocket = [...server.clients][1]!;
    rs.spyOn(slowServerSocket, 'bufferedAmount', 'get').mockReturnValue(1024 * 1024);
    const terminateSpy = rs.spyOn(slowServerSocket, 'terminate');
    const closeSpy = rs.spyOn(slowServerSocket, 'close');

    accepted[1]!.send({ type: 'error', code: 'room-full' });
    accepted[1]!.send({ type: 'error', code: 'room-full' });

    await slowClosed;
    expect(terminateSpy).toHaveBeenCalledTimes(1);
    expect(closeSpy).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('room_slow_consumer'));
    expect(await outcome(open('/rooms', 'https://douglasjunior.work'))).toBe('open');

    healthy.send('{"type":"turn.request"}');
    await rs.waitFor(() => expect(healthyReceived).toHaveLength(1));
  });

  it('should sweep expired address blocks and bound the block map size', async () => {
    rs.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    rs.setSystemTime(3_000_000);
    await adapter.onModuleDestroy();
    start();

    const internal = adapter as unknown as {
      blockedUntil: Map<string, number>;
      blockAddress: (address: string) => void;
    };

    internal.blockAddress('198.51.100.1');
    rs.advanceTimersByTime(25_000);
    expect(internal.blockedUntil.has('198.51.100.1')).toBe(true);

    rs.advanceTimersByTime(10 * 60_000);
    expect(internal.blockedUntil.has('198.51.100.1')).toBe(false);

    // Filling past the cap evicts the oldest entries so memory never grows without limit.
    for (let i = 0; i < 10_005; i += 1) {
      internal.blockAddress(`10.0.${Math.floor(i / 256)}.${i % 256}`);
    }
    expect(internal.blockedUntil.size).toBe(10_000);
    expect(internal.blockedUntil.has('10.0.0.0')).toBe(false);
    expect(internal.blockedUntil.has('10.0.0.5')).toBe(true);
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
