import * as THREE from 'three';
import type { AnimalAgent, AnimalSpecies, AnimalState, Obstacle2D, ParticleKind, SoundKind } from './types';
import { FLOOR_Y } from './buildHouse';
import { getTerrainHeight } from './buildGarden';

export interface AnimalBuildResult {
  animalGroup: THREE.Group;
  animals: AnimalAgent[];
  petAnimal: (
    animal: AnimalAgent,
    cameraPos: THREE.Vector3,
    spawn: (kind: ParticleKind, pos: THREE.Vector3, count: number) => void,
    elapsed: number
  ) => boolean;
  update: (
    dt: number,
    elapsed: number,
    obstacles: Obstacle2D[],
    spawn: (kind: ParticleKind, pos: THREE.Vector3, count: number) => void
  ) => void;
}

interface AnimalSpec {
  id: string;
  name: string;
  species: AnimalSpecies;
  zone: 'indoor' | 'outdoor';
  start: [number, number];
  homeCenter: [number, number];
  homeRadius: number;
  restSpot?: [number, number];
  primary: string;
  secondary: string;
  accent?: string;
  scale: number;
  speedWalk: number;
  speedRun: number;
  jumpHeight: number;
  petSound: SoundKind;
}

const SPECS: AnimalSpec[] = [
  {
    id: 'cat-yuzu',
    name: '柚子（橘貓）',
    species: 'cat',
    zone: 'indoor',
    start: [0.35, 0.55],
    homeCenter: [0.3, -0.3],
    homeRadius: 3.1,
    restSpot: [2.38, -2.08], // plush pet bed near stove!
    primary: '#e5944d',
    secondary: '#fbf2e4',
    accent: '#c96f2d',
    scale: 1.0,
    speedWalk: 0.72,
    speedRun: 1.75,
    jumpHeight: 0.62,
    petSound: 'petPurr',
  },
  {
    id: 'cat-kuro',
    name: '小黑（賓士貓）',
    species: 'cat',
    zone: 'indoor',
    start: [-2.15, 0.35],
    homeCenter: [-1.0, 0.1],
    homeRadius: 2.8,
    restSpot: [1.1, 0.75], // sunny corner of wool rug
    primary: '#2c3038',
    secondary: '#f5f2eb',
    accent: '#4a515c',
    scale: 0.96,
    speedWalk: 0.68,
    speedRun: 1.65,
    jumpHeight: 0.58,
    petSound: 'petPurr',
  },
  {
    id: 'dog-mochi',
    name: '麻粬（柴犬）',
    species: 'dog',
    zone: 'outdoor',
    start: [2.2, 6.2],
    homeCenter: [0.5, 7.6],
    homeRadius: 4.8,
    restSpot: [-0.8, 6.6],
    primary: '#df9c58',
    secondary: '#fff6e8',
    accent: '#b87335',
    scale: 1.12,
    speedWalk: 1.15,
    speedRun: 2.85,
    jumpHeight: 0.72,
    petSound: 'petSqueak',
  },
  {
    id: 'bunny-yuki',
    name: '雪球（垂耳兔）',
    species: 'bunny',
    zone: 'outdoor',
    start: [-4.6, 7.6],
    homeCenter: [-4.8, 8.2],
    homeRadius: 3.8,
    primary: '#faf7f2',
    secondary: '#f7c5cf',
    scale: 0.95,
    speedWalk: 0.95,
    speedRun: 2.35,
    jumpHeight: 0.78,
    petSound: 'petSqueak',
  },
  {
    id: 'bunny-matcha',
    name: '抹茶（茶色兔）',
    species: 'bunny',
    zone: 'outdoor',
    start: [3.9, 8.2],
    homeCenter: [3.6, 8.6],
    homeRadius: 3.6,
    primary: '#b58463',
    secondary: '#f7ece0',
    scale: 0.92,
    speedWalk: 0.92,
    speedRun: 2.25,
    jumpHeight: 0.74,
    petSound: 'petSqueak',
  },
  {
    id: 'fox-aju',
    name: '阿橘（小赤狐）',
    species: 'fox',
    zone: 'outdoor',
    start: [-7.2, 5.2],
    homeCenter: [-7.4, 5.6],
    homeRadius: 3.5,
    restSpot: [-6.4, 0.9],
    primary: '#dc6434',
    secondary: '#fff5e6',
    accent: '#2c2927',
    scale: 1.05,
    speedWalk: 1.1,
    speedRun: 2.95,
    jumpHeight: 0.88,
    petSound: 'petSqueak',
  },
  {
    id: 'bird-pipo',
    name: '皮波（小藍雀）',
    species: 'bird',
    zone: 'outdoor',
    start: [4.8, 7.9],
    homeCenter: [4.8, 7.8],
    homeRadius: 4.0,
    primary: '#5da6d6',
    secondary: '#fff5dc',
    accent: '#f0a63a',
    scale: 0.92,
    speedWalk: 0.85,
    speedRun: 2.1,
    jumpHeight: 1.15,
    petSound: 'petChirp',
  },
];

