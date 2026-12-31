import * as THREE from 'three';
import { VEHICLES } from './config';
import type { CropId, PropertySpec, VehicleType } from './types';
import {
  createBusBannerTexture,
  createClockDialTexture,
  createRickshawHoodTexture,
  createSignTexture,
  createTruckArtTexture,
  type TextureLibrary,
} from './textures';

export interface PlayerRig {
  group: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  axe: THREE.Group;
  shadow: THREE.Mesh;
}

export interface HumanPalette {
  skin: number;
  shirt: number;
  pants: number;
  hair: number;
  shoe: number;
  hasCap?: boolean;
  capColor?: number;
}

export function buildHumanRig(
  shadowDisc: THREE.CanvasTexture,
  palette: HumanPalette = {
    skin: 0xb97f56,
    shirt: 0x157347,
    pants: 0x222d3a,
    hair: 0x1a1512,
    shoe: 0x3b281c,
  },
  withAxe = true,
): PlayerRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const skinMat = new THREE.MeshStandardMaterial({ color: palette.skin, roughness: 0.68, metalness: 0.02 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: palette.shirt, roughness: 0.82, metalness: 0.02 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: palette.pants, roughness: 0.86, metalness: 0.0 });
  const hairMat = new THREE.MeshStandardMaterial({ color: palette.hair, roughness: 0.85, metalness: 0.0 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: palette.shoe, roughness: 0.55, metalness: 0.08 });

  // Pelvis / Waist
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.21, 0.16, 10), pantsMat);
  pelvis.scale.set(1.15, 1, 0.72);
  pelvis.position.y = 0.82;
  body.add(pelvis);

  // Sculpted tapered torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.22, 0.62, 12), shirtMat);
  torso.scale.set(1.15, 1, 0.66);
  torso.position.y = 1.18;
  torso.castShadow = true;
  body.add(torso);

  // Rounded shoulders + collar
  const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.38, 6, 10), shirtMat);
  shoulders.rotation.z = Math.PI / 2;
  shoulders.position.y = 1.44;
  shoulders.castShadow = true;
  body.add(shoulders);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.14, 10), skinMat);
  neck.position.y = 1.54;
  body.add(neck);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 1.6, 0);
  body.add(head);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.185, 14, 12), skinMat);
  cranium.scale.set(0.92, 1.08, 0.96);
  cranium.position.y = 0.15;
  cranium.castShadow = true;
  head.add(cranium);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.192, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
  hair.position.set(0, 0.17, -0.02);
  hair.rotation.x = -0.15;
  head.add(hair);

  if (palette.hasCap) {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.185, 0.1, 12),
      new THREE.MeshStandardMaterial({ color: palette.capColor ?? 0xf3efe4, roughness: 0.78 }),
    );
    cap.position.set(0, 0.31, 0);
    head.add(cap);
  }

  // Facial nose & eyes facing +Z
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x151515 });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), eyeMat);
  eyeL.position.set(-0.065, 0.17, 0.165);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.065;
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.055, 0.045), skinMat);
  nose.position.set(0, 0.135, 0.178);
  head.add(eyeL, eyeR, nose);

  // Articulated 2-Bone Cylindrical Arms
  const upperArmGeo = new THREE.CylinderGeometry(0.075, 0.065, 0.3, 10);
  const lowerArmGeo = new THREE.CylinderGeometry(0.062, 0.05, 0.27, 10);

  const makeArm = (xSign: number) => {
    const arm = new THREE.Group();
    arm.position.set(xSign * 0.34, 1.44, 0);
    const upper = new THREE.Mesh(upperArmGeo, shirtMat);
    upper.position.y = -0.15;
    upper.castShadow = true;
    arm.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.3, 0);
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), skinMat);
    const fore = new THREE.Mesh(lowerArmGeo, skinMat);
    fore.position.y = -0.135;
    fore.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), skinMat);
    hand.position.y = -0.28;
    elbow.add(joint, fore, hand);
    arm.add(elbow);
    body.add(arm);
    return { arm, elbow };
  };

  const { arm: leftArm, elbow: leftElbow } = makeArm(-1);
  const { arm: rightArm, elbow: rightElbow } = makeArm(1);

  // Axe attached to right elbow forearm
  const axe = new THREE.Group();
  if (withAxe) {
    axe.position.set(0, -0.26, 0.08);
    axe.rotation.x = Math.PI * 0.42;
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.034, 0.85, 8),
      new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.85 }),
    );
    handle.position.y = 0.25;
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.22, 0.3),
      new THREE.MeshStandardMaterial({ color: 0xbfc7cf, roughness: 0.28, metalness: 0.85 }),
    );
    blade.position.set(0, 0.62, 0.12);
    axe.add(handle, blade);
  }
  axe.visible = false;
  rightElbow.add(axe);

  // Articulated 2-Bone Cylindrical Legs
  const thighGeo = new THREE.CylinderGeometry(0.105, 0.088, 0.38, 10);
  const shinGeo = new THREE.CylinderGeometry(0.084, 0.068, 0.35, 10);

  const makeLeg = (xSign: number) => {
    const leg = new THREE.Group();
    leg.position.set(xSign * 0.145, 0.78, 0);
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.position.y = -0.19;
    thigh.castShadow = true;
    leg.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.38, 0);
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), pantsMat);
    const shin = new THREE.Mesh(shinGeo, pantsMat);
    shin.position.y = -0.175;
    shin.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.16, 4, 8), shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, -0.34, 0.065);
    knee.add(kneeCap, shin, shoe);
    leg.add(knee);
    body.add(leg);
    return { leg, knee };
  };

  const { leg: leftLeg, knee: leftKnee } = makeLeg(-1);
  const { leg: rightLeg, knee: rightKnee } = makeLeg(1);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.66, 20),
    new THREE.MeshBasicMaterial({ map: shadowDisc, transparent: true, opacity: 0.52, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  return {
    group,
    body,
    head,
    leftArm,
    rightArm,
    leftElbow,
    rightElbow,
    leftLeg,
    rightLeg,
    leftKnee,
    rightKnee,
    axe,
    shadow,
  };
}

export function buildPlayerRig(shadowDisc: THREE.CanvasTexture): PlayerRig {
  return buildHumanRig(shadowDisc);
}

export interface VehicleRig {
  group: THREE.Group;
  chassis: THREE.Group;
  wheels: THREE.Mesh[];
  shadow: THREE.Mesh;
  cargoGroup?: THREE.Group;
}

function addWheel(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  radius: number,
  width: number,
  wheels: THREE.Mesh[],
  dual = false,
): THREE.Mesh {
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x181a1c, roughness: 0.9, metalness: 0.06 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd0d7de, roughness: 0.28, metalness: 0.85 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0x2f363d, roughness: 0.45, metalness: 0.7 });

  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 18), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.position.set(x, y, z);
  tire.castShadow = true;

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.025, 14), rimMat);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.045, 10), hubMat);
  tire.add(rim, hub);

  if (dual) {
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width * 0.85, 16), tireMat);
    inner.position.y = x > 0 ? width * 0.92 : -width * 0.92;
    tire.add(inner);
  }

  parent.add(tire);
  wheels.push(tire);
  return tire;
}

