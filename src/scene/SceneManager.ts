import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createProceduralTextures, type ProceduralTextures } from './textures';
import { createSharedMaterials, type SharedMaterials } from './materials';
import { buildHouse, type HouseBuildResult } from './buildHouse';
import { buildInterior, type InteriorBuildResult } from './buildInterior';
import { buildGarden, type GardenBuildResult } from './buildGarden';
import { buildAnimals, type AnimalBuildResult } from './buildAnimals';
import { CozyParticles } from './particles';
import { createEnvironment, type EnvironmentController } from './environment';
import { CozyAudio } from './audio';
import type {
  AnimalAgent,
  CameraPreset,
  HoverInfo,
  Interactable,
  LightingMood,
  Obstacle2D,
  PettablePlant,
  SceneCallbacks,
} from './types';

type HitEntry =
  | { kind: 'interact'; item: Interactable }
  | { kind: 'animal'; item: AnimalAgent }
  | { kind: 'plant'; item: PettablePlant };

const CAMERA_PRESETS: Record<CameraPreset, { pos: THREE.Vector3; target: THREE.Vector3 }> = {
  overview: {
    pos: new THREE.Vector3(12.2, 6.2, 14.4),
    target: new THREE.Vector3(0.4, 1.5, 0.4),
  },
  interior: {
    pos: new THREE.Vector3(2.8, 5.2, 5.8),
    target: new THREE.Vector3(-0.3, 1.25, -1.7),
  },
  garden: {
    pos: new THREE.Vector3(-0.6, 5.6, 16.4),
    target: new THREE.Vector3(1.4, 1.15, 4.4),
  },
};

export class SceneManager {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private isMobile: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private pmremGenerator: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget;

  private textures: ProceduralTextures;
  private materials: SharedMaterials;
  private house: HouseBuildResult;
  private interior: InteriorBuildResult;
  private garden: GardenBuildResult;
  private animals: AnimalBuildResult;
  private particles: CozyParticles;
  private environment: EnvironmentController;
  public readonly audio: CozyAudio;

  private interactables: Interactable[] = [];
  private plants: PettablePlant[] = [];
  private obstacles: Obstacle2D[] = [];
  private hitMap = new Map<THREE.Object3D, HitEntry>();
  private hitMeshes: THREE.Object3D[] = [];
  private discovered = new Set<string>();
  private collectibleTotal = 0;

  private raycaster = new THREE.Raycaster();
  private pointerNDC = new THREE.Vector2();
  private lastRaycastMs = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private isPointerDown = false;
  private downX = 0;
  private downY = 0;
  private downMs = 0;
  private lastHoverKey = '';
  private lastToastMs = 0;

  private roofOpen = false;
  private roofProgress = 0;

  private camGoalPos: THREE.Vector3 | null = null;
  private camGoalTarget: THREE.Vector3 | null = null;

  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private smokeTimer = 0;
  private steamTimer = 0;
  private petalTimer = 0;
  private disposed = false;

  // Scratch vectors to avoid per-frame allocations
  private tmpForward = new THREE.Vector3();
  private tmpRight = new THREE.Vector3();
  private tmpUp = new THREE.Vector3(0, 1, 0);

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isMobile =
      window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;

    this.audio = new CozyAudio();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // Rich subtle metallic reflections for brushed steel, brass, copper & chrome
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = this.pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.42;

