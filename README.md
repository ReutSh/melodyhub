# MelodyHub

**A social network for musicians.** Share your work (audio, video, photos), run music channels, ask for feedback, connect with other musicians, and comment, like, and share.

MelodyHub runs on **phones and computers**: a responsive web app today, with native iOS and Android apps later. All of them come from one React codebase.

> **Status: Stage 1 complete** (frontend only). There's no backend, database, or auth yet. All data comes from mock files in `src/mocks/`, read through `src/services/`, with a short simulated delay. The backend, sign-up and log-in arrive in Stage 2. See the [roadmap](specs/product.md#9-stage-roadmap).

## Screens

Run `npm run dev` and open http://localhost:5173. You're browsing as the mock user Lena Park (`u1`).

| Screen | URL | Try |
|---|---|---|
| Feed | `/feed` (`/` redirects here) | Posts and musician opportunities, newest first. Click a card to open it. Play audio or video, like a post or respond to an opportunity without leaving the feed |
| Post | `/posts/:postId` | Write a comment under any post (also from the feed); **Edit** and **Delete** your own, and on your own posts delete anyone's. `/posts/p1` (your post) for all comments, two of them timestamped, `/posts/p2` for a post whose author has sharing off (hover or focus the Share button), `/posts/p5` for a post that allows sharing anyway |
| Profile | `/users/:userId` | `/users/u1` (or `/me`) for your own profile, `/users/u5` for a profile with sharing off and a 4-item gallery. Other profiles have **Message**, **Call** and a menu with **Block** and **Report**: `/users/u8` accepts no new messages or calls, `/users/u4` only from connections |
| Opportunities | `/opportunities` | The **Opportunities** tab: search, filters (type, genre, location, online or in person, dates, past ones) and sort, all kept in the URL. On phones the filters open from **Filters**. Try `/opportunities?type=event` |
| Opportunity | `/opportunities/:opportunityId` | `/opportunities/o11` to RSVP to a show, `/opportunities/o7` to apply (with a message) to a replacement, `/opportunities/o13` to unregister from an open mic, `/opportunities/o14` (cancelled), `/opportunities/o19` (postponed), `/opportunities/o17` (full). **Save** bookmarks any of them |
| Calendar | `/opportunities/calendar` | The **Calendar** tab. Items are coloured by status (open, waitlist, sold out or filled, postponed, cancelled, past), with a legend: every dated opportunity and deadline in a month, week or agenda view, with the hub's filters. View and date are in the URL (`?view=week&date=2027-01-15`). On phones the agenda is the default; in the month grid the arrow keys move between days and Page Up and Down change the month |
| My Calendar | `/me/calendar` | **My calendar** in the hub's header or on your profile: what you applied to, registered or RSVPed for, and what you saved, each labelled (Going, Registered, Saved…). Filter by label, switch Upcoming and Past, **Export my calendar** as an `.ics` file, and **Remove from My Calendar** on cancelled ones. **Add to calendar** on an opportunity downloads just that one |
| Manage and Edit | `/opportunities/:opportunityId/manage`, `/edit` | Organizer only: view as Marisol Vega (Demo tools) and open `/opportunities/o18/manage` to approve, waitlist or decline applicants, mark it full, postpone or cancel. Anyone else sees "Only the organizer can manage this opportunity" |
| Messages | `/messages` | The **Messages** tab, with an unread badge. Two unread conversations, and a message request from Sam O'Brien under **Requests** |
| Conversation | `/messages/:conversationId` | `/messages/cv-kofi`: send a message and Kofi reads it, types and replies. **Add photo** (sample photos or a file), **Record voice message** (simulated: no microphone), **Voice call** and **Video call** (simulated: no camera). `/messages/cv-sam` for a request to accept, delete or block |
| Privacy & Sharing | `/settings/privacy` | Who can message you and who can call you, and the people you've blocked. Linked from your own profile |
| Create an Opportunity | `/opportunities/new` | The **Create** tab (phones) or the **Create an Opportunity** button (tablet and up). Pick a type: the fields change with it. Publishing opens the new opportunity, which also tops the feed |
| Not found | any other URL | `/posts/9999`, `/users/9999`, `/opportunities/nope` or `/nope` |

On phones (below 768px) the navigation is a bottom tab bar. From 768px it's a top bar.

Likes, shares, responses and saves, new and edited opportunities, calendar removals, organizer decisions, messages, calls, blocks and privacy settings update instantly; comments show once they're saved (a moment later). All of it is saved in your browser (there's no backend yet), so it survives a reload. The mock data's dates are relative to the day it was generated: on your first visit, events fall in the coming weeks.

**Demo tools** (in `npm run dev`, or a build made with `VITE_DEMO_TOOLS=true npm run build`): the **Demo** button (top right on phones, bottom left from 768px) lets you view the app as another user (Lena Park, a musician, or Marisol Vega, an organizer), **simulate an incoming call** (voice or video, from anyone), and **reset the demo data** to a fresh copy dated from today. A normal production build leaves them out, and `npm run build` checks that. The saved copy isn't refreshed when the mock files change: after editing `src/mocks/` (or switching branches), use **Reset demo data**.

