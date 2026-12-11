# Registration dashboard

The footer's **Dashboard** link opens `/dashboard` inside the React LMS. The page shows total registrations and separate bar charts by course and location. This public registration report extends the reporting area described in **FR-09**. Enrollment and payment reporting remain separate.

## Access policy

The user approved public access to the dashboard and its aggregate location counts. Both the page and its aggregate endpoint are public. Sign-in and role checks apply to the separate Student, Faculty, and Admin dashboards. The public response contains category labels and counts. It carries no individual registration IDs, names, email addresses, or database credentials. [Role dashboard access](signin.md#sessions-and-routes)

## Aggregation

- Count each row in PostgreSQL's `public.registrations` once. The charts describe **registrations**.
- Group by the stored course ID and use the shared registration catalog to display course names. Unknown course IDs are combined under **Unlisted course**.
- Group nonblank locations by their exact stored spelling, capitalization, and whitespace. The registration form trims surrounding whitespace before saving new values. SQL NULL and whitespace-only values appear under **Not specified**.
- A public location label that looks like an email address or matches the registrant's name is counted under **Withheld location**. These rows remain in the total.
- Sort by count descending and then by label. The charts identify all categories tied for the highest count. When four or more tie, the summary expands to reveal every label.
- PostgreSQL calculates the total and both groups in a single query snapshot. The report takes no query inputs.

## API

`GET /api/v1/dashboard/registrations` uses the same Express service and PostgreSQL connection as registration. The success response is JSON with HTTP 200 and `Cache-Control: no-store`.

```json
{
  "total": 3,
  "byCourse": [
    { "label": "MERN Stack", "count": 2 },
    { "label": "MEAN Stack", "count": 1 }
  ],
  "byLocation": [
    { "label": "Pune", "count": 2 },
    { "label": "Not specified", "count": 1 }
  ]
}
```

An empty table returns total `0` and two empty arrays. A database or query failure returns HTTP 503 with a retry message and no internal error details. The dashboard reuses the [registration setup](registration.md#run-locally). It requires no new database migration or connection settings.

## Layout and behavior

- Show loading, aggregate results, empty, and retryable error states. The total reads as unavailable until data loads.
- Show each bar's category and count in text. Course and location charts use blue and teal respectively and preserve one scale per chart across pages. At most eight bars appear on a chart page.
- Each chart has a keyboard-operable data table with every category and a text marker for all highest counts. Long labels wrap. On smaller screens the charts stack, and changes to the report use no motion.

## Acceptance criteria

- The footer opens the dashboard and the public endpoint returns only the documented aggregate fields.
- The sum of course counts and the sum of location counts each match the total at a consistent point in time. Case and whitespace variants remain distinct, blank locations are accounted for, and all top ties are discoverable.
- A zero-row database shows total zero and a clear empty message. A failed request shows a retry button and retry can recover.
- At 320, 768, and 1440 px the charts, long labels, and table fit without page-wide overflow. Keyboard users can open the data table, change chart pages, and retry with visible focus.

The backend suite includes an optional real PostgreSQL test. Load the registration database settings, set `LMS_DASHBOARD_DB_TEST=1`, and run `npm test` from `lms-backend`. The test uses a connection-local temporary table and a rolled-back transaction. The frontend dashboard checks run with the existing Playwright suite.