function makeExtrudedSideHull(points: Array<[number, number]>, width: number, bevel = 0.06): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  // Extrude runs along +Z; rotate so profile lies in (Z-forward, Y-up) and width spans X!
  geo.center();
  geo.rotateY(Math.PI / 2);
  return geo;
}

export function buildVehicleModel(
  type: VehicleType,
  shadowDisc: THREE.CanvasTexture,
  busVariant?: 'hanif' | 'sr' | 'local',
): VehicleRig {
  const spec = VEHICLES[type];
  const group = new THREE.Group();
  const wheels: THREE.Mesh[] = [];

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: spec.bodyColor,
    roughness: 0.3,
    metalness: type === 'car' || type === 'suv' ? 0.48 : 0.22,
    clearcoat: 0.88,
    clearcoatRoughness: 0.16,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    roughness: 0.44,
    metalness: 0.18,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x1b2025, roughness: 0.65, metalness: 0.2 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x182e40,
    roughness: 0.06,
    metalness: 0.18,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.8,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdce2e8, roughness: 0.18, metalness: 0.92 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: 0xffd275,
    emissiveIntensity: 0.65,
    roughness: 0.18,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xc0392b,
    emissive: 0xff2a1a,
    emissiveIntensity: 0.55,
    roughness: 0.25,
  });

  let cargoGroup: THREE.Group | undefined;

  if (type === 'rickshaw') {
    // Authentic 3-Wheel Bangladeshi Cycle Rickshaw
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x145e34, roughness: 0.45, metalness: 0.6 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe6, roughness: 0.25, metalness: 0.88 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.85 });

    const addSpokeWheel = (wx: number, wy: number, wz: number, rad: number) => {
      const wGroup = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.035, 8, 20), tireMat);
      wGroup.rotation.y = Math.PI / 2;
      wGroup.position.set(wx, wy, wz);
      for (let s = 0; s < 4; s++) {
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, rad * 1.9, 5), rimMat);
        sp.rotation.z = (s * Math.PI) / 4;
        wGroup.add(sp);
      }
      wGroup.castShadow = true;
      group.add(wGroup);
      wheels.push(wGroup);
    };

    addSpokeWheel(0, 0.34, 0.88, 0.34);
    addSpokeWheel(-0.54, 0.36, -0.68, 0.36);
    addSpokeWheel(0.54, 0.36, -0.68, 0.36);

    // Slim tubular frame & footrest
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.08, 0.95), frameMat);
    deck.position.set(0, 0.38, -0.58);
    group.add(deck);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.85, 8), frameMat);
    stem.position.set(0, 0.72, 0.76);
    stem.rotation.x = -0.25;
    group.add(stem);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 8), chromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.08, 0.66);
    group.add(bar);

    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.28), darkTrimMat);
    saddle.position.set(0, 0.92, 0.14);
    group.add(saddle);

    // Painted folk-art passenger cabin & folding hood
    const hoodTex = createRickshawHoodTexture(4);
    const hoodMat = new THREE.MeshStandardMaterial({ map: hoodTex, roughness: 0.68, side: THREE.DoubleSide });
    const seatBox = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.42, 0.74), bodyMat);
    seatBox.position.set(0, 0.64, -0.68);
    seatBox.castShadow = true;
    group.add(seatBox);

    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.52), new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.7 }));
    cushion.position.set(0, 0.88, -0.64);
    group.add(cushion);

    const hoodBack = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.84, 0.08), hoodMat);
    hoodBack.position.set(0, 1.28, -1.04);
    group.add(hoodBack);

    const hoodRoof = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 1.02, 12, 1, false, 0, Math.PI), hoodMat);
    hoodRoof.rotation.z = Math.PI / 2;
    hoodRoof.position.set(0, 1.46, -0.62);
    hoodRoof.castShadow = true;
    group.add(hoodRoof);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), lampMat);
    lamp.position.set(0, 0.88, 0.88);
    group.add(lamp);
  } else if (type === 'cng') {
    // Realistic Sculpted Bangladeshi CNG Auto-Rickshaw
    const hullGeo = makeExtrudedSideHull(
      [
        [-1.32, 0.34],
        [1.18, 0.34],
        [1.36, 0.62],
        [1.18, 1.06],
        [0.45, 1.12],
        [0.42, 0.65],
        [-0.38, 0.65],
        [-0.45, 1.18],
        [-1.32, 1.14],
      ],
      1.38,
      0.06,
    );
    const hull = new THREE.Mesh(hullGeo, bodyMat);
    hull.position.set(0, 0.68, 0);
    hull.castShadow = true;
    group.add(hull);

    // Front wheel fender arch
    const fender = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.32, 14, 1, false, 0, Math.PI), bodyMat);
    fender.rotation.z = Math.PI / 2;
    fender.position.set(0, 0.42, 1.08);
    group.add(fender);

    // Sloped yellow-olive canvas roof canopy
    const canopyGeo = makeExtrudedSideHull(
      [
        [-1.34, 1.62],
        [0.98, 1.72],
        [1.04, 1.84],
        [-1.28, 1.82],
      ],
      1.42,
      0.05,
    );
    const canopy = new THREE.Mesh(canopyGeo, accentMat);
    canopy.position.set(0, 1.72, -0.14);
    canopy.castShadow = true;
    group.add(canopy);

    // Back canvas flap + window
    const backFlap = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.56, 0.08), accentMat);
    backFlap.position.set(0, 1.44, -1.28);
    group.add(backFlap);

    // Raked windshield & driver grille cage bars
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.64, 0.06), glassMat);
    windshield.position.set(0, 1.38, 0.88);
    windshield.rotation.x = -0.22;
    group.add(windshield);

    for (const sx of [-0.67, 0.67]) {
      for (const sz of [0.8, 0.05, -0.58, -1.22]) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.85, 8), darkTrimMat);
        bar.position.set(sx, 1.32, sz);
        group.add(bar);
      }
      // Protective side grille pipe (Bangladeshi CNG signature!)
      const sidePipe = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 8), chromeMat);
      sidePipe.rotation.x = Math.PI / 2;
      sidePipe.position.set(sx, 1.06, -0.52);
      group.add(sidePipe);
    }

    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 14), lampMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0.78, 1.36);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 8, 14), chromeMat);
    bezel.position.set(0, 0.78, 1.4);
    group.add(head, bezel);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 0.56), new THREE.MeshStandardMaterial({ color: 0x3b2316, roughness: 0.85 }));
    seat.position.set(0, 0.68, -0.82);
    group.add(seat);

    addWheel(group, 0, 0.27, 1.08, 0.27, 0.16, wheels);
    addWheel(group, -0.68, 0.27, -0.78, 0.27, 0.18, wheels);
    addWheel(group, 0.68, 0.27, -0.78, 0.27, 0.18, wheels);
  } else if (type === 'easybike') {
    const hullGeo = makeExtrudedSideHull(
      [
        [-1.45, 0.36],
        [1.4, 0.36],
        [1.45, 0.92],
        [1.08, 1.08],
        [0.82, 0.7],
        [-0.55, 0.7],
        [-0.7, 1.08],
        [-1.45, 1.08],
      ],
      1.46,
      0.05,
    );
    const hull = new THREE.Mesh(hullGeo, bodyMat);
    hull.position.set(0, 0.68, 0);
    hull.castShadow = true;
    group.add(hull);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 2.75), accentMat);
    roof.position.set(0, 1.84, -0.02);
    roof.castShadow = true;
    group.add(roof);

    for (const sx of [-0.68, 0.68]) {
      for (const sz of [1.14, -0.05, -1.32]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 8), chromeMat);
        p.position.set(sx, 1.3, sz);
        group.add(p);
      }
    }

    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.58, 0.06), glassMat);
    ws.position.set(0, 1.46, 1.24);
    ws.rotation.x = -0.14;
    group.add(ws);

    const hL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.08), lampMat);
    hL.position.set(-0.38, 0.72, 1.45);
    const hR = hL.clone();
    hR.position.x = 0.38;
    group.add(hL, hR);

    addWheel(group, 0, 0.28, 1.18, 0.28, 0.16, wheels);
    addWheel(group, -0.7, 0.28, -0.96, 0.28, 0.18, wheels);
    addWheel(group, 0.7, 0.28, -0.96, 0.28, 0.18, wheels);
  } else if (type === 'motorbike') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 1.48), darkTrimMat);
    frame.position.set(0, 0.58, 0);
    frame.castShadow = true;
    group.add(frame);

    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.36, 6, 10), bodyMat);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(0, 0.9, 0.24);
    tank.castShadow = true;
    group.add(tank);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.13, 0.74), darkTrimMat);
    seat.position.set(0, 0.83, -0.36);
    group.add(seat);

    const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.72, 8), chromeMat);
    handleBar.rotation.z = Math.PI / 2;
    handleBar.position.set(0, 1.08, 0.62);
    group.add(handleBar);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.9, 8), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.22, 0.46, -0.35);
    group.add(exhaust);

    const headL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), lampMat);
    headL.position.set(0, 0.92, 0.78);
    group.add(headL);

    addWheel(group, 0, 0.34, 0.76, 0.34, 0.14, wheels);
    addWheel(group, 0, 0.34, -0.76, 0.34, 0.16, wheels);
  } else if (type === 'truck') {
    // Authentic Decorated Bangladeshi Tata/Bedford Cargo Truck + Loadable Cargo Bed!
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.32, 7.2), darkTrimMat);
    frame.position.set(0, 0.68, 0);
    frame.castShadow = true;
    group.add(frame);

    // Sculpted front cab with slight engine nose
    const cabGeo = makeExtrudedSideHull(
      [
        [-0.95, 0.78],
        [0.95, 0.78],
        [1.18, 1.48],
        [0.88, 1.68],
        [0.72, 2.55],
        [-0.95, 2.65],
      ],
      2.32,
      0.07,
    );
    const cab = new THREE.Mesh(cabGeo, bodyMat);
    cab.position.set(0, 1.68, 2.38);
    cab.castShadow = true;
    group.add(cab);

    // Ornate forehead crown above windshield
    const crown = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.4, 0.52), accentMat);
    crown.position.set(0, 2.75, 2.86);
    group.add(crown);

    const crownTex = createSignTexture('মায়ের দোয়া', 'আল্লাহ সর্বশক্তিমান', '#145a32', '#ffe07d', '#f4c430', 4);
    const crownBoard = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 0.36), new THREE.MeshBasicMaterial({ map: crownTex }));
    crownBoard.position.set(0, 2.75, 3.13);
    group.add(crownBoard);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.68, 0.08), glassMat);
    windshield.position.set(0, 2.08, 3.24);
    windshield.rotation.x = -0.18;
    group.add(windshield);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.52, 0.1), chromeMat);
    grille.position.set(0, 1.24, 3.55);
    group.add(grille);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.32, 0.24), new THREE.MeshStandardMaterial({ color: 0xf1c40f, roughness: 0.4 }));
    bumper.position.set(0, 0.68, 3.6);
    group.add(bumper);

    // Exhaust stack & fuel tank
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.25, 10), chromeMat);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(-1.08, 0.68, 0.6);
    group.add(tank);

    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8), chromeMat);
    pipe.position.set(-1.12, 2.0, 1.28);
    group.add(pipe);

    // Wooden cargo bed with colorful Bangladeshi Truck Art side panels
    const bedFloor = new THREE.Mesh(
      new THREE.BoxGeometry(2.42, 0.28, 4.85),
      new THREE.MeshStandardMaterial({ color: 0x5c3c1f, roughness: 0.9 }),
    );
    bedFloor.position.set(0, 0.95, -1.2);
    group.add(bedFloor);

    const truckArtTex = createTruckArtTexture(4);
    const truckArtMat = new THREE.MeshStandardMaterial({ map: truckArtTex, roughness: 0.72 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8f5629, roughness: 0.86 });

    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 4.85), truckArtMat);
    sideL.position.set(-1.16, 1.78, -1.2);
    sideL.castShadow = true;
    const sideR = sideL.clone();
    sideR.position.x = 1.16;
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.45, 0.14), woodMat);
    frontWall.position.set(0, 1.78, 1.15);
    const tailGate = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.25, 0.14), truckArtMat);
    tailGate.position.set(0, 1.68, -3.56);
    group.add(sideL, sideR, frontWall, tailGate);

    // Loadable Freight Cargo Group (visible during Truck Delivery Phase!)
    cargoGroup = new THREE.Group();
    const crateMat = new THREE.MeshStandardMaterial({ color: 0xb6854d, roughness: 0.85 });
    const sackMat = new THREE.MeshStandardMaterial({ color: 0xd1b384, roughness: 0.92 });
    const tarpMat = new THREE.MeshStandardMaterial({ color: 0x1e5c8a, roughness: 0.75 });
    for (let cz = -2.8; cz <= 0.3; cz += 1.02) {
      for (const cx of [-0.55, 0.55]) {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.78, 0.92), cz > -1.0 ? crateMat : sackMat);
        crate.position.set(cx, 1.48, cz);
        crate.castShadow = true;
        cargoGroup.add(crate);
      }
    }
    const tarp = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.32, 3.6), tarpMat);
    tarp.position.set(0, 2.02, -1.25);
    cargoGroup.add(tarp);
    cargoGroup.visible = false;
    group.add(cargoGroup);

    const hL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.1), lampMat);
    hL.position.set(-0.78, 1.12, 3.55);
    const hR = hL.clone();
    hR.position.x = 0.78;
    const tL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.1), tailMat);
    tL.position.set(-0.82, 0.88, -3.62);
    const tR = tL.clone();
    tR.position.x = 0.82;
    group.add(hL, hR, tL, tR);

    addWheel(group, -1.16, 0.52, 2.35, 0.52, 0.36, wheels);
    addWheel(group, 1.16, 0.52, 2.35, 0.52, 0.36, wheels);
    addWheel(group, -1.1, 0.52, -0.85, 0.52, 0.38, wheels, true);
    addWheel(group, 1.1, 0.52, -0.85, 0.52, 0.38, wheels, true);
    addWheel(group, -1.1, 0.52, -2.15, 0.52, 0.38, wheels, true);
    addWheel(group, 1.1, 0.52, -2.15, 0.52, 0.38, wheels, true);
  } else if (type === 'bus' || type === 'hanif_bus') {
    // Authentic Bangladeshi Hino AK 1J / Hanif Enterprise / SR Travels / Bogura Local Coach!
    const isHanif = type === 'hanif_bus' || busVariant === 'hanif';
    const isSR = busVariant === 'sr';
    const len = isHanif ? 10.4 : 9.6;
    const hLen = len / 2;

    const coachColor = isHanif ? 0x103575 : isSR ? 0x0f6b47 : 0x125496;
    const coachMat = new THREE.MeshPhysicalMaterial({
      color: coachColor,
      roughness: 0.28,
      metalness: 0.24,
      clearcoat: 0.88,
      clearcoatRoughness: 0.16,
    });

    // Sculpted Hino AK 1J beveled body profile with slight forward rake & curved roof
    const busGeo = makeExtrudedSideHull(
      [
        [-hLen, 0.56],
        [hLen - 0.1, 0.56],
        [hLen, 1.45],
        [hLen - 0.22, 2.98],
        [hLen - 0.65, 3.24],
        [-hLen + 0.3, 3.24],
        [-hLen, 2.92],
      ],
      2.52,
      0.08,
    );
    const busHull = new THREE.Mesh(busGeo, coachMat);
    busHull.position.set(0, 1.9, 0);
    busHull.castShadow = true;
    group.add(busHull);

    // Side Coach Brand Banner Texture (Hanif Enterprise / Hino AK 1J / SR / Bogura Local)
    const bannerTex = isHanif
      ? createBusBannerTexture(
          'হানিফ এন্টারপ্রাইজ',
          'HANIF ENTERPRISE • HINO AK 1J',
          'ঢাকা — বগুড়া — রংপুর',
          '#103575',
          '#d92626',
          '#f7c948',
          4,
        )
      : isSR
      ? createBusBannerTexture(
          'এস.আর. ট্রাভেলস',
          'S.R. TRAVELS • HINO AK 1J',
          'বগুড়া — ঢাকা — নওগাঁ',
          '#0e5e40',
          '#e6a93c',
          '#ffffff',
          4,
        )
      : createBusBannerTexture(
          'বগুড়া লোকাল সার্ভিস',
          'BOGURA EXPRESS • HINO AK 1J',
          'সাতমাথা — শেরপুর — মহাস্থানগড়',
          '#125496',
          '#e67e22',
          '#f7c948',
          4,
        );
    const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.42 });
    const sideBannerL = new THREE.Mesh(new THREE.PlaneGeometry(len - 1.2, 1.05), bannerMat);
    sideBannerL.position.set(-1.28, 1.38, -0.1);
    sideBannerL.rotation.y = -Math.PI / 2;
    const sideBannerR = sideBannerL.clone();
    sideBannerR.position.x = 1.28;
    sideBannerR.rotation.y = Math.PI / 2;
    group.add(sideBannerL, sideBannerR);

    // Split Panoramic Front Windshield + Passenger Side Windows
    const frontWs = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.05, 0.08), glassMat);
    frontWs.position.set(0, 2.28, hLen - 0.08);
    frontWs.rotation.x = -0.12;
    group.add(frontWs);

    // Center windshield pillar
    const centerPost = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.08, 0.1), darkTrimMat);
    centerPost.position.set(0, 2.28, hLen - 0.06);
    centerPost.rotation.x = -0.12;
    group.add(centerPost);

    // Framed passenger windows on both sides
    const winCount = 6;
    const winSpan = len - 1.6;
    const winStep = winSpan / winCount;
    for (let i = 0; i < winCount; i++) {
      const wz = -hLen + 0.9 + (i + 0.5) * winStep;
      const winL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.88, winStep - 0.16), glassMat);
      winL.position.set(-1.26, 2.38, wz);
      const winR = winL.clone();
      winR.position.x = 1.26;
      group.add(winL, winR);
    }

    // Side mirrors extending from A-pillars
    for (const sx of [-1.38, 1.38]) {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.18), darkTrimMat);
      mirror.position.set(sx, 2.15, hLen - 0.12);
      group.add(mirror);
    }

    // Front Hino AK 1J Grille & Destination Header Board
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.44, 0.1), chromeMat);
    grille.position.set(0, 1.15, hLen - 0.01);
    group.add(grille);

    const destTitle = isHanif ? 'হানিফ HINO AK 1J' : isSR ? 'এস.আর. ট্রাভেলস' : 'বগুড়া লোকাল';
    const destSub = isHanif ? 'ঢাকা ↔ বগুড়া' : 'সাতমাথা ↔ মহাস্থানগড়';
    const destTex = createSignTexture(destTitle, destSub, '#101820', '#ffd15c', '#e67e22', 4);
    const destBoard = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 0.42), new THREE.MeshBasicMaterial({ map: destTex }));
    destBoard.position.set(0, 2.98, hLen - 0.2);
    destBoard.rotation.x = -0.14;
    group.add(destBoard);

    // Rooftop AC / Luggage Carrier Rack
    const roofPod = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.26, len * 0.56),
      isHanif ? new THREE.MeshStandardMaterial({ color: 0xecf0f1, roughness: 0.35 }) : chromeMat,
    );
    roofPod.position.set(0, 3.36, -0.4);
    group.add(roofPod);

    // Headlights & Taillights
    const hL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.08), lampMat);
    hL.position.set(-0.92, 1.06, hLen - 0.01);
    const hR = hL.clone();
    hR.position.x = 0.92;
    const tL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.08), tailMat);
    tL.position.set(-0.92, 1.06, -hLen - 0.01);
    const tR = tL.clone();
    tR.position.x = 0.92;
    group.add(hL, hR, tL, tR);

    addWheel(group, -1.2, 0.52, hLen - 1.75, 0.52, 0.34, wheels);
    addWheel(group, 1.2, 0.52, hLen - 1.75, 0.52, 0.34, wheels);
    addWheel(group, -1.14, 0.52, -hLen + 2.15, 0.52, 0.38, wheels, true);
    addWheel(group, 1.14, 0.52, -hLen + 2.15, 0.52, 0.38, wheels, true);
  } else {
    // Sculpted Sedan Car & Luxury SUV via beveled ExtrudeGeometry
    const isSuv = type === 'suv';
    const w = isSuv ? 2.08 : 1.92;
    const l = isSuv ? 4.82 : 4.52;
    const hl = l / 2;

    const profile: Array<[number, number]> = isSuv
      ? [
          [-hl, 0.42],
          [hl, 0.42],
          [hl, 1.05],
          [hl - 1.15, 1.18],
          [hl - 1.7, 1.84],
          [-hl + 0.35, 1.84],
          [-hl, 1.25],
        ]
      : [
          [-hl, 0.36],
          [hl, 0.36],
          [hl, 0.84],
          [hl - 1.2, 0.96],
          [hl - 1.85, 1.44],
          [-hl + 1.05, 1.44],
          [-hl + 0.45, 0.98],
          [-hl, 0.92],
        ];
    const carGeo = makeExtrudedSideHull(profile, w, 0.08);
    const carHull = new THREE.Mesh(carGeo, bodyMat);
    carHull.position.set(0, isSuv ? 1.12 : 0.9, 0);
    carHull.castShadow = true;
    group.add(carHull);

    // Recessed Cabin Glass Band
    const cabGlass = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.14, isSuv ? 0.54 : 0.4, isSuv ? 2.55 : 2.05),
      glassMat,
    );
    cabGlass.position.set(0, isSuv ? 1.48 : 1.2, isSuv ? -0.35 : -0.25);
    group.add(cabGlass);

    // Side mirrors
    for (const sx of [-w * 0.53, w * 0.53]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.14), darkTrimMat);
      m.position.set(sx, isSuv ? 1.24 : 1.02, hl - 1.35);
      group.add(m);
    }

    const grille = new THREE.Mesh(new THREE.BoxGeometry(w * 0.54, 0.24, 0.08), chromeMat);
    grille.position.set(0, 0.68, hl + 0.02);
    const bumperF = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.16, 0.14), darkTrimMat);
    bumperF.position.set(0, 0.42, hl + 0.03);
    const bumperR = bumperF.clone();
    bumperR.position.z = -hl - 0.03;
    group.add(grille, bumperF, bumperR);

    const hL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.15, 0.08), lampMat);
    hL.position.set(-w * 0.35, 0.72, hl + 0.02);
    const hR = hL.clone();
    hR.position.x = w * 0.35;
    const tL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 0.08), tailMat);
    tL.position.set(-w * 0.34, 0.78, -hl - 0.02);
    const tR = tL.clone();
    tR.position.x = w * 0.34;
    group.add(hL, hR, tL, tR);

    const wheelR = isSuv ? 0.43 : 0.36;
    const wz = l * 0.32;
    addWheel(group, -w * 0.48, wheelR, wz, wheelR, 0.26, wheels);
    addWheel(group, w * 0.48, wheelR, wz, wheelR, 0.26, wheels);
    addWheel(group, -w * 0.48, wheelR, -wz, wheelR, 0.26, wheels);
    addWheel(group, w * 0.48, wheelR, -wz, wheelR, 0.26, wheels);
  }

  // Contact shadow disc
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.width * 1.45, spec.length * 1.22),
    new THREE.MeshBasicMaterial({ map: shadowDisc, transparent: true, opacity: 0.56, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;

  const chassis = new THREE.Group();
  const wheelSet = new Set<THREE.Object3D>(wheels);
  for (const child of [...group.children]) {
    if (!wheelSet.has(child)) {
      chassis.add(child);
    }
  }
  group.add(chassis);
  group.add(shadow);

  return { group, chassis, wheels, shadow, cargoGroup };
}

export interface TreeLeafMaterials {
  mangoDark: THREE.MeshStandardMaterial;
  mangoLight: THREE.MeshStandardMaterial;
  rainDark: THREE.MeshStandardMaterial;
  rainLight: THREE.MeshStandardMaterial;
}

export function buildTreeGroup(
  variant: 'mango' | 'rain' | 'palm',
  scale = 1,
  sharedLeaves?: TreeLeafMaterials,
  textures?: TextureLibrary,
): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: variant === 'palm' ? 0x806c58 : 0xffffff,
    map: textures?.barkMap ?? null,
    normalMap: textures?.barkNormal ?? null,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.94,
  });
  if (!textures?.barkMap) trunkMat.color.setHex(variant === 'palm' ? 0x6b5847 : 0x5c3e26);

  const leafDark = sharedLeaves
    ? (variant === 'mango' ? sharedLeaves.mangoDark : sharedLeaves.rainDark)
    : new THREE.MeshStandardMaterial({ color: variant === 'mango' ? 0x256224 : 0x1e5423, roughness: 0.86 });
  const leafLight = sharedLeaves
    ? (variant === 'mango' ? sharedLeaves.mangoLight : sharedLeaves.rainLight)
    : new THREE.MeshStandardMaterial({ color: variant === 'mango' ? 0x428830 : 0x357530, roughness: 0.82 });

  if (variant === 'palm') {
    // Realistic curved coconut / palm trunk with 6 tapered leaning segments
    let curY = 0;
    let curX = 0;
    const segH = 1.15;
    for (let s = 0; s < 6; s++) {
      const rBot = 0.34 - s * 0.032;
      const rTop = rBot - 0.025;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH + 0.08, 9), trunkMat);
      const lean = s * 0.045;
      seg.position.set(curX + Math.sin(lean) * segH * 0.5, curY + segH * 0.5, 0);
      seg.rotation.z = -lean;
      seg.castShadow = true;
      g.add(seg);
      curX += Math.sin(lean) * segH;
      curY += Math.cos(lean) * segH;
    }

    // Green crown shaft + coconut cluster
    const crownShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.6, 8), leafDark);
    crownShaft.position.set(curX, curY + 0.2, 0);
    g.add(crownShaft);

    const cocoMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1a, roughness: 0.72 });
    for (let c = 0; c < 4; c++) {
      const ca = (c / 4) * Math.PI * 2;
      const coco = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 7), cocoMat);
      coco.position.set(curX + Math.cos(ca) * 0.26, curY + 0.1, Math.sin(ca) * 0.26);
      g.add(coco);
    }

    // 10 gracefully arching multi-segment palm fronds
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + (i % 2) * 0.18;
      const frondGroup = new THREE.Group();
      frondGroup.position.set(curX, curY + 0.42, 0);
      frondGroup.rotation.y = ang;

      const elevation = i % 2 === 0 ? 0.42 : 0.15;
      const seg1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 1.35), i % 2 === 0 ? leafLight : leafDark);
      seg1.position.set(0, elevation * 0.4, 0.65);
      seg1.rotation.x = -elevation;
      seg1.castShadow = true;

      const seg2 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 1.45), leafLight);
      seg2.position.set(0, elevation * 0.7 - 0.18, 1.85);
      seg2.rotation.x = 0.28;
      seg2.castShadow = true;

      const seg3 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 1.15), leafDark);
      seg3.position.set(0, elevation * 0.4 - 0.66, 2.85);
      seg3.rotation.x = 0.72;

      frondGroup.add(seg1, seg2, seg3);
      g.add(frondGroup);
    }
  } else {
    // Organic Bangladeshi Mango or Rain/Banyan Tree with root flare, angled limbs & layered leaf tufts
    const trunkH = variant === 'mango' ? 2.6 : 3.4;

    // Buttress root flare at ground level
    for (let r = 0; r < 4; r++) {
      const ra = (r / 4) * Math.PI * 2 + 0.3;
      const root = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.3, 1.05, 7), trunkMat);
      root.position.set(Math.cos(ra) * 0.24, 0.45, Math.sin(ra) * 0.24);
      root.rotation.z = -Math.cos(ra) * 0.38;
      root.rotation.x = Math.sin(ra) * 0.38;
      g.add(root);
    }

    // Main curved/tapered trunk
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.46, trunkH, 10), trunkMat);
    trunk.position.y = trunkH / 2;
    trunk.castShadow = true;
    g.add(trunk);

    // 4 primary angled wooden branches + foliage clusters at branch tips
    const branchSpecs: Array<{ yaw: number; tilt: number; len: number; r: number; yOff: number }> = [
      { yaw: 0.2, tilt: 0.52, len: 2.3, r: 1.55, yOff: trunkH - 0.2 },
      { yaw: 1.75, tilt: 0.58, len: 2.5, r: 1.65, yOff: trunkH - 0.1 },
      { yaw: 3.3, tilt: 0.48, len: 2.2, r: 1.48, yOff: trunkH - 0.25 },
      { yaw: 4.85, tilt: 0.55, len: 2.4, r: 1.6, yOff: trunkH - 0.15 },
    ];

    const leafGeo = new THREE.IcosahedronGeometry(1.0, 1);
    branchSpecs.forEach((bs, idx) => {
      const limbPivot = new THREE.Group();
      limbPivot.position.set(0, bs.yOff, 0);
      limbPivot.rotation.y = bs.yaw;

      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, bs.len, 8), trunkMat);
      limb.position.set(Math.sin(bs.tilt) * bs.len * 0.5, Math.cos(bs.tilt) * bs.len * 0.5, 0);
      limb.rotation.z = -bs.tilt;
      limb.castShadow = true;
      limbPivot.add(limb);

      const tipX = Math.sin(bs.tilt) * bs.len;
      const tipY = Math.cos(bs.tilt) * bs.len;

      // Primary shaded lower tuft + bright upper sunlit tuft
      const tuft1 = new THREE.Mesh(leafGeo, idx % 2 === 0 ? leafDark : leafLight);
      tuft1.position.set(tipX, tipY + 0.35, 0);
      tuft1.scale.set(bs.r * 1.15, bs.r * 0.72, bs.r * 1.05);
      tuft1.rotation.y = idx * 0.7;
      tuft1.castShadow = true;
      tuft1.receiveShadow = true;
      limbPivot.add(tuft1);

      const tuft2 = new THREE.Mesh(leafGeo, leafLight);
      tuft2.position.set(tipX * 0.78, tipY + 0.95, 0.32);
      tuft2.scale.set(bs.r * 0.85, bs.r * 0.62, bs.r * 0.88);
      tuft2.castShadow = true;
      limbPivot.add(tuft2);

      // Rain/Banyan hanging aerial roots
      if (variant === 'rain' && idx % 2 === 0) {
        const aerial = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, bs.yOff + tipY * 0.6, 6), trunkMat);
        aerial.position.set(tipX * 0.7, -(bs.yOff * 0.35), 0);
        limbPivot.add(aerial);
      }

      g.add(limbPivot);
    });

    // Central upper crown cap
    const crownCap = new THREE.Mesh(leafGeo, leafLight);
    crownCap.position.set(0, trunkH + 2.35, 0);
    crownCap.scale.set(variant === 'mango' ? 1.65 : 2.15, 1.1, variant === 'mango' ? 1.6 : 2.05);
    crownCap.castShadow = true;
    g.add(crownCap);

    const crownMid = new THREE.Mesh(leafGeo, leafDark);
    crownMid.position.set(-0.25, trunkH + 1.55, 0.15);
    crownMid.scale.set(variant === 'mango' ? 1.55 : 1.95, 0.95, variant === 'mango' ? 1.5 : 1.9);
    g.add(crownMid);

    if (variant === 'mango') {
      const mangoMat = new THREE.MeshStandardMaterial({ color: 0xf4a11a, roughness: 0.42 });
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.15, 7, 7), mangoMat);
        const a = (i / 6) * Math.PI * 2;
        m.scale.set(0.85, 1.25, 0.85);
        m.position.set(Math.cos(a) * 1.55, trunkH + 0.75 + (i % 2) * 0.35, Math.sin(a) * 1.55);
        g.add(m);
      }
    }
  }
  g.scale.setScalar(scale);
  return g;
}

