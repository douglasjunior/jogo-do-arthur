import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { type RawData, WebSocket, WebSocketServer } from 'ws';

import { MAX_MESSAGE_BYTES, ROOMS_WS_PATH, type ServerMessage } from '../models/room-message.model.js';
import type { IRoomSocket, IRoomTransportPort } from '../ports/room-transport.port.js';


/** Pings keep idle sockets alive through proxies, which drop a quiet connection after about a minute. */
const HEARTBEAT_INTERVAL_MS = 25_000;
const MAX_SOCKETS = 2_000;
const MAX_SOCKETS_PER_ADDRESS = 20;
const UPGRADE_RATE: Rate = { capacity: 30, perSecond: 0.5 };
const MESSAGE_RATE: Rate = { capacity: 256, perSecond: 32 };
const POLICY_VIOLATION = 1008;
const DEFAULT_ALLOWED_ORIGINS = 'https://douglasjunior.work';

type Rate = { readonly capacity: number; readonly perSecond: number };

class TokenBucket {
  private tokens: number;
  private updatedAt = Date.now();

  constructor(private readonly rate: Rate) {
    this.tokens = rate.capacity;
  }

  take(): boolean {
    this.refill();
    if (this.tokens < 1) {
      return false;
    }
    this.tokens -= 1;
    return true;
  }

  isFull(): boolean {
    this.refill();
    return this.tokens >= this.rate.capacity;
  }

  private refill(): void {
    const now = Date.now();
    this.tokens = Math.min(this.rate.capacity, this.tokens + (now - this.updatedAt) / 1000 * this.rate.perSecond);
    this.updatedAt = now;
  }
}

type AddressUsage = { sockets: number; readonly upgrades: TokenBucket };

class WsRoomSocket implements IRoomSocket {
  readonly id = randomUUID();
  private readonly messageListeners = new Set<(data: unknown) => void>();
  private readonly closeListeners = new Set<() => void>();
  private closing = false;

  constructor(
    private readonly socket: WebSocket,
    readonly address: string,
    rate: Rate,
    logger: Logger,
    private readonly isShuttingDown: () => boolean,
  ) {
    const bucket = new TokenBucket(rate);
    socket.on('message', (raw: RawData) => {
      if (this.closing || this.isShuttingDown()) {
        return;
      }
      if (!bucket.take()) {
        logger.warn(`room_rate_limited: socket=${this.id}`);
        this.close(POLICY_VIOLATION, 'rate limited');
        return;
      }
      const data = this.parseJson(raw.toString());
      this.messageListeners.forEach(listener => listener(data));
    });
    socket.on('close', () => {
      if (this.isShuttingDown()) {
        return;
      }
      this.closeListeners.forEach(listener => listener());
    });
  }

  send(message: ServerMessage): void {
    if (this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(message));
    }
  }

  onMessage(listener: (data: unknown) => void): () => void {
    this.messageListeners.add(listener);
    return () => this.messageListeners.delete(listener);
  }

  onClose(listener: () => void): () => void {
    this.closeListeners.add(listener);
    return () => this.closeListeners.delete(listener);
  }

  close(code?: number, reason?: string): void {
    this.closing = true;
    this.socket.close(code, reason);
  }

  private parseJson(text: string): unknown {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
}

