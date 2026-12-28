const http = require("node:http");
const { WebSocketServer, WebSocket } = require("ws");
const PORT = Number(process.env.PORT || 10000);
const rooms = new Map();
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function roomCode(){let code;do{code="";for(let i=0;i<6;i++)code+=alphabet[Math.floor(Math.random()*alphabet.length)]}while(rooms.has(code));return code}
function send(ws,data){if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(data))}
function leave(ws){const code=ws.roomCode;if(!code)return;const room=rooms.get(code);ws.roomCode=null;if(!room)return;room.clients.delete(ws);for(const peer of room.clients)send(peer,{type:"peer_left"});if(room.clients.size===0)rooms.delete(code);else if(room.host===ws)room.host=[...room.clients][0]}
const server=http.createServer((req,res)=>{if(req.url==="/healthz"||req.url==="/"){res.writeHead(200,{"content-type":"application/json","access-control-allow-origin":"*"});return res.end(JSON.stringify({ok:true,service:"dust-yard-matchmaking",rooms:rooms.size}))}res.writeHead(404);res.end("not found")});
const wss=new WebSocketServer({server,path:"/ws",maxPayload:64*1024});
wss.on("connection",ws=>{ws.isAlive=true;ws.on("pong",()=>ws.isAlive=true);ws.on("message",raw=>{let msg;try{msg=JSON.parse(raw.toString())}catch{return send(ws,{type:"error",message:"Invalid message"})}
 if(msg.type==="create_room"){leave(ws);const code=roomCode(),room={host:ws,clients:new Set([ws])};rooms.set(code,room);ws.roomCode=code;return send(ws,{type:"room_created",code,role:"host"})}
 if(msg.type==="join_room"){leave(ws);const code=String(msg.code||"").toUpperCase().replace(/[^A-Z0-9]/g,"");const room=rooms.get(code);if(!room)return send(ws,{type:"error",message:"Room not found"});if(room.clients.size>=2)return send(ws,{type:"error",message:"Room is full"});room.clients.add(ws);ws.roomCode=code;send(ws,{type:"room_joined",code,role:"guest"});send(room.host,{type:"peer_joined"});if(room.lastState)send(ws,{type:"peer_state",data:room.lastState});return}
 if(msg.type==="signal"){const room=rooms.get(ws.roomCode);if(!room||!room.clients.has(ws))return;for(const peer of room.clients)if(peer!==ws)send(peer,{type:"signal",data:msg.data})}
 if(msg.type==="state"){const room=rooms.get(ws.roomCode);if(!room||!room.clients.has(ws))return;const now=Date.now();if(now-(ws.lastStateAt||0)<60)return;ws.lastStateAt=now;const data=msg.data||{};if(!Number.isFinite(data.x)||!Number.isFinite(data.z)||!Number.isFinite(data.yaw))return;const maps=["basin","rustworks","dryriver","saltflats","nightport"],modes=["practice","timed","zone"];const safe={x:Math.max(-50,Math.min(50,data.x)),z:Math.max(-50,Math.min(50,data.z)),yaw:((data.yaw+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI,vehicle:!!data.vehicle,score:Math.max(0,Math.min(999999,Number.isFinite(data.score)?data.score:0)),map:maps.includes(data.map)?data.map:"basin",mode:modes.includes(data.mode)?data.mode:"practice",time:Math.max(0,Math.min(86400,Number.isFinite(data.time)?data.time:0)),zoneCount:Math.max(0,Math.min(3,Number.isInteger(data.zoneCount)?data.zoneCount:0))};room.lastState=safe;for(const peer of room.clients)if(peer!==ws)send(peer,{type:"peer_state",data:safe})}
 if(msg.type==="leave_room")leave(ws);
 });ws.on("close",()=>leave(ws));ws.on("error",()=>leave(ws));});
const heartbeat=setInterval(()=>{for(const ws of wss.clients){if(!ws.isAlive){leave(ws);ws.terminate();continue}ws.isAlive=false;ws.ping()}},25000);
server.listen(PORT,"0.0.0.0",()=>console.log("DUST YARD signaling service listening on "+PORT));
process.on("SIGTERM",()=>{clearInterval(heartbeat);for(const ws of wss.clients)ws.close(1001,"server shutdown");server.close()});