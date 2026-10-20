# Daily Ask the Playbook email

The owner requested a daily email at noon Central to sean@obryanautorepair.com.
The implementation uses America/Chicago: noon local time through daylight-saving
changes, not a fixed UTC offset. Each email covers the preceding noon-to-noon
period, so afternoon questions are not omitted. Empty days send an explicit
zero-question report.

## Activate in production

This is a **scheduled background job**, not a web-server interval. Keep the
existing website deployment intact. Configure an additional Scheduled deployment
for this job using the same production database and connected Resend account.

- Schedule: `0 12 * * *`
- Time zone: `America/Chicago`
- Build: `pnpm --filter @workspace/api-server run build`
- Run (from repository root):
  `node artifacts/api-server/dist/daily-assistant-report.mjs --send`
- Environment: `NODE_ENV=production`; use the existing production database and
  managed Resend integration, never the development database.
- Publish the new database schema before activating the job. Publishing the web
  app alone **does not activate this schedule**.

The first scheduled run sends the most recently completed noon-to-noon period.
Do not run `--send` as a deployment build or startup command for the web server.
Preview safely in development:
`pnpm --filter @workspace/api-server run report:daily:preview`

## Delivery safety

The database stores one immutable message snapshot per company, period and
recipient. Concurrent runs serialize; retries reuse the original provider
idempotency key. After 23 hours of uncertain provider acceptance, the job blocks
resending and exits unsuccessfully for review. A successful provider response
means accepted, not guaranteed inbox delivery.

Use scheduled-job failure alerts and retry a transient failure within the
provider's idempotency window; a daily schedule by itself is not a retry queue.
Never delete delivery records or reset the first-attempt timestamp to force a
retry. The job does not replay older dates automatically after a missed day.
