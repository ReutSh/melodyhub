# MelodyHub: Stage 1 improvements and Musician Opportunities

A follow-up pass on Stage 1. It builds on [`stage-1.md`](stage-1.md), which stays the base spec: everything there still applies unless this file changes it. The verification record for all of Stage 1, including this pass, is [`stage-1-checks.md`](stage-1-checks.md) (written in the last branch).

Still frontend-only. "Saving" means the in-memory mock store in `src/services/`: changes last until the page reloads. Stage 2 replaces the store with API calls behind the same service functions.

## 1. Scope

1. Mock data edge cases (§3).
2. Fallback avatars and covers (§4).
3. Context-aware "Back" link on the post page (§5).
4. Micro-animations and interaction feedback (§6).
5. Optimistic UI for likes, shares and opportunity responses (§7).
6. **Musician Opportunities**, a new post type for gigs, collaborations, jam sessions and replacements (§8).
7. Automated tests in the repo (§9).
8. `specs/stage-1-checks.md`, the Stage 1 verification record (§10).

## 2. Decisions

| Topic | Decision | Why |
|---|---|---|
| "Side navigation menu" | The app has no sidebar. Its navigation is the `NavBar`: a top bar from 768px and a bottom tab bar below it. "Create an Opportunity" goes in both: a highlighted button in the top bar, and a middle **Create** tab in the tab bar (accessible name "Create an Opportunity") | Reuse the existing responsive navigation instead of adding a second one |
| Persistence | In-memory store inside `src/services/`. Likes, shares, interest and new opportunities last until reload | No backend in Stage 1. The UI doesn't know the difference |
| Comments | "Comment interaction feedback" means hover and press feedback on comment links and counts. Writing comments stays out of scope ([stage-1 §13](stage-1.md#13-out-of-scope-stage-1)) | Keeps this pass focused |
| Share | Share becomes a toggle ("Share" ↔ "Shared") that updates the count optimistically, for posts where `canShare` is true. Captions stay in Stage 2 | A real, reversible action for the optimistic pattern |
| Collaboration dates | Date and start time are **optional** for collaborations and required for the other three types | A collaboration rarely has a single event date |
| Profile | Profiles keep showing posts only. Listing a user's opportunities on their profile is a Stage 2 item | Keeps the profile page unchanged |
| Tests | Vitest + Testing Library (unit and component) and Playwright (browser), as dev dependencies | Requested in the brief. Replaces the out-of-repo checks used so far |

## 3. Mock data edge cases

Add to the mocks (all counts stay consistent, as in stage-1 §6):

- **Very long name**: a user named "Maximiliana Konstantinopoulou-Vanderbilt" and a band account "The Extraordinarily Long-Winded Midnight Brass & Strings Collective".
- **Long text**: at least one post of 800+ characters with paragraphs, and one with a long unbroken URL.
- **No profile picture**: at least 2 users without `avatarUrl`, including the long-named one.
- **Completely empty profile**: one user with only `id`, `name`, `handle`, `allowSharing` and `createdAt`. No avatar, cover, bio, instruments, genres or location, and no posts.
- **Missing optional info**: users without `location`, without `coverUrl`, without `bio`, and with empty `instruments` or `genres`.
- **No comments**: already covered (p6, p9, p13).
- **Many comments**: one post with 30+ comments.
- **Long titles and descriptions**: long media titles and long opportunity titles and descriptions (§8).

Type changes: `User.avatarUrl`, `User.coverUrl` and `User.bio` become optional.

Layout rules: long names and handles wrap or truncate with an ellipsis (and the full text in `title` or the accessible name); long words and URLs break (`overflow-wrap: anywhere`); nothing scrolls horizontally at 320, 375, 768 or 1440px.

## 4. Fallback avatars and covers

- `Avatar` takes `src?: string` and `name: string`. With no `src`, or if the image fails to load, it shows **initials** on a brand-colored circle:
  - multiple words: first letter of the first and last words ("Lena Park" → "LP", "The Velvet Static" → "TS");
  - one word: its first letter ("Björk" → "B");
  - empty or whitespace-only name: a generic person icon.
  - Initials are Unicode-aware (`Intl.Segmenter` grapheme or `Array.from`) and upper-cased.
- The background comes from a small fixed set of on-brand colors (smoky green, deep gold, brick, slate), picked by a stable hash of the name, so a user always gets the same color. Every pair meets WCAG AA for the initials.
- Same sizes as today (`sm` 32, `md` 44, `lg` 112) everywhere: feed, comments, profile header and post page.
- Accessibility is unchanged: decorative (`alt=""` equivalent: `aria-hidden`) when the name sits next to it, otherwise `role="img"` with an `aria-label` of the name.
- A missing **cover** shows a soft green-and-gold gradient of the same size.
- The helper `getInitials(name)` lives in `src/utils/` (pure, unit-tested).

## 5. Context-aware "Back" on the post page

- Links that open a post (the card's stretched link, the comment count, "View all N comments" and Gallery tiles) pass the current location in router state: `state: { from: { pathname, label } }`. The label describes the page, for example "the feed" or "Lena Park’s profile". Components read the current location with `useLocation()`. No destination is hardcoded in them.
- `PostPage` reads `location.state.from`:
  - **present**: the link says "Back to {label}" and its `href` is `from.pathname`. Clicking it goes back in history (`navigate(-1)`), so the previous page's scroll position is kept and Back/Forward stay consistent.
  - **absent** (direct link or new tab): "Back to the feed", linking to `/feed`.
- Router state is kept in `history.state`, so a refresh keeps the context.
- The same applies to the new opportunity detail page (§8).

## 6. Micro-animations and feedback

Subtle and short (120–300ms), using `transform` and `opacity` only so they stay smooth on phones:

- **Like**: the heart pops (scale 1 → 1.25 → 1) and fills when liked. The count changes with a quick vertical slide.
- **Share**: the icon turns into a check with a short pop, and the label changes to "Shared". A polite live region announces "Shared" or "Share removed".
- **Opportunity CTA**: "I’m interested" ↔ "Interested ✓" with the same pop, plus the interested count.
- **Comments**: the comment count and "View all" links get hover and press states.
- **Buttons and cards**: press state (`scale(0.97)`), hover lift on compact cards (border color plus a slightly deeper shadow), smooth color transitions.
- **Form**: the type-specific fields fade and slide in when the opportunity type changes. A successful submit shows a "Published" confirmation on the new opportunity.
- **Reduced motion**: the global `prefers-reduced-motion: reduce` rule already stops all animation and transition. State changes stay visible (filled heart, check icon, text).

## 7. Optimistic UI

**Service functions** (async, same latency as reads, return the server's truth):

| Function | Returns |
|---|---|
| `setPostLiked(postId, liked)` | `Promise<{ liked: boolean; likeCount: number }>` |
| `setPostShared(postId, shared)` | `Promise<{ shared: boolean; shareCount: number }>`. Rejects if `canShare` is false (the server enforces the rule too) |
| `setOpportunityInterest(opportunityId, interested)` | `Promise<{ interested: boolean; interestedCount: number }>` |

`PostWithDetails` gains `likedByCurrentUser` and `sharedByCurrentUser`. `Opportunity` views gain `interestedByCurrentUser` and `interestedCount`.

**Hook**: `useOptimisticToggle({ active, count, commit })` in `src/hooks/`:

- On toggle it updates `active` and `count` **immediately**, then calls `commit(nextActive)`.
- On success it adopts the server's values (so counts never drift).
- On failure it **rolls back** to the last confirmed values and exposes an `error` that the button shows as a short message ("Couldn’t save your like. Try again."). The message is announced with `role="status"`.
- While a request is in flight, further taps are queued as "last intent wins": the UI follows the latest tap, and when the request settles, the hook sends one more request only if the final intent differs from what the server confirmed. So there are no duplicate updates and no flicker.
- Presentation components get `onToggle`-style props from the screen and don't import services (stage-1 rule). The screens wire `commit` to the service function.

**Simulated failures** for trying rollback by hand: `VITE_SIMULATE_FAILURE_RATE` (0–1, default 0), read only in `src/services/delay.ts`. For example, `VITE_SIMULATE_FAILURE_RATE=0.5 npm run dev` makes half of the write requests fail. Tests mock the services instead.

## 8. Musician Opportunities

### 8.1 Types (`src/types/opportunity.ts`)

```ts
export type OpportunityType = 'gig' | 'collaboration' | 'jam' | 'replacement';
export const OPPORTUNITY_TYPES = ['gig', 'collaboration', 'jam', 'replacement'] as const;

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
  eventDate?: string;            // 'YYYY-MM-DD'
  startTime?: string;            // 'HH:mm'
  endTime?: string;              // 'HH:mm', optional
  location: string;              // venue name and city, or "Remote"
  musiciansNeeded: number;       // integer, 1–50
  roles: string[];               // instruments or roles, at least 1
  contact: ContactMethod;
  createdAt: string;             // ISO-8601
}

export interface GigOpportunity extends OpportunityBase {
  type: 'gig'; eventDate: string; startTime: string; compensation: Compensation;
}
export interface CollaborationOpportunity extends OpportunityBase {
  type: 'collaboration'; genres: string[]; compensation: Compensation;
}
export interface JamOpportunity extends OpportunityBase {
  type: 'jam'; eventDate: string; startTime: string; genres: string[];
  participationFee?: { amount: number; currency: Currency };  // cost to join, if any
  compensation: UnpaidCompensation;                           // jams don't pay players
}
export interface ReplacementOpportunity extends OpportunityBase {
  type: 'replacement'; eventDate: string; startTime: string;
  replacedRole: string;          // instrument or role being replaced
  originalGigDetails: string;    // set list, dress code, rehearsal, etc.
  compensation: PaidCompensation; // mandatory: the type system forbids unpaid
}

export type Opportunity = GigOpportunity | CollaborationOpportunity | JamOpportunity | ReplacementOpportunity;

/** Omit that keeps the union: applies Omit to each member separately. */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** What the create form submits: everything except server-assigned fields. */
export type OpportunityInput = DistributiveOmit<Opportunity, 'id' | 'authorId' | 'createdAt'>;

/** View model returned by services. */
export type OpportunityWithDetails = Opportunity & {
  author: User; interestedCount: number; interestedByCurrentUser: boolean;
};
```

Labels and per-type wording (badge, icon, CTA, button text) live in one config object, `OPPORTUNITY_TYPE_CONFIG`, in `src/utils/opportunity.ts`, so every screen and card shows the same words:

| Type | Badge | CTA | When active |
|---|---|---|---|
| `gig` | Gig | I’m interested | Interested |
| `collaboration` | Collaboration | Apply / Contact | Applied |
| `jam` | Jam session | Join the jam | You’re in |
| `replacement` | Replacement | Apply to sub | Applied |

Formatting helpers in the same file: `formatCompensation` (e.g. "Paid · $250 per musician", "Unpaid"), `formatEventWhen` (e.g. "Sat, Jan 9 · 8:00–11:00 PM").

### 8.2 Mock data and services

- `src/mocks/opportunities.ts`: at least 8 opportunities with **at least 2 of each type**, including a paid and an unpaid gig, a remote collaboration, a jam with a participation fee, a replacement with long original-gig details, and one with a long title and description. Plus `opportunityInterests.ts` (who is interested in what).
- `src/services/opportunities.ts`:

| Function | Returns |
|---|---|
| `getOpportunities()` | `Promise<OpportunityWithDetails[]>`, newest first |
| `getOpportunityById(id)` | `Promise<OpportunityWithDetails \| null>` |
| `createOpportunity(input)` | `Promise<OpportunityWithDetails>`. Validates with the same rules as the form and rejects with field errors if invalid. Author is the current user |
| `setOpportunityInterest(id, interested)` | See §7 |

- **Feed**: `getFeed()` returns `FeedItem[]`, where `FeedItem = { kind: 'post'; post: PostWithDetails } | { kind: 'opportunity'; opportunity: OpportunityWithDetails }`, merged newest first. A newly created opportunity appears at the top of the feed.
- **Validation**: `validateOpportunity(input): OpportunityErrors` in `src/utils/opportunityValidation.ts`. It's pure and shared by the form and `createOpportunity`, the way Stage 2 will share it between client and server.

### 8.3 Routes

| Route | Screen |
|---|---|
| `/opportunities/new` | **Create an Opportunity** |
| `/opportunities/:opportunityId` | **Opportunity**: the full opportunity, with a context-aware Back link (§5) |

Unknown IDs show Not Found inside the layout, like posts.

### 8.4 Opportunity card (`OpportunityCard`, variants `compact` and `full`)

Visually distinct but in the same design language: a gold top band with the **type badge** and icon, a serif **title**, then a compact facts list:

- **When**: date and time (or "Flexible dates" for collaborations without a date)
- **Where**: location
- **Needed**: "2 musicians · drums, bass" (roles as tags)
- **Pay**: a "Paid · $250 per musician" badge (green) or "Unpaid" (neutral). For replacements, compensation is always shown and emphasized. For jams, "Free to join" or "Fee · €10".
- Genres for collaborations and jams; the replaced role for replacements.

Then the description (clamped to 3 lines in `compact`), the organizer (Avatar + name), and the **CTA** with its optimistic interested count. Compact cards use the same stretched-link pattern as `PostCard`, linking to the detail page. The full variant also shows the contact method and, for replacements, the original-gig details.

### 8.5 Create flow (`/opportunities/new`)

One page, two steps on the same screen:

1. **Choose a type**: four large radio cards (a `fieldset` with a `legend`), each with an icon and a one-line description.
2. **Details**: the fields for that type appear below.

| Field | Gig | Collaboration | Jam | Replacement |
|---|---|---|---|---|
| Title, description | required | required ("Project description") | required | required |
| Date, start time | required | optional | required | required |
| End time | optional | optional | optional | optional |
| Location / venue | required | required ("Location or Remote") | required | required ("Venue") |
| Musicians needed | required | required ("Collaborators needed") | required ("Participants needed") | required ("Replacements needed") |
| Instruments / roles | required | required ("Skills or instruments") | optional ("Instruments welcome"; empty means "All instruments welcome") | — (uses the replaced role) |
| Genres | — | required | required | — |
| Replaced role, original gig details | — | — | — | required |
| Paid? | Yes / No | Yes / No | — (participation fee instead) | always Yes, locked, with a note |
| Amount, currency, basis | when paid | when paid | fee amount and currency, if any | required |
| Contact method | required | required | required | required |

**Validation** (`validateOpportunity`), with friendly messages:

- Required fields are present, and text is trimmed.
- Title 5–100 characters; description 20–2000.
- The date is a real date and not in the past. The time is valid. The end time, if given, is after the start time.
- Musicians needed is a whole number from 1 to 50.
- Amounts are positive numbers up to 1,000,000 with at most 2 decimals.
- Email and phone contacts have a plausible format.
- **A replacement can't be published without compensation.**

**Behavior:**

- Errors show on blur and on submit. On submit, an error summary at the top (`role="alert"`) lists links to each invalid field, and focus moves to it.
- Fields use `aria-invalid` and `aria-describedby`.
- Hidden conditional fields are removed from the form, not just hidden, and their values are kept, so switching type back restores them.
- The submit button shows "Publishing…" while saving. On success the page goes to the new opportunity (replacing the form in history) with a "Published" confirmation.

## 9. Automated tests

| Command | Runs |
|---|---|
| `npm test` | Vitest (jsdom) + Testing Library: utils (initials, formatting, validation), services (copies, latency, the sharing rule, optimistic write functions), hooks (`useAsync`, `useOptimisticToggle` including rollback and "last intent wins"), and components (`Avatar` fallback, `LikeButton`, `ShareButton`, `OpportunityCard`, the create form's conditional fields and validation) |
| `npm run test:e2e` | Playwright against the production build (`vite preview`), using the installed Google Chrome (`channel: 'chrome'`, so no browser download). Covers routing, navigation context, back/forward, the opportunity flows for all four types, layout at 320/375/768/1440, axe accessibility checks, and console errors |

The work cycle in `CLAUDE.md` adds `npm test` to the required checks, and `npm run test:e2e` before each PR.

## 10. `specs/stage-1-checks.md`

The official Stage 1 verification record. A table per area (each stage-1 §12 branch plus this file's §3–§9). Each row has: requirement, expected behavior, how it was verified (test name or manual step), result (**PASS**, **FAIL** or **NOT TESTED**) and notes. An item is marked PASS only if a test or a recorded manual check actually ran against the final code.

## 11. Branch plan

Each branch follows the `CLAUDE.md` work cycle. Branches 3–5 are independent of each other.

1. `docs/stage-1-improvements-spec`: this file, plus the stage-1 and product spec updates.
2. `feature/test-setup`: Vitest and Playwright, the first tests for existing behavior, and the scripts and `CLAUDE.md` work-cycle update.
3. `feature/edge-cases-and-avatars`: §3 and §4.
4. `feature/navigation-context`: §5.
5. `feature/optimistic-ui-and-motion`: §6 and §7.
6. `feature/opportunities-data`: §8.1, §8.2 types, mocks, services and validation, with unit tests.
7. `feature/opportunities-ui`: §8.2 feed integration, §8.3–§8.5, the NavBar entry, with component and e2e tests.
8. `docs/stage-1-checks`: §10, run against the merged code.

## 12. Stage 2 notes

- Swap the in-memory store for API calls inside the same service functions. Keep `validateOpportunity` shared by client and server.
- `useOptimisticToggle` stays as it is. The only change is that `commit` calls the API.
- Add pagination to `getFeed()`, and list a user's opportunities on their profile.
