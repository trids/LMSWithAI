# Repository Guidelines

## Project Structure and Scope

- Start with [project-scope.md](project-scope.md) for the proposed MVP, acceptance criteria, and open decisions. See [LMSprd.pdf](LMSprd.pdf) for the source requirements.
- The workspace currently contains planning documents. The planned application uses React for the frontend and Node.js with Express for the backend. Establish and document source, test, and static asset locations when scaffolding the application.
- Reference the relevant requirement ID, such as `FR-04` for enrollment, when changing scope or implementing a feature.

## Build, Test, and Development

Local setup and build commands are pending application scaffolding. When adding the first package manifest, document the supported Node.js version, dependency install command, and scripts for starting the app, building it, and running tests. If the project uses npm, run `npm run` in the package directory to list its available scripts.

## Coding Style and Naming

Use two-space indentation, PascalCase for React component names, and camelCase for JavaScript functions and variables as initial defaults. Follow the formatter and linter configuration once established. Keep role checks and input validation in the Express backend. Store prices in the smallest currency unit and display the currency with each amount.

## Testing

The test framework, naming convention, and coverage threshold are open. Use the acceptance criteria in `project-scope.md` to define verification. Check keyboard navigation, layouts at 320, 768, and 1440 px, and administrator permissions. For enrollment changes, cover immediate free access, verified paid access, pending and failed payments, and duplicate webhook events.

## Responsive Frontend

Every new website page, form, image, and video must follow the [Bootstrap responsiveness rule](rules/bootstrap-responsiveness.md).

## Code Quality

For every new or changed website page or code change, have the `quality_checker` sub-agent run lint and refresh `.codex/agent/codeQuality.html` before handoff. Follow the [code quality rule](rules/code-quality.md).

## Commits and Pull Requests

Git history is unavailable in this workspace. Use short, imperative commit subjects such as “Add course search.” In pull requests, describe the change and how it was verified, reference applicable requirement IDs, and link related issues when available. Include screenshots for visible UI changes.

## Review After Changes

For every task that creates a page or creates or updates project files, use the [codeReviewer skill](.agents/skills/code-reviewer/SKILL.md). After verification, add one entry covering the task’s final changes to the workspace-root `codeReview.html` before replying. Changes to `codeReview.html` itself are exempt.
