/**
 * Spatial Chunk Streaming helper for mobile-friendly open-world rendering.
 * Keeps only chunks within `viewRadius` chunks of the player visible.
 */
export const DEFAULT_CHUNK_SIZE = 72;

export function worldToChunk(x: number, z: number, chunkSize = DEFAULT_CHUNK_SIZE): { cx: number; cz: number } {
  return {
    cx: Math.floor(x / chunkSize),
    cz: Math.floor(z / chunkSize),
  };
}

export function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

export function getActiveChunkKeys(
  playerX: number,
  playerZ: number,
  radiusChunks = 2,
  chunkSize = DEFAULT_CHUNK_SIZE,
): Set<string> {
  const { cx, cz } = worldToChunk(playerX, playerZ, chunkSize);
  const set = new Set<string>();
  for (let dz = -radiusChunks; dz <= radiusChunks; dz++) {
    for (let dx = -radiusChunks; dx <= radiusChunks; dx++) {
      set.add(chunkKey(cx + dx, cz + dz));
    }
  }
  return set;
}

export interface StreamableChunk {
  key: string;
  cx: number;
  cz: number;
  visible: boolean;
  setVisible: (v: boolean) => void;
}

export function updateChunkVisibility(
  chunks: StreamableChunk[],
  playerX: number,
  playerZ: number,
  radiusChunks = 2,
  chunkSize = DEFAULT_CHUNK_SIZE,
): number {
  const active = getActiveChunkKeys(playerX, playerZ, radiusChunks, chunkSize);
  let visibleCount = 0;
  for (const ch of chunks) {
    const shouldShow = active.has(ch.key);
    if (ch.visible !== shouldShow) {
      ch.visible = shouldShow;
      ch.setVisible(shouldShow);
    }
    if (shouldShow) visibleCount++;
  }
  return visibleCount;
}
