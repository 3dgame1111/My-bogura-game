import {
  BRIDGE_HALF_WIDTH,
  BRIDGE_Z_LIST,
  LANDMARKS,
  RIVER_CENTER_X,
  RIVER_HALF_WIDTH,
  ROAD_SEGMENTS,
  SATMATHA_RADIUS,
  WORLD_HALF,
} from './config';

export interface ObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height?: number;
}

export interface ObstacleCircle {
  x: number;
  z: number;
  r: number;
}

export function riverCenterXAt(z: number): number {
  // Natural winding Karatoya River along the eastern side of Bogura town
  return RIVER_CENTER_X + Math.sin(z * 0.011) * 18 + Math.cos(z * 0.005) * 7;
}

export function isOnBridge(x: number, z: number): boolean {
  const rx = riverCenterXAt(z);
  if (Math.abs(x - rx) > RIVER_HALF_WIDTH + 11) return false;
  for (const bz of BRIDGE_Z_LIST) {
    if (Math.abs(z - bz) <= BRIDGE_HALF_WIDTH) return true;
  }
  return false;
}

export function isInRiver(x: number, z: number): boolean {
  if (isOnBridge(x, z)) return false;
  const rx = riverCenterXAt(z);
  return Math.abs(x - rx) < RIVER_HALF_WIDTH - 0.8;
}

export function distToSegment(px: number, pz: number, x1: number, z1: number, x2: number, z2: number): number {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  if (lenSq === 0) return Math.hypot(px - x1, pz - z1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / lenSq));
  return Math.hypot(px - (x1 + t * dx), pz - (z1 + t * dz));
}

export function isOnRoad(x: number, z: number, pad = 0.55): boolean {
  if (Math.hypot(x, z) <= SATMATHA_RADIUS + 4 + pad * 2) return true;
  for (const seg of ROAD_SEGMENTS) {
    if (distToSegment(x, z, seg.x1, seg.z1, seg.x2, seg.z2) <= seg.width * pad) {
      return true;
    }
  }
  return false;
}

export function groundHeightAt(x: number, z: number): number {
  const rx = riverCenterXAt(z);
  const distToRiver = Math.abs(x - rx);

  if (isOnBridge(x, z)) {
    const bridgeT = Math.max(0, 1 - distToRiver / (RIVER_HALF_WIDTH + 10));
    return 0.14 + Math.sin(bridgeT * Math.PI * 0.5) * 1.55;
  }

  if (distToRiver < RIVER_HALF_WIDTH + 5.5) {
    const bankT = Math.max(0, Math.min(1, (distToRiver - (RIVER_HALF_WIDTH - 2)) / 7.5));
    if (bankT < 1) {
      return -1.9 + bankT * 1.9;
    }
  }

  if (isOnRoad(x, z)) return 0;

  // Mahasthangarh subtle ancient plateau
  const mDist = Math.hypot(x, z + 368);
  if (mDist < 48) {
    const t = Math.max(0, Math.min(1, (48 - mDist) / 14));
    return t * 0.35;
  }

  return 0;
}

export function getAreaNameBn(x: number, z: number): string {
  const rx = riverCenterXAt(z);
  if (Math.abs(x - rx) < RIVER_HALF_WIDTH + 7) {
    if (isOnBridge(x, z)) return 'করতোয়া সেতু';
    return 'করতোয়া নদীর পাড়';
  }
  let best = { nameBn: 'বগুড়া সদর', dist: Infinity };
  for (const lm of LANDMARKS) {
    const d = Math.hypot(x - lm.x, z - lm.z) - lm.radius;
    if (d < 26 && d < best.dist) {
      best = { nameBn: lm.nameBn, dist: d };
    }
  }
  if (best.dist < Infinity) return best.nameBn;
  if (x < -180 && z < -80) return 'শিবগঞ্জ পল্লী এলাকা';
  if (x < -150 && z > 80) return 'সিলিমপুর ও মেডিকেল এলাকা';
  if (x > 200 && z >= 10) return 'উপশহর এলাকা';
  if (x > 200 && z < 10) return 'করতোয়া পূর্ব পাড়';
  if (z < -260) return 'বগুড়া–রংপুর মহাসড়ক';
  if (z > 250) return 'শেরপুর রোড (ঢাকা মহাসড়ক)';
  if (x > 35 && z > 20 && x < 165) return 'জলেশ্বরীতলা';
  return 'বগুড়া শহর';
}

