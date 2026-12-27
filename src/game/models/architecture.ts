import * as THREE from 'three';
import {
  BRIDGE_CENTER,
  BRIDGE_HALF_LEN,
  BRIDGE_HALF_WID,
  STADIUM_CENTER,
  STADIUM_GATE_ANGLE,
  STADIUM_INNER_R,
  STADIUM_OUTER_R,
  TEMPLE_TERRACE,
} from '../constants';
import {
  CATTLE_LANE_CURVE,
  CollisionWorld,
  MAIN_ROAD_CURVE,
  NORTH_LOOP_CURVE,
  getBridgeDeckY,
  getTerrainHeight,
} from '../terrain';
import type { VillageTextures } from '../textures';

export interface AnimatedArchitectureRefs {
  flags: Array<{ mesh: THREE.Mesh; phase: number; baseRotY: number }>;
  lanternMaterials: THREE.MeshStandardMaterial[];
  lanternLights: THREE.PointLight[];
  steamParticles: Array<{ mesh: THREE.Mesh; phase: number; origin: THREE.Vector3 }>;
  churchBell?: THREE.Group;
}

/** Utility: shadow defaults for solid architectural meshes */
function enableShadow(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

/** Build the curving packed-earth main avenue, side lane, and north scenic path */
export function buildVillageRoads(tex: VillageTextures): THREE.Group {
  const group = new THREE.Group();

  const buildRibbon = (
    curve: THREE.CatmullRomCurve3,
    halfWidth: number,
    segments: number,
    colorHex: number,
    yOffset: number,
  ) => {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tangent, up).normalize();

      // Skip ribbon vertices directly on top of the arched bridge deck so the stone deck shows cleanly
      const lx = p.x - BRIDGE_CENTER.x;
      const lz = p.z - BRIDGE_CENTER.z;
      const onBridge = Math.abs(lx) < BRIDGE_HALF_LEN - 0.8 && Math.abs(lz) < BRIDGE_HALF_WID + 1.5;

      const pL = p.clone().addScaledVector(right, -halfWidth);
      const pR = p.clone().addScaledVector(right, halfWidth);
      const yL = onBridge ? -0.4 : getTerrainHeight(pL.x, pL.z) + yOffset;
      const yR = onBridge ? -0.4 : getTerrainHeight(pR.x, pR.z) + yOffset;

      positions.push(pL.x, yL, pL.z, pR.x, yR, pR.z);
      uvs.push(0, t * 12, 1, t * 12);

      if (i < segments) {
        const idx = i * 2;
        indices.push(idx, idx + 1, idx + 2, idx + 1, idx + 3, idx + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      map: tex.earthGround,
      color: colorHex,
      roughness: 0.94,
      metalness: 0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  };

  group.add(buildRibbon(MAIN_ROAD_CURVE, 4.9, 96, 0xe8c996, 0.08));
  group.add(buildRibbon(CATTLE_LANE_CURVE, 2.8, 28, 0xd8b580, 0.07));
  group.add(buildRibbon(NORTH_LOOP_CURVE, 2.6, 48, 0xd2b17f, 0.07));

  // Connector apron between Stadium SE Gopuram gate and Main Road
  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 13),
    new THREE.MeshStandardMaterial({
      map: tex.earthGround,
      color: 0xe6c38d,
      roughness: 0.92,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  apron.rotation.x = -Math.PI / 2;
  apron.rotation.z = -STADIUM_GATE_ANGLE + Math.PI / 2;
  apron.position.set(18.5, 0.09, 20.5);
  apron.receiveShadow = true;
  group.add(apron);

  // Sacred Harmony Forecourt Plaza at foot of the temple stairs
  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 13),
    new THREE.MeshStandardMaterial({
      map: tex.sandArena,
      color: 0xebd0a2,
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(62, 0.14, -24.5);
  plaza.receiveShadow = true;
  group.add(plaza);

  // Authentic Kolam rice-flour patterns painted along the main street & verandas
  const kolamPlacements: Array<[number, number, number, number, number]> = [
    [4, 40.2, 4.4, 0, 0.12],
    [16, 31.2, 4.8, 1, 0.12],
    [25, 19.5, 4.6, 2, 0.12],
    [31, 6.5, 4.2, 0, 0.12],
    [36, -9.5, 4.5, 1, 0.12],
    [48, -21.0, 5.2, 0, 0.17],
    [43, 12.2, 3.0, 2, 0.13],
    [54, 15.8, 3.2, 1, 0.13],
    [48, -42, 4.4, 0, TEMPLE_TERRACE.height + 0.06],
  ];

  kolamPlacements.forEach(([x, z, size, variant, y]) => {
    const kMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({
        map: tex.kolamPatterns[variant % tex.kolamPatterns.length],
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      }),
    );
    kMesh.rotation.x = -Math.PI / 2;
    kMesh.position.set(x, y, z);
    group.add(kMesh);
  });

  return group;
}

/** A: Grand Circular Tamil Festival Stadium with red-white striped walls, Gopuram Gate & flags */
export function buildStadium(
  tex: VillageTextures,
  anim: AnimatedArchitectureRefs,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'stadium_root';
  group.position.set(STADIUM_CENTER.x, 0, STADIUM_CENTER.z);

  const wallMat = new THREE.MeshStandardMaterial({
    map: tex.stadiumStripes,
    roughness: 0.78,
    metalness: 0.02,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    map: tex.plasterCream,
    roughness: 0.8,
  });
  const redTrimMat = new THREE.MeshStandardMaterial({
    color: 0xb73124,
    roughness: 0.72,
  });
  const stoneSeatMat = new THREE.MeshStandardMaterial({
    map: tex.graniteStone,
    color: 0xc2b29c,
    roughness: 0.88,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe3b13d,
    metalness: 0.82,
    roughness: 0.24,
  });

  // Sandy arena floor slightly elevated with chalk festival game markings
  const arenaFloor = new THREE.Mesh(
    new THREE.CircleGeometry(STADIUM_INNER_R + 0.6, 56),
    new THREE.MeshStandardMaterial({
      map: tex.sandArena,
      color: 0xdca56c,
      roughness: 0.94,
    }),
  );
  arenaFloor.rotation.x = -Math.PI / 2;
  arenaFloor.position.y = 0.06;
  arenaFloor.receiveShadow = true;
  group.add(arenaFloor);

  // Chalk game rings (Uriyadi / Tug of War markings)
  const chalkMat = new THREE.MeshBasicMaterial({
    color: 0xfff8e6,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const innerRing = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.5, 48), chalkMat);
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.09;
  group.add(innerRing);

  const outerRing = new THREE.Mesh(new THREE.RingGeometry(12.2, 12.5, 56), chalkMat);
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.09;
  group.add(outerRing);

  const centerLine = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 24.4), chalkMat);
  centerLine.rotation.x = -Math.PI / 2;
  centerLine.position.y = 0.09;
  group.add(centerLine);

  // Curved outer stadium wall leaving clean gap at STADIUM_GATE_ANGLE
  const gateGap = 0.34;
  const arcLen = Math.PI * 2 - gateGap;
  const startAngle = STADIUM_GATE_ANGLE + gateGap * 0.5;

  // Outer striped drum wall
  const outerWallGeo = new THREE.CylinderGeometry(
    STADIUM_OUTER_R,
    STADIUM_OUTER_R + 0.35,
    6.4,
    56,
    1,
    true,
    -startAngle + Math.PI / 2,
    arcLen,
  );
  // Compute arc with explicit segmented wall blocks for solid thickness & crisp tops!
  const segCount = 44;
  const stepAngle = arcLen / segCount;

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x6b472a, roughness: 0.85 });
  const flagColors = [0xd92b2b, 0xf2b705, 0xe86c1c, 0x2662b8, 0x288547];
  const flagMats = flagColors.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, side: THREE.DoubleSide }),
  );
  const flagGeo = new THREE.PlaneGeometry(2.1, 1.15, 4, 1);
  flagGeo.translate(1.05, 0, 0);

  for (let i = 0; i < segCount; i++) {
    const a = startAngle + (i + 0.5) * stepAngle;
    const segGroup = new THREE.Group();
    const midR = STADIUM_OUTER_R - 0.6;
    segGroup.position.set(Math.cos(a) * midR, 0, Math.sin(a) * midR);
    segGroup.rotation.y = -a + Math.PI / 2;

    const segWidth = stepAngle * STADIUM_OUTER_R + 0.45;
    // Outer red-white striped masonry block
    const block = new THREE.Mesh(new THREE.BoxGeometry(segWidth, 5.8, 1.45), wallMat);
    block.position.y = 2.9;
    segGroup.add(block);

    // Cream parapet coping cap
    const cap = new THREE.Mesh(new THREE.BoxGeometry(segWidth + 0.12, 0.5, 1.75), creamMat);
    cap.position.y = 6.0;
    segGroup.add(cap);

    // Terraced seating tiers stepping down inside toward the arena
    for (let t = 0; t < 4; t++) {
      const seatH = 1.1 + t * 0.95;
      const seatW = stepAngle * (STADIUM_INNER_R + 1.5 + t * 1.45) + 0.4;
      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(seatW, seatH, 1.55),
        t % 2 === 0 ? stoneSeatMat : creamMat,
      );
      seat.position.set(0, seatH * 0.5, -1.6 - (3 - t) * 1.42);
      segGroup.add(seat);
    }

    // Accent arch pilaster + fluttering festival flag on every other segment
    if (i % 2 === 0) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.65, 6.5, 0.45), redTrimMat);
      pilaster.position.set(0, 3.25, 0.78);
      segGroup.add(pilaster);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.2, 6), poleMat);
      pole.position.set(0, 8.2, 0);
      segGroup.add(pole);

      const flag = new THREE.Mesh(flagGeo, flagMats[(i / 2) % flagMats.length]);
      flag.position.set(0, 9.75, 0);
      flag.rotation.y = Math.PI * 0.15;
      segGroup.add(flag);
      anim.flags.push({ mesh: flag, phase: i * 0.65, baseRotY: Math.PI * 0.15 });
    }

    group.add(segGroup);
  }
  outerWallGeo.dispose();

  // Ornate SE Gopuram Entrance Gateway facing the main street
  const gate = new THREE.Group();
  const gateR = STADIUM_OUTER_R - 0.6;
  gate.position.set(Math.cos(STADIUM_GATE_ANGLE) * gateR, 0, Math.sin(STADIUM_GATE_ANGLE) * gateR);
  gate.rotation.y = -STADIUM_GATE_ANGLE + Math.PI / 2;

  const gopuramMat = new THREE.MeshStandardMaterial({
    map: tex.gopuramTier,
    roughness: 0.72,
  });

  // Twin carved piers leaving a generous 6.8m clear walkway
  [-4.4, 4.4].forEach((px) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 4.0), stoneSeatMat);
    base.position.set(px, 0.5, 0);
    gate.add(base);

    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.2, 5.8, 3.4), wallMat);
    pier.position.set(px, 3.9, 0);
    gate.add(pier);

    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.2, 3.6), creamMat);
    pilaster.position.set(px + (px > 0 ? -0.95 : 0.95), 4.0, 0);
    gate.add(pilaster);
  });

  // Overhead lintel + 2 diminishing festive gopuram tiers
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(11.8, 1.6, 4.1), creamMat);
  lintel.position.y = 7.4;
  gate.add(lintel);

  const tier1 = new THREE.Mesh(new THREE.BoxGeometry(9.6, 2.3, 3.1), gopuramMat);
  tier1.position.y = 9.3;
  gate.add(tier1);

  const tier1Cap = new THREE.Mesh(new THREE.BoxGeometry(10.1, 0.45, 3.5), redTrimMat);
  tier1Cap.position.y = 10.6;
  gate.add(tier1Cap);

  const tier2 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.9, 2.3), gopuramMat);
  tier2.position.y = 11.7;
  gate.add(tier2);

  // Curved barrel-vault roof crown (sala)
  const crown = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.35, 6.4, 12, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xb9382a, roughness: 0.65 }),
  );
  crown.rotation.z = Math.PI / 2;
  crown.rotation.y = Math.PI / 2;
  crown.position.y = 12.7;
  gate.add(crown);

  // Golden kalasam finials along the crown
  for (let k = -2; k <= 2; k++) {
    const kalasam = new THREE.Mesh(new THREE.LatheGeometry([
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.24, 0.2),
      new THREE.Vector2(0.18, 0.48),
      new THREE.Vector2(0.28, 0.72),
      new THREE.Vector2(0.08, 1.05),
      new THREE.Vector2(0.01, 1.3),
    ], 10), goldMat);
    kalasam.position.set(k * 1.25, 13.7, 0);
    gate.add(kalasam);
  }

  // Hanging marigold/mango garland draped beneath the gate arch
  const garlandMat = new THREE.MeshStandardMaterial({ color: 0xf49d1a, roughness: 0.85 });
  const garlandCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-3.3, 6.3, 1.8),
    new THREE.Vector3(-1.6, 5.4, 1.8),
    new THREE.Vector3(0, 5.75, 1.8),
    new THREE.Vector3(1.6, 5.4, 1.8),
    new THREE.Vector3(3.3, 6.3, 1.8),
  ]);
  const garland = new THREE.Mesh(new THREE.TubeGeometry(garlandCurve, 18, 0.16, 6, false), garlandMat);
  gate.add(garland);

  // Warm twin gate brass lanterns
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffd27a,
    emissive: 0xffa030,
    emissiveIntensity: 0.25,
    roughness: 0.3,
  });
  anim.lanternMaterials.push(lanternMat);
  [-3.8, 3.8].forEach((lx) => {
    const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), lanternMat);
    lamp.position.set(lx, 5.2, 2.0);
    gate.add(lamp);
  });

  group.add(gate);
  enableShadow(group, true, true);
  return group;
}

