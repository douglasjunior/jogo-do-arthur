---
name: room-server
description: >
  The room server in `packages/server` (NestJS, `ws`, SQLite): structure, message protocol, limits against abuse, environment variables, dashboard and deployment. Use when changing `packages/server`, a message between the game and the server, or its deployment.
---

# Room server

Read `clean-architecture-nestjs`, `code-organization`, `code-comments` and `tests-best-practices` before changing the code.

The room server is a NestJS 12 / TypeScript service with `ws` and `zod`, running in a single process. It introduces browsers for WebRTC peer-to-peer races and appoints the race host. The open rooms live in memory and are saved to SQLite (`node:sqlite`) on every change, so a restart does not end them. The file holds only codes, versions, kart counts, whether each room is public, seats, the host and a hash of each token. It never logs tokens, SDP, ICE candidates, or TURN credentials.

A restarted server loads the rooms with every device away and gives them the usual 2 minutes to come back, which the game does by itself. A room with only reserved seats stays open, and the first device back becomes host. A room is deleted when its last device leaves or runs out of time, so nothing else has to clean the file.

## Structure

| Path | Contents |
|---|---|
| `src/main.ts`, `src/app.module.ts`, `src/app.controller.ts` | Bootstrap (default port `3200`) and `GET /health` |
| `src/modules/rooms/models/` | Domain types (`room.model.ts`) and zod message schemas (`room-message.model.ts`) |
| `src/modules/rooms/ports/` | Transport (`IRoomTransportPort`, `IRoomSocket`), saved rooms (`IRoomStorePort`), the version of the published game (`IPublishedGamePort`) and dashboard reports (`IHandshakeReporterPort`, `IRoomsReporterPort`) |
| `src/modules/rooms/adapters/` | `ws` transport on `/rooms` with origin check, heartbeat, and rate limits, the SQLite store, the shared dashboard HTTP client and its reporters, and the reader of the published version |
| `src/modules/rooms/services/` | In-memory room registry, host election, active room reporting, and STUN/TURN `IceServersService` |
| `src/modules/rooms/use-cases/` | One use case per room action (`create`, `join`, `rejoin`, `leave`, `disconnect`, `relay-signal`, `report-peers`, `report-race-sync`, `report-host-missing`, `handover-host`, `request-turn`) |
| `src/modules/rooms/handlers/` | `RoomConnectionHandler` validating frames and dispatching to use cases |
| `src/modules/rooms/testing/` | `FakeRoomSocket` and `FakeRoomTransport` fakes for unit tests |

## Protocol (`WS /rooms`, JSON, max 64 KiB)

- **Client -> server**: `rooms.watch` (from a connection that only follows the list), `room.create` (required `karts` of 6 or 10 and `isPublic`), `room.join`, `room.rejoin`, `room.leave`, `page.closing`, `signal.send` (`offer`, `answer`, `candidate`), `peers.report`, `race.sync` (boolean `synced`, per page), `host.missing`, `host.handover`, `turn.request`.
- **Server -> client**: `rooms.list` (code, karts and players of each public room with someone connected, sent again up to twice per second when it changes), `room.joined` (with STUN-only `iceServers`), `room.state` (includes the fixed `karts` and `isPublic` and is broadcast on every membership or host change), `signal.received`, `turn.credentials`, `error` (`room-full`, `room-not-found`, `version-mismatch`, `rejoin-refused`, `too-many-attempts`, `too-many-rooms`, `server-full`, `turn-unavailable`, `peer-unavailable`).
- **Rules**: up to 100 rooms, seats capped at the room’s kart count (1 or 2 seats per device), up to 9 peers per report, 6-letter consonant codes (`BCDFGHJKLMNPQRSTVWXZ`), `version` equal to the published game's to create a room and never above it to enter one, where it must also reach the room's (any version while the site has not answered), 2-minute seat hold on drop (30 seconds when the page closes), constant-time token verification, monotonic host `epoch`, and 1008 closure on 10 s idle before join, invalid payloads, pre-join room messages, or double joins.

The limit of rooms comes from the TURN relay, which was tested with 200 people going through it at once. If they are about 20% of the players, it serves 1,000, or 100 full rooms of 10.

## Limits against abuse

