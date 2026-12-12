# Architecture

Numbered decisions, immich-tv ADR style. Status: proposed → accepted once
verified on the physical TV.

## ADR 0001 — Static Tizen web app, no framework (accepted)

Static app: `config.xml`, `index.html`, plain CSS, vanilla ES2020 JS modules.
No React/Vue, no bundler, no server-side rendering. Target Chromium 85
(Tizen 6.5). Package id `otvtv0001`, app id `otvtv0001.OpenTubeTV`,
`required_version="3.0"` (verified installable on this TV via TizenBrew's
manifest and our own wrapper deploys).

Consequence: no hot reload on the TV; deploys are sdb pushes. Acceptable at
this scale; a build step can be added later without re-architecting.

## ADR 0002 — Data layer reads E2E collections client-side (accepted)

The account is encrypted-sync-only (plaintext endpoints 409). The app logs
in with username/password (stored in app localStorage after first entry),
fetches the encrypted_sync manifest and collections, and decrypts with the
privacy passphrase via WebCrypto. The derived raw key is cached in
localStorage; the passphrase itself is discarded after derivation.

Fallback: if `crypto.subtle` is unavailable in the packaged-app origin, use
a bundled JS PBKDF2/AES implementation (600k iters ≈ slow, one-time, then
cached). Decision deferred until tested on the TV.

M1 collections: `subscriptions`, `history` (read-only). `settings`, `playlists`
etc. are later milestones.

## ADR 0003 — Screen shell + spatial navigation (accepted)

Destinations: Home, Subscriptions, Search, Channel, Player, Settings.
The shell owns: splash, destination switching, the Back stack, and remote
key registration (media keys via TVInputDevice; Back = close overlay →
history back → exit confirm at root). Screens own their internal focus.

D-pad focus movement = the vendored WICG spatial-navigation polyfill
(`window.navigate`, `focusableAreas()`); each screen marks its containers
with `spatnav-container` styles where the spec's default search needs help.

## ADR 0004 — Playback via Invidious DASH + shaka (accepted for M1)

Video detail and DASH manifest come from the Invidious API behind the
OpenTubeX web origin. Playback uses vendored shaka-player (plain build, no
shaka UI) with a custom TV control bar. Chromium 85 gaps that shaka needs
(`Promise.withResolvers`, `Intl.Segmenter`) are polyfilled in
`js/vendor/polyfills.js` — the same two polyfills bridge.js already proved
necessary on this webview.

Progressive MP4 (itag 18) is the fallback when DASH fails.

## Milestones

- **M1 (this repo's first runnable state)**: shell + splash, Home
  (Continue-watching rail + Trending), Subscriptions grid, Search with the
  system IME, Channel view, Player (DASH, seek ±10s, play/pause), Settings
  (login + passphrase). Read-only sync.
- **M2**: feed aggregator for a real "latest uploads" rail (server-side RSS
  merge with cache), watch-position writes (encrypted PUT), playlists.
- **M3**: subscription groups, channel sort/filter, high-contrast theme.
