import * as THREE from 'three';

export type LightingMood = 'morning' | 'dusk' | 'night';
export type CameraPreset = 'overview' | 'interior' | 'garden';

export type SoundKind =
  | 'woodDoor'
  | 'woodDrawer'
  | 'metalDoor'
  | 'metalDrawer'
  | 'glassSlide'
  | 'stoveDoor'
  | 'switchClick'
  | 'mailbox'
  | 'leafRustle'
  | 'chime'
  | 'petPurr'
  | 'petSqueak'
  | 'petChirp'
  | 'roofToggle';

export type ParticleKind =
  | 'heart'
  | 'sparkle'
  | 'leaf'
  | 'petal'
  | 'spore'
  | 'seed'
  | 'smoke'
  | 'steam'
  | 'dust'
  | 'sleep';

export interface Obstacle2D {
  kind: 'box' | 'circle';
  x: number;
  z: number;
  hx?: number;
  hz?: number;
  r?: number;
  zone: 'indoor' | 'outdoor' | 'both';
}

export interface Interactable {
  id: string;
  label: string;
  openAction?: string;
  closeAction?: string;
  isOpen: boolean;
  progress: number; // 0 = closed, 1 = open
  velocity: number;
  stiffness: number;
  damping: number;
  sound: SoundKind;
  hitMeshes: THREE.Object3D[];
  apply: (progress: number) => void;
  onToggle?: (isOpen: boolean) => void;
}

export type SpecialPlantKind =
  | 'normal'
  | 'lantern'
  | 'mimosa'
  | 'dandelion'
  | 'pitcher'
  | 'agave'
  | 'mushroom'
  | 'tree';

export interface PettablePlant {
  id: string;
  label?: string;
  kind: SpecialPlantKind;
  pivot: THREE.Object3D;
  hitMeshes: THREE.Object3D[];
  baseRotX: number;
  baseRotZ: number;
  baseScaleY: number;
  swayX: number;
  swayZ: number;
  velX: number;
  velZ: number;
  stiffness: number;
  damping: number;
  swayScale: number;
  squash: number;
  squashVel: number;
  energy: number; // 0..1 glow/fold/reaction timer
  foldAmount: number;
  foldTarget: number;
  foldHold: number;
  phase: number;
  windFactor: number;
  lastPetTime: number;
  effectOrigin: THREE.Vector3;
  // Optional animated sub-parts (e.g., mimosa leaflets, lantern emissive mat)
  extraUpdate?: (plant: PettablePlant, dt: number, elapsed: number) => void;
}

export type AnimalSpecies = 'dog' | 'cat' | 'bunny' | 'fox' | 'bird';
export type AnimalState = 'idle' | 'walk' | 'run' | 'jump' | 'rest' | 'petted';

export interface AnimalAgent {
  id: string;
  name: string;
  species: AnimalSpecies;
  zone: 'indoor' | 'outdoor';
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  tail: THREE.Object3D;
  ears: THREE.Object3D[];
  legs: THREE.Object3D[];
  wings?: THREE.Object3D[];
  eyesOpen: THREE.Object3D[];
  eyesClosed: THREE.Object3D[];
  hitMeshes: THREE.Object3D[];
  baseY: number;
  pos: THREE.Vector2;
  target: THREE.Vector2;
  heading: number;
  state: AnimalState;
  stateTimer: number;
  gaitPhase: number;
  jumpTime: number;
  jumpDuration: number;
  jumpHeight: number;
  squash: number;
  squashVel: number;
  blinkTimer: number;
  isBlinking: boolean;
  petTimer: number;
  lastPetTime: number;
  sleepParticleTimer: number;
  dustTimer: number;
  speedWalk: number;
  speedRun: number;
  radius: number;
  homeCenter: THREE.Vector2;
  homeRadius: number;
  restSpot?: THREE.Vector2;
  petSound: SoundKind;
}

export interface HoverInfo {
  text: string;
  subtext?: string;
  kind: 'interact' | 'animal' | 'plant';
  x: number;
  y: number;
}

export interface SceneCallbacks {
  onHoverChange: (info: HoverInfo | null) => void;
  onDiscoveredCount: (count: number, total: number, latestLabel?: string) => void;
  onPettedToast: (text: string) => void;
  onReady: () => void;
  onRoofChange?: (isOpen: boolean) => void;
}
