import * as THREE from 'three';
import type { SharedMaterials } from './materials';
import type { ProceduralTextures } from './textures';
import type { Interactable, Obstacle2D, PettablePlant, SpecialPlantKind } from './types';

export interface GardenBuildResult {
  gardenGroup: THREE.Group;
  plants: PettablePlant[];
  interactables: Interactable[];
  obstacles: Obstacle2D[];
  stringBulbMat: THREE.MeshStandardMaterial;
  deckStringLight: THREE.PointLight;
  glowPlantMats: THREE.MeshStandardMaterial[];
  petalOrigins: THREE.Vector3[];
  update: (dt: number, elapsed: number, nightFactor: number) => void;
}

function seeded(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export const POND_CENTER = new THREE.Vector2(7.8, 4.8);
export const POND_RX = 2.55;
export const POND_RZ = 1.85;

export function pondNormalizedDist(x: number, z: number): number {
  const dx = (x - POND_CENTER.x) / POND_RX;
  const dz = (z - POND_CENTER.y) / POND_RZ;
  // Slight organic kidney wobble
  const ang = Math.atan2(dz, dx);
  const wobble = 1 + Math.sin(ang * 2 + 0.5) * 0.1 + Math.cos(ang * 3) * 0.05;
  return Math.sqrt(dx * dx + dz * dz) / wobble;
}

export function getTerrainHeight(x: number, z: number): number {
  // Subtle recessed pond basin
  const pd = pondNormalizedDist(x, z);
  if (pd < 1.15) {
    const t = Math.max(0, 1 - pd / 1.15);
    return -t * t * 0.42;
  }
  // Keep inner garden meadow completely flat for house, deck, paths & animal walking
  const r = Math.hypot(x, z);
  if (r <= 12.2) return 0;
  const blend = Math.min(1, (r - 12.2) / 14.0);
  const smooth = blend * blend * (3 - 2 * blend);
  const hill =
    Math.sin(x * 0.085 + 0.4) * Math.cos(z * 0.075 - 0.3) * 2.2 +
    Math.sin((x + z) * 0.045) * 1.9 +
    1.1;
  // Slightly lower hills on the front-right camera corridor so view stays open & airy
  const frontMask = x > 2 && z > 2 ? 0.32 : 1.0;
  return Math.max(0, hill * smooth * frontMask);
}

export function isInsideExclusion(x: number, z: number): boolean {
  // House + wraparound deck footprint
  if (x > -5.1 && x < 6.3 && z > -4.6 && z < 4.75) return true;
  // Pond + pebble bank
  if (pondNormalizedDist(x, z) < 1.24) return true;
  // Raised veggie planter
  if (x > -9.2 && x < -6.0 && z > 1.8 && z < 3.8) return true;
  // Front stepping path corridor
  if (z > 4.2 && z < 11.5 && Math.abs(x - (-2.9 + Math.sin(z * 0.4) * 0.35)) < 1.0) return true;
  // Terrace to pond path
  if (z > 4.6 && z < 8.0 && x > -2.5 && x < 5.2 && Math.abs(z - (5.4 + (x + 2.5) * 0.25)) < 0.78)
    return true;
  return false;
}

export function buildGarden(
  mats: SharedMaterials,
  tex: ProceduralTextures,
  eaveAnchors: { sw: THREE.Vector3; se: THREE.Vector3; ne: THREE.Vector3; sMid: THREE.Vector3 }
): GardenBuildResult {
  const g = new THREE.Group();
  g.name = 'Garden';

  const rand = seeded(202605);
  const plants: PettablePlant[] = [];
  const interactables: Interactable[] = [];
  const obstacles: Obstacle2D[] = [];
  const glowPlantMats: THREE.MeshStandardMaterial[] = [];
  const petalOrigins: THREE.Vector3[] = [];
  const floatingPads: Array<{ obj: THREE.Object3D; phase: number }> = [];

  const sh = <T extends THREE.Object3D>(obj: T, cast = true, receive = true): T => {
    obj.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.castShadow = cast;
        c.receiveShadow = receive;
      }
    });
    return obj;
  };

  const registerPlant = (
    id: string,
    label: string,
    kind: SpecialPlantKind,
    pivot: THREE.Object3D,
    hitMeshes: THREE.Object3D[],
    origin: THREE.Vector3,
    opts?: {
      swayScale?: number;
      windFactor?: number;
      stiffness?: number;
      damping?: number;
      extraUpdate?: PettablePlant['extraUpdate'];
    }
  ) => {
    plants.push({
      id,
      label,
      kind,
      pivot,
      hitMeshes,
      baseRotX: pivot.rotation.x,
      baseRotZ: pivot.rotation.z,
      baseScaleY: pivot.scale.y,
      swayX: 0,
      swayZ: 0,
      velX: 0,
      velZ: 0,
      stiffness: opts?.stiffness ?? 95,
      damping: opts?.damping ?? 7.2,
      swayScale: opts?.swayScale ?? 0.36,
      squash: 0,
      squashVel: 0,
      energy: 0,
      foldAmount: 0,
      foldTarget: 0,
      foldHold: 0,
      phase: rand() * Math.PI * 2,
      windFactor: opts?.windFactor ?? 0.04,
      lastPetTime: -10,
      effectOrigin: origin.clone(),
      extraUpdate: opts?.extraUpdate,
    });
  };

  // =========================================================================
  // 1. SCULPTED ROLLING MEADOW TERRAIN
  // =========================================================================
  const groundGeo = new THREE.PlaneGeometry(118, 118, 84, 84);
  groundGeo.rotateX(-Math.PI / 2);
  const pos = groundGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, getTerrainHeight(x, z));
  }
  groundGeo.computeVertexNormals();
  const groundMat = new THREE.MeshStandardMaterial({
    color: '#c7d9b0',
    map: tex.grassGroundMap,
    roughness: 0.94,
    metalness: 0.0,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  g.add(ground);

  // Subtle decorative gravel apron under the stepping stones
  const gravelMat = new THREE.MeshStandardMaterial({ color: '#d5cdc0', roughness: 0.92 });
  const gravelPatch = new THREE.Mesh(new THREE.CircleGeometry(1.4, 18), gravelMat);
  gravelPatch.rotation.x = -Math.PI / 2;
  gravelPatch.position.set(-3.0, 0.008, 5.1);
  gravelPatch.receiveShadow = true;
  g.add(gravelPatch);

  // =========================================================================
  // 2. TRANQUIL LILY POND WITH ANIMATED RIPPLE SHADER
  // =========================================================================
  const waterUniforms = {
    uTime: { value: 0 },
    uNight: { value: 0 },
    uShallow: { value: new THREE.Color('#5fb8b2') },
    uDeep: { value: new THREE.Color('#2c6e78') },
    uSky: { value: new THREE.Color('#d8f0f6') },
  };
  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uNight;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform vec3 uSky;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float ang = atan(p.y, p.x);
        float edge = 0.88 + sin(ang * 2.0 + 0.5) * 0.08 + cos(ang * 3.0) * 0.04;
        float alpha = smoothstep(edge, edge - 0.14, r) * 0.82;
        if (alpha < 0.01) discard;

        float rip1 = sin(length(vWorldPos.xz - vec2(7.6, 4.9)) * 7.5 - uTime * 2.1);
        float rip2 = sin(length(vWorldPos.xz - vec2(8.5, 4.3)) * 9.0 - uTime * 1.7 + 1.4);
        float rip3 = sin(vWorldPos.x * 4.2 + vWorldPos.z * 3.8 + uTime * 1.4);
        float shimmer = smoothstep(0.62, 0.96, (rip1 + rip2 + rip3) / 3.0);

        vec3 base = mix(uDeep, uShallow, smoothstep(0.15, edge, r));
        base = mix(base, uSky, 0.24 + shimmer * (0.38 - uNight * 0.15));
        base *= mix(1.0, 0.42, uNight);
        // Subtle moonlight / lantern glint at night
        base += vec3(0.45, 0.78, 0.82) * shimmer * uNight * 0.35;
        gl_FragColor = vec4(base, alpha);
      }
    `,
  });
  const waterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(POND_RX * 2.25, POND_RZ * 2.25),
    waterMat
  );
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(POND_CENTER.x, -0.05, POND_CENTER.y);
  g.add(waterMesh);

  // Smooth river boulders & mossy stones around pond rim
  const rockGeo = new THREE.DodecahedronGeometry(1, 1);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + (rand() - 0.5) * 0.14;
    const wobble = 1 + Math.sin(a * 2 + 0.5) * 0.1 + Math.cos(a * 3) * 0.05;
    const rx = POND_CENTER.x + Math.cos(a) * POND_RX * wobble * 1.02;
    const rz = POND_CENTER.y + Math.sin(a) * POND_RZ * wobble * 1.02;
    const s = 0.22 + rand() * 0.38;
    const rock = sh(new THREE.Mesh(rockGeo, i % 3 === 0 ? mats.moss : i % 2 === 0 ? mats.stone : mats.stoneWarm));
    rock.scale.set(s * (0.9 + rand() * 0.5), s * (0.45 + rand() * 0.35), s * (0.9 + rand() * 0.5));
    rock.position.set(rx, s * 0.14 - 0.04, rz);
    rock.rotation.set(rand(), rand() * Math.PI, rand());
    g.add(rock);
  }

  // Floating lily pads & blooming pink lotus flowers
  const lotusMat = new THREE.MeshStandardMaterial({ color: '#f6b3c6', roughness: 0.45 });
  const lotusCenterMat = new THREE.MeshStandardMaterial({ color: '#f7d560', roughness: 0.5 });
  const padCoords: Array<[number, number, number, boolean]> = [
    [7.0, 4.5, 0.3, true],
    [7.4, 5.4, 0.24, false],
    [8.4, 4.2, 0.34, true],
    [8.8, 5.1, 0.26, false],
    [6.6, 5.1, 0.22, false],
    [8.0, 5.7, 0.28, false],
  ];
  for (const [px, pz, pr, hasLotus] of padCoords) {
    const pad = new THREE.Group();
    pad.position.set(px, -0.025, pz);
    const disc = sh(
      new THREE.Mesh(
        new THREE.CylinderGeometry(pr, pr, 0.025, 16, 1, false, 0.3, Math.PI * 1.82),
        mats.leafMid
      ),
      false,
      true
    );
    pad.add(disc);
    if (hasLotus) {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const pet = new THREE.Mesh(new THREE.SphereGeometry(pr * 0.26, 7, 6), lotusMat);
        pet.scale.set(0.65, 0.55, 1.35);
        pet.position.set(Math.cos(a) * pr * 0.28, 0.06, Math.sin(a) * pr * 0.28);
        pet.rotation.set(Math.sin(a) * 0.4, -a, -Math.cos(a) * 0.4);
        pad.add(pet);
      }
      const core = new THREE.Mesh(new THREE.SphereGeometry(pr * 0.16, 8, 6), lotusCenterMat);
      core.position.y = 0.07;
      pad.add(core);
    }
    pad.rotation.y = rand() * Math.PI * 2;
    g.add(pad);
    floatingPads.push({ obj: pad, phase: rand() * Math.PI * 2 });
  }

  obstacles.push({
    kind: 'box',
    x: POND_CENTER.x,
    z: POND_CENTER.y,
    hx: POND_RX + 0.55,
    hz: POND_RZ + 0.55,
    zone: 'outdoor',
  });

  // =========================================================================
  // 3. STEPPING-STONE PATHS, GARDEN ARCH, BENCH, MAILBOX & VEGGIE BED
  // =========================================================================
  const addSteppingStone = (x: number, z: number, r = 0.42) => {
    const st = sh(
      new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, 0.055, 10), mats.stoneWarm),
      false,
      true
    );
    st.scale.set(1.0 + (rand() - 0.5) * 0.25, 1, 0.78 + (rand() - 0.5) * 0.2);
    st.position.set(x, 0.02, z);
    st.rotation.y = rand() * Math.PI;
    g.add(st);
  };
  // Main path south from front door
  for (let i = 0; i < 8; i++) {
    const z = 4.95 + i * 0.85;
    const x = -2.95 + Math.sin(z * 0.4) * 0.35;
    addSteppingStone(x, z, 0.42);
  }
  // Fork curving from terrace steps to pond & bench
  const forkPts: Array<[number, number]> = [
    [0.9, 5.05],
    [1.1, 5.85],
    [1.8, 6.45],
    [2.65, 6.75],
    [3.55, 6.9],
    [4.45, 7.15],
    [5.35, 7.45],
    [-1.9, 5.8],
    [-0.95, 5.95],
    [0.05, 5.9],
  ];
  for (const [fx, fz] of forkPts) addSteppingStone(fx, fz, 0.36);

  // Vine-covered Timber Garden Arch / Trellis (straddling path at x = -2.85, z = 8.4)
  const arch = new THREE.Group();
  arch.position.set(-2.85, 0, 8.4);
  for (const ax of [-1.05, 1.05]) {
    const post = sh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.55, 0.14), mats.walnutWood));
    post.position.set(ax, 1.275, 0);
    arch.add(post);
  }
  const topBeam = sh(new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.14, 0.16), mats.walnutWood));
  topBeam.position.set(0, 2.58, 0);
  arch.add(topBeam);
  for (let i = -3; i <= 3; i++) {
    const slat = sh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.72), mats.oakWood));
    slat.position.set(i * 0.38, 2.68, 0);
    arch.add(slat);
  }
  // Climbing vine clusters & tiny blush flowers on the arch
  const archVines = new THREE.Group();
  archVines.position.set(0, 2.55, 0);
  const archHits: THREE.Object3D[] = [];
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const vx = (t - 0.5) * 2.35;
    const vy = (rand() - 0.35) * 0.38;
    const vz = (rand() - 0.5) * 0.45;
    const cl = sh(
      new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.2 + rand() * 0.14, 1),
        i % 4 === 0 ? lotusMat : i % 2 === 0 ? mats.leafMid : mats.leafBright
      )
    );
    cl.position.set(vx, vy, vz);
    archVines.add(cl);
    archHits.push(cl);
  }
  arch.add(archVines);
  g.add(arch);
  registerPlant('arch-vines', '花架爬藤', 'normal', archVines, archHits, new THREE.Vector3(-2.85, 2.6, 8.4), {
    swayScale: 0.14,
    windFactor: 0.015,
  });
  obstacles.push(
    { kind: 'circle', x: -3.9, z: 8.4, r: 0.35, zone: 'outdoor' },
    { kind: 'circle', x: -1.8, z: 8.4, r: 0.35, zone: 'outdoor' }
  );

  // Cozy Wooden Garden Bench overlooking the pond (x = 6.7, z = 8.1)
  const bench = new THREE.Group();
  bench.position.set(6.7, 0, 8.1);
  bench.rotation.y = Math.PI * 0.88;
  const bSeat = sh(new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 0.48), mats.oakWood));
  bSeat.position.y = 0.46;
  const bBack = sh(new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.36, 0.07), mats.oakWood));
  bBack.position.set(0, 0.78, -0.2);
  bBack.rotation.x = -0.16;
  bench.add(bSeat, bBack);
  for (const bx of [-0.62, 0.62]) {
    const leg = sh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.42), mats.darkSteel));
    leg.position.set(bx, 0.23, 0);
    bench.add(leg);
  }
  g.add(bench);
  obstacles.push({ kind: 'box', x: 6.7, z: 8.1, hx: 0.95, hz: 0.45, zone: 'outdoor' });

  // Interactive Mailbox by the front path (x = -4.2, z = 5.8)
  const mb = new THREE.Group();
  mb.position.set(-4.2, 0, 5.8);
  mb.rotation.y = Math.PI * 0.25;
  const mbPost = sh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.15, 0.1), mats.darkSteel));
  mbPost.position.y = 0.575;
  const mbBox = sh(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.5), mats.ceramicSage));
  mbBox.position.set(0, 1.24, 0);
  const mbRoof = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 14, 1, false, 0, Math.PI), mats.ceramicSage));
  mbRoof.rotation.z = Math.PI / 2;
  mbRoof.rotation.y = Math.PI / 2;
  mbRoof.position.set(0, 1.38, 0);
  // Little letter peeking out when opened
  const letter = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.025, 0.28),
    new THREE.MeshStandardMaterial({ color: '#fbf5e6', roughness: 0.6 })
  );
  letter.position.set(0, 1.16, 0.04);
  // Little hinged front flap
  const mbFlapPivot = new THREE.Group();
  mbFlapPivot.position.set(0, 1.11, 0.25);
  const mbFlap = sh(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.03), mats.darkSteel));
  mbFlap.position.set(0, 0.14, 0.015);
  mbFlapPivot.add(mbFlap);
  // Little terracotta signal flag on the side
  const mbFlagPivot = new THREE.Group();
  mbFlagPivot.position.set(0.17, 1.24, 0.06);
  const mbFlag = sh(new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.22, 0.07), mats.terracotta));
  mbFlag.position.set(0.01, 0.09, 0);
  mbFlagPivot.add(mbFlag);
  mbFlagPivot.rotation.x = -Math.PI * 0.45;
  mb.add(mbPost, mbBox, mbRoof, letter, mbFlapPivot, mbFlagPivot);
  g.add(mb);

  interactables.push({
    id: 'garden-mailbox',
    label: '花園小信箱',
    openAction: '打開收信',
    closeAction: '關上',
    isOpen: false,
    progress: 0,
    velocity: 0,
    stiffness: 150,
    damping: 15,
    sound: 'mailbox',
    hitMeshes: [mbBox, mbFlap, mbFlag, mbRoof],
    apply: (p) => {
      mbFlapPivot.rotation.x = p * Math.PI * 0.62;
      mbFlagPivot.rotation.x = -Math.PI * 0.45 * (1 - p);
      letter.position.z = 0.04 + p * 0.24;
    },
  });
  obstacles.push({ kind: 'circle', x: -4.2, z: 5.8, r: 0.35, zone: 'outdoor' });

  // Raised Cedar Vegetable & Herb Bed (x = -7.6, z = 2.8)
  const vBed = new THREE.Group();
  vBed.position.set(-7.6, 0, 2.8);
  const vbFrame = sh(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.56, 1.4), mats.deckWood));
  vbFrame.position.y = 0.28;
  const vbSoil = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.08, 1.18), mats.soil);
  vbSoil.position.y = 0.55;
  vBed.add(vbFrame, vbSoil);
  const vegPivot = new THREE.Group();
  vegPivot.position.y = 0.58;
  const vegHits: THREE.Object3D[] = [];
  const carrotMat = new THREE.MeshStandardMaterial({ color: '#ef7b2d', roughness: 0.6 });
  const tomatoMat = new THREE.MeshStandardMaterial({ color: '#d93b3b', roughness: 0.4 });
  for (let i = 0; i < 4; i++) {
    // Leafy lettuce / herb tufts
    const lx = -0.85 + i * 0.42;
    const tuft = sh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 1), mats.leafBright));
    tuft.scale.set(1.1, 0.72, 1.1);
    tuft.position.set(lx, 0.12, 0.28);
    vegPivot.add(tuft);
    vegHits.push(tuft);
    // Carrots poking out
    const car = sh(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 7), carrotMat));
    car.rotation.x = Math.PI;
    car.position.set(lx, 0.04, -0.22);
    const cTop = sh(new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 6), mats.leafMid));
    cTop.position.set(lx, 0.19, -0.22);
    vegPivot.add(car, cTop);
    vegHits.push(cTop);
  }
  // Two staked cherry tomato bushes
  for (const tx of [0.72, 0.96]) {
    const stake = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.78, 6), mats.oakWood));
    stake.position.set(tx, 0.38, tx > 0.8 ? -0.18 : 0.22);
    const bush = sh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 1), mats.leafDeep));
    bush.position.set(tx, 0.42, tx > 0.8 ? -0.18 : 0.22);
    vegPivot.add(stake, bush);
    vegHits.push(bush);
    for (let k = 0; k < 3; k++) {
      const tom = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), tomatoMat);
      tom.position.set(tx + (k - 1) * 0.09, 0.36 + k * 0.06, (tx > 0.8 ? -0.18 : 0.22) + 0.16);
      vegPivot.add(tom);
    }
  }
  vBed.add(vegPivot);
  g.add(vBed);
  registerPlant('veggie-bed', '香草小菜圃', 'normal', vegPivot, vegHits, new THREE.Vector3(-7.6, 0.95, 2.8), {
    swayScale: 0.18,
  });
  obstacles.push({ kind: 'box', x: -7.6, z: 2.8, hx: 1.55, hz: 0.95, zone: 'outdoor' });

  // =========================================================================
  // 4. DIVERSE STYLIZED TREES (Framing the concrete sanctuary like a postcard!)
  // =========================================================================
  const foliageGeo = new THREE.DodecahedronGeometry(1, 1);

  const addCanopyTree = (
    x: number,
    z: number,
    scale: number,
    colors: string[],
    label: string,
    id: string,
    spread = 1.0,
    isBlossom = false
  ) => {
    const y = getTerrainHeight(x, z);
    const root = new THREE.Group();
    root.position.set(x, y, z);
    g.add(root);

    const trunkH = 2.6 * scale;
    const trunk = sh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.32 * scale, trunkH, 9), mats.bark)
    );
    trunk.position.y = trunkH * 0.5;
    root.add(trunk);

    const crown = new THREE.Group();
    crown.position.y = trunkH * 0.88;
    root.add(crown);

    const cMats = colors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.72 }));
    const hits: THREE.Object3D[] = [];
    const blobs = 7;
    for (let i = 0; i < blobs; i++) {
      const isTop = i === 0;
      const a = (i / (blobs - 1)) * Math.PI * 2 + rand() * 0.4;
      const dist = isTop ? 0 : (0.75 + rand() * 0.6) * scale * spread;
      const by = isTop ? 1.35 * scale : (0.45 + rand() * 0.75) * scale;
      const r = (isTop ? 1.25 : 0.88 + rand() * 0.42) * scale;
      const blob = sh(new THREE.Mesh(foliageGeo, cMats[i % cMats.length]));
      blob.scale.set(r * spread, r * (0.78 + rand() * 0.2), r * spread);
      blob.position.set(Math.cos(a) * dist, by, Math.sin(a) * dist);
      blob.rotation.set(rand(), rand(), rand());
      crown.add(blob);
      hits.push(blob);
    }

    if (isBlossom) {
      petalOrigins.push(new THREE.Vector3(x, y + trunkH + 0.9 * scale, z));
    }

    registerPlant(id, label, 'tree', crown, hits, new THREE.Vector3(x, y + trunkH + 1.0 * scale, z), {
      swayScale: 0.09,
      windFactor: 0.024,
      stiffness: 55,
      damping: 5.5,
    });
    obstacles.push({ kind: 'circle', x, z, r: 0.58 * scale, zone: 'outdoor' });
  };

  const addCypress = (x: number, z: number, scale: number, id: string) => {
    const y = getTerrainHeight(x, z);
    const root = new THREE.Group();
    root.position.set(x, y, z);
    g.add(root);
    const trunk = sh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.1 * scale, 0.16 * scale, 1.2 * scale, 7), mats.barkDark)
    );
    trunk.position.y = 0.6 * scale;
    root.add(trunk);
    const crown = new THREE.Group();
    crown.position.y = 0.95 * scale;
    root.add(crown);
    const hits: THREE.Object3D[] = [];
    for (let i = 0; i < 4; i++) {
      const tier = sh(
        new THREE.Mesh(
          new THREE.ConeGeometry((0.92 - i * 0.17) * scale, (2.1 - i * 0.25) * scale, 9),
          i % 2 === 0 ? mats.leafDeep : mats.leafMid
        )
      );
      tier.position.y = (0.85 + i * 0.95) * scale;
      crown.add(tier);
      hits.push(tier);
    }
    registerPlant(id, '絲柏樹', 'tree', crown, hits, new THREE.Vector3(x, y + 3.6 * scale, z), {
      swayScale: 0.1,
      windFactor: 0.028,
      stiffness: 60,
      damping: 6,
    });
    obstacles.push({ kind: 'circle', x, z, r: 0.45 * scale, zone: 'outdoor' });
  };

  // Sculptural Japanese Red Maple hugging the warm concrete West facade
  addCanopyTree(-7.9, -1.6, 1.08, ['#c84b3c', '#de6b48', '#a63932'], '日本紅楓', 'tree-maple', 1.18);
  // Golden Ginkgo rising behind the house
  addCanopyTree(-1.1, -8.8, 1.25, ['#e5b94c', '#f0cf65', '#cfa03a'], '金黃銀杏', 'tree-ginkgo', 1.05);
  // Lush Broadleaf Oaks
  addCanopyTree(-8.4, -7.2, 1.32, ['#3f7042', '#528a4f', '#6da159'], '大橡樹', 'tree-oak-1', 1.15);
  addCanopyTree(6.8, -7.8, 1.24, ['#3a683e', '#4d824b', '#679955'], '青楓橡樹', 'tree-oak-2', 1.1);
  // Blooming Cherry / Magnolia right by the pond!
  addCanopyTree(11.1, 0.2, 1.16, ['#f5b8c8', '#fad2dc', '#e89ab0'], '粉櫻花樹', 'tree-cherry', 1.2, true);
  // Soft Olive garden tree front-left
  addCanopyTree(-10.1, 7.2, 1.02, ['#6f8f6b', '#87a67f', '#5d7a5b'], '橄欖樹', 'tree-olive', 1.08);
  // Slender Cypress framing accents
  addCypress(10.8, -5.8, 1.15, 'tree-cyp-1');
  addCypress(12.2, -4.4, 0.92, 'tree-cyp-2');
  addCypress(-11.8, 1.8, 1.08, 'tree-cyp-3');

  // Soft ornamental shrubs hugging the back concrete wall
  const shrubCoords: Array<[number, number, number]> = [
    [-5.2, -3.9, 0.72],
    [-4.8, -4.7, 0.58],
    [4.9, -3.8, 0.74],
    [5.6, -4.5, 0.56],
    [-5.6, 1.8, 0.55],
    [10.2, 2.2, 0.62],
  ];
  shrubCoords.forEach(([sx, sz, sr], idx) => {
    const shPivot = new THREE.Group();
    shPivot.position.set(sx, getTerrainHeight(sx, sz), sz);
    const m = sh(new THREE.Mesh(foliageGeo, idx % 2 === 0 ? mats.leafMid : mats.leafDeep));
    m.scale.set(sr * 1.2, sr * 0.78, sr * 1.1);
    m.position.y = sr * 0.55;
    shPivot.add(m);
    g.add(shPivot);
    registerPlant(`shrub-${idx}`, '綠籬灌木', 'normal', shPivot, [m], new THREE.Vector3(sx, sr + 0.2, sz), {
      swayScale: 0.22,
    });
  });

  // =========================================================================
  // 5. SEVEN SPECIAL / EXOTIC INTERACTIVE PLANTS (特殊的植物!)
  // =========================================================================

  // A. Glowing Bioluminescent Moon-Lantern Ferns (發光月光燈籠草)
  const addLanternPlant = (x: number, z: number, scale: number, id: string) => {
    const y = getTerrainHeight(x, z);
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    pivot.scale.setScalar(scale);
    g.add(pivot);

    const podMat = new THREE.MeshStandardMaterial({
      color: '#a8fff0',
      emissive: '#3cf0d2',
      emissiveIntensity: 0.55,
      roughness: 0.22,
      transparent: true,
      opacity: 0.9,
    });
    glowPlantMats.push(podMat);
    const hits: THREE.Object3D[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const h = 0.85 + (i % 2) * 0.35;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(Math.cos(a) * 0.16, h * 0.65, Math.sin(a) * 0.16),
        new THREE.Vector3(Math.cos(a) * 0.42, h, Math.sin(a) * 0.42),
        new THREE.Vector3(Math.cos(a) * 0.52, h * 0.76, Math.sin(a) * 0.52),
      ]);
      const stem = sh(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.022, 6, false), mats.leafDeep));
      pivot.add(stem);
      const pod = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), podMat);
      pod.scale.set(0.85, 1.35, 0.85);
      pod.position.set(Math.cos(a) * 0.52, h * 0.62, Math.sin(a) * 0.52);
      pivot.add(pod);
      hits.push(pod);
    }
    // Base fern rosette
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const f = sh(new THREE.Mesh(new THREE.SphereGeometry(0.18, 7, 6), mats.leafMid));
      f.scale.set(1.4, 0.22, 0.6);
      f.position.set(Math.cos(a) * 0.24, 0.12, Math.sin(a) * 0.24);
      f.rotation.y = -a;
      pivot.add(f);
    }
    registerPlant(id, '月光燈籠草', 'lantern', pivot, hits, new THREE.Vector3(x, y + 0.9 * scale, z), {
      swayScale: 0.42,
      windFactor: 0.06,
      extraUpdate: (pl, _dt, el) => {
        const pulse = 0.18 * Math.sin(el * 2.4 + pl.phase);
        podMat.emissiveIntensity = (podMat.userData.baseGlow ?? 0.65) + pulse + pl.energy * 2.6;
      },
    });
  };
  addLanternPlant(5.45, 6.2, 1.08, 'sp-lantern-1');
  addLanternPlant(-5.55, 4.15, 0.95, 'sp-lantern-2');
  addLanternPlant(9.95, 3.4, 1.02, 'sp-lantern-3');

  // B. Shy Folding Mimosa (含羞草 — literally folds leaflets inward when touched!)
  const addMimosa = (x: number, z: number, id: string) => {
    const y = getTerrainHeight(x, z);
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    g.add(pivot);

    const fronds: Array<{ left: THREE.Object3D; right: THREE.Object3D }> = [];
    const hits: THREE.Object3D[] = [];
    const puffMat = new THREE.MeshStandardMaterial({ color: '#f7a8d0', roughness: 0.6 });
    const mimosaLeafMat = new THREE.MeshStandardMaterial({ color: '#6cb868', roughness: 0.55 });

    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.2;
      const branch = new THREE.Group();
      branch.rotation.y = -a;
      branch.rotation.z = -0.58;
      pivot.add(branch);

      const spine = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.72, 6), mats.leafDeep));
      spine.position.y = 0.36;
      branch.add(spine);

      const leftStrip = new THREE.Group();
      leftStrip.position.set(0, 0.42, 0);
      const rightStrip = new THREE.Group();
      rightStrip.position.set(0, 0.42, 0);
      for (let k = 0; k < 5; k++) {
        const ly = (k - 2) * 0.1;
        const ll = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.18), mimosaLeafMat);
        ll.position.set(0, ly, 0.09);
        const rl = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.18), mimosaLeafMat);
        rl.position.set(0, ly, -0.09);
        leftStrip.add(ll);
        rightStrip.add(rl);
        hits.push(ll, rl);
      }
      branch.add(leftStrip, rightStrip);
      fronds.push({ left: leftStrip, right: rightStrip });

      if (i % 2 === 0) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), puffMat);
        puff.position.set(0, 0.75, 0);
        branch.add(puff);
        hits.push(puff);
      }
    }
    registerPlant(id, '含羞草（會害羞合攏！）', 'mimosa', pivot, hits, new THREE.Vector3(x, y + 0.48, z), {
      swayScale: 0.32,
      extraUpdate: (pl, dt) => {
        if (pl.foldHold > 0) {
          pl.foldHold -= dt;
          if (pl.foldHold <= 0) pl.foldTarget = 0;
        }
        const rate = pl.foldTarget > pl.foldAmount ? 9.5 : 1.6;
        pl.foldAmount += (pl.foldTarget - pl.foldAmount) * Math.min(1, dt * rate);
        for (const f of fronds) {
          f.left.rotation.x = -pl.foldAmount * 1.25;
          f.right.rotation.x = pl.foldAmount * 1.25;
        }
        pivot.scale.y = 1 - pl.foldAmount * 0.22;
      },
    });
  };
  addMimosa(-1.1, 7.6, 'sp-mimosa-1');
  addMimosa(3.2, 5.25, 'sp-mimosa-2');
  addMimosa(-5.85, -0.2, 'sp-mimosa-3');

  // C. Giant Fluffy Dandelions (巨型絨球蒲公英 — puffs drifting seeds!)
  const addDandelion = (x: number, z: number, h: number, id: string) => {
    const y = getTerrainHeight(x, z);
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    g.add(pivot);
    const stem = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.032, h, 7), mats.leafSage));
    stem.position.y = h / 2;
    const puffMat = new THREE.MeshStandardMaterial({
      color: '#fbfbf8',
      emissive: '#fff9e6',
      emissiveIntensity: 0.22,
      roughness: 0.9,
      transparent: true,
      opacity: 0.92,
    });
    const puff = sh(new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 2), puffMat));
    puff.position.y = h + 0.14;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), mats.fabricOchre);
    core.position.y = h + 0.14;
    pivot.add(stem, puff, core);
    registerPlant(id, '巨型蒲公英', 'dandelion', pivot, [puff], new THREE.Vector3(x, y + h + 0.14, z), {
      swayScale: 0.55,
      windFactor: 0.09,
      stiffness: 65,
      damping: 4.8,
      extraUpdate: (pl) => {
        const s = 1 + pl.energy * 0.18;
        puff.scale.setScalar(s);
      },
    });
  };
  addDandelion(-5.9, 8.8, 1.55, 'sp-dand-1');
  addDandelion(-5.0, 9.3, 1.25, 'sp-dand-2');
  addDandelion(2.2, 8.9, 1.48, 'sp-dand-3');
  addDandelion(8.9, -2.5, 1.62, 'sp-dand-4');

  // D. Spiral Blue Agave (螺旋藍龍舌蘭)
  const addBlueAgave = (x: number, z: number, scale: number, id: string) => {
    const y = getTerrainHeight(x, z);
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    pivot.scale.setScalar(scale);
    g.add(pivot);
    const blueMat = new THREE.MeshStandardMaterial({ color: '#6999a8', roughness: 0.48 });
    const tipMat = new THREE.MeshStandardMaterial({ color: '#a88bb5', roughness: 0.5 });
    const hits: THREE.Object3D[] = [];
    const goldenAngle = 2.39996;
    for (let i = 0; i < 18; i++) {
      const a = i * goldenAngle;
      const t = i / 17;
      const len = 0.42 + t * 0.55;
      const tilt = 0.22 + t * 0.92;
      const blade = sh(new THREE.Mesh(new THREE.ConeGeometry(0.12, len, 4), i % 5 === 0 ? tipMat : blueMat));
      blade.scale.set(1.0, 1.0, 0.32);
      blade.position.set(Math.cos(a) * len * Math.sin(tilt) * 0.48, len * Math.cos(tilt) * 0.5 + 0.05, Math.sin(a) * len * Math.sin(tilt) * 0.48);
      blade.rotation.set(0, -a + Math.PI / 2, -tilt);
      pivot.add(blade);
      hits.push(blade);
    }
    registerPlant(id, '螺旋藍龍舌蘭', 'agave', pivot, hits, new THREE.Vector3(x, y + 0.55 * scale, z), {
      swayScale: 0.25,
      windFactor: 0.015,
    });
  };
  addBlueAgave(6.55, -1.1, 1.12, 'sp-agave-1');
  addBlueAgave(-1.0, 5.1, 0.78, 'sp-agave-2');

  // E. Giant Pitcher Plants (巨型豬籠草)
  const addPitcherPlant = (x: number, z: number, id: string) => {
    const y = getTerrainHeight(x, z);
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    g.add(pivot);
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#8ab846', roughness: 0.42 });
    const lipMat = new THREE.MeshStandardMaterial({ color: '#c4454d', roughness: 0.35 });
    const hits: THREE.Object3D[] = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      const h = 0.85 + i * 0.22;
      const stalk = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, h, 7), mats.leafDeep));
      stalk.position.set(Math.cos(a) * 0.16, h * 0.48, Math.sin(a) * 0.16);
      stalk.rotation.set(Math.sin(a) * 0.32, 0, -Math.cos(a) * 0.32);
      pivot.add(stalk);

      const cup = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.09, 0.38, 12), i === 1 ? lipMat : bodyMat));
      cup.position.set(Math.cos(a) * 0.38, h * 0.72, Math.sin(a) * 0.38);
      const lip = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.032, 8, 14), lipMat);
      lip.rotation.x = Math.PI / 2;
      lip.position.set(Math.cos(a) * 0.38, h * 0.72 + 0.19, Math.sin(a) * 0.38);
      const lid = sh(new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), lipMat));
      lid.scale.set(1.0, 0.25, 1.2);
      lid.position.set(Math.cos(a) * 0.38, h * 0.72 + 0.28, Math.sin(a) * 0.38);
      lid.rotation.z = 0.4;
      pivot.add(cup, lip, lid);
      hits.push(cup, lid);
    }
    registerPlant(id, '巨型豬籠草', 'pitcher', pivot, hits, new THREE.Vector3(x, y + 0.9, z), {
      swayScale: 0.4,
      windFactor: 0.05,
    });
  };
  addPitcherPlant(9.7, 6.6, 'sp-pitcher-1');
  addPitcherPlant(-5.5, -2.5, 'sp-pitcher-2');

  // F. Spiral Flowering Cactus (開花螺旋仙人掌)
  const addSpiralCactus = (x: number, z: number, id: string) => {
    const y = getTerrainHeight(x, z);
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    g.add(pivot);
    const cacMat = new THREE.MeshStandardMaterial({ color: '#4d8a6e', roughness: 0.62 });
    const bloomMat = new THREE.MeshStandardMaterial({ color: '#ff6f61', roughness: 0.4 });
    const col = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.28, 7), cacMat));
    col.position.y = 0.64;
    // Slight decorative helical ridges via stacked rotated rings
    const hits: THREE.Object3D[] = [col];
    for (let i = 0; i < 6; i++) {
      const seg = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.2, 6), cacMat));
      seg.position.y = 0.18 + i * 0.19;
      seg.rotation.y = i * 0.42;
      pivot.add(seg);
      hits.push(seg);
    }
    const arm = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.56, 6), cacMat));
    arm.position.set(0.26, 0.72, 0);
    arm.rotation.z = -0.65;
    const crownFlower = sh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), bloomMat));
    crownFlower.position.y = 1.36;
    const armFlower = sh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.1, 0), bloomMat));
    armFlower.position.set(0.42, 0.98, 0);
    pivot.add(col, arm, crownFlower, armFlower);
    hits.push(crownFlower, arm);
    registerPlant(id, '開花螺旋仙人掌', 'agave', pivot, hits, new THREE.Vector3(x, y + 1.38, z), {
      swayScale: 0.2,
    });
  };
  addSpiralCactus(4.65, 5.15, 'sp-cactus-1');
  addSpiralCactus(-6.35, 5.55, 'sp-cactus-2');

  // G. Glowing Fairy Mushroom Clusters (精靈微光蘑菇叢)
  const addMushrooms = (x: number, z: number, color: string, id: string) => {
    const y = getTerrainHeight(x, z);
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    g.add(pivot);
    const capMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.4,
      roughness: 0.35,
    });
    glowPlantMats.push(capMat);
    const hits: THREE.Object3D[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const dist = i === 0 ? 0 : 0.22;
      const h = i === 0 ? 0.36 : 0.18 + i * 0.05;
      const r = i === 0 ? 0.24 : 0.12 + i * 0.03;
      const st = sh(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.32, r * 0.42, h, 8), mats.ceramicCream));
      st.position.set(Math.cos(a) * dist, h / 2, Math.sin(a) * dist);
      const cap = sh(
        new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), capMat)
      );
      cap.position.set(Math.cos(a) * dist, h - 0.02, Math.sin(a) * dist);
      pivot.add(st, cap);
      hits.push(cap);
    }
    registerPlant(id, '精靈微光蘑菇', 'mushroom', pivot, hits, new THREE.Vector3(x, y + 0.35, z), {
      swayScale: 0.28,
      extraUpdate: (pl, _dt, el) => {
        capMat.emissiveIntensity =
          (capMat.userData.baseGlow ?? 0.45) + 0.14 * Math.sin(el * 3.0 + pl.phase) + pl.energy * 2.2;
      },
    });
  };
  addMushrooms(-6.8, -2.2, '#ffb86c', 'sp-mush-1');
  addMushrooms(10.3, 1.4, '#ff8fb8', 'sp-mush-2');
  addMushrooms(5.2, 3.6, '#7be8ff', 'sp-mush-3');
  addMushrooms(8.1, 8.3, '#c89bff', 'sp-mush-4');

  // =========================================================================
  // 6. WARM CATENARY GARDEN STRING LIGHTS (串燈)
  // =========================================================================
  const stringBulbMat = new THREE.MeshStandardMaterial({
    color: '#fff1cc',
    emissive: '#ffbd59',
    emissiveIntensity: 0.6,
    roughness: 0.2,
  });
  const posts: THREE.Vector3[] = [
    new THREE.Vector3(-5.8, 3.05, 5.4),
    new THREE.Vector3(0.4, 3.1, 6.2),
    new THREE.Vector3(5.2, 3.05, 5.5),
    new THREE.Vector3(7.9, 3.0, -0.5),
  ];
  for (const p of posts) {
    const pole = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, p.y, 8), mats.darkSteel));
    pole.position.set(p.x, p.y / 2, p.z);
    g.add(pole);
    obstacles.push({ kind: 'circle', x: p.x, z: p.z, r: 0.25, zone: 'outdoor' });
  }
  const strands: Array<[THREE.Vector3, THREE.Vector3]> = [
    [eaveAnchors.sw, posts[0]],
    [posts[0], posts[1]],
    [posts[1], eaveAnchors.sMid],
    [posts[1], posts[2]],
    [posts[2], eaveAnchors.se],
    [posts[2], posts[3]],
    [posts[3], eaveAnchors.ne],
  ];
  const bulbGeo = new THREE.SphereGeometry(0.062, 8, 6);
  const wireMat = new THREE.LineBasicMaterial({ color: '#33363b' });
  const bulbPositions: THREE.Vector3[] = [];
  for (const [a, b] of strands) {
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= 0.58;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const pts = curve.getPoints(14);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat);
    g.add(line);
    const count = 5;
    for (let i = 1; i <= count; i++) {
      const bp = curve.getPoint(i / (count + 1));
      bp.y -= 0.07;
      bulbPositions.push(bp);
    }
  }
  const bulbsInst = new THREE.InstancedMesh(bulbGeo, stringBulbMat, bulbPositions.length);
  const dummy = new THREE.Object3D();
  bulbPositions.forEach((bp, i) => {
    dummy.position.copy(bp);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    bulbsInst.setMatrixAt(i, dummy.matrix);
  });
  bulbsInst.instanceMatrix.needsUpdate = true;
  g.add(bulbsInst);

  const deckStringLight = new THREE.PointLight('#ffbe66', 0.4, 13.5, 1.7);
  deckStringLight.position.set(1.2, 3.2, 4.4);
  g.add(deckStringLight);

  // =========================================================================
  // 7. GPU-ANIMATED INSTANCED GRASS BLADES & WILDFLOWERS (60fps!)
  // =========================================================================
  const GRASS_COUNT = 1150;
  const bladeGeo = new THREE.ConeGeometry(0.042, 0.34, 3);
  bladeGeo.translate(0, 0.17, 0);
  const grassUniforms = {
    uTime: { value: 0 },
    uNight: { value: 0 },
  };
  const grassMat = new THREE.ShaderMaterial({
    uniforms: grassUniforms,
    vertexShader: `
      uniform float uTime;
      varying float vH;
      varying vec3 vColor;
      void main() {
        vH = position.y / 0.34;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(0.45, 0.68, 0.34);
        #endif
        vec3 p = position;
        vec4 worldBase = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float sway = sin(uTime * 2.1 + worldBase.x * 0.55 + worldBase.z * 0.45) * 0.09;
        p.x += sway * vH * vH;
        p.z += sway * 0.6 * vH * vH;
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform float uNight;
      varying float vH;
      varying vec3 vColor;
      void main() {
        vec3 col = vColor * mix(0.68, 1.18, vH);
        col *= mix(1.0, 0.34, uNight);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const grassInst = new THREE.InstancedMesh(bladeGeo, grassMat, GRASS_COUNT);
  const gColors = [new THREE.Color('#5a8f46'), new THREE.Color('#6ea352'), new THREE.Color('#7fb55c'), new THREE.Color('#4c7d3e')];
  let placed = 0;
  let tries = 0;
  while (placed < GRASS_COUNT && tries < GRASS_COUNT * 6) {
    tries++;
    const ang = rand() * Math.PI * 2;
    const rad = 3.5 + Math.sqrt(rand()) * 13.8;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    if (isInsideExclusion(x, z)) continue;
    const y = getTerrainHeight(x, z);
    dummy.position.set(x, y - 0.02, z);
    dummy.rotation.set((rand() - 0.5) * 0.2, rand() * Math.PI * 2, (rand() - 0.5) * 0.2);
    const sc = 0.65 + rand() * 0.95;
    dummy.scale.set(sc, sc * (0.8 + rand() * 0.6), sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(placed, dummy.matrix);
    grassInst.setColorAt(placed, gColors[Math.floor(rand() * gColors.length)]);
    placed++;
  }
  grassInst.count = placed;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.frustumCulled = false;
  g.add(grassInst);

  // Colorful wildflowers instanced softly across the meadow
  const FLOWER_COUNT = 220;
  const flowerGeo = new THREE.DodecahedronGeometry(0.085, 0);
  const flowerMat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, FLOWER_COUNT);
  const fPalette = [
    new THREE.Color('#fff4c2'),
    new THREE.Color('#f9b4c4'),
    new THREE.Color('#c8b6ff'),
    new THREE.Color('#ffd07b'),
    new THREE.Color('#ffffff'),
    new THREE.Color('#ff9678'),
  ];
  let fPlaced = 0;
  tries = 0;
  while (fPlaced < FLOWER_COUNT && tries < FLOWER_COUNT * 6) {
    tries++;
    const ang = rand() * Math.PI * 2;
    const rad = 4.6 + Math.sqrt(rand()) * 12.0;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    if (isInsideExclusion(x, z)) continue;
    const y = getTerrainHeight(x, z);
    dummy.position.set(x, y + 0.16 + rand() * 0.14, z);
    dummy.rotation.set(rand(), rand(), rand());
    dummy.scale.setScalar(0.65 + rand() * 0.75);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(fPlaced, dummy.matrix);
    flowerInst.setColorAt(fPlaced, fPalette[Math.floor(rand() * fPalette.length)]);
    fPlaced++;
  }
  flowerInst.count = fPlaced;
  flowerInst.instanceMatrix.needsUpdate = true;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  g.add(flowerInst);

  const update = (_dt: number, elapsed: number, nightFactor: number) => {
    waterUniforms.uTime.value = elapsed;
    waterUniforms.uNight.value = nightFactor;
    grassUniforms.uTime.value = elapsed;
    grassUniforms.uNight.value = nightFactor;

    for (const fp of floatingPads) {
      fp.obj.position.y = -0.024 + Math.sin(elapsed * 1.4 + fp.phase) * 0.012;
      fp.obj.rotation.z = Math.sin(elapsed * 1.1 + fp.phase) * 0.03;
    }

    // Ramp glowing exotic plants softly at dusk & night
    for (const gm of glowPlantMats) {
      gm.userData.baseGlow = 0.25 + nightFactor * 1.35;
    }
    // String lights & deck warm glow
    stringBulbMat.emissiveIntensity = 0.25 + nightFactor * 2.4;
    deckStringLight.intensity = 0.15 + nightFactor * 3.8;
  };

  return {
    gardenGroup: g,
    plants,
    interactables,
    obstacles,
    stringBulbMat,
    deckStringLight,
    glowPlantMats,
    petalOrigins,
    update,
  };
}
