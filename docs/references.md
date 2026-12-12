# References gathered 2026-12-11

What was studied before writing any code, and what was taken from each.

## immich-tv-for-samsung (rfsmason) — the primary blueprint

A TV-first, read-only Samsung Tizen web app for Immich, with public numbered
ADRs. Same class of problem: a desktop web service that needed a real TV UI.

- ADR 0001 — start with a minimum static Tizen app (config.xml, plain CSS,
  ES5/ES20xx JS, no framework) until the deploy path is proven.
- ADR 0007 — application shell with explicit top-level destinations
  (Home/Photos/Albums/Search/Settings); shell owns splash dismissal, rail
  focus and Back; screens own their internal focus. Splash covers real
  loading, reveals Home only when rails are loaded, capped at 10 s.
- ADR 0009 — Home as horizontal "rails" (rows): each rail ≤18 items, loads
  independently with its own status, opens a shared viewer; Back restores
  the original tile focus.
- README — focus must be discoverable without hover; high-contrast theme;
  exit confirmation on Back at the app root; `tizen.tvinputdevice` key
  registration; esbuild + `browserslist: chrome 63` compat lint (we target
  Chromium 85 / Tizen 6.5, easier).

## TizenTube / TizenBrew (reisxd)

- `mods/spatial-navigation-polyfill.js` = the WICG/LG spatial-navigation
  polyfill (MIT, W3C CSS Nav spec), battle-tested on Tizen — vendored
  verbatim instead of hand-rolling D-pad logic.
- TVInputDevice key registration lists for media keys.
- TizenBrew's mod injection needs its background service + `0 debug` CDP;
  on our Frame the service never starts, which is why this project is a
  plain packaged app instead.

## OpenTubeX sync-server (OpenTubeX/sync-server, branch main)

- `POST /v1/account/login` `{name, password}` → `{jwt}`; JWT is sent as the
  raw `Authorization` header value (no `Bearer ` prefix).
- `GET /v1/encrypted_sync` → manifest `{collections: [{collection, revision}]}`.
- `GET /v1/encrypted_sync/{collection}` → `{collection, revision, payload}`.
- Plaintext endpoints return **409** once an account has uploaded encrypted
  data ("this account requires the encrypted sync endpoint") — verified
  against our account, so E2E decryption is mandatory, not optional.
- name_hash = HMAC-SHA256(key=username, msg=USERNAME_SECRET), hex with `0x`
  prefix (only matters for server-side work, not the client).

## OpenTubeX app (branch development) — E2E crypto

`src/renderer/helpers/sync-server-privacy-crypto.js`:

- Envelope JSON: `{version, kdf:{name:"PBKDF2",hash:"SHA-256",iterations:600000,
  salt:<b64>}, cipher:{name:"AES-GCM", iv:<b64>}, compression?:{name:"gzip"},
  ciphertext:<b64>}`.
- Key = PBKDF2-SHA256(passphrase, salt, 600 000 iters), AES-GCM-256.
- AAD v2 = `OpenTubeX encrypted sync v2\n${context}` with
  `context = "collection:<name>"`; v1 payloads use the unbound
  `OpenTubeX encrypted sync v1` AAD.
- Plaintext = `[4-byte BE gzip length][gzip payload][0x20 padding]`, or raw
  JSON when uncompressed; document = `{version, data}`.

## Verified live (2026-12-11, our server)

- `subscriptions` → array of `{id, name, avatar, verified}` (104 channels).
- `history` → array of
  `{video: {id, title, upload_date, uploader:{id,name,avatar}, thumbnail_url,
  duration}, metadata: {added_date, watched_state: "watching"|"watched",
  position_millis}}` (40 entries) → Continue-watching rail.

## Invidious (bundled by OpenTubeX web, reachable via the web origin)

- `/api/v1/search?q=`, `/api/v1/trending`, `/api/v1/videos/{id}`,
  `/api/v1/channels/{id}/videos` — all proxied by the OpenTubeX web nginx.
- `/api/manifest/dash/id/{videoId}` → DASH MPD (200, ~47 KB for a 24 min
  video) — the same playback path the current web app uses on this TV.
- Progressive `formatStreams` currently only offers itag 18 (360p), so
  DASH+shaka is required for HD.

## TV UX conventions (Android TV leanback / 10-foot guidance)

- One focused element at a time; focus state must be visible without hover
  (scale-up + ring).
- Rows ("rails") as the primary browsing grammar; content-first, chrome
  minimal; Back must always have a predictable target; exit confirm at root.
- 10-foot rules: large type (≥ 24 px at 1080p), high contrast, generous
  spacing, text short.
