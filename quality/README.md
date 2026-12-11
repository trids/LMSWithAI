# LMS code quality workflow

Run these commands from the LMS workspace root. Use Node.js 22.16 or later on the 22.x line, or Node.js 24 or later, plus npm and Git for the hook commands.

```sh
npm ci --prefix lms-backend
npm ci --prefix lms-frontend
npm --prefix lms-frontend exec -- playwright install chromium
node quality/check.mjs full
```

Playwright can also use an installed browser. Set `LMS_TEST_BROWSER` to `chrome` or `msedge` before running the checks.

## Checks and trigger events

| Trigger or command | Scope and checks |
| --- | --- |
| `git commit` → `node quality/check.mjs staged` | Git checks whitespace errors in the staged diff. Oxlint parses and lints staged JS and JSX, Stylelint checks staged CSS, HTML Validate checks staged HTML, and Node validates staged JSON. These tools read the staged contents, including when a file also has unstaged edits. |
| `git push` → `node quality/check.mjs verify` | Runs the existing backend test suite, builds the frontend, and runs the browser suite. It runs once per push that sends a ref, and skips deletion-only pushes. It checks the working checkout. To verify a particular revision, check it out cleanly and run the same command. |
| `node quality/check.mjs full` | Runs the existing workspace quality command and refreshes the HTML lint report, then runs the tests and build. This command works in a source snapshot without Git metadata. |

Checks print the failing step and exit nonzero when a required check fails. The staged hook uses a temporary copy of selected Git index files and lint configuration. It skips dependency, build, test output, and generated report paths for linting. It applies no fixes. The project has no standalone formatter or TypeScript check. Git provides the whitespace check, the existing linters report supported syntax and rule errors, and the frontend build also compiles Sass. For linter configuration or shared build changes, run the full command locally.

The browser suite previews the build produced by the preceding step on a selected loopback port, with the development server free to stay running. The default workflow uses tests that run without database credentials, a model download, or an API key. For local PostgreSQL and document MCP integration tests, follow the opt-in setup in the feature specifications. [Vite preview](https://vite.dev/guide/cli.html#vite-preview) · [Registration tests](../specs/registration.md) · [Dashboard tests](../specs/dashboard.md) · [Sign-in tests](../specs/signin.md) · [Chatbot tests](../specs/chatBot.md)

## Install Git hooks

```sh
node quality/install-hooks.mjs
```

- `quality/hooks/` contains the tracked hook templates. The installer copies them into the repository's default Git hook directory with executable permissions.
- `quality/check.mjs` dispatches the workflow. `staged.mjs` reads the Git index and runs the staged checks. `git.mjs` resolves the repository and executes Git commands.
- `quality/test-hooks.mjs` verifies installation and behavior using temporary Git repositories. Run it with `node --test quality/test-hooks.mjs` after installing the development dependencies.

The installer preserves other hook events. If either target contains an existing custom hook or `core.hooksPath` is already configured, it stops without overwriting the hooks or changing Git configuration. In that case, add the corresponding command from the table to your existing hook before its successful exit, and propagate the command's exit code. In a shell hook, run it from the repository root and use `node quality/check.mjs staged || exit $?` for pre-commit, or `node quality/check.mjs verify || exit $?` for pre-push.

Git triggers these hooks on commit and push. Git can bypass them with `--no-verify`. There is no CI configuration in this workspace. If CI is introduced, use `node quality/check.mjs full` after dependency and browser installation as the shared validation entry point. [Git hook events](https://git-scm.com/docs/githooks)

## Codex and troubleshooting

The existing workspace instructions require the quality checker after code changes. Codex also documents `PostToolUse` for supported tool calls and `Stop` when a turn ends. Those events have different scope from a code-generation event, and non-managed hooks require trust review. This workflow leaves Codex hook settings alone and uses the existing review instructions. [Codex hook events](https://developers.openai.com/codex/hooks) · [Workspace quality rule](../rules/code-quality.md)

- If the installer reports missing Git metadata, use the full manual command in this workspace and install hooks from an LMS Git checkout.
- If a hook reports a failure after you fix a file, stage the corrected version and rerun the staged command. Working-tree edits do not replace the staged file.
- If the browser is missing, install Playwright Chromium or select an installed Chrome or Edge channel. For slower machines, run the browser suite directly with `npm --prefix lms-frontend test -- --workers=2` to diagnose a timeout.
- If a Vite port is already in use, rerun the verification command so it can select another port. Direct Playwright runs default to the dev server at port 5173. For a direct run against an existing build, set `LMS_TEST_PREVIEW=1` and `LMS_TEST_PORT` to an available port.
- To see the configured hook path, run `git config --show-origin --get core.hooksPath`. With no override, `git rev-parse --git-path hooks` shows the default directory.

A passing run records the checks exercised. Release readiness still depends on the project's acceptance and deployment checks.
