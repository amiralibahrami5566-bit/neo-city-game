const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const server = http.createServer((req, res) => {
  if (req.url === "/multiplayer/lan.js") {
    res.writeHead(200, { "content-type": "text/javascript; charset=utf-8", "access-control-allow-origin": "*" });
    return fs.createReadStream(path.join(__dirname, "lan.js")).pipe(res);
  }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end("<!doctype html><meta charset=utf-8><title>DUST YARD LAN test</title><p>WebRTC test</p>");
});
(async () => {
  let browser;
  await new Promise(resolve => server.listen(18766, "127.0.0.1", resolve));
  try {
    browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
    const host = await browser.newPage();
    const guest = await browser.newPage();
    const base = "http://127.0.0.1:18766/";
    await Promise.all([host.goto(base), guest.goto(base)]);
    await Promise.all([host.evaluate(async () => {
      window.received = [];
      window.api = await import("/multiplayer/lan.js");
      window.api.setLanCallbacks(data => window.received.push({ type: "state", data }), status => window.status = status, data => window.received.push({ type: "session", data }));
    }), guest.evaluate(async () => {
      window.received = [];
      window.api = await import("/multiplayer/lan.js");
      window.api.setLanCallbacks(data => window.received.push({ type: "state", data }), status => window.status = status, data => window.received.push({ type: "session", data }));
    })]);
    const offer = await host.evaluate(() => window.api.createLanOffer());
    const answer = await guest.evaluate(offerText => window.api.acceptLanOffer(offerText), offer);
    await host.evaluate(answerText => window.api.acceptLanAnswer(answerText), answer);
    await Promise.all([
      host.waitForFunction(() => window.api.isLanConnected(), { timeout: 15000 }),
      guest.waitForFunction(() => window.api.isLanConnected(), { timeout: 15000 })
    ]);
    await host.evaluate(() => {
      window.api.sendLanState({ x: 4, z: -2, score: 17, shield: 80 });
      window.api.sendLanSession({ map: "nightport", mode: "zone" });
    });
    await guest.waitForFunction(() => window.received.length >= 2, { timeout: 5000 });
    const received = await guest.evaluate(() => window.received);
    if (received[0]?.type !== "state" || received[0].data.x !== 4 || received[0].data.score !== 17) throw new Error("LAN state packet did not arrive");
    if (received[1]?.type !== "session" || received[1].data.map !== "nightport") throw new Error("LAN session packet did not arrive");
    console.log("PASS: two independent Chromium peers completed manual SDP pairing and exchanged state/session packets.");
    await host.evaluate(() => window.api.closeLan());
    await guest.evaluate(() => window.api.closeLan());
  } catch (error) {
    console.error("LAN BROWSER TEST FAILED:", error);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})();
