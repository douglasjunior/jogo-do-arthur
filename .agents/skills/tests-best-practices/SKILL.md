---
name: tests-best-practices
description: >
  Rules for automated tests with Rstest and the NestJS Testing Module. Covers the
  golden rule of rs.mock only for external I/O boundaries, creating stubs and
  fakes that implement ports, replacing providers by Symbol, observable-effect
  assertions, determinism (no setTimeout or setImmediate in specs: waitFor and
  fake timers instead) and the 100% coverage target. Use when creating, modifying
  or reviewing *.spec.ts files.
---

# Automated testing best practices

> **Maintaining this skill**
>
> Update this document whenever **any rule described here** changes. The criterion is not
> *which* rule — it is the nature of the change: a testing guideline or convention changed ->
> update; a technical refactor that preserves the described practice -> leave it alone.

This guideline governs all automated tests in `packages/server`, run via Rstest and
integrated with `@nestjs/testing`.

## Stack and commands

- **Framework**: Rstest with `globals: true`; specs import `rs`, `describe`, `it` and `expect` from `@rstest/core`.
- **Environment**: plain Node.js (`testEnvironment: 'node'`).
- **File location**: `*.spec.ts` placed **side by side** with the corresponding production file in `packages/server/src/`.
- **Logs**: a run prints only the results. `packages/server/test/testing-module.ts` provides `createTestLogger()` (silent by default, verbose with `TEST_LOGS=true pnpm test`) and `createTestingModule()`, which passes that logger to the testing module. Assert on logs by spying on `Logger.prototype`.
- **Commands**:
  - `pnpm test`: Runs all tests once.
  - `pnpm test:cov`: Runs tests and enforces 100% coverage of lines, statements and functions.

## Golden rule: `rs.mock` only for external boundaries

**Internal project dependencies (any file located in `packages/server/src/`) must never be
mocked using `rs.mock`.**

- **Allowed with `rs.mock`**: Native Node modules (`node:crypto`, etc.) or third-party I/O libraries.
- **Forbidden with `rs.mock`**: Any project port (`*.port.ts`), adapter (`*.adapter.ts`), use case (`*.use-case.ts`), service (`*.service.ts`) or handler.

Use typed fakes implementing the port interface (`FakeRoomSocket`, `FakeRoomTransport` in `src/modules/rooms/testing/fake-room-transport.ts`) and inject them via the port's `Symbol` (`IRoomTransportPort`) in `createTestingModule`.

```typescript
const transport = new FakeRoomTransport();
const moduleRef = await createTestingModule({
  providers: [
    { provide: IRoomTransportPort, useValue: transport },
    // ...
  ],
}).compile();
```

## Determinism and time handling

Automated tests are deterministic and independent of machine speed. A test never waits for a
fixed duration: it waits for a condition (`rs.waitFor`), or it controls the clock with fake timers.

- Fake timers fake only what the test needs (`toFake: ['setTimeout', 'clearTimeout']`, `['setInterval', 'clearInterval']`, `['Date']`), and every spec that turns them on restores them with `rs.useRealTimers()` in `afterEach`.
- Do not raise `testTimeout` to hide a slow or badly awaited test.

## Coverage targets

The target is **100% coverage of lines, statements and functions** of production code.
`pnpm test:cov` fails below 100% (`rstest.config.ts` excludes `**/*.spec.ts`, `src/**/testing/**` and `src/main.ts`).

For each use case, adapter or service, cover:
1. The happy path;
2. Expected rejections and error codes;
3. Edge cases (empty collections, boundary values, rate limits, timers);
4. Every conditional branch.

## Style conventions

- Tests written in English (`describe('ClassName')`, `it('should ...', () => ...)`).
- Every test name (`it`, `it.each`, ...) starts with `should ` followed by the expected behavior. `eslint.config.js` enforces this prefix.
- Isolate state: reset data and timers in `beforeEach` / `afterEach`.
- No barrel exports: import directly from source files.

## Checklist

- [ ] No `rs.mock` pointing to files in `packages/server/src/`.
- [ ] Fakes implement port interfaces (`implements IRoomTransportPort`).
- [ ] Replacement in the NestJS container done via the port `Symbol`.
- [ ] Fake timers restored in `afterEach`; no fixed-delay waits in specs.
- [ ] `pnpm lint` and `pnpm test:cov` pass at 100%.
