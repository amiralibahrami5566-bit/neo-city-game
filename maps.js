import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
const mat=(c,r=.92)=>new THREE.MeshStandardMaterial({color:c,roughness:r});
function mesh(g,m,x,y,z,group){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;group.add(o);return o}
function block(group,m,x,y,z,w,h,d){return mesh(new THREE.BoxGeometry(w,h,d),m,x,y,z,group)}
function cylinder(group,m,x,y,z,r1,r2,h,segments=12){return mesh(new THREE.CylinderGeometry(r1,r2,h,segments),m,x,y,z,group)}
function ground(group,m,size=150){const g=mesh(new THREE.PlaneGeometry(size,size),m,0,0,0,group);g.rotation.x=-Math.PI/2;g.receiveShadow=true}
function scatter(group,mats,count,range,seed=1){let s=seed;const rand=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296};for(let i=0;i<count;i++){const x=(rand()-.5)*range,z=(rand()-.5)*range;if(Math.abs(x)<7&&z>-2&&z<14)continue;const w=1.5+rand()*4,h=1+rand()*3.5,d=1.5+rand()*4;block(group,mats[i%mats.length],x,h/2,z,w,h,d)}}
export function createMap(scene,id='basin'){
 const group=new THREE.Group(),sand=mat(0x91836b),dust=mat(0xaaa18b),concrete=mat(0x666861),dark=mat(0x343832),rust=mat(0xb8753e),rock=mat(0x746e60),steel=mat(0x818780,.65);
 ground(group,sand,170);
 if(id==='basin'){
  // Open quarry basin: low ridges, weathered service buildings and broad sightlines.
  for(let i=0;i<18;i++){const x=-42+i*5;block(group,rock,x,1.3,-43+(i%3)*2,5,2.6,5)}
  for(let i=0;i<12;i++){const x=-38+i*7;block(group,rock,x,1.7,43,6,3.4,7)}
  block(group,dark,-18,2,-23,18,4,10);block(group,concrete,18,1.5,-28,12,3,14);
  block(group,rust,-18,4,-23,18,.25,10);block(group,rust,18,3.1,-28,12,.2,14);
  for(let i=0;i<8;i++){const x=-25+i*7;block(group,concrete,x,.65,-5,4,1.3,1.5)}
  scatter(group,[rock,dust],30,100,14);
  // Broken pipes and isolated utility tanks.
  for(const x of [-31,29]){cylinder(group,steel,x,1.5,8,1.1,1.1,3,16);cylinder(group,rust,x,3.2,8,1.15,1.15,.25,16)}
 } else if(id==='rustworks'){
  // Disused industrial works: loading sheds, open gantries and stacked containers.
  block(group,dark,0,4,-37,48,8,2);block(group,concrete,-25,3,-18,16,6,22);block(group,concrete,25,3,-18,16,6,22);
  for(let i=0;i<7;i++){const x=-27+i*9;block(group,rust,x,1.4,7,7,2.8,4);block(group,dark,x,3,7,7,.2,4)}
  for(const x of [-19,19]){block(group,steel,x,5,-4,.6,10,.6);block(group,steel,x+9,5,-4,.6,10,.6);block(group,rust,x+4.5,10,-4,10,.4,.7)}
  for(let i=0;i<5;i++){const x=-28+i*14;block(group,concrete,x,1.5,28,10,3,8)}
  scatter(group,[concrete,dark],22,100,29);
  for(let i=0;i<6;i++)cylinder(group,rust,-30+i*12,.9,17,1.1,1.1,1.8,16);
 } else if(id==='dryriver'){
  // Dry river valley: sculptural rock banks, scrub, a small bridge and an abandoned station.
  for(let side of [-1,1])for(let i=0;i<22;i++){const z=-42+i*4,x=side*(24+Math.sin(i*.8)*4);block(group,rock,x,2.2+(i%4)*.35,z,9,4.4+(i%4)*.7,5)}
  block(group,concrete,0,4,-18,26,1,7);for(const x of [-11,11])block(group,dark,x,2,-18,1.2,4,1.2);
  block(group,dark,-30,2,12,12,4,14);block(group,rust,-30,4.1,12,12,.25,14);
  for(let i=0;i<16;i++){const x=-36+i*4.8,z=25+Math.sin(i*1.7)*3;cylinder(group,i%2?rock:rust,x,.55,z,.35,.55,1.1,7)}
  scatter(group,[rock,dust],18,110,41);
 }
 // Common visual language: perimeter markers, lamps, debris and a distant skyline.
 for(let i=0;i<16;i++){const x=-42+i*5.6;block(group,dark,x,.8,-49,1.1,1.6,.8);block(group,rust,x,1.65,-49,1.1,.12,.8)}
 for(const x of [-44,44]){block(group,dark,x,3,0,1.5,6,100)}
 for(let i=0;i<24;i++){const x=Math.sin(i*12.3)*42,z=Math.cos(i*8.1)*42;cylinder(group,rock,x,.22,z,.2,.4,.45,6)}
 scene.add(group);return group;
}
