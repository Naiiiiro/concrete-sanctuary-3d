import * as THREE from 'three';
import type { SharedMaterials } from './materials';
import type { ProceduralTextures } from './textures';
import type { Interactable, Obstacle2D, PettablePlant } from './types';
import { FLOOR_Y, DECK_Y } from './buildHouse';

export interface InteriorBuildResult {
  interiorGroup: THREE.Group;
  interactables: Interactable[];
  plants: PettablePlant[];
  obstacles: Obstacle2D[];
  stoveLight: THREE.PointLight;
  fridgeLight: THREE.PointLight;
  ovenLight: THREE.PointLight;
  floorLampLight: THREE.PointLight;
  petBedPos: THREE.Vector2;
  ovenSteamOrigin: THREE.Vector3;
  espressoSteamOrigin: THREE.Vector3;
  isOvenOpen: () => boolean;
  isEspressoOn: () => boolean;
  update: (dt: number, elapsed: number, nightFactor: number) => void;
}

export function buildInterior(
  mats: SharedMaterials,
  tex: ProceduralTextures,
  roofGroup: THREE.Group
): InteriorBuildResult {
  const g = new THREE.Group();
  g.name = 'HouseInterior';

  const interactables: Interactable[] = [];
  const plants: PettablePlant[] = [];
  const obstacles: Obstacle2D[] = [];

  const Y = FLOOR_Y;

  const sh = <T extends THREE.Object3D>(obj: T, cast = true, receive = true): T => {
    obj.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.castShadow = cast;
        c.receiveShadow = receive;
      }
    });
    return obj;
  };

  const makeBox = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    cast = true,
    receive = true
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.castShadow = cast;
    m.receiveShadow = receive;
    return m;
  };

  // Helper to create a crisp recessed cabinet cavity (5 thin walls)
  const makeCavity = (
    w: number,
    h: number,
    d: number,
    t: number,
    outerMat: THREE.Material,
    innerMat: THREE.Material
  ) => {
    const c = new THREE.Group();
    const back = makeBox(w, h, t, innerMat);
    back.position.z = -d / 2 + t / 2;
    const left = makeBox(t, h, d, outerMat);
    left.position.x = -w / 2 + t / 2;
    const right = makeBox(t, h, d, outerMat);
    right.position.x = w / 2 - t / 2;
    const top = makeBox(w - t * 2, t, d, outerMat);
    top.position.y = h / 2 - t / 2;
    const bot = makeBox(w - t * 2, t, d, outerMat);
    bot.position.y = -h / 2 + t / 2;
    c.add(back, left, right, top, bot);
    return c;
  };

  const registerPlant = (
    id: string,
    label: string,
    pivot: THREE.Object3D,
    hitMeshes: THREE.Object3D[],
    worldOrigin: THREE.Vector3,
    swayScale = 0.34,
    windFactor = 0.015
  ) => {
    plants.push({
      id,
      label,
      kind: 'normal',
      pivot,
      hitMeshes,
      baseRotX: pivot.rotation.x,
      baseRotZ: pivot.rotation.z,
      baseScaleY: pivot.scale.y,
      swayX: 0,
      swayZ: 0,
      velX: 0,
      velZ: 0,
      stiffness: 110,
      damping: 8.5,
      swayScale,
      squash: 0,
      squashVel: 0,
      energy: 0,
      foldAmount: 0,
      foldTarget: 0,
      foldHold: 0,
      phase: Math.random() * Math.PI * 2,
      windFactor,
      lastPetTime: -10,
      effectOrigin: worldOrigin.clone(),
    });
  };

  // Dark recess & appliance interior materials
  const matCabinetIn = new THREE.MeshStandardMaterial({ color: '#5c3f2a', roughness: 0.78 });
  const matFridgeIn = new THREE.MeshStandardMaterial({
    color: '#e8f4f8',
    emissive: '#a8d8f0',
    emissiveIntensity: 0.05,
    roughness: 0.4,
  });
  const matOvenIn = new THREE.MeshStandardMaterial({
    color: '#3a3430',
    emissive: '#ff8a2b',
    emissiveIntensity: 0.02,
    roughness: 0.55,
  });
  const matMicroIn = new THREE.MeshStandardMaterial({
    color: '#d8dad6',
    emissive: '#ffbe6b',
    emissiveIntensity: 0.02,
    roughness: 0.4,
  });
  const matGlassTinted = new THREE.MeshStandardMaterial({
    color: '#1e242b',
    transparent: true,
    opacity: 0.52,
    roughness: 0.08,
    metalness: 0.3,
  });
  const matMilk = new THREE.MeshStandardMaterial({ color: '#f7f9fc', roughness: 0.4 });
  const matMilkBlue = new THREE.MeshStandardMaterial({ color: '#5b8fd6', roughness: 0.4 });
  const matOrange = new THREE.MeshStandardMaterial({ color: '#f08a24', roughness: 0.55 });
  const matMatcha = new THREE.MeshStandardMaterial({ color: '#78a856', roughness: 0.35 });
  const matPastry = new THREE.MeshStandardMaterial({ color: '#d99343', roughness: 0.65 });
  const matBerry = new THREE.MeshStandardMaterial({ color: '#c94558', roughness: 0.5 });
  const matFrost = new THREE.MeshStandardMaterial({ color: '#cfe8f5', roughness: 0.3 });
  const matVinyl = new THREE.MeshStandardMaterial({ color: '#18191d', roughness: 0.25, metalness: 0.35 });

  // =========================================================================
  // 1. BRUSHED STAINLESS STEEL FRIDGE (x = -3.32, z = -3.20)
  // =========================================================================
  const fridge = new THREE.Group();
  fridge.position.set(-3.32, Y, -3.2);
  g.add(fridge);

  // Upper fridge cavity (y: 0.68..2.06)
  const fUp = makeCavity(0.88, 1.36, 0.72, 0.05, mats.brushedSteel, matFridgeIn);
  fUp.position.y = 1.37;
  fridge.add(fUp);
  // Glass shelves & adorable stocked groceries
  for (const sy of [1.05, 1.42, 1.76]) {
    const shelf = makeBox(0.76, 0.02, 0.56, mats.glassClear, false, false);
    shelf.position.set(0, sy, 0);
    fridge.add(shelf);
  }
  const milk = makeBox(0.14, 0.28, 0.14, matMilk);
  milk.position.set(-0.2, 1.2, 0.04);
  const milkBand = makeBox(0.146, 0.09, 0.146, matMilkBlue);
  milkBand.position.set(-0.2, 1.22, 0.04);
  const matcha = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.24, 10), matMatcha));
  matcha.position.set(0.02, 1.18, 0.02);
  const bowl = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.07, 12), mats.ceramicCream));
  bowl.position.set(0.22, 1.47, 0.05);
  const org1 = sh(new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), matOrange));
  org1.position.set(0.19, 1.52, 0.05);
  const org2 = org1.clone();
  org2.position.set(0.26, 1.52, 0.03);
  const jam = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 10), matBerry));
  jam.position.set(-0.16, 1.83, 0.04);
  const jamLid = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.025, 10), mats.brass));
  jamLid.position.set(-0.16, 1.9, 0.04);
  const pieBox = makeBox(0.26, 0.12, 0.22, mats.ceramicSage);
  pieBox.position.set(-0.1, 1.49, 0.0);
  const cheese = makeBox(0.2, 0.08, 0.14, mats.fabricOchre);
  cheese.position.set(0.16, 1.81, 0.04);
  fridge.add(milk, milkBand, matcha, bowl, org1, org2, jam, jamLid, pieBox, cheese);

  // Upper fridge hinged door (hinged on left x = -0.44, z = +0.36)
  const fDoorPivot = new THREE.Group();
  fDoorPivot.position.set(-0.44, 1.37, 0.36);
  fridge.add(fDoorPivot);
  const fDoor = makeBox(0.88, 1.34, 0.07, mats.brushedSteel);
  fDoor.position.set(0.44, 0, 0.035);
  const fHandle = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.56, 10), mats.chrome));
  fHandle.position.set(0.79, -0.08, 0.1);
  // Subtle dark logo strip
  const fBadge = makeBox(0.14, 0.025, 0.01, mats.darkSteel);
  fBadge.position.set(0.44, 0.48, 0.072);
  fDoorPivot.add(fDoor, fHandle, fBadge);

  const fridgeLight = new THREE.PointLight('#d2efff', 0, 2.2, 2);
  fridgeLight.position.set(-3.32, Y + 1.55, -3.05);
  g.add(fridgeLight);

  interactables.push({
    id: 'fridge-door',
    label: '不鏽鋼冰箱（冷藏）',
    isOpen: false,
    progress: 0,
    velocity: 0,
    stiffness: 115,
    damping: 15,
    sound: 'metalDoor',
    hitMeshes: [fDoor, fHandle, fBadge],
    apply: (p) => {
      fDoorPivot.rotation.y = -p * Math.PI * 0.49;
      matFridgeIn.emissiveIntensity = 0.04 + p * 0.65;
      fridgeLight.intensity = p * 1.6;
    },
  });

  // Lower freezer casing & slide-out drawer (y: 0.04..0.68)
  const fLow = makeCavity(0.88, 0.66, 0.72, 0.05, mats.brushedSteel, matFridgeIn);
  fLow.position.y = 0.35;
  fridge.add(fLow);

  const freezerDrawer = new THREE.Group();
  freezerDrawer.position.set(0, 0.35, 0.36);
  fridge.add(freezerDrawer);
  const fzFront = makeBox(0.88, 0.63, 0.07, mats.brushedSteel);
  fzFront.position.z = 0.035;
  const fzHandle = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 10), mats.chrome));
  fzHandle.rotation.z = Math.PI / 2;
  fzHandle.position.set(0, 0.2, 0.1);
  const fzBin = makeBox(0.74, 0.34, 0.56, matFrost);
  fzBin.position.set(0, -0.06, -0.28);
  const icePack = makeBox(0.24, 0.12, 0.18, matMilk);
  icePack.position.set(-0.14, 0.14, -0.24);
  const berrySorbet = makeBox(0.22, 0.14, 0.22, matBerry);
  berrySorbet.position.set(0.16, 0.15, -0.26);
  freezerDrawer.add(fzFront, fzHandle, fzBin, icePack, berrySorbet);

  interactables.push({
    id: 'fridge-freezer',
    label: '冰箱冷凍抽屜',
    openAction: '拉開',
    closeAction: '推回',
    isOpen: false,
    progress: 0,
    velocity: 0,
    stiffness: 130,
    damping: 17,
    sound: 'metalDrawer',
    hitMeshes: [fzFront, fzHandle, fzBin],
    apply: (p) => {
      freezerDrawer.position.z = 0.36 + p * 0.48;
    },
  });

  // =========================================================================
  // 2. KITCHEN CABINET RUN, OVEN, DRAWERS, SINK, MICROWAVE (x: -2.75..+0.70, z: -3.22)
  // =========================================================================
  const kitchen = new THREE.Group();
  kitchen.position.set(0, Y, -3.22);
  g.add(kitchen);

  // Brushed stainless steel continuous countertop (top at y = 0.92 above floor)
  const counterTop = makeBox(3.48, 0.05, 0.74, mats.brushedSteel);
  counterTop.position.set(-1.02, 0.895, 0.01);
  kitchen.add(counterTop);

  // Brushed stainless steel kitchen backsplash behind counter
  const backsplash = makeBox(3.48, 0.66, 0.03, mats.brushedSteel, false, true);
  backsplash.position.set(-1.02, 1.25, -0.36);
  kitchen.add(backsplash);

  // Slim hanging dark-steel utensil rail & tiny copper/chrome utensils
  const rail = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.5, 8), mats.darkSteel));
  rail.rotation.z = Math.PI / 2;
  rail.position.set(-1.55, 1.42, -0.32);
  kitchen.add(rail);
  for (let i = 0; i < 4; i++) {
    const ux = -2.0 + i * 0.28;
    const stem = makeBox(0.015, 0.2, 0.01, i % 2 === 0 ? mats.copper : mats.chrome);
    stem.position.set(ux, 1.3, -0.32);
    const head = sh(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.038, 0.012, 10),
        i % 2 === 0 ? mats.copper : mats.chrome
      )
    );
    head.rotation.x = Math.PI / 2;
    head.position.set(ux, 1.18, -0.32);
    kitchen.add(stem, head);
  }

  // Leftmost narrow spice filler & lower plinth base
  const kToeKick = makeBox(3.42, 0.08, 0.62, mats.darkSteel);
  kToeKick.position.set(-1.02, 0.04, -0.02);
  kitchen.add(kToeKick);

  // Left walnut drawer column (x = -2.38, w = 0.72)
  const kLeftBox = makeCavity(0.72, 0.8, 0.68, 0.04, mats.walnutWood, matCabinetIn);
  kLeftBox.position.set(-2.38, 0.47, 0);
  kitchen.add(kLeftBox);

  // Interactive Upper Kitchen Drawer (cutlery & cutting board)
  const kDrawer = new THREE.Group();
  kDrawer.position.set(-2.38, 0.72, 0.34);
  kitchen.add(kDrawer);
  const kdFront = makeBox(0.68, 0.24, 0.035, mats.oakWood);
  kdFront.position.z = 0.018;
  const kdPull = makeBox(0.24, 0.02, 0.035, mats.brass);
  kdPull.position.set(0, 0.02, 0.05);
  const kdTray = makeBox(0.6, 0.14, 0.52, mats.walnutWood);
  kdTray.position.set(0, -0.02, -0.26);
  const cutBoard = makeBox(0.26, 0.03, 0.32, mats.oakWood);
  cutBoard.position.set(-0.12, 0.07, -0.26);
  const knife = makeBox(0.03, 0.015, 0.28, mats.chrome);
  knife.position.set(0.12, 0.065, -0.26);
  const spoon = makeBox(0.035, 0.015, 0.24, mats.brass);
  spoon.position.set(0.19, 0.065, -0.26);
  kDrawer.add(kdFront, kdPull, kdTray, cutBoard, knife, spoon);

  interactables.push({
    id: 'kitchen-drawer',
    label: '廚房餐具抽屜',
    openAction: '拉開',
    closeAction: '推回',
    isOpen: false,
    progress: 0,
    velocity: 0,
    stiffness: 140,
    damping: 17,
    sound: 'woodDrawer',
    hitMeshes: [kdFront, kdPull, kdTray],
    apply: (p) => {
      kDrawer.position.z = 0.34 + p * 0.44;
    },
  });

  // Lower fixed/decorative pot cupboard beneath cutlery drawer (actually make it openable too!)
  const kPotPivot = new THREE.Group();
  kPotPivot.position.set(-2.72, 0.33, 0.34);
  kitchen.add(kPotPivot);
  const kpDoor = makeBox(0.68, 0.48, 0.035, mats.walnutWood);
  kpDoor.position.set(0.34, 0, 0.018);
  const kpPull = makeBox(0.025, 0.16, 0.035, mats.brass);
  kpPull.position.set(0.6, 0.08, 0.05);
  kPotPivot.add(kpDoor, kpPull);
  // Copper stockpot tucked inside
  const copperPot = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.16, 0.22, 14), mats.copper));
  copperPot.position.set(-2.38, 0.24, 0.0);
  const copperLid = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 14), mats.copper));
  copperLid.position.set(-2.38, 0.36, 0.0);
  kitchen.add(copperPot, copperLid);

  interactables.push({
    id: 'kitchen-pot-cab',
    label: '鍋具下櫃',
    isOpen: false,
    progress: 0,
    velocity: 0,
    stiffness: 120,
    damping: 15,
    sound: 'woodDoor',
    hitMeshes: [kpDoor, kpPull],
    apply: (p) => {
      kPotPivot.rotation.y = -p * Math.PI * 0.56;
    },
  });

  // Built-in Metal Oven (x = -1.56, w = 0.86)
  const ovenCav = makeCavity(0.86, 0.8, 0.68, 0.045, mats.darkSteel, matOvenIn);
  ovenCav.position.set(-1.56, 0.47, 0);
  kitchen.add(ovenCav);

  // Baking tray with golden rising pie/buns inside oven
  const bakeTray = makeBox(0.68, 0.025, 0.48, mats.darkSteel);
  bakeTray.position.set(-1.56, 0.36, 0.02);
  const pieCrust = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.08, 16), matPastry));
  pieCrust.position.set(-1.66, 0.41, 0.02);
  const bun1 = sh(new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), matPastry));
  bun1.scale.set(1.3, 0.72, 0.9);
  bun1.position.set(-1.4, 0.41, -0.04);
  const bun2 = bun1.clone();
  bun2.position.set(-1.38, 0.41, 0.1);
  kitchen.add(bakeTray, pieCrust, bun1, bun2);

  // Tilting oven glass-and-steel door (hinged along bottom edge y = 0.10)
  const ovenPivot = new THREE.Group();
  ovenPivot.position.set(-1.56, 0.11, 0.34);
  kitchen.add(ovenPivot);
  const ovFrameT = makeBox(0.84, 0.09, 0.04, mats.brushedSteel);
  ovFrameT.position.set(0, 0.66, 0.02);
  const ovFrameB = makeBox(0.84, 0.09, 0.04, mats.brushedSteel);
  ovFrameB.position.set(0, 0.04, 0.02);
  const ovFrameL = makeBox(0.09, 0.56, 0.04, mats.brushedSteel);
  ovFrameL.position.set(-0.375, 0.35, 0.02);
  const ovFrameR = ovFrameL.clone();
  ovFrameR.position.x = 0.375;
  const ovGlass = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.54, 0.02), matGlassTinted);
  ovGlass.position.set(0, 0.35, 0.02);
  const ovHandle = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.56, 10), mats.chrome));
  ovHandle.rotation.z = Math.PI / 2;
  ovHandle.position.set(0, 0.66, 0.08);
  ovenPivot.add(ovFrameT, ovFrameB, ovFrameL, ovFrameR, ovGlass, ovHandle);

  // Oven control strip & induction stove + copper kettle above
  const cooktop = makeBox(0.76, 0.02, 0.54, mats.castIron);
  cooktop.position.set(-1.56, 0.93, 0);
  kitchen.add(cooktop);
  const kettleBody = sh(new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), mats.copper));
  kettleBody.scale.set(1, 0.82, 1);
  kettleBody.position.set(-1.68, 1.02, -0.05);
  const kettleHandle = sh(new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 8, 16, Math.PI), mats.darkSteel));
  kettleHandle.position.set(-1.68, 1.09, -0.05);
  const kettleSpout = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.026, 0.14, 8), mats.copper));
  kettleSpout.rotation.z = -0.75;
  kettleSpout.position.set(-1.55, 1.04, -0.05);
  kitchen.add(kettleBody, kettleHandle, kettleSpout);

  const ovenLight = new THREE.PointLight('#ff9436', 0, 2.0, 2);
  ovenLight.position.set(-1.56, Y + 0.5, -2.95);
  g.add(ovenLight);

  let ovenOpen = false;
  interactables.push({
    id: 'oven-door',
    label: '嵌入式金屬烤箱',
    isOpen: false,
    progress: 0,
    velocity: 0,
    stiffness: 105,
    damping: 14,
    sound: 'metalDoor',
    hitMeshes: [ovFrameT, ovFrameB, ovFrameL, ovFrameR, ovGlass, ovHandle],
    apply: (p) => {
      ovenPivot.rotation.x = p * Math.PI * 0.47;
      matOvenIn.emissiveIntensity = 0.04 + p * 0.95;
      ovenLight.intensity = p * 2.0;
      ovenOpen = p > 0.35;
    },
  });

  // Under-sink cupboard (x = -0.62, w = 0.96) + sink basin & chrome arched faucet
  const sinkCav = makeCavity(0.96, 0.8, 0.68, 0.04, mats.walnutWood, matCabinetIn);
  sinkCav.position.set(-0.62, 0.47, 0);
  kitchen.add(sinkCav);
  // Folded cream towels & tiny brass watering can inside
  const towel1 = makeBox(0.32, 0.08, 0.28, mats.fabricCream);
  towel1.position.set(-0.82, 0.17, 0.04);
  const towel2 = makeBox(0.3, 0.08, 0.26, mats.fabricSage);
  towel2.position.set(-0.82, 0.25, 0.04);
  const wCan = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.24, 12), mats.brass));
  wCan.position.set(-0.42, 0.25, 0.04);
  const wSpout = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 0.24, 8), mats.brass));
  wSpout.rotation.z = -0.8;
  wSpout.position.set(-0.28, 0.3, 0.04);
  kitchen.add(towel1, towel2, wCan, wSpout);

  const sinkDoorPivot = new THREE.Group();
  sinkDoorPivot.position.set(-0.14, 0.47, 0.34); // hinged right
  kitchen.add(sinkDoorPivot);
  const skDoor = makeBox(0.92, 0.76, 0.035, mats.walnutWood);
  skDoor.position.set(-0.46, 0, 0.018);
  const skPull = makeBox(0.025, 0.2, 0.035, mats.brass);
  skPull.position.set(-0.82, 0.14, 0.05);
  sinkDoorPivot.add(skDoor, skPull);

  interactables.push({
    id: 'sink-cupboard',
    label: '流理台下櫃',
    isOpen: false,
    progress: 0,
    velocity: 0,
    stiffness: 110,
    damping: 15,
    sound: 'woodDoor',
    hitMeshes: [skDoor, skPull],
    apply: (p) => {
      sinkDoorPivot.rotation.y = p * Math.PI * 0.56;
    },
  });

  // Recessed dark stainless sink basin & chrome gooseneck faucet
  const sinkBasin = makeBox(0.62, 0.04, 0.44, mats.darkSteel);
  sinkBasin.position.set(-0.62, 0.915, 0.02);
  const faucetStem = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.28, 10), mats.chrome));
  faucetStem.position.set(-0.62, 1.06, -0.24);
  const faucetArc = sh(new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 8, 14, Math.PI), mats.chrome));
  faucetArc.rotation.y = Math.PI / 2;
  faucetArc.position.set(-0.62, 1.2, -0.15);
  kitchen.add(sinkBasin, faucetStem, faucetArc);

  // Right countertop base cabinet (x = +0.28, w = 0.80) + Interactive Microwave on top
  const kRightBox = makeBox(0.8, 0.8, 0.68, mats.walnutWood);
  kRightBox.position.set(0.28, 0.47, 0);
  kitchen.add(kRightBox);
  const krFront = makeBox(0.74, 0.74, 0.02, mats.oakWood);
  krFront.position.set(0.28, 0.47, 0.35);
  kitchen.add(krFront);

  // Countertop Retro-Chrome Microwave (x = +0.30, y = 0.92..1.30)
  const micro = new THREE.Group();
  micro.position.set(0.3, 1.11, 0.0);
  kitchen.add(micro);
  const microCav = makeCavity(0.58, 0.36, 0.42, 0.03, mats.brushedSteel, matMicroIn);
  micro.add(microCav);
  const microMug = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.11, 10), mats.ceramicCream));
  microMug.position.set(-0.04, -0.1, 0.02);
  micro.add(microMug);
  // Microwave swing door
  const mDoorPivot = new THREE.Group();
  mDoorPivot.position.set(-0.29, 0, 0.21);
  micro.add(mDoorPivot);
  const mdFrame = makeBox(0.46, 0.34, 0.028, mats.chrome);
  mdFrame.position.set(0.23, 0, 0.014);
  const mdGlass = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.032), matGlassTinted);
  mdGlass.position.set(0.21, 0, 0.014);
  const mdHandle = makeBox(0.02, 0.16, 0.03, mats.darkSteel);
  mdHandle.position.set(0.41, 0, 0.04);
  mDoorPivot.add(mdFrame, mdGlass, mdHandle);
  // Control dial strip on right side
  const mdDial = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.03, 10), mats.brass));
  mdDial.rotation.x = Math.PI / 2;
  mdDial.position.set(0.23, 0.05, 0.22);
  micro.add(mdDial);

  interactables.push({
    id: 'microwave',
    label: '金屬微波爐',
    isOpen: false,
    progress: 0,
    velocity: 0,
    stiffness: 145,
    damping: 16,
    sound: 'metalDoor',
    hitMeshes: [mdFrame, mdGlass, mdHandle],
    apply: (p) => {
      mDoorPivot.rotation.y = -p * Math.PI * 0.62;
      matMicroIn.emissiveIntensity = 0.03 + p * 0.8;
    },
  });

  // Upper Hanging Kitchen Cabinets (Left & Right, y = 1.98..2.66)
  const upCavL = makeCavity(0.84, 0.68, 0.42, 0.035, mats.oakWood, matCabinetIn);
  upCavL.position.set(-2.22, 2.32, -0.15);
  kitchen.add(upCavL);
  // Mugs & stacked bowls inside left upper cabinet
  for (let i = 0; i < 3; i++) {
    const mug = sh(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.042, 0.1, 10),
        i === 1 ? mats.terracotta : mats.ceramicCream
      )
    );
    mug.position.set(-2.42 + i * 0.18, 2.06, -0.12);
    kitchen.add(mug);
  }
  const upDoorLPivot = new THREE.Group();
  upDoorLPivot.position.set(-2.64, 2.32, 0.06);
  kitchen.add(upDoorLPivot);
  const udL = makeBox(0.82, 0.66, 0.032, mats.oakWood);
  udL.position.set(0.41, 0, 0.016);
  const udLPull = makeBox(0.022, 0.16, 0.03, mats.brass);
  udLPull.position.set(0.73, -0.16, 0.045);
  upDoorLPivot.add(udL, udLPull);

  interactables.push({
    id: 'upper-cab-left',
    label: '廚房上層吊櫃（左）',
    isOpen: false,
    progress: 0,
    velocity: 0,
    stiffness: 120,
    damping: 15,
    sound: 'woodDoor',
    hitMeshes: [udL, udLPull],
    apply: (p) => {
      upDoorLPivot.rotation.y = -p * Math.PI * 0.58;
    },
  });

  const upCavR = makeCavity(0.84, 0.68, 0.42, 0.035, mats.oakWood, matCabinetIn);
  upCavR.position.set(-1.34, 2.32, -0.15);
  kitchen.add(upCavR);
  // Copper teapot & spice jars inside right upper cabinet
  const tpot = sh(new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), mats.copper));
  tpot.scale.set(1.1, 0.85, 1.1);
  tpot.position.set(-1.46, 2.1, -0.12);
  const jar1 = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 10), mats.ceramicSage));
  jar1.position.set(-1.18, 2.09, -0.12);
  const jar2 = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 10), mats.fabricOchre));
  jar2.position.set(-1.06, 2.08, -0.14);
  kitchen.add(tpot, jar1, jar2);

  const upDoorRPivot = new THREE.Group();
  upDoorRPivot.position.set(-0.92, 2.32, 0.06);
  kitchen.add(upDoorRPivot);
  const udR = makeBox(0.82, 0.66, 0.032, mats.oakWood);
  udR.position.set(-0.41, 0, 0.016);
  const udRPull = makeBox(0.022, 0.16, 0.03, mats.brass);
  udRPull.position.set(-0.73, -0.16, 0.045);
  upDoorRPivot.add(udR, udRPull);

  interactables.push({
    id: 'upper-cab-right',
    label: '廚房上層吊櫃（右）',
    isOpen: false,
    progress: 0,
    velocity: 0,
    stiffness: 120,
    damping: 15,
    sound: 'woodDoor',
    hitMeshes: [udR, udRPull],
    apply: (p) => {
      upDoorRPivot.rotation.y = p * Math.PI * 0.58;
    },
  });

  // Floating Oak & Dark-Steel Open Shelf to the right of upper cabinets (x: -0.75..+0.68)
  const fShelf = makeBox(1.42, 0.045, 0.32, mats.oakWood);
  fShelf.position.set(-0.04, 2.06, -0.2);
  kitchen.add(fShelf);
  for (const bx of [-0.55, 0.45]) {
    const br = makeBox(0.03, 0.22, 0.28, mats.darkSteel);
    br.position.set(bx, 1.94, -0.22);
    kitchen.add(br);
  }
  // Stacked ceramic plates & tiny potted trailing plant on shelf
  for (let i = 0; i < 3; i++) {
    const plate = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.025, 14), mats.ceramicCream));
    plate.position.set(-0.42, 2.1 + i * 0.03, -0.18);
    kitchen.add(plate);
  }
  const vase = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.24, 12), mats.terracotta));
  vase.position.set(0.02, 2.2, -0.18);
  kitchen.add(vase);

  // =========================================================================
  // 3. KITCHEN ISLAND + BAR STOOLS + CLICKABLE ESPRESSO MACHINE (x = -1.35, z = -1.45)
  // =========================================================================
  const island = new THREE.Group();
  island.position.set(-1.35, Y, -1.45);
  g.add(island);

  const islBase = makeBox(1.88, 0.84, 0.68, mats.walnutWood);
  islBase.position.y = 0.42;
  const islTop = makeBox(1.98, 0.055, 0.78, mats.brushedSteel);
  islTop.position.y = 0.865;
  // Crisp brass horizontal accent trim
  const islTrim = makeBox(1.9, 0.025, 0.7, mats.brass);
  islTrim.position.y = 0.82;
  island.add(islBase, islTop, islTrim);

  // Ceramic fruit bowl on island
  const fBowl = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.09, 0.09, 16), mats.ceramicSage));
  fBowl.position.set(0.45, 0.94, 0.04);
  island.add(fBowl);
  for (const [ox, oz, c] of [
    [0.4, 0.02, matOrange],
    [0.5, 0.06, matOrange],
    [0.44, 0.09, matMatcha],
    [0.47, -0.02, matBerry],
  ] as const) {
    const fr = sh(new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), c));
    fr.position.set(ox, 0.99, oz);
    island.add(fr);
  }

  // Clickable Chrome & Copper Espresso Machine (toggles brewing indicator + steam!)
  const esp = new THREE.Group();
  esp.position.set(-0.48, 0.89, -0.04);
  island.add(esp);
  const espBody = makeBox(0.32, 0.36, 0.28, mats.chrome);
  espBody.position.y = 0.18;
  const espTop = makeBox(0.33, 0.04, 0.29, mats.copper);
  espTop.position.y = 0.37;
  const espLedMat = new THREE.MeshStandardMaterial({
    color: '#ff9642',
    emissive: '#ff7b24',
    emissiveIntensity: 0.15,
  });
  const espLed = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), espLedMat);
  espLed.position.set(0.08, 0.26, 0.15);
  const espLever = makeBox(0.025, 0.11, 0.025, mats.walnutWood);
  espLever.position.set(-0.08, 0.24, 0.16);
  const espCup = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.036, 0.08, 10), mats.ceramicCream));
  espCup.position.set(0, 0.05, 0.17);
  esp.add(espBody, espTop, espLed, espLever, espCup);

  let espressoOn = false;
  interactables.push({
    id: 'espresso-machine',
    label: '義式咖啡機',
    openAction: '沖煮咖啡',
    closeAction: '關閉',
    isOpen: false,
    progress: 0,
    velocity: 0,
    stiffness: 180,
    damping: 18,
    sound: 'switchClick',
    hitMeshes: [espBody, espTop, espLever, espCup],
    apply: (p) => {
      espLever.rotation.x = p * 0.95;
      espLedMat.emissiveIntensity = 0.12 + p * 2.2;
      espressoOn = p > 0.5;
    },
  });

  // Two sleek oak & dark-steel bar stools
  for (const sx of [-1.78, -0.92]) {
    const stool = new THREE.Group();
    stool.position.set(sx, Y, -0.86);
    const seat = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.18, 0.045, 16), mats.oakWood));
    seat.position.y = 0.62;
    stool.add(seat);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.63, 8), mats.darkSteel));
      leg.position.set(Math.cos(a) * 0.13, 0.31, Math.sin(a) * 0.13);
      leg.rotation.z = Math.cos(a) * 0.09;
      leg.rotation.x = -Math.sin(a) * 0.09;
      stool.add(leg);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.009, 6, 16), mats.brass);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.22;
    stool.add(ring);
    g.add(stool);
  }

  // =========================================================================
  // 4. TALL WOOD & STEEL DOUBLE-DOOR WARDROBE (x = +1.55, z = -3.22)
  // =========================================================================
  const ward = new THREE.Group();
  ward.position.set(1.55, Y, -3.22);
  g.add(ward);
  const wCav = makeCavity(1.24, 2.12, 0.64, 0.045, mats.darkSteel, matCabinetIn);
  wCav.position.y = 1.06;
  ward.add(wCav);
  // Brass hanging rod + tiny coats + bottom folded sweaters
  const rod = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.12, 8), mats.brass));
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, 1.72, 0);
  ward.add(rod);
  for (const [cx, cm] of [
    [-0.3, mats.fabricTerracotta],
    [-0.06, mats.fabricSage],
    [0.18, mats.fabricOchre],
  ] as const) {
    const coat = makeBox(0.18, 0.66, 0.36, cm);
    coat.position.set(cx, 1.35, 0);
    ward.add(coat);
  }
  const wShelf = makeBox(1.14, 0.035, 0.56, mats.oakWood);
  wShelf.position.y = 0.72;
  ward.add(wShelf);
  const sw1 = makeBox(0.38, 0.12, 0.32, mats.fabricCream);
  sw1.position.set(-0.26, 0.8, 0.04);
  const sw2 = makeBox(0.36, 0.12, 0.3, mats.fabricTerracotta);
  sw2.position.set(0.24, 0.8, 0.04);
  const storeBox = makeBox(0.46, 0.28, 0.38, mats.insulationCork);
  storeBox.position.set(0, 0.2, 0.04);
  ward.add(sw1, sw2, storeBox);

  // Left & Right slatted-wood doors framed in black steel
  const wdLPivot = new THREE.Group();
  wdLPivot.position.set(-0.6, 1.06, 0.32);
  ward.add(wdLPivot);
  const wdL = makeBox(0.58, 2.04, 0.036, mats.walnutSlat);
  wdL.position.set(0.29, 0, 0.018);
  const wdLPull = makeBox(0.022, 0.32, 0.032, mats.brass);
  wdLPull.position.set(0.52, -0.02, 0.048);
  wdLPivot.add(wdL, wdLPull);

  interactables.push({
    id: 'wardrobe-left',
    label: '木質衣櫃（左門）',
    isOpen: false,
    progress: 0,
    velocity: 0,
    stiffness: 105,
    damping: 15,
    sound: 'woodDoor',
    hitMeshes: [wdL, wdLPull],
    apply: (p) => {
      wdLPivot.rotation.y = -p * Math.PI * 0.58;
    },
  });

  const wdRPivot = new THREE.Group();
  wdRPivot.position.set(0.6, 1.06, 0.32);
  ward.add(wdRPivot);
  const wdR = makeBox(0.58, 2.04, 0.036, mats.walnutSlat);
  wdR.position.set(-0.29, 0, 0.018);
  const wdRPull = makeBox(0.022, 0.32, 0.032, mats.brass);
  wdRPull.position.set(-0.52, -0.02, 0.048);
  wdRPivot.add(wdR, wdRPull);

  interactables.push({
    id: 'wardrobe-right',
    label: '木質衣櫃（右門）',
    isOpen: false,
    progress: 0,
    velocity: 0,
    stiffness: 105,
    damping: 15,
    sound: 'woodDoor',
    hitMeshes: [wdR, wdRPull],
    apply: (p) => {
      wdRPivot.rotation.y = p * Math.PI * 0.58;
    },
  });

  // =========================================================================
  // 5. CAST-IRON WOOD-BURNING STOVE (x = +3.25, z = -2.85) — heart of the warm home!
  // =========================================================================
  const stove = new THREE.Group();
  stove.position.set(3.25, Y, -2.85);
  stove.rotation.y = -Math.PI * 0.22; // angled warmly toward the room
  g.add(stove);

  const hearthPad = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.045, 24), mats.concreteDark));
  hearthPad.position.y = 0.022;
  stove.add(hearthPad);

  const stoveBase = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.24, 18), mats.castIron));
  stoveBase.position.y = 0.16;
  const stoveSkirt = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 18), mats.castIron));
  stoveSkirt.position.y = 0.36;
  // Open-front cast-iron cylinder exposing the glowing firebox niche toward +Z
  const ironDouble = mats.castIron.clone();
  ironDouble.side = THREE.DoubleSide;
  const stoveBody = sh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.56, 20, 1, true, Math.PI * 0.22, Math.PI * 1.56),
      ironDouble
    )
  );
  stoveBody.position.y = 0.72;
  const fireboxBackMat = new THREE.MeshStandardMaterial({
    color: '#2b1b12',
    emissive: '#9c2d08',
    emissiveIntensity: 0.9,
    roughness: 0.85,
  });
  const fireboxBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.08), fireboxBackMat);
  fireboxBack.position.set(0, 0.72, 0.06);
  const stoveTop = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.16, 18), mats.castIron));
  stoveTop.position.y = 1.08;
  stove.add(stoveBase, stoveSkirt, stoveBody, fireboxBack, stoveTop);

  // Lower black stove flue pipe rising flush to ceiling collar (upper chimney sits in roofGroup)
  const flueLower = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 2.48, 14), mats.castIron));
  flueLower.position.y = 2.38;
  stove.add(flueLower);
  // Flue collar lives inside buildHouse roofGroup so it fades smoothly with the roof lift
  void roofGroup;

  // Glowing firebox & animated crackling flame tongues
  const emberMat = new THREE.MeshStandardMaterial({
    color: '#ff6a1a',
    emissive: '#ff4800',
    emissiveIntensity: 2.2,
    roughness: 0.7,
  });
  const emberBed = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.22), emberMat);
  emberBed.position.set(0, 0.56, 0.26);
  stove.add(emberBed);

  const flameMat1 = new THREE.MeshBasicMaterial({ color: '#ff9421' });
  const flameMat2 = new THREE.MeshBasicMaterial({ color: '#ffe169' });
  const flames: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const fm = new THREE.Mesh(
      new THREE.ConeGeometry(0.065 - i * 0.008, 0.24 - i * 0.02, 7),
      i % 2 === 0 ? flameMat1 : flameMat2
    );
    fm.position.set((i - 1.5) * 0.065, 0.7, 0.28 + (i % 2) * 0.02);
    stove.add(fm);
    flames.push(fm);
  }

  // Openable cast-iron glass stove door (true hollow 4-rail frame so flames shine clearly through!)
  const stDoorPivot = new THREE.Group();
  stDoorPivot.position.set(-0.22, 0.72, 0.36);
  stove.add(stDoorPivot);
  const stTop = makeBox(0.44, 0.06, 0.032, mats.castIron);
  stTop.position.set(0.22, 0.21, 0.016);
  const stBot = makeBox(0.44, 0.06, 0.032, mats.castIron);
  stBot.position.set(0.22, -0.21, 0.016);
  const stLeft = makeBox(0.06, 0.38, 0.032, mats.castIron);
  stLeft.position.set(0.03, 0, 0.016);
  const stRight = makeBox(0.06, 0.38, 0.032, mats.castIron);
  stRight.position.set(0.41, 0, 0.016);
  const stGlassMat = new THREE.MeshStandardMaterial({
    color: '#ffbe78',
    emissive: '#ff701a',
    emissiveIntensity: 0.28,
    transparent: true,
    opacity: 0.28,
    roughness: 0.12,
    depthWrite: false,
  });
  const stGlass = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.018), stGlassMat);
  stGlass.position.set(0.22, 0, 0.016);
  const stHandle = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.14, 8), mats.brass));
  stHandle.position.set(0.42, 0, 0.055);
  stDoorPivot.add(stTop, stBot, stLeft, stRight, stGlass, stHandle);

  let stoveDoorOpenAmount = 0;
  interactables.push({
    id: 'stove-door',
    label: '鑄鐵柴火暖爐',
    isOpen: false,
    progress: 0,
    velocity: 0,
    stiffness: 110,
    damping: 14,
    sound: 'stoveDoor',
    hitMeshes: [stTop, stBot, stLeft, stRight, stGlass, stHandle],
    apply: (p) => {
      stDoorPivot.rotation.y = -p * Math.PI * 0.62;
      stoveDoorOpenAmount = p;
    },
  });

  const stoveLight = new THREE.PointLight('#ff8f3a', 2.4, 7.5, 1.8);
  stoveLight.position.set(2.9, Y + 0.9, -2.45);
  g.add(stoveLight);

  // Stacked firewood cradle next to stove
  const logBasket = new THREE.Group();
  logBasket.position.set(3.56, Y, -2.02);
  const lbRing = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.32, 12, 1, true), mats.darkSteel));
  lbRing.position.y = 0.16;
  lbRing.material = mats.darkSteel.clone();
  lbRing.material.side = THREE.DoubleSide;
  logBasket.add(lbRing);
  for (let i = 0; i < 6; i++) {
    const a = (i / 5) * Math.PI * 2;
    const r = i === 5 ? 0 : 0.095;
    const log = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.38, 7), mats.bark));
    log.position.set(Math.cos(a) * r, 0.21, Math.sin(a) * r);
    log.rotation.z = (i - 2.5) * 0.04;
    logBasket.add(log);
  }
  g.add(logBasket);

  // Plush Round Pet Cushion Bed near the stove!
  const petBedPos = new THREE.Vector2(2.38, -2.08);
  const petBed = new THREE.Group();
  petBed.position.set(petBedPos.x, Y, petBedPos.y);
  const pbRim = sh(new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.11, 10, 22), mats.fabricOchre));
  pbRim.rotation.x = Math.PI / 2;
  pbRim.position.y = 0.09;
  const pbPad = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.38, 0.1, 18), mats.fabricCream));
  pbPad.position.y = 0.05;
  petBed.add(pbRim, pbPad);
  g.add(petBed);

  // =========================================================================
  // 6. LIVING ROOM: RUG, SOFA, COFFEE TABLE, ARMCHAIR, STORAGE CHEST, FLOOR LAMP
  // =========================================================================
  const rugMat = new THREE.MeshStandardMaterial({ map: tex.rugMap, roughness: 0.94 });
  const rug = makeBox(2.75, 0.018, 2.35, rugMat, false, true);
  rug.position.set(2.2, Y + 0.009, 0.05);
  g.add(rug);

  // Cozy Timber-Frame Mid-Century Sofa (x = 2.02, z = -0.95, facing +Z)
  const sofa = new THREE.Group();
  sofa.position.set(2.02, Y, -0.95);
  g.add(sofa);
  const sFrame = makeBox(1.94, 0.12, 0.8, mats.oakWood);
  sFrame.position.y = 0.22;
  sofa.add(sFrame);
  for (const lx of [-0.84, 0.84]) {
    for (const lz of [-0.3, 0.3]) {
      const leg = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.02, 0.2, 8), mats.oakWood));
      leg.position.set(lx, 0.1, lz);
      sofa.add(leg);
    }
    const arm = makeBox(0.11, 0.34, 0.78, mats.oakWood);
    arm.position.set(lx + (lx < 0 ? -0.08 : 0.08), 0.44, 0);
    sofa.add(arm);
  }
  const sBack = makeBox(1.92, 0.46, 0.1, mats.oakWood);
  sBack.position.set(0, 0.5, -0.35);
  sofa.add(sBack);
  // Plump seat & back cushions
  for (const cx of [-0.46, 0.46]) {
    const seatC = makeBox(0.88, 0.16, 0.68, mats.fabricCream);
    seatC.position.set(cx, 0.36, 0.03);
    const backC = makeBox(0.86, 0.36, 0.17, mats.fabricCream);
    backC.position.set(cx, 0.6, -0.22);
    backC.rotation.x = -0.14;
    sofa.add(seatC, backC);
  }
  // Accent throw pillows
  const p1 = makeBox(0.28, 0.26, 0.11, mats.fabricTerracotta);
  p1.position.set(-0.68, 0.56, -0.08);
  p1.rotation.set(-0.18, 0.38, 0.14);
  const p2 = makeBox(0.26, 0.24, 0.11, mats.fabricSage);
  p2.position.set(0.68, 0.55, -0.08);
  p2.rotation.set(-0.16, -0.34, -0.12);
  sofa.add(p1, p2);

  // Low Oak & Brass Coffee Table (x = 2.02, z = +0.08)
  const cTable = new THREE.Group();
  cTable.position.set(2.02, Y, 0.08);
  g.add(cTable);
  const ctTop = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.04, 24), mats.oakWood));
  ctTop.scale.set(1.22, 1, 0.78);
  ctTop.position.y = 0.36;
  cTable.add(ctTop);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.35, 8), mats.darkSteel));
    leg.position.set(Math.cos(a) * 0.42, 0.175, Math.sin(a) * 0.26);
    cTable.add(leg);
  }
  // Stacked art books & cozy mug on coffee table
  const bk1 = makeBox(0.28, 0.036, 0.2, mats.ceramicSage);
  bk1.position.set(-0.18, 0.4, 0.02);
  bk1.rotation.y = 0.18;
  const bk2 = makeBox(0.24, 0.03, 0.17, mats.fabricTerracotta);
  bk2.position.set(-0.17, 0.432, 0.01);
  bk2.rotation.y = 0.34;
  const ctMug = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.08, 10), mats.ceramicCream));
  ctMug.position.set(0.18, 0.42, -0.05);
  cTable.add(bk1, bk2, ctMug);

  // Curved Terracotta Reading Armchair (x = 3.22, z = +0.45)
  const chair = new THREE.Group();
  chair.position.set(3.22, Y, 0.45);
  chair.rotation.y = -Math.PI * 0.72;
  g.add(chair);
  const chSeat = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.36, 0.22, 18), mats.fabricTerracotta));
  chSeat.position.y = 0.26;
  const chBack = sh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.39, 0.37, 0.44, 20, 1, true, Math.PI * 0.52, Math.PI * 0.96),
      mats.fabricTerracotta
    )
  );
  chBack.position.y = 0.48;
  chBack.material = mats.fabricTerracotta.clone();
  chBack.material.side = THREE.DoubleSide;
  chair.add(chSeat, chBack);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.014, 0.18, 8), mats.walnutWood));
    leg.position.set(Math.cos(a) * 0.26, 0.09, Math.sin(a) * 0.26);
    chair.add(leg);
  }

  // Interactive Wooden Blanket Storage Chest (x = 3.38, z = -0.92)
  const chest = new THREE.Group();
  chest.position.set(3.38, Y, -0.92);
  chest.rotation.y = -Math.PI * 0.42;
  g.add(chest);
  const chCav = makeCavity(0.82, 0.42, 0.48, 0.035, mats.oakWood, matCabinetIn);
  chCav.position.y = 0.21;
  // Remove top of cavity by hiding/rebuilding without top — simply swap top? Let's build open-top box cleanly!
  chCav.children[3].visible = false; // top piece
  chest.add(chCav);
  // Folded cozy blankets & yarn ball inside chest
  const bl1 = makeBox(0.36, 0.14, 0.34, mats.fabricCream);
  bl1.position.set(-0.18, 0.15, 0);
  const bl2 = makeBox(0.36, 0.14, 0.34, mats.fabricSage);
  bl2.position.set(-0.18, 0.28, 0);
  const bl3 = makeBox(0.3, 0.18, 0.32, mats.fabricOchre);
  bl3.position.set(0.2, 0.17, 0);
  const yarn = sh(new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), mats.fabricTerracotta));
  yarn.position.set(0.18, 0.33, 0.04);
  chest.add(bl1, bl2, bl3, yarn);

  const chLidPivot = new THREE.Group();
  chLidPivot.position.set(0, 0.42, -0.24);
  chest.add(chLidPivot);
  const chLid = makeBox(0.86, 0.045, 0.52, mats.walnutWood);
  chLid.position.set(0, 0.022, 0.24);
  const chClasp = makeBox(0.08, 0.06, 0.025, mats.brass);
  chClasp.position.set(0, -0.01, 0.5);
  chLidPivot.add(chLid, chClasp);

  interactables.push({
    id: 'blanket-chest',
    label: '木質儲物箱',
    openAction: '掀開',
    closeAction: '蓋上',
    isOpen: false,
    progress: 0,
    velocity: 0,
    stiffness: 115,
    damping: 14,
    sound: 'woodDoor',
    hitMeshes: [chLid, chClasp],
    apply: (p) => {
      chLidPivot.rotation.x = -p * Math.PI * 0.54;
    },
  });

  // Clickable Brass Arc Floor Lamp (x = 0.78, z = -1.25)
  const lamp = new THREE.Group();
  lamp.position.set(0.78, Y, -1.25);
  lamp.rotation.y = Math.PI * 0.18;
  g.add(lamp);
  const lBase = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.045, 16), mats.concreteDark));
  lBase.position.y = 0.022;
  const lPole = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 1.82, 10), mats.brass));
  lPole.position.y = 0.92;
  const lArm = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 8), mats.brass));
  lArm.rotation.z = -Math.PI * 0.36;
  lArm.position.set(0.26, 1.9, 0);
  const lShade = sh(new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), mats.brass));
  lShade.position.set(0.55, 1.96, 0);
  const lBulbMat = new THREE.MeshStandardMaterial({
    color: '#fff4dc',
    emissive: '#ffc46b',
    emissiveIntensity: 1.4,
  });
  const lBulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), lBulbMat);
  lBulb.position.set(0.55, 1.88, 0);
  lamp.add(lBase, lPole, lArm, lShade, lBulb);

  const floorLampLight = new THREE.PointLight('#ffcb82', 1.4, 5.5, 1.9);
  floorLampLight.position.set(1.24, Y + 1.85, -1.0);
  g.add(floorLampLight);

  let floorLampOn = 1; // starts softly ON for cozy warmth!
  interactables.push({
    id: 'floor-lamp',
    label: '黃銅落地立燈',
    openAction: '點亮',
    closeAction: '關燈',
    isOpen: true,
    progress: 1,
    velocity: 0,
    stiffness: 180,
    damping: 18,
    sound: 'switchClick',
    hitMeshes: [lShade, lBulb, lPole],
    apply: (p) => {
      floorLampOn = Math.max(0, Math.min(1, p));
    },
  });

  // =========================================================================
  // 7. WEST WALL WALNUT CREDENZA + VINYL TURNTABLE + DOORMATT (x = -3.56, z = -0.30)
  // =========================================================================
  const cred = new THREE.Group();
  cred.position.set(-3.56, Y, -0.3);
  cred.rotation.y = Math.PI / 2; // faces +X toward room center
  g.add(cred);

  const crTop = makeBox(1.56, 0.04, 0.5, mats.walnutWood);
  crTop.position.y = 0.72;
  cred.add(crTop);
  for (const lx of [-0.66, 0.66]) {
    for (const lz of [-0.18, 0.18]) {
      const leg = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.18, 8), mats.darkSteel));
      leg.position.set(lx, 0.09, lz);
      cred.add(leg);
    }
  }
  const crLeftCav = makeCavity(0.74, 0.52, 0.46, 0.03, mats.walnutWood, matCabinetIn);
  crLeftCav.position.set(-0.39, 0.44, 0);
  const crRightCav = makeCavity(0.74, 0.52, 0.46, 0.03, mats.walnutWood, matCabinetIn);
  crRightCav.position.set(0.39, 0.44, 0);
  cred.add(crLeftCav, crRightCav);

  // Pull-out drawer on left (vinyl records & notebooks)
  const crDrawer = new THREE.Group();
  crDrawer.position.set(-0.39, 0.44, 0.23);
  cred.add(crDrawer);
  const crdF = makeBox(0.7, 0.46, 0.03, mats.oakWood);
  crdF.position.z = 0.015;
  const crdPull = makeBox(0.22, 0.022, 0.03, mats.brass);
  crdPull.position.set(0, 0.06, 0.045);
  const crdBox = makeBox(0.62, 0.34, 0.38, mats.walnutWood);
  crdBox.position.set(0, -0.02, -0.19);
  const rec1 = makeBox(0.32, 0.03, 0.3, mats.fabricTerracotta);
  rec1.position.set(-0.08, 0.16, -0.18);
  const rec2 = makeBox(0.32, 0.03, 0.3, mats.fabricSage);
  rec2.position.set(-0.06, 0.19, -0.18);
  crDrawer.add(crdF, crdPull, crdBox, rec1, rec2);

  interactables.push({
    id: 'credenza-drawer',
    label: '邊櫃收納抽屜',
    openAction: '拉開',
    closeAction: '推回',
    isOpen: false,
    progress: 0,
    velocity: 0,
    stiffness: 135,
    damping: 16,
    sound: 'woodDrawer',
    hitMeshes: [crdF, crdPull, crdBox],
    apply: (p) => {
      crDrawer.position.z = 0.23 + p * 0.38;
    },
  });

  // Swing cabinet door on right (ceramic tea set)
  const crTea = sh(new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), mats.ceramicCream));
  crTea.scale.set(1.1, 0.8, 1.1);
  crTea.position.set(0.32, 0.28, 0.02);
  const crCup = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.07, 10), mats.ceramicSage));
  crCup.position.set(0.5, 0.25, 0.04);
  cred.add(crTea, crCup);

  const crDoorPivot = new THREE.Group();
  crDoorPivot.position.set(0.75, 0.44, 0.23);
  cred.add(crDoorPivot);
  const crdDoor = makeBox(0.7, 0.46, 0.03, mats.oakWood);
  crdDoor.position.set(-0.35, 0, 0.015);
  const crdKnob = sh(new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), mats.brass));
  crdKnob.position.set(-0.62, 0.06, 0.045);
  crDoorPivot.add(crdDoor, crdKnob);

  interactables.push({
    id: 'credenza-door',
    label: '邊櫃茶具門',
    isOpen: false,
    progress: 0,
    velocity: 0,
    stiffness: 120,
    damping: 15,
    sound: 'woodDoor',
    hitMeshes: [crdDoor, crdKnob],
    apply: (p) => {
      crDoorPivot.rotation.y = p * Math.PI * 0.58;
    },
  });

  // Interactive Vinyl Record Turntable on top of credenza!
  const tt = new THREE.Group();
  tt.position.set(0.28, 0.74, 0);
  cred.add(tt);
  const ttBase = makeBox(0.46, 0.065, 0.38, mats.oakWood);
  ttBase.position.y = 0.032;
  const vinylDisc = new THREE.Group();
  vinylDisc.position.set(-0.04, 0.072, 0);
  const vPlate = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.01, 22), matVinyl));
  const vLabel = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.014, 14), mats.fabricTerracotta);
  const vDot = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.016, 0.04), mats.fabricCream);
  vDot.position.z = 0.09;
  vinylDisc.add(vPlate, vLabel, vDot);
  const toneArm = makeBox(0.015, 0.015, 0.22, mats.brass);
  toneArm.position.set(0.16, 0.095, -0.02);
  toneArm.rotation.y = 0.25;
  tt.add(ttBase, vinylDisc, toneArm);

  const ttLidPivot = new THREE.Group();
  ttLidPivot.position.set(0, 0.065, -0.19);
  tt.add(ttLidPivot);
  const ttLid = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.38), mats.glassClear);
  ttLid.position.set(0, 0.045, 0.19);
  const ttLidEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.46, 0.09, 0.38)),
    new THREE.LineBasicMaterial({ color: '#d7e2e8', transparent: true, opacity: 0.45 })
  );
  ttLidEdge.position.copy(ttLid.position);
  ttLidPivot.add(ttLid, ttLidEdge);

  let turntablePlaying = false;
  interactables.push({
    id: 'turntable',
    label: '黑膠唱片機',
    openAction: '掀蓋播放',
    closeAction: '蓋上停止',
    isOpen: false,
    progress: 0,
    velocity: 0,
    stiffness: 120,
    damping: 15,
    sound: 'switchClick',
    hitMeshes: [ttLid, ttBase, vPlate],
    apply: (p) => {
      ttLidPivot.rotation.x = -p * Math.PI * 0.42;
      toneArm.rotation.y = 0.05 + p * 0.38;
      turntablePlaying = p > 0.4;
    },
  });

  // Woven entry doormat inside front door
  const doormat = makeBox(0.95, 0.015, 0.56, mats.insulationCork, false, true);
  doormat.position.set(-2.98, Y + 0.008, 1.38);
  g.add(doormat);

  // =========================================================================
  // 8. WALL DECOR: FRAMED BOTANICAL ART & TICKING CLOCK
  // =========================================================================
  const addFrame = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rotY: number,
    map: THREE.Texture
  ) => {
    const fr = new THREE.Group();
    fr.position.set(x, y, z);
    fr.rotation.y = rotY;
    const border = makeBox(w + 0.06, h + 0.06, 0.035, mats.walnutWood);
    const canvas = makeBox(w, h, 0.04, new THREE.MeshStandardMaterial({ map, roughness: 0.7 }), false, true);
    fr.add(border, canvas);
    g.add(fr);
  };
  // West wall concrete gallery artworks
  addFrame(-3.95, 2.25, 1.12, 0.52, 0.68, Math.PI / 2, tex.art1Map);
  // North wall above wardrobe
  addFrame(1.55, 2.95, -3.59, 0.84, 0.62, 0, tex.art2Map);

  // Minimalist round ticking wall clock (North wall above floating shelf)
  const clock = new THREE.Group();
  clock.position.set(-0.04, 3.05, -3.59);
  const clkFace = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 24), mats.ceramicCream));
  clkFace.rotation.x = Math.PI / 2;
  const clkRim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 8, 24), mats.brass);
  const hourHand = makeBox(0.018, 0.11, 0.01, mats.darkSteel);
  hourHand.position.set(0, 0.04, 0.025);
  const minHandPivot = new THREE.Group();
  minHandPivot.position.z = 0.028;
  const minHand = makeBox(0.012, 0.16, 0.01, mats.darkSteel);
  minHand.position.y = 0.065;
  minHandPivot.add(minHand);
  const secHandPivot = new THREE.Group();
  secHandPivot.position.z = 0.034;
  const secHand = makeBox(0.008, 0.18, 0.008, mats.terracotta);
  secHand.position.y = 0.07;
  secHandPivot.add(secHand);
  clock.add(clkFace, clkRim, hourHand, minHandPivot, secHandPivot);
  g.add(clock);

  // =========================================================================
  // 9. LUSH PETTABLE INDOOR PLANTS (Monstera, Fiddle Fig, Snake Plant, Shelf Vines, Succulents)
  // =========================================================================
  const addPottedMonstera = (x: number, y: number, z: number, scale: number, id: string) => {
    const root = new THREE.Group();
    root.position.set(x, y, z);
    root.scale.setScalar(scale);
    g.add(root);
    const pot = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.34, 14), mats.terracotta));
    pot.position.y = 0.17;
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 12), mats.soil);
    soil.position.y = 0.33;
    root.add(pot, soil);

    const foliage = new THREE.Group();
    foliage.position.y = 0.34;
    root.add(foliage);
    const hits: THREE.Object3D[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + i * 0.25;
      const h = 0.45 + (i % 3) * 0.2;
      const stem = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, h, 6), mats.leafDeep));
      stem.position.set(Math.cos(a) * 0.14, h * 0.48, Math.sin(a) * 0.14);
      stem.rotation.z = -Math.cos(a) * 0.38;
      stem.rotation.x = Math.sin(a) * 0.38;
      foliage.add(stem);

      const leaf = sh(
        new THREE.Mesh(
          new THREE.SphereGeometry(0.2, 10, 8),
          i % 2 === 0 ? mats.leafDeep : mats.leafMid
        )
      );
      leaf.scale.set(1.05, 0.16, 1.35);
      leaf.position.set(Math.cos(a) * (0.28 + (i % 2) * 0.1), h * 0.9, Math.sin(a) * (0.28 + (i % 2) * 0.1));
      leaf.rotation.set(Math.sin(a) * 0.45, -a, -Math.cos(a) * 0.45);
      foliage.add(leaf);
      hits.push(leaf);
    }
    registerPlant(id, '龜背芋', foliage, hits, new THREE.Vector3(x, y + 0.95 * scale, z), 0.36);
  };

  const addFiddleFig = (x: number, y: number, z: number, id: string) => {
    const root = new THREE.Group();
    root.position.set(x, y, z);
    g.add(root);
    const pot = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.38, 14), mats.ceramicCream));
    pot.position.y = 0.19;
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 12), mats.soil);
    soil.position.y = 0.37;
    root.add(pot, soil);

    const crown = new THREE.Group();
    crown.position.y = 0.38;
    root.add(crown);
    const trunk = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.048, 1.15, 8), mats.bark));
    trunk.position.y = 0.56;
    crown.add(trunk);
    const hits: THREE.Object3D[] = [];
    for (let i = 0; i < 11; i++) {
      const a = i * 1.18;
      const ly = 0.8 + i * 0.085;
      const r = 0.12 + (1 - Math.abs(i - 5) / 6) * 0.22;
      const lf = sh(
        new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 9, 7),
          i % 3 === 0 ? mats.leafBright : mats.leafMid
        )
      );
      lf.scale.set(0.95, 0.28, 1.25);
      lf.position.set(Math.cos(a) * r, ly, Math.sin(a) * r);
      lf.rotation.set(Math.sin(a) * 0.32, -a, -Math.cos(a) * 0.32);
      crown.add(lf);
      hits.push(lf);
    }
    registerPlant(id, '琴葉榕', crown, hits, new THREE.Vector3(x, y + 1.55, z), 0.24);
  };

  const addSnakePlant = (x: number, y: number, z: number, scale: number, id: string) => {
    const root = new THREE.Group();
    root.position.set(x, y, z);
    root.scale.setScalar(scale);
    g.add(root);
    const pot = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.28, 12), mats.concreteDark));
    pot.position.y = 0.14;
    root.add(pot);
    const blades = new THREE.Group();
    blades.position.y = 0.26;
    root.add(blades);
    const hits: THREE.Object3D[] = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const h = 0.42 + (i % 3) * 0.18;
      const b = sh(
        new THREE.Mesh(
          new THREE.ConeGeometry(0.055, h, 4),
          i % 2 === 0 ? mats.leafSage : mats.leafDeep
        )
      );
      b.scale.set(1.0, 1.0, 0.22);
      b.position.set(Math.cos(a) * 0.07, h / 2, Math.sin(a) * 0.07);
      b.rotation.set(Math.sin(a) * 0.12, -a, -Math.cos(a) * 0.12);
      blades.add(b);
      hits.push(b);
    }
    registerPlant(id, '虎尾蘭', blades, hits, new THREE.Vector3(x, y + 0.65 * scale, z), 0.28);
  };

  const addTrailingPothos = (x: number, y: number, z: number, id: string) => {
    const root = new THREE.Group();
    root.position.set(x, y, z);
    g.add(root);
    const pot = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.14, 12), mats.ceramicCream));
    pot.position.y = 0.07;
    root.add(pot);
    const vines = new THREE.Group();
    vines.position.y = 0.14;
    root.add(vines);
    const hits: THREE.Object3D[] = [];
    for (let v = 0; v < 5; v++) {
      const a = (v / 5) * Math.PI * 1.4 - 0.35;
      for (let k = 0; k < 5; k++) {
        const lf = sh(
          new THREE.Mesh(
            new THREE.SphereGeometry(0.055, 7, 6),
            k % 2 === 0 ? mats.leafBright : mats.leafMid
          )
        );
        lf.scale.set(1.0, 0.28, 1.25);
        lf.position.set(
          Math.sin(a) * (0.09 + k * 0.025),
          0.03 - k * 0.085,
          Math.cos(a) * (0.1 + k * 0.028)
        );
        vines.add(lf);
        hits.push(lf);
      }
    }
    registerPlant(id, '黃金葛', vines, hits, new THREE.Vector3(x, y + 0.05, z + 0.14), 0.38, 0.03);
  };

  const addMiniSucculent = (x: number, y: number, z: number, id: string) => {
    const root = new THREE.Group();
    root.position.set(x, y, z);
    g.add(root);
    const pot = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.09, 10), mats.terracotta));
    pot.position.y = 0.045;
    root.add(pot);
    const ros = new THREE.Group();
    ros.position.y = 0.1;
    root.add(ros);
    const hits: THREE.Object3D[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const p = sh(new THREE.Mesh(new THREE.SphereGeometry(0.04, 7, 6), mats.leafSage));
      p.scale.set(0.85, 0.65, 1.35);
      p.position.set(Math.cos(a) * 0.045, 0.01, Math.sin(a) * 0.045);
      p.rotation.y = -a;
      ros.add(p);
      hits.push(p);
    }
    const center = sh(new THREE.Mesh(new THREE.SphereGeometry(0.032, 7, 6), mats.leafBright));
    center.position.y = 0.025;
    ros.add(center);
    hits.push(center);
    registerPlant(id, '小多肉', ros, hits, new THREE.Vector3(x, y + 0.18, z), 0.42);
  };

  // Place indoor botanical friends (tucked clear of the inward-swinging front pivot door!)
  addFiddleFig(-1.72, Y, 1.28, 'plant-fiddle-entry');
  addPottedMonstera(-0.32, Y, 1.18, 1.0, 'plant-monstera-front');
  addPottedMonstera(3.52, Y, 1.18, 0.92, 'plant-monstera-corner');
  addSnakePlant(0.76, Y, -3.25, 1.05, 'plant-snake-kitchen');
  addSnakePlant(-3.56, Y, -1.78, 0.85, 'plant-snake-west');
  addTrailingPothos(0.38, Y + 2.08, -3.38, 'plant-pothos-shelf');
  addTrailingPothos(-3.12, Y + 2.06, -2.96, 'plant-pothos-fridge');
  addTrailingPothos(1.22, Y + 2.12, -2.96, 'plant-pothos-wardrobe');
  addMiniSucculent(-3.55, Y + 0.74, -0.78, 'plant-succ-cred');
  addMiniSucculent(-4.06, 1.41, -0.58, 'plant-succ-sill');
  addMiniSucculent(2.26, Y + 0.38, 0.14, 'plant-succ-table');

  // Bonus cozy outdoor lounge chair & terracotta pot on East timber deck!
  const deckChair = new THREE.Group();
  deckChair.position.set(5.12, DECK_Y, -0.35);
  deckChair.rotation.y = Math.PI * 0.38;
  const dcSeat = makeBox(0.68, 0.08, 0.72, mats.oakWood);
  dcSeat.position.y = 0.32;
  dcSeat.rotation.x = -0.14;
  const dcBack = makeBox(0.68, 0.62, 0.08, mats.oakWood);
  dcBack.position.set(0, 0.58, -0.34);
  dcBack.rotation.x = -0.32;
  const dcPad = makeBox(0.6, 0.09, 0.62, mats.fabricCream);
  dcPad.position.set(0, 0.39, 0.02);
  dcPad.rotation.x = -0.14;
  deckChair.add(dcSeat, dcBack, dcPad);
  for (const lx of [-0.28, 0.28]) {
    for (const lz of [-0.28, 0.28]) {
      const leg = makeBox(0.05, 0.32, 0.05, mats.darkSteel);
      leg.position.set(lx, 0.16, lz);
      deckChair.add(leg);
    }
  }
  g.add(deckChair);
  addPottedMonstera(5.2, DECK_Y, 1.55, 0.88, 'plant-monstera-deck');

  // =========================================================================
  // 10. INDOOR NAVIGATION OBSTACLES (keep cats gliding smoothly around furniture!)
  // =========================================================================
  obstacles.push(
    { kind: 'box', x: -3.32, z: -3.2, hx: 0.62, hz: 0.55, zone: 'indoor' }, // fridge
    { kind: 'box', x: -1.02, z: -3.22, hx: 1.9, hz: 0.58, zone: 'indoor' }, // kitchen run
    { kind: 'box', x: 1.55, z: -3.22, hx: 0.8, hz: 0.52, zone: 'indoor' }, // wardrobe
    { kind: 'circle', x: 3.25, z: -2.85, r: 0.78, zone: 'indoor' }, // stove
    { kind: 'circle', x: 3.56, z: -2.02, r: 0.38, zone: 'indoor' }, // firewood
    { kind: 'box', x: -1.35, z: -1.3, hx: 1.15, hz: 0.78, zone: 'indoor' }, // island + stools
    { kind: 'box', x: 2.02, z: -0.95, hx: 1.16, hz: 0.56, zone: 'indoor' }, // sofa
    { kind: 'box', x: 2.02, z: 0.08, hx: 0.72, hz: 0.48, zone: 'indoor' }, // coffee table
    { kind: 'circle', x: 3.22, z: 0.45, r: 0.52, zone: 'indoor' }, // armchair
    { kind: 'box', x: 3.38, z: -0.92, hx: 0.44, hz: 0.56, zone: 'indoor' }, // blanket chest
    { kind: 'box', x: -3.56, z: -0.3, hx: 0.44, hz: 0.96, zone: 'indoor' }, // credenza
    { kind: 'circle', x: -1.72, z: 1.28, r: 0.42, zone: 'indoor' }, // fiddle fig
    { kind: 'circle', x: -0.32, z: 1.18, r: 0.42, zone: 'indoor' }, // monstera
    { kind: 'circle', x: 3.52, z: 1.18, r: 0.42, zone: 'indoor' } // corner monstera
  );

  // =========================================================================
  // 11. PER-FRAME INTERIOR ANIMATION
  // =========================================================================
  const update = (dt: number, elapsed: number, nightFactor: number) => {
    // Crackling stove flames & pulsing firelight
    const flicker =
      0.86 + Math.sin(elapsed * 11.3) * 0.08 + Math.sin(elapsed * 23.7 + 1.1) * 0.06;
    const openBoost = 1 + stoveDoorOpenAmount * 0.95;
    stoveLight.intensity = (1.9 + nightFactor * 2.4) * flicker * openBoost;
    emberMat.emissiveIntensity = (1.8 + stoveDoorOpenAmount * 0.8) * flicker;
    stGlassMat.emissiveIntensity = 0.7 * flicker;

    for (let i = 0; i < flames.length; i++) {
      const f = flames[i];
      const wave = 0.78 + Math.sin(elapsed * (12 + i * 3.1) + i * 1.7) * 0.28;
      f.scale.set(0.9 + (1 - wave) * 0.3, wave * (1 + stoveDoorOpenAmount * 0.25), 0.9);
      f.rotation.z = Math.sin(elapsed * 8.5 + i * 2.1) * 0.18;
    }

    // Floor lamp glow scales up warmly toward dusk/night when switched ON
    floorLampLight.intensity = floorLampOn * (0.9 + nightFactor * 2.6);
    lBulbMat.emissiveIntensity = floorLampOn * (1.1 + nightFactor * 1.4);

    // Spinning vinyl record when lid is open
    if (turntablePlaying) {
      vinylDisc.rotation.y -= dt * 2.6;
    }

    // Gentle wall clock ticking
    secHandPivot.rotation.z = -elapsed * ((Math.PI * 2) / 60);
    minHandPivot.rotation.z = -((elapsed / 60 + 18) * ((Math.PI * 2) / 60));
  };

  return {
    interiorGroup: g,
    interactables,
    plants,
    obstacles,
    stoveLight,
    fridgeLight,
    ovenLight,
    floorLampLight,
    petBedPos,
    ovenSteamOrigin: new THREE.Vector3(-1.56, Y + 0.56, -2.92),
    espressoSteamOrigin: new THREE.Vector3(-1.83, Y + 1.06, -1.32),
    isOvenOpen: () => ovenOpen,
    isEspressoOn: () => espressoOn,
    update,
  };
}
