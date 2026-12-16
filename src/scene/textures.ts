import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface ProceduralTextures {
  concreteMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  oakFloorMap: THREE.CanvasTexture;
  oakFloorBump: THREE.CanvasTexture;
  walnutSlatMap: THREE.CanvasTexture;
  walnutSlatBump: THREE.CanvasTexture;
  deckWoodMap: THREE.CanvasTexture;
  brushedMetalBump: THREE.CanvasTexture;
  rugMap: THREE.CanvasTexture;
  grassGroundMap: THREE.CanvasTexture;
  art1Map: THREE.CanvasTexture;
  art2Map: THREE.CanvasTexture;
  spriteSoft: THREE.CanvasTexture;
  spriteHeart: THREE.CanvasTexture;
  spriteSparkle: THREE.CanvasTexture;
  spriteLeaf: THREE.CanvasTexture;
  spriteSleep: THREE.CanvasTexture;
  dispose: () => void;
}

function configureRepeat(
  tex: THREE.CanvasTexture,
  rx: number,
  ry: number,
  isColor = true
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(): ProceduralTextures {
  const all: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    all.push(t);
    return t;
  };

  // 1. Warm architectural concrete (清水模) with subtle formwork seams & tie-rod dimples
  const [cCol, cc] = makeCanvas(512, 512);
  const [cBmp, cb] = makeCanvas(512, 512);
  const randC = seededRandom(104729);
  cc.fillStyle = '#c4bbb0';
  cc.fillRect(0, 0, 512, 512);
  cb.fillStyle = '#808080';
  cb.fillRect(0, 0, 512, 512);

  // Soft tonal mineral mottling
  for (let i = 0; i < 420; i++) {
    const x = randC() * 512;
    const y = randC() * 512;
    const r = 12 + randC() * 58;
    const delta = (randC() - 0.5) * 20;
    const g = cc.createRadialGradient(x, y, 0, x, y, r);
    const v = Math.round(188 + delta);
    g.addColorStop(0, `rgba(${v + 4}, ${v}, ${v - 8}, 0.13)`);
    g.addColorStop(1, `rgba(${v + 4}, ${v}, ${v - 8}, 0)`);
    cc.fillStyle = g;
    cc.fillRect(x - r, y - r, r * 2, r * 2);

    const bv = Math.round(128 + delta * 1.4);
    const gb = cb.createRadialGradient(x, y, 0, x, y, r);
    gb.addColorStop(0, `rgba(${bv},${bv},${bv},0.16)`);
    gb.addColorStop(1, `rgba(${bv},${bv},${bv},0)`);
    cb.fillStyle = gb;
    cb.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Fine mineral speckles
  for (let i = 0; i < 4500; i++) {
    const x = randC() * 512;
    const y = randC() * 512;
    const light = randC() > 0.5;
    cc.fillStyle = light ? 'rgba(235,228,218,0.14)' : 'rgba(110,104,96,0.12)';
    cc.fillRect(x, y, 1.5, 1.5);
  }

  // Subtle formwork panel grid (2x2)
  cc.strokeStyle = 'rgba(105, 98, 90, 0.24)';
  cc.lineWidth = 2;
  cb.strokeStyle = 'rgba(55, 55, 55, 0.55)';
  cb.lineWidth = 2;
  for (const p of [0, 256]) {
    cc.beginPath();
    cc.moveTo(p, 0);
    cc.lineTo(p, 512);
    cc.moveTo(0, p);
    cc.lineTo(512, p);
    cc.stroke();
    cb.beginPath();
    cb.moveTo(p, 0);
    cb.lineTo(p, 512);
    cb.moveTo(0, p);
    cb.lineTo(512, p);
    cb.stroke();
  }

  // Iconic architectural concrete tie-rod cones (P-cones)
  const coneOffsets = [56, 200, 312, 456];
  for (const cx of coneOffsets) {
    for (const cy of coneOffsets) {
      const grad = cc.createRadialGradient(cx - 1.5, cy - 1.5, 0.5, cx, cy, 6.5);
      grad.addColorStop(0, 'rgba(92, 85, 78, 0.65)');
      grad.addColorStop(0.75, 'rgba(142, 134, 125, 0.32)');
      grad.addColorStop(1, 'rgba(142, 134, 125, 0)');
      cc.fillStyle = grad;
      cc.beginPath();
      cc.arc(cx, cy, 6.5, 0, Math.PI * 2);
      cc.fill();

      cb.fillStyle = 'rgba(40,40,40,0.65)';
      cb.beginPath();
      cb.arc(cx, cy, 4.5, 0, Math.PI * 2);
      cb.fill();
    }
  }

  const concreteMap = track(configureRepeat(new THREE.CanvasTexture(cCol), 1.6, 1.0, true));
  const concreteBump = track(configureRepeat(new THREE.CanvasTexture(cBmp), 1.6, 1.0, false));

  // 2. Warm honey-oak plank wood floor
  const [oCol, oc] = makeCanvas(512, 512);
  const [oBmp, ob] = makeCanvas(512, 512);
  const randO = seededRandom(55109);
  const planks = 8;
  const plankH = 512 / planks;
  for (let row = 0; row < planks; row++) {
    const y0 = row * plankH;
    const joint = ((row * 173 + 90) % 420) + 46;
    const segs = [
      [0, joint],
      [joint, 512],
    ];
    for (const [x0, x1] of segs) {
      const tone = (randO() - 0.5) * 18;
      const r = Math.round(189 + tone);
      const g = Math.round(145 + tone * 0.85);
      const b = Math.round(98 + tone * 0.65);
      oc.fillStyle = `rgb(${r},${g},${b})`;
      oc.fillRect(x0, y0, x1 - x0, plankH);

      ob.fillStyle = `rgb(${130 + Math.round(tone * 0.4)},${130 + Math.round(tone * 0.4)},${130 + Math.round(tone * 0.4)})`;
      ob.fillRect(x0, y0, x1 - x0, plankH);

      // Subtle elongated wood grain lines
      for (let l = 0; l < 18; l++) {
        const ly = y0 + 2 + randO() * (plankH - 4);
        oc.strokeStyle =
          randO() > 0.45 ? 'rgba(118, 78, 42, 0.14)' : 'rgba(222, 182, 132, 0.12)';
        oc.lineWidth = 0.8 + randO() * 1.4;
        oc.beginPath();
        oc.moveTo(x0, ly);
        oc.bezierCurveTo(
          x0 + (x1 - x0) * 0.33,
          ly + (randO() - 0.5) * 6,
          x0 + (x1 - x0) * 0.66,
          ly + (randO() - 0.5) * 6,
          x1,
          ly
        );
        oc.stroke();
      }
      // Plank seam
      oc.strokeStyle = 'rgba(78, 52, 28, 0.42)';
      oc.lineWidth = 1.5;
      oc.strokeRect(x0 + 0.5, y0 + 0.5, x1 - x0 - 1, plankH - 1);
      ob.strokeStyle = 'rgba(40, 40, 40, 0.85)';
      ob.lineWidth = 2;
      ob.strokeRect(x0 + 0.5, y0 + 0.5, x1 - x0 - 1, plankH - 1);
    }
  }
  const oakFloorMap = track(configureRepeat(new THREE.CanvasTexture(oCol), 2.8, 2.1, true));
  const oakFloorBump = track(configureRepeat(new THREE.CanvasTexture(oBmp), 2.8, 2.1, false));

  // 3. Fluted walnut/cedar vertical timber slats (acoustic insulated inner lining)
  const [wCol, wc] = makeCanvas(256, 256);
  const [wBmp, wb] = makeCanvas(256, 256);
  const randW = seededRandom(88421);
  const slatCount = 16;
  const slatW = 256 / slatCount;
  for (let i = 0; i < slatCount; i++) {
    const x = i * slatW;
    const tone = (randW() - 0.5) * 16;
    // Dark acoustic felt recess
    wc.fillStyle = '#312720';
    wc.fillRect(x, 0, slatW, 256);
    wb.fillStyle = '#262626';
    wb.fillRect(x, 0, slatW, 256);
    // Warm cedar slat face
    const grad = wc.createLinearGradient(x + 2, 0, x + slatW - 2, 0);
    grad.addColorStop(0, `rgb(${128 + tone}, ${86 + tone * 0.7}, ${54 + tone * 0.5})`);
    grad.addColorStop(0.5, `rgb(${158 + tone}, ${109 + tone * 0.75}, ${70 + tone * 0.55})`);
    grad.addColorStop(1, `rgb(${118 + tone}, ${78 + tone * 0.7}, ${49 + tone * 0.5})`);
    wc.fillStyle = grad;
    wc.fillRect(x + 2, 0, slatW - 4, 256);

    wb.fillStyle = '#dcdcdc';
    wb.fillRect(x + 2, 0, slatW - 4, 256);
  }
  const walnutSlatMap = track(configureRepeat(new THREE.CanvasTexture(wCol), 4.5, 1.5, true));
  const walnutSlatBump = track(configureRepeat(new THREE.CanvasTexture(wBmp), 4.5, 1.5, false));

  // 4. Exterior weathered cedar deck wood
  const [dCol, dc] = makeCanvas(256, 256);
  const randD = seededRandom(3301);
  const dPlanks = 8;
  const dH = 256 / dPlanks;
  for (let i = 0; i < dPlanks; i++) {
    const t = (randD() - 0.5) * 16;
    dc.fillStyle = `rgb(${156 + t}, ${118 + t * 0.8}, ${82 + t * 0.6})`;
    dc.fillRect(0, i * dH, 256, dH - 2);
    dc.fillStyle = '#4e3a28';
    dc.fillRect(0, (i + 1) * dH - 2, 256, 2);
  }
  const deckWoodMap = track(configureRepeat(new THREE.CanvasTexture(dCol), 3.2, 1.8, true));

  // 5. Brushed stainless steel fine horizontal grain bump
  const [mBmp, mb] = makeCanvas(256, 256);
  const randM = seededRandom(7712);
  mb.fillStyle = '#808080';
  mb.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const v = Math.round(108 + randM() * 44);
    mb.fillStyle = `rgb(${v},${v},${v})`;
    mb.fillRect(0, y, 256, 1);
  }
  const brushedMetalBump = track(configureRepeat(new THREE.CanvasTexture(mBmp), 2, 2, false));

  // 6. Cozy woven cream-terracotta-sage wool rug
  const [rCol, rc] = makeCanvas(256, 256);
  rc.fillStyle = '#ece1cf';
  rc.fillRect(0, 0, 256, 256);
  // Subtle weave
  rc.fillStyle = 'rgba(182, 162, 136, 0.2)';
  for (let y = 0; y < 256; y += 4) rc.fillRect(0, y, 256, 1.5);
  for (let x = 0; x < 256; x += 6) rc.fillRect(x, 0, 1.2, 256);
  // Warm geometric minimalist bands & arch motif
  rc.fillStyle = '#c97b5d';
  rc.fillRect(18, 22, 220, 14);
  rc.fillRect(18, 220, 220, 14);
  rc.fillStyle = '#7e937d';
  rc.fillRect(18, 44, 220, 6);
  rc.fillRect(18, 206, 220, 6);
  rc.strokeStyle = '#b48a5a';
  rc.lineWidth = 4;
  rc.strokeRect(18, 18, 220, 220);
  // Center organic oval
  rc.fillStyle = 'rgba(201, 123, 93, 0.28)';
  rc.beginPath();
  rc.ellipse(128, 128, 62, 40, 0, 0, Math.PI * 2);
  rc.fill();
  const rugMap = track(new THREE.CanvasTexture(rCol));
  rugMap.colorSpace = THREE.SRGBColorSpace;

  // 7. Soft sunlit meadow ground texture
  const [gCol, gc] = makeCanvas(512, 512);
  const randG = seededRandom(99401);
  gc.fillStyle = '#7ea664';
  gc.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 650; i++) {
    const x = randG() * 512;
    const y = randG() * 512;
    const r = 14 + randG() * 54;
    const warm = randG() > 0.5;
    const grad = gc.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, warm ? 'rgba(148, 178, 102, 0.18)' : 'rgba(98, 138, 78, 0.18)');
    grad.addColorStop(1, 'rgba(126, 166, 100, 0)');
    gc.fillStyle = grad;
    gc.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const grassGroundMap = track(configureRepeat(new THREE.CanvasTexture(gCol), 7, 7, true));

  // 8. Minimalist botanical framed wall artworks
  const [a1, ac1] = makeCanvas(192, 256);
  ac1.fillStyle = '#f2eadc';
  ac1.fillRect(0, 0, 192, 256);
  ac1.fillStyle = '#d48a6a';
  ac1.beginPath();
  ac1.arc(106, 98, 42, 0, Math.PI * 2);
  ac1.fill();
  ac1.fillStyle = '#4e6c54';
  ac1.beginPath();
  ac1.ellipse(76, 152, 22, 48, -0.35, 0, Math.PI * 2);
  ac1.fill();
  ac1.fillStyle = '#6f8f6f';
  ac1.beginPath();
  ac1.ellipse(112, 168, 18, 36, 0.4, 0, Math.PI * 2);
  ac1.fill();
  const art1Map = track(new THREE.CanvasTexture(a1));
  art1Map.colorSpace = THREE.SRGBColorSpace;

  const [a2, ac2] = makeCanvas(256, 192);
  ac2.fillStyle = '#ece5d8';
  ac2.fillRect(0, 0, 256, 192);
  ac2.fillStyle = '#738c84';
  ac2.beginPath();
  ac2.moveTo(0, 192);
  ac2.quadraticCurveTo(75, 92, 150, 145);
  ac2.quadraticCurveTo(205, 86, 256, 130);
  ac2.lineTo(256, 192);
  ac2.fill();
  ac2.fillStyle = '#d9b574';
  ac2.beginPath();
  ac2.arc(180, 62, 22, 0, Math.PI * 2);
  ac2.fill();
  const art2Map = track(new THREE.CanvasTexture(a2));
  art2Map.colorSpace = THREE.SRGBColorSpace;

  // 9. Particle sprites
  const [ss, ssc] = makeCanvas(64, 64);
  const sg = ssc.createRadialGradient(32, 32, 2, 32, 32, 30);
  sg.addColorStop(0, 'rgba(255,255,255,1)');
  sg.addColorStop(0.4, 'rgba(255,255,255,0.65)');
  sg.addColorStop(1, 'rgba(255,255,255,0)');
  ssc.fillStyle = sg;
  ssc.fillRect(0, 0, 64, 64);
  const spriteSoft = track(new THREE.CanvasTexture(ss));

  const [sh, shc] = makeCanvas(64, 64);
  shc.fillStyle = '#ffffff';
  shc.beginPath();
  shc.moveTo(32, 54);
  shc.bezierCurveTo(10, 38, 8, 16, 22, 12);
  shc.bezierCurveTo(28, 10, 32, 18, 32, 18);
  shc.bezierCurveTo(32, 18, 36, 10, 42, 12);
  shc.bezierCurveTo(56, 16, 54, 38, 32, 54);
  shc.fill();
  const spriteHeart = track(new THREE.CanvasTexture(sh));

  const [sp, spc] = makeCanvas(64, 64);
  spc.fillStyle = '#ffffff';
  spc.beginPath();
  spc.moveTo(32, 4);
  spc.quadraticCurveTo(34, 30, 60, 32);
  spc.quadraticCurveTo(34, 34, 32, 60);
  spc.quadraticCurveTo(30, 34, 4, 32);
  spc.quadraticCurveTo(30, 30, 32, 4);
  spc.fill();
  const spriteSparkle = track(new THREE.CanvasTexture(sp));

  const [sl, slc] = makeCanvas(64, 64);
  slc.fillStyle = '#ffffff';
  slc.beginPath();
  slc.ellipse(32, 32, 14, 26, 0.3, 0, Math.PI * 2);
  slc.fill();
  const spriteLeaf = track(new THREE.CanvasTexture(sl));

  const [sz, szc] = makeCanvas(64, 64);
  szc.fillStyle = '#ffffff';
  szc.font = 'bold 40px sans-serif';
  szc.textAlign = 'center';
  szc.textBaseline = 'middle';
  szc.fillText('z', 32, 34);
  const spriteSleep = track(new THREE.CanvasTexture(sz));

  return {
    concreteMap,
    concreteBump,
    oakFloorMap,
    oakFloorBump,
    walnutSlatMap,
    walnutSlatBump,
    deckWoodMap,
    brushedMetalBump,
    rugMap,
    grassGroundMap,
    art1Map,
    art2Map,
    spriteSoft,
    spriteHeart,
    spriteSparkle,
    spriteLeaf,
    spriteSleep,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
