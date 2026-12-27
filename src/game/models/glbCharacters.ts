import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { NpcDef } from '../types';

export interface GlbCharacterSpec {
  url: string;
  height: number;
  /** Y rotation that turns the GLB's front face to local +Z (all Tripo exports face +X -> -PI/2) */
  rotY: number;
  /** Optional small Y lift/sink adjustment if feet have thin soles */
  footOffset?: number;
}

/** Exact mapping of the user-provided GLB character models */
export const HERO_GLB_SPEC: GlbCharacterSpec = {
  url: '/models/hero-updated-walk.glb',
  height: 1.9,
  rotY: 0,
};

export const NPC_GLB_SPECS: Partial<Record<NpcDef['archetype'], GlbCharacterSpec>> = {
  thatha_murugan: {
    url: '/models/thatha.glb',
    height: 1.86,
    rotY: -Math.PI / 2,
  },
  kathiravan_host: {
    url: '/models/stadium_host.glb',
    height: 1.94,
    rotY: -Math.PI / 2,
  },
  archakar: {
    url: '/models/Archakar.glb',
    height: 1.86,
    rotY: -Math.PI / 2,
  },
  sister_maria: {
    url: '/models/ChurchSister.glb',
    height: 1.76,
    rotY: -Math.PI / 2,
  },
  garland_woman: {
    url: '/models/GarlandShopGirl.glb',
    height: 1.74,
    rotY: -Math.PI / 2,
  },
  sugarcane_farmer: {
    url: '/models/SugarCaneFarmer.glb',
    height: 1.88,
    rotY: -Math.PI / 2,
  },
  cattle_owner: {
    url: '/models/Farmer.glb',
    height: 1.9,
    rotY: -Math.PI / 2,
  },
  imam_abdul: {
    url: '/models/Abdul.glb',
    height: 1.88,
    rotY: -Math.PI / 2,
  },
  kolam_girl: {
    url: '/models/KolamGirl_3d.glb',
    height: 1.74,
    rotY: -Math.PI / 2,
  },
  elder_paati: {
    url: '/models/NPC-1.glb',
    height: 1.66,
    rotY: -Math.PI / 2,
  },
  meena_girl: {
    url: '/models/NPC-4.glb',
    height: 1.74,
    rotY: -Math.PI / 2,
  },
  village_thatha: {
    url: '/models/NPC-5.glb',
    height: 1.84,
    rotY: -Math.PI / 2,
  },
  bike_youth: {
    url: '/models/NPC-6.glb',
    height: 2.02,
    rotY: -Math.PI / 2,
  },
  mustard_saree: {
    url: '/models/NPC-7.glb',
    height: 1.72,
    rotY: -Math.PI / 2,
  },
  moped_uncle: {
    url: '/models/NPC-8.glb',
    height: 2.0,
    rotY: -Math.PI / 2,
  },
};

/** Ambient villagers placed along the street/plaza so NPC-2.glb and NPC-3.glb also appear live */
export interface AmbientVillagerPlacement {
  spec: GlbCharacterSpec;
  x: number;
  z: number;
  facing: number;
  phase: number;
}

export const EXTRA_AMBIENT_VILLAGERS: AmbientVillagerPlacement[] = [
  {
    spec: { url: '/models/NPC-2.glb', height: 1.84, rotY: -Math.PI / 2 },
    x: 28.5,
    z: 27.5,
    facing: -2.15,
    phase: 0.7,
  },
  {
    spec: { url: '/models/NPC-3.glb', height: 1.92, rotY: 0 },
    x: 7.2,
    z: 29.0,
    facing: 0.85,
    phase: 2.1,
  },
];

let sharedLoader: GLTFLoader | null = null;
const loadCache = new Map<string, Promise<THREE.Group>>();

function getLoader(): GLTFLoader {
  if (!sharedLoader) {
    sharedLoader = new GLTFLoader();
    sharedLoader.setMeshoptDecoder(MeshoptDecoder);
  }
  return sharedLoader;
}

function tuneGlbMaterials(root: THREE.Object3D, maxAnisotropy: number): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (mat instanceof THREE.MeshStandardMaterial) {
        // Balanced PBR integration with outdoor sunlight & RoomEnvironment
        mat.envMapIntensity = 0.58;
        if (mat.roughness < 0.35 && !mat.roughnessMap) {
          mat.roughness = 0.55;
        }
        const maps: (THREE.Texture | null)[] = [
          mat.map,
          mat.normalMap,
          mat.roughnessMap,
          mat.metalnessMap,
          mat.emissiveMap,
        ];
        for (const t of maps) {
          if (t) {
            t.anisotropy = Math.min(maxAnisotropy, 8);
            t.needsUpdate = true;
          }
        }
        if (mat.map) {
          mat.map.colorSpace = THREE.SRGBColorSpace;
        }
        mat.needsUpdate = true;
      }
    }
  });
}

/**
 * Loads, normalizes (rotates +X forward to +Z, scales to exact world height,
 * centers horizontally, grounds feet flush at y=0), and tunes shadows/anisotropy.
 */
export function loadNormalizedGlbCharacter(
  spec: GlbCharacterSpec,
  maxAnisotropy: number,
): Promise<THREE.Group> {
  const cached = loadCache.get(spec.url);
  if (cached) {
    return cached.then((orig) => orig.clone(true));
  }

  const loader = getLoader();
  const promise = new Promise<THREE.Group>((resolve, reject) => {
    loader.load(
      spec.url,
      (gltf) => {
        const inner = gltf.scene;
        inner.rotation.y = spec.rotY;
        inner.updateMatrixWorld(true);

        const rawBox = new THREE.Box3().setFromObject(inner);
        const size = new THREE.Vector3();
        rawBox.getSize(size);
        const scale = size.y > 0.001 ? spec.height / size.y : 1;
        inner.scale.setScalar(scale);
        inner.updateMatrixWorld(true);

        const scaledBox = new THREE.Box3().setFromObject(inner);
        const center = new THREE.Vector3();
        scaledBox.getCenter(center);

        // Place feet cleanly at y=0 and center horizontally on actor pivot
        inner.position.set(
          -center.x,
          -scaledBox.min.y + (spec.footOffset ?? 0),
          -center.z,
        );

        tuneGlbMaterials(inner, maxAnisotropy);

        const wrapper = new THREE.Group();
        wrapper.name = `glb_${spec.url.split('/').pop()}`;
        wrapper.add(inner);
        resolve(wrapper);
      },
      undefined,
      (err) => {
        loadCache.delete(spec.url);
        reject(err);
      },
    );
  });

  loadCache.set(spec.url, promise);
  return promise.then((orig) => orig.clone(true));
}

export function disposeGlbObject(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (mat instanceof THREE.MeshStandardMaterial) {
        mat.map?.dispose();
        mat.normalMap?.dispose();
        mat.roughnessMap?.dispose();
        mat.metalnessMap?.dispose();
        mat.emissiveMap?.dispose();
      }
      mat.dispose();
    }
  });
}

export function clearGlbCharacterCache(): void {
  loadCache.clear();
}
