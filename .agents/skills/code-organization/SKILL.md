---
name: code-organization
description: >
  Defines the internal organization of files and modules in TypeScript and NestJS:
  minimal public surface, a total ban on barrel exports (index.ts), export restricted
  to real external consumption and placement of helpers as private methods in Use
  Case, Adapter and Service classes. Establishes readability and immutability
  conventions with const. Use when creating, editing or refactoring classes, methods
  and functions.
---

# Internal organization of modules and code

> **Maintaining this skill**
>
> Update this document whenever **any rule described here** changes. The criterion is not
> *which* rule — it is the nature of the change: a project rule on public surface, helper
> placement or readability changed -> update; a technical refactor that preserves the
> described pattern -> leave it alone.

This guideline applies to TypeScript code and NestJS modules in `packages/server`.

## Minimal public surface

### Ban on barrel exports (`index.ts`)

Using `index.ts` files to re-export multiple symbols from a folder or module is
**forbidden across `packages/server`**.

Correct — direct, targeted import from the source file:

```typescript
import { CreateRoomUseCase } from './use-cases/create-room.use-case.js';
import { IRoomTransportPort } from './ports/room-transport.port.js';
```

Avoid — barrel re-export:

```typescript
// index.ts inside use-cases/ or modules/rooms/
export * from './create-room.use-case.js';
export * from './join-room.use-case.js';
```

### `export` only under real external consumption

Do not add `export` for convenience or in anticipation. Export only what is consumed outside
the file:

1. Keep types, internal interfaces, constants and helper classes local, without `export`, if
   only the file itself uses them (e.g. `TokenBucket` in `WsRoomTransportAdapter`, `SlidingWindow` in `RoomRegistryService`).
2. If, after a refactor, a symbol is not imported by any other file, remove `export`.
3. Do not export internal constants if they belong strictly to the class implementation.

## Where the helper lives

### A single-consumer helper does not become a separate file

A helper function used exclusively by a single class must not be extracted to a separate
file with its own test suite. Keep it in the same file as its consumer.

### What belongs in `utils/`

A file in `utils/` (`*.util.ts`) holds **pure functions**, with no side effects (no I/O, no
clock, no randomness, no injected state), that **two or more classes share** and whose content
**justifies the reuse**. All three conditions are required.

### In classes, the helper is a private method

When the file contains a class that owns the behavior (a Use Case, Adapter, Service or
Handler), any supporting helper function is declared as a **`private` method of the class**,
not as a free function loose in the file body:

```typescript
@Injectable()
export class HostElectionService {
  selectNextHost(room: Room): RoomDevice | undefined {
    // ...
  }

  private scoreCandidate(candidate: RoomDevice, online: readonly RoomDevice[]): CandidateScore {
    // ...
  }
}
```

Only `type` and `interface` definitions, local helper classes and immutable configuration
constants stay at the file's top level.

## Readability and flow clarity

### `const` by default

Use `const` for every variable declaration. Use `let` only when reassigning the value is
strictly necessary.

### Early return and guard clauses

Avoid deeply nested `if/else` blocks. Use guard clauses with an early return right at the
start of methods:

```typescript
execute(socket: IRoomSocket, message: JoinRoomMessage): boolean {
  if (this.registry.isJoinRateLimited(socket.address)) {
    socket.send({ type: 'error', code: 'too-many-attempts' });
    return false;
  }
  const room = this.registry.room(message.code);
  if (!room) {
    this.registry.recordFailedJoin(socket.address);
    socket.send({ type: 'error', code: 'room-not-found' });
    return false;
  }
  // ...
}
```

## Checklist

- [ ] No `index.ts` file created (`pnpm lint` fails on any `index.ts` in `packages/server/src`).
- [ ] Every `import` points directly to the file that declares the symbol.
- [ ] Only externally consumed classes, interfaces and functions have `export`.
- [ ] Helper functions supporting classes are declared as `private` methods.
- [ ] Variables declared with `const`, except for deliberate reassignment.
- [ ] Methods structured with guard clauses and early returns, without nested `if/else`.
