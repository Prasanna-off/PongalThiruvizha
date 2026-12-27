import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface GlbAssetSpec {
  url: string;
  /** Y rotation turning GLB front to local +Z (or bridge span along X) */
  rotY?: number;
  /** Optional target bounding dimensions; scales uniformly by best fit or per-axis if fitMode='stretch' */
  targetSize?: { x?: number; y?: number; z?: number };
  fitMode?: 'uniformY' | 'uniformMax' | 'uniformX' | 'stretch';
  /** Base Y offset after grounding min.y to 0 */
  yOffset?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
  doubleSided?: boolean;
}

export const WORLD_GLB_URLS = {
  bull: '/models/Bull.glb',
  stadium: '/models/stadium.glb',
  cattleFarm1: '/models/CattleFarm-1.glb',
  temple: '/models/Temple.glb',
  church: '/models/Church.glb',
  mosque: '/models/Mosque.glb',
  flowerShop: '/models/flower_garland_shop.glb',
  stoneBridge: '/models/stone_arched_bridge.glb',
  houseCement: '/models/traditional_house_Cement.glb',
  houseVillage: '/models/traditional_village_house.glb',
  ricePaddy: '/models/rice_paddy.glb',
} as const;

let sharedLoader: GLTFLoader | null = null;
const rawCache = new Map<string, Promise<THREE.Group>>();

function getLoader(): GLTFLoader {
  if (!sharedLoader) {
    sharedLoader = new GLTFLoader();
    sharedLoader.setMeshoptDecoder(MeshoptDecoder);
  }
  return sharedLoader;
}

function tuneMaterials(
  root: THREE.Object3D,
  maxAnisotropy: number,
  castShadow: boolean,
  receiveShadow: boolean,
  doubleSided: boolean,
): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (mat instanceof THREE.MeshStandardMaterial) {
        mat.envMapIntensity = 0.56;
        if (mat.roughness < 0.35 && !mat.roughnessMap) {
          mat.roughness = 0.62;
        }
        if (doubleSided) {
          mat.side = THREE.DoubleSide;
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

function loadRawGlb(url: string): Promise<THREE.Group> {
  const existing = rawCache.get(url);
  if (existing) {
    return existing.then((scene) => scene.clone(true));
  }
  const promise = new Promise<THREE.Group>((resolve, reject) => {
    getLoader().load(
      url,
      (gltf) => resolve(gltf.scene),
      undefined,
      (err) => {
        rawCache.delete(url);
        reject(err);
      },
    );
  });
  rawCache.set(url, promise);
  return promise.then((scene) => scene.clone(true));
}

/**
 * Loads a GLB once (cached), rotates to match village axes, scales precisely to
 * requested world dimensions, grounds min.y flush at y=0 (plus optional yOffset),
 * centers horizontally, and tunes PBR shadows/anisotropy.
 */
export async function loadNormalizedGlbAsset(
  spec: GlbAssetSpec,
  maxAnisotropy: number,
): Promise<THREE.Group> {
  const inner = await loadRawGlb(spec.url);
  inner.rotation.y = spec.rotY ?? 0;
  inner.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(inner);
  const size = new THREE.Vector3();
  rawBox.getSize(size);

  const t = spec.targetSize;
  const mode = spec.fitMode ?? 'uniformY';
  if (t) {
    if (mode === 'stretch') {
      const sx = t.x && size.x > 0.001 ? t.x / size.x : 1;
      const sy = t.y && size.y > 0.001 ? t.y / size.y : 1;
      const sz = t.z && size.z > 0.001 ? t.z / size.z : 1;
      inner.scale.set(sx, sy, sz);
    } else if (mode === 'uniformX' && t.x && size.x > 0.001) {
      inner.scale.setScalar(t.x / size.x);
    } else if (mode === 'uniformMax') {
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      const goal = t.x ?? t.z ?? t.y ?? 1;
      inner.scale.setScalar(goal / maxDim);
    } else if (t.y && size.y > 0.001) {
      inner.scale.setScalar(t.y / size.y);
    }
  }
  inner.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(inner);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);
  inner.position.set(
    -center.x,
    -scaledBox.min.y + (spec.yOffset ?? 0),
    -center.z,
  );

  tuneMaterials(
    inner,
    maxAnisotropy,
    spec.castShadow ?? true,
    spec.receiveShadow ?? true,
    spec.doubleSided ?? false,
  );

  const wrapper = new THREE.Group();
  wrapper.name = `glb_${spec.url.split('/').pop()}`;
  wrapper.add(inner);
  return wrapper;
}

export function clearGlbWorldCache(): void {
  rawCache.clear();
}
