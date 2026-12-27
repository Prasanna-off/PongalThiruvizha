import * as THREE from 'three';
import { TEMPLE_TERRACE, VILLAGE_NPCS } from '../constants';
import { MAIN_ROAD_CURVE, getTerrainHeight } from '../terrain';
import type { VillageTextures } from '../textures';
import type { NpcDef } from '../types';
import {
  buildArchakar,
  buildBikeYouth,
  buildCattleOwner,
  buildElderPaati,
  buildGarlandWoman,
  buildImamAbdul,
  buildKolamGirl,
  buildMeenaGirl,
  buildMopedUncle,
  buildMustardSareeWoman,
  buildSisterMaria,
  buildSugarcaneFarmer,
  buildVillageThatha,
} from './castBuilders';

export interface PlayerRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  shadow: THREE.Mesh;
  isGlb?: boolean;
}

export interface AnimatedNpc {
  def: NpcDef;
  group: THREE.Group;
  visualRoot: THREE.Group;
  waveArm: THREE.Group;
  waveSign: 1 | -1;
  head: THREE.Group;
  phase: number;
  baseY: number;
  isGlb?: boolean;
}

export interface AnimatedCow {
  group: THREE.Group;
  head: THREE.Group;
  tail: THREE.Group;
  phase: number;
  scale?: number;
  isGlb?: boolean;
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

type HeadStyle =
  | 'city_hero'
  | 'kathiravan'
  | 'thatha_murugan'
  | 'short'
  | 'woman_bun'
  | 'elder'
  | 'priest'
  | 'sister'
  | 'imam';

/** Sculpted expressive human head tailored to the exact 360° video references */
function buildSculptedHead(
  skinMat: THREE.Material,
  hairMat: THREE.Material,
  style: HeadStyle,
): THREE.Group {
  const head = new THREE.Group();

  // Slightly elongated ovoid skull + strong sculpted jawline
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.184, 20, 18), skinMat);
  skull.scale.set(0.87, 1.06, 0.94);
  skull.castShadow = true;
  head.add(skull);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.132, 16, 12), skinMat);
  jaw.scale.set(style === 'kathiravan' ? 1.02 : 0.95, 0.85, 0.88);
  jaw.position.set(0, -0.078, 0.045);
  head.add(jaw);

  // Ears
  [-0.163, 0.163].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
    ear.scale.set(0.45, 1.0, 0.72);
    ear.position.set(ex, 0.0, -0.01);
    head.add(ear);
  });

  // Sculpted nose bridge
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.088, 7), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, -0.01, 0.176);
  head.add(nose);

  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xfbf7f0, roughness: 0.25 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x241710, roughness: 0.18 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const browMat =
    style === 'thatha_murugan'
      ? new THREE.MeshStandardMaterial({ color: 0x76736e, roughness: 0.85 })
      : new THREE.MeshStandardMaterial({ color: 0x1c1410, roughness: 0.82 });

  // Eyes & eyebrows (under dark sunglasses on City Guy)
  [-0.062, 0.062].forEach((ex) => {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), scleraMat);
    sclera.scale.set(1.05, 0.78, 0.52);
    sclera.position.set(ex, 0.028, 0.148);
    head.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), irisMat);
    iris.position.set(ex, 0.028, 0.16);
    head.add(iris);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), glintMat);
    glint.position.set(ex + 0.006, 0.036, 0.174);
    head.add(glint);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.016, 0.02), browMat);
    brow.position.set(ex, 0.072, 0.153);
    brow.rotation.z = ex > 0 ? -0.1 : 0.1;
    head.add(brow);
  });

  // Gentle mouth line
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.032, 0.007, 6, 10, Math.PI * 0.78),
    new THREE.MeshStandardMaterial({ color: 0x783e30, roughness: 0.65 }),
  );
  mouth.position.set(0, -0.076, 0.15);
  mouth.rotation.x = Math.PI;
  mouth.rotation.z = -Math.PI * 0.11;
  head.add(mouth);

  // Sacred forehead vibhuti for temple priest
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

  if (style === 'city_hero') {
    // CITY GUY (from city_guy__hero__6a222a45.mp4):
    // Textured swept-back modern dark hair + neat short beard/stubble + sleek dark sunglasses
    const baseCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat,
    );
    baseCap.position.set(0, 0.036, -0.02);
    head.add(baseCap);

    // Swept-back pompadour volume crest matching turntable side/back views
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.25), hairMat);
    crest.scale.set(1.0, 0.92, 1.0);
    crest.position.set(0, 0.175, -0.015);
    crest.rotation.x = -0.18;
    crest.castShadow = true;
    head.add(crest);

    const waveFront = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), hairMat);
    waveFront.scale.set(1.05, 0.55, 0.85);
    waveFront.position.set(0.015, 0.175, 0.085);
    waveFront.rotation.z = -0.12;
    head.add(waveFront);

    const nape = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), hairMat);
    nape.scale.set(0.96, 0.92, 0.72);
    nape.position.set(0, 0.01, -0.115);
    head.add(nape);

    // Neat trimmed short beard & mustache
    const beardMat = new THREE.MeshStandardMaterial({ color: 0x241a15, roughness: 0.9 });
    const beardJaw = new THREE.Mesh(
      new THREE.SphereGeometry(0.137, 14, 10, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.45),
      beardMat,
    );
    beardJaw.scale.set(0.95, 0.88, 0.9);
    beardJaw.position.set(0, -0.072, 0.045);
    head.add(beardJaw);

    const heroStache = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.018, 0.024), beardMat);
    heroStache.position.set(0, -0.052, 0.162);
    head.add(heroStache);

    // Sleek dark aviator/wayfarer sunglasses with metallic frame bridge
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x161618,
      metalness: 0.68,
      roughness: 0.25,
    });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x101318,
      metalness: 0.92,
      roughness: 0.08,
    });
    [-0.068, 0.068].forEach((lx) => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.064, 0.024), frameMat);
      frame.position.set(lx, 0.028, 0.174);
      head.add(frame);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.048, 0.028), lensMat);
      lens.position.set(lx, 0.028, 0.176);
      head.add(lens);
      // Side temple arm
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.016, 0.19), frameMat);
      arm.position.set(lx * 1.95, 0.036, 0.08);
      head.add(arm);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.014, 0.024), frameMat);
    bridge.position.set(0, 0.038, 0.176);
    head.add(bridge);
  } else if (style === 'kathiravan') {
    // KATHIRAVAN (from kathiravan__stadium_games_host__9dbd3c40.mp4):
    // Thick short wavy black hair + bold curled traditional mustache
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.192, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat,
    );
    cap.position.set(0, 0.035, -0.02);
    head.add(cap);

    const topWave = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), hairMat);
    topWave.scale.set(1.25, 0.52, 0.96);
    topWave.position.set(0, 0.175, 0.015);
    head.add(topWave);

    const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), hairMat);
    backHair.scale.set(0.95, 0.88, 0.72);
    backHair.position.set(0, 0.01, -0.115);
    head.add(backHair);

    // Classic thick curled mustache
    const stache = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.026, 0.03), hairMat);
    stache.position.set(0, -0.048, 0.164);
    head.add(stache);
    [-0.06, 0.06].forEach((sx) => {
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), hairMat);
      tip.position.set(sx, -0.042, 0.16);
      head.add(tip);
    });
  } else if (style === 'thatha_murugan') {
    // THATHA MURUGAN (from thatha_murugan_7be3852d.mp4):
    // Distinguished silver-gray swept-back thick hair + bushy handlebar silver mustache
    const silverHairMat = new THREE.MeshStandardMaterial({ color: 0xa4a29c, roughness: 0.82 });
    const darkTempleMat = new THREE.MeshStandardMaterial({ color: 0x5c5a55, roughness: 0.85 });

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.193, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      silverHairMat,
    );
    cap.position.set(0, 0.038, -0.02);
    head.add(cap);

    const crownSweep = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.25), silverHairMat);
    crownSweep.position.set(0, 0.17, -0.025);
    crownSweep.rotation.x = -0.16;
    head.add(crownSweep);

    [-0.14, 0.14].forEach((sx) => {
      const sideburn = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, 0.11), darkTempleMat);
      sideburn.position.set(sx, 0.02, 0.01);
      head.add(sideburn);
    });

    const backNape = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), darkTempleMat);
    backNape.scale.set(0.95, 0.88, 0.72);
    backNape.position.set(0, 0.01, -0.115);
    head.add(backNape);

    // Prominent bushy silver-gray traditional handlebar mustache
    const stache = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.032, 0.036), silverHairMat);
    stache.position.set(0, -0.052, 0.165);
    head.add(stache);
    [-0.072, 0.072].forEach((sx) => {
      const curl = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), silverHairMat);
      curl.position.set(sx, -0.062, 0.156);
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

