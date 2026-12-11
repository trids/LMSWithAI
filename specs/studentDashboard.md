# Student Dashboard

The initial Student dashboard for **FR-07** is at `/dashboard/student`. Successful Student sign-in opens this route. The page has a Student Dashboard heading, the message “Dashboard creation in progress.”, and a Sign out button.

The Student page and `GET /api/v1/dashboards/student` require a live session with the authorized Student role. A guest is directed to sign in. Faculty and Admin users are directed to their own dashboard and receive a forbidden response from the Student API.

## Accessibility and acceptance criteria

- The dashboard uses a main landmark and a single visible page heading. After the protected content loads, focus moves to the heading. Loading and error feedback is announced.
- The heading, message, and sign-out control fit at 320, 768, and 1440 px. The sign-out button works with the keyboard, has a visible focus indicator, and uses the site's typography and colors. The page uses no dashboard animation.
- Student credentials open the Student dashboard and show the exact placeholder. Sign-out invalidates the session and returns to sign-in. Direct visits while signed out or using another role never display Student dashboard data.

[Sign-in and session setup](signin.md)
