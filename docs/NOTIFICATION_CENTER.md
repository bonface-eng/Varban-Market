# Notification centre

The authenticated workspace header exposes a notification centre on desktop and mobile. It reads each authenticated user's feed from `users/{uid}/notifications`.

## Notification classes

### Automatic notifications

These are created in response to an account event or an automated rule the user has configured. Examples include:
- A price alert reaching its configured condition.
- An order being placed, filled, cancelled or closed.
- A deposit or withdrawal changing state.
- An account verification or security event affecting that user.

Historical records without an explicit category are treated as automatic activity so existing price-alert records remain visible.

### System-generated notifications

These are issued by Varban Markets, rather than being a direct result of an individual trade or user-configured alert. Examples include:
- Planned maintenance and service availability notices.
- Platform-wide security advisories.
- Official platform announcements or policy notices.

## Firestore record contract

Write notifications to `users/{uid}/notifications/{notificationId}` with:
- `id`: document ID.
- `type`: stable event type, e.g. `PRICE_ALERT`, `SYSTEM_MAINTENANCE`, `SYSTEM_ANNOUNCEMENT`.
- `category`: preferably `AUTOMATIC` or `SYSTEM`.
- `title` and `body`: user-facing content.
- `link`: optional same-origin path beginning with `/`.
- `read`: boolean, initially false.
- `createdAt`: Unix epoch milliseconds.

For backwards compatibility, the centre also recognizes system records by `source: "SYSTEM"` or a system type prefix (`SYSTEM_`, `PLATFORM_`, `MAINTENANCE`, `SERVICE_STATUS`, `ANNOUNCEMENT`, `POLICY_UPDATE`). New notification producers should always set `category`.

The notification centre only displays records already written to the authenticated user's feed; it does not fabricate platform announcements. Server-side/admin producers should write system announcements to each intended user's feed (or a separately authorized fan-out process) using the same contract. Never allow an ordinary client to write platform-wide notices or impersonate a system producer.

## Read state

Opening an individual notification marks only that record as read. “Mark all read” updates unread records belonging to the current user. Notification preferences remain in the account alerts settings.
