let peer = null;
let channel = null;
let onState = () => {};
let onStatus = () => {};
function waitForIce(pc, timeout = 12000) {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise(resolve => {
    const done = () => { clearTimeout(timer); pc.removeEventListener("icegatheringstatechange", check); resolve(); };
    const check = () => { if (pc.iceGatheringState === "complete") done(); };
    const timer = setTimeout(done, timeout);
    pc.addEventListener("icegatheringstatechange", check);
  });
}
function bindChannel(dc) {
  channel = dc;
  dc.onopen = () => onStatus("LAN CONNECTED");
  dc.onclose = () => onStatus("LAN DISCONNECTED");
  dc.onerror = () => onStatus("LAN CONNECTION ERROR");
  dc.onmessage = event => {
    try { const msg = JSON.parse(event.data); if (msg.type === "state" && msg.data) onState(msg.data); } catch {}
  };
}
function newPeer() {
  if (peer) peer.close();
  peer = new RTCPeerConnection({ iceServers: [] });
  peer.onconnectionstatechange = () => {
    if (peer && ["failed", "disconnected", "closed"].includes(peer.connectionState)) onStatus("LAN " + peer.connectionState.toUpperCase());
  };
  peer.ondatachannel = event => bindChannel(event.channel);
  return peer;
}
export async function createLanOffer() {
  const pc = newPeer();
  bindChannel(pc.createDataChannel("dust-yard-session"));
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  await waitForIce(pc);
  return JSON.stringify(pc.localDescription);
}
export async function acceptLanOffer(offerText) {
  const pc = newPeer();
  await pc.setRemoteDescription(JSON.parse(offerText));
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  await waitForIce(pc);
  return JSON.stringify(pc.localDescription);
}
export async function acceptLanAnswer(answerText) {
  if (!peer) throw new Error("Create the LAN invitation first.");
  await peer.setRemoteDescription(JSON.parse(answerText));
}
export function sendLanState(data) {
  if (channel && channel.readyState === "open") channel.send(JSON.stringify({ type: "state", data }));
}
export function setLanCallbacks(stateCallback, statusCallback) {
  onState = stateCallback || (() => {});
  onStatus = statusCallback || (() => {});
}
export function closeLan() {
  if (channel) { try { channel.close(); } catch {} }
  if (peer) { try { peer.close(); } catch {} }
  channel = null;
  peer = null;
  onStatus("LAN CLOSED");
}
export function isLanConnected() { return !!channel && channel.readyState === "open"; }
