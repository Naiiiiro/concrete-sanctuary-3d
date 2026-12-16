import * as THREE from 'three';
import type { ProceduralTextures } from './textures';

export interface SharedMaterials {
  concrete: THREE.MeshStandardMaterial;
  concreteDark: THREE.MeshStandardMaterial;
  insulationCork: THREE.MeshStandardMaterial;
  oakFloor: THREE.MeshStandardMaterial;
  oakWood: THREE.MeshStandardMaterial;
  walnutWood: THREE.MeshStandardMaterial;
  walnutSlat: THREE.MeshStandardMaterial;
  cedarSoffit: THREE.MeshStandardMaterial;
  deckWood: THREE.MeshStandardMaterial;
  brushedSteel: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  castIron: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  glassClear: THREE.MeshPhysicalMaterial;
  terracotta: THREE.MeshStandardMaterial;
  ceramicCream: THREE.MeshStandardMaterial;
  ceramicSage: THREE.MeshStandardMaterial;
  fabricCream: THREE.MeshStandardMaterial;
  fabricSage: THREE.MeshStandardMaterial;
  fabricTerracotta: THREE.MeshStandardMaterial;
  fabricOchre: THREE.MeshStandardMaterial;
  soil: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  stoneWarm: THREE.MeshStandardMaterial;
  leafDeep: THREE.MeshStandardMaterial;
  leafMid: THREE.MeshStandardMaterial;
  leafBright: THREE.MeshStandardMaterial;
  leafSage: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  barkDark: THREE.MeshStandardMaterial;
  moss: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createSharedMaterials(tex: ProceduralTextures): SharedMaterials {
  const list: THREE.Material[] = [];
  const add = <T extends THREE.Material>(m: T): T => {
    list.push(m);
    return m;
  };

  return {
    concrete: add(
      new THREE.MeshStandardMaterial({
        color: '#ddd5c9',
        map: tex.concreteMap,
        bumpMap: tex.concreteBump,
        bumpScale: 0.018,
        roughness: 0.84,
        metalness: 0.02,
      })
    ),
    concreteDark: add(
      new THREE.MeshStandardMaterial({
        color: '#9c9489',
        bumpMap: tex.concreteBump,
        bumpScale: 0.02,
        roughness: 0.88,
        metalness: 0.03,
      })
    ),
    insulationCork: add(
      new THREE.MeshStandardMaterial({
        color: '#a87d56',
        roughness: 0.92,
        metalness: 0.0,
      })
    ),
    oakFloor: add(
      new THREE.MeshStandardMaterial({
        color: '#f2e0c8',
        map: tex.oakFloorMap,
        bumpMap: tex.oakFloorBump,
        bumpScale: 0.01,
        roughness: 0.48,
        metalness: 0.02,
      })
    ),
    oakWood: add(
      new THREE.MeshStandardMaterial({
        color: '#c99764',
        roughness: 0.56,
        metalness: 0.02,
      })
    ),
    walnutWood: add(
      new THREE.MeshStandardMaterial({
        color: '#7f5436',
        roughness: 0.52,
        metalness: 0.04,
      })
    ),
    walnutSlat: add(
      new THREE.MeshStandardMaterial({
        color: '#e8d2bc',
        map: tex.walnutSlatMap,
        bumpMap: tex.walnutSlatBump,
        bumpScale: 0.028,
        roughness: 0.65,
        metalness: 0.02,
      })
    ),
    cedarSoffit: add(
      new THREE.MeshStandardMaterial({
        color: '#b87d4e',
        roughness: 0.62,
        metalness: 0.02,
      })
    ),
    deckWood: add(
      new THREE.MeshStandardMaterial({
        color: '#e5d0b8',
        map: tex.deckWoodMap,
        roughness: 0.72,
        metalness: 0.02,
      })
    ),
    brushedSteel: add(
      new THREE.MeshStandardMaterial({
        color: '#cfd5da',
        bumpMap: tex.brushedMetalBump,
        bumpScale: 0.004,
        roughness: 0.28,
        metalness: 0.88,
      })
    ),
    chrome: add(
      new THREE.MeshStandardMaterial({
        color: '#e7ecef',
        roughness: 0.14,
        metalness: 0.96,
      })
    ),
    darkSteel: add(
      new THREE.MeshStandardMaterial({
        color: '#2e333a',
        roughness: 0.38,
        metalness: 0.78,
      })
    ),
    castIron: add(
      new THREE.MeshStandardMaterial({
        color: '#252629',
        roughness: 0.58,
        metalness: 0.72,
      })
    ),
    brass: add(
      new THREE.MeshStandardMaterial({
        color: '#d4a95e',
        roughness: 0.24,
        metalness: 0.9,
      })
    ),
    copper: add(
      new THREE.MeshStandardMaterial({
        color: '#c97b52',
        roughness: 0.24,
        metalness: 0.88,
      })
    ),
    glassClear: add(
      new THREE.MeshPhysicalMaterial({
        color: '#d9eff4',
        transparent: true,
        opacity: 0.2,
        roughness: 0.05,
        metalness: 0.05,
        reflectivity: 0.75,
        depthWrite: false,
      })
    ),
    terracotta: add(
      new THREE.MeshStandardMaterial({
        color: '#c46c4e',
        roughness: 0.78,
        metalness: 0.02,
      })
    ),
    ceramicCream: add(
      new THREE.MeshStandardMaterial({
        color: '#efe7d8',
        roughness: 0.34,
        metalness: 0.02,
      })
    ),
    ceramicSage: add(
      new THREE.MeshStandardMaterial({
        color: '#8ca38d',
        roughness: 0.36,
        metalness: 0.02,
      })
    ),
    fabricCream: add(
      new THREE.MeshStandardMaterial({
        color: '#f0e6d6',
        roughness: 0.92,
        metalness: 0.0,
      })
    ),
    fabricSage: add(
      new THREE.MeshStandardMaterial({
        color: '#7c947b',
        roughness: 0.92,
        metalness: 0.0,
      })
    ),
    fabricTerracotta: add(
      new THREE.MeshStandardMaterial({
        color: '#c87355',
        roughness: 0.9,
        metalness: 0.0,
      })
    ),
    fabricOchre: add(
      new THREE.MeshStandardMaterial({
        color: '#d9a452',
        roughness: 0.9,
        metalness: 0.0,
      })
    ),
    soil: add(
      new THREE.MeshStandardMaterial({
        color: '#4e392a',
        roughness: 0.96,
      })
    ),
    stone: add(
      new THREE.MeshStandardMaterial({
        color: '#9c9e9a',
        roughness: 0.85,
      })
    ),
    stoneWarm: add(
      new THREE.MeshStandardMaterial({
        color: '#b7ae9f',
        roughness: 0.86,
      })
    ),
    leafDeep: add(
      new THREE.MeshStandardMaterial({
        color: '#34613b',
        roughness: 0.62,
      })
    ),
    leafMid: add(
      new THREE.MeshStandardMaterial({
        color: '#4c8049',
        roughness: 0.58,
      })
    ),
    leafBright: add(
      new THREE.MeshStandardMaterial({
        color: '#6ca356',
        roughness: 0.55,
      })
    ),
    leafSage: add(
      new THREE.MeshStandardMaterial({
        color: '#789d79',
        roughness: 0.64,
      })
    ),
    bark: add(
      new THREE.MeshStandardMaterial({
        color: '#6e523d',
        roughness: 0.92,
      })
    ),
    barkDark: add(
      new THREE.MeshStandardMaterial({
        color: '#4f3b2e',
        roughness: 0.94,
      })
    ),
    moss: add(
      new THREE.MeshStandardMaterial({
        color: '#668f48',
        roughness: 0.9,
      })
    ),
    dispose: () => {
      list.forEach((m) => m.dispose());
    },
  };
}
