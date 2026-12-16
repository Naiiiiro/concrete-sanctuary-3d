import * as THREE from 'three';
import type { SharedMaterials } from './materials';
import type { Interactable, Obstacle2D } from './types';

export interface HouseBuildResult {
  houseGroup: THREE.Group;
  roofGroup: THREE.Group;
  roofFadeMaterials: Array<{ mat: THREE.Material; baseOpacity: number }>;
  interactables: Interactable[];
  obstacles: Obstacle2D[];
  emissiveWarmMats: THREE.MeshStandardMaterial[];
  pendantLightAnchor: THREE.Vector3;
  chimneyTip: THREE.Vector3;
  eaveAnchors: {
    sw: THREE.Vector3;
    se: THREE.Vector3;
    ne: THREE.Vector3;
    sMid: THREE.Vector3;
  };
  slidingDoorRef: { isOpen: () => boolean };
}

export const FLOOR_Y = 0.4;
export const DECK_Y = 0.2;

export function buildHouse(mats: SharedMaterials): HouseBuildResult {
  const houseGroup = new THREE.Group();
  houseGroup.name = 'ConcreteHouse';

  const interactables: Interactable[] = [];
  const obstacles: Obstacle2D[] = [];
  const emissiveWarmMats: THREE.MeshStandardMaterial[] = [];

  const shadow = <T extends THREE.Object3D>(obj: T, cast = true, receive = true): T => {
    obj.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.castShadow = cast;
        c.receiveShadow = receive;
      }
    });
    return obj;
  };

  // --- 1. Concrete Foundation Plinth & Insulation Skirt ---
  const plinthLower = shadow(
    new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.14, 6.4), mats.concreteDark)
  );
  plinthLower.position.set(0, 0.07, -1.0);
  houseGroup.add(plinthLower);

  const plinth = shadow(
    new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.24, 6.2), mats.concrete)
  );
  plinth.position.set(0, 0.24, -1.0);
  houseGroup.add(plinth);

  // Subtle recessed dark thermal-break reveal band around plinth
  const thermalBand = new THREE.Mesh(
    new THREE.BoxGeometry(8.84, 0.035, 6.24),
    mats.darkSteel
  );
  thermalBand.position.set(0, 0.365, -1.0);
  houseGroup.add(thermalBand);

  // Warm honey-oak interior wood floor (top at y = 0.40)
  const oakFloor = shadow(
    new THREE.Mesh(new THREE.BoxGeometry(8.08, 0.04, 5.48), mats.oakFloor),
    false,
    true
  );
  oakFloor.position.set(0, 0.38, -1.0);
  houseGroup.add(oakFloor);

  // --- 2. Wraparound Cedar Timber Deck & Steps ---
  const deckMat = mats.deckWood;
  const southDeck = shadow(new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.2, 2.2), deckMat));
  southDeck.position.set(0.15, 0.1, 3.15);
  houseGroup.add(southDeck);

  const eastDeck = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 5.1), deckMat));
  eastDeck.position.set(5.1, 0.1, -0.45);
  houseGroup.add(eastDeck);

  // Dark steel edge fascia on deck
  const southFascia = new THREE.Mesh(new THREE.BoxGeometry(9.54, 0.06, 0.04), mats.darkSteel);
  southFascia.position.set(0.15, 0.16, 4.25);
  houseGroup.add(southFascia);
  const eastFascia = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 7.2), mats.darkSteel);
  eastFascia.position.set(5.9, 0.16, 0.65);
  houseGroup.add(eastFascia);

  // Entry & terrace wide wooden steps
  for (const sx of [-3.0, 0.9]) {
    const stepW = sx < 0 ? 1.7 : 2.5;
    const step = shadow(new THREE.Mesh(new THREE.BoxGeometry(stepW, 0.1, 0.42), deckMat));
    step.position.set(sx, 0.05, 4.46);
    houseGroup.add(step);

    // Warm recessed under-step LED strip
    const ledMat = new THREE.MeshStandardMaterial({
      color: '#ffe2b0',
      emissive: '#ffb85c',
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });
    emissiveWarmMats.push(ledMat);
    const led = new THREE.Mesh(new THREE.BoxGeometry(stepW - 0.2, 0.02, 0.025), ledMat);
    led.position.set(sx, 0.105, 4.26);
    houseGroup.add(led);
  }

  // --- 3. Thick Insulated Concrete Outer Shell Walls ---
  const wallH = 3.64; // y = 0.36 to 4.00
  const wallT = 0.42;
  const wallBaseY = 0.36;

  // North (Back) Solid Concrete Wall
  const northWall = shadow(new THREE.Mesh(new THREE.BoxGeometry(8.8, wallH, wallT), mats.concrete));
  northWall.position.set(0, wallBaseY + wallH / 2, -3.89);
  houseGroup.add(northWall);

  // Inner acoustic fluted walnut/cedar timber slat lining on North wall
  const northSlats = shadow(
    new THREE.Mesh(new THREE.BoxGeometry(7.96, wallH - 0.14, 0.06), mats.walnutSlat),
    false,
    true
  );
  northSlats.position.set(0, wallBaseY + wallH / 2 - 0.03, -3.65);
  houseGroup.add(northSlats);

  // Recessed warm cove LED strip tucked along top of North wood slat wall
  const coveMat = new THREE.MeshStandardMaterial({
    color: '#fff0d6',
    emissive: '#ffc370',
    emissiveIntensity: 0.65,
    roughness: 0.3,
  });
  emissiveWarmMats.push(coveMat);
  const coveStrip = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.04, 0.04), coveMat);
  coveStrip.position.set(0, 3.9, -3.6);
  houseGroup.add(coveStrip);

  // Exposed copper heating pipes running tastefully near North wall top (insulated warm home detail)
  for (let i = 0; i < 2; i++) {
    const pipe = shadow(
      new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 7.8, 8), mats.copper),
      false,
      true
    );
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, 3.66 + i * 0.09, -3.56);
    houseGroup.add(pipe);
  }

  // West (Left) Concrete Wall — extruded with real rectangular casement window + circular porthole!
  // Shape coords: u = z from -4.1 to +2.1 (length 6.2), v = y from 0.36 to 4.00
  const westShape = new THREE.Shape();
  westShape.moveTo(-4.1, 0.36);
  westShape.lineTo(2.1, 0.36);
  westShape.lineTo(2.1, 4.0);
  westShape.lineTo(-4.1, 4.0);
  westShape.closePath();

  // Rectangular picture/casement window cutout: z in [-1.15, 0.55], y in [1.38, 2.98]
  const winHole = new THREE.Path();
  winHole.moveTo(-1.15, 1.38);
  winHole.lineTo(0.55, 1.38);
  winHole.lineTo(0.55, 2.98);
  winHole.lineTo(-1.15, 2.98);
  winHole.closePath();
  westShape.holes.push(winHole);

  // Circular porthole window cutout: z = -2.35, y = 2.48, r = 0.48
  const portHole = new THREE.Path();
  portHole.absarc(-2.35, 2.48, 0.48, 0, Math.PI * 2, false);
  westShape.holes.push(portHole);

  const westGeo = new THREE.ExtrudeGeometry(westShape, {
    depth: wallT,
    bevelEnabled: false,
    curveSegments: 24,
  });
  // Normalize ExtrudeGeometry world-unit UVs so concrete formwork seams & P-cones match BoxGeometry walls
  const wUv = westGeo.attributes.uv;
  for (let i = 0; i < wUv.count; i++) {
    wUv.setXY(i, wUv.getX(i) / 4.8, wUv.getY(i) / 3.6);
  }
  wUv.needsUpdate = true;
  // Rotate so shape u -> world +z: rotateY(-Math.PI/2) maps (u,v,d) -> (-d, v, u)
  westGeo.rotateY(-Math.PI / 2);
  // Shift so concrete spans x = -4.40 to -3.98
  westGeo.translate(-3.98, 0, 0);
  const westWall = shadow(new THREE.Mesh(westGeo, mats.concrete));
  houseGroup.add(westWall);

  // Warm cork/oak insulation liner inside the rectangular West window reveal + sill
  const sill = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 1.76), mats.oakWood));
  sill.position.set(-4.18, 1.38, -0.3);
  houseGroup.add(sill);
  const winHeadLiner = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 1.72), mats.insulationCork);
  winHeadLiner.position.set(-4.19, 2.96, -0.3);
  houseGroup.add(winHeadLiner);
  for (const wz of [-1.13, 0.53]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.6, 0.05), mats.insulationCork);
    jamb.position.set(-4.19, 2.18, wz);
    houseGroup.add(jamb);
  }
  // Matte-black fixed outer frame trim
  const winFixedTrim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.56, 0.05), mats.darkSteel);
  winFixedTrim.position.set(-4.19, 2.18, -0.3);
  houseGroup.add(winFixedTrim);

  // Fixed rear half of West window (z: -1.10 to -0.32)
  const westFixedGlass = new THREE.Mesh(new THREE.BoxGeometry(0.025, 1.48, 0.78), mats.glassClear);
  westFixedGlass.position.set(-4.19, 2.18, -0.71);
  houseGroup.add(westFixedGlass);

  // Interactive Hinged Casement Window (front half, z: -0.30 to +0.50, hinged at z = +0.50, swings outward -X!)
  const casementPivot = new THREE.Group();
  casementPivot.position.set(-4.22, 2.18, 0.5);
  houseGroup.add(casementPivot);
  const cw = 0.78;
  const ch = 1.5;
  const cFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.05, cw), mats.oakWood);
  cFrameTop.position.set(0, ch / 2 - 0.025, -cw / 2);
  const cFrameBot = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.05, cw), mats.oakWood);
  cFrameBot.position.set(0, -ch / 2 + 0.025, -cw / 2);
  const cFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.055, ch, 0.05), mats.oakWood);
  cFrameL.position.set(0, 0, -0.025);
  const cFrameR = new THREE.Mesh(new THREE.BoxGeometry(0.055, ch, 0.05), mats.oakWood);
  cFrameR.position.set(0, 0, -cw + 0.025);
  const cGlass = new THREE.Mesh(new THREE.BoxGeometry(0.02, ch - 0.1, cw - 0.1), mats.glassClear);
  cGlass.position.set(0, 0, -cw / 2);
  const cHandle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.03), mats.brass);
  cHandle.position.set(0.04, -0.08, -cw + 0.06);
  const cHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, ch, cw),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  cHit.position.set(0, 0, -cw / 2);
  casementPivot.add(cFrameTop, cFrameBot, cFrameL, cFrameR, cGlass, cHandle, cHit);

  interactables.push({
    id: 'side-window',
    label: '側邊景觀窗',
    openAction: '推開',
    closeAction: '關上',
    isOpen: false,
    progress: 0,
    velocity: 0,
    stiffness: 120,
    damping: 16,
    sound: 'woodDoor',
    hitMeshes: [cHit, cFrameR, cFrameL, cHandle],
    apply: (p) => {
      // Swing outward toward -X
      casementPivot.rotation.y = p * Math.PI * 0.42;
    },
  });

  // Circular Porthole Window Bronze/Oak Sleeve + Glass
  const portRing = shadow(
    new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.49, 0.46, 28, 1, true), mats.oakWood)
  );
  portRing.rotation.z = Math.PI / 2;
  portRing.position.set(-4.19, 2.48, -2.35);
  portRing.material = mats.oakWood.clone();
  portRing.material.side = THREE.DoubleSide;
  houseGroup.add(portRing);

  const portTrim = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.032, 10, 32), mats.darkSteel);
  portTrim.rotation.y = Math.PI / 2;
  portTrim.position.set(-4.4, 2.48, -2.35);
  houseGroup.add(portTrim);

  const portTrimIn = portTrim.clone();
  portTrimIn.position.x = -3.98;
  houseGroup.add(portTrimIn);

  const portGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.028, 28), mats.glassClear);
  portGlass.rotation.z = Math.PI / 2;
  portGlass.position.set(-4.19, 2.48, -2.35);
  houseGroup.add(portGlass);

  // Subtle decorative wall radiator under the West window (reinforcing warm insulated house)
  const radGroup = new THREE.Group();
  radGroup.position.set(-3.92, 0.88, -1.7);
  for (let i = 0; i < 6; i++) {
    const fin = shadow(
      new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.62, 8), mats.darkSteel)
    );
    fin.position.z = (i - 2.5) * 0.085;
    radGroup.add(fin);
  }
  houseGroup.add(radGroup);

  // --- 4. South (Front) Concrete Piers, Entrance Portal, Pivot Door & Sliding Glass Wall ---
  // Left concrete pier (x: -4.40 to -3.65)
  const swPier = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.75, wallH, wallT), mats.concrete));
  swPier.position.set(-4.025, wallBaseY + wallH / 2, 1.89);
  houseGroup.add(swPier);

  // Mid entrance pier (x: -2.35 to -2.02)
  const smPier = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.33, wallH, wallT), mats.concrete));
  smPier.position.set(-2.185, wallBaseY + wallH / 2, 1.89);
  houseGroup.add(smPier);

  // Lintel above front door (x: -3.65 to -2.35, y: 3.12 to 4.00)
  const doorLintel = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.88, wallT), mats.concrete));
  doorLintel.position.set(-3.0, 3.56, 1.89);
  houseGroup.add(doorLintel);

  // Sculptural cantilevered dark-steel rain canopy over front door + warm porch sconce
  const canopy = shadow(new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.07, 0.95), mats.darkSteel));
  canopy.position.set(-3.0, 3.18, 2.55);
  houseGroup.add(canopy);
  const sconceMat = new THREE.MeshStandardMaterial({
    color: '#ffe8bf',
    emissive: '#ffbe66',
    emissiveIntensity: 0.7,
    roughness: 0.3,
  });
  emissiveWarmMats.push(sconceMat);
  const porchSconce = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.1), mats.brass);
  porchSconce.position.set(-2.18, 2.15, 2.15);
  houseGroup.add(porchSconce);
  const porchBulb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.04), sconceMat);
  porchBulb.position.set(-2.18, 2.15, 2.2);
  houseGroup.add(porchBulb);

  // Right concrete corner pier (x: +3.85 to +4.40)
  const sePier = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.55, wallH, wallT), mats.concrete));
  sePier.position.set(4.125, wallBaseY + wallH / 2, 1.89);
  houseGroup.add(sePier);

  // Slim concrete top header across South glazing (y: 3.68 to 4.00)
  const southHeader = shadow(new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.32, wallT), mats.concrete));
  southHeader.position.set(0.92, 3.84, 1.89);
  houseGroup.add(southHeader);

  // Interactive Front Pivot Oak Door (opening x: -3.65 to -2.35, y: 0.40 to 3.12)
  // Warm cork/oak doorframe reveal
  const doorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.44), mats.darkSteel);
  doorFrameTop.position.set(-3.0, 3.09, 1.89);
  houseGroup.add(doorFrameTop);

  const frontDoorPivot = new THREE.Group();
  frontDoorPivot.position.set(-3.55, 0.4, 1.89); // pivot near left jamb
  houseGroup.add(frontDoorPivot);

  const fdW = 1.2;
  const fdH = 2.66;
  const fdLeaf = shadow(new THREE.Mesh(new THREE.BoxGeometry(fdW, fdH, 0.09), mats.oakWood));
  fdLeaf.position.set(fdW / 2 - 0.05, fdH / 2, 0);
  // Subtle recessed dark steel perimeter band & vertical brass slats accent
  const fdInset = new THREE.Mesh(new THREE.BoxGeometry(fdW - 0.18, fdH - 0.24, 0.02), mats.walnutWood);
  fdInset.position.set(fdW / 2 - 0.05, fdH / 2, 0.042);
  // Tall slim brushed brass pull bar (front & back)
  const fdPullF = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.05, 10), mats.brass);
  fdPullF.position.set(fdW - 0.22, 1.18, 0.085);
  const fdPullB = fdPullF.clone();
  fdPullB.position.z = -0.085;
  // Little frosted vertical vision slit window in door
  const fdSlit = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.35, 0.1), mats.glassClear);
  fdSlit.position.set(fdW - 0.38, 1.48, 0);
  frontDoorPivot.add(fdLeaf, fdInset, fdPullF, fdPullB, fdSlit);

  interactables.push({
    id: 'front-door',
    label: '實木大門',
    openAction: '推開',
    closeAction: '關上',
    isOpen: false,
    progress: 0,
    velocity: 0,
    stiffness: 95,
    damping: 15,
    sound: 'woodDoor',
    hitMeshes: [fdLeaf, fdInset, fdPullF, fdPullB],
    apply: (p) => {
      // Swings gracefully inward (-Z)
      frontDoorPivot.rotation.y = p * Math.PI * 0.56;
    },
  });

  // Panoramic South Glass Curtain Wall (x: -2.02 to +3.85, y: 0.40 to 3.68)
  const southTrackBot = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.05, 0.18), mats.darkSteel);
  southTrackBot.position.set(0.92, 0.41, 1.89);
  houseGroup.add(southTrackBot);
  const southTrackTop = southTrackBot.clone();
  southTrackTop.position.y = 3.66;
  houseGroup.add(southTrackTop);

  // Vertical mullions dividing South glazing into 3 bays:
  // Bay 1 (fixed): -2.02 to -0.06 | Bay 2 (sliding): -0.06 to +1.88 | Bay 3 (fixed): +1.88 to +3.85
  for (const mx of [-2.0, -0.06, 1.88, 3.83]) {
    const mullion = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.24, 0.14), mats.darkSteel));
    mullion.position.set(mx, 2.04, 1.89);
    houseGroup.add(mullion);
  }
  // Fixed bay glass panes (NOT in hitMeshes so you can freely interact straight inside!)
  const sGlassL = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.18, 0.025), mats.glassClear);
  sGlassL.position.set(-1.03, 2.04, 1.86);
  houseGroup.add(sGlassL);
  const sGlassR = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.18, 0.025), mats.glassClear);
  sGlassR.position.set(2.86, 2.04, 1.86);
  houseGroup.add(sGlassR);

  // Interactive Sliding Glass Terrace Door (Bay 2, slides left to overlap Bay 1!)
  const slideDoorGroup = new THREE.Group();
  slideDoorGroup.position.set(0.91, 2.04, 1.94);
  houseGroup.add(slideDoorGroup);
  const sdW = 1.92;
  const sdH = 3.2;
  const sdTop = new THREE.Mesh(new THREE.BoxGeometry(sdW, 0.07, 0.06), mats.darkSteel);
  sdTop.position.y = sdH / 2 - 0.035;
  const sdBot = new THREE.Mesh(new THREE.BoxGeometry(sdW, 0.07, 0.06), mats.darkSteel);
  sdBot.position.y = -sdH / 2 + 0.035;
  const sdL = new THREE.Mesh(new THREE.BoxGeometry(0.07, sdH, 0.06), mats.darkSteel);
  sdL.position.x = -sdW / 2 + 0.035;
  const sdR = new THREE.Mesh(new THREE.BoxGeometry(0.07, sdH, 0.06), mats.darkSteel);
  sdR.position.x = sdW / 2 - 0.035;
  const sdGlass = new THREE.Mesh(new THREE.BoxGeometry(sdW - 0.12, sdH - 0.12, 0.025), mats.glassClear);
  const sdHandleF = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.06), mats.brass);
  sdHandleF.position.set(sdW / 2 - 0.11, -0.42, 0.045);
  const sdHandleB = sdHandleF.clone();
  sdHandleB.position.z = -0.045;
  // Slightly wider ergonomic hit strip on the handle edge & frame so you can still click sofa/oven behind it cleanly
  const sdHandleHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, sdH, 0.18),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  sdHandleHit.position.x = sdW / 2 - 0.14;
  const sdLeftHit = sdHandleHit.clone();
  sdLeftHit.position.x = -sdW / 2 + 0.14;
  slideDoorGroup.add(sdTop, sdBot, sdL, sdR, sdGlass, sdHandleF, sdHandleB, sdHandleHit, sdLeftHit);

  let slidingDoorOpen = false;
  interactables.push({
    id: 'sliding-door',
    label: '陽台玻璃滑門',
    openAction: '滑開',
    closeAction: '關上',
    isOpen: false,
    progress: 0,
    velocity: 0,
    stiffness: 90,
    damping: 15,
    sound: 'glassSlide',
    hitMeshes: [sdHandleHit, sdLeftHit, sdTop, sdBot, sdL, sdR, sdHandleF],
    apply: (p) => {
      slideDoorGroup.position.x = 0.91 - p * 1.86;
      slidingDoorOpen = p > 0.45;
    },
  });

  // --- 5. East (Right) Panoramic Glass Wall ---
  const eastHeader = shadow(new THREE.Mesh(new THREE.BoxGeometry(wallT, 0.32, 5.42), mats.concrete));
  eastHeader.position.set(4.19, 3.84, -1.0);
  houseGroup.add(eastHeader);

  const eastTrackBot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 5.4), mats.darkSteel);
  eastTrackBot.position.set(4.18, 0.41, -1.0);
  houseGroup.add(eastTrackBot);

  for (const ez of [-3.65, -1.85, -0.05, 1.65]) {
    const em = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.26, 0.08), mats.darkSteel));
    em.position.set(4.18, 2.04, ez);
    houseGroup.add(em);
    // Warm vertical oak inner fin facing living room
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 3.24, 0.04), mats.oakWood);
    fin.position.set(4.12, 2.04, ez);
    houseGroup.add(fin);
  }
  const eastGlass = new THREE.Mesh(new THREE.BoxGeometry(0.025, 3.2, 5.26), mats.glassClear);
  eastGlass.position.set(4.18, 2.04, -1.0);
  houseGroup.add(eastGlass);

  // Interior exposed concrete-to-steel structural beam accent (stays attached to roofGroup below)

  // --- 6. Liftable Insulated Concrete Roof (roofGroup) ---
  const roofGroup = new THREE.Group();
  roofGroup.name = 'HouseRoof';
  houseGroup.add(roofGroup);

  const roofFadeMaterials: Array<{ mat: THREE.Material; baseOpacity: number }> = [];
  const makeRoofMat = <T extends THREE.Material>(base: T): T => {
    const cloned = base.clone();
    const baseOpacity = cloned.opacity;
    // Keep opaque roof materials non-transparent until lifted to avoid any depth-sorting artifacts
    cloned.transparent = baseOpacity < 0.99;
    cloned.needsUpdate = true;
    roofFadeMaterials.push({ mat: cloned, baseOpacity });
    return cloned;
  };

  const rConcrete = makeRoofMat(mats.concrete);
  const rConcreteDark = makeRoofMat(mats.concreteDark);
  const rCedar = makeRoofMat(mats.cedarSoffit);
  const rSteel = makeRoofMat(mats.darkSteel);
  const rBrass = makeRoofMat(mats.brass);
  const rCopper = makeRoofMat(mats.copper);
  const rChrome = makeRoofMat(mats.brushedSteel);
  const rGlass = makeRoofMat(mats.glassClear);
  const rMoss = makeRoofMat(mats.moss);
  const rSoil = makeRoofMat(mats.soil);
  const rLeaf = makeRoofMat(mats.leafBright);
  const rLeafSage = makeRoofMat(mats.leafSage);

  // Roof slab shape with real skylight hole
  // Shape x in [-5.05, 5.05], y in [-4.65, 2.95] (after rotateX(PI/2), y maps to world +z!)
  const roofShape = new THREE.Shape();
  const rw0 = -5.05;
  const rw1 = 5.05;
  const rz0 = -4.65;
  const rz1 = 2.95;
  const cr = 0.28;
  roofShape.moveTo(rw0 + cr, rz0);
  roofShape.lineTo(rw1 - cr, rz0);
  roofShape.quadraticCurveTo(rw1, rz0, rw1, rz0 + cr);
  roofShape.lineTo(rw1, rz1 - cr);
  roofShape.quadraticCurveTo(rw1, rz1, rw1 - cr, rz1);
  roofShape.lineTo(rw0 + cr, rz1);
  roofShape.quadraticCurveTo(rw0, rz1, rw0, rz1 - cr);
  roofShape.lineTo(rw0, rz0 + cr);
  roofShape.quadraticCurveTo(rw0, rz0, rw0 + cr, rz0);

  // Generous rectangular skylight cutout: x in [-1.85, 1.95], z in [-2.15, 0.25]
  const skyHole = new THREE.Path();
  skyHole.moveTo(-1.85, -2.15);
  skyHole.lineTo(1.95, -2.15);
  skyHole.lineTo(1.95, 0.25);
  skyHole.lineTo(-1.85, 0.25);
  skyHole.closePath();
  roofShape.holes.push(skyHole);

  const slabGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 10,
  });
  const sUv = slabGeo.attributes.uv;
  for (let i = 0; i < sUv.count; i++) {
    sUv.setXY(i, sUv.getX(i) / 5.2, sUv.getY(i) / 4.2);
  }
  sUv.needsUpdate = true;
  slabGeo.rotateX(Math.PI / 2);
  // After rotateX(PI/2), depth goes from y = 0 down to y = -0.42; lift to y = 4.44 so it rests flush on y = 4.00
  slabGeo.translate(0, 4.44, 0);
  const roofSlab = shadow(new THREE.Mesh(slabGeo, rConcrete), true, true);
  roofGroup.add(roofSlab);

  // Warm cedar wood soffit lining underneath the entire concrete roof overhang
  const soffitGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 0.04,
    bevelEnabled: false,
    curveSegments: 8,
  });
  soffitGeo.rotateX(Math.PI / 2);
  soffitGeo.translate(0, 4.0, 0);
  const soffit = new THREE.Mesh(soffitGeo, rCedar);
  soffit.receiveShadow = true;
  roofGroup.add(soffit);

  // Skylight dark-steel raised curb, mullions & clear glass
  const skCx = 0.05;
  const skCz = -0.95;
  const skW = 3.8;
  const skD = 2.4;
  for (const dz of [-skD / 2, skD / 2]) {
    const curb = shadow(new THREE.Mesh(new THREE.BoxGeometry(skW + 0.16, 0.22, 0.1), rSteel));
    curb.position.set(skCx, 4.52, skCz + dz);
    roofGroup.add(curb);
  }
  for (const dx of [-skW / 2, skW / 2]) {
    const curb = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, skD + 0.16), rSteel));
    curb.position.set(skCx + dx, 4.52, skCz);
    roofGroup.add(curb);
  }
  for (const mx of [-0.58, 0.68]) {
    const bar = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, skD), rSteel));
    bar.position.set(mx, 4.56, skCz);
    roofGroup.add(bar);
  }
  const skGlass = new THREE.Mesh(new THREE.BoxGeometry(skW, 0.03, skD), rGlass);
  skGlass.position.set(skCx, 4.59, skCz);
  roofGroup.add(skGlass);

  // Slim recessed dark-bronze perimeter roof parapet coping
  for (const dz of [-4.52, 2.82]) {
    const p = shadow(new THREE.Mesh(new THREE.BoxGeometry(9.7, 0.18, 0.14), rConcreteDark));
    p.position.set(0, 4.54, dz);
    roofGroup.add(p);
  }
  for (const dx of [-4.92, 4.92]) {
    const p = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 7.2), rConcreteDark));
    p.position.set(dx, 4.54, -0.85);
    roofGroup.add(p);
  }

  // Lush insulated green rooftop moss & sedum planter on west side of roof
  const planterFrame = shadow(new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.2, 5.1), rSteel));
  planterFrame.position.set(-3.45, 4.56, -1.0);
  roofGroup.add(planterFrame);
  const planterSoil = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.18, 4.94), rSoil);
  planterSoil.position.set(-3.45, 4.58, -1.0);
  roofGroup.add(planterSoil);
  const mossCoords: Array<[number, number, number, number, THREE.Material]> = [
    [-3.45, -2.5, 0.72, 0.22, rMoss],
    [-3.7, -1.4, 0.62, 0.18, rLeaf],
    [-3.1, -1.1, 0.58, 0.2, rMoss],
    [-3.55, 0.0, 0.78, 0.24, rLeafSage],
    [-3.2, 0.9, 0.6, 0.18, rMoss],
    [-3.75, 0.85, 0.45, 0.16, rLeaf],
    [-3.4, -0.45, 0.5, 0.22, rLeaf],
  ];
  for (const [mx, mz, mr, mh, mm] of mossCoords) {
    const mound = shadow(new THREE.Mesh(new THREE.SphereGeometry(mr, 12, 8), mm));
    mound.scale.set(1, mh / mr, 1.15);
    mound.position.set(mx, 4.66, mz);
    roofGroup.add(mound);
  }

  // Exposed interior structural steel ceiling I-beams (gives crisp metal + wood interior contrast!)
  for (const bz of [-2.45, 0.65]) {
    const beam = shadow(new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.14, 0.11), rSteel), false, true);
    beam.position.set(0, 3.9, bz);
    roofGroup.add(beam);
  }

  // Twin spun-copper pendant lamps suspended over the kitchen island (attached to roof so they lift away cleanly)
  const pendantGlowMat = makeRoofMat(
    new THREE.MeshStandardMaterial({
      color: '#fff1d1',
      emissive: '#ffbc61',
      emissiveIntensity: 0.95,
      roughness: 0.2,
    })
  );
  emissiveWarmMats.push(pendantGlowMat);

  for (const px of [-1.8, -0.9]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.55, 6), rSteel);
    cord.position.set(px, 3.22, -1.45);
    roofGroup.add(cord);
    const shade = shadow(
      new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.17, 20, 1, false), rCopper),
      false,
      false
    );
    shade.position.set(px, 2.42, -1.45);
    roofGroup.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), pendantGlowMat);
    bulb.position.set(px, 2.34, -1.45);
    roofGroup.add(bulb);
    const brassCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.05, 10), rBrass);
    brassCollar.position.set(px, 2.52, -1.45);
    roofGroup.add(brassCollar);
  }

  // Insulated brushed-steel chimney flue rising above cast-iron stove (x = 3.25, z = -2.85)
  const flueUpper = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 1.95, 16), rChrome));
  flueUpper.position.set(3.25, 4.95, -2.85);
  roofGroup.add(flueUpper);
  const flueCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.12, 16), rSteel);
  flueCollar.position.set(3.25, 4.5, -2.85);
  roofGroup.add(flueCollar);
  const flueBridge = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 14), rSteel);
  flueBridge.position.set(3.25, 3.98, -2.85);
  roofGroup.add(flueBridge);
  const flueCap = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.12, 16), rSteel));
  flueCap.position.set(3.25, 6.03, -2.85);
  roofGroup.add(flueCap);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.14, 5), rSteel);
    strut.position.set(3.25 + Math.cos(a) * 0.1, 5.95, -2.85 + Math.sin(a) * 0.1);
    roofGroup.add(strut);
  }

  // Subtle exterior stainless steel heat-recovery vent on west wall (reinforces insulated thermal design)
  const hrvVent = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14), mats.brushedSteel));
  hrvVent.rotation.z = Math.PI / 2;
  hrvVent.position.set(-4.43, 3.25, 1.25);
  houseGroup.add(hrvVent);

  // --- 7. Outdoor navigation obstacles for house & deck ---
  // Keep outdoor animals outside the concrete house walls (they can enjoy the lawn & stroll near deck!)
  obstacles.push({
    kind: 'box',
    x: 0.0,
    z: -1.0,
    hx: 4.95,
    hz: 3.65,
    zone: 'outdoor',
  });
  // Keep outdoor animals from clipping up inside the side of the raised deck step
  obstacles.push({
    kind: 'box',
    x: 0.4,
    z: 3.15,
    hx: 5.15,
    hz: 1.45,
    zone: 'outdoor',
  });
  obstacles.push({
    kind: 'box',
    x: 5.1,
    z: -0.45,
    hx: 1.05,
    hz: 2.85,
    zone: 'outdoor',
  });

  return {
    houseGroup,
    roofGroup,
    roofFadeMaterials,
    interactables,
    obstacles,
    emissiveWarmMats,
    pendantLightAnchor: new THREE.Vector3(-1.35, 2.2, -1.45),
    chimneyTip: new THREE.Vector3(3.25, 6.18, -2.85),
    eaveAnchors: {
      sw: new THREE.Vector3(-4.85, 4.02, 2.75),
      se: new THREE.Vector3(4.85, 4.02, 2.75),
      ne: new THREE.Vector3(4.85, 4.02, -3.6),
      sMid: new THREE.Vector3(0.1, 4.02, 2.75),
    },
    slidingDoorRef: { isOpen: () => slidingDoorOpen },
  };
}
