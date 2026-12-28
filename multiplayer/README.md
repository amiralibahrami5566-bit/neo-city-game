# DUST YARD Matchmaking

This directory contains the lightweight WebSocket room service used by the browser game.

## Runtime
- Node.js 20+
- `npm install`
- `npm start`
- Health endpoint: `/healthz`
- WebSocket endpoint: `/ws`

## Room protocol
- `create_room` creates a private six-character room.
- `join_room` joins an existing room (maximum two clients).
- `state` relays validated player position, heading, vehicle state, score, map, mode, elapsed time and zone progress. The most recent state is sent to a late-joining second player.
- `leave_room` exits the room.

Rooms are held in memory and disappear when the service restarts or sleeps. This is an early prototype: it does not yet provide accounts, matchmaking queues, anti-cheat validation, persistent match history, or authoritative simulation. The game client needs internet access to reach this signaling/relay service.

## Design and AI update

- Five procedural environments have named route, landmark and hidden-area metadata in `maps.js`.
- Training drones now have three navigation roles (scout, guardian, courier) and switch among patrol, orbit, evade and retreat states. In zone mode, some roles bias their route toward unvisited scan areas.
- This is nonviolent training behavior; no weapon or attack behavior is implemented.

## Local hotspot / Wi-Fi mode

The game now includes direct WebRTC data-channel pairing with no STUN server. Both phones must already have the game page loaded and be on the same hotspot or Wi-Fi. Pairing is manual: one phone creates an invitation, the other creates a reply, and the host applies it. This avoids the internet signaling server, but iOS Safari and router isolation behavior still require a real two-phone test.

## Cloud profile storage

The server exposes `GET/PUT /api/profile` using a 256-bit client-generated profile key; only its SHA-256 hash is stored. The API is intentionally disabled until `DATABASE_URL` points to persistent Postgres. Never use a free Render Postgres database as permanent storage: Render states that free databases expire after 30 days. No paid database was created or billing enabled in this change.

## Remaining limitations

- Online multiplayer remains a two-player prototype, not an authoritative simulation. The client can still send untrusted scores and there is no anti-cheat or persistent match history.
- LAN pairing uses copy/paste SDP and has not yet been verified on two physical iPhones. Both devices must be on the same local network and have the game loaded.
- Cloud profile API code is present but inactive until a persistent database is connected. The profile key is a bearer secret; users must keep it private and copy it to their other device.
- GitHub Actions can test code and protocol behavior, but cannot verify gameplay on two physical phones.
