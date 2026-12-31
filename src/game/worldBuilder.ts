import * as THREE from 'three';
import {
  BRIDGE_HALF_WIDTH,
  BRIDGE_Z_LIST,
  PROPERTIES,
  RIVER_HALF_WIDTH,
  ROAD_SEGMENTS,
  SATMATHA_RADIUS,
  TERRAIN_SIZE,
  WORLD_HALF,
} from './config';
import type { CropId, PlotState } from './types';
import { createSignTexture, type TextureLibrary } from './textures';
import {
  buildBanglaHouse,
  buildMahasthangarhFort,
  buildSatmathaMonument,
  buildTreeGroup,
  type TreeLeafMaterials,
} from './models';
import {
  applyTerrainSplatMapping,
  applyWindAndSSS,
  createAtmosphereSky,
  createVolumetricCloudDome,
  createWaterMaterial,
} from './shaders';
import { poissonDiskSample } from './poisson';
import { chunkKey, DEFAULT_CHUNK_SIZE, worldToChunk, type StreamableChunk } from './chunks';
import {
  isInRiver,
  isOnRoad,
  riverCenterXAt,
  type ObstacleBox,
  type ObstacleCircle,
} from './worldMath';

export interface ChopTree {
  id: number;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  fallProgress: number;
  fallDir: number;
  flashTimer: number;
  group: THREE.Group;
  stump: THREE.Mesh;
}

export interface WorldHandles {
  obstacleBoxes: ObstacleBox[];
  obstacleCircles: ObstacleCircle[];
  trees: ChopTree[];
  waterMesh: THREE.Mesh;
  boats: THREE.Group[];
  plots: PlotState[];
  plotGroups: THREE.Group[];
  propertyMeshes: Map<string, THREE.Group>;
  missionBeacon: THREE.Group;
  streetLights: THREE.MeshStandardMaterial;
  refreshPropertyVisual: (id: string, owned: boolean) => void;
  timeUniform: { value: number };
  sunDirUniform: { value: THREE.Vector3 };
  skyUniforms: ReturnType<typeof createAtmosphereSky>['uniforms'];
  cloudUniforms: ReturnType<typeof createVolumetricCloudDome>['uniforms'];
  waterUniforms: ReturnType<typeof createWaterMaterial>['uniforms'];
  chunks: StreamableChunk[];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCityBuilding(
  w: number,
  h: number,
  d: number,
  facadeTex: THREE.CanvasTexture,
  roofColor = 0xd6cfc2,
): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    roughness: 0.82,
    metalness: 0.04,
  });
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  box.position.y = h / 2;
  box.castShadow = true;
  box.receiveShadow = true;
  g.add(box);

  const parapet = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.5, 0.7, d + 0.5),
    new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.82 }),
  );
  parapet.position.y = h + 0.35;
  g.add(parapet);

  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.75, 1.5, 10),
    new THREE.MeshStandardMaterial({ color: 0x1b2126, roughness: 0.45 }),
  );
  tank.position.set(w * 0.22, h + 1.15, -d * 0.2);
  g.add(tank);

  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.85, 0.16, 1.5),
    new THREE.MeshStandardMaterial({ color: 0x145e3d, roughness: 0.65 }),
  );
  awning.position.set(0, 3.2, d / 2 + 0.65);
  awning.rotation.x = 0.2;
  g.add(awning);

  return g;
}

function makeMarketStall(colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x6b5239, roughness: 0.88 });
  for (const px of [-1.8, 1.8]) {
    for (const pz of [-1.2, 1.2]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.7, 6), poleMat);
      p.position.set(px, 1.35, pz);
      g.add(p);
    }
  }
  const tarp = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.18, 3.1),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.75 }),
  );
  tarp.position.y = 2.75;
  tarp.rotation.x = 0.1;
  tarp.castShadow = true;
  g.add(tarp);

  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.9, 1.1),
    new THREE.MeshStandardMaterial({ color: 0x8f663f, roughness: 0.88 }),
  );
  counter.position.set(0, 0.45, 0.2);
  g.add(counter);

  const produceColors = [0xd93025, 0xe6a93c, 0x4b9e32, 0x6b2f8f];
  for (let i = 0; i < 4; i++) {
    const basket = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 8, 6),
      new THREE.MeshStandardMaterial({ color: produceColors[i], roughness: 0.5 }),
    );
    basket.scale.set(1.1, 0.65, 1.1);
    basket.position.set(-1.1 + i * 0.72, 1.05, 0.2);
    g.add(basket);
  }
  return g;
}

function makeRiverBoat(): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x4e321f, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x9c7b4a, roughness: 0.85 });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.65, 6.2), hullMat);
  hull.position.y = 0.22;
  g.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.8, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.position.set(0, 0.32, 3.6);
  g.add(bow);
  const stern = bow.clone();
  stern.rotation.x = -Math.PI / 2;
  stern.position.z = -3.6;
  g.add(stern);
  const chhoi = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 2.8, 10, 1, false, 0, Math.PI), roofMat);
  chhoi.rotation.z = Math.PI / 2;
  chhoi.rotation.y = Math.PI / 2;
  chhoi.position.y = 0.52;
  g.add(chhoi);
  return g;
}