function sh<T extends THREE.Object3D>(obj: T): T {
  obj.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  return obj;
}

function buildCreatureMesh(spec: AnimalSpec) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const mPri = new THREE.MeshStandardMaterial({ color: spec.primary, roughness: 0.78 });
  const mSec = new THREE.MeshStandardMaterial({ color: spec.secondary, roughness: 0.82 });
  const mAcc = new THREE.MeshStandardMaterial({ color: spec.accent ?? '#3a3430', roughness: 0.75 });
  const mEye = new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.12, metalness: 0.2 });
  const mGlint = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const mNose = new THREE.MeshStandardMaterial({
    color: spec.species === 'bunny' ? '#f29eb0' : '#2a2422',
    roughness: 0.35,
  });
  const mBlush = new THREE.MeshBasicMaterial({ color: '#ff9ca8', transparent: true, opacity: 0.55 });
  const mPink = new THREE.MeshStandardMaterial({ color: '#f5b2c0', roughness: 0.75 });

  const head = new THREE.Group();
  const ears: THREE.Object3D[] = [];
  const legs: THREE.Object3D[] = [];
  const wings: THREE.Object3D[] = [];
  const eyesOpen: THREE.Object3D[] = [];
  const eyesClosed: THREE.Object3D[] = [];
  let tail: THREE.Object3D = new THREE.Group();

  const addEyes = (parent: THREE.Object3D, sep: number, y: number, z: number, r = 0.026) => {
    for (const s of [-1, 1]) {
      const e = new THREE.Group();
      e.position.set(s * sep, y, z);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), mEye);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(r * 0.36, 6, 6), mGlint);
      glint.position.set(s * r * 0.25, r * 0.32, r * 0.76);
      e.add(ball, glint);
      parent.add(e);
      eyesOpen.push(e);

      // Cute happy/sleepy curved closed eye dash
      const arc = new THREE.Mesh(new THREE.BoxGeometry(r * 2.1, r * 0.45, r * 0.45), mEye);
      arc.position.set(s * sep, y, z + r * 0.4);
      arc.visible = false;
      parent.add(arc);
      eyesClosed.push(arc);

      // Soft blush dot
      const blush = new THREE.Mesh(new THREE.CircleGeometry(r * 0.95, 8), mBlush);
      blush.position.set(s * (sep + r * 1.15), y - r * 0.75, z - r * 0.15);
      blush.rotation.y = s * 0.35;
      parent.add(blush);
    }
  };

  if (spec.species === 'bird') {
    // Plump adorable songbird
    const torso = sh(new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mPri));
    torso.scale.set(0.92, 0.95, 1.12);
    torso.position.y = 0.2;
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 8), mSec);
    belly.position.set(0, 0.16, 0.06);
    body.add(torso, belly);

    head.position.set(0, 0.34, 0.09);
    const hBall = sh(new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), mPri));
    const beak = sh(new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.09, 6), mAcc));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, -0.01, 0.13);
    const crest = sh(new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 5), mPri));
    crest.position.set(0, 0.12, -0.02);
    crest.rotation.x = -0.35;
    head.add(hBall, beak, crest);
    addEyes(head, 0.065, 0.025, 0.09, 0.02);
    body.add(head);

    for (const s of [-1, 1]) {
      const wp = new THREE.Group();
      wp.position.set(s * 0.14, 0.24, 0);
      const wm = sh(new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mPri));
      wm.scale.set(0.35, 0.65, 1.25);
      wm.position.set(s * 0.02, -0.02, -0.02);
      wp.add(wm);
      body.add(wp);
      wings.push(wp);

      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.1, 5), mAcc);
      leg.position.set(s * 0.045, 0.05, 0.01);
      body.add(leg);
      legs.push(leg);
    }

    tail = sh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.16), mPri));
    tail.position.set(0, 0.18, -0.2);
    tail.rotation.x = 0.28;
    body.add(tail);
  } else if (spec.species === 'bunny') {
    // Fluffy round lop/perky bunny
    const torso = sh(new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), mPri));
    torso.scale.set(0.9, 0.88, 1.2);
    torso.position.set(0, 0.22, -0.02);
    const tummy = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mSec);
    tummy.position.set(0, 0.18, 0.08);
    body.add(torso, tummy);

    head.position.set(0, 0.36, 0.18);
    const hBall = sh(new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), mPri));
    hBall.scale.set(1.06, 0.96, 1.02);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), mNose);
    nose.position.set(0, -0.015, 0.155);
    head.add(hBall, nose);
    addEyes(head, 0.078, 0.025, 0.125, 0.024);

    // Long expressive cute ears
    const isLop = spec.id.includes('yuki');
    for (const s of [-1, 1]) {
      const ep = new THREE.Group();
      ep.position.set(s * 0.085, 0.11, -0.02);
      const ear = sh(new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.15, 5, 8), mPri));
      ear.scale.set(0.9, 1, 0.52);
      ear.position.y = 0.09;
      ep.add(ear);
      if (isLop) {
        ep.rotation.z = -s * 2.15;
        ep.rotation.x = 0.2;
      } else {
        ep.rotation.z = -s * 0.2;
        ep.rotation.x = -0.15;
      }
      head.add(ep);
      ears.push(ep);
    }
    body.add(head);

    // Little paws
    for (const [lx, lz] of [
      [-0.1, 0.12],
      [0.1, 0.12],
      [-0.12, -0.12],
      [0.12, -0.12],
    ]) {
      const paw = sh(new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), mPri));
      paw.scale.set(0.9, 0.65, 1.35);
      paw.position.set(lx, 0.045, lz);
      body.add(paw);
      legs.push(paw);
    }

    // Fluffy cotton-ball pom tail
    tail = sh(new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), mSec));
    tail.position.set(0, 0.22, -0.26);
    body.add(tail);
  } else {
    // Quadruped: cat, dog (shiba), or fox kit
    const isDog = spec.species === 'dog';
    const isFox = spec.species === 'fox';

    const torso = sh(new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.24, 6, 12), mPri));
    torso.rotation.x = Math.PI / 2;
    torso.position.set(0, 0.25, 0);
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mSec);
    chest.position.set(0, 0.23, 0.16);
    body.add(torso, chest);

    head.position.set(0, 0.4, 0.25);
    const hBall = sh(new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), mPri));
    hBall.scale.set(1.08, 0.96, 1.0);
    head.add(hBall);

    // Cream snout & cheeky mask
    const snout = sh(new THREE.Mesh(new THREE.SphereGeometry(isDog || isFox ? 0.072 : 0.056, 10, 8), mSec));
    snout.scale.set(1.18, 0.78, isFox ? 1.45 : isDog ? 1.2 : 0.85);
    snout.position.set(0, -0.038, isFox ? 0.15 : 0.13);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), mNose);
    nose.position.set(0, -0.015, isFox ? 0.235 : 0.19);
    head.add(snout, nose);
    addEyes(head, 0.074, 0.028, 0.126, 0.024);

    // Pointed triangular ears with inner pink
    for (const s of [-1, 1]) {
      const ep = new THREE.Group();
      ep.position.set(s * 0.095, 0.11, -0.01);
      const eH = isFox ? 0.14 : 0.11;
      const ear = sh(new THREE.Mesh(new THREE.ConeGeometry(0.055, eH, 4), isFox ? mAcc : mPri));
      ear.position.y = eH * 0.45;
      ear.rotation.y = s * 0.35;
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.03, eH * 0.6, 3), mPink);
      inner.position.set(0, eH * 0.38, 0.022);
      ep.add(ear, inner);
      ep.rotation.z = -s * 0.24;
      head.add(ep);
      ears.push(ep);
    }
    body.add(head);

    // 4 articulated legs with cute mittens/socks
    const legH = isDog ? 0.18 : 0.19;
    const legCoords: Array<[number, number]> = [
      [-0.088, 0.14],
      [0.088, 0.14],
      [-0.088, -0.14],
      [0.088, -0.14],
    ];
    for (const [lx, lz] of legCoords) {
      const lp = new THREE.Group();
      lp.position.set(lx, 0.17, lz);
      const lm = sh(new THREE.Mesh(new THREE.CapsuleGeometry(0.04, legH - 0.06, 4, 8), isFox ? mAcc : mPri));
      lm.position.y = -legH * 0.45;
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.042, 7, 6), mSec);
      paw.position.set(0, -legH + 0.015, 0.015);
      lp.add(lm, paw);
      body.add(lp);
      legs.push(lp);
    }

    // Expressive tail
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.29, -0.22);
    if (isDog) {
      // Curled fluffy Shiba donut tail!
      const curl = sh(new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.038, 8, 12, Math.PI * 1.45), mPri));
      curl.position.set(0, 0.08, -0.02);
      curl.rotation.y = Math.PI / 2;
      tailPivot.add(curl);
    } else if (isFox) {
      // Big bushy white-tipped fox tail
      const bush = sh(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.26, 6, 10), mPri));
      bush.rotation.x = Math.PI * 0.36;
      bush.position.set(0, 0.08, -0.18);
      const tip = sh(new THREE.Mesh(new THREE.SphereGeometry(0.076, 8, 8), mSec));
      tip.position.set(0, 0.14, -0.32);
      tailPivot.add(bush, tip);
    } else {
      // Graceful curved cat tail
      const tMesh = sh(new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.28, 5, 8), mPri));
      tMesh.rotation.x = Math.PI * 0.2;
      tMesh.position.set(0, 0.16, -0.1);
      tailPivot.add(tMesh);
    }
    body.add(tailPivot);
    tail = tailPivot;
  }

  // Slightly generous invisible petting collider sphere so brushing/tapping feels delightful
  const hitSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 10, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitSphere.position.set(0, 0.32, 0.05);
  root.add(hitSphere);

  root.scale.setScalar(spec.scale);
  return { root, body, head, tail, ears, legs, wings, eyesOpen, eyesClosed, hitMeshes: [hitSphere] };
}

