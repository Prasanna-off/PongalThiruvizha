import * as THREE from 'three';
import {
  BRIDGE_CENTER,
  BRIDGE_DECK_TOP_Y,
  BRIDGE_HALF_LEN,
  BRIDGE_HALF_WID,
  STADIUM_CENTER,
  STADIUM_INNER_R,
  STADIUM_OUTER_R,
  TEMPLE_TERRACE,
} from './constants';
import type { BoxCollider, CircleCollider } from './types';

/** Deterministic pseudo-noise helper for repeatable mountain/terrain sculpting */
export function hash2D(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function smoothNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm(x: number, z: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * smoothNoise(x * freq, z * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * River centerline X as a function of Z.
 * Starts at northern mountain waterfall pool (-26, -74), winds past the
 * west flank of the stadium, passes straight north-south through the
 * stone bridge at (-16, 42), and flows south-east toward the horizon.
 */
const RIVER_POINTS: Array<[number, number]> = [
  [-24, -120],
  [-26, -86],
  [-28, -68],
  [-36, -46],
  [-42, -22],
  [-40, 2],
  [-32, 22],
  [-17, 36],
  [-16, 42],
  [-15, 48],
  [-4, 68],
  [12, 96],
  [24, 140],
  [30, 200],
];

export function getRiverCenterX(z: number): number {
  if (z <= RIVER_POINTS[0][1]) return RIVER_POINTS[0][0];
  const last = RIVER_POINTS[RIVER_POINTS.length - 1];
  if (z >= last[1]) return last[0];
  for (let i = 0; i < RIVER_POINTS.length - 1; i++) {
    const [x0, z0] = RIVER_POINTS[i];
    const [x1, z1] = RIVER_POINTS[i + 1];
    if (z >= z0 && z <= z1) {
      const t = (z - z0) / (z1 - z0);
      // Smooth Catmull-like ease between waypoints
      const s = t * t * (3 - 2 * t);
      return x0 + (x1 - x0) * s;
    }
  }
  return -16;
}

export function getRiverHalfWidth(z: number): number {
  // Slightly wider around the waterfall plunge pool (-70) and gentler downstream
  const poolBoost = Math.exp(-Math.pow((z + 70) / 14, 2)) * 5.2;
  const downstream = smoothstep(50, 140, z) * 3.5;
  const bridgePinch = Math.exp(-Math.pow((z - BRIDGE_CENTER.z) / 9, 2)) * 1.4;
  return 6.6 + poolBoost + downstream - bridgePinch;
}

export const WATER_LEVEL_Y = -1.15;

export function getRiverDistance(x: number, z: number): number {
  // Sample closest approach across local Z window to handle diagonal bends cleanly
  const cx = getRiverCenterX(z);
  const dx = x - cx;
  const slope = (getRiverCenterX(z + 2) - getRiverCenterX(z - 2)) * 0.25;
  return Math.abs(dx) / Math.sqrt(1 + slope * slope);
}

/** Main village road polyline (from farm fields across stone bridge to sacred plaza) */
export const MAIN_ROAD_CURVE = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(-56, 0, 38),
    new THREE.Vector3(-34, 0, 41.5),
    new THREE.Vector3(-24, 0, 42),
    new THREE.Vector3(-16, 0, 42),
    new THREE.Vector3(-6, 0, 42),
    new THREE.Vector3(6, 0, 39),
    new THREE.Vector3(18, 0, 30),
    new THREE.Vector3(27, 0, 16),
    new THREE.Vector3(33, 0, 0),
    new THREE.Vector3(38, 0, -14),
    new THREE.Vector3(46, 0, -24),
  ],
  false,
  'catmullrom',
  0.4,
);

/** Secondary dirt path branching east toward the cattle yard */
export const CATTLE_LANE_CURVE = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(22, 0, 24),
    new THREE.Vector3(34, 0, 32),
    new THREE.Vector3(46, 0, 37),
  ],
  false,
  'catmullrom',
  0.4,
);

