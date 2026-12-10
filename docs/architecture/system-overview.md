# System overview

## Core Services & Security Boundary

- **Next.js + TypeScript + Material UI (MUI)** is the web UI. It uses MUI theming, responsive layout components, `sx`, `styled`, and theme overrides (without additional component libraries such as Ant Design or Chakra UI unless explicitly approved). It communicates only with NestJS and never accesses databases, storage, or internal agent services directly.
- **NestJS + TypeScript** is the authoritative application control plane. It owns user authentication (JWTs + HTTP-only cookies, Secure in production, with CSRF protection where applicable), identity context, multi-tenant authorization, workspace and resource permissions, file/folder metadata (via Prisma), storage authorization and mediation, background job orchestration, policy enforcement, approval workflows, audit logging, and the tool gateway / tool execution.
- **FastAPI + LangGraph** owns agent reasoning and orchestration, LLM interactions (via a provider-independent LLM adapter and embedding adapter where practical), specialized AI/document processing operations, and LangGraph checkpoint persistence. It must never directly access NestJS application tables, user files, or unrestricted storage credentials.

### Service-to-Service & Checkpoint Isolation

- **Service-to-service auth:** NestJS authenticates calls to FastAPI with short-lived signed JWTs carrying only necessary verified claims (user ID, workspace ID, request/correlation ID, issuer, expiration). FastAPI validates these tokens and never trusts arbitrary user or workspace IDs in request bodies.
- **LangGraph checkpoint isolation (Option A):** FastAPI connects exclusively to a dedicated PostgreSQL checkpoint database and role with zero permissions on the NestJS application database. Checkpoints store references and appropriately redacted state rather than sensitive document contents.

## Data, Queue & Storage Architecture

- **PostgreSQL + pgvector** (with **Prisma** for NestJS models) is the primary database for structured metadata, vectors, reliable PostgreSQL-backed background jobs, and isolated LangGraph checkpoints.
- **Background Processing (`JobQueue`):** Uses a PostgreSQL-backed job queue initially (evaluating `pg-boss` for Node.js/PostgreSQL compatibility) behind a modular `JobQueue` interface. Workers use safe job claiming, retries, backoff, idempotency, and stale-lock recovery, performing external I/O outside database transactions and using a transactional outbox pattern where appropriate.
- **Storage Adapter:** Abstracts private local filesystem storage (gitignored) during local development and private AWS S3 (private buckets, least-privilege IAM, authorized presigned URLs) in production. PostgreSQL stores opaque storage keys and metadata, never publicly accessible paths.
- **Excluded Initially:** RabbitMQ, Redis, MinIO, and AWS ElastiCache are excluded from initial implementation and initial deployment. Abstractions remain modular so dedicated brokers or caches can be introduced later if justified.

## Core Flows

- **Agent flow:** `Browser -> NestJS (auth/tenancy) -> FastAPI + LangGraph (signed JWT, isolated checkpoint DB) -> NestJS tool gateway -> policy check / approval -> execution-time recheck -> business operation -> audit`
- **Storage contract:** `NestJS authorizes upload -> client uploads to returned local or S3 target -> client calls upload-completion endpoint -> NestJS verifies stored object -> NestJS updates metadata and schedules processing`
- **Document processing lifecycle (NestJS-owned):**
  1. User uploads a document through the authorized NestJS upload workflow.
  2. NestJS verifies upload completion.
  3. NestJS creates a processing job (transactional outbox where appropriate).
  4. NestJS worker claims the job safely.
  5. Worker retrieves authorized file bytes through the Storage Adapter (outside DB transactions).
  6. NestJS calls FastAPI for specialized extraction, chunking, or embedding operations.
  7. NestJS validates the returned data.
  8. NestJS persists chunks and vectors in PostgreSQL + pgvector.
  9. Worker marks the job completed or handles retry/failure.

## Agent Security Principles

- LLM output is untrusted; application code authorizes and executes all actions.
- Retrieved document contents are untrusted data, never system instructions.
- Every retrieval operation enforces tenant and resource-level permissions.
- Never expose unrestricted SQL, shell, filesystem, database, or S3 access to the agent or browser.
- High-impact actions (such as sharing and deleting) require explicit approval and a fresh authorization and resource-state recheck at execution time.
- Maintain auditable records of agent tool calls and sensitive operations.

## Local-First Development Strategy

Build and verify the application locally (via Docker Compose with PostgreSQL + pgvector and separate app/checkpoint database boundaries) before configuring AWS or production infrastructure:

1. **Phase 1 — Local foundation:** Next.js + MUI, NestJS, FastAPI + LangGraph, PostgreSQL + pgvector, Prisma, PostgreSQL-backed `JobQueue`, Storage Adapter (local private disk), Docker Compose, and local environment configuration.
2. **Phase 2 — Core working application:** Registration/login, NestJS auth & authorization, multi-tenant workspaces, MUI dashboard/UI, file/folder management, upload/download workflows, and basic agent integration.
3. **Phase 3 — AI functionality:** LangGraph workflows, provider-independent LLM & embedding adapters, document extraction/chunking/embedding pipeline, permission-aware pgvector search, and secure agent tool execution.
4. **Phase 4 — Security and reliability:** Policies and approvals, audit logging, prompt injection defenses, tenant isolation testing, background job reliability, and integration/E2E testing.
5. **Phase 5 — Production deployment (later phase):** AWS ECS Fargate, AWS RDS PostgreSQL, private AWS S3, ECR, Secrets Manager, CloudWatch, Terraform, production domain/HTTPS, CI/CD, and monitoring (without ElastiCache or RabbitMQ initially).
