import * as THREE from 'three';
import { TEMPLE_TERRACE, VILLAGE_NPCS } from '../constants';
import { MAIN_ROAD_CURVE, getTerrainHeight } from '../terrain';
import type { VillageTextures } from '../textures';
import type { NpcDef } from '../types';

export interface PlayerRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  shadow: THREE.Mesh;
}

export interface AnimatedNpc {
  def: NpcDef;
  group: THREE.Group;
  armR: THREE.Group;
  head: THREE.Group;
  phase: number;
}

export interface AnimatedCow {
  group: THREE.Group;
  head: THREE.Group;
  tail: THREE.Group;
  phase: number;
}

export interface AnimatedBird {
  group: THREE.Group;
  phase: number;
  originX: number;
  originZ: number;
}

export interface BullockCartActor {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  progress: number;
  speed: number;
}

function makeContactShadow(tex: VillageTextures, radius: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({
      map: tex.contactShadow,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.04;
  return m;
}

/** Shared expressive sculpted human head with nose, ears, eyes, eyebrows & mouth */
function buildSculptedHead(
  skinMat: THREE.Material,
  hairMat: THREE.Material,
  style: 'curly_hero' | 'short' | 'woman_bun' | 'elder' | 'priest' | 'sister' | 'imam',
): THREE.Group {
  const head = new THREE.Group();

  // Slightly elongated rounded skull + gentle jaw taper
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.185, 18, 16), skinMat);
  skull.scale.set(0.88, 1.06, 0.94);
  skull.castShadow = true;
  head.add(skull);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), skinMat);
  jaw.scale.set(0.95, 0.85, 0.86);
  jaw.position.set(0, -0.075, 0.045);
  head.add(jaw);

  // Ears
  [-0.165, 0.165].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
    ear.scale.set(0.45, 1.0, 0.72);
    ear.position.set(ex, 0.0, -0.01);
    head.add(ear);
  });

  // Sculpted nose bridge
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.085, 6), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, -0.01, 0.175);
  head.add(nose);

  // Expressive eyes (sclera + dark brown iris + tiny catchlight)
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xfbf7f0, roughness: 0.25 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.18 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const browMat = new THREE.MeshStandardMaterial({ color: 0x1c1410, roughness: 0.8 });

  [-0.062, 0.062].forEach((ex) => {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.029, 10, 8), scleraMat);
    sclera.scale.set(1.05, 0.8, 0.55);
    sclera.position.set(ex, 0.028, 0.148);
    head.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), irisMat);
    iris.position.set(ex, 0.028, 0.161);
    head.add(iris);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), glintMat);
    glint.position.set(ex + 0.006, 0.036, 0.175);
    head.add(glint);

    // Expressive eyebrow arch
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.014, 0.018), browMat);
    brow.position.set(ex, 0.072, 0.152);
    brow.rotation.z = ex > 0 ? -0.1 : 0.1;
    head.add(brow);
  });

  // Gentle warm smile line
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.032, 0.007, 6, 10, Math.PI * 0.78),
    new THREE.MeshStandardMaterial({ color: 0x7b3e30, roughness: 0.65 }),
  );
  mouth.position.set(0, -0.072, 0.152);
  mouth.rotation.x = Math.PI;
  mouth.rotation.z = -Math.PI * 0.11;
  head.add(mouth);

  // Sacred vibhuti forehead mark for temple priest
  if (style === 'priest') {
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xfbf8f0 });
    for (let s = 0; s < 3; s++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.008, 0.008), stripeMat);
      bar.position.set(0, 0.105 + s * 0.016, 0.155);
      head.add(bar);
    }
    const tilak = new THREE.Mesh(
      new THREE.SphereGeometry(0.011, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xc92a22 }),
    );
    tilak.position.set(0, 0.095, 0.163);
    head.add(tilak);
  }

  // Hair / Headgear volume tailored to each archetype
  if (style === 'curly_hero') {
    // Lush curly dark brown-black hair faithfully matching the protagonist character sheet
    const baseCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.195, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
      hairMat,
    );
    baseCap.position.set(0, 0.03, -0.02);
    head.add(baseCap);

    const curlOffsets: Array<[number, number, number, number]> = [
      [0, 0.18, 0.04, 0.088],
      [-0.085, 0.16, 0.075, 0.076],
      [0.085, 0.16, 0.075, 0.076],
      [-0.135, 0.1, 0.02, 0.072],
      [0.135, 0.1, 0.02, 0.072],
      [-0.04, 0.15, 0.135, 0.06],
      [0.055, 0.14, 0.13, 0.056],
      [0, 0.15, -0.1, 0.092],
      [-0.1, 0.11, -0.12, 0.082],
      [0.1, 0.11, -0.12, 0.082],
      [-0.07, 0.01, -0.15, 0.078],
      [0.07, 0.01, -0.15, 0.078],
      [0, -0.02, -0.16, 0.075],
    ];
    curlOffsets.forEach(([cx, cy, cz, r]) => {
      const curl = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), hairMat);
      curl.position.set(cx, cy, cz);
      curl.castShadow = true;
      head.add(curl);
    });
  } else if (style === 'imam') {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.168, 0.175, 0.12, 16),
      new THREE.MeshStandardMaterial({ color: 0xf8f6f0, roughness: 0.78 }),
    );
    cap.position.set(0, 0.14, -0.01);
    head.add(cap);
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), hairMat);
    beard.scale.set(0.92, 0.85, 0.72);
    beard.position.set(0, -0.11, 0.06);
    head.add(beard);
  } else if (style === 'sister') {
    const veilMat = new THREE.MeshStandardMaterial({ color: 0x2a3342, roughness: 0.85 });
    const veil = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.72),
      veilMat,
    );
    veil.position.set(0, 0.03, -0.04);
    head.add(veil);
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.175, 0.022, 6, 16, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xf7f5ee, roughness: 0.8 }),
    );
    band.position.set(0, 0.08, 0.04);
    band.rotation.x = 0.25;
    head.add(band);
  } else if (style === 'woman_bun') {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.192, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat,
    );
    cap.position.set(0, 0.03, -0.02);
    head.add(cap);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), hairMat);
    bun.position.set(0, -0.02, -0.19);
    head.add(bun);
    // Fragrant jasmine flower garland (mallipoo) wrapped around hair bun
    const jasmine = new THREE.Mesh(
      new THREE.TorusGeometry(0.092, 0.026, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.7 }),
    );
    jasmine.position.set(0, -0.02, -0.175);
    head.add(jasmine);
  } else {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.192, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat,
    );
    cap.position.set(0, 0.035, -0.02);
    head.add(cap);
    if (style === 'elder') {
      const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.024, 0.028), hairMat);
      mustache.position.set(0, -0.042, 0.16);
      head.add(mustache);
    }
  }

  return head;
}

