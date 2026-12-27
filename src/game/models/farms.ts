import * as THREE from 'three';
import { type CollisionWorld, getTerrainHeight, hash2D } from '../terrain';
import type { VillageTextures } from '../textures';

export interface AnimatedFarmRefs {
  swayingPalms: Array<{ crown: THREE.Object3D; phase: number }>;
  swayingLeaves: Array<{ obj: THREE.Object3D; phase: number; amp: number }>;
}

/** Coordinates for the 3 tree farms (used for placing tending Farmer.glb NPCs) */
export const FARM_LOCATIONS = {
  banana: { x: -44, z: 68, farmerX: -36.8, farmerZ: 64.5, farmerFacing: 1.95 },
  mango: { x: -64, z: -46, farmerX: -55.8, farmerZ: -42.5, farmerFacing: 2.35 },
  coconut: { x: 12, z: 68, farmerX: 16.5, farmerZ: 62.5, farmerFacing: 0.35 },
  sugarcane: { x: -52, z: 34 },
} as const;

function makeShadow(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = cast;
      m.receiveShadow = receive;
    }
  });
}

function makeFenceRun(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  woodMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const midX = (x1 + x2) * 0.5;
  const midZ = (z1 + z2) * 0.5;
  g.position.set(midX, 0, midZ);
  g.rotation.y = -Math.atan2(dz, dx);

  const rail1 = new THREE.Mesh(new THREE.BoxGeometry(len, 0.09, 0.08), woodMat);
  rail1.position.y = 0.85;
  g.add(rail1);
  const rail2 = new THREE.Mesh(new THREE.BoxGeometry(len, 0.09, 0.08), woodMat);
  rail2.position.y = 0.45;
  g.add(rail2);

  const posts = Math.max(2, Math.floor(len / 2.2) + 1);
  for (let i = 0; i < posts; i++) {
    const px = -len * 0.5 + (i / (posts - 1)) * len;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 1.18, 6), woodMat);
    post.position.set(px, 0.59, 0);
    g.add(post);
  }
  return g;
}

function makeStoneWell(stoneMat: THREE.Material, woodMat: THREE.Material, waterMat: THREE.Material): THREE.Group {
  const w = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.85, 14, 1, true), stoneMat);
  rim.position.y = 0.42;
  w.add(rim);
  const cap = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.16, 6, 16), stoneMat);
  cap.rotation.x = Math.PI / 2;
  cap.position.y = 0.85;
  w.add(cap);
  const water = new THREE.Mesh(new THREE.CircleGeometry(1.02, 14), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.55;
  w.add(water);
  // Twin pulley posts & beam
  [-1.08, 1.08].forEach((px) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 0.14), woodMat);
    post.position.set(px, 1.4, 0);
    w.add(post);
  });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.14, 0.14), woodMat);
  beam.position.set(0, 2.35, 0);
  w.add(beam);
  return w;
}

function makeFarmShed(thatchMat: THREE.Material, woodMat: THREE.Material): THREE.Group {
  const shed = new THREE.Group();
  [-1.9, 1.9].forEach((px) => {
    [-1.4, 1.4].forEach((pz) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.2, 6), woodMat);
      post.position.set(px, 1.1, pz);
      shed.add(post);
    });
  });
  // Pitched A-frame thatched roof
  const rLeft = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 2.15), thatchMat);
  rLeft.position.set(0, 2.55, -0.82);
  rLeft.rotation.x = -0.52;
  shed.add(rLeft);
  const rRight = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 2.15), thatchMat);
  rRight.position.set(0, 2.55, 0.82);
  rRight.rotation.x = 0.52;
  shed.add(rRight);
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.5, 6), thatchMat);
  ridge.rotation.z = Math.PI / 2;
  ridge.position.y = 3.12;
  shed.add(ridge);
  return shed;
}

function makeGrassTuftGeo(): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(0.18, 0.42, 4);
  g.translate(0, 0.21, 0);
  return g;
}

/**
 * 1. Banana Tree Farm matching Banana_tree_191f39f9.jpeg:
 *    Raised brown earthen beds, shimmering water irrigation channels, lush broad-leaf banana plants,
 *    hanging green banana bunches + maroon-purple banana flowers (vazhaipoo), hand water pump & trough.
 */
