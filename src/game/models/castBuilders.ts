import * as THREE from 'three';
import type { VillageTextures } from '../textures';
import type { NpcDef } from '../types';

export interface CastBuildResult {
  group: THREE.Group;
  waveArm: THREE.Group;
  waveSign: 1 | -1;
  head: THREE.Group;
}

/** Realistic organic skin material with micro-relief bump so faces never look plastic */
function makeSkinMat(tex: VillageTextures, hex: string, roughness = 0.56): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: hex,
    roughness,
    metalness: 0.02,
    bumpMap: tex.skinBump,
    bumpScale: 0.008,
  });
}

/** Soft matte cotton cloth material with woven bump relief */
function makeClothMat(
  tex: VillageTextures,
  color: string | number,
  map?: THREE.Texture,
  side: THREE.Side = THREE.FrontSide,
  roughness = 0.84,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    map: map ?? tex.cottonWeave,
    bumpMap: tex.cottonBump,
    bumpScale: 0.015,
    roughness,
    metalness: 0.0,
    side,
  });
}

/** Subtle satin/silk physical sheen material for authentic Tamil pattu pavadai & silk sarees */
function makeSilkMat(
  map: THREE.Texture,
  colorHex: number | string = 0xffffff,
  sheenHex: number | string = 0xf2c879,
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    map,
    color: colorHex,
    roughness: 0.48,
    metalness: 0.06,
    sheen: 0.62,
    sheenRoughness: 0.52,
    sheenColor: new THREE.Color(sheenHex),
    side: THREE.DoubleSide,
  });
}

