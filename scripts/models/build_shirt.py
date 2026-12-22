"""Builds a T-shirt model (onepac-tshirt.glb) for the OnePac 3D studio.

Contract (docs/decisions.md, Module 5):
  - glTF 2.0 binary, no Draco/KTX2
  - node `Body`        : the garment, coloured by the studio
  - nodes `PrintFront` / `PrintBack`: the 30 x 40 cm print areas, UV 0-1
UV convention: the studio uses THREE.CanvasTexture (flipY = true), so v = 1 is the TOP
of the print area and u = 0 is the viewer's left (seen from the front for PrintFront,
from behind for PrintBack).

Units are centimetres (size M, ~72 cm long); the studio rescales to fit.
"""

import json
import math
import struct
import sys

import numpy as np

TAU = 2 * math.pi


# ---------------------------------------------------------------- shape helpers
def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def half_width(y):
    # 26 cm at the chest, a touch narrower at the waist, slight flare at the hem.
    return 25.2 + 0.8 * smoothstep(30, 52, y) - 0.5 * np.exp(-((y - 22) / 9) ** 2) + 0.4 * (1 - smoothstep(0, 6, y))


def half_depth(y):
    # Fuller at the chest than at the hem.
    return 10.5 + 2.2 * smoothstep(10, 50, y)


P = 2.6  # superellipse exponent: boxier than an ellipse, like a worn shirt


def ring_point(theta, w, d):
    """Point on a superellipse; theta = 0 at +x, pi/2 at the front (+z)."""
    c, s = np.cos(theta), np.sin(theta)
    x = w * np.sign(c) * np.abs(c) ** (2 / P)
    z = d * np.sign(s) * np.abs(s) ** (2 / P)
    return x, z


def z_on_surface(x, y, front=True):
    w, d = half_width(y), half_depth(y)
    r = np.clip(1 - np.abs(x / w) ** P, 0, 1)
    z = d * r ** (1 / P)
    return z if front else -z


NECK_W, NECK_D = 9.0, 7.6
SHOULDER_Y = 58.0  # where the straight body ends and the shoulder curve starts


def neck_y(theta):
    s = np.sin(theta)
    front_drop = 4.8 * np.clip(s, 0, 1) ** 2  # scooped front neck
    back_drop = 0.6 * np.clip(-s, 0, 1) ** 2
    return 71.0 - front_drop - back_drop


def shoulder_height(x):
    # Slopes from the neck (71 cm) down to the shoulder point (65.5 cm).
    t = np.clip((np.abs(x) - NECK_W) / (24.5 - NECK_W), 0, 1)
    return 71.0 - 5.5 * t


def fold_field(x, y, z):
    """Outward displacement in cm: drape, drag lines, seams. Kept soft in the print area."""
    x, y, z = np.asarray(x, float), np.asarray(y, float), np.asarray(z, float)
    front = z >= 0
    ph = np.where(front, 0.0, 1.3)
    ax = np.abs(x)
    hem = 0.55 * (1 - smoothstep(0, 24, y)) ** 1.6 * np.sin(TAU * x / 8.5 + ph + 0.6 * np.sin(0.4 * y))
    side = smoothstep(14, 23, ax) * np.exp(-(((y - 49) / 8) ** 2))
    drag = 0.42 * side * np.sin(0.8 * (y + 0.85 * ax) + 0.5 * ph)
    waist = 0.25 * smoothstep(16, 24, ax) * np.exp(-(((y - 28) / 7) ** 2)) * np.sin(1.1 * y + 0.3 * x)
    chest = 0.65 * np.exp(-(((y - 48) / 11) ** 2)) * np.exp(-((x / 17) ** 2)) * front
    blade = 0.4 * np.exp(-(((y - 52) / 9) ** 2)) * np.exp(-(((ax - 10) / 7) ** 2)) * (~front)
    seam = 0.16 * np.exp(-((z / 0.7) ** 2)) * smoothstep(15, 22, ax)
    noise = (0.13 * np.sin(0.31 * x + 0.17 * y + 1.7 * ph) + 0.1 * np.sin(-0.23 * x + 0.29 * y + 0.4)
             + 0.07 * np.sin(0.61 * x - 0.11 * y + 2.0 * ph))
    fade = 1 - smoothstep(59, 66, y)
    return (hem + drag + waist + chest + blade + seam + noise) * fade