/** Scenic north path looping behind the stadium */
export const NORTH_LOOP_CURVE = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(38, 0, -14),
    new THREE.Vector3(32, 0, -32),
    new THREE.Vector3(12, 0, -44),
    new THREE.Vector3(-10, 0, -46),
    new THREE.Vector3(-26, 0, -34),
  ],
  false,
  'catmullrom',
  0.4,
);

/** Base terrain height (WITHOUT bridge deck overlay) used for mesh vertex sculpting */
export function getTerrainHeight(x: number, z: number): number {
  let y = 0;

  // 1. Subtle organic undulation outside flat village core
  const distFromCenter = Math.hypot(x - 10, z - 2);
  const coreFlat = smoothstep(48, 92, distFromCenter);
  y += (fbm(x * 0.02 + 5.1, z * 0.02 - 2.3, 3) - 0.48) * 3.2 * coreFlat;

  // 2. Elevated northeast sacred complex terrace (Temple, Church, Mosque)
  const tx = smoothstep(TEMPLE_TERRACE.minX - 5, TEMPLE_TERRACE.minX + 1.5, x)
    * (1 - smoothstep(TEMPLE_TERRACE.maxX - 1.5, TEMPLE_TERRACE.maxX + 6, x));
  const tz = smoothstep(TEMPLE_TERRACE.minZ - 6, TEMPLE_TERRACE.minZ + 1.5, z)
    * (1 - smoothstep(TEMPLE_TERRACE.maxZ - 1.5, TEMPLE_TERRACE.maxZ + 5, z));
  const terraceBlend = tx * tz;
  y = THREE.MathUtils.lerp(y, TEMPLE_TERRACE.height, terraceBlend);

  // 3. Keep stadium disk level at y = 0
  const distStadium = Math.hypot(x - STADIUM_CENTER.x, z - STADIUM_CENTER.z);
  const stadiumFlat = 1 - smoothstep(STADIUM_OUTER_R + 2, STADIUM_OUTER_R + 10, distStadium);
  y = THREE.MathUtils.lerp(y, 0, stadiumFlat);

  // 4. Keep farm fields gently terraced & flat on west side
  if (x < -44 && z > -46 && z < 66) {
    const farmMask = smoothstep(-40, -52, x) * (1 - smoothstep(58, 72, z)) * smoothstep(-50, -34, z);
    y = THREE.MathUtils.lerp(y, -0.15, farmMask * 0.85);
  }

  // 5. Keep houses & cattle yard gently level
  const villageMask =
    smoothstep(18, 28, x) *
    (1 - smoothstep(82, 102, x)) *
    smoothstep(-28, -14, z) *
    (1 - smoothstep(58, 76, z));
  y = THREE.MathUtils.lerp(y, 0.05, villageMask * 0.85);

  // 6. Western Ghats mountains wrapping the north & distant horizon
  const northWeight = smoothstep(-66, -125, z);
  const nwCorner = smoothstep(-85, -165, x) * smoothstep(20, -100, z) * 0.7;
  const neCorner = smoothstep(105, 175, x) * smoothstep(10, -105, z) * 0.55;
  const rimDist = smoothstep(126, 200, Math.hypot(x, z));
  const mountainMask = Math.min(1.0, Math.max(northWeight, nwCorner, neCorner, rimDist * 0.45));

  if (mountainMask > 0.001) {
    const ridge1 = fbm(x * 0.015 + 1.7, z * 0.015 + 3.1, 4);
    const ridge2 = 1.0 - Math.abs(fbm(x * 0.028 - 2.2, z * 0.028 + 0.9, 3) * 2 - 1);
    const h = (ridge1 * 28 + ridge2 * 24 + 14) * Math.pow(mountainMask, 1.35);

    // Sculpt a dramatic rocky amphitheater ledge for the waterfall around (-26, -86)
    const wfDist = Math.hypot(x + 26, z + 90);
    const wfChannel = Math.exp(-Math.pow((x + 26) / 14, 2)) * smoothstep(-68, -86, z) * (1 - smoothstep(-94, -112, z));
    const cliffBoost = Math.exp(-Math.pow(wfDist / 26, 2)) * 18;
    y += h + cliffBoost - wfChannel * 9;
  }

  // 7. Carve river channel (stopped safely at z = -80 so waterfall cliff stays tall)
  if (z > -82) {
    const rDist = getRiverDistance(x, z);
    const rHalf = getRiverHalfWidth(z);
    if (rDist < rHalf + 5.5) {
      const bank = 1 - smoothstep(rHalf - 1.2, rHalf + 5.0, rDist);
      const carveDepth = z < -70 ? bank * smoothstep(-82, -70, z) : bank;
      const bedTarget = -3.1 + (fbm(x * 0.09, z * 0.09, 2) - 0.5) * 0.45;
      y = THREE.MathUtils.lerp(y, bedTarget, carveDepth);
    }
  }

  return y;
}

