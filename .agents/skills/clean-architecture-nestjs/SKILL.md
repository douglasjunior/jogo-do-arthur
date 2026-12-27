---
name: clean-architecture-nestjs
description: >
  Clean Architecture with Ports & Adapters architectural pattern in NestJS. Defines the
  split into vertical modules, ports typed with Symbol for dependency injection,
  infrastructure adapters, use cases orchestrating business rules and
  inbound adapters (connection handlers, controllers). Use when modeling, creating or
  refactoring modules, ports, adapters and use cases.
---

# Clean Architecture in NestJS (Ports & Adapters)

> **Maintaining this skill**
>
> Update this document whenever **any rule described here** changes. The criterion is not
> *which* rule — it is the nature of the change: an architecture guideline, layering
> convention or injection rule changed -> update; a technical refactor that preserves the
> described pattern -> leave it alone.

This architecture governs the separation of responsibilities across `packages/server`.
The central goal is to isolate business rules from technical details and external libraries
(such as `ws` or HTTP internals), ensuring high testability, low coupling and ease of evolution.

## Orchestration centralized in Use Cases

Behavior orchestration and business rule flow reside exclusively in independent, cohesive **Use Cases** (`*.use-case.ts`). Workflow classes and coupled state machines are not used.

## Vertical split into NestJS modules

Business code is organized into domain-oriented vertical modules under
`packages/server/src/modules/<name>/`. Each module encapsulates its models, ports, adapters,
services, use cases and inbound handlers:

```text
packages/server/src/modules/rooms/
├── models/             # Domain models and zod message schemas (*.model.ts)
├── ports/              # Interfaces and Symbols of technical ports (*.port.ts)
├── adapters/           # Concrete technology implementations (*.adapter.ts)
├── services/           # Concrete domain/utility services with no variation (*.service.ts)
├── use-cases/          # Business rules and orchestration (*.use-case.ts)
├── handlers/           # Primary inbound adapters (*.handler.ts)
└── rooms.module.ts     # NestJS dependency injection configuration and wiring
```

## Layers and conventions

### 1. Ports (`*.port.ts`)

A port defines a boundary contract required by the business rules. Since TypeScript
interfaces are erased at compile time, **every port exports both the `interface` and
a `Symbol` with the same name**:

```typescript
import type { ServerMessage } from '../models/room-message.model.js';

export interface IRoomSocket {
  readonly id: string;
  readonly address: string;
  send(message: ServerMessage): void;
  onMessage(listener: (data: unknown) => void): () => void;
  onClose(listener: () => void): () => void;
  close(code?: number, reason?: string): void;
}

export interface IRoomTransportPort {
  onConnection(listener: (socket: IRoomSocket) => void): () => void;
}

export const IRoomTransportPort = Symbol('IRoomTransportPort');
```

- Place in `packages/server/src/modules/<name>/ports/<port-name>.port.ts`.
- The interface name starts with a capital `I` and ends with `Port`.
- The `Symbol` has the same identifier as the interface.
- Port methods use pure domain types or primitive DTOs, never types from external libraries.

### 2. Adapters (`*.adapter.ts`)

An adapter is the concrete implementation of a technology port (Driven / Secondary Adapter).
It consumes external libraries or I/O drivers (e.g. `WsRoomTransportAdapter` wrapping `ws`):

- Place in `packages/server/src/modules/<name>/adapters/<adapter-name>.adapter.ts`.
- Must be decorated with `@Injectable()`.
- Explicitly declares `implements I<Name>Port`.

### 3. Use Cases (`*.use-case.ts`)

A use case orchestrates a specific system action or business rule. It has a single responsibility:

