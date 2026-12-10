import * as THREE from 'three';

let sharedGradientMap: THREE.DataTexture | null = null;
let sharedInkMaterial: THREE.MeshBasicMaterial | null = null;

export function getToonGradientMap(): THREE.DataTexture {
  if (sharedGradientMap) return sharedGradientMap;
  // Crisp 4-band cel-shading ramp
  const colors = new Uint8Array([88, 155, 220, 255]);
  const tex = new THREE.DataTexture(colors, 4, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  sharedGradientMap = tex;
  return tex;
}

export function createToonMaterial(
  color: THREE.ColorRepresentation,
  options?: {
    emissive?: THREE.ColorRepresentation;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
    map?: THREE.Texture;
  },
): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getToonGradientMap(),
    emissive: options?.emissive ?? 0x000000,
    emissiveIntensity: options?.emissiveIntensity ?? 0,
    transparent: options?.transparent ?? false,
    opacity: options?.opacity ?? 1,
    side: options?.side ?? THREE.FrontSide,
    map: options?.map ?? null,
  });
}

export function getInkOutlineMaterial(): THREE.MeshBasicMaterial {
  if (sharedInkMaterial) return sharedInkMaterial;
  sharedInkMaterial = new THREE.MeshBasicMaterial({
    color: 0x0d0f18,
    side: THREE.BackSide,
  });
  return sharedInkMaterial;
}

/**
 * Wraps a mesh with an inverted-hull comic ink outline shell.
 */
export function addInkOutline(
  mesh: THREE.Mesh,
  scale = 1.055,
): THREE.Mesh {
  const outline = new THREE.Mesh(mesh.geometry, getInkOutlineMaterial());
  outline.scale.setScalar(scale);
  outline.castShadow = false;
  outline.receiveShadow = false;
  mesh.add(outline);
  return outline;
}
