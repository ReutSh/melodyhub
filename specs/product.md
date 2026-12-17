# MelodyHub — Product Spec (all stages)

> This spec covers the whole product across all stages. What we build right now is in [`stage-1.md`](stage-1.md).
> If the code and this spec disagree, the spec wins until the project owner decides otherwise, and then the spec is updated.

## 1. Vision

MelodyHub is where musicians **share their work, get better, and find each other**. It's a social network built around music: audio, video and photos are first-class content, not attachments. Feedback, collaboration and live events are part of the core, not extras.

**Goals**
- Make it easy to post and listen to work in progress (a demo, a riff, a rehearsal clip) on any device.
- Turn feedback into a real feature, with structured feedback requests and timestamped comments on audio and video.
- Help musicians connect by instrument, genre, location and shared channels.
- Respect creators: the author decides whether their posts can be shared.

**Non-goals (for now)**: music distribution or streaming royalties, selling tickets or merch, and DAW-style editing.

## 2. Target users

| Persona | Needs |
|---|---|
| **Solo musician / singer-songwriter** | Share demos, get honest feedback, build a following |
| **Band** | A shared presence, gig announcements, rehearsal clips |
| **Producer / beatmaker** | Show off work, find vocalists and players to collaborate with |
| **Music teacher** | Post lessons, run a channel for students, give feedback |
| **Fan / listener** | Discover local and emerging musicians, follow, comment and share |

## 3. Core concepts