/** Smooth deck curve across the stone arched bridge */
export function getBridgeDeckY(localX: number): number {
  const norm = Math.min(1, Math.abs(localX) / BRIDGE_HALF_LEN);
  // Gentle arch peaking at BRIDGE_DECK_TOP_Y at center, landing smoothly at y = 0.05 on both banks
  return 0.05 + (BRIDGE_DECK_TOP_Y - 0.05) * (1 - norm * norm);
}

/** Walkable height including the Stone Arched Bridge deck and temple staircase */
export function getWalkableHeight(x: number, z: number): number {
  // Check Stone Arched Bridge deck at (-16, 42)
  const bx = x - BRIDGE_CENTER.x;
  const bz = z - BRIDGE_CENTER.z;
  if (Math.abs(bx) <= BRIDGE_HALF_LEN + 0.5 && Math.abs(bz) <= BRIDGE_HALF_WID - 0.25) {
    return getBridgeDeckY(bx);
  }

  // Check Temple Complex wide granite staircase
  const stDx = Math.abs(x - TEMPLE_TERRACE.stairCenterX);
  if (
    stDx <= TEMPLE_TERRACE.stairHalfWidth &&
    z <= TEMPLE_TERRACE.stairBottomZ &&
    z >= TEMPLE_TERRACE.maxZ - 2.0
  ) {
    const t = smoothstep(TEMPLE_TERRACE.stairBottomZ, TEMPLE_TERRACE.maxZ - 1.5, z);
    return t * TEMPLE_TERRACE.height;
  }

  return getTerrainHeight(x, z);
}

export function isInWater(x: number, z: number): boolean {
  // Safe on bridge deck
  if (
    Math.abs(x - BRIDGE_CENTER.x) <= BRIDGE_HALF_LEN + 0.4 &&
    Math.abs(z - BRIDGE_CENTER.z) <= BRIDGE_HALF_WID
  ) {
    return false;
  }
  if (z < -80) return false;
  const rDist = getRiverDistance(x, z);
  const rHalf = getRiverHalfWidth(z);
  return rDist < rHalf - 0.6;
}

/** Lightweight collision registry populated as buildings/trees/props are built */
export class CollisionWorld {
  public circles: CircleCollider[] = [];
  public boxes: BoxCollider[] = [];

  addCircle(x: number, z: number, radius: number, label?: string): void {
    this.circles.push({ x, z, radius, label });
  }

  addBox(cx: number, cz: number, hx: number, hz: number, rotY = 0, label?: string): void {
    this.boxes.push({ cx, cz, hx, hz, rotY, label });
  }

