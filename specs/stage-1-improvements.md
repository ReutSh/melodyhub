# MelodyHub: Stage 1 improvements and Musician Opportunities

A follow-up pass on Stage 1. It builds on [`stage-1.md`](stage-1.md), which stays the base spec: everything there still applies unless this file changes it. Where the two differ, this file wins. The verification record for all of Stage 1, including this pass, is [`stage-1-checks.md`](stage-1-checks.md) (written in the last branch).

Still frontend-only. "Saving" means the in-memory mock store in `src/services/`: changes last until the page reloads. Stage 2 replaces the store with API calls behind the same service functions.

> **Changed by [stage-1 §14.2](stage-1.md#142-demo-foundation):** the store is now also saved in the browser (`localStorage`), so changes survive a reload until "Reset demo data".

## 1. Scope

1. Mock data edge cases (§3).
2. Fallback avatars and covers (§4).
3. Context-aware "Back" link (§5).
4. Micro-animations and interaction feedback (§6).
5. Optimistic UI for likes, shares and opportunity responses (§7).
6. **Musician Opportunities**, a new post type for gigs, collaborations, jam sessions and replacements (§8).
7. Automated tests in the repo (§9).
8. `specs/stage-1-checks.md`, the Stage 1 verification record (§10).

## 2. Decisions

| Topic | Decision | Why |
|---|---|---|
| "Side navigation menu" | The app has no sidebar. Its navigation is the `NavBar`: a top bar from 768px, and a bottom tab bar below that. "Create an Opportunity" goes in both: a highlighted button in the top bar, and a middle **Create** tab in the tab bar (accessible name "Create an Opportunity") | Reuse the existing responsive navigation instead of adding a second one |
| Persistence | In-memory store inside `src/services/`. Likes, shares, interest and new opportunities last until reload | No backend in Stage 1. The UI doesn't know the difference |
| Comments | "Comment interaction feedback" means hover and press feedback on comment links and counts. Writing comments stayed out of scope in this pass ([stage-1 §13](stage-1.md#13-out-of-scope-stage-1)); it was added later, at the owner's request on 2026-12-18 (stage-1.md, "Writing comments") | Keeps this pass focused |
| Share | Share becomes a toggle (§7) for posts where `canShare` is true. Captions stay in Stage 2 | A real, reversible action for the optimistic pattern |
| Collaboration dates | Date and time are **optional** for collaborations and required for the other three types | A collaboration rarely has a single event date |
| Opportunity vs Event | Opportunity (this file) is a *request for musicians*. The Stage 3 **Event** entity is a *public happening with RSVPs*. A gig opportunity may later link to an Event | They overlap on gigs and jams but answer different questions |
| Profile | Profiles keep showing posts only. Listing a user's opportunities on their profile is a Stage 2 item | Keeps the profile page unchanged |
| Tests | Vitest + Testing Library (unit and component) and Playwright (browser), as dev dependencies | Requested in the brief. Replaces the out-of-repo checks used so far |

## 3. Mock data edge cases

Add to the mocks (all counts stay consistent, as in stage-1 §6):

- **Very long names**: a user named "Maximiliana Konstantinopoulou-Vanderbilt" and a band account "The Extraordinarily Long-Winded Midnight Brass & Strings Collective".
- **Long text**: at least one post of 800+ characters with paragraphs, and one with a long unbroken URL.
- **No profile picture**: at least 2 users without `avatarUrl`, including one of the long-named ones.
- **Completely empty profile**: one user with only `id`, `name`, `handle`, `allowSharing`, `createdAt`, `instruments: []` and `genres: []`. No avatar, cover, bio or location, and no posts.
- **Missing optional info**: users without `location`, without `coverUrl` and without `bio`, and users with empty `instruments` or `genres`.
- **No comments**: already covered (p6, p9 and p13).
- **Many comments**: one post with 30+ comments.
- **Long titles and descriptions**: long media titles, plus long opportunity titles and descriptions (§8).

**Type changes**: `User.avatarUrl`, `User.coverUrl` and `User.bio` become optional.

**Layout rules**:

- Long names and handles wrap on profile headers. In one-line spots (card header, comment, NavBar) they truncate with an ellipsis, and the full text stays in the link's accessible name and `title`.
- Long words and URLs break (`overflow-wrap: anywhere`).
- Empty parts are left out, not rendered empty: no bio paragraph without a bio, no facts list without facts, and no Instruments or Genres group when the list is empty.
- An empty profile shows the header and the "No media yet" and "No posts yet" empty states.
- Nothing scrolls horizontally at 320, 375, 768 or 1440px.

## 4. Fallback avatars and covers

**`Avatar` props** (replacing stage-1 §8's row):

| Prop | Type | Notes |
|---|---|---|
| `name` | `string` | Used for initials and the default label |
| `src` | `string?` | When missing, or if the image fails to load, initials are shown |
| `size` | `'sm' \| 'md' \| 'lg'` | 32, 44 and 112px, as today |
| `decorative` | `boolean?` | `true` when the name is shown right next to the avatar. It's then hidden from assistive tech, and if it's a link, it's out of the Tab order (today's `alt=""` behavior) |
| `label` | `string?` | Accessible label when not decorative. Defaults to `name`. The profile header uses "{name}’s profile photo" |
| `to` | `string?` | Makes it a link, as today |

**Initials**, from `getInitials(name)` in `src/utils/avatar.ts` (pure, unit-tested):

- Several words: the first letter of the first and last words ("Lena Park" → "LP", "The Velvet Static" → "TS").
- One word: its first letter ("Björk" → "B").
- An empty or whitespace-only name gives `''`, and the avatar shows a generic person icon instead.
- Letters are taken by grapheme (`Intl.Segmenter`), so accents and emoji aren't split, and upper-cased.

**Look**: initials in `--color-on-brand` (ivory) on one of four on-brand backgrounds. They're new tokens: `--avatar-bg-1` (smoky green `#46614f`), `--avatar-bg-2` (deep gold `#7d5f28`), `--avatar-bg-3` (brick `#a33a2f`) and `--avatar-bg-4` (slate green `#3e5560`). The background is picked by a stable hash of the name (`getAvatarColorIndex(name)`), so a user always gets the same color. Every pair is at least 4.5:1, which is checked in a unit test.

A missing **cover** shows a soft green-and-gold gradient at the same size.

## 5. Context-aware "Back" link

**Where the label comes from**:

- Each route screen wraps its content in `<BackLabelProvider label="…">`. The labels are "the feed", "{Name}’s profile" and "this post".
- The hook `useFromState()` (in `src/hooks/`) returns `{ from: { pathname, search, label } }` for the current page.
- Components that link to a post or an opportunity call the hook and pass the result as router `state`. That's the card's stretched link, the comment-count link, "View all N comments", Gallery tiles and the NavBar's Create link. So components never hardcode a destination or a label.

**The Back link** (`BackLink` component, used by the Post and Opportunity pages):

- **`location.state.from` is present**:
  - It reads "Back to {label}", and its `href` is `from.pathname + from.search`.
  - A plain left click goes back in history (`navigate(-1)`), so the previous page's scroll position is kept and Back/Forward stay consistent.
  - Modified clicks (Ctrl, Cmd, Shift, Alt, middle click) keep the normal `href` behavior, so they can still open a new tab.
- **`from` is absent** (direct link or a new tab): it reads "Back to the feed" and links to `/feed`.

Router state lives in `history.state`, so a refresh keeps the context.

**Implementation notes**:
- **No previous entry:** on the first entry of a session (`location.key === 'default'`), a click follows the `href` instead of going back, because there's nothing in the app to go back to.
- **Malformed state:** router state from history is validated (`readFrom` in `src/utils/navigation.ts`). Anything malformed, or a non-app path, counts as "no context".
- **Scroll position:** screens load their data again on Back/Forward, so React Router's `<ScrollRestoration>` alone restores too early, while the page is still a short skeleton. `useScrollRestoreWhenReady(ready)` records positions while a loaded screen is scrolled, keeps them in `sessionStorage` (so they survive a refresh), and restores them once the screen's data has loaded.

**After publishing an opportunity**, the form navigates to the new opportunity with `replace: true`, passing the form's own `from` (if it had one). Because the form's history entry is replaced, going back lands on the page the user came from, which matches the label. If the form was opened directly, there's no `from`, so the link falls back to "Back to the feed".

## 6. Micro-animations and feedback

Subtle and short (120–300ms), using `transform` and `opacity` only so they stay smooth on phones:

- **Like**: the heart pops (scale 1 → 1.25 → 1) and fills when liked. The count changes with a quick vertical slide.
- **Share**: the share icon turns into a check with a short pop (§7).
- **Opportunity CTA**: the type's CTA text switches to its active text (§8.1 table), with the same pop, and the interested count updates.
- **Comments**: the comment count and "View all" links get hover and press states.
- **Buttons and cards**: a press state (`scale(0.97)`), a hover lift on compact cards (border color plus a slightly deeper shadow), and smooth color transitions.
- **Form**: the type-specific fields fade and slide in when the opportunity type changes. A successful publish shows a "Published" confirmation (§8.5).
- **Reduced motion**: the global `prefers-reduced-motion: reduce` rule already stops all animation and transition. State changes stay visible (filled heart, check icon, text).

## 7. Optimistic UI

**Service functions** (async, same latency as reads, return the server's truth):

| Function | Returns |
|---|---|
| `setPostLiked(postId, liked)` | `Promise<{ liked: boolean; count: number }>` |
| `setPostShared(postId, shared)` | `Promise<{ shared: boolean; count: number }>`. Sharing rejects if `canShare` is false (the server enforces the rule too). Removing your own share is always allowed |
| `setOpportunityInterest(opportunityId, interested)` | `Promise<{ interested: boolean; count: number }>` |

`PostWithDetails` gains `likedByCurrentUser` and `sharedByCurrentUser`. Opportunity views gain `interestedByCurrentUser` and `interestedCount`.

The store lives in `src/services/store.ts` (a copy of the like and share mocks). Write functions call `simulateWrite()` from `src/services/delay.ts`: the same latency, plus failure simulation. `VITE_SIMULATE_FAILURE_RATE` (0–1, default 0, declared in `src/vite-env.d.ts`) makes that share of writes reject, for trying rollback by hand. For example, `VITE_SIMULATE_FAILURE_RATE=0.5 npm run dev`. Reads never fail on purpose. Unit tests mock the services instead. Browser tests also serve a second build with the rate set to 1, to check rollback.

**Hook**: `useOptimisticToggle({ active, count, commit })` in `src/hooks/`. It runs **inside the button component**, so it works per item in lists:

- On toggle it updates `active` and `count` **immediately**, then calls `commit(nextActive)`.
- On success it adopts the server's `{ active, count }`, so counts never drift.
- On failure it **rolls back** to the last confirmed values and returns an `error` that the button shows briefly. The message is announced with `role="status"`:
  - "Couldn’t save your like. Try again."
  - "Couldn’t share this post. Try again."
  - "Couldn’t save your response. Try again."
- **Last intent wins**: while a request is in flight, more taps only change the shown state. When the request settles, the hook sends one more request only if the latest intent differs from what the server confirmed. So there are no duplicate updates and no flicker.
- If the `active` and `count` props change while nothing is pending (for example after a refetch), the hook adopts them.

**Component props** (presentation components still never import services; the route screen passes the service function down):

| Component | New or changed props |
|---|---|
| `LikeButton` | `liked: boolean`, `count: number`, `onChange: (liked: boolean) => Promise<{ liked: boolean; count: number }>` |
| `ShareButton` | `shared: boolean`, `count: number`, `canShare: boolean`, `onChange: (shared: boolean) => Promise<{ shared: boolean; count: number }>` |
| `PostCard` | `onLikeChange(postId, liked)` and `onShareChange(postId, shared)`, passed to its buttons |
| `OpportunityCard` | `onInterestChange(opportunityId, interested)` |

**Share button**:

- **`canShare` true**: a toggle button with `aria-pressed`, showing an icon and the count. Its accessible name is "Share, N shares". When pressed, the icon becomes a check, and a polite live region says "Shared" or "Share removed". The Stage 1 "Sharing comes in Stage 2" note goes away.
- **`canShare` false**: unchanged from stage-1 §8 (`aria-disabled`, lock icon, the "The author has disabled sharing" tooltip).

## 8. Musician Opportunities

### 8.1 Types (`src/types/opportunity.ts`)

```ts
export type OpportunityType = 'gig' | 'collaboration' | 'jam' | 'replacement';
export type Currency = 'USD' | 'EUR' | 'GBP' | 'ILS' | 'CAD' | 'AUD';
export type PaymentBasis = 'per-musician' | 'per-performance' | 'hourly' | 'daily' | 'flat-fee';

export interface PaidCompensation { paid: true; amount: number; currency: Currency; basis: PaymentBasis; }
export interface UnpaidCompensation { paid: false; }
export type Compensation = PaidCompensation | UnpaidCompensation;

export type ContactMethod =
  | { method: 'message' }                    // "Message me on MelodyHub"
  | { method: 'email'; value: string }
  | { method: 'phone'; value: string };

interface OpportunityBase {
  id: string;
  authorId: string;
  title: string;                 // 5–100 characters
  description: string;           // 20–2000 characters
  eventDate?: string;            // local calendar date, 'YYYY-MM-DD'
  startTime?: string;            // 'HH:mm', 24-hour
  endTime?: string;              // 'HH:mm', optional; earlier than startTime means the next day (overnight)
  location: string;              // venue and city, or "Remote"
  musiciansNeeded: number;       // whole number, 1–50
  roles: string[];               // instruments or roles; minimum depends on type (below)
  contact: ContactMethod;
  createdAt: string;             // ISO-8601
}

export interface GigOpportunity extends OpportunityBase {
  type: 'gig'; eventDate: string; startTime: string; compensation: Compensation;   // roles: at least 1
}
export interface CollaborationOpportunity extends OpportunityBase {
  type: 'collaboration'; genres: string[]; compensation: Compensation;          // roles, genres: at least 1
}
export interface JamOpportunity extends OpportunityBase {
  type: 'jam'; eventDate: string; startTime: string; genres: string[];           // roles may be [] = all welcome
  participationFee?: { amount: number; currency: Currency };                     // cost to join, if any
  compensation: UnpaidCompensation;                                              // set by the form, not asked
}
export interface ReplacementOpportunity extends OpportunityBase {
  type: 'replacement'; eventDate: string; startTime: string;
  replacedRole: string;          // instrument or role being replaced; roles = [replacedRole]
  originalGigDetails: string;    // set list, dress code, rehearsal, etc. (10–1000 characters)
  compensation: PaidCompensation; // mandatory: the type system forbids unpaid
}

export type Opportunity = GigOpportunity | CollaborationOpportunity | JamOpportunity | ReplacementOpportunity;

/** Omit that keeps the union: applies Omit to each member separately. */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
/** What createOpportunity accepts: everything except server-assigned fields. */
export type OpportunityInput = DistributiveOmit<Opportunity, 'id' | 'authorId' | 'createdAt'>;

/** View model returned by services. */
export type OpportunityWithDetails = Opportunity & {
  author: User; interestedCount: number; interestedByCurrentUser: boolean;
};
```

**Role and genre minimums per type** (these are also validation rules):

| Type | Roles | Genres |
|---|---|---|
| Gig | at least 1 | — |
| Collaboration | at least 1 | at least 1 |
| Jam | none needed. An empty list means "All instruments welcome" | at least 1 |
| Replacement | none entered: the form and the service set `roles` to `[replacedRole]` | — |

A collaboration may have a `startTime` only if it also has an `eventDate`.

**Per-type wording** lives in one config object, `OPPORTUNITY_TYPE_CONFIG`, in `src/utils/opportunity.ts`, together with the runtime list `OPPORTUNITY_TYPES`. Every screen and card uses the same words:

| Type | Badge | One-line description (create form) | CTA | Active CTA |
|---|---|---|---|---|
| `gig` | Gig | Hire musicians for a show or event | I’m interested | Interested |
| `collaboration` | Collaboration | Find people to make music with | Apply | Applied |
| `jam` | Jam session | Invite players to jam | Join the jam | You’re in |
| `replacement` | Replacement | Find a sub for a booked gig | Apply to sub | Applied |

Formatting helpers in the same file:

- `formatCompensation`: for example "Paid · $250 per musician" or "Unpaid".
- `formatParticipationFee`: "Free to join" or "Fee · €10".
- `formatEventWhen`: for example "Sat, Jan 9 · 8:00–11:00 PM", or "Flexible dates".

### 8.2 Mock data, services and feed

- **`src/mocks/opportunities.ts`**: at least 8 opportunities, **at least 2 of each type**. They include a paid and an unpaid gig, a remote collaboration, a jam with a participation fee, a replacement with long original-gig details, and one with a long title and description. Event dates fall in Jan–Mar 2027, so they stay in the future for a while. Plus **`opportunityInterests.ts`** (who is interested in what).
- **`src/services/opportunities.ts`**:

| Function | Returns |
|---|---|
| `getOpportunities()` | `Promise<OpportunityWithDetails[]>`, newest first |
| `getOpportunityById(id)` | `Promise<OpportunityWithDetails \| null>` |
| `createOpportunity(input: OpportunityInput)` | `Promise<OpportunityWithDetails>`. Runs `validateOpportunityInput`. If invalid, it rejects with `OpportunityValidationError` (an `Error` with `fieldErrors`). The author is the current user |
| `setOpportunityInterest(id, interested)` | See §7 |

- **Feed**: `getFeed()` moves from `posts.ts` to a new `src/services/feed.ts`. It returns `FeedItem[]`, merged newest first, where `FeedItem = { kind: 'post'; post: PostWithDetails } | { kind: 'opportunity'; opportunity: OpportunityWithDetails }`. A newly created opportunity appears at the top. Knock-on changes:
  - **`FeedPage`** renders items with a `switch` on `kind` (with a `never` check), using keys `post-{id}` and `opportunity-{id}`.
  - **The list** is labelled "Posts and opportunities, newest first".
  - **The empty state** reads "Nothing here yet".
  - **The loading skeleton** stays the post skeleton.
  - **Existing tests and stage-1 §7** are updated to the new signature.
- **Past opportunities** (event date before today) stay in the feed with a "Date passed" badge. Their CTA is replaced by the text "This date has passed".

### 8.3 Routes

| Route | Screen |
|---|---|
| `/opportunities/new` | **Create an Opportunity** |
| `/opportunities/:opportunityId` | **Opportunity**: the full opportunity, with the context-aware Back link (§5) |

Unknown IDs show Not Found inside the layout, like posts. Titles: "Create an Opportunity", "{title}" (or "Opportunity" while loading), and "Not found". The opportunity page's Back label for pages opened from it is "this opportunity".

**Implementation notes** (branch 7):
- **NavBar entry**: two links to the form, shown one at a time with CSS: the middle tab below 768px, and a filled button after Profile from 768px. `display: none` hides the other from assistive tech too, so each layout has one link, in a sensible order. Both are named "Create an Opportunity".
- **Its Back context**: the NavBar sits outside each screen's `BackLabelProvider`, so the provider also reports its label to `AppLayout` (`ScreenLabelReporterContext`), which passes the Create link its router state. On the form itself, the link keeps the form's own context.
- **Own opportunities**: the author sees "Your opportunity · N interested" instead of the button; the service rejects responding to your own.

### 8.4 Opportunity card (`OpportunityCard`, variants `compact` and `full`)

Visually distinct but in the same design language. A gold top band carries the **type badge** and icon, then a serif **title**, then a compact facts list (`<dl>`) with an icon per row:

- **When**: `formatEventWhen`
- **Where**: location
- **Needed**: for example "2 musicians · drums, bass", with roles as tags. Jams with no roles read "All instruments welcome", and replacements read "1 replacement · Bass".
- **Pay**:
  - a `formatCompensation` badge: green for paid, neutral for unpaid;
  - **replacements**: always shown, as the first fact, emphasized;
  - **jams**: `formatParticipationFee` instead.
- **Genres**, for collaborations and jams.

Then come the description (clamped to 3 lines in `compact`), the organizer (`Avatar` plus name), and the **CTA** (§8.1 table, a toggle with `aria-pressed`) with its interested count. Compact cards use the same stretched-link pattern as `PostCard`, linking to the detail page.

The full variant also shows:
- **Contact**: the email or phone number as `mailto:` or `tel:` links. For `message`: "Message {name} on MelodyHub", with the note "Messaging arrives in a later stage. Use the button above to let them know you’re interested."
- **Original-gig details**, for replacements.

### 8.5 Create flow (`/opportunities/new`)

One page with two steps on the same screen:

1. **Choose a type**: four large radio cards in a `fieldset` with a `legend`. Each has an icon, the badge text and the one-line description.
2. **Details**: the fields for that type appear below.

| Field | Gig | Collaboration | Jam | Replacement |
|---|---|---|---|---|
| Title, description | required | required ("Project description") | required | required |
| Date, start time | required | optional (time only with a date) | required | required |
| End time | optional | optional | optional | optional |
| Location / venue | required | required ("Location, or Remote") | required | required ("Venue") |
| Musicians needed | required | required ("Collaborators needed") | required ("Participants needed") | required ("Replacements needed") |
| Instruments / roles | required | required ("Skills or instruments") | optional ("Instruments welcome") | not shown (uses the replaced role) |
| Genres | not shown | required | required | not shown |
| Replaced role, original gig details | not shown | not shown | not shown | required |
| Paid? | Yes / No radios | Yes / No radios | not shown (the form sets unpaid) | not shown: static text "Replacements are always paid", linked to the pay fields with `aria-describedby` |
| Amount, currency, basis | when paid | when paid | participation fee amount and currency (optional) | required |
| Contact method | required | required | required | required |

**Inputs**:
- Roles and genres are a comma-separated text input with the hint "Separate with commas". A preview of the parsed tags below it is `aria-hidden`, because the input already holds the same text.
- Date and time use native `date` and `time` inputs.
- Currency and basis use native `select`s.

**Form model and validation** (`src/utils/opportunityValidation.ts`, pure, shared by the form and the service):

- `OpportunityDraft`: the form's state. It holds strings for every field, plus `type: OpportunityType | ''`.
- `OpportunityField`: the flat field keys `type`, `title`, `description`, `eventDate`, `startTime`, `endTime`, `location`, `musiciansNeeded`, `roles`, `genres`, `replacedRole`, `originalGigDetails`, `paid`, `amount`, `currency`, `basis`, `feeAmount`, `feeCurrency`, `contactMethod` and `contactValue`. Each key is also the input's `name` and its `id` suffix.
- `OpportunityErrors = Partial<Record<OpportunityField, string>>`.
- `parseOpportunityDraft(draft, today)` returns either `{ ok: true; input: OpportunityInput }` or `{ ok: false; errors: OpportunityErrors }`.
- `validateOpportunityInput(input, today)` returns `OpportunityErrors`. The service uses it, the way a server would.
- `today` is passed in as a local `'YYYY-MM-DD'` string, so tests control the clock.

**Rules**, with friendly messages:

- Required fields are present, and text is trimmed.
- Title 5–100 characters. Description 20–2000. Original gig details 10–1000. Location up to 120 characters. Up to 20 instruments or roles and 20 genres, each up to 40 characters (the replaced role too).
- The date is a real calendar date and not before today (local time). Times are valid `HH:mm`. The end time, if given, differs from the start time; an earlier one is the next day, an overnight gig (the owner's decision, 2026-12-21: the form says "Ends the next day" under the field).
- Musicians needed is a whole number from 1 to 50.
- Amounts are positive numbers up to 1,000,000 with at most 2 decimals.
- Email contacts look like `name@domain.tld`. Phone contacts have 7–15 digits (spaces, `+`, `-` and parentheses allowed).
- The role and genre minimums are those in §8.1.
- **A replacement can't be published without compensation**: amount, currency and basis are required, and `paid` is always true. Its `roles` are exactly `[replacedRole]`.
- **A jam is never paid**: its `compensation` is always unpaid; a cost to join goes in `participationFee`.
- Only the chosen type's fields are read and validated: values left over from switching type are ignored.

**Behavior**:

- **Errors**:
  - They show under each field on blur (once the field has been touched) and on submit.
  - Fields use `aria-invalid` and `aria-describedby`.
  - On submit with errors, an error summary appears at the top: a heading and a list of links to each invalid field. Focus moves to it (`tabindex="-1"`, no `role="alert"`, so it isn't announced twice).
- **Changing type**: fields that don't apply are removed from the page, but their values are kept, so switching back restores them. Only fields of the chosen type are validated.
- **Submitting**: the submit button shows "Publishing…" and is `aria-disabled` while saving. If the service rejects with field errors, they're shown the same way.
- **On success**: the form navigates to `/opportunities/{id}` (§5), with `published: true` in router state. The page then:
  - shows "Your opportunity is published" in a `role="status"` message;
  - moves focus to the page's `h1`;
  - clears the flag from history with `navigate(…, { replace: true })`, so a refresh doesn't show it again.

## 9. Automated tests

| Command | Runs |
|---|---|
| `npm test` | **Vitest** (jsdom) + Testing Library: utils (initials, avatar colors and their contrast, formatting, validation), mock-data integrity, services (copies, latency, the sharing rule, write functions), hooks (`useAsync`, `useOptimisticToggle` including rollback and "last intent wins"), and components (`Avatar` fallback, `LikeButton`, `ShareButton`, `PostCard`, `OpportunityCard`, the create form's conditional fields and validation) |
| `npm run test:e2e` | **Playwright** against the production build (`vite preview`), using the installed Google Chrome (`channel: 'chrome'`, so no browser download). Covers: routing; navigation context; back/forward; the opportunity flows for all four types; layout at 320, 375, 768 and 1440px; axe accessibility checks; and console errors |

**Where tests live**:
- Unit and component tests sit next to the file they test (`Avatar.test.tsx` inside `Avatar/`). Shared test helpers go in `src/test/`.
- Browser tests live in `e2e/`, with their own `tsconfig.e2e.json`.
- An ESLint override lets test files import mocks and services as fixtures.

**Dev dependencies**: `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/dom`, `@testing-library/user-event`, `@testing-library/jest-dom`, `@playwright/test` and `@axe-core/playwright`.

**Clock**: tests that depend on today's date fix it (`vi.setSystemTime`, Playwright's `page.clock`).

The work cycle in `CLAUDE.md` adds `npm test` to the required checks, and `npm run test:e2e` before each PR.

## 10. `specs/stage-1-checks.md`

The official Stage 1 verification record. It has a table per area: each stage-1 §12 branch, plus this file's §3–§9. Each row gives the requirement, the expected behavior, how it was verified (a test name or a manual step), the result (**PASS**, **FAIL** or **NOT TESTED**) and notes. An item is marked PASS only if a test or a recorded manual check actually ran against the final code.

## 11. Branch plan

Each branch follows the `CLAUDE.md` work cycle. Branches 3–5 are independent of each other.

1. `docs/stage-1-improvements-spec`: this file, plus the stage-1, product, README, `CLAUDE.md` and reviewer updates.
2. `feature/test-setup`: Vitest and Playwright, the first tests for existing behavior, and the scripts and work-cycle update.
3. `feature/edge-cases-and-avatars`: §3 and §4.
4. `feature/navigation-context`: §5.
5. `feature/optimistic-ui-and-motion`: §6 and §7.
6. `feature/opportunities-data`: §8.1 and §8.2 (types, mocks, services, validation and the feed service), with unit tests. `FeedPage` keeps showing posts only until branch 7 renders every feed item.
7. `feature/opportunities-ui`: the feed rendering from §8.2, §8.3–§8.5 and the NavBar entry, with component and e2e tests.
8. `docs/stage-1-checks`: §10, run against the merged code.

## 12. Stage 2 notes

- Swap the in-memory store for API calls inside the same service functions. Keep `validateOpportunityInput` shared by client and server.
- `useOptimisticToggle` stays as it is. Only `commit` changes, to call the API.
- Add pagination to `getFeed()`, and list a user's opportunities on their profile.
- Messaging (for the `message` contact method) arrives with direct messages in Stage 3.