function buildBananaFarm(
  tex: VillageTextures,
  anim: AnimatedFarmRefs,
  colliders: CollisionWorld,
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'farm_banana';
  const fx = FARM_LOCATIONS.banana.x;
  const fz = FARM_LOCATIONS.banana.z;
  const gy = getTerrainHeight(fx, fz);
  g.position.set(fx, gy, fz);

  const soilMat = new THREE.MeshStandardMaterial({ color: 0x7b5232, roughness: 0.96 });
  const bedMat = new THREE.MeshStandardMaterial({ color: 0x8a5d38, roughness: 0.94 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x5c8ea1,
    roughness: 0.16,
    metalness: 0.22,
    transparent: true,
    opacity: 0.86,
  });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x6c8a36, roughness: 0.78 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x4f8c2b,
    roughness: 0.58,
    side: THREE.DoubleSide,
  });
  const leafLightMat = new THREE.MeshStandardMaterial({
    color: 0x6aa336,
    roughness: 0.58,
    side: THREE.DoubleSide,
  });
  const bananaGreenMat = new THREE.MeshStandardMaterial({ color: 0x5b942c, roughness: 0.5 });
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0x7d2948, roughness: 0.52 });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x58822e, roughness: 0.85 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x484d4f, metalness: 0.65, roughness: 0.4 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.graniteStone, color: 0xa6a19a, roughness: 0.85 });
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlank, color: 0x785234, roughness: 0.88 });

  // Sunken irrigated base soil pad
  const base = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.22, 16.6), soilMat);
  base.position.y = 0.05;
  g.add(base);

  // Shimmering water irrigation channels running between the raised rows
  const waterPlane = new THREE.Mesh(new THREE.PlaneGeometry(19.6, 15.6), waterMat);
  waterPlane.rotation.x = -Math.PI / 2;
  waterPlane.position.y = 0.17;
  g.add(waterPlane);

  // 4 raised earthen planting strips
  const rowZs = [-5.4, -1.8, 1.8, 5.4];
  const colXs = [-7.0, -2.6, 1.8, 6.2];
  rowZs.forEach((rz) => {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.28, 2.55), bedMat);
    bed.position.set(0, 0.22, rz);
    g.add(bed);
  });

  // Reusable arched broad banana leaf geometry
  const makeBananaLeafGeo = (len: number, wid: number): THREE.BufferGeometry => {
    const geo = new THREE.PlaneGeometry(len, wid, 6, 1);
    geo.translate(len * 0.5, 0, 0);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const t = lx / len;
      const archY = Math.sin(t * Math.PI * 0.82) * 0.72 - t * t * 0.88;
      const taper = Math.sin(Math.pow(t, 0.7) * Math.PI);
      pos.setY(i, archY);
      pos.setZ(i, pos.getZ(i) * (0.28 + taper * 0.78));
    }
    geo.computeVertexNormals();
    return geo;
  };
  const bigLeafGeo = makeBananaLeafGeo(2.35, 0.78);
  const suckerLeafGeo = makeBananaLeafGeo(1.25, 0.42);
  const grassGeo = makeGrassTuftGeo();

  rowZs.forEach((rz, ri) => {
    colXs.forEach((cx, ci) => {
      const tree = new THREE.Group();
      const jx = (hash2D(ri * 7 + ci, 1.1) - 0.5) * 0.55;
      const jz = (hash2D(ri * 7 + ci, 2.3) - 0.5) * 0.25;
      tree.position.set(cx + jx, 0.34, rz + jz);
      const h = 2.6 + hash2D(ri, ci + 3) * 0.6;

      // Thick green pseudostem
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, h, 8), stemMat);
      trunk.position.y = h * 0.5;
      tree.add(trunk);

      // Lush rosette of 7 broad arching banana leaves
      const crown = new THREE.Group();
      crown.position.y = h;
      for (let f = 0; f < 7; f++) {
        const a = (f / 7) * Math.PI * 2 + hash2D(ri + f, ci) * 0.35;
        const leaf = new THREE.Mesh(bigLeafGeo, f % 2 === 0 ? leafMat : leafLightMat);
        leaf.rotation.y = a;
        leaf.rotation.z = 0.2 + (f % 3) * 0.14;
        crown.add(leaf);
      }
      tree.add(crown);
      anim.swayingLeaves.push({ obj: crown, phase: hash2D(cx, rz) * 6.2, amp: 0.045 });

      // Hanging green banana bunch + purple-maroon vazhaipoo blossom!
      const ba = hash2D(ci * 3, ri * 5) * Math.PI * 2;
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 6), stemMat);
      stalk.position.set(Math.cos(ba) * 0.35, h - 0.2, Math.sin(ba) * 0.35);
      stalk.rotation.z = -Math.cos(ba) * 0.45;
      tree.add(stalk);

      const bunch = new THREE.Group();
      bunch.position.set(Math.cos(ba) * 0.56, h - 0.65, Math.sin(ba) * 0.56);
      for (let tier = 0; tier < 3; tier++) {
        const ring = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18 - tier * 0.025, 0.15 - tier * 0.02, 0.2, 8),
          bananaGreenMat,
        );
        ring.position.y = -tier * 0.19;
        bunch.add(ring);
      }
      // Teardrop maroon-purple banana flower dangling below
      const flower = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 7), flowerMat);
      flower.rotation.x = Math.PI;
      flower.position.y = -0.78;
      bunch.add(flower);
      tree.add(bunch);

      // Young banana sucker beside base
      const sucker = new THREE.Group();
      sucker.position.set(0.45, 0, 0.3);
      for (let sl = 0; sl < 3; sl++) {
        const l = new THREE.Mesh(suckerLeafGeo, leafLightMat);
        l.rotation.y = sl * 2.1 + ri;
        l.rotation.z = 0.55;
        sucker.add(l);
      }
      tree.add(sucker);

      g.add(tree);

      // Small grass tufts along bed edges
      const tuft = new THREE.Mesh(grassGeo, grassMat);
      tuft.position.set(cx + 1.0, 0.34, rz + 0.95);
      tuft.scale.setScalar(0.8 + hash2D(cx, rz) * 0.5);
      g.add(tuft);
    });
  });

  // Hand water pump & stone trough on the east edge (matching Banana_tree reference photo!)
  const pumpX = 8.4;
  const pumpZ = 3.2;
  const trough = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 1.0), stoneMat);
  trough.position.set(pumpX, 0.48, pumpZ);
  g.add(trough);
  const troughWater = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.72), waterMat);
  troughWater.rotation.x = -Math.PI / 2;
  troughWater.position.set(pumpX, 0.77, pumpZ);
  g.add(troughWater);

  const pumpCol = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 1.35, 8), ironMat);
  pumpCol.position.set(pumpX - 0.85, 0.95, pumpZ);
  g.add(pumpCol);
  const pumpSpout = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.08), ironMat);
  pumpSpout.position.set(pumpX - 0.62, 1.3, pumpZ);
  g.add(pumpSpout);
  const pumpHandle = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.06, 0.06), ironMat);
  pumpHandle.position.set(pumpX - 1.15, 1.48, pumpZ);
  pumpHandle.rotation.z = -0.35;
  g.add(pumpHandle);

  // Corner wooden fence
  g.add(makeFenceRun(-10.0, -7.8, -3.5, -7.8, woodMat));
  g.add(makeFenceRun(-10.0, -7.8, -10.0, -1.8, woodMat));
  g.add(makeFenceRun(10.0, 7.8, 3.8, 7.8, woodMat));
  g.add(makeFenceRun(10.0, 7.8, 10.0, 1.8, woodMat));

  colliders.addBox(fx + pumpX, fz + pumpZ, 1.2, 0.8, 0, 'banana_pump');
  makeShadow(g, true, true);
  return g;
}

