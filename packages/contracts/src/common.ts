import { z } from 'zod';

/**
 * Standard UUID v4/v7 identifier schema enforced across all API boundaries.
 */
export const UuidSchema = z.string().uuid();
export type Uuid = z.infer<typeof UuidSchema>;

/**
 * Strict UTC ISO-8601 timestamp schema (must end with 'Z', no local offsets).
 */
export const UtcIsoTimestampSchema = z.string().datetime({ offset: false });
export type UtcIsoTimestamp = z.infer<typeof UtcIsoTimestampSchema>;

/**
 * Structured field-level validation issue.
 */
export const ApiErrorIssueSchema = z.object({
  field: z.string().min(1),
  message: z.string().min(1),
});
export type ApiErrorIssue = z.infer<typeof ApiErrorIssueSchema>;

/**
 * Standard versioned error envelope returned by the NestJS control plane.
 */
export const ApiErrorSchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
  correlationId: UuidSchema,
  timestamp: UtcIsoTimestampSchema,
  issues: z.array(ApiErrorIssueSchema).optional(),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;