/** Articulated composite Protagonist faithfully matching the user's character sheet */
export function buildPlayerRig(tex: VillageTextures): PlayerRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xa66e43, roughness: 0.62 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x201510, roughness: 0.8 });
  const shirtMat = new THREE.MeshStandardMaterial({
    map: tex.cottonWeave,
    bumpMap: tex.cottonBump,
    bumpScale: 0.015,
    color: 0xf4ead6,
    roughness: 0.84,
  });
  const veshtiMat = new THREE.MeshStandardMaterial({
    map: tex.veshtiKasavu,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xe0a532, roughness: 0.55 });
  const leatherMat = new THREE.MeshStandardMaterial({
    map: tex.leatherGrain,
    bumpMap: tex.leatherBump,
    bumpScale: 0.025,
    color: 0x8a522b,
    roughness: 0.62,
  });
  const darkLeatherMat = new THREE.MeshStandardMaterial({
    map: tex.leatherGrain,
    color: 0x5c341a,
    roughness: 0.68,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xdba93b,
    metalness: 0.85,
    roughness: 0.25,
  });
  const gourdMat = new THREE.MeshStandardMaterial({ color: 0x9e592c, roughness: 0.48 });

  // Tapered athletic torso in collared cream cotton shirt
  const torsoGeo = new THREE.CylinderGeometry(0.245, 0.215, 0.56, 14);
  torsoGeo.scale(1.12, 1, 0.72);
  const torso = new THREE.Mesh(torsoGeo, shirtMat);
  torso.position.y = 1.24;
  torso.castShadow = true;
  body.add(torso);

  // Shirt waist hem flare
  const shirtHem = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.245, 0.14, 14), shirtMat);
  shirtHem.scale.set(1.1, 1, 0.72);
  shirtHem.position.y = 0.94;
  body.add(shirtHem);

  // Front button placket & small chest pocket
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.5, 0.02), shirtMat);
  placket.position.set(0, 1.25, 0.172);
  body.add(placket);
  for (let b = 0; b < 4; b++) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), goldTrimMat);
    btn.position.set(0, 1.42 - b * 0.12, 0.184);
    body.add(btn);
  }
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.018), shirtMat);
  pocket.position.set(-0.125, 1.32, 0.168);
  body.add(pocket);

  // Sculpted open shirt collar lapels & neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.1, 0.18, 10), skinMat);
  neck.position.y = 1.56;
  body.add(neck);

  const collarBack = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.032, 8, 16, Math.PI * 1.45), shirtMat);
  collarBack.rotation.x = Math.PI / 2;
  collarBack.rotation.z = Math.PI * 0.78;
  collarBack.position.set(0, 1.54, -0.01);
  body.add(collarBack);

  // Sculpted expressive head with curly dark hair
  const head = buildSculptedHead(skinMat, hairMat, 'curly_hero');
  head.position.set(0, 1.78, 0.01);
  body.add(head);

  // Traditional draped White Cotton Veshti with crisp Golden Kasavu border
  const veshtiTop = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.275, 0.68, 18), veshtiMat);
  veshtiTop.scale.set(1.06, 1, 0.78);
  veshtiTop.position.y = 0.62;
  veshtiTop.castShadow = true;
  body.add(veshtiTop);

  // Vertical crisp kasavu pleated front border fold
  const frontFold = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.68, 0.025), goldTrimMat);
  frontFold.position.set(0.02, 0.62, 0.215);
  body.add(frontFold);

  // Rolled knotted waist sash
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.036, 8, 20), shirtMat);
  sash.scale.set(1.06, 0.8, 1);
  sash.rotation.x = Math.PI / 2;
  sash.position.y = 0.94;
  body.add(sash);

  // Cross-body brown leather shoulder strap (runs over right shoulder to left hip bag)
  const strapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.14, 1.53, 0.0),
    new THREE.Vector3(0.12, 1.38, 0.195),
    new THREE.Vector3(-0.08, 1.08, 0.215),
    new THREE.Vector3(-0.27, 0.88, 0.06),
    new THREE.Vector3(-0.18, 1.12, -0.19),
    new THREE.Vector3(0.14, 1.53, -0.02),
  ]);
  const strap = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 22, 0.028, 6, true), darkLeatherMat);
  strap.castShadow = true;
  body.add(strap);

  // Sculpted brown leather satchel shoulder bag on left hip
  const bag = new THREE.Group();
  bag.position.set(-0.29, 0.88, -0.02);
  bag.rotation.z = -0.1;
  const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.27, 0.3), leatherMat);
  bagBody.castShadow = true;
  bag.add(bagBody);
  const bagFlap = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.14, 0.31), darkLeatherMat);
  bagFlap.position.set(-0.012, 0.075, 0);
  bag.add(bagFlap);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.05), brassMat);
  buckle.position.set(-0.1, 0.01, 0);
  bag.add(buckle);
  body.add(bag);

  // Hanging terracotta/brown Water Gourd at right hip (from Key Gear on sheet!)
  const gourdProfile = [
    new THREE.Vector2(0.005, 0),
    new THREE.Vector2(0.085, 0.05),
    new THREE.Vector2(0.095, 0.12),
    new THREE.Vector2(0.042, 0.19),
    new THREE.Vector2(0.062, 0.24),
    new THREE.Vector2(0.028, 0.29),
    new THREE.Vector2(0.032, 0.33),
  ];
  const gourd = new THREE.Mesh(new THREE.LatheGeometry(gourdProfile, 12), gourdMat);
  gourd.position.set(0.28, 0.72, 0.04);
  gourd.rotation.z = 0.2;
  gourd.castShadow = true;
  body.add(gourd);

  // Articulated muscular/lean arms with folded short-sleeve cuffs
  const makeArm = (side: -1 | 1, withStick = false) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.31, 1.47, 0);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.084, 0.26, 10), shirtMat);
    sleeve.position.y = -0.11;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.014, 6, 12), shirtMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.23;
    pivot.add(cuff);

    const upperSkin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.06, 0.24, 10), skinMat);
    upperSkin.position.y = -0.34;
    upperSkin.castShadow = true;
    pivot.add(upperSkin);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.048, 0.26, 10), skinMat);
    forearm.position.set(0, -0.55, 0.02);
    forearm.rotation.x = -0.08;
    forearm.castShadow = true;
    pivot.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), skinMat);
    hand.scale.set(0.75, 1.05, 0.9);
    hand.position.set(0, -0.69, 0.04);
    pivot.add(hand);

    if (withStick) {
      // Natural wooden walking stick held loosely in right hand (Key Gear item!)
      const stick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.018, 1.38, 8),
        new THREE.MeshStandardMaterial({ map: tex.woodPlank, color: 0x6f4726, roughness: 0.85 }),
      );
      stick.position.set(0.04, -0.78, 0.14);
      stick.rotation.x = 0.24;
      stick.castShadow = true;
      pivot.add(stick);
    }

    body.add(pivot);
    return pivot;
  };
  const armL = makeArm(-1, false);
  const armR = makeArm(1, true);

  // Articulated bare lower legs/ankles emerging beneath the veshti + brown leather sandals
  const makeLeg = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.12, 0.34, 0);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.056, 0.28, 10), skinMat);
    calf.position.y = -0.14;
    calf.castShadow = true;
    pivot.add(calf);

    // Bare foot
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.25), skinMat);
    foot.position.set(0, -0.28, 0.055);
    pivot.add(foot);

    // Traditional leather sandal (chappal) sole & cross straps
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.026, 0.275), darkLeatherMat);
    sole.position.set(0, -0.32, 0.058);
    sole.castShadow = true;
    pivot.add(sole);

    const strap1 = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.011, 6, 10, Math.PI), leatherMat);
    strap1.position.set(0, -0.29, 0.06);
    pivot.add(strap1);

    body.add(pivot);
    return pivot;
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  const shadow = makeContactShadow(tex, 0.78);
  root.add(shadow);

  return { root, body, head, armL, armR, legL, legR, shadow };
}

