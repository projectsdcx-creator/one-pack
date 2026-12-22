"""Renders a .glb the way the OnePac studio shows it, to check shape and print orientation.

Reads the GLB itself (no three.js here), fits it like GlbShirt (4.4 units tall, centred),
puts the camera where CameraRig does (distance 9, height 0.4, fov 35), culls back faces
(MeshStandardMaterial is FrontSide) and maps a test image onto the print parts the way a
THREE.CanvasTexture with flipY = true would: v = 1 samples the top row of the image.
"""

import json
import math
import struct
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont


def read_glb(path):
    data = open(path, "rb").read()
    magic, ver, total = struct.unpack_from("<III", data, 0)
    assert magic == 0x46546C67 and ver == 2
    jlen, _ = struct.unpack_from("<II", data, 12)
    gltf = json.loads(data[20 : 20 + jlen])
    boff = 20 + jlen
    blen, _ = struct.unpack_from("<II", data, boff)
    binary = data[boff + 8 : boff + 8 + blen]

    types = {5120: "<i1", 5121: "<u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
    norm = {5120: 127.0, 5121: 255.0, 5122: 32767.0, 5123: 65535.0}

    def acc(i):
        """Reads an accessor, honouring byteStride and normalized (KHR_mesh_quantization)."""
        a = gltf["accessors"][i]
        bv = gltf["bufferViews"][a["bufferView"]]
        dt = np.dtype(types[a["componentType"]])
        n = {"VEC3": 3, "VEC2": 2, "SCALAR": 1}[a["type"]]
        stride = bv.get("byteStride", dt.itemsize * n)
        start = bv["byteOffset"] + a.get("byteOffset", 0)
        raw = np.frombuffer(binary, dtype=np.uint8, count=stride * (a["count"] - 1) + dt.itemsize * n, offset=start)
        rows = np.lib.stride_tricks.as_strided(raw, shape=(a["count"], dt.itemsize * n), strides=(stride, 1))
        arr = np.ascontiguousarray(rows).view(dt).reshape(a["count"], n)
        if a.get("normalized"):
            arr = np.maximum(arr.astype(np.float64) / norm[a["componentType"]], -1.0)
        return arr if n > 1 else arr.ravel()

    parts = {}
    for node in gltf["nodes"]:
        prim = gltf["meshes"][node["mesh"]]["primitives"][0]
        at = prim["attributes"]
        pos = acc(at["POSITION"]).astype(np.float64)
        pos = pos * np.array(node.get("scale", [1, 1, 1])) + np.array(node.get("translation", [0, 0, 0]))
        nor = acc(at["NORMAL"]).astype(np.float64)
        nor /= np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-9)
        parts[node["name"]] = dict(
            pos=pos,
            nor=nor,
            uv=acc(at["TEXCOORD_0"]).astype(np.float64) if "TEXCOORD_0" in at else None,
            idx=acc(prim["indices"]).astype(np.int64).reshape(-1, 3),
        )
    return gltf, parts


