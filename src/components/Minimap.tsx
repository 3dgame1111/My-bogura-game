import { useEffect, useRef } from 'react';
import { LANDMARKS, ROAD_SEGMENTS, SATMATHA_RADIUS, WORLD_HALF } from '../game/config';
import { riverCenterXAt } from '../game/worldMath';
import type { ActiveMission } from '../game/types';

interface MinimapProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  mission: ActiveMission | null;
  compact?: boolean;
}

const SIZE = 152;

export function Minimap({ playerX, playerZ, playerYaw, mission, compact = false }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scale = (SIZE / 2) / (WORLD_HALF * 0.9);
    const toX = (wx: number) => SIZE / 2 + wx * scale;
    const toY = (wz: number) => SIZE / 2 + wz * scale;

    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.save();

    // Circular clip
    ctx.beginPath();
    ctx.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 2, 0, Math.PI * 2);
    ctx.clip();

    // Base lush Bogura map green
    ctx.fillStyle = '#253828';
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Karatoya River ribbon
    ctx.strokeStyle = '#3388a6';
    ctx.lineWidth = 8.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let z = -WORLD_HALF; z <= WORLD_HALF; z += 16) {
      const rx = riverCenterXAt(z);
      if (z === -WORLD_HALF) ctx.moveTo(toX(rx), toY(z));
      else ctx.lineTo(toX(rx), toY(z));
    }
    ctx.stroke();

    // Bogura road network
    ctx.strokeStyle = '#b9b4a4';
    ctx.lineCap = 'round';
    for (const seg of ROAD_SEGMENTS) {
      ctx.lineWidth = Math.max(2, seg.width * scale * 0.9);
      ctx.beginPath();
      ctx.moveTo(toX(seg.x1), toY(seg.z1));
      ctx.lineTo(toX(seg.x2), toY(seg.z2));
      ctx.stroke();
    }

    // Satmatha roundabout
    ctx.fillStyle = '#e6a93c';
    ctx.beginPath();
    ctx.arc(toX(0), toY(0), Math.max(4, SATMATHA_RADIUS * scale * 0.55), 0, Math.PI * 2);
    ctx.fill();

    // Landmark dots
    for (const lm of LANDMARKS) {
      if (lm.id === 'satmatha') continue;
      ctx.fillStyle = lm.color;
      ctx.beginPath();
      ctx.arc(toX(lm.x), toY(lm.z), 3.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mission beacon target
    if (mission) {
      const mx = toX(mission.targetX);
      const my = toY(mission.targetZ);
      ctx.strokeStyle = '#f7c948';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(mx, my, 7.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#f7c948';
      ctx.beginPath();
      ctx.arc(mx, my, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player heading triangle
    const px = toX(playerX);
    const py = toY(playerZ);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-playerYaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0c1410';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(5, 5.5);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    // Crisp outer brass border
    ctx.strokeStyle = 'rgba(230, 169, 60, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 2, 0, Math.PI * 2);
    ctx.stroke();
  }, [playerX, playerZ, playerYaw, mission]);

  return (
    <div className="relative flex flex-col items-center">
      <canvas
        ref={canvasRef}
        width={SIZE}
        height={SIZE}
        className={`block rounded-full shadow-lg ${compact ? 'h-24 w-24' : 'h-[124px] w-[124px] sm:h-[152px] sm:w-[152px]'}`}
        aria-label="বগুড়া মিনিম্যাপ"
      />
      {!compact && (
        <span className="mt-1 text-[11px] font-semibold tracking-wide text-[#f2e8cf] hud-text-shadow">
          উত্তর ↑
        </span>
      )}
    </div>
  );
}