/** Smooth high-segment realistic human head with expressive eyes, brows, nose, ears & cultural details */
function buildRealisticHead(
  skinMat: THREE.Material,
  hairColor: number,
  opts: {
    browColor?: number;
    smile?: number; // 0 gentle, 1 warm smile
    bindi?: boolean;
    turmericForehead?: boolean;
    sindoor?: boolean;
    noseStud?: boolean;
    jhumka?: boolean;
    vibhuti?: boolean;
    mustache?: 'none' | 'neat' | 'thick' | 'curled' | 'elder_white';
    beard?: 'none' | 'stubble' | 'full_salt_pepper';
    hairStyle:
      | 'side_braid_jasmine'
      | 'low_bun_flowers'
      | 'silver_bun'
      | 'wavy_young'
      | 'salt_pepper_wavy'
      | 'receding_salt_pepper'
      | 'balding_white'
      | 'urumaal_bandana'
      | 'nun_veil'
      | 'taqiyah_cap';
    goldMat?: THREE.Material;
    female?: boolean;
    braidSide?: 1 | -1;
  },
): THREE.Group {
  const head = new THREE.Group();
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.72, metalness: 0.08 });
  const browMat = new THREE.MeshStandardMaterial({ color: opts.browColor ?? hairColor, roughness: 0.85 });
  const goldMat = opts.goldMat ?? new THREE.MeshStandardMaterial({ color: 0xe6b63e, metalness: 0.86, roughness: 0.24 });

  // High-segment cranial anatomy (smooth ovoid skull + cheekbones + natural jaw)
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.184, 24, 22), skinMat);
  skull.scale.set(opts.female ? 0.84 : 0.88, 1.05, 0.94);
  skull.castShadow = true;
  head.add(skull);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(opts.female ? 0.12 : 0.132, 20, 14), skinMat);
  jaw.scale.set(opts.female ? 0.88 : 0.96, 0.86, 0.88);
  jaw.position.set(0, -0.078, 0.044);
  head.add(jaw);

  // Subtle cheekbone warmth
  const cheekW = opts.female ? 0.082 : 0.088;
  [-cheekW, cheekW].forEach((cx) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), skinMat);
    cheek.scale.set(0.95, 0.72, 0.65);
    cheek.position.set(cx, -0.02, 0.126);
    head.add(cheek);
  });

  // Sculpted ears
  const earX = opts.female ? 0.154 : 0.163;
  [-earX, earX].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), skinMat);
    ear.scale.set(0.42, 1.0, 0.72);
    ear.position.set(ex, -0.002, -0.01);
    head.add(ear);

    if (opts.jhumka) {
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), goldMat);
      stud.position.set(ex * 1.02, -0.036, 0.01);
      head.add(stud);
      const bell = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.038, 10), goldMat);
      bell.position.set(ex * 1.03, -0.068, 0.01);
      head.add(bell);
    }
  });

  // Natural nose bridge & tip
  const noseBridge = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.024, 0.074, 10), skinMat);
  noseBridge.rotation.x = -0.28;
  noseBridge.position.set(0, -0.006, 0.164);
  head.add(noseBridge);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), skinMat);
  noseTip.scale.set(1.12, 0.78, 0.85);
  noseTip.position.set(0, -0.034, 0.178);
  head.add(noseTip);
  if (opts.noseStud) {
    const stud = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), goldMat);
    stud.position.set(-0.024, -0.032, 0.176);
    head.add(stud);
  }

  // Expressive realistic eyes (sclera, dark iris, pupil, specular catchlight, eyelid crease)
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xfbf7f2, roughness: 0.22 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x22150e, roughness: 0.14 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  [-0.059, 0.059].forEach((ex) => {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.027, 12, 10), scleraMat);
    sclera.scale.set(1.08, opts.female ? 0.84 : 0.76, 0.52);
    sclera.position.set(ex, 0.028, 0.147);
    head.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), irisMat);
    iris.position.set(ex, 0.028, 0.158);
    head.add(iris);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), glintMat);
    glint.position.set(ex + 0.005, 0.035, 0.172);
    head.add(glint);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.068, opts.female ? 0.012 : 0.017, 0.018), browMat);
    brow.position.set(ex, 0.069, 0.152);
    brow.rotation.z = ex > 0 ? (opts.female ? -0.14 : -0.09) : opts.female ? 0.14 : 0.09;
    head.add(brow);
  });

  // Gentle warm smile or calm mouth
  const lipColor = opts.female ? 0x9b453f : 0x7a3f31;
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(opts.smile ? 0.038 : 0.03, opts.smile ? 0.009 : 0.007, 8, 14, Math.PI * 0.82),
    new THREE.MeshStandardMaterial({ color: lipColor, roughness: 0.52 }),
  );
  mouth.position.set(0, opts.smile ? -0.072 : -0.078, 0.15);
  mouth.rotation.x = Math.PI;
  mouth.rotation.z = -Math.PI * 0.09;
  head.add(mouth);
  if (opts.smile) {
    const teeth = new THREE.Mesh(
      new THREE.BoxGeometry(0.044, 0.011, 0.008),
      new THREE.MeshBasicMaterial({ color: 0xfffaf0 }),
    );
    teeth.position.set(0, -0.088, 0.158);
    head.add(teeth);
  }

  // Cultural forehead marks
  if (opts.bindi) {
    const bindi = new THREE.Mesh(
      new THREE.SphereGeometry(0.012, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xb81e1a }),
    );
    bindi.scale.set(1, 1, 0.45);
    bindi.position.set(0, 0.09, 0.165);
    head.add(bindi);
  }
  if (opts.turmericForehead) {
    const smear = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.018, 0.008),
      new THREE.MeshBasicMaterial({ color: 0xe6a825 }),
    );
    smear.position.set(0, 0.112, 0.156);
    head.add(smear);
  }
  if (opts.sindoor) {
    const sindoor = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.046, 0.012),
      new THREE.MeshBasicMaterial({ color: 0xc2201a }),
    );
    sindoor.position.set(0, 0.156, 0.128);
    sindoor.rotation.x = -0.35;
    head.add(sindoor);
  }
  if (opts.vibhuti) {
    const ashMat = new THREE.MeshBasicMaterial({ color: 0xfbf8f0 });
    for (let s = 0; s < 3; s++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.012, 0.01), ashMat);
      bar.position.set(0, 0.104 + s * 0.018, 0.152);
      head.add(bar);
    }
    const tilak = new THREE.Mesh(
      new THREE.SphereGeometry(0.014, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xc6231c }),
    );
    tilak.scale.set(1, 1, 0.45);
    tilak.position.set(0, 0.088, 0.164);
    head.add(tilak);
  }

  // Facial hair
  if (opts.mustache && opts.mustache !== 'none') {
    const mColor = opts.mustache === 'elder_white' ? 0xd8d5ce : 0x1d1612;
    const mMat = new THREE.MeshStandardMaterial({ color: mColor, roughness: 0.85 });
    const w = opts.mustache === 'curled' ? 0.125 : opts.mustache === 'thick' ? 0.112 : 0.095;
    const h = opts.mustache === 'thick' || opts.mustache === 'curled' ? 0.026 : 0.017;
    const stache = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.028), mMat);
    stache.position.set(0, -0.052, 0.164);
    head.add(stache);
    if (opts.mustache === 'curled') {
      [-0.068, 0.068].forEach((sx) => {
        const curl = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), mMat);
        curl.position.set(sx, -0.044, 0.158);
        head.add(curl);
      });
    }
  }
  if (opts.beard === 'stubble') {
    const bMat = new THREE.MeshStandardMaterial({ color: 0x261c17, roughness: 0.92, transparent: true, opacity: 0.42 });
    const b = new THREE.Mesh(
      new THREE.SphereGeometry(0.126, 16, 12, 0, Math.PI * 2, Math.PI * 0.54, Math.PI * 0.4),
      bMat,
    );
    b.scale.set(0.95, 0.84, 0.9);
    b.position.set(0, -0.078, 0.044);
    head.add(b);
  } else if (opts.beard === 'full_salt_pepper') {
    const bMat = new THREE.MeshStandardMaterial({ color: 0x6c6a64, roughness: 0.86 });
    const b = new THREE.Mesh(
      new THREE.SphereGeometry(0.142, 18, 12, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.48),
      bMat,
    );
    b.scale.set(0.96, 0.96, 0.9);
    b.position.set(0, -0.088, 0.046);
    head.add(b);
    const chin = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), bMat);
    chin.position.set(0, -0.15, 0.09);
    head.add(chin);
  }

  // Hair styles
  const jasmineMat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.65 });
  const orangeFlowerMat = new THREE.MeshStandardMaterial({ color: 0xef6c24, roughness: 0.72 });

  if (opts.hairStyle === 'side_braid_jasmine') {
    const side = opts.braidSide ?? 1;
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.194, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat,
    );
    cap.position.set(0, 0.032, -0.02);
    head.add(cap);
    const back = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), hairMat);
    back.scale.set(0.96, 0.96, 0.82);
    back.position.set(0, 0.0, -0.098);
    head.add(back);

    // Thick braided tail falling gracefully forward over the LEFT shoulder (+X)
    const braidCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.05, -0.16),
      new THREE.Vector3(side * 0.12, -0.16, -0.08),
      new THREE.Vector3(side * 0.165, -0.31, 0.09),
      new THREE.Vector3(side * 0.155, -0.49, 0.18),
    ]);
    const braid = new THREE.Mesh(new THREE.TubeGeometry(braidCurve, 18, 0.044, 8, false), hairMat);
    braid.castShadow = true;
    head.add(braid);

    // Lush white jasmine garland (malli poo) cascading along the braid
    for (let i = 0; i < 6; i++) {
      const p = braidCurve.getPointAt(0.15 + i * 0.14);
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.034 - i * 0.002, 8, 8), jasmineMat);
      puff.position.set(p.x + side * 0.026, p.y + 0.014, p.z + 0.022);
      head.add(puff);
    }
  } else if (opts.hairStyle === 'low_bun_flowers' || opts.hairStyle === 'silver_bun') {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.193, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat,
    );
    cap.position.set(0, 0.03, -0.02);
    head.add(cap);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.098, 14, 12), hairMat);
    bun.position.set(0, -0.025, -0.185);
    head.add(bun);
    if (opts.hairStyle === 'low_bun_flowers') {
      for (let i = 0; i < 7; i++) {
        const a = -1.1 + (i / 6) * 2.2;
        const fl = new THREE.Mesh(
          new THREE.SphereGeometry(0.028, 7, 7),
          i % 3 === 0 ? orangeFlowerMat : jasmineMat,
        );
        fl.position.set(Math.sin(a) * 0.095, -0.02 + Math.cos(a) * 0.068, -0.165);
        head.add(fl);
      }
    }
  } else if (opts.hairStyle === 'wavy_young' || opts.hairStyle === 'salt_pepper_wavy') {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.192, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat,
    );
    cap.position.set(0, 0.036, -0.02);
    head.add(cap);
    const wave = new THREE.Mesh(new THREE.SphereGeometry(0.128, 14, 10), hairMat);
    wave.scale.set(1.25, 0.54, 0.98);
    wave.position.set(0, 0.175, 0.02);
    head.add(wave);
    const nape = new THREE.Mesh(new THREE.SphereGeometry(0.148, 14, 10), hairMat);
    nape.scale.set(0.95, 0.86, 0.72);
    nape.position.set(0, 0.01, -0.115);
    head.add(nape);
  } else if (opts.hairStyle === 'receding_salt_pepper') {
    const back = new THREE.Mesh(
      new THREE.SphereGeometry(0.188, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hairMat,
    );
    back.position.set(0, 0.026, -0.048);
    head.add(back);
    [-0.145, 0.145].forEach((sx) => {
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), hairMat);
      tuft.scale.set(0.6, 1.0, 1.15);
      tuft.position.set(sx, 0.055, -0.02);
      head.add(tuft);
    });
  } else if (opts.hairStyle === 'balding_white') {
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xe6e4de, roughness: 0.85 });
    [-0.148, 0.148].forEach((sx) => {
      const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), whiteMat);
      fringe.scale.set(0.55, 0.85, 1.35);
      fringe.position.set(sx, 0.025, -0.04);
      head.add(fringe);
    });
    const backFringe = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), whiteMat);
    backFringe.scale.set(1.05, 0.52, 0.7);
    backFringe.position.set(0, -0.01, -0.125);
    head.add(backFringe);
  } else if (opts.hairStyle === 'urumaal_bandana') {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.192, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat,
    );
    cap.position.set(0, 0.04, -0.018);
    head.add(cap);
    // Red-and-white checkered urumaal headscarf knotted at back
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xb92c28, roughness: 0.82 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.036, 10, 22), bandMat);
    band.rotation.x = Math.PI / 2 - 0.14;
    band.position.set(0, 0.095, -0.012);
    head.add(band);
    const knotStripe = new THREE.Mesh(
      new THREE.TorusGeometry(0.172, 0.012, 6, 22),
      new THREE.MeshBasicMaterial({ color: 0xf7f2e8 }),
    );
    knotStripe.rotation.x = Math.PI / 2 - 0.14;
    knotStripe.position.set(0, 0.095, -0.012);
    head.add(knotStripe);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.03), bandMat);
    tail.position.set(0, 0.04, -0.19);
    tail.rotation.x = 0.25;
    head.add(tail);
  } else if (opts.hairStyle === 'nun_veil') {
    const whiteCloth = new THREE.MeshStandardMaterial({ color: 0xf6f4ee, roughness: 0.8 });
    const blackBand = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.84 });
    // White forehead headband + dark veil edge + flowing white back veil
    const wimple = new THREE.Mesh(
      new THREE.SphereGeometry(0.198, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      blackBand,
    );
    wimple.position.set(0, 0.025, -0.03);
    head.add(wimple);
    const frontBand = new THREE.Mesh(new THREE.TorusGeometry(0.176, 0.024, 8, 18, Math.PI * 1.15), whiteCloth);
    frontBand.position.set(0, 0.068, 0.028);
    frontBand.rotation.x = 0.22;
    frontBand.rotation.z = -Math.PI * 0.075;
    head.add(frontBand);
    const drapeBack = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.28, 0.58, 16, 1, false, Math.PI * 0.5, Math.PI), whiteCloth);
    drapeBack.position.set(0, -0.16, -0.06);
    head.add(drapeBack);
  } else if (opts.hairStyle === 'taqiyah_cap') {
    const capMat = new THREE.MeshStandardMaterial({ color: 0xf8f6f0, roughness: 0.72 });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.176, 0.125, 22), capMat);
    cap.position.set(0, 0.138, -0.01);
    head.add(cap);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.012, 6, 22), new THREE.MeshStandardMaterial({ color: 0xd9d4c8, roughness: 0.8 }));
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.09, -0.01);
    head.add(rim);
    const sideHair = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), new THREE.MeshStandardMaterial({ color: 0x5c5a55, roughness: 0.85 }));
    sideHair.scale.set(1.06, 0.45, 0.88);
    sideHair.position.set(0, 0.02, -0.045);
    head.add(sideHair);
  }

  return head;
}

