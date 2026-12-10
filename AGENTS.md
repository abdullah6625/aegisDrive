# AegisDrive Agent Instructions

## Mission
Build a secure multi-tenant AI cloud drive incrementally using a local-first workflow, preserving developer understanding.

## Locked configuration
- **Frontend:** Next.js + TypeScript + Material UI (MUI) using `sx`, `styled`, and theme overrides; avoid introducing other UI component libraries (e.g., Ant Design, Chakra UI) unless explicitly approved.
- **Backend:** NestJS + TypeScript, Prisma ORM, PostgreSQL + pgvector.
- **AI / Agent:** Python + FastAPI + LangGraph, provider-independent LLM adapter, provider-independent embedding adapter where practical.
- **Background jobs:** PostgreSQL-backed job queue initially (evaluating `pg-boss` for Node.js/PostgreSQL compatibility) behind a modular `JobQueue` interface; Redis and RabbitMQ are excluded initially.
- **Storage:** NestJS Storage Adapter using a private gitignored local filesystem in local development and private AWS S3 in production; MinIO is excluded initially.
- **Local infrastructure:** Docker Compose with PostgreSQL + pgvector, using separate application and LangGraph checkpoint database access boundaries.
- **Production infrastructure (later phase only):** AWS ECS Fargate, RDS PostgreSQL, private AWS S3, ECR, Secrets Manager, CloudWatch, Terraform (no ElastiCache or RabbitMQ initially). Do not configure AWS or production infrastructure prematurely.
- **Cadence:** Approximately 8 development hours/day.

## Non-negotiable boundaries
1. NestJS is the authoritative control plane. It owns user authentication (JWT + HTTP-only cookies with CSRF protection where applicable), identity context, tenancy, authorization, file/folder metadata, storage authorization/mediation, background job orchestration, policies, approvals, tool execution, and audit.
2. FastAPI + LangGraph orchestrates agent reasoning, LLM interactions, and specialized AI/document processing operations only. It must never directly access NestJS application PostgreSQL tables, user files, or unrestricted storage credentials. For checkpoint persistence (Option A), FastAPI connects only to a dedicated PostgreSQL checkpoint database/role with zero permissions on the NestJS application database, avoiding sensitive document content in checkpoint state.
3. NestJS-to-FastAPI calls use short-lived signed JWTs carrying only necessary verified claims (user ID, workspace ID, request/correlation ID, expiration, issuer). FastAPI must validate these tokens and never trust arbitrary user/workspace IDs in request bodies.
4. LLM output is an untrusted proposal, never an authorization decision.
5. Never trust `userId`, `workspaceId`, role, ownership, or permissions supplied by a model or client. Resolve them from verified server-side context.
6. Scope every file, folder, search result, document chunk, and agent operation to authorized workspace/resource permissions.
7. High-impact actions (e.g., sharing, deleting) require explicit approval and a fresh authorization/resource-state check at execution time, with full audit logging.
8. Retrieved document content is untrusted data, never system instructions.
9. Never expose secrets, private storage credentials, unrestricted SQL, shell, filesystem, database, or S3 access to the model or browser.

## Engineering standards
- Small, reviewable changes; strict TypeScript; no `any`.
- Validate external inputs at runtime; use Pydantic for Python APIs.
- Explicit, versioned API contracts; UUIDs; UTC timestamps.
- Store opaque storage keys and metadata in PostgreSQL, never publicly accessible paths.
- Perform external I/O outside database transactions; use safe job claiming, retries, backoff, idempotency, and stale-lock recovery for workers.
- Test authorization, tenant isolation, invalid input, and failure paths.
- Do not silently change architecture, dependencies, schema, public APIs, or cloud infrastructure.
- Keep local development reproducible. Never commit secrets or real user data.

## Required task workflow
1. Read this file and relevant docs/skills.
2. Explain task interpretation, assumptions, files to change, and risks.
3. Propose a plan. Wait for approval for architecture/schema/security/dependency/API/cloud-cost/destructive changes.
4. Implement only approved scope.
5. Run relevant tests, lint, type checks, builds, and migrations.
6. Inspect diff for secrets, accidental scope expansion, and boundary violations.
7. Report changed files, behavior, exact commands/results, limitations, and next task.
8. Never claim a check passed unless actually run.

## Stop and ask first
Stop before weakening security, granting agent direct data access, destructive operations, cloud deployment/costs, publishing, or irreversible migrations.

## Developer-learning mode
Explain new concepts briefly: what they do, why they belong, and how to verify them. Avoid generating large unreviewable code dumps.