/** C: Carved Granite Arched Bridge spanning the river at (-16, 42) */
export function buildStoneBridge(tex: VillageTextures): THREE.Group {
  const group = new THREE.Group();
  group.name = 'bridge_root';
  group.position.set(BRIDGE_CENTER.x, 0, BRIDGE_CENTER.z);
  const visual = new THREE.Group();
  visual.name = 'bridge_visual';
  group.add(visual);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: tex.graniteStone,
    color: 0xc2b9ab,
    roughness: 0.86,
  });
  const copingMat = new THREE.MeshStandardMaterial({
    map: tex.graniteStone,
    color: 0xd8d0c2,
    roughness: 0.78,
  });
  const darkArchMat = new THREE.MeshStandardMaterial({
    color: 0x5c5750,
    roughness: 0.92,
  });

  // Curved masonry deck slabs & piers
  const segments = 16;
  const segLen = (BRIDGE_HALF_LEN * 2) / segments;
  for (let i = 0; i < segments; i++) {
    const lx = -BRIDGE_HALF_LEN + (i + 0.5) * segLen;
    const deckY = getBridgeDeckY(lx);
    const nextY = getBridgeDeckY(lx + segLen * 0.5);
    const prevY = getBridgeDeckY(lx - segLen * 0.5);
    const slopeAngle = Math.atan2(nextY - prevY, segLen);

    // Road deck slab
    const slab = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.18, 0.55, BRIDGE_HALF_WID * 2), stoneMat);
    slab.position.set(lx, deckY - 0.275, 0);
    slab.rotation.z = slopeAngle;
    visual.add(slab);

    // Spandrel wall dropping down over piers (leaving arched center opening over water)
    const archClearance = Math.abs(lx) < 6.4 ? Math.sqrt(Math.max(0, 6.4 * 6.4 - lx * lx)) * 0.34 - 1.2 : -3.4;
    const dropBottom = Math.max(-3.6, archClearance);
    const spandrelH = deckY - 0.3 - dropBottom;
    if (spandrelH > 0.2) {
      [-BRIDGE_HALF_WID + 0.35, BRIDGE_HALF_WID - 0.35].forEach((sz) => {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.15, spandrelH, 0.7), stoneMat);
        sp.position.set(lx, dropBottom + spandrelH * 0.5, sz);
        visual.add(sp);
      });
    }

    // Low side parapet railings
    [-BRIDGE_HALF_WID + 0.3, BRIDGE_HALF_WID - 0.3].forEach((pz) => {
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.1, 0.95, 0.58), copingMat);
      parapet.position.set(lx, deckY + 0.48, pz);
      parapet.rotation.z = slopeAngle;
      visual.add(parapet);
    });
  }

  // Sculpted underside dark stone arch barrel
  const archGeo = new THREE.CylinderGeometry(6.2, 6.2, BRIDGE_HALF_WID * 2 - 0.4, 24, 1, true, 0, Math.PI);
  const archMesh = new THREE.Mesh(archGeo, darkArchMat);
  archMesh.rotation.z = Math.PI / 2;
  archMesh.rotation.y = Math.PI / 2;
  archMesh.scale.set(1, 0.34, 1);
  archMesh.position.y = -1.25;
  visual.add(archMesh);

  // Corner pillar posts with lotus caps
  [-BRIDGE_HALF_LEN + 0.4, 0, BRIDGE_HALF_LEN - 0.4].forEach((px) => {
    const py = getBridgeDeckY(px);
    [-BRIDGE_HALF_WID + 0.3, BRIDGE_HALF_WID - 0.3].forEach((pz) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.55, 0.9), copingMat);
      post.position.set(px, py + 0.75, pz);
      visual.add(post);

      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), stoneMat);
      finial.position.set(px, py + 1.65, pz);
      finial.scale.set(1, 0.85, 1);
      visual.add(finial);
    });
  });

  enableShadow(group, true, true);
  return group;
}

