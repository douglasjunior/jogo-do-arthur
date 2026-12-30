import { z } from 'zod';


export const ROOMS_WS_PATH = '/rooms';
export const MAX_MESSAGE_BYTES = 64 * 1024;
const kartCountSchema = z.union([z.literal(6), z.literal(10)]);
const MAX_PEERS = 9;

const seatsSchema = z.union([z.literal(1), z.literal(2)]);
const positiveIntSchema = z.number().int().positive();
const nonEmptyIdSchema = z.string().min(1).max(128);
const roomCodeSchema = z.string().min(1).max(32);

const signalPayloadSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('offer'),
    sdp: z.string().min(1),
  }),
  z.object({
    kind: z.literal('answer'),
    sdp: z.string().min(1),
  }),
  z.object({
    kind: z.literal('candidate'),
    candidate: z.string(),
    mid: z.string().nullable(),
  }),
]);

const peerReportSchema = z.object({
  deviceId: nonEmptyIdSchema,
  pingMs: z.number().finite().nonnegative(),
  relayed: z.boolean(),
});

const clientMessageSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('rooms.watch'),
  }),
  z.object({
    type: z.literal('room.create'),
    karts: kartCountSchema,
    isPublic: z.boolean(),
    version: positiveIntSchema,
    seats: seatsSchema,
  }),
  z.object({
    type: z.literal('room.join'),
    version: positiveIntSchema,
    code: roomCodeSchema,
    seats: seatsSchema,
  }),
  z.object({
    type: z.literal('room.rejoin'),
    version: positiveIntSchema,
    code: roomCodeSchema,
    deviceId: nonEmptyIdSchema,
    token: nonEmptyIdSchema,
    reloaded: z.boolean(),
  }),
  z.object({
    type: z.literal('room.leave'),
  }),
  z.object({
    type: z.literal('page.closing'),
  }),
  z.object({
    type: z.literal('signal.send'),
    to: nonEmptyIdSchema,
    page: positiveIntSchema,
    signal: signalPayloadSchema,
  }),
  z.object({
    type: z.literal('race.sync'),
    synced: z.boolean(),
  }),
  z.object({
    type: z.literal('peers.report'),
    peers: z.array(peerReportSchema).max(MAX_PEERS),
  }),
  z.object({
    type: z.literal('host.missing'),
    epoch: positiveIntSchema,
  }),
  z.object({
    type: z.literal('host.handover'),
    epoch: positiveIntSchema,
  }),
  z.object({
    type: z.literal('turn.request'),
  }),
]);

export type KartCount = z.infer<typeof kartCountSchema>;
export type Seats = z.infer<typeof seatsSchema>;
export type SignalPayload = z.infer<typeof signalPayloadSchema>;
export type ClientMessage = z.infer<typeof clientMessageSchema>;

export type IceServer = {
  readonly urls: readonly string[];
  readonly username?: string;
  readonly credential?: string;
};

export type RoomDeviceSummary = {
  readonly id: string;
  readonly seats: Seats;
  readonly online: boolean;
  readonly page: number;
  readonly version: number;
};

export type RoomSummary = {
  readonly code: string;
  readonly karts: KartCount;
  /** Seats taken, the ones held for a device that dropped included. */
  readonly players: number;
};

export type ErrorCode =
  | 'room-full'
  | 'room-not-found'
  | 'version-mismatch'
  | 'rejoin-refused'
  | 'too-many-attempts'
  | 'too-many-rooms'
  | 'server-full'
  | 'turn-unavailable'
  | 'peer-unavailable';

export type ServerMessage =
  | {
    readonly type: 'rooms.list';
    readonly rooms: readonly RoomSummary[];
  }
  | {
    readonly type: 'room.joined';
    readonly code: string;
    readonly deviceId: string;
    readonly token: string;
    readonly iceServers: readonly IceServer[];
  }
  | {
    readonly type: 'room.state';
    readonly karts: KartCount;
    readonly isPublic: boolean;
    readonly code: string;
    readonly version: number;
    readonly epoch: number;
    readonly hostId: string;
    readonly ownerId: string;
    readonly devices: readonly RoomDeviceSummary[];
  }
  | {
    readonly type: 'signal.received';
    readonly from: string;
    readonly signal: SignalPayload;
  }
  | {
    readonly type: 'turn.credentials';
    readonly iceServers: readonly IceServer[];
  }
  | {
    readonly type: 'error';
    readonly code: ErrorCode;
  };

export type ParseResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false };

export function parseClientMessage(data: unknown): ParseResult<ClientMessage> {
  const result = clientMessageSchema.safeParse(data);
  return result.success ? { ok: true, value: result.data } : { ok: false };
}
