# LMS frontend

A React LMS homepage with a sample catalog, an interactive learning-path illustration, course registration, and a contact demo. See the [homepage specification](../specs/HomePage.md) for requirements and design.

## Run locally

Use Node.js 20.19+ on the 20.x line, 22.16+ on the 22.x line, or Node.js 24 and later. Development was verified with Node.js 26.13.1. [Vite installation requirements](https://vite.dev/guide/#scaffolding-your-first-vite-project)

Run these commands from the repository root.

```sh
cd lms-frontend
npm ci
npm run dev
```

Open the URL printed by Vite. The default is http://localhost:5173.

The registration form uses a local Express API and PostgreSQL. Run the [registration setup](../specs/registration.md#run-locally) in a second terminal to enable submissions.

## Checks

```sh
npm run lint
npm run build
npx playwright install chromium
npm test
```

Playwright starts the local Vite server when needed. Set `LMS_TEST_BROWSER=chrome` to use an installed Chrome browser, or `LMS_TEST_BROWSER=msedge` to use Edge. On PowerShell, for example, run `$env:LMS_TEST_BROWSER = 'chrome'` before `npm test`.

Run `npm run preview` after building to preview the production output. Run `npm run` to list the available scripts.

Run `npm run quality` to lint the workspace and refresh [the shared quality report](../.codex/agent/codeQuality.html).

## Project layout

| Location | Contents |
| --- | --- |
| `src/App.jsx` | Page composition and registration selection |
| `src/components/` | Header, hero, wordmark, diagram, and shared form |
| `src/data/` | Example catalog, illustrative paths, and form field definitions |
| `src/assets/` | Optimized transparent notebook artwork |
| `public/` | Static site favicon |
| `tests/` | Playwright browser and automated accessibility checks |
