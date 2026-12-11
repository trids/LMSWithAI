# Admin Dashboard

The initial Admin dashboard is at `/dashboard/admin`. Successful Admin sign-in opens this route. The page has an Admin Dashboard heading, the message “Dashboard creation in progress.”, and a Sign out button.

The page and `GET /api/v1/dashboards/admin` require a live session with the authorized Admin role. A guest is directed to sign in. Student and Faculty users are directed to their own dashboard and receive a forbidden response from the Admin API.

## Accessibility and acceptance criteria

- The dashboard uses a main landmark and a visible page heading. Focus moves to the heading when content loads. Loading and error feedback is announced.
- The heading, placeholder, and sign-out button fit at 320, 768, and 1440 px. Sign-out is keyboard operable and shows a visible focus indicator. The dashboard uses no animation.
- Only an authorized Admin account can see the Admin placeholder. A public request for Admin grants no access. Sign-out revokes the session and the next privileged request requires authentication.

[Sign-in and session setup](signin.md)
