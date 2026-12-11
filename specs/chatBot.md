# LMS chatbot

The chatbot answers questions about the LMS requirements, including course examples, learner flows, and the proposed technology stack. It is available from the bottom-right corner on every LMS page and supplements course discovery under **FR-01**.

## Approved knowledge

The root contains one product requirements document, `LMSprd.pdf`, and no separate BRD. The PRD is a working draft. Its catalog and prices are illustrative, and its proposed features and technical choices describe requirements. Answers preserve those qualifications. The manifest contains only the PRD. Once an approved BRD is available, add its exact root filename to the manifest. Supported formats are text PDFs, Markdown, and plain text. PDFs must contain selectable text. [PRD](../LMSprd.pdf) · [MCP document manifest](../lms-backend/chatbot.mcp.json)

The manifest accepts up to six documents, each up to 2 MiB, and PDFs of up to 40 pages. The combined extracted text limit is 60,000 characters. Each PDF reference includes its page number. Text references include the document name. Restart the backend after replacing a source or editing the manifest. The backend loads sources on the first question after restart and caches only the extracted document text in memory. No separate index is required.

## Architecture and behavior

1. The React chat sends the current question to Express at `POST /api/v1/chat`. It displays source excerpts as plain text with document and page references.
2. The backend uses the MCP SDK to start the knowledge server over standard input and output. The server exposes one read-only resource per manifest entry. The backend reads only those resource URIs and extracts text with PDF.js. The workspace PostgreSQL MCP serves a separate purpose.
3. A local English embedding model compares the meaning of the question with approved passages and example intents. It can match phrasings with different words, then selects and formats the underlying PRD evidence. Specific named technologies or payment options require support in the approved documents. If several sources provide differing descriptions in a matched section, the chatbot shows those excerpts together. With OpenAI configured, that model can select evidence for a wider range of questions and flag conflicting claims. Express verifies the excerpts against the cited source and builds references from its own records. [Local embedding model](https://huggingface.co/Xenova/bge-small-en-v1.5)
4. Unrelated or unsupported questions return “I don't know that as of now.” Missing source documents, MCP failures, timeouts, and provider failures produce distinct safe service messages. The composer retains the question and offers Retry.

The HTTP endpoint accepts `{"question":"…"}`, with a 500-character limit and a 4 KiB JSON body limit. Successful responses contain `message` and `sources`. Each source has `document`, `page` (a number or null), and `quote`. Local passages can also include a `title` and labeled `blocks` for readable paragraphs and table rows. Unknown answers have an empty source array. A response with supporting excerpts may have an empty message.

## Setup

1. Run `npm ci` in `lms-backend` and `lms-frontend`. Use the project's supported Node.js version.
2. Run `npm run chat:setup` once in `lms-backend` to download the public quantized language model into the ignored `.chat-model` cache. This step sends no PRD content or user questions. The model runs locally from the cache after setup. On Windows with a corporate certificate store, a supported Node version can run `node --use-system-ca src/prepareChatModel.js` if the download needs the system trust store.
3. For optional OpenAI answers, set `OPENAI_API_KEY` and `LMS_CHAT_MODEL` in the backend's ignored `.env` file or server environment. Choose an API model available to your project that supports Structured Outputs in the Responses API. [Backend environment sample](../lms-backend/.env.example) · [OpenAI developer quickstart](https://developers.openai.com/api/docs/quickstart) · [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses)
4. Start Express with `npm start` in `lms-backend` and Vite with `npm run dev` in `lms-frontend`. Open the LMS at `http://127.0.0.1:5173`. For a custom or deployed origin, use the existing `LMS_PUBLIC_ORIGIN` setting and the existing HTTPS reverse proxy setup.

If either OpenAI setting is empty, the chatbot uses local answers. Try “How was this thing built?” or “Can I start learning before my payment clears?” The backend uses semantic relevance scores and shows the best supported evidence. Questions with insufficient support use the standard fallback. To test local answers through the live MCP subprocess, prepare the model and then run `$env:LMS_CHAT_MCP_TEST = '1'` followed by `node --test test/chat.test.js` from `lms-backend` in PowerShell. [Sign-in deployment settings](signin.md#setup)

## Security and privacy

- The MCP server runs locally without a listening port or shell. It accepts no user-supplied paths and exposes no write or command tools. Node's filesystem permissions limit the subprocess to its runtime dependencies, manifest, and approved files. The subprocess receives no database or model credentials. [Node.js permission model](https://nodejs.org/docs/latest-v22.x/api/permissions.html)
- The Express endpoint requires the site's allowed origin and an LMS request header. It bounds concurrent requests per process and applies timeouts to MCP calls and provider requests. Use the HTTPS reverse proxy's per-client request limits for the public endpoint in production.
- The chatbot treats questions and document content as data. The verified text and source references are rendered as plain text. Questions and responses are held in React memory for the current page. The LMS stores no conversation history or question logs. Local answers stay within the LMS backend. With OpenAI configured, each request sends the current question and approved text to the provider with response storage disabled. Use credentials and documents approved for that provider. [OpenAI API data controls](https://developers.openai.com/api/docs/guides/your-data)

## Accessibility and acceptance criteria

- The launcher remains fixed while scrolling. The chat fits at 320, 768, and 1440 px and its transcript scrolls independently. The panel is non-modal so users can continue to interact with the page. The launcher remains available to close the panel and uncover page controls.
- Keyboard users open the chat, start in the labeled question field, submit with Enter, and close with Escape or the visible Close button. Closing returns focus to the launcher. The transcript announces new messages and loading or error text is announced separately. The widget shows visible focus and uses no animation.
- A course or pricing question displays the supporting example and its qualification from page 2. “How was this thing built?” and other technology questions cite page 3 and present the technology table as labeled rows. A registration question can cite FR-03 on page 2. Questions about unsupported facts or unrelated topics receive the exact fallback.
- Conflicting source evidence is labeled as a conflict and each side has a reference. Missing documents, a failed MCP connection, and provider errors show a safe message. The question stays available for retry.
- Client requests use the Express endpoint. Browser code receives neither credentials nor a document or MCP transport endpoint.