/**
 * HERO: CITY GUY — rebuilt faithfully from `city_guy__hero__6a222a45.mp4`
 * Forest-green button-up shirt with rolled 3/4 sleeves, cream-gold kasavu angavastram
 * over LEFT shoulder, cream-gold kasavu veshti, dark double-buckle leather satchel on LEFT hip
 * with cross-body strap from RIGHT shoulder, dark sunglasses, beard, wristwatch, right-wrist kaapu, leather sandals.
 */
export function buildPlayerRig(tex: VillageTextures): PlayerRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xa26c42,
    roughness: 0.54,
    metalness: 0.02,
    bumpMap: tex.skinBump,
    bumpScale: 0.008,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x221712, roughness: 0.78 });
  const shirtGreenMat = new THREE.MeshStandardMaterial({
    map: tex.cottonWeave,
    bumpMap: tex.cottonBump,
    bumpScale: 0.018,
    color: 0x2e4d3a, // Authentic deep forest/olive green from reference video
    roughness: 0.8,
  });
  const veshtiMat = new THREE.MeshStandardMaterial({
    map: tex.veshtiKasavu,
    color: 0xf7f2e5,
    roughness: 0.84,
    side: THREE.DoubleSide,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xdca02e, roughness: 0.48 });
  const leatherMat = new THREE.MeshStandardMaterial({
    map: tex.leatherGrain,
    bumpMap: tex.leatherBump,
    bumpScale: 0.03,
    color: 0x764222,
    roughness: 0.58,
  });
  const darkLeatherMat = new THREE.MeshStandardMaterial({
    map: tex.leatherGrain,
    color: 0x4b2814,
    roughness: 0.62,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xdca93b,
    metalness: 0.85,
    roughness: 0.25,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3b4048,
    metalness: 0.85,
    roughness: 0.25,
  });

  // Lean athletic torso in deep green button-up shirt
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.21, 0.58, 16), shirtGreenMat);
  torso.scale.set(1.12, 1, 0.72);
  torso.position.y = 1.24;
  torso.castShadow = true;
  body.add(torso);

  const shirtHem = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.245, 0.14, 16), shirtGreenMat);
  shirtHem.scale.set(1.1, 1, 0.72);
  shirtHem.position.y = 0.94;
  body.add(shirtHem);

  // Open button placket
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.48, 0.02), shirtGreenMat);
  placket.position.set(0, 1.24, 0.172);
  body.add(placket);
  for (let b = 0; b < 4; b++) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), brassMat);
    btn.position.set(0, 1.4 - b * 0.115, 0.184);
    body.add(btn);
  }

  // Sculpted neck & open green collar
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.098, 0.18, 10), skinMat);
  neck.position.y = 1.56;
  body.add(neck);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.032, 8, 16, Math.PI * 1.45), shirtGreenMat);
  collar.rotation.x = Math.PI / 2;
  collar.rotation.z = Math.PI * 0.78;
  collar.position.set(0, 1.54, -0.01);
  body.add(collar);

  // Head matching City Guy video (swept dark hair, neat beard, sunglasses)
  const head = buildSculptedHead(skinMat, hairMat, 'city_hero');
  head.position.set(0, 1.78, 0.01);
  body.add(head);

  // Traditional folded cream-gold Angavastram (thundu) draped over LEFT shoulder (front + back!)
  const thunduMat = new THREE.MeshStandardMaterial({
    map: tex.cottonWeave,
    color: 0xf6eedb,
    roughness: 0.84,
    side: THREE.DoubleSide,
  });
  const thunduCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.17, 1.0, 0.18),
    new THREE.Vector3(0.16, 1.38, 0.175),
    new THREE.Vector3(0.155, 1.565, 0.0),
    new THREE.Vector3(0.16, 1.35, -0.175),
    new THREE.Vector3(0.17, 0.96, -0.18),
  ]);
  const thundu = new THREE.Mesh(new THREE.TubeGeometry(thunduCurve, 18, 0.068, 6, false), thunduMat);
  thundu.scale.set(1.2, 1.0, 0.52);
  thundu.castShadow = true;
  body.add(thundu);

  // Gold border trim along outer edge of angavastram
  const thunduGold = new THREE.Mesh(new THREE.TubeGeometry(thunduCurve, 18, 0.016, 6, false), goldTrimMat);
  thunduGold.position.set(0.068, 0, 0);
  thunduGold.scale.set(1.2, 1.0, 0.52);
  body.add(thunduGold);

  // Crisp White Cotton Veshti with golden kasavu borders wrapping ankles
  const veshtiTop = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.278, 0.72, 20), veshtiMat);
  veshtiTop.scale.set(1.06, 1, 0.78);
  veshtiTop.position.y = 0.58;
  veshtiTop.castShadow = true;
  body.add(veshtiTop);

  // Horizontal golden kasavu lower hem border matching turntable video
  const bottomKasavu = new THREE.Mesh(new THREE.TorusGeometry(0.268, 0.018, 6, 26), goldTrimMat);
  bottomKasavu.scale.set(1.06, 0.78, 1);
  bottomKasavu.rotation.x = Math.PI / 2;
  bottomKasavu.position.y = 0.26;
  body.add(bottomKasavu);

  // Vertical crisp kasavu front border hem stripe
  const frontFold = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.72, 0.025), goldTrimMat);
  frontFold.position.set(0.08, 0.58, 0.212);
  body.add(frontFold);

  // Diagonal brown leather cross-body strap (from RIGHT shoulder across chest & back to LEFT hip)
  const strapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.15, 1.54, 0.0),
    new THREE.Vector3(-0.08, 1.32, 0.198),
    new THREE.Vector3(0.14, 1.06, 0.21),
    new THREE.Vector3(0.29, 0.88, 0.04),
    new THREE.Vector3(0.15, 1.15, -0.195),
    new THREE.Vector3(-0.15, 1.54, -0.02),
  ]);
  const strap = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 22, 0.026, 6, true), darkLeatherMat);
  strap.castShadow = true;
  body.add(strap);

  // Distressed brown double-buckle leather satchel hanging at LEFT hip (exact video match!)
  const bag = new THREE.Group();
  bag.position.set(0.305, 0.88, -0.02);
  bag.rotation.z = 0.12;
  const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.28, 0.34), leatherMat);
  bagBody.castShadow = true;
  bag.add(bagBody);
  const bagFlap = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.14, 0.35), darkLeatherMat);
  bagFlap.position.set(0.012, 0.08, 0);
  bag.add(bagFlap);
  [-0.095, 0.095].forEach((bz) => {
    const bStrap = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.2, 0.036), darkLeatherMat);
    bStrap.position.set(0.098, 0.02, bz);
    bag.add(bStrap);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.046, 0.048), brassMat);
    buckle.position.set(0.104, -0.035, bz);
    bag.add(buckle);
  });
  body.add(bag);

  // Articulated arms with rolled-up 3/4 green sleeves
  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.31, 1.47, 0);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.08, 0.34, 12), shirtGreenMat);
    sleeve.position.y = -0.15;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    // Rolled sleeve cuff just below elbow
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 8, 12), shirtGreenMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.31;
    pivot.add(cuff);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.048, 0.34, 10), skinMat);
    forearm.position.set(0, -0.49, 0.015);
    forearm.rotation.x = -0.06;
    forearm.castShadow = true;
    pivot.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), skinMat);
    hand.scale.set(0.75, 1.05, 0.9);
    hand.position.set(0, -0.68, 0.032);
    pivot.add(hand);

    if (side === 1) {
      // Left-side screen / character's LEFT wrist: sleek dark steel wristwatch
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.01, 6, 12), steelMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, -0.6, 0.025);
      pivot.add(band);
      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.016, 12), steelMat);
      dial.rotation.z = Math.PI / 2;
      dial.position.set(0.048, -0.6, 0.025);
      pivot.add(dial);
    } else {
      // Character's RIGHT wrist: thin gold/copper kaapu bracelet
      const kaapu = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.01, 6, 12), brassMat);
      kaapu.rotation.x = Math.PI / 2;
      kaapu.position.set(0, -0.59, 0.025);
      pivot.add(kaapu);
    }

    body.add(pivot);
    return pivot;
  };
  const armR = makeArm(-1); // character's right arm (-X when facing +Z)
  const armL = makeArm(1);  // character's left arm (+X when facing +Z)

  // Articulated bare ankles + strapped brown leather sandals
  const makeLeg = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.125, 0.34, 0);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.056, 0.28, 10), skinMat);
    calf.position.y = -0.14;
    calf.castShadow = true;
    pivot.add(calf);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.058, 0.25), skinMat);
    foot.position.set(0, -0.28, 0.055);
    pivot.add(foot);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.026, 0.275), darkLeatherMat);
    sole.position.set(0, -0.32, 0.058);
    sole.castShadow = true;
    pivot.add(sole);

    const strap1 = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.012, 6, 10, Math.PI), leatherMat);
    strap1.position.set(0, -0.29, 0.06);
    pivot.add(strap1);

    const heelStrap = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.01, 6, 10, Math.PI), leatherMat);
    heelStrap.position.set(0, -0.29, -0.02);
    pivot.add(heelStrap);

    body.add(pivot);
    return pivot;
  };
  const legR = makeLeg(-1);
  const legL = makeLeg(1);

  const shadow = makeContactShadow(tex, 0.78);
  root.add(shadow);

  return { root, body, head, armL, armR, legL, legR, shadow };
}

