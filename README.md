# AegisDrive

Secure multi-tenant AI cloud drive for document search, summarization, comparison, and controlled file operations.

**Stack:** Next.js + TypeScript + Material UI (MUI), NestJS + TypeScript + Prisma, Python FastAPI + LangGraph, provider-independent LLM & embedding adapters, PostgreSQL + pgvector (data, vectors, PostgreSQL-backed `JobQueue`, isolated LangGraph checkpoints), NestJS Storage Adapter (private local filesystem in dev, private AWS S3 in prod), Docker Compose (local), and Terraform/AWS (later production phase). Redis, RabbitMQ, MinIO, and AWS ElastiCache are excluded initially.

**Security principle:** NestJS is the authoritative control plane. The LLM proposes actions, and retrieved document content is untrusted data. NestJS independently authenticates, authorizes, validates, mediates storage, orchestrates background jobs, executes tools, and audits operations. FastAPI orchestrates agent reasoning using short-lived NestJS-signed JWTs and connects only to an isolated LangGraph checkpoint database, never directly accessing NestJS tables or user files.

Before implementation, read `AGENTS.md`, `.agents/rules/architecture.md`, `.agents/rules/security.md`, and `docs/architecture/system-overview.md`.