The numbers are constants in `ws-room-transport.adapter.ts` and `room-registry.service.ts`, each with its reason. All of them are per address, because the server knows nobody.

- **An address has at most 5 open rooms.** The sixth is refused with `too-many-rooms` and nobody is disconnected or blocked. Entering rooms keeps working.
- **Who floods is disconnected, and the address cannot connect again for 10 minutes** (429). Flooding is passing the rate of messages or of bytes of one connection. The other connections that the address already has stay.
- **Who does not read is disconnected but not blocked.** What piles up comes from other devices, who could otherwise get a slow one blocked on purpose.
- **A version above the published one makes the server read the site again**, at most once every 5 s, since the player may have a version published seconds ago. Still above, it is refused, so nobody can raise the version of a room to one that does not exist.

What these limits do not cover, accepted while the game is small:

- An address may be many people: a house, a party, or customers of a mobile carrier. The block and the 5 rooms hold for all of them together.
- Addresses are never saved, only written in the log when one is limited. After a restart nobody is blocked, and rooms opened before it count for nobody.
- An attack from many addresses at once can still take the 100 rooms or the network. That needs a protection service in front of the server.

## Dashboard events

A private dashboard, in the repository `webrtc-dashboard`, counts the WebRTC connections that opened. When a device lists a peer in two `peers.report` in a row, the server sends `POST <DASHBOARD_URL>/events` with the path (`direct` or `relay`), the time and an id. The id is a hash of the two devices and their `page`, so both sides, a resend and a short drop count once, and a reloaded page counts again. The event carries no room, device or address. Sending never holds a room: what the dashboard does not take waits in memory (up to 500 events, one attempt every 30 s).

The server also posts `{ "type": "rooms", "project": "game", "active": <integer> }` to the same endpoint and expects 204. The dashboard stamps the time on arrival. A public or private room counts once if at least one device is connected. Rooms with only seats held in the grace period do not count. The server sends the count at startup, including zero, on changes and every minute. It sends one count at a time, at least 5 seconds apart, and reads the current count at send time. Failed readings are discarded. A change or the next minute brings a fresh reading, and each period of failure logs one warning. With the dashboard off, the count reporter starts no timer.

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3200` | HTTP and WebSocket listen port |
| `ALLOWED_ORIGINS` | `https://douglasjunior.work` | Comma-separated allowed WebSocket `Origin` values (outside `NODE_ENV=production`, localhost and private network origins are also accepted) |
| `TRUSTED_PROXY_HOPS` | `0` | Number of reverse proxies in front of the server for `X-Forwarded-For` |
| `ROOMS_DB_PATH` | `:memory:` (`/data/rooms.db` in the image) | SQLite file with the open rooms. `/data` must be a persistent volume |
| `STUN_URLS` | Google & Cloudflare STUN | Comma-separated STUN URLs |
| `TURN_URLS` | *(empty)* | Comma-separated TURN relay URLs |
| `TURN_SECRET` | *(empty)* | Shared coturn `use-auth-secret` key for HMAC-SHA1 credentials |
| `TURN_TTL_SECONDS` | `7200` | Lifetime of issued TURN credentials in seconds |
| `GAME_VERSION_URL` | `https://karthurgame.com/version.json` (nothing outside `NODE_ENV=production`) | File with the version of the published game, read once a minute and when a device claims a version above it |
| `DASHBOARD_ENABLED` | *(empty)* | `true` sends handshakes and active room counts to the dashboard. Any other value sends nothing |
| `DASHBOARD_URL` | *(empty)* | Address of the dashboard's event port, such as `http://webrtc-dashboard:3301` |

## Deployment

The server runs at `wss://jogo-do-arthur-sala.arc.douglasjunior.work/rooms`, in the CapRover app `jogo-do-arthur-sala`, built from `captain-definition-server` and `Dockerfile.server`. The environment variables live only in CapRover.

A push to `main` that changes something in the server image runs `.github/workflows/deploy-server.yml`: it checks types, lint, and tests, then calls the CapRover webhook, and CapRover builds `main` from GitHub. Open rooms survive a deploy as long as `/data` is a persistent volume of the app. Changes to the game alone deploy nothing. To deploy by hand, run the "Deploy room server" workflow.