export function buildSatmathaMonument(): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xd9cfbc, roughness: 0.78 });
  const terracotta = new THREE.MeshStandardMaterial({ color: 0xbd4c35, roughness: 0.68 });
  const greenPark = new THREE.MeshStandardMaterial({ color: 0x2c6e34, roughness: 0.9 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6a93c, roughness: 0.28, metalness: 0.85 });

  const curb = new THREE.Mesh(new THREE.CylinderGeometry(11.4, 11.8, 0.45, 32), baseMat);
  curb.position.y = 0.22;
  curb.receiveShadow = true;
  g.add(curb);

  const lawn = new THREE.Mesh(new THREE.CylinderGeometry(10.6, 10.8, 0.52, 32), greenPark);
  lawn.position.y = 0.26;
  lawn.receiveShadow = true;
  g.add(lawn);

  const innerRing = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.6, 0.9, 16), terracotta);
  innerRing.position.y = 0.45;
  innerRing.castShadow = true;
  g.add(innerRing);

  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2, 4.2), baseMat);
  pedestal.position.y = 1.8;
  pedestal.castShadow = true;
  g.add(pedestal);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.55, 10.2, 8), terracotta);
  shaft.position.y = 7.8;
  shaft.castShadow = true;
  g.add(shaft);

  const clockBox = new THREE.Mesh(new THREE.BoxGeometry(2.75, 2.55, 2.75), baseMat);
  clockBox.position.y = 13.6;
  clockBox.castShadow = true;
  g.add(clockBox);

  const collarTop = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.34, 3.15), terracotta);
  collarTop.position.y = 14.88;
  const collarBot = collarTop.clone();
  collarBot.position.y = 12.28;
  g.add(collarTop, collarBot);

  const dialTex = createClockDialTexture(4);
  const faceMat = new THREE.MeshBasicMaterial({ map: dialTex });
  const bezelMat = new THREE.MeshStandardMaterial({ color: 0x3b2d1f, roughness: 0.4, metalness: 0.6 });
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const f = new THREE.Mesh(new THREE.CircleGeometry(0.92, 24), faceMat);
    f.position.set(Math.sin(ang) * 1.4, 13.6, Math.cos(ang) * 1.4);
    f.rotation.y = ang;
    g.add(f);

    const bz = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.08, 8, 24), bezelMat);
    bz.position.set(Math.sin(ang) * 1.4, 13.6, Math.cos(ang) * 1.4);
    bz.rotation.y = ang;
    g.add(bz);
  }

  const dome = new THREE.Mesh(new THREE.ConeGeometry(1.75, 2.9, 8), goldMat);
  dome.position.y = 16.45;
  dome.castShadow = true;
  g.add(dome);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), goldMat);
  finial.position.y = 17.95;
  g.add(finial);

  const signTex = createSignTexture('সাতমাথা', 'বীর শ্রেষ্ঠ চত্বর · বগুড়া', '#18422a', '#f7f3e3', '#e6a93c', 4);
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 1.5, 0.24),
    new THREE.MeshBasicMaterial({ map: signTex }),
  );
  signBoard.position.set(0, 2.5, 6.2);
  g.add(signBoard);

  return g;
}

