import { useEffect, useRef } from 'react';
import { LANDMARKS, STADIUM_CENTER, STADIUM_OUTER_R, TEMPLE_TERRACE } from '../game/constants';
import { MAIN_ROAD_CURVE, getRiverCenterX, getRiverHalfWidth } from '../game/terrain';
import type { LandmarkId, MinimapNpc } from '../game/types';

interface MinimapProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  npcs: MinimapNpc[];
  activeLandmark: LandmarkId | 'player';
  onSelectLandmark: (id: LandmarkId) => void;
}

const WORLD_SPAN = 200; // maps [-100..100] -> canvas
const SIZE = 166;

function worldToMap(x: number, z: number): [number, number] {
  const cx = SIZE / 2;
  const cy = SIZE / 2;
  const scale = SIZE / WORLD_SPAN;
  return [cx + (x - 4) * scale, cy + (z + 4) * scale];
}

export function Minimap({
  playerX,
  playerZ,
  playerYaw,
  npcs,
  activeLandmark,
  onSelectLandmark,
}: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, SIZE, SIZE);

    // Rich village meadow base
    ctx.fillStyle = '#3f5c2d';
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Northern mountain range tint
    const mGrad = ctx.createLinearGradient(0, 0, 0, 52);
    mGrad.addColorStop(0, '#2a452d');
    mGrad.addColorStop(1, 'rgba(42,69,45,0)');
    ctx.fillStyle = mGrad;
    ctx.fillRect(0, 0, SIZE, 52);

    // Farm fields patch (west)
    ctx.fillStyle = '#6c9134';
    ctx.fillRect(8, 52, 42, 82);

    // Cattle yard patch (southeast)
    const [cyX, cyZ] = worldToMap(48, 36);
    ctx.fillStyle = '#9c7d48';
    ctx.fillRect(cyX, cyZ, 28, 20);

    // Elevated sacred complex terrace (northeast)
    const [tX, tZ] = worldToMap(TEMPLE_TERRACE.minX, TEMPLE_TERRACE.minZ);
    const [tX2, tZ2] = worldToMap(TEMPLE_TERRACE.maxX, TEMPLE_TERRACE.maxZ);
    ctx.fillStyle = '#c8b491';
    ctx.fillRect(tX, tZ, tX2 - tX, tZ2 - tZ);

    // Winding river
    ctx.strokeStyle = '#2d93b5';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(4, getRiverHalfWidth(0) * 1.15);
    ctx.beginPath();
    for (let z = -82; z <= 104; z += 6) {
      const [rx, ry] = worldToMap(getRiverCenterX(z), z);
      if (z === -82) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.stroke();

    // Main traditional avenue road
    ctx.strokeStyle = '#e0bf87';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    for (let i = 0; i <= 32; i++) {
      const pt = MAIN_ROAD_CURVE.getPointAt(i / 32);
      const [rx, ry] = worldToMap(pt.x, pt.z);
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.stroke();

    // Stadium ring (A)
    const [sx, sy] = worldToMap(STADIUM_CENTER.x, STADIUM_CENTER.z);
    const sR = STADIUM_OUTER_R * (SIZE / WORLD_SPAN);
    ctx.fillStyle = '#cf9257';
    ctx.beginPath();
    ctx.arc(sx, sy, sR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c9382a';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // NPC dots
    for (const n of npcs) {
      const [nx, ny] = worldToMap(n.x, n.z);
      ctx.fillStyle = '#fff5d6';
      ctx.beginPath();
      ctx.arc(nx, ny, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Landmark letters A–H
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const lm of LANDMARKS) {
      const [lx, ly] = worldToMap(lm.mapPos[0], lm.mapPos[1]);
      const active = activeLandmark === lm.id;
      ctx.fillStyle = active ? '#f0b429' : 'rgba(26,18,12,0.85)';
      ctx.beginPath();
      ctx.arc(lx, ly, active ? 7.5 : 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = active ? '#fff8e2' : lm.accent;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = active ? '#1a120c' : '#faf0d7';
      ctx.fillText(lm.id, lx, ly + 0.5);
    }

    // Player directional chevron
    const [px, py] = worldToMap(playerX, playerZ);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-playerYaw);
    ctx.fillStyle = '#ffd54f';
    ctx.strokeStyle = '#1c1208';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(-4.5, -4.5);
    ctx.lineTo(0, -2.2);
    ctx.lineTo(4.5, -4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [playerX, playerZ, playerYaw, npcs, activeLandmark]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    let bestId: LandmarkId | null = null;
    let bestD = 16;
    for (const lm of LANDMARKS) {
      const [lx, ly] = worldToMap(lm.mapPos[0], lm.mapPos[1]);
      const d = Math.hypot(mx - lx, my - ly);
      if (d < bestD) {
        bestD = d;
        bestId = lm.id;
      }
    }
    if (bestId) onSelectLandmark(bestId);
  };

  return (
    <div className="pointer-events-auto flex flex-col overflow-hidden rounded-lg border border-[#c99e52]/60 bg-[#1e1711]/90 shadow-[0_6px_22px_rgba(10,7,4,0.65)]">
      <div className="flex items-center justify-between border-b border-[#c99e52]/30 px-2.5 py-1 text-[10px] font-semibold tracking-wider text-[#f3dfb1] uppercase">
        <span>Village Map</span>
        <span className="text-[#c99e52]">N ↑</span>
      </div>
      <canvas
        ref={canvasRef}
        width={SIZE}
        height={SIZE}
        onClick={handleClick}
        className="block cursor-pointer"
        title="Click any landmark marker A–H to travel"
      />
    </div>
  );
}