```typescript
import { Injectable } from '@nestjs/common';

import type { IRoomSocket } from '../ports/room-transport.port.js';
import { IceServersService } from '../services/ice-servers.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';

@Injectable()
export class RequestTurnUseCase {
  constructor(
    private readonly registry: RoomRegistryService,
    private readonly iceServers: IceServersService,
  ) {}

  execute(socket: IRoomSocket): void {
    const membership = this.registry.membership(socket);
    if (!membership) {
      return;
    }
    const room = this.registry.room(membership.code);
    if (!room || this.registry.onlineDevices(room).length < 2) {
      socket.send({ type: 'error', code: 'turn-unavailable' });
      return;
    }
    const servers = this.iceServers.forTurn(membership.deviceId);
    if (!servers) {
      socket.send({ type: 'error', code: 'turn-unavailable' });
      return;
    }
    socket.send({ type: 'turn.credentials', iceServers: servers });
  }
}
```

- Place in `packages/server/src/modules/<name>/use-cases/<action-name>.use-case.ts`.
- Must be decorated with `@Injectable()`.
- Injects ports using `@Inject(IMyPort)` bound to the port's `Symbol`.
- Exposes a primary public method `execute(...)`.
- **Never imports concrete adapter classes directly**: depends exclusively on ports, models and services.

### 4. Concrete Services (`*.service.ts`)

Used for domain logic, in-memory registries or utility calculations when no technology swap is expected (e.g. `RoomRegistryService`, `HostElectionService`, `IceServersService`):

- Place in `packages/server/src/modules/<name>/services/<name>.service.ts`.
- Decorated with `@Injectable()`.

### 5. Controllers and Handlers (`*.controller.ts`, `*.handler.ts`)

Primary inbound adapters (Driving / Primary Adapters). They receive external events (WebSocket connections in `RoomConnectionHandler`, HTTP routes in `AppController`):

- Place in `packages/server/src/modules/<name>/handlers/` or `packages/server/src/`.
- Validate surface input (e.g. `parseClientMessage`) and delegate execution immediately to Use Cases.

## Dependency Registration and Injection in the NestJS Module

The binding between an abstract port and its concrete implementation is configured in
`<name>.module.ts` through `provide` with the port's `Symbol`:

```typescript
@Module({
  providers: [
    { provide: IRoomTransportPort, useClass: WsRoomTransportAdapter },
    IceServersService,
    HostElectionService,
    RoomRegistryService,
    CreateRoomUseCase,
    RoomConnectionHandler,
  ],
})
export class RoomsModule {}
```

## Dependency Rules and Boundaries

1. **Dependency direction**: Handlers/Controllers -> Use Cases -> Ports <- Adapters.
2. **Use cases know no technology**: Use Cases never import anything from `adapters/` or `ws`.
3. **No barrel exports**: Do not create `index.ts` files. Always import directly from the file that defines the symbol.
   `pnpm lint` enforces these boundaries (`import/no-restricted-paths` in `eslint.config.js`): a use case never imports `adapters/`, a module never imports another module's `adapters/`, `ports/` and `models/` never import `adapters/`, `use-cases/`, `handlers/` or `services/`, production code never imports `testing/`, `test/` or specs, and `index.ts` files fail the lint.
4. **One use case per file**: Each Use Case class lives in its own `*.use-case.ts` file, with its corresponding test `*.use-case.spec.ts`.
5. **Mandatory lint and test validation**: Every code change requires running `pnpm build`, `pnpm ts`, `pnpm lint` and `pnpm test:cov`.

## Checklist

- [ ] Port created with an `interface` and a `Symbol` with the same name (`export const IPort = Symbol('IPort')`).
- [ ] Adapter implements the port (`implements IPort`) and uses `@Injectable()`.
- [ ] Use case injects ports via `@Inject(IPort)` and exposes `execute()`.
- [ ] Use case free of imports from `adapters/` or transport libraries.
- [ ] Wiring done in the NestJS module with `{ provide: IPort, useClass: MyAdapter }`.
- [ ] `pnpm build`, `pnpm ts`, `pnpm lint` and `pnpm test:cov` pass.
