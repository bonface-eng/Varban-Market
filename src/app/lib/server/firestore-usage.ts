import "server-only";
import { createHash } from "node:crypto";
import type { Firestore } from "firebase-admin/firestore";

function threshold(name: string, fallback: number) {
  const value = Number(process.env[name]);
  return Number.isSafeInteger(value) && value > 0 ? value : fallback;
}

/**
 * Records application-observed Firestore document operations. These are
 * estimates at instrumented call sites, not a replacement for Cloud Monitoring
 * billable-operation metrics (Admin SDK queries do not expose billed read counts).
 */
export async function recordFirestoreUsage(
  db: Firestore,
  input: { operation: string; reads?: number; writes?: number; metadata?: Record<string, string | number | boolean> },
) {
  const reads = Math.max(0, Math.floor(input.reads || 0));
  const writes = Math.max(0, Math.floor(input.writes || 0));
  const now = Date.now();
  const readLimit = threshold("FIRESTORE_READ_ALERT_THRESHOLD", 1000);
  const writeLimit = threshold("FIRESTORE_WRITE_ALERT_THRESHOLD", 200);
  const event = {
    event: "FIRESTORE_USAGE",
    operation: input.operation.slice(0, 100),
    estimatedDocumentReads: reads,
    applicationWrites: writes,
    readAlertThreshold: readLimit,
    writeAlertThreshold: writeLimit,
    metadata: input.metadata || {},
    timestamp: now,
  };
  console.info(JSON.stringify(event));
  if (reads < readLimit && writes < writeLimit) return;

  const window = Math.floor(now / 300_000);
  const key = createHash("sha256").update(`${input.operation}:${window}`).digest("hex");
  try {
    await db.collection("systemAlerts").doc(`firestore-usage-${key}`).create({
      type: "FIRESTORE_USAGE_SPIKE",
      severity: "HIGH",
      status: "OPEN",
      title: "Firestore operation threshold exceeded",
      description: "An instrumented application operation exceeded its configured document-operation threshold.",
      operation: input.operation.slice(0, 100),
      estimatedDocumentReads: reads,
      applicationWrites: writes,
      readAlertThreshold: readLimit,
      writeAlertThreshold: writeLimit,
      metadata: input.metadata || {},
      createdAt: now,
      dedupeWindow: window,
    });
    await db.collection("adminLogs").doc("firestore-usage-" + key).create({
      category: "system",
      timestamp: new Date(now),
      eventSource: "firestore_usage_monitor",
      actionType: "FIRESTORE_USAGE_SPIKE",
      severity: "high",
      status: "warning",
      description: "An instrumented Firestore operation exceeded its configured document-operation threshold.",
      details: {
        operation: input.operation.slice(0, 100),
        estimatedDocumentReads: reads,
        applicationWrites: writes,
        readAlertThreshold: readLimit,
        writeAlertThreshold: writeLimit,
      },
    });
  } catch (error) {
    // A duplicate alert in the same five-minute window is expected.
    const message = error instanceof Error ? error.message : "";
    if (!/already exists|ALREADY_EXISTS|6 ALREADY_EXISTS/i.test(message)) {
      console.error("[Firestore usage alert] Could not persist alert:", message.slice(0, 180));
    }
  }
}