/**
 * Dedicated THATHA MURUGAN builder matching `thatha_murugan_7be3852d.mp4`
 * Right hand rests cleanly on his ornate gold-handled wooden cane; left arm waves gently.
 */
function buildThathaMurugan(tex: VillageTextures, def: NpcDef): {
  group: THREE.Group;
  waveArm: THREE.Group;
  waveSign: 1 | -1;
  head: THREE.Group;
} {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({
    color: def.skinTone,
    roughness: 0.58,
    metalness: 0.02,
    bumpMap: tex.skinBump,
    bumpScale: 0.009,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    map: tex.cottonWeave,
    bumpMap: tex.cottonBump,
    bumpScale: 0.016,
    color: 0xf4ecda,
    roughness: 0.84,
  });
  const veshtiMat = new THREE.MeshStandardMaterial({
    map: tex.veshtiKasavu,
    color: 0xf7f0e2,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe2af3b, metalness: 0.85, roughness: 0.25 });
  const kasavuMat = new THREE.MeshStandardMaterial({ color: 0xd0922d, roughness: 0.52 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x6b4022, roughness: 0.72 });
  const caneWoodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlank, color: 0x5c361a, roughness: 0.72 });

  // Dignified senior torso in crisp cream short-sleeve collared cotton shirt
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.245, 0.6, 16), shirtMat);
  torso.scale.set(1.12, 1, 0.78);
  torso.position.y = 1.24;
  torso.castShadow = true;
  g.add(torso);

  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.252, 0.275, 0.16, 16), shirtMat);
  hem.scale.set(1.1, 1, 0.78);
  hem.position.y = 0.9;
  g.add(hem);

  // Open shirt collar & front button placket
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.03, 8, 16, Math.PI * 1.45), shirtMat);
  collar.rotation.x = Math.PI / 2;
  collar.rotation.z = Math.PI * 0.78;
  collar.position.set(0, 1.53, -0.01);
  g.add(collar);
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.48, 0.02), shirtMat);
  placket.position.set(0, 1.22, 0.19);
  g.add(placket);
  for (let b = 0; b < 3; b++) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), goldMat);
    btn.position.set(0, 1.32 - b * 0.12, 0.205);
    g.add(btn);
  }

  // Gold chain & small pendant resting on chest
  const chain = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.011, 6, 16, Math.PI * 1.1), goldMat);
  chain.position.set(0, 1.44, 0.13);
  chain.rotation.x = Math.PI * 0.72;
  g.add(chain);
  const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), goldMat);
  pendant.position.set(0, 1.33, 0.208);
  g.add(pendant);

  // Cream-gold folded angavastram over LEFT shoulder (+X local) with lower horizontal gold band
  const thunduCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.17, 0.92, 0.2),
    new THREE.Vector3(0.175, 1.42, 0.185),
    new THREE.Vector3(0.16, 1.56, 0.0),
    new THREE.Vector3(0.165, 1.38, -0.185),
    new THREE.Vector3(0.17, 0.96, -0.2),
  ]);
  const thundu = new THREE.Mesh(
    new THREE.TubeGeometry(thunduCurve, 18, 0.072, 6, false),
    new THREE.MeshStandardMaterial({ color: 0xe8d5ae, roughness: 0.85 }),
  );
  thundu.scale.set(1.18, 1, 0.54);
  thundu.castShadow = true;
  g.add(thundu);
  const thunduTrim = new THREE.Mesh(new THREE.TubeGeometry(thunduCurve, 18, 0.018, 6, false), kasavuMat);
  thunduTrim.position.x = 0.068;
  thunduTrim.scale.set(1.18, 1, 0.54);
  g.add(thunduTrim);
  const tipBand = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.036, 0.04), kasavuMat);
  tipBand.position.set(0.195, 0.96, 0.11);
  g.add(tipBand);

  // Ankle-length cream kasavu veshti + lower gold kasavu border
  const veshti = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.285, 0.86, 20), veshtiMat);
  veshti.scale.set(1.06, 1, 0.82);
  veshti.position.y = 0.5;
  veshti.castShadow = true;
  g.add(veshti);
  const veshtiBand = new THREE.Mesh(new THREE.TorusGeometry(0.278, 0.02, 6, 26), kasavuMat);
  veshtiBand.scale.set(1.06, 0.82, 1);
  veshtiBand.rotation.x = Math.PI / 2;
  veshtiBand.position.y = 0.12;
  g.add(veshtiBand);

  // Tan-brown leather sandals with upper straps
  [-0.12, 0.12].forEach((sx) => {
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.04, 0.28), leatherMat);
    sole.position.set(sx, 0.02, 0.04);
    g.add(sole);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 6, 10, Math.PI), leatherMat);
    strap.position.set(sx, 0.045, 0.06);
    g.add(strap);
  });

  // Neck & distinguished silver-gray haired head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.105, 0.16, 10), skinMat);
  neck.position.y = 1.56;
  g.add(neck);
  const head = buildSculptedHead(skinMat, new THREE.MeshStandardMaterial({ color: 0xa4a29c }), 'thatha_murugan');
  head.position.set(0, 1.74, 0.01);
  g.add(head);

  // Left arm (+X) with gold wristwatch & hand — free arm waves warmly
  const armL = new THREE.Group();
  armL.position.set(0.32, 1.46, 0);
  const slL = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.086, 0.26, 10), shirtMat);
  slL.position.y = -0.12;
  armL.add(slL);
  const skinL = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.4, 10), skinMat);
  skinL.position.y = -0.42;
  armL.add(skinL);
  const watch = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.012, 6, 12), goldMat);
  watch.rotation.x = Math.PI / 2;
  watch.position.y = -0.56;
  armL.add(watch);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.054, 8, 8), skinMat);
  handL.scale.set(0.76, 1.05, 0.92);
  handL.position.y = -0.64;
  armL.add(handL);
  g.add(armL);

  // Right arm (-X) resting firmly onto the ornate gold-handled wooden cane
  const armR = new THREE.Group();
  armR.position.set(-0.32, 1.46, 0);
  const slR = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.086, 0.26, 10), shirtMat);
  slR.position.y = -0.12;
  armR.add(slR);
  const skinR = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.36, 10), skinMat);
  skinR.position.set(-0.02, -0.35, 0.11);
  skinR.rotation.x = -0.56;
  armR.add(skinR);
  const bangle = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.011, 6, 12), goldMat);
  bangle.rotation.x = Math.PI / 2;
  bangle.position.set(-0.025, -0.43, 0.18);
  armR.add(bangle);
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), skinMat);
  handR.scale.set(0.85, 0.95, 1.05);
  handR.position.set(-0.03, -0.47, 0.22);
  armR.add(handR);
  g.add(armR);

  // Ornate carved wooden walking stick grounded straight below right hand
  const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.02, 0.96, 10), caneWoodMat);
  cane.position.set(-0.35, 0.48, 0.22);
  cane.castShadow = true;
  g.add(cane);
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.019, 0.06, 8), goldMat);
  ferrule.position.set(-0.35, 0.03, 0.22);
  g.add(ferrule);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.022, 8, 12, Math.PI * 1.15), goldMat);
  handle.position.set(-0.35, 0.97, 0.19);
  handle.rotation.y = Math.PI / 2;
  g.add(handle);

  return { group: g, waveArm: armL, waveSign: 1, head };
}