/** Build all culturally authentic Tamil NPCs with sculpted faces & woven fabrics */
export function buildVillageNpcs(tex: VillageTextures): { group: THREE.Group; npcs: AnimatedNpc[] } {
  const group = new THREE.Group();
  const npcs: AnimatedNpc[] = [];

  VILLAGE_NPCS.forEach((def, idx) => {
    const npcGroup = new THREE.Group();
    const isOnTerrace = def.pos[0] > TEMPLE_TERRACE.minX && def.pos[1] < TEMPLE_TERRACE.maxZ;
    const gy = isOnTerrace ? TEMPLE_TERRACE.height + 0.05 : getTerrainHeight(def.pos[0], def.pos[1]);
    npcGroup.position.set(def.pos[0], gy, def.pos[1]);
    npcGroup.rotation.y = def.facing;

    const skinMat = new THREE.MeshStandardMaterial({ color: def.skinTone, roughness: 0.68 });
    const priMat = new THREE.MeshStandardMaterial({
      map: tex.cottonWeave,
      bumpMap: tex.cottonBump,
      bumpScale: 0.012,
      color: def.primaryColor,
      roughness: 0.82,
    });
    const secMat = new THREE.MeshStandardMaterial({
      color: def.secondaryColor,
      roughness: 0.76,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: def.archetype === 'elder_man' || def.archetype === 'imam' ? 0xd9d4c7 : 0x1c1512,
      roughness: 0.82,
    });
    const sandalMat = new THREE.MeshStandardMaterial({ color: 0x5c341a, roughness: 0.74 });

    // Lower garment (traditional pleated saree / veshti with kasavu border / habit)
    const lowerMat =
      def.archetype === 'woman_saree' || def.archetype === 'sister'
        ? priMat
        : new THREE.MeshStandardMaterial({
            map: tex.veshtiKasavu,
            color: def.primaryColor,
            roughness: 0.86,
          });
    const lower = new THREE.Mesh(
      new THREE.CylinderGeometry(
        def.archetype === 'woman_saree' || def.archetype === 'sister' ? 0.22 : 0.21,
        def.archetype === 'woman_saree' || def.archetype === 'sister' ? 0.36 : 0.27,
        0.92,
        16,
      ),
      lowerMat,
    );
    lower.scale.set(1.06, 1, 0.84);
    lower.position.y = 0.5;
    lower.castShadow = true;
    npcGroup.add(lower);

    // Zari / Kasavu bottom border trim for sarees
    if (def.archetype === 'woman_saree') {
      const border = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.025, 6, 18), secMat);
      border.scale.set(1.06, 0.84, 1);
      border.rotation.x = Math.PI / 2;
      border.position.y = 0.08;
      npcGroup.add(border);
    }

    // Tapered torso
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.225, 0.195, 0.54, 14),
      def.archetype === 'woman_saree' ? secMat : priMat,
    );
    torso.scale.set(1.1, 1, 0.74);
    torso.position.y = 1.2;
    torso.castShadow = true;
    npcGroup.add(torso);

    // Diagonal angavastram towel / saree pallu drape
    const drape = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.13, 0.34), secMat);
    drape.position.y = 1.44;
    drape.rotation.z = def.archetype === 'woman_saree' ? -0.35 : 0.08;
    npcGroup.add(drape);

    // Sandals
    [-0.1, 0.1].forEach((sx) => {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.23), sandalMat);
      foot.position.set(sx, 0.025, 0.04);
      npcGroup.add(foot);
    });

    // Sculpted neck & expressive head matching archetype
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.14, 10), skinMat);
    neck.position.y = 1.52;
    npcGroup.add(neck);

    const headStyle =
      def.archetype === 'woman_saree'
        ? 'woman_bun'
        : def.archetype === 'priest'
          ? 'priest'
          : def.archetype === 'sister'
            ? 'sister'
            : def.archetype === 'imam'
              ? 'imam'
              : def.archetype === 'elder_man'
                ? 'elder'
                : 'short';
    const head = buildSculptedHead(skinMat, hairMat, headStyle);
    head.position.set(0, 1.72, 0.01);
    npcGroup.add(head);

    // Cross pendant for Sister Maria
    if (def.archetype === 'sister') {
      const brass = new THREE.MeshStandardMaterial({ color: 0xd9a83c, metalness: 0.8, roughness: 0.3 });
      const cv = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.015), brass);
      cv.position.set(0, 1.24, 0.185);
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.015), brass);
      ch.position.set(0, 1.27, 0.185);
      npcGroup.add(cv, ch);
    }

    // Left arm
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.56, 8), skinMat);
    armL.position.set(-0.29, 1.16, 0);
    npcGroup.add(armL);

    // Pivoted right waving arm
    const armR = new THREE.Group();
    armR.position.set(0.29, 1.42, 0);
    const armRM = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.54, 8), skinMat);
    armRM.position.y = -0.25;
    armR.add(armRM);
    const handR = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), skinMat);
    handR.position.y = -0.54;
    armR.add(handR);
    npcGroup.add(armR);

    // Subtle ground indicator ring matching kasavu gold
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.66, 0.78, 28),
      new THREE.MeshBasicMaterial({
        color: 0xe6ad38,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    npcGroup.add(ring);

    npcGroup.add(makeContactShadow(tex, 0.74));
    group.add(npcGroup);
    npcs.push({ def, group: npcGroup, armR, head, phase: idx * 1.1 });
  });

  return { group, npcs };
}

