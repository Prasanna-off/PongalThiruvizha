export type LandmarkId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';

export type TimeOfDayMood = 'morning' | 'noon' | 'dusk' | 'festival';

export type CameraMode = 'follow' | 'orbit';

export interface LandmarkDef {
  id: LandmarkId;
  name: string;
  tamilName: string;
  shortLabel: string;
  description: string;
  /** Teleport position for the player (must be clear of colliders & river) */
  spawnPos: [number, number];
  spawnYaw: number;
  /** Scenic camera preset when inspecting the landmark */
  camPos: [number, number, number];
  camTarget: [number, number, number];
  /** Minimap marker world coordinate */
  mapPos: [number, number];
  accent: string;
}

export interface NpcDef {
  id: string;
  name: string;
  role: string;
  tamilGreeting: string;
  line: string;
  detailLine: string;
  pos: [number, number];
  facing: number;
  archetype:
    | 'thatha_murugan'
    | 'kathiravan_host'
    | 'kolam_girl'
    | 'bike_youth'
    | 'moped_uncle'
    | 'archakar'
    | 'village_thatha'
    | 'meena_girl'
    | 'mustard_saree'
    | 'garland_woman'
    | 'elder_paati'
    | 'sister_maria'
    | 'imam_abdul'
    | 'cattle_owner'
    | 'sugarcane_farmer'
    | 'elder_man'
    | 'woman_saree'
    | 'priest'
    | 'sister'
    | 'imam'
    | 'farmer'
    | 'vendor'
    | 'herder'
    | 'player_guide';
  primaryColor: string;
  secondaryColor: string;
  skinTone: string;
}

export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
  label?: string;
}

export interface BoxCollider {
  cx: number;
  cz: number;
  hx: number;
  hz: number;
  rotY?: number;
  label?: string;
}

export interface MinimapNpc {
  x: number;
  z: number;
  color: string;
}

export interface HudSnapshot {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  cameraYaw: number;
  stamina: number;
  isSprinting: boolean;
  currentZone: LandmarkDef;
  nearbyNpc: NpcDef | null;
  activeDialogue: NpcDef | null;
  npcs: MinimapNpc[];
  activeMood: TimeOfDayMood;
  cameraMode: CameraMode;
  activeLandmark: LandmarkId | 'player';
  fps: number;
}