/** Iconic Pongal Festival Archway & Overflowing Clay Pongal Pot near the bridge entrance */
export function buildPongalArchway(
  tex: VillageTextures,
  anim: AnimatedArchitectureRefs,
  colliders: CollisionWorld,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(-2.2, 0, 42);
  group.rotation.y = Math.PI / 2; // span east-west road

  const bambooMat = new THREE.MeshStandardMaterial({ color: 0xb99446, roughness: 0.82 });
  const caneMat = new THREE.MeshStandardMaterial({ color: 0x5c8f38, roughness: 0.7 });
  const marigoldMat = new THREE.MeshStandardMaterial({ color: 0xf49d1a, roughness: 0.86 });
  const redClothMat = new THREE.MeshStandardMaterial({ color: 0xc22f24, roughness: 0.78 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f7531, roughness: 0.65, side: THREE.DoubleSide });

  [-5.1, 5.1].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 5.6, 10), bambooMat);
    pillar.position.set(px, 2.8, 0);
    group.add(pillar);

    // Tied cluster of tall sugarcane stalks flanking each pillar
    for (let s = 0; s < 3; s++) {
      const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.9 + s * 0.4, 7), caneMat);
      cane.position.set(px + (px > 0 ? 0.35 : -0.35) + (s - 1) * 0.18, 2.4 + s * 0.2, (s - 1) * 0.16);
      cane.rotation.z = (px > 0 ? -0.06 : 0.06);
      group.add(cane);

      // Fanning sugarcane top leaves
      for (let l = 0; l < 4; l++) {
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.35, 4), leafMat);
        leaf.scale.set(0.35, 1, 1);
        leaf.position.set(cane.position.x, 5.0 + s * 0.35, cane.position.z);
        leaf.rotation.z = (l % 2 === 0 ? 1 : -1) * (0.45 + l * 0.14);
        leaf.rotation.y = l * 1.1;
        group.add(leaf);
      }
    }

    // Marigold wrapped band on pillar
    for (let b = 0; b < 3; b++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.12, 8, 14), b % 2 === 0 ? marigoldMat : redClothMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(px, 1.3 + b * 1.4, 0);
      group.add(ring);
    }
  });

  // Curved top festival arch
  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-5.1, 5.4, 0),
    new THREE.Vector3(-2.8, 7.1, 0),
    new THREE.Vector3(0, 7.6, 0),
    new THREE.Vector3(2.8, 7.1, 0),
    new THREE.Vector3(5.1, 5.4, 0),
  ]);
  const archFrame = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 24, 0.34, 8, false), redClothMat);
  group.add(archFrame);

  const garland = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 24, 0.22, 8, false), marigoldMat);
  garland.position.set(0, -0.35, 0.12);
  group.add(garland);

  // Decorative brass-trimmed pot centerpiece beside archway (on south roadside)
  const potGroup = new THREE.Group();
  potGroup.position.set(6.8, 0, -2.2);

  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.35, 0.55, 16),
    new THREE.MeshStandardMaterial({ map: tex.graniteStone, roughness: 0.85 }),
  );
  plinth.position.y = 0.275;
  potGroup.add(plinth);

  const potProfile = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.45, 0.05),
    new THREE.Vector2(0.88, 0.55),
    new THREE.Vector2(0.82, 1.05),
    new THREE.Vector2(0.48, 1.32),
    new THREE.Vector2(0.66, 1.56),
    new THREE.Vector2(0.58, 1.62),
  ];
  const potMat = new THREE.MeshStandardMaterial({ color: 0xba5328, roughness: 0.58 });
  const pot = new THREE.Mesh(new THREE.LatheGeometry(potProfile, 24), potMat);
  pot.position.y = 0.55;
  potGroup.add(pot);

  // Festive yellow painted band around pot belly
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(0.86, 0.07, 8, 22),
    new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.45 }),
  );
  band.rotation.x = Math.PI / 2;
  band.position.y = 1.35;
  potGroup.add(band);

  // Overflowing creamy Pongal rice foam
  const foamMat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.85 });
  const foamTop = new THREE.Mesh(new THREE.SphereGeometry(0.56, 14, 10), foamMat);
  foamTop.position.y = 2.15;
  foamTop.scale.set(1.05, 0.55, 1.05);
  potGroup.add(foamTop);

  for (let i = 0; i < 6; i++) {
    const drip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), foamMat);
    const a = (i / 6) * Math.PI * 2;
    drip.position.set(Math.cos(a) * 0.62, 1.98 - (i % 2) * 0.14, Math.sin(a) * 0.62);
    drip.scale.set(0.8, 1.5, 0.8);
    potGroup.add(drip);
  }

  // Rising gentle steam wisps above Pongal pot
  const steamGeo = new THREE.SphereGeometry(0.28, 8, 8);
  const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false });
  for (let s = 0; s < 5; s++) {
    const puff = new THREE.Mesh(steamGeo, steamMat.clone());
    puff.position.set(potGroup.position.x, 2.5 + s * 0.45, potGroup.position.z);
    group.add(puff);
    anim.steamParticles.push({
      mesh: puff,
      phase: s * 0.2,
      origin: new THREE.Vector3(potGroup.position.x, 2.5, potGroup.position.z),
    });
  }

  group.add(potGroup);

  // World-space pillar colliders (accounting for Math.PI/2 rotation)
  colliders.addCircle(-2.2, 42 - 5.1, 0.7, 'arch_pillar_n');
  colliders.addCircle(-2.2, 42 + 5.1, 0.7, 'arch_pillar_s');
  colliders.addCircle(-2.2 - 2.2, 42 - 6.8, 1.4, 'pongal_pot');

  enableShadow(group, true, true);
  return group;
}