/**
 * Dedicated KATHIRAVAN (Stadium Games Host) matching `kathiravan__stadium_games_host__9dbd3c40.mp4`
 * Bare-chested athletic muscular build, black cord pendant, saffron-orange tucked-up veshti,
 * red right-wrist sacred kayiru band, barefoot!
 */
function buildKathiravan(tex: VillageTextures, def: NpcDef): {
  group: THREE.Group;
  waveArm: THREE.Group;
  waveSign: 1 | -1;
  head: THREE.Group;
} {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({
    color: def.skinTone,
    roughness: 0.52,
    metalness: 0.02,
    bumpMap: tex.skinBump,
    bumpScale: 0.008,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1e1612, roughness: 0.8 });
  const orangeDhotiMat = new THREE.MeshStandardMaterial({
    map: tex.cottonWeave,
    bumpMap: tex.cottonBump,
    bumpScale: 0.02,
    color: 0xec5a14, // Exact vibrant saffron-orange from reference video
    roughness: 0.82,
    side: THREE.DoubleSide,
  });
  const redBandMat = new THREE.MeshStandardMaterial({ color: 0xd9261c, roughness: 0.7 });
  const cordMat = new THREE.MeshStandardMaterial({ color: 0x1b1918, roughness: 0.85 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xd9d6ce, metalness: 0.82, roughness: 0.25 });

  // Muscular bare-chested upper torso (sculpted broad chest, deltoids, tapered waist)
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.215, 0.54, 16), skinMat);
  chest.scale.set(1.18, 1, 0.76);
  chest.position.y = 1.3;
  chest.castShadow = true;
  g.add(chest);

  // Subtle sculpted pec & core abdominal contours
  [-0.118, 0.118].forEach((px) => {
    const pec = new THREE.Mesh(new THREE.SphereGeometry(0.118, 12, 10), skinMat);
    pec.scale.set(1.05, 0.72, 0.54);
    pec.position.set(px, 1.39, 0.145);
    g.add(pec);
    for (let ab = 0; ab < 2; ab++) {
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), skinMat);
      core.scale.set(0.95, 0.72, 0.44);
      core.position.set(px * 0.42, 1.2 - ab * 0.1, 0.165);
      g.add(core);
    }
  });

  // Black sacred necklace cord + silver pendant (thaayathu)
  const cord = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.009, 6, 16, Math.PI * 1.1), cordMat);
  cord.position.set(0, 1.48, 0.125);
  cord.rotation.x = Math.PI * 0.68;
  g.add(cord);
  const pendant = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.042, 8), silverMat);
  pendant.position.set(0, 1.38, 0.214);
  g.add(pendant);

  // Vibrant saffron-orange folded-up dhoti (kattu style ending mid-calf)
  const waistRoll = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.058, 8, 20), orangeDhotiMat);
  waistRoll.scale.set(1.06, 0.8, 1);
  waistRoll.rotation.x = Math.PI / 2;
  waistRoll.position.y = 1.02;
  g.add(waistRoll);

  [-0.14, 0.14].forEach((lx) => {
    const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.135, 0.55, 14), orangeDhotiMat);
    drape.position.set(lx, 0.74, 0);
    drape.castShadow = true;
    g.add(drape);
  });
  const centerFold = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.48, 0.28), orangeDhotiMat);
  centerFold.position.set(0, 0.78, 0.04);
  g.add(centerFold);

  // Muscular bare lower calves & barefoot stance
  [-0.14, 0.14].forEach((lx) => {
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.06, 0.44, 12), skinMat);
    calf.position.set(lx, 0.26, 0);
    calf.castShadow = true;
    g.add(calf);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.065, 0.27), skinMat);
    foot.position.set(lx, 0.032, 0.06);
    g.add(foot);
  });

  // Strong neck & wavy-haired mustached head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.118, 0.16, 12), skinMat);
  neck.position.y = 1.58;
  g.add(neck);
  const head = buildSculptedHead(skinMat, hairMat, 'kathiravan');
  head.position.set(0, 1.77, 0.01);
  g.add(head);

  // Muscular left arm (+X)
  const armL = new THREE.Group();
  armL.position.set(0.36, 1.48, 0);
  const deltL = new THREE.Mesh(new THREE.SphereGeometry(0.112, 10, 10), skinMat);
  armL.add(deltL);
  const biL = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.068, 0.58, 10), skinMat);
  biL.position.y = -0.3;
  biL.castShadow = true;
  armL.add(biL);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), skinMat);
  handL.scale.set(0.76, 1.05, 0.9);
  handL.position.y = -0.62;
  armL.add(handL);
  g.add(armL);

  // Muscular right arm (-X) with bright RED sacred wristband (kayiru)
  const armR = new THREE.Group();
  armR.position.set(-0.36, 1.48, 0);
  const deltR = new THREE.Mesh(new THREE.SphereGeometry(0.112, 10, 10), skinMat);
  armR.add(deltR);
  const biR = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.068, 0.58, 10), skinMat);
  biR.position.y = -0.3;
  biR.castShadow = true;
  armR.add(biR);
  const kayiru = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.019, 6, 12), redBandMat);
  kayiru.rotation.x = Math.PI / 2;
  kayiru.position.y = -0.54;
  armR.add(kayiru);
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), skinMat);
  handR.scale.set(0.76, 1.05, 0.9);
  handR.position.y = -0.62;
  armR.add(handR);
  g.add(armR);

  return { group: g, waveArm: armR, waveSign: -1, head };
}

