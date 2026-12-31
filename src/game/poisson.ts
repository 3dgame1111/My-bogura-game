/**
 * Deterministic Fast Poisson-Disk Sampling (Bridson's algorithm) for natural,
 * non-overlapping placement of vegetation, grass clumps, bushes, and stones.
 */
export interface Point2D {
  x: number;
  z: number;
  scale: number;
  rot: number;
}

function makeRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function poissonDiskSample(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  minRadius: number,
  maxSamples: number,
  seed = 1337,
  accept?: (x: number, z: number) => boolean,
): Point2D[] {
  const rand = makeRng(seed);
  const width = maxX - minX;
  const height = maxZ - minZ;
  const cellSize = minRadius / Math.SQRT2;
  const cols = Math.max(1, Math.ceil(width / cellSize));
  const rows = Math.max(1, Math.ceil(height / cellSize));
  const grid = new Int32Array(cols * rows).fill(-1);

  const points: Point2D[] = [];
  const active: number[] = [];

  const gridIdx = (x: number, z: number) => {
    const cx = Math.floor((x - minX) / cellSize);
    const cz = Math.floor((z - minZ) / cellSize);
    if (cx < 0 || cz < 0 || cx >= cols || cz >= rows) return -1;
    return cz * cols + cx;
  };

  const isValid = (x: number, z: number) => {
    if (x < minX || x > maxX || z < minZ || z > maxZ) return false;
    if (accept && !accept(x, z)) return false;
    const cx = Math.floor((x - minX) / cellSize);
    const cz = Math.floor((z - minZ) / cellSize);
    const rSq = minRadius * minRadius;
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= cols || nz >= rows) continue;
        const pIdx = grid[nz * cols + nx];
        if (pIdx !== -1) {
          const p = points[pIdx];
          const ddx = x - p.x;
          const ddz = z - p.z;
          if (ddx * ddx + ddz * ddz < rSq) return false;
        }
      }
    }
    return true;
  };

  // Seed initial points until we find an accepted one
  for (let tries = 0; tries < 60 && active.length === 0; tries++) {
    const sx = minX + rand() * width;
    const sz = minZ + rand() * height;
    if (isValid(sx, sz)) {
      points.push({ x: sx, z: sz, scale: 0.78 + rand() * 0.48, rot: rand() * Math.PI * 2 });
      grid[gridIdx(sx, sz)] = 0;
      active.push(0);
    }
  }

  const k = 16;
  while (active.length > 0 && points.length < maxSamples) {
    const pick = Math.floor(rand() * active.length);
    const origin = points[active[pick]];
    let found = false;

    for (let i = 0; i < k; i++) {
      const ang = rand() * Math.PI * 2;
      const rad = minRadius * (1 + rand());
      const nx = origin.x + Math.cos(ang) * rad;
      const nz = origin.z + Math.sin(ang) * rad;
      if (isValid(nx, nz)) {
        const newIdx = points.length;
        points.push({ x: nx, z: nz, scale: 0.78 + rand() * 0.48, rot: rand() * Math.PI * 2 });
        const gi = gridIdx(nx, nz);
        if (gi >= 0) grid[gi] = newIdx;
        active.push(newIdx);
        found = true;
        break;
      }
    }
    if (!found) {
      active.splice(pick, 1);
    }
  }

  return points;
}
