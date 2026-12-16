import * as THREE from 'three';
import type { LightingMood } from './types';

interface MoodPalette {
  skyTop: THREE.Color;
  skyMid: THREE.Color;
  skyHorizon: THREE.Color;
  fog: THREE.Color;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunPos: THREE.Vector3;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  interiorFill: number;
  warmEmissive: number;
  nightFactor: number;
  exposure: number;
  cloudColor: THREE.Color;
}

const MOODS: Record<LightingMood, MoodPalette> = {
  morning: {
    skyTop: new THREE.Color('#6ea9dc'),
    skyMid: new THREE.Color('#b4d7ee'),
    skyHorizon: new THREE.Color('#f7efe0'),
    fog: new THREE.Color('#e8e7db'),
    sunColor: new THREE.Color('#fff2d9'),
    sunIntensity: 2.35,
    sunPos: new THREE.Vector3(16, 20, 14),
    hemiSky: new THREE.Color('#d2e8ff'),
    hemiGround: new THREE.Color('#8a9672'),
    hemiIntensity: 0.95,
    interiorFill: 1.1,
    warmEmissive: 0.55,
    nightFactor: 0.0,
    exposure: 1.06,
    cloudColor: new THREE.Color('#fffdf8'),
  },
  dusk: {
    skyTop: new THREE.Color('#3e5587'),
    skyMid: new THREE.Color('#b87872'),
    skyHorizon: new THREE.Color('#ffc485'),
    fog: new THREE.Color('#e8b288'),
    sunColor: new THREE.Color('#ffaa5c'),
    sunIntensity: 2.05,
    sunPos: new THREE.Vector3(-19, 8.5, 13),
    hemiSky: new THREE.Color('#f7b594'),
    hemiGround: new THREE.Color('#5a4e46'),
    hemiIntensity: 0.72,
    interiorFill: 2.1,
    warmEmissive: 1.25,
    nightFactor: 0.48,
    exposure: 1.02,
    cloudColor: new THREE.Color('#ffd3ae'),
  },
  night: {
    skyTop: new THREE.Color('#0c1428'),
    skyMid: new THREE.Color('#192848'),
    skyHorizon: new THREE.Color('#2d3e62'),
    fog: new THREE.Color('#1e2c48'),
    sunColor: new THREE.Color('#9ec4ff'),
    sunIntensity: 0.68,
    sunPos: new THREE.Vector3(-12, 18, 15),
    hemiSky: new THREE.Color('#476294'),
    hemiGround: new THREE.Color('#232a36'),
    hemiIntensity: 0.42,
    interiorFill: 3.1,
    warmEmissive: 1.9,
    nightFactor: 1.0,
    exposure: 1.08,
    cloudColor: new THREE.Color('#44567a'),
  },
};

export interface EnvironmentController {
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  interiorFillLight: THREE.PointLight;
  fog: THREE.Fog;
  setMood: (mood: LightingMood) => void;
  getMood: () => LightingMood;
  getNightFactor: () => number;
  update: (
    dt: number,
    elapsed: number,
    renderer: THREE.WebGLRenderer,
    warmEmissiveMats: THREE.MeshStandardMaterial[]
  ) => void;
}