/** Build all culturally authentic Tamil NPCs around the village */
export function buildVillageNpcs(tex: VillageTextures): { group: THREE.Group; npcs: AnimatedNpc[] } {
  const group = new THREE.Group();
  const npcs: AnimatedNpc[] = [];

  VILLAGE_NPCS.forEach((def, idx) => {
    const isOnTerrace = def.pos[0] > TEMPLE_TERRACE.minX && def.pos[1] < TEMPLE_TERRACE.maxZ;
    const gy = isOnTerrace ? TEMPLE_TERRACE.height + 0.05 : getTerrainHeight(def.pos[0], def.pos[1]);

    let npcGroup: THREE.Group;
    let waveArm: THREE.Group;
    let waveSign: 1 | -1 = 1;
    let head: THREE.Group;

    const dispatchCast = () => {
      switch (def.archetype) {
        case 'thatha_murugan': return buildThathaMurugan(tex, def);
        case 'kathiravan_host': return buildKathiravan(tex, def);
        case 'kolam_girl': return buildKolamGirl(tex, def);
        case 'garland_woman': return buildGarlandWoman(tex, def);
        case 'archakar': return buildArchakar(tex, def);
        case 'sister_maria': return buildSisterMaria(tex, def);
        case 'imam_abdul': return buildImamAbdul(tex, def);
        case 'sugarcane_farmer': return buildSugarcaneFarmer(tex, def);
        case 'cattle_owner': return buildCattleOwner(tex, def);
        case 'bike_youth': return buildBikeYouth(tex, def);
        case 'moped_uncle': return buildMopedUncle(tex, def);
        case 'village_thatha': return buildVillageThatha(tex, def);
        case 'meena_girl': return buildMeenaGirl(tex, def);
        case 'mustard_saree': return buildMustardSareeWoman(tex, def);
        case 'elder_paati': return buildElderPaati(tex, def);
        default: return null;
      }
    };

    const custom = dispatchCast();
    if (custom) {
      npcGroup = custom.group;
      waveArm = custom.waveArm;
      waveSign = custom.waveSign;
      head = custom.head;
    } else {
      npcGroup = new THREE.Group();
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

      if (def.archetype === 'woman_saree') {
        const border = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.025, 6, 18), secMat);
        border.scale.set(1.06, 0.84, 1);
        border.rotation.x = Math.PI / 2;
        border.position.y = 0.08;
        npcGroup.add(border);
      }

      const torso = new THREE.Mesh(
        new THREE.CylinderGeometry(0.225, 0.195, 0.54, 14),
        def.archetype === 'woman_saree' ? secMat : priMat,
      );
      torso.scale.set(1.1, 1, 0.74);
      torso.position.y = 1.2;
      torso.castShadow = true;
      npcGroup.add(torso);

      const drape = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.13, 0.34), secMat);
      drape.position.y = 1.44;
      drape.rotation.z = def.archetype === 'woman_saree' ? -0.35 : 0.08;
      npcGroup.add(drape);

      [-0.1, 0.1].forEach((sx) => {
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.23), sandalMat);
        foot.position.set(sx, 0.025, 0.04);
        npcGroup.add(foot);
      });

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.14, 10), skinMat);
      neck.position.y = 1.52;
      npcGroup.add(neck);

      const headStyle: HeadStyle =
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
      head = buildSculptedHead(skinMat, hairMat, headStyle);
      head.position.set(0, 1.72, 0.01);
      npcGroup.add(head);

      if (def.archetype === 'sister') {
        const brass = new THREE.MeshStandardMaterial({ color: 0xd9a83c, metalness: 0.8, roughness: 0.3 });
        const cv = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.015), brass);
        cv.position.set(0, 1.24, 0.185);
        const ch = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.015), brass);
        ch.position.set(0, 1.27, 0.185);
        npcGroup.add(cv, ch);
      }

      const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.56, 8), skinMat);
      armL.position.set(0.29, 1.16, 0);
      npcGroup.add(armL);

      waveArm = new THREE.Group();
      waveArm.position.set(-0.29, 1.42, 0);
      waveSign = -1;
      const armRM = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.54, 8), skinMat);
      armRM.position.y = -0.25;
      waveArm.add(armRM);
      const handR = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), skinMat);
      handR.position.y = -0.54;
      waveArm.add(handR);
      npcGroup.add(waveArm);
    }

    const actorRoot = new THREE.Group();
    actorRoot.position.set(def.pos[0], gy, def.pos[1]);
    actorRoot.rotation.y = def.facing;
    actorRoot.add(npcGroup);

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
    actorRoot.add(ring);

    actorRoot.add(makeContactShadow(tex, 0.74));
    group.add(actorRoot);
    npcs.push({
      def,
      group: actorRoot,
      visualRoot: npcGroup,
      waveArm,
      waveSign,
      head,
      phase: idx * 1.1,
      baseY: gy,
    });
  });

  return { group, npcs };
}

