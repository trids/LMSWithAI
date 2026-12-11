---
name: code-reviewer
description: Review new pages and created or updated project files after an edit task. Record the user impact, actionable findings, and verification results in the workspace's cumulative codeReview.html report.
---

# codeReviewer

Use after a Codex task creates a page or creates or updates project files. Start tracking the affected files before editing. Review the final change set and add one dated entry covering all changed files before giving the final response. Also use when asked to review a specific set of existing changes.

## Review the changes

1. Compare the task's final changes with its starting state. Use Git diffs when available and account for new files. In a workspace without Git, use the files and before/after content tracked during the task. Keep unrelated existing edits outside the review. Include source, specs, configuration, and tests changed by the task. Skip generated build output, installed dependencies, temporary files, and `codeReview.html` itself.
2. Review against the request and nearby requirements. Check correctness, regressions, compatibility, error states, and safe handling of inputs or data where relevant. For pages, check navigation, responsive layout, keyboard access, and visible loading, empty, and error states where applicable. For docs, check instructions, links, and consistency with the project.
3. Run relevant available checks. Record what actually ran and its outcome. State what could not be verified and why. Report only actionable findings supported by the changed files or a verified check. Give every finding a severity, file location, practical impact, technical evidence, and a concrete recommendation. Use High for a serious break or risk, Medium for a material problem with narrower impact, and Low for a smaller issue worth fixing.
4. Describe what changed and why it matters in plain language. Keep evidence precise for implementers and redact credentials, personal data, and sensitive values from the report.

## Save the report

Create a temporary JSON input with the fields below. Use paths relative to the workspace and cite line numbers when available. Use an empty `findings` array when no actionable findings remain. Include relevant checks with `Not run` or `Blocked` when applicable.

```json
{
  "title": "Course search update",
  "summary": "Learners can find courses by name and see a message when there are no matches.",
  "files": [{ "path": "src/Courses.jsx", "change": "Updated", "detail": "Added search and an empty state." }],
  "findings": [],
  "checks": [{ "name": "Keyboard navigation", "status": "Pass", "detail": "Used Tab and Enter to search and clear results." }]
}
```

Findings use `severity` (`High`, `Medium`, or `Low`), `title`, `location`, `impact`, `evidence`, and `recommendation`. File changes use `Created` or `Updated`. Check statuses are `Pass`, `Fail`, `Not run`, or `Blocked`.

From the workspace root, run `node .agents/skills/code-reviewer/scripts/save-review.mjs <path-to-input.json>`. The helper adds the latest entry to `codeReview.html` and preserves earlier reviews. If the report is busy, wait for the other writer and retry. Verify the new entry and link the report in the final response. The generated report does not trigger a second review.
