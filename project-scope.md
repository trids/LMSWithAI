# Learning Management System Project Scope

Source: [LMS Product Requirements Document](LMSprd.pdf), draft v1.0, 10 December 2026. This scope is a working draft for stakeholder review.

## Objective

Build a responsive web LMS where visitors can discover courses and see prices, learners can enroll and resume lessons, and administrators can maintain the catalog, course content, and learner access.

## Requirements and MVP scope

The supplied requirements specify a React frontend, a Node.js and Express backend, a professional responsive interface, and a catalog that displays course names and prices. The draft PRD proposes the MVP below. The priorities are those in the PRD.

| ID | Priority | Capability | Acceptance criteria |
| --- | --- | --- | --- |
| FR-00 | Must | Home and navigation | Home prominently displays “Welcome to LMS!” Navigation links open Home, Courses, Registration, External Data, Trending Topics, and Contact Us. |
| FR-01 | Must | Course catalog | Each published course card shows the course name, price, and currency. Visitors can search by course name and see a clear message when there are no results. |
| FR-02 | Must | Course details | Show the course name, description, syllabus, price with currency, and an enrollment action. Restrict visitor access to published courses. |
| FR-03 | Must | Accounts | Users can register, sign in, sign out, and reset passwords. Validate inputs and show actionable errors. |
| FR-04 | Must | Enrollment | A signed-in learner can enroll in a free course and gain access immediately. Pending and failed payments leave paid courses locked. Grant access after verified payment success. Paid checkout depends on approval of the provider and commercial rules. |
| FR-05 | Must | Lessons and progress | Enrolled learners can open available lessons, mark them complete, and see their completion progress. Course access and progress persist across sessions. |
| FR-06 | Must | Course administration | Authorized administrators can author, edit, publish, and unpublish courses, set a non-negative price and currency, and manage lesson order. |
| FR-07 | Must | Learner dashboard | Show enrolled course names, progress, and a way to continue learning. Display an empty state for learners with no enrollments. |
| FR-08 | Must | Contact Us | Display contact information or a contact form. If a form is used, validate required fields and show the submission result. Confirm the contact details and delivery method. |
| FR-09 | Should | Administrative reporting | Administrators can view enrollments and payment status by course. Card details remain with the payment provider. |

The PRD identifies user and enrollment management as administrator needs. Confirm the administrative actions required beyond the course management and reporting capabilities above.

## Out of scope for the MVP

Live classes, an instructor marketplace, subscriptions, certificates, quizzes, native mobile apps, and multilingual support beyond the [homepage language selector](specs/languageConverter.md) are deferred unless separately prioritized. Administrators author course content in the MVP.

## Pricing and enrollment rules

- Store prices in the smallest currency unit and display the amount with its currency in the catalog, on course details, and at checkout.
- For paid enrollment, use hosted checkout and verify payment status through provider webhooks. Handle duplicate payment events idempotently so they cannot create duplicate enrollments. Show learners when a payment is pending or has failed.
- Allow administrators to change catalog prices for future purchases. Preserve the amount and currency recorded for each completed purchase.
- Replace the illustrative seed catalog with approved course names and prices before launch. Confirm the currency and whether displayed prices include taxes.

| Illustrative course | Example price |
| --- | ---: |
| Introduction to Web Development | INR 999 |
| React Fundamentals | INR 1,499 |
| Node.js and Express Essentials | INR 1,799 |
| Full-Stack Application Development | INR 2,999 |

## Technical approach and quality targets

- **Frontend.** Use a React single-page application with responsive components and accessible navigation. Verify usability at 320 px, 768 px, and 1440 px, with no horizontal page scrolling, clipped controls, or inaccessible navigation. Use consistent typography, spacing, and color, clear calls to action, and readable loading, empty, and error states.
- **Accessibility.** Target WCAG 2.2 AA with keyboard-operable navigation, visible focus, descriptive labels, and adequate text contrast.
- **Backend.** Use Node.js and Express with a versioned REST API. Enforce role-based access and validate inputs on the server. Hash passwords, use HTTPS, and protect sensitive data. Keep payment card data with the hosted provider.
- **Data and media.** Use a persistent database for users, courses, lessons, enrollments, progress, and payment records. Use object storage for course media. Database and hosting providers are open decisions.
- **Reliability.** Log application errors without recording secrets, back up data, and test restoration. Obtain owner approval for uptime and recovery targets.

## Release criteria and success measures

- Pass acceptance tests for every Must requirement, including responsive and keyboard checks and verification of administrative permissions.
- Verify payment success, failure, and pending states, as well as webhook verification and duplicate-event handling. Confirm that paid access is granted only after verified payment success.
- Obtain approval for the launch catalog, pricing, and applicable commercial policies, including taxes, refunds, and access revocation.

Proposed metrics are catalog-to-enrollment conversion, checkout success rate, lesson completion rate, and weekly active learners. Set baselines and targets after agreeing on analytics and expected traffic.

## Open decisions

- Target audience and launch market.
- Launch course names, prices, currency, and tax treatment.
- Payment provider, refund process, access duration, and access revocation rules.
- Contact information, contact form delivery if used, and the extent of administrator user and enrollment management.
- Course content formats, database, hosting, media storage, and privacy requirements.
- Delivery timeline, budget, uptime and recovery targets, and measurable success targets.
