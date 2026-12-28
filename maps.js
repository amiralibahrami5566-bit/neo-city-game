import * as THREE from './vendor/three.module.js';

// Locally generated map materials: no external texture/CDN requests are needed.
function makeSurfaceTexture(base, seed, repeat = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  let s = seed >>> 0;
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 2600; i++) {
    ctx.globalAlpha = 0.035 + rand() * 0.11;
    ctx.fillStyle = rand() > 0.5 ? '#ffffff' : '#111111';
    const size = 1 + rand() * 5;
    ctx.fillRect(rand() * 256, rand() * 256, size, size);
  }
  ctx.globalAlpha = 0.12;
  for (let i = 0; i < 90; i++) {
    ctx.strokeStyle = rand() > 0.5 ? '#ffffff' : '#161616';
    ctx.lineWidth = 1 + rand() * 2;
    ctx.beginPath();
    const x = rand() * 256, y = rand() * 256;
    ctx.moveTo(x, y); ctx.lineTo(x + (rand() - .5) * 34, y + (rand() - .5) * 34); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.repeat.set(repeat, repeat);
  texture.anisotropy = 4;
  return texture;
}
let materials = null;
function getMaterials() {
  if (materials) return materials;
  materials = {
    sand: new THREE.MeshStandardMaterial({map:makeSurfaceTexture('#9a886a',11,12),color:0xffffff,roughness:.96,metalness:.01}),
    concrete: new THREE.MeshStandardMaterial({map:makeSurfaceTexture('#77766f',22,4),color:0xffffff,roughness:.88,metalness:.04}),
    rust: new THREE.MeshStandardMaterial({map:makeSurfaceTexture('#874d32',33,3),color:0xffffff,roughness:.76,metalness:.28}),
    steel: new THREE.MeshStandardMaterial({map:makeSurfaceTexture('#68777b',44,2),color:0xffffff,roughness:.4,metalness:.72}),
    dark: new THREE.MeshStandardMaterial({color:0x2a2e2c,roughness:.85,metalness:.2}),
    rock: new THREE.MeshStandardMaterial({color:0x6b6558,roughness:.92,metalness:.05}),
    glass: new THREE.MeshStandardMaterial({color:0x547579,roughness:.25,metalness:.15,transparent:true,opacity:.7})
  };
  return materials;
}

function mesh(g,m,x,y,z,group){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;group.add(o);return o;}
function block(group,m,x,y,z,w,h,d){return mesh(new THREE.BoxGeometry(w,h,d),m,x,y,z,group);}
function cylinder(group,m,x,y,z,r1,r2,h,segments=12){return mesh(new THREE.CylinderGeometry(r1,r2,h,segments),m,x,y,z,group);}
function ground(group,m,size=170){const g=mesh(new THREE.PlaneGeometry(size,size),m,0,0,0,group);g.rotation.x=-Math.PI/2;g.receiveShadow=true;return g;}

function addCrate(group,mats,x,y,z,size=1.2){block(group,mats.dark,x,y+size/2,z,size,size,size);block(group,mats.rust,x,y+size+0.05,z,size*0.95,0.1,size*0.95);}
function addPipe(group,mats,x,y,z,length=4,radius=0.18,horizontal=true){if(horizontal){const p=cylinder(group,mats.rust,x,y,z,radius,radius,length,10);p.rotation.z=Math.PI/2;}else{cylinder(group,mats.rust,x,y+length/2,z,radius,radius,length,10);}cylinder(group,mats.steel,x,y,z,radius*1.3,radius*1.3,0.25,8);}
function addAntenna(group,mats,x,y,z,height=6){cylinder(group,mats.steel,x,y+height/2,z,0.08,0.08,height,8);const dish=mesh(new THREE.CylinderGeometry(0.6,0.6,0.08,16),mats.steel,x,y+height,z,group);dish.rotation.x=Math.PI/2;block(group,mats.dark,x,y+0.3,z,0.4,0.6,0.4);}
function addRailing(group,mats,x,y,z,length=6,rotY=0){const g=new THREE.Group();for(let i=0;i<=4;i++){const px=-length/2+(i*length/4);const post=new THREE.Mesh(new THREE.BoxGeometry(0.08,1.1,0.08),mats.steel);post.position.set(px,0.55,0);g.add(post);}const rail=new THREE.Mesh(new THREE.BoxGeometry(length,0.06,0.06),mats.steel);rail.position.y=1.05;g.add(rail);const mid=new THREE.Mesh(new THREE.BoxGeometry(length,0.05,0.05),mats.rust);mid.position.y=0.55;g.add(mid);g.position.set(x,y,z);g.rotation.y=rotY;group.add(g);}


