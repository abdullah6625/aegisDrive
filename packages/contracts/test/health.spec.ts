import { describe, expect, it } from 'vitest';
import {
  ApiErrorSchema,
  LivenessResponseSchema,
  ReadinessResponseSchema,
  UtcIsoTimestampSchema,
  UuidSchema,
} from '../src/index.js';

describe('@aegisdrive/contracts common schemas', () => {
  it('accepts valid UUIDs and UTC ISO timestamps', () => {
    expect(
      UuidSchema.parse('550e8400-e29b-41d4-a716-446655440000'),
    ).toBe('550e8400-e29b-41d4-a716-446655440000');

    expect(
      UtcIsoTimestampSchema.parse('2026-12-10T05:55:00.000Z'),
    ).toBe('2026-12-10T05:55:00.000Z');
  });

  it('rejects invalid UUIDs and non-UTC timestamps', () => {
    expect(UuidSchema.safeParse('not-a-uuid').success).toBe(false);
    expect(
      UtcIsoTimestampSchema.safeParse('2026-12-10T10:55:00+05:00').success,
    ).toBe(false);
    expect(
      UtcIsoTimestampSchema.safeParse('2026-12-10 10:55:00').success,
    ).toBe(false);
  });

  it('validates structured API errors', () => {
    const parsed = ApiErrorSchema.parse({
      code: 'VALIDATION_ERROR',
      message: 'Request payload is invalid',
      correlationId: '550e8400-e29b-41d4-a716-446655440000',
      timestamp: '2026-12-10T05:55:00.000Z',
      issues: [{ field: 'workspaceId', message: 'Invalid UUID' }],
    });

    expect(parsed.code).toBe('VALIDATION_ERROR');
    expect(parsed.issues).toHaveLength(1);
  });
});

describe('@aegisdrive/contracts health schemas', () => {
  it('validates liveness response', () => {
    const parsed = LivenessResponseSchema.parse({
      service: 'aegis-api',
      version: 'v1',
      status: 'ok',
      timestamp: '2026-12-10T05:55:00.000Z',
    });

    expect(parsed.status).toBe('ok');
  });

  it('separates core readiness from optional downstream agent availability', () => {
    const degradedWithAgentDown = ReadinessResponseSchema.parse({
      service: 'aegis-api',
      version: 'v1',
      status: 'degraded',
      timestamp: '2026-12-10T05:55:00.000Z',
      checks: {
        database: 'ready',
        pgvector: 'ready',
        jobQueue: 'ready',
        storage: 'ready',
      },
      downstream: {
        agent: 'unavailable',
      },
    });

    expect(degradedWithAgentDown.status).toBe('degraded');
    expect(degradedWithAgentDown.checks.database).toBe('ready');
    expect(degradedWithAgentDown.downstream.agent).toBe('unavailable');
  });

  it('rejects readiness payloads with missing checks or invalid statuses', () => {
    const missingChecks = ReadinessResponseSchema.safeParse({
      service: 'aegis-api',
      version: 'v1',
      status: 'ready',
      timestamp: '2026-12-10T05:55:00.000Z',
      downstream: { agent: 'ready' },
    });

    const badStatus = ReadinessResponseSchema.safeParse({
      service: 'aegis-api',
      version: 'v1',
      status: 'healthy',
      timestamp: '2026-12-10T05:55:00.000Z',
      checks: {
        database: 'ready',
        pgvector: 'ready',
        jobQueue: 'ready',
        storage: 'ready',
      },
      downstream: { agent: 'ready' },
    });

    expect(missingChecks.success).toBe(false);
    expect(badStatus.success).toBe(false);
  });
});