/** Sculpted organic Kangayam cow/ox builder (used in both cattle yard and bullock cart!) */
function buildSculptedOx(coatHex: number, hornPaintHex: number, scale = 1, withBell = true): {
  cow: THREE.Group;
  head: THREE.Group;
  tail: THREE.Group;
} {
  const cow = new THREE.Group();
  cow.scale.setScalar(scale);

  const coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x3b2f28, roughness: 0.65 });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0x47382b, roughness: 0.45 });
  const hornTipMat = new THREE.MeshStandardMaterial({ color: hornPaintHex, roughness: 0.4 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe0aa38, metalness: 0.82, roughness: 0.28 });

  // Blended sculpted rounded ribcage, barrel & hindquarters (no boxy cubes!)
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.58, 16, 14), coatMat);
  chest.scale.set(0.92, 0.96, 1.18);
  chest.position.set(0, 1.24, 0.42);
  chest.castShadow = true;
  cow.add(chest);

  const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.46, 1.15, 14), coatMat);
  belly.rotation.x = Math.PI / 2;
  belly.scale.set(0.96, 1, 0.98);
  belly.position.set(0, 1.2, -0.05);
  belly.castShadow = true;
  cow.add(belly);

  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.54, 16, 14), coatMat);
  rump.scale.set(0.9, 0.95, 1.08);
  rump.position.set(0, 1.22, -0.58);
  rump.castShadow = true;
  cow.add(rump);

  // Iconic Kangayam arched shoulder hump
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), coatMat);
  hump.scale.set(0.75, 1.15, 0.92);
  hump.position.set(0, 1.78, 0.56);
  cow.add(hump);

  // Curved neck + hanging dewlap skin fold
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.68, 12), coatMat);
  neck.position.set(0, 1.44, 0.96);
  neck.rotation.x = 0.68;
  cow.add(neck);

  const dewlap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), coatMat);
  dewlap.scale.set(0.38, 1.65, 1.1);
  dewlap.position.set(0, 1.18, 0.98);
  cow.add(dewlap);

  // Festive red neck collar & brass bell
  if (withBell) {
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.036, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xb82e24, roughness: 0.72 }),
    );
    collar.position.set(0, 1.38, 0.9);
    collar.rotation.x = 0.85;
    cow.add(collar);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), brassMat);
    bell.position.set(0, 1.02, 1.04);
    cow.add(bell);
  }

  // Articulated tapered head with muzzle, ears, eyes & sweeping Kangayam lyre horns
  const head = new THREE.Group();
  head.position.set(0, 1.56, 1.18);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), coatMat);
  skull.scale.set(0.86, 0.92, 1.18);
  skull.position.set(0, 0.04, 0.16);
  skull.castShadow = true;
  head.add(skull);

  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 0.34, 10), coatMat);
  snout.rotation.x = Math.PI * 0.56;
  snout.position.set(0, -0.05, 0.38);
  head.add(snout);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), darkMat);
  muzzle.scale.set(1.05, 0.78, 0.65);
  muzzle.position.set(0, -0.08, 0.52);
  head.add(muzzle);

  // Expressive dark eyes & drooping ears
  [-0.175, 0.175].forEach((sx) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), darkMat);
    eye.position.set(sx, 0.1, 0.2);
    head.add(eye);

    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 6), coatMat);
    ear.position.set(sx * 1.4, 0.1, 0.04);
    ear.rotation.z = sx > 0 ? -1.15 : 1.15;
    head.add(ear);

    // Sweeping curved Kangayam lyre horns with festive Pongal painted tip!
    const hCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.75, 0.22, 0.1),
      new THREE.Vector3(sx * 1.35, 0.38, 0.04),
      new THREE.Vector3(sx * 1.28, 0.62, 0.16),
    ]);
    const horn = new THREE.Mesh(new THREE.TubeGeometry(hCurve, 10, 0.038, 7, false), hornMat);
    head.add(horn);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.14, 7), hornTipMat);
    tip.position.set(sx * 1.26, 0.67, 0.19);
    tip.rotation.x = 0.25;
    head.add(tip);
  });
  cow.add(head);

  // Sculpted upper & lower legs with hooves
  [[-0.31, 0.56], [0.31, 0.56], [-0.31, -0.6], [0.31, -0.6]].forEach(([lx, lz]) => {
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.082, 0.5, 10), coatMat);
    upper.position.set(lx, 0.72, lz);
    upper.castShadow = true;
    cow.add(upper);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.06, 0.44, 10), coatMat);
    lower.position.set(lx, 0.28, lz);
    lower.castShadow = true;
    cow.add(lower);

    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.09, 8), darkMat);
    hoof.position.set(lx, 0.045, lz);
    cow.add(hoof);
  });

  // Tufted tail
  const tail = new THREE.Group();
  tail.position.set(0, 1.4, -1.08);
  const tShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.88, 6), coatMat);
  tShaft.position.y = -0.42;
  tail.add(tShaft);
  const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 6), darkMat);
  tuft.rotation.x = Math.PI;
  tuft.position.y = -0.88;
  tail.add(tuft);
  cow.add(tail);

  return { cow, head, tail };
}