function addConveyor(group,mats,x,y,z,length=14,angle=0) {
  const frame=new THREE.Group();
  for(const px of [-length/2+1,length/2-1])for(const side of [-.9,.9]){
    const leg=new THREE.Mesh(new THREE.BoxGeometry(.16,1.7,.16),mats.steel);leg.position.set(px,-.15,side);frame.add(leg);
  }
  const belt=new THREE.Mesh(new THREE.BoxGeometry(length,.22,1.45),mats.dark);belt.position.y=.8;frame.add(belt);
  for(const px of [-length/2,length/2]){
    const roller=new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,1.5,12),mats.rust);roller.rotation.x=Math.PI/2;roller.position.set(px,.8,0);frame.add(roller);
  }
  for(const side of [-.82,.82]){const rail=new THREE.Mesh(new THREE.BoxGeometry(length,.24,.12),mats.steel);rail.position.set(0,1.02,side);frame.add(rail);}
  frame.position.set(x,y,z);frame.rotation.y=angle;group.add(frame);
}
function addSolarArray(group,mats,x,z,rows=2,cols=3) {
  const panelMat=new THREE.MeshStandardMaterial({color:0x274b62,metalness:.55,roughness:.28,emissive:0x0b2432,emissiveIntensity:.18});
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    const px=x+(c-(cols-1)/2)*3.2,pz=z+r*3.1;
    const leg=new THREE.Mesh(new THREE.BoxGeometry(.12,1.05,.12),mats.steel);leg.position.set(px,.52,pz);group.add(leg);
    const panel=new THREE.Mesh(new THREE.BoxGeometry(2.8,.12,2.1),panelMat);panel.position.set(px,1.1,pz);panel.rotation.x=-.22;group.add(panel);
    for(let k=-1;k<=1;k++){const line=new THREE.Mesh(new THREE.BoxGeometry(.025,.014,1.95),new THREE.MeshBasicMaterial({color:0x8bc4d5}));line.position.set(px+k*.78,1.17,pz);line.rotation.x=-.22;group.add(line);}
  }
}
function addBridgeDetails(group,mats) {
  for(const z of [-21.2,-14.8]){
    const support=new THREE.Mesh(new THREE.BoxGeometry(1.2,3.8,1),mats.dark);support.position.set(0,1.8,z);group.add(support);
    for(const x of [-10.5,10.5]){const rail=new THREE.Mesh(new THREE.BoxGeometry(.18,1.05,7),mats.steel);rail.position.set(x,4.7,-18);group.add(rail);}
  }
}
function addContainerRibs(group,mats,x,z,w=8,h=6,d=12) {
  for(const side of [-1,1])for(let i=0;i<9;i++){
    const rib=new THREE.Mesh(new THREE.BoxGeometry(.1,h-.3,.12),mats.steel);rib.position.set(x+side*(w/2+.055),h/2,z-d/2+.7+i*(d-1.4)/8);group.add(rib);
  }
  const cap=new THREE.Mesh(new THREE.BoxGeometry(w+.1,.12,d+.1),mats.rust);cap.position.set(x,h+.05,z);group.add(cap);
}
function addRotatingFan(group,mats,x,y,z,size=1) {
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.35,12),mats.steel);hub.rotation.x=Math.PI/2;hub.position.set(x,y,z);group.add(hub);
  const rotor=new THREE.Group();
  for(let i=0;i<4;i++){const a=i*Math.PI/2,blade=new THREE.Mesh(new THREE.BoxGeometry(size*.2,size*1.25,.1),mats.rust);blade.position.set(Math.sin(a)*size*.62,Math.cos(a)*size*.62,0);blade.rotation.z=-a;rotor.add(blade);}
  rotor.position.set(x,y,z-.22);group.add(rotor);
  if(!group.userData.rotors)group.userData.rotors=[];
  group.userData.rotors.push(rotor);
}

function scatter(group,mats,count,range,seed=1){let s=seed;const rand=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};for(let i=0;i<count;i++){const x=(rand()-0.5)*range,z=(rand()-0.5)*range;if(Math.abs(x)<7&&z>-2&&z<14)continue;const w=1.5+rand()*4,h=1+rand()*3.5,d=1.5+rand()*4;block(group,mats[i%mats.length],x,h/2,z,w,h,d);}}