/** E: Elevated Sacred Harmony Complex — Dravidian Hindu Temple, Church & Mosque */
export function buildSacredComplex(
  tex: VillageTextures,
  anim: AnimatedArchitectureRefs,
  colliders: CollisionWorld,
): THREE.Group {
  const group = new THREE.Group();
  const baseY = TEMPLE_TERRACE.height;

  const graniteMat = new THREE.MeshStandardMaterial({ map: tex.graniteStone, roughness: 0.86 });
  const creamMat = new THREE.MeshStandardMaterial({ map: tex.plasterCream, roughness: 0.78 });
  const stripeMat = new THREE.MeshStandardMaterial({ map: tex.templeStripes, roughness: 0.76 });
  const gopuramMat = new THREE.MeshStandardMaterial({ map: tex.gopuramTier, roughness: 0.7 });
  const roofTileMat = new THREE.MeshStandardMaterial({
    map: tex.terracottaTile,
    bumpMap: tex.terracottaBump,
    bumpScale: 0.08,
    roughness: 0.76,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe8b944,
    metalness: 0.86,
    roughness: 0.22,
  });
  const domeGreenMat = new THREE.MeshStandardMaterial({
    color: 0x6ba68b,
    roughness: 0.42,
    metalness: 0.14,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf7f3ea,
    roughness: 0.72,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x4b2f1c, roughness: 0.8 });

  // Stone retaining terrace wall, red-white striped coping & wide granite staircase down to plaza
  const retaining = new THREE.Mesh(new THREE.BoxGeometry(66, baseY + 1.4, 2.2), graniteMat);
  retaining.position.set(65, baseY * 0.5 - 0.6, TEMPLE_TERRACE.maxZ + 0.5);
  group.add(retaining);

  // Decorative low striped parapet flanking the stairs along the terrace edge
  const stairL = TEMPLE_TERRACE.stairCenterX - TEMPLE_TERRACE.stairHalfWidth - 0.8;
  const stairR = TEMPLE_TERRACE.stairCenterX + TEMPLE_TERRACE.stairHalfWidth + 0.8;
  const leftWallLen = Math.max(1, stairL - 32);
  const leftParapet = new THREE.Mesh(new THREE.BoxGeometry(leftWallLen, 0.72, 0.72), stripeMat);
  leftParapet.position.set(32 + leftWallLen * 0.5, baseY + 0.36, TEMPLE_TERRACE.maxZ + 0.9);
  group.add(leftParapet);
  const rightWallLen = Math.max(1, 98 - stairR);
  const rightParapet = new THREE.Mesh(new THREE.BoxGeometry(rightWallLen, 0.72, 0.72), stripeMat);
  rightParapet.position.set(stairR + rightWallLen * 0.5, baseY + 0.36, TEMPLE_TERRACE.maxZ + 0.9);
  group.add(rightParapet);

  const stairsCount = 10;
  const stairRun = TEMPLE_TERRACE.stairBottomZ - (TEMPLE_TERRACE.maxZ - 0.8);
  for (let i = 0; i < stairsCount; i++) {
    const t = i / stairsCount;
    const stepH = (baseY / stairsCount) * (i + 1);
    const stepZ = TEMPLE_TERRACE.stairBottomZ - t * stairRun;
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(TEMPLE_TERRACE.stairHalfWidth * 2, stepH, 1.05),
      graniteMat,
    );
    step.position.set(TEMPLE_TERRACE.stairCenterX, stepH * 0.5, stepZ);
    group.add(step);
  }

  // Twin sloped stone stair balustrades with decorative corner lotus bollards
  [-1, 1].forEach((side) => {
    const bx = TEMPLE_TERRACE.stairCenterX + side * (TEMPLE_TERRACE.stairHalfWidth + 0.48);
    const bLen = Math.hypot(stairRun, baseY);
    const bSlope = Math.atan2(baseY, stairRun);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.82, bLen + 0.8), creamMat);
    rail.position.set(bx, baseY * 0.5 + 0.35, (TEMPLE_TERRACE.stairBottomZ + TEMPLE_TERRACE.maxZ) * 0.5 - 0.2);
    rail.rotation.x = bSlope;
    group.add(rail);

    const post = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.15), graniteMat);
    post.position.set(bx, 0.58, TEMPLE_TERRACE.stairBottomZ + 0.45);
    group.add(post);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), goldMat);
    cap.position.set(bx, 1.32, TEMPLE_TERRACE.stairBottomZ + 0.45);
    group.add(cap);
  });

  // Flagstone paved courtyard on terrace
  const courtyard = new THREE.Mesh(new THREE.PlaneGeometry(63, 38), graniteMat);
  courtyard.rotation.x = -Math.PI / 2;
  courtyard.position.set(65, baseY + 0.05, -52);
  courtyard.receiveShadow = true;
  group.add(courtyard);

  // ── 1. DRAVIDIAN HINDU TEMPLE (West side of plaza) ──────────────────
  const temple = new THREE.Group();
  temple.name = 'sacred_temple';
  temple.position.set(44, baseY, -54);

  // Compound wall behind & beside shrine
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(18, 2.8, 1.0), stripeMat);
  backWall.position.set(0, 1.4, -10);
  temple.add(backWall);

  // Base mandapam plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(14, 1.2, 11), graniteMat);
  plinth.position.set(0, 0.6, 0);
  temple.add(plinth);

  // Main sanctum walls
  const sanctum = new THREE.Mesh(new THREE.BoxGeometry(11, 5.2, 8.6), creamMat);
  sanctum.position.set(0, 3.8, -0.5);
  temple.add(sanctum);

  // Striped lower temple border
  const border = new THREE.Mesh(new THREE.BoxGeometry(11.3, 1.6, 8.9), stripeMat);
  border.position.set(0, 2.0, -0.5);
  temple.add(border);

  // Pillared front mandapam porch
  const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.9, 4.2), creamMat);
  porchRoof.position.set(0, 5.8, 4.8);
  temple.add(porchRoof);
  [-4.2, -1.6, 1.6, 4.2].forEach((px) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.6, 0.55), graniteMat);
    col.position.set(px, 3.1, 6.2);
    temple.add(col);
  });

  // Sanctum teak doorway
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.4, 0.3), darkWoodMat);
  door.position.set(0, 2.9, 3.85);
  temple.add(door);

  // Iconic towering 5-tier colorful Rajagopuram
  let tierY = 6.5;
  const tierSizes: Array<[number, number, number]> = [
    [10.2, 2.8, 7.6],
    [8.6, 2.5, 6.3],
    [7.0, 2.2, 5.1],
    [5.5, 2.0, 4.0],
    [4.1, 1.7, 3.0],
  ];
  tierSizes.forEach(([w, h, d], idx) => {
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), gopuramMat);
    body.position.set(0, tierY + h * 0.5, -0.5);
    temple.add(body);

    const lip = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.55, 0.36, d + 0.55),
      new THREE.MeshStandardMaterial({
        color: idx % 2 === 0 ? 0xb53227 : 0x2a668a,
        roughness: 0.72,
      }),
    );
    lip.position.set(0, tierY + h + 0.12, -0.5);
    temple.add(lip);

    // Mini corner decorative urns
    [-1, 1].forEach((sx) => {
      [-1, 1].forEach((sz) => {
        const urn = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.62, 6), goldMat);
        urn.position.set(sx * (w * 0.48), tierY + h + 0.48, -0.5 + sz * (d * 0.48));
        temple.add(urn);
      });
    });

    tierY += h + 0.3;
  });

  // Sala barrel-vaulted crown roof + 5 glistening gold kalasams
  const sala = new THREE.Mesh(
    new THREE.CylinderGeometry(1.45, 1.65, 4.4, 14, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xb73226, roughness: 0.58 }),
  );
  sala.rotation.z = Math.PI / 2;
  sala.rotation.y = Math.PI / 2;
  sala.position.set(0, tierY, -0.5);
  temple.add(sala);

  for (let k = -2; k <= 2; k++) {
    const kal = new THREE.Mesh(new THREE.LatheGeometry([
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.24, 0.25),
      new THREE.Vector2(0.16, 0.52),
      new THREE.Vector2(0.26, 0.78),
      new THREE.Vector2(0.04, 1.35),
    ], 10), goldMat);
    kal.position.set(k * 0.85, tierY + 1.35, -0.5);
    temple.add(kal);
  }

  // Brass Dwajasthambam flagstaff & glowing oil lamps in front
  const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 8.8, 12), goldMat);
  staff.position.set(0, 4.4, 10.2);
  temple.add(staff);
  const staffBase = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 1.2), graniteMat);
  staffBase.position.set(0, 0.55, 10.2);
  temple.add(staffBase);

  const lampFlameMat = new THREE.MeshStandardMaterial({
    color: 0xffd36e,
    emissive: 0xff9b28,
    emissiveIntensity: 0.8,
    roughness: 0.25,
  });
  anim.lanternMaterials.push(lampFlameMat);
  [-3.8, 3.8].forEach((lx) => {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.35, 1.6, 10), goldMat);
    stand.position.set(lx, 0.8, 8.2);
    temple.add(stand);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), lampFlameMat);
    flame.position.set(lx, 1.75, 8.2);
    temple.add(flame);
  });

  const templeLight = new THREE.PointLight(0xffb454, 0.4, 24);
  templeLight.position.set(44, baseY + 3.2, -45);
  group.add(templeLight);
  anim.lanternLights.push(templeLight);

  group.add(temple);
  colliders.addBox(44, -54, 7.2, 6.2, 0, 'temple');

  // ── 2. SOUTH INDIAN CHURCH (Center of plaza) ────────────────────────
  const church = new THREE.Group();
  church.name = 'sacred_church';
  church.position.set(67.5, baseY, -52);

  // Nave body + terracotta pitched roof
  const nave = new THREE.Mesh(new THREE.BoxGeometry(11.5, 6.2, 13.5), whiteMat);
  nave.position.set(0, 3.1, -1);
  church.add(nave);

  const roofGeo = new THREE.ConeGeometry(9.6, 3.8, 4);
  const cRoof = new THREE.Mesh(roofGeo, roofTileMat);
  cRoof.rotation.y = Math.PI / 4;
  cRoof.scale.set(0.9, 1, 1.12);
  cRoof.position.set(0, 8.0, -1);
  church.add(cRoof);

  // Ornate front stepped facade + arched windows + pilasters
  const facade = new THREE.Mesh(new THREE.BoxGeometry(12.2, 7.4, 1.2), whiteMat);
  facade.position.set(0, 3.7, 5.8);
  church.add(facade);

  const gable = new THREE.Mesh(new THREE.CylinderGeometry(0, 5.8, 3.4, 3), whiteMat);
  gable.rotation.z = Math.PI / 2;
  gable.scale.set(0.6, 1, 1);
  gable.position.set(0, 8.8, 5.8);
  church.add(gable);

  [-4.6, -2.0, 2.0, 4.6].forEach((px) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.65, 7.6, 1.45), creamMat);
    pil.position.set(px, 3.8, 5.9);
    church.add(pil);
  });

  // Tall arched double doorway
  const cDoor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.5, 0.3), darkWoodMat);
  cDoor.position.set(0, 1.75, 6.42);
  church.add(cDoor);
  const cDoorArch = new THREE.Mesh(new THREE.CircleGeometry(1.2, 14, 0, Math.PI), darkWoodMat);
  cDoorArch.position.set(0, 3.5, 6.58);
  church.add(cDoorArch);

  // Warm glowing church windows
  const glowWinMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a8,
    emissive: 0xffb354,
    emissiveIntensity: 0.4,
    roughness: 0.2,
  });
  anim.lanternMaterials.push(glowWinMat);
  [-3.3, 3.3].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.4, 0.2), glowWinMat);
    win.position.set(wx, 4.0, 6.42);
    church.add(win);
  });

  // Central Bell Tower with hanging brass bell and gilded cross
  const tower = new THREE.Mesh(new THREE.BoxGeometry(3.6, 6.8, 3.4), whiteMat);
  tower.position.set(0, 10.6, 5.3);
  church.add(tower);

  const belfryRoof = new THREE.Mesh(new THREE.ConeGeometry(2.75, 2.9, 4), roofTileMat);
  belfryRoof.rotation.y = Math.PI / 4;
  belfryRoof.position.set(0, 15.4, 5.3);
  church.add(belfryRoof);

  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, 13.0, 5.8);
  const bell = new THREE.Mesh(
    new THREE.LatheGeometry([
      new THREE.Vector2(0.08, 0),
      new THREE.Vector2(0.24, -0.3),
      new THREE.Vector2(0.46, -0.78),
    ], 12),
    goldMat,
  );
  bellPivot.add(bell);
  church.add(bellPivot);
  anim.churchBell = bellPivot;

  // Golden Cross finial
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.2, 0.22), goldMat);
  crossV.position.set(0, 17.8, 5.3);
  church.add(crossV);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.22, 0.22), goldMat);
  crossH.position.set(0, 18.2, 5.3);
  church.add(crossH);

  group.add(church);
  colliders.addBox(67.5, -52, 6.3, 7.2, 0, 'church');

  // ── 3. VILLAGE MOSQUE (East side of plaza) ──────────────────────────
  const mosque = new THREE.Group();
  mosque.name = 'sacred_mosque';
  mosque.position.set(86, baseY, -49);

  // Prayer hall base + cream walls
  const mBase = new THREE.Mesh(new THREE.BoxGeometry(13.5, 5.6, 11.2), whiteMat);
  mBase.position.set(0, 2.8, 0);
  mosque.add(mBase);

  // Crenellated rooftop trim
  const mTrim = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.65, 11.7), domeGreenMat);
  mTrim.position.set(0, 5.85, 0);
  mosque.add(mTrim);
  for (let i = -5; i <= 5; i++) {
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.65, 0.6), whiteMat);
    merlon.position.set(i * 1.25, 6.4, 5.55);
    mosque.add(merlon);
  }

  // Triple pointed-arch front facade recesses
  const archVoidMat = new THREE.MeshStandardMaterial({ color: 0x2a493e, roughness: 0.85 });
  [-3.8, 0, 3.8].forEach((ax, idx) => {
    const h = idx === 1 ? 3.8 : 3.0;
    const w = idx === 1 ? 2.6 : 1.9;
    const archBody = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.28), archVoidMat);
    archBody.position.set(ax, h * 0.5, 5.65);
    mosque.add(archBody);
    const archTop = new THREE.Mesh(new THREE.ConeGeometry(w * 0.56, 1.15, 4), archVoidMat);
    archTop.scale.set(1, 1, 0.2);
    archTop.position.set(ax, h + 0.55, 5.65);
    mosque.add(archTop);
  });

  // Grand fluted sage-green central dome with meridian ribs
  const domeDrum = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.65, 1.5, 22), whiteMat);
  domeDrum.position.set(0, 6.6, -0.2);
  mosque.add(domeDrum);

  const mainDome = new THREE.Mesh(
    new THREE.SphereGeometry(3.45, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.62),
    domeGreenMat,
  );
  mainDome.position.set(0, 7.6, -0.2);
  mosque.add(mainDome);

  for (let r = 0; r < 8; r++) {
    const a = (r / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(3.47, 0.055, 6, 20, Math.PI * 0.56),
      new THREE.MeshStandardMaterial({ color: 0x528870, roughness: 0.45 }),
    );
    rib.position.set(0, 7.6, -0.2);
    rib.rotation.y = a;
    rib.rotation.z = Math.PI * 0.22;
    mosque.add(rib);
  }

  const finialSpire = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.4, 8), goldMat);
  finialSpire.position.set(0, 11.4, -0.2);
  mosque.add(finialSpire);
  const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 6, 12, Math.PI * 1.35), goldMat);
  crescent.position.set(0, 12.15, -0.2);
  crescent.rotation.z = Math.PI * 0.35;
  mosque.add(crescent);

  // Twin slender minarets with balconies & domed caps
  [-6.2, 6.2].forEach((mx) => {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 11.8, 12), whiteMat);
    shaft.position.set(mx, 5.9, 4.9);
    mosque.add(shaft);

    const balc = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.85, 0.55, 12), domeGreenMat);
    balc.position.set(mx, 9.6, 4.9);
    mosque.add(balc);

    const mDome = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 10), domeGreenMat);
    mDome.position.set(mx, 12.2, 4.9);
    mosque.add(mDome);

    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.9, 6), goldMat);
    spike.position.set(mx, 13.2, 4.9);
    mosque.add(spike);
  });

  group.add(mosque);
  colliders.addBox(86, -49, 7.2, 6.2, 0, 'mosque');

  enableShadow(group, true, true);
  return group;
}

