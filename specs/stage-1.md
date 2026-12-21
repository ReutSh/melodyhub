# MelodyHub — Stage 1 Spec (frontend + mocks)

> A follow-up pass, [`stage-1-improvements.md`](stage-1-improvements.md), extends this spec (opportunities, optimistic UI, fallback avatars, tests). Where the two differ, the follow-up wins.
> **Part 3**, [§14](#14-part-3-messaging--calls-opportunities-hub-and-calendars), adds messaging and calls (mock), the Opportunities hub and calendars, on a demo foundation (switchable current user, relative dates, state saved in the browser). Where it differs from earlier sections or from the follow-up, §14 wins.

> This is what we build now. For the whole product see [`product.md`](product.md).
> **Stage 1 is frontend only.** There's no backend, database or auth. All data comes from mock files, read through a service layer that Stage 2 will reimplement against a real API, without changing any screen or component.

## 1. Tech stack

| Concern | Choice | Notes |
|---|---|---|
| Build | **Vite** | `npm create vite@latest` with the `react-ts` template |
| UI | **React 19** | Function components and hooks only |
| Language | **TypeScript ~6.0** | Pinned to 6.0 because `typescript-eslint` doesn't support TypeScript 7 yet (its peer range is `<6.1`). Upgrade once it does. `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`, `noUnusedLocals: true`, `noUnusedParameters: true`. **No `any`**, explicit or implicit |
| Routing | **React Router 8** | `createBrowserRouter` (from `react-router`) + `RouterProvider` (from `react-router/dom`), with nested routes under one `AppLayout`. The route table lives in `src/app/router.tsx` |
| Styling | **CSS Modules** | One `*.module.css` per component, plus global tokens in `src/styles/tokens.css` (colors, spacing, radii, font sizes, breakpoints) |
| Lint | **ESLint** (flat config, `eslint.config.js`) | `typescript-eslint` `strictTypeChecked` + `stylisticTypeChecked`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`. `no-console: error`. `@typescript-eslint/no-explicit-any: error`. `@typescript-eslint/no-non-null-assertion: error`. `consistent-type-imports`. A `no-restricted-imports` rule blocks `**/mocks/**` everywhere except `src/services/**`, and also blocks `**/services/**` inside `src/components/**` |
| Scripts | `dev`, `build`, `preview`, `lint`, `typecheck` | `lint` = `eslint .`. `typecheck` = `tsc -b` (both tsconfigs have `noEmit`). `build` = `tsc -b && vite build` |

No other runtime dependencies without the project owner's approval. In particular: no UI kit, no state library, and no data-fetching library. A small custom `useAsync` hook is enough for Stage 1. **Part 3 adds four**, approved by the owner on 2026-12-17: `date-fns`, `@date-fns/tz`, `ical-generator`, `@touch4it/ical-timezones` ([§14.1](#141-scope-and-key-decisions)).

## 2. Single-page app behavior

- The app loads once. Moving between screens happens on the client, with no full page reload.
- **Every screen has its own URL.** Internal links use `<Link>` or `<NavLink>`, never `<a href>`.
- **Deep links work**: opening `/posts/p3` directly in a new tab renders that post.
- **Refresh works** on any route. The Vite dev and preview servers fall back to `index.html` by default. *When deploying (later): configure an SPA rewrite of all routes to `/index.html`.*
- **Back and forward work.** The scroll position resets to the top on navigation (`<ScrollRestoration />`).
- The document title changes per screen, through the `useDocumentTitle` hook (`src/hooks/useDocumentTitle.ts`): `Feed · MelodyHub`, `<Author>’s post · MelodyHub`, `<User name> · MelodyHub`, `Not found · MelodyHub`. Until a screen's data loads, it uses a generic title (`Post`, `Profile`).
- Errors: a pathless route with an `errorElement` (`RouteErrorPage`) wraps every screen, so errors render *inside* the layout and the navigation stays usable. The page offers "Try again" (`navigate(0)`) and a link back to the feed.

## 3. Routes (Stage 1)

| Route | Screen | Content |
|---|---|---|
| `/` | → redirect to `/feed` | `<Navigate to="/feed" replace />` |
| `/feed` | **Feed** | A list of posts, newest first. Each shows the author (avatar and name, linking to their profile), text, media, timestamp, a few comments (the first 2) with a "Write a comment" field (since 2026-12-18), and like and share counts. Clicking a post opens it (the card links to `/posts/:postId`). Media controls, the author link and buttons don't trigger that navigation. |
| `/posts/:postId` | **Post** | The full post: all media, all comments, and like and share counts. A Share button that respects `canShare`. A back link: context-aware since [stage-1-improvements §5](stage-1-improvements.md#5-context-aware-back-link). |
| `/users/:userId` | **Profile** | Name, avatar, cover image, bio, instruments, genres and location. A **media gallery** of all media from the user's posts, and the user's posts (newest first). |
| `*` | **Not Found** | A friendly message and a link back to `/feed`. |

**Not-found by ID**: `/posts/9999` and `/users/9999` render the Not Found content inside the layout (with the nav still visible). They don't crash and don't show a blank screen.

## 4. Navigation

- **Mobile (below 768px)**: a **bottom tab bar**, fixed, with safe-area padding (`env(safe-area-inset-bottom)`). It has icon and label tabs: **Feed** and **Profile** (the mock current user, `u1`). Each tab is at least 44×44px.
- **Tablet and desktop (768px and up)**: a **top nav bar**, sticky, with the MelodyHub logo or wordmark (linking to `/feed`) and the same links.
- Both are one `NavBar` component that changes layout with CSS. There's no JS breakpoint detection.
- The active tab is highlighted (`NavLink`) and has `aria-current="page"`.
- Stage 2+ tabs (Search, Create, Notifications) aren't shown in Stage 1.

## 5. Entities (`src/types/`)

One file per entity, re-exported from `src/types/index.ts`.

```ts
// src/types/user.ts
export interface User {
  id: string;
  name: string;
  handle: string;          // "@lena.keys"
  avatarUrl?: string; // optional since stage-1-improvements §3: initials are shown instead
  coverUrl?: string;  // optional: a gradient is shown instead
  bio?: string;       // optional: left out when missing
  instruments: string[];
  genres: string[];
  location?: string;
  allowSharing: boolean;   // privacy setting: sharing is opt-in
  createdAt: string;       // ISO-8601
}

// src/types/media.ts
interface MediaBase {
  id: string;
  postId: string;
  url: string;
  alt: string;             // required: image alt text / media description
  title?: string;
}
export interface AudioAttachment extends MediaBase { type: 'audio'; durationSeconds: number; posterUrl?: string; }
export interface VideoAttachment extends MediaBase { type: 'video'; durationSeconds: number; posterUrl?: string; width: number; height: number; }
export interface ImageAttachment extends MediaBase { type: 'image'; width: number; height: number; }
export type MediaAttachment = AudioAttachment | VideoAttachment | ImageAttachment;
export type MediaType = MediaAttachment['type'];

// src/types/post.ts
export type SharingOverride = 'inherit' | 'allow' | 'deny';
export interface Post {
  id: string;
  authorId: string;
  text: string;
  media: MediaAttachment[];
  sharingOverride: SharingOverride;
  likeCount: number;
  commentCount: number;
  shareCount: number;
  createdAt: string;
}

// src/types/comment.ts
export interface Comment { id: string; postId: string; authorId: string; text: string; atSeconds?: number; createdAt: string; editedAt?: string; }

// src/types/like.ts
export interface Like { id: string; postId: string; userId: string; createdAt: string; }

// src/types/share.ts
export interface Share { id: string; postId: string; userId: string; caption?: string; createdAt: string; }
```

**View models** that services return (also in `src/types/`). These keep screens free of join logic.

```ts
export interface CommentWithAuthor extends Comment { author: User; }
export interface PostWithDetails extends Post {
  author: User;
  comments: CommentWithAuthor[];  // feed: first 2; post page: all
  canShare: boolean;              // computed by the service from sharingOverride + author.allowSharing
}
```

## 6. Mock data (`src/mocks/`)

One file per entity: `users.ts`, `posts.ts`, `media.ts`, `comments.ts`, `likes.ts` and `shares.ts`. Each exports a typed, read-only array (e.g. `export const users: readonly User[] = [...]`).

**Requirements**
- **At least 6 users** with realistic, music-themed profiles: e.g. a jazz pianist, an indie singer-songwriter, a beatmaker or producer, a metal drummer, a classical violinist, a folk guitar teacher, and a band account. Different instruments, genres and cities.
- **At least 2 users with `allowSharing: false`**, and at least 1 post with a `sharingOverride` of `'allow'` or `'deny'` that differs from its author's setting.
- **At least 15 posts**, mixing:
  - text only (at least 2)
  - audio (at least 4)
  - video (at least 3)
  - image (at least 4)
  - several media items on one post (at least 2)
- Realistic comments (at least 30 in total, some with `atSeconds`, e.g. "The bridge at 1:42 is gorgeous"). Some posts have 0 comments, to test the empty state.
- Counts are consistent: `commentCount` equals the number of comments in the mocks, and so on for likes and shares.
- Timestamps are spread over the last ~3 weeks.
- **Edge cases** (long names and text, missing photos and optional fields, an empty profile, a 30+ comment thread) are added by [stage-1-improvements §3](stage-1-improvements.md#3-mock-data-edge-cases).

**Placeholder media (all checked to load)**
| Type | Source | Example |
|---|---|---|
| Avatars | pravatar | `https://i.pravatar.cc/150?img=12` |
| Covers & images | Lorem Picsum (seeded, so they're stable) | `https://picsum.photos/seed/<slug>/1200/400` |
| Audio | SoundHelix | `https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3` (Songs 1–16) |
| Video | MDN CC0 samples | `https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4` |

Placeholder notes:
- MDN has a single CC0 sample video, so every mock video uses `flower.mp4` (960×540, 5 s), each with its own poster image.
- Picsum images are random photos. Mock `alt` text describes the *intended* content, not the actual placeholder pixels. This is expected for mocks and isn't an accessibility finding.
- Mock timestamps are fixed dates (late Nov to mid Dec 2026), so relative labels like "2h ago" will age.

## 7. Data access layer (`src/services/`)

Screens get data **only** through services. **Only `src/services/` may import from `src/mocks/`.** ESLint enforces this, and so does the reviewer.

| Function | Returns | Notes |
|---|---|---|
| `getFeed()` | `Promise<PostWithDetails[]>` | Newest first. Each post has its first 2 comments. **Changed by [stage-1-improvements §8.2](stage-1-improvements.md#82-mock-data-services-and-feed):** moves to `feed.ts` and returns `FeedItem[]` (posts and opportunities) |
| `getPostById(postId)` | `Promise<PostWithDetails \| null>` | All comments, oldest first. `null` if not found |
| `getUserById(userId)` | `Promise<User \| null>` | `null` if not found |
| `getPostsByUser(userId)` | `Promise<PostWithDetails[]>` | Newest first, each with its first 2 comments (like the feed). `[]` for an unknown user |
| `getUserMedia(userId)` | `Promise<MediaAttachment[]>` | For the profile gallery. All media from the user's posts, newest post first. `[]` for an unknown user |
| `getCurrentUser()` | `Promise<User>` | A fixed mock user (`CURRENT_USER_ID = 'u1'`) until auth arrives in Stage 2 |
| `canShare(post, author)` | `boolean` | The sharing rule from [product spec §8](product.md#8-sharing-is-opt-in). Pure and synchronous |

- Every async function simulates network latency with `delay(300–700ms)` from `src/services/delay.ts`.
- Functions return **deep copies** (`structuredClone`), so the UI can't change the mocks.
- Files: `delay.ts`, `sharing.ts` (`canShare`), `users.ts`, `posts.ts`, and `index.ts`, which re-exports the public API. Screens import from `src/services`. The services also export the constants `FEED_COMMENT_PREVIEW = 2` and `CURRENT_USER_ID = 'u1'`.
- **Stage 2 contract**: only the *internals* of these functions change (mocks become `fetch` calls). The signatures stay the same.

**Hook**: `src/hooks/useAsync.ts` takes a **memoized loader** and returns a discriminated union: `{ status: 'loading' }`, `{ status: 'success', data }` or `{ status: 'error', error }`. In each variant, the fields that don't apply are `undefined`.
- It ignores results that arrive after unmount or after the loader changed.
- A changed loader reports `'loading'` immediately and never shows stale data.
- A loader that rejects or throws gives `status: 'error'`.
- **Always memoize the loader** with `useCallback`. An inline loader is a new function every render, so it refetches forever.

```ts
const loadPost = useCallback(() => getPostById(postId), [postId]);
const post = useAsync(loadPost);
```

## 8. Reusable components (`src/components/`)

One folder per component: `ComponentName/ComponentName.tsx`, `ComponentName.module.css` and `index.ts`. Components receive data **through props only**. They never import services or mocks. Screens (in `src/routes/`) call services and pass the data down.

| Component | Props | Used by |
|---|---|---|
| `AppLayout` | none (renders a skip link, `NavBar`, `<main>` + `<Outlet />`, and `ScrollRestoration`). **Lives in `src/app/AppLayout/`**, not `src/components/`, because it's app-specific and reads `CURRENT_USER_ID` from services | Router (all screens) |
| `NavBar` | `currentUserId: string` | `AppLayout` |
| `PostCard` | `post: PostWithDetails`, `variant: 'compact' \| 'full'`, and since 2026-12-18 `commentActions?` and `currentUserId?` (with both, comments can be written through `PostComments`). Compact: a stretched link opens the post, several photos show as a 2-column grid of square tiles placed after the post's other media, and the first 2 comments plus "View all N comments". Full: photos at full size, and a "Comments" section with every comment | Feed (compact), Profile (compact), Post (full) |
| `PostHeader` | `author: User`, `createdAt: string`, `nameId?: string` (the id of the author's name, which labels the post's `<article>`) | `PostCard` |
| `MediaAttachment` | `media: MediaAttachment` (picks a player by `type`) | `PostCard` |
| `AudioPlayer` | `src: string`, `title?: string`, `posterUrl?: string`, `durationSeconds: number`, `alt: string` | `MediaAttachment` |
| `VideoPlayer` | `src: string`, `posterUrl?: string`, `width: number`, `height: number`, `alt: string`, `title?: string` (shown as a caption) | `MediaAttachment` |
| `ImageViewer` | `src: string`, `alt: string`, `width: number`, `height: number`, `fit?: 'contain' \| 'cover'` | `MediaAttachment`, `Gallery`, `PostCard` (photo grid) |
| `CommentList` | `comments: CommentWithAuthor[]`, `totalCount: number`, `postId?: string` (shows a "View all N comments" link when truncated), `actionsFor?` (Edit and Delete per comment) | `PostCard`, `PostComments` |
| `PostComments` | `postId`, `postAuthorId`, `postAuthorName`, `comments`, `totalCount`, `compact`, `currentUserId`, `actions` (add, edit, remove), `onCountChange?` (±1). The comments with writing: the field, Edit, Delete with a confirmation (since 2026-12-18) | `PostCard` |
| `CommentComposer` | `onSubmit`, `label`, `submitLabel`, `busyLabel`, `initialText?`, `onCancel?` (edit mode), `textareaRef?`. Writing or editing one comment | `PostComments`, `CommentItem` |
| `CommentItem` | `comment: CommentWithAuthor`, `onEdit?`, `onDelete?` (since 2026-12-18) | `CommentList` |
| `LikeButton` | `count: number`, `initiallyLiked?: boolean` (toggles locally only). **Changed by [stage-1-improvements §7](stage-1-improvements.md#7-optimistic-ui)** | `PostCard` |
| `ShareButton` | `count: number`, `canShare: boolean`. Also exports `SHARING_DISABLED_MESSAGE`. **Changed by [stage-1-improvements §7](stage-1-improvements.md#7-optimistic-ui)** | `PostCard` |
| `Avatar` | `src: string`, `alt: string`, `size: 'sm' \| 'md' \| 'lg'`, `to?: string`. With `alt=""` and `to`, the link is hidden from assistive tech and the Tab order, because the name link next to it does the same job. **Changed by [stage-1-improvements §4](stage-1-improvements.md#4-fallback-avatars-and-covers)** | `PostHeader`, `CommentItem`, Profile |
| `Gallery` | `items: MediaAttachment[]`. A grid of square **thumbnail tiles** (a photo, or the poster for audio and video, with a duration badge). Each tile **links to its post**, where the media plays | Profile |
| `Timestamp` | `iso: string` (relative text, e.g. "3h ago", inside `<time dateTime>` with the full date as a tooltip) | `PostHeader`, `CommentItem` |
| `Skeleton` | `variant: 'post' \| 'profile'`, `count?: number`, `label?: string` | All screens (loading). A `Spinner` was planned too, but every loading state uses skeletons, so it was removed as unused |
| `EmptyState` | `title: string`, `message?: string`, `size?: 'default' \| 'compact'`. An `action` link was planned, but no screen needed one, so it was left out | Feed, Profile, `CommentList` (Not Found keeps its own 404 layout) |
| `Icon` | `name: 'heart' \| 'share' \| 'comment' \| 'music' \| 'video' \| 'image' \| 'lock' \| 'back' \| 'pin' \| 'calendar'`, `filled?: boolean`, `className?: string`. A decorative stroke icon, always paired with text | Most components |

Helpers: `src/utils/format.ts` (`formatDuration`, `formatRelativeTime`, `formatFullDate`, `formatMonthYear`, `pluralize`) and `src/utils/cx.ts` (joins class names). These are pure functions with no data access.

Media rules:
- Players use native `<audio controls>` and `<video controls playsInline>` with `preload="metadata"`.
- Images use `loading="lazy"` with `width` and `height` set, so the layout doesn't shift.
- Media never overflows its container (`max-width: 100%`). Grids that hold native media use `minmax(0, 1fr)` columns, because Chrome's `<audio>` control has a minimum width of about 300px.

`ShareButton` behavior follows [product spec §8](product.md#8-sharing-is-opt-in):
- When `canShare` is false, the button is `aria-disabled="true"` but still focusable, with the tooltip "The author has disabled sharing".
- The tooltip shows on hover (and stays while the pointer moves onto it), on keyboard focus, and on tap (touch screens have no hover). Escape dismisses it wherever focus is, and it shows again on the next hover, focus or tap.
- On compact cards, timestamps and post text sit above the stretched link, so the full-date tooltip shows and the text can be selected.
- When `canShare` is true, clicking shows a small inline "Sharing comes in Stage 2" note (`role="status"`). **Replaced by a real share toggle in [stage-1-improvements §7](stage-1-improvements.md#7-optimistic-ui).**

## 9. Responsive design

- **Mobile-first**: base styles target 375px. Larger layouts are added with `@media (min-width: 768px)` and `@media (min-width: 1440px)`.
- Checked at **375px**, **768px** and **1440px**:
  - **375px**: one column, bottom tab bar, full-width media, no horizontal scrolling.
  - **768px**: top nav, content column at most ~640px wide and centered.
  - **1440px**: top nav, content column at most ~680px wide and centered. The profile header uses the extra width (cover image plus side-by-side info), and the gallery grid goes to 4 columns.
- Gallery grid: 2 columns, then 3 at 768px, then 4 at 1440px.
- Touch targets are at least 44×44px. Text is at least 16px for body copy.

## 10. Loading, empty, error and not-found states

| Screen | Loading | Empty | Not found | Error |
|---|---|---|---|---|
| Feed | Post skeletons (×3) | "No posts yet" `EmptyState` | n/a | `errorElement` with a "Try again" button and a link to the feed |
| Post | Post skeleton | "No comments yet" in `CommentList` | `/posts/9999` → Not Found content plus a link to the feed | `errorElement` |
| Profile | Profile skeleton | "No posts yet" / "No media yet" | `/users/9999` → Not Found content | `errorElement` |
| `*` | n/a | n/a | Not Found screen | n/a |

Loading states have an accessible label (`role="status"`, `aria-live="polite"`).

## 11. Accessibility basics

- Semantic landmarks: `<header>`, `<nav aria-label="Main">`, `<main>`, `<article>` for each post, and headings in order (one `<h1>` per screen).
- All images have meaningful `alt` text. Decorative images use `alt=""`.
- Everything works by keyboard, with a visible focus ring (`:focus-visible`). The clickable `PostCard` uses a real link (the "stretched link" pattern), not an `onClick` on a `div`.
- Color contrast meets WCAG AA. `prefers-reduced-motion` is respected.

## 12. Branch plan & acceptance criteria

Each branch follows the work cycle in [`CLAUDE.md`](../CLAUDE.md). Every branch must also pass `npm run lint`, `npm run typecheck` and `npm run build` with no errors, and get a `code-reviewer` report with no **Must fix** items.

### 1. `feature/scaffold`
- Vite + React + TS project at the repo root, with `strict` and the extra compiler flags from §1.
- ESLint configured with the rules from §1, including `no-restricted-imports` for mocks.
- `package.json` scripts: `dev`, `build`, `preview`, `lint`, `typecheck`.
- `src/styles/tokens.css` and `global.css` (reset, base typography, focus ring).
- Folder skeleton from the README. The Vite demo content is removed.
- ✅ `npm run dev` shows a placeholder "MelodyHub" page, and all three checks pass.

### 2. `feature/types-and-mocks`
- All interfaces from §5 in `src/types/`, with no `any`.
- Mock files from §6 that meet **every** quantity requirement (6+ users, 15+ posts, media mix, 2+ users with sharing disabled, consistent counts).
- ✅ Typecheck passes, the mocks are fully typed, and every media URL loads in the browser.

### 3. `feature/services`
- All functions from §7, with simulated latency and copies returned.
- `canShare` implements the rule exactly.
- `useAsync` hook.
- ✅ Not-found IDs return `null`. Nothing outside `src/services/` imports mocks (ESLint enforces this).

### 4. `feature/layout-and-nav`
- Router with all Stage 1 routes, `AppLayout`, responsive `NavBar`, `NotFoundPage`, and placeholder Feed, Post and Profile screens. Document titles and `ScrollRestoration`.
- ✅ `/` redirects to `/feed`. Unknown URLs show Not Found. Deep links, refresh, and back/forward work. There's a bottom tab bar at 375px and a top nav at 768px and 1440px.

### 5. `feature/shared-components`
- `Avatar`, `Timestamp`, `MediaAttachment`, `AudioPlayer`, `VideoPlayer`, `ImageViewer`, `LikeButton`, `ShareButton`, `CommentItem`, `CommentList`, `PostHeader`, `PostCard`, `Gallery`, `Skeleton` and `EmptyState` (and, since 2026-12-18, `PostComments` and `CommentComposer`). Each in its own folder with a CSS module.
- ✅ Components are props-only (no service or mock imports). `ShareButton` disabled state has a keyboard-reachable tooltip. Media is responsive.

### 6. `feature/feed`
- `/feed` loads `getFeed()` and renders `PostCard`s with loading, empty and error states.
- The page has one `<h1>` "Feed" and a short subtitle. Posts are an ordered list (`<ol>`, newest first). Loading is announced by the skeleton's `role="status"` (no `aria-busy`, which could hold that announcement back).
- A failed load is thrown during render, so the route's `errorElement` (`RouteErrorPage`) shows it inside the layout, with the nav still usable.
- ✅ Each card shows the author (linking to their profile), text, media, timestamp, up to 2 comments, and like and share counts. Clicking the card opens `/posts/:postId`. Media controls don't navigate.

### 7. `feature/post-page`
- `/posts/:postId` with the full post, all media and all comments.
- A "Back to the feed" link (`<Link to="/feed">`; made context-aware by [stage-1-improvements §5](stage-1-improvements.md#5-context-aware-back-link)) sits above the post and stays visible while loading. The page's one `<h1>` is visually hidden ("<Author>’s post", or "Post" while loading), because the card's author line already shows the name.
- A failed load is thrown to the route's `errorElement`, as on the feed.
- ✅ `/posts/9999` shows not-found inside the layout. The share button is disabled with a tooltip on posts whose author has sharing disabled (unless the post overrides it with `allow`).

### 8. `feature/profile`
- `/users/:userId` with the cover image, avatar, name, handle, bio, instruments, genres, location, media gallery and the user's posts.
- The three requests (`getUserById`, `getPostsByUser`, `getUserMedia`) run in parallel in one memoized loader. While loading: a profile skeleton and two post skeletons.
- Header: a decorative cover (`alt=""`), the large avatar overlapping it (`alt="<Name>’s profile photo"`), the name as the page's `<h1>` (a "You" badge sits next to it, outside the heading, on the current user's profile), handle, bio, location, "Joined <Month Year>", and a "Sharing is off by default for <Name>’s posts" note when the user has sharing off ("by default" because a post can override it with `allow`). Instruments and genres are tag lists in a `<dl>`. At 1440px, the bio and facts sit beside the instruments and genres.
- Sections "Media" (the `Gallery`) and "Posts" (compact `PostCard`s, newest first), each an `<h2>` with a count. An empty section shows a compact `EmptyState`.
- ✅ `/users/9999` shows not-found. The gallery grid has 2, 3 or 4 columns across the breakpoints. A user with no media shows the empty state.

### 9. `feature/polish-a11y`
- A pass over all screens at 375, 768 and 1440px. Keyboard-only navigation. Contrast. `prefers-reduced-motion`. README and spec updates.
- ✅ Every acceptance criterion above is re-checked, nothing scrolls horizontally at any breakpoint, and there's no `console.*` and no dead code.
- Done. The final pass ran every screen (Feed, a post, two profiles and the three not-found cases) at 375, 768 and 1440px in Chrome, plus a 320px reflow check:
  - one `<h1>`, no skipped heading levels, the right document title, landmarks, and `alt` on every image
  - axe-core (WCAG 2.0/2.1/2.2 AA plus best practices) with no violations
  - Tab through every page: every stop has a visible focus ring, and none is hidden under the bottom tab bar
  - no text under 12px; no animations or transitions with `prefers-reduced-motion: reduce`
  - all 39 mock media URLs load
  - the earlier branch suites re-run on the merged code: routing and nav, services, feed, post and profile, including the empty and error states via stubbed builds
- The unused `Spinner` component was removed (every loading state uses `Skeleton`).

## 13. Out of scope (Stage 1)

> **Changed by [`stage-1-improvements.md`](stage-1-improvements.md):** creating opportunities, likes, shares and opportunity responses that save in memory (until reload), and automated tests are now in scope. The rest of this list still applies.
>
> **Changed again by [§14](#14-part-3-messaging--calls-opportunities-hub-and-calendars):** direct messages, calls (mock), events (as an opportunity type), the Opportunities hub with saving, statuses and the organizer side, the calendars with `.ics` export, read-only mock connections, a mock of the messaging privacy settings, and saving the demo's state in the browser are now in scope.

- Backend, API, database, auth, sessions and real users.
- Real uploads, creating or editing posts, and editing profiles. (Writing comments was moved into Stage 1 at the owner's request on 2026-12-18; see "Writing comments" below.)
- Likes and shares that persist (`LikeButton` may toggle locally; `ShareButton` doesn't share).
- Search, notifications, settings, connections, channels, events, feedback requests, direct messages, and anything else marked Stage 2+ in [`product.md`](product.md).
- PWA manifest and service worker, Capacitor, deployment and CI.
- Automated tests (unit and E2E). These are planned for Stage 2. Stage 1 is verified with the acceptance criteria above and the reviewer.

## 14. Part 3: Messaging & calls, Opportunities hub and Calendars

The third pass on Stage 1, after [`stage-1-improvements.md`](stage-1-improvements.md). The product behavior is in [`product.md` §12–§16](product.md#12-messaging--calls), and the cost research in [`research/messaging-opportunities-calendar.md`](research/messaging-opportunities-calendar.md). This section is the Stage 1 scope: what we build now, with mocks. Where it differs from earlier sections of this file or from `stage-1-improvements.md`, **this section wins**.

Still true: no backend, no real camera, microphone or network. Screens use services only; components take props only.

### 14.1 Scope and key decisions

| Area | In Stage 1 | Spec only (later) |
|---|---|---|
| **Demo foundation** | Mock current user, dev-only user switcher, relative mock dates, state saved in localStorage with "Reset demo data", time-zone helpers, dev-only tools | — |
| **Messaging** | Inbox with unread badges and requests, conversations, text, photo and voice messages, typing, Sent and Read, scripted replies, block, report, the messaging and calls part of privacy settings | Groups, push, server limits, a moderation queue |
| **Calls** | Mock outgoing and incoming calls, timer, mute, camera, end, call entries | Meeting links (Stage 2), real calls (decision gate) |
| **Opportunities hub** | The tab, list with search, filters and sort, the `event` type, statuses, deadline, capacity, apply/register/RSVP, withdraw, save | Ticketing, recurring events |
| **Organizer side** | **In Stage 1** (§14.5): edit, manage participants (approve, decline, waitlist), mark full or reopen, postpone, cancel | Messaging all participants |
| **Calendars** | Shared `Calendar` component, general calendar, My Calendar, `.ics` per item and for My Calendar | The subscribable feed (Stage 2) |
| **Notifications** | — | The hooks in product §15 (Stage 2) |

**Decisions this section relies on** (the owner approved the four marked ✓ on 2026-12-17, before branch 1):

1. **Events are the fifth opportunity type** (`event`, kinds show / workshop / open mic); jam sessions stay their own type (product §13.1).
2. ✓ **Gigs say "Apply"** instead of "I’m interested", because the organizer now approves applicants (product §13.2).
3. ✓ **Opportunity times move to UTC** `startsAt` / `endsAt` plus an IANA `timeZone`, replacing `eventDate` / `startTime` / `endTime` (product §16, §14.2 here). That rewrites part of the merged form, validation and tests.
4. ✓ **Read-only mock connections** are added (product §7), so "connections only" and message requests can work. Connections were Stage 2.
5. **The organizer mock is in Stage 1.** The scenarios need it (cancelling an event), and most of it reuses the create form.
6. **The call panel has no URL** (product §12.2).
7. ✓ **New runtime dependencies:** `date-fns`, `@date-fns/tz`, `ical-generator`, `@touch4it/ical-timezones` (all MIT or ISC; [research §5](research/messaging-opportunities-calendar.md#5-recommendations)).
8. **Dev tools in production builds:** off, unless the build sets `VITE_DEMO_TOOLS=true`. A separate e2e build sets it, so the scenarios can be tested; the other e2e builds and a plain `npm run build` ship without them (§14.2).

### 14.2 Demo foundation

**Current user and the user switcher**
- **Who "me" is:** `src/services/session.ts` holds the current user id. It starts as **`u1` (Lena Park, musician)**.
  - It replaces the `CURRENT_USER_ID` constant: `getCurrentUserId(): string`, `getCurrentUser(): Promise<User>`, `setCurrentUserId(id)` (dev only), `subscribeToSession(listener): Unsubscribe`.
  - Screens get the id through a `useCurrentUserId()` hook and pass it to components as props, as now.
  - In Stage 2, `session.ts` reads the signed-in user instead.
- **Demo personas:**
  - **Lena Park** (musician, `u1`)
  - **Marisol Vega** (organizer, new user `u11`: a promoter who runs The Lantern Room, a Brooklyn venue)
  - "Other users…" lists everyone else.
- **Switching user** re-mounts the route tree (a `key` on the router provider) without a page reload. The URL stays; every screen reloads its data as the new user. A short status message inside the dialog (the page behind it is inert) announces "Now viewing as Marisol Vega".

**Relative mock dates**
- Mock files don't contain fixed dates. They describe each date relative to "now": `daysFromNow(5, '20:00', 'America/New_York')` for opportunities, `ago({ hours: 3 })` for messages and posts.
- `seedDemoData(now)` in `src/services/demo/seed.ts` turns them into UTC ISO strings. Tests pass a fixed `now`.
- **Everything dated** moves to relative dates: posts, comments, likes, shares, opportunities, participations, messages and calls. The stage-1 §6 note about fixed dates no longer applies.

**Persistence and reset**
- The changeable data lives in the existing in-memory store, extended:
  - likes, shares
  - opportunities, participations, saved items
  - conversations, members, messages, calls
  - blocks, reports
  - privacy settings and the current user id
- **Saving:** after every change, the store is saved to `localStorage` under `melodyhub:demo:v1` as `{ version: 1, seededAt, currentUserId, data }`.
- **Loading:** at start-up, a valid snapshot is loaded. A missing, unreadable or old-version snapshot is re-seeded from today.
- **"Reset demo data"** (dev tools, with a confirmation):
  - clears the key, re-seeds from today, and re-mounts the route tree
  - sets the user back to Lena
  - announces "Demo data reset"
- **Storage limits:** photos sent in messages are stored as downscaled data URLs (longest side 1280px, JPEG, about 300 KB at most). If the browser's storage is full, the send fails with "Not sent: there's no space left to save this photo on this device." The dev tools also show "Storage is full or turned off" next to Reset. (The message itself doesn't mention the dev tools, because it also exists in builds without them.)
- **Not supported:** two tabs at once (the last write wins).
- **A save still in progress during a reset** is dropped (a new opportunity is refused), so nothing from the old data reaches the new copy.
- Unit tests use an in-memory adapter instead of `localStorage`.

**Time zones** (product §16)
- `src/utils/time.ts` (pure, using `date-fns` and `@date-fns/tz`):
  - `zonedToUtc(date, time, timeZone)` and `utcToZonedParts(iso, timeZone)`
  - `formatWhen(startsAt, endsAt, { viewerZone, eventZone })`: "Sat, Jan 9 · 8:00–11:00 PM", plus the venue time when the zones differ
  - `startOfDayIn(zone, iso)`, `isPast(iso, now)`
  - `viewerTimeZone()` (from `Intl`)
- **Opportunity migration:**
  - `eventDate`, `startTime` and `endTime` become `startsAt`, `endsAt` and `timeZone`.
  - The create and edit form keeps native date and time inputs, plus a **time zone** select. It defaults to the viewer's zone and lists the common zones first, then all of `Intl.supportedValuesOf('timeZone')`.
  - Validation checks "not in the past" in the chosen zone. An end time earlier than the start means the next day: an overnight gig (the owner's decision on 2026-12-21, check N.1; before that it was rejected). The same time as the start is rejected.
  - **A date now needs a start time** ("Choose a start time."), also for collaborations, because a stored time is an instant. A collaboration can still have no date at all.
  - The form sends the local date and times plus the zone (`LocalSchedule`); `createOpportunity` converts them to UTC.
  - `formatEventWhen` becomes a wrapper over `formatWhen`.
  - Existing tests are updated.
- **Tests cover:** a daylight-saving change (a New York event on the morning of 2027-03-14), a viewer in a different zone, and dates near midnight.

**Dev-only tools**
- A **"Demo" button** (in the top bar's right side on phones, clear of the tab bar and the message composer; bottom left from 768px) opens a **Demo tools** dialog:
  - "Viewing as" (the user switcher)
  - **Simulate incoming call**: voice or video, from a chosen user
  - **Reset demo data**
  - "Data generated on {date}"
- It's an accessible dialog (focus trapped, Escape closes) and is labelled as a demo tool.
- **Shown only when** `import.meta.env.DEV` is true or the build sets `VITE_DEMO_TOOLS=true`.
  - The component is loaded with a dynamic `import()` behind that condition, so a normal production build doesn't contain it.
  - A script checks that the normal build output doesn't include the dialog's unique title, "Demo tools": `scripts/check-no-demo-tools.mjs` runs at the end of `npm run build` (skipped when `VITE_DEMO_TOOLS=true`).

### 14.3 Routes and navigation

**New routes** (product §6):
- `/opportunities`
- `/opportunities/calendar`
- `/opportunities/:opportunityId/edit` and `/opportunities/:opportunityId/manage`
- `/me` (redirects to `/users/{currentUserId}`)
- `/me/calendar`
- `/messages` and `/messages/:conversationId`
- `/settings/privacy`, with only a "Messages and calls" section in Stage 1, plus the blocked users list. `/settings` itself is Stage 2, so in Stage 1 it's reached from your own profile ("Privacy settings") and from a conversation's menu

They follow the existing conventions: nested under `AppLayout`, with the same error element, `useDocumentTitle`, the context-aware Back link (stage-1-improvements §5), and Not Found for unknown ids.

**Access rules:**
- **The organizer-only routes** (`edit`, `manage`) show "Only the organizer can manage this opportunity" with a link to the opportunity when someone else opens them.
- **A conversation you're not in** shows Not Found.

**Navigation:**
- **Below 768px:** six bottom tabs: **Feed · Explore · Calendar · Create · Messages · Profile**. "Explore" is the Opportunities tab, shortened to fit; its name there is "Explore Opportunities", so voice control's "click Explore" works (WCAG 2.5.3), and from 768px it's "Opportunities". Calendar was added on 2026-12-18 at the owner's request; on the calendar it's the current tab, not Opportunities.
- **From 768px:** the top bar has Feed, Opportunities, Calendar, Messages and Profile, then the "Create an Opportunity" button.
- Between 768 and 1023px the button reads "Create" on screen (its accessible name stays "Create an Opportunity"), so the bar fits.
- **Messages** shows an unread badge: unread messages in accepted conversations plus one per pending request (product §12.1). It's visually a count; its accessible name is "Messages, 3 unread".
- **My Calendar** is reached from the hub's header ("My calendar") and from your own profile.

**Document titles:** "Opportunities", "Calendar", "My Calendar", "Messages", "{name} · Messages", "Edit: {title}", "Manage: {title}", "Privacy & Sharing".

### 14.4 Messaging and calls (Stage 1)

**Components** (props only):

| Component | Props | Used by |
|---|---|---|
| `ConversationListItem` | `conversation: ConversationSummary` (already from the current user's side) | Inbox |
| `MessageBubble` | `message` (a text, photo or voice message), `mine: boolean`, `senderName` (for screen readers), `status?: 'sending' \| 'sent' \| 'read' \| 'failed'`, `onRetry?` | Conversation |
| `CallEntry` | `call: Call`, `onCallBack?` (left out when calling isn't allowed; the header says why) | Conversation |
| `MessageComposer` | `onSend(draft)`, `onTyping(isTyping)`, `disabledReason?` (shown in place of the composer), `recipientName` (the field's label), `demoMedia` (sample photos and clips) | Conversation |
| `TypingIndicator` | `name: string` | Conversation |
| `CallPanel` | `call: CallWithPeer`, `direction: 'outgoing' \| 'incoming'`, `muted`, `cameraOn`, `onAccept`, `onDecline`, `onEnd`, `onToggleMute`, `onToggleCamera`, `remoteVideoUrl` (Stage 1: the sample clip) | `CallProvider` (in `AppLayout`) |
| `ReportDialog` | `targetLabel`, `onSubmit(reason, note)`, `onClose` | Conversation, Profile |
| `UnreadBadge` | `count: number` | NavBar, `ConversationListItem` |

**Behavior:**
- **Opening a conversation** loads its messages (newest 50, with "Load earlier" if there are more) and marks it read.
- **Sending text:**
  - The bubble shows **Sending…**, then **Sent** once the service resolves. Delays: 300–700 ms, as everywhere.
  - If the send fails, the bubble shows **Not sent · Retry**. The always-failing e2e build covers this.
- **Scripted replies** happen when the other person is a mock user and hasn't blocked you:
  1. after about 1 s your message shows **Read**
  2. at about 1.2 s **"{Name} is typing…"** appears
  3. at about 3 s their reply arrives (about 2 s after the typing indicator)

  Each mock user has a few reply lines, used in turn. The timings are constants in `src/services/demo/scripts.ts`, so tests can use fake timers. Replies are delivered through the conversation subscription, as a realtime service would deliver them.
- **Photo:** **Add photo** opens a choice of the demo sample photos or "Choose a file…" (an `<input type="file" accept="image/*">`, downscaled as in §14.2). No camera.
- **Voice message:** **Record** shows a simulated recording ("Recording… 0:03", with Stop and Cancel) and then sends a sample audio clip of that length. No microphone.
- **Message requests:**
  - **Recipient side:** a conversation from a non-connection shows a banner, "{Name} isn't a connection. Accept their message?", with **Accept**, **Delete** and **Block**.
  - **Sender side:** the composer is disabled after one message, with "You can send more once {name} accepts."
- **Blocking:**
  - The composer and call buttons are replaced by "You blocked {name} · Unblock".
  - Messages and calls to someone who blocked you fail with "This person isn't accepting messages".
- **Privacy settings** (`/settings/privacy`): who can message me, and who can call me (product §12.3). The services enforce them. The UI disables the matching buttons with the reason, the same pattern as the disabled Share button.

**Calls** (all simulated, no media access):
- `CallProvider` in `AppLayout` holds the active call and renders `CallPanel` as a modal overlay above every screen.
- **Outgoing:** "Calling…" for **3 s**, then connected.
- **Connected:**
  - The timer counts up.
  - **Mute** and **Camera** are UI state only.
  - In a video call, the "remote video" is the looping CC0 sample video, and your preview is a placeholder tile reading "Camera preview (demo)". In a voice call both sides show avatars.
- **Ending a call** adds a call entry ("Video call · 2:14").
- **Cancel** before the call connects gives "Cancelled".
- **Incoming** (dev tools): the incoming panel appears. If there's no conversation with the caller yet, one is created (accepted) so the call entry has somewhere to go.
  - **Accept** connects.
  - **Decline** adds "Declined".
  - No answer within 30 s adds "Missed voice call", and the inbox shows it unread.
- **Starting a call from a profile** opens (or creates) the conversation, then starts the call.
- **Profile additions:** **Message**, **Call** (Voice / Video), and a menu with **Block** and **Report** on other people's profiles, disabled with the reason when privacy settings or a block don't allow them. Your own profile gets "My calendar" and "Privacy settings" links.

**Implementation notes (branch 2, `feature/messaging-calls-mock`).** Decisions made while building, within the rules above:
- **Which actions can fail** on the failing build (`VITE_SIMULATE_FAILURE_RATE=1`): sending, accepting, deleting, blocking, unblocking, reporting, a privacy change and starting a call are simulated writes, and roll back with a message. Marking a conversation read, and answering, declining or ending a call, are local and never fail, so no one is stuck in a call.
- **Messages in an accepted conversation** keep working for both people whatever their "Who can message me" setting: the setting governs starting a conversation (product §12.3). A block still stops them.
- **Calls before any conversation:** a non-connection can't call, even with "Everyone", because the first contact is a message request.
- **Unread:** a missed call counts as unread; calls you answered, declined or made don't.
- **Calls in an accepted conversation:** always allowed in a conversation the callee started (product §12.3, "conversations you started keep working both ways"); otherwise the callee's "Who can call me" applies. A pending request allows no calls.
- **Blocking the sender of a pending request** also deletes the request. **Deleting** removes the conversation for both people (Stage 1 has no per-member hiding).
- **A conversation opened but never written in** stays out of both inboxes.
- **A call can't survive a refresh:** a call saved while ringing becomes missed, and a connected one ends, with its entry, when the app loads.
- **"Message {name}" on an opportunity** is hidden once its date has passed; the method is still named.
- **Seeded privacy settings:** Dmitri Volkov (`u4`) takes messages and calls from connections only; Maximiliana (`u8`) from nobody.

### 14.5 Opportunities hub and organizer side (Stage 1)

Built on the existing Opportunities code (stage-1-improvements §8), not replacing it.

- **Types and data** (product §7, §13):
  - `OpportunityType` gains `'event'` and `EventKind`.
  - The base gains `format` (`in_person`, `online` or `hybrid`), `onlineUrl?`, `startsAt`/`endsAt`/`timeZone`, `deadline?`, `capacity` (events), `waitlistEnabled`, `status`, `statusSource` and `statusNote?` (product §7).
  - `OpportunityInterest` becomes `Participation`, and `SavedItem` is added.
  - `OPPORTUNITY_TYPE_CONFIG` gains the event row and per-kind wording: show "RSVP", workshop and open mic "Register".
- **`OpportunityWithDetails`** gains:
  - `spots: { total: number | null; confirmed: number; waitlisted: number; pending: number }`
  - `myParticipation?: Participation`, `savedByMe: boolean`, `isMine: boolean`
  - and **drops** `interestedCount` and `interestedByCurrentUser`, which these replace. Button text per kind and status is in product §13.2.
- **Contact method `message`:** the opportunity page's "Message {name}" button opens the conversation (product §12.1), replacing the "Messaging arrives in a later stage" note.
- **Hub** (`/opportunities`, product §13.4):
  - an `<h1>` "Opportunities"
  - a search field
  - a filter bar (on phones, a "Filters" button opening a dialog)
  - active filter chips, the sort select, the result count ("12 opportunities")
  - the list of compact `OpportunityCard`s
  - links to "Calendar" and "My calendar"
  - An empty result shows "No opportunities match these filters" with "Clear filters".
- **Card and page additions:**
  - the status badge and notice
  - "Apply by {date}"
  - spots: "3 of 4 spots filled", or "12 going"
  - **Save** (a toggle with `aria-pressed`, optimistic with rollback, like Like)
  - the action from product §13.2, with withdraw
  - "Add to calendar" (`.ics`) on the page
  - An **apply dialog** offers an optional message (up to 500 characters) for applications.
- **Responding** is optimistic with rollback (the `useOptimisticToggle` pattern, generalized to a status), and the service enforces every rule:
  - a deadline that has passed
  - a full opportunity without a waitlist
  - a cancelled opportunity, or a postponement whose date isn't set yet
  - responding to your own opportunity
- **Organizer:**
  - **Create** (existing form): the event type card (with an event kind, a price that's information only, and a capacity or "no limit"), format, deadline, waitlist and time zone.
  - **Edit** (`/opportunities/:id/edit`): the same form, prefilled. Saving a new date when there are participants asks "Participants will see this as a postponement" and records it as one.
  - **Manage** (`/opportunities/:id/manage`): as product §13.5. Its tabs are in the URL (`?tab=pending`). Approve, Decline and Waitlist are optimistic with rollback. Postpone and Cancel open confirmation dialogs.
- **Automatic status rules** live in one pure function in `src/services/`: `nextOpportunityState(opportunity, participations)` returns `{ status, promotions }`.
  - It only changes **automatic** statuses (`statusSource: 'auto'`): full or waitlist when spots run out, open again when someone withdraws.
  - `promotions` lists waitlisted **registrations and RSVPs** to confirm when a spot opens, first come first served. Applications are promoted by the organizer.
  - Statuses the organizer set (`statusSource: 'organizer'`: a manual Full, postponed, cancelled) are returned unchanged.
  - The service applies it after every change.
- **"Remove from My Calendar"** (on cancelled items) calls `withdrawFromOpportunity` and `setOpportunitySaved(id, false)`; there's no separate function.

**Implementation notes (branch 3, `feature/opportunities-hub`).** Decisions made while building, within the rules above:
- **Writes apply when the "server" accepts them** (after the simulated latency); the screens update at once and roll back on failure. A response's button is `aria-disabled` while it saves, and the Manage page's People section is `aria-busy`.
- **Who may respond:** not the organizer, nothing cancelled, postponed without a date, past, after the deadline, or full without a waitlist. Applications are never promoted from the waitlist; registrations and RSVPs are, first come first served, when someone withdraws.
- **Withdrawing and responding again** reuses the row with a new time, so it goes to the back of the queue.
- **Editing locks the type.** A cancelled opportunity can't be edited. Changing the date of one with participants asks first, then saves it as a postponement that shows the old date.
- **Postponing with a new date** keeps the length, and drops a deadline that would fall after the new start. "Date to be announced" pauses responses.
- **Cancelling is final.** "N people will be notified" counts active participants and people who saved it, once each, without the organizer.
- **"Mark as full"** is an organizer status; **Reopen** (offered only then) hands the status back to the spot count. A postponement isn't reopened: postponing again with a date resumes responses.
- **Waitlisting a confirmed registration or RSVP** keeps that person waiting; the next in line takes the spot.
- **"Date to be announced"** shows instead of the old date, sorts with the undated ones, and never counts as past.
- **Editing after the deadline or date has passed:** the saved values may stay as they are; only new ones must be today or later. An undated collaboration postponed to a date takes the zone the date was chosen in.
- **The hub's date filters** apply on leaving the field or Enter, like Location. The empty state offers "Clear filters" (the search stays, as with "Clear all"), or "Clear search" when only a search is active.
- **Each Save button is named after its opportunity** for screen readers ("Save Late-night jazz showcase"), with the visible word first.
- **Save** isn't shown on your own opportunities. Saves and participations are separate: a cancelled one you saved shows its notice.
- **The feed** shows every opportunity, as before; the hub hides past ones unless "Show past" is on.
- **Left for branch 4:** the calendar links ("Calendar", "My calendar"), Add to calendar (.ics) and removing an item from My Calendar (done in branch 4, below).

### 14.6 Calendars (Stage 1)

**`Calendar` component** (`src/components/Calendar/`, props only):

```ts
export type CalendarView = 'month' | 'week' | 'agenda';
export interface CalendarItem {
  id: string;                 // unique per item, e.g. "o12" or "o12-deadline"
  opportunityId: string;
  kind: 'start' | 'deadline';  // when it happens, or its deadline
  title: string;
  startsAt: string | null;    // UTC ISO; null = "date to be announced"
  endsAt?: string;
  type: OpportunityType;      // icon and colour
  status: OpportunityStatus;  // cancelled → crossed out
  label?: CalendarLabel;      // My Calendar only: 'applied' | 'accepted' | 'registered' | 'going' | 'waitlisted' | 'declined' | 'saved' (product §14)
  notice?: string;            // "Cancelled by the organizer", "Moved from Sat, Jan 9"
  href: string;               // the opportunity page
}
export interface CalendarProps {
  items: CalendarItem[];
  view: CalendarView;
  date: string;               // 'YYYY-MM-DD' in the viewer's zone: the period shown
  timeZone: string;           // the viewer's zone (passed in, so tests can fix it)
  today: string;              // 'YYYY-MM-DD'
  onViewChange(view: CalendarView): void;
  onDateChange(date: string): void;
  period?: 'upcoming' | 'past';                 // agenda only: My Calendar's Upcoming / Past tabs
  onPeriodChange?(period: 'upcoming' | 'past'): void;  // both or neither
  renderItemActions?(item: CalendarItem): ReactNode;   // e.g. "Add to calendar"
  emptyMessage: string;
  label: string;              // accessible name, e.g. "Opportunities calendar"
}
```

- **Month:** a `role="grid"` table of weeks.
  - Arrow keys move between days; Home and End go to the week's ends; Page Up and Page Down change the month.
  - Today has `aria-current="date"`.
  - Each day lists up to 3 items, then "+2 more", which opens the agenda for that day.
- **Week:** seven columns with items in time order. Overlapping items stack; there's no hour grid in Stage 1.
- **Agenda:** a list grouped by day, with headings ("Today", "Tomorrow", "Sat, Jan 9"), and "Date to be announced" last. **The default below 768px:** when the URL has no `view`, the screen picks `agenda` below 768px and `month` from 768px (`matchMedia`, read once), and passes it in. The component itself has no breakpoint logic.
- **Every item** is a link to its opportunity, with a type icon, the time, the title, a status or label chip and its notice.
- **Cancelled items** are crossed out, with the cancellation text in their accessible name, not only in the styling.
- **Building the grids:** with `date-fns` ([research §5](research/messaging-opportunities-calendar.md#5-recommendations)). The date maths sits in `src/utils/calendarGrid.ts`, so it can move to Temporal later.
- **General calendar** (`/opportunities/calendar`): the hub's filters plus the calendar.
- **My Calendar** (`/me/calendar`):
  - label filter chips
  - Upcoming and Past
  - "Export my calendar"
  - an empty state: "Nothing here yet. Save or join an opportunity to see it here."
- **`.ics`:**
  - `calendarService.exportIcs(…)` returns `{ filename, content }`, built with `ical-generator` and `@touch4it/ical-timezones` as product §14.1 describes.
  - A small util, `downloadFile(name, content, type)`, turns it into a download in the screen. The browser-only part stays out of the services (product §4).
  - Filenames: `melodyhub-{slug}.ics` and `melodyhub-my-calendar.ics`.

**Writing comments (`feature/comments`, owner's request 2026-12-18).** Comments can be added, edited and deleted, saved in the demo store like every other write (`services/comments.ts`: `addComment`, `editComment`, `deleteComment`; Stage 2 keeps the signatures over the API).
- **Who:** anyone can comment. You edit and delete your own; a post's author can also delete others' comments on it, but not edit them. The rule is `commentPermissions` in `utils/comments.ts`; the service enforces it and the screens show the buttons from it.
- **Text:** trimmed, 1 to 1,000 characters; a counter shows from 900. Ctrl or Cmd + Enter posts; Enter is a new line.
- **Where:** a "Write a comment" field under the comments on the post page, and on each card in the feed and on profiles (the feed leaves out "No comments yet"). The card's "N comments" follows at once.
- **Saving:** a comment shows once it's saved (the button reads "Posting…" or "Saving…" meanwhile); on failure the text stays, with the reason. Each change is announced ("Comment posted", "Comment saved", "Comment deleted").
- **Editing** happens in place: focus moves into the field, Escape or Cancel closes it, and focus returns to Edit. An edited comment shows "(edited)"; saving the same text doesn't mark it.
- **Deleting** asks first ("Delete this comment?", quoting it); afterwards focus moves to the comment field.

**Status colours (`feature/calendar-tab-status-colors`, owner's request 2026-12-18).** Calendar items are coloured by status, not type; the type stays as the icon. Green: open. Gold: waitlist open. Blue: full, in each type's words ("Sold out" for events, "Replacement found" for replacements, "Filled" for gigs and collaborations, "Full" for jams). Plum: postponed. Brick: cancelled. Grey: past ("Date passed" once the day it ends is over, so an overnight show stays coloured; "Closed" for a deadline from its very minute); cancelled and postponed keep their colour when past. The colours are tokens (`--status-*`, each at least 4.5:1 as text on its tint), a legend sits above every view, and the status is always also in words: a chip in the week and agenda, and in month cells, which have no room for words, as a shape before the time from 768px (● open, ◐ waitlist, ■ sold out or filled, ◆ postponed, ✕ cancelled, ○ past; the legend shows the same shapes), with the words in each link's name. On phones a month cell shows only the item's icon in its status colour; the agenda, the phones' default view, shows the words.

**Implementation notes (branch 4, `feature/calendars`).** Decisions made while building, within the rules above:
- **Weeks start on Sunday.** The month grid shows the weeks the month touches (four to six); days from the next and previous months are shown muted and can hold items.
- **Days are the viewer's days:** each item falls on its start's date in the viewer's zone, and the screen fetches the UTC range of exactly the days shown (`daysToRange`), so nothing is fetched and then hidden.
- **The month grid** keeps one day focusable (a roving tab stop); only that day's items and "+N more" are in the tab order. Moving to a day in another month changes the month and keeps the focus. While the next period loads, the last one stays on screen (marked `aria-busy`) instead of a skeleton, so focus isn't lost.
- **On phones a month cell shows only the items' icons** (their full names stay for screen readers); from 768px, the start time and title, cut short. The dense grid's links and "+N more" are at least 24px (WCAG 2.5.8) rather than the app's usual 44px. Notices show in the week and agenda views, not in month cells. **The week view** stacks the days on phones and shows seven columns from 1024px.
- **"+N more"** opens the agenda at that month and focuses that day's heading. The general calendar's agenda lists the month shown; My Calendar's lists everything, split into Upcoming (today on, and "to be announced") and Past (newest first), without period navigation.
- **Deadlines are items of their own** ("Deadline: Apply for …", shown "Due 11:59 PM"). In My Calendar they appear only for saved items you haven't responded to.
- **Empty states** come from what's listed: Upcoming or Past with nothing in it says so ("Nothing coming up…", "Nothing in the past yet."). While the general calendar loads the next period, the last one stays dimmed and no empty message shows. After "Remove from My Calendar", focus moves to that day's heading (or the list's heading).
- **Labels and notices:** a participation's label wins over Saved. Cancelled items say "Cancelled by the organizer[: reason]", postponed ones "Moved from {date}" or "Postponed: new date to be announced". "Remove from My Calendar" (offered on cancelled items) withdraws you and unsaves it in one write.
- **The general calendar's filters** are the hub's, without "Show past" and the sort, and open from "Filters" at every width (the app's column is 640px, so the grid keeps the room). The hub's "Calendar" link carries its filters over.
- **`.ics`:** the UID is `{item id}@melodyhub`, so a re-import updates instead of duplicating; SEQUENCE is the seconds between publishing and the last change (to the opportunity or to my response), so it grows with every edit; STATUS is CANCELLED, TENTATIVE (applied or waitlisted) or CONFIRMED, and SEQUENCE also grows when my response changes (waitlisted to confirmed, say); "Not selected" items are left out of the export; cancelled events are titled "Cancelled: …". "Add to calendar" shows when an opportunity has a date or a deadline. Times are written in the opportunity's own zone (`TZDate` from `@date-fns/tz`, so ical-generator doesn't use the machine's zone) with one VTIMEZONE per zone. "To be announced" items are left out.
- **Zone definitions in the browser:** `@touch4it/ical-timezones` reads its zone files from disk (Node only), so `icsZones.ts` bundles them with `import.meta.glob`, and the writer (`icsWriter.ts`, with ical-generator) is imported only on export: about 26 KB gzipped, outside the main bundle. A zone with no file (16 legacy aliases such as `America/Buenos_Aires`) is written in UTC instead.
- **`exportIcs(target, { baseUrl })`** takes the app's address for the link back to each opportunity; the screen passes `window.location.origin` and turns the result into a download with `downloadFile`.

### 14.7 Services (the contract)

New and changed modules in `src/services/`, each exporting a typed interface (`MessagingService`, `CallService`, `OpportunitiesService`, `CalendarService`) that the Stage 1 functions implement. **Stage 2 swaps the implementations; signatures and screens stay.** Every async function keeps the simulated latency and returns copies.

**`messaging.ts`** (Stage 2: Supabase tables, Realtime channels, Storage)

| Function | Returns |
|---|---|
| `listConversations()` | `Promise<ConversationSummary[]>`: the other user, last message preview, `unreadCount`, `requestState` |
| `getConversation(id)` | `Promise<ConversationWithDetails \| null>` |
| `getMessages(conversationId, { before?, limit? })` | `Promise<Message[]>`, oldest first within the page |
| `openDirectConversation(userId)` | `Promise<ConversationSummary>`: existing or new; rejects with `MessagingPermissionError` (blocked, or their settings don't allow it) |
| `sendMessage(conversationId, draft)` | `Promise<Message>`; `draft` is `{ kind: 'text', text }` \| `{ kind: 'image', image }` \| `{ kind: 'audio', audio }` |
| `markConversationRead(id)` | `Promise<void>` |
| `setTyping(conversationId, typing)` | `void` (fire and forget; Stage 2: a Broadcast message) |
| `subscribeToConversation(id, onEvent)` | `Unsubscribe`. Events: `message.created`, `member.read`, `typing.changed`, `call.updated` |
| `subscribeToInbox(onEvent)` | `Unsubscribe`. Events: `inbox.changed` (unread total, a new conversation) |
| `acceptRequest(id)`, `deleteConversation(id)` | `Promise<void>` |
| `blockUser(userId)`, `unblockUser(userId)`, `getBlockedUsers()` | `Promise<…>` |
| `reportUser(userId, reason, note?)`, `reportMessage(messageId, reason, note?)` | `Promise<void>` |
| `getPrivacySettings()`, `updatePrivacySettings(patch)` | `Promise<PrivacySettings>` |

**`calls.ts`** (Stage 2 interim: meeting links; later: LiveKit)

| Function | Returns |
|---|---|
| `getCallCapabilities()` | `{ inAppCalls: boolean; meetingLinks: boolean }`: Stage 1 `{ true, false }`; Stage 2 interim `{ false, true }`. The UI shows "Voice/Video call" or "Start a video meeting" from this, with no other screen logic |
| `startCall(conversationId, type)` | `Promise<Call>` (status `ringing`) |
| `answerCall(id)`, `declineCall(id)`, `cancelCall(id)`, `endCall(id)` | `Promise<Call>` |
| `subscribeToCall(id, onUpdate)` | `Unsubscribe` |
| `subscribeToIncomingCalls(onCall)` | `Unsubscribe` |
| `setMicrophoneEnabled(id, on)`, `setCameraEnabled(id, on)` | `Promise<void>`: no-ops in Stage 1 (the UI holds the state); LiveKit track controls later |
| `startMeeting(conversationId)` | Stage 2 interim only: posts a `meeting_link` message and returns its URL |

**`opportunities.ts`** (extended; existing functions keep their names where unchanged)

| Function | Returns |
|---|---|
| `listOpportunities(query: OpportunityQuery)` | `Promise<OpportunityWithDetails[]>`: search, filters and sort (product §13.4). `getOpportunities()` stays for the feed |
| `getOpportunityById(id)`, `createOpportunity(input)` | as now, with the new fields |
| `updateOpportunity(id, input)` | `Promise<OpportunityWithDetails>`; organizer only; a date change with participants becomes a postponement |
| `setOpportunityStatus(id, change)` | `change`: `{ status: 'cancelled'; reason? }` \| `{ status: 'postponed'; startsAt?; endsAt?; reason? }` (no date = to be announced) \| `{ status: 'open' \| 'full' \| 'waitlist' }` |
| `respondToOpportunity(id, { message? })` | `Promise<Participation>`: the kind comes from the type; replaces `setOpportunityInterest` |
| `withdrawFromOpportunity(id)` | `Promise<Participation>` |
| `setOpportunitySaved(id, saved)` | `Promise<{ saved: boolean }>` |
| `getParticipants(id)` | `Promise<ParticipantWithUser[]>`; organizer only |
| `setParticipationStatus(participationId, status)` | `Promise<Participation>`; organizer only: `confirmed`, `declined` or `waitlisted` |

**`calendar.ts`**

| Function | Returns |
|---|---|
| `getCalendarItems({ from, to }, query)` | `Promise<CalendarItem[]>`: dated opportunities and deadlines in the range |
| `getMyCalendarItems({ from?, to?, labels? })` | `Promise<CalendarItem[]>` with labels (product §14), including the deadlines of items saved but not responded to |
| `exportIcs(target)` | `Promise<{ filename: string; content: string }>`; `target` is `{ opportunityId }` or `'mine'` |
| `getCalendarFeedUrl()` | **Stage 2 only** (not built now) |

**Also:** `session.ts` and `demo/` (§14.2). The demo functions `resetDemoData()` and `simulateIncomingCall(fromUserId, type)` are imported only by the dev tools.

### 14.8 Mock data and rules

All mock data stays in `src/mocks/`, typed, with relative dates (§14.2). Only `src/services/` imports it.

- **Users:** add **`u11` Marisol Vega** (organizer). Each user gets `whoCanMessage` and `whoCanCall`; at least one uses "connections only" and one "nobody".
- **Connections** (`connections.ts`, read-only): Lena is connected to `u2`, `u3`, `u5`, `u7` and `u11`, but not `u6`, who sends her a message request.
- **Opportunities: at least 20**, from 3 weeks ago to 2 months ahead, including the existing `o1`–`o10` (moved to relative dates):

  | Requirement | Minimum |
  |---|---|
  | Events | 6: 2 shows, 2 workshops, 2 open mics |
  | Each of the four musician types | 2 |
  | Organized by Marisol (`u11`) | 6 |
  | Online | 3 |
  | With a deadline | 5, one of them within 48 hours |
  | Status `full` / `waitlist` | 2 / 2 |
  | Status `postponed` | 2: one with a new date, one "to be announced" |
  | Status `cancelled` | 2 |
  | Past (date passed) | 3, for My Calendar's Past tab |
  | In a different time zone (e.g. Berlin, Los Angeles) | 2 |
  | Long title and long description (edge case) | 1 |

- **Named items the scenarios use** (§14.9):
  - **"Late-night jazz showcase"**: a show by Marisol, in the next 2 weeks, with room left, one other person going, and **nobody saving it**. After Lena's RSVP, cancelling it notifies 2 people (participants and savers, counted once: product §15).
  - **A workshop** Lena hasn't saved.
  - **An open mic** Lena is registered for and has **not** saved (so unregistering removes it from My Calendar).
- **Participations: at least 25.**
  - **Lena:** a confirmed registration, a confirmed RSVP, a pending application, a waitlisted registration, a declined application, and an RSVP to a cancelled event.
  - **Marisol's opportunities:** at least 5 pending applicants to manage, and one event exactly one spot from full.
- **Saved items:** at least 3 for Lena, one of them on something she also joined.
- **Conversations: at least 6** for Lena, each with 8–40 messages over the past weeks, covering:
  - 2 with unread messages
  - one with a photo and a voice message
  - completed and missed call entries
  - a request from `u6`
  - one with Marisol about a gig
  - one with **Kofi Mensah** (`u2`, the Messaging scenario) and one with **Sofia Reyes** (`u3`, the incoming call)
  - one with a long message and a long name (`u9`)
  - Marisol has at least 3 conversations, so the organizer view isn't empty.
- **Scripted replies:** at least 3 lines for each user Lena can message.
- **Demo media** (`demoMedia.ts`): 6 sample photos (Picsum seeds) and 3 audio clips (SoundHelix), all checked to load.
- **Integrity tests** (extend `mocks.test.ts`):
  - every count above is met
  - every id referenced exists
  - automatic statuses agree with participations (`nextOpportunityState` returns each `auto` opportunity's stored status and no promotions)
  - the seeded data spans the expected window for any `now`

### 14.9 Mock scenarios (click-through)

Run on `npm run dev`, which shows the dev tools, from fresh data (**Demo → Reset demo data**). Each scenario is also an e2e test.

**Messaging**
1. Open **Messages**. The tab shows an unread badge; two conversations are bold with unread counts, and one sits under **Requests**.
2. Open the conversation with **Kofi Mensah**, type "Are you free for a session Friday?" and press Enter. It shows **Sending…**, then **Sent**.
3. About a second later it shows **Read**, then **"Kofi is typing…"**, and about 2 seconds later his reply arrives.
4. **Add photo → choose a sample photo → Send.** The photo appears in the conversation.
5. Press **Video call**. The call panel opens (scenario "Calls" continues from here).

**Calls**
1. The panel shows "Calling Kofi…" and connects after 3 seconds.
2. The timer runs. **Mute** and **Camera** toggle, and their labels and icons change.
3. Press **End** after a while. The conversation shows a **"Video call · m:ss"** entry with the real length (for example "Video call · 2:14").
4. **Demo → Simulate incoming call → Voice, from Sofia Reyes.** The incoming panel appears. **Accept**: it connects; End it. Simulate again and **Decline**: Sofia's conversation shows "Declined".

**Opportunities and calendars** (as Lena, the musician)
1. **Opportunities** tab → filter **Type: Event** → open **"Late-night jazz showcase"** (a show by Marisol) → **RSVP**. The button shows **Going**.
2. Open another opportunity (a workshop) → **Save**. The button shows **Saved**.
3. Open **Calendar** (the general calendar), month view: find both on their dates. Switch to the agenda view: they're there too.
4. Open **My Calendar**: the show is labelled **Going** and the workshop **Saved**.
5. **Demo → Viewing as: Marisol Vega.** Open the showcase → **Manage** → **Cancel event**, reason "Venue flooded" → confirm ("2 people will be notified").
6. **Demo → Viewing as: Lena Park.** **My Calendar** shows the showcase **crossed out**, with "Cancelled by the organizer: Venue flooded".
7. Open an event Lena is registered for (a seeded open mic) → **Unregister**. It disappears from My Calendar.
8. **Export my calendar** downloads `melodyhub-my-calendar.ics`. On an opportunity page, **Add to calendar** downloads one item's file.
9. **Refresh** the page: the RSVP, the save, the cancellation and the messages are all still there. **Demo → Reset demo data**: everything returns to the seeded state, with dates relative to today.

### 14.10 Tests

The same tools and rules as stage-1-improvements §9.

- **Unit:**
  - relative-date seeding
  - time-zone conversion and formatting (daylight saving, other zones, midnight)
  - persistence: save, load, version mismatch, a full-storage error
  - `nextOpportunityState`, and every rule in §14.5
  - query filtering and sorting
  - privacy, blocks and requests
  - scripted reply timing, with fake timers
  - the call state machine
  - `.ics` output: UID, `TZID` with a `VTIMEZONE`, `STATUS:CANCELLED`, deadlines as separate events
- **Component:**
  - `Calendar`: each view, keyboard navigation, crossed-out items, the upcoming/past split
  - `MessageBubble` states, `MessageComposer`, `CallPanel` controls and focus
  - the dev tools dialog
  - the hub filters
- **e2e:**
  - every §14.9 scenario as a test
  - axe and layout checks (320, 375, 768, 1440px) on each new screen
  - Back and Forward with filters in the URL
  - the failing build: message send, respond, save and manage actions roll back with a message
  - a check that a build without `VITE_DEMO_TOOLS` doesn't contain "Demo tools"
  - The e2e build sets `VITE_DEMO_TOOLS=true`, and tests start from cleared `localStorage`.
- **Clock:** tests fix "now" (`vi.setSystemTime`, Playwright's `page.clock`), and seeding uses it.
- **`specs/stage-1-checks.md`:** each branch adds its rows, with the same rules (PASS only when a check ran).

### 14.11 Branch plan and acceptance criteria

Each branch follows the `CLAUDE.md` work cycle (lint, typecheck, tests, build, e2e, the reviewer, a PR). Branch 0 is this spec.

0. **`docs/messaging-opportunities-calendars-spec`**: product.md §12–§16 and the updated diagrams, this section, and the research file.

1. **`feature/demo-foundation`**
   - `session.ts`, `useCurrentUserId`, persona `u11`, the dev tools dialog (switcher, reset, and a placeholder for incoming calls until branch 2)
   - localStorage persistence and reset
   - relative dates for all existing mock data
   - `src/utils/time.ts`, and the opportunity time migration (§14.2), with the form's time zone select
   - ✅ **Done when:**
     - switching user changes "me" everywhere without a reload
     - a like, share or opportunity response survives a refresh, and Reset restores the seed
     - all mock dates are relative (a test seeds at two different "now"s)
     - time-zone tests pass, including daylight saving
     - a normal production build has no dev tools
     - every existing test still passes, updated to the new fields

2. **`feature/messaging-calls-mock`**
   - The types, mocks and `messaging.ts`/`calls.ts` from §14.4, §14.7 and §14.8
   - the inbox and conversation screens, the Messages tab with its badge, scripted replies, photo and voice messages, requests, block, report, the privacy page section
   - the profile additions: Message, Call, Block and Report on other profiles; "Privacy settings" on your own
   - `CallProvider` and `CallPanel`; incoming calls in the dev tools
   - ✅ **Done when:**
     - the Messaging and Calls scenarios (§14.9) pass as e2e tests
     - unread counts agree between the tab, the inbox and the conversation
     - people who are blocked, or whose settings don't allow it, can't be messaged or called (except replies in conversations they started), with the reason shown
     - the call panel traps focus and every control is labelled
     - a failed send shows "Not sent · Retry"
     - axe and layout checks pass on the new screens

3. **`feature/opportunities-hub`**
   - The `event` type and new fields, `Participation`, `SavedItem`, statuses, `nextOpportunityState`
   - the hub with search, filters and sort in the URL; card and page additions; respond, withdraw and save
   - the organizer side: edit, manage, postpone, cancel
   - 20+ opportunities and the participations from §14.8
   - ✅ **Done when:**
     - steps 1, 2 and 5 of the Opportunities scenario pass as e2e tests, plus the Unregister action in step 7 (steps 3, 4, 6 and the My Calendar part of 7 need branch 4)
     - every status from product §13.3 looks and behaves as specified (unit- and component-tested)
     - filters survive Back, Forward and refresh
     - organizer-only routes refuse other users
     - rollback works on the failing build

4. **`feature/calendars`**
   - The `Calendar` component, the general calendar, My Calendar, `calendar.ts`, and `.ics` export
   - ✅ **Done when:**
     - the whole Opportunities and calendars scenario passes as an e2e test, including the download and the refresh
     - month, week and agenda work by keyboard, with agenda the default below 768px
     - cancelled and postponed items show their notices
     - the `.ics` files pass the unit tests and import into a calendar app (checked by hand once, and recorded in stage-1-checks)

**Note:** branch 3 is the largest. The owner chose to keep it as one branch (2026-12-17).

### 14.12 Out of scope for part 3

- Group conversations, push notifications, real-time across browsers or devices, server-side limits and moderation.
- Real calls, meeting links, and camera or microphone access.
- The Notifications screen (product §15 hooks are spec only).
- The subscribable calendar feed.
- Recurring events, ticketing, payments.
- Creating connections (they're read-only mocks).
