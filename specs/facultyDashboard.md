# Faculty Dashboard

The initial Faculty dashboard is at `/dashboard/faculty`. Successful Faculty sign-in opens this route. The page has a Faculty Dashboard heading, the message “Dashboard creation in progress.”, and a Sign out button.

The page and `GET /api/v1/dashboards/faculty` require a live session with the authorized Faculty role. A guest is directed to sign in. Student and Admin users are directed to their own dashboard and receive a forbidden response from the Faculty API.

## Accessibility and acceptance criteria

- The dashboard uses a main landmark and a visible page heading. The heading receives focus when content loads. Loading and error feedback is announced.
- At 320, 768, and 1440 px, the page fits the viewport and the sign-out control remains visible and keyboard operable. The page does not animate the dashboard content.
- Only an authorized Faculty account can see the Faculty placeholder. A Faculty selection during public registration grants no access. Sign-out revokes access to the page and its API.

[Sign-in and session setup](signin.md)
