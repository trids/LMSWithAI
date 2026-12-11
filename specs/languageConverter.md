# Homepage language selector

This feature extends **FR-00** (Home and navigation) and localizes the homepage copy for **FR-01**, **FR-02**, **FR-03**, and **FR-08**. See the [homepage specification](HomePage.md) and [project scope](../project-scope.md).

## Acceptance criteria

- The navigation shows a native language selector immediately after Contact Us, including inside the compact menu. It has a translated accessible name, a visible keyboard focus indicator, and native keyboard selection.
- The options are English (`en`), বাংলা (`bn`), हिन्दी (`hi`), ಕನ್ನಡ (`kn`), and தமிழ் (`ta`), in that order. Each option declares the language of its name.
- English is selected if the browser has no valid saved preference. Selecting a language updates the homepage, page title, and `<html lang>` in the same document. Form entries, validation state, and selected courses stay in place. The choice persists in browser-local storage under `lms.language` and is restored on return.
- Homepage navigation, headings, descriptions, catalog copy, buttons, form labels, help, validation, submission messages, data-table labels and states, the footer, and chatbot controls and known errors update together. Course and brand names, technology names, prices and currency, registration references, and external records retain their original values. Chat questions, answers, and source excerpts retain their original text. The selection applies to the homepage. Dashboard and Trending Topics pages remain in English.
- At 320, 768, and 1440 px, script characters render with locally served Noto Sans fonts alongside the existing Latin fonts. Translated labels and content fit or wrap without page-wide horizontal scrolling. The sample table retains its own horizontal scroll area.
- Every translation uses bundled source text. Changing the language makes no translation request and never sends form entries to a translation service. Existing registration, sign-in, and chat requests use their regular endpoints.

## Translation resources and fallback

The React provider uses the [homepage catalog](../lms-frontend/src/i18n/homeMessages.js) and [form and chatbot catalog](../lms-frontend/src/i18n/formMessages.js). Each row contains the English source, then Bengali, Hindi, Kannada, and Tamil. Keep interpolation tokens such as `{course}` and `{reference}` and the paired `|` emphasis markers intact. Use full phrases so translators can change word order.

A missing or blank entry displays its English source. There are no known missing entries for the current bundled homepage copy. An unrecognized English API error follows the same fallback. When a gap is confirmed, record the English source, affected locale or locales, and where it appears in this section until translations are added. Source documents and runtime data retain their original content.

No reviewed translations were available in the workspace. All Bengali, Hindi, Kannada, and Tamil entries are drafts pending native-speaker review, including terminology, tone, screen-reader labels, and validation and success messages. English uses the existing source copy.

## Verification

Run the frontend build, repository quality check, and Playwright suite. The [language selector tests](../lms-frontend/tests/language-selector.spec.js) cover the five options and same-document changes at all three widths, keyboard operation and focus, a saved and invalid preference, fonts, form state, and English fallback.