    this.camera = new THREE.PerspectiveCamera(this.isMobile ? 46 : 38, width / height, 0.15, 160);
    const initPreset = CAMERA_PRESETS.overview;
    if (this.isMobile) {
      // Pull slightly back on narrow portrait screens so the whole house & pond fit beautifully
      this.camera.position.copy(initPreset.pos).multiplyScalar(1.28);
    } else {
      this.camera.position.copy(initPreset.pos);
    }

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(initPreset.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 2.8;
    this.controls.maxDistance = 31;
    this.controls.maxPolarAngle = Math.PI * 0.478;
    this.controls.minPolarAngle = 0.18;
    this.controls.screenSpacePanning = false;
    this.controls.panSpeed = 0.72;
    this.controls.rotateSpeed = this.isMobile ? 0.65 : 0.78;
    this.controls.addEventListener('start', this.cancelCameraGlide);
    this.controls.update();

    // Build world
    this.environment = createEnvironment(this.scene, this.isMobile);
    this.textures = createProceduralTextures();
    this.materials = createSharedMaterials(this.textures);

    this.house = buildHouse(this.materials);
    this.scene.add(this.house.houseGroup);

    this.interior = buildInterior(this.materials, this.textures, this.house.roofGroup);
    this.scene.add(this.interior.interiorGroup);

    this.garden = buildGarden(this.materials, this.textures, this.house.eaveAnchors);
    this.scene.add(this.garden.gardenGroup);

    this.obstacles.push(...this.house.obstacles, ...this.interior.obstacles, ...this.garden.obstacles);

    this.animals = buildAnimals(this.obstacles);
    this.scene.add(this.animals.animalGroup);

    this.particles = new CozyParticles(this.textures);
    this.scene.add(this.particles.group);

    // Register unified fast raycast index
    this.interactables.push(
      ...this.house.interactables,
      ...this.interior.interactables,
      ...this.garden.interactables
    );
    for (const item of this.interactables) {
      for (const m of item.hitMeshes) {
        this.hitMap.set(m, { kind: 'interact', item });
        this.hitMeshes.push(m);
      }
    }

    for (const a of this.animals.animals) {
      for (const m of a.hitMeshes) {
        this.hitMap.set(m, { kind: 'animal', item: a });
        this.hitMeshes.push(m);
      }
    }

    this.plants.push(...this.interior.plants, ...this.garden.plants);
    for (const p of this.plants) {
      for (const m of p.hitMeshes) {
        this.hitMap.set(m, { kind: 'plant', item: p });
        this.hitMeshes.push(m);
      }
    }

    // Collectibles: interactables + animals + plants (deduped by prefixed key)
    this.collectibleTotal = new Set<string>([
      ...this.interactables.map((it) => `interact:${it.id}`),
      ...this.animals.animals.map((a) => `animal:${a.id}`),
      ...this.plants.map((p) => `plant:${p.id}`),
    ]).size;

    // Bind events
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.onPointerMove, { passive: true });
    dom.addEventListener('pointerdown', this.onPointerDown, { passive: true });
    dom.addEventListener('pointerup', this.onPointerUp, { passive: true });
    dom.addEventListener('pointerleave', this.onPointerLeave, { passive: true });
    window.addEventListener('resize', this.onResize);