| Concept | Description | Stage |
|---|---|---|
| **User / Profile** | A musician or listener. Name, avatar, cover image, bio, instruments, genres, location, a media gallery and privacy settings. | 1 (read-only) |
| **Post** | Text plus zero or more media attachments. Belongs to an author, and optionally to a channel. | 1 (read-only) |
| **Media attachment** | `audio`, `video` or `image`. Audio and video have a duration and an optional cover or poster image. | 1 |
| **Comment** | Text on a post. Optionally anchored to a timestamp in the audio or video (`atSeconds`). | 1 (read-only) |
| **Like** | A user likes a post. | 1 (display only) |
| **Share** | A user re-shares a post to their own feed, with an optional caption. Only allowed if the author allows sharing (see [§8](#8-sharing-is-opt-in)). | 1 (display only) |
| **Connection** | Follow (one-way) or connect (mutual, accepted). | 2 |
| **Channel** | A music channel with a topic (e.g. "Jazz Guitar Licks"), owners, members and posts. | 3 |
| **Feedback request** | A post that asks for critique, with specific questions (e.g. "Is the mix too muddy?") and an open/closed status. | 3 |
| **Opportunity** | A structured request for musicians: a gig, a collaboration, a jam session or a replacement (sub). It has a location, how many musicians and which roles are needed, paid or unpaid with the amount (always paid for replacements), and a contact method. Gigs, jams and replacements have a date and time; collaborations may not. Others respond with a type-specific button ("I’m interested", "Apply", "Join the jam", "Apply to sub"). Unlike an **Event** (a public happening with RSVPs), it asks for musicians. See [stage-1-improvements §8](stage-1-improvements.md#8-musician-opportunities). | 1 (create, in memory) |
| **Event** | A gig, jam, workshop or livestream with a date, venue or link, host, and RSVPs. | 3 |
| **Notification** | Likes, comments, shares, connection requests, event reminders and feedback replies. | 2 |
| **Direct message** | One-to-one and small-group conversations. | 3 |

## 4. Mobile & desktop strategy

### One responsive codebase

There is **one React + TypeScript codebase**. It's a single-page app that adapts its layout to the screen:

- **Phone (from 375px)**: one column, a bottom tab bar, and media at full width.
- **Tablet (from 768px)**: a top navigation bar and a wider centered column.
- **Desktop (from 1440px)**: a top or side navigation bar, a centered feed column, and room for side panels in later stages.

CSS is written mobile-first: the base styles target phones, and `min-width` media queries add the larger layouts.

### Native iOS / Android apps: options compared

| | **PWA** | **Capacitor** | **React Native** |
|---|---|---|---|
| Reuses our React web code | 100% | ~100% (same build, wrapped in a native shell) | Low: UI rewritten with RN primitives; only logic and types are shared |
| App Store / Play Store presence | Play: yes (TWA). iOS: no | Yes, both | Yes, both |
| Background audio (key for music) | Unreliable on iOS | Yes, via native plugins | Yes |
| Push notifications | iOS 16.4+ only, and only when added to the home screen; limited | Full native push | Full native push |
| Camera / mic / file upload | Basic browser APIs | Native plugins (camera, filesystem, media capture) | Native modules |
| Native look & performance | Web | Web UI in a native WebView; fine for feeds and media | Best |
| Extra effort on top of the web app | Very low | Low | High (a second UI codebase) |

### Recommendation: **Capacitor**, with PWA basics first

1. **Stage 1–2**: ship a good responsive web app with PWA basics (a manifest and installable icons). This costs almost nothing.
2. **Stage 3+**: wrap the same Vite build with **Capacitor** to publish real iOS and Android apps.

**Why Capacitor:**
- It reuses the whole React codebase, so we don't build the UI twice. For a small team that's the deciding factor.
- It covers what a PWA can't do well on iOS, and that matters most for a music app: **background audio playback**, reliable **push notifications**, and **native media capture and upload**.
- It gives us an App Store and Play Store presence.
- Our UI is mostly feeds, media players and forms, which run well in a WebView. We don't need React Native's native rendering.

**Revisit this if** we later need heavy real-time audio (multitrack recording, low-latency monitoring). That could justify native modules or React Native for specific screens.

**What this means for the code now:**
- No browser-only assumptions in the services layer.
- Use relative routes.
- Make touch targets at least 44×44px.
- Keep media playback inside `AudioPlayer` and `VideoPlayer`, so they can later be swapped for native-backed versions.

## 5. Screen map

Every screen, labeled with the stage it ships in. Arrows show the main navigation. The global nav (Feed, Search, Create, Notifications, Profile) is available from every signed-in screen, so it isn't drawn from each one.

```mermaid
flowchart TD
  classDef s1 fill:#d1fae5,stroke:#059669,color:#064e3b
  classDef s2 fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef s3 fill:#fef3c7,stroke:#d97706,color:#78350f

  Login["Login / Signup<br/>/login · /signup<br/>Stage 2"]:::s2
  Feed["Feed<br/>/feed<br/>Stage 1"]:::s1
  Post["Post<br/>/posts/:postId<br/>Stage 1"]:::s1
  Profile["Profile<br/>/users/:userId<br/>Stage 1"]:::s1
  NotFound["Not Found<br/>*<br/>Stage 1"]:::s1
  Opportunity["Opportunity<br/>/opportunities/:opportunityId<br/>Stage 1"]:::s1
  CreateOpportunity["Create an Opportunity<br/>/opportunities/new<br/>Stage 1"]:::s1
  EditProfile["Edit Profile<br/>/users/:userId/edit<br/>Stage 2"]:::s2
  Create["Create / Upload Post<br/>/new<br/>Stage 2"]:::s2
  Search["Search / Discover<br/>/search<br/>Stage 2"]:::s2
  Notifs["Notifications<br/>/notifications<br/>Stage 2"]:::s2
  Settings["Settings<br/>/settings<br/>Stage 2"]:::s2
  Privacy["Privacy & Sharing<br/>/settings/privacy<br/>Stage 2"]:::s2
  Channels["Channels list<br/>/channels<br/>Stage 3"]:::s3
  Channel["Channel page<br/>/channels/:channelId<br/>Stage 3"]:::s3
  Events["Events list<br/>/events<br/>Stage 3"]:::s3
  Event["Event page<br/>/events/:eventId<br/>Stage 3"]:::s3
  Feedback["Feedback requests<br/>/feedback<br/>Stage 3"]:::s3
  FeedbackItem["Feedback request<br/>/feedback/:requestId<br/>Stage 3"]:::s3
  Inbox["Messages inbox<br/>/messages<br/>Stage 3"]:::s3
  Thread["Conversation<br/>/messages/:conversationId<br/>Stage 3"]:::s3

  Login --> Feed
  Feed -->|open post| Post
  Feed -->|open opportunity| Opportunity
  Feed -->|create| CreateOpportunity
  CreateOpportunity -->|publish| Opportunity
  Feed -->|author| Profile
  Post -->|author / commenter| Profile
  Profile -->|post| Post
  Profile -->|own profile| EditProfile
  Profile -->|message| Thread
  NotFound -->|back to feed| Feed

  Feed --> Create
  Feed --> Search
  Feed --> Notifs
  Search --> Profile
  Search --> Post
  Search --> Channel
  Search --> Event
  Notifs --> Post
  Notifs --> Profile
  Notifs --> Event
  Profile --> Settings
  Settings --> Privacy

  Feed --> Channels
  Channels --> Channel
  Channel --> Post
  Channel --> Create
  Feed --> Events
  Events --> Event
  Event --> Profile
  Feed --> Feedback
  Feedback --> FeedbackItem
  FeedbackItem --> Post
  Create -->|ask for feedback| FeedbackItem
  Feed --> Inbox
  Inbox --> Thread
```

Legend: green = Stage 1, blue = Stage 2, amber = Stage 3+.

## 6. Route table (all stages)

| Route | Screen | Stage | Auth required |
|---|---|---|---|
| `/` | Redirect to `/feed` | 1 | No (Stage 2+: redirects to `/login` when signed out) |
| `/feed` | Feed | 1 | Stage 2+: yes |
| `/posts/:postId` | Post | 1 | No (public posts) |
| `/users/:userId` | Profile | 1 | No |
| `*` | Not Found | 1 | No |
| `/opportunities/:opportunityId` | Opportunity | 1 | No |
| `/opportunities/new` | Create an Opportunity | 1 (in memory) | Stage 2+: yes |
| `/login` | Login | 2 | No |
| `/signup` | Signup | 2 | No |
| `/users/:userId/edit` | Edit Profile | 2 | Yes (owner only) |
| `/new` | Create / Upload Post | 2 | Yes |
| `/search` | Search / Discover (`?q=&type=users\|posts\|channels\|events`) | 2 | No |
| `/notifications` | Notifications | 2 | Yes |
| `/settings` | Settings (account) | 2 | Yes |
| `/settings/privacy` | Privacy & Sharing settings | 2 | Yes |
| `/channels` | Channels list | 3 | No |
| `/channels/:channelId` | Channel page | 3 | No (private channels: members only) |
| `/events` | Events list | 3 | No |
| `/events/:eventId` | Event page (e.g. `/events/12`) | 3 | No |
| `/feedback` | Feedback requests | 3 | Yes |
| `/feedback/:requestId` | Feedback request | 3 | Yes |
| `/messages` | Direct messages inbox | 3 | Yes |
| `/messages/:conversationId` | Conversation | 3 | Yes (participants only) |

IDs in URLs are opaque strings (e.g. `u1`, `p12`). A URL with an ID that doesn't exist shows that screen's not-found state, not a crash.

## 7. Data model

### Entities

Types are TypeScript-style. `id` is a string, and timestamps are ISO-8601 strings.

**User**
| Field | Type | Notes |
|---|---|---|
| id | string | |
| name | string | Display name |
| handle | string | Unique, e.g. `@lena.keys` |
| avatarUrl | string? | Initials are shown when missing |
| coverUrl | string? | A gradient is shown when missing |
| bio | string? | |
| instruments | string[] | e.g. `["piano", "vocals"]` |
| genres | string[] | |
| location | string? | City or region |
| allowSharing | boolean | **Privacy setting.** Default `false`. See [§8](#8-sharing-is-opt-in) |
| createdAt | string | |

**Post**
| Field | Type | Notes |
|---|---|---|
| id | string | |
| authorId | string → User | |
| channelId | string? → Channel | Stage 3 |
| text | string | |
| media | MediaAttachment[] | 0..n, ordered |
| sharingOverride | `'inherit' \| 'allow' \| 'deny'` | Default `'inherit'` |
| likeCount, commentCount, shareCount | number | Denormalized counts |
| createdAt | string | |

**MediaAttachment**
| Field | Type | Notes |
|---|---|---|
| id | string | |
| postId | string → Post | |
| type | `'audio' \| 'video' \| 'image'` | |
| url | string | |
| title | string? | e.g. the track name |
| durationSeconds | number? | audio and video |
| posterUrl | string? | Video poster or audio cover art |
| width, height | number? | Images and video |
| alt | string | Required for images; a description for audio and video |

**Comment**: `id`, `postId`, `authorId`, `text`, `atSeconds?` (timestamped feedback), `parentId?` (replies, Stage 2), `createdAt`.

**Like**: `id`, `postId`, `userId`, `createdAt`. Unique on (`postId`, `userId`).

**Share**: `id`, `postId`, `userId`, `caption?`, `createdAt`.

**Connection** (Stage 2): `id`, `followerId`, `followeeId`, `status: 'following' | 'pending' | 'connected'`, `createdAt`.

**Channel** (Stage 3): `id`, `ownerId`, `name`, `description`, `coverUrl`, `visibility: 'public' | 'private'`, `createdAt`.
**ChannelMember**: `channelId`, `userId`, `role: 'owner' | 'moderator' | 'member'`, `joinedAt`.

**FeedbackRequest** (Stage 3): `id`, `postId`, `questions: string[]`, `status: 'open' | 'closed'`, `createdAt`.

**Event** (Stage 3): `id`, `hostId`, `channelId?`, `title`, `description`, `kind: 'gig' | 'jam' | 'workshop' | 'livestream'`, `startsAt`, `endsAt?`, `venue?`, `onlineUrl?`, `coverUrl`.
**EventRSVP**: `eventId`, `userId`, `status: 'going' | 'interested'`.

**Notification** (Stage 2): `id`, `userId`, `type`, `actorId`, `targetType`, `targetId`, `readAt?`, `createdAt`.

**Conversation** (Stage 3): `id`, `createdAt`. **ConversationParticipant**: `conversationId`, `userId`. **Message**: `id`, `conversationId`, `senderId`, `text`, `media?`, `createdAt`, `readAt?`.

### ER diagram

```mermaid
erDiagram
  USER ||--o{ POST : writes
  USER ||--o{ COMMENT : writes
  USER ||--o{ LIKE : gives
  USER ||--o{ SHARE : makes
  USER ||--o{ CONNECTION : "follows (follower)"
  USER ||--o{ CONNECTION : "is followed (followee)"
  POST ||--o{ MEDIA_ATTACHMENT : contains
  POST ||--o{ COMMENT : has
  POST ||--o{ LIKE : receives
  POST ||--o{ SHARE : receives
  COMMENT ||--o{ COMMENT : "replies to"
  CHANNEL ||--o{ POST : contains
  CHANNEL ||--o{ CHANNEL_MEMBER : has
  USER ||--o{ CHANNEL_MEMBER : joins
  USER ||--o{ CHANNEL : owns
  POST ||--o| FEEDBACK_REQUEST : "asks for"
  USER ||--o{ EVENT : hosts
  CHANNEL ||--o{ EVENT : "hosts (optional)"
  EVENT ||--o{ EVENT_RSVP : has
  USER ||--o{ EVENT_RSVP : gives
  USER ||--o{ NOTIFICATION : receives
  CONVERSATION ||--o{ CONVERSATION_PARTICIPANT : has
  USER ||--o{ CONVERSATION_PARTICIPANT : "takes part"
  CONVERSATION ||--o{ MESSAGE : contains
  USER ||--o{ MESSAGE : sends

  USER {
    string id PK
    string name
    string handle UK
    string avatarUrl
    string coverUrl
    string bio
    string_list instruments
    string_list genres
    string location
    boolean allowSharing
    datetime createdAt
  }
  POST {
    string id PK
    string authorId FK
    string channelId FK
    string text
    string sharingOverride "inherit | allow | deny"
    int likeCount
    int commentCount
    int shareCount
    datetime createdAt
  }
  MEDIA_ATTACHMENT {
    string id PK
    string postId FK
    string type "audio | video | image"
    string url
    string title
    int durationSeconds
    string posterUrl
    string alt
  }
  COMMENT {
    string id PK
    string postId FK
    string authorId FK
    string parentId FK
    string text
    int atSeconds
    datetime createdAt
  }
  LIKE {
    string id PK
    string postId FK
    string userId FK
    datetime createdAt
  }
  SHARE {
    string id PK
    string postId FK
    string userId FK
    string caption
    datetime createdAt
  }
  CONNECTION {
    string id PK
    string followerId FK
    string followeeId FK
    string status
  }
  CHANNEL {
    string id PK
    string ownerId FK
    string name
    string visibility
  }
  CHANNEL_MEMBER {
    string channelId FK
    string userId FK
    string role
  }
  FEEDBACK_REQUEST {
    string id PK
    string postId FK
    string_list questions
    string status
  }
  EVENT {
    string id PK
    string hostId FK
    string channelId FK
    string title
    string kind
    datetime startsAt
    string venue
  }
  EVENT_RSVP {
    string eventId FK
    string userId FK
    string status
  }
  NOTIFICATION {
    string id PK
    string userId FK
    string type
    string actorId FK
    string targetId
    datetime readAt
  }
  CONVERSATION {
    string id PK
    datetime createdAt
  }
  CONVERSATION_PARTICIPANT {
    string conversationId FK
    string userId FK
  }
  MESSAGE {
    string id PK
    string conversationId FK
    string senderId FK
    string text
    datetime createdAt
  }
```

## 8. Sharing is opt-in

A post can be shared **only if its author allows it**. Authors control this at two levels.

### Model

- **User-level privacy setting** `User.allowSharing: boolean`. It defaults to **`false`**, so sharing is opt-in. It's edited in Settings → Privacy & Sharing (Stage 2).
- **Per-post override** `Post.sharingOverride: 'inherit' | 'allow' | 'deny'`. It defaults to `'inherit'`, and is set when creating or editing a post (Stage 2).

### Rule

```ts
function canShare(post: Post, author: User): boolean {
  if (post.sharingOverride === 'allow') return true;
  if (post.sharingOverride === 'deny') return false;
  return author.allowSharing; // 'inherit'
}
```

This function lives in `src/services/` (Stage 1) and is also enforced on the server (Stage 2+). The UI never re-implements it.

### UI behavior

| Case | Share button | Share count |
|---|---|---|
| Sharing allowed | Enabled. Stage 1: shows a "Sharing coming in Stage 2" message or a local-only increment. Stage 2+: opens the share dialog | Shown |
| Sharing **not** allowed | **Shown but disabled**: greyed out, `aria-disabled="true"`, not activatable. A tooltip on hover and keyboard focus, with the same text as its accessible description, reads **"The author has disabled sharing"** | Still shown (existing shares stay visible) |

- A disabled button that stays visible tells users why they can't share, which a hidden button wouldn't. So **disabled with a tooltip** is the default. The tooltip must be reachable by keyboard, so the button stays focusable and uses `aria-disabled`, not the `disabled` attribute.
- If an author turns sharing off later, existing shares stay, but no new shares are allowed. Stage 2 decides whether already-shared copies stay visible. That's an open question.
- The author always sees their own share settings on their posts (Stage 2).

## 9. Stage roadmap

| Stage | Scope | Highlights |
|---|---|---|
| **Stage 1: Frontend + mocks** | Responsive SPA with mock data, read-only | Feed, Post, Profile and Not Found. Audio, video and image media. Like and share counts. Share respects `allowSharing`. Typed service layer ready for a real API. Follow-up pass: musician opportunities (create, browse, respond), optimistic likes, shares and responses (in memory), fallback avatars, and automated tests. |
| **Stage 2: Backend + DB + auth** | Real persistence and users | API and database. Signup, login and sessions. Profile editing. Create and upload posts with real media storage. Likes, comments and shares that write data. Connections (follow/connect). Search and discover. Notifications. Settings, including privacy and sharing. Server-side `canShare`. PWA manifest. |
| **Stage 3+: Community features** | Collaboration and real time | Music channels. Feedback requests with timestamped comments. Events with RSVP. Direct messages. Capacitor iOS and Android apps with background audio and push. Moderation and reporting. |

## 10. Open questions

- Should a share keep showing if the author later sets `allowSharing` to `false`? (Stage 2)
- Should comments also be opt-in per author? (Stage 2)
- Should channels support paid or private membership? (Stage 3+)

## 11. Visual design

**Mood: fine and inviting.** The palette is smoky green, mixed with warm ivory and champagne gold. It aims to feel calm and warm, like a good acoustic room, never loud. The same look applies to the web app and, later, the native apps.

| Role | Color | Token | Use |
|---|---|---|---|
| Smoky green | `#46614F` | `--color-brand` | Primary actions, links, the active nav state, the logo tile, the focus ring |
| Smoky green, deep | `#38503F` | `--color-brand-hover` | Hover and pressed states |
| Sage mist | `#E4EBE1` | `--color-brand-soft` | Active nav pill, soft highlights |
| Warm ivory | `#F8F4EA` | `--color-bg` | Page background |
| Ivory white | `#FFFDF7` | `--color-surface`, `--color-on-brand` | Cards, the header, text on green |
| Champagne gold | `#C9AE74` | `--color-accent` | **Decorative only**: the logo note, the active-tab marker, hairlines, highlights |
| Pale champagne | `#F3EAD3` | `--color-accent-soft` | Text selection, soft gold backgrounds |
| Antique gold | `#7D5F28` | `--color-accent-text` | Gold *text* (e.g. the 404 number), dark enough for AA |
| Forest ink | `#25302A` | `--color-text` | Body text |
| Moss gray | `#5F665C` | `--color-text-muted` | Secondary text |
| Linen | `#E6DDCB` | `--color-border` | Borders and dividers |
| Faded sage | `#9A9C8F` | `--color-text-disabled` | Disabled controls only. Exempt from WCAG contrast, never for readable text |
| Garnet | `#A8473F` | `--color-like` | Like state |
| Brick | `#A33A2F` | `--color-danger` | Errors and destructive actions |
| Smoky green | `#46614F` | `--color-focus` | Focus ring (the same green as `--color-brand`) |

**Rules**
- **Accessibility first.** Every text color meets WCAG AA (at least 4.5:1) on both ivory backgrounds, except `--color-text-disabled`, which marks disabled controls only. The focus ring and state indicators (such as the active-tab marker, in antique gold) meet at least 3:1. Champagne gold `#C9AE74` is too light for text or indicators on ivory, so those use `--color-accent-text`. Selected text uses the dark text color on pale champagne.
- **Typography.** Headings and the wordmark use a refined serif at regular weight (`--font-serif`: `'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif`). Body text and UI use the system sans-serif. Both are system fonts, so there's nothing to download.
- **Restraint.** Gold is an accent, not a fill. Use thin lines, small marks and highlights. Green carries the actions.
- All colors live in `src/styles/tokens.css`. Components use the tokens and never hard-code hex values. The one exception is `theme-color` in `index.html` (and the favicon), which can't read CSS variables, so keep it in sync with `--color-brand`.
