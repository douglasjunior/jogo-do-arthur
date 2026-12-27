---
name: code-comments
description: >
  Defines when a comment is allowed and when it is noise in TypeScript and NestJS
  code. Eliminates obvious comments that repeat the code, section headers, explained
  imports and narration of past edits. Establishes the three-question test and the
  mandatory pruning pass before closing the task. Use when creating, editing or
  reviewing .ts, .json or YAML files.
---

# Source code comments

> **Maintaining this skill**
>
> Update this document whenever **any rule described here** changes. The criterion is not
> *which* rule — it is the nature of the change: the project's comment policy changed ->
> update; a technical refactor that preserves the described policy -> leave it alone.

This rule applies to every TypeScript source file (`*.ts`), configuration file (`*.json`,
`*.yaml`) and workflow in the repository.

## A comment is the exception, not a habit

Avoid comments unless they are strictly necessary to explain a non-intuitive decision, an
external technical constraint, a tradeoff or context that cannot be reached by reading the
code alone.

Correct — explains an external constraint the code does not express on its own:

```typescript
// ws reports a frame it refuses (over MAX_MESSAGE_BYTES, malformed) as an error, thrown without a listener.
webSocket.on('error', error => this.logger.warn(`room_socket_error: ${error.message}`));
```

Avoid — repeats the visible mechanics of the code:

```typescript
// logs websocket errors
webSocket.on('error', error => this.logger.warn(`room_socket_error: ${error.message}`));
```

## Three-question test

Submit every intended comment to the three questions below before writing it. If the answer
to any of them is "no", **the comment does not go in**:

1. **Does it say something the code does not?** If the information can be inferred by reading
   the types, the method name or the following statements, it is noise.
2. **Would a competent reader try the alternative it rules out?** Comments explaining "why we
   did not do X" only make sense if X is an attractive, common approach that fails for a
   non-obvious reason.
3. **Will it still be true after the next refactor?** Only durable decisions survive.

## Catalog of forbidden comments

- Repeating the signature, class or method name (`// creates a room`).
- Commenting imports or dependency injections.
- Section headers, dividers or visual separators (`// === Private Methods ===`).
- Naming a trivial step inside a method (`// checks if room exists`).
- JSDoc that merely duplicates TypeScript type information.
- Vague `TODO` or `FIXME` comments without context or completion criteria.

## The comment describes today's code

The reader looks at the file in the present, with no interest in the revision history that
produced that line.

- **Do not comment the edit**: Explanations about discarded previous approaches or old bugs
  belong in the commit message.
- **Write from the final result**: Describe the constraint as a characteristic of the current
  code, never as a transition ("became", "stopped using").

## Pruning pass before closing the task

Before finishing any task that adds or changes code:

1. Inspect every added comment line in the diff.
2. Apply the three-question test to each one.
3. Delete any redundant comment, syntax explanation or narration of a recent edit.