export function buildBoguraWorld(scene: THREE.Scene, textures: TextureLibrary, ownedProperties: string[]): WorldHandles {
  const rand = seededRand(777);
  const obstacleBoxes: ObstacleBox[] = [];
  const obstacleCircles: ObstacleCircle[] = [];
  const trees: ChopTree[] = [];
  const plotGroups: THREE.Group[] = [];
  const propertyMeshes = new Map<string, THREE.Group>();
  const boats: THREE.Group[] = [];

  const timeUniform = { value: 0 };
  const sunDirUniform = { value: new THREE.Vector3(-0.68, 0.42, 0.58).normalize() };

  // 1. Extended Terrain Skirt with East-side Karatoya Riverbed + Splat Mapping + Normal Map
  const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, 128, 128);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const rx = riverCenterXAt(z);
    const dr = Math.abs(x - rx);
    if (dr < RIVER_HALF_WIDTH + 6.5) {
      const t = Math.max(0, Math.min(1, (dr - (RIVER_HALF_WIDTH - 2)) / 8.5));
      posAttr.setY(i, -2.2 + t * 2.2);
    } else if (Math.abs(x) > WORLD_HALF || Math.abs(z) > WORLD_HALF) {
      const distOut = Math.max(Math.abs(x) - WORLD_HALF, Math.abs(z) - WORLD_HALF);
      posAttr.setY(i, Math.min(22, Math.sin(x * 0.012) * Math.cos(z * 0.012) * distOut * 0.05 + distOut * 0.032));
    }
  }
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.grassMap,
    normalMap: textures.grassNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.94,
    metalness: 0.0,
  });
  applyTerrainSplatMapping(terrainMat, { value: 0 });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // 2. Karatoya River Water Shader (East side of Bogura town)
  const waterGeo = new THREE.PlaneGeometry(RIVER_HALF_WIDTH * 2 + 12, TERRAIN_SIZE, 20, 144);
  waterGeo.rotateX(-Math.PI / 2);
  const wPos = waterGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < wPos.count; i++) {
    const wx = wPos.getX(i);
    const wz = wPos.getZ(i);
    wPos.setX(i, wx + riverCenterXAt(wz));
  }
  waterGeo.computeVertexNormals();
  const { material: waterMat, uniforms: waterUniforms } = createWaterMaterial();
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = -0.62;
  scene.add(waterMesh);

  for (const bz of [-165, -75, 45, 145, -310]) {
    const b = makeRiverBoat();
    b.position.set(riverCenterXAt(bz) + (bz > 0 ? 4 : -3), -0.62, bz);
    scene.add(b);
    boats.push(b);
  }

  // 3. Satmatha Roundabout & 7-Way Bogura Road Network
  const asphaltBase = new THREE.MeshStandardMaterial({
    color: 0x2b2e33,
    roughness: 0.88,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const roundApron = new THREE.Mesh(new THREE.CircleGeometry(SATMATHA_RADIUS + 2.8, 48), asphaltBase);
  roundApron.rotation.x = -Math.PI / 2;
  roundApron.position.y = 0.07;
  roundApron.receiveShadow = true;
  scene.add(roundApron);

  const ringMark = new THREE.Mesh(
    new THREE.RingGeometry(15.4, 15.9, 48),
    new THREE.MeshBasicMaterial({ color: 0xe6b93c, side: THREE.DoubleSide }),
  );
  ringMark.rotation.x = -Math.PI / 2;
  ringMark.position.y = 0.088;
  scene.add(ringMark);

  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(SATMATHA_RADIUS + 2.3, SATMATHA_RADIUS + 2.7, 48),
    new THREE.MeshBasicMaterial({ color: 0xd9d4c7, side: THREE.DoubleSide }),
  );
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.085;
  scene.add(outerRing);

  const roadMatCache = new Map<number, THREE.MeshStandardMaterial>();
  for (const seg of ROAD_SEGMENTS) {
    const dx = seg.x2 - seg.x1;
    const dz = seg.z2 - seg.z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const repeatY = Math.max(1, Math.round(len / 14));
    let rMat = roadMatCache.get(repeatY);
    if (!rMat) {
      const rTex = textures.roadMap.clone();
      rTex.needsUpdate = true;
      rTex.wrapS = rTex.wrapT = THREE.RepeatWrapping;
      rTex.repeat.set(1, repeatY);

      const rNorm = textures.roadNormal.clone();
      rNorm.needsUpdate = true;
      rNorm.wrapS = rNorm.wrapT = THREE.RepeatWrapping;
      rNorm.repeat.set(1, repeatY);

      const rRough = textures.roadRoughness.clone();
      rRough.needsUpdate = true;
      rRough.wrapS = rRough.wrapT = THREE.RepeatWrapping;
      rRough.repeat.set(1, repeatY);

      rMat = new THREE.MeshStandardMaterial({
        map: rTex,
        normalMap: rNorm,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughnessMap: rRough,
        roughness: 1.0,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      roadMatCache.set(repeatY, rMat);
    }
    const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(seg.width, len), rMat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.rotation.z = -angle;
    roadMesh.position.set((seg.x1 + seg.x2) / 2, 0.055, (seg.z1 + seg.z2) / 2);
    roadMesh.receiveShadow = true;
    scene.add(roadMesh);
  }

  // 4. Bridges across Karatoya River (with solid guardrails in obstacleBoxes!)
  const bridgeConcrete = new THREE.MeshStandardMaterial({ color: 0xbdb4a2, roughness: 0.8 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xe6a93c, roughness: 0.55 });
  for (const bz of BRIDGE_Z_LIST) {
    const rx = riverCenterXAt(bz);
    const span = RIVER_HALF_WIDTH * 2 + 18;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(span, 0.85, BRIDGE_HALF_WIDTH * 2), bridgeConcrete);
    deck.position.set(rx, 0.92, bz);
    deck.castShadow = true;
    deck.receiveShadow = true;
    scene.add(deck);

    for (const dir of [-1, 1]) {
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(9, 0.5, BRIDGE_HALF_WIDTH * 2), asphaltBase);
      ramp.position.set(rx + dir * (span / 2 + 3.6), 0.36, bz);
      ramp.rotation.z = dir * -0.14;
      scene.add(ramp);
    }

    for (const side of [-1, 1]) {
      const railZ = bz + side * (BRIDGE_HALF_WIDTH - 0.25);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(span, 1.05, 0.45), railMat);
      rail.position.set(rx, 1.8, railZ);
      scene.add(rail);
      // Solid bridge guardrail collision box
      obstacleBoxes.push({
        minX: rx - span / 2,
        maxX: rx + span / 2,
        minZ: railZ - 0.45,
        maxZ: railZ + 0.45,
      });
    }
    for (const px of [-10, 10]) {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 4.2, 10), bridgeConcrete);
      pier.position.set(rx + px, -1.0, bz);
      scene.add(pier);
    }
  }

  // 5. Central Landmark: Satmatha Monument & Clock Tower (0, 0)
  const satmatha = buildSatmathaMonument();
  scene.add(satmatha);
  obstacleCircles.push({ x: 0, z: 0, r: 11.6 });

  // 6. North Landmark: Mahasthangarh Terracotta Citadel (0, -368)
  const fort = buildMahasthangarhFort(textures);
  fort.position.set(0, 0, -368);
  scene.add(fort);
  obstacleBoxes.push({ minX: -34, maxX: -7, minZ: -372, maxZ: -364 });
  obstacleBoxes.push({ minX: 7, maxX: 34, minZ: -372, maxZ: -364 });
  obstacleBoxes.push({ minX: -12, maxX: 12, minZ: -400, maxZ: -382 });

  // 7. Edward Park & Nabab Bari Palace (54, -34) — East-NE of Satmatha
  const parkGround = new THREE.Mesh(
    new THREE.BoxGeometry(36, 0.16, 26),
    new THREE.MeshStandardMaterial({ color: 0x2a692b, roughness: 0.92 }),
  );
  parkGround.position.set(54, 0.08, -36);
  parkGround.receiveShadow = true;
  scene.add(parkGround);

  const parkPond = new THREE.Mesh(
    new THREE.CircleGeometry(6.5, 24),
    new THREE.MeshStandardMaterial({ color: 0x24738f, roughness: 0.15, metalness: 0.15 }),
  );
  parkPond.rotation.x = -Math.PI / 2;
  parkPond.position.set(50, 0.18, -36);
  scene.add(parkPond);

  const nababPalace = new THREE.Mesh(
    new THREE.BoxGeometry(16, 7.2, 8.5),
    new THREE.MeshStandardMaterial({ color: 0xe6d3b3, roughness: 0.72 }),
  );
  nababPalace.position.set(62, 3.6, -44);
  nababPalace.castShadow = true;
  scene.add(nababPalace);
  obstacleBoxes.push({ minX: 54, maxX: 70, minZ: -48.5, maxZ: -39.5 });

  const parkSignTex = createSignTexture('এডওয়ার্ড পার্ক ও নবাববাড়ী', 'শহীদ খোকন পার্ক · বগুড়া', '#194d2f', '#f7f3e3', '#e6a93c', 4);
  const parkBoard = new THREE.Mesh(new THREE.BoxGeometry(8.5, 2.0, 0.28), new THREE.MeshBasicMaterial({ map: parkSignTex }));
  parkBoard.position.set(46, 3.8, -23.5);
  scene.add(parkBoard);
  obstacleCircles.push({ x: 50, z: -36, r: 6.4 });

  // 8. Jaleshwaritala & Bogura Doi Ghar (76, 62)
  const doiBuilding = makeCityBuilding(16, 15, 13, textures.facadeTerracotta, 0xe8d9be);
  doiBuilding.position.set(76, 0, 50);
  scene.add(doiBuilding);
  obstacleBoxes.push({ minX: 68, maxX: 84, minZ: 43.5, maxZ: 56.5 });

  const doiSignTex = createSignTexture('বগুড়ার দই ঘর', 'জলেশ্বরীতলা · খাঁটি দই (E)', '#7a2518', '#fbe5b0', '#e6a93c', 4);
  const doiSign = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.2, 0.28), new THREE.MeshBasicMaterial({ map: doiSignTex }));
  doiSign.position.set(76, 5.2, 57.2);
  scene.add(doiSign);

  // 9. Bogura Railway Station & Rajabazar Kachabazar (58, 142)
  const railBed = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 0.24, 340),
    new THREE.MeshStandardMaterial({ color: 0x5c4f42, roughness: 0.95 }),
  );
  railBed.position.set(34, 0.12, 175);
  scene.add(railBed);
  const railSteel = new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.35, metalness: 0.85 });
  for (const rxOff of [-1.05, 1.05]) {
    const track = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 340), railSteel);
    track.position.set(34 + rxOff, 0.28, 175);
    scene.add(track);
  }
  const stationHall = makeCityBuilding(14, 7.5, 22, textures.facadeCream);
  stationHall.position.set(48, 0, 142);
  scene.add(stationHall);
  obstacleBoxes.push({ minX: 41, maxX: 55, minZ: 131, maxZ: 153 });

  const railSignTex = createSignTexture('বগুড়া রেলওয়ে স্টেশন', 'রাজাবাজার ও কাঁচাবাজার (E)', '#103b2a', '#f7f3e3', '#e6a93c', 4);
  const railBoard = new THREE.Mesh(new THREE.BoxGeometry(9.2, 2.2, 0.28), new THREE.MeshBasicMaterial({ map: railSignTex }));
  railBoard.position.set(48, 8.8, 130.5);
  scene.add(railBoard);

  // Rajabazar / Kachabazar Stalls (68, 146)
  const bazarColors = [0xc0392b, 0x16a085, 0xd68910, 0x2471a3];
  for (let i = 0; i < 4; i++) {
    const sx = 64 + (i % 2) * 7.5;
    const sz = 140 + Math.floor(i / 2) * 7.5;
    const stall = makeMarketStall(bazarColors[i]);
    stall.position.set(sx, 0, sz);
    scene.add(stall);
    obstacleBoxes.push({ minX: sx - 2.1, maxX: sx + 2.1, minZ: sz - 1.6, maxZ: sz + 1.6 });
  }

  // 10. Car Showroom Pavilion (-58, -36)
  const showroomBase = new THREE.Mesh(
    new THREE.BoxGeometry(20, 0.35, 14),
    new THREE.MeshStandardMaterial({ color: 0xd9dde0, roughness: 0.4 }),
  );
  showroomBase.position.set(-58, 0.18, -36);
  scene.add(showroomBase);
  const showroomRoof = new THREE.Mesh(
    new THREE.BoxGeometry(20.6, 0.6, 14.6),
    new THREE.MeshStandardMaterial({ color: 0x1d3f5c, roughness: 0.45, metalness: 0.3 }),
  );
  showroomRoof.position.set(-58, 5.8, -36);
  showroomRoof.castShadow = true;
  scene.add(showroomRoof);
  const showroomBack = new THREE.Mesh(
    new THREE.BoxGeometry(19.6, 5.5, 0.6),
    new THREE.MeshStandardMaterial({ color: 0xeaf0f4, roughness: 0.5 }),
  );
  showroomBack.position.set(-58, 2.8, -42.6);
  scene.add(showroomBack);
  obstacleBoxes.push({ minX: -68, maxX: -48, minZ: -43.5, maxZ: -41.8 });
  for (const cx of [-67.5, -48.5]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.6, 0.65), new THREE.MeshStandardMaterial({ color: 0x2f3b45 }));
    col.position.set(cx, 2.8, -29.5);
    scene.add(col);
    obstacleCircles.push({ x: cx, z: -29.5, r: 0.55 });
  }
  const srSign = createSignTexture('বগুড়া গাড়ি শোরুম', 'নতুন গাড়ি ও বাস কিনুন (E)', '#103452', '#f7f3e3', '#38bdf8', 4);
  const srBoard = new THREE.Mesh(new THREE.BoxGeometry(8.8, 2.0, 0.28), new THREE.MeshBasicMaterial({ map: srSign }));
  srBoard.position.set(-58, 6.8, -29.0);
  scene.add(srBoard);

  // 11. Govt. Azizul Haque College (-162, -76)
  const collegeMain = new THREE.Mesh(
    new THREE.BoxGeometry(30, 10.5, 14),
    new THREE.MeshStandardMaterial({
      map: textures.brickMap,
      normalMap: textures.brickNormal,
      roughnessMap: textures.brickRoughness,
      roughness: 1.0,
    }),
  );
  collegeMain.position.set(-162, 5.25, -92);
  collegeMain.castShadow = true;
  scene.add(collegeMain);
  obstacleBoxes.push({ minX: -177, maxX: -147, minZ: -99.5, maxZ: -84.5 });

  const ahcSign = createSignTexture('সরকারি আজিজুল হক কলেজ', 'বগুড়া · স্থাপিত ১৯৩৯', '#5b1e16', '#faedd2', '#e6a93c', 4);
  const ahcBoard = new THREE.Mesh(new THREE.BoxGeometry(10.5, 2.4, 0.3), new THREE.MeshBasicMaterial({ map: ahcSign }));
  ahcBoard.position.set(-162, 6.5, -84.4);
  scene.add(ahcBoard);

  // 12. Charmatha Central Bus & Truck Terminal (-205, 45)
  const termLot = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 42),
    new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1 }),
  );
  termLot.rotation.x = -Math.PI / 2;
  termLot.position.set(-205, 0.045, 45);
  termLot.receiveShadow = true;
  scene.add(termLot);

  const termRoof = new THREE.Mesh(
    new THREE.BoxGeometry(38, 0.65, 12),
    new THREE.MeshStandardMaterial({ color: 0x165e3d, roughness: 0.55 }),
  );
  termRoof.position.set(-218, 6.4, 34);
  termRoof.castShadow = true;
  scene.add(termRoof);
  for (const tx of [-234, -223, -212, -201]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 6.4, 8), new THREE.MeshStandardMaterial({ color: 0xd9cfbc }));
    col.position.set(tx, 3.2, 34);
    scene.add(col);
    obstacleCircles.push({ x: tx, z: 34, r: 0.55 });
  }
  const busSign = createSignTexture('চারমাথা বাস ও ট্রাক টার্মিনাল', 'হানিফ · এস.আর. · লোকাল কোচ (E)', '#103b25', '#f9f3e3', '#e6a93c', 4);
  const busBoard = new THREE.Mesh(new THREE.BoxGeometry(12.5, 2.6, 0.3), new THREE.MeshBasicMaterial({ map: busSign }));
  busBoard.position.set(-218, 7.9, 40.2);
  scene.add(busBoard);

  // 13. Shahid Ziaur Rahman Medical College & Hospital (-292, 205)
  const szmcMain = makeCityBuilding(34, 15, 16, textures.facadeCream, 0xf2f4f6);
  szmcMain.position.set(-292, 0, 184);
  scene.add(szmcMain);
  obstacleBoxes.push({ minX: -309, maxX: -275, minZ: 176, maxZ: 192 });
  const szmcSign = createSignTexture('শহীদ জিয়াউর রহমান মেডিকেল', 'বগুড়া মেডিকেল কলেজ হাসপাতাল', '#8c1d18', '#ffffff', '#e6a93c', 4);
  const szmcBoard = new THREE.Mesh(new THREE.BoxGeometry(12, 2.5, 0.3), new THREE.MeshBasicMaterial({ map: szmcSign }));
  szmcBoard.position.set(-292, 7.5, 192.4);
  scene.add(szmcBoard);

  // 14. Shaheed Chandu Stadium (46, 245)
  const stadiumPitch = new THREE.Mesh(
    new THREE.CircleGeometry(24, 32),
    new THREE.MeshStandardMaterial({ color: 0x2f7d32, roughness: 0.88 }),
  );
  stadiumPitch.rotation.x = -Math.PI / 2;
  stadiumPitch.position.set(46, 0.08, 256);
  scene.add(stadiumPitch);

  const stadiumRing = new THREE.Mesh(
    new THREE.CylinderGeometry(28, 31, 7.5, 28, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xc9beab, roughness: 0.78, side: THREE.DoubleSide }),
  );
  stadiumRing.position.set(46, 3.75, 256);
  stadiumRing.castShadow = true;
  scene.add(stadiumRing);
  obstacleCircles.push({ x: 46, z: 256, r: 29.5 });

  const stadSign = createSignTexture('শহীদ চান্দু স্টেডিয়াম', 'আন্তর্জাতিক ক্রিকেট ভেন্যু · বগুড়া', '#0f4733', '#f7f3e3', '#e6a93c', 4);
  const stadBoard = new THREE.Mesh(new THREE.BoxGeometry(11, 2.4, 0.3), new THREE.MeshBasicMaterial({ map: stadSign }));
  stadBoard.position.set(46, 9.2, 226);
  scene.add(stadBoard);

  // 15. Banani Mor (0, 345) & Matidali Mor (0, -245) Highway Signs
  for (const [sx, sz, title, sub] of [
    [12, 345, 'বনানী মোড় · শেরপুর রোড', 'ঢাকা–বগুড়া মহাসড়ক (N5)'] as const,
    [-12, -245, 'মাটিডালী মোড়', 'রংপুর–মহাস্থানগড় মহাসড়ক'] as const,
  ]) {
    const tex = createSignTexture(title, sub, '#123824', '#ffffff', '#f1c40f', 4);
    const b = new THREE.Mesh(new THREE.BoxGeometry(8.5, 2.1, 0.25), new THREE.MeshBasicMaterial({ map: tex }));
    b.position.set(sx, 5.2, sz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 5.2, 8), new THREE.MeshStandardMaterial({ color: 0x3b3e42 }));
    post.position.set(sx, 2.6, sz);
    scene.add(b, post);
    obstacleCircles.push({ x: sx, z: sz, r: 0.4 });
  }

  // 16. Urban Buildings across Bogura City (Strictly checked away from roads, landmarks & river!)
  const facades = [textures.facadeCream, textures.facadeTerracotta, textures.facadeMint, textures.facadeBlue];
  const candidateBuildings: Array<[number, number, number, number, number, number]> = [
    [-34, -36, 15, 16, 13, 0],
    [32, -32, 16, 19, 13, 0],
    [-36, 36, 16, 15, 13, Math.PI * 0.5],
    [-58, 64, 15, 18, 12, 0],
    [-82, 38, 14, 14, 13, Math.PI],
    [-32, 74, 18, 17, 14, 0],
    [34, -64, 14, 13, 12, Math.PI],
    [-26, -68, 16, 15, 12, 0],
    [42, 72, 15, 16, 13, Math.PI],
    [22, 68, 14, 14, 12, Math.PI],
    [118, 52, 15, 17, 13, -Math.PI * 0.5],
    [118, 92, 16, 19, 14, -Math.PI * 0.5],
    [118, 136, 15, 14, 13, -Math.PI * 0.5],
    [22, 182, 15, 15, 13, Math.PI],
    [-24, 134, 16, 18, 13, 0],
    [-24, 195, 15, 14, 13, 0],
    [-24, 275, 16, 16, 14, 0],
    [24, 295, 15, 14, 12, Math.PI],
    [-98, -38, 16, 15, 13, 0],
    [-125, 22, 15, 16, 13, 0],
    [-175, 85, 16, 14, 13, 0],
    [-112, 155, 15, 15, 13, 0],
    [-24, -128, 16, 15, 13, 0],
    [24, -135, 15, 16, 13, Math.PI],
    [-26, -192, 15, 14, 12, 0],
    [28, -198, 15, 15, 12, Math.PI],
    [244, 58, 16, 17, 13, 0],
    [244, 118, 15, 15, 13, 0],
    [296, 48, 16, 16, 14, Math.PI],
    [296, 112, 15, 18, 13, Math.PI],
  ];

  candidateBuildings.forEach(([bx, bz, w, h, d, ry], i) => {
    const hw = Math.abs(Math.sin(ry)) > 0.5 ? d / 2 : w / 2;
    const hd = Math.abs(Math.sin(ry)) > 0.5 ? w / 2 : d / 2;
    // Verify entire footprint stays clear of roads and river
    const corners = [
      [bx - hw - 1.5, bz - hd - 1.5],
      [bx + hw + 1.5, bz - hd - 1.5],
      [bx - hw - 1.5, bz + hd + 1.5],
      [bx + hw + 1.5, bz + hd + 1.5],
      [bx, bz],
    ];
    const blocked = corners.some(([cx, cz]) => isOnRoad(cx, cz, 0.72) || isInRiver(cx, cz));
    if (blocked) return;

    const b = makeCityBuilding(w, h, d, facades[i % facades.length]);
    b.position.set(bx, 0, bz);
    b.rotation.y = ry;
    scene.add(b);
    obstacleBoxes.push({ minX: bx - hw, maxX: bx + hw, minZ: bz - hd, maxZ: bz + hd });
  });

  // 17. Purchasable Houses / Properties across Bogura
  const refreshPropertyVisual = (id: string, owned: boolean) => {
    const spec = PROPERTIES.find((p) => p.id === id);
    if (!spec) return;
    const old = propertyMeshes.get(id);
    if (old) scene.remove(old);
    const mesh = buildBanglaHouse(spec, textures, owned);
    mesh.position.set(spec.x, 0, spec.z);
    scene.add(mesh);
    propertyMeshes.set(id, mesh);
  };
  for (const prop of PROPERTIES) {
    refreshPropertyVisual(prop.id, ownedProperties.includes(prop.id));
    obstacleBoxes.push({
      minX: prop.x - (prop.tier === 'duplex' ? 7.8 : 5.5),
      maxX: prop.x + (prop.tier === 'duplex' ? 7.8 : 5.5),
      minZ: prop.z - 5.2,
      maxZ: prop.z + 5.2,
    });
  }

  // 18. Player Garden / Farmland Plots (-296, -165) — 4×3 grid of 12 plots
  const farmPad = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 22),
    new THREE.MeshStandardMaterial({ color: 0x6e5b3f, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1 }),
  );
  farmPad.rotation.x = -Math.PI / 2;
  farmPad.position.set(-296, 0.04, -165);
  scene.add(farmPad);

  const plots: PlotState[] = [];
  const starterCrops: Array<{ stage: PlotState['stage']; cropId: CropId | null; progress: number }> = [
    { stage: 'ripe', cropId: 'mango', progress: 1 },
    { stage: 'ripe', cropId: 'potato', progress: 1 },
    { stage: 'watered', cropId: 'chili', progress: 0.65 },
    { stage: 'watered', cropId: 'eggplant', progress: 0.45 },
    { stage: 'planted', cropId: 'banana', progress: 0.2 },
    { stage: 'empty', cropId: null, progress: 0 },
    { stage: 'empty', cropId: null, progress: 0 },
    { stage: 'empty', cropId: null, progress: 0 },
    { stage: 'empty', cropId: null, progress: 0 },
    { stage: 'empty', cropId: null, progress: 0 },
    { stage: 'empty', cropId: null, progress: 0 },
    { stage: 'empty', cropId: null, progress: 0 },
  ];

  let pIdx = 0;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const px = -304.5 + col * 5.6;
      const pz = -171.5 + row * 5.6;
      const sc = starterCrops[pIdx];
      plots.push({
        id: pIdx,
        x: px,
        z: pz,
        stage: sc.stage,
        cropId: sc.cropId,
        progress: sc.progress,
      });
      const pg = new THREE.Group();
      pg.position.set(px, 0, pz);
      scene.add(pg);
      plotGroups.push(pg);
      pIdx++;
    }
  }

  const farmSign = createSignTexture('আপনার বাগান ও খামার', 'চারা লাগান · পানি দিন · ফসল কাটুন (E)', '#265c2e', '#f7f3e3', '#9be27a', 4);
  const farmBoard = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.0, 0.26), new THREE.MeshBasicMaterial({ map: farmSign }));
  farmBoard.position.set(-296, 3.8, -153);
  scene.add(farmBoard);
  for (const fx of [-299.5, -292.5]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.8, 7), new THREE.MeshStandardMaterial({ color: 0x5c3e26 }));
    p.position.set(fx, 1.9, -153);
    scene.add(p);
    obstacleCircles.push({ x: fx, z: -153, r: 0.35 });
  }

  // 19. Harvestable Realistic Trees (strictly checked against roads, buildings, river & landmarks!)
  const isSpotClearForTree = (x: number, z: number): boolean => {
    if (isOnRoad(x, z, 0.85) || isInRiver(x, z)) return false;
    if (Math.abs(x - riverCenterXAt(z)) < RIVER_HALF_WIDTH + 4.5) return false;
    if (Math.hypot(x, z) < SATMATHA_RADIUS + 7) return false;
    if (Math.hypot(x - 46, z - 256) < 34) return false; // Stadium
    if (Math.abs(x + 296) < 18 && Math.abs(z + 165) < 16) return false; // Farm pad
    if (Math.abs(x + 205) < 34 && Math.abs(z - 45) < 26) return false; // Charmatha terminal
    for (const box of obstacleBoxes) {
      if (x > box.minX - 3.2 && x < box.maxX + 3.2 && z > box.minZ - 3.2 && z < box.maxZ + 3.2) return false;
    }
    for (const cir of obstacleCircles) {
      if (Math.hypot(x - cir.x, z - cir.z) < cir.r + 3.2) return false;
    }
    return true;
  };

  const treeSpots: Array<{ x: number; z: number; variant: 'mango' | 'rain' | 'palm' }> = [
    { x: 24, z: -26, variant: 'mango' },
    { x: 30, z: -18, variant: 'rain' },
    { x: -25, z: -24, variant: 'mango' },
    { x: 26, z: 26, variant: 'palm' },
  ];

  // Shivganj Mango & Teak Grove (NW)
  for (let i = 0; i < 24; i++) {
    const x = -390 + rand() * 140;
    const z = -370 + rand() * 140;
    if (isSpotClearForTree(x, z)) {
      treeSpots.push({ x, z, variant: i % 3 === 0 ? 'mango' : i % 3 === 1 ? 'rain' : 'palm' });
    }
  }
  // Karatoya East Bank Forest
  for (let i = 0; i < 26; i++) {
    const x = 230 + rand() * 165;
    const z = -360 + rand() * 480;
    if (isSpotClearForTree(x, z)) {
      treeSpots.push({ x, z, variant: i % 3 === 0 ? 'palm' : i % 2 === 0 ? 'rain' : 'mango' });
    }
  }
  // Roadside & Mahasthangarh Park Groves
  for (let i = 0; i < 34; i++) {
    const x = -380 + rand() * 760;
    const z = -390 + rand() * 760;
    if (isSpotClearForTree(x, z)) {
      treeSpots.push({ x, z, variant: i % 3 === 0 ? 'palm' : i % 2 === 0 ? 'mango' : 'rain' });
    }
  }

  const sharedLeaves: TreeLeafMaterials = {
    mangoDark: new THREE.MeshStandardMaterial({ color: 0x245e23, roughness: 0.86 }),
    mangoLight: new THREE.MeshStandardMaterial({ color: 0x3e842c, roughness: 0.82 }),
    rainDark: new THREE.MeshStandardMaterial({ color: 0x1d5222, roughness: 0.88 }),
    rainLight: new THREE.MeshStandardMaterial({ color: 0x32732d, roughness: 0.82 }),
  };
  applyWindAndSSS(sharedLeaves.mangoDark, timeUniform, sunDirUniform, 0.14);
  applyWindAndSSS(sharedLeaves.mangoLight, timeUniform, sunDirUniform, 0.18);
  applyWindAndSSS(sharedLeaves.rainDark, timeUniform, sunDirUniform, 0.14);
  applyWindAndSSS(sharedLeaves.rainLight, timeUniform, sunDirUniform, 0.18);

  const stumpMat = new THREE.MeshStandardMaterial({ map: textures.barkMap, roughness: 0.92 });
  treeSpots.forEach((spot, idx) => {
    const g = buildTreeGroup(spot.variant, 0.92 + rand() * 0.36, sharedLeaves, textures);
    g.position.set(spot.x, 0, spot.z);
    scene.add(g);

    const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.55, 8), stumpMat);
    stump.position.set(spot.x, 0.27, spot.z);
    stump.visible = false;
    scene.add(stump);

    trees.push({
      id: idx,
      x: spot.x,
      z: spot.z,
      hp: 3,
      maxHp: 3,
      alive: true,
      respawnTimer: 0,
      fallProgress: 0,
      fallDir: rand() * Math.PI * 2,
      flashTimer: 0,
      group: g,
      stump,
    });
    obstacleCircles.push({ x: spot.x, z: spot.z, r: 0.65 });
  });

  // 20. Poisson-Disk Scatter Vegetation & Riverbank Rocks inside 72m Spatial Chunks
  const chunkMap = new Map<string, { cx: number; cz: number; group: THREE.Group }>();
  const getChunkGroup = (x: number, z: number): THREE.Group => {
    const { cx, cz } = worldToChunk(x, z, DEFAULT_CHUNK_SIZE);
    const key = chunkKey(cx, cz);
    let entry = chunkMap.get(key);
    if (!entry) {
      const group = new THREE.Group();
      scene.add(group);
      entry = { cx, cz, group };
      chunkMap.set(key, entry);
    }
    return entry.group;
  };

  const canScatter = (x: number, z: number): boolean => {
    if (isOnRoad(x, z, 0.72) || isInRiver(x, z)) return false;
    if (Math.hypot(x, z) < SATMATHA_RADIUS + 5.5) return false;
    if (Math.hypot(x - 46, z - 256) < 33) return false;
    if (Math.abs(x + 296) < 18 && Math.abs(z + 165) < 15) return false;
    if (Math.abs(x + 205) < 32 && Math.abs(z - 45) < 24) return false;
    if (Math.abs(x) < 38 && Math.abs(z + 368) < 24) return false;
    for (const box of obstacleBoxes) {
      if (x > box.minX - 2.0 && x < box.maxX + 2.0 && z > box.minZ - 2.0 && z < box.maxZ + 2.0) return false;
    }
    return true;
  };

  const grassTuftMat = new THREE.MeshStandardMaterial({ color: 0x3b7a29, roughness: 0.9, side: THREE.DoubleSide });
  applyWindAndSSS(grassTuftMat, timeUniform, sunDirUniform, 0.24);
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0x265e22, roughness: 0.86 });
  applyWindAndSSS(shrubMat, timeUniform, sunDirUniform, 0.14);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x736c60, roughness: 0.92, metalness: 0.04 });

  const tuftGeo = new THREE.PlaneGeometry(0.95, 0.72);
  const shrubGeo = new THREE.IcosahedronGeometry(0.82, 1);
  const rockGeo = new THREE.DodecahedronGeometry(0.68, 0);

  const scatterPoints = poissonDiskSample(-WORLD_HALF + 10, WORLD_HALF - 10, -WORLD_HALF + 10, WORLD_HALF - 10, 17, 620, 4242, canScatter);
  for (let i = 0; i < scatterPoints.length; i++) {
    const pt = scatterPoints[i];
    const chGroup = getChunkGroup(pt.x, pt.z);
    const nearRiver = Math.abs(pt.x - riverCenterXAt(pt.z)) < RIVER_HALF_WIDTH + 9;
    if (nearRiver && i % 2 === 0) {
      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.position.set(pt.x, 0.2 * pt.scale, pt.z);
      rock.scale.set(pt.scale * 1.15, pt.scale * 0.62, pt.scale);
      rock.rotation.set(rand() * 0.4, pt.rot, rand() * 0.4);
      rock.receiveShadow = true;
      chGroup.add(rock);
    } else if (i % 3 === 0) {
      const bush = new THREE.Group();
      bush.position.set(pt.x, 0, pt.z);
      bush.rotation.y = pt.rot;
      const b1 = new THREE.Mesh(shrubGeo, shrubMat);
      b1.position.set(0, 0.44 * pt.scale, 0);
      b1.scale.set(pt.scale * 1.1, pt.scale * 0.68, pt.scale * 1.05);
      const b2 = new THREE.Mesh(shrubGeo, grassTuftMat);
      b2.position.set(0.42 * pt.scale, 0.34 * pt.scale, 0.24 * pt.scale);
      b2.scale.setScalar(pt.scale * 0.62);
      b1.castShadow = true;
      b1.receiveShadow = true;
      bush.add(b1, b2);
      chGroup.add(bush);
    } else {
      const cluster = new THREE.Group();
      cluster.position.set(pt.x, 0.32 * pt.scale, pt.z);
      cluster.rotation.y = pt.rot;
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(tuftGeo, grassTuftMat);
        blade.rotation.y = (b * Math.PI) / 3;
        blade.scale.setScalar(pt.scale);
        cluster.add(blade);
      }
      chGroup.add(cluster);
    }
  }

  const chunks: StreamableChunk[] = [];
  for (const [key, entry] of chunkMap.entries()) {
    chunks.push({
      key,
      cx: entry.cx,
      cz: entry.cz,
      visible: true,
      setVisible: (v: boolean) => {
        entry.group.visible = v;
      },
    });
  }

  // 21. InstancedMesh Horizon Forest Border
  const borderCount = 160;
  const bTrunkGeo = new THREE.CylinderGeometry(0.45, 0.65, 5, 6);
  const bCrownGeo = new THREE.IcosahedronGeometry(4.5, 0);
  const borderCrownMat = new THREE.MeshStandardMaterial({ color: 0x265c26, roughness: 0.9 });
  applyWindAndSSS(borderCrownMat, timeUniform, sunDirUniform, 0.12);
  const bTrunks = new THREE.InstancedMesh(bTrunkGeo, new THREE.MeshStandardMaterial({ color: 0x4d341f, roughness: 0.95 }), borderCount);
  const bCrowns = new THREE.InstancedMesh(bCrownGeo, borderCrownMat, borderCount);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  for (let i = 0; i < borderCount; i++) {
    const ang = (i / borderCount) * Math.PI * 2;
    const rad = WORLD_HALF + 20 + rand() * 60;
    const bx = Math.cos(ang) * rad;
    const bz = Math.sin(ang) * rad;
    const sc = 0.85 + rand() * 0.65;
    dummy.position.set(bx, 2.5 * sc, bz);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    bTrunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(bx, 6.2 * sc, bz);
    dummy.rotation.y = rand() * Math.PI;
    dummy.updateMatrix();
    bCrowns.setMatrixAt(i, dummy.matrix);
    cTmp.setHSL(0.28 + (rand() - 0.5) * 0.05, 0.45, 0.25 + rand() * 0.08);
    bCrowns.setColorAt(i, cTmp);
  }
  bTrunks.instanceMatrix.needsUpdate = true;
  bCrowns.instanceMatrix.needsUpdate = true;
  if (bCrowns.instanceColor) bCrowns.instanceColor.needsUpdate = true;
  bTrunks.computeBoundingSphere();
  bCrowns.computeBoundingSphere();
  scene.add(bTrunks, bCrowns);

  // 22. Roadside Lamp Posts (each with collision circle so nothing clips through!)
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2d3338, roughness: 0.5, metalness: 0.6 });
  const streetLights = new THREE.MeshStandardMaterial({
    color: 0xfff3cc,
    emissive: 0xffc864,
    emissiveIntensity: 0.15,
    roughness: 0.2,
  });
  const lampCoords: Array<[number, number]> = [
    [-16, -24], [16, -24], [-16, 24], [16, 24],
    [-8.5, -75], [8.5, -75], [-8.5, 75], [8.5, 75],
    [-8.5, -155], [8.5, -155], [-8.5, 155], [8.5, 155],
    [-75, -23], [-75, -7], [95, -23], [95, -7],
  ];
  for (const [lx, lz] of lampCoords) {
    if (isOnRoad(lx, lz, 0.5)) continue;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 6.2, 6), poleMat);
    pole.position.set(lx, 3.1, lz);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), streetLights);
    bulb.position.set(lx, 6.3, lz);
    scene.add(pole, bulb);
    obstacleCircles.push({ x: lx, z: lz, r: 0.35 });
  }

  // 23. Mission Destination Beacon
  const missionBeacon = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(4.4, 0.28, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xf4c430 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.35;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 2.2, 24, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xf4c430, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
  );
  beam.position.y = 12;
  missionBeacon.add(ring, beam);
  missionBeacon.visible = false;
  scene.add(missionBeacon);

  // 24. Atmospheric Scattering Sky Dome & Volumetric FBM Clouds
  const { mesh: skyMesh, uniforms: skyUniforms } = createAtmosphereSky();
  scene.add(skyMesh);

  const { mesh: cloudMesh, uniforms: cloudUniforms } = createVolumetricCloudDome();
  scene.add(cloudMesh);

  return {
    obstacleBoxes,
    obstacleCircles,
    trees,
    waterMesh,
    boats,
    plots,
    plotGroups,
    propertyMeshes,
    missionBeacon,
    streetLights,
    refreshPropertyVisual,
    timeUniform,
    sunDirUniform,
    skyUniforms,
    cloudUniforms,
    waterUniforms,
    chunks,
  };
}
