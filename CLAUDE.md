# CLAUDE.md — standing instructions for MelodyHub

MelodyHub is a social network for musicians. One responsive React + TypeScript single-page app serves phones and desktops; native apps come later via Capacitor. **We are in Stage 1: frontend only, with mock data.** There is no backend, database or auth.

## 1. Specs are the source of truth

- **Before starting any task, read [`specs/product.md`](specs/product.md), [`specs/stage-1.md`](specs/stage-1.md) and [`specs/stage-1-improvements.md`](specs/stage-1-improvements.md)** (the follow-up pass, which wins where they differ).
- Build what the spec says, no more and no less. Anything marked Stage 2+ is out of scope, even if it seems easy to add.
- **If the code and the spec disagree, or the spec is unclear or silent: stop and ask the owner.** Don't guess, and don't drift quietly.
- When a decision changes, update the spec and `README.md` **in the same PR** as the code that follows from it.

## 2. Work cycle (every task)

1. **Start from an up-to-date `main`**: `git switch main && git pull --ff-only`.
2. **Create a branch**: `feature/<name>` for app work, using the names from the branch plans in `specs/stage-1.md` §12 and §14.11, and `specs/stage-1-improvements.md` §11. Use `fix/<name>` for bug fixes and `docs/<name>` for docs-only changes. One branch per task.
3. **Implement in small commits.** Each commit is one logical step and leaves the build working. Use the commit format in §4.
4. **Run the checks and tests, and fix until they pass**:
   ```bash
   npm run lint
   npm run typecheck
   npm test            # unit and component tests (Vitest)
   npm run build
   npm run test:e2e    # browser tests (Playwright, uses the installed Chrome)
   ```
   New behavior gets tests: unit or component tests next to the code (`*.test.ts(x)`), and browser tests in `e2e/` for flows across screens.
5. **Run the `code-reviewer` subagent** (`.claude/agents/code-reviewer.md`) on the branch:
   - Fix every **Must fix**.
   - Fix **Should fix** items, or explain in the PR why not.
   - Re-run the checks, and re-run the reviewer if the fixes weren't trivial.
6. **Push and open a PR**: `git push -u origin <branch>`, then `gh pr create`. The PR body must have:
   - **What changed**: a bulleted summary.
   - **Spec mapping**: which sections and acceptance criteria of `specs/stage-1.md` this PR satisfies, each one checked off.
   - **Checks**: lint, typecheck, test, build and e2e results, plus the reviewer outcome (what was fixed and what was deferred, with reasons).
   - **How to verify**: routes to open and breakpoints to check.
7. **Wait for the owner's approval before merging.** Never merge your own PR, never push to `main`, and never force-push a branch with an open PR without asking first.

The ⏸ checkpoints in the project brief still apply: when the owner asks you to pause, report what you did and wait.

## 3. Architecture rules (non-negotiable)

- **Components receive data through props only.** Anything in `src/components/` must never import from `src/mocks/` or `src/services/`.
- **Only `src/services/` touches `src/mocks/`.** Screens in `src/routes/` get data through service functions such as `getFeed()`, `getPostById()` and `getUserById()`, usually via the `useAsync` hook, and pass it down as props. ESLint's `no-restricted-imports` rule enforces this; never disable it.
- **Service signatures are a contract.** In Stage 2 only their internals change. Don't add screen-specific shortcuts that would break that.
- **Sharing logic lives in one place**: `canShare` in `src/services/`. Components only read `post.canShare`.
- **One folder per component, with its styles**:
  ```
  src/components/PostCard/
  ├── PostCard.tsx
  ├── PostCard.module.css
  └── index.ts          // export { PostCard } from './PostCard';
  ```
- **No `any`**, explicit or implicit. Also no `as any`, no `@ts-ignore`, and no `@ts-expect-error` without a comment explaining why. Prefer `unknown` plus narrowing, discriminated unions (e.g. `MediaAttachment['type']`), and `satisfies`.
- **Mobile-first CSS**: base styles target 375px, then add `@media (min-width: 768px)` and `@media (min-width: 1440px)`. Never use `max-width` media queries for layout.
- No new runtime dependencies without the owner's approval.

## 4. Coding conventions

**Naming**
| Thing | Convention | Example |
|---|---|---|
| Components and their files and folders | PascalCase | `PostCard/PostCard.tsx` |
| Route screens | PascalCase + `Page` | `src/routes/FeedPage/FeedPage.tsx` |
| Hooks | camelCase with a `use` prefix | `useAsync.ts` |
| Services | camelCase, verb first | `getPostById` in `src/services/posts.ts` |
| Types and interfaces | PascalCase, no `I` prefix | `User`, `PostWithDetails` |
| Mock files | camelCase plural, one per entity | `src/mocks/users.ts` |
| CSS module classes | camelCase | `.postHeader`, `.isActive` |
| Constants | UPPER_SNAKE_CASE | `FEED_COMMENT_PREVIEW = 2` |

**TypeScript and React**
- Use named exports only; no default exports, except where a tool requires one (e.g. a Vite config).
- Write function components, with props typed as an `interface <Name>Props` next to the component.
- Import types with `import type`.
- Use `<Link>` and `<NavLink>` for internal navigation, never `<a href>` or `window.location`.
- No `console.*`, commented-out code, unused exports, or `TODO` without an issue or spec reference.
- Accessibility basics:
  - semantic elements (`<article>`, `<nav>`, `<main>`, `<button>`)
  - `alt` on every image
  - keyboard-operable controls with a visible `:focus-visible` ring

**CSS**
- Use CSS Modules (`*.module.css`), one per component.
- Global styles live only in `src/styles/`: `tokens.css` (custom properties for colors, spacing, radii, font sizes and breakpoints) and `global.css` (reset and base styles).
- Use tokens (`var(--space-3)`), not magic numbers.
- Use `rem` for type and spacing. Touch targets are at least 44×44px.
- Respect `prefers-reduced-motion`.

**Commits**: [Conventional Commits](https://www.conventionalcommits.org).
```
<type>(<optional scope>): <imperative summary, ≤ 72 chars>

<optional body: what and why>
```
Types: `feat`, `fix`, `docs`, `style`, `refactor`, `chore`, `test`. Examples:
- `feat(feed): render posts with PostCard`
- `fix(share-button): keep tooltip reachable by keyboard`
- `docs(spec): record decision on gallery column count`

## 5. Project layout

```
src/
├── main.tsx
├── app/          # router, AppLayout
├── routes/       # screens: FeedPage, PostPage, ProfilePage, NotFoundPage, RouteErrorPage
├── components/   # reusable, props-only components
├── services/     # data access layer: the ONLY code that imports mocks
├── mocks/        # mock data, one file per entity
├── types/        # entity interfaces and view models
├── hooks/        # useAsync and other shared hooks
├── utils/        # pure helpers: format.ts, cx.ts (no data access)
└── styles/       # tokens.css, global.css
```

## 6. Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server at http://localhost:5173 |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npm run build` | Production build |
| `npm run preview` | Serve the build (use it to check deep links and refresh) |
| `npm test` | Unit and component tests (Vitest + Testing Library, jsdom) |
| `npm run test:watch` | The same, re-running on change |
| `npm run test:e2e` | Browser tests (Playwright) against a fresh production build. Uses the installed Google Chrome, so no browser download |