/** G: Tamil Houses (Agraharam tiled houses, thatched huts, and two-story Chettinad bungalow) */
export function buildTamilHouses(
  tex: VillageTextures,
  anim: AnimatedArchitectureRefs,
  colliders: CollisionWorld,
): THREE.Group {
  const group = new THREE.Group();

  const tileRoofMat = new THREE.MeshStandardMaterial({
    map: tex.terracottaTile,
    bumpMap: tex.terracottaBump,
    bumpScale: 0.14,
    roughness: 0.72,
  });
  const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x8e351e, roughness: 0.78 });
  const thatchMat = new THREE.MeshStandardMaterial({
    map: tex.palmThatch,
    bumpMap: tex.thatchBump,
    bumpScale: 0.08,
    roughness: 0.94,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    map: tex.plasterCream,
    bumpMap: tex.plasterBump,
    bumpScale: 0.03,
    roughness: 0.82,
  });
  const ochreMat = new THREE.MeshStandardMaterial({
    map: tex.plasterOchre,
    bumpMap: tex.plasterBump,
    bumpScale: 0.03,
    roughness: 0.84,
  });
  const paleBlueMat = new THREE.MeshStandardMaterial({
    map: tex.plasterCream,
    bumpMap: tex.plasterBump,
    bumpScale: 0.03,
    color: 0xd4e4eb,
    roughness: 0.84,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    map: tex.woodPlank,
    bumpMap: tex.woodBump,
    bumpScale: 0.03,
    color: 0x5c3820,
    roughness: 0.78,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    map: tex.graniteStone,
    bumpMap: tex.stoneBump,
    bumpScale: 0.06,
    roughness: 0.88,
  });
  const clayPotMat = new THREE.MeshStandardMaterial({ color: 0xb8532a, roughness: 0.62 });
  const warmWinMat = new THREE.MeshStandardMaterial({
    color: 0x443222,
    emissive: 0xffa640,
    emissiveIntensity: 0.12,
    roughness: 0.4,
  });
  anim.lanternMaterials.push(warmWinMat);

  const createTiledHouse = (x: number, z: number, rotY: number, wallMat: THREE.Material, scale = 1, name?: string) => {
    const h = new THREE.Group();
    if (name) h.name = name;
    const gy = getTerrainHeight(x, z);
    h.position.set(x, gy, z);
    h.rotation.y = rotY;
    h.scale.setScalar(scale);

    // Raised thinnai veranda plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.72, 9.2), plinthMat);
    plinth.position.set(0, 0.36, 0);
    h.add(plinth);

    // Main plastered body
    const body = new THREE.Mesh(new THREE.BoxGeometry(8.8, 3.8, 6.4), wallMat);
    body.position.set(0, 2.6, -1.0);
    h.add(body);

    // Turned wooden veranda pillars
    [-3.8, -1.35, 1.35, 3.8].forEach((px) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 3.2, 8), darkWoodMat);
      col.position.set(px, 2.3, 3.9);
      h.add(col);
    });

    // Double carved wooden door + ornamental teak lintel frame + flanked louvered windows
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.92, 2.78, 0.28), darkWoodMat);
    doorFrame.position.set(0, 2.02, 2.2);
    h.add(doorFrame);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.46, 0.3), darkWoodMat);
    door.position.set(0, 1.94, 2.26);
    h.add(door);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.22, 0.42), darkWoodMat);
    lintel.position.set(0, 3.44, 2.28);
    h.add(lintel);
    [-2.6, 2.6].forEach((wx) => {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.25, 0.2), warmWinMat);
      win.position.set(wx, 2.45, 2.24);
      h.add(win);
      [-0.72, 0.72].forEach((sx) => {
        const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.28, 0.12), darkWoodMat);
        shutter.position.set(wx + sx, 2.45, 2.3);
        h.add(shutter);
      });
    });

    // Small doorstep clay water pot & front granite entry step
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.36, 1.0), plinthMat);
    step.position.set(0, 0.18, 4.95);
    h.add(step);
    const pot = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), clayPotMat);
    pot.scale.set(1, 0.92, 1);
    pot.position.set(3.2, 1.02, 3.5);
    h.add(pot);

    // Pitched terracotta Mangalore tile roof overhanging veranda + ridge cap beam
    const mainRoof = new THREE.Mesh(new THREE.ConeGeometry(7.6, 3.2, 4), tileRoofMat);
    mainRoof.rotation.y = Math.PI / 4;
    mainRoof.scale.set(1.06, 1, 0.88);
    mainRoof.position.set(0, 5.7, -0.8);
    h.add(mainRoof);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.28, 0.55), ridgeMat);
    ridge.position.set(0, 7.25, -0.8);
    h.add(ridge);

    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.28, 3.7), tileRoofMat);
    porchRoof.position.set(0, 3.9, 3.4);
    porchRoof.rotation.x = 0.28;
    h.add(porchRoof);
    // Projecting timber eave rafters along porch underside
    for (let r = -4; r <= 4; r++) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 3.85), darkWoodMat);
      rafter.position.set(r * 1.15, 3.72, 3.4);
      rafter.rotation.x = 0.28;
      h.add(rafter);
    }

    group.add(h);
    colliders.addBox(x, z, 4.9 * scale, 4.5 * scale, rotY, 'house');
  };

  const createThatchedHut = (x: number, z: number, rotY: number, scale = 1) => {
    const h = new THREE.Group();
    const gy = getTerrainHeight(x, z);
    h.position.set(x, gy, z);
    h.rotation.y = rotY;
    h.scale.setScalar(scale);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.7, 0.45, 14), plinthMat);
    plinth.position.y = 0.22;
    h.add(plinth);

    const walls = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 3.05, 2.7, 14), ochreMat);
    walls.position.y = 1.8;
    h.add(walls);

    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.25), darkWoodMat);
    door.position.set(0, 1.45, 2.9);
    h.add(door);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.45, 3.0, 14), thatchMat);
    roof.position.y = 4.25;
    h.add(roof);

    group.add(h);
    colliders.addCircle(x, z, 3.5 * scale, 'hut');
  };

  // Two-story Chettinad Bungalow landmark!
  const createBungalow = (x: number, z: number, rotY: number) => {
    const b = new THREE.Group();
    b.name = 'house_bungalow';
    b.position.set(x, getTerrainHeight(x, z), z);
    b.rotation.y = rotY;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.9, 12.6), plinthMat);
    plinth.position.y = 0.45;
    b.add(plinth);

    const floor1 = new THREE.Mesh(new THREE.BoxGeometry(13.8, 4.0, 10.6), creamMat);
    floor1.position.set(0, 2.9, -0.5);
    b.add(floor1);

    // Lower colonnade pillars
    for (let i = -3; i <= 3; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.8, 10), whiteOrCream(creamMat));
      col.position.set(i * 2.1, 2.8, 5.4);
      b.add(col);
    }

    // Balcony slab + upper railing
    const slab = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.45, 12.2), plinthMat);
    slab.position.set(0, 5.1, 0);
    b.add(slab);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.95, 0.28), ochreMat);
    rail.position.set(0, 5.8, 5.8);
    b.add(rail);

    const floor2 = new THREE.Mesh(new THREE.BoxGeometry(12.2, 3.6, 8.8), paleBlueMat);
    floor2.position.set(0, 7.1, -0.8);
    b.add(floor2);

    // Upper glowing arched windows
    [-4.0, -1.35, 1.35, 4.0].forEach((wx) => {
      const w = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.65, 0.22), warmWinMat);
      w.position.set(wx, 7.1, 3.68);
      b.add(w);
    });

    // Grand hipped terracotta roof
    const roof = new THREE.Mesh(new THREE.ConeGeometry(10.6, 3.8, 4), tileRoofMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.04, 1, 0.8);
    roof.position.set(0, 10.7, -0.6);
    b.add(roof);

    group.add(b);
    colliders.addBox(x, z, 7.6, 6.4, rotY, 'bungalow');
  };

  // Place Agraharam houses, huts, and bungalow framing the eastern streets
  createTiledHouse(44, -2, -Math.PI / 2 - 0.12, creamMat, 1.0, 'house_tiled_0');
  createTiledHouse(48, 12, -Math.PI / 2 + 0.08, ochreMat, 0.95, 'house_tiled_1');
  createTiledHouse(39, 25, -Math.PI * 0.65, paleBlueMat, 0.88, 'house_tiled_2');
  createTiledHouse(62, -4, -Math.PI / 2, ochreMat, 0.92, 'house_tiled_3');
  createTiledHouse(74, -10, -Math.PI / 2, creamMat, 0.95, 'house_tiled_4');
  createTiledHouse(78, 22, -Math.PI / 2, paleBlueMat, 0.9, 'house_tiled_5');
  createBungalow(67, 13, -Math.PI / 2);

  // Charming cluster of traditional thatched huts on southern street & edge
  createThatchedHut(26, 38, -2.1, 1.05);
  createThatchedHut(34, 42, -2.4, 0.92);
  createThatchedHut(54, 29, -1.6, 0.96);
  createThatchedHut(22, -26, 1.2, 0.95); // cozy hut north-east of stadium

  enableShadow(group, true, true);
  return group;
}