def test_print(w=300, h=400):
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 46)
        small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 26)
    except OSError:
        font = small = ImageFont.load_default()
    d.rectangle([2, 2, w - 3, h - 3], outline=(244, 184, 49, 255), width=6)
    d.text((14, 12), "TOP", font=small, fill=(244, 184, 49, 255))
    d.text((w // 2, h // 2 - 30), "ONE", font=font, fill=(255, 253, 247, 255), anchor="mm")
    d.text((w // 2, h // 2 + 30), "PAC", font=font, fill=(255, 253, 247, 255), anchor="mm")
    d.polygon([(w - 60, h - 70), (w - 20, h - 40), (w - 60, h - 10)], fill=(191, 79, 51, 255))  # arrow right
    return np.asarray(img).astype(np.float64) / 255.0


def render(parts, angle_deg, size=520, colour=(0.075, 0.243, 0.176)):
    allpos = np.vstack([p["pos"] for p in parts.values()])
    lo, hi = allpos.min(0), allpos.max(0)
    s = 4.4 / (hi[1] - lo[1])
    centre = (lo + hi) / 2 * s

    a = math.radians(angle_deg)
    eye = np.array([math.sin(a) * 9, 0.4, math.cos(a) * 9])
    fwd = -eye / np.linalg.norm(eye)
    right = np.cross(fwd, [0, 1, 0])
    right /= np.linalg.norm(right)
    up = np.cross(right, fwd)
    f = 1 / math.tan(math.radians(35) / 2)

    img = np.ones((size, size, 3)) * np.array([0.97, 0.95, 0.91])
    zbuf = np.full((size, size), np.inf)
    lights = [(np.array([4, 6, 8.0]), 1.6), (np.array([-5, 3, -6.0]), 0.9)]
    tex = test_print()
    th, tw = tex.shape[:2]

    for name, p in parts.items():
        pos = p["pos"] * s - centre
        nor = p["nor"]
        rel = pos - eye
        cx, cy, cz = rel @ right, rel @ up, rel @ fwd
        sx = (cx / cz * f * 0.5 + 0.5) * size
        sy = (0.5 - cy / cz * f * 0.5) * size
        shade = np.full(len(pos), 0.35)
        for ld, li in lights:
            ld = ld / np.linalg.norm(ld)
            shade += 0.4 * li * np.clip(nor @ ld, 0, None)
        is_print = name.startswith("Print")
        for tri in p["idx"]:
            x0, x1, x2 = sx[tri]
            y0, y1, y2 = sy[tri]
            area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
            if area >= 0:  # counter-clockwise on screen (y down) = front face
                continue
            xmin, xmax = int(max(min(x0, x1, x2), 0)), int(min(max(x0, x1, x2) + 1, size))
            ymin, ymax = int(max(min(y0, y1, y2), 0)), int(min(max(y0, y1, y2) + 1, size))
            if xmin >= xmax or ymin >= ymax:
                continue
            gx, gy = np.meshgrid(np.arange(xmin, xmax) + 0.5, np.arange(ymin, ymax) + 0.5)
            w0 = ((x1 - gx) * (y2 - gy) - (x2 - gx) * (y1 - gy)) / area
            w1 = ((x2 - gx) * (y0 - gy) - (x0 - gx) * (y2 - gy)) / area
            w2 = 1 - w0 - w1
            inside = (w0 >= 0) & (w1 >= 0) & (w2 >= 0)
            if not inside.any():
                continue
            z = w0 * cz[tri[0]] + w1 * cz[tri[1]] + w2 * cz[tri[2]]
            if is_print:
                z = z - 0.002  # polygonOffset
            sub = zbuf[ymin:ymax, xmin:xmax]
            vis = inside & (z < sub)
            if not vis.any():
                continue
            sh = w0 * shade[tri[0]] + w1 * shade[tri[1]] + w2 * shade[tri[2]]
            region = img[ymin:ymax, xmin:xmax]
            if is_print:
                uv = p["uv"][tri]
                u = w0 * uv[0, 0] + w1 * uv[1, 0] + w2 * uv[2, 0]
                v = w0 * uv[0, 1] + w1 * uv[1, 1] + w2 * uv[2, 1]
                col = np.clip((u * tw).astype(int), 0, tw - 1)
                row = np.clip(((1 - v) * th).astype(int), 0, th - 1)  # flipY = true
                t = tex[row, col]
                alpha = t[..., 3:4]
                base = region.copy()
                lit = t[..., :3] * np.clip(sh, 0, 1.2)[..., None]
                mixed = base * (1 - alpha) + lit * alpha
                m = vis & (alpha[..., 0] > 0.05)
                region[m] = mixed[m]
                sub[m] = z[m]
            else:
                c = np.clip(np.array(colour)[None, None, :] * sh[..., None] * 2.2, 0, 1)
                region[vis] = c[vis]
                sub[vis] = z[vis]
    return (np.clip(img, 0, 1) * 255).astype(np.uint8)


if __name__ == "__main__":
    path = sys.argv[1]
    out = sys.argv[2] if len(sys.argv) > 2 else "check.png"
    _, parts = read_glb(path)
    views = [("Front", 0), ("3/4 right", 35), ("3/4 left", -35), ("Back", 180)]
    tiles = [render(parts, a) for _, a in views]
    sheet = Image.new("RGB", (len(tiles) * 520, 560), (247, 243, 233))
    d = ImageDraw.Draw(sheet)
    for i, (t, (label, _)) in enumerate(zip(tiles, views)):
        sheet.paste(Image.fromarray(t), (i * 520, 40))
        d.text((i * 520 + 16, 12), label, fill=(30, 41, 33))
    sheet.save(out)
    print("saved", out)
