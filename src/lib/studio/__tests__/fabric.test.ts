import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { KNIT_TILE, addKnitUv, knitHeight, knitNormalMaps, knitNormalPixels } from "../fabric";

describe("knit normal map", () => {
  it("tiles seamlessly", () => {
    for (const y of [0, 7, 31, 63]) {
      expect(knitHeight(-1, y)).toBeCloseTo(knitHeight(63, y));
      expect(knitHeight(64, y)).toBeCloseTo(knitHeight(0, y));
    }
  });

  it("encodes unit normals that mostly face outwards", () => {
    const px = knitNormalPixels();
    expect(px).toHaveLength(64 * 64 * 4);
    for (let i = 0; i < px.length; i += 4 * 97) {
      const [x, y, z] = [px[i], px[i + 1], px[i + 2]].map((c) => (c - 127.5) / 127.5);
      expect(Math.hypot(x, y, z)).toBeCloseTo(1, 1);
      expect(z).toBeGreaterThan(0.3);
      expect(px[i + 3]).toBe(255);
    }
  });

  it("shares one image between the body and the print map, at different scales", () => {
    const { body, print } = knitNormalMaps();
    expect(print.source).toBe(body.source);
    expect(print.repeat.toArray()).toEqual([15, 20]);
    expect(body.wrapS).toBe(THREE.RepeatWrapping);
  });
});

describe("addKnitUv", () => {
  it("projects each vertex onto the plane its normal faces, in knit tiles", () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([1, 2, 0.5, 0.5, 2, 1, 1, 0.5, 2], 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 0, 1, 1, 0, 0, 0, 1, 0], 3));
    expect(addKnitUv(g, new THREE.Matrix4())).toBe(true);
    const uv = Array.from(g.getAttribute("uv").array);
    // front: (x, y); side: (z, y); top: (x, z)
    expect(uv.map((v) => v * KNIT_TILE)).toEqual([1, 2, 1, 2, 1, 2].map((v) => expect.closeTo(v, 5)));
  });

  it("measures in the fitted scene, so the weave is the same size on any model", () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([100, 0, 0], 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 0, 1], 3));
    addKnitUv(g, new THREE.Matrix4().makeScale(0.01, 0.01, 0.01));
    expect(g.getAttribute("uv").getX(0)).toBeCloseTo(1 / KNIT_TILE);
  });

  it("leaves existing UVs alone", () => {
    const g = new THREE.PlaneGeometry(1, 1);
    const before = g.getAttribute("uv");
    expect(addKnitUv(g, new THREE.Matrix4())).toBe(false);
    expect(g.getAttribute("uv")).toBe(before);
  });
});
