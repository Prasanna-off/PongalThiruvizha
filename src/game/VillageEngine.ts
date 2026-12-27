import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BRIDGE_CENTER,
  BRIDGE_HALF_LEN,
  BRIDGE_HALF_WID,
  LANDMARK_MAP,
  LANDMARKS,
  MOOD_CONFIGS,
  STADIUM_CENTER,
  STADIUM_GATE_ANGLE,
  TEMPLE_TERRACE,
} from './constants';
import { VillageAudio } from './audio';
import {
  type AnimatedArchitectureRefs,
  buildCattleYard,
  buildMarketAndBanners,
  buildPongalArchway,
  buildSacredComplex,
  buildStadium,
  buildStoneBridge,
  buildTamilHouses,
  buildVillageRoads,
} from './models/architecture';
import {
  type AnimatedBird,
  type AnimatedCow,
  type AnimatedNpc,
  type BullockCartActor,
  type PlayerRig,
  buildBullockCart,
  buildLivestock,
  buildPlayerRig,
  buildVillageNpcs,
} from './models/actors';
import {
  EXTRA_AMBIENT_VILLAGERS,
  HERO_GLB_SPEC,
  NPC_GLB_SPECS,
  clearGlbCharacterCache,
  disposeGlbObject,
  loadNormalizedGlbCharacter,
} from './models/glbCharacters';
import {
  WORLD_GLB_URLS,
  clearGlbWorldCache,
  loadNormalizedGlbAsset,
} from './models/glbWorld';
import {
  type AnimatedFarmRefs,
  FARM_LOCATIONS,
  buildTreeFarms,
} from './models/farms';
import {
  type AnimatedNatureRefs,
  buildFarmFields,
  buildRiverWater,
  buildSkyDome,
  buildTerrain,
  buildVillageNature,
  buildWaterfall,
} from './models/nature';
import {
  CollisionWorld,
  MAIN_ROAD_CURVE,
  getRiverDistance,
  getRiverHalfWidth,
  getTerrainHeight,
  getWalkableHeight,
} from './terrain';
import { type VillageTextures, createVillageTextures } from './textures';
import type { CameraMode, HudSnapshot, LandmarkId, NpcDef, TimeOfDayMood } from './types';

