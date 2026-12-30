import type { ServerMessage } from '../models/room-message.model.js';
import type { IRoomSocket, IRoomTransportPort } from '../ports/room-transport.port.js';


let nextId = 0;

export class FakeRoomSocket implements IRoomSocket {
  readonly id = `socket-${++nextId}`;
  readonly sent: ServerMessage[] = [];
  closed?: { readonly code?: number; readonly reason?: string };
  private open = true;
  private readonly messageListeners = new Set<(data: unknown) => void>();
  private readonly closeListeners = new Set<() => void>();

  constructor(readonly address = '203.0.113.10') {}

  get isOpen(): boolean {
    return this.open;
  }

  send(message: ServerMessage): void {
    this.sent.push(message);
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
    this.open = false;
    this.closed = { code, reason };
  }

  receive(data: unknown): void {
    this.messageListeners.forEach(listener => listener(data));
  }

  emitClose(): void {
    this.open = false;
    this.closeListeners.forEach(listener => listener());
  }
}

export class FakeRoomTransport implements IRoomTransportPort {
  private readonly listeners = new Set<(socket: FakeRoomSocket) => void>();

  onConnection(listener: (socket: FakeRoomSocket) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  connect(address?: string): FakeRoomSocket {
    const socket = new FakeRoomSocket(address);
    this.listeners.forEach(listener => listener(socket));
    return socket;
  }
}