/** Utility: sculpted arms with hands & optional bangles/wrist cords */
function makeArm(
  side: 1 | -1,
  skinMat: THREE.Material,
  sleeveMat?: THREE.Material,
  sleeveLen = 0.28,
  bangleMat?: THREE.Material,
  bangleCount = 0,
): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.set(side * 0.295, 1.44, 0);
  if (sleeveMat) {
    const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.074, sleeveLen, 12), sleeveMat);
    sl.position.y = -sleeveLen * 0.5;
    sl.castShadow = true;
    pivot.add(sl);
  } else {
    const delt = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), skinMat);
    pivot.add(delt);
  }
  const skinStart = sleeveMat ? -sleeveLen : -0.04;
  const skinLen = 0.58 + skinStart;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.046, Math.max(0.24, skinLen), 12), skinMat);
  arm.position.y = skinStart - skinLen * 0.5;
  arm.castShadow = true;
  pivot.add(arm);

  if (bangleMat && bangleCount > 0) {
    for (let i = 0; i < bangleCount; i++) {
      const b = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.009, 6, 14), bangleMat);
      b.rotation.x = Math.PI / 2;
      b.position.y = -0.5 + i * 0.02;
      pivot.add(b);
    }
  }
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), skinMat);
  hand.scale.set(0.75, 1.05, 0.9);
  hand.position.y = -0.6;
  pivot.add(hand);
  return pivot;
}

function addBareFeet(g: THREE.Group, skinMat: THREE.Material): void {
  [-0.1, 0.1].forEach((sx) => {
    const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.18, 10), skinMat);
    ankle.position.set(sx, 0.12, 0);
    g.add(ankle);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.052, 0.24), skinMat);
    foot.position.set(sx, 0.026, 0.05);
    g.add(foot);
  });
}

function addSandals(g: THREE.Group, skinMat: THREE.Material, strapHex: number, ankleVisible = true): void {
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.78 });
  const strapMat = new THREE.MeshStandardMaterial({ color: strapHex, roughness: 0.65 });
  [-0.105, 0.105].forEach((sx) => {
    if (ankleVisible) {
      const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.18, 10), skinMat);
      ankle.position.set(sx, 0.13, 0);
      g.add(ankle);
    }
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.052, 0.24), skinMat);
    foot.position.set(sx, 0.048, 0.05);
    g.add(foot);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.024, 0.268), soleMat);
    sole.position.set(sx, 0.012, 0.054);
    g.add(sole);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.012, 6, 10, Math.PI), strapMat);
    strap.position.set(sx, 0.052, 0.065);
    g.add(strap);
  });
}

/** 1. KOLAM GIRL (Lakshmi Akka) — rebuilt from `kolam_girl_875777ad.mp4` */
export function buildKolamGirl(tex: VillageTextures, def: NpcDef): CastBuildResult {
  const g = new THREE.Group();
  const skinMat = makeSkinMat(tex, def.skinTone, 0.52);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe8b942, metalness: 0.86, roughness: 0.24 });
  const blouseMat = makeClothMat(tex, 0xc88822, undefined, THREE.FrontSide, 0.62);
  const skirtMat = makeSilkMat(tex.pavadaiMagentaBrocade, 0xffffff, 0xf2c972);
  const dhavaniMat = new THREE.MeshPhysicalMaterial({
    color: 0xf07244,
    roughness: 0.52,
    sheen: 0.68,
    sheenColor: new THREE.Color(0xffc99e),
    side: THREE.DoubleSide,
  });
  const greenBangleMat = new THREE.MeshStandardMaterial({ color: 0x267548, metalness: 0.35, roughness: 0.28 });

  // Flowing pleated magenta-plum pattu pavadai skirt
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.375, 0.94, 28), skirtMat);
  skirt.scale.set(1.06, 1, 0.88);
  skirt.position.y = 0.5;
  skirt.castShadow = true;
  g.add(skirt);

  // Fitted mustard-gold short-sleeve blouse
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.175, 0.44, 18), blouseMat);
  torso.scale.set(1.08, 1, 0.74);
  torso.position.y = 1.24;
  torso.castShadow = true;
  g.add(torso);
  const waistSkin = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.195, 0.12, 16), skinMat);
  waistSkin.scale.set(1.04, 1, 0.74);
  waistSkin.position.y = 0.98;
  g.add(waistSkin);

  // Draped coral-peach half-saree (dhavani) sweeping from LEFT shoulder (+X) down across waist & back
  const dhavaniCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.14, 1.46, -0.02),
    new THREE.Vector3(0.04, 1.28, 0.19),
    new THREE.Vector3(-0.18, 1.0, 0.16),
    new THREE.Vector3(-0.2, 0.98, -0.18),
    new THREE.Vector3(0.14, 1.15, -0.2),
  ]);
  const dhavani = new THREE.Mesh(new THREE.TubeGeometry(dhavaniCurve, 22, 0.088, 8, true), dhavaniMat);
  dhavani.scale.set(1.12, 1.08, 0.56);
  dhavani.castShadow = true;
  g.add(dhavani);
  const backTail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 0.04), dhavaniMat);
  backTail.position.set(0.08, 1.02, -0.21);
  backTail.rotation.x = 0.14;
  g.add(backTail);

  // Delicate gold chain
  const chain = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.008, 6, 16, Math.PI * 1.1), goldMat);
  chain.position.set(0, 1.41, 0.11);
  chain.rotation.x = Math.PI * 0.72;
  g.add(chain);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.14, 12), skinMat);
  neck.position.y = 1.5;
  g.add(neck);
  const head = buildRealisticHead(skinMat, 0x1a1310, {
    smile: 1,
    bindi: true,
    jhumka: true,
    hairStyle: 'side_braid_jasmine',
    female: true,
    braidSide: 1,
    goldMat,
  });
  head.position.set(0, 1.69, 0.01);
  g.add(head);

  const armL = makeArm(1, skinMat, blouseMat, 0.24, greenBangleMat, 3);
  const armR = makeArm(-1, skinMat, blouseMat, 0.24, greenBangleMat, 3);
  // Small pink blossom held in right hand
  const flower = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xea5d92, roughness: 0.6 }),
  );
  flower.position.set(0, -0.62, 0.04);
  armR.add(flower);
  g.add(armL, armR);
  addBareFeet(g, skinMat);

  return { group: g, waveArm: armL, waveSign: 1, head };
}