    // Start loop
    this.lastTime = performance.now();
    this.callbacks.onDiscoveredCount(0, this.collectibleTotal);
    this.callbacks.onReady();
    this.animate(this.lastTime);
  }

  public getTotalInteractables(): number {
    return this.interactables.length;
  }

  private markDiscovered(key: string, label: string): void {
    const isNew = !this.discovered.has(key);
    if (isNew) this.discovered.add(key);
    this.callbacks.onDiscoveredCount(
      this.discovered.size,
      this.collectibleTotal,
      isNew ? label : undefined
    );
  }

  public setMood(mood: LightingMood): void {
    this.environment.setMood(mood);
  }

  public setRoofOpen(open: boolean, silent = false): void {
    if (this.roofOpen === open) return;
    this.roofOpen = open;
    if (!silent) {
      this.audio.unlock();
      this.audio.play('roofToggle', open);
    }
    this.callbacks.onRoofChange?.(open);
  }

  public isRoofOpen(): boolean {
    return this.roofOpen;
  }

  public goToPreset(preset: CameraPreset): void {
    const p = CAMERA_PRESETS[preset];
    const mult = this.isMobile && preset !== 'interior' ? 1.24 : 1.0;
    this.camGoalPos = p.pos.clone().multiplyScalar(mult);
    this.camGoalTarget = p.target.clone();
    if (preset === 'interior' && !this.roofOpen) {
      this.setRoofOpen(true);
    }
  }

  private cancelCameraGlide = (): void => {
    this.camGoalPos = null;
    this.camGoalTarget = null;
  };

  private updateNDC(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pick(): { entry: HitEntry; point: THREE.Vector3 } | null {
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
    for (const h of hits) {
      const entry = this.hitMap.get(h.object);
      if (entry) return { entry, point: h.point };
    }
    return null;
  }

  private strokePlant(plant: PettablePlant, vx: number, vy: number, isClick = false): void {
    // Map screen sweep vector onto world XZ axes using camera basis
    this.camera.getWorldDirection(this.tmpForward);
    this.tmpForward.y = 0;
    if (this.tmpForward.lengthSq() > 0.0001) this.tmpForward.normalize();
    this.tmpRight.crossVectors(this.tmpForward, this.tmpUp).normalize();

    let pushX = this.tmpRight.x * vx - this.tmpForward.x * vy;
    let pushZ = this.tmpRight.z * vx - this.tmpForward.z * vy;
    if (isClick || Math.hypot(pushX, pushZ) < 0.05) {
      const a = Math.random() * Math.PI * 2;
      pushX = Math.cos(a) * 1.4;
      pushZ = Math.sin(a) * 1.4;
    }
    const strength = Math.min(2.6, Math.max(0.65, Math.hypot(pushX, pushZ) * 0.14));
    const nx = pushX / (Math.hypot(pushX, pushZ) || 1);
    const nz = pushZ / (Math.hypot(pushX, pushZ) || 1);

    // Rotation around Z tilts along -X; rotation around X tilts along +Z
    plant.velZ += -nx * strength * 14 * plant.swayScale;
    plant.velX += nz * strength * 14 * plant.swayScale;
    plant.squashVel -= 1.6 * plant.swayScale;
    plant.energy = 1.0;

    if (this.elapsed - plant.lastPetTime > 0.28) {
      plant.lastPetTime = this.elapsed;
      if (plant.kind === 'mimosa') {
        plant.foldTarget = 1;
        plant.foldHold = 3.8;
        this.audio.play('leafRustle');
        this.particles.spawn('sparkle', plant.effectOrigin, 2);
      } else if (plant.kind === 'lantern' || plant.kind === 'mushroom') {
        this.audio.play('chime');
        this.particles.spawn('spore', plant.effectOrigin, 5);
      } else if (plant.kind === 'dandelion') {
        this.audio.play('leafRustle');
        this.particles.spawn('seed', plant.effectOrigin, 6);
      } else if (plant.kind === 'pitcher') {
        this.audio.play('chime');
        this.particles.spawn('spore', plant.effectOrigin, 4);
      } else if (plant.kind === 'tree') {
        this.audio.play('leafRustle');
        this.particles.spawn(
          plant.id.includes('cherry') ? 'petal' : 'leaf',
          plant.effectOrigin,
          4
        );
      } else {
        this.audio.play('leafRustle');
        this.particles.spawn('leaf', plant.effectOrigin, 2);
      }
    }
  }

  private emitHover(info: HoverInfo | null): void {
    const key = info ? `${info.kind}:${info.text}:${Math.round(info.x / 6)}:${Math.round(info.y / 6)}` : '';
    if (key === this.lastHoverKey) return;
    this.lastHoverKey = key;
    this.callbacks.onHoverChange(info);
  }

  private onPointerMove = (e: PointerEvent): void => {
    const vx = e.clientX - this.lastPointerX;
    const vy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (e.pointerType !== 'mouse' || this.isPointerDown) return;

    const now = performance.now();
    if (now - this.lastRaycastMs < 32) return;
    this.lastRaycastMs = now;

    this.updateNDC(e.clientX, e.clientY);
    const res = this.pick();
    const dom = this.renderer.domElement;

    if (!res) {
      dom.style.cursor = 'grab';
      this.emitHover(null);
      return;
    }

    const { entry } = res;
    if (entry.kind === 'animal') {
      dom.style.cursor = 'pointer';
      const didPet = this.animals.petAnimal(entry.item, this.camera.position, this.particles.spawn, this.elapsed);
      if (didPet) {
        this.audio.play(entry.item.petSound);
        if (now - this.lastToastMs > 1800) {
          this.lastToastMs = now;
          this.callbacks.onPettedToast(`摸了摸 ${entry.item.name} ♥`);
        }
      }
      this.emitHover({
        kind: 'animal',
        text: `${entry.item.name} ♥`,
        subtext: '開心搖尾巴中',
        x: e.clientX,
        y: e.clientY,
      });
    } else if (entry.kind === 'plant') {
      dom.style.cursor = 'pointer';
      if (Math.hypot(vx, vy) > 0.8) {
        this.strokePlant(entry.item, vx, vy, false);
      }
      this.emitHover({
        kind: 'plant',
        text: entry.item.label ?? '植物',
        subtext: entry.item.kind === 'mimosa' ? '滑過會害羞合攏' : '輕輕撫摸搖曳',
        x: e.clientX,
        y: e.clientY,
      });
    } else {
      dom.style.cursor = 'pointer';
      const action = entry.item.isOpen
        ? entry.item.closeAction ?? '關閉'
        : entry.item.openAction ?? '開啟';
      this.emitHover({
        kind: 'interact',
        text: entry.item.label,
        subtext: `點擊${action}`,
        x: e.clientX,
        y: e.clientY,
      });
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.isPointerDown = true;
    this.downX = e.clientX;
    this.downY = e.clientY;
    this.downMs = performance.now();
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (e.pointerType === 'mouse') {
      this.renderer.domElement.style.cursor = 'grabbing';
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    this.isPointerDown = false;
    if (e.pointerType === 'mouse') {
      this.renderer.domElement.style.cursor = 'grab';
    }
    const dist = Math.hypot(e.clientX - this.downX, e.clientY - this.downY);
    const dur = performance.now() - this.downMs;
    if (dist > 9 || dur > 450) return;

    // Clean click / tap! Unlock gentle Web Audio foley
    this.audio.unlock();
    this.updateNDC(e.clientX, e.clientY);
    const res = this.pick();
    if (!res) return;

    const { entry, point } = res;
    if (entry.kind === 'interact') {
      const it = entry.item;
      it.isOpen = !it.isOpen;
      it.onToggle?.(it.isOpen);
      this.audio.play(it.sound, it.isOpen);
      this.particles.spawn('sparkle', point, 4);

      this.markDiscovered(`interact:${it.id}`, it.label);

      if (e.pointerType === 'mouse') {
        const action = it.isOpen ? it.closeAction ?? '關閉' : it.openAction ?? '開啟';
        this.emitHover({
          kind: 'interact',
          text: it.label,
          subtext: `點擊${action}`,
          x: e.clientX,
          y: e.clientY,
        });
      }
    } else if (entry.kind === 'animal') {
      const didPet = this.animals.petAnimal(entry.item, this.camera.position, this.particles.spawn, this.elapsed);
      if (didPet) {
        this.audio.play(entry.item.petSound);
        this.callbacks.onPettedToast(`摸了摸 ${entry.item.name} ♥`);
      }
      this.markDiscovered(`animal:${entry.item.id}`, entry.item.name);
    } else if (entry.kind === 'plant') {
      this.strokePlant(entry.item, 1, 0, true);
      if (e.pointerType !== 'mouse' && entry.item.label) {
        this.callbacks.onPettedToast(`輕摸了 ${entry.item.label}`);
      }
      this.markDiscovered(`plant:${entry.item.id}`, entry.item.label ?? '植物');
    }
  };

  private onPointerLeave = (): void => {
    this.isPointerDown = false;
    this.emitHover(null);
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private animate = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    // 1. Smooth camera preset glide
    if (this.camGoalPos && this.camGoalTarget) {
      const k = Math.min(1, dt * 4.2);
      this.camera.position.lerp(this.camGoalPos, k);
      this.controls.target.lerp(this.camGoalTarget, k);
      if (
        this.camera.position.distanceTo(this.camGoalPos) < 0.04 &&
        this.controls.target.distanceTo(this.camGoalTarget) < 0.04
      ) {
        this.camGoalPos = null;
        this.camGoalTarget = null;
      }
    }
    this.controls.update();

    // 2. Dynamic lighting mood & sky
    this.environment.update(dt, this.elapsed, this.renderer, this.house.emissiveWarmMats);
    const night = this.environment.getNightFactor();
    this.scene.environmentIntensity = 0.44 - night * 0.28;

    // 3. Smooth roof lift & fade animation
    const roofTarget = this.roofOpen ? 1 : 0;
    if (Math.abs(this.roofProgress - roofTarget) > 0.0005) {
      this.roofProgress += (roofTarget - this.roofProgress) * Math.min(1, dt * 5.8);
      const eased = this.roofProgress * this.roofProgress * (3 - 2 * this.roofProgress);
      this.house.roofGroup.position.y = eased * 4.5;
      this.house.roofGroup.visible = eased < 0.97;
      for (const rm of this.house.roofFadeMaterials) {
        const shouldBeTransparent = eased >= 0.015 || rm.baseOpacity < 0.99;
        if (rm.mat.transparent !== shouldBeTransparent) {
          rm.mat.transparent = shouldBeTransparent;
          rm.mat.needsUpdate = true;
        }
        rm.mat.opacity = rm.baseOpacity * (1 - eased);
        rm.mat.depthWrite = eased < 0.08 && rm.baseOpacity > 0.9;
      }
    }

    // 4. Spring-damped open/close doors, cabinets & appliances
    for (let i = 0; i < this.interactables.length; i++) {
      const it = this.interactables[i];
      const goal = it.isOpen ? 1 : 0;
      const diff = goal - it.progress;
      if (Math.abs(diff) > 0.0004 || Math.abs(it.velocity) > 0.0004) {
        const accel = diff * it.stiffness - it.velocity * it.damping;
        it.velocity += accel * dt;
        it.progress += it.velocity * dt;
        if (Math.abs(diff) < 0.0006 && Math.abs(it.velocity) < 0.001) {
          it.progress = goal;
          it.velocity = 0;
        }
        it.apply(Math.max(-0.04, Math.min(1.06, it.progress)));
      }
    }

    // 5. Tactile pettable plants spring physics + gentle ambient wind
    for (let i = 0; i < this.plants.length; i++) {
      const pl = this.plants[i];
      const ax = -pl.stiffness * pl.swayX - pl.damping * pl.velX;
      const az = -pl.stiffness * pl.swayZ - pl.damping * pl.velZ;
      pl.velX += ax * dt;
      pl.velZ += az * dt;
      pl.swayX = Math.max(-0.65, Math.min(0.65, pl.swayX + pl.velX * dt));
      pl.swayZ = Math.max(-0.65, Math.min(0.65, pl.swayZ + pl.velZ * dt));

      const sa = -120 * pl.squash - 9 * pl.squashVel;
      pl.squashVel += sa * dt;
      pl.squash = Math.max(-0.22, Math.min(0.22, pl.squash + pl.squashVel * dt));

      pl.energy = Math.max(0, pl.energy - dt * 1.15);

      const windX = Math.sin(this.elapsed * 1.45 + pl.phase) * pl.windFactor;
      const windZ = Math.cos(this.elapsed * 1.2 + pl.phase * 1.3) * pl.windFactor;
      pl.pivot.rotation.x = pl.baseRotX + pl.swayX + windX;
      pl.pivot.rotation.z = pl.baseRotZ + pl.swayZ + windZ;

      if (pl.kind !== 'mimosa') {
        const sy = pl.baseScaleY * (1 + pl.squash);
        pl.pivot.scale.y = sy;
      }
      pl.extraUpdate?.(pl, dt, this.elapsed);
    }

    // 6. Interior, garden & autonomous adorable animals
    this.interior.update(dt, this.elapsed, night);
    this.garden.update(dt, this.elapsed, night);
    this.animals.update(dt, this.elapsed, this.obstacles, this.particles.spawn);

    // 7. Cozy ambient particle emitters (chimney smoke, oven/coffee steam, cherry petals)
    if (this.roofProgress < 0.25) {
      this.smokeTimer -= dt;
      if (this.smokeTimer <= 0) {
        this.smokeTimer = 0.72;
        this.particles.spawn('smoke', this.house.chimneyTip, 1);
      }
    }

    this.steamTimer -= dt;
    if (this.steamTimer <= 0) {
      this.steamTimer = 0.28;
      if (this.interior.isOvenOpen()) {
        this.particles.spawn('steam', this.interior.ovenSteamOrigin, 1);
      }
      if (this.interior.isEspressoOn()) {
        this.particles.spawn('steam', this.interior.espressoSteamOrigin, 1);
      }
    }

    this.petalTimer -= dt;
    if (this.petalTimer <= 0 && this.garden.petalOrigins.length > 0) {
      this.petalTimer = 0.85;
      const o = this.garden.petalOrigins[0];
      this.particles.spawn(
        'petal',
        new THREE.Vector3(
          o.x + (Math.random() - 0.5) * 2.2,
          o.y + (Math.random() - 0.5) * 0.9,
          o.z + (Math.random() - 0.5) * 2.2
        ),
        1
      );
    }

    this.particles.update(dt, this.elapsed, night);

    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointerleave', this.onPointerLeave);
    window.removeEventListener('resize', this.onResize);
    this.controls.removeEventListener('start', this.cancelCameraGlide);
    this.controls.dispose();

    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
        else mesh.material.dispose();
      }
    });
    this.textures.dispose();
    this.materials.dispose();
    this.envRT.dispose();
    this.pmremGenerator.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