  /** Push player out of stadium wall ring, bridge parapets, river water, and static colliders */
  resolvePlayer(pos: THREE.Vector3, playerRadius = 0.55): void {
    // 1. World play boundary (soft hills)
    const dOrigin = Math.hypot(pos.x - 8, pos.z);
    if (dOrigin > 98) {
      const s = 98 / dOrigin;
      pos.x = 8 + (pos.x - 8) * s;
      pos.z = pos.z * s;
    }

    // Also block steep northern mountain wall behind waterfall
    if (pos.z < -68) {
      pos.z = -68;
    }

    // 2. Keep player from walking off bridge parapets or into deep water
    const onBridgeX = Math.abs(pos.x - BRIDGE_CENTER.x) <= BRIDGE_HALF_LEN;
    const onBridgeZone = onBridgeX && Math.abs(pos.z - BRIDGE_CENTER.z) <= BRIDGE_HALF_WID + 0.8;
    if (onBridgeZone) {
      const maxZ = BRIDGE_CENTER.z + BRIDGE_HALF_WID - playerRadius - 0.35;
      const minZ = BRIDGE_CENTER.z - BRIDGE_HALF_WID + playerRadius + 0.35;
      if (pos.z > maxZ) pos.z = maxZ;
      if (pos.z < minZ) pos.z = minZ;
    } else if (pos.z > -80) {
      const cx = getRiverCenterX(pos.z);
      const rHalf = getRiverHalfWidth(pos.z) - 0.35;
      const dx = pos.x - cx;
      const slope = (getRiverCenterX(pos.z + 2) - getRiverCenterX(pos.z - 2)) * 0.25;
      const perpFactor = Math.sqrt(1 + slope * slope);
      const rDist = Math.abs(dx) / perpFactor;
      if (rDist < rHalf + playerRadius) {
        const push = (rHalf + playerRadius - rDist) * perpFactor;
        pos.x += (dx >= 0 ? 1 : -1) * push;
      }
    }

    // 3. Stadium circular wall ring with wide open SE Gopuram Gate (and opposite rear arch)
    //    so both the Hero and Kangayam cattle can freely enter and exit the stadium arena
    const sdx = pos.x - STADIUM_CENTER.x;
    const sdz = pos.z - STADIUM_CENTER.z;
    const sd = Math.hypot(sdx, sdz);
    const gateAng = Math.atan2(26 - STADIUM_CENTER.z, 22 - STADIUM_CENTER.x);
    const backGateAng = gateAng + Math.PI;
    const playerAng = Math.atan2(sdz, sdx);

    let angDiff = Math.abs(playerAng - gateAng);
    if (angDiff > Math.PI) angDiff = Math.PI * 2 - angDiff;

    let backDiff = Math.abs(playerAng - backGateAng);
    while (backDiff > Math.PI) backDiff = Math.abs(backDiff - Math.PI * 2);

    const inGateOpening = angDiff < 0.34 || backDiff < 0.28;
    if (!inGateOpening && sd > STADIUM_INNER_R - playerRadius && sd < STADIUM_OUTER_R + playerRadius) {
      const midR = (STADIUM_INNER_R + STADIUM_OUTER_R) * 0.5;
      if (sd < midR) {
        const target = STADIUM_INNER_R - playerRadius;
        pos.x = STADIUM_CENTER.x + (sdx / sd) * target;
        pos.z = STADIUM_CENTER.z + (sdz / sd) * target;
      } else {
        const target = STADIUM_OUTER_R + playerRadius;
        pos.x = STADIUM_CENTER.x + (sdx / sd) * target;
        pos.z = STADIUM_CENTER.z + (sdz / sd) * target;
      }
    }

    // 4. Circle colliders (trees, pillars, pots, animals, etc.)
    for (let i = 0; i < this.circles.length; i++) {
      const c = this.circles[i];
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const minD = c.radius + playerRadius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const push = minD - d;
        pos.x += (dx / d) * push;
        pos.z += (dz / d) * push;
      }
    }

    // 5. Oriented Box colliders (houses, stalls, temple/church/mosque walls, shed)
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      const rot = b.rotY ?? 0;
      const cos = Math.cos(-rot);
      const sin = Math.sin(-rot);
      const rx = pos.x - b.cx;
      const rz = pos.z - b.cz;
      const lx = rx * cos - rz * sin;
      const lz = rx * sin + rz * cos;

      const ex = b.hx + playerRadius;
      const ez = b.hz + playerRadius;
      if (Math.abs(lx) < ex && Math.abs(lz) < ez) {
        const penX = ex - Math.abs(lx);
        const penZ = ez - Math.abs(lz);
        let nx = lx;
        let nz = lz;
        if (penX < penZ) {
          nx = lx >= 0 ? ex : -ex;
        } else {
          nz = lz >= 0 ? ez : -ez;
        }
        const cosB = Math.cos(rot);
        const sinB = Math.sin(rot);
        pos.x = b.cx + (nx * cosB - nz * sinB);
        pos.z = b.cz + (nx * sinB + nz * cosB);
      }
    }
  }
}