function addRotatingBeacon(group,x,z,color=0x70e8cf,height=3) {
  const pole=mesh(new THREE.CylinderGeometry(.055,.075,height,8),new THREE.MeshStandardMaterial({color:0x566268,metalness:.65,roughness:.4}),x,height/2,z,group);
  const ring=mesh(new THREE.TorusGeometry(.42,.045,8,24),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.8}),x,height,z,group);
  ring.rotation.x=Math.PI/2;
  const orb=mesh(new THREE.SphereGeometry(.14,12,10),new THREE.MeshBasicMaterial({color}),x,height+.12,z,group);
  const light=new THREE.PointLight(color,.7,10);light.position.set(x,height+.2,z);group.add(light);
  if(!group.userData.beacons)group.userData.beacons=[];
  group.userData.beacons.push({ring,orb,light,phase:x*.17+z*.11});
}

function addAmbientDust(group, id) {

  const beaconSets = {
    basin:[[-31,8,0xffc56e,2.6],[29,8,0x71e6ff,2.8]],
    rustworks:[[-20,5,0xff9a55,3.2],[20,-4,0xffbd63,3.2]],
    dryriver:[[-30,12,0x7ce0d1,2.7],[11,-18,0xffc56e,2.7]],
    saltflats:[[-28,22,0xe7e0c8,3],[28,22,0x8dd9e7,3]],
    nightport:[[-38,0,0xffc56e,4],[38,0,0x71dfff,4]]
  };
  for(const [x,z,color,height] of (beaconSets[id]||[]))addRotatingBeacon(group,x,z,color,height);
  const count = 88;
  let seed = ({basin:11,rustworks:23,dryriver:37,saltflats:49,nightport:67}[id] || 11);
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const positions = new Float32Array(count * 3);
  const drift = new Float32Array(count);
  for (let i=0;i<count;i++) {
    positions[i*3]=(rand()-.5)*88;
    positions[i*3+1]=.25+rand()*7;
    positions[i*3+2]=(rand()-.5)*88;
    drift[i]=.15+rand()*.45;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  const color = MAP_INFO[id]?.dust ?? 0xc9ad7a;
  const points = new THREE.Points(geometry,new THREE.PointsMaterial({color,size:.12,transparent:true,opacity:.32,depthWrite:false,sizeAttenuation:true}));
  group.add(points);
  group.userData.update = (dt,t) => {
    const p=geometry.attributes.position;
    for(let i=0;i<count;i++){
      p.array[i*3] += Math.sin(t*.25+i)*dt*drift[i]*.35;
      p.array[i*3+1] += dt*drift[i];
      p.array[i*3+2] += Math.cos(t*.18+i*.7)*dt*drift[i]*.2;
      if(p.array[i*3+1]>8){p.array[i*3+1]=.2;p.array[i*3]=(rand()-.5)*88;p.array[i*3+2]=(rand()-.5)*88;}
    }
    p.needsUpdate=true;
    points.rotation.y=Math.sin(t*.08)*.025;
    for(const b of group.userData.beacons||[]){b.ring.rotation.z=t*.8+b.phase;b.orb.scale.setScalar(1+.12*Math.sin(t*3+b.phase));b.light.intensity=.45+.4*(.5+.5*Math.sin(t*2.2+b.phase));}for(const rotor of group.userData.rotors||[])rotor.rotation.z+=dt*1.35;
  };
  return points;
}

export function createMap(scene,id='basin'){
  const mats=getMaterials();
  const group=new THREE.Group();
  ground(group,mats.sand);

  if(id==='basin'){
    for(let i=0;i<18;i++){const x=-42+i*5;block(group,mats.rock,x,1.3,-43+(i%3)*2,5,2.6,5);}
    for(let i=0;i<12;i++){const x=-38+i*7;block(group,mats.rock,x,1.7,43,6,3.4,7);}
    block(group,mats.dark,-18,2,-23,18,4,10);block(group,mats.concrete,18,1.5,-28,12,3,14);
    block(group,mats.rust,-18,4,-23,18,0.25,10);block(group,mats.rust,18,3.1,-28,12,0.2,14);
    for(let i=0;i<8;i++){const x=-25+i*7;block(group,mats.concrete,x,0.65,-5,4,1.3,1.5);}
    addCrate(group,mats,-8,0,4,1.4);addCrate(group,mats,-6.2,0,5.1,1.1);addCrate(group,mats,9,0,-6,1.3);
    addPipe(group,mats,-12,1.2,-15,8,0.2,true);addPipe(group,mats,5,0.8,-10,5,0.15,true);
    addAntenna(group,mats,-15,0,-18,7);addRailing(group,mats,-10,0,-18,8,0);
    for(const x of [-31,29]){cylinder(group,mats.steel,x,1.5,8,1.1,1.1,3,16);cylinder(group,mats.rust,x,3.2,8,1.15,1.15,0.25,16);}
    addConveyor(group,mats,22,0,-12,14,-.12);addRotatingFan(group,mats,0,5,-36,1.15);
    scatter(group,[mats.rock,mats.dark],28,100,14);
  } else if(id==='rustworks'){
    block(group,mats.dark,0,4,-37,48,8,2);block(group,mats.concrete,-25,3,-18,16,6,22);block(group,mats.concrete,25,3,-18,16,6,22);
    for(let i=0;i<7;i++){const x=-27+i*9;block(group,mats.rust,x,1.4,7,7,2.8,4);block(group,mats.dark,x,3,7,7,0.2,4);}
    for(const x of [-19,19]){block(group,mats.steel,x,5,-4,0.6,10,0.6);block(group,mats.steel,x+9,5,-4,0.6,10,0.6);block(group,mats.rust,x+4.5,10,-4,10,0.4,0.7);}
    for(let i=0;i<5;i++){const x=-28+i*14;block(group,mats.concrete,x,1.5,28,10,3,8);}
    for(let i=0;i<6;i++)cylinder(group,mats.rust,-30+i*12,0.9,17,1.1,1.1,1.8,16);
    addPipe(group,mats,-15,2.5,-10,12,0.25,true);addCrate(group,mats,-5,0,12,1.5);addAntenna(group,mats,0,0,-30,9);addRailing(group,mats,-20,0,5,10,0);
    addRotatingFan(group,mats,0,5,-35,1.25);addRotatingFan(group,mats,24,4,-18,.8);
    scatter(group,[mats.concrete,mats.dark],20,100,29);
  } else if(id==='dryriver'){
    for(const side of [-1,1])for(let i=0;i<22;i++){const z=-42+i*4,x=side*(24+Math.sin(i*0.8)*4);block(group,mats.rock,x,2.2+(i%4)*0.35,z,9,4.4+(i%4)*0.7,5);}
    block(group,mats.concrete,0,4,-18,26,1,7);for(const x of [-11,11])block(group,mats.dark,x,2,-18,1.2,4,1.2);
    block(group,mats.dark,-30,2,12,12,4,14);block(group,mats.rust,-30,4.1,12,12,0.25,14);
    for(let i=0;i<16;i++){const x=-36+i*4.8,z=25+Math.sin(i*1.7)*3;cylinder(group,i%2?mats.rock:mats.rust,x,0.55,z,0.35,0.55,1.1,7);}
    addBridgeDetails(group,mats);
    scatter(group,[mats.rock,mats.dark],16,110,41);
  } else if(id==='saltflats'){
    for(let i=0;i<16;i++){const x=-42+i*5.5;block(group,mats.concrete,x,0.12,Math.sin(i*0.7)*8,4,0.22,14);}
    for(let i=0;i<8;i++){const x=-34+i*9;block(group,mats.dark,x,2,-29,5,4,7);block(group,mats.steel,x,4.1,-29,5,0.2,7);}
    for(let i=0;i<5;i++){const x=-28+i*14;cylinder(group,mats.steel,x,2,22,1.5,1.5,4,20);cylinder(group,mats.rust,x,4.1,22,1.6,1.6,0.2,20);}
    addSolarArray(group,mats,18,-2,2,3);addSolarArray(group,mats,-22,5,1,3);
    scatter(group,[mats.rock,mats.concrete],22,100,73);
  } else if(id==='nightport'){
    ground(group,mats.concrete);
    for(let i=0;i<8;i++){const x=-35+i*10;block(group,mats.dark,x,3,-30,8,6,12);block(group,mats.steel,x,6.1,-30,8,0.2,12);addContainerRibs(group,mats,x,-30,8,6,12);}
    for(let i=0;i<7;i++){const x=-30+i*9;block(group,mats.rust,x,1.2,9,7,2.4,3.5);}
    for(const x of [-38,38]){block(group,mats.steel,x,8,0,0.4,16,0.4);const bulb=new THREE.PointLight(0xffc56e,1.4,24);bulb.position.set(x,15,0);group.add(bulb);mesh(new THREE.SphereGeometry(0.35,10,8),new THREE.MeshBasicMaterial({color:0xffc56e}),x,15,0,group);}
    block(group,mats.glass,0,1.4,30,18,2.8,10);addRotatingFan(group,mats,0,8,-30,1.5);
    scatter(group,[mats.dark,mats.steel],16,100,101);
  }

  for(let i=0;i<16;i++){const x=-42+i*5.6;block(group,mats.dark,x,0.8,-49,1.1,1.6,0.8);block(group,mats.rust,x,1.65,-49,1.1,0.12,0.8);}
  for(const x of [-44,44])block(group,mats.dark,x,3,0,1.5,6,100);
  for(let i=0;i<24;i++){const x=Math.sin(i*12.3)*42,z=Math.cos(i*8.1)*42;cylinder(group,mats.rock,x,0.22,z,0.2,0.4,0.45,6);}

  addAmbientDust(group,id);
  // Ambient dust motes with a small deterministic particle budget for phones.
  const info = MAP_INFO[id] || MAP_INFO.basin;
  const count = 150;
  const positions = new Float32Array(count * 3);
  let seed = id.length * 971 + 17;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < count; i++) {
    positions[i*3] = (rand() - .5) * 105;
    positions[i*3+1] = .25 + rand() * 9;
    positions[i*3+2] = (rand() - .5) * 105;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({color:info.dust,size:.11,transparent:true,opacity:.24,depthWrite:false,sizeAttenuation:true}));
  group.add(dust);
  group.userData.update = (dt, time) => {
    dust.rotation.y = Math.sin(time * .08) * .035;
    const a = dustGeometry.attributes.position;
    for (let i = 0; i < count; i++) {
      a.array[i*3+1] += dt * (.12 + (i % 5) * .035);
      a.array[i*3] += Math.sin(time * .35 + i) * dt * .035;
      if (a.array[i*3+1] > 10) a.array[i*3+1] = .2;
    }
    a.needsUpdate = true;
  };
  scene.add(group);
  return group;
}