function whiteOrCream(m: THREE.Material): THREE.Material {
  return m;
}

/** F: Traditional street market stalls, brass pots & overhead triangular festival buntings */
export function buildMarketAndBanners(
  tex: VillageTextures,
  colliders: CollisionWorld,
): THREE.Group {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x624026, roughness: 0.86 });
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlank, roughness: 0.84 });
  const clothColors = [0xc92c63, 0xe89c1c, 0x267f82, 0xb83526];

  const buildStall = (x: number, z: number, rotY: number, colorIdx: number, name?: string) => {
    const s = new THREE.Group();
    if (name) s.name = name;
    s.position.set(x, getTerrainHeight(x, z), z);
    s.rotation.y = rotY;

    [-1.7, 1.7].forEach((px) => {
      [-1.0, 1.0].forEach((pz) => {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.09, pz > 0 ? 2.5 : 3.0, 6),
          poleMat,
        );
        post.position.set(px, (pz > 0 ? 2.5 : 3.0) * 0.5, pz);
        s.add(post);
      });
    });

    // Angled bright cloth awning
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(4.1, 0.14, 2.8),
      new THREE.MeshStandardMaterial({ color: clothColors[colorIdx % clothColors.length], roughness: 0.82 }),
    );
    awning.position.set(0, 2.75, 0);
    awning.rotation.x = 0.24;
    s.add(awning);

    // Timber counter table + goods (turmeric mounds, clay pots, bananas)
    const table = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.85, 1.4), woodMat);
    table.position.set(0, 0.425, 0.2);
    s.add(table);

    for (let g = -1; g <= 1; g++) {
      const mound = new THREE.Mesh(
        new THREE.SphereGeometry(0.36, 10, 8),
        new THREE.MeshStandardMaterial({
          color: g === -1 ? 0xf2b705 : g === 0 ? 0xd9482a : 0x5ca132,
          roughness: 0.82,
        }),
      );
      mound.scale.set(1.1, 0.65, 1.0);
      mound.position.set(g * 1.05, 0.98, 0.25);
      s.add(mound);
    }

    group.add(s);
    colliders.addBox(x, z, 2.0, 1.3, rotY, 'market_stall');
  };

  buildStall(12, 26.5, -0.55, 0);
  buildStall(21.5, 14.5, -1.0, 1, 'market_garland_shop');
  buildStall(26.5, 3.5, -1.25, 2);
  buildStall(17.5, 42.5, 2.6, 3);

  // Overhead festival bunting garlands draped across the main street
  const pennantColors = [0xf2b705, 0xd93226, 0x2f8f47, 0xe86c1c, 0x2a69b5];
  const pennantGeo = new THREE.ConeGeometry(0.36, 0.72, 3);
  pennantGeo.rotateX(Math.PI);

  const addFestoon = (a: [number, number], b: [number, number], height = 6.2) => {
    const pA = new THREE.Vector3(a[0], getTerrainHeight(a[0], a[1]) + height, a[1]);
    const pB = new THREE.Vector3(b[0], getTerrainHeight(b[0], b[1]) + height, b[1]);
    const mid = pA.clone().lerp(pB, 0.5);
    mid.y -= 1.05;

    const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);
    const rope = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 16, 0.04, 5, false),
      new THREE.MeshBasicMaterial({ color: 0x3b2a1c }),
    );
    group.add(rope);

    [a, b].forEach(([px, pz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, height + 0.3, 6), poleMat);
      pole.position.set(px, getTerrainHeight(px, pz) + (height + 0.3) * 0.5, pz);
      group.add(pole);
    });

    const count = 9;
    for (let i = 1; i < count; i++) {
      const pt = curve.getPointAt(i / count);
      const tri = new THREE.Mesh(
        pennantGeo,
        new THREE.MeshStandardMaterial({
          color: pennantColors[i % pennantColors.length],
          roughness: 0.75,
        }),
      );
      tri.position.set(pt.x, pt.y - 0.34, pt.z);
      group.add(tri);
    }
  };

  addFestoon([6, 31], [15, 42]);
  addFestoon([17, 21], [29, 30]);
  addFestoon([25, 8], [39, 13]);
  addFestoon([29, -8], [43, -5]);

  enableShadow(group, true, true);
  return group;
}

