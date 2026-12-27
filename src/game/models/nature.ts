import * as THREE from 'three';
import {
  CollisionWorld,
  WATER_LEVEL_Y,
  fbm,
  getRiverCenterX,
  getRiverDistance,
  getRiverHalfWidth,
  getTerrainHeight,
  hash2D,
} from '../terrain';
import type { VillageTextures } from '../textures';

export interface AnimatedNatureRefs {
  waterUniforms: { uTime: { value: number }; uSunDir: { value: THREE.Vector3 }; uSkyColor: { value: THREE.Color } };
  waterfallUniforms: { uTime: { value: number } };
  mistPuffs: Array<{ mesh: THREE.Mesh; phase: number; baseX: number; baseY: number; baseZ: number }>;
  swayingPalms: Array<{ crown: THREE.Group; phase: number }>;
  birds: Array<{ group: THREE.Group; angle: number; radius: number; height: number; speed: number }>;
}

/** Sculpted continuous terrain mesh with rich vertex-color biome blending */
export function buildTerrain(tex: VillageTextures): THREE.Mesh {
  const size = 460;
  const segs = 160;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  const cLushGrass = new THREE.Color(0x6b943a);
  const cGoldenGrass = new THREE.Color(0x9ca448);
  const cDryEarth = new THREE.Color(0xc49f6e);
  const cRiverBed = new THREE.Color(0x4c5848);
  const cHillForest = new THREE.Color(0x3f6b32);
  const cRockCliff = new THREE.Color(0x6f6c62);
  const cHighMist = new THREE.Color(0x4f7842);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    const n = fbm(x * 0.04, z * 0.04, 2);
    const rDist = z > -82 ? getRiverDistance(x, z) - getRiverHalfWidth(z) : 99;

    // Base biome blend
    tmp.copy(cLushGrass).lerp(cGoldenGrass, Math.max(0, Math.min(1, n * 1.15 - 0.15)));

    // Warm village ground around central houses/street
    const villageCenter = Math.hypot(x - 32, z - 8);
    if (villageCenter < 48) {
      const vt = Math.max(0, 1 - villageCenter / 48);
      tmp.lerp(cDryEarth, vt * 0.55);
    }

    // Riverbank & submerged riverbed tint
    if (rDist < 4.5) {
      const bankT = Math.max(0, 1 - rDist / 4.5);
      tmp.lerp(y < WATER_LEVEL_Y + 0.1 ? cRiverBed : cDryEarth, bankT * 0.85);
    }

    // Mountain forest & exposed rocky granite cliff faces
    if (y > 4.5) {
      const altT = Math.min(1, (y - 4.5) / 18);
      tmp.lerp(cHillForest, altT * 0.88);
      if (y > 18) {
        const rockT = Math.min(1, (y - 18) / 22);
        const cliffNoise = fbm(x * 0.08, z * 0.08, 2);
        tmp.lerp(cliffNoise > 0.45 ? cRockCliff : cHighMist, rockT * 0.82);
      }
    }

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: tex.earthGround,
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.0,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/** C: Winding River Water Surface with animated GLSL flowing current, fresnel sky reflection & foam */
export function buildRiverWater(anim: AnimatedNatureRefs): THREE.Group {
  const group = new THREE.Group();
  const zMin = -80;
  const zMax = 185;
  const zSegs = 90;
  const xSegs = 10;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let zi = 0; zi <= zSegs; zi++) {
    const vz = zi / zSegs;
    const z = THREE.MathUtils.lerp(zMin, zMax, vz);
    const cx = getRiverCenterX(z);
    const hw = getRiverHalfWidth(z) + 2.4; // tuck edge slightly under riverbank slope
    for (let xi = 0; xi <= xSegs; xi++) {
      const u = xi / xSegs;
      const x = cx + (u * 2 - 1) * hw;
      positions.push(x, WATER_LEVEL_Y, z);
      uvs.push(u, vz * 22);
    }
  }

  const row = xSegs + 1;
  for (let zi = 0; zi < zSegs; zi++) {
    for (let xi = 0; xi < xSegs; xi++) {
      const a = zi * row + xi;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const waterMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: anim.waterUniforms.uTime,
      uSunDir: anim.waterUniforms.uSunDir,
      uSkyColor: anim.waterUniforms.uSkyColor,
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.y += sin(uv.y * 8.0 - uTime * 2.4 + uv.x * 5.0) * 0.055;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSkyColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float wave(vec2 p) {
        return sin(p.x * 18.0 + sin(p.y * 6.0 - uTime * 1.8) * 1.2)
             * cos(p.y * 10.0 - uTime * 2.5) * 0.5 + 0.5;
      }

      void main() {
        float edgeDist = abs(vUv.x - 0.5) * 2.0;
        float w1 = wave(vUv * vec2(1.4, 2.2));
        float w2 = wave(vUv * vec2(2.6, 3.8) + vec2(0.4, -uTime * 0.14));
        float ripple = (w1 + w2) * 0.5;

        vec3 deepCol = vec3(0.08, 0.36, 0.44);
        vec3 shallowCol = vec3(0.20, 0.58, 0.56);
        vec3 baseCol = mix(deepCol, shallowCol, smoothstep(0.35, 0.9, edgeDist));

        // Sky Fresnel reflection
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 norm = normalize(vec3((w1 - 0.5) * 0.22, 1.0, (w2 - 0.5) * 0.22));
        float fresnel = pow(1.0 - max(0.0, dot(viewDir, norm)), 3.0);
        vec3 col = mix(baseCol, uSkyColor * 0.92, clamp(fresnel * 0.65, 0.0, 0.68));

        // Sun glint sparkles
        vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(0.0, dot(norm, halfVec)), 52.0);
        col += vec3(1.0, 0.92, 0.72) * spec * 0.85;

        // Shoreline gentle foam edge & current streaks
        float foam = smoothstep(0.76, 0.95, edgeDist + ripple * 0.18);
        float streak = smoothstep(0.84, 0.98, ripple) * (1.0 - smoothstep(0.65, 0.85, edgeDist)) * 0.35;
        col = mix(col, vec3(0.92, 0.97, 0.99), clamp(foam * 0.6 + streak, 0.0, 0.75));

        gl_FragColor = vec4(col, 0.88);
      }
    `,
    transparent: true,
    depthWrite: true,
  });

  const water = new THREE.Mesh(geo, waterMat);
  water.receiveShadow = true;
  group.add(water);

  // Floating lotus pads & pink lotus blossoms on calm river bends
  const padMat = new THREE.MeshStandardMaterial({ color: 0x3b7a3c, roughness: 0.62 });
  const lotusMat = new THREE.MeshStandardMaterial({ color: 0xf27da1, roughness: 0.45 });
  const padSpots: Array<[number, number]> = [
    [-38, -14], [-35, -4], [-33, 14], [-28, 22], [-18, 56], [-11, 61], [2, 74],
  ];
  padSpots.forEach(([px, pz], idx) => {
    for (let k = 0; k < 3; k++) {
      const ox = px + (k - 1) * 1.45;
      const oz = pz + (k % 2 === 0 ? 0.6 : -0.8);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.55 + (k % 2) * 0.18, 0.55, 0.05, 10), padMat);
      pad.position.set(ox, WATER_LEVEL_Y + 0.05, oz);
      group.add(pad);
      if (k === 1 || (idx + k) % 3 === 0) {
        const flower = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.3, 7), lotusMat);
        flower.rotation.x = Math.PI;
        flower.position.set(ox, WATER_LEVEL_Y + 0.18, oz);
        group.add(flower);
      }
    }
  });

  // Traditional wooden river boats moored gently along the riverbank (matching hero scene art)
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x623b20, roughness: 0.82 });
  const oarMat = new THREE.MeshStandardMaterial({ color: 0x9b7143, roughness: 0.78 });
  const buildRiverBoat = (bx: number, bz: number, rotY: number) => {
    const boat = new THREE.Group();
    boat.position.set(bx, WATER_LEVEL_Y + 0.14, bz);
    boat.rotation.y = rotY;

    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.45, 4.6), hullMat);
    hull.scale.set(1, 0.9, 1);
    hull.castShadow = true;
    boat.add(hull);

    // Curved tapered bow & stern
    [-2.55, 2.55].forEach((sz) => {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.82, 1.35, 4), hullMat);
      tip.rotation.x = sz > 0 ? Math.PI / 2 : -Math.PI / 2;
      tip.rotation.y = Math.PI / 4;
      tip.scale.set(1.05, 0.48, 0.65);
      tip.position.set(0, 0.08, sz);
      boat.add(tip);
    });

    // Crossbench thwarts & resting bamboo oar
    [-1.1, 0.2, 1.3].forEach((sz) => {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.1, 0.38), oarMat);
      seat.position.set(0, 0.28, sz);
      boat.add(seat);
    });
    const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.8, 6), oarMat);
    oar.rotation.x = Math.PI / 2;
    oar.rotation.z = 0.24;
    oar.position.set(0.35, 0.36, -0.1);
    boat.add(oar);

    group.add(boat);
  };
  buildRiverBoat(-31, 16, 0.45);
  buildRiverBoat(-18, 57, -0.58);

  return group;
}

/** B: Shimmering cascading Waterfall tumbling down the northern mountain cliff */
export function buildWaterfall(anim: AnimatedNatureRefs): THREE.Group {
  const group = new THREE.Group();

  const wfGeo = new THREE.PlaneGeometry(9.5, 36, 8, 24);
  const wfMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: anim.waterfallUniforms.uTime,
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        // Gentle forward arc outward as water tumbles down the cliff
        p.z += sin(uv.y * 3.14159) * 2.2;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float flow1 = sin(vUv.x * 26.0 + sin(vUv.y * 8.0) * 0.8) * 0.5 + 0.5;
        float flow2 = sin(vUv.y * 34.0 + uTime * 7.5 + flow1 * 3.0) * 0.5 + 0.5;
        float edge = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
        float splash = smoothstep(0.28, 0.0, vUv.y);
        vec3 col = mix(vec3(0.45, 0.78, 0.90), vec3(0.95, 0.99, 1.0), flow2 * 0.65 + splash * 0.55);
        float alpha = edge * (0.68 + flow2 * 0.24 + splash * 0.25);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.94));
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const falls = new THREE.Mesh(wfGeo, wfMat);
  falls.position.set(-26, 15.5, -83.5);
  falls.rotation.x = -0.18;
  group.add(falls);

  // Rocky cliff boulders framing the waterfall rim
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x625f58, roughness: 0.92 });
  [[-33, 2, -82, 4.8], [-19, 2, -82, 4.5], [-34, 16, -86, 5.4], [-18, 15, -86, 5.0]].forEach(
    ([rx, ry, rz, s]) => {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 1), rockMat);
      rock.position.set(rx, ry, rz);
      rock.scale.set(1.2, 1.4, 0.9);
      rock.castShadow = true;
      rock.receiveShadow = true;
      group.add(rock);
    },
  );

  // Rising spray mist puffs at plunge pool base
  const mistGeo = new THREE.SphereGeometry(2.6, 8, 8);
  const mistMat = new THREE.MeshBasicMaterial({ color: 0xeef9ff, transparent: true, opacity: 0.34, depthWrite: false });
  for (let i = 0; i < 8; i++) {
    const puff = new THREE.Mesh(mistGeo, mistMat.clone());
    const bx = -26 + (i - 3.5) * 1.9;
    const by = 0.2;
    const bz = -77 + (i % 3) * 1.6;
    puff.position.set(bx, by, bz);
    group.add(puff);
    anim.mistPuffs.push({ mesh: puff, phase: i * 0.14, baseX: bx, baseY: by, baseZ: bz });
  }

  return group;
}

/** D: Terraced Paddy Fields, Sugarcane Groves, Scarecrow & Farm Shed */
export function buildFarmFields(
  tex: VillageTextures,
  colliders: CollisionWorld,
): THREE.Group {
  const group = new THREE.Group();

  const bundMat = new THREE.MeshStandardMaterial({ color: 0x8f7146, roughness: 0.95 });
  const paddyGreenMat = new THREE.MeshStandardMaterial({ map: tex.paddyField, color: 0x88b836, roughness: 0.88 });
  const paddyGoldMat = new THREE.MeshStandardMaterial({ map: tex.paddyField, color: 0xc2b846, roughness: 0.88 });
  const thatchMat = new THREE.MeshStandardMaterial({ map: tex.palmThatch, roughness: 0.94 });
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlank, roughness: 0.86 });

  const plots: Array<[number, number, number, number, boolean]> = [
    [-64, -22, 22, 16, false],
    [-66, -2, 24, 18, true],
    [-62, 18, 22, 16, false],
    [-64, 52, 24, 16, true],
    [-86, -12, 18, 22, true],
    [-86, 16, 18, 22, false],
    [-86, 44, 18, 20, false],
  ];

  plots.forEach(([x, z, w, d, golden], idx) => {
    const gy = getTerrainHeight(x, z);
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(w - 1.2, d - 1.2),
      golden ? paddyGoldMat : paddyGreenMat,
    );
    pad.name = `paddy_plot_${idx}`;
    pad.userData = { x, z, w: w - 1.0, d: d - 1.0, gy };
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(x, gy + 0.14, z);
    pad.receiveShadow = true;
    group.add(pad);

    // Raised earth bund rims framing each paddy plot
    [[0, d * 0.5, w, 0.8], [0, -d * 0.5, w, 0.8], [w * 0.5, 0, 0.8, d], [-w * 0.5, 0, 0.8, d]].forEach(
      ([ox, oz, bw, bd]) => {
        const bund = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.36, bd), bundMat);
        bund.position.set(x + ox, gy + 0.16, z + oz);
        bund.receiveShadow = true;
        group.add(bund);
      },
    );
  });

  // InstancedMesh tall sugarcane stalks along the southern farm edge & riverbank
  const caneGeo = new THREE.CylinderGeometry(0.06, 0.08, 3.6, 6);
  caneGeo.translate(0, 1.8, 0);
  const caneMat = new THREE.MeshStandardMaterial({ color: 0x5c9638, roughness: 0.72 });
  const caneCount = 240;
  const caneInst = new THREE.InstancedMesh(caneGeo, caneMat, caneCount);
  caneInst.castShadow = true;
  const leafGeo = new THREE.ConeGeometry(0.28, 1.4, 4);
  leafGeo.translate(0, 3.9, 0);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x45802b, roughness: 0.75 });
  const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, caneCount);

  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();
  for (let i = 0; i < caneCount; i++) {
    const cluster = i % 6;
    const baseCx = cluster < 3 ? -52 - cluster * 12 : -76 + (cluster - 3) * 14;
    const baseCz = cluster < 3 ? 32 : 44 + (cluster - 3) * 4;
    const x = baseCx + (hash2D(i, 1.1) - 0.5) * 9.5;
    const z = baseCz + (hash2D(i, 2.7) - 0.5) * 5.2;
    const y = getTerrainHeight(x, z);
    dummy.position.set(x, y, z);
    dummy.rotation.set((hash2D(i, 3.3) - 0.5) * 0.14, hash2D(i, 4.1) * Math.PI, (hash2D(i, 5.2) - 0.5) * 0.14);
    dummy.scale.setScalar(0.85 + hash2D(i, 6.4) * 0.45);
    dummy.updateMatrix();
    caneInst.setMatrixAt(i, dummy.matrix);
    leafInst.setMatrixAt(i, dummy.matrix);
    cColor.setHSL(0.25 + (hash2D(i, 7.1) - 0.5) * 0.05, 0.45, 0.36 + hash2D(i, 8.2) * 0.12);
    caneInst.setColorAt(i, cColor);
  }
  caneInst.computeBoundingSphere();
  leafInst.computeBoundingSphere();
  group.add(caneInst, leafInst);

  // Charming wooden scarecrow standing watch over the paddy fields
  const sc = new THREE.Group();
  const sx = -62;
  const sz = 14;
  sc.position.set(sx, getTerrainHeight(sx, sz), sz);
  const vPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.8, 6), woodMat);
  vPole.position.y = 1.4;
  sc.add(vPole);
  const hPole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.0, 6), woodMat);
  hPole.rotation.z = Math.PI / 2;
  hPole.position.y = 2.0;
  sc.add(hPole);
  const shirt = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.9, 0.32),
    new THREE.MeshStandardMaterial({ color: 0x3b6cb5, roughness: 0.9 }),
  );
  shirt.position.y = 1.85;
  sc.add(shirt);
  const potHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xe6d3b3, roughness: 0.8 }),
  );
  potHead.position.y = 2.65;
  sc.add(potHead);
  group.add(sc);

  // Small open thatched farm shelter beside the paddy bund
  const shed = new THREE.Group();
  shed.position.set(-72, getTerrainHeight(-72, -16), -16);
  [-2.2, 2.2].forEach((px) => {
    [-1.8, 1.8].forEach((pz) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.8, 6), woodMat);
      p.position.set(px, 1.4, pz);
      shed.add(p);
    });
  });
  const sRoof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.2, 4), thatchMat);
  sRoof.rotation.y = Math.PI / 4;
  sRoof.scale.set(1.15, 1, 0.95);
  sRoof.position.y = 3.6;
  shed.add(sRoof);
  shed.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  group.add(shed);
  colliders.addBox(-72, -16, 2.4, 2.0, 0, 'farm_shed');

  return group;
}

/** Rich composite Tamil foliage: Coconut Palms, Banyan Tree, Neem/Mango Trees, Banana Plants & Boulders */
export function buildVillageNature(
  tex: VillageTextures,
  anim: AnimatedNatureRefs,
  colliders: CollisionWorld,
): THREE.Group {
  const group = new THREE.Group();

  const barkMat = new THREE.MeshStandardMaterial({ map: tex.treeBark, roughness: 0.92 });
  const palmLeafMat = new THREE.MeshStandardMaterial({
    color: 0x3b7a2c,
    roughness: 0.68,
    side: THREE.DoubleSide,
  });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x3e6f2d, roughness: 0.85 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x7a746a, roughness: 0.9 });

  // Build reusable curving Coconut Palm tree
  const addCoconutPalm = (x: number, z: number, heightScale = 1, leanAngle = 0) => {
    const gy = getTerrainHeight(x, z);
    const palm = new THREE.Group();
    palm.position.set(x, gy, z);
    palm.rotation.y = leanAngle;

    const h = 9.5 * heightScale;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.45 * heightScale, h * 0.45, 0),
      new THREE.Vector3(1.1 * heightScale, h, 0),
    ]);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.28 * heightScale, 7, false), barkMat);
    trunk.castShadow = true;
    palm.add(trunk);

    const crown = new THREE.Group();
    crown.position.set(1.1 * heightScale, h, 0);

    // 7 arching palm fronds
    for (let f = 0; f < 7; f++) {
      const a = (f / 7) * Math.PI * 2;
      const frondCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(Math.cos(a) * 1.9 * heightScale, 0.65 * heightScale, Math.sin(a) * 1.9 * heightScale),
        new THREE.Vector3(Math.cos(a) * 3.7 * heightScale, -0.95 * heightScale, Math.sin(a) * 3.7 * heightScale),
      ]);
      const fGeo = new THREE.TubeGeometry(frondCurve, 6, 0.14 * heightScale, 4, false);
      fGeo.scale(1, 0.45, 1);
      const frond = new THREE.Mesh(fGeo, palmLeafMat);
      frond.castShadow = true;
      crown.add(frond);
    }

    // Small cluster of coconuts
    const cocoMat = new THREE.MeshStandardMaterial({ color: 0x6f5829, roughness: 0.7 });
    for (let c = 0; c < 3; c++) {
      const coco = new THREE.Mesh(new THREE.SphereGeometry(0.22 * heightScale, 6, 6), cocoMat);
      coco.position.set(Math.cos(c * 2.1) * 0.35, -0.25, Math.sin(c * 2.1) * 0.35);
      crown.add(coco);
    }

    palm.add(crown);
    group.add(palm);
    anim.swayingPalms.push({ crown, phase: hash2D(x, z) * Math.PI * 2 });
    colliders.addCircle(x, z, 0.55, 'palm');
  };

  // Coconut palms lining riverbanks, sacred complex, houses & bridge
  const palmSpots: Array<[number, number, number, number]> = [
    [-29, 32, 1.05, 0.5], [-26, 52, 0.95, 2.2], [-6, 52, 1.0, 4.1],
    [-44, 16, 1.1, 1.3], [-47, -14, 0.95, 3.0], [-42, -38, 1.05, 0.8],
    [31, -36, 1.12, 2.1], [34, -56, 1.15, 0.4], [56, -64, 1.08, 1.9],
    [76, -62, 1.1, 4.5], [94, -36, 1.0, 3.2], [93, -58, 1.05, 2.6],
    [54, 4, 1.08, 0.9], [76, 4, 1.12, 5.1], [82, 34, 1.0, 1.8],
    [42, 48, 0.96, 4.0], [74, 62, 1.05, 2.7], [12, 54, 1.0, 1.1],
    [-56, 48, 1.05, 0.3], [-32, -56, 1.0, 3.5], [4, -54, 1.1, 2.2],
  ];
  palmSpots.forEach(([x, z, s, a]) => addCoconutPalm(x, z, s, a));

  // Grand Spreading Banyan Tree beside the riverbank (matching concept art!)
  const banyan = new THREE.Group();
  const bx = -44;
  const bz = -4;
  banyan.position.set(bx, getTerrainHeight(bx, bz), bz);
  const bTrunk = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.8, 5.2, 10), barkMat);
  bTrunk.position.y = 2.6;
  bTrunk.castShadow = true;
  banyan.add(bTrunk);

  const canopyOffsets: Array<[number, number, number, number]> = [
    [0, 6.2, 0, 4.2], [-2.8, 5.4, 1.6, 3.1], [2.9, 5.6, -1.2, 3.3],
    [1.8, 5.8, 2.6, 2.9], [-2.1, 5.9, -2.3, 3.0],
  ];
  canopyOffsets.forEach(([cx, cy, cz, r]) => {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), canopyMat);
    puff.position.set(cx, cy, cz);
    puff.scale.set(1.18, 0.68, 1.1);
    puff.castShadow = true;
    banyan.add(puff);
  });
  // Hanging aerial prop roots
  for (let r = 0; r < 6; r++) {
    const a = (r / 6) * Math.PI * 2 + 0.3;
    const root = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.8, 5), barkMat);
    root.position.set(Math.cos(a) * 3.1, 2.4, Math.sin(a) * 3.1);
    banyan.add(root);
  }
  group.add(banyan);
  colliders.addCircle(bx, bz, 2.0, 'banyan');

  // InstancedMesh broad-crowned forest trees covering mountain slopes & lush ridge behind the Sacred Complex
  const treeCount = 360;
  const tTrunkGeo = new THREE.CylinderGeometry(0.28, 0.44, 3.6, 6);
  tTrunkGeo.translate(0, 1.8, 0);
  const tCrownGeo = new THREE.DodecahedronGeometry(2.6, 1);
  tCrownGeo.scale(1.1, 0.85, 1.1);
  tCrownGeo.translate(0, 4.4, 0);

  const tTrunks = new THREE.InstancedMesh(tTrunkGeo, barkMat, treeCount);
  const tCrowns = new THREE.InstancedMesh(tCrownGeo, canopyMat, treeCount);
  tTrunks.castShadow = true;
  tCrowns.castShadow = true;
  tCrowns.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  let placed = 0;
  let attempts = 0;
  while (placed < treeCount && attempts < 2200) {
    attempts++;
    const angle = hash2D(attempts, 9.1) * Math.PI * 2;
    const radius = 56 + Math.pow(hash2D(attempts, 4.3), 0.72) * 124;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius - 18;

    // Keep clear of village center, river channel, sacred complex, waterfall & farm core
    if (tz > -68 && Math.abs(tx - getRiverCenterX(tz)) < getRiverHalfWidth(tz) + 6.5) continue;
    if (tx > 28 && tx < 102 && tz > -72 && tz < -24) continue;
    if (tx < -44 && tx > -96 && tz > -32 && tz < 62) continue;
    if (tx > 14 && tx < 88 && tz > -18 && tz < 62) continue;
    if (Math.hypot(tx + 26, tz + 84) < 12) continue;

    const ty = getTerrainHeight(tx, tz);
    if (ty < -0.2 || ty > 38) continue;

    const sc = 0.85 + hash2D(attempts, 2.2) * 0.85;
    dummy.position.set(tx, ty, tz);
    dummy.rotation.set(0, hash2D(attempts, 6.7) * Math.PI * 2, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    tTrunks.setMatrixAt(placed, dummy.matrix);
    tCrowns.setMatrixAt(placed, dummy.matrix);

    cTmp.setHSL(0.28 + (hash2D(attempts, 3.8) - 0.5) * 0.06, 0.44, 0.24 + hash2D(attempts, 1.4) * 0.14);
    tCrowns.setColorAt(placed, cTmp);
    placed++;
  }
  tTrunks.count = placed;
  tCrowns.count = placed;
  tTrunks.computeBoundingSphere();
  tCrowns.computeBoundingSphere();
  group.add(tTrunks, tCrowns);

  // InstancedMesh river boulders along both banks
  const boulderGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const boulderCount = 68;
  const boulders = new THREE.InstancedMesh(boulderGeo, rockMat, boulderCount);
  boulders.castShadow = true;
  boulders.receiveShadow = true;
  for (let i = 0; i < boulderCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = -72 + (i / boulderCount) * 165;
    if (Math.abs(z - 42) < 9) continue; // keep bridge approaches clear
    const cx = getRiverCenterX(z);
    const hw = getRiverHalfWidth(z);
    const x = cx + side * (hw + 0.6 + hash2D(i, 1.7) * 2.2);
    const y = getTerrainHeight(x, z);
    dummy.position.set(x, y + 0.1, z);
    dummy.rotation.set(hash2D(i, 2.2) * 2, hash2D(i, 3.1) * 3, 0);
    dummy.scale.set(0.7 + hash2D(i, 4.4) * 1.1, 0.45 + hash2D(i, 5.5) * 0.55, 0.7 + hash2D(i, 6.6) * 1.0);
    dummy.updateMatrix();
    boulders.setMatrixAt(i, dummy.matrix);
  }
  boulders.computeBoundingSphere();
  group.add(boulders);

  // Graceful soaring village birds circling above the stadium & hills
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x2a2622, side: THREE.DoubleSide });
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([0, 0, 0.15, 0.9, 0.18, -0.2, 0, 0, -0.25], 3),
  );
  for (let b = 0; b < 7; b++) {
    const bg = new THREE.Group();
    const wL = new THREE.Mesh(wingGeo, birdMat);
    const wR = new THREE.Mesh(wingGeo, birdMat);
    wR.scale.x = -1;
    bg.add(wL, wR);
    group.add(bg);
    anim.birds.push({
      group: bg,
      angle: (b / 7) * Math.PI * 2,
      radius: 26 + (b % 3) * 16,
      height: 28 + (b % 4) * 5,
      speed: 0.16 + (b % 3) * 0.04,
    });
  }

  return group;
}

/** Custom procedural atmospheric sky dome matching time-of-day mood colors */
export function buildSkyDome(): {
  mesh: THREE.Mesh;
  uniforms: {
    uTopColor: { value: THREE.Color };
    uMidColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
  };
} {
  const uniforms = {
    uTopColor: { value: new THREE.Color(0x3b7dc4) },
    uMidColor: { value: new THREE.Color(0x82b8e0) },
    uHorizonColor: { value: new THREE.Color(0xf4dfb8) },
    uSunDir: { value: new THREE.Vector3(0.6, 0.45, 0.45).normalize() },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        col = mix(col, uTopColor, smoothstep(0.22, 0.85, h));
        float sunGlow = pow(max(0.0, dot(vWorldDir, normalize(uSunDir))), 18.0);
        float sunDisk = smoothstep(0.996, 0.999, dot(vWorldDir, normalize(uSunDir)));
        col += vec3(1.0, 0.88, 0.65) * sunGlow * 0.42;
        col += vec3(1.0, 0.96, 0.86) * sunDisk * 0.95;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(360, 28, 18), mat);
  return { mesh, uniforms };
}
