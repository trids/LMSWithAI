# LMS sign-in

Sign-in implements the authentication portion of **FR-03**. The header's **Sign in** button opens a dialog with Email, Password, User Type, a submit button, and **New user? Register**. Register closes the dialog and goes to the registration section. Required inputs and basic email syntax are checked before submission. The fields and submit button are disabled while a request is in progress. Invalid credentials and role mismatches show the same retry message.

## Roles and accounts

The server looks up the normalized email address in PostgreSQL and checks the entered password against the registration's salted scrypt hash. The selected Student, Faculty, or Admin type must match both the registration's `user_type` and its `authorized_role`. A public registration saves its requested type in `user_type`. Only a trusted database operator can assign the matching `authorized_role` after verifying the registrant's email ownership and role eligibility. Each normalized email can have one authorized registration. Rows with no password hash require a registration with a password before authorization.

Use the verified registration ID and role for assignment. If changing a role, password, or disabling access, update the registration and delete its sessions in the same transaction. Active sessions require both stored role fields to match the session role.

## Sessions and routes

| Endpoint | Behavior |
| --- | --- |
| `POST /api/v1/auth/sign-in` | Accepts JSON with `email`, `password`, and `role`. A successful request returns only the server-verified `role` and sets a fresh session cookie. Failed credentials or role mismatches return `401`. |
| `POST /api/v1/auth/sign-out` | Deletes the server-side session, clears the cookie, and returns `204`. |
| `GET /api/v1/dashboards/{role}` | Returns the title and placeholder for that role. Returns `401` for no valid session or `403` for another role. |
| `GET /dashboard/{role}` | Serves the page shell for the matching role. Redirects unauthenticated visitors to sign in and authenticated visitors with a different role to their own dashboard. |

Sessions use random tokens with digests stored in PostgreSQL and an eight-hour absolute expiry. The host-only cookie is HttpOnly, SameSite=Lax, and Secure in production. Sign-in and sign-out require the configured exact browser origin and a custom request header. Session and protected responses use `Cache-Control: no-store`. Responses and application logs omit passwords and hashes. At most four sign-in verifications run at once per backend process. [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [OWASP CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)

The supported public registration counts remain at `/dashboard` under the existing [registration dashboard access policy](dashboard.md#access-policy). Role dashboards use the same path-based React routing as the rest of the site.

## Setup

Run `npm run migrate` from `lms-backend`. Migration `003_auth_sessions.sql` adds the trusted role and the session table. Start the backend and Vite for local development. The default accepted origins are `http://127.0.0.1:5173` and `http://localhost:5173`. For a custom local origin, set `LMS_PUBLIC_ORIGIN` in the backend environment to that exact origin.

For deployment, build the frontend, set `NODE_ENV=production` and `LMS_PUBLIC_ORIGIN` to the public HTTPS origin, and start the backend. Route web requests to Express through the HTTPS reverse proxy so its page guards receive all role dashboard document requests. Configure per-client login rate limits at that proxy. The cookie and CSRF checks assume a single public origin.

To run the PostgreSQL sign-in integration test, set `LMS_AUTH_DB_TEST=1` and run `node --env-file=.env --test` from `lms-backend`. The test creates role fixtures in temporary tables and rolls them back.

## Accessibility and acceptance criteria

- The dialog uses a native modal with a visible title and labeled controls. Opening it focuses Email. Tab and Shift+Tab stay inside. Close and Escape return focus to the header trigger. Register moves focus to the registration section when it is on the current page.
- Validation messages are connected to their inputs. The first invalid field receives focus and status feedback is announced.
- Submitting twice while a request is pending sends a single sign-in request. Valid credentials route each authorized role to its dashboard when the selected type matches the stored registration type and authorized role. Invalid passwords, unknown emails, and mismatched roles present the same message.
- An unauthenticated direct dashboard visit opens sign-in. A request for another role's dashboard receives no protected content. Sign-out revokes the session and a subsequent protected request requires sign-in.
- The dialog fits narrow and wide screens, remains scrollable when vertical space is short, and uses no animation.

[Student dashboard](studentDashboard.md) · [Faculty dashboard](facultyDashboard.md) · [Admin dashboard](adminDashboard.md)
