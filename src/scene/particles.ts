import * as THREE from 'three';
import type { ProceduralTextures } from './textures';
import type { ParticleKind } from './types';

interface Particle {
  active: boolean;
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
  gravity: number;
  wobbleAmp: number;
  wobbleFreq: number;
  phase: number;
  baseOpacity: number;
}

export class CozyParticles {
  public readonly group = new THREE.Group();
  private pool: Particle[] = [];
  private cursor = 0;
  private textures: Record<ParticleKind, THREE.Texture>;

  // Dedicated ambient fireflies for dusk & night
  private fireflyPoints: THREE.Points;
  private fireflyMat: THREE.PointsMaterial;
  private fireflyBase: Float32Array;
  private fireflyCount = 42;

  constructor(tex: ProceduralTextures) {
    this.group.name = 'Particles';
    this.textures = {
      heart: tex.spriteHeart,
      sparkle: tex.spriteSparkle,
      leaf: tex.spriteLeaf,
      petal: tex.spriteLeaf,
      spore: tex.spriteSoft,
      seed: tex.spriteSoft,
      smoke: tex.spriteSoft,
      steam: tex.spriteSoft,
      dust: tex.spriteSoft,
      sleep: tex.spriteSleep,
    };

    const MAX = 140;
    for (let i = 0; i < MAX; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex.spriteSoft,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.group.add(sprite);
      this.pool.push({
        active: false,
        sprite,
        vel: new THREE.Vector3(),
        age: 0,
        life: 1,
        startScale: 0.2,
        endScale: 0.2,
        gravity: 0,
        wobbleAmp: 0,
        wobbleFreq: 3,
        phase: 0,
        baseOpacity: 1,
      });
    }

    // Fireflies drifting smoothly through the garden at dusk & night
    const positions = new Float32Array(this.fireflyCount * 3);
    this.fireflyBase = new Float32Array(this.fireflyCount * 3);
    for (let i = 0; i < this.fireflyCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 4.2 + Math.random() * 9.5;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = 0.65 + Math.random() * 2.8;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      this.fireflyBase[i * 3] = x;
      this.fireflyBase[i * 3 + 1] = y;
      this.fireflyBase[i * 3 + 2] = z;
    }
    const fGeo = new THREE.BufferGeometry();
    fGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.fireflyMat = new THREE.PointsMaterial({
      map: tex.spriteSoft,
      color: '#ffe47a',
      size: 0.34,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    this.fireflyPoints = new THREE.Points(fGeo, this.fireflyMat);
    this.group.add(this.fireflyPoints);
  }

  public spawn = (kind: ParticleKind, origin: THREE.Vector3, count = 1): void => {
    for (let i = 0; i < count; i++) {
      const p = this.pool[this.cursor];
      this.cursor = (this.cursor + 1) % this.pool.length;
      const mat = p.sprite.material as THREE.SpriteMaterial;
      mat.map = this.textures[kind];
      mat.blending = kind === 'spore' || kind === 'sparkle' ? THREE.AdditiveBlending : THREE.NormalBlending;
      p.active = true;
      p.age = 0;
      p.phase = Math.random() * Math.PI * 2;
      p.sprite.visible = true;
      p.sprite.position.set(
        origin.x + (Math.random() - 0.5) * 0.35,
        origin.y + (Math.random() - 0.5) * 0.2,
        origin.z + (Math.random() - 0.5) * 0.35
      );

      switch (kind) {
        case 'heart':
          mat.color.set(Math.random() > 0.4 ? '#ff7b93' : '#ff9eb0');
          p.vel.set((Math.random() - 0.5) * 0.55, 0.85 + Math.random() * 0.45, (Math.random() - 0.5) * 0.55);
          p.life = 1.05 + Math.random() * 0.35;
          p.startScale = 0.14;
          p.endScale = 0.34;
          p.gravity = 0.1;
          p.wobbleAmp = 0.35;
          p.wobbleFreq = 5.5;
          p.baseOpacity = 0.96;
          break;
        case 'sparkle':
          mat.color.set(Math.random() > 0.5 ? '#ffe382' : '#fff7d1');
          p.vel.set((Math.random() - 0.5) * 1.1, 0.55 + Math.random() * 0.7, (Math.random() - 0.5) * 1.1);
          p.life = 0.75 + Math.random() * 0.35;
          p.startScale = 0.22;
          p.endScale = 0.04;
          p.gravity = -0.35;
          p.wobbleAmp = 0.15;
          p.wobbleFreq = 7;
          p.baseOpacity = 0.95;
          break;
        case 'leaf':
          mat.color.set(Math.random() > 0.4 ? '#72b858' : '#a3d165');
          p.vel.set((Math.random() - 0.5) * 1.1, 0.45 + Math.random() * 0.55, (Math.random() - 0.5) * 1.1);
          p.life = 1.35 + Math.random() * 0.5;
          p.startScale = 0.2;
          p.endScale = 0.14;
          p.gravity = -0.75;
          p.wobbleAmp = 0.65;
          p.wobbleFreq = 4.2;
          p.baseOpacity = 0.9;
          break;
        case 'petal':
          mat.color.set(Math.random() > 0.4 ? '#ffc7d6' : '#ffe3ea');
          p.vel.set(0.32 + Math.random() * 0.35, -0.35 - Math.random() * 0.2, 0.18 + Math.random() * 0.3);
          p.life = 4.2 + Math.random() * 2.0;
          p.startScale = 0.18;
          p.endScale = 0.15;
          p.gravity = -0.05;
          p.wobbleAmp = 0.55;
          p.wobbleFreq = 2.1;
          p.baseOpacity = 0.88;
          break;
        case 'spore':
          mat.color.set(Math.random() > 0.45 ? '#6effe4' : '#ffe27a');
          p.vel.set((Math.random() - 0.5) * 0.9, 0.55 + Math.random() * 0.65, (Math.random() - 0.5) * 0.9);
          p.life = 1.6 + Math.random() * 0.8;
          p.startScale = 0.22;
          p.endScale = 0.08;
          p.gravity = 0.08;
          p.wobbleAmp = 0.45;
          p.wobbleFreq = 3.2;
          p.baseOpacity = 0.95;
          break;
        case 'seed':
          mat.color.set('#ffffff');
          p.vel.set(0.55 + Math.random() * 0.6, 0.35 + Math.random() * 0.45, (Math.random() - 0.5) * 0.7);
          p.life = 2.8 + Math.random() * 1.2;
          p.startScale = 0.2;
          p.endScale = 0.12;
          p.gravity = 0.05;
          p.wobbleAmp = 0.5;
          p.wobbleFreq = 2.6;
          p.baseOpacity = 0.9;
          break;
        case 'smoke':
          mat.color.set('#f4efe8');
          p.vel.set(0.28 + Math.random() * 0.16, 0.62 + Math.random() * 0.2, 0.1 + Math.random() * 0.12);
          p.life = 3.0 + Math.random() * 1.2;
          p.startScale = 0.26;
          p.endScale = 0.95;
          p.gravity = 0.04;
          p.wobbleAmp = 0.18;
          p.wobbleFreq = 1.6;
          p.baseOpacity = 0.42;
          break;
        case 'steam':
          mat.color.set('#fff9f0');
          p.vel.set((Math.random() - 0.5) * 0.15, 0.48 + Math.random() * 0.2, 0.12);
          p.life = 1.3 + Math.random() * 0.4;
          p.startScale = 0.12;
          p.endScale = 0.36;
          p.gravity = 0.06;
          p.wobbleAmp = 0.16;
          p.wobbleFreq = 3.4;
          p.baseOpacity = 0.48;
          break;
        case 'dust':
          mat.color.set('#e8dfc8');
          p.vel.set((Math.random() - 0.5) * 0.45, 0.22 + Math.random() * 0.2, (Math.random() - 0.5) * 0.45);
          p.life = 0.55 + Math.random() * 0.25;
          p.startScale = 0.14;
          p.endScale = 0.34;
          p.gravity = -0.15;
          p.wobbleAmp = 0;
          p.wobbleFreq = 1;
          p.baseOpacity = 0.45;
          break;
        case 'sleep':
          mat.color.set('#d9e8ff');
          p.vel.set(0.14, 0.36, 0.08);
          p.life = 1.85;
          p.startScale = 0.12;
          p.endScale = 0.28;
          p.gravity = 0;
          p.wobbleAmp = 0.18;
          p.wobbleFreq = 2.8;
          p.baseOpacity = 0.78;
          break;
      }
      p.sprite.scale.setScalar(p.startScale);
      mat.opacity = 0;
    }
  };

  public update(dt: number, elapsed: number, nightFactor: number): void {
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const u = p.age / p.life;
      p.vel.y += p.gravity * dt;
      p.sprite.position.x += (p.vel.x + Math.sin(elapsed * p.wobbleFreq + p.phase) * p.wobbleAmp) * dt;
      p.sprite.position.y += p.vel.y * dt;
      p.sprite.position.z += (p.vel.z + Math.cos(elapsed * p.wobbleFreq * 0.8 + p.phase) * p.wobbleAmp * 0.7) * dt;

      const s = p.startScale + (p.endScale - p.startScale) * u;
      p.sprite.scale.setScalar(s);

      const fadeIn = Math.min(1, u / 0.16);
      const fadeOut = Math.min(1, (1 - u) / 0.32);
      (p.sprite.material as THREE.SpriteMaterial).opacity = p.baseOpacity * fadeIn * fadeOut;
    }

    // Update drifting golden fireflies
    const ffVis = Math.max(0, (nightFactor - 0.25) / 0.75);
    this.fireflyPoints.visible = ffVis > 0.01;
    if (this.fireflyPoints.visible) {
      this.fireflyMat.opacity = ffVis * (0.72 + Math.sin(elapsed * 3.1) * 0.18);
      const attr = this.fireflyPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.fireflyCount; i++) {
        const bx = this.fireflyBase[i * 3];
        const by = this.fireflyBase[i * 3 + 1];
        const bz = this.fireflyBase[i * 3 + 2];
        attr.setXYZ(
          i,
          bx + Math.sin(elapsed * 0.65 + i * 1.3) * 0.9,
          by + Math.sin(elapsed * 1.15 + i * 2.1) * 0.45,
          bz + Math.cos(elapsed * 0.55 + i * 1.7) * 0.9
        );
      }
      attr.needsUpdate = true;
    }
  }
}
