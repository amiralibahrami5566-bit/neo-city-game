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
- `state` relays validated player position, heading, vehicle state, and session score to the other player.
- `leave_room` exits the room.

Rooms are held in memory and disappear when the service restarts or sleeps. This is an early prototype: it does not yet provide accounts, matchmaking queues, anti-cheat validation, persistent match history, or authoritative simulation. The game client needs internet access to reach this signaling/relay service.

## Design and AI update

- Five procedural environments have named route, landmark and hidden-area metadata in `maps.js`.
- Training drones now have three navigation roles (scout, guardian, courier) and switch among patrol, orbit, evade and retreat states. In zone mode, some roles bias their route toward unvisited scan areas.
- This is nonviolent training behavior; no weapon or attack behavior is implemented.

## Remaining limitations

- The online room service still relays player position and score only. This is not a full authoritative match, and objective completion, complete event history and persistent player identities are not synchronized.
- Hotspot-only LAN play without access to the signaling service is not supported by this static browser deployment.
- Profiles remain local to each browser. Cross-device profile synchronization requires persistent database storage and an authenticated account system.
- GitHub Actions can test code and protocol behavior, but cannot verify gameplay on two physical phones.
