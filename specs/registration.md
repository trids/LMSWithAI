# Course registration

The public LMS form saves a course registration request in PostgreSQL. It implements the registration intake portion of **FR-03** and supports course preselection from **FR-01**. Account creation, sign-in, enrollment, payments, and course access belong to separate workflows under **FR-03** and **FR-04**.

## Form

| Field | Required | Rules |
| --- | --- | --- |
| Name | Yes | Text, trimmed, up to 120 characters |
| Email | Yes | Email input with a valid address and dotted domain, up to 254 characters |
| Password | Yes | Masked input, 1–128 Unicode characters, including at least one non-whitespace character. Spaces and their exact placement are preserved. Line breaks, NUL, and malformed Unicode are rejected. |
| User Type | Yes | Choose Student, Faculty, or Admin. The selection records a request. |
| Course | Yes | A course ID from the shared list |
| Location | No | Textarea, trimmed, up to 500 characters. Blank values are stored as SQL NULL. |
| Remark | No | Textarea, trimmed, up to 500 characters. Blank values are stored as SQL NULL. NUL is rejected. |

The dropdown uses the four current [catalog records](../lms-frontend/src/data/courses.js) and MEAN Stack and MERN Stack from the existing stack overview. Full Stack in the overview refers to Full-Stack Application Development in the catalog and appears once in the dropdown. Choosing a course from the catalog or Home slider preselects it. The catalog's example prices remain illustrative.

The React form and API share validation. Field errors appear beside their controls and the first invalid field receives focus. Submission disables editing and the submit button until the request finishes. Success displays the registration reference and resets the form. A failed submission keeps entered values in the form, including the masked password. The password stays out of persistent browser storage. [React form](../lms-frontend/src/components/RegistrationForm.jsx), [validation module](../lms-frontend/src/data/registration.js)

## Authorization

Student, Faculty, and Admin are all accepted as requested user types without an approval step for intake. The public endpoint records the selection and returns a registration reference. It creates no account, session, or permission grant. The server accepts only the three documented type values and ignores client-supplied authorization fields. Future access controls must use roles assigned through a trusted account process that is independent of the registration request.

## API

`POST /api/v1/registrations` accepts `application/json` on the local Express service.

```json
{
  "name": "Example Learner",
  "email": "learner@example.com",
  "password": "example passphrase for documentation",
  "requestedUserType": "student",
  "course": "mern",
  "location": "Pune, India",
  "remark": "Please send the class schedule."
}
```

The browser sends an `Idempotency-Key` UUID and reuses it for unchanged retries after a failed response. The database ensures one row per key. The server verifies the password against the stored hash on a retry. A valid request that reuses a legacy key without a stored hash returns `409`. If the header is absent, the server generates an internal key.

Deploy the form and API over HTTPS. The server hashes each password with Node.js scrypt using a random 16-byte salt and parameters `N=32768`, `r=8`, and `p=3`. API responses and application logs exclude passwords and hashes. Keep request bodies and SQL parameter values out of infrastructure logs. [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)

| Status | Result |
| --- | --- |
| `201` | Created and returns `{ "registrationId": "…" }` |
| `200` | Matching retry returns the original registration ID |
| `422` | Field validation failed and returns `message` and `errors` keyed by field |
| `409` | A submission key was reused with different values |
| `400`, `413`, `415` | Invalid request reference, JSON, size, or media type |
| `503` | The database is unavailable and the client receives retry guidance |

## PostgreSQL

Run `npm run migrate` in `lms-backend` before starting the updated API. The runner applies both migrations in order. Each migration runs in its own transaction and can be rerun. The first creates `public.registrations` when absent and adds the nullable request ID column to compatible existing tables. The second adds the new columns and constraints. All original registration values are preserved. Legacy rows receive `student` as the requested type and SQL NULL for the password hash and remark. The hash column stays nullable for legacy records. Every new registration through the API supplies a password and stores its hash. PostgreSQL inserts and retry lookups use parameterized queries. [Base migration](../lms-backend/migrations/001_registrations.sql), [registration fields migration](../lms-backend/migrations/002_registration_fields.sql)

| Column | Schema |
| --- | --- |
| `id` | Identity bigint primary key |
| `name` | Required varchar(120) |
| `email` | Required varchar(254) |
| `course` | Required text with the shared course ID |
| `location` | Nullable varchar(500) |
| `created_at` | Required timestamptz with current timestamp as its default |
| `request_id` | UUID with a unique index for safe retries |
| `password_hash` | Text containing a salted scrypt hash. SQL NULL for legacy rows. |
| `user_type` | Required text constrained to `student`, `faculty`, or `admin`. Used only as the requested type. |
| `remark` | Nullable text, up to 500 characters |

## Run locally

Use Node.js 22.12 or later and a PostgreSQL database with a login authorized to prepare the table. From the repository root, install and configure the backend in its own terminal.

```powershell
cd lms-backend
npm ci
if (-not (Test-Path -LiteralPath .env)) { Copy-Item .env.example .env }
```

Set `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, and `PGPASSWORD` in the ignored `.env` or provide them through your local secret manager. Keep credential files local. To load an environment file from outside the repository, use `node --env-file="path-to-file" src/migrate.js` and `node --env-file="path-to-file" src/server.js` from `lms-backend`.

```powershell
npm run migrate
npm run start
```

In a second terminal from the repository root, start Vite.

```powershell
cd lms-frontend
npm ci
npm run dev
```

Open the [local registration section](http://127.0.0.1:5173/#registration). Vite proxies `/api` to the Express service at `127.0.0.1:3001`. When serving a production build, route `/api` to the Express service on the same origin. The backend runs directly as JavaScript. Use `npm test` in the backend and `npm run lint`, `npm run build`, and `npm test` in the frontend. For the registration database integration test, set `LMS_REGISTRATION_DB_TEST=1` and run `node --env-file=.env --test` from `lms-backend`. That test uses a temporary table and rolls back its fixtures.

In this workspace, PostgreSQL MCP reports the `postgres` database and lists `public.registrations`. Use its `connection_info` and `list_public_tables` tools to check the connection and schema. Express uses the `pg` driver for application queries and loads its connection settings from the ignored `lms-backend/.env` when started with `npm run start`. PostgreSQL can also be inspected in pgAdmin 4 or with `psql`. [Express database integration](https://expressjs.com/en/guide/database-integration/)

## Acceptance criteria

- At 320, 768, and 1440 px, labels and controls fit and remain keyboard operable.
- Missing required fields, invalid emails, unknown courses, invalid passwords, unsupported user types, and remarks over the limit are rejected on the server. Invalid requests create zero rows.
- A valid request, including one with a single-character password, creates one row with a salted password hash, requested user type, optional remark, and creation timestamp. The password is masked in the form and excluded along with its hash from API responses and logs.
- Faculty and Admin selections are recorded as requests. Sending a role or privilege flag grants no permission and produces no authenticated session.
- Repeating an unchanged request with the same key returns the same reference and leaves the count at one. Changing the password, requested type, or remark while reusing the key returns `409`.
- While a request is pending, the form allows one in-flight request. Database failures return a safe message, and browser retries retain the entered values.
- Applying and rerunning the migration preserves existing records and their original field values. Legacy rows retain a null password hash and gain the default Student classification for intake.