interface DustParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export class VillageEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onPauseToggle: () => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures: VillageTextures;
  private audio = new VillageAudio();
  private colliders = new CollisionWorld();

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fillLight: THREE.DirectionalLight;
  private skyUniforms: ReturnType<typeof buildSkyDome>['uniforms'];

  private archAnim: AnimatedArchitectureRefs = {
    flags: [],
    lanternMaterials: [],
    lanternLights: [],
    steamParticles: [],
  };
  private natureAnim: AnimatedNatureRefs = {
    waterUniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.6, 0.45, 0.45).normalize() },
      uSkyColor: { value: new THREE.Color(0x82b8e0) },
    },
    waterfallUniforms: { uTime: { value: 0 } },
    mistPuffs: [],
    swayingPalms: [],
    birds: [],
  };

  private farmAnim: AnimatedFarmRefs = {
    swayingPalms: [],
    swayingLeaves: [],
  };

  private playerRig: PlayerRig;
  private npcs: AnimatedNpc[] = [];
  private cows: AnimatedCow[] = [];
  private poultry: AnimatedBird[] = [];
  private ambientVillagers: Array<{ group: THREE.Group; visual: THREE.Group; phase: number }> = [];
  private stadiumCows: Array<{ group: THREE.Group; t: number; speed: number; lateral: number; phase: number }> = [];
  private bullockCart: BullockCartActor;
  private dustPool: DustParticle[] = [];

  // Reusable scratch math objects (zero GC in loop)
  private readonly _v1 = new THREE.Vector3();
  private readonly _v2 = new THREE.Vector3();
  private readonly _camTarget = new THREE.Vector3();
  private readonly _camDesired = new THREE.Vector3();

  // Simulation state
  private running = false;
  private titleMode = true;
  private paused = false;
  private disposed = false;
  private frameId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private hudEmitTimer = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;

  // Player physics & animation state (spawns right on the festive main road near the bridge & Pongal arch)
  private playerPos = new THREE.Vector3(1.5, 0.08, 41.2);
  private playerVelY = 0;
  private playerYaw = -Math.PI * 0.65;
  private isGrounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private walkCycle = 0;
  private stepSoundTimer = 0;
  private stamina = 100;
  private landSquash = 0;

  // Camera state
  private cameraMode: CameraMode = 'follow';
  private activeMood: TimeOfDayMood = 'morning';
  private activeLandmark: LandmarkId | 'player' = 'player';
  private camYaw = -Math.PI * 0.65;
  private camPitch = 0.22;
  private camDist = 6.8;
  private camLookSmooth = new THREE.Vector3(1.5, 2.0, 41.2);
  private camPosSmooth = new THREE.Vector3(14, 10, 52);

  // Scenic orbit camera target (for landmark showcase & title screen sweep)
  private orbitTargetGoal = new THREE.Vector3(2, 4, -8);
  private orbitPosGoal = new THREE.Vector3(38, 28, 56);
  private orbitYaw = 0.35;
  private orbitDist = 52;
  private orbitPitch = 0.42;

  // Interaction state
  private activeDialogue: NpcDef | null = null;
  private nearbyNpc: NpcDef | null = null;

  // Input state
  private keys = new Set<string>();
  private dragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Bound event listeners
  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: () => void;
  private onWheelBound: (e: WheelEvent) => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onPauseToggle: () => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onPauseToggle = onPauseToggle;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xeed9b5, 120, 320);

    // Zero-dependency procedural studio environment reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.72;
    pmrem.dispose();

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(56, aspect, 0.3, 520);
    this.camera.position.copy(this.camPosSmooth);

    // Sky dome
    const sky = buildSkyDome();
    this.skyUniforms = sky.uniforms;
    this.scene.add(sky.mesh);

    // Balanced 3-point outdoor warm/cool lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xaad4f5, 0x8b6e45, 1.05);
    this.hemiLight.position.set(0, 80, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffdfab, 2.55);
    this.sunLight.position.set(95, 72, 68);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 220;
    const d = 56;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;
    this.sunLight.target.position.set(8, 0, -4);
    this.scene.add(this.sunLight, this.sunLight.target);

    this.fillLight = new THREE.DirectionalLight(0xc2d8ee, 0.6);
    this.fillLight.position.set(-80, 38, -45);
    this.scene.add(this.fillLight);

    // Build all procedural textures & village landmarks (A–H)
    this.textures = createVillageTextures(this.renderer);

    this.scene.add(buildTerrain(this.textures));
    this.scene.add(buildVillageRoads(this.textures));
    this.scene.add(buildRiverWater(this.natureAnim));
    this.scene.add(buildWaterfall(this.natureAnim));
    this.scene.add(buildStoneBridge(this.textures));
    this.scene.add(buildPongalArchway(this.textures, this.archAnim, this.colliders));
    this.scene.add(buildStadium(this.textures, this.archAnim));
    this.scene.add(buildSacredComplex(this.textures, this.archAnim, this.colliders));
    this.scene.add(buildTamilHouses(this.textures, this.archAnim, this.colliders));
    this.scene.add(buildMarketAndBanners(this.textures, this.colliders));
    this.scene.add(buildCattleYard(this.textures, this.colliders));
    this.scene.add(buildFarmFields(this.textures, this.colliders));
    this.scene.add(buildTreeFarms(this.textures, this.farmAnim, this.colliders));
    this.scene.add(buildVillageNature(this.textures, this.natureAnim, this.colliders));

    // Build player, villagers, cattle, poultry & moving bullock cart
    this.playerRig = buildPlayerRig(this.textures);
    this.playerPos.y = getWalkableHeight(this.playerPos.x, this.playerPos.z);
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.scene.add(this.playerRig.root);

    const npcPack = buildVillageNpcs(this.textures);
    this.npcs = npcPack.npcs;
    this.scene.add(npcPack.group);

    const livePack = buildLivestock(this.textures);
    this.cows = livePack.cows;
    this.poultry = livePack.poultry;
    this.scene.add(livePack.group);

    this.bullockCart = buildBullockCart(this.textures);
    this.scene.add(this.bullockCart.group);

    // Load exact user-provided GLB models (hero + all villagers + landmarks/architecture/nature/bulls)
    this.loadCharacterGlbs();
    this.loadWorldGlbs();

    // Pre-allocate pooled dust particles (footsteps / jump landings)
    const dustGeo = new THREE.SphereGeometry(0.16, 6, 6);
    for (let i = 0; i < 20; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe6d2ad,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(dustGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.dustPool.push({ mesh, vel: new THREE.Vector3(), life: 0, maxLife: 0.45 });
    }

    this.setMood('morning');
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.onResizeBound = () => this.handleResize();
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.handleKeyUp(e);
    this.onBlurBound = () => this.keys.clear();
    this.onPointerDownBound = (e) => this.handlePointerDown(e);
    this.onPointerMoveBound = (e) => this.handlePointerMove(e);
    this.onPointerUpBound = () => {
      this.dragging = false;
    };
    this.onWheelBound = (e) => this.handleWheel(e);

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    this.renderer.domElement.addEventListener('wheel', this.onWheelBound, { passive: true });

    // Start loop immediately so Title Screen shows live panoramic 3D village
    this.running = true;
    this.lastTime = performance.now();
    this.emitHud();
    this.tick();
  }

  private loadCharacterGlbs(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const disposeFallback = (obj: THREE.Object3D): void => {
      obj.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((mat) => mat.dispose());
      });
    };

    // 1. Hero (City Guy)
    loadNormalizedGlbCharacter(HERO_GLB_SPEC, maxAniso)
      .then((glbHero) => {
        if (this.disposed) {
          disposeGlbObject(glbHero);
          return;
        }
        // Swap procedural meshes inside playerRig.body with exact hero.glb
        while (this.playerRig.body.children.length > 0) {
          const old = this.playerRig.body.children[0];
          this.playerRig.body.remove(old);
          disposeFallback(old);
        }
        this.playerRig.body.add(glbHero);
        this.playerRig.body.position.set(0, 0, 0);
        this.playerRig.body.rotation.set(0, 0, 0);
        this.playerRig.isGlb = true;
      })
      .catch((err) => {
        console.warn('Could not load hero.glb, keeping fallback rig:', err);
      });

    // 2. Village NPCs matching the 7 uploaded character GLBs
    for (const npc of this.npcs) {
      const spec = NPC_GLB_SPECS[npc.def.archetype];
      if (!spec) continue;
      loadNormalizedGlbCharacter(spec, maxAniso)
        .then((glbNpc) => {
          if (this.disposed) {
            disposeGlbObject(glbNpc);
            return;
          }
          npc.group.remove(npc.visualRoot);
          disposeFallback(npc.visualRoot);
          npc.visualRoot = glbNpc;
          npc.group.add(glbNpc);
          npc.group.position.y = npc.baseY;
          npc.isGlb = true;
        })
        .catch((err) => {
          console.warn(`Could not load ${spec.url}, keeping fallback rig:`, err);
        });
    }

    // 3. Ambient extra villagers (NPC-2.glb & NPC-3.glb)
    for (const amb of EXTRA_AMBIENT_VILLAGERS) {
      loadNormalizedGlbCharacter(amb.spec, maxAniso)
        .then((glb) => {
          if (this.disposed) {
            disposeGlbObject(glb);
            return;
          }
          const holder = new THREE.Group();
          const gy = getTerrainHeight(amb.x, amb.z);
          holder.position.set(amb.x, gy, amb.z);
          holder.rotation.y = amb.facing;
          holder.add(glb);
          this.scene.add(holder);
          this.ambientVillagers.push({ group: holder, visual: glb, phase: amb.phase });
        })
        .catch((err) => {
          console.warn(`Could not load ambient villager ${amb.spec.url}:`, err);
        });
    }
  }

  private loadWorldGlbs(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const disposeFallback = (obj: THREE.Object3D): void => {
      obj.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((mat) => mat.dispose());
      });
    };

    const swapGroupContents = (name: string, promise: Promise<THREE.Group>, label: string): void => {
      const target = this.scene.getObjectByName(name);
      if (!target) return;
      promise
        .then((glb) => {
          if (this.disposed) {
            disposeGlbObject(glb);
            return;
          }
          while (target.children.length > 0) {
            const old = target.children[0];
            target.remove(old);
            disposeFallback(old);
          }
          target.add(glb);
        })
        .catch((err) => {
          console.warn(`Could not load ${label} GLB, keeping fallback:`, err);
        });
    };

    // Sacred Complex (E): Temple, Church, Mosque — preserves terrace, stairs, lamps & colliders
    swapGroupContents(
      'sacred_temple',
      loadNormalizedGlbAsset(
        { url: WORLD_GLB_URLS.temple, rotY: -Math.PI / 2, fitMode: 'uniformY', targetSize: { y: 17.5 } },
        maxAniso,
      ),
      'Temple',
    );
    swapGroupContents(
      'sacred_church',
      loadNormalizedGlbAsset(
        { url: WORLD_GLB_URLS.church, rotY: -Math.PI / 2, fitMode: 'uniformY', targetSize: { y: 17.0 } },
        maxAniso,
      ),
      'Church',
    );
    swapGroupContents(
      'sacred_mosque',
      loadNormalizedGlbAsset(
        { url: WORLD_GLB_URLS.mosque, rotY: -Math.PI / 2, fitMode: 'uniformY', targetSize: { y: 14.5 } },
        maxAniso,
      ),
      'Mosque',
    );

    // Stone Arched Bridge (C) — aligned strictly to walkable BRIDGE_DECK_TOP_Y and river span
    swapGroupContents(
      'bridge_visual',
      loadNormalizedGlbAsset(
        {
          url: WORLD_GLB_URLS.stoneBridge,
          rotY: 0,
          fitMode: 'stretch',
          targetSize: {
            x: BRIDGE_HALF_LEN * 2 + 1.2,
            y: 6.1,
            z: BRIDGE_HALF_WID * 2 + 0.9,
          },
          yOffset: -3.2,
        },
        maxAniso,
      ),
      'Stone Bridge',
    );

    // Flower Garland Shop (F) beside Selvi
    swapGroupContents(
      'market_garland_shop',
      loadNormalizedGlbAsset(
        {
          url: WORLD_GLB_URLS.flowerShop,
          rotY: 0,
          fitMode: 'uniformX',
          targetSize: { x: 4.9 },
          doubleSided: true,
        },
        maxAniso,
      ),
      'Flower Garland Shop',
    );

    // Traditional Tamil Houses & Chettinad Cement Bungalow (G)
    swapGroupContents(
      'house_bungalow',
      loadNormalizedGlbAsset(
        { url: WORLD_GLB_URLS.houseCement, rotY: -Math.PI / 2, fitMode: 'uniformX', targetSize: { x: 14.6 } },
        maxAniso,
      ),
      'Cement Bungalow',
    );
    ['house_tiled_1', 'house_tiled_4'].forEach((name) => {
      swapGroupContents(
        name,
        loadNormalizedGlbAsset(
          { url: WORLD_GLB_URLS.houseCement, rotY: -Math.PI / 2, fitMode: 'uniformX', targetSize: { x: 10.6 } },
          maxAniso,
        ),
        name,
      );
    });
    ['house_tiled_0', 'house_tiled_2', 'house_tiled_3', 'house_tiled_5'].forEach((name) => {
      swapGroupContents(
        name,
        loadNormalizedGlbAsset(
          { url: WORLD_GLB_URLS.houseVillage, rotY: -Math.PI / 2, fitMode: 'uniformX', targetSize: { x: 11.4 } },
          maxAniso,
        ),
        name,
      );
    });

    // Cattle Yard Shelter (H): new CattleFarm-1.glb
    swapGroupContents(
      'cattle_shed_main',
      loadNormalizedGlbAsset(
        { url: WORLD_GLB_URLS.cattleFarm1, rotY: 0, fitMode: 'uniformX', targetSize: { x: 14.4 } },
        maxAniso,
      ),
      'CattleFarm-1',
    );

    // Playground Stadium (A): new stadium.glb aligned directly to STADIUM_GATE_ANGLE
    // Keeps Kathiravan (stadium_host.glb) untouched right at the entrance [12.5, 11.5]!
    const stadiumTarget = this.scene.getObjectByName('stadium_root');
    if (stadiumTarget) {
      loadNormalizedGlbAsset(
        {
          url: WORLD_GLB_URLS.stadium,
          rotY: Math.PI / 2 - STADIUM_GATE_ANGLE,
          fitMode: 'uniformX',
          targetSize: { x: 48.0 },
          yOffset: -1.0,
        },
        maxAniso,
      )
        .then((glbStadium) => {
          if (this.disposed) {
            disposeGlbObject(glbStadium);
            return;
          }
          // Dispose procedural stadium bowl & flags cleanly while preserving Kathiravan outside gate
          this.archAnim.flags = [];
          while (stadiumTarget.children.length > 0) {
            const old = stadiumTarget.children[0];
            stadiumTarget.remove(old);
            disposeFallback(old);
          }
          stadiumTarget.add(glbStadium);
          stadiumTarget.updateMatrixWorld(true);

          // Populate 28 standing cheering villager NPCs seated directly onto stadium.glb tiers!
          this.populateStadiumAudience(glbStadium, maxAniso);
        })
        .catch((err) => {
          console.warn('Could not load stadium.glb, keeping fallback stadium:', err);
        });
    }

    // Two Kangayam bulls roaming smoothly IN and OUT through the grand SE stadium entrance gate!
    const cattleOffsets = [
      { lateral: -1.65, t: 0.25, speed: 0.085, phase: 0.4, scale: 0.96 },
      { lateral: 1.75, t: 0.72, speed: -0.075, phase: 2.3, scale: 0.92 },
    ];
    cattleOffsets.forEach((cfg) => {
      loadNormalizedGlbAsset(
        { url: WORLD_GLB_URLS.bull, rotY: -Math.PI / 2, fitMode: 'uniformY', targetSize: { y: 1.66 * cfg.scale } },
        maxAniso,
      )
        .then((glbBull) => {
          if (this.disposed) {
            disposeGlbObject(glbBull);
            return;
          }
          const holder = new THREE.Group();
          holder.name = 'stadium_roaming_bull';
          holder.add(glbBull);
          this.scene.add(holder);
          this.stadiumCows.push({
            group: holder,
            t: cfg.t,
            speed: cfg.speed,
            lateral: cfg.lateral,
            phase: cfg.phase,
          });
        })
        .catch((err) => {
          console.warn('Could not load stadium roaming Bull GLB:', err);
        });
    });

    // Dedicated Farmer.glb tending all three newly added tree farms (Banana, Mango, Coconut)
    // (Cattle yard already has Karthik using Farmer.glb at [52, 41])
    const farmFarmers = [
      { x: FARM_LOCATIONS.banana.farmerX, z: FARM_LOCATIONS.banana.farmerZ, facing: FARM_LOCATIONS.banana.farmerFacing, phase: 0.5 },
      { x: FARM_LOCATIONS.mango.farmerX, z: FARM_LOCATIONS.mango.farmerZ, facing: FARM_LOCATIONS.mango.farmerFacing, phase: 1.8 },
      { x: FARM_LOCATIONS.coconut.farmerX, z: FARM_LOCATIONS.coconut.farmerZ, facing: FARM_LOCATIONS.coconut.farmerFacing, phase: 3.1 },
    ];
    farmFarmers.forEach((f) => {
      loadNormalizedGlbCharacter(
        { url: '/models/Farmer.glb', height: 1.9, rotY: -Math.PI / 2 },
        maxAniso,
      )
        .then((glbFarmer) => {
          if (this.disposed) {
            disposeGlbObject(glbFarmer);
            return;
          }
          const holder = new THREE.Group();
          holder.position.set(f.x, getTerrainHeight(f.x, f.z), f.z);
          holder.rotation.y = f.facing;
          holder.add(glbFarmer);
          this.scene.add(holder);
          this.ambientVillagers.push({ group: holder, visual: glbFarmer, phase: f.phase });
        })
        .catch((err) => {
          console.warn('Could not load Farmer.glb for tree farm:', err);
        });
    });

    // Kangayam Bulls (H cattle yard + F bullock cart oxen)
    for (let i = 0; i < this.cows.length; i++) {
      const cow = this.cows[i];
      const sc = cow.scale ?? 1.0;
      loadNormalizedGlbAsset(
        { url: WORLD_GLB_URLS.bull, rotY: -Math.PI / 2, fitMode: 'uniformY', targetSize: { y: 1.72 * sc } },
        maxAniso,
      )
        .then((glbBull) => {
          if (this.disposed) {
            disposeGlbObject(glbBull);
            return;
          }
          while (cow.group.children.length > 0) {
            const old = cow.group.children[0];
            cow.group.remove(old);
            disposeFallback(old);
          }
          cow.group.add(glbBull);
          cow.isGlb = true;
        })
        .catch((err) => {
          console.warn('Could not load Bull GLB for cow:', err);
        });
    }

    for (let i = 0; i < 2; i++) {
      const oxGroup = this.bullockCart.group.getObjectByName(`cart_ox_${i}`);
      if (!oxGroup) continue;
      loadNormalizedGlbAsset(
        { url: WORLD_GLB_URLS.bull, rotY: -Math.PI / 2, fitMode: 'uniformY', targetSize: { y: 1.48 } },
        maxAniso,
      )
        .then((glbOx) => {
          if (this.disposed) {
            disposeGlbObject(glbOx);
            return;
          }
          while (oxGroup.children.length > 0) {
            const old = oxGroup.children[0];
            oxGroup.remove(old);
            disposeFallback(old);
          }
          oxGroup.add(glbOx);
        })
        .catch((err) => {
          console.warn('Could not load Bull GLB for cart ox:', err);
        });
    }

    // Rice Paddy Fields (D) — swap flat pads with rich 3D paddy rows, retaining raised bund rims
    for (let i = 0; i < 7; i++) {
      const pad = this.scene.getObjectByName(`paddy_plot_${i}`);
      if (!pad || !pad.parent) continue;
      const { x, z, w, d, gy } = pad.userData as {
        x: number;
        z: number;
        w: number;
        d: number;
        gy: number;
      };
      loadNormalizedGlbAsset(
        {
          url: WORLD_GLB_URLS.ricePaddy,
          rotY: (i % 2) * (Math.PI / 2),
          fitMode: 'stretch',
          targetSize: { x: w, y: 1.15, z: d },
          yOffset: -0.05,
          castShadow: false,
          receiveShadow: true,
        },
        maxAniso,
      )
        .then((glbPaddy) => {
          if (this.disposed) {
            disposeGlbObject(glbPaddy);
            return;
          }
          glbPaddy.position.set(x, gy + 0.08, z);
          pad.parent?.add(glbPaddy);
          pad.parent?.remove(pad);
          disposeFallback(pad);
        })
        .catch((err) => {
          console.warn('Could not load rice_paddy GLB:', err);
        });
    }
  }

  /**
   * Places standing village spectators around the stadium audience bowl, raycasting
   * straight down onto stadium.glb tiers so every character stands flush on the steps.
   */
  private populateStadiumAudience(glbStadium: THREE.Group, maxAniso: number): void {
    const spectatorSpecs = [
      { url: '/models/NPC-1.glb', height: 1.68, rotY: -Math.PI / 2 },
      { url: '/models/NPC-2.glb', height: 1.84, rotY: -Math.PI / 2 },
      { url: '/models/NPC-4.glb', height: 1.74, rotY: -Math.PI / 2 },
      { url: '/models/NPC-5.glb', height: 1.82, rotY: -Math.PI / 2 },
      { url: '/models/NPC-7.glb', height: 1.72, rotY: -Math.PI / 2 },
      { url: '/models/GarlandShopGirl.glb', height: 1.74, rotY: -Math.PI / 2 },
      { url: '/models/KolamGirl_3d.glb', height: 1.74, rotY: -Math.PI / 2 },
      { url: '/models/SugarCaneFarmer.glb', height: 1.86, rotY: -Math.PI / 2 },
      { url: '/models/Farmer.glb', height: 1.88, rotY: -Math.PI / 2 },
    ];

    const meshes: THREE.Object3D[] = [];
    glbStadium.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) meshes.push(o);
    });
    const raycaster = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const origin = new THREE.Vector3();

    const rings: Array<{ r: number; count: number; fallbackY: number; offset: number }> = [
      { r: 17.6, count: 14, fallbackY: 2.2, offset: 0.1 },
      { r: 20.6, count: 14, fallbackY: 4.1, offset: 0.34 },
    ];

    let specIdx = 0;
    for (const ring of rings) {
      for (let i = 0; i < ring.count; i++) {
        const ang = (i / ring.count) * Math.PI * 2 + ring.offset;
        // Skip front SE gate & opposite rear gate so entrances remain wide open!
        let dFront = Math.abs(ang - STADIUM_GATE_ANGLE);
        while (dFront > Math.PI) dFront = Math.abs(dFront - Math.PI * 2);
        let dBack = Math.abs(ang - (STADIUM_GATE_ANGLE + Math.PI));
        while (dBack > Math.PI) dBack = Math.abs(dBack - Math.PI * 2);
        if (dFront < 0.42 || dBack < 0.38) continue;

        const wx = STADIUM_CENTER.x + Math.cos(ang) * ring.r;
        const wz = STADIUM_CENTER.z + Math.sin(ang) * ring.r;
        origin.set(wx, 18, wz);
        raycaster.set(origin, down);
        const hits = raycaster.intersectObjects(meshes, false);
        const groundY = hits.length > 0 && hits[0].point.y > 0.6 && hits[0].point.y < 8.5
          ? hits[0].point.y
          : ring.fallbackY;

        const spec = spectatorSpecs[specIdx++ % spectatorSpecs.length];
        const phase = ang * 1.9 + specIdx * 0.6;
        loadNormalizedGlbCharacter(spec, maxAniso)
          .then((glbNpc) => {
            if (this.disposed) {
              disposeGlbObject(glbNpc);
              return;
            }
            const holder = new THREE.Group();
            holder.position.set(wx, groundY, wz);
            // Face inward toward center arena
            holder.rotation.y = Math.atan2(STADIUM_CENTER.x - wx, STADIUM_CENTER.z - wz);
            holder.add(glbNpc);
            this.scene.add(holder);
            this.ambientVillagers.push({ group: holder, visual: glbNpc, phase });
          })
          .catch(() => {
            // Skip silently if an individual spectator fails to clone
          });
      }
    }
  }

  public startGame(): void {
    this.audio.unlock();
    this.titleMode = false;
    this.paused = false;
    this.cameraMode = 'follow';
    this.activeLandmark = 'player';
    this.audio.playChime();
    this.emitHud();
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    if (p) {
      this.keys.clear();
    }
    this.emitHud();
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    return next;
  }

  public setMood(mood: TimeOfDayMood): void {
    this.activeMood = mood;
    const cfg = MOOD_CONFIGS[mood];
    this.skyUniforms.uTopColor.value.setHex(cfg.skyTop);
    this.skyUniforms.uMidColor.value.setHex(cfg.skyMid);
    this.skyUniforms.uHorizonColor.value.setHex(cfg.skyHorizon);
    this.skyUniforms.uSunDir.value.set(...cfg.sunPos).normalize();

    this.natureAnim.waterUniforms.uSunDir.value.set(...cfg.sunPos).normalize();
    this.natureAnim.waterUniforms.uSkyColor.value.setHex(cfg.skyMid);

    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.setHex(cfg.fogColor);
      this.scene.fog.near = cfg.fogNear;
      this.scene.fog.far = cfg.fogFar;
    }

    this.sunLight.color.setHex(cfg.sunColor);
    this.sunLight.intensity = cfg.sunIntensity;
    this.sunLight.position.set(...cfg.sunPos);
    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;
    this.fillLight.color.setHex(cfg.fillColor);
    this.fillLight.intensity = cfg.fillIntensity;
    this.renderer.toneMappingExposure = cfg.exposure;

    this.archAnim.lanternMaterials.forEach((m) => {
      m.emissiveIntensity = cfg.lanternGlow;
    });
    this.archAnim.lanternLights.forEach((l) => {
      l.intensity = mood === 'festival' ? 2.6 : mood === 'dusk' ? 1.4 : 0.35;
    });

    this.emitHud();
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    if (mode === 'follow') {
      this.activeLandmark = 'player';
    } else {
      const zone = this.detectCurrentZone();
      this.orbitTargetGoal.set(...zone.camTarget);
      this.orbitPosGoal.set(...zone.camPos);
      this.orbitDist = this.orbitPosGoal.distanceTo(this.orbitTargetGoal);
      const dx = this.orbitPosGoal.x - this.orbitTargetGoal.x;
      const dz = this.orbitPosGoal.z - this.orbitTargetGoal.z;
      this.orbitYaw = Math.atan2(dx, dz);
    }
    this.emitHud();
  }

  public visitLandmark(id: LandmarkId | 'player'): void {
    this.audio.unlock();
    this.activeDialogue = null;
    if (id === 'player') {
      this.cameraMode = 'follow';
      this.activeLandmark = 'player';
      this.emitHud();
      return;
    }

    const lm = LANDMARK_MAP[id];
    if (!lm) return;

    // Teleport player cleanly to landmark viewpoint AND glide camera smoothly
    this.playerPos.set(
      lm.spawnPos[0],
      getWalkableHeight(lm.spawnPos[0], lm.spawnPos[1]),
      lm.spawnPos[1],
    );
    this.playerYaw = lm.spawnYaw;
    this.camYaw = lm.spawnYaw;
    this.playerVelY = 0;
    this.isGrounded = true;
    this.activeLandmark = id;

    this.orbitTargetGoal.set(...lm.camTarget);
    this.orbitPosGoal.set(...lm.camPos);
    const dx = lm.camPos[0] - lm.camTarget[0];
    const dz = lm.camPos[2] - lm.camTarget[2];
    this.orbitDist = Math.hypot(dx, dz);
    this.orbitYaw = Math.atan2(dx, dz);
    this.orbitPitch = Math.atan2(lm.camPos[1] - lm.camTarget[1], this.orbitDist);

    this.audio.playChime();
    this.emitHud();
  }

  public interactNearby(): void {
    this.audio.unlock();
    if (this.activeDialogue) {
      this.activeDialogue = null;
      this.emitHud();
      return;
    }
    if (this.nearbyNpc) {
      this.activeDialogue = this.nearbyNpc;
      this.audio.playChime();
      this.emitHud();
    }
  }

  public closeDialogue(): void {
    if (this.activeDialogue) {
      this.activeDialogue = null;
      this.emitHud();
    }
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }

    if (this.titleMode) {
      if (e.code === 'Enter' || e.code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (e.code === 'Escape') {
      if (this.activeDialogue) {
        this.closeDialogue();
      } else {
        this.onPauseToggle();
      }
      return;
    }

    if (this.paused) return;

    if (!e.repeat) {
      if (e.code === 'Space') {
        this.jumpBufferTimer = 0.14;
      } else if (e.code === 'KeyE') {
        this.interactNearby();
      } else if (e.code === 'KeyC') {
        this.setCameraMode(this.cameraMode === 'follow' ? 'orbit' : 'follow');
      }
    }

    this.keys.add(e.code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handlePointerDown(e: PointerEvent): void {
    this.audio.unlock();
    this.dragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.dragging || this.titleMode || this.paused) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (this.cameraMode === 'follow') {
      this.camYaw -= dx * 0.0055;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0045, 0.06, 0.85);
    } else {
      this.orbitYaw -= dx * 0.0055;
      this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.0045, 0.12, 1.12);
    }
  }

  private handleWheel(e: WheelEvent): void {
    if (this.titleMode) return;
    if (this.cameraMode === 'follow') {
      this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.012, 5.2, 22);
    } else {
      this.orbitDist = THREE.MathUtils.clamp(this.orbitDist + e.deltaY * 0.03, 18, 96);
    }
  }

  private spawnDust(x: number, y: number, z: number, count: number, boost = 1): void {
    let spawned = 0;
    for (let i = 0; i < this.dustPool.length && spawned < count; i++) {
      const p = this.dustPool[i];
      if (p.life <= 0) {
        p.life = p.maxLife;
        p.mesh.visible = true;
        p.mesh.position.set(x + (Math.random() - 0.5) * 0.5, y + 0.12, z + (Math.random() - 0.5) * 0.5);
        p.vel.set(
          (Math.random() - 0.5) * 1.8 * boost,
          0.9 + Math.random() * 1.2 * boost,
          (Math.random() - 0.5) * 1.8 * boost,
        );
        p.mesh.scale.setScalar(0.55 + Math.random() * 0.55);
        spawned++;
      }
    }
  }

  private detectCurrentZone() {
    let best = LANDMARKS[5]; // Traditional Streets default
    let bestDist = Infinity;
    for (const lm of LANDMARKS) {
      const d = Math.hypot(this.playerPos.x - lm.mapPos[0], this.playerPos.z - lm.mapPos[1]);
      if (d < bestDist) {
        bestDist = d;
        best = lm;
      }
    }
    return best;
  }

  private updatePlayer(dt: number): void {
    // Allow camera rotation with Q/E? (E is Talk; use ArrowLeft/Right or Q/R)
    if (this.keys.has('ArrowLeft')) this.camYaw += dt * 1.8;
    if (this.keys.has('ArrowRight')) this.camYaw -= dt * 1.8;

    let forwardInput = 0;
    let rightInput = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forwardInput += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forwardInput -= 1;
    if (this.keys.has('KeyD')) rightInput += 1;
    if (this.keys.has('KeyA')) rightInput -= 1;

    const hasMove = !this.activeDialogue && (forwardInput !== 0 || rightInput !== 0);
    const wantsSprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const isSprinting = hasMove && wantsSprint && this.stamina > 8;

    if (isSprinting) {
      this.stamina = Math.max(0, this.stamina - dt * 22);
    } else {
      this.stamina = Math.min(100, this.stamina + dt * (hasMove ? 14 : 26));
    }

    let moveSpeed = 0;
    if (hasMove) {
      const speed = isSprinting ? 12.2 : 6.4;
      moveSpeed = speed;
      const forwardX = -Math.sin(this.camYaw);
      const forwardZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);

      let mx = forwardX * forwardInput + rightX * rightInput;
      let mz = forwardZ * forwardInput + rightZ * rightInput;
      const len = Math.hypot(mx, mz);
      if (len > 0.001) {
        mx /= len;
        mz /= len;
      }

      this.playerPos.x += mx * speed * dt;
      this.playerPos.z += mz * speed * dt;

      // Smoothly orient player toward movement direction
      const targetYaw = Math.atan2(mx, mz);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-12 * dt));
    }

    // Resolve walls, river, stadium ring, fences & world edge
    this.colliders.resolvePlayer(this.playerPos, 0.55);

    // Ground height + jump buffering + coyote time
    const groundY = getWalkableHeight(this.playerPos.x, this.playerPos.z);
    if (this.isGrounded) {
      this.coyoteTimer = 0.12;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer -= dt;
      if (this.coyoteTimer > 0 && !this.activeDialogue) {
        this.playerVelY = 8.4;
        this.isGrounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.landSquash = -0.18;
        this.spawnDust(this.playerPos.x, this.playerPos.y, this.playerPos.z, 5, 1.0);
        this.audio.playJump();
      }
    }

    this.playerVelY -= 21.5 * dt;
    this.playerPos.y += this.playerVelY * dt;

    if (this.playerPos.y <= groundY) {
      if (!this.isGrounded && this.playerVelY < -3.5) {
        this.landSquash = 0.2;
        this.spawnDust(this.playerPos.x, groundY, this.playerPos.z, 6, 1.25);
        this.audio.playLand();
      }
      this.playerPos.y = groundY;
      this.playerVelY = 0;
      this.isGrounded = true;
    } else if (this.playerPos.y - groundY > 0.25) {
      this.isGrounded = false;
    }

    // Update articulated player rig kinematics
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.landSquash = THREE.MathUtils.damp(this.landSquash, 0, 10, dt);
    this.playerRig.body.scale.set(
      1 + this.landSquash * 0.45,
      1 - this.landSquash,
      1 + this.landSquash * 0.45,
    );

    if (this.playerRig.isGlb) {
      // Natural whole-body locomotion kinematics for static photorealistic hero.glb
      if (moveSpeed > 0.2 && this.isGrounded) {
        const freq = isSprinting ? 14.0 : 9.2;
        this.walkCycle += dt * freq;
        const bob = Math.abs(Math.cos(this.walkCycle)) * (isSprinting ? 0.13 : 0.075);
        const sway = Math.sin(this.walkCycle) * (isSprinting ? 0.06 : 0.038);
        const lean = isSprinting ? 0.15 : 0.075;
        this.playerRig.body.position.y = THREE.MathUtils.damp(this.playerRig.body.position.y, bob, 18, dt);
        this.playerRig.body.rotation.x = THREE.MathUtils.damp(this.playerRig.body.rotation.x, lean, 12, dt);
        this.playerRig.body.rotation.z = THREE.MathUtils.damp(this.playerRig.body.rotation.z, sway, 14, dt);

        this.stepSoundTimer -= dt;
        if (this.stepSoundTimer <= 0) {
          this.stepSoundTimer = isSprinting ? 0.24 : 0.37;
          const onBridge =
            Math.abs(this.playerPos.x - BRIDGE_CENTER.x) <= BRIDGE_HALF_LEN &&
            Math.abs(this.playerPos.z - BRIDGE_CENTER.z) <= BRIDGE_HALF_WID;
          const onTerrace =
            this.playerPos.x > TEMPLE_TERRACE.minX && this.playerPos.z < TEMPLE_TERRACE.maxZ;
          this.audio.playFootstep(isSprinting, onBridge || onTerrace);
          if (isSprinting) {
            this.spawnDust(this.playerPos.x, groundY, this.playerPos.z, 1, 0.7);
          }
        }
      } else if (!this.isGrounded) {
        const airPitch = THREE.MathUtils.clamp(-this.playerVelY * 0.022, -0.1, 0.12);
        this.playerRig.body.position.y = THREE.MathUtils.damp(this.playerRig.body.position.y, 0, 10, dt);
        this.playerRig.body.rotation.x = THREE.MathUtils.damp(this.playerRig.body.rotation.x, airPitch, 10, dt);
        this.playerRig.body.rotation.z = THREE.MathUtils.damp(this.playerRig.body.rotation.z, 0, 10, dt);
      } else {
        const breath = Math.sin(this.elapsed * 2.0) * 0.012;
        this.playerRig.body.position.y = THREE.MathUtils.damp(this.playerRig.body.position.y, 0, 12, dt);
        this.playerRig.body.rotation.x = THREE.MathUtils.damp(this.playerRig.body.rotation.x, breath * 0.5, 10, dt);
        this.playerRig.body.rotation.z = THREE.MathUtils.damp(this.playerRig.body.rotation.z, Math.sin(this.elapsed * 0.9) * 0.008, 8, dt);
        this.playerRig.body.scale.y = (1 - this.landSquash) * (1 + breath * 0.7);
      }
    } else if (moveSpeed > 0.2 && this.isGrounded) {
      const freq = isSprinting ? 14.5 : 9.4;
      this.walkCycle += dt * freq;
      const swing = Math.sin(this.walkCycle) * (isSprinting ? 0.85 : 0.56);
      this.playerRig.legL.rotation.x = swing;
      this.playerRig.legR.rotation.x = -swing;
      this.playerRig.armL.rotation.x = -swing * 0.85;
      this.playerRig.armR.rotation.x = swing * 0.85;
      this.playerRig.body.position.y = Math.abs(Math.cos(this.walkCycle)) * (isSprinting ? 0.12 : 0.06);
      this.playerRig.body.rotation.x = isSprinting ? 0.14 : 0.05;

      this.stepSoundTimer -= dt;
      if (this.stepSoundTimer <= 0) {
        this.stepSoundTimer = isSprinting ? 0.24 : 0.37;
        const onBridge =
          Math.abs(this.playerPos.x - BRIDGE_CENTER.x) <= BRIDGE_HALF_LEN &&
          Math.abs(this.playerPos.z - BRIDGE_CENTER.z) <= BRIDGE_HALF_WID;
        const onTerrace =
          this.playerPos.x > TEMPLE_TERRACE.minX && this.playerPos.z < TEMPLE_TERRACE.maxZ;
        this.audio.playFootstep(isSprinting, onBridge || onTerrace);
        if (isSprinting) {
          this.spawnDust(this.playerPos.x, groundY, this.playerPos.z, 1, 0.7);
        }
      }
    } else if (!this.isGrounded) {
      this.playerRig.legL.rotation.x = 0.32;
      this.playerRig.legR.rotation.x = -0.35;
      this.playerRig.armL.rotation.x = -0.45;
      this.playerRig.armR.rotation.x = -0.3;
      this.playerRig.body.rotation.x = 0.08;
    } else {
      const breath = Math.sin(this.elapsed * 2.1) * 0.02;
      this.playerRig.legL.rotation.x = THREE.MathUtils.damp(this.playerRig.legL.rotation.x, 0, 12, dt);
      this.playerRig.legR.rotation.x = THREE.MathUtils.damp(this.playerRig.legR.rotation.x, 0, 12, dt);
      this.playerRig.armL.rotation.x = THREE.MathUtils.damp(this.playerRig.armL.rotation.x, breath, 12, dt);
      this.playerRig.armR.rotation.x = THREE.MathUtils.damp(this.playerRig.armR.rotation.x, -breath, 12, dt);
      this.playerRig.body.position.y = THREE.MathUtils.damp(this.playerRig.body.position.y, breath * 0.8, 12, dt);
      this.playerRig.body.rotation.x = THREE.MathUtils.damp(this.playerRig.body.rotation.x, 0, 10, dt);
    }

    // Keep contact shadow anchored to ground beneath player during jumps
    const heightAboveGround = Math.max(0, this.playerPos.y - groundY);
    this.playerRig.shadow.position.y = groundY - this.playerPos.y + 0.06;
    const sScale = Math.max(0.45, 1 - heightAboveGround * 0.14);
    this.playerRig.shadow.scale.setScalar(sScale);

    // Find closest NPC within talk range
    let closest: NpcDef | null = null;
    let closestD = 4.5;
    for (const n of this.npcs) {
      const d = Math.hypot(this.playerPos.x - n.def.pos[0], this.playerPos.z - n.def.pos[1]);
      if (d < closestD) {
        closestD = d;
        closest = n.def;
      }
    }
    this.nearbyNpc = closest;
  }

  private updateCamera(dt: number): void {
    const k = 1 - Math.exp(-7.5 * dt);

    if (this.titleMode) {
      // Sweeping scenic showcase showcasing river bridge, stadium, temple/church/mosque & mountains
      const a = 0.25 + Math.sin(this.elapsed * 0.085) * 0.38;
      this._camDesired.set(
        Math.sin(a) * 66 + 4,
        29 + Math.sin(this.elapsed * 0.14) * 3,
        Math.cos(a) * 68 + 18,
      );
      this._camTarget.set(14, 5, -12);
      this.camPosSmooth.lerp(this._camDesired, 1 - Math.exp(-2.5 * dt));
      this.camLookSmooth.lerp(this._camTarget, 1 - Math.exp(-2.5 * dt));
      this.camera.position.copy(this.camPosSmooth);
      this.camera.lookAt(this.camLookSmooth);
      return;
    }

    if (this.cameraMode === 'follow') {
      this._camTarget.set(this.playerPos.x, this.playerPos.y + 1.85, this.playerPos.z);
      const horiz = Math.cos(this.camPitch) * this.camDist;
      const vert = Math.sin(this.camPitch) * this.camDist;
      this._camDesired.set(
        this._camTarget.x + Math.sin(this.camYaw) * horiz,
        this._camTarget.y + vert,
        this._camTarget.z + Math.cos(this.camYaw) * horiz,
      );
      // Prevent camera from dipping below terrain
      const camGround = getTerrainHeight(this._camDesired.x, this._camDesired.z) + 1.4;
      if (this._camDesired.y < camGround) this._camDesired.y = camGround;
    } else {
      this._camTarget.copy(this.orbitTargetGoal);
      const horiz = Math.cos(this.orbitPitch) * this.orbitDist;
      const vert = Math.sin(this.orbitPitch) * this.orbitDist;
      this._camDesired.set(
        this._camTarget.x + Math.sin(this.orbitYaw) * horiz,
        this._camTarget.y + vert,
        this._camTarget.z + Math.cos(this.orbitYaw) * horiz,
      );
    }

    this.camPosSmooth.lerp(this._camDesired, k);
    this.camLookSmooth.lerp(this._camTarget, k);
    this.camera.position.copy(this.camPosSmooth);
    this.camera.lookAt(this.camLookSmooth);

    // Keep tight directional shadow frustum centered around active view/player for crisp character shadows
    const cfg = MOOD_CONFIGS[this.activeMood];
    const focus = this.cameraMode === 'follow' ? this.playerPos : this.orbitTargetGoal;
    this.sunLight.target.position.set(focus.x, 0, focus.z);
    this.sunLight.position.set(focus.x + cfg.sunPos[0] * 0.72, cfg.sunPos[1] * 0.78, focus.z + cfg.sunPos[2] * 0.72);
  }

  private updateWorldAnimations(dt: number): void {
    const t = this.elapsed;

    // Animated GLSL water current & waterfall
    this.natureAnim.waterUniforms.uTime.value = t;
    this.natureAnim.waterfallUniforms.uTime.value = t;

    // Fluttering stadium flags
    for (const f of this.archAnim.flags) {
      f.mesh.rotation.y = f.baseRotY + Math.sin(t * 4.4 + f.phase) * 0.24;
    }

    // Swaying coconut palm crowns
    for (const p of this.natureAnim.swayingPalms) {
      p.crown.rotation.z = Math.sin(t * 1.15 + p.phase) * 0.045;
      p.crown.rotation.x = Math.cos(t * 0.9 + p.phase) * 0.03;
    }

    // Gentle rising steam above overflowing Pongal pot
    for (const s of this.archAnim.steamParticles) {
      const cycle = (t * 0.35 + s.phase) % 1;
      s.mesh.position.y = s.origin.y + cycle * 2.2;
      s.mesh.position.x = s.origin.x + Math.sin(t * 1.4 + s.phase * 6) * 0.25;
      s.mesh.scale.setScalar(0.7 + cycle * 1.1);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - cycle) * 0.28;
    }

    // Waterfall plunge pool mist puffs
    for (const m of this.natureAnim.mistPuffs) {
      const cycle = (t * 0.28 + m.phase) % 1;
      m.mesh.position.set(
        m.baseX + Math.sin(t * 0.7 + m.phase * 5) * 1.1,
        m.baseY + cycle * 5.2,
        m.baseZ + cycle * 2.8,
      );
      m.mesh.scale.setScalar(0.8 + cycle * 1.3);
      (m.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - cycle) * 0.32;
    }

    // Gentle church brass bell sway
    if (this.archAnim.churchBell) {
      this.archAnim.churchBell.rotation.z = Math.sin(t * 1.8) * 0.14;
    }

    // Soaring village birds
    for (const b of this.natureAnim.birds) {
      b.angle += b.speed * dt;
      b.group.position.set(
        2 + Math.cos(b.angle) * b.radius,
        b.height + Math.sin(t * 1.5 + b.angle * 3) * 1.2,
        -12 + Math.sin(b.angle) * b.radius,
      );
      b.group.rotation.y = -b.angle;
      const flap = Math.sin(t * 7.5 + b.angle * 5) * 0.35;
      if (b.group.children[0]) b.group.children[0].rotation.z = flap;
      if (b.group.children[1]) b.group.children[1].rotation.z = -flap;
    }

    // NPCs breathing, gentle head tracking & friendly wave when player approaches
    for (const n of this.npcs) {
      const dx = this.playerPos.x - n.def.pos[0];
      const dz = this.playerPos.z - n.def.pos[1];
      const dist = Math.hypot(dx, dz);
      const near = dist < 6.5;

      if (n.isGlb) {
        // Keep exact GLB feet planted solidly on the ground; breathe via subtle scale.y & greet by turning
        const breath = Math.sin(t * 1.8 + n.phase) * 0.011;
        n.visualRoot.scale.set(1 - breath * 0.25, 1 + breath, 1 - breath * 0.25);
        n.visualRoot.rotation.z = Math.sin(t * 0.75 + n.phase) * 0.01;
        n.group.position.y = n.baseY;

        let targetYaw = n.def.facing;
        if (near) {
          const worldAng = Math.atan2(dx, dz);
          let rel = worldAng - n.def.facing;
          while (rel > Math.PI) rel -= Math.PI * 2;
          while (rel < -Math.PI) rel += Math.PI * 2;
          targetYaw = n.def.facing + THREE.MathUtils.clamp(rel, -0.95, 0.95);
        }
        let diff = targetYaw - n.group.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        n.group.rotation.y += diff * (1 - Math.exp(-5 * dt));

        // Gentle welcoming nod when the player steps close
        const targetPitch = near ? Math.max(0, Math.sin(t * 2.6 + n.phase)) * 0.045 : 0;
        n.visualRoot.rotation.x = THREE.MathUtils.damp(n.visualRoot.rotation.x, targetPitch, 6, dt);
        continue;
      }

      if (near) {
        const holdsPropOnWaveArm =
          n.def.archetype === 'archakar' || n.def.archetype === 'sugarcane_farmer';
        const baseWave = holdsPropOnWaveArm ? 0.55 : 1.95;
        const amp = holdsPropOnWaveArm ? 0.22 : 0.28;
        n.waveArm.rotation.z = THREE.MathUtils.damp(
          n.waveArm.rotation.z,
          n.waveSign * (baseWave + Math.sin(t * 6.0 + n.phase) * amp),
          8,
          dt,
        );
        const worldAng = Math.atan2(dx, dz);
        let relAng = worldAng - n.def.facing;
        while (relAng > Math.PI) relAng -= Math.PI * 2;
        while (relAng < -Math.PI) relAng += Math.PI * 2;
        relAng = THREE.MathUtils.clamp(relAng, -0.85, 0.85);
        n.head.rotation.y = THREE.MathUtils.damp(n.head.rotation.y, relAng, 5, dt);
      } else {
        n.waveArm.rotation.z = THREE.MathUtils.damp(n.waveArm.rotation.z, n.waveSign * 0.06, 6, dt);
        n.head.rotation.y = THREE.MathUtils.damp(n.head.rotation.y, Math.sin(t * 0.45 + n.phase) * 0.14, 3, dt);
      }
      n.group.position.y = n.baseY + Math.sin(t * 1.6 + n.phase) * 0.015;
    }

    // Ambient extra villagers subtle breathing & sway
    for (const amb of this.ambientVillagers) {
      const b = Math.sin(t * 1.65 + amb.phase) * 0.011;
      amb.visual.scale.set(1 - b * 0.25, 1 + b, 1 - b * 0.25);
      amb.visual.rotation.z = Math.sin(t * 0.7 + amb.phase) * 0.008;
    }

    // Gentle wind sway on Banana, Mango & Coconut farm foliage
    for (const p of this.farmAnim.swayingPalms) {
      p.crown.rotation.z = Math.sin(t * 1.15 + p.phase) * 0.042;
      p.crown.rotation.x = Math.cos(t * 0.9 + p.phase) * 0.028;
    }
    for (const lf of this.farmAnim.swayingLeaves) {
      lf.obj.rotation.z = Math.sin(t * 1.4 + lf.phase) * lf.amp;
    }

    // Kangayam cattle grazing head bob & tail swish (or gentle breathing for GLB bulls)
    for (const c of this.cows) {
      if (c.isGlb) {
        const b = Math.sin(t * 1.45 + c.phase) * 0.015;
        c.group.scale.set(1 - b * 0.2, 1 + b, 1 + b * 0.15);
        c.group.rotation.z = Math.sin(t * 0.6 + c.phase) * 0.012;
      } else {
        c.head.rotation.x = 0.25 + Math.sin(t * 0.9 + c.phase) * 0.28;
        c.tail.rotation.z = Math.sin(t * 2.4 + c.phase) * 0.25;
      }
    }

    // Stadium cattle smoothly walking IN and OUT through the SE stadium entrance gate!
    const gateDirX = Math.cos(STADIUM_GATE_ANGLE);
    const gateDirZ = Math.sin(STADIUM_GATE_ANGLE);
    const gatePerpX = -gateDirZ;
    const gatePerpZ = gateDirX;
    for (const sc of this.stadiumCows) {
      sc.t += sc.speed * dt;
      if (sc.t > 1) {
        sc.t = 1;
        sc.speed *= -1;
      } else if (sc.t < 0) {
        sc.t = 0;
        sc.speed *= -1;
      }
      // Radial distance from stadium center: 8m (inside sandy arena) <-> 34m (outside main gate)
      const rad = THREE.MathUtils.lerp(8.5, 33.5, sc.t);
      const wx = STADIUM_CENTER.x + gateDirX * rad + gatePerpX * sc.lateral;
      const wz = STADIUM_CENTER.z + gateDirZ * rad + gatePerpZ * sc.lateral;
      const gy = getTerrainHeight(wx, wz);
      const walkBob = Math.abs(Math.sin(t * 5.2 + sc.phase)) * 0.075;
      sc.group.position.set(wx, gy + walkBob, wz);
      const sign = sc.speed >= 0 ? 1 : -1;
      sc.group.rotation.y = Math.atan2(gateDirX * sign, gateDirZ * sign);
      sc.group.rotation.z = Math.sin(t * 5.2 + sc.phase) * 0.02;
    }

    // Poultry pecking & tiny stroll
    for (const p of this.poultry) {
      p.group.rotation.x = Math.max(0, Math.sin(t * 3.8 + p.phase)) * 0.42;
      p.group.position.x = p.originX + Math.sin(t * 0.45 + p.phase) * 0.9;
      p.group.position.z = p.originZ + Math.cos(t * 0.38 + p.phase) * 0.7;
    }

    // Rolling Bullock Cart along main traditional street (ping-pong gently between Pongal arch and temple plaza)
    this.bullockCart.progress += this.bullockCart.speed * dt;
    if (this.bullockCart.progress > 0.94 || this.bullockCart.progress < 0.38) {
      this.bullockCart.speed *= -1;
      this.bullockCart.progress = THREE.MathUtils.clamp(this.bullockCart.progress, 0.38, 0.94);
    }
    const cartPt = MAIN_ROAD_CURVE.getPointAt(this.bullockCart.progress);
    const cartTan = MAIN_ROAD_CURVE.getTangentAt(this.bullockCart.progress);
    const dirSign = this.bullockCart.speed >= 0 ? 1 : -1;
    this.bullockCart.group.position.set(
      cartPt.x + (dirSign > 0 ? 1.1 : -1.1),
      getTerrainHeight(cartPt.x, cartPt.z) + 0.08,
      cartPt.z,
    );
    this.bullockCart.group.rotation.y = Math.atan2(cartTan.x * dirSign, cartTan.z * dirSign);
    this.bullockCart.wheels.forEach((w) => {
      w.rotation.x += dt * 1.45 * dirSign;
    });

    // Pooled dust particles
    for (const p of this.dustPool) {
      if (p.life > 0) {
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
        } else {
          p.mesh.position.addScaledVector(p.vel, dt);
          p.vel.y -= 2.2 * dt;
          const frac = p.life / p.maxLife;
          (p.mesh.material as THREE.MeshBasicMaterial).opacity = frac * 0.42;
          p.mesh.scale.setScalar(0.5 + (1 - frac) * 1.1);
        }
      }
    }

    // Audio river proximity update
    const rDist = getRiverDistance(this.playerPos.x, this.playerPos.z) - getRiverHalfWidth(this.playerPos.z);
    const riverProx = Math.max(0, 1 - Math.max(0, rDist) / 28);
    this.audio.updateAmbience(dt, riverProx, this.activeMood === 'festival');
  }

  private emitHud(): void {
    this.onHudUpdate({
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerYaw: this.playerYaw,
      cameraYaw: this.camYaw,
      stamina: this.stamina,
      isSprinting:
        !this.titleMode &&
        !this.paused &&
        (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) &&
        (this.keys.has('KeyW') || this.keys.has('KeyA') || this.keys.has('KeyS') || this.keys.has('KeyD')),
      currentZone: this.detectCurrentZone(),
      nearbyNpc: this.nearbyNpc,
      activeDialogue: this.activeDialogue,
      npcs: this.npcs.map((n) => ({
        x: n.def.pos[0],
        z: n.def.pos[1],
        color: n.def.secondaryColor,
      })),
      activeMood: this.activeMood,
      cameraMode: this.cameraMode,
      activeLandmark: this.activeLandmark,
      fps: this.currentFps,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (!this.running || this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.fpsAccum += rawDt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.6) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    if (!this.paused) {
      this.elapsed += dt;
      if (!this.titleMode) {
        this.updatePlayer(dt);
      }
      this.updateCamera(dt);
      this.updateWorldAnimations(dt);
    }

    this.renderer.render(this.scene, this.camera);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.1) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.running = false;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    this.renderer.domElement.removeEventListener('wheel', this.onWheelBound);

    this.textures.dispose();
    this.audio.dispose();
    clearGlbCharacterCache();
    clearGlbWorldCache();

    this.scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => {
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.map?.dispose();
            mat.normalMap?.dispose();
            mat.roughnessMap?.dispose();
            mat.metalnessMap?.dispose();
            mat.emissiveMap?.dispose();
          }
          mat.dispose();
        });
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
