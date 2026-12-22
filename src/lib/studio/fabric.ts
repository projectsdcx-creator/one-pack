/**
 * A cotton-jersey look for the 3D preview: a small knit normal map, generated in code (no
 * image to download), UVs for models that have none, and a cloth material.
 */
import * as THREE from "three";

/** Knit tile size, in scene units after the model is fitted to 4.4 units tall (~2 cm on a shirt). */
export const KNIT_TILE = 0.12;
/** Knit tiles across the 30 × 40 cm print area (UV 0–1), so prints get the same weave. */
export const PRINT_KNIT_REPEAT: [number, number] = [15, 20];

const SIZE = 64;

/** Height of the knit at (x, y) on a SIZE × SIZE tile: columns of rounded "V" loops. */
export function knitHeight(x: number, y: number) {
  const cols = 8;
  const rows = 16;
  const cw = SIZE / cols;
  const rh = SIZE / rows;
  const wrap = (v: number) => ((v % SIZE) + SIZE) % SIZE;
  const px = wrap(x);
  const py = wrap(y);
  const lx = (px % cw) / cw; // 0–1 across one column
  const ly = (py % rh) / rh; // 0–1 down one row
  // Each loop leans left in the left half of the column and right in the right half.
  const lean = lx < 0.5 ? lx * 2 : (1 - lx) * 2;
  const loop = Math.sin(Math.PI * lx) ** 0.7;
  const ridge = 0.5 + 0.5 * Math.cos(2 * Math.PI * (ly - lean * 0.5));
  // Deterministic grain so the tile isn't too perfect.
  const n = Math.sin(px * 12.9898 + py * 78.233) * 43758.5453;
  const grain = (n - Math.floor(n)) * 0.12;
  return loop * (0.7 + 0.3 * ridge) + grain;
}

/** RGBA bytes of a tangent-space normal map built from `knitHeight`. */
export function knitNormalPixels(strength = 2.2) {
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const dx = (knitHeight(x + 1, y) - knitHeight(x - 1, y)) * strength;
      const dy = (knitHeight(x, y + 1) - knitHeight(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * SIZE + x) * 4;
      data[i] = Math.round((-dx / len) * 127.5 + 127.5);
      data[i + 1] = Math.round((-dy / len) * 127.5 + 127.5);
      data[i + 2] = Math.round((1 / len) * 127.5 + 127.5);
      data[i + 3] = 255;
    }
  }
  return data;
}

let shared: { body: THREE.DataTexture; print: THREE.Texture } | null = null;

/** The knit normal maps (one texture upload, shared by every material). */
export function knitNormalMaps() {
  if (!shared) {
    const body = new THREE.DataTexture(knitNormalPixels(), SIZE, SIZE, THREE.RGBAFormat);
    body.wrapS = body.wrapT = THREE.RepeatWrapping;
    body.magFilter = THREE.LinearFilter;
    body.minFilter = THREE.LinearMipmapLinearFilter;
    body.generateMipmaps = true;
    body.colorSpace = THREE.NoColorSpace;
    body.needsUpdate = true;
    const print = body.clone();
    print.repeat.set(...PRINT_KNIT_REPEAT);
    print.needsUpdate = true;
    shared = { body, print };
  }
  return shared;
}

/**
 * Gives a geometry without UVs box-projected ones, in knit tiles: each vertex uses the
 * plane its normal faces most. `toScene` maps the geometry's positions into the fitted
 * scene (so the weave has the same size on every model). Does nothing if UVs exist.
 */
export function addKnitUv(geometry: THREE.BufferGeometry, toScene: THREE.Matrix4) {
  if (geometry.getAttribute("uv")) return false;
  const pos = geometry.getAttribute("position");
  if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
  const nor = geometry.getAttribute("normal");
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(toScene);
  const uv = new Float32Array(pos.count * 2);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(toScene);
    n.fromBufferAttribute(nor, i).applyMatrix3(normalMatrix);
    const ax = Math.abs(n.x);
    const ay = Math.abs(n.y);
    const az = Math.abs(n.z);
    const [u, v] = az >= ax && az >= ay ? [p.x, p.y] : ax >= ay ? [p.z, p.y] : [p.x, p.z];
    uv[i * 2] = u / KNIT_TILE;
    uv[i * 2 + 1] = v / KNIT_TILE;
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return true;
}

/** Cotton: matte, a soft sheen in the garment's own colour, and the knit's relief. */
export function clothMaterial(colour: string) {
  const { body } = knitNormalMaps();
  return new THREE.MeshPhysicalMaterial({
    color: colour,
    roughness: 0.92,
    metalness: 0,
    sheen: 0.3,
    sheenRoughness: 0.75,
    // In the garment's own colour: a white sheen greys out dark shirts.
    sheenColor: new THREE.Color(colour),
    normalMap: body,
    normalScale: new THREE.Vector2(0.55, 0.55),
  });
}

/** The print: ink sits in the knit, so it gets the same relief, a little flatter. */
export function printMaterial(map: THREE.Texture | null) {
  const { print } = knitNormalMaps();
  return new THREE.MeshStandardMaterial({
    map,
    transparent: true,
    roughness: 0.85,
    metalness: 0,
    normalMap: print,
    normalScale: new THREE.Vector2(0.35, 0.35),
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
}
