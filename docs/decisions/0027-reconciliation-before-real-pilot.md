# ADR 0027: Reconciliation before real pilot

## Status

Accepted.

## Context

Observability exposes health and symptoms, but a real pilot also needs entity-level consistency checks before operators enqueue repairs or controlled syncs.

## Decision

Add a dynamic reconciliation layer after observability. Findings are calculated from the current internal state and are not persisted yet. Repair actions only enqueue existing jobs or retry stored job attempts, with explicit confirmation by default.

## Rationale

- Dynamic findings keep the model flexible while reconciliation rules mature.
- Enqueue-only repair actions reuse existing idempotent job flows.
- Confirmation prevents accidental repair runs.
- No reconciliation endpoint calls Bling or Magazord directly.
- Mass real sync, frontend dashboard, webhooks and logistics remain out of scope.

## Consequences

Operators can inspect inconsistencies by account and entity type, preview a safe repair action, and enqueue a single controlled job when appropriate.
