# Stage 1 verification record

The official record of what was checked in Stage 1, how, and with what result ([stage-1-improvements §10](stage-1-improvements.md#10-specsstage-1-checksmd)).

## Rules

- **PASS** means a test or a recorded manual check ran against the code below and gave the expected result. Nothing is PASS on the strength of code review alone.
- **FAIL** means the check ran and the behavior is wrong. Each FAIL has a note.
- **NOT TESTED** means nothing has checked it yet, usually because the environment wasn't available.
- **How verified** names the test (`file › test name`; a name ending in … is shortened), or the script or manual check that ran.
- **"The brief"** is the Stage 1 quality-improvements request that [`stage-1-improvements.md`](stage-1-improvements.md) was written from; "brief §N" points to its sections.

## What was verified

| | |
|---|---|
| **Code** | Branch `docs/stage-1-checks` at `c02edee`: `main` at `86632a0` (PRs #1–#19), plus this branch's changes: a unit test file for empty and error states, two e2e tests, the route tree moved to `src/app/routes.tsx`, two small cleanups and the profile long-name fix (see [Issues found](#issues-found-during-this-pass)) |
| **Date** | 2026-12-17 |
| **Machine** | macOS (Darwin 24.6), Node 24.21, Google Chrome (Playwright `channel: 'chrome'`) |
| **Builds** | Production build served by `vite preview`, plus a second build with `VITE_SIMULATE_FAILURE_RATE=1` (every save fails), for rollback tests |

## Results at a glance

| Check | Result |
|---|---|
| `npm run lint` | PASS: no errors or warnings |
| `npm run typecheck` | PASS: no errors |
| `npm test` (Vitest) | PASS: **262 / 262** tests in 27 files |
| `npm run build` | PASS |
| `npm run test:e2e` (Playwright) | PASS: **101 / 101**, none flaky or skipped (one full run, 4 workers) |
| Manual sweep (script) | PASS: **48 / 48** screen-and-width combinations (12 screens × 320, 375, 768 and 1440px; one browser-drawn focus step excluded, see below) |
| Motion script | PASS: **9 / 9** hover, press and animation checks |
| Avatar script | PASS: the same Avatar component renders in all 5 places checked |
| Back-label script | Reproduced the one FAIL (E.11) |
| Mock media URLs | PASS: **43 / 43** load |

| Requirement rows (sections A–K) | PASS | FAIL | NOT TESTED |
|---|---|---|---|
| Totals | 100 | 1 | 3 |

The single FAIL is minor (E.11, details in [M.1](#m-known-issues-and-limits)). Section N gives the details of every FAIL and NOT TESTED row, and adds two NOT TESTED areas with no row above: other browsers and real devices (M.2), and real network conditions (M.6).

### About the manual sweep

A Playwright script, kept outside the repo, ran in Chrome against the production build. The screens were `/feed`, `/posts/p1`, `/posts/p17`, `/users/u5`, `/users/u8`, `/users/u9`, `/users/u10`, `/opportunities/o7`, `/opportunities/o9`, `/opportunities/new` (Replacement chosen, then submitted empty so every error shows), `/opportunities/nope` and `/nope`. For each screen at 320, 375, 768 and 1440px it checked:

- exactly one `h1`, with no skipped heading levels
- the document title
- no visible text under 12px
- no horizontal scroll
- after 45 Tab presses, a visible focus ring (an outline of at least 2px) on every stop. One step is excluded: when a date or time input's own calendar or clock icon has focus. The input then doesn't match `:focus`, and Chrome draws its own ring on the icon (checked by screenshot). The first run, without the exclusion, flagged exactly those steps on `/opportunities/new`
- no console errors

### About the motion script

A second script, also outside the repo, ran in Chrome at 1440px against the dev server. It hovered, pressed and clicked, then read the computed styles and `document.getAnimations()`:

- compact post and opportunity cards change border and shadow on hover
- the comment link changes color on hover
- the comment link and the like button scale to 0.97 while pressed
- the like pop and count slide, the share check pop, and the opportunity CTA pop all run
- the form's fields fade in when a type is chosen

### Other scripts

- **Avatar script:** on `/posts/p1` (post author, comment), `/users/u8` (initials), `/users/u1` (photo) and `/opportunities/o3` (organizer), every avatar carries the same CSS-module class from the `Avatar` component.
- **Back-label script:** feed → Lena Park's profile → Create. Clicked while the profile is still loading, the form's Back link reads "Back to the feed". Clicked after it loads, it reads "Back to Lena Park’s profile".

All four scripts ran against the production build of `c02edee`.

Screenshots were also reviewed by eye at 320, 375 and 1440px for the feed, the long-content opportunity (o9), the replacement page (o7), the create form, and the long-name profiles (u8, u9).

---

## A. Tooling and code health

| # | Requirement | Expected | How verified | Result | Notes |
|---|---|---|---|---|---|
| A.1 | Lint | No errors | `npm run lint` | PASS | typescript-eslint `strictTypeChecked`, react-hooks, react-refresh |
| A.2 | Type safety | Strict TypeScript, no `any` | `npm run typecheck`, and `grep` for `any` in `src` | PASS | |
| A.3 | Production build | Builds with no errors | `npm run build` | PASS | Main JS is 417 kB (130 kB gzip) |
| A.4 | Only services read mocks | Components and routes never import `src/mocks` | ESLint `no-restricted-imports` (A.1) | PASS | Test files are exempt by design |
| A.5 | No stray logging | No `console.*` in app code | `grep -rnE "console\.(log\|warn\|error\|info\|debug)" src`, excluding tests | PASS | No matches |
| A.6 | No dead code | No unused modules or exports | Script listing exports nothing else imports | PASS | It found a duplicated path constant and an export only used in its own file. Both were fixed in this pass (`2522120`). What's left are exported prop and helper types, which is the usual convention |
| A.7 | `npm run dev` works | The dev server serves the app | Used for screenshots in this pass (port 5173) | PASS | |

## B. Stage 1 branch criteria ([stage-1 §12](stage-1.md#12-branch-plan--acceptance-criteria))

One table per §12 branch.

### B1. `feature/scaffold`

| # | Requirement | Expected | How verified | Result | Notes |
|---|---|---|---|---|---|
| B.1 | Scaffold: scripts, tokens, global styles, folders | `dev`, `build`, `preview`, `lint`, `typecheck`, `test`, `test:e2e`; tokens and global CSS; the README's folder layout | Read `package.json` and listed `src` | PASS | |

### B2. `feature/types-and-mocks`

| # | Requirement | Expected | How verified | Result | Notes |
|---|---|---|---|---|---|
| B.2 | Types and mocks meet every quantity rule | 6+ users, 15+ posts, a media mix, 2+ users with sharing off, consistent counts | `src/mocks/mocks.test.ts › meets the quantity requirements`, `› keeps counts consistent with the related records`, `› only references existing users and posts`, `› has unique ids in every collection` | PASS | Now 10 users and 18 posts |
| B.3 | Every mock media URL loads | All images, audio and video respond | Collected every URL from the mock modules and fetched each with `curl` | PASS | 43 of 43 returned 200 or 206 |

### B3. `feature/services`

| # | Requirement | Expected | How verified | Result | Notes |
|---|---|---|---|---|---|
| B.4 | Services return copies, with latency; unknown ids give `null` | Mutating a result never changes the data; 300–700 ms delay | `services.test.ts › returns deep copies, so callers cannot change the mock data`, `› getPostById returns all comments oldest first, or null`, `› getUserById returns the user or null`; `delay.test.ts › resolves after 300 ms at the lowest random value`, `› resolves by 700 ms at the highest random value` | PASS | |
| B.5 | `canShare` rule | Post override first, then the author's setting | `sharing.test.ts` (6 cases); `services.test.ts › computes canShare from the post override and the author` | PASS | |
| B.6 | `useAsync` | Loading, then success or error; never stale data | `useAsync.test.tsx` (5 tests) | PASS | |

### B4. `feature/layout-and-nav`

| # | Requirement | Expected | How verified | Result | Notes |
|---|---|---|---|---|---|
| B.7 | `/` redirects to `/feed` | | `routing.spec.ts › / redirects to /feed` | PASS | |
| B.8 | Unknown URLs and ids show Not Found inside the layout | | `routing.spec.ts › unknown URLs show Not Found inside the layout`; `opportunities.spec.ts › an unknown opportunity shows Not Found inside the layout`; axe runs on `/posts/9999`, `/opportunities/nope`, `/nope` | PASS | |
| B.9 | Deep links, refresh, Back and Forward | Work with no full reload | `routing.spec.ts › deep links and refresh work`, `› client-side navigation, Back and Forward, without a full reload` | PASS | |
| B.10 | Responsive navigation | A bottom tab bar under 768px, a top bar from 768px | `routing.spec.ts › navigation is a bottom tab bar on phones and a top bar from 768px` | PASS | |
| B.11 | Active tab and skip link | The current tab is marked; the skip link focuses `main` | `routing.spec.ts › the active tab is marked, and the skip link focuses main`; `profile.spec.ts › your own profile has the "You" badge and the Profile tab is current` | PASS | |

### B5. `feature/shared-components`

| # | Requirement | Expected | How verified | Result | Notes |
|---|---|---|---|---|---|
| B.12 | Components are props-only | No service or mock imports in `src/components` | ESLint rule (A.4) | PASS | |
| B.13 | Disabled share button | `aria-disabled`, focusable, with a keyboard-reachable tooltip | `ShareButton.test.tsx › is aria-disabled, focusable, described by the tooltip, and never saves`, `› Escape dismisses the tooltip, and focus shows it again`; `post.spec.ts` share tests for p1, p2, p5 and p14 | PASS | |

### B6. `feature/feed`

| # | Requirement | Expected | How verified | Result | Notes |
|---|---|---|---|---|---|
| B.14 | Feed: loading skeleton, then the list | Skeleton with `role="status"`, then the items | `feed.spec.ts › shows a loading skeleton, then every post and opportunity newest first` | PASS | |
| B.15 | Feed: empty state | Shown when there's nothing | `src/routes/screenStates.test.tsx › the feed shows "Nothing here yet" when there are no posts or opportunities` | PASS | Added in this pass |
| B.16 | Load errors show inside the layout | Error screen with "Try again" and a way back, inside `main`, with the navigation still there | `screenStates.test.tsx › %s: a failed load shows the error screen inside the layout, with a way back` for the feed, a post, a profile and an opportunity | PASS | Added in this pass. Renders the app's real route tree (`src/app/routes.tsx`) in jsdom, not in a browser |
| B.17 | Feed cards | Author link, text, media, time, up to 2 comments, counts; a click opens the post; media and buttons don't | `feed.spec.ts › clicking a card opens the post; the author link opens the profile`, `› media controls and the like button do not open the post`; `PostCard.test.tsx` (6 tests) | PASS | |

### B7. `feature/post-page`

| # | Requirement | Expected | How verified | Result | Notes |
|---|---|---|---|---|---|
| B.18 | Post page | Full post, every comment oldest first, one visually hidden h1 | `post.spec.ts › shows the full post with every comment, oldest first`; `PostCard.test.tsx › full: every comment under a "Comments" heading, and no link to itself`; sweep (one h1) | PASS | |

### B8. `feature/profile`

| # | Requirement | Expected | How verified | Result | Notes |
|---|---|---|---|---|---|
| B.19 | Profile page | Header, gallery, posts; the gallery has 2, 3 and 4 columns | `profile.spec.ts › shows the header, the gallery and the posts`; `layout.spec.ts › the gallery has 2, 3 and 4 columns at 375, 768 and 1440px` | PASS | |
| B.20 | Profile to profile | Never shows the previous person's name | `profile.spec.ts › moving to another profile never shows the previous name` | PASS | |

### B9. `feature/polish-a11y`

| # | Requirement | Expected | How verified | Result | Notes |
|---|---|---|---|---|---|
| B.21 | Document titles | One per screen | Sweep (titles recorded); `opportunities.spec.ts` title checks | PASS | For example "Feed · MelodyHub", "Lena Park’s post · MelodyHub", "Create an Opportunity · MelodyHub", "Not found · MelodyHub" |

The rest of this branch's accessibility and responsive criteria are in [J](#j-accessibility) and [K](#k-responsive-behavior-and-console).

## C. Edge cases in the mock data ([improvements §3](stage-1-improvements.md#3-mock-data-edge-cases))

| # | Requirement | Expected | How verified | Result | Notes |
|---|---|---|---|---|---|
| C.1 | Very long names | They wrap in headings and truncate (with an ellipsis and the full name kept) in one-line spots | `mocks.test.ts › has very long names`; `edge-cases.spec.ts › a long name wraps in the profile heading and truncates in one-line places, with the full name kept`, `› at 320px, long profile names never split a word across lines or overflow` (and 375px); screenshots of u8 and u9 at 320, 375 and 1440px | PASS | This pass fixed mid-word splits on phones ([Issues found](#issues-found-during-this-pass)) |
| C.2 | Long post text | Paragraphs kept; long URLs and titles never overflow | `mocks.test.ts › has an 800+ character post with paragraphs, and one with a long unbroken URL`; `edge-cases.spec.ts › the 800+ character post keeps its paragraphs, and long URLs and titles never overflow` | PASS | |
| C.3 | Users without a profile photo | Initials avatar | `mocks.test.ts › has at least 2 users without a photo, one of them long-named`; `edge-cases.spec.ts › a profile without photo or cover shows initials and a gradient cover` | PASS | |
| C.4 | A completely empty profile | Header and both empty states, with no empty boxes | `mocks.test.ts › has a completely empty profile with no activity`; `edge-cases.spec.ts › a completely empty profile shows the header and both empty states, and nothing empty`; axe on `/users/u10` | PASS | |
| C.5 | Missing optional profile fields | No bio, location, cover, instruments or genres is handled cleanly | `mocks.test.ts › has users without location, cover or bio, and with empty instruments or genres`; C.4 test | PASS | |
| C.6 | Posts with no comments | An empty state | `mocks.test.ts › has posts with no comments and a post with 30+ comments`; `post.spec.ts › a post with no comments shows the empty state`; `CommentList.test.tsx › shows an empty state when there are no comments` | PASS | |
| C.7 | A post with many comments | The feed previews 2; the post page lists all of them | `edge-cases.spec.ts › a post with 30+ comments: the feed previews 2, the post page lists all of them` | PASS | p17 has 32 comments |
| C.8 | Long titles and descriptions | Media titles end with an ellipsis (full title on hover); long opportunity titles and descriptions wrap | `edge-cases.spec.ts › a long track title ends with an ellipsis and keeps the full title on hover`; sweep and screenshots of o9 at 320 and 1440px | PASS | |
| C.9 | No horizontal scroll anywhere | At 320, 375, 768 and 1440px | `layout.spec.ts › no horizontal scroll at 320px` (and 375, 768, 1440); sweep (48 of 48); `opportunities.spec.ts › the form has no horizontal scroll at 320px with every field shown` | PASS | |

## D. Fallback avatars ([improvements §4](stage-1-improvements.md#4-fallback-avatars-and-covers))

| # | Requirement | Expected | How verified | Result | Notes |
|---|---|---|---|---|---|
| D.1 | Initials for one- and multi-word names | "Lena Park" → LP, "Björk" → B, emoji and accents kept whole | `avatar.test.ts` (9 name cases, plus `› never splits a letter made of several code points`) | PASS | |
| D.2 | Empty or blank name | A generic person icon, never an empty accessible name | `avatar.test.ts › returns an empty string for an empty or blank name`; `Avatar.test.tsx › shows a person icon for an empty name`, `› treats an empty name with no label as decorative, so it never has an empty accessible name` | PASS | |
| D.3 | A broken photo URL | Falls back to initials | `Avatar.test.tsx › switches to initials when the photo fails to load, and retries a new URL`; `edge-cases.spec.ts › a photo that fails to load falls back to initials` | PASS | |
| D.4 | On-brand, readable colors | Four backgrounds, each at least 4.5:1 with the initials, stable per name | `avatar.test.ts › defines 4 backgrounds, each at least 4.5:1 with the initials color`, `› is stable for the same name and within range`, `› spreads names over every color` | PASS | |
| D.5 | Same component everywhere | Post author, comments, profile and opportunity organizer use `Avatar` | Avatar script (same component class in all 5 places, photo and initials) | PASS | |

## E. Context-aware Back link ([improvements §5](stage-1-improvements.md#5-context-aware-back-link))

| # | Requirement | Expected | How verified | Result | Notes |
|---|---|---|---|---|---|
| E.1 | Opened from the feed | "Back to the feed" returns to the same scroll position | `navigation.spec.ts › opened from the feed: "Back to the feed" returns to the same place in the feed` | PASS | |
| E.2 | Opened from a profile | "Back to {Name}’s profile" returns there | `navigation.spec.ts › opened from a profile: "Back to {name}’s profile" returns there, at the same scroll position`; `› opened from a gallery tile: Back returns to the profile`; `profile.spec.ts › a gallery tile opens its post, and Back returns to the profile` | PASS | |
| E.3 | Not hardcoded | The destination comes from router state | `BackLink.test.tsx › with context, names the previous page and links to it`, `› keeps the search part of the previous URL`; `useFromState.test.tsx` (2 tests) | PASS | |
| E.4 | Browser Back and Forward agree with the link | | `navigation.spec.ts › the Back link and the browser’s Back and Forward agree`; `BackLink.test.tsx › a plain click goes back in history instead of adding an entry` | PASS | |
| E.5 | A direct link to a post | Falls back to the feed | `navigation.spec.ts › a direct link has no context and falls back to the feed`; `BackLink.test.tsx › without context (a direct link), goes to the feed`, `› on the first entry of a session (nothing to go back to), a plain click follows the href` | PASS | |
| E.6 | Refresh | Keeps the context and the scroll position | `navigation.spec.ts › a refresh keeps the context, and Back still returns to the profile`, `› after a refresh, Back still returns to the same place in the feed` | PASS | |
| E.7 | Modified clicks | Ctrl/Cmd-click opens the real URL in a new tab | `navigation.spec.ts › a modified click on the Back link opens the real URL in a new tab`; `navigation.test.ts` (7 click cases) | PASS | |
| E.8 | Malformed or foreign state | Treated as no context | `navigation.test.ts` (13 `ignores …` cases); `BackLink.test.tsx › ignores state that would point outside the app, and falls back to the feed` | PASS | |
| E.9 | Scroll position between profiles | Back from one profile to another restores the position | `navigation.spec.ts › Back from one profile to another restores the scroll position (same screen, new data)` | PASS | |
| E.10 | Opportunities and the create form | The same context rules apply | `opportunities.spec.ts › opened from a profile, the form’s Back link returns there`, `› opened directly, the form’s Back link goes to the feed`, `› Create on the form itself keeps the form’s context`, `› opened from another opportunity: Back returns there, and the message stays with the new one only`; `OpportunityCard.test.tsx › compact: the stretched link opens the opportunity and remembers where Back goes`; `NavBar.test.tsx › passes the screen’s Back context to the form` | PASS | |
| E.11 | Create clicked while a profile is still loading | "Back to {Name}’s profile" | Back-label script (reproduced, with a control run after the profile loads) | **FAIL** | Minor, see [M.1](#m-known-issues-and-limits). The form's Back link reads "Back to the feed" in that brief window |

## F. Micro-animations and feedback ([improvements §6](stage-1-improvements.md#6-micro-animations-and-feedback))

| # | Requirement | Expected | How verified | Result | Notes |
|---|---|---|---|---|---|
| F.1 | Like | The heart pops and fills; the count slides | `optimistic.spec.ts › a like shows immediately, before the save finishes, and the count stays right afterwards`; `LikeButton.test.tsx` (4 tests); motion script (pop and slide-up run) | PASS | |
| F.2 | Share | The icon becomes a check, with a pop and an announcement | `optimistic.spec.ts › sharing an allowed post toggles, shows a check and announces it`; `ShareButton.test.tsx › is a toggle that shares immediately, announces it, and adopts the saved count`; motion script (pop runs) | PASS | |
| F.3 | Comment links | Hover and press states | Motion script (color changes on hover, scale 0.97 while pressed) | PASS | |
| F.4 | Cards and buttons | Compact post and opportunity cards get a gold border and deeper shadow on hover; a pressed button scales to 0.97 | Motion script (both card types; the like button pressed) | PASS | One global rule scales every enabled button; only the like button was measured. The hover "lift" is border and shadow, not movement, by design |
| F.5 | Opportunity CTA | Switches to its active text with a pop | `InterestButton.test.tsx` (4 per-type tests); motion script (pop runs) | PASS | |
| F.6 | Form | Type-specific fields fade in; a "published" confirmation | Motion script (fade-in runs); `opportunities.spec.ts` publishing tests (the `role="status"` message) | PASS | |
| F.7 | Messages never move the layout | Error and status messages overlay the buttons | `optimistic.spec.ts › messages never move the buttons`, `› a share rolls back and an error replaces "Shared", without moving the buttons` | PASS | |
| F.8 | Reduced motion | Nothing animates; states stay visible | `accessibility.spec.ts › with reduced motion, nothing animates, including the loading skeleton`; `optimistic.spec.ts › with reduced motion, liking doesn’t animate but still shows the liked state` | PASS | |
| F.9 | Smooth on phones | Only `transform` and `opacity` animate | Read the CSS | NOT TESTED | Not measured on a real phone, see [M.4](#m-known-issues-and-limits) |

## G. Optimistic UI ([improvements §7](stage-1-improvements.md#7-optimistic-ui))

| # | Requirement | Expected | How verified | Result | Notes |
|---|---|---|---|---|---|
| G.1 | Immediate update | The UI changes before the save finishes | `optimistic.spec.ts › a like shows immediately, before the save finishes, and the count stays right afterwards` (clock paused); `useOptimisticToggle.test.tsx › updates immediately, then adopts the server’s answer` | PASS | |
| G.2 | Rollback with a message | A failed save restores the state and says so | `optimistic.spec.ts › when saving fails › a like rolls back and an error is announced`, `› a share rolls back…`; `opportunities.spec.ts › when saving fails › a response rolls back and an error is announced`; `useOptimisticToggle.test.tsx › rolls back and reports an error when saving fails, then clears the error` | PASS | Against the always-failing build |
| G.3 | No duplicates or flicker | Last intent wins; at most one follow-up save | `optimistic.spec.ts › rapid taps end on the last choice, without flicker once the saves finish`; `useOptimisticToggle.test.tsx › last intent wins…`, `› sends the latest intent when it changed while a request was in flight` | PASS | |
| G.4 | Counts stay in sync across screens | | `optimistic.spec.ts › a saved like is the same on the post page and back on the feed`; `writes.test.ts › the feed reflects saved changes, so counts stay in sync across screens` | PASS | |
| G.5 | Overlapping saves | A failed older save never undoes a newer one | `opportunities.test.ts › overlapping saves: a failed older save doesn’t undo a newer one`, `› overlapping saves that both fail end at the last confirmed state`, `› a failed newer save rolls back to what the older one confirmed` | PASS | Shared helper, so it applies to likes and shares too |
| G.6 | The "server" enforces sharing rules | Sharing a locked post is rejected; removing your own share is allowed | `writes.test.ts › setPostShared rejects sharing p2…`, `› removing your own share is allowed even when sharing is off`; `optimistic.spec.ts › a post that can’t be shared stays locked` | PASS | |
| G.7 | Ready for a real API | The UI calls service functions only; screens pass them down as props | ESLint rule (A.4); `PostCard.test.tsx › saves likes and shares through the screen’s functions, with the post id`; `OpportunityCard.test.tsx › saves responses through the screen’s function, with the opportunity id` | PASS | |
| G.8 | Leaving mid-save | The latest intent is still saved | `useOptimisticToggle.test.tsx › after unmount, still saves the latest intent (an undo made just before leaving isn’t lost)` | PASS | |

## H. Musician Opportunities: data and services ([improvements §8.1–§8.2](stage-1-improvements.md#8-musician-opportunities))

| # | Requirement | Expected | How verified | Result | Notes |
|---|---|---|---|---|---|
| H.1 | A dedicated model | A union of four types; compensation, contact and per-type fields; a replacement is always paid in the types | `npm run typecheck`; `opportunityValidation.test.ts › rejects an unpaid replacement even if the type system is bypassed` | PASS | |
| H.2 | Mock data for all four types | 2+ of each, with the required edge cases | `opportunities.test.ts › cover every type at least twice, with the edge cases §8.2 asks for`, `› are all valid, with unique ids, real authors and events in Jan–Mar 2027` | PASS | 10 opportunities and 10 responses |
| H.3 | Read services | Newest first, with author and response counts; `null` for unknown ids; deep copies | `opportunities.test.ts › getOpportunities returns every opportunity newest first, with author and responses`, `› getOpportunityById returns null for an unknown id`, `› returns deep copies, so callers cannot change the store` | PASS | |
| H.4 | Create service | Validates like a server, rejects with field errors, keeps only the type's own fields | `opportunities.test.ts › publishes as the current user…`, `› rejects invalid input with field errors, and saves nothing`, `› stores what a server would…`, `› sets what the type decides…`, `› saves nothing when the save fails` | PASS | |
| H.5 | Responses | Idempotent; you can't respond to your own | `opportunities.test.ts › adds and removes the current user’s response, idempotently`, `› rejects responding to your own opportunity, or to one that doesn’t exist` | PASS | |
| H.6 | A merged feed | Posts and opportunities newest first; a new opportunity goes on top | `opportunities.test.ts › merges posts and opportunities newest first`, `› puts a newly created opportunity at the top`; `feed.spec.ts › shows a loading skeleton, then every post and opportunity newest first` | PASS | |
| H.7 | Per-type wording and formatting | Badges, CTAs, pay, fees, dates | `opportunity.test.ts` (16 tests) | PASS | |

## I. Musician Opportunities: UI ([improvements §8.3–§8.5](stage-1-improvements.md#83-routes), brief §7)

| # | Requirement | Expected | How verified | Result | Notes |
|---|---|---|---|---|---|
| I.1 | "Create an Opportunity" in the navigation, desktop and mobile | A middle tab on phones, a highlighted button from 768px | `opportunities.spec.ts › mobile: the middle tab; desktop: a highlighted button at the end`; `NavBar.test.tsx › both Create links are named "Create an Opportunity" and open the form` | PASS | The app has no sidebar; the decision is in improvements §2 |
| I.2 | Choose a type first | Four radio cards with descriptions; no fields until one is chosen | `OpportunityForm.test.tsx › shows four type cards with their descriptions, and no fields until one is chosen` | PASS | |
| I.3 | Gig fields | Roles, a paid question; amount, currency and basis only when paid | `OpportunityForm.test.tsx › gig: roles and a paid question; pay fields appear only when paid` | PASS | |
| I.4 | Collaboration fields | Optional date and time, "Project description", "Location, or Remote", genres | `OpportunityForm.test.tsx › collaboration: optional date and time, its own labels, and genres` | PASS | |
| I.5 | Jam session fields | Optional instruments, genres, a participation fee instead of pay | `OpportunityForm.test.tsx › jam: optional instruments, genres, a fee instead of pay` | PASS | |
| I.6 | Replacement fields | Replaced role, original gig details, pay always required ("Replacements are always paid", linked to the pay fields) | `OpportunityForm.test.tsx › replacement: the replaced role and gig details, and pay that is always required` | PASS | |
| I.7 | A replacement can't be published without compensation | Blocked in the form, the validator and the service | `opportunityValidation.test.ts › a replacement can’t be published without compensation`; `opportunities.test.ts › rejects an unpaid replacement`; `OpportunityForm.test.tsx › on submit: every error…` | PASS | |
| I.8 | Unpaid hides the pay fields | | `OpportunityForm.test.tsx › gig: roles and a paid question; pay fields appear only when paid`; `opportunityValidation.test.ts › hides pay amounts when unpaid…` | PASS | |
| I.9 | Switching type | Other types' fields leave the page but keep their values; only the chosen type is validated | `OpportunityForm.test.tsx › keeps values from fields that were removed…`, `› only the chosen type’s fields are validated`; `opportunities.spec.ts › switching type keeps the values typed so far` | PASS | |
| I.10 | Validation rules | Required fields; real dates, not in the past; valid times; an end time earlier than the start is the next day (overnight), the same time is refused; 1–50 musicians; positive amounts with up to 2 decimals; email and phone formats; role and genre minimums | `opportunityValidation.test.ts` (26 tests) | PASS | See [N.1](#n-open-questions) on overnight events |
| I.11 | Friendly messages, at the right time | Errors after leaving a field and on submit, with a focused summary linking to each field | `OpportunityForm.test.tsx › shows a field’s error once it has been left…`, `› radio groups show their error once left without a choice`, `› on submit: every error, and a focused summary…`; `opportunities.spec.ts › errors: a focused summary whose links reach each field` | PASS | |
| I.12 | Publishing | "Publishing…" with `aria-disabled`; service errors shown the same way; a general message on failure | `OpportunityForm.test.tsx › shows "Publishing…" while saving…`, `› shows field errors the service returns…`, `› shows a general message…`; `opportunities.spec.ts › when saving fails › publishing fails with a message, and the form keeps everything` | PASS | |
| I.13 | All four types end to end | Publish, see the confirmation and the facts, Back to where you started, the new item at the top of the feed | `opportunities.spec.ts › Gig: publish, confirm, then Back returns…` (and Collaboration, Jam session, Replacement) | PASS | |
| I.14 | The confirmation appears once | Not again on Back, Forward or another opportunity | `opportunities.spec.ts › the published message isn’t shown again on Back/Forward`, `› opened from another opportunity…`, `› leaving while publishing doesn’t pull you back to the new opportunity` | PASS | |
| I.15 | A distinct, scannable card | Type, title, organizer, date and time, location, number needed, roles, paid or unpaid with the amount, description | `OpportunityCard.test.tsx › compact gig…`, `› a replacement leads with its pay…`, `› a jam with no roles welcomes all instruments…`, `› a collaboration without a date reads "Flexible dates"…`; screenshots | PASS | |
| I.16 | Type-specific call to action | "I’m interested", "Apply", "Join the jam", "Apply to sub" | `InterestButton.test.tsx` (4 per-type tests); `opportunities.spec.ts › opportunity cards open their page; the call to action and author link don’t` | PASS | The brief's "Apply / Contact" is "Apply"; contact details are on the opportunity page |
| I.17 | Past dates and your own opportunities | A "Date passed" badge and no button; the author sees the response count | `OpportunityCard.test.tsx › after the date…`, `› the author sees their response count instead of the button`; `opportunities.spec.ts › after the event date: a "Date passed" badge, and no button` | PASS | |
| I.18 | Opportunity page | Full card, contact links, original gig details; unknown ids show Not Found | `OpportunityCard.test.tsx › full: the title is the h1, with contact links and the original gig details`, `› full: email contact, and the message note`; `opportunities.spec.ts › an unknown opportunity shows Not Found inside the layout` | PASS | |

## J. Accessibility

| # | Requirement | Expected | How verified | Result | Notes |
|---|---|---|---|---|---|
| J.1 | Automated WCAG 2.0–2.2 AA and best practices | No axe violations | `accessibility.spec.ts` on 14 screens at 375 and 1440px; `opportunities.spec.ts › errors: a focused summary…` (form with errors) | PASS | Includes color contrast |
| J.2 | One h1, landmarks, image alt | One h1; one banner and one "Main" navigation; a focusable `main`; every image has alt text | `accessibility.spec.ts` (same runs); `routing.spec.ts › the active tab is marked, and the skip link focuses main`; sweep (48 of 48, no skipped heading levels) | PASS | |
| J.3 | Keyboard: visible focus everywhere | Every Tab stop has a focus ring, none hidden under the tab bar | `accessibility.spec.ts › every Tab stop on the feed has a visible focus ring and is not under the tab bar`, `› every Tab stop on the create form has a visible focus ring, date and time segments included`; sweep (45 Tab stops on each screen and width) | PASS | |
| J.4 | Text size | No text under 12px | Sweep | PASS | |
| J.5 | Live regions | Loading, errors, "Shared" and "published" are announced | Tests asserting `role="status"` or `role="alert"` content in F, G and I | PASS | Checked in the accessibility tree; see J.6 for listening with a screen reader |
| J.6 | A real screen reader | Usable with VoiceOver or NVDA | | NOT TESTED | See [M.3](#m-known-issues-and-limits) |
| J.7 | Forced colors (Windows High Contrast) | The chosen type card stays visible | A CSS rule was added (PR #19) | NOT TESTED | No Windows machine; see [M.5](#m-known-issues-and-limits) |

## K. Responsive behavior and console

| # | Requirement | Expected | How verified | Result | Notes |
|---|---|---|---|---|---|
| K.1 | Phone, tablet and desktop layouts | Usable and consistent at 320, 375, 768 and 1440px | `layout.spec.ts` (4 widths); sweep (48 of 48); screenshots | PASS | Chrome viewport sizes, not real devices |
| K.2 | No console errors | On every screen, in every test | The auto fixture in `e2e/fixtures.ts` fails any e2e test that logs an error (99 tests); sweep | PASS | Errors from external placeholder media hosts are ignored by design |

## L. Brief §8, testing checklist

| # | Brief item | Result | Where |
|---|---|---|---|
| L.1 | Run the existing test suite | PASS | [Results at a glance](#results-at-a-glance) |
| L.2 | Add tests for the new opportunity feature | PASS | H, I (unit, component and e2e) |
| L.3 | Test all four opportunity types | PASS | I.3–I.6, I.13, I.16 |
| L.4 | Test form validation and conditional fields | PASS | I.7–I.11 |
| L.5 | Test fallback avatars | PASS | D |
| L.6 | Test long names and long post content | PASS | C.1, C.2, C.8 |
| L.7 | Test empty profiles and missing data | PASS | C.3–C.6 |
| L.8 | Test optimistic UI, including rollback | PASS | G |
| L.9 | Test navigation context from different screens | PASS | E.1–E.10 (E.11 is the one FAIL) |
| L.10 | Verify browser Back and Forward | PASS | B.9, E.4, I.14 |
| L.11 | Verify responsive behavior on mobile and desktop | PASS | K.1 (Chrome viewports; real devices in [M.2](#m-known-issues-and-limits)) |
| L.12 | Check for console errors | PASS | K.2 |
| L.13 | Check for horizontal scrolling and layout regressions | PASS | C.9 |

## Issues found during this pass

| Issue | What happened | Resolution |
|---|---|---|
| Long names split mid-word on phones | At 320 and 375px, long names were squeezed beside the photo and broken mid-word ("Extraord / inarily", "Konstantinopoul / ou"). Nothing overflowed, so no test failed; it showed up in the screenshot review. A first fix (`ad7c9b8`) still split "Konstantinopoulou" at 375px; the new e2e test caught that | Fixed (`4f7c829`): on phones the name has its own full-width line below the photo, at 1.5rem; from 768px it sits beside the photo as before. Words break mid-word only when one alone is wider than the screen. Guarded by `edge-cases.spec.ts › at 320px…` and `› at 375px…`, which fail on the old CSS |
| Feed empty state and load errors not covered | These states were last checked with stubbed builds in Stage 1 | Unit tests added (`b7e047d`), rendering the app's real route tree with the layout (`a9ba107`). See B.15 and B.16 |
| Date and time inputs flagged as having no focus ring | The sweep flagged the step where a date or time input's calendar or clock icon has focus | **Not a defect.** A screenshot showed Chrome drawing its own ring on the icon, and the input's own ring shows on every date and time segment. The new e2e test (`fa1adb8`, `c02edee`) covers the segments, skips only that browser-drawn step, and requires reaching the Publish button |
| Duplicated constant and an export used only in its own file | Found by the unused-export scan | Removed (`2522120`). The route tree still writes `opportunities/new` as a relative path; the shared constant is the absolute one used in links |
| Review of this branch | The code-reviewer agent found claims that went beyond what had run: B.16 didn't render the layout, E.11 and D.5 had only been read in code, F.4 overstated what was measured | Each one now has a test or script that ran, or narrower wording |

## M. Known issues and limits

| # | Item | Result | Details |
|---|---|---|---|
| M.1 | Create clicked while a profile is still loading | **FAIL** (minor) | Reproduced by the Back-label script. The profile only reports its Back label once its data has loaded. During that 300–700 ms the form's Back link reads "Back to the feed" instead of "Back to {Name}’s profile". The link still works. Fix idea: report a label as soon as the profile name is known, or keep the previous context while it loads |
| M.2 | Other browsers and real devices | NOT TESTED | Everything ran in desktop Google Chrome, with phone sizes emulated by viewport. Safari, Firefox, Edge, and real iOS and Android phones haven't been tried. An earlier attempt to open the dev server from a phone on the local network timed out |
| M.3 | Screen readers by ear | NOT TESTED | Names, roles, live regions and focus are asserted in tests and by axe. Nobody has yet listened with VoiceOver or NVDA |
| M.4 | Animation smoothness on low-end phones | NOT TESTED | The CSS is written so that only `transform` and `opacity` animate (from reading it). Frame rate hasn't been measured on a device |
| M.5 | Windows forced colors | NOT TESTED | A rule keeps the chosen type card visible, but there was no Windows machine to check it |
| M.6 | Real network conditions | NOT TESTED | Latency (300–700 ms) and failures are simulated; there is no backend yet (Stage 2) |
| M.7 | Persistence | Changed by part 3 | Since `feature/demo-foundation` the demo is saved in the browser and survives a reload until "Reset demo data" (section O) |

## N. Open questions

| # | Question | Current behavior |
|---|---|---|
| N.1 | Should overnight events (for example 22:00–01:00) be allowed, with an earlier end time meaning the next day? | Was: the end time had to be after the start. **Owner, 2026-12-21: yes, an earlier end time means the next day; built in [section U](#u-overnight-gigs-owners-decision-2026-12-21).** |
| N.2 | Stage 2 sign-up: does "a password above 9 characters" mean at least 9 or at least 10? | Not built yet (Stage 2) |

## O. Part 3, branch 1: demo foundation ([stage-1 §14.2](stage-1.md#142-demo-foundation), [§14.11](stage-1.md#1411-branch-plan-and-acceptance-criteria))

Recorded on 2026-12-18 for branch `feature/demo-foundation`, on the same machine. Checks: lint and typecheck clean; `npm test` **293 / 293** in 30 files; `npm run build` PASS, including its demo-tools check; `npm run test:e2e` **107 / 107**, with a third build made with `VITE_DEMO_TOOLS=true`.

| # | Check | Result | How verified |
|---|---|---|---|
| O.1 | Switching user changes "me" everywhere, without a reload, and is saved | PASS | `e2e/demo.spec.ts › switching user changes "me" everywhere…` (own-profile badge, Profile tab link, a marker proving no reload, then a refresh); `persistence.test.ts › switching user changes "me" everywhere…` |
| O.2 | A like, a share and an opportunity response survive a refresh; Reset restores the seed and goes back to Lena | PASS | `e2e/demo.spec.ts › a like and an opportunity response survive a refresh…` and `› Reset goes back to Lena`; `persistence.test.ts › keeps likes, shares and opportunity responses across a reload` and `› Reset throws away every change…` |
| O.3 | A missing, unreadable, old-version or unknown-user snapshot re-seeds; a refused save keeps working in memory and is reported | PASS | `persistence.test.ts › re-seeds when the snapshot is unreadable…`, `› keeps working in memory, and reports it…` |
| O.4 | A save in progress during a reset doesn't reach the new data | PASS | `persistence.test.ts › writes during a reset` (2 tests) |
| O.5 | All mock dates are relative: seeding at two "now"s moves every date; events keep their local time; weekday-named events land on that weekday | PASS | `mocks.test.ts › relative mock dates` (4 tests), `› mock text that names a weekday` |
| O.6 | Time zones: UTC conversion, the New York daylight-saving change on 2027-03-14, another viewer zone, near midnight | PASS | `src/utils/time.test.ts` (14 tests); `opportunities.test.ts › stores the local date and times as UTC…`, `› checks "today" where it happens…`; `OpportunityCard.test.tsx › a viewer elsewhere sees their own time…` |
| O.7 | The form's time zone select: the viewer's zone first, the earliest date follows the zone | PASS | `OpportunityForm.test.tsx › asks for the time zone…` |
| O.8 | A normal production build has no demo tools | PASS | `scripts/check-no-demo-tools.mjs` at the end of `npm run build` (also confirmed to fail on a `VITE_DEMO_TOOLS=true` build); `e2e/demo.spec.ts › a normal production build has no demo tools` |
| O.9 | The Demo tools dialog: accessible, focus kept through the reset confirmation, announcements read out | PASS | `e2e/demo.spec.ts › the dialog is accessible…` (axe, focus in and back, Escape); `DemoTools.test.tsx` (2 tests); announcements asserted inside the dialog |
| O.10 | Phones: the Demo button sits above the tab bar | PASS | `e2e/demo.spec.ts › on phones the Demo button sits above the tab bar`, plus screenshots at 375px and 1280px |
| O.11 | Every existing test still passes, updated to the new fields | PASS | The full runs above |
| O.12 | Announcements heard with a real screen reader | NOT TESTED | Asserted in the DOM only, as M.3 |

## P. Part 3, branch 2: messaging and calls ([stage-1 §14.4](stage-1.md#144-messaging-and-calls-stage-1), [§14.11](stage-1.md#1411-branch-plan-and-acceptance-criteria))

Recorded on 2026-12-18 for branch `feature/messaging-calls-mock`, on the same machine. Checks: lint and typecheck clean; `npm test` **353 / 353** in 35 files; `npm run build` PASS, including its demo-tools check; `npm run test:e2e` **134 / 134**.

| # | Check | Result | How verified |
|---|---|---|---|
| P.1 | The Messaging scenario (§14.9): badge, unread rows and a request; Sending… → Sent → Read → "Kofi is typing…" → reply; a sample photo; Video call | PASS | `e2e/messaging.spec.ts › Messaging: inbox, a scripted reply, a photo, then a video call` (also refreshes and finds the message and photo); `messaging.test.ts › sending and the scripted reply` with fake timers |
| P.2 | The Calls scenario (§14.9): "Calling Kofi…", connects after 3 s, timer, Mute and Camera labels change, End adds "Video call · m:ss" with the real length; incoming Accept, then Decline adds "Declined" | PASS | `e2e/messaging.spec.ts › Messaging…` (compares the entry with the timer at End), `› Calls: an incoming call can be accepted, and then declined`; `calls.test.ts` (12 tests: the state machine, missed after 30 s, cancelled, refused, which calls count as unread, settled after a refresh) |
| P.3 | Unread counts agree between the tab, the inbox and the conversation | PASS | `e2e/messaging.spec.ts › unread counts › agree between the tab, the inbox and the conversation` (tab 6 → 4 after opening Sofia's; a missed call adds 1, with Playwright's clock); `messaging.test.ts › counts unread messages plus one per request…` |
| P.4 | Blocked people, and people whose settings don't allow it, can't be messaged or called, with the reason shown; conversations the other person started keep working | PASS | `e2e/messaging.spec.ts › privacy, requests and blocks` (7 tests: Nobody and Connections-only profiles, both sides of a request, a new request whose composer closes after one message, blocking both ways, a report, the privacy page); `messaging.test.ts › privacy settings and blocks` (9 tests) |
| P.5 | Message requests: the sender can send one message, then the composer closes with the reason; the recipient can Accept, Delete or Block | PASS | `e2e/messaging.spec.ts › a request…`, `› a new request to a non-connection…`; `messaging.test.ts › requests` (5 tests) |
| P.6 | Report a user: a reason is required, confirmation, and the offer to block | PASS | `e2e/messaging.spec.ts › a report is confirmed, and offers to block` (with axe on the dialog); `messaging.test.ts › stores a report…` |
| P.7 | A failed send shows "Not sent · Retry" (announced) and nothing is saved; a failed block, privacy change or call start rolls back with a message | PASS | `e2e/messaging.spec.ts › on the failing build` (3 tests) |
| P.7a | A write still in progress during a reset (block, report, privacy change) doesn't reach the new data | PASS | `messaging.test.ts › drops a block, a report or a privacy change that finishes after a reset`; `› doesn’t reply after a reset` |
| P.8 | The call panel keeps focus inside, labels every control and announces changes; the timer isn't announced every second | PASS | `CallPanel.test.tsx` (4 tests); the e2e scenarios check focus on Cancel and Accept; `e2e/messaging.spec.ts › the call panel fits and passes axe at every width` (320–1440px). Escape never closes it: the panel reopens if the browser closes it. Focus kept inside relies on the native modal `<dialog>` |
| P.9 | The composer: Enter sends, Shift+Enter adds a line, sample photo with a caption, simulated recording (Stop and send, Cancel), the reason when sending isn't allowed | PASS | `MessageComposer.test.tsx` (6 tests); `MessageBubble.test.tsx` (6 tests) |
| P.10 | A conversation you're not in is Not Found | PASS | `e2e/messaging.spec.ts › a conversation you’re not in is not found`; `messaging.test.ts › is not found for someone who isn’t in it` |
| P.11 | Profile additions: Message, Call (Voice/Video) and Block/Report on other profiles; Privacy settings on your own; a call from a profile opens the conversation first; "Message {name}" on an opportunity | PASS | `e2e/messaging.spec.ts › a call survives navigation, and a call from a profile opens the conversation`, `› the privacy page…`; `OpportunityCard.test.tsx` (2 new tests) |
| P.12 | Seed rules (§14.8): Lena has 7 conversations of 8–40 messages covering every listed case; Marisol has 3; connections and both "connections" and "nobody" settings | PASS | `mocks.test.ts › mock messaging` (5 tests, including at least 3 reply lines per user) |
| P.13 | axe and no horizontal scroll on the new screens at 320, 375, 768 and 1440px | PASS | `/messages`, `/messages/cv-kofi`, `/messages/cv-sam`, `/messages/cv-collective` (long name and long message), `/messages/nope` and `/settings/privacy` added to `e2e/accessibility.spec.ts` and `e2e/layout.spec.ts`; axe also with the call panel and the report dialog open |
| P.14 | Screens checked by eye | PASS | Screenshots at 375 and 1440px of the inbox, a conversation with photos and voice messages, a request, the photo picker, a video call, a profile and the privacy page. Found and fixed: the Demo button covered the composer on phones (now in the top bar), and the tab badge covered "Messages" from 768px |
| P.15 | Announcements heard with a real screen reader | NOT TESTED | Asserted in the DOM only, as M.3 |
| P.16 | A real photo file chosen from the device is scaled to 1280px and saved | NOT TESTED | `scalePhoto` uses canvas, which jsdom lacks, and the e2e tests use the sample photos. Needs a manual check |

**Review:** the code-reviewer agent's 5 must-fix and 15 should-fix findings were fixed on this branch; see the PR.

**Also fixed on this branch:** `e2e/profile.spec.ts` expected "Joined January 2025" while the seed is relative to today, so it started failing on 2026-12-18. The test now fixes the page clock.

## Q. Part 3, branch 3: the Opportunities hub ([stage-1 §14.5](stage-1.md#145-opportunities-hub-and-organizer-side-stage-1), [§14.11](stage-1.md#1411-branch-plan-and-acceptance-criteria))

Recorded on 2026-12-18 for branch `feature/opportunities-hub`, on the same machine. Checks: lint and typecheck clean; `npm test` **396 / 396** in 36 files; `npm run build` PASS, including its demo-tools check; `npm run test:e2e` **161 / 161** (and `e2e/hub.spec.ts` 4 times in a row).

| # | Check | Result | How verified |
|---|---|---|---|
| Q.1 | Scenario step 1: the Opportunities tab, Type: Event, the showcase, RSVP, "Going" | PASS | `e2e/hub.spec.ts › step 1…` (the phone's Filters dialog, the URL, the chip, focus on "Not going", Back returns to the filtered hub) |
| Q.2 | Scenario step 2: save a workshop; it stays saved | PASS | `e2e/hub.spec.ts › step 2…`; `OpportunityCard.test.tsx › Save toggles…` |
| Q.3 | Scenario step 5: as Marisol, Manage, "Cancel event" with a reason; the dialog says "2 people will be notified"; Lena sees the notice | PASS | `e2e/hub.spec.ts › step 5…` (with axe on the dialog); `opportunities.test.ts › counts the people a change notifies…` |
| Q.4 | Scenario step 7, the hub part: Unregister | PASS | `e2e/hub.spec.ts › step 7 (the hub part)…` (survives a refresh). The My Calendar part needs branch 4 |
| Q.5 | Scenario steps 3, 4 and 6 | NOT TESTED | They need the calendars (branch 4) |
| Q.6 | Every status from product §13.3 looks and behaves as specified: open, full, waitlist, postponed (with and without a date), cancelled, date passed; my pending, confirmed, waitlisted, declined | PASS | `OpportunityCard.test.tsx › shows each status…`, `› an online collaboration…`; `opportunity.test.ts` (wording); `opportunities.test.ts` (43 tests, including `nextOpportunityState`: rules, promotion, idempotence, the organizer actions) |
| Q.7 | Filters survive Back, Forward and refresh; a search and sort are in the URL; nothing found offers to clear | PASS | `e2e/hub.spec.ts › filters in the URL` (3 tests); `opportunityQuery.test.ts`; `OpportunityFilters.test.tsx` (4 tests) |
| Q.8 | Organizer-only routes refuse other users | PASS | `e2e/hub.spec.ts › organizer-only routes` (Manage and Edit as Lena; no Manage or Edit links on others' opportunities); `opportunities.test.ts › refuses organizer actions to anyone else` |
| Q.9 | The organizer approves, waitlists and declines; Approve fills a spot; a full one refuses more | PASS | `e2e/hub.spec.ts › the organizer approves…` (survives a refresh, axe); `opportunities.test.ts › lists participants oldest first, and approves…` |
| Q.10 | Editing the date of an event with people asks first and saves as a postponement | PASS | `e2e/hub.spec.ts › editing the date…`; `opportunities.test.ts › records a new date as a postponement…` |
| Q.11 | Rollback on the failing build: RSVP, unregister, save and apply roll back with a message | PASS | `e2e/hub.spec.ts › when saving fails`, `e2e/opportunities.spec.ts › an application rolls back…`. The Manage page's rollback is in its code (as the card's) but not run on the failing build, which has no demo tools to become the organizer |
| Q.12 | The form: the event type (kind, capacity or no limit, waitlist, price), online or in person, a deadline | PASS | `OpportunityForm.test.tsx` (3 new tests); `opportunityValidation.test.ts` |
| Q.13 | Seed rules (§14.8): at least 20 opportunities covering every type, event kind and status; Lena's and Marisol's participations | PASS | `mocks.test.ts › mock opportunities` |
| Q.14 | axe and no horizontal scroll on the new screens at 320, 375, 768 and 1440px | PASS | `/opportunities`, `/opportunities?type=event`, `/opportunities/o14`, `/o15`, `/o19`, `/o20`, `/opportunities/o18/manage` and `/edit` added to `e2e/accessibility.spec.ts` and `e2e/layout.spec.ts`; the Manage page as the organizer in `e2e/hub.spec.ts` |
| Q.15 | Screens checked by eye | PASS | Screenshots at 320, 375, 768 and 1440px of the hub, the Filters dialog, a cancelled and a postponed opportunity, Manage, the cancel and postpone dialogs and Edit. Found and fixed: the top bar was 15px too wide at 768px with the fifth link (the button reads "Create" there), the hub was 13px too wide at 320px, the format radios sat at the bottom of their cell, and a cancelled RSVP still offered "Not going" |
| Q.16 | Announcements heard with a real screen reader | NOT TESTED | Asserted in the DOM only, as M.3 |

**Review:** the code-reviewer agent's 2 must-fix findings were fixed on this branch: Waitlist on a confirmed registration was undone by the automatic promotion (now tested), and a `max-width` media query in the nav bar (now mobile-first: compact from 768px, roomy from 1024px). So were its 9 should-fix findings and 6 of its 8 nice-to-haves; see the PR.

## R. Part 3, branch 4: calendars ([stage-1 §14.6](stage-1.md#146-calendars-stage-1), [§14.11](stage-1.md#1411-branch-plan-and-acceptance-criteria))

Recorded on 2026-12-18 for branch `feature/calendars`, on the same machine. Checks: lint and typecheck clean; `npm test` **427 / 427** in 39 files; `npm run build` PASS, including its demo-tools check; `npm run test:e2e` **170 / 170**, and `e2e/calendar.spec.ts` 3 times in a row (30 / 30, with the Remove test added after the full run).

| # | Check | Result | How verified |
|---|---|---|---|
| R.1 | The whole Opportunities and calendars scenario, steps 1–9, including both downloads, the refresh and Reset demo data | PASS | `e2e/calendar.spec.ts › steps 1–9…`. It reads both downloaded files: the names, UIDs, "Cancelled:" summary and STATUS, the open mic gone after Unregister, and a single file holding the workshop and its deadline. Closes Q.5 (steps 3, 4 and 6) and the My Calendar part of Q.4 |
| R.2 | Month, week and agenda by keyboard; agenda is the default below 768px, month from 768px | PASS | `e2e/calendar.spec.ts › the calendar by keyboard` (2 tests: arrows, Page Down and Up keep focus across months, Tab reaches a day's item, Enter opens it; the view buttons and Next week by keyboard; view and date survive a refresh); `Calendar.test.tsx` (arrows, Home, End, Page Up and Down, one tab stop) |
| R.3 | Cancelled items are crossed out with the cancellation in their name; cancelled and postponed items show their notices | PASS | `Calendar.test.tsx › a cancelled item…`, `› labels and chips…`; `e2e/calendar.spec.ts › My Calendar: Upcoming and Past…` ("Moved from", "Cancelled by the organizer"), `› the general calendar: a postponed "to be announced" item…` (listed last, with its notice). Month cells show the crossed-out name, not the notice (stage-1.md branch 4 notes) |
| R.4 | My Calendar: labels, label filters, Upcoming and Past, the empty states, Remove from My Calendar | PASS | `calendar.test.ts` (labels, the deadline rule, label filters, withdraw, remove, cancel); `Calendar.test.tsx › Upcoming and Past…`, `› Upcoming or Past with nothing in it…`; `e2e/calendar.spec.ts › Remove from My Calendar…` (focus moves to the day, survives a refresh) |
| R.5 | The `.ics` files: UID, SEQUENCE (grows with edits and with my response), STATUS, TZID with a VTIMEZONE per zone, 22:00 New York stays 22:00 whatever the machine's zone, "Not selected" left out, UTC for zones with no definition | PASS | `calendar.test.ts › exportIcs` (7 tests). An export from the running app (12 events, 4 zones) was also checked against RFC 5545 basics: CRLF only, lines folded at 75 octets, every event with UID, DTSTAMP and DTSTART, every TZID defined |
| R.6 | The `.ics` files import into a calendar app | NOT TESTED | Needs a person with a calendar app (§14.11 asks for it once, by hand). To do: on `/me/calendar` press **Export my calendar**, open `melodyhub-my-calendar.ics` in Apple Calendar or import it into Google Calendar, and check that the showcase is at 10:00 PM New York time and that cancelled items show as cancelled. Then re-import: items should update, not duplicate |
| R.7 | axe and no horizontal scroll on the new screens at 320, 375, 768 and 1440px | PASS | `e2e/calendar.spec.ts › no sideways scroll, and no axe violations…` (4 tests: `/opportunities/calendar` month or agenda, `?view=week`, `/me/calendar`). Found and fixed: My Calendar's headings skipped from h1 to h3, and its region name was used twice |
| R.8 | Screens checked by eye | PASS | Screenshots at 375 and 1280px of the general calendar (month, week, agenda) and My Calendar. Found and fixed: month items overflowed their cells, and the filters pushed the grid below the fold (they now open from "Filters" at every width) |
| R.9 | `.ics` export in the browser, not only in Node | PASS | Found by the e2e scenario: `@touch4it/ical-timezones` reads its files with `node:fs`, so the export failed in the browser while the unit tests passed. The zone files are now bundled (`icsZones.ts`), and the writer loads only on export (26 KB gzipped) |
| R.10 | Bundle size | Noted | The main chunk grows from 552 KB (170 KB gzipped) on main to 617 KB (188 KB gzipped): the calendar screens and date-fns. Vite's over-500 KB warning was already there on main |
| R.11 | Announcements heard with a real screen reader | NOT TESTED | Asserted in the DOM only, as M.3 |

**Review:** the code-reviewer agent's must-fix finding was fixed on this branch: Upcoming or Past with nothing in it showed a blank area, because the empty state counted every item, not the ones listed (now tested). So were its 6 should-fix findings (no empty message while the next period loads; focus after Remove; SEQUENCE now follows my response; "Not selected" left out of the export; the spec note on the grid's weeks; 24px targets in the month grid) and 3 of its 5 nice-to-haves (no `aria-selected` on the days; "+N more" focus retried until the day is listed; Add to calendar for undated opportunities with a deadline). Left: "today" isn't refreshed on a tab left open past midnight, and a postponement to "to be announced" isn't exported, so a copy imported earlier keeps the old date.

## S. The Calendar tab and status colours (owner's request, 2026-12-18)

Recorded on 2026-12-18 for branch `feature/calendar-tab-status-colors`, on the same machine. Checks: lint and typecheck clean; `npm test` **437 / 437**; `npm run build` PASS, including its demo-tools check; `npm run test:e2e` **171 / 171**.

| # | Check | Result | How verified |
|---|---|---|---|
| S.1 | A Calendar tab in the main navigation; on the calendar it's the current tab, not Opportunities | PASS | `NavBar.test.tsx` (2 new tests); `e2e/calendar.spec.ts › steps 1–9…` opens the calendar from the tab; `e2e/opportunities.spec.ts › mobile: a tab after Feed…` (the tab order at 375 and 1440px) |
| S.2 | Six tabs fit on phones; "Explore" shows for Opportunities, and the name contains the visible word | PASS | No label overflows its tab at 320, 375, 768 or 1440px (measured); screenshot at 320px; `e2e/opportunities.spec.ts` finds "Explore Opportunities" at 375px and "Opportunities" at 1440px. The owner chose "Explore" over merging tabs, moving Create or icons only |
| S.3 | Items coloured by status, with type-specific words (Sold out, Replacement found, Filled), past items grey, and a legend | PASS | `Calendar.test.tsx › colours each item by status…`; `calendarItems.test.ts` (6 tests: each type's words, past by the viewer's day, an overnight show, a deadline earlier today, cancelled and postponed when past, "to be announced"); screenshot at 1440px |
| S.4 | The colours meet contrast and aren't the only signal | PASS | Every `--status-*` colour is at least 4.5:1 as chip text on its 12% tint (computed; grey darkened to #626262 to pass). The status is in words in the week and agenda views, as a distinct shape in month cells from 768px (matching the legend), and in every link's name; on phones the month cells show only coloured icons, and the agenda (the default) shows the words. axe passes on both calendar screens at 320, 375, 768 and 1440px |

**Review:** the code-reviewer agent's must-fix was fixed: "Explore" was hidden from assistive tech, so voice control's "click Explore" did nothing (now named "Explore Opportunities" on phones). So were its 4 should-fixes (a status shape in month cells from 768px, as words didn't fit; stale docs; unit tests for `itemStatus`; a deadline earlier today now reads "Closed") and 3 of its 5 nice-to-haves (an overnight show stays coloured until it ends; a trailing slash on the calendar's URL no longer marks two tabs; a radius token). Left: a cancelled item's name says "Cancelled" twice in the week and agenda (prefix and chip), and the legend's words ("Sold out or filled", "Past") summarise the chips' rather than repeat them.

## T. Writing comments: add, edit, delete (owner's request, 2026-12-18)

Recorded on 2026-12-21 for branch `feature/comments`, on the same machine. Checks: lint and typecheck clean; `npm test` **453 / 453**; `npm run build` PASS, including its demo-tools check; `npm run test:e2e` **176 / 178** on the full run, under a load average of about 250: the 2 failures (the feed's loading skeleton and the call panel's Cancel, neither touching comments) then passed 4 / 4 each, and `e2e/comments.spec.ts` passed 3 / 3 repeats.

| # | Check | Result | How verified |
|---|---|---|---|
| T.1 | Write a comment under any post, on the post page and from feed and profile cards; it's saved and survives a reload; the card's count goes up at once | PASS | `comments.test.ts › adds…`; `PostComments.test.tsx › posts a comment…`; `e2e/comments.spec.ts › post, edit and delete…` (post page, with reloads) and `› from the feed…` (typing and Ctrl/Cmd+Enter don't open the post; the count follows before and after a reload) |
| T.2 | Edit your own comment in place; it shows "(edited)"; the same text doesn't mark it | PASS | `comments.test.ts › edits only my own…`; `PostComments.test.tsx › edits in place…` (focus in, Escape, focus back to Edit); e2e as above |
| T.3 | Delete asks first; you delete your own, and a post's author deletes others' but can't edit them | PASS | `comments.test.ts › deletes…` (u3 deletes c5 on their post; others refused); `PostComments.test.tsx` (buttons by permission; Cancel keeps it; focus to the field); `e2e/comments.spec.ts › on my post I can delete others'…` |
| T.4 | 1 to 1,000 characters, trimmed; failures keep the text and say why | PASS | `comments.test.ts › refuses…`; `PostComments.test.tsx › won't post an empty comment…` and `› a failed delete says why…`; `e2e/comments.spec.ts › on the failing build…` |
| T.5 | No lost or ghost changes when writes overlap | PASS | A post and a delete saving at once leave the right count (`PostComments.test.tsx`, changes not totals); Cancel is inert while an edit saves; an edit landing after its comment was deleted fails and changes nothing (`comments.test.ts`) |
| T.6 | Accessible and fits | PASS | Each card's field and Post button are named for the post ("Write a comment on Kofi Mensah's post"), starting with the visible words; Edit and Delete name the comment; changes are announced, repeats too; errors sit in an always-present alert. No sideways scroll and no axe violations on the post page at 320, 768 and 1440px, or with the delete dialog open; screenshots at 375px |

**Review:** the code-reviewer agent's 4 must-fixes were fixed (the count from a stale closure when a post and a delete overlapped; Cancel working while an edit saved; an edit "succeeding" on a comment deleted meanwhile; `stage-1-improvements.md` still calling comments out of scope). So were its 5 should-fixes (a failed delete now says why; repeated announcements are read again; the stage-1 component tables, feed row and README; an always-present error alert) and 3 of its 5 nice-to-haves (distinct field names per card; the new comment built before it's stored; the feed e2e check scoped to the same post). Left: one hidden status region per card instead of one per screen (empty until used), and an open editor surviving a demo user switch (screens remount on a switch, so it can't happen today).

## U. Overnight gigs (owner's decision, 2026-12-21)

Recorded on 2026-12-21 for branch `feature/overnight-gigs`, on the same machine. Checks: lint and typecheck clean; `npm test` **457 / 457**; `npm run build` PASS, including its demo-tools check; `npm run test:e2e` **178 / 178**.

| # | Check | Result | How verified |
|---|---|---|---|
| U.1 | An end time earlier than the start is the next day; the same time is refused | PASS | `opportunityValidation.test.ts` (rule, `endsNextDay`); `opportunities.test.ts › an end time earlier than the start ends the next day…` (22:00–01:30 saved as 3.5 hours) |
| U.2 | Saved in the event's zone across clock changes | PASS | Same test: New York's spring-forward night, 10 PM–3 AM is four hours. An end that falls before the start once the clocks change (02:30 doesn't exist) is refused with a reason |
| U.3 | The form says "Ends the next day" under End time, announced and tied to the field; the time boxes stay level | PASS | `OpportunityForm.test.tsx › an end time earlier than the start…`; screenshots at 320 and 1440px; `e2e/opportunities.spec.ts › Jam session: publish…` (22:00–01:00) |
| U.4 | Shown clearly, never backwards: "10:00 PM–1:00 AM", "11:00 PM–10:00 PM" | PASS | `time.test.ts` (overnight ranges always show both periods); the opportunity page in e2e; `calendarItems.test.ts` and `Calendar.test.tsx` (the calendar shows an end the next morning) |
| U.5 | Editing keeps it; postponing keeps its length; the demo data uses the same rule | PASS | `opportunityToDraft` round trip (22:00–01:30); the postpone flow already kept the length; the seed's late-night showcase is now 10 PM–1 AM |

**Review:** the code-reviewer agent's must-fix was fixed: an overnight range whose ends were in the same half of the day read backwards ("11:00–10:00 PM"). So were 4 of its 5 should-fixes (instants compared after conversion; the seed scheduler uses the same rule; this section and I.10; a form test for the note) and 1 nice-to-have (the note is announced). Left for the owner: whether overnight end times should be limited (see the PR), and the calendar placing an overnight gig on its start day only, as calendar apps do.
