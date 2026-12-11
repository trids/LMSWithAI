# LMS homepage specification

This specification covers the public, single-page React frontend. Its source requirements are in the [project scope](../project-scope.md) and [draft PRD](../LMSprd.pdf).

## Requirements and component structure

| Section | Component | Implemented behavior |
| --- | --- | --- |
| Home | `SiteHeader`, `Hero`, `CourseSlider`, `Wordmark` | Displays “Welcome to LMS!” with fixed navigation, a course slider, links to the catalog and registration, a learning-approach link, and a cropped wordmark. |
| Learning approach | `LearningApproach` | Explains the study sequence across three hairline-ruled rows. |
| Learning demonstration | `LearningDemo` | Offers three illustrative variants. Each button changes one SVG path and its three supporting facts together. |
| Courses | `CoursesNavigation`, `Courses` | The navigation reveals stack technologies and links to the catalog. The catalog shows four illustrative courses with descriptions, prices, and currency codes. Selecting a course preselects it in the registration form. |
| Registration | `RegistrationForm` | Collects a name, email address, course, and optional location. Validates the request and saves it in PostgreSQL. See the [registration specification](registration.md). |
| External Data | `ExternalData` | Fetches sample users and displays them in a responsive table with loading, retry, and empty states. |
| Contact and close | `DemoForm`, `Wordmark` | Collects a name, email address, and message. Shows field errors and a local validation result, then provides catalog and home links and the closing wordmark. |

### Requirement coverage

- **FR-00** covers the welcome headline, same-document navigation to Home, Courses, Registration, External Data, and Contact Us, and navigation to the dedicated Trending Topics page.
- The [homepage language selector](languageConverter.md) extends **FR-00** with English, Bengali, Hindi, Kannada, and Tamil.
- **FR-01** and **FR-02** cover the sample catalog, descriptions, and course selection. Published course data, search, and individual course details remain part of the broader LMS.
- **FR-03** covers registration intake. Course preselection connects the catalog to the registration form. Accounts, course access, and checkout remain separate from this intake flow.
- **FR-08** covers contact fields, client-side validation, and demo feedback. Contact routing and delivery require confirmation.
- The shared footer opens the public [registration dashboard](dashboard.md), which compares aggregate course and location counts.

## Visual design and motion

- Use paper ground `#EFE9DD` and secondary ground `#E5DED0`. Primary, secondary, and muted ink are `#141C2B`, `#4A5364`, and `#767E8C`. Use `#2C4A8F` for accent text and rules. Use 16% primary ink for hairlines and a stronger border for form controls.
- Use locally served Newsreader for display text and Courier Prime for copy and controls. Keep controls square and keep solid fills to warm paper or primary ink.
- The fixed 58 px header uses a translucent paper background and 12 px backdrop blur. The hero fills at least the remaining viewport height, with a desktop text column within roughly 46% of the viewport width. The content grids stack at 760 px and below, and the menu folds at 900 px and below.
- A decorative notebook follows viewport-relative, eased keyframes for position, rotation, scale, and opacity. The final keyframe hides the image. The image is hidden with reduced motion and cannot receive pointer events.
- The hero wordmark reveals on load. Scrolling spreads its outside letters and moves the row down by up to 132 px. Both scroll effects reverse. Section reveals run once.
- When the demonstration enters the viewport, it measures the SVG path with `getTotalLength()` and animates the stroke dash offset to zero over two seconds. Variant changes update and redraw the same path. With reduced motion the full path appears immediately.
- The notebook was generated with built-in ImageGen and saved as [study-notebook.webp](../lms-frontend/src/assets/study-notebook.webp). The generation prompt was “Generate one transparent cutout for an editorial LMS landing page. An open, warm ivory study notebook in overhead perspective, tilted gently counterclockwise, with thin navy hand-drawn notes, a small geometric diagram, and a navy pencil tucked next to the center fold. Render realistic paper fibers, layered page edges, and restrained blue ink. Carefully composed in a landscape silhouette with ample transparency around it. Warm neutral paper, navy accents, soft subtle self-shadow, true transparent background, no surface, no surrounding props, no readable writing, no branding.”

## Accessibility and acceptance criteria

- The welcome is the page’s only level-one heading. The page provides a skip link, semantic navigation, labeled sections, and visible keyboard focus.
- Links reach their targets without a reload. The 58 px anchor offset keeps section headings below the header. On mobile, the menu opens by keyboard and Escape closes it and restores focus to the toggle.
- Every field has a visible label. Invalid submissions identify affected fields, move focus to the first error, and announce feedback. Successful submissions display a result and clear the fields.
- The selected learning path uses `aria-pressed`. The facts are announced when they change. Decorative artwork and wordmarks are hidden from assistive technology.
- Verify no horizontal overflow or clipped controls at 320, 768, and 1440 px. Verify that hero motion exceeds 100 px within the first 700 px of scroll, reverses, and respects the motion preference.
- Run the production build, lint, and [browser suite](../lms-frontend/tests/homepage.spec.js). The suite checks the widths above, navigation, form validation, SVG updates, motion, and automated accessibility rules.

The Chrome verification measured 132 px of vertical wordmark travel at 700 px of scroll. The browser suite passed at all three required widths.

## Home course slider

