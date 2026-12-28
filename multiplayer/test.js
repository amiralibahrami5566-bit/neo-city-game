const { spawn } = require("node:child_process");
const { WebSocket } = require("ws");
const PORT = 18765;
const BASE = `http://127.0.0.1:${PORT}`;
const WS_URL = `ws://127.0.0.1:${PORT}/ws`;
let server;
function assert(condition, message) { if (!condition) throw new Error(message); }
function connect() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(WS_URL);
    const timer = setTimeout(() => reject(new Error("WebSocket connection timeout")), 5000);
    ws.once("open", () => { clearTimeout(timer); resolve(ws); });
    ws.once("error", err => { clearTimeout(timer); reject(err); });
  });
}
function nextMessage(ws, expected, timeout = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { ws.off("message", onMessage); reject(new Error(`Timed out waiting for ${expected}`)); }, timeout);
    function onMessage(raw) {
      let msg;
      try { msg = JSON.parse(raw.toString()); } catch { return; }
      if (msg.type !== expected) return;
      clearTimeout(timer);
      ws.off("message", onMessage);
      resolve(msg);
    }
    ws.on("message", onMessage);
  });
}
async function waitForHealth() {
  for (let i = 0; i < 50; i++) {
    try {
      const response = await fetch(BASE + "/healthz");
      if (response.ok) return response.json();
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error("Health endpoint did not become ready");
}
(async () => {
  const sockets = [];
  try {
    server = spawn(process.execPath, ["server.js"], { cwd: __dirname, env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });
    const health = await waitForHealth();
    assert(health.ok === true, "Health endpoint did not report ok");
    const profileKey = "a".repeat(64);
    if (process.env.DATABASE_URL) {
      let ready = health.profileStorage;
      for (let i = 0; i < 50 && !ready; i++) {
        await new Promise(resolve => setTimeout(resolve, 100));
        ready = (await (await fetch(BASE + "/healthz")).json()).profileStorage;
      }
      assert(ready === true, "Configured PostgreSQL profile storage did not become ready");
      const save = await fetch(BASE + "/api/profile", {
        method: "PUT",
        headers: { "content-type": "application/json", "x-profile-key": profileKey },
        body: JSON.stringify({ credits: 321, profile: { best: 900, total: 1400, games: 12, skin: "copper", owned: ["default", "copper"], achievements: ["first-scan"], lastScore: 90, lastMode: "zone", lastTime: 123 } })
      });
      assert(save.status === 200 && (await save.json()).ok === true, "Cloud profile save failed");
      const load = await fetch(BASE + "/api/profile", { headers: { "x-profile-key": profileKey } });
      const restored = await load.json();
      assert(load.status === 200 && restored.profile?.credits === 321 && restored.profile?.profile?.best === 900 && restored.profile?.profile?.skin === "copper", "Cloud profile round-trip failed");
      const invalid = await fetch(BASE + "/api/profile", { headers: { "x-profile-key": "bad" } });
      assert(invalid.status === 400, "Invalid profile keys must be rejected");
    } else {
      assert(health.profileStorage === false, "No DATABASE_URL should report profile storage as unavailable");
      const profileResponse = await fetch(BASE + "/api/profile", { headers: { "x-profile-key": profileKey } });
      assert(profileResponse.status === 503, "Profile API must clearly report when persistent storage is not configured");
    }

    const host = await connect(); sockets.push(host);
    const createdPromise = nextMessage(host, "room_created");
    host.send(JSON.stringify({ type: "create_room" }));
    const created = await createdPromise;
    assert(/^[A-HJ-NP-Z2-9]{6}$/.test(created.code), "Room code format is invalid");

    const guest = await connect(); sockets.push(guest);
    const hostJoinedPromise = nextMessage(host, "peer_joined");
    const guestJoinedPromise = nextMessage(guest, "room_joined");
    guest.send(JSON.stringify({ type: "join_room", code: created.code }));
    const [hostJoined, guestJoined] = await Promise.all([hostJoinedPromise, guestJoinedPromise]);
    assert(hostJoined.type === "peer_joined" && guestJoined.code === created.code, "Room join handshake failed");

    const matchStartPromise = nextMessage(guest, "match_start");
    host.send(JSON.stringify({ type: "match_start", data: { map: "nightport", mode: "zone" } }));
    const matchStart = await matchStartPromise;
    assert(matchStart.data.map === "nightport" && matchStart.data.mode === "zone", "Host session configuration was not synchronized");
    const deniedStartPromise = nextMessage(guest, "error");
    guest.send(JSON.stringify({ type: "match_start", data: { map: "basin", mode: "practice" } }));
    const deniedStart = await deniedStartPromise;
    assert(deniedStart.message.includes("host"), "Guest was incorrectly allowed to control the shared session");

    const peerStatePromise = nextMessage(host, "peer_state");
    guest.send(JSON.stringify({ type: "state", data: { x: 12, z: -7, yaw: 1.25, vehicle: true, score: 42, map: "nightport", mode: "zone", time: 31, zoneCount: 2 } }));
    const peerState = await peerStatePromise;
    assert(peerState.data.x === 12 && peerState.data.z === -7 && peerState.data.score === 42 && peerState.data.map === "nightport" && peerState.data.mode === "zone" && peerState.data.zoneCount === 2 && peerState.data.shield === 100, "Expanded player/session state relay failed");

    const leftPromise = nextMessage(host, "peer_left");
    guest.send(JSON.stringify({ type: "leave_room" }));
    await leftPromise;

    host.send(JSON.stringify({ type: "state", data: { x: -4, z: 8, yaw: 0.5, vehicle: false, score: 9, map: "nightport", mode: "zone", time: 37, zoneCount: 2 } }));
    await new Promise(resolve => setTimeout(resolve, 80));
    const lateGuest = await connect(); sockets.push(lateGuest);
    const lateJoinedPromise = nextMessage(host, "peer_joined");
    const lateStatePromise = nextMessage(lateGuest, "peer_state");
    const lateRoomPromise = nextMessage(lateGuest, "room_joined");
    const lateSessionPromise = nextMessage(lateGuest, "match_start");
    lateGuest.send(JSON.stringify({ type: "join_room", code: created.code }));
    await Promise.all([lateJoinedPromise, lateRoomPromise]);
    const [lateJoinState, lateSession] = await Promise.all([lateStatePromise, lateSessionPromise]);
    assert(lateSession.data.map === "nightport" && lateSession.data.mode === "zone", "Late join did not receive active match configuration");
    assert(lateJoinState.data.map === "nightport" && lateJoinState.data.zoneCount === 2, "Late join did not receive last known session state");
    const lateLeft = nextMessage(host, "peer_left");
    lateGuest.send(JSON.stringify({ type: "leave_room" }));
    await lateLeft;

    const guest2 = await connect(); sockets.push(guest2);
    const hostJoined2 = nextMessage(host, "peer_joined");
    const guestJoined2 = nextMessage(guest2, "room_joined");
    guest2.send(JSON.stringify({ type: "join_room", code: created.code }));
    await Promise.all([hostJoined2, guestJoined2]);

    const third = await connect(); sockets.push(third);
    const fullPromise = nextMessage(third, "error");
    third.send(JSON.stringify({ type: "join_room", code: created.code }));
    const full = await fullPromise;
    assert(full.message === "Room is full", "Room capacity limit failed");

    const endedPromise = nextMessage(guest2, "match_end");
    host.send(JSON.stringify({ type: "match_end" }));
    await endedPromise;

    const leftPromise2 = nextMessage(host, "peer_left");
    guest2.send(JSON.stringify({ type: "leave_room" }));
    await leftPromise2;
    host.send(JSON.stringify({ type: "leave_room" }));
    const finalHealth = await (await fetch(BASE + "/healthz")).json();
    assert(finalHealth.rooms === 0, "Empty room was not cleaned up");

    console.log("PASS: health endpoint, room creation, two-player join, state relay, room capacity, peer leave, and empty-room cleanup.");
  } catch (error) {
    console.error("FAIL:", error.message);
    process.exitCode = 1;
  } finally {
    for (const ws of sockets) try { ws.close(); } catch {}
    if (server) server.kill("SIGTERM");
  }
})();