/**
 * 2. Mango Tree Farm matching Mago_tree_f5250280.jpeg:
 *    Grid of lush branching mango trees heavy with golden-yellow mangoes + fallen fruit on earthen soil,
 *    irrigation ditches, thatched wooden shed, stone well, blue water drums & corner wooden fence.
 */
function buildMangoFarm(
  tex: VillageTextures,
  anim: AnimatedFarmRefs,
  colliders: CollisionWorld,
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'farm_mango';
  const fx = FARM_LOCATIONS.mango.x;
  const fz = FARM_LOCATIONS.mango.z;
  const gy = getTerrainHeight(fx, fz);
  g.position.set(fx, gy, fz);

  const soilMat = new THREE.MeshStandardMaterial({ color: 0x8a5b38, roughness: 0.96 });
  const barkMat = new THREE.MeshStandardMaterial({ map: tex.treeBark, color: 0x5c3c24, roughness: 0.92 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x3f7529, roughness: 0.72 });
  const canopyBrightMat = new THREE.MeshStandardMaterial({ color: 0x5b8f30, roughness: 0.68 });
  const mangoGoldMat = new THREE.MeshStandardMaterial({ color: 0xf2b929, roughness: 0.38 });
  const mangoGreenMat = new THREE.MeshStandardMaterial({ color: 0x9ec12d, roughness: 0.42 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x588ca0,
    roughness: 0.16,
    metalness: 0.2,
    transparent: true,
    opacity: 0.85,
  });
  const thatchMat = new THREE.MeshStandardMaterial({ map: tex.palmThatch, roughness: 0.95 });
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlank, color: 0x765032, roughness: 0.88 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.graniteStone, color: 0x9e9a92, roughness: 0.86 });
  const drumBlueMat = new THREE.MeshStandardMaterial({ color: 0x2c6896, roughness: 0.48 });

  const pad = new THREE.Mesh(new THREE.BoxGeometry(21.5, 0.22, 18.0), soilMat);
  pad.position.y = 0.05;
  g.add(pad);

  // Straight irrigation water channels running north-south between tree columns
  [-5.2, 0.0].forEach((cx) => {
    const ch = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 17.2), waterMat);
    ch.rotation.x = -Math.PI / 2;
    ch.position.set(cx, 0.18, 0);
    g.add(ch);
  });

  const colXs = [-7.8, -2.6, 2.6];
  const rowZs = [-6.0, -2.0, 2.0, 6.0];
  const fruitGeo = new THREE.SphereGeometry(0.16, 8, 8);
  fruitGeo.scale(0.78, 1.18, 0.78);

  colXs.forEach((cx, ci) => {
    rowZs.forEach((rz, ri) => {
      const tree = new THREE.Group();
      const jx = (hash2D(ci * 11 + ri, 3.1) - 0.5) * 0.4;
      const jz = (hash2D(ci * 11 + ri, 4.7) - 0.5) * 0.4;
      tree.position.set(cx + jx, 0.16, rz + jz);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 2.3, 8), barkMat);
      trunk.position.y = 1.15;
      tree.add(trunk);

      const crown = new THREE.Group();
      crown.position.y = 2.85;
      const puffs: Array<[number, number, number, number]> = [
        [0, 0.65, 0, 1.55],
        [-0.95, 0.2, 0.45, 1.15],
        [0.95, 0.15, -0.35, 1.2],
        [0.35, 0.1, 0.92, 1.1],
        [-0.4, 0.22, -0.88, 1.12],
      ];
      puffs.forEach(([px, py, pz, r], idx) => {
        const p = new THREE.Mesh(
          new THREE.DodecahedronGeometry(r, 1),
          idx % 2 === 0 ? canopyMat : canopyBrightMat,
        );
        p.position.set(px, py, pz);
        p.scale.set(1.08, 0.84, 1.05);
        crown.add(p);
      });

      // Hanging ripe yellow-gold & green mangoes dangling under canopy
      for (let m = 0; m < 10; m++) {
        const a = (m / 10) * Math.PI * 2 + ci * 0.5;
        const rad = 1.05 + hash2D(m, ri + ci) * 0.65;
        const fruit = new THREE.Mesh(fruitGeo, m % 3 === 0 ? mangoGreenMat : mangoGoldMat);
        fruit.position.set(
          Math.cos(a) * rad,
          -0.38 - hash2D(ri, m) * 0.3,
          Math.sin(a) * rad,
        );
        crown.add(fruit);
      }
      tree.add(crown);
      anim.swayingLeaves.push({ obj: crown, phase: hash2D(cx, rz) * 6.0, amp: 0.028 });
      g.add(tree);

      // 2 fallen mangoes scattered beneath tree
      for (let f = 0; f < 2; f++) {
        const fa = hash2D(ci + f, ri * 3) * Math.PI * 2;
        const fr = 0.85 + hash2D(f * 4, ci) * 0.95;
        const fm = new THREE.Mesh(fruitGeo, f === 0 ? mangoGoldMat : mangoGreenMat);
        fm.rotation.z = Math.PI * 0.42;
        fm.position.set(cx + Math.cos(fa) * fr, 0.25, rz + Math.sin(fa) * fr);
        g.add(fm);
      }
    });
  });

  // Rustic thatched shed + blue water drums + stone well on east side (matching Mago_tree photo!)
  const shed = makeFarmShed(thatchMat, woodMat);
  shed.position.set(7.8, 0.16, -2.5);
  shed.rotation.y = Math.PI / 2;
  g.add(shed);
  colliders.addBox(fx + 7.8, fz - 2.5, 1.9, 2.3, 0, 'mango_shed');

  [[6.9, -3.5], [7.9, -3.6]].forEach(([bx, bz]) => {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.88, 10), drumBlueMat);
    drum.position.set(bx, 0.6, bz);
    g.add(drum);
  });

  const well = makeStoneWell(stoneMat, woodMat, waterMat);
  well.position.set(7.6, 0.16, 2.8);
  g.add(well);
  colliders.addCircle(fx + 7.6, fz + 2.8, 1.35, 'mango_well');

  // Corner wooden rails
  g.add(makeFenceRun(5.2, 8.2, 10.2, 8.2, woodMat));
  g.add(makeFenceRun(10.2, 8.2, 10.2, 1.2, woodMat));
  g.add(makeFenceRun(-10.2, -8.4, -4.0, -8.4, woodMat));

  makeShadow(g, true, true);
  return g;
}

