# MelodyHub — Product Spec (all stages)

> This spec covers the whole product across all stages. What we build right now is in [`stage-1.md`](stage-1.md). Cost research for messaging, calls and calendars is in [`research/messaging-opportunities-calendar.md`](research/messaging-opportunities-calendar.md).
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
| **Comment** | Text on a post. Optionally anchored to a timestamp in the audio or video (`atSeconds`). Anyone can comment; you edit and delete your own, and a post's author can also delete others' comments on it. | 1 (written in the demo since 2026-12-18; on the server in Stage 2) |
| **Like** | A user likes a post. | 1 (display only) |
| **Share** | A user re-shares a post to their own feed, with an optional caption. Only allowed if the author allows sharing (see [§8](#8-sharing-is-opt-in)). | 1 (display only) |
| **Connection** | Follow (one-way) or connect (mutual, accepted). | 2 |
| **Channel** | A music channel with a topic (e.g. "Jazz Guitar Licks"), owners, members and posts. | 3 |
| **Feedback request** | A post that asks for critique, with specific questions (e.g. "Is the mix too muddy?") and an open/closed status. | 3 |
| **Opportunity** | Anything a musician can take part in, in one hub ([§13](#13-opportunities-hub)). Four types ask for musicians (gig, collaboration, jam session, replacement); the fifth, **event** (a show, workshop or open mic), is something you attend. Each has an organizer, a date or deadline when relevant, a location or online format, a capacity, a status (open, full, waitlist, postponed, cancelled) and a type-specific action (Apply, Join the jam, RSVP, Register). See [stage-1-improvements §8](stage-1-improvements.md#8-musician-opportunities) for the original four types. | 1 (mock, saved in the browser) |
| **Participation** | One person's application, registration or RSVP for an opportunity, with a status (pending, confirmed, waitlisted, declined, withdrawn) that the organizer manages. | 1 (mock) |
| **Saved item** | A bookmarked opportunity, independent of participation. | 1 (mock) |
| **Calendar** | A general calendar of every dated opportunity and deadline, and a personal one (My Calendar) of what I applied to, registered for or saved, with `.ics` export ([§14](#14-calendars)). | 1 (mock); subscribable feed in 2 |
| **Event** | **Merged into Opportunity** as the `event` type ([§13.1](#131-how-events-fit-in)). There's no separate Event entity. | — |
| **Notification** | Likes, comments, shares, connection requests, messages, missed calls, participation changes, opportunity changes and deadline reminders ([§15](#15-notification-hooks)). | 2 |
| **Direct message** | One-to-one conversations with text, photos and voice messages, typing and read states ([§12](#12-messaging--calls)). Groups later. | 1 (mock), 2 (real); groups 3+ |
| **Call** | A one-to-one voice or video call, with call history in the conversation ([§12.2](#122-calls)). | 1 (mock); meeting links in 2; real calls are a separate decision ([§12.4](#124-roadmap-real-calls-are-a-separate-decision)) |
| **Block / Report** | Blocking a user, and reporting a user or a message ([§12.3](#123-privacy--safety)). | 1 (mock), 2 (stored); moderation 3+ |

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

Every screen, labeled with the stage it ships in. Arrows show the main navigation.

**Main navigation** (from Stage 1, part 3): **Feed · Opportunities · Calendar · Create · Messages · Profile**. Calendar opens the general calendar (§14); added at the owner's request on 2026-12-18. On phones it's the bottom tab bar, with Create as the raised tab and the Opportunities tab labelled "Explore" to fit six tabs (named "Explore Opportunities" there); from 768px it's the top bar, with "Create an Opportunity" as a button. The Messages tab shows the unread count. Search and Notifications join in Stage 2 (in the top bar, and as header icons on phones). The navigation is available from every screen, so it isn't drawn from each one. The call panel is an overlay over any screen, not a screen ([§12.2](#122-calls)).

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
  Hub["Opportunities hub<br/>/opportunities<br/>Stage 1"]:::s1
  GenCal["General calendar<br/>/opportunities/calendar<br/>Stage 1"]:::s1
  Opportunity["Opportunity<br/>/opportunities/:opportunityId<br/>Stage 1"]:::s1
  CreateOpportunity["Create an Opportunity<br/>/opportunities/new<br/>Stage 1"]:::s1
  EditOpportunity["Edit opportunity<br/>/opportunities/:opportunityId/edit<br/>Stage 1 (organizer)"]:::s1
  Manage["Manage participants<br/>/opportunities/:opportunityId/manage<br/>Stage 1 (organizer)"]:::s1
  MyCal["My Calendar<br/>/me/calendar<br/>Stage 1"]:::s1
  Inbox["Messages inbox<br/>/messages<br/>Stage 1"]:::s1
  Thread["Conversation<br/>/messages/:conversationId<br/>Stage 1"]:::s1
  Call(["Call panel (overlay, no URL)<br/>Stage 1 mock"]):::s1
  Privacy["Privacy & Sharing<br/>/settings/privacy<br/>Stage 1: messaging & calls part · Stage 2: all"]:::s1
  EditProfile["Edit Profile<br/>/users/:userId/edit<br/>Stage 2"]:::s2
  Create["Create / Upload Post<br/>/new<br/>Stage 2"]:::s2
  Search["Search / Discover<br/>/search<br/>Stage 2"]:::s2
  Notifs["Notifications<br/>/notifications<br/>Stage 2"]:::s2
  Settings["Settings<br/>/settings<br/>Stage 2"]:::s2
  Channels["Channels list<br/>/channels<br/>Stage 3"]:::s3
  Channel["Channel page<br/>/channels/:channelId<br/>Stage 3"]:::s3
  Feedback["Feedback requests<br/>/feedback<br/>Stage 3"]:::s3
  FeedbackItem["Feedback request<br/>/feedback/:requestId<br/>Stage 3"]:::s3

  Login --> Feed
  Feed -->|open post| Post
  Feed -->|open opportunity| Opportunity
  Feed -->|author| Profile
  Post -->|author / commenter| Profile
  Profile -->|post| Post
  Profile -->|message| Thread
  Profile -->|call| Call
  Profile -->|own profile| EditProfile
  Profile -->|own profile| MyCal
  NotFound -->|back to feed| Feed

  Hub -->|open| Opportunity
  Hub -->|calendar| GenCal
  Hub -->|my calendar| MyCal
  Hub -->|create| CreateOpportunity
  GenCal -->|open item| Opportunity
  MyCal -->|open item| Opportunity
  CreateOpportunity -->|publish| Opportunity
  Opportunity -->|organizer| Profile
  Opportunity -->|message organizer| Thread
  Opportunity -->|owner: edit| EditOpportunity
  Opportunity -->|owner: manage| Manage
  EditOpportunity -->|save| Opportunity
  Manage -->|participant| Profile

  Inbox -->|open| Thread
  Thread -->|voice / video| Call
  Thread -->|name| Profile
  Thread -->|block, report| Privacy

  Feed --> Create
  Feed --> Search
  Feed --> Notifs
  Search --> Profile
  Search --> Post
  Search --> Channel
  Search --> Opportunity
  Notifs --> Post
  Notifs --> Profile
  Notifs --> Opportunity
  Notifs --> Thread
  Notifs --> Manage
  Profile --> Settings
  Settings --> Privacy

  Feed --> Channels
  Channels --> Channel
  Channel --> Post
  Channel --> Create
  Feed --> Feedback
  Feedback --> FeedbackItem
  FeedbackItem --> Post
  Create -->|ask for feedback| FeedbackItem
```

Legend: green = Stage 1, blue = Stage 2, amber = Stage 3+. The Stage 3 Events screens are gone: events are opportunities ([§13.1](#131-how-events-fit-in)).

## 6. Route table (all stages)

| Route | Screen | Stage | URL params and query | Auth required |
|---|---|---|---|---|
| `/` | Redirect to `/feed` | 1 | — | No (Stage 2+: redirects to `/login` when signed out) |
| `/feed` | Feed | 1 | — | Stage 2+: yes |
| `/posts/:postId` | Post | 1 | `postId` | No (public posts) |
| `/users/:userId` | Profile | 1 | `userId` | No |
| `/opportunities` | Opportunities hub | 1 | Query: `q`, `type` (comma-separated, e.g. `gig,event:workshop`), `genre`, `location`, `format` (`online` \| `in_person`), `from`, `to` (`YYYY-MM-DD`), `past` (`1`), `sort` (`soonest` \| `newest` \| `deadline`) | No |
| `/opportunities/calendar` | General calendar | 1 | The hub's filters, plus `view` (`month` \| `week` \| `agenda`) and `date` (`YYYY-MM-DD`) | No |
| `/opportunities/new` | Create an Opportunity | 1 | — | Stage 2+: yes |
| `/opportunities/:opportunityId` | Opportunity | 1 | `opportunityId` | No |
| `/opportunities/:opportunityId/edit` | Edit opportunity | 1 | `opportunityId` | Yes (organizer only) |
| `/opportunities/:opportunityId/manage` | Manage participants | 1 | `opportunityId`; query `tab` (`pending` \| `confirmed` \| `waitlisted` \| `declined`) | Yes (organizer only) |
| `/me` | Redirect to my profile | 1 | — | Stage 2+: yes |
| `/me/calendar` | My Calendar | 1 | `view`, `date`, `label` (`applied` \| `accepted` \| `registered` \| `going` \| `waitlisted` \| `declined` \| `saved`, [§14](#14-calendars)), `when` (`upcoming` \| `past`) | Stage 2+: yes |
| `/messages` | Messages inbox | 1 | — | Stage 2+: yes |
| `/messages/:conversationId` | Conversation | 1 | `conversationId` | Stage 2+: yes (participants only) |
| `/settings/privacy` | Privacy & Sharing | 1 (messaging and calls part), 2 (all) | — | Stage 2+: yes |
| `*` | Not Found | 1 | — | No |
| `/login` | Login | 2 | — | No |
| `/signup` | Signup | 2 | — | No |
| `/users/:userId/edit` | Edit Profile | 2 | `userId` | Yes (owner only) |
| `/new` | Create / Upload Post | 2 | — | Yes |
| `/search` | Search / Discover | 2 | `q`, `type` (`users` \| `posts` \| `channels` \| `opportunities`) | No |
| `/notifications` | Notifications | 2 | — | Yes |
| `/settings` | Settings (account; calendar feed link) | 2 | — | Yes |
| `/channels` | Channels list | 3 | — | No |
| `/channels/:channelId` | Channel page | 3 | `channelId` | No (private channels: members only) |
| `/feedback` | Feedback requests | 3 | — | Yes |
| `/feedback/:requestId` | Feedback request | 3 | `requestId` | Yes |

- **Removed:** `/events` and `/events/:eventId`. Events are opportunities (`/opportunities?type=event`, `/opportunities/:opportunityId`). The routes were never built, so nothing redirects.
- **Static segments win:** React Router ranks `/opportunities/new` and `/opportunities/calendar` above `/opportunities/:opportunityId`, and opportunity ids (`o1`, …) never equal `new` or `calendar`.
- **Calls have no route** ([§12.2](#122-calls)).

IDs in URLs are opaque strings (e.g. `u1`, `p12`). A URL with an ID that doesn't exist shows that screen's not-found state, not a crash.

## 7. Data model

Stage labels: entities marked Stage 1 exist as mock data in the browser; Stage 2 stores them on the server.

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
| whoCanMessage | `'everyone' \| 'connections' \| 'nobody'` | **Privacy setting.** Default `'everyone'` (non-connections land in Requests). See [§12.3](#123-privacy--safety) |
| whoCanCall | `'everyone' \| 'connections' \| 'nobody'` | **Privacy setting.** Default `'connections'` |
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

**Comment**: `id`, `postId`, `authorId`, `text` (up to 1,000 characters), `atSeconds?` (timestamped feedback), `parentId?` (replies, Stage 2), `createdAt`, `editedAt?` (shown as "(edited)").

**Like**: `id`, `postId`, `userId`, `createdAt`. Unique on (`postId`, `userId`).

**Share**: `id`, `postId`, `userId`, `caption?`, `createdAt`.

**Connection** (Stage 2): `id`, `followerId`, `followeeId`, `status: 'following' | 'pending' | 'connected'`, `createdAt`.

**Channel** (Stage 3): `id`, `ownerId`, `name`, `description`, `coverUrl`, `visibility: 'public' | 'private'`, `createdAt`.
**ChannelMember**: `channelId`, `userId`, `role: 'owner' | 'moderator' | 'member'`, `joinedAt`.

**FeedbackRequest** (Stage 3): `id`, `postId`, `questions: string[]`, `status: 'open' | 'closed'`, `createdAt`.

**Notification** (Stage 2): `id`, `userId`, `type`, `actorId`, `targetType`, `targetId`, `readAt?`, `createdAt`. The types are listed in [§15](#15-notification-hooks).

**Opportunity** (Stage 1): a discriminated union on `type`: `'gig' | 'collaboration' | 'jam' | 'replacement' | 'event'`. Shared fields:

| Field | Type | Notes |
|---|---|---|
| id, authorId, title, description, createdAt, updatedAt | | The author is the **organizer** |
| format | `'in_person' \| 'online' \| 'hybrid'` | New. Replaces the "Remote" location convention: a location of "Remote" becomes `online`, and one like "Manchester, UK (or remote)" becomes `hybrid` with the location "Manchester, UK". The "Online" filter matches `online` and `hybrid` |
| location | string? | Required when in person or hybrid (venue and city) |
| onlineUrl | string? | Optional when online or hybrid |
| startsAt, endsAt | string? (UTC ISO) | Required for every type except collaboration. Replace `eventDate`, `startTime` and `endTime` ([§16](#16-time-and-dates)). A postponement with no new date keeps the old `startsAt` and sets `statusNote.dateTba` |
| timeZone | string? (IANA) | Required with `startsAt`: where it happens |
| deadline | string? (UTC ISO) | When responses close. Entered as a date and time in the opportunity's `timeZone` (the time defaults to 23:59); must be before `startsAt` when there is one |
| musiciansNeeded / capacity | number / number \| null | `musiciansNeeded` (1–50) for the four musician types; `capacity` for events (`null` = no limit). Both are "spots" |
| waitlistEnabled | boolean | |
| status | `'open' \| 'full' \| 'waitlist' \| 'postponed' \| 'cancelled'` | [§13.3](#133-statuses) |
| statusSource | `'auto' \| 'organizer'` | Who set the status. Automatic rules only change `auto` statuses ([§13.3](#133-statuses)) |
| statusNote | `{ changedAt; reason?; previousStartsAt?; dateTba? }`? | The notice shown for postponed and cancelled. `dateTba: true` means "new date to be announced" |
| roles, genres, compensation, contact, … | | Per type, as before. **Event** adds `eventKind: 'show' \| 'workshop' \| 'open_mic'` and an optional `price` (`{ amount, currency }`; information only, no ticketing) |

**Participation** (Stage 1): `id`, `opportunityId`, `userId`, `kind: 'application' | 'registration' | 'rsvp'`, `status: 'pending' | 'confirmed' | 'waitlisted' | 'declined' | 'withdrawn'`, `message?` (up to 500 characters), `createdAt`, `updatedAt`. Unique on (`opportunityId`, `userId`). Replaces the Stage 1 `OpportunityInterest`.

**SavedItem** (Stage 1): `id`, `opportunityId`, `userId`, `createdAt`. Unique on (`opportunityId`, `userId`). Kept separate from Participation because you can save without taking part, and keep it saved after you register.

**Conversation** (Stage 1 mock): `id`, `kind: 'direct'` (`'group'` later), `createdAt`, `lastActivityAt`, `requestState: 'accepted' | 'pending'` (a message request, [§12.3](#123-privacy--safety)), `requestedBy?`.
**ConversationMember**: `conversationId`, `userId`, `lastReadAt?`, `joinedAt`. Read state lives here (per member), so "Read" and unread counts work the same way when groups arrive.

**Message** (Stage 1 mock): `id`, `conversationId`, `senderId`, `createdAt` (UTC), and a body by `kind`:
- `text`: `text`
- `image`: `image: { url; width; height; alt }`, `text?` (a caption)
- `audio`: `audio: { url; durationSeconds }`
- `call`: `callId` (the call entry)
- `meeting_link` (Stage 2): `url`, `provider: 'jitsi' | 'google_meet' | 'other'`

"Sent" means it's stored; "Read" means it's older than the other member's `lastReadAt`. "Sending…" and "Not sent" exist only on the client.

**Call** (Stage 1 mock): `id`, `conversationId`, `callerId`, `calleeId`, `type: 'voice' | 'video'`, `status: 'ringing' | 'ongoing' | 'ended' | 'missed' | 'declined' | 'cancelled' | 'failed'`, `createdAt`, `startedAt?` (when answered), `endedAt?`, `durationSeconds?`.

**Block** (Stage 1 mock): `blockerId`, `blockedId`, `createdAt`. Unique pair.

**Report** (Stage 1 mock): `id`, `reporterId`, `target: { type: 'user'; userId } | { type: 'message'; messageId }`, `reason: 'spam' | 'harassment' | 'inappropriate' | 'impersonation' | 'other'`, `note?`, `createdAt`, `status: 'open' | 'reviewed'`.

**Connection** (above) is also read in Stage 1, as **read-only mock data**, so "connections only" and message requests can work. Creating connections stays in Stage 2. Approved by the owner ([stage-1 §14.1](stage-1.md#141-scope-and-key-decisions)).

### ER diagram

Mermaid ER diagrams can't colour entities, so their stages are listed here:

| Stage | Entities |
|---|---|
| **1** (mock data in the browser) | USER, POST, MEDIA_ATTACHMENT, COMMENT, LIKE, SHARE, OPPORTUNITY, PARTICIPATION, SAVED_ITEM, CONVERSATION, CONVERSATION_MEMBER, MESSAGE, CALL, BLOCK, REPORT, and CONNECTION (read-only) |
| **2** (stored on the server) | Everything above, plus NOTIFICATION, and writable CONNECTION |
| **3+** | CHANNEL, CHANNEL_MEMBER, FEEDBACK_REQUEST; group conversations (`CONVERSATION.kind = 'group'`) |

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
  USER ||--o{ OPPORTUNITY : organizes
  OPPORTUNITY ||--o{ PARTICIPATION : has
  USER ||--o{ PARTICIPATION : "applies / registers"
  OPPORTUNITY ||--o{ SAVED_ITEM : "saved as"
  USER ||--o{ SAVED_ITEM : saves
  USER ||--o{ NOTIFICATION : receives
  CONVERSATION ||--o{ CONVERSATION_MEMBER : has
  USER ||--o{ CONVERSATION_MEMBER : "takes part"
  CONVERSATION ||--o{ MESSAGE : contains
  USER ||--o{ MESSAGE : sends
  CONVERSATION ||--o{ CALL : has
  USER ||--o{ CALL : "calls / is called"
  MESSAGE |o--o| CALL : "call entry"
  USER ||--o{ BLOCK : blocks
  USER ||--o{ REPORT : files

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
    string whoCanMessage
    string whoCanCall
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
  OPPORTUNITY {
    string id PK
    string authorId FK
    string type "gig | collaboration | jam | replacement | event"
    string eventKind "show | workshop | open_mic"
    string title
    string format "in_person | online"
    datetime startsAt
    datetime endsAt
    string timeZone
    datetime deadline
    int spots "musiciansNeeded or capacity"
    boolean waitlistEnabled
    string status "open | full | waitlist | postponed | cancelled"
  }
  PARTICIPATION {
    string id PK
    string opportunityId FK
    string userId FK
    string kind "application | registration | rsvp"
    string status "pending | confirmed | waitlisted | declined | withdrawn"
    datetime updatedAt
  }
  SAVED_ITEM {
    string id PK
    string opportunityId FK
    string userId FK
    datetime createdAt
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
    string kind "direct | group"
    string requestState "accepted | pending"
    datetime lastActivityAt
  }
  CONVERSATION_MEMBER {
    string conversationId FK
    string userId FK
    datetime lastReadAt
  }
  MESSAGE {
    string id PK
    string conversationId FK
    string senderId FK
    string kind "text | image | audio | call | meeting_link"
    string text
    string callId FK
    datetime createdAt
  }
  CALL {
    string id PK
    string conversationId FK
    string callerId FK
    string calleeId FK
    string type "voice | video"
    string status
    datetime startedAt
    int durationSeconds
  }
  BLOCK {
    string blockerId FK
    string blockedId FK
    datetime createdAt
  }
  REPORT {
    string id PK
    string reporterId FK
    string targetType "user | message"
    string targetId
    string reason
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
| **Stage 1: Frontend + mocks** | Responsive SPA with mock data | **Done:** Feed, Post, Profile and Not Found; audio, video and image media; sharing that respects `allowSharing`; a typed service layer ready for a real API; musician opportunities (create, browse, respond); optimistic likes, shares and responses; fallback avatars; automated tests ([stage-1-checks](stage-1-checks.md)). **Part 3 ([stage-1 §14](stage-1.md#14-part-3-messaging--calls-opportunities-hub-and-calendars)):** a demo foundation (mock current user with a dev-only user switcher, relative mock dates, state saved in the browser with a reset, time-zone helpers); messaging and calls as a mock; the Opportunities hub with events, statuses, saving and the organizer side; the general calendar and My Calendar with `.ics` export |
| **Stage 2: Backend + DB + auth** | Real persistence and users | **Backend: Supabase recommended** ([research §6](research/messaging-opportunities-calendar.md#6-what-this-means-for-the-stage-2-backend)). API and database; signup, login and sessions; profile editing; create and upload posts with real media storage; likes, comments and shares that write data; connections; search; **Notifications** (from the §15 hooks); settings, including privacy. **Real messaging** (Supabase Realtime, photos and voice messages in Storage, server-side privacy, blocks, request limits and stored reports). **Calls: meeting links** (meet.jit.si) instead of the mock. **Opportunities and calendars** on the server, plus a **subscribable calendar feed**. Server-side `canShare`. PWA manifest |
| **Decision gate: real calls** | Go / no-go, earliest with Stage 3 | LiveKit (Cloud, then self-hosted), with native incoming-call ringing in the Capacitor apps. Decided separately from messaging because of its cost and native work ([§12.4](#124-roadmap-real-calls-are-a-separate-decision)) |
| **Stage 3+: Community features** | Collaboration and native apps | Music channels. Feedback requests with timestamped comments. Group conversations. Capacitor iOS and Android apps with background audio and **push notifications** (messages, missed calls, opportunity changes). Moderation tools and a report queue. Recurring events |

## 10. Open questions

- Should a share keep showing if the author later sets `allowSharing` to `false`? (Stage 2)
- Should comments also be opt-in per author? (Stage 2)
- Should channels support paid or private membership? (Stage 3+)
- Should organizers be able to message all confirmed participants at once (a broadcast or a group conversation)? (Stage 3, with groups)
- Should ticketed events link out to a ticket seller? `price` is information only for now. (Stage 2+)
- Should My Calendar also list the opportunities I organize? (Stage 1 lists only what I take part in or saved, as specified)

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

## 12. Messaging & calls

One-to-one conversations between musicians, with voice and video calls. Group conversations come later (Stage 3+).

### 12.1 Messaging

**Inbox** (`/messages`)
- Conversations sorted by latest activity. Each row shows:
  - the other person's avatar and name
  - a preview of the last message: its text, or "Photo", "Voice message · 0:12", "Video call · 2:14", "Missed voice call"
  - when it was sent
  - an **unread badge** with the count
- Unread rows are bold. The Messages tab in the navigation shows the total: unread messages in accepted conversations, plus one for each pending request.
- **Message requests**: conversations started by someone you're not connected to sit in a separate "Requests" group above the list until you accept them (§12.3).

**Conversation** (`/messages/:conversationId`)
- **Header:**
  - a Back link and the other person's avatar and name (links to their profile)
  - **Voice call** and **Video call** buttons
  - a menu with **Block** and **Report**
- **Messages** are grouped by day. Mine sit on the right, theirs on the left. Kinds:
  - **text**
  - **photo**: a thumbnail, with an optional caption
  - **voice message**: a compact audio player with its length
  - **call entry**: a centered row like "Video call · 2:14", "Missed voice call" or "Declined", with a "Call back" button
- **States:**
  - **"Typing…"** shows under the header while the other person types.
  - My latest message shows **Sending… → Sent → Read**. "Read" means they've opened the conversation since it arrived.
  - A failed send shows "Not sent · Retry".
- **Composer:** a text field (Enter sends, Shift+Enter adds a new line), **Add photo** and **Record voice message**. Opening a conversation marks it read.
- **Starting a conversation:** "Message" on a profile, or "Message {name}" on an opportunity whose contact method is `message`. Either opens the existing conversation or creates one. This replaces the opportunity page's note "Messaging arrives in a later stage…" (stage-1-improvements §8.4).

### 12.2 Calls

- **Start** a voice or video call from a conversation header, or from a profile ("Call" menu: Voice / Video).
- **Outgoing:** "Calling…" with the other person's avatar and a **Cancel** button. After a timeout (30 s) it becomes a missed call for them.
- **Incoming:** a full-screen panel with the caller's avatar and name, "Incoming video call", and **Accept** and **Decline**. It rings (a visual pulse; sound only after the user has interacted with the page, as browsers require).
- **In a call:**
  - the elapsed **timer**
  - **Mute**, **Camera on/off** (video calls), and **End**
  - the other person's video, or their avatar in voice calls
  - your own preview in a corner
- **After a call** a call entry is added to the conversation: "Video call · 2:14", "Missed video call", "Declined", "Cancelled".
- **The call panel is an overlay, not a screen with its own URL.** It stays above whatever screen is open, so a call survives navigation, and a call can't be deep-linked or refreshed into. This is the one deliberate exception to "every screen has its own URL" (stage-1 §2).
- **Accessibility:** the panel is a modal dialog with focus kept inside it. Every control is a labelled button with its state announced ("Microphone muted"). The timer is announced only on request, not every second.

### 12.3 Privacy & safety

- **Settings** (Settings → Privacy & Sharing, `/settings/privacy`):
  - **Who can message me**: Everyone / Connections only / Nobody. Default **Everyone**, with non-connections landing in Requests.
  - **Who can call me**: Everyone / Connections only / Nobody. Default **Connections only**.
  - **Nobody:** no one can start a new conversation or call you. Conversations **you** started keep working both ways.
- **Message requests**: a first message from someone you're not connected to is a request.
  - The sender can send **one** message until the recipient accepts.
  - The recipient can **Accept**, **Delete** or **Block**. Accepting moves the conversation into the inbox and allows calls if their call setting permits.
  - Stage 2 adds a server rate limit on new requests per sender (for example 10 a day).
- **Block** a user from a conversation or their profile.
  - Neither of you can message or call the other.
  - Their profile shows "You blocked {name} · Unblock".
  - The blocked person isn't told; their messages and calls simply don't go through ("This person isn't accepting messages").
- **Report** a message or a user, with a reason (Spam, Harassment, Inappropriate content, Impersonation, Something else) and an optional note.
  - Confirmation: "Thanks. We'll review this report."
  - Reporting a user also offers to block them.
  - Stage 2 stores reports; a moderation queue comes with moderation tools (Stage 3+).

### 12.4 Roadmap: real calls are a separate decision

Messaging and calls have very different costs and effort. See the [research](research/messaging-opportunities-calendar.md#5-recommendations).

| Stage | Messaging | Calls |
|---|---|---|
| **1** | Mock: scripted replies, typing, receipts; state in localStorage | Mock: ringing, connect, timer, controls, call entries; no camera, microphone or network |
| **2** | Real messaging on the Stage 2 backend's realtime service; photos and voice messages in object storage | **Interim: meeting links.** "Start a video meeting" creates a meet.jit.si room link, posts it in the conversation as a `meeting_link` message, and opens it in the browser (not embedded). No media server, $0 |
| **Decision gate** (earliest Stage 3, with the Capacitor apps) | Push notifications for messages | **Real calls**: LiveKit (Cloud first, self-hosted later). Native incoming-call ringing needs VoIP push and CallKit on iOS and a native plugin on Android, so it belongs with the native apps |

The call service is designed so that any of these can sit behind it without changing screens (stage-1 §14.7).

## 13. Opportunities hub

**Opportunities becomes a main navigation tab**: the one place for everything a musician can take part in. That covers the four existing types (gig, collaboration, jam session, replacement) plus a new **event** type.

### 13.1 How events fit in

**Decision: events become a fifth opportunity type, `event`**, on the shared `Opportunity` base (§7), instead of the separate `Event` entity planned for Stage 3.

**Why:**
- One list, one page, one set of filters, one calendar and one participation model, instead of two parallel ones.
- The existing model already has what an event needs: a title, description, organizer, date and time, location, status and a type-specific action.
- A `type` discriminator keeps the type-specific parts strict, exactly as the four existing types do.
- The old Stage 3 `Event` and `EventRSVP` entities and the `/events` routes are dropped. Events live at `/opportunities/:opportunityId`, and the list is `/opportunities?type=event`.

**The difference between them:**
- **The four musician types ask for musicians.** You apply or sign up to play.
- **Events are something you attend.** You RSVP or register.
- An event has an `eventKind`:
  - **show**: a gig to attend as audience
  - **workshop**
  - **open mic**
- **Jam sessions stay their own type** (`jam`, "Join the jam"). They already have a date, a fee and a participant limit, so they aren't duplicated as an event kind.

### 13.2 Actions, participation and saving

Each type has one action. What it creates depends on whether the organizer chooses people or anyone can join:

| Type | Button | Creates | Confirmation |
|---|---|---|---|
| Gig | **Apply** (was "I’m interested"; approved by the owner) | application | Organizer approves, declines or waitlists |
| Collaboration | **Apply** | application | Organizer decides |
| Replacement | **Apply to sub** | application | Organizer decides |
| Jam session | **Join the jam** | registration | Automatic; waitlisted when full |
| Event: show | **RSVP** ("Going") | RSVP | Automatic; waitlisted when there's a capacity and it's full |
| Event: workshop, open mic | **Register** | registration | Automatic; waitlisted when full |

- **One `Participation` per person per opportunity** holds the kind (`application`, `registration`, `rsvp`) and a status:
  - **pending**: applied, waiting for the organizer
  - **confirmed**
  - **waitlisted**
  - **declined**
  - **withdrawn**: the person cancelled their own application or registration
- **Button text follows the status** (it replaces the old "Interested", "Applied" and "You’re in"):

  | Kind | No response | pending | confirmed | waitlisted | declined | Withdraw action |
  |---|---|---|---|---|---|---|
  | application | Apply / Apply to sub | Applied · Pending | Accepted | Waitlisted | Not selected (no button) | Withdraw application |
  | registration | Join the jam / Register | — | You’re in / Registered | Waitlisted | — | Unregister |
  | rsvp | RSVP | — | Going | Waitlisted | — | Not going |

  When the status is `waitlist`, the "no response" button reads "Join the waitlist". Registrations and RSVPs are never pending or declined.
- **Withdrawing** sets the status to `withdrawn`. You can respond again later while the opportunity still accepts responses.
- **Applications** can include a short message to the organizer (optional, up to 500 characters).
- **Save** is separate: a bookmark toggle on every card and page, allowed together with participation or without it. Saved items appear in My Calendar (§14).
- **Your own opportunities** show **Manage** and **Edit** instead of the action (§13.5).

### 13.3 Statuses

`status` is stored on the opportunity with `statusSource`. The service updates **automatic** statuses (`open`, `full`, `waitlist`) as spots fill and empty. A status the organizer set (Mark as full, Postpone, Cancel) is never changed automatically; Reopen hands it back to the automatic rules.

| Status | Set by | Looks like | New responses | Existing participants | Calendars |
|---|---|---|---|---|---|
| **open** | Default; also the organizer ("Reopen") | No badge. "3 spots left" when a capacity is set | Allowed until the deadline | — | Shown normally |
| **full** | Automatic when confirmed people reach the capacity and there's no waitlist; or the organizer | "Full" (neutral badge); the action is replaced by "Full" | Blocked | Kept. If someone withdraws, an automatic Full reopens; a Full the organizer set stays until they reopen it | Shown normally |
| **waitlist** | Automatic when full and the waitlist is on; or the organizer | "Waitlist open" (gold badge); the action becomes "Join the waitlist" | Go in as **waitlisted** | Kept. When a confirmed registration is withdrawn, the first waitlisted registration is promoted automatically (applications: the organizer promotes) | Waitlisted items are labelled "Waitlisted" |
| **postponed** | The organizer, with a new date or "date to be announced" | "Postponed" badge and a notice: "Moved from Sat, Jan 9 to Sat, Jan 23" or "New date to be announced" | Allowed if a new date is set; paused while the date is to be announced | Kept, and notified. They can withdraw | Shown at the new date with the notice. With no date yet, listed under "Date to be announced" |
| **cancelled** | The organizer, with an optional reason. Final | "Cancelled" (red badge), title crossed out, notice "Cancelled by the organizer on Jan 2: {reason}" | Blocked; the action is hidden | Kept as a record and notified. "Remove from My Calendar" withdraws and unsaves | **Crossed out** with the notice. `.ics` files carry `STATUS:CANCELLED` |

- **Past items** (the date has passed) keep the existing "Date passed" treatment, whatever their status.
- **Deadline:** an optional `deadline` closes new responses ("Applications closed"). Until then cards show "Apply by Sun, Jan 3". Deadlines are calendar items (§14).
- **Changing the date** of an opportunity that has participants counts as a postponement: the status becomes `postponed`, the old date is kept for the notice, and participants are notified (§15).

### 13.4 List (`/opportunities`)

- **Search** by title, description, roles and genres.
- **Filters:**
  - **type** (multi-select, including event kinds)
  - **genre**
  - **location** (text)
  - **online / in person**
  - **date range**
  - **show past** (off by default)
- **Sort:** **Soonest** (by date; undated collaborations last), **Newest** (by creation), **Deadline** (closing soonest first; items without a deadline last).
- **Filters, search and sort live in the URL query** (for example `?type=event,jam&genre=jazz&format=online&from=2027-01-01&sort=soonest`). Filtered lists are therefore shareable, and Back and Forward restore them. The general calendar uses the same filters.
- **Phones:** a "Filters" button opens a panel. The active filters show as removable chips with a "Clear all".
- **Cards** are the existing `OpportunityCard`, extended with the status badge, the deadline, capacity and attendee count, and Save.
- **The feed** keeps showing new opportunities and events, as it does now.

### 13.5 Organizer side

The organizer is the opportunity's author. There's no separate account type.

- **Create and edit:** the existing create form gains the event type, format (online or in person), deadline, capacity, waitlist and time zone. `/opportunities/:id/edit` reuses the form, prefilled.
- **Manage** (`/opportunities/:id/manage`):
  - **Capacity meter:** "3 of 4 spots filled".
  - **People in tabs:** Pending / Confirmed / Waitlisted / Declined. Each row shows the avatar and name (linking to their profile), their message, the date, and **Approve**, **Decline** and **Waitlist** actions (Waitlisted rows: **Confirm**).
  - **Status actions:** **Mark as full / Reopen**, **Postpone** (new date, or "to be announced"), **Cancel** (with a reason).
  - **Postpone and Cancel ask for confirmation** and show how many people will be notified.
- **Owner's view of the page:** the opportunity page shows **Manage (2 pending)** and **Edit** instead of the action.

## 14. Calendars

One reusable `Calendar` component receives its items through props (stage-1 §14.6). Two screens use it.

| | General calendar | My Calendar |
|---|---|---|
| **Route** | `/opportunities/calendar` | `/me/calendar` |
| **Shows** | Every opportunity with a date, and every deadline | Only what I applied to, registered or RSVPed for, or saved |
| **Views** | Month, week and agenda (a list grouped by day). **Agenda is the default on phones**, month from 768px | Agenda split into **Upcoming** and **Past**; month and week also available |
| **Filters** | The same as the hub (§13.4), in the URL | By **label** (table below) |
| **Items** | Type colour and icon, title, time, status | The same, plus a label chip, and the status of my participation |

**My Calendar labels.** Each item gets one label from my participation, or "Saved" if I only saved it. The same set is used by the filter chips, the `label` URL parameter and the `CalendarItem` type:

| Participation kind × status | Label |
|---|---|
| application · pending | **Applied** (`applied`) |
| application · confirmed | **Accepted** (`accepted`) |
| registration · confirmed | **Registered** (`registered`) |
| rsvp · confirmed | **Going** (`going`) |
| any · waitlisted | **Waitlisted** (`waitlisted`) |
| application · declined | **Not selected** (`declined`) |
| withdrawn, or none, but saved | **Saved** (`saved`) |
| withdrawn and not saved | Not in My Calendar |

The "Saved" filter shows everything I saved, whatever its label.

- **Deadlines** are items of their own: "Deadline: Apply for {title}" at the deadline's time. The general calendar shows every deadline. My Calendar shows the deadlines of items I **saved but haven't responded to**.
- **Status changes show clearly:**
  - **cancelled:** the item is crossed out with "Cancelled" and the notice
  - **postponed:** at the new date with "Moved from …"; with no date yet, under "Date to be announced"
  - **declined:** "Not selected"
  - **waitlisted:** a "Waitlisted" label
- **Leaving an item** (withdrawing or unregistering, and not saved) removes it from My Calendar. "Remove from My Calendar" on a cancelled item does both.
- **Navigation:** previous and next period, "Today", and a date picker. The view and date live in the URL (`?view=month&date=2027-01-15`).
- **Times** are shown in the viewer's time zone (§16).

### 14.1 Export

- **One item:** "Add to calendar" downloads an `.ics` file with one `VEVENT` (and a second for its deadline when there is one).
- **My Calendar:** "Export my calendar" downloads one `.ics` with everything in it.
- **What goes in:**
  - a `UID` that stays the same for each item, plus a `SEQUENCE` and `STATUS` (`CONFIRMED`, `TENTATIVE` for pending or waitlisted, `CANCELLED`)
  - times **with their time zone**: `DTSTART;TZID=America/New_York:20270114T200000`, with a matching `VTIMEZONE` block (RFC 5545 requires one for every `TZID`). Calendar apps show it in the user's own zone and keep the original zone
  - the location, or the online link
  - a link back to the opportunity
- **Limitation:** a downloaded file doesn't update when the opportunity changes. That's why Stage 2 adds a feed.
- **Stage 2: a calendar feed you subscribe to.** A per-user secret URL (`webcal://…/calendar/{token}.ics`, revocable in Settings) that calendar apps re-fetch on their own schedule. Changes, postponements and cancellations then reach the user's calendar app. It's generated on the server ([research §4](research/messaging-opportunities-calendar.md#4-calendar-ui-and-ics)).

## 15. Notification hooks

These actions create notifications for the Notifications screen (Stage 2). **Spec only:** Stage 1 builds none of them.

| Trigger (service action) | Notification | Who gets it | Opens |
|---|---|---|---|
| `sendMessage` | New message from {name} (or a new message request) | The recipient, unless the conversation is open | `/messages/:id` |
| A call ends as `missed` | Missed {voice/video} call from {name} | The person called | `/messages/:id` |
| An application or registration changes to `confirmed` | You're confirmed for {title} | The participant | `/opportunities/:id` |
| … to `declined` | Your application for {title} wasn't selected | The participant | `/opportunities/:id` |
| … to `waitlisted`, or promoted from it | You're on the waitlist for {title} / A spot opened: you're in for {title} | The participant | `/opportunities/:id` |
| The opportunity is edited (details that matter: place, time, link) | {title} was updated | Participants and people who saved it | `/opportunities/:id` |
| … postponed | {title} moved to {new date} / is postponed | Participants and savers | `/opportunities/:id` |
| … cancelled | {title} was cancelled | Participants and savers | `/opportunities/:id` |
| A deadline is 48 hours away | Applications for {title} close on {date} | People who saved it and haven't responded | `/opportunities/:id` |
| An event starts in 24 hours | Reminder: {title} tomorrow at {time} | Confirmed participants | `/opportunities/:id` |
| `respondToOpportunity` (an application or registration) | New applicant: {name} applied to {title} / {name} registered | The organizer | `/opportunities/:id/manage` |

**"Participants"** means people with a pending, confirmed or waitlisted participation. Each person is notified once, even if they also saved it. The organizer's confirmation dialogs count people the same way.

In Stage 2 these come from server-side events (database triggers or the API), not the client, so they can't be faked. Time-based ones (deadlines, reminders) need a scheduled job.

## 16. Time and dates

- **Storage: UTC.** Every instant (`startsAt`, `endsAt`, `deadline`, `createdAt`, message and call times) is an ISO-8601 UTC string (`2027-01-15T01:00:00.000Z`).
- **Each dated opportunity also stores its `timeZone`**, an IANA name such as `America/New_York`: where it happens, or the organizer's zone for online events.
- **The form** takes date and time in that zone, defaulting to the browser's. The service converts them to UTC.
- **Display: the viewer's local time**, through `Intl.DateTimeFormat`. When an in-person event's zone differs from the viewer's, the page also shows the local time there: "Sat, Jan 9 · 8:00 PM your time (2:00 AM in Berlin)".
- **Day boundaries** (calendar grids, "today", deadlines that end a day) are computed in the viewer's zone.
- **`.ics` files** carry each item's zone (`TZID` plus `VTIMEZONE`, §14.1).
- **Stage 1 migration** (approved by the owner, stage-1 §14.1): opportunities currently store a local `eventDate`, `startTime` and `endTime` with no zone. They move to `startsAt` / `endsAt` / `timeZone` (stage-1 §14.2).