export function resolveCircleVsAabb(
  px: number,
  pz: number,
  radius: number,
  box: ObstacleBox,
): { x: number; z: number; hit: boolean } {
  const closestX = Math.max(box.minX, Math.min(px, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(pz, box.maxZ));
  const dx = px - closestX;
  const dz = pz - closestZ;
  const distSq = dx * dx + dz * dz;
  if (distSq >= radius * radius) return { x: px, z: pz, hit: false };

  if (distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return { x: px + (dx / dist) * push, z: pz + (dz / dist) * push, hit: true };
  }
  const dLeft = Math.abs(px - box.minX);
  const dRight = Math.abs(box.maxX - px);
  const dTop = Math.abs(pz - box.minZ);
  const dBottom = Math.abs(box.maxZ - pz);
  const m = Math.min(dLeft, dRight, dTop, dBottom);
  if (m === dLeft) return { x: box.minX - radius, z: pz, hit: true };
  if (m === dRight) return { x: box.maxX + radius, z: pz, hit: true };
  if (m === dTop) return { x: px, z: box.minZ - radius, hit: true };
  return { x: px, z: box.maxZ + radius, hit: true };
}

export function resolveCircleVsCircle(
  px: number,
  pz: number,
  radius: number,
  obs: ObstacleCircle,
): { x: number; z: number; hit: boolean } {
  const dx = px - obs.x;
  const dz = pz - obs.z;
  const minD = radius + obs.r;
  const distSq = dx * dx + dz * dz;
  if (distSq >= minD * minD) return { x: px, z: pz, hit: false };
  const dist = Math.sqrt(Math.max(distSq, 0.0001));
  const push = minD - dist;
  return { x: px + (dx / dist) * push, z: pz + (dz / dist) * push, hit: true };
}

export interface VehicleBodyProxy {
  x: number;
  z: number;
  yaw: number;
  width: number;
  length: number;
}

/**
 * Computes front & rear bounding circles along a vehicle's longitudinal axis
 * so buses, trucks, and cars collide cleanly along their full chassis length.
 */
export function getVehicleCapsuleCircles(v: VehicleBodyProxy): [ObstacleCircle, ObstacleCircle] {
  const radius = v.width * 0.52;
  const halfSpan = Math.max(0.15, v.length * 0.5 - radius * 0.85);
  const sx = Math.sin(v.yaw) * halfSpan;
  const sz = Math.cos(v.yaw) * halfSpan;
  return [
    { x: v.x + sx, z: v.z + sz, r: radius },
    { x: v.x - sx, z: v.z - sz, r: radius },
  ];
}

/**
 * Resolves overlap between a moving vehicle (a) and another vehicle (b).
 * Returns positional push for (a) and optionally splits displacement if bIsStatic is false.
 */
export function resolveVehicleVsVehicle(
  a: VehicleBodyProxy,
  b: VehicleBodyProxy,
  bIsStatic = false,
): { ax: number; az: number; bx: number; bz: number; hit: boolean } {
  const capsA = getVehicleCapsuleCircles(a);
  const capsB = getVehicleCapsuleCircles(b);
  let ax = a.x;
  let az = a.z;
  let bx = b.x;
  let bz = b.z;
  let hit = false;

  for (const ca of capsA) {
    for (const cb of capsB) {
      const dx = ca.x + (ax - a.x) - (cb.x + (bx - b.x));
      const dz = ca.z + (az - a.z) - (cb.z + (bz - b.z));
      const minD = ca.r + cb.r;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD) {
        hit = true;
        const d = Math.sqrt(Math.max(dSq, 0.0001));
        const push = minD - d;
        const nx = dSq > 0.0001 ? dx / d : Math.cos(a.yaw);
        const nz = dSq > 0.0001 ? dz / d : -Math.sin(a.yaw);
        if (bIsStatic) {
          ax += nx * push;
          az += nz * push;
        } else {
          ax += nx * push * 0.55;
          az += nz * push * 0.55;
          bx -= nx * push * 0.45;
          bz -= nz * push * 0.45;
        }
      }
    }
  }
  return { ax, az, bx, bz, hit };
}

export function clampToWorld(x: number, z: number, margin = 14): { x: number; z: number } {
  const limit = WORLD_HALF - margin;
  return {
    x: Math.max(-limit, Math.min(limit, x)),
    z: Math.max(-limit, Math.min(limit, z)),
  };
}

export function formatTaka(value: number): string {
  const n = Math.round(value);
  return '৳' + n.toLocaleString('en-IN');
}

export function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
