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
