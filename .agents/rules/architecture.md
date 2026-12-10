---
trigger: always_on
---
Respect service ownership in AGENTS.md. NestJS owns business data and authorization; Python orchestrates the agent through NestJS APIs. Keep services independently testable. Do not introduce new protocols/services without an approved ADR.
