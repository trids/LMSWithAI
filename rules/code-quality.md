# Code Quality

For every new or changed website page or code change, delegate the final lint run to the `quality_checker` sub-agent after implementation. If delegation is unavailable, run the same command directly.

From the workspace root, install the frontend's development dependencies with `npm ci --prefix lms-frontend`. Use Node.js 20.19–20.x, 22.16–22.x, or 24 and later for the quality command.

```sh
npm --prefix lms-frontend run quality
```

The command runs Oxlint on JavaScript and JSX across the workspace, including React pages and tests, Stylelint on CSS, and HTML Validate on standalone HTML. It refreshes [.codex/agent/codeQuality.html](../.codex/agent/codeQuality.html) on every run and returns a nonzero exit code when a check fails. The report records the latest run. Build output, dependency folders, test output, and generated reports are excluded.

Fix findings introduced by the change and rerun the check before handing off. For other changed source formats, such as SQL, use the applicable project linter or validation command and record the result in the task's code review. Record any check that could not run and why. Apply the [Bootstrap responsiveness rule](bootstrap-responsiveness.md) to new website UI.

For manual checks and optional Git hooks, see the [quality workflow](../quality/README.md). Run `node quality/check.mjs full` from the workspace root for lint, tests, and the production build.