export function buildMahasthangarhFort(textures: TextureLibrary): THREE.Group {
  const g = new THREE.Group();
  const brickMat = new THREE.MeshStandardMaterial({
    map: textures.brickMap,
    normalMap: textures.brickNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: textures.brickRoughness,
    roughness: 1.0,
    metalness: 0.02,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xd9a773, roughness: 0.8 });

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(28, 7.6, 6.5), brickMat);
  leftWall.position.set(-20, 3.8, 0);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  g.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(28, 7.6, 6.5), brickMat);
  rightWall.position.set(20, 3.8, 0);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  g.add(rightWall);

  const gateTop = new THREE.Mesh(new THREE.BoxGeometry(14, 3.2, 7.2), brickMat);
  gateTop.position.set(0, 8.2, 0);
  gateTop.castShadow = true;
  g.add(gateTop);

  for (const bx of [-34, -7, 7, 34]) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 10.6, 12), brickMat);
    tower.position.set(bx, 5.3, 1.5);
    tower.castShadow = true;
    g.add(tower);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 0.7, 12), trimMat);
    cap.position.set(bx, 10.6, 1.5);
    g.add(cap);
  }

  const step1 = new THREE.Mesh(new THREE.BoxGeometry(22, 2.2, 18), brickMat);
  step1.position.set(0, 1.1, -24);
  step1.castShadow = true;
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(15, 2.6, 13), brickMat);
  step2.position.set(0, 3.4, -24);
  step2.castShadow = true;
  const step3 = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.4, 3.4, 16), brickMat);
  step3.position.set(0, 6.2, -24);
  step3.castShadow = true;
  g.add(step1, step2, step3);

  const signTex = createSignTexture('মহাস্থানগড় দুর্গ', 'প্রাচীন পুণ্ড্রনগর · বগুড়া', '#692a1b', '#fae9c8', '#e6a93c', 4);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(9.0, 2.4), new THREE.MeshBasicMaterial({ map: signTex }));
  sign.position.set(0, 8.3, 3.7);
  g.add(sign);

  return g;
}