/**
 * 3. Coconut Tree Farm matching Coconut_tree_a85e3d1f.jpeg:
 *    Tall curving ringed coconut palms with green coconut clusters, sandy brown soil,
 *    diagonal irrigation channel, thatched coconut hut piled with green coconuts,
 *    stone pulley well & wooden handcart.
 */
function buildCoconutFarm(
  tex: VillageTextures,
  anim: AnimatedFarmRefs,
  colliders: CollisionWorld,
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'farm_coconut';
  const fx = FARM_LOCATIONS.coconut.x;
  const fz = FARM_LOCATIONS.coconut.z;
  const gy = getTerrainHeight(fx, fz);
  g.position.set(fx, gy, fz);

  const soilMat = new THREE.MeshStandardMaterial({ color: 0xa26f43, roughness: 0.96 });
  const barkMat = new THREE.MeshStandardMaterial({ map: tex.treeBark, color: 0x807262, roughness: 0.92 });
  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x4b7d2b,
    roughness: 0.62,
    side: THREE.DoubleSide,
  });
  const cocoGreenMat = new THREE.MeshStandardMaterial({ color: 0x5c8b28, roughness: 0.54 });
  const cocoBrownMat = new THREE.MeshStandardMaterial({ color: 0x6b4b2a, roughness: 0.85 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x5d90a2,
    roughness: 0.16,
    metalness: 0.22,
    transparent: true,
    opacity: 0.86,
  });
  const thatchMat = new THREE.MeshStandardMaterial({ map: tex.palmThatch, roughness: 0.95 });
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlank, color: 0x765032, roughness: 0.88 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.graniteStone, color: 0x9c9890, roughness: 0.86 });

  const pad = new THREE.Mesh(new THREE.BoxGeometry(22.4, 0.22, 18.4), soilMat);
  pad.position.y = 0.05;
  g.add(pad);

  // Straight water irrigation channel cutting along the west-south grove
  const channel = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 17.6), waterMat);
  channel.rotation.x = -Math.PI / 2;
  channel.position.set(-4.2, 0.18, 0);
  g.add(channel);

  const spots: Array<[number, number, number, number]> = [
    [-8.2, -5.8, 0.96, 0.4], [-8.4, 0.2, 1.04, 1.9], [-7.8, 5.8, 0.92, 3.3],
    [-1.4, -6.2, 1.05, 0.8], [-1.0, -0.4, 0.98, 2.5], [-1.6, 5.6, 1.0, 4.2],
    [3.6, -5.6, 1.02, 5.1], [3.2, 5.8, 0.94, 1.3],
    [8.2, -5.6, 0.96, 2.8], [8.6, 5.2, 1.06, 0.2],
  ];

  spots.forEach(([px, pz, s, ang]) => {
    const palm = new THREE.Group();
    palm.position.set(px, 0.16, pz);
    palm.rotation.y = ang;

    const h = 8.4 * s;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.35 * s, h * 0.45, 0),
      new THREE.Vector3(0.92 * s, h, 0),
    ]);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.24 * s, 7, false), barkMat);
    palm.add(trunk);

    const crown = new THREE.Group();
    crown.position.set(0.92 * s, h, 0);

    for (let f = 0; f < 9; f++) {
      const a = (f / 9) * Math.PI * 2;
      const fc = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(Math.cos(a) * 1.75 * s, 0.72 * s, Math.sin(a) * 1.75 * s),
        new THREE.Vector3(Math.cos(a) * 3.4 * s, -0.88 * s, Math.sin(a) * 3.4 * s),
      ]);
      const fg = new THREE.TubeGeometry(fc, 6, 0.15 * s, 4, false);
      fg.scale(1, 0.36, 1);
      const frond = new THREE.Mesh(fg, frondMat);
      crown.add(frond);
    }

    // Lush cluster of green coconuts beneath crown
    for (let c = 0; c < 6; c++) {
      const ca = (c / 6) * Math.PI * 2;
      const coco = new THREE.Mesh(new THREE.SphereGeometry(0.19 * s, 7, 7), cocoGreenMat);
      coco.position.set(Math.cos(ca) * 0.36, -0.22 - (c % 2) * 0.18, Math.sin(ca) * 0.36);
      crown.add(coco);
    }

    palm.add(crown);
    anim.swayingPalms.push({ crown, phase: hash2D(px, pz) * 6.2 });
    g.add(palm);

    // Fallen coconuts around palm base
    const fc = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), cocoBrownMat);
    fc.position.set(px + 0.9, 0.3, pz + 0.6);
    g.add(fc);
  });

  // Thatched coconut storage hut + piles of fresh green coconuts (matching Coconut_tree photo!)
  const hut = makeFarmShed(thatchMat, woodMat);
  hut.position.set(7.6, 0.16, 0.2);
  hut.rotation.y = Math.PI / 2;
  g.add(hut);
  colliders.addBox(fx + 7.6, fz + 0.2, 1.8, 2.2, 0, 'coconut_hut');

  for (let p = 0; p < 14; p++) {
    const coco = new THREE.Mesh(new THREE.SphereGeometry(0.2, 7, 6), cocoGreenMat);
    const layer = p < 8 ? 0 : 1;
    const idx = p < 8 ? p : p - 8;
    coco.position.set(
      5.5 + (idx % 4) * 0.36,
      0.34 + layer * 0.28,
      1.6 + Math.floor(idx / 4) * 0.36,
    );
    g.add(coco);
  }

  // Stone well with wooden pulley beam
  const well = makeStoneWell(stoneMat, woodMat, waterMat);
  well.position.set(3.2, 0.16, 0.6);
  g.add(well);
  colliders.addCircle(fx + 3.2, fz + 0.6, 1.35, 'coconut_well');

  // Charming wooden handcart near the hut
  const cart = new THREE.Group();
  cart.position.set(6.4, 0.16, -3.5);
  cart.rotation.y = -0.35;
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 2.0), woodMat);
  bed.position.y = 0.56;
  cart.add(bed);
  [-0.78, 0.78].forEach((wx) => {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.12, 12), woodMat);
    wh.rotation.z = Math.PI / 2;
    wh.position.set(wx, 0.46, 0);
    cart.add(wh);
  });
  [-0.5, 0.5].forEach((hx) => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.2), woodMat);
    h.position.set(hx, 0.56, 1.45);
    cart.add(h);
  });
  g.add(cart);

  makeShadow(g, true, true);
  return g;
}

