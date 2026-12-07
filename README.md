# FoPOW

A social app for skiers and snowboarders: share days on the mountain, find people to ride
with, chat, follow resort conditions and trail maps, take on weekly challenges, and track
ski days with GPS.

- **Live web app:** https://fopow.expo.app
- **Stack:** Expo SDK 58 (React Native 0.88, Expo Router, TypeScript) on the front end,
  Supabase (Postgres, Auth, Storage, Realtime) on the back end. One codebase runs on
  Android, iPhone and the web.

---

## Run it locally

You need Node.js 20 or newer.

```bash
npm install
npx expo start --web      # opens http://localhost:8081
```

Press `a` in the terminal for an Android emulator, or scan the QR code with the Expo Go app
on a phone.

Checks (run before committing):

```bash
npx tsc --noEmit          # typecheck
npx expo lint             # lint
npm test                  # unit tests (GPS tracker, GPX import)
```

### Settings (`.env`)

All values in `.env` are **public** (they ship inside the app), so the file is committed.

| Variable | What it is |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | The Supabase project's URL |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The publishable (public) key. Safe to ship: every table is protected by row level security. |
| `EXPO_PUBLIC_CAPTCHA_PROVIDER` | `hcaptcha` (must match Supabase → Authentication → Attack Protection) |
| `EXPO_PUBLIC_CAPTCHA_SITE_KEY` | hCaptcha **site** key (the secret lives only in Supabase) |

hCaptcha refuses real keys on `localhost`, so for local development create a
`.env.local` (git-ignored) that overrides the key with hCaptcha's public test key:

```bash
EXPO_PUBLIC_CAPTCHA_PROVIDER=hcaptcha
EXPO_PUBLIC_CAPTCHA_SITE_KEY=10000000-ffff-ffff-ffff-000000000001
```

Its tokens are rejected by Supabase, so with the test key you can see the check work but
can't actually sign in locally. To sign in locally, either use the real key on a host name
that's listed in hCaptcha, or temporarily turn CAPTCHA off in Supabase.

---

## How the code is organised

```
src/
  app/            Screens. Every file is a route (Expo Router).
    _layout.tsx     Root: fonts, session restore, the screen stack, app-wide overlays
    (tabs)/         The tab bar: Feed, Crew, Explore (hubs), Challenges, Map, Profile
    welcome.tsx     First screen for signed-out visitors (sign up, sign in, guest)
    sign-in.tsx     Sign up / sign in / forgot password
    chats.tsx       Inbox;  chat/[id].tsx one conversation
    composer.tsx    New post (photo or video, framing, tags, share to story)
    story/[id].tsx  Story viewer (replies become chat messages)
    video/[id].tsx  Full-screen video
    hub/[id].tsx, rider/[id].tsx, match/[id].tsx, badge/[id].tsx, ...
  components/     Reusable pieces: PostCard, PostVideo, TileMap, RiderCard, CaptchaHost, ui.tsx (buttons, text, cards)
  store/useApp.ts App state (Zustand). Screens call its actions; it updates the screen
                  right away, saves through the data layer, and rolls back on failure.
  data/
    api.ts        The only place that talks to Supabase (reads, writes, uploads, realtime)
    types.ts      The app's data types
    resortMap.ts  Loads a resort's runs, lifts and spots for the Map tab
    badgeSpots.ts FoPOW badge locations on the map (Jackson Hole, Aspen Snowmass)
    seed.ts       Demo game content not yet in the database (badges, objectives, scrapbook)
  lib/            Helpers: supabase client, CAPTCHA, GPS tracking + GPX import, formatting, images
  theme.ts        Colors, fonts, spacing, regions
assets/           Images, sample videos, fonts
supabase/migrations/  The full database setup, in order (see below)
```

**Data flow:** screen → `useApp` action → `api` → Supabase. Screens never call Supabase
directly. Live changes (new messages, reactions, matches, board posts) arrive through
Supabase Realtime and are merged into the store.

---

## Back end (Supabase)

Project: `tutppqkecttulztieyxx` (region us-west-1, free plan).

`supabase/migrations/` holds every database change in order: tables, security rules,
functions and scheduled jobs. Applied to an empty Supabase project, they rebuild the
schema. They don't include the sample content (resorts, sample riders, posts, stories,
board threads) or the trail-map data, which were loaded directly.

Key pieces:

- **Row level security on every table.** Anyone signed in can read public content; you can
  only change your own rows. Chats, matches and swipes are visible only to the people in them.
- **Guests.** "Continue as guest" is an anonymous Supabase session. Guests can read
  everything public but can't write (enforced by `is_member()` policies). A nightly job
  (`pg_cron`, 09:15 UTC) deletes guest accounts unused for 7 days.
- **Sign-up.** A trigger (`handle_new_user`) creates the profile and two starter
  conversations so a new rider's inbox isn't empty.
- **Functions:** `swipe()` (records a swipe, returns a match when it's mutual),
  `open_chat()` (starts a chat from a story reply; otherwise only with your crew),
  `mark_read()`, and `apply_ski_day` (a trigger that adds a logged day to season totals).
- **Storage:** public `media` bucket, 50 MB per file; riders can only upload into their
  own folder.
- **CAPTCHA:** hCaptcha protects sign-up, sign-in, guest sessions and password reset.
- **Trail maps:** `resort_maps` holds runs, lifts and spots for all 50 resorts
  (© OpenStreetMap contributors, via OpenSkiMap), read-only to the app.

Still to set in the Supabase dashboard: under Authentication → URL Configuration, add
`https://fopow.expo.app/**` to Redirect URLs so password-reset emails open the live site.

---

## Deploy the web app

The live site is on Expo's EAS Hosting (account `justinv56`, project `fopow`). Build with
the **real** CAPTCHA key (passed explicitly so a local `.env.local` test key can't sneak in),
then deploy:

```bash
EXPO_PUBLIC_CAPTCHA_PROVIDER=hcaptcha EXPO_PUBLIC_CAPTCHA_SITE_KEY=<site key from .env> npx expo export --platform web
npx eas-cli@latest deploy --prod
```

You need to be logged in to that Expo account (`npx expo login`). Android builds (APK) also go
through EAS: `npx eas-cli@latest build --platform android --profile preview`.

---

## Known gaps

- Badges, weekly objectives and the scrapbook are still demo content (`src/data/seed.ts`).
- Video posts don't get an automatic poster frame yet; until they play, they show the
  clip's first frame (or a poster image for the bundled samples).
- `landing/` is an older standalone marketing page from the first prototype.
