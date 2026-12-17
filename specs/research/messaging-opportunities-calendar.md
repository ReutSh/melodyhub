# Research: real-time messaging, voice/video calls and calendar UI

> Cost and fit research for the features in [`product.md` §12–§15](../product.md#12-messaging--calls). Prices were read from the vendors' own pages on **2026-12-17**, with the URL for each. Prices change: re-check before signing up. Where a figure is an estimate or couldn't be verified, it says so.

## Contents

1. [Usage assumptions](#1-usage-assumptions)
2. [Real-time messaging](#2-real-time-messaging)
3. [Voice and video calls](#3-voice-and-video-calls)
4. [Calendar UI and `.ics`](#4-calendar-ui-and-ics)
5. [Recommendations](#5-recommendations)
6. [What this means for the Stage 2 backend](#6-what-this-means-for-the-stage-2-backend)

## 1. Usage assumptions

The same assumptions are used for every option, so the numbers compare. "Active users" means **monthly active users (MAU)**.

| | 100 MAU | 1,000 MAU | 10,000 MAU |
|---|---|---|---|
| **Messages sent** (20 per user per day, 1:1) | 60k / month | 600k / month | 6M / month |
| **Peak concurrent connections** (10% of MAU) | 10 | 100 | 1,000 |
| **Media in messages** (5% of messages carry a file averaging 300 KB: a downscaled photo or a short voice message; each downloaded twice) | 3,000 files: 0.9 GB stored, 1.8 GB egress per month | 9 GB, 18 GB | 90 GB, 180 GB |
| **Calls** (20% of users make 4 calls a month; 1:1, 10 min, half voice, half 720p video) | 80 calls, 1,600 participant-minutes | 800 calls, 16,000 | 8,000 calls, 160,000 |

Typing indicators and read receipts add about 2 lightweight events per message, so a chat message is about **3 real-time events**. Services that bill both the publish and each delivery (Supabase, Ably) count about **6 billed messages per chat message** in a 1:1 chat when only the recipient is subscribed, and **9** if the sender's own client is subscribed too; both cases are shown where it matters.

**Stored media accumulates:** the stored figures are added again every month, so storage costs grow over time while egress stays roughly flat.

## 2. Real-time messaging

### Summary

| Option | 100 MAU | 1k MAU | 10k MAU | Lock-in | Also needed |
|---|---|---|---|---|---|
| **Supabase** (Postgres + Auth + Storage + Realtime) | **$0** for about a month, then **$25** (media passes Free's 1 GB) | **$25** | **≈ $108–153**, plus ≈ $2 more each month as media accumulates | Low | Nothing: database, auth and storage included |
| **Firebase** (Firestore + Realtime Database + Cloud Storage) | **≈ $0** (pay-as-you-go plan required for storage) | **≈ $2**, plus storage beyond 5 GB-months | **≈ $30**, plus media storage and egress beyond the free amounts (rates not verified) | High | Nothing |
| **Ably** (Pub/Sub, Ably Chat) | **$0** | **$29–35** | **$249–300** | Medium | Database, storage, a token server |
| **Stream Chat** | **$0** | **$399–499** (over the free plan's API-call and bandwidth caps) | **≈ $1,000–1,100** | High | A token server |
| **Socket.IO** on our own server | **≈ $0–4** | **≈ $4–7** | **≈ $25** | Low | Database, auth, storage; we build everything |

### Supabase

**Plans** ([pricing](https://supabase.com/pricing), [Realtime pricing](https://supabase.com/docs/guides/realtime/pricing)):

| | Free | Pro ($25/month) |
|---|---|---|
| MAU (auth) | 50,000 | 100,000, then $0.00325 each |
| Database | 500 MB | 8 GB disk, then $0.125/GB |
| File storage | 1 GB | 100 GB, then $0.0213/GB |
| Egress | 5 GB (+5 GB cached) | 250 GB, then $0.09/GB |
| Realtime connections | 200 | 500, then $10 per 1,000 |
| Realtime messages | 2M / month | 5M, then $2.50 per million |
| Pausing | Paused after 1 week of inactivity; 2 active projects | Never paused; a $10/month compute credit covers one Micro instance |

"Each broadcast message counts as one message sent plus one message per subscribed client" ([how messages are counted](https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages)).

**Estimated cost:**
- **100 MAU: $0, for about a month.** 60k × 6 = 360k billed messages, under 2M, and egress (1.8 GB) is within 5 GB. But media adds 0.9 GB a month, so storage passes Free's 1 GB in the second month: then Pro, **$25**. Free projects also pause after a week with no activity.
- **1k MAU: $25.** 3.6M messages is over Free's 2M but under Pro's 5M. Media (9 GB stored a month, 18 GB egress) fits Pro's 100 GB and 250 GB for about 11 months, then $0.0213 per extra GB stored.
- **10k MAU: ≈ $108–153.** $25 + (36M − 5M) × $2.50/M = $77.50, plus (1,000 − 500) connections × $10/1k = $5, ≈ **$108**. If senders are subscribed too (9 billed messages per chat message): (54M − 5M) × $2.50/M = $122.50, ≈ **$153**. Media egress (180 GB) fits Pro's 250 GB. Storage fits 100 GB in the first month, then adds 90 GB a month (≈ $1.90 a month more each month). Database disk past 8 GB is $0.125/GB, and a larger compute size may be needed (not verified).

**Lock-in: low.** It's Postgres (export with `pg_dump`), and the Realtime server is Apache-2.0 and self-hostable ([GitHub](https://github.com/supabase/realtime)).

**React and mobile:** low effort. `supabase-js` works in React and inside Capacitor. Typing indicators use Broadcast and online status uses Presence; read receipts are rows we design. **Push notifications aren't built in.** The documented pattern is a database webhook that calls an Edge Function, which sends through FCM ([guide](https://supabase.com/docs/guides/functions/examples/push-notifications)).

### Firebase

**Spark (free)** ([pricing](https://firebase.google.com/pricing)):
- **Firestore:** 1 GiB stored, 10 GiB a month egress, 50K reads, 20K writes and 20K deletes a day.
- **Realtime Database:** 100 simultaneous connections, 1 GB stored, 10 GB a month downloaded.
- **Auth:** 50K MAU. **FCM** (push) has no cost.
- **Cloud Storage isn't available on Spark.** Since **2026-02-03**, the pay-as-you-go Blaze plan is required to use Cloud Storage at all ([announcement](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024)). Photo and audio messages therefore force Blaze.

**Blaze (pay-as-you-go)** ([Firestore pricing](https://cloud.google.com/firestore/pricing)):
- **Firestore**, beyond the daily free amounts: $0.03 per 100K reads, $0.09 per 100K writes, $0.01 per 100K deletes.
- **Realtime Database:** $5/GB stored, $1/GB downloaded.
- **Cloud Storage** (buckets in the three US regions): free for the first 5 GB-months, 100 GB a month downloaded, 5K uploads and 50K downloads.

**Estimated cost**, modelling 3 Firestore writes and 6 reads per chat message, with typing over the Realtime Database:
- **100 MAU: ≈ $0.** 180k writes and 360k reads fit in the free amounts, and 0.9 GB of media a month fits the free 5 GB-months for a few months. Blaze must still be enabled for storage.
- **1k MAU: ≈ $2**, from (1.8M − 0.6M writes) × $0.9/M + (3.6M − 1.5M reads) × $0.3/M. Media (9 GB a month) passes the free 5 GB-months in the first month; the Cloud Storage price per GB beyond it wasn't verified.
- **10k MAU: ≈ $27–30 for the database**: writes ≈ $15.70, reads ≈ $10.40, stored data ≈ $1 and growing. **Plus media:** 90 GB more stored each month and 180 GB downloaded, against free amounts of 5 GB-months and 100 GB; those rates weren't verified.
- **Caveat:** this is the estimate most sensitive to the data model. Unread badges and listeners on the conversation list can multiply reads.

**Lock-in: high.** The data model and security rules are proprietary and can't be self-hosted. Data can be exported, but the rewrite is the real cost.

**React and mobile:** low effort. A mature JS SDK; community Capacitor plugins exist (not verified this session). **Push is the best of all the options**: FCM is native and free.

### Ably

**Ably now bills per MAU** ([pricing](https://ably.com/pricing), [price table](https://ably.com/docs/pricing), [limits](https://ably.com/docs/platform/pricing/limits)):

| Package | Price | Limits |
|---|---|---|
| Free | $0 | 500 MAU, 6M messages a month, 500 connections, 500 channels |
| Pro | 1k MAU: $29 (annual) or $35 (monthly). 10k MAU: $249 or $300 | 5B messages, 100k connections. $0.05 per extra MAU, never throttled |
| Business | from $349/month | Custom above 50k MAU |

Adding Chat or push notifications doesn't change the bill.

**Estimated cost:** **100 MAU: $0** (within Free). **1k MAU: $29–35** (over Free's 500 MAU). **10k MAU: $249–300.** In every case, add our own database (the source of truth for message history) and object storage.

**Lock-in: medium.** The protocol and SDK are proprietary, but Ably only carries messages; the data stays in our database. Leaving means rewriting the transport layer.

**React and mobile:** low to medium effort. Ably Chat has JS/TS and React SDKs with typing indicators and presence ([docs](https://ably.com/docs/chat)); the overview doesn't mention read receipts. It needs a **token server** for auth. **Push is built in** through FCM, APNs and Web Push ([docs](https://ably.com/docs/push)).

### Stream Chat

**Plans** ([pricing](https://getstream.io/chat/pricing/)):

| Plan | Price | MAU | Concurrent connections | Overage |
|---|---|---|---|---|
| Build (free) | $0 | 1,000 | 100 | 1M API calls, 10 GB bandwidth |
| Start | $399 (annual) or $499 (monthly) | 10,000 | 500 | $0.09/MAU, $0.99 per connection, $7 per 1M API calls beyond 2M, $5 per 1M stored messages beyond 5M |
| Elevate | $599 (annual) or $675 (monthly) | 10,000 | 500 | Same, with 10M API calls and 10M stored messages included |

A **Maker program** gives $100 a month of credit to teams of fewer than 5 with under $10k monthly revenue ("limited availability").

**Estimated cost:**
- **100 MAU: $0** on Build.
- **1k MAU: $399–499.** Build is free only within 1M API calls and 10 GB of bandwidth. At 3 calls per chat message (send, read, typing), 600k messages make ≈ 1.8M calls, and media egress is 18 GB, so Start is needed. (How Stream counts API calls wasn't verified; if typing and reads don't count, calls fit, but bandwidth still doesn't.)
- **10k MAU: ≈ $1,000–1,100.** $399, plus 500 extra connections × $0.99 = $495 (so $894), plus ≈ 16M extra API calls × $7/M ≈ $112 (6M messages × 3 calls = 18M, minus 2M included): ≈ **$1,006**, plus stored-message overage after the first month. Media is stored on Stream's CDN; bandwidth overage rates weren't verified.

**Lock-in: high.** Messages live in Stream's database, and the React SDK is under Stream's own Source Code License, which ties its use to Stream's service ([license](https://raw.githubusercontent.com/GetStream/stream-chat-react/master/LICENSE)). Not open source.

**React and mobile:** the lowest effort. A complete chat UI (typing, read receipts, unread counts, attachments, threads) comes ready-made. It needs a token server. Offline push goes through FCM and APNs; Stream "doesn't support web push" ([docs](https://getstream.io/chat/docs/javascript/push_introduction/)).

### Socket.IO on our own server

**Hosting:**
- **Fly.io** shared-cpu-1x: 256 MB $2.19, 512 MB $3.69, 1 GB $6.70 a month. Egress $0.02/GB in North America and Europe. A $5 monthly usage allowance with a card on file ([pricing](https://docs.fly.io/about/pricing)).
- **Hetzner Cloud** from €5.49 a month excluding VAT ([pricing](https://www.hetzner.com/cloud)).
- **Redis**, only needed with more than one server: Upstash is free for 500K commands a month, or $10 a month fixed for 250 MB ([pricing](https://upstash.com/pricing/redis)).

**Estimated cost:**
- **100 MAU: ≈ $0–4.** One small machine, likely inside Fly's allowance.
- **1k MAU: ≈ $4–7.** One 512 MB–1 GB machine; egress about 1 GB.
- **10k MAU: ≈ $25.** Two 1 GB machines for high availability ($13.40) plus Upstash Fixed ($10).
- In every case, add a database, auth and object storage.

**Lock-in: low.** MIT-licensed and self-hosted.

**React and mobile:** the highest effort. We'd build persistence, receipts, unread counts, reconnection and missed-message sync, auth and scaling ourselves, and integrate FCM and APNs for push. `socket.io-client` works in React and Capacitor.

### Not verified

- **Supabase:** compute-size prices beyond the Micro credit.
- **Firebase:** Cloud Storage price per GB beyond the free amounts.
- **Ably:** whether Ably Chat supports read receipts.
- **Stream:** Build-plan push limits.
- **Hetzner:** exact USD prices (the page lists EUR).

## 3. Voice and video calls

### Bandwidth under the assumptions

- **Through an SFU** (a media server that forwards streams), each participant uploads one stream and downloads one. A 10-minute 720p video call (≈ 1.5 Mbps a stream) is 2 × 1.5 Mbps × 600 s ≈ **225 MB** of egress; an audio call (≈ 50 kbps) is ≈ **7.5 MB**. Monthly egress is ≈ **9.3 GB / 93 GB / 930 GB** at 100 / 1k / 10k MAU. Ingress is about the same and is usually free.
- **Peer-to-peer (P2P)** 1:1 calls send media directly between the two devices. Some sessions can't connect directly and need a **TURN relay**: published figures range from about **8% to 25%** of sessions (callstats.io measured 23%, then 8%; [webrtcHacks](https://webrtchacks.com/usage-stats/), [callstats](https://dialogue-io.github.io/2017/04/25/2nd-webrtc-metrics-report-callstatsio)), and can be 0–50% depending on the users' networks ([BlogGeek](https://bloggeek.me/webrtcglossary/turn/)). The data is mostly from 2016–17. At 20% relayed, TURN egress is ≈ **1.9 / 19 / 186 GB** a month.

### Summary

| Option | Free tier | Unit price | 100 MAU | 1k MAU | 10k MAU | Lock-in |
|---|---|---|---|---|---|---|
| **LiveKit Cloud** ([pricing](https://livekit.com/pricing)) | 5,000 min, 50 GB downstream, 100 concurrent | Ship plan $50/month with 150k min and 250 GB, then $0.0005/min and $0.12/GB. Audio and video cost the same | **$0** | **$50** (16k min is over 5k) | **≈ $137** ($50 + 10k × $0.0005 + 680 GB × $0.12) | Low: the same open-source server can be self-hosted |
| **Daily** ([pricing](https://www.daily.co/pricing/video-sdk/)) | 10,000 participant-min/month | Video $0.004/min; audio-only $0.00099/min if the session never sends video | $0 | **≈ $6–24** (6k billable min) | **≈ $360** (≈ 70k video × $0.004 + 80k audio × $0.00099) | Medium |
| **Agora** ([pricing](https://docs.agora.io/en/realtime-media/rtc/reference/pricing)) | 10,000 standard min/month; an HD minute counts as 4. The allowance ends once you buy a package | Per minute received: audio $0.99/1k, HD (720p) $3.99/1k, Full HD $8.99/1k | **$0** | **≈ $40** | **≈ $398** | High |
| **Twilio Video** ([pricing](https://www.twilio.com/en-us/video/pricing)) | Trial credit only | $0.004 per participant-minute | $6.40 | $64 | $640 | Medium–high |
| **Self-hosted LiveKit** (Apache-2.0) | n/a | A 2 vCPU / 4 GB VM: Hetzner €16.99–19.99 with 20 TB traffic ([pricing](https://www.hetzner.com/cloud/regular-performance/)); DigitalOcean $24 with 4,000 GiB ([pricing](https://www.digitalocean.com/pricing/droplets)); AWS ≈ $0.09/GB egress (secondary source) | ≈ €17–24 | ≈ €17–24 | ≈ €17–36 (Hetzner/DigitalOcean) | Low |
| **Self-hosted Jitsi** (Jitsi Meet + Videobridge, Apache-2.0) | n/a | The same VMs, with 4–8 GB RAM | ≈ €17–36 | ≈ €17–36 | ≈ €36 | Low |
| **P2P + Cloudflare TURN** ([pricing](https://developers.cloudflare.com/realtime/sfu/pricing/)) | 1,000 GB/month | $0.05/GB after that | $0 | $0 | $0 (186 GB) | Low: TURN is a standard |

**Twilio Video's status:** Twilio announced its end of life for 5 Dec 2026, then **reversed that on 21 Oct 2024** ([changelog](https://www.twilio.com/en-us/changelog/-twilio-video-will-remain-a-standalone-product)). The 2026 changelog shows ongoing work. It's still the most expensive per minute here.

**Self-hosting effort:** about a day to set up one SFU node (TLS, UDP ports, DNS, TURN), then a few hours a month for updates and monitoring, with nobody on call but us. LiveKit is built for calls and has first-class React and native SDKs. Jitsi is built for meetings around its iframe UI; a custom 1:1 call screen means using `lib-jitsi-meet`, which is more work.

### TURN options (for P2P, or as a fallback with our own SFU)

| Provider | Free tier | Price | 1.9 / 19 / 186 GB a month |
|---|---|---|---|
| **Cloudflare Realtime TURN** ([docs](https://developers.cloudflare.com/realtime/turn/)) | 1,000 GB/month | $0.05/GB | $0 / $0 / $0 |
| **Twilio Network Traversal** ([pricing](https://www.twilio.com/en-us/stun-turn/pricing)) | STUN free | $0.40/GB (US/EU) | $0.75 / $7.60 / $74 |
| **Metered.ca** ([pricing](https://www.metered.ca/stun-turn)) | 500 MB trial | $99 for 150 GB, $199 for 500 GB (counts ingress and egress) | $99 / $99 / $199 |
| **Xirsys** ([pricing](https://xirsys.com/pricing/)) | 500 MB, hard cap | $39 for 50 GB, $99 for 150 GB, $199 for 500 GB | $39 / $39 / $199 |
| **Self-hosted coturn** | n/a | A small VM, ≈ €6–12 a month | ≈ €6–12 flat |

### P2P without an SFU

It needs only signaling (our realtime channel) plus STUN/TURN, so it costs ≈ $0 with Cloudflare TURN. The tradeoffs: no server-side recording; weaker on poor mobile networks (no simulcast or server-side adaptation); each user's uplink carries the full stream; and group calls need an SFU later anyway.

### React and the Capacitor apps (applies to every option)

- **Web SDKs:** LiveKit (`livekit-client`, `@livekit/components-react`), Daily (`@daily-co/daily-js`, `daily-react`), Agora (Web SDK), Twilio (`twilio-video`). All run inside a WebView.
- **WebRTC in the WebView:** iOS WKWebView supports `getUserMedia` and WebRTC since iOS 14.3 ([WebKit](https://webkit.org/blog/11353/mediarecorder-api/)); the app needs camera and microphone usage descriptions. Developers report Capacitor-specific iOS issues (an error when the origin has a port, black video on some versions; [forum](https://forum.ionicframework.com/t/webrtc-in-ios-14-3-iframe-wkwebview-external-resource/202088)). Android WebView supports WebRTC with the camera and microphone permissions.
- **Incoming calls when the app is closed are the hard part, for every vendor:**
  - **iOS:** the backend sends an APNs **VoIP push** (PushKit), and native code must report it to **CallKit** before the push handler returns, or iOS kills the app and may stop delivering VoIP pushes ([Apple](https://developer.apple.com/documentation/pushkit/responding-to-voip-notifications-from-pushkit)). That needs native Swift or a plugin such as `@capgo/capacitor-callkit-voip` ([npm](https://www.npmjs.com/package/@capgo/capacitor-callkit-voip)). Bridging CallKit's audio session to WebRTC inside a WKWebView is a known pain point ([Apple forums](https://developer.apple.com/forums/thread/685268)); some teams make the call screen native with the vendor's native SDK.
  - **Android:** an FCM high-priority data message, then a full-screen notification or a self-managed `ConnectionService`. That needs a native plugin.
  - **Effort:** several days a platform, whatever the vendor.

### Interim option: share an external meeting link

| Service | Cost | What matters |
|---|---|---|
| **meet.jit.si** | Free | Since 24 Aug 2023 the person who **creates the room must sign in** (Google, GitHub or Facebook); guests don't ([Jitsi blog](https://jitsi.org/blog/authentication-on-meet-jit-si/)). That sign-in can't happen inside an embedded iframe, so **open the link in the browser, don't embed it** ([IFrame API](https://jitsi.org/iframe)). Community reports say embedded meetings are cut after 5 minutes (not confirmed officially). Official embedding is JaaS: free for 25 MAU, then $99/month for 300 MAU ([pricing](https://cpaas.8x8.com/en/pricing/jitsi-as-a-service-pricing/)) |
| **Google Meet** (free) | Free | 1:1 calls up to 24 hours, groups 60 minutes (secondary source: [tl;dv](https://tldv.io/blog/google-meet-time-limit/)). The creator needs a Google account |
| **Zoom** Basic | Free | 40-minute limit, 1:1 included ([Zoom community](https://community.zoom.com/meetings-2/how-long-does-a-free-basic-zoom-meeting-last-81967)) |
| **Whereby** Free | Free | 1 room, 4 attendees, 30-minute meetings ([Whereby](https://whereby.com/information/meetings)) |

### Not verified or conflicting

- **Agora:** its main pricing page shows "$0.59 per 1,000 minutes", which conflicts with the docs table used here ($0.99 audio, $3.99 HD).
- **AWS egress ($0.09/GB)** and the Google Meet, Zoom and JaaS figures come partly from secondary sources.
- **Not confirmed:** LiveKit's license (Apache-2.0) was not re-checked this session, and neither was Capacitor's Android permission handling.
- **The 5-minute cut-off for embedded meet.jit.si** is community-reported only.

## 4. Calendar UI and `.ics`

Requirements: one `Calendar` component fed by props; month, week and agenda views (agenda first on phones); our own CSS Modules and tokens; labels, deadlines and crossed-out cancelled items; strong keyboard and screen-reader support; times stored in UTC and shown in local time; `.ics` export; **no paid licenses**.

Versions, licenses and dates come from the npm registry, downloads from the npm API (week of Dec 10–16, 2026), and sizes from Bundlephobia (min+gzip, whole package, before tree-shaking).

### Libraries

| Option | License | Paid parts to avoid | Latest | Weekly downloads | React 19 | Views | Size |
|---|---|---|---|---|---|---|---|
| **Build our own** on `date-fns` + `@date-fns/tz` | MIT / MIT | none | 4.4.0 (May 2026) / 1.5.0 (May 2026) | 133M / 49M | n/a | what we build | Whole packages 17.5 KB + 2.0 KB; tree-shaken, only what we import (`TZDateMini` is 916 B) |
| **FullCalendar v7** (`@fullcalendar/react`) | MIT | `@fullcalendar/react-scheduler` (timeline and resource views): commercial from $480, or AGPLv3 | 7.2.0 (Dec 2026) | 3.1M | Yes (`^19`) | Month, week/day, list, multi-month: all MIT | Main entry 32 KB + core 5.4 KB + the required `temporal-polyfill`. The full cost with month, week and list views wasn't verified |
| **react-big-calendar** | MIT | none | 1.20.0 (Jun 2026) | 1.6M | Yes | Month, week, work week, day, agenda | 53 KB (bundles lodash, globalize, dayjs) |
| **Schedule-X** (`@schedule-x/react`) | MIT | Premium: drag and drop, resize, the event modal, sidebar, drag to create, resources, Gantt (€479/year or €999 lifetime) | 4.9.2 (Nov 2026) | ≈ 420K | Yes | Day, week, month grid, month agenda, year, list (free) | 39 KB, plus Preact, `@preact/signals` and `temporal-polyfill` |
| **Toast UI Calendar** | MIT | none | 2.1.3 (**Aug 2022**) | 22K | Untested | Month, week, day | 80 KB. **Repository archived** |
| **EventCalendar** (`@event-calendar/core`, vkurko) | MIT | none | 5.24.1 (Dec 2026) | 102K (React wrapper 2.6K) | `>=18` | Day grid, time grid, list, timeline, resources | ≈ 39 KB (brotli, per its README) |
| `react-day-picker` | MIT | none | 10.0.3 (Dec 2026) | 57M | Yes | A month date picker, not an event calendar | 20 KB |
| Mobiscroll | Paid | **Excluded** | | | | | |

**Notes:**
- **Build our own.** `date-fns` handles the grid maths (`startOfWeek`, `eachDayOfInterval`, …) as separate ES modules, so we ship only what we import. Showing UTC instants in local time needs no time-zone library (`Date` + `Intl.DateTimeFormat`). Turning a **date and time typed in a given zone** (the form's event time zone, product §16) into UTC does need one: `@date-fns/tz` (`TZDate`), the current date-fns time-zone package (`date-fns-tz` hasn't had a release since 2024). We control the grid's ARIA (`role="grid"`, arrow keys, `aria-current="date"`), the agenda-first phone layout and the crossed-out styling. The cost is real: month and week grids, multi-day items, overlaps in week view, keyboard navigation. **Estimate: 1.5–3 weeks.**
- **FullCalendar v7** (June 2026) is the strongest free library. Its upgrade guide says every view passes axe (vendor claim), clickable events are buttons, popovers work by keyboard, and named time zones need no plugin. Styling needs its `skeleton.css` plus a theme; customizing means CSS variables or forking a theme, so there's no unstyled mode. Never install `react-scheduler`.
- **react-big-calendar** has long-open accessibility issues (#2045 keyboard access to extra events, #2044 tooltips not reachable by keyboard, #2488 month and year not read, #2538 ARIA roles; a WCAG fix PR opened on 2026-12-15 is still open), slow releases, SASS-based theming that its README warns can break rendering, and a 53 KB size.
- **Schedule-X** defaults its `timezone` to UTC, renders with Preact inside React, says nothing about accessibility, and marks week and month grids as large-screen only.
- **Toast UI Calendar**: the repository is archived (last push June 2024). Don't use it.
- **EventCalendar** is very active and fully MIT, built in Svelte with a little-used React wrapper.

### `.ics` generation

| Package | License | Latest | Weekly downloads | Size | Time zones |
|---|---|---|---|---|---|
| `ics` | ISC | 3.13.3 (Dec 2026) | 1.1M | 22 KB (depends on yup, nanoid, runes2) | UTC (`Z`) or floating local time. **No `TZID` or `VTIMEZONE`** |
| `ical-generator` | MIT | 11.1.5 (Dec 2026) | 1.06M | 9.6 KB | UTC by default; with a `timezone` it writes `DTSTART;TZID=…` and takes a `VTIMEZONE` generator: `@touch4it/ical-timezones` (ISC, 6.2 KB) or `timezones-ical-library` (Apache-2.0, 14.5 KB). Accepts `TZDate` and Temporal objects. Works in the browser and on Node |

**UTC versus `TZID`:** RFC 5545 allows both ([§3.3.5](https://www.rfc-editor.org/rfc/rfc5545#section-3.3.5)). UTC times (`…Z`) are valid and every client shows them in local time, which is enough for one-off events. A `TZID` needs a matching `VTIMEZONE` ([§3.2.19](https://www.rfc-editor.org/rfc/rfc5545#section-3.2.19)); it keeps the original zone and matters for recurring events across daylight-saving changes. To meet "include time zone info" literally, use `TZID` + `VTIMEZONE`.

### Temporal

Temporal ships in Chrome, Edge and Android WebView 144, Firefox 139, and **Safari and iOS WKWebView 27.3, released 2026-12-14**. MDN marks it "limited availability" (not Baseline), and [caniuse](https://caniuse.com/temporal) shows about 73% global support. Capacitor's iOS WebView follows the device's iOS version, so a polyfill (`temporal-polyfill`, MIT, 19 KB) would still be needed. **Not yet a replacement for date-fns**; keep date maths behind a small module so it can move to Temporal later.

### Sources

- npm registry and download API (`registry.npmjs.org/<pkg>`, `api.npmjs.org/downloads/point/last-week/<pkg>`); Bundlephobia API
- [FullCalendar pricing](https://fullcalendar.io/pricing), [React docs](https://fullcalendar.io/docs/react), [v7 upgrade guide](https://fullcalendar.io/docs/upgrading-from-v6)
- [react-big-calendar](https://github.com/bigcalendar/react-big-calendar) (issues #2045, #2044, #2488, #2538; PR #2834)
- [Schedule-X premium](https://schedule-x.dev/premium), [views](https://schedule-x.dev/docs/calendar/views), [configuration](https://schedule-x.dev/docs/calendar/configuration)
- [Toast UI Calendar](https://github.com/nhn/tui.calendar) (archived), [EventCalendar](https://github.com/vkurko/calendar)
- [date-fns](https://github.com/date-fns/date-fns), [@date-fns/tz](https://github.com/date-fns/tz)
- [ics](https://github.com/adamgibbons/ics), [ical-generator](https://github.com/sebbo2002/ical-generator)
- [RFC 5545](https://www.rfc-editor.org/rfc/rfc5545), [MDN Temporal](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal)

**Not verified:** FullCalendar v7's real tree-shaken size with three views, and its axe claim (the vendor's own statement); the size of EventCalendar's React wrapper; Schedule-X's accessibility.

## 5. Recommendations

| Feature | Recommendation | Cost at 100 / 1k / 10k MAU | Why |
|---|---|---|---|
| **Real-time messaging** | **Supabase** (Realtime + Postgres + Auth + Storage) | $0–25 / $25 / ≈ $108–153, plus ≈ $2 more a month as media accumulates | One choice covers the database, auth, media storage and realtime; it's open source and Postgres, so lock-in is low; typing and presence are built in. **Watch:** push notifications need an Edge Function + FCM, and per-delivery billing grows at 10k MAU. Send typing events only while a conversation is open |
| Runner-up | Firebase | ≈ $0 / $2 / $30, plus media storage and egress beyond the free amounts | Cheapest, best push (FCM), but high lock-in and a document data model that doesn't suit the relational data we have (opportunities, participations, follows) |
| **Calls, interim** (Stage 2) | **meet.jit.si links**, opened in the browser | $0 | No media server or backend work. The caller signs in once as moderator. A pasted Google Meet link (24 h for 1:1) is the fallback. Avoid Zoom (40 min) and Whereby (30 min) |
| **Calls, real** (decision gate, earliest Stage 3) | **LiveKit Cloud**, then self-hosted LiveKit if costs grow | $0 / $50 / ≈ $137 (self-hosted ≈ €17–36) | Cheapest managed option at these volumes, lowest lock-in (the same open-source server self-hosts with no client changes), first-class React and native SDKs, group calls later at no extra design cost. Daily (≈ $360 at 10k) is the fallback. Agora and Twilio cost 3–5× more |
| **Calendar UI** | **Build our own** `Calendar` on `date-fns` + `@date-fns/tz` | $0 (MIT) | Agenda-first on phones, our tokens, our crossed-out and label styling, full control of accessibility, a small bundle. Fallback if building takes too long: FullCalendar v7, MIT parts only |
| **`.ics`** | **`ical-generator`** + `@touch4it/ical-timezones`, with `TZID` + `VTIMEZONE` | $0 (MIT, ISC) | Small, writes real time zones, and the same library generates the Stage 2 subscribable feed on the server |

**New runtime dependencies these need** (CLAUDE.md requires the owner's approval): `date-fns`, `@date-fns/tz`, `ical-generator`, `@touch4it/ical-timezones`. All MIT or ISC, no paid tiers.

## 6. What this means for the Stage 2 backend

- **Supabase as the Stage 2 backend.** Choosing Supabase Realtime for messaging effectively chooses Supabase for the backend: Postgres with row-level security, Supabase Auth (sign-up, log-in, sessions), Storage for media, and Edge Functions for server logic. Everything in product §7 maps to tables. Picking it now avoids running a second system just for chat.
- **Server-side secrets are needed** for: signing LiveKit tokens (when real calls come), sending push through FCM and APNs, and generating the calendar feed. Supabase Edge Functions or a small Node service can do all of these.
- **Calls need, when they come:**
  - a token endpoint that checks the caller may call the callee (privacy settings, blocks)
  - a `calls` table for history
  - LiveKit webhooks to record durations
  - device push tokens, including iOS VoIP push
  - a scheduled job that marks unanswered calls as missed
- **Calendar feed:** an endpoint that renders a user's items with `ical-generator`, behind a per-user secret token that can be revoked.
- **Scheduled jobs** for deadline and event reminders (product §15): Supabase's `pg_cron`, or a scheduled function.
- **Push notifications** wait for the Capacitor apps. Until then the web app uses in-app notifications (product §15). Web Push is possible but limited on iOS (product §4).
