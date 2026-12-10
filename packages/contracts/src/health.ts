import { z } from 'zod';
import { UtcIsoTimestampSchema } from './common.js';

/**
 * Status of an individual core dependency or optional downstream service.
 */
export const ComponentHealthStatusSchema = z.enum([
  'ready',
  'unavailable',
  'disabled',
]);
export type ComponentHealthStatus = z.infer<typeof ComponentHealthStatusSchema>;

/**
 * Overall readiness of the NestJS control plane.
 * 'degraded' allows the API to remain available when optional downstream
 * services (such as the AI agent) are unavailable.
 */
export const CoreReadinessStatusSchema = z.enum([
  'ready',
  'degraded',
  'unavailable',
]);
export type CoreReadinessStatus = z.infer<typeof CoreReadinessStatusSchema>;

/**
 * Liveness payload for GET /api/v1/health/live.
 */
export const LivenessResponseSchema = z.object({
  service: z.literal('aegis-api'),
  version: z.literal('v1'),
  status: z.literal('ok'),
  timestamp: UtcIsoTimestampSchema,
});
export type LivenessResponse = z.infer<typeof LivenessResponseSchema>;

/**
 * Readiness payload for GET /api/v1/health/ready.
 * Separates core control-plane dependencies from optional downstream agent health.
 */
export const ReadinessResponseSchema = z.object({
  service: z.literal('aegis-api'),
  version: z.literal('v1'),
  status: CoreReadinessStatusSchema,
  timestamp: UtcIsoTimestampSchema,
  checks: z.object({
    database: ComponentHealthStatusSchema,
    pgvector: ComponentHealthStatusSchema,
    jobQueue: ComponentHealthStatusSchema,
    storage: ComponentHealthStatusSchema,
  }),
  downstream: z.object({
    agent: ComponentHealthStatusSchema,
  }),
});
export type ReadinessResponse = z.infer<typeof ReadinessResponseSchema>;