/** H: Wooden fenced cattle paddock, thatched shelter, hay bales & water trough */
export function buildCattleYard(
  tex: VillageTextures,
  colliders: CollisionWorld,
): THREE.Group {
  const group = new THREE.Group();
  const baseX = 64;
  const baseZ = 47;

  const yardFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 24),
    new THREE.MeshStandardMaterial({
      map: tex.strawYard,
      roughness: 0.96,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  yardFloor.rotation.x = -Math.PI / 2;
  yardFloor.position.set(baseX, 0.08, baseZ);
  yardFloor.receiveShadow = true;
  group.add(yardFloor);

  const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlank, roughness: 0.88 });
  const thatchMat = new THREE.MeshStandardMaterial({ map: tex.palmThatch, roughness: 0.95 });
  const hayMat = new THREE.MeshStandardMaterial({ color: 0xd9b34d, roughness: 0.96 });

  // Open thatched cattle shelter on the north edge of paddock
  const shed = new THREE.Group();
  shed.name = 'cattle_shed_main';
  shed.position.set(66, 0, 39.5);
  [-5.2, 0, 5.2].forEach((px) => {
    [-2.4, 2.4].forEach((pz) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 3.6, 8), woodMat);
      post.position.set(px, 1.8, pz);
      shed.add(post);
    });
  });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(8.8, 3.2, 4), thatchMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.22, 1, 0.65);
  roof.position.y = 4.6;
  shed.add(roof);
  group.add(shed);
  colliders.addBox(66, 39.5, 5.5, 2.6, 0, 'cattle_shed');

  // Golden hay bales
  [[59, 41.5], [60.8, 41.2], [59.8, 41.3]].forEach(([hx, hz], idx) => {
    const bale = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.0, 1.1), hayMat);
    bale.position.set(hx, idx === 2 ? 1.5 : 0.5, hz);
    bale.rotation.y = idx * 0.2;
    group.add(bale);
  });

  // Split-rail wooden fence perimeter (with open western gateway for player entry!)
  const addFenceSeg = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const midX = (x1 + x2) * 0.5;
    const midZ = (z1 + z2) * 0.5;
    const ang = -Math.atan2(dz, dx);

    const railGroup = new THREE.Group();
    railGroup.position.set(midX, 0, midZ);
    railGroup.rotation.y = ang;

    const r1 = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, 0.12), woodMat);
    r1.position.y = 1.15;
    railGroup.add(r1);
    const r2 = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, 0.12), woodMat);
    r2.position.y = 0.62;
    railGroup.add(r2);

    const posts = Math.max(2, Math.floor(len / 3.2) + 1);
    for (let i = 0; i < posts; i++) {
      const px = -len * 0.5 + (i / (posts - 1)) * len;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.55, 6), woodMat);
      post.position.set(px, 0.77, 0);
      railGroup.add(post);
    }
    group.add(railGroup);
    colliders.addBox(midX, midZ, len * 0.5, 0.25, ang, 'fence');
  };

  addFenceSeg(48, 36, 80, 36);
  addFenceSeg(80, 36, 80, 58);
  addFenceSeg(48, 58, 80, 58);
  addFenceSeg(48, 49, 48, 58); // leaves open gap Z 36..49 to walk in and admire cattle

  enableShadow(group, true, true);
  return group;
}
