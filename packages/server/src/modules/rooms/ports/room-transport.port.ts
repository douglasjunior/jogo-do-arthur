import type { ServerMessage } from '../models/room-message.model.js';


export interface IRoomSocket {
  readonly id: string;
  /** The address the socket comes from, the client's when trusted proxies stand in front of the server. */
  readonly address: string;
  readonly isOpen: boolean;
  send(message: ServerMessage): void;
  /** Delivers each message as parsed JSON, or as the raw text when it is not JSON. */
  onMessage(listener: (data: unknown) => void): () => void;
  onClose(listener: () => void): () => void;
  close(code?: number, reason?: string): void;
}

export interface IRoomTransportPort {
  onConnection(listener: (socket: IRoomSocket) => void): () => void;
}

export const IRoomTransportPort = Symbol('IRoomTransportPort');
