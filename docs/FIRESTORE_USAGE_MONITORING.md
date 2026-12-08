# Firestore operation monitoring

Varban records application-observed Firestore document operations at the high-volume admin and scheduled-worker paths.

## Application thresholds

- `FIRESTORE_READ_ALERT_THRESHOLD`: estimated document reads per instrumented operation (default: 1,000).
- `FIRESTORE_WRITE_ALERT_THRESHOLD`: application writes per instrumented operation (default: 200).

Each instrumented operation emits a structured `FIRESTORE_USAGE` log. Crossing either threshold creates a deduplicated `systemAlerts` document and a matching `adminLogs` event with action type `FIRESTORE_USAGE_SPIKE`, making the alert visible in the admin audit log. Alerts are deduplicated per operation per five-minute window. Alert persistence itself adds two writes.

The current counters are estimates based on returned documents and known application writes. The Firebase Admin SDK does not expose exact billed read counts for each query, and these per-invocation counters do not aggregate across serverless instances. Do not treat them as a billing meter.

## Project-level billing alerts

Configure Google Cloud Monitoring against the Firebase project's Firestore usage metrics for actual document reads and writes. Create separate alert policies for read and write rates, set notification channels for the operations team, and compare those alerts with the structured application logs above. Keep the application thresholds below the point where a single request or worker batch can materially affect the project's budget.

## Queue and query limits

Admin ledger, deposit, and withdrawal pages request at most 50 transaction records per page and load profile documents only for users represented on the current page. Derived demo and live settlement workers use bounded due-queue batches. Automatic withdrawal dispatch reads at most 50 due queue candidates per invocation.