export function buildBanglaHouse(spec: PropertySpec, textures: TextureLibrary, owned: boolean): THREE.Group {
  const g = new THREE.Group();
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf1e8d6, roughness: 0.75 });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.tinRoofMap,
    roughness: 0.42,
    metalness: 0.65,
  });
  const wallMat =
    spec.tier === 'tin'
      ? new THREE.MeshStandardMaterial({ color: 0xd9cbb0, roughness: 0.88 })
      : spec.tier === 'brick'
      ? new THREE.MeshStandardMaterial({
          map: textures.brickMap,
          normalMap: textures.brickNormal,
          normalScale: new THREE.Vector2(0.85, 0.85),
          roughnessMap: textures.brickRoughness,
          roughness: 1.0,
        })
      : spec.tier === 'bungalow'
      ? new THREE.MeshStandardMaterial({ color: 0xede3cf, roughness: 0.72 })
      : new THREE.MeshStandardMaterial({ color: 0xf2eee4, roughness: 0.55 });

  const accentMat = new THREE.MeshStandardMaterial({
    color: owned ? 0x2fa366 : 0xc9653b,
    roughness: 0.5,
  });

  if (spec.tier === 'tin') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.5, 7.2), new THREE.MeshStandardMaterial({ color: 0x998c78, roughness: 0.9 }));
    base.position.y = 0.25;
    g.add(base);
    const body = new THREE.Mesh(new THREE.BoxGeometry(8.6, 3.2, 6.2), wallMat);
    body.position.y = 2.05;
    body.castShadow = true;
    g.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(6.8, 2.2, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.06, 1, 0.82);
    roof.position.y = 4.7;
    roof.castShadow = true;
    g.add(roof);
  } else if (spec.tier === 'brick') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(10.8, 6.8, 8.8), wallMat);
    body.position.y = 3.4;
    body.castShadow = true;
    g.add(body);
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.8, 9.4), trimMat);
    parapet.position.y = 7.0;
    g.add(parapet);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.8, 12), new THREE.MeshStandardMaterial({ color: 0x1e2529, roughness: 0.45 }));
    tank.position.set(2.8, 8.2, -1.8);
    g.add(tank);
  } else if (spec.tier === 'bungalow') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(13.5, 5.2, 10.2), wallMat);
    body.position.y = 2.6;
    body.castShadow = true;
    g.add(body);
    const porch = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.35, 3.5), accentMat);
    porch.position.set(0, 3.8, 6.6);
    g.add(porch);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(14.3, 0.55, 11.0), accentMat);
    roof.position.y = 5.45;
    g.add(roof);
  } else {
    const groundFloor = new THREE.Mesh(new THREE.BoxGeometry(15.2, 4.2, 11.2), wallMat);
    groundFloor.position.y = 2.1;
    groundFloor.castShadow = true;
    g.add(groundFloor);
    const upperFloor = new THREE.Mesh(new THREE.BoxGeometry(11.6, 4.0, 9.8), wallMat);
    upperFloor.position.set(-1.4, 6.2, -0.4);
    upperFloor.castShadow = true;
    g.add(upperFloor);
    const balcony = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.9, 2.2), new THREE.MeshPhysicalMaterial({ color: 0x2a5670, roughness: 0.1, transparent: true, opacity: 0.72 }));
    balcony.position.set(-1.4, 5.1, 4.8);
    g.add(balcony);
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.45, 11.6), accentMat);
    fascia.position.y = 4.3;
    g.add(fascia);
  }

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.4, 0.25), new THREE.MeshStandardMaterial({ color: 0x4d331f, roughness: 0.7 }));
  door.position.set(0, 1.25, spec.tier === 'tin' ? 3.1 : spec.tier === 'duplex' ? 5.65 : 5.15);
  g.add(door);

  return g;
}

