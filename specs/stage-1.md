# MelodyHub — Stage 1 Spec (frontend + mocks)

> A follow-up pass, [`stage-1-improvements.md`](stage-1-improvements.md), extends this spec (opportunities, optimistic UI, fallback avatars, tests). Where the two differ, the follow-up wins.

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

No other runtime dependencies without the project owner's approval. In particular: no UI kit, no state library, and no data-fetching library. A small custom `useAsync` hook is enough for Stage 1.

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
| `/feed` | **Feed** | A list of posts, newest first. Each shows the author (avatar and name, linking to their profile), text, media, timestamp, a few comments (the first 2), and like and share counts. Clicking a post opens it (the card links to `/posts/:postId`). Media controls, the author link and buttons don't trigger that navigation. |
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
export interface Comment { id: string; postId: string; authorId: string; text: string; atSeconds?: number; createdAt: string; }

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
| `PostCard` | `post: PostWithDetails`, `variant: 'compact' \| 'full'`. Compact: a stretched link opens the post, several photos show as a 2-column grid of square tiles placed after the post's other media, and the first 2 comments plus "View all N comments". Full: photos at full size, and a "Comments" section with every comment | Feed (compact), Profile (compact), Post (full) |
| `PostHeader` | `author: User`, `createdAt: string`, `nameId?: string` (the id of the author's name, which labels the post's `<article>`) | `PostCard` |
| `MediaAttachment` | `media: MediaAttachment` (picks a player by `type`) | `PostCard` |
| `AudioPlayer` | `src: string`, `title?: string`, `posterUrl?: string`, `durationSeconds: number`, `alt: string` | `MediaAttachment` |
| `VideoPlayer` | `src: string`, `posterUrl?: string`, `width: number`, `height: number`, `alt: string`, `title?: string` (shown as a caption) | `MediaAttachment` |
| `ImageViewer` | `src: string`, `alt: string`, `width: number`, `height: number`, `fit?: 'contain' \| 'cover'` | `MediaAttachment`, `Gallery`, `PostCard` (photo grid) |
| `CommentList` | `comments: CommentWithAuthor[]`, `totalCount: number`, `postId?: string` (shows a "View all N comments" link when truncated) | `PostCard` |
| `CommentItem` | `comment: CommentWithAuthor` | `CommentList` |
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
- `Avatar`, `Timestamp`, `MediaAttachment`, `AudioPlayer`, `VideoPlayer`, `ImageViewer`, `LikeButton`, `ShareButton`, `CommentItem`, `CommentList`, `PostHeader`, `PostCard`, `Gallery`, `Skeleton` and `EmptyState`. Each in its own folder with a CSS module.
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

- Backend, API, database, auth, sessions and real users.
- Real uploads, creating or editing posts, editing profiles, and writing comments.
- Likes and shares that persist (`LikeButton` may toggle locally; `ShareButton` doesn't share).
- Search, notifications, settings, connections, channels, events, feedback requests, direct messages, and anything else marked Stage 2+ in [`product.md`](product.md).
- PWA manifest and service worker, Capacitor, deployment and CI.
- Automated tests (unit and E2E). These are planned for Stage 2. Stage 1 is verified with the acceptance criteria above and the reviewer.