/** Sculpted organic Kangayam cow/ox builder */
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

  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), coatMat);
  hump.scale.set(0.75, 1.15, 0.92);
  hump.position.set(0, 1.78, 0.56);
  cow.add(hump);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.68, 12), coatMat);
  neck.position.set(0, 1.44, 0.96);
  neck.rotation.x = 0.68;
  cow.add(neck);

  const dewlap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), coatMat);
  dewlap.scale.set(0.38, 1.65, 1.1);
  dewlap.position.set(0, 1.18, 0.98);
  cow.add(dewlap);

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

  [-0.175, 0.175].forEach((sx) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), darkMat);
    eye.position.set(sx, 0.1, 0.2);
    head.add(eye);

    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 6), coatMat);
    ear.position.set(sx * 1.4, 0.1, 0.04);
    ear.rotation.z = sx > 0 ? -1.15 : 1.15;
    head.add(ear);

    const hCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.75, 0.22, 0.1),
      new THREE.Vector3(sx * 1.35, 0.38, 0.04),
      new THREE.Vector3(sx * 1.28, 0.62, 0.16),
    ]);
    head.add(new THREE.Mesh(new THREE.TubeGeometry(hCurve, 10, 0.038, 7, false), hornMat));

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.14, 7), hornTipMat);
    tip.position.set(sx * 1.26, 0.67, 0.19);
    tip.rotation.x = 0.25;
    head.add(tip);
  });
  cow.add(head);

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
    built.cow.name = `cattle_cow_${cows.length}`;
    built.cow.position.set(x, getTerrainHeight(x, z), z);
    built.cow.rotation.y = rotY;
    built.cow.add(makeContactShadow(tex, 1.25 * scale));
    group.add(built.cow);
    cows.push({
      group: built.cow,
      head: built.head,
      tail: built.tail,
      phase: x * 0.4 + z * 0.3,
      scale,
    });
  };

  placeCow(63, 45.5, 0.8, 0xf2ece0, 0xc93226, 1.0);
  placeCow(71, 46.5, -1.1, 0x7c4b2c, 0xf0b429, 1.06);
  placeCow(68, 52, 2.3, 0xe8e0d0, 0xe8b443, 0.68);
  placeCow(56, 48.5, 1.6, 0xebe5d8, 0x268255, 0.98);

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

  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.22, 3.1), woodMat);
  bed.position.set(0, 0.92, 0);
  bed.castShadow = true;
  group.add(bed);
  [-0.86, 0.86].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.36, 2.9), woodMat);
    rail.position.set(rx, 1.18, -0.05);
    group.add(rail);
  });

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

  const yoke = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 0.12), woodMat);
  yoke.position.set(0, 1.32, 3.05);
  group.add(yoke);
  [-0.78, 0.78].forEach((px, idx) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.2), woodMat);
    beam.position.set(px * 0.55, 1.08, 2.0);
    group.add(beam);

    const ox = buildSculptedOx(0xf2ece0, idx === 0 ? 0xd93226 : 0xf2b705, 0.78, true);
    ox.cow.name = `cart_ox_${idx}`;
    ox.cow.position.set(px, 0, 2.75);
    group.add(ox.cow);
  });

  const p0 = MAIN_ROAD_CURVE.getPointAt(0.42);
  group.position.set(p0.x, getTerrainHeight(p0.x, p0.z), p0.z);

  return { group, wheels, progress: 0.42, speed: 0.017 };
}