export function createEnvironment(scene: THREE.Scene, isMobile: boolean): EnvironmentController {
  let currentMood: LightingMood = 'morning';
  let nightFactor = 0;

  const fog = new THREE.Fog(MOODS.morning.fog.clone(), 28, 72);
  scene.fog = fog;
  scene.background = MOODS.morning.skyHorizon.clone();

  // Soft gradient sky dome shader with sun halo & twinkling procedural stars at night
  const skyUniforms = {
    uTop: { value: MOODS.morning.skyTop.clone() },
    uMid: { value: MOODS.morning.skyMid.clone() },
    uHorizon: { value: MOODS.morning.skyHorizon.clone() },
    uSunDir: { value: MOODS.morning.sunPos.clone().normalize() },
    uSunColor: { value: MOODS.morning.sunColor.clone() },
    uNight: { value: 0 },
    uTime: { value: 0 },
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uNight;
      uniform float uTime;
      varying vec3 vDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uTop, smoothstep(0.28, 0.85, h));

        // Soft glowing sun / moon disc + halo
        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunAmt, 14.0) * 0.28;
        col += uSunColor * smoothstep(0.9965, 0.9988, sunAmt) * 0.95;

        // Subtle twinkling night stars
        if (uNight > 0.2 && d.y > 0.08) {
          vec3 cell = floor(d * 130.0);
          float n = hash(cell);
          if (n > 0.992) {
            float twinkle = 0.55 + 0.45 * sin(uTime * 3.0 + n * 240.0);
            float starVis = smoothstep(0.2, 0.85, uNight) * smoothstep(0.08, 0.35, d.y);
            col += vec3(0.95, 0.97, 1.0) * twinkle * starVis * 0.9;
          }
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(85, 28, 18), skyMat);
  scene.add(skyDome);

  // Soft fluffy stylized drifting clouds
  const cloudMat = new THREE.MeshBasicMaterial({
    color: MOODS.morning.cloudColor.clone(),
    transparent: true,
    opacity: 0.78,
    fog: false,
  });
  const clouds: Array<{ group: THREE.Group; speed: number; baseZ: number }> = [];
  const puffGeo = new THREE.SphereGeometry(1, 10, 8);
  for (let i = 0; i < 8; i++) {
    const cg = new THREE.Group();
    const parts = 3 + (i % 3);
    for (let k = 0; k < parts; k++) {
      const m = new THREE.Mesh(puffGeo, cloudMat);
      const r = k === 1 ? 2.8 : 1.7 + (k % 2) * 0.7;
      m.scale.set(r * 1.35, r * 0.62, r * 0.95);
      m.position.set((k - (parts - 1) / 2) * 2.1, k === 1 ? 0.55 : 0, (k % 2 - 0.5) * 0.7);
      cg.add(m);
    }
    const cx = -42 + i * 12;
    const cz = -28 - (i % 3) * 11 + (i % 2) * 44;
    const cy = 19 + (i % 3) * 3.2;
    cg.position.set(cx, cy, cz);
    scene.add(cg);
    clouds.push({ group: cg, speed: 0.45 + (i % 4) * 0.16, baseZ: cz });
  }

  // Soft sky-ground hemisphere bounce
  const hemiLight = new THREE.HemisphereLight(
    MOODS.morning.hemiSky.clone(),
    MOODS.morning.hemiGround.clone(),
    MOODS.morning.hemiIntensity
  );
  scene.add(hemiLight);

  // Primary shadow-casting Sun / Moon directional light
  const sunLight = new THREE.DirectionalLight(MOODS.morning.sunColor.clone(), MOODS.morning.sunIntensity);
  sunLight.position.copy(MOODS.morning.sunPos);
  sunLight.castShadow = true;
  const mapSize = isMobile ? 1024 : 2048;
  sunLight.shadow.mapSize.set(mapSize, mapSize);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 62;
  const d = 17.5;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.032;
  sunLight.shadow.radius = 2.8;
  scene.add(sunLight);

  // Warm soft interior ambient refuge glow (non-shadow-casting for blazing 60fps)
  const interiorFillLight = new THREE.PointLight('#ffd299', MOODS.morning.interiorFill, 10.5, 1.55);
  interiorFillLight.position.set(0.0, 2.75, -1.2);
  scene.add(interiorFillLight);

  // Subtle reusable scratch vector
  const curSunPos = MOODS.morning.sunPos.clone();

  return {
    sunLight,
    hemiLight,
    interiorFillLight,
    fog,
    setMood: (mood) => {
      currentMood = mood;
    },
    getMood: () => currentMood,
    getNightFactor: () => nightFactor,
    update: (dt, elapsed, renderer, warmEmissiveMats) => {
      const target = MOODS[currentMood];
      const k = Math.min(1, dt * 2.4);

      skyUniforms.uTop.value.lerp(target.skyTop, k);
      skyUniforms.uMid.value.lerp(target.skyMid, k);
      skyUniforms.uHorizon.value.lerp(target.skyHorizon, k);
      skyUniforms.uSunColor.value.lerp(target.sunColor, k);
      skyUniforms.uTime.value = elapsed;

      fog.color.lerp(target.fog, k);
      cloudMat.color.lerp(target.cloudColor, k);
      cloudMat.opacity = 0.78 - nightFactor * 0.36;

      sunLight.color.lerp(target.sunColor, k);
      sunLight.intensity += (target.sunIntensity - sunLight.intensity) * k;

      curSunPos.lerp(target.sunPos, k);
      // Gentle living sunlight drift so shadows softly breathe
      sunLight.position.set(
        curSunPos.x + Math.sin(elapsed * 0.08) * 1.4,
        curSunPos.y + Math.cos(elapsed * 0.06) * 0.45,
        curSunPos.z + Math.cos(elapsed * 0.08) * 1.2
      );
      skyUniforms.uSunDir.value.copy(sunLight.position).normalize();

      hemiLight.color.lerp(target.hemiSky, k);
      hemiLight.groundColor.lerp(target.hemiGround, k);
      hemiLight.intensity += (target.hemiIntensity - hemiLight.intensity) * k;

      interiorFillLight.intensity += (target.interiorFill - interiorFillLight.intensity) * k;
      nightFactor += (target.nightFactor - nightFactor) * k;
      skyUniforms.uNight.value = nightFactor;
      renderer.toneMappingExposure += (target.exposure - renderer.toneMappingExposure) * k;

      for (const wm of warmEmissiveMats) {
        wm.emissiveIntensity += (target.warmEmissive - wm.emissiveIntensity) * k;
      }

      // Gently drift clouds across the sky
      for (const c of clouds) {
        c.group.position.x += c.speed * dt;
        if (c.group.position.x > 48) c.group.position.x = -48;
      }
    },
  };
}