/** 2. GARLAND SHOP WOMAN (Selvi) — rebuilt from `garland_shop_girl_b471a55b.jpg` + flower baskets */
export function buildGarlandWoman(tex: VillageTextures, def: NpcDef): CastBuildResult {
  const g = new THREE.Group();
  const skinMat = makeSkinMat(tex, def.skinTone, 0.54);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6b53c, metalness: 0.85, roughness: 0.24 });
  const maroonMat = makeClothMat(tex, 0x6f1f2b, undefined, THREE.FrontSide, 0.68);
  const sareeMat = makeSilkMat(tex.silkYellowZari, 0xffffff, 0xf6cf68);
  const redBangleMat = new THREE.MeshStandardMaterial({ color: 0xb92228, roughness: 0.34, metalness: 0.25 });

  const sareeSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.365, 0.94, 24), sareeMat);
  sareeSkirt.scale.set(1.06, 1, 0.86);
  sareeSkirt.position.y = 0.5;
  sareeSkirt.castShadow = true;
  g.add(sareeSkirt);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.195, 0.46, 18), maroonMat);
  torso.scale.set(1.08, 1, 0.76);
  torso.position.y = 1.24;
  torso.castShadow = true;
  g.add(torso);

  const pallu = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.78, 0.06), sareeMat);
  pallu.position.set(0.11, 1.22, 0.165);
  pallu.rotation.z = -0.32;
  g.add(pallu);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.088, 0.14, 12), skinMat);
  neck.position.y = 1.5;
  g.add(neck);
  const head = buildRealisticHead(skinMat, 0x1b1512, {
    smile: 1,
    bindi: true,
    turmericForehead: true,
    sindoor: true,
    noseStud: true,
    jhumka: true,
    hairStyle: 'low_bun_flowers',
    female: true,
    goldMat,
  });
  head.position.set(0, 1.7, 0.01);
  g.add(head);

  const armL = makeArm(1, skinMat, maroonMat, 0.25, redBangleMat, 4);
  const armR = makeArm(-1, skinMat, maroonMat, 0.25, redBangleMat, 4);
  armR.rotation.x = -0.75;
  // Fresh jasmine & orange crossandra flower garland (maalai) hanging from her right hand
  const maalaiCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.02, -0.58, 0.05),
    new THREE.Vector3(-0.06, -0.82, 0.12),
    new THREE.Vector3(0.02, -1.04, 0.14),
    new THREE.Vector3(0.1, -0.82, 0.12),
    new THREE.Vector3(0.06, -0.58, 0.05),
  ]);
  for (let i = 0; i <= 14; i++) {
    const pt = maalaiCurve.getPointAt(i / 14);
    const blossom = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 7, 7),
      new THREE.MeshStandardMaterial({ color: i % 3 === 0 ? 0xf26c24 : 0xfffaf0, roughness: 0.72 }),
    );
    blossom.position.copy(pt);
    armR.add(blossom);
  }
  g.add(armL, armR);
  addBareFeet(g, skinMat);

  // Silver anklets (kolusu)
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xd8dce0, metalness: 0.85, roughness: 0.25 });
  [-0.1, 0.1].forEach((sx) => {
    const anklet = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.008, 6, 12), silverMat);
    anklet.rotation.x = Math.PI / 2;
    anklet.position.set(sx, 0.078, 0);
    g.add(anklet);
  });

  // Woven bamboo flower baskets overflowing beside her
  const basketMat = new THREE.MeshStandardMaterial({ map: tex.palmThatch, color: 0xb98c4a, roughness: 0.9 });
  [
    [-0.68, 0.34, 0xfffaf0],
    [0.68, 0.3, 0xf2a81d],
    [0.42, 0.62, 0xe85a24],
  ].forEach(([bx, bz, flowerHex]) => {
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.19, 0.22, 14), basketMat);
    basket.position.set(bx, 0.11, bz);
    basket.castShadow = true;
    g.add(basket);
    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 12, 10),
      new THREE.MeshStandardMaterial({ color: flowerHex, roughness: 0.76 }),
    );
    mound.scale.set(1, 0.45, 1);
    mound.position.set(bx, 0.23, bz);
    g.add(mound);
  });

  return { group: g, waveArm: armL, waveSign: 1, head };
}

/** 3. ARCHAKAR SUNDARAM (Temple Priest) — rebuilt from `archakar_c55dbf0d.jpg` */
export function buildArchakar(tex: VillageTextures, def: NpcDef): CastBuildResult {
  const g = new THREE.Group();
  const skinMat = makeSkinMat(tex, def.skinTone, 0.54);
  const saffronMat = makeClothMat(tex, 0xdf6e1b, undefined, THREE.DoubleSide, 0.8);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6b53c, metalness: 0.86, roughness: 0.24 });
  const rudrakshaMat = new THREE.MeshStandardMaterial({ color: 0x4b2a19, roughness: 0.82 });
  const ashMat = new THREE.MeshBasicMaterial({ color: 0xfbf8f0 });

  // Knee-length saffron-orange veshti
  const veshti = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.265, 0.66, 20), saffronMat);
  veshti.scale.set(1.06, 1, 0.82);
  veshti.position.y = 0.68;
  veshti.castShadow = true;
  g.add(veshti);
  const waistRoll = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.048, 8, 22), saffronMat);
  waistRoll.scale.set(1.06, 0.8, 1);
  waistRoll.rotation.x = Math.PI / 2;
  waistRoll.position.y = 0.99;
  g.add(waistRoll);

  // Bare-chested torso + rudraksha bead mala + gold chain
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.225, 0.54, 18), skinMat);
  chest.scale.set(1.12, 1, 0.78);
  chest.position.y = 1.28;
  chest.castShadow = true;
  g.add(chest);
  const rudra = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.014, 6, 20, Math.PI * 1.15), rudrakshaMat);
  rudra.position.set(0, 1.44, 0.12);
  rudra.rotation.x = Math.PI * 0.76;
  g.add(rudra);
  const chain = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.008, 6, 16, Math.PI * 1.1), goldMat);
  chain.position.set(0, 1.46, 0.13);
  chain.rotation.x = Math.PI * 0.72;
  g.add(chain);

  // Saffron-orange angavastram over LEFT shoulder (+X)
  const thunduCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.17, 0.94, 0.19),
    new THREE.Vector3(0.165, 1.42, 0.18),
    new THREE.Vector3(0.155, 1.56, 0.0),
    new THREE.Vector3(0.16, 1.38, -0.18),
    new THREE.Vector3(0.17, 0.98, -0.19),
  ]);
  const thundu = new THREE.Mesh(new THREE.TubeGeometry(thunduCurve, 18, 0.072, 6, false), saffronMat);
  thundu.scale.set(1.18, 1, 0.52);
  g.add(thundu);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.105, 0.16, 12), skinMat);
  neck.position.y = 1.56;
  g.add(neck);
  const head = buildRealisticHead(skinMat, 0x3b3a38, {
    smile: 1,
    vibhuti: true,
    mustache: 'curled',
    hairStyle: 'receding_salt_pepper',
    goldMat,
  });
  head.position.set(0, 1.75, 0.01);
  g.add(head);

  // Left arm (+X) holding brass temple hand-bell (mani)
  const armL = makeArm(1, skinMat, undefined, 0, rudrakshaMat, 2);
  armL.rotation.x = -0.58;
  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.16, 12), goldMat);
  bell.position.set(0, -0.66, 0.03);
  armL.add(bell);
  const bellHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.1, 8), goldMat);
  bellHandle.position.set(0, -0.54, 0.03);
  armL.add(bellHandle);
  g.add(armL);

  // Right arm (-X) holding brass pooja aarti plate with glowing lit lamp, jasmine & coconut!
  const armR = makeArm(-1, skinMat, undefined, 0, rudrakshaMat, 2);
  armR.rotation.x = -0.95;
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.025, 18), goldMat);
  plate.position.set(0, -0.62, 0.12);
  plate.rotation.x = Math.PI * 0.5;
  armR.add(plate);
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.026, 0.085, 8),
    new THREE.MeshBasicMaterial({ color: 0xffb830 }),
  );
  flame.position.set(0, -0.6, 0.19);
  flame.rotation.x = Math.PI * 0.5;
  armR.add(flame);
  const coconut = new THREE.Mesh(
    new THREE.SphereGeometry(0.042, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.6 }),
  );
  coconut.position.set(-0.075, -0.66, 0.16);
  armR.add(coconut);
  g.add(armR);

  // Triple white vibhuti stripes on upper arms
  [-0.295, 0.295].forEach((ax) => {
    for (let s = 0; s < 3; s++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.09), ashMat);
      stripe.position.set(ax + (ax > 0 ? 0.072 : -0.072), 1.32 - s * 0.024, 0.0);
      g.add(stripe);
    }
  });

  // Bare muscular calves & barefoot
  [-0.12, 0.12].forEach((lx) => {
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.056, 0.4, 12), skinMat);
    calf.position.set(lx, 0.22, 0);
    g.add(calf);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.055, 0.25), skinMat);
    foot.position.set(lx, 0.028, 0.055);
    g.add(foot);
  });

  return { group: g, waveArm: armL, waveSign: 1, head };
}

