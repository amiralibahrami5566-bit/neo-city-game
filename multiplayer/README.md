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

Rooms are held in memory and disappear when the service restarts or sleeps. Host-controlled map/mode session start is synchronized to the guest. The service relays sanitized movement, score display, shield, vehicle, animation and objective progress. Rooms remain in memory and this is still a two-player relay prototype, not an authoritative anti-cheat simulation. Online play requires internet.

## Design and AI update

- Five procedural environments have named route, landmark and hidden-area metadata in `maps.js`.
- Training drones now have three navigation roles (scout, guardian, courier) and switch among patrol, orbit, evade and retreat states. In zone mode, some roles bias their route toward unvisited scan areas.
- This is nonviolent training behavior; no weapon or attack behavior is implemented.

## Local hotspot / Wi-Fi mode

The game now includes direct WebRTC data-channel pairing with no STUN server. Both phones must already have the game page loaded and be on the same hotspot or Wi-Fi. Pairing is manual: one phone creates an invitation, the other creates a reply, and the host applies it. Host-selected map/mode is sent over the data channel after connection. This avoids the internet signaling server, but iOS Safari, hotspot isolation and real two-phone connectivity still require physical testing.

## Cloud profile storage

The server exposes `GET/PUT /api/profile` using a 256-bit client-generated profile key; only its SHA-256 hash is stored. The API remains disabled until `DATABASE_URL` points to persistent Postgres. Add a pooled Neon Postgres URL to the Render service environment to enable it; do not paste database secrets into chat. A persistent database has not yet been connected.

## Offline support

- Three.js r160 is bundled locally in `vendor/three.module.js`.
- Map surfaces are generated locally with canvas textures; no Poly Haven texture download is required at runtime.
- `sw.js` precaches the HTML, map module, LAN module, local Three.js bundle and manifest. The game must be opened online once so the service worker can install and cache these files; subsequent launches can work offline from the same browser origin. Online matchmaking and cloud profile sync still need internet.

## Remaining limitations

- Online multiplayer remains a two-player prototype, not an authoritative simulation. The client can still send untrusted scores and there is no anti-cheat or persistent match history.
- LAN pairing uses copy/paste SDP and has not yet been verified on two physical iPhones. Both devices must be on the same local network and have the game loaded.
- Cloud profile API code is present but inactive until a persistent database is connected. The profile key is a bearer secret; users must keep it private and copy it to their other device.
- GitHub Actions can test code and protocol behavior, but cannot verify gameplay on two physical phones.