export function buildPlotVisual(cropId: CropId | null, stage: 'empty' | 'planted' | 'watered' | 'ripe', progress: number, textures: TextureLibrary): THREE.Group {
  const g = new THREE.Group();
  const border = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.18, 4.4),
    new THREE.MeshStandardMaterial({ color: 0x6b533b, roughness: 0.92 }),
  );
  border.position.y = 0.09;
  g.add(border);

  const soilColor = stage === 'watered' || stage === 'ripe' ? 0x69452a : 0x997352;
  const soil = new THREE.Mesh(
    new THREE.BoxGeometry(3.9, 0.22, 3.9),
    new THREE.MeshStandardMaterial({ map: textures.soilMap, color: soilColor, roughness: 0.95 }),
  );
  soil.position.y = 0.11;
  soil.receiveShadow = true;
  g.add(soil);

  const plantGroup = new THREE.Group();
  plantGroup.name = 'plants';
  plantGroup.position.y = 0.22;
  g.add(plantGroup);

  if (cropId && stage !== 'empty') {
    const s = 0.25 + progress * 0.85;
    const leafMat = new THREE.MeshStandardMaterial({ color: stage === 'ripe' ? 0x4c9e32 : 0x3b7d2c, roughness: 0.82 });
    const fruitColor =
      cropId === 'potato'
        ? 0xc99c62
        : cropId === 'eggplant'
        ? 0x6b2f8f
        : cropId === 'chili'
        ? 0xd93025
        : cropId === 'banana'
        ? 0xe8c42a
        : 0xf4a11a;
    const fruitMat = new THREE.MeshStandardMaterial({ color: fruitColor, roughness: 0.4 });
    const positions = [
      [-1.1, -1.1],
      [0, -1.1],
      [1.1, -1.1],
      [-1.1, 0.1],
      [0, 0.1],
      [1.1, 0.1],
      [-1.1, 1.1],
      [0, 1.1],
      [1.1, 1.1],
    ];
    for (const [px, pz] of positions) {
      const bush = new THREE.Mesh(new THREE.ConeGeometry(0.32 * s, 0.85 * s, 6), leafMat);
      bush.position.set(px, 0.4 * s, pz);
      plantGroup.add(bush);
      if (stage === 'ripe') {
        const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 7), fruitMat);
        fruit.position.set(px + 0.08, 0.65 * s, pz + 0.08);
        plantGroup.add(fruit);
      }
    }
  }
  return g;
}