/** 4. SISTER MARIA — rebuilt from `sister_e760fdeb.jpg` */
export function buildSisterMaria(tex: VillageTextures, def: NpcDef): CastBuildResult {
  const g = new THREE.Group();
  const skinMat = makeSkinMat(tex, def.skinTone, 0.54);
  const habitMat = makeClothMat(tex, 0xf5f3ed, undefined, THREE.DoubleSide, 0.8);
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xaab2bc, metalness: 0.78, roughness: 0.3 });
  const darkBeadMat = new THREE.MeshStandardMaterial({ color: 0x221d1a, roughness: 0.55 });
  const bibleMat = new THREE.MeshStandardMaterial({ color: 0x6b523e, roughness: 0.72 });

  // Full-length crisp off-white belted nun habit
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.39, 0.96, 24), habitMat);
  skirt.scale.set(1.04, 1, 0.86);
  skirt.position.y = 0.54;
  skirt.castShadow = true;
  g.add(skirt);
  const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.215, 0.5, 18), habitMat);
  bodice.scale.set(1.08, 1, 0.78);
  bodice.position.y = 1.24;
  bodice.castShadow = true;
  g.add(bodice);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.024, 6, 22), habitMat);
  belt.scale.set(1.06, 0.8, 1);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 1.02;
  g.add(belt);

  // Silver crucifix suspended on chest cord
  const cord = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.006, 6, 16, Math.PI * 1.15), darkBeadMat);
  cord.position.set(0, 1.4, 0.14);
  cord.rotation.x = Math.PI * 0.74;
  g.add(cord);
  const cv = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.14, 0.014), silverMat);
  cv.position.set(0, 1.24, 0.2);
  const ch = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.018, 0.014), silverMat);
  ch.position.set(0, 1.27, 0.2);
  g.add(cv, ch);

  // Black rosary hanging down left hip
  for (let i = 0; i < 6; i++) {
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), darkBeadMat);
    bead.position.set(0.22, 0.96 - i * 0.048, 0.11);
    g.add(bead);
  }

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.088, 0.13, 12), skinMat);
  neck.position.y = 1.5;
  g.add(neck);
  const head = buildRealisticHead(skinMat, 0x1b1e24, {
    smile: 0,
    hairStyle: 'nun_veil',
    female: true,
  });
  head.position.set(0, 1.69, 0.01);
  g.add(head);

  // Long white sleeves; left arm holds brown hardcover Bible
  const armL = makeArm(1, skinMat, habitMat, 0.54);
  armL.rotation.x = -0.68;
  const bible = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.055), bibleMat);
  bible.position.set(-0.08, -0.58, 0.09);
  bible.rotation.z = 0.25;
  armL.add(bible);
  const armR = makeArm(-1, skinMat, habitMat, 0.54);
  g.add(armL, armR);
  addSandals(g, skinMat, 0x3b2618, false);

  return { group: g, waveArm: armR, waveSign: -1, head };
}

/** 5. IMAM ABDUL — rebuilt from `imam_abdul_1c91c858.jpg` */
export function buildImamAbdul(tex: VillageTextures, def: NpcDef): CastBuildResult {
  const g = new THREE.Group();
  const skinMat = makeSkinMat(tex, def.skinTone, 0.56);
  const kurtaMat = makeClothMat(tex, 0xf3efe5, undefined, THREE.DoubleSide, 0.82);
  const lungiMat = makeClothMat(tex, 0xffffff, tex.plaidDarkLungi, THREE.DoubleSide, 0.86);
  const quranMat = new THREE.MeshStandardMaterial({ color: 0x5c361a, roughness: 0.55 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6b63e, metalness: 0.84, roughness: 0.26 });

  // Ankle-length dark checkered lungi
  const lungi = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.275, 0.62, 22), lungiMat);
  lungi.scale.set(1.06, 1, 0.82);
  lungi.position.y = 0.38;
  lungi.castShadow = true;
  g.add(lungi);

  // Long cream-white collared kurta tunic past knees
  const kurtaLower = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.295, 0.56, 22), kurtaMat);
  kurtaLower.scale.set(1.08, 1, 0.82);
  kurtaLower.position.y = 0.86;
  kurtaLower.castShadow = true;
  g.add(kurtaLower);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.24, 0.52, 18), kurtaMat);
  torso.scale.set(1.1, 1, 0.78);
  torso.position.y = 1.28;
  torso.castShadow = true;
  g.add(torso);

  // White cotton shawl folded over LEFT shoulder (+X)
  const shawlCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.16, 0.96, 0.195),
    new THREE.Vector3(0.165, 1.44, 0.185),
    new THREE.Vector3(0.155, 1.56, 0.0),
    new THREE.Vector3(0.16, 1.38, -0.185),
    new THREE.Vector3(0.16, 0.96, -0.195),
  ]);
  const shawl = new THREE.Mesh(new THREE.TubeGeometry(shawlCurve, 18, 0.068, 6, false), kurtaMat);
  shawl.scale.set(1.18, 1, 0.52);
  g.add(shawl);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.102, 0.14, 12), skinMat);
  neck.position.y = 1.56;
  g.add(neck);
  const head = buildRealisticHead(skinMat, 0x5c5a55, {
    smile: 0,
    mustache: 'thick',
    beard: 'full_salt_pepper',
    hairStyle: 'taqiyah_cap',
  });
  head.position.set(0, 1.74, 0.01);
  g.add(head);

  // Left arm holding leather-bound Quran with embossed gold emblem
  const armL = makeArm(1, skinMat, kurtaMat, 0.54);
  armL.rotation.x = -0.68;
  const quran = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.065), quranMat);
  quran.position.set(-0.08, -0.56, 0.12);
  quran.rotation.z = 0.28;
  armL.add(quran);
  const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.072, 12), goldMat);
  emblem.rotation.x = Math.PI / 2;
  emblem.position.set(-0.08, -0.56, 0.12);
  armL.add(emblem);

  const armR = makeArm(-1, skinMat, kurtaMat, 0.54);
  g.add(armL, armR);
  addSandals(g, skinMat, 0x5c361d, false);

  return { group: g, waveArm: armR, waveSign: -1, head };
}