function isPointClear(x: number, z: number, zone: 'indoor' | 'outdoor', radius: number, obstacles: Obstacle2D[]): boolean {
  if (zone === 'indoor') {
    if (x < -3.65 + radius || x > 3.65 - radius || z < -3.35 + radius || z > 1.38 - radius) return false;
  } else {
    const r = Math.hypot(x, z);
    if (r > 11.6) return false;
  }
  for (const ob of obstacles) {
    if (ob.zone !== zone && ob.zone !== 'both') continue;
    if (ob.kind === 'box') {
      const hx = (ob.hx ?? 0) + radius;
      const hz = (ob.hz ?? 0) + radius;
      if (Math.abs(x - ob.x) < hx && Math.abs(z - ob.z) < hz) return false;
    } else {
      const rr = (ob.r ?? 0) + radius;
      const dx = x - ob.x;
      const dz = z - ob.z;
      if (dx * dx + dz * dz < rr * rr) return false;
    }
  }
  return true;
}

function pickRandomTarget(a: AnimalAgent, obstacles: Obstacle2D[]): THREE.Vector2 {
  for (let i = 0; i < 24; i++) {
    const ang = Math.random() * Math.PI * 2;
    const dist = 0.8 + Math.random() * a.homeRadius;
    const tx = a.homeCenter.x + Math.cos(ang) * dist;
    const tz = a.homeCenter.y + Math.sin(ang) * dist;
    if (isPointClear(tx, tz, a.zone, a.radius, obstacles)) {
      return new THREE.Vector2(tx, tz);
    }
  }
  return a.pos.clone();
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * t;
}