- **FR-00**, **FR-01**, and **FR-02** cover the course preview in the Home hero. Place it alongside the welcome copy on desktop and tablet and directly below it on mobile, before the decorative notebook.
- Use every record from [the example catalog](../lms-frontend/src/data/courses.js) in catalog order. Each slide displays the existing name, description, price and currency, and a Register action that preselects the course in the registration form.
- The current catalog includes Full-Stack Application Development. MEAN Stack and MERN Stack appear in the navigation overview and will appear in the slider once catalog records are available. The descriptions and INR prices are illustrative, and Full Stack technology details are still pending confirmation.
- Previous and Next wrap through the catalog. Show the current position and announce the course name and position after each change. Focus remains on the active control, and inactive slides are hidden from assistive technology and keyboard navigation.
- Support Left and Right arrow keys when the controls are focused and horizontal touch swipes on the course content. The slider advances only on user input and uses no transitions. Vertical scrolling remains available.
- Verify the initial slide at 320, 768, and 1440 px. Check each course and its example price against the catalog, as well as the controls, wraparound, swipe, and registration preselection.

## Courses submenu

The shared Courses navigation extends **FR-00** and provides a quick overview of stack technologies alongside the **FR-01** catalog. **View course catalog** opens the existing Courses section.

| Stack | Technologies |
| --- | --- |
| MEAN Stack | MongoDB, Express.js, Angular, Node.js |
| MERN Stack | MongoDB, Express.js, React, Node.js |
| Full Stack | Placeholder. Course technologies are pending confirmation. |

- Hover over Courses or give it keyboard focus to open the submenu. Hover over a stack to preview its technologies. Tab to a stack and press Enter or Space to toggle its details.
- On touch screens, tap Courses and a stack to open or close their disclosures. The desktop details appear alongside the options. In the compact navigation they expand below the selected stack, and the navigation scrolls on short screens.
- The same popup contains the options and their details, so moving the pointer between them keeps the submenu open. Escape closes the submenu and returns focus to Courses when focus was inside. A subsequent Escape can close the compact navigation.
- Use native buttons with `aria-expanded`, associated panels, and visible focus. The disclosures have no motion. Verify the mouse, keyboard, and touch interactions at mobile, tablet, and desktop sizes.

## External Data

- Place External Data after Registration in the desktop navigation and mobile menu. Selecting it scrolls to the sample user table between Registration and Contact Us. The heading and description identify the records as sample users from the external JSONPlaceholder API.
- Fetch [JSONPlaceholder users](https://jsonplaceholder.typicode.com/users) with Axios when the component mounts. The [API module](../lms-frontend/src/api/sampleUsers.js) owns the endpoint, request timeout, and response mapping. Cancel an in-flight request on unmount.
- Present Name, Username, Email, Phone, and Company in that order. Read the company name from `company.name`. Use a semantic, labeled table with column headers, warm paper backgrounds, and hairline rules.
- Keep horizontal scrolling inside the table container at narrow widths. The scroll area supports touch, pointer, and keyboard input.
- Announce loading and request outcomes. Offer a Retry button after a failed request, show an empty message for an empty array, and keep the rest of the homepage usable in every state.
- Verify populated rows and field mapping, loading, failure and retry, and the empty response. Check table overflow at 320, 768, and 1440 px. The live view depends on browser access to the third-party API.

The live Chrome check rendered 10 users. The [External Data browser tests](../lms-frontend/tests/external-data.spec.js) use controlled responses to verify the table, request states, and all three widths.

## Trending Topics

- Open the dedicated `/trending-topics` page from the shared navigation. The navigation marks the current page and links back to homepage sections.
- Use the [DEV Community articles API](https://developers.forem.com/api/v1) to fetch up to 60 popular posts published in the selected 7-day or 30-day window. Rank supported developer topics by the number of sampled articles carrying each tag, with ties in alphabetical order. Feature the top topic, list up to seven more, and link each to its DEV topic page.
- Announce loading and results, provide a Retry action on failure, and show an empty message when no supported topics appear in the sample. The results depend on the availability and coverage of the external feed.
- The design uses a full-width paper-toned masthead, a featured-topic card, and a ruled ranking. The [desk image](../lms-frontend/src/assets/trending-desk.webp) was created with built-in ImageGen using this prompt.

> Create a landscape 3:2 editorial photograph for an online learning site’s Trending Topics page. A tactile top-down stationery still life on a warm oatmeal paper desk, with three overlapping off-white index cards arranged diagonally. One card features a vivid cobalt-blue hand-plotted zigzag climbing across a faint graph grid, one features a few architectural ink marks, and one features a large off-center cobalt circle. A wooden navy pencil lies diagonally along a corner. Real cotton-paper texture, softly directional daylight, restrained midnight navy and cobalt on warm neutral paper, ample breathing room, premium design magazine composition. Keep the main artwork centered within a crop-safe interior. Do not include lettering, numerals, legible text, logos, devices, or people.

## Data and integration

Course records are in [courses.js](../lms-frontend/src/data/courses.js), with prices stored in minor units and formatted with explicit currency codes. The draft PRD's INR examples were retained. They are labeled in the interface and need replacement with approved catalog data and pricing before launch. The illustrative learning paths live in [learningPaths.js](../lms-frontend/src/data/learningPaths.js).

The Express registration API validates and stores course requests in PostgreSQL. The contact form is a browser demo. Approved catalog data, account and enrollment operations, and contact delivery remain separate work.