/** 6. SUGARCANE FARMER (Velu Anna) — rebuilt from `farmer_0940f892.png` */
export function buildSugarcaneFarmer(tex: VillageTextures, def: NpcDef): CastBuildResult {
  const g = new THREE.Group();
  const skinMat = makeSkinMat(tex, def.skinTone, 0.56);
  const shirtMat = makeClothMat(tex, 0xffffff, tex.plaidShirtBlue);
  const lungiMat = makeClothMat(tex, 0xffffff, tex.plaidBrownLungi, THREE.DoubleSide);
  const redCordMat = new THREE.MeshStandardMaterial({ color: 0xcc2620, roughness: 0.72 });
  const caneMat = new THREE.MeshStandardMaterial({ color: 0x628c38, roughness: 0.65 });
  const purpleCaneMat = new THREE.MeshStandardMaterial({ color: 0x6b3a50, roughness: 0.62 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x9aa2aa, metalness: 0.82, roughness: 0.28 });

  const lungi = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.265, 0.58, 20), lungiMat);
  lungi.scale.set(1.06, 1, 0.82);
  lungi.position.y = 0.74;
  lungi.castShadow = true;
  g.add(lungi);

  const waistBelt = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.042, 8, 22),
    makeClothMat(tex, 0xd8cdb8),
  );
  waistBelt.scale.set(1.08, 0.82, 1);
  waistBelt.rotation.x = Math.PI / 2;
  waistBelt.position.y = 1.02;
  g.add(waistBelt);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.23, 0.52, 18), shirtMat);
  torso.scale.set(1.12, 1, 0.78);
  torso.position.y = 1.28;
  torso.castShadow = true;
  g.add(torso);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.105, 0.15, 12), skinMat);
  neck.position.y = 1.56;
  g.add(neck);
  const head = buildRealisticHead(skinMat, 0x1d1612, {
    smile: 1,
    mustache: 'thick',
    hairStyle: 'urumaal_bandana',
  });
  head.position.set(0, 1.74, 0.01);
  g.add(head);

  // Left arm holds a freshly cut purple-green sugarcane stalk
  const armL = makeArm(1, skinMat, shirtMat, 0.28);
  armL.rotation.x = -0.38;
  const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 1.05, 8), purpleCaneMat);
  cane.position.set(0.02, -0.58, 0.06);
  armL.add(cane);

  // Right arm with red sacred wristband & lowered curved harvest sickle (aruval)
  const armR = makeArm(-1, skinMat, shirtMat, 0.28, redCordMat, 1);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.18, 8), new THREE.MeshStandardMaterial({ color: 0x5c361a }));
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0, -0.62, 0.08);
  armR.add(handle);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.075, 0.36), steelMat);
  blade.position.set(0, -0.62, 0.3);
  armR.add(blade);
  g.add(armL, armR);

  // Bare muscular lower legs
  [-0.12, 0.12].forEach((lx) => {
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.056, 0.44, 12), skinMat);
    calf.position.set(lx, 0.24, 0);
    g.add(calf);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.055, 0.25), skinMat);
    foot.position.set(lx, 0.028, 0.055);
    g.add(foot);
  });

  // Tall bundle of freshly harvested sugarcane stalks standing right beside him
  for (let i = 0; i < 6; i++) {
    const stalk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.044, 2.3 + (i % 3) * 0.2, 7),
      i % 2 === 0 ? caneMat : purpleCaneMat,
    );
    const ang = (i / 6) * Math.PI * 2;
    stalk.position.set(0.68 + Math.cos(ang) * 0.09, 1.15, 0.15 + Math.sin(ang) * 0.09);
    stalk.rotation.z = -0.06;
    stalk.castShadow = true;
    g.add(stalk);
  }
  const rope = new THREE.Mesh(
    new THREE.TorusGeometry(0.15, 0.02, 6, 14),
    new THREE.MeshStandardMaterial({ color: 0xb99446, roughness: 0.9 }),
  );
  rope.rotation.x = Math.PI / 2;
  rope.position.set(0.68, 1.05, 0.15);
  g.add(rope);

  return { group: g, waveArm: armL, waveSign: 1, head };
}

/** 7. CATTLE OWNER (Karthik) — rebuilt from `cattle_owner_c199d561.jpg` */
export function buildCattleOwner(tex: VillageTextures, def: NpcDef): CastBuildResult {
  const g = new THREE.Group();
  const skinMat = makeSkinMat(tex, def.skinTone, 0.54);
  const vestMat = makeClothMat(tex, 0xf2ede0, undefined, THREE.FrontSide, 0.85);
  const lungiMat = makeClothMat(tex, 0xffffff, tex.plaidBlueLungi, THREE.DoubleSide);
  const towelMat = makeClothMat(tex, 0xe8d5c2, tex.plaidShirtBrown);
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlank, color: 0x6b4728, roughness: 0.88 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc9ab6d, roughness: 0.92 });

  const lungi = new THREE.Mesh(new THREE.CylinderGeometry(0.238, 0.258, 0.54, 20), lungiMat);
  lungi.scale.set(1.06, 1, 0.8);
  lungi.position.y = 0.76;
  lungi.castShadow = true;
  g.add(lungi);

  // Off-white sleeveless cotton baniyan vest
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.248, 0.22, 0.54, 18), vestMat);
  torso.scale.set(1.12, 1, 0.76);
  torso.position.y = 1.28;
  torso.castShadow = true;
  g.add(torso);

  // Towel draped over LEFT shoulder (+X)
  const thunduCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.17, 1.0, 0.18),
    new THREE.Vector3(0.165, 1.44, 0.17),
    new THREE.Vector3(0.155, 1.56, 0.0),
    new THREE.Vector3(0.16, 1.38, -0.175),
    new THREE.Vector3(0.17, 1.0, -0.185),
  ]);
  const thundu = new THREE.Mesh(new THREE.TubeGeometry(thunduCurve, 18, 0.064, 6, false), towelMat);
  thundu.scale.set(1.15, 1, 0.48);
  g.add(thundu);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.105, 0.16, 12), skinMat);
  neck.position.y = 1.56;
  g.add(neck);
  const head = buildRealisticHead(skinMat, 0x1c1512, {
    smile: 0,
    mustache: 'thick',
    beard: 'stubble',
    hairStyle: 'wavy_young',
  });
  head.position.set(0, 1.74, 0.01);
  g.add(head);

  const armL = makeArm(1, skinMat);
  // Coiled hemp cattle rope on left hand
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 6, 16), ropeMat);
  rope.position.set(0.04, -0.64, 0.04);
  armL.add(rope);
  const armR = makeArm(-1, skinMat);
  g.add(armL, armR);

  // Long rustic wooden herding staff grounded beside right hand
  const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 1.52, 8), woodMat);
  staff.position.set(-0.38, 0.76, 0.16);
  staff.rotation.z = -0.04;
  staff.castShadow = true;
  g.add(staff);

  // Muscular lower legs + brown leather sandals
  [-0.12, 0.12].forEach((lx) => {
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.056, 0.42, 12), skinMat);
    calf.position.set(lx, 0.28, 0);
    g.add(calf);
  });
  addSandals(g, skinMat, 0x624026, false);

  return { group: g, waveArm: armL, waveSign: 1, head };
}