def surface_normal(x, y, z):
    """Horizontal normal of the superellipse cross-section at (x, z)."""
    w, d = half_width(y), half_depth(y)
    nx = np.sign(x) * np.abs(x / w) ** (P - 1) / w
    nz = np.sign(z) * np.abs(z / d) ** (P - 1) / d
    n = np.stack([nx, np.zeros_like(nx), nz], axis=-1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


def displace_grid(grid):
    """Moves each vertex of a (rows, cols, 3) body grid along its outward normal."""
    du = np.roll(grid, -1, axis=1) - np.roll(grid, 1, axis=1)
    dv = np.gradient(grid, axis=0)
    n = np.cross(du, dv)
    radial = grid.copy()
    radial[..., 1] = 0
    sign = np.sign(np.einsum("ijk,ijk->ij", n, radial))
    sign[sign == 0] = 1
    n *= sign[..., None]
    n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-12
    dsp = fold_field(grid[..., 0], grid[..., 1], grid[..., 2])
    return grid + n * dsp[..., None]


# ---------------------------------------------------------------- mesh building
class Mesh:
    def __init__(self):
        self.v = []
        self.f = []

    def add_grid(self, pts, close_u=True, flip=False):
        """pts: array (nv, nu, 3). Quads between neighbouring rows/columns."""
        nv, nu, _ = pts.shape
        base = sum(len(a) for a in self.v)
        self.v.append(pts.reshape(-1, 3))
        cols = nu if close_u else nu - 1
        for j in range(nv - 1):
            for i in range(cols):
                i2 = (i + 1) % nu
                a, b = base + j * nu + i, base + j * nu + i2
                c, d = base + (j + 1) * nu + i2, base + (j + 1) * nu + i
                tri = [(a, b, c), (a, c, d)]
                if flip:
                    tri = [(a, c, b), (a, d, c)]
                self.f.extend(tri)

    def add_fan(self, ring, centre, flip=False):
        base = sum(len(a) for a in self.v)
        self.v.append(np.vstack([ring, centre[None, :]]))
        n = len(ring)
        c = base + n
        for i in range(n):
            a, b = base + i, base + (i + 1) % n
            self.f.append((a, c, b) if not flip else (a, b, c))

    def arrays(self):
        v = np.vstack(self.v).astype(np.float64)
        f = np.array(self.f, dtype=np.int64)
        return v, f


def vertex_normals(v, f):
    n = np.zeros_like(v)
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for k in range(3):
        np.add.at(n, f[:, k], fn)
    ln = np.linalg.norm(n, axis=1, keepdims=True)
    ln[ln == 0] = 1
    return n / ln


def tube_along(path, radii_a, radii_b, axis_a, axis_b, nu):
    """Rings around a polyline. axis_a/axis_b: per-ring perpendicular unit vectors."""
    th = np.linspace(0, TAU, nu, endpoint=False)
    rings = []
    for k in range(len(path)):
        ring = (
            path[k][None, :]
            + np.cos(th)[:, None] * radii_a[k] * axis_a[k][None, :]
            + np.sin(th)[:, None] * radii_b[k] * axis_b[k][None, :]
        )
        rings.append(ring)
    return np.array(rings)


def rib_ring(m, ring, out, radius, lift=0.0, flip=False):
    """A small round tube along `ring` (closed polyline), bulging along `out`."""
    tangent = np.roll(ring, -1, axis=0) - np.roll(ring, 1, axis=0)
    tangent /= np.linalg.norm(tangent, axis=1, keepdims=True)
    side = np.cross(tangent, out)
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    tube = [ring + out * (radius * 0.4 + lift) + radius * (np.cos(a) * out + np.sin(a) * side)
            for a in np.linspace(0, TAU, 13)[:-1]]
    tube = np.array(tube)
    m.add_grid(np.concatenate([tube, tube[:1]]), close_u=True, flip=flip)


def build_body(nu=208):
    m = Mesh()
    theta = np.linspace(0, TAU, nu, endpoint=False)
    # theta increasing must wind counter-clockwise seen from +y for outward faces: use -theta.
    theta = -theta

    # Straight part: hem (y=0) to SHOULDER_Y.
    ys = np.concatenate([np.linspace(0, 6, 13), np.linspace(6.5, SHOULDER_Y, 104)])
    rows = []
    for y in ys:
        x, z = ring_point(theta, half_width(y), half_depth(y))
        rows.append(np.stack([x, np.full_like(x, y), z], axis=1))

    # Shoulder/yoke: cubic Bezier from the body ring to the neck ring. The first handle is
    # straight up, so the curve leaves the body without a crease.
    x0, z0 = ring_point(theta, half_width(SHOULDER_Y), half_depth(SHOULDER_Y))
    p0 = np.stack([x0, np.full_like(x0, SHOULDER_Y), z0], axis=1)
    nx, nz = NECK_W * np.cos(theta), NECK_D * np.sin(theta)
    p3 = np.stack([nx, neck_y(theta), nz], axis=1)
    sh = shoulder_height(x0)
    c1 = np.stack([x0, SHOULDER_Y + 0.75 * (sh - SHOULDER_Y), z0], axis=1)
    c2 = np.stack([x0 + 0.5 * (nx - x0), sh + 0.25, z0 + 0.45 * (nz - z0)], axis=1)
    for t in np.linspace(0, 1, 40)[1:]:
        a, b, c, d = (1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t**2, t**3
        rows.append(a * p0 + b * c1 + c * c2 + d * p3)
    body = displace_grid(np.array(rows))
    m.add_grid(body)

    # Collar rib: a small tube following the neck ring.
    neck = body[-1]
    centre = neck.mean(axis=0)
    out = neck - centre
    out[:, 1] = 0
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    up = np.tile([0.0, 1.0, 0.0], (len(neck), 1))
    rib = []
    for a in np.linspace(0, TAU, 13)[:-1]:
        rib.append(neck + 1.2 * (np.cos(a) * out + np.sin(a) * up) + out * 0.3)
    rib = np.array(rib)  # (13, nu, 3): around the tube, along the neck
    m.add_grid(np.concatenate([rib, rib[:1]]), close_u=True, flip=True)

    # Inside of the shirt, seen through the neck: a tube going down, faces pointing inward.
    inner = []
    for dy, scale in [(0, 0.98), (-4, 0.96), (-14, 0.94)]:
        r = (neck - centre) * scale + centre
        r[:, 1] += dy
        inner.append(r)
    inner = np.array(inner)
    m.add_grid(inner, flip=True)
    m.add_fan(inner[-1], inner[-1].mean(axis=0), flip=False)

    # Hem: rolled edge plus a recessed cap underneath.
    hem = body[0]
    hem_out = hem - hem.mean(axis=0)
    hem_out[:, 1] = 0
    hem_out /= np.linalg.norm(hem_out, axis=1, keepdims=True)
    rib_ring(m, hem + np.array([0, 0.6, 0]), hem_out, 0.55, flip=True)
    m.add_fan(hem + np.array([0, 0.8, 0]), hem.mean(axis=0) + np.array([0, 1.5, 0]), flip=True)
    return m


def build_sleeve(side):
    """side = +1 (right, +x) or -1 (left)."""
    m = Mesh()
    ang = math.radians(42)  # below horizontal
    direction = np.array([side * math.cos(ang), -math.sin(ang), 0.0])
    start = np.array([side * 18.5, 62.5, 0.0])
    length = 26.0
    n = 34
    path = np.array([start + direction * (length * t) for t in np.linspace(0, 1, n)])
    perp_xy = np.array([-direction[1], direction[0], 0.0]) * side  # up-ish
    perp_z = np.array([0.0, 0.0, 1.0])
    t = np.linspace(0, 1, n)
    ra = 10.6 - 1.6 * t + 0.5 * smoothstep(0.85, 1.0, t)  # in the xy-plane, slight flare at the hem
    rb = 7.4 - 0.8 * t  # front-back: sleeves are flatter than they are tall
    axis_a = np.tile(perp_xy, (n, 1))
    axis_b = np.tile(perp_z, (n, 1))
    nu = 112
    tube = tube_along(path, ra, rb, axis_a, axis_b, nu)
    th = np.linspace(0, TAU, nu, endpoint=False)
    radial = (np.cos(th)[None, :, None] * axis_a[:, None, :] + np.sin(th)[None, :, None] * axis_b[:, None, :])
    under = smoothstep(0.15, 1.0, -np.cos(th))[None, :]
    tt = t[:, None]
    creases = 0.45 * under * np.sin(TAU * (tt * 3.3) + 0.8 * np.sin(th[None, :] * 2)) * (1 - 0.6 * tt)
    armhole = -0.3 * np.exp(-(((tt - 0.13) / 0.025) ** 2))
    noise = 0.12 * np.sin(5 * th[None, :] + 9 * tt) + 0.08 * np.sin(3 * th[None, :] - 14 * tt + 1)
    tube = tube + radial * (creases + armhole + noise)[..., None]
    if side < 0:
        tube = tube[:, ::-1]
    m.add_grid(tube)
    end = tube[-1]
    cuff_out = end - path[-1]
    cuff_out /= np.linalg.norm(cuff_out, axis=1, keepdims=True)
    rib_ring(m, end - direction * 0.7, cuff_out, 0.55, flip=side < 0)
    m.add_fan(end - direction * 0.6, path[-1] - direction * 0.8, flip=True)
    return m


def build_print(front=True, nu=48, nv=64):
    """30 x 40 cm patch following the chest/back surface, 0.25 cm proud of it."""
    us = np.linspace(0, 1, nu + 1)
    vs = np.linspace(0, 1, nv + 1)
    top, bottom = 61.0, 21.0  # cm from the hem
    pos, uv = [], []
    for v in vs:
        y = bottom + (top - bottom) * v
        for u in us:
            x = (-15 + 30 * u) if front else (15 - 30 * u)
            z = z_on_surface(x, y, front)
            n = surface_normal(np.array(x), np.array(y), np.array(z))
            lift = float(fold_field(x, y, z)) + 0.28  # same folds as the body, just proud of it
            pos.append((x + n[0] * lift, y, z + n[2] * lift))
            uv.append((u, v))  # v = 1 at the top (CanvasTexture flipY = true)
    pos = np.array(pos)
    uv = np.array(uv)
    f = []
    w = nu + 1
    for j in range(nv):
        for i in range(nu):
            a, b, c, d = j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i
            # The back patch's x runs the other way, which already turns its faces to -z.
            f += [(a, b, c), (a, c, d)]
    return pos, np.array(f), uv


# ---------------------------------------------------------------- GLB writer
def pad4(b, fill=b"\x00"):
    return b + fill * ((4 - len(b) % 4) % 4)


def write_glb(path, parts):
    """Writes the parts as one GLB, quantized with KHR_mesh_quantization (no decoder needed;
    three.js reads it natively, and the admin upload check allows it): positions as int16,
    normals as int8, print UVs as uint16, indices as uint16 when they fit. About half the size
    of float32 data."""
    bin_chunks, views, accessors, meshes, nodes = [], [], [], [], []
    offset = 0

    def add(data, target, stride=None):
        nonlocal offset
        view = {"buffer": 0, "byteOffset": offset, "byteLength": len(data), "target": target}
        if stride:
            view["byteStride"] = stride
        views.append(view)
        data = pad4(data)
        bin_chunks.append(data)
        offset += len(data)
        return len(views) - 1

    # One quantization box for every part, so they stay aligned: q = (v - centre) / half * 32767,
    # undone by each node's translation (centre) and uniform scale (half).
    allv = np.vstack([v for _, v, _, _ in parts])
    lo, hi = allv.min(axis=0), allv.max(axis=0)
    centre = (lo + hi) / 2
    half = float((hi - lo).max() / 2)

    for name, v, f, uv in parts:
        n = vertex_normals(v, f)
        attrs = {}
        q = np.round((v - centre) / half * 32767).astype("<i2")
        padded = np.zeros((len(q), 4), dtype="<i2")
        padded[:, :3] = q
        bv = add(padded.tobytes(), 34962, stride=8)
        accessors.append({"bufferView": bv, "componentType": 5122, "normalized": True, "count": len(v),
                          "type": "VEC3", "min": q.min(axis=0).tolist(), "max": q.max(axis=0).tolist()})
        attrs["POSITION"] = len(accessors) - 1
        qn = np.zeros((len(n), 4), dtype="<i1")
        qn[:, :3] = np.round(n * 127).astype("<i1")
        bv = add(qn.tobytes(), 34962, stride=4)
        accessors.append({"bufferView": bv, "componentType": 5120, "normalized": True, "count": len(n),
                          "type": "VEC3"})
        attrs["NORMAL"] = len(accessors) - 1
        if uv is not None:
            quv = np.round(np.clip(uv, 0, 1) * 65535).astype("<u2")
            bv = add(quv.tobytes(), 34962, stride=4)
            accessors.append({"bufferView": bv, "componentType": 5123, "normalized": True, "count": len(uv),
                              "type": "VEC2"})
            attrs["TEXCOORD_0"] = len(accessors) - 1
        small = len(v) <= 65534
        bv = add(f.astype("<u2" if small else "<u4").ravel().tobytes(), 34963)
        accessors.append({"bufferView": bv, "componentType": 5123 if small else 5125, "count": int(f.size),
                          "type": "SCALAR"})
        meshes.append({"name": name, "primitives": [{"attributes": attrs, "indices": len(accessors) - 1, "material": 0}]})
        nodes.append({"name": name, "mesh": len(meshes) - 1,
                      "translation": centre.tolist(), "scale": [half, half, half]})

    binary = b"".join(bin_chunks)
    gltf = {
        "asset": {"version": "2.0", "generator": "onepac build_shirt.py"},
        "extensionsUsed": ["KHR_mesh_quantization"],
        "extensionsRequired": ["KHR_mesh_quantization"],
        "scene": 0,
        "scenes": [{"nodes": list(range(len(nodes)))}],
        "nodes": nodes,
        "meshes": meshes,
        "materials": [{"name": "Garment", "pbrMetallicRoughness": {"baseColorFactor": [0.08, 0.24, 0.18, 1], "metallicFactor": 0, "roughnessFactor": 0.85}}],
        "accessors": accessors,
        "bufferViews": views,
        "buffers": [{"byteLength": len(binary)}],
    }
    js = pad4(json.dumps(gltf, separators=(",", ":")).encode(), b" ")
    total = 12 + 8 + len(js) + 8 + len(binary)
    with open(path, "wb") as fh:
        fh.write(struct.pack("<III", 0x46546C67, 2, total))
        fh.write(struct.pack("<II", len(js), 0x4E4F534A) + js)
        fh.write(struct.pack("<II", len(binary), 0x004E4942) + binary)


def merge(meshes):
    vs, fs, base = [], [], 0
    for m in meshes:
        v, f = m.arrays()
        vs.append(v)
        fs.append(f + base)
        base += len(v)
    return np.vstack(vs), np.vstack(fs)


def build():
    body_v, body_f = merge([build_body(), build_sleeve(+1), build_sleeve(-1)])
    pf = build_print(True)
    pb = build_print(False)
    return [("Body", body_v, body_f, None), ("PrintFront", *pf), ("PrintBack", *pb)]


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "onepac-tshirt.glb"
    parts = build()
    write_glb(out, parts)
    for name, v, f, _ in parts:
        print(f"{name}: {len(v)} vertices, {len(f)} triangles")
