const http = require("node:http");
const crypto = require("node:crypto");
const { Pool } = require("pg");
const { WebSocketServer, WebSocket } = require("ws");
const PORT = Number(process.env.PORT || 10000);
const rooms = new Map();
const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL, max: 5 }) : null;
let profileDbReady = false;
if (pool) pool.query("CREATE TABLE IF NOT EXISTS player_profiles (key_hash CHAR(64) PRIMARY KEY, profile JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())")
  .then(() => { profileDbReady = true; console.log("Profile database ready"); })
  .catch(error => console.error("Profile database unavailable:", error.message));
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function roomCode(){let code;do{code="";for(let i=0;i<6;i++)code+=alphabet[Math.floor(Math.random()*alphabet.length)]}while(rooms.has(code));return code}
function send(ws,data){if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(data))}
function leave(ws){const code=ws.roomCode;if(!code)return;const room=rooms.get(code);ws.roomCode=null;if(!room)return;room.clients.delete(ws);if(room.lastStateOwner===ws){room.lastState=null;room.lastStateOwner=null}if(room.host===ws)room.session=null;for(const peer of room.clients)send(peer,{type:"peer_left"});if(room.clients.size===0)rooms.delete(code);else if(room.host===ws)room.host=[...room.clients][0]}
function cors(res){res.setHeader("access-control-allow-origin","*");res.setHeader("access-control-allow-methods","GET,PUT,OPTIONS");res.setHeader("access-control-allow-headers","content-type,x-profile-key");res.setHeader("vary","origin")}
function safeProfile(input){
 if(!input||typeof input!=="object"||Array.isArray(input))return null;
 const skins=["default","copper","arctic","violet"];
 return {credits:Math.max(0,Math.min(10000000,Number(input.credits)||0)),profile:{
  best:Math.max(0,Number(input.profile?.best)||0),total:Math.max(0,Number(input.profile?.total)||0),games:Math.max(0,Number(input.profile?.games)||0),
  achievements:Array.isArray(input.profile?.achievements)?input.profile.achievements.filter(x=>typeof x==="string").map(x=>x.slice(0,60)).slice(0,100):[],
  skin:skins.includes(input.profile?.skin)?input.profile.skin:"default",
  owned:Array.isArray(input.profile?.owned)?input.profile.owned.filter(x=>skins.includes(x)).slice(0,4):[],
  lastScore:Math.max(0,Number(input.profile?.lastScore)||0),lastMode:String(input.profile?.lastMode||"").slice(0,30),lastTime:Math.max(0,Number(input.profile?.lastTime)||0)
 }};
}
async function readJson(req,max=24000){let raw="";for await(const chunk of req){raw+=chunk;if(raw.length>max)throw new Error("Payload too large")}return JSON.parse(raw||"{}")}
const server=http.createServer(async(req,res)=>{
 cors(res);
 if(req.method==="OPTIONS"){res.writeHead(204);return res.end()}
 if(req.url==="/healthz"||req.url==="/"){res.writeHead(200,{"content-type":"application/json"});return res.end(JSON.stringify({ok:true,service:"dust-yard-matchmaking",rooms:rooms.size,profileStorage:profileDbReady}))}
 if(req.url==="/api/profile"&&(req.method==="GET"||req.method==="PUT")){
  if(!profileDbReady){res.writeHead(503,{"content-type":"application/json"});return res.end(JSON.stringify({error:"profile_storage_unavailable",message:"Persistent profile storage is not configured."}))}
  const key=String(req.headers["x-profile-key"]||"");
  if(!/^[a-f0-9]{64}$/i.test(key)){res.writeHead(400,{"content-type":"application/json"});return res.end(JSON.stringify({error:"invalid_profile_key"}))}
  const keyHash=crypto.createHash("sha256").update(key.toLowerCase()).digest("hex");
  try{
   if(req.method==="GET"){const result=await pool.query("SELECT profile,updated_at FROM player_profiles WHERE key_hash=$1",[keyHash]);res.writeHead(200,{"content-type":"application/json"});return res.end(JSON.stringify(result.rowCount?{profile:result.rows[0].profile,updatedAt:result.rows[0].updated_at}:{profile:null}))}
   const incoming=safeProfile(await readJson(req));if(!incoming){res.writeHead(400,{"content-type":"application/json"});return res.end(JSON.stringify({error:"invalid_profile"}))}
   const result=await pool.query("INSERT INTO player_profiles(key_hash,profile,updated_at) VALUES($1,$2,NOW()) ON CONFLICT(key_hash) DO UPDATE SET profile=EXCLUDED.profile,updated_at=NOW() RETURNING updated_at",[keyHash,incoming]);
   res.writeHead(200,{"content-type":"application/json"});return res.end(JSON.stringify({ok:true,updatedAt:result.rows[0].updated_at}));
  }catch(error){res.writeHead(error.message==="Payload too large"?413:400,{"content-type":"application/json"});return res.end(JSON.stringify({error:"profile_request_failed"}))}
 }
 res.writeHead(404);res.end("not found")
});
const wss=new WebSocketServer({server,path:"/ws",maxPayload:64*1024});
wss.on("connection",ws=>{ws.isAlive=true;ws.on("pong",()=>ws.isAlive=true);ws.on("message",raw=>{let msg;try{msg=JSON.parse(raw.toString())}catch{return send(ws,{type:"error",message:"Invalid message"})}
 if(msg.type==="create_room"){leave(ws);const code=roomCode(),room={host:ws,clients:new Set([ws]),lastState:null,lastStateOwner:null,session:null};rooms.set(code,room);ws.roomCode=code;return send(ws,{type:"room_created",code,role:"host"})}
 if(msg.type==="join_room"){leave(ws);const code=String(msg.code||"").toUpperCase().replace(/[^A-Z0-9]/g,"");const room=rooms.get(code);if(!room)return send(ws,{type:"error",message:"Room not found"});if(room.clients.size>=2)return send(ws,{type:"error",message:"Room is full"});room.clients.add(ws);ws.roomCode=code;send(ws,{type:"room_joined",code,role:"guest"});send(room.host,{type:"peer_joined"});if(room.session)send(ws,{type:"match_start",data:room.session});if(room.lastState)send(ws,{type:"peer_state",data:room.lastState});return}
 if(msg.type==="signal"){const room=rooms.get(ws.roomCode);if(!room||!room.clients.has(ws))return;for(const peer of room.clients)if(peer!==ws)send(peer,{type:"signal",data:msg.data})}
 if(msg.type==="match_start"){
 const room=rooms.get(ws.roomCode);if(!room||!room.clients.has(ws))return;
 if(ws!==room.host)return send(ws,{type:"error",message:"Only the room host can start or configure the session"});
 const data=msg.data||{},maps=["basin","rustworks","dryriver","saltflats","nightport"],modes=["practice","timed","zone"];
 if(!maps.includes(data.map)||!modes.includes(data.mode))return send(ws,{type:"error",message:"Invalid session configuration"});
 room.session={map:data.map,mode:data.mode,startedAt:Date.now()};room.lastState=null;room.lastStateOwner=null;
 for(const peer of room.clients)if(peer!==ws)send(peer,{type:"match_start",data:room.session});
 return send(ws,{type:"match_started",data:room.session});
 }
 if(msg.type==="match_end"){
 const room=rooms.get(ws.roomCode);if(!room||!room.clients.has(ws)||ws!==room.host)return;
 room.session=null;room.lastState=null;room.lastStateOwner=null;
 for(const peer of room.clients)if(peer!==ws)send(peer,{type:"match_end"});
 return;
 }
 if(msg.type==="state"){const room=rooms.get(ws.roomCode);if(!room||!room.clients.has(ws))return;const now=Date.now();if(now-(ws.lastStateAt||0)<60)return;ws.lastStateAt=now;const data=msg.data||{};if(!Number.isFinite(data.x)||!Number.isFinite(data.z)||!Number.isFinite(data.yaw))return;const maps=["basin","rustworks","dryriver","saltflats","nightport"],modes=["practice","timed","zone"];const safe={x:Math.max(-50,Math.min(50,data.x)),z:Math.max(-50,Math.min(50,data.z)),yaw:((data.yaw+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI,pitch:Math.max(-1.5,Math.min(1.5,Number.isFinite(data.pitch)?data.pitch:0)),vehicle:!!data.vehicle,moving:!!data.moving,shield:Math.max(0,Math.min(100,Number.isFinite(data.shield)?data.shield:100)),score:Math.max(0,Math.min(999999,Number.isFinite(data.score)?data.score:0)),map:room.session?.map||(maps.includes(data.map)?data.map:"basin"),mode:room.session?.mode||(modes.includes(data.mode)?data.mode:"practice"),time:Math.max(0,Math.min(86400,Number.isFinite(data.time)?data.time:0)),zoneCount:Math.max(0,Math.min(3,Number.isInteger(data.zoneCount)?data.zoneCount:0))};room.lastState=safe;room.lastStateOwner=ws;for(const peer of room.clients)if(peer!==ws)send(peer,{type:"peer_state",data:safe})}
 if(msg.type==="leave_room")leave(ws);
 });ws.on("close",()=>leave(ws));ws.on("error",()=>leave(ws));});
const heartbeat=setInterval(()=>{for(const ws of wss.clients){if(!ws.isAlive){leave(ws);ws.terminate();continue}ws.isAlive=false;ws.ping()}},25000);
server.listen(PORT,"0.0.0.0",()=>console.log("DUST YARD signaling service listening on "+PORT));
process.on("SIGTERM",()=>{clearInterval(heartbeat);for(const ws of wss.clients)ws.close(1001,"server shutdown");server.close(()=>{if(pool)pool.end().catch(()=>{})})});