@Injectable()
export class WsRoomTransportAdapter implements IRoomTransportPort, OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WsRoomTransportAdapter.name);
  private readonly server = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES });
  private readonly allowedOrigins = this.parseAllowedOrigins(process.env.ALLOWED_ORIGINS);
  private readonly allowLocalOrigins = process.env.NODE_ENV !== 'production';
  private readonly trustedProxyHops = this.parseHops(process.env.TRUSTED_PROXY_HOPS);
  private readonly connectionListeners = new Set<(socket: IRoomSocket) => void>();
  private readonly alive = new WeakSet<WebSocket>();
  private readonly addresses = new Map<string, AddressUsage>();
  private heartbeat?: ReturnType<typeof setInterval>;
  private shuttingDown = false;
  private readonly onUpgrade = (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    this.handleUpgrade(request, socket, head);
  };

  constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

  onConnection(listener: (socket: IRoomSocket) => void): () => void {
    this.connectionListeners.add(listener);
    return () => this.connectionListeners.delete(listener);
  }

  onModuleInit(): void {
    this.httpAdapterHost.httpAdapter.getHttpServer().on('upgrade', this.onUpgrade);
    this.heartbeat = setInterval(() => this.sweep(), HEARTBEAT_INTERVAL_MS);
  }

  async onModuleDestroy(): Promise<void> {
    // Silence app listeners before terminating so graceful shutdown leaves persisted rooms untouched.
    this.shuttingDown = true;
    clearInterval(this.heartbeat);
    this.httpAdapterHost.httpAdapter.getHttpServer().off('upgrade', this.onUpgrade);
    for (const client of this.server.clients) {
      client.terminate();
    }
    await new Promise<void>(done => this.server.close(() => done()));
  }

  private sweep(): void {
    for (const client of this.server.clients) {
      if (!this.alive.has(client)) {
        client.terminate();
        continue;
      }
      this.alive.delete(client);
      client.ping();
    }
    for (const [address, usage] of this.addresses) {
      if (usage.sockets === 0 && usage.upgrades.isFull()) {
        this.addresses.delete(address);
      }
    }
  }

  private handleUpgrade(request: IncomingMessage, socket: Duplex, head: Buffer): void {
    const rawUrl = request.url ?? '/';
    const queryIndex = rawUrl.indexOf('?');
    const pathname = queryIndex === -1 ? rawUrl : rawUrl.slice(0, queryIndex);
    if (pathname !== ROOMS_WS_PATH) {
      socket.destroy();
      return;
    }
    const { origin } = request.headers;
    if (!this.isOriginAllowed(origin)) {
      this.logger.warn(`room_origin_rejected: origin=${origin ?? '(none)'}`);
      this.refuse(socket, '403 Forbidden');
      return;
    }
    const address = this.clientAddress(request);
    const usage = this.addresses.get(address) ?? {
      sockets: 0,
      upgrades: new TokenBucket(UPGRADE_RATE),
    };
    this.addresses.set(address, usage);
    if (this.server.clients.size >= MAX_SOCKETS) {
      this.logger.warn('room_capacity_reached');
      this.refuse(socket, '503 Service Unavailable');
      return;
    }
    if (usage.sockets >= MAX_SOCKETS_PER_ADDRESS || !usage.upgrades.take()) {
      this.logger.warn(`room_address_limited: address=${address}`);
      this.refuse(socket, '429 Too Many Requests');
      return;
    }
    this.accept(request, socket, head, address, usage);
  }

  private accept(
    request: IncomingMessage,
    socket: Duplex,
    head: Buffer,
    address: string,
    usage: AddressUsage,
  ): void {
    this.server.handleUpgrade(request, socket, head, (webSocket) => {
      // ws reports a frame it refuses (over MAX_MESSAGE_BYTES, malformed) as an error, thrown without a listener.
      webSocket.on('error', error => this.logger.warn(`room_socket_error: ${error.message}`));
      usage.sockets += 1;
      webSocket.on('close', () => {
        usage.sockets -= 1;
      });
      this.alive.add(webSocket);
      webSocket.on('pong', () => this.alive.add(webSocket));
      const roomSocket = new WsRoomSocket(webSocket, address, MESSAGE_RATE, this.logger, () => this.shuttingDown);
      this.connectionListeners.forEach(listener => listener(roomSocket));
    });
  }

  private refuse(socket: Duplex, status: string): void {
    socket.write(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
    socket.destroy();
  }

  /**
   * Each of the `TRUSTED_PROXY_HOPS` proxies in front of this server appends the address it saw to `X-Forwarded-For`,
   * so the client's sits that many entries from the end.
   */
  private clientAddress(request: IncomingMessage): string {
    const forwarded = request.headers['x-forwarded-for'];
    if (this.trustedProxyHops > 0 && forwarded) {
      const entries = [forwarded].flat().join(',').split(',').map(entry => entry.trim()).filter(entry => entry.length > 0);
      const address = entries.at(-this.trustedProxyHops);
      if (address) {
        return address;
      }
    }
    return request.socket.remoteAddress ?? 'unknown';
  }

  private parseAllowedOrigins(raw: string | undefined): ReadonlySet<string> {
    const entries = (raw ?? DEFAULT_ALLOWED_ORIGINS)
      .split(',')
      .map(origin => origin.trim().replace(/\/+$/, ''))
      .filter(origin => origin.length > 0);
    return new Set(entries);
  }

  private parseHops(raw: string | undefined): number {
    const hops = Number(raw);
    return Number.isInteger(hops) && hops > 0 ? hops : 0;
  }

  private isOriginAllowed(origin: string | undefined): boolean {
    if (!origin) {
      return false;
    }
    const normalized = origin.replace(/\/+$/, '');
    if (this.allowedOrigins.has(normalized)) {
      return true;
    }
    if (!this.allowLocalOrigins) {
      return false;
    }
    return this.isLocalOrPrivateOrigin(normalized);
  }

  private isLocalOrPrivateOrigin(origin: string): boolean {
    let url: URL;
    try {
      url = new URL(origin);
    } catch {
      return false;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return false;
    }
    const host = url.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.local')) {
      return true;
    }
    return this.isPrivateIpv4(host);
  }

  private isPrivateIpv4(host: string): boolean {
    const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
    if (!match) {
      return false;
    }
    const [a, b] = match.slice(1).map(Number) as [number, number, number, number];
    return a === 10
      || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168);
  }
}