/** Reusable realistic commuter motorbike / classic moped builder */
function buildMotorbikeProp(bodyColor: number, isMoped: boolean): THREE.Group {
  const bike = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xbac2ca, metalness: 0.85, roughness: 0.25 });
  const paintMat = new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.45, roughness: 0.34 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1d1d20, roughness: 0.92 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x222024, roughness: 0.8 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff0c4, emissive: 0xffd07a, emissiveIntensity: 0.3 });

  // Front & rear spoked wheels
  [-0.68, 0.68].forEach((wz) => {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.056, 10, 22), tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.position.set(0, 0.33, wz);
    tire.castShadow = true;
    bike.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 14), metalMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(0, 0.33, wz);
    bike.add(rim);
  });

  // Chassis frame, engine block & fuel tank
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.42), metalMat);
  engine.position.set(0, 0.42, 0.0);
  bike.add(engine);
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.3, isMoped ? 0.16 : 0.24, isMoped ? 0.34 : 0.54), paintMat);
  tank.position.set(0, isMoped ? 0.68 : 0.78, isMoped ? 0.24 : 0.18);
  tank.castShadow = true;
  bike.add(tank);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, isMoped ? 0.62 : 0.78), seatMat);
  seat.position.set(0, 0.76, -0.34);
  seat.castShadow = true;
  bike.add(seat);

  // Forks, handlebar, round headlamp & exhaust pipe
  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 8), metalMat);
  fork.position.set(0, 0.64, 0.56);
  fork.rotation.x = 0.28;
  bike.add(fork);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8), metalMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.96, 0.46);
  bike.add(bar);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.12, 12), lampMat);
  lamp.rotation.x = Math.PI / 2;
  lamp.position.set(0, 0.88, 0.6);
  bike.add(lamp);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.92, 8), metalMat);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0.18, 0.29, -0.32);
  bike.add(exhaust);

  return bike;
}

/** 8. YOUNG VILLAGE GUY WITH BLACK MOTORBIKE (Arun) — from `npc_1_544c063d.jpg` */
export function buildBikeYouth(tex: VillageTextures, def: NpcDef): CastBuildResult {
  const g = new THREE.Group();
  const skinMat = makeSkinMat(tex, def.skinTone, 0.54);
  const shirtMat = makeClothMat(tex, 0xffffff, tex.plaidShirtWarm);
  const whiteVestMat = makeClothMat(tex, 0xf6f3ec);
  const lungiMat = makeClothMat(tex, 0xffffff, tex.plaidBlueLungi, THREE.DoubleSide);
  const towelMat = makeClothMat(tex, 0xdd7d5d);

  const lungi = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.252, 0.5, 20), lungiMat);
  lungi.scale.set(1.06, 1, 0.8);
  lungi.position.y = 0.78;
  g.add(lungi);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.215, 0.54, 18), shirtMat);
  torso.scale.set(1.12, 1, 0.76);
  torso.position.y = 1.28;
  torso.castShadow = true;
  g.add(torso);
  const innerVest = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.44, 0.04), whiteVestMat);
  innerVest.position.set(0, 1.28, 0.17);
  g.add(innerVest);

  // Peach-terracotta striped towel wrapped around neck
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.04, 8, 18), towelMat);
  scarf.rotation.x = Math.PI / 2 - 0.18;
  scarf.position.set(0, 1.5, 0.01);
  g.add(scarf);
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.36, 0.03), towelMat);
  scarfTail.position.set(0.14, 1.32, 0.17);
  g.add(scarfTail);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.095, 0.14, 12), skinMat);
  neck.position.y = 1.56;
  g.add(neck);
  const head = buildRealisticHead(skinMat, 0x1e1612, {
    smile: 1,
    mustache: 'neat',
    beard: 'stubble',
    hairStyle: 'wavy_young',
  });
  head.position.set(0, 1.74, 0.01);
  g.add(head);

  const armL = makeArm(1, skinMat, shirtMat, 0.28);
  const armR = makeArm(-1, skinMat, shirtMat, 0.28);
  g.add(armL, armR);
  [-0.11, 0.11].forEach((lx) => {
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.052, 0.48, 12), skinMat);
    calf.position.set(lx, 0.3, 0);
    g.add(calf);
  });
  addSandals(g, skinMat, 0x2f5a8c, false);

  // Black commuter Splendor-style motorbike parked right behind/beside him
  const bike = buildMotorbikeProp(0x1f2228, false);
  bike.position.set(0.1, 0, -0.78);
  bike.rotation.y = Math.PI * 0.48;
  g.add(bike);

  return { group: g, waveArm: armL, waveSign: 1, head };
}

/** 9. MOPED UNCLE (Suresh Uncle) — from `npc_2_581aa5fd.jpg` */
export function buildMopedUncle(tex: VillageTextures, def: NpcDef): CastBuildResult {
  const g = new THREE.Group();
  const skinMat = makeSkinMat(tex, def.skinTone, 0.58);
  const shirtMat = makeClothMat(tex, 0xffffff, tex.plaidShirtBrown);
  const lungiMat = makeClothMat(tex, 0xffffff, tex.plaidBrownLungi, THREE.DoubleSide);
  const vestMat = makeClothMat(tex, 0xf2eee4);

  const lungi = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.268, 0.56, 20), lungiMat);
  lungi.scale.set(1.06, 1, 0.82);
  lungi.position.y = 0.76;
  g.add(lungi);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.258, 0.24, 0.54, 18), shirtMat);
  torso.scale.set(1.12, 1, 0.78);
  torso.position.y = 1.28;
  torso.castShadow = true;
  g.add(torso);
  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.44, 0.04), vestMat);
  vest.position.set(0, 1.28, 0.175);
  g.add(vest);

  const thundu = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.34), vestMat);
  thundu.position.set(0.17, 1.32, 0);
  g.add(thundu);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.105, 0.15, 12), skinMat);
  neck.position.y = 1.56;
  g.add(neck);
  const head = buildRealisticHead(skinMat, 0x3b3a36, {
    smile: 0,
    mustache: 'thick',
    beard: 'stubble',
    hairStyle: 'salt_pepper_wavy',
  });
  head.position.set(0, 1.74, 0.01);
  g.add(head);

  const armL = makeArm(1, skinMat, shirtMat, 0.28);
  const armR = makeArm(-1, skinMat, shirtMat, 0.28);
  g.add(armL, armR);
  [-0.12, 0.12].forEach((lx) => {
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.054, 0.44, 12), skinMat);
    calf.position.set(lx, 0.26, 0);
    g.add(calf);
  });
  addSandals(g, skinMat, 0x5c361a, false);

  const moped = buildMotorbikeProp(0x8e522e, true);
  moped.position.set(0.45, 0, -0.78);
  moped.rotation.y = Math.PI * 0.55;
  g.add(moped);

  return { group: g, waveArm: armL, waveSign: 1, head };
}

