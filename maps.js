import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const loader = new THREE.TextureLoader();
const texCache = {};

function loadTex(path, srgb = true) {
  if (texCache[path]) return texCache[path];
  const t = loader.load(path);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.LinearSRGBColorSpace;
  t.anisotropy = 4;
  texCache[path] = t;
  return t;
}

function matFromTextures(diffPath, norPath, roughPath, opts = {}) {
  const mat = new THREE.MeshStandardMaterial({
    map: loadTex(diffPath, true),
    normalMap: loadTex(norPath, false),
    roughnessMap: loadTex(roughPath, false),
    metalness: opts.metalness ?? 0.05,
    roughness: opts.roughness ?? 0.85,
    color: opts.color ?? 0xffffff,
  });
  if (opts.repeat) {
    mat.map.repeat.set(opts.repeat, opts.repeat);
    mat.normalMap.repeat.set(opts.repeat, opts.repeat);
    mat.roughnessMap.repeat.set(opts.repeat, opts.repeat);
  }
  return mat;
}

let materials = null;

function getMaterials() {
  if (materials) return materials;
  materials = {
    sand: matFromTextures('https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/dense_sand/dense_sand_diff_1k.jpg','https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/dense_sand/dense_sand_nor_gl_1k.jpg','https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/dense_sand/dense_sand_rough_1k.jpg',{repeat:12,metalness:0.02,roughness:0.9}),
    concrete: matFromTextures('https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_floor_worn_001/concrete_floor_worn_001_diff_1k.jpg','https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_floor_worn_001/concrete_floor_worn_001_nor_gl_1k.jpg','https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_floor_worn_001/concrete_floor_worn_001_rough_1k.jpg',{repeat:4,metalness:0.05,roughness:0.75}),
    rust: matFromTextures('https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rust_coarse_01/rust_coarse_01_diff_1k.jpg','https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rust_coarse_01/rust_coarse_01_nor_gl_1k.jpg','https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rust_coarse_01/rust_coarse_01_rough_1k.jpg',{repeat:3,metalness:0.35,roughness:0.7}),
    steel: matFromTextures('https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_plate/metal_plate_diff_1k.jpg','https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_plate/metal_plate_nor_gl_1k.jpg','https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_plate/metal_plate_rough_1k.jpg',{repeat:2,metalness:0.75,roughness:0.35}),
    dark: new THREE.MeshStandardMaterial({color:0x2a2e2c,roughness:0.85,metalness:0.2}),
    rock: new THREE.MeshStandardMaterial({color:0x6b6558,roughness:0.92,metalness:0.05}),
    glass: new THREE.MeshStandardMaterial({color:0x547579,roughness:0.25,metalness:0.15,transparent:true,opacity:0.7}),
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

function scatter(group,mats,count,range,seed=1){let s=seed;const rand=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};for(let i=0;i<count;i++){const x=(rand()-0.5)*range,z=(rand()-0.5)*range;if(Math.abs(x)<7&&z>-2&&z<14)continue;const w=1.5+rand()*4,h=1+rand()*3.5,d=1.5+rand()*4;block(group,mats[i%mats.length],x,h/2,z,w,h,d);}}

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
    scatter(group,[mats.rock,mats.dark],28,100,14);
  } else if(id==='rustworks'){
    block(group,mats.dark,0,4,-37,48,8,2);block(group,mats.concrete,-25,3,-18,16,6,22);block(group,mats.concrete,25,3,-18,16,6,22);
    for(let i=0;i<7;i++){const x=-27+i*9;block(group,mats.rust,x,1.4,7,7,2.8,4);block(group,mats.dark,x,3,7,7,0.2,4);}
    for(const x of [-19,19]){block(group,mats.steel,x,5,-4,0.6,10,0.6);block(group,mats.steel,x+9,5,-4,0.6,10,0.6);block(group,mats.rust,x+4.5,10,-4,10,0.4,0.7);}
    for(let i=0;i<5;i++){const x=-28+i*14;block(group,mats.concrete,x,1.5,28,10,3,8);}
    for(let i=0;i<6;i++)cylinder(group,mats.rust,-30+i*12,0.9,17,1.1,1.1,1.8,16);
    addPipe(group,mats,-15,2.5,-10,12,0.25,true);addCrate(group,mats,-5,0,12,1.5);addAntenna(group,mats,0,0,-30,9);addRailing(group,mats,-20,0,5,10,0);
    scatter(group,[mats.concrete,mats.dark],20,100,29);
  } else if(id==='dryriver'){
    for(const side of [-1,1])for(let i=0;i<22;i++){const z=-42+i*4,x=side*(24+Math.sin(i*0.8)*4);block(group,mats.rock,x,2.2+(i%4)*0.35,z,9,4.4+(i%4)*0.7,5);}
    block(group,mats.concrete,0,4,-18,26,1,7);for(const x of [-11,11])block(group,mats.dark,x,2,-18,1.2,4,1.2);
    block(group,mats.dark,-30,2,12,12,4,14);block(group,mats.rust,-30,4.1,12,12,0.25,14);
    for(let i=0;i<16;i++){const x=-36+i*4.8,z=25+Math.sin(i*1.7)*3;cylinder(group,i%2?mats.rock:mats.rust,x,0.55,z,0.35,0.55,1.1,7);}
    scatter(group,[mats.rock,mats.dark],16,110,41);
  } else if(id==='saltflats'){
    for(let i=0;i<16;i++){const x=-42+i*5.5;block(group,mats.concrete,x,0.12,Math.sin(i*0.7)*8,4,0.22,14);}
    for(let i=0;i<8;i++){const x=-34+i*9;block(group,mats.dark,x,2,-29,5,4,7);block(group,mats.steel,x,4.1,-29,5,0.2,7);}
    for(let i=0;i<5;i++){const x=-28+i*14;cylinder(group,mats.steel,x,2,22,1.5,1.5,4,20);cylinder(group,mats.rust,x,4.1,22,1.6,1.6,0.2,20);}
    scatter(group,[mats.rock,mats.concrete],22,100,73);
  } else if(id==='nightport'){
    ground(group,mats.concrete);
    for(let i=0;i<8;i++){const x=-35+i*10;block(group,mats.dark,x,3,-30,8,6,12);block(group,mats.steel,x,6.1,-30,8,0.2,12);}
    for(let i=0;i<7;i++){const x=-30+i*9;block(group,mats.rust,x,1.2,9,7,2.4,3.5);}
    for(const x of [-38,38]){block(group,mats.steel,x,8,0,0.4,16,0.4);const bulb=new THREE.PointLight(0xffc56e,1.4,24);bulb.position.set(x,15,0);group.add(bulb);mesh(new THREE.SphereGeometry(0.35,10,8),new THREE.MeshBasicMaterial({color:0xffc56e}),x,15,0,group);}
    block(group,mats.glass,0,1.4,30,18,2.8,10);
    scatter(group,[mats.dark,mats.steel],16,100,101);
  }

  for(let i=0;i<16;i++){const x=-42+i*5.6;block(group,mats.dark,x,0.8,-49,1.1,1.6,0.8);block(group,mats.rust,x,1.65,-49,1.1,0.12,0.8);}
  for(const x of [-44,44])block(group,mats.dark,x,3,0,1.5,6,100);
  for(let i=0;i<24;i++){const x=Math.sin(i*12.3)*42,z=Math.cos(i*8.1)*42;cylinder(group,mats.rock,x,0.22,z,0.2,0.4,0.45,6);}

  scene.add(group);
  return group;
}

export const MAP_INFO = {
  basin:{name:'DUST BASIN',description:'Open quarry bowl · central service yard · perimeter ridges'},
  rustworks:{name:'RUSTWORKS',description:'Industrial lanes · processing halls · overhead pipe frames'},
  dryriver:{name:'DRY RIVER',description:'Winding ravine · elevated crossing · dry channel route'},
  saltflats:{name:'SALT FLATS',description:'Bright salt field · survey stations · long sightlines'},
  nightport:{name:'NIGHT PORT',description:'Night logistics yard · illuminated towers · container corridors'}
};