If a save fails, the button goes back to how it was and says so. To try that, start the app with some saves failing on purpose: `VITE_SIMULATE_FAILURE_RATE=0.5 npm run dev` (0 to 1, the share of saves that fail).

## Specs

The specs are the source of truth for what gets built.

| Document | What it covers |
|---|---|
| [`specs/product.md`](specs/product.md) | The whole product, all stages: vision, mobile strategy, screen map, routes, data model, sharing rules, roadmap |
| [`specs/stage-1.md`](specs/stage-1.md) | What we build now: stack, routes, entities, mocks, services, components, branch plan, acceptance criteria |
| [`specs/stage-1-improvements.md`](specs/stage-1-improvements.md) | The Stage 1 follow-up pass: edge-case data, fallback avatars, context-aware navigation, micro-animations, optimistic UI, musician opportunities and automated tests |
| [`specs/stage-1-checks.md`](specs/stage-1-checks.md) | The Stage 1 verification record: every requirement, how it was checked, and PASS, FAIL or NOT TESTED |
| [`specs/research/messaging-opportunities-calendar.md`](specs/research/messaging-opportunities-calendar.md) | Cost research for real-time messaging, voice and video calls and calendar UI, with recommendations |
| [`CLAUDE.md`](CLAUDE.md) | Standing instructions and the work cycle for the coding agent |

## Tech stack

| Layer | Choice |
|---|---|
| Build tool | [Vite](https://vite.dev) |
| UI | [React](https://react.dev) 19 |
| Language | TypeScript ~6.0, `strict` mode (pinned until typescript-eslint supports TS 7) |
| Routing | [React Router](https://reactrouter.com) 8, as a single-page app with a URL per screen |
| Styling | CSS Modules, mobile-first, with global design tokens |
| Linting | ESLint (typescript-eslint strict type-checked, react-hooks, react-refresh) |
| Testing | [Vitest](https://vitest.dev) + Testing Library for unit and component tests, [Playwright](https://playwright.dev) + axe-core for browser tests |
| Data (Stage 1) | Mock data in `src/mocks/` with dates relative to today, served by async functions in `src/services/` and saved in the browser's `localStorage` |
| Dates | [`date-fns`](https://date-fns.org) and [`@date-fns/tz`](https://github.com/date-fns/tz): times stored in UTC with the event's time zone, shown in the viewer's |
| Native apps (later) | [Capacitor](https://capacitorjs.com) wrapping the same web app (see [product spec](specs/product.md#4-mobile--desktop-strategy)) |

## Getting started

You need Node.js 20.19+ or 22.12+ (Vite's requirement).

```bash
npm install          # install dependencies
npm run dev          # start the dev server at http://localhost:5173
npm run lint         # ESLint
npm run typecheck    # tsc -b (type-check only, no output)
npm run build        # production build into dist/ (and a check that the demo tools aren't in it)
npm run preview      # serve the production build locally
npm test             # unit and component tests (Vitest)
npm run test:e2e     # browser tests (Playwright; needs Google Chrome installed)
```

## Folder structure

```text
melodyhub/
├── README.md
├── CLAUDE.md                  # agent instructions & work cycle
├── specs/
│   ├── product.md             # full product spec (all stages)
│   ├── stage-1.md             # current stage spec
│   ├── stage-1-improvements.md # Stage 1 follow-up pass
│   ├── stage-1-checks.md      # Stage 1 verification record
│   └── research/              # cost and technology research
├── .claude/
│   └── agents/
│       └── code-reviewer.md   # read-only review subagent
├── e2e/                       # Playwright browser tests
├── scripts/                   # build checks
├── public/                    # static assets
└── src/
    ├── main.tsx               # entry point
    ├── app/                   # App, router, AppLayout and the dev-only DemoTools
    ├── routes/                # one folder per screen (FeedPage, PostPage, ProfilePage, NotFoundPage, RouteErrorPage)
    ├── components/            # one folder per reusable component (tsx + module.css + index.ts)
    ├── services/              # data access layer: the only code that touches mocks (demo/ seeds and saves them)
    ├── mocks/                 # mock data, one file per entity
    ├── types/                 # TypeScript interfaces for the entities
    ├── hooks/                 # shared React hooks
    ├── utils/                 # small pure helpers (formatting, class names)
    ├── test/                  # shared test setup and helpers (unit tests sit next to their code)
    └── styles/                # global CSS and design tokens
```

## Branching workflow

- `main` always builds. Nobody commits to it directly.
- Every task gets its own branch from an up-to-date `main`:
  - `feature/<name>` for app work
  - `docs/<name>` for specs and documentation
  - `fix/<name>` for bug fixes
- Commit in small steps using [Conventional Commits](https://www.conventionalcommits.org): `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `style:`, `test:`.
- Before opening a PR:
  1. Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` and `npm run test:e2e`. All must pass.
  2. Run the `code-reviewer` subagent and fix what it finds.
- Open a PR with `gh pr create`. The description says what changed and how it maps to the spec.
- A PR is merged only after the project owner approves it.

The full cycle is in [`CLAUDE.md`](CLAUDE.md).