/** 10. VILLAGE THATHA (Rangasamy Thatha) — from `npc_3_44cdcb88.jpg` */
export function buildVillageThatha(tex: VillageTextures, def: NpcDef): CastBuildResult {
  const g = new THREE.Group();
  const skinMat = makeSkinMat(tex, def.skinTone, 0.64);
  const whiteCloth = makeClothMat(tex, 0xf2ece0, undefined, THREE.DoubleSide);
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlank, color: 0x6b4728, roughness: 0.9 });

  const veshti = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.258, 0.54, 20), whiteCloth);
  veshti.scale.set(1.06, 1, 0.8);
  veshti.position.y = 0.74;
  g.add(veshti);
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.215, 0.54, 16), skinMat);
  chest.scale.set(1.08, 1, 0.74);
  chest.position.y = 1.24;
  chest.castShadow = true;
  g.add(chest);

  const thundu = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.5, 0.34), whiteCloth);
  thundu.position.set(0.16, 1.32, 0);
  g.add(thundu);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.095, 0.15, 12), skinMat);
  neck.position.y = 1.54;
  g.add(neck);
  const head = buildRealisticHead(skinMat, 0xd8d5ce, {
    smile: 0,
    mustache: 'elder_white',
    hairStyle: 'balding_white',
  });
  head.position.set(0, 1.71, 0.01);
  g.add(head);

  const armL = makeArm(1, skinMat);
  const armR = makeArm(-1, skinMat);
  g.add(armL, armR);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.94, 8), woodMat);
  stick.position.set(-0.34, 0.47, 0.18);
  stick.castShadow = true;
  g.add(stick);

  [-0.11, 0.11].forEach((lx) => {
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.05, 0.46, 12), skinMat);
    calf.position.set(lx, 0.24, 0);
    g.add(calf);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.05, 0.24), skinMat);
    foot.position.set(lx, 0.025, 0.05);
    g.add(foot);
  });

  return { group: g, waveArm: armL, waveSign: 1, head };
}

/** 11. MEENA GIRL (Teal half-saree & forest-green brocade skirt) — from `npc_4_a7b8b85c.jpg` */
export function buildMeenaGirl(tex: VillageTextures, def: NpcDef): CastBuildResult {
  const g = new THREE.Group();
  const skinMat = makeSkinMat(tex, def.skinTone, 0.52);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6b53c, metalness: 0.85, roughness: 0.24 });
  const tealMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d6f85,
    roughness: 0.52,
    sheen: 0.58,
    sheenColor: new THREE.Color(0x88cbd8),
    side: THREE.DoubleSide,
  });
  const greenSkirtMat = makeSilkMat(tex.pavadaiGreenBrocade, 0xffffff, 0xe8c474);

  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.37, 0.94, 26), greenSkirtMat);
  skirt.scale.set(1.06, 1, 0.86);
  skirt.position.y = 0.5;
  skirt.castShadow = true;
  g.add(skirt);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.175, 0.44, 18), tealMat);
  torso.scale.set(1.08, 1, 0.74);
  torso.position.y = 1.24;
  g.add(torso);
  const dhavani = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.76, 0.055), tealMat);
  dhavani.position.set(-0.08, 1.22, 0.165);
  dhavani.rotation.z = 0.34;
  g.add(dhavani);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.14, 12), skinMat);
  neck.position.y = 1.5;
  g.add(neck);
  const head = buildRealisticHead(skinMat, 0x1a1310, {
    smile: 0,
    bindi: true,
    jhumka: true,
    hairStyle: 'side_braid_jasmine',
    female: true,
    braidSide: 1,
    goldMat,
  });
  head.position.set(0, 1.69, 0.01);
  g.add(head);

  const armL = makeArm(1, skinMat, tealMat, 0.24, goldMat, 2);
  const armR = makeArm(-1, skinMat, tealMat, 0.24, goldMat, 2);
  g.add(armL, armR);
  addBareFeet(g, skinMat);

  return { group: g, waveArm: armL, waveSign: 1, head };
}

/** 12. MUSTARD PLAID SAREE AUNTIE (Kamala Auntie) — from `npc_5_85d87b8c.jpg` */
export function buildMustardSareeWoman(tex: VillageTextures, def: NpcDef): CastBuildResult {
  const g = new THREE.Group();
  const skinMat = makeSkinMat(tex, def.skinTone, 0.56);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6b53c, metalness: 0.85, roughness: 0.24 });
  const blouseMat = makeClothMat(tex, 0xc88e36);
  const sareeMat = makeClothMat(tex, 0xffffff, tex.sareeMustardPlaid, THREE.DoubleSide, 0.74);

  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.36, 0.94, 24), sareeMat);
  skirt.scale.set(1.06, 1, 0.86);
  skirt.position.y = 0.5;
  g.add(skirt);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.215, 0.46, 18), blouseMat);
  torso.scale.set(1.1, 1, 0.78);
  torso.position.y = 1.24;
  g.add(torso);
  const pallu = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.82, 0.055), sareeMat);
  pallu.position.set(0.11, 1.22, 0.175);
  pallu.rotation.z = -0.3;
  g.add(pallu);
  const thaali = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.008, 6, 16, Math.PI * 1.1), goldMat);
  thaali.position.set(0, 1.38, 0.15);
  thaali.rotation.x = Math.PI * 0.72;
  g.add(thaali);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.088, 0.14, 12), skinMat);
  neck.position.y = 1.5;
  g.add(neck);
  const head = buildRealisticHead(skinMat, 0x1e1814, {
    smile: 0,
    bindi: true,
    sindoor: true,
    jhumka: true,
    hairStyle: 'low_bun_flowers',
    female: true,
    goldMat,
  });
  head.position.set(0, 1.69, 0.01);
  g.add(head);

  const armL = makeArm(1, skinMat, blouseMat, 0.24, goldMat, 2);
  const armR = makeArm(-1, skinMat, blouseMat, 0.24, goldMat, 2);
  g.add(armL, armR);
  addBareFeet(g, skinMat);

  return { group: g, waveArm: armL, waveSign: 1, head };
}

/** 13. ELDER PAATI (Valli Paati) — from `npc_6_b80a7d43.jpg` */
export function buildElderPaati(tex: VillageTextures, def: NpcDef): CastBuildResult {
  const g = new THREE.Group();
  const skinMat = makeSkinMat(tex, def.skinTone, 0.64);
  const maroonBlouse = makeClothMat(tex, 0x763029);
  const sareeMat = makeClothMat(tex, 0xffffff, tex.sareeMaroonPlaid, THREE.DoubleSide, 0.8);

  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.355, 0.9, 24), sareeMat);
  skirt.scale.set(1.06, 1, 0.85);
  skirt.position.y = 0.48;
  g.add(skirt);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.21, 0.44, 18), maroonBlouse);
  torso.scale.set(1.08, 1, 0.78);
  torso.position.y = 1.18;
  g.add(torso);
  const pallu = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.78, 0.055), sareeMat);
  pallu.position.set(0.11, 1.16, 0.165);
  pallu.rotation.z = -0.32;
  g.add(pallu);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.086, 0.13, 12), skinMat);
  neck.position.y = 1.44;
  g.add(neck);
  const head = buildRealisticHead(skinMat, 0xd8d5ce, {
    smile: 0,
    hairStyle: 'silver_bun',
    female: true,
  });
  head.position.set(0, 1.63, 0.01);
  g.add(head);

  const armL = makeArm(1, skinMat, maroonBlouse, 0.24);
  const armR = makeArm(-1, skinMat, maroonBlouse, 0.24);
  g.add(armL, armR);
  addBareFeet(g, skinMat);

  return { group: g, waveArm: armL, waveSign: 1, head };
}