/**
 * 4. Dedicated Sugarcane Farm (Karumbu Thottam):
 *    Raised furrowed soil rows with shimmering irrigation ditches, dense segmented purple-green
 *    sugarcane stalks, billowing emerald ribbon leaves, stacked harvested cane bundles & wooden fence.
 */
function buildSugarcaneFarm(
  tex: VillageTextures,
  colliders: CollisionWorld,
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'farm_sugarcane';
  const fx = FARM_LOCATIONS.sugarcane.x;
  const fz = FARM_LOCATIONS.sugarcane.z;
  const gy = getTerrainHeight(fx, fz);
  g.position.set(fx, gy, fz);

  const soilMat = new THREE.MeshStandardMaterial({ color: 0x6b4b2f, roughness: 0.96 });
  const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x7a5436, roughness: 0.94 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x5c8ea1,
    roughness: 0.18,
    metalness: 0.2,
    transparent: true,
    opacity: 0.85,
  });
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlank, color: 0x744d2e, roughness: 0.88 });
  const stalkMat = new THREE.MeshStandardMaterial({ color: 0x5e8a38, roughness: 0.65 });
  const purpleStalkMat = new THREE.MeshStandardMaterial({ color: 0x6f435a, roughness: 0.68 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x4f9130,
    roughness: 0.68,
    side: THREE.DoubleSide,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(18.4, 0.2, 12.2), soilMat);
  base.position.y = 0.05;
  g.add(base);

  const water = new THREE.Mesh(new THREE.PlaneGeometry(17.6, 11.4), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.16;
  g.add(water);

  // 4 raised planting ridges packed with lush segmented sugarcane stalks
  const rowZs = [-4.2, -1.4, 1.4, 4.2];
  rowZs.forEach((rz) => {
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(17.0, 0.26, 1.85), ridgeMat);
    ridge.position.set(0, 0.2, rz);
    g.add(ridge);
  });

  const stalkGeo = new THREE.CylinderGeometry(0.055, 0.075, 3.85, 6);
  stalkGeo.translate(0, 1.92, 0);
  const leafGeo = new THREE.ConeGeometry(0.32, 1.55, 4);
  leafGeo.translate(0, 4.1, 0);

  const greenCount = 128;
  const purpleCount = 64;
  const greenInst = new THREE.InstancedMesh(stalkGeo, stalkMat, greenCount);
  const purpleInst = new THREE.InstancedMesh(stalkGeo, purpleStalkMat, purpleCount);
  const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, greenCount + purpleCount);

  const dummy = new THREE.Object3D();
  let gi = 0;
  let pi = 0;
  let li = 0;
  rowZs.forEach((rz, ri) => {
    for (let c = 0; c < 48; c++) {
      const tx = -7.8 + (c / 47) * 15.6 + (hash2D(c, ri) - 0.5) * 0.28;
      const tz = rz + (hash2D(ri, c) - 0.5) * 1.1;
      dummy.position.set(tx, 0.3, tz);
      dummy.rotation.set(
        (hash2D(c, ri + 2) - 0.5) * 0.12,
        hash2D(ri + 1, c) * Math.PI,
        (hash2D(c + 3, ri) - 0.5) * 0.12,
      );
      dummy.scale.setScalar(0.86 + hash2D(c, ri + 5) * 0.35);
      dummy.updateMatrix();
      if ((c + ri) % 3 === 0 && pi < purpleCount) {
        purpleInst.setMatrixAt(pi++, dummy.matrix);
      } else if (gi < greenCount) {
        greenInst.setMatrixAt(gi++, dummy.matrix);
      }
      leafInst.setMatrixAt(li++, dummy.matrix);
    }
  });
  greenInst.count = gi;
  purpleInst.count = pi;
  leafInst.count = li;
  greenInst.computeBoundingSphere();
  purpleInst.computeBoundingSphere();
  leafInst.computeBoundingSphere();
  g.add(greenInst, purpleInst, leafInst);

  // Stacked harvested Pongal sugarcane bundle near the eastern farm edge
  const bundle = new THREE.Group();
  bundle.position.set(9.1, 0.22, -2.5);
  bundle.rotation.z = 0.08;
  for (let b = 0; b < 7; b++) {
    const ba = (b / 7) * Math.PI * 2;
    const cane = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.07, 2.7, 6),
      b % 2 === 0 ? purpleStalkMat : stalkMat,
    );
    cane.position.set(Math.cos(ba) * 0.14, 1.35, Math.sin(ba) * 0.14);
    bundle.add(cane);
  }
  const tie = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.025, 5, 12),
    new THREE.MeshStandardMaterial({ color: 0xc99c4a, roughness: 0.9 }),
  );
  tie.rotation.x = Math.PI / 2;
  tie.position.y = 1.2;
  bundle.add(tie);
  g.add(bundle);

  // Corner wooden rails
  g.add(makeFenceRun(-9.0, -6.0, -3.0, -6.0, woodMat));
  g.add(makeFenceRun(9.0, 6.0, 3.0, 6.0, woodMat));
  colliders.addCircle(fx + 9.1, fz - 2.5, 0.6, 'sugarcane_bundle');

  makeShadow(g, true, true);
  return g;
}

export function buildTreeFarms(
  tex: VillageTextures,
  anim: AnimatedFarmRefs,
  colliders: CollisionWorld,
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'tamil_tree_farms';
  root.add(buildBananaFarm(tex, anim, colliders));
  root.add(buildMangoFarm(tex, anim, colliders));
  root.add(buildCoconutFarm(tex, anim, colliders));
  root.add(buildSugarcaneFarm(tex, colliders));
  return root;
}
