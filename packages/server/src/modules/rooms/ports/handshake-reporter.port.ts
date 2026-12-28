export type Handshake = {
  /** What identifies the connection, hashed, so the two sides and a resend give the same value. */
  readonly id: string;
  readonly relayed: boolean;
};

export interface IHandshakeReporterPort {
  /** Hands the handshake over and returns at once: a dashboard that is down never holds a room. */
  report(handshake: Handshake): void;
}

export const IHandshakeReporterPort = Symbol('IHandshakeReporterPort');