/** H: Kangayam Cows/Oxen, Calf, Roosters & Hens in the paddock */
export function buildLivestock(tex: VillageTextures): {
  group: THREE.Group;
  cows: AnimatedCow[];
  poultry: AnimatedBird[];
} {
  const group = new THREE.Group();
  const cows: AnimatedCow[] = [];
  const poultry: AnimatedBird[] = [];

  const placeCow = (x: number, z: number, rotY: number, coatHex: number, hornPaint: number, scale = 1) => {
    const built = buildSculptedOx(coatHex, hornPaint, scale, true);
    built.cow.position.set(x, getTerrainHeight(x, z), z);
    built.cow.rotation.y = rotY;
    built.cow.add(makeContactShadow(tex, 1.25 * scale));
    group.add(built.cow);
    cows.push({ group: built.cow, head: built.head, tail: built.tail, phase: x * 0.4 + z * 0.3 });
  };

  placeCow(63, 45.5, 0.8, 0xf2ece0, 0xc93226, 1.0);
  placeCow(71, 46.5, -1.1, 0x7c4b2c, 0xf0b429, 1.06);
  placeCow(68, 52, 2.3, 0xe8e0d0, 0xe8b443, 0.68); // calf
  placeCow(56, 48.5, 1.6, 0xebe5d8, 0x268255, 0.98);

  // Sculpted Roosters & Hens pecking in the sunlit straw yard
  const legMat = new THREE.MeshStandardMaterial({ color: 0xe6a832, roughness: 0.6 });
  const combMat = new THREE.MeshStandardMaterial({ color: 0xc92622, roughness: 0.55 });
  const createChicken = (x: number, z: number, colorHex: number, isRooster: boolean) => {
    const ch = new THREE.Group();
    ch.position.set(x, getTerrainHeight(x, z), z);
    ch.rotation.y = x * 1.3;

    const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.82 });
    const breast = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), bodyMat);
    breast.scale.set(0.84, 0.9, 1.32);
    breast.position.set(0, 0.34, 0);
    breast.castShadow = true;
    ch.add(breast);

    // Folded layered wing ovals
    [-0.15, 0.15].forEach((wx) => {
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), bodyMat);
      wing.scale.set(0.32, 0.72, 1.15);
      wing.position.set(wx, 0.36, -0.02);
      ch.add(wing);
    });

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.18, 8), bodyMat);
    neck.position.set(0, 0.48, 0.16);
    ch.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bodyMat);
    head.position.set(0, 0.58, 0.21);
    ch.add(head);

    if (isRooster) {
      const comb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), combMat);
      comb.scale.set(0.42, 1.25, 1.45);
      comb.position.set(0, 0.68, 0.21);
      ch.add(comb);
      const wattle = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), combMat);
      wattle.position.set(0, 0.5, 0.28);
      ch.add(wattle);
      // Curved iridescent sickle tail feathers
      const tMat = new THREE.MeshStandardMaterial({ color: 0x1e382b, roughness: 0.35, metalness: 0.28 });
      [-0.08, 0, 0.08].forEach((tx, idx) => {
        const arc = new THREE.CatmullRomCurve3([
          new THREE.Vector3(tx * 0.4, 0.42, -0.22),
          new THREE.Vector3(tx, 0.68 - Math.abs(idx - 1) * 0.06, -0.34),
          new THREE.Vector3(tx * 1.4, 0.54, -0.46),
        ]);
        ch.add(new THREE.Mesh(new THREE.TubeGeometry(arc, 8, 0.028, 5, false), tMat));
      });
    }

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.11, 5), legMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.56, 0.34);
    ch.add(beak);

    [-0.065, 0.065].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 5), legMat);
      leg.position.set(lx, 0.11, 0.0);
      ch.add(leg);
    });

    group.add(ch);
    poultry.push({ group: ch, phase: x * 0.9 + z * 0.5, originX: x, originZ: z });
  };

  createChicken(54, 53, 0xb85226, true);
  createChicken(56.5, 54.5, 0xf2e7d0, false);
  createChicken(58.2, 52.2, 0xd9a86c, false);
  createChicken(61.5, 54.8, 0x8f3f24, true);
  createChicken(63.5, 53.5, 0xf4eee0, false);

  return { group, cows, poultry };
}

