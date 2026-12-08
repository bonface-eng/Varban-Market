import type { AlgorithmAuditEvent } from './types';

let sequence = 0;

/**
 * Creates a structured, redacted audit event for the caller to persist through
 * an authenticated server-side audit endpoint. This helper does not write data.
 */
export function createAlgorithmAuditEvent(
  input: Omit<AlgorithmAuditEvent, 'id' | 'timestamp'> & { timestamp?: number },
): AlgorithmAuditEvent {
  sequence += 1;
  return {
    ...input,
    id: `derived-algo-${input.timestamp ?? Date.now()}-${sequence}`,
    timestamp: input.timestamp ?? Date.now(),
  };
}
