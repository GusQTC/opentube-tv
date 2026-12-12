# opentube-tv

A TV-first client for [OpenTubeX](https://opentubex.org) on Samsung Tizen TVs.
Static Tizen web application — no framework, no build server, no injector
middleware. Talks directly to the self-hosted OpenTubeX sync server and its
bundled Invidious.

## Why

The OpenTubeX web app is desktop-shaped and registers no keyboard/remote
handlers, so on a TV the remote is dead. This project is a native-shaped,
remote-first UI for the same backend: your subscriptions (end-to-end
encrypted sync), your watch history, Invidious search and playback.

## Architecture (ADR summary — details in docs/)

- **Static Tizen web app** (config.xml + index.html + vanilla ES2020 JS),
  target Chromium 85 (Tizen 6.5). Sideloading via the existing sdb pipeline.
- **Navigation**: WICG/LG spatial-navigation polyfill (vendored) + explicit
  focus management per screen controller; screen shell with a Back stack.
- **Data**: sync-server E2E collections, decrypted client-side
  (PBKDF2-SHA256 600k → AES-GCM-256, per-collection AAD binding).
  The server never sees plaintext; the TV app stores only the derived key.
- **Playback**: Invidious DASH manifest + vendored shaka-player, custom
  TV control bar. Progressive MP4 fallback.
- **Read-only sync in M1** (subscriptions, history). Writes (watch position,
  history updates) are a later milestone.

## Deploy

See `tools/deploy.sh` (packages with `tizen.sh`, installs over sdb with the
homelab TV certificate profile).

## Status

Milestone 1 in progress — see docs/architecture.md.