/** F: Traditional rolling Bullock Cart (Maattu Vandi) pulled by sculpted Kangayam oxen */
export function buildBullockCart(tex: VillageTextures): BullockCartActor {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: tex.woodPlank,
    bumpMap: tex.woodBump,
    bumpScale: 0.02,
    roughness: 0.82,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x3b3834, metalness: 0.72, roughness: 0.42 });
  const thatchMat = new THREE.MeshStandardMaterial({
    map: tex.palmThatch,
    bumpMap: tex.thatchBump,
    bumpScale: 0.025,
    roughness: 0.92,
  });

  // Cart teak plank bed & side rails
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.22, 3.1), woodMat);
  bed.position.set(0, 0.92, 0);
  bed.castShadow = true;
  group.add(bed);
  [-0.86, 0.86].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.36, 2.9), woodMat);
    rail.position.set(rx, 1.18, -0.05);
    group.add(rail);
  });

  // Ribbed arched woven bamboo canopy hood
  const canopy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.96, 0.96, 2.45, 16, 1, false, 0, Math.PI),
    thatchMat,
  );
  canopy.rotation.z = Math.PI / 2;
  canopy.rotation.y = Math.PI / 2;
  canopy.position.set(0, 1.18, -0.2);
  canopy.castShadow = true;
  group.add(canopy);
  [-1.38, -0.2, 0.98].forEach((rz) => {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.97, 0.04, 6, 16, Math.PI), woodMat);
    rib.position.set(0, 1.18, rz);
    group.add(rib);
  });

  // Twin tall wooden spoked wheels with iron rim bands
  const wheelGeo = new THREE.TorusGeometry(0.78, 0.075, 8, 22);
  wheelGeo.rotateY(Math.PI / 2);
  const ironRimGeo = new THREE.TorusGeometry(0.84, 0.022, 6, 24);
  ironRimGeo.rotateY(Math.PI / 2);
  const wheels: THREE.Mesh[] = [];
  [-1.08, 1.08].forEach((wx) => {
    const w = new THREE.Mesh(wheelGeo, woodMat);
    w.position.set(wx, 0.82, -0.15);
    w.castShadow = true;
    w.add(new THREE.Mesh(ironRimGeo, ironMat));
    for (let s = 0; s < 6; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.5, 0.055), woodMat);
      spoke.rotation.x = (s * Math.PI) / 6;
      w.add(spoke);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 10), ironMat);
    hub.rotation.z = Math.PI / 2;
    w.add(hub);
    group.add(w);
    wheels.push(w);
  });

  // Yoke poles pulling paired sculpted Kangayam white oxen!
  const yoke = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 0.12), woodMat);
  yoke.position.set(0, 1.32, 3.05);
  group.add(yoke);
  [-0.78, 0.78].forEach((px, idx) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.2), woodMat);
    beam.position.set(px * 0.55, 1.08, 2.0);
    group.add(beam);

    const ox = buildSculptedOx(0xf2ece0, idx === 0 ? 0xd93226 : 0xf2b705, 0.78, true);
    ox.cow.position.set(px, 0, 2.75);
    group.add(ox.cow);
  });

  const p0 = MAIN_ROAD_CURVE.getPointAt(0.42);
  group.position.set(p0.x, getTerrainHeight(p0.x, p0.z), p0.z);

  return { group, wheels, progress: 0.42, speed: 0.017 };
}
