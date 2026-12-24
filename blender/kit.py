"""Small modelling kit on top of bpy: every part carries its own paint, so a whole
building is one mesh with one material. Two vertex attributes travel into glTF:
  _PAINT  r, g, b (sRGB), ambient occlusion
  _FX     tint (0..1: takes the colour of the instance), glow (when its light comes on), metal, roughness
Blender is Z-up; the front of a building looks towards -Y, which becomes +Z in glTF."""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

CREAM, MILK, CARAMEL, ESPRESSO, CHOC = "f4e6bf", "fdf6e0", "c7813f", "34170a", "6a3413"
GREEN, SAGE, TERRA, COPPER, STEEL, GOLD = "1f5c38", "7fa877", "b9502c", "cf7a45", "d9d4c6", "e2b04a"
GLASS, WAFER, LEAF, CHERRY = "3d4a48", "dba65a", "3c8a45", "c8321e"

def rgb(h): return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))

FAR = 0  # 1: models for the far side of the city, 2: for the whole city seen from above the cup; no parts thinner than a pixel there

class Model:
    def __init__(self, name, seed=1):
        self.name, self.bm, self.rnd = name + ("", "_far", "_mini")[FAR], bmesh.new(), random.Random(seed)
        self.paint = self.bm.verts.layers.float_color.new("_PAINT")
        self.fx = self.bm.verts.layers.float_color.new("_FX")
        self.stack = [Matrix()]

    # everything built inside `with m.at(...)` is moved together
    def at(self, x=0, y=0, z=0, rz=0, rx=0, ry=0, s=1):
        m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Rotation(rx, 4, "X") @ Matrix.Rotation(ry, 4, "Y") @ (Matrix.Diagonal((*s, 1)) if isinstance(s, tuple) else Matrix.Scale(s, 4))
        outer = self
        class Scope:
            def __enter__(_): outer.stack.append(outer.stack[-1] @ m)
            def __exit__(_, *a): outer.stack.pop()
        return Scope()

    def add(self, src, col, tint=0, glow=0, metal=0, rough=.6, keep=False):
        """Copy a bmesh into the model with one paint."""
        if FAR and src.verts:
            span = sorted(max(v.co[k] for v in src.verts) - min(v.co[k] for v in src.verts) for k in range(3))
            if span[1] < (0, .13, .3)[FAR] and not glow and not keep: src.free(); return
        c, M = rgb(col), self.stack[-1]
        flip = M.determinant() < 0
        vs = []
        for v in src.verts:
            n = self.bm.verts.new(M @ v.co); n[self.paint] = (*c, 1); n[self.fx] = (tint, glow, metal, rough); vs.append(n)
        src.verts.index_update()
        for f in src.faces:
            ids = [vs[v.index] for v in f.verts]
            try: g = self.bm.faces.new(reversed(ids) if flip else ids)
            except ValueError: continue
            g.smooth = True
        src.free()

    def box(self, w, d, h, x=0, y=0, z=0, col=CREAM, bevel=.05, seg=2, taper=1, **fx):
        """Base centre at (x, y, z)."""
        b = bmesh.new(); bmesh.ops.create_cube(b, size=1); bevel = 0 if FAR and max(w, d, h) < (0, 2, 9)[FAR] else bevel; seg = 1 if FAR else seg
        for v in b.verts:
            k = taper if v.co.z > 0 else 1
            v.co = Vector((v.co.x * w * k + x, v.co.y * d * k + y, (v.co.z + .5) * h + z))
        if bevel: bmesh.ops.bevel(b, geom=b.edges[:], offset=min(bevel, w * .45, d * .45, h * .45), segments=seg, profile=.6, affect="EDGES")
        self.add(b, col, **fx)

    def lathe(self, prof, x=0, y=0, z=0, seg=32, col=CREAM, a0=0, a1=None, sx=1, sy=1, **fx):
        seg = max(7, seg // (1, 2, 3)[FAR]) if FAR and seg > 8 else seg; b = bmesh.new(); full = a1 is None; n = seg if full else seg + 1; a1 = 2 * math.pi if full else a1
        rings = []
        for r, h in prof:
            if r < 1e-4: rings.append([b.verts.new((x, y, z + h))] * n)
            else: rings.append([b.verts.new((x + r * sx * math.cos(a0 + (a1 - a0) * i / seg), y + r * sy * math.sin(a0 + (a1 - a0) * i / seg), z + h)) for i in range(n)])
        for p, q in zip(rings, rings[1:]):
            for i in range(seg):
                j = (i + 1) % n; f = []
                for v in (p[i], p[j], q[j], q[i]):
                    if v not in f: f.append(v)
                if len(f) > 2: b.faces.new(f)
        self.add(b, col, **fx)

    def cyl(self, r, h, x=0, y=0, z=0, r2=None, bevel=.04, **kw):
        r2 = r if r2 is None else r2; b = min(bevel, h * .4, max(r2, .01) * .5)
        self.lathe([(0, 0), (r - b, 0), (r, b), (r2, h - b), (max(0, r2 - b), h), (0, h)], x, y, z, **kw)

    def ball(self, r, x=0, y=0, z=0, seg=20, rings=10, squash=1, **kw):
        self.lathe([(r * math.sin(math.pi * i / rings), -r * squash * math.cos(math.pi * i / rings)) for i in range(rings + 1)], x, y, z, seg=seg, **kw)

    def tube(self, pts, r, seg=10, steps=8, col=CHOC, r1=None, cap=True, flat=1, **fx):
        """Smooth sweep through points; r may shrink to r1."""
        P = [Vector(p) for p in pts]; path = []
        for i in range(len(P) - 1):
            a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
            for k in range(steps):
                t = k / steps; path.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        path.append(P[-1])
        r1 = r if r1 is None else r1; b = bmesh.new(); rings = []; up = None
        for i, p in enumerate(path):
            t = (path[min(i + 1, len(path) - 1)] - path[max(0, i - 1)]).normalized()
            if up is None: up = Vector((0, 1, 0)) if abs(t.y) < .9 else Vector((1, 0, 0))
            u = (up - t * up.dot(t)).normalized(); up = u; v = t.cross(u)
            rad = r(i / (len(path) - 1)) if callable(r) else r + (r1 - r) * i / (len(path) - 1)
            rings.append([b.verts.new(p + (u * math.cos(2 * math.pi * k / seg) * flat + v * math.sin(2 * math.pi * k / seg)) * rad) for k in range(seg)])
        for p, q in zip(rings, rings[1:]):
            for k in range(seg): b.faces.new((p[k], p[(k + 1) % seg], q[(k + 1) % seg], q[k]))
        if cap: b.faces.new(reversed(rings[0])); b.faces.new(rings[-1])
        self.add(b, col, **fx)

    def slab(self, poly, depth, x=0, y=0, z=0, col=CREAM, bevel=.03, **fx):
        """Outline in the X-Z plane, `depth` along Y, centred on y."""
        b = bmesh.new(); f = b.faces.new([b.verts.new((x + p[0], y - depth / 2, z + p[1])) for p in poly])
        if FAR == 2 and depth < .2:  # a window from a street away: its front is all there is
            if f.normal.y > 0 or (f.normal_update() or f.normal.y > 0): f.normal_flip()
            self.add(b, col, **fx); return
        ex = bmesh.ops.extrude_face_region(b, geom=[f]); bmesh.ops.translate(b, vec=(0, depth, 0), verts=[e for e in ex["geom"] if isinstance(e, bmesh.types.BMVert)])
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        if bevel:
            es = [e for e in b.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .8]
            bmesh.ops.bevel(b, geom=es, offset=bevel, segments=2, profile=.6, affect="EDGES")
        self.add(b, col, **fx)

    # ---- openings, built on a wall that looks towards -Y at y
    def window(self, x, y, z, w=.42, h=.62, frame=MILK, arch=False, sill=True, glow=None, depth=.07):
        g = self.rnd.uniform(.15, 1) if glow is None else glow
        def shape(w, h):
            if not arch: return [(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)]
            r = w / 2; return [(-r, 0), (r, 0)] + [(r * math.cos(a), h - r + r * math.sin(a)) for a in [math.pi * k / 8 for k in range(9)]]
        e = .07
        self.slab([(px, pz - e * (pz < .01)) for px, pz in shape(w + 2 * e, h + e)], depth, x, y, z, col=frame, bevel=0, rough=.5)
        self.slab(shape(w, h), depth, x, y - .02, z, col=GLASS, bevel=0, glow=g, rough=.12)
        self.box(.035, .03, h - .02, x, y - depth / 2 - .025, z + .01, col=frame, bevel=0)
        self.box(w, .03, .035, x, y - depth / 2 - .025, z + h * .52, col=frame, bevel=0)
        if sill: self.box(w + .24, .16, .06, x, y - .05, z - .1, col=frame, bevel=0)

    def door(self, x, y, z, w=.62, h=1.15, col=GREEN):
        r = w / 2; shape = lambda q, g: [(-q, 0), (q, 0)] + [(q * math.cos(a), g - q + q * math.sin(a)) for a in [math.pi * k / 10 for k in range(11)]]
        self.slab(shape(r + .09, h + .09), .1, x, y, z, col=MILK, bevel=.02)
        self.slab(shape(r, h), .1, x, y - .025, z, col=col, bevel=.015, rough=.35)
        self.slab([(p[0] * .62, p[1] * .5 + h * .42) for p in shape(r, h)], .1, x, y - .04, z, col=GLASS, bevel=0, glow=.9, rough=.12)
        self.ball(.04, x + r * .68, y - .1, z + h * .42, seg=8, rings=5, col=GOLD, metal=1, rough=.25)
        self.box(w + .4, .3, .1, x, y - .14, z - .02, col=STEEL, bevel=.02, seg=1)

    def awning(self, x, y, z, w, d=.6, n=6, a=GREEN, b=MILK, drop=.32, tint=0):
        s = w / n
        for i in range(n):
            c = a if i % 2 == 0 else b; q = x - w / 2 + s * (i + .5); m = bmesh.new()
            rows = [(0, 0), (-d * .5, -drop * .36), (-d, -drop)]
            top = [[m.verts.new((q + k * s, y + yy, z + zz)) for k in (-.5, .5)] for yy, zz in rows]
            lip = [m.verts.new((q - s / 2 * math.cos(math.pi * k / 6), y - d - .015, z - drop - .02 - s * .42 * math.sin(math.pi * k / 6))) for k in range(7)]
            for p, r in zip(top, top[1:]): m.faces.new((p[0], r[0], r[1], p[1]))
            m.faces.new([top[-1][0]] + lip + [top[-1][1]])
            back = bmesh.ops.duplicate(m, geom=m.faces[:]); bmesh.ops.translate(m, vec=(0, .012, -.03), verts=[e for e in back["geom"] if isinstance(e, bmesh.types.BMVert)])
            bmesh.ops.reverse_faces(m, faces=[e for e in back["geom"] if isinstance(e, bmesh.types.BMFace)])
            self.add(m, c, tint=tint if i % 2 == 0 else 0, rough=.75)

    def drop_hidden(self, ground):
        """Remove faces that no eye can ever reach: backs of window frames, walls inside walls, undersides on the ground."""
        bm = self.bm; tree = BVHTree.FromBMesh(bm); rays = []
        for i in range(48):
            u, a = (i + .5) / 48, i * 2.39996; r = math.sqrt(1 - u * u); rays.append((r * math.cos(a), r * math.sin(a), u))
        rays = [rays[i * 17 % 48] for i in range(48)]; dead = []; rnd = random.Random(3)
        for f in bm.faces:
            n = f.normal
            if n.length < .5: continue
            t = n.orthogonal().normalized(); b = n.cross(t); c = f.calc_center_median(); seen = False
            vs = [v.co for v in f.verts]; spots = [c] + [c.lerp(v, .8) for v in vs]                      # the bigger the face, the more places to look from
            for _ in range(min(400, int(f.calc_area() * 60))):
                k = rnd.randrange(len(vs)); q = rnd.random() ** .5; spots.append(c.lerp(vs[k - 1].lerp(vs[k], rnd.random()), q))
            for p in spots:
                o = p + n * .004
                if ground and o.z < .004: continue
                for x, y, z in rays:
                    w = t * x + b * y + n * z
                    if ground and w.z < 0: continue
                    if tree.ray_cast(o, w, 40)[0] is None: seen = True; break
                if seen: break
            if not seen: dead.append(f)
        k = len(bm.faces); bmesh.ops.delete(bm, geom=dead, context="FACES"); return len(dead) / k

    def finish(self, ao=True, reach=2.6, rays=28, ground=True, low=.32, cull=True):
        bm = self.bm; bm.normal_update()
        if ao:
            tree = BVHTree.FromBMesh(bm); rnd = random.Random(5); dirs = []
            for i in range(rays):                          # even hemisphere, cosine-weighted
                u, a = (i + .5) / rays, i * 2.39996; r = math.sqrt(u); dirs.append(Vector((r * math.cos(a), r * math.sin(a), math.sqrt(1 - u))))
            for v in bm.verts:
                n = v.normal
                if n.length < .5: continue
                t = n.orthogonal().normalized(); b = n.cross(t); o = v.co + n * .012; hit = 0
                for d in dirs:
                    w = t * d.x + b * d.y + n * d.z
                    q = tree.ray_cast(o, w, reach); k = 0
                    if q[0] is not None: k = 1 - (q[3] / reach) ** 1.2 * .8
                    elif ground and w.z < -.02 and o.z / -w.z < reach: k = .75 * (1 - o.z / -w.z / reach * .6)
                    hit += k
                p = v[self.paint]; v[self.paint] = (p[0], p[1], p[2], max(low, 1 - hit / rays))
        gone = self.drop_hidden(ground) if ao and cull else 0
        me = bpy.data.meshes.new(self.name); bm.to_mesh(me); bm.free()
        me.set_sharp_from_angle(angle=math.radians(38))
        o = bpy.data.objects.new(self.name, me); bpy.context.collection.objects.link(o)
        w = o.modifiers.new("w", "WEIGHTED_NORMAL"); w.keep_sharp = True
        print(f"{self.name:12s} {sum(len(p.vertices) - 2 for p in me.polygons):6d} tris, {gone:.0%} hidden removed")
        return o

def new_scene(): bpy.ops.wm.read_factory_settings(use_empty=True)
def export(path):
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_apply=True, export_yup=True, export_attributes=True,
                              export_materials="NONE", export_animations=False, export_texcoords=False)