export function buildAnimals(initialObstacles: Obstacle2D[]): AnimalBuildResult {
  const animalGroup = new THREE.Group();
  animalGroup.name = 'Animals';
  const animals: AnimalAgent[] = [];

  for (let i = 0; i < SPECS.length; i++) {
    const spec = SPECS[i];
    const parts = buildCreatureMesh(spec);
    const baseY = spec.zone === 'indoor' ? FLOOR_Y : getTerrainHeight(spec.start[0], spec.start[1]);
    parts.root.position.set(spec.start[0], baseY, spec.start[1]);
    animalGroup.add(parts.root);

    const startState: AnimalState = i % 3 === 0 ? 'walk' : i % 3 === 1 ? 'idle' : 'rest';
    const agent: AnimalAgent = {
      id: spec.id,
      name: spec.name,
      species: spec.species,
      zone: spec.zone,
      ...parts,
      baseY,
      pos: new THREE.Vector2(spec.start[0], spec.start[1]),
      target: new THREE.Vector2(spec.start[0], spec.start[1]),
      heading: Math.random() * Math.PI * 2,
      state: startState,
      stateTimer: 1.5 + Math.random() * 3.0,
      gaitPhase: Math.random() * Math.PI * 2,
      jumpTime: 0,
      jumpDuration: 0.62,
      jumpHeight: spec.jumpHeight,
      squash: 0,
      squashVel: 0,
      blinkTimer: 1.5 + Math.random() * 3.5,
      isBlinking: false,
      petTimer: 0,
      lastPetTime: -10,
      sleepParticleTimer: 0,
      dustTimer: 0,
      speedWalk: spec.speedWalk,
      speedRun: spec.speedRun,
      radius: 0.34 * spec.scale,
      homeCenter: new THREE.Vector2(spec.homeCenter[0], spec.homeCenter[1]),
      homeRadius: spec.homeRadius,
      restSpot: spec.restSpot ? new THREE.Vector2(spec.restSpot[0], spec.restSpot[1]) : undefined,
      petSound: spec.petSound,
    };
    agent.target = pickRandomTarget(agent, initialObstacles);
    animals.push(agent);
  }

  const transition = (a: AnimalAgent, obstacles: Obstacle2D[]) => {
    const r = Math.random();
    if (a.state === 'rest') {
      // Stretch up happily
      a.squashVel += 2.2;
      a.state = r < 0.65 ? 'idle' : 'walk';
      a.stateTimer = 1.6 + Math.random() * 2.2;
      if (a.state === 'walk') a.target = pickRandomTarget(a, obstacles);
      return;
    }
    if (r < 0.22) {
      a.state = 'idle';
      a.stateTimer = 1.6 + Math.random() * 2.6;
    } else if (r < 0.56) {
      a.state = 'walk';
      if (a.restSpot && Math.random() < 0.32 && isPointClear(a.restSpot.x, a.restSpot.y, a.zone, a.radius, obstacles)) {
        a.target = a.restSpot.clone();
      } else {
        a.target = pickRandomTarget(a, obstacles);
      }
      a.stateTimer = 3.2 + Math.random() * 3.5;
    } else if (r < 0.76) {
      a.state = 'run';
      a.target = pickRandomTarget(a, obstacles);
      a.stateTimer = 2.0 + Math.random() * 2.4;
      a.squashVel += 2.6;
    } else if (r < 0.89) {
      a.state = 'jump';
      a.jumpTime = 0;
      a.jumpDuration = a.species === 'bird' ? 0.78 : a.species === 'bunny' ? 0.56 : 0.6;
      a.stateTimer = a.jumpDuration;
      a.squashVel -= 3.8; // cute launch squash!
    } else {
      a.state = 'rest';
      a.stateTimer = 4.5 + Math.random() * 5.0;
    }
  };

  const petAnimal = (
    a: AnimalAgent,
    cameraPos: THREE.Vector3,
    spawn: (kind: ParticleKind, pos: THREE.Vector3, count: number) => void,
    elapsed: number
  ): boolean => {
    if (elapsed - a.lastPetTime < 0.42) return false;
    a.lastPetTime = elapsed;
    a.state = 'petted';
    a.petTimer = 2.2;
    a.stateTimer = 2.2;
    a.squashVel = -5.2; // joyful squishy bounce!
    // Look warmly toward the viewer
    a.heading = Math.atan2(cameraPos.x - a.pos.x, cameraPos.z - a.pos.y);

    const origin = new THREE.Vector3(a.pos.x, a.baseY + 0.65, a.pos.y);
    spawn('heart', origin, 3);
    spawn('sparkle', origin, 4);
    return true;
  };

  const update = (
    dt: number,
    elapsed: number,
    obstacles: Obstacle2D[],
    spawn: (kind: ParticleKind, pos: THREE.Vector3, count: number) => void
  ) => {
    for (let i = 0; i < animals.length; i++) {
      const a = animals[i];
      a.stateTimer -= dt;

      // Soft squash-and-stretch spring
      const force = -95 * a.squash - 9.5 * a.squashVel;
      a.squashVel += force * dt;
      a.squash += a.squashVel * dt;

      let moveSpeed = 0;
      let hopY = 0;

      if (a.state === 'petted') {
        a.petTimer -= dt;
        // Little thrilled micro-hop while being petted
        hopY = Math.abs(Math.sin(elapsed * 10.5)) * 0.14 * Math.min(1, a.petTimer);
        a.head.rotation.z = Math.sin(elapsed * 11) * 0.22;
        a.head.rotation.x = -0.25;
        a.tail.rotation.y = Math.sin(elapsed * 22) * 0.65;
        if (a.petTimer <= 0) transition(a, obstacles);
      } else if (a.state === 'walk' || a.state === 'run') {
        const dx = a.target.x - a.pos.x;
        const dz = a.target.y - a.pos.y;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.25 || a.stateTimer <= 0) {
          transition(a, obstacles);
        } else {
          moveSpeed = a.state === 'run' ? a.speedRun : a.speedWalk;
          const desired = Math.atan2(dx, dz);
          a.heading = lerpAngle(a.heading, desired, Math.min(1, dt * (a.state === 'run' ? 9 : 6)));

          let nx = a.pos.x + Math.sin(a.heading) * moveSpeed * dt;
          let nz = a.pos.y + Math.cos(a.heading) * moveSpeed * dt;

          // Gentle separation between nearby animals
          for (let j = 0; j < animals.length; j++) {
            if (i === j || animals[j].zone !== a.zone) continue;
            const sx = nx - animals[j].pos.x;
            const sz = nz - animals[j].pos.y;
            const sd = Math.hypot(sx, sz);
            const minSep = a.radius + animals[j].radius + 0.12;
            if (sd > 0.001 && sd < minSep) {
              const push = (minSep - sd) * 0.5;
              nx += (sx / sd) * push;
              nz += (sz / sd) * push;
            }
          }

          if (isPointClear(nx, nz, a.zone, a.radius, obstacles)) {
            a.pos.set(nx, nz);
          } else {
            // Pick a fresh clear path immediately so nobody stalls against a wall
            a.target = pickRandomTarget(a, obstacles);
          }

          // Expressive gait bounce & leg cycle
          const strideRate = a.state === 'run' ? 16 : 9;
          a.gaitPhase += dt * strideRate;
          if (a.species === 'bunny' || a.species === 'bird') {
            hopY = Math.abs(Math.sin(a.gaitPhase * 0.7)) * (a.state === 'run' ? 0.3 : 0.16);
          } else {
            hopY = Math.abs(Math.sin(a.gaitPhase)) * (a.state === 'run' ? 0.09 : 0.035);
          }

          // Little dust puffs when sprinting!
          if (a.state === 'run') {
            a.dustTimer -= dt;
            if (a.dustTimer <= 0) {
              a.dustTimer = 0.22;
              spawn('dust', new THREE.Vector3(a.pos.x, a.baseY + 0.06, a.pos.y), 1);
            }
          }
        }
      } else if (a.state === 'jump') {
        a.jumpTime += dt;
        const u = Math.min(1, a.jumpTime / a.jumpDuration);
        hopY = 4 * u * (1 - u) * a.jumpHeight;
        // Slight forward playful hop
        const nx = a.pos.x + Math.sin(a.heading) * 0.85 * dt;
        const nz = a.pos.y + Math.cos(a.heading) * 0.85 * dt;
        if (isPointClear(nx, nz, a.zone, a.radius, obstacles)) a.pos.set(nx, nz);
        if (u >= 1) {
          a.squashVel -= 4.2; // soft squishy landing!
          spawn('dust', new THREE.Vector3(a.pos.x, a.baseY + 0.05, a.pos.y), 3);
          transition(a, obstacles);
        }
      } else if (a.state === 'rest') {
        a.sleepParticleTimer -= dt;
        if (a.sleepParticleTimer <= 0) {
          a.sleepParticleTimer = 1.65 + Math.random() * 0.9;
          spawn('sleep', new THREE.Vector3(a.pos.x, a.baseY + 0.45, a.pos.y), 1);
        }
        if (a.stateTimer <= 0) transition(a, obstacles);
      } else {
        // idle
        a.head.rotation.y = Math.sin(elapsed * 1.4 + i * 1.7) * 0.28;
        a.head.rotation.z = Math.sin(elapsed * 0.9 + i) * 0.08;
        a.head.rotation.x = 0;
        if (a.stateTimer <= 0) transition(a, obstacles);
      }

      // Blinking / happy squint eyes
      a.blinkTimer -= dt;
      if (a.blinkTimer <= 0) {
        a.isBlinking = !a.isBlinking;
        a.blinkTimer = a.isBlinking ? 0.14 : 2.2 + Math.random() * 3.4;
      }
      const closeEyes = a.isBlinking || a.state === 'rest' || a.state === 'petted';
      for (const eo of a.eyesOpen) eo.visible = !closeEyes;
      for (const ec of a.eyesClosed) ec.visible = closeEyes;

      // Ground height
      a.baseY = a.zone === 'indoor' ? FLOOR_Y : getTerrainHeight(a.pos.x, a.pos.y);

      // Resting tuck / loaf pose
      const restDrop = a.state === 'rest' ? -0.11 : 0;
      const targetBodyY = restDrop + hopY;
      a.body.position.y += (targetBodyY - a.body.position.y) * Math.min(1, dt * 14);
      const breathe = 1 + Math.sin(elapsed * (a.state === 'rest' ? 2.4 : 4.0) + i) * 0.03;
      const sy = Math.max(0.72, Math.min(1.32, (a.state === 'rest' ? 0.84 : 1) * breathe + a.squash));
      const sxz = 1 / Math.sqrt(sy);
      a.body.scale.set(sxz, sy, sxz);

      // Reset idle head pose gently during non-petted motion
      if (a.state !== 'petted' && a.state !== 'idle') {
        a.head.rotation.z *= 0.88;
        a.head.rotation.y *= 0.88;
        a.head.rotation.x = a.state === 'rest' ? 0.34 : a.state === 'jump' ? -0.22 : 0;
      }

      // Tail wag & ear twitch
      if (a.state !== 'petted') {
        const wagFreq = a.state === 'run' ? 14 : a.state === 'rest' ? 1.8 : 4.2;
        const wagAmp = a.state === 'run' ? 0.45 : a.state === 'rest' ? 0.12 : 0.25;
        a.tail.rotation.y = Math.sin(elapsed * wagFreq + i) * wagAmp;
      }
      if (a.ears.length === 2 && !a.id.includes('yuki')) {
        const twitch = Math.sin(elapsed * 5.2 + i * 2.3) > 0.92 ? 0.16 : 0;
        a.ears[0].rotation.x = -0.1 + twitch;
      }

      // Articulated legs / wings
      if (a.wings && a.wings.length === 2) {
        const flap =
          a.state === 'jump' || a.state === 'petted' || (a.state === 'run' && hopY > 0.08)
            ? Math.sin(elapsed * 32) * 0.95
            : Math.sin(elapsed * 3 + i) * 0.08;
        a.wings[0].rotation.z = flap;
        a.wings[1].rotation.z = -flap;
      } else if (a.legs.length === 4 && a.species !== 'bunny') {
        const swing = moveSpeed > 0.05 ? Math.sin(a.gaitPhase) * (a.state === 'run' ? 0.65 : 0.38) : 0;
        a.legs[0].rotation.x = swing;
        a.legs[1].rotation.x = -swing;
        a.legs[2].rotation.x = -swing;
        a.legs[3].rotation.x = swing;
      }

      a.root.position.set(a.pos.x, a.baseY, a.pos.y);
      a.root.rotation.y = a.heading;
    }
  };

  return { animalGroup, animals, petAnimal, update };
}