export const MAP_INFO = {
  basin:{name:'DUST BASIN',description:'Open quarry bowl · central service yard · perimeter ridges',routes:['North ridge loop','Central service yard','South marker lane'],landmarks:['Twin survey pylons','Central service platform','Perimeter ridge markers'],hiddenAreas:['Western service recess','Narrow passage between north ridge formations'],fog:0x9a9a8d,fogNear:38,fogFar:125,dust:0xc9ad7a},
  rustworks:{name:'RUSTWORKS',description:'Industrial lanes · processing halls · overhead pipe frames',routes:['Pipe gantry walk-through','West processing lane','Southern loading row'],landmarks:['Overhead pipe gantry','Twin processing halls','Rust loading bays'],hiddenAreas:['Covered pocket behind western hall','Passage beneath the pipe frame'],fog:0x77766f,fogNear:30,fogFar:105,dust:0xb47750},
  dryriver:{name:'DRY RIVER',description:'Winding ravine · elevated crossing · dry channel route',routes:['Dry channel floor','East ravine edge','Raised central crossing'],landmarks:['Stone bridge','Ravine rock walls','Old channel markers'],hiddenAreas:['Eastern ravine alcove','Recess beneath the raised crossing'],fog:0x9a927f,fogNear:28,fogFar:100,dust:0xc7b18b},
  saltflats:{name:'SALT FLATS',description:'Bright salt field · survey stations · long sightlines',routes:['Western salt line','Central survey route','Eastern perimeter loop'],landmarks:['Survey stations','Salt-crust strips','Perimeter markers'],hiddenAreas:['Shelter behind northern survey station','Pocket between salt ridges'],fog:0xb2b1a4,fogNear:55,fogFar:165,dust:0xe4dfca},
  nightport:{name:'NIGHT PORT',description:'Night logistics yard · illuminated towers · container corridors',routes:['Container corridor','Central lamp route','Outer dock loop'],landmarks:['Twin light towers','Container stacks','Central logistics platform'],hiddenAreas:['Nook behind eastern container row','Service gap beside western tower'],fog:0x252c34,fogNear:22,fogFar:95,dust:0x8ba9ad}
};
