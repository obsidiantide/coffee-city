"""Plans the city: river, canals, quays, streets. Writes src/city.json, the ground and the cup.
Run after city.py: python blender/layout.py, then node tools/pack.mjs"""
import os, sys, json, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, ".."); sys.path.insert(0, HERE)
from kit import *
import numpy as np
from mathutils.geometry import tessellate_polygon
from shapely.geometry import Polygon, LineString, Point, box as rect, MultiPolygon
from shapely.affinity import rotate, translate
from shapely.ops import nearest_points, unary_union
from PIL import Image, ImageDraw, ImageFilter
R = random.Random(12); pi = math.pi
# plan coordinates are (x, z) of three.js

def smooth(pts, n=14):
    P = [np.array(p, float) for p in pts]; out = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        for k in range(n):
            t = k / n; out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return LineString(out + [P[-1]])

river = smooth([(-6, 60), (-8, 50), (-11, 41), (-17, 32), (-20, 21), (-14, 10.5), (0, 6), (12, 3.5), (20, -5), (18, -17), (8, -23.7), (-6, -24.5), (-18, -28), (-25, -38), (-29, -56)])
canals = [smooth(c) for c in ([(-19, 23), (-33, 30), (-56, 32)], [(20, -4), (33, 4), (56, 7)], [(8, -24), (12, -38), (14, -56)], [(6, 5), (15, 19), (30, 32), (42, 46)], [(-15, 11), (-32, 6), (-56, -4)])]
basin = Point(25, -13).buffer(8.6, 48)
water = unary_union([river.buffer(3.7, 16), basin] + [c.buffer(1.9, 16) for c in canals]).buffer(1.2).buffer(-1.2)
land = Point(0, 0).buffer(47, 96).difference(water).buffer(-.8).buffer(.8)
islands = [g for g in (land.geoms if isinstance(land, MultiPolygon) else [land]) if g.area > 12]
land = MultiPolygon(islands); shore = land.boundary

PATH = json.load(open(os.path.join(ROOT, "src", "path.json")))
line = LineString([(k["p"][0], k["p"][2]) for k in PATH["keys"] if k["p"][1] < 9 and math.hypot(k["p"][0], k["p"][2]) < 47])

face = lambda x, z, tx, tz: math.atan2(tx - x, tz - z)
SIZE = dict(cuphouse=(4.6, 4.6), cuptower=(4.4, 4.4), cezve=(4.2, 4.2), moka=(4.2, 4.2), sugar=(3.9, 3.9), press=(3.8, 3.8), armudu=(4.1, 4.1), wafer2=(3.1, 3.0), wafer3=(2.8, 2.9), choc3=(3.6, 3.1), choc4=(3.2, 3.1), arch3=(3.8, 3.3), arch2=(3.0, 3.1), kiosk=(2.4, 2.4), terrace=(2.4, 2.4), tree1=(1.5, 1.5), tree2=(1.5, 1.5), bush=(1.3, 1.3), lamp=(.5, .5))
TINT = dict(house=["f4e6bf", "e9b98a", "d98f6a", "a9c2a0", "efd9a7", "cf7a5a", "e6c7b0", "8fb39a"], cup=["fdf6e0", "f4e6bf", "2f7048", "c96a45", "e3b25f", "7fa877"])
items, used = [], []
def put(kind, x, z, rot, s=1, tint=None): items.append([kind, round(x, 3), round(z, 3), round(rot, 4), round(s, 3), tint or "ffffff"])
def foot(kind, x, z, rot, s=1, pad=0):
    w, d = SIZE[kind]; return translate(rotate(rect(-w * s / 2 - pad, -d * s / 2 - pad, w * s / 2 + pad, d * s / 2 + pad), -math.degrees(rot), origin=(0, 0)), x, z)

# ---- landmarks keep their squares free
MARKS = dict(plinth=(-7, 22, 0), roastery=(2.2, -4.6, 0), clock=(-10.5, -33.6, face(-10.5, -33.6, 1, -24)), wheelbase=(29.5, -27.5, face(29.5, -27.5, 21, 0)), gantry=(34.9, -9.5, 0), cafe=(-33.5, -27.3, pi / 2))
FLAMES = [(-11.8, -8.4, 1.0, .4), (-7.2, -15.2, 1.12, 2.4), (-.4, -16.2, .92, 4.4)]
keep = [Point(-7, 22).buffer(5.6), rect(-4.2, -9, 8.4, 2), Point(-10.5, -33.6).buffer(2.9), Point(29.5, -27.5).buffer(6), Point(34.9, -9.5).buffer(4.2), rect(-38.5, -33.2, -22, -21.6)] + [Point(x, z).buffer(3.5 * s) for x, z, s, _ in FLAMES]
bridges = [(-19.6, 17.6, .12, 1), (10.6, -22.6, pi / 2 - .35, 1)]
for x, z, a, s in bridges:
    c, n = math.cos(a), -math.sin(a); keep += [Point(x + c * 6.6, z + n * 6.6).buffer(1.9), Point(x - c * 6.6, z - n * 6.6).buffer(1.9)]
view = [LineString([(-15, 36), (-7, 22)]).buffer(2.6), LineString([(-1, -23.5), (-10.5, -33.6)]).buffer(2.4), LineString([(-6, 9.5), (2, -4)]).buffer(2.5)]
blocked = unary_union(keep + view); inner = land.buffer(-1.15)

def fits(poly): return inner.contains(poly) and not blocked.intersects(poly) and not any(poly.intersects(u) for u in used)
tall = lambda x, z: math.hypot(x, z + 6) < 26
def tint(kind): return R.choice(TINT["cup" if kind in ("cuphouse", "cuptower", "armudu", "sugar") else "house"])

def walk(line, off, kinds, gap, chance=1):
    """Rows of houses that look at the water."""
    d, L = R.uniform(0, 1), line.length
    while d < L:
        kind = R.choices(*zip(*kinds.items()))[0]; w, dp = SIZE[kind]; s = R.uniform(.94, 1.06); ok = False
        if R.random() < chance:
            a, b = line.interpolate((d) % L), line.interpolate((d + w * s) % L); mx, mz = (a.x + b.x) / 2, (a.y + b.y) / 2; tx, tz = b.x - a.x, b.y - a.y; q = math.hypot(tx, tz) or 1
            for sg in (1, -1):
                nx, nz = -tz / q * sg, tx / q * sg; o = off + dp * s / 2; x, z = mx + nx * o, mz + nz * o
                if land.contains(Point(mx + nx * .6, mz + nz * .6)):
                    rot = face(x, z, mx, mz); f = foot(kind, x, z, rot, s, .06)
                    if fits(f): put(kind, x, z, rot, s, tint(kind)); used.append(f); ok = True
        d += w * s + gap if ok else .7
row = dict(wafer2=4, wafer3=4, choc3=3, choc4=2, arch3=3, arch2=4, cuphouse=5, sugar=2, cuptower=2.4, cezve=2.4, moka=1.2, press=1.2)
for g in islands:
    for r in [g.exterior] + list(g.interiors): walk(r, 1.55, row, .18)
# ---- behind the first row: towers in the middle, houses at the edge
for _ in range(9000):
    a, q = R.uniform(0, 2 * pi), 45 * math.sqrt(R.random()); x, z = q * math.cos(a), q * math.sin(a)
    kinds = dict(moka=4, cuptower=4, cezve=4, press=4, armudu=2, choc4=2, sugar=2) if tall(x, z) else dict(cuphouse=3, cezve=2, moka=2, press=2, sugar=2, armudu=1, wafer3=3, arch3=3, choc3=3, cuptower=2)
    kind = R.choices(*zip(*kinds.items()))[0]; n = nearest_points(shore, Point(x, z))[0]; rot = face(x, z, n.x, n.y); s = R.uniform(.92, 1.15) * (1.12 if tall(x, z) else 1)
    f = foot(kind, x, z, rot, s, .3)
    if fits(f): put(kind, x, z, rot, s, tint(kind)); used.append(f)
for _ in range(6000):                                                                                 # small houses fill what is left
    a, q = R.uniform(0, 2 * pi), 45 * math.sqrt(R.random()); x, z = q * math.cos(a), q * math.sin(a); kind = R.choice(["wafer2", "wafer3", "arch2"]); n = nearest_points(shore, Point(x, z))[0]; rot = face(x, z, n.x, n.y); f = foot(kind, x, z, rot, .95, .12)
    if fits(f): put(kind, x, z, rot, .95, tint(kind)); used.append(f)
houses = len(items)
# ---- quays: lamps, trees, café tables, ferns
lamps = []
keepL = unary_union([Point(-7, 22).buffer(3.8), rect(-3, -8.4, 7.4, .6), Point(-10.5, -33.6).buffer(2), Point(29.5, -27.5).buffer(4.6), Point(34.9, -9.5).buffer(3.4), rect(-38, -32.6, -28.6, -22), rect(-29, -30.6, -21, -23.4)] + keep[-4:] + [Point(x, z).buffer(3.1 * s) for x, z, s, _ in FLAMES]); near = land.buffer(-.3)
free = lambda p: near.contains(p) and not keepL.intersects(p) and not any(p.intersects(u) for u in used)
for g in islands:
    for r in [g.exterior] + list(g.interiors):
        k = 0; d = 1.0
        while d < r.length:
            p = r.interpolate(d); q = r.interpolate(d + .05); tx, tz = (q.x - p.x) / .05, (q.y - p.y) / .05
            for sg in (1, -1):
                if land.contains(Point(p.x - tz * sg * .5, p.y + tx * sg * .5)):
                    nx, nz = -tz * sg, tx * sg; kind = ["lamp", "tree1", "bush", "terrace", "lamp", "bush", "tree2", "bush"][k % 8]; o = .55 if kind == "lamp" else .85; s = R.uniform(.85, 1.1) if kind != "lamp" else 1
                    if kind == "terrace": o, s = .95, .62
                    x, z = p.x + nx * o, p.y + nz * o; f = Point(x, z).buffer(SIZE[kind][0] * s * .45)
                    if free(f):
                        put(kind, x, z, face(x, z, p.x, p.y) + (0 if kind == "lamp" else R.uniform(0, 6)), s, R.choice(TINT["cup"][2:]) if kind == "terrace" else None); used.append(f)
                        if kind == "lamp": lamps.append((x, z))
            k += 1; d += 1.45
for _ in range(5000):                                                                                 # greenery in the leftovers
    a, q = R.uniform(0, 2 * pi), 45.5 * math.sqrt(R.random()); x, z = q * math.cos(a), q * math.sin(a); kind = R.choices(["tree1", "tree2", "bush", "kiosk", "terrace"], [3, 3, 5, .35, .5])[0]; s = R.uniform(.8, 1.2)
    f = foot(kind, x, z, 0, s, -.05)
    if free(f) and not any(v.intersects(f) for v in view): n = nearest_points(shore, Point(x, z))[0]; put(kind, x, z, face(x, z, n.x, n.y), s); used.append(f)
boats = []
for src, n in [(river, 26)] + [(c, 7) for c in canals]:
    for _ in range(n * 6):
        d = R.uniform(4, src.length - 6); p = src.interpolate(d); q = src.interpolate(d + .1); t = math.atan2(q.x - p.x, q.y - p.y); o = R.choice((-1, 1)) * (R.uniform(2.1, 2.7) if src is river else R.uniform(0, .7)); x, z = p.x + math.cos(t) * o, p.y - math.sin(t) * o; P = Point(x, z)
        if math.hypot(x, z) < 45 and line.distance(P) > 2.1 and water.buffer(-.9).contains(P) and all(math.hypot(x - b[0], z - b[1]) > 4.5 for b in boats): boats.append([round(x, 2), round(z, 2), round(t + R.choice((0, pi)), 3), R.choice(TINT["cup"][2:])]); n -= 1
        if n <= 0: break

# ---- baked ground maps: contact shade, lamp light, distance to the quay edge, greens
S, E = 2048, 52; px = lambda p: ((p[0] + E) / (2 * E) * S, (p[1] + E) / (2 * E) * S)
def draw(polys, blur, val=255):
    im = Image.new("L", (S, S), 0); d = ImageDraw.Draw(im)
    for g in polys: d.polygon([px(p) for p in g.exterior.coords], fill=val)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(blur * S / (2 * E))), float) / 255
solid = [foot(k, x, z, r, s, -.12) for k, x, z, r, s, _ in items if k not in ("lamp", "bush", "terrace", "tree1", "tree2")] + [Point(x, z).buffer(2.9 * s) for x, z, s, _ in FLAMES] + [rect(-2.4, -7.6, 6.8, -1.5), Point(-7, 22).buffer(3.5), Point(-10.5, -33.6).buffer(1.7), rect(-37, -32.2, -29.6, -22.6)]
soft = [Point(x, z).buffer(.5 * s) for k, x, z, r, s, _ in items if k in ("bush", "terrace", "tree1", "tree2")]
ao = 1 - .5 * draw(solid, .9) - .38 * draw(solid, .28) - .4 * draw(soft, .35)
yy, xx = np.mgrid[0:S, 0:S]; wx, wz = (xx + .5) / S * 2 * E - E, (yy + .5) / S * 2 * E - E
light = np.zeros((S, S)); 
def glow(x, z, r, k):
    c, w = px((x, z)), int(r * 3 * S / (2 * E)); x0, x1, y0, y1 = max(0, int(c[0]) - w), min(S, int(c[0]) + w), max(0, int(c[1]) - w), min(S, int(c[1]) + w)
    d2 = (wx[y0:y1, x0:x1] - x) ** 2 + (wz[y0:y1, x0:x1] - z) ** 2; light[y0:y1, x0:x1] += k * np.exp(-d2 / r ** 2)
for x, z in lamps: glow(x, z, 1.7, .62)
for k, x, z, r, s, _ in items[:houses]: d = SIZE[k][1] * s / 2 + .3; glow(x + math.sin(r) * d, z + math.cos(r) * d, 1.2, .4)
for x, z in ((-28.6, -29.6), (-28.6, -27.3), (-28.6, -25), (-26.4, -27.3)): glow(x, z, 2.4, .5)
for a in range(6): glow(-7 + 3.6 * math.cos(a * pi / 3), 22 + 3.6 * math.sin(a * pi / 3), 1.6, .5)
edge = np.zeros((S, S), np.uint8)
for k in range(-24, 24):
    im = Image.new("L", (S, S), 0); d = ImageDraw.Draw(im); g = land.buffer(-3 * (k + .5) / 24)
    for q in (g.geoms if isinstance(g, MultiPolygon) else [g]):
        if q.is_empty: continue
        d.polygon([px(p) for p in q.exterior.coords], fill=1)
        for h in q.interiors: d.polygon([px(p) for p in h.coords], fill=0)
    edge += np.asarray(im)
edge = np.asarray(Image.fromarray((edge.astype(float) / 48 * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)), float) / 255
Image.fromarray(np.dstack([np.clip(ao, .12, 1), np.clip(light, 0, 1), edge]).__mul__(255).astype(np.uint8)).resize((1024, 1024), Image.BOX).save(os.path.join(ROOT, "public", "models", "ground.webp"), lossless=True, method=6)

# ---- ground mesh: quays with a rounded kerb
new_scene()
def flat(name, rings, faces):
    V, F = rings, faces; me = bpy.data.meshes.new(name); me.from_pydata([(x, -z, y) for x, y, z in V], [], F); me.validate()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(50)); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); print(name, len(me.polygons)); return o
TOP = .8; V, F = [], []
for g in islands:
    rings = []
    for r in [g.exterior] + list(g.interiors):
        pts = list(r.simplify(.01).segmentize(1.2).coords)[:-1]; n = len(pts); ccw = r.is_ccw; ext = r is g.exterior; layers = []
        for y, off in ((-1.6, .0), (TOP - .14, .0), (TOP - .04, .05), (TOP, .15)):
            ids = []
            for i in range(n):
                a, b = np.array(pts[i - 1]), np.array(pts[(i + 1) % n]); t = (b - a) / (np.linalg.norm(b - a) + 1e-9); nn = np.array([-t[1], t[0]]) * (1 if ccw == ext else -1); nn = nn if ext else nn
                q = np.array(pts[i]) + nn * off; 
                if off and not g.buffer(1e-6).contains(Point(*q)): q = np.array(pts[i]) - nn * off
                ids.append(len(V)); V.append((q[0], y, q[1]))
            layers.append(ids)
        for A, B in zip(layers, layers[1:]):
            for i in range(n): F.append((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]))
        rings.append(layers[-1])
    loops = [[Vector((V[i][0], V[i][2], 0)) for i in r] for r in rings]; idx = [i for r in rings for i in r]
    F += [tuple(idx[i] for i in t) for t in tessellate_polygon(loops)]
flat("Ground", V, F)
export(os.path.join(ROOT, "build", "ground.glb"))

# ---- the cup, the saucer, the title
new_scene()
c = Model("bigcup"); G = dict(col=MILK, rough=.2)
c.lathe([(0, -41.5), (22, -41.5), (23, -44), (28, -44), (29.5, -42), (30.5, -39.5), (41, -31), (49.5, -18), (54, -3), (55.8, 8), (55.5, 8.9), (54.5, 9.2), (53.6, 8.7), (53, 7.5), (51.4, 0), (50.9, -2)], seg=200, **G)
c.lathe([(55.95, 7.4), (56.25, 8.3), (55.7, 9.25), (54.5, 9.55), (53.3, 9.05), (52.95, 8.1)], seg=200, col=CHOC, rough=.3)
c.lathe([(51.62, 1.0), (51.5, .4), (51.42, 0)], seg=200, col="a8662e", rough=.5)                         # coffee ring on the wall
c.tube([(52.5, 0, -1), (66, 0, 5.5), (82, 0, 1), (84, 0, -14), (70, 0, -28), (42, 0, -30)], 4.6, col=MILK, rough=.2, seg=28, steps=16)
c.finish(ao=False)
s = Model("bigsaucer"); s.lathe([(0, -46.2), (52, -46.2), (60, -43.5), (86, -36), (88.4, -34.6), (88, -33.6), (86, -33.5), (74, -37), (60, -40.5), (48, -42.2), (36, -43.4), (32, -44.2), (0, -44.2)], seg=200, **G)
for v in s.bm.verts:                                                                                  # the cup shades the middle of the saucer
    r = math.hypot(v.co.x, v.co.y); q = v[s.paint]; v[s.paint] = (q[0], q[1], q[2], .3 + .7 * min(1, max(0, (r - 30) / 40)) ** .7)
s.lathe([(87.6, -33.3), (86.6, -33.1), (84.5, -33.7)], seg=200, col=CHOC, rough=.3); s.finish(ao=False)
cu = bpy.data.curves.new("t", "FONT"); cu.body = "COFFEE CITY"; cu.font = bpy.data.fonts.load(sys.argv[-1] if sys.argv[-1].endswith("ttf") else os.path.join(HERE, "cormorant.ttf"))
cu.size = 25; cu.extrude = 2.1; cu.bevel_depth = .28; cu.bevel_resolution = 1; cu.resolution_u = 16; cu.align_x = "CENTER"; cu.space_character = 1.04; cu.space_word = .8
o = bpy.data.objects.new("t", cu); bpy.context.collection.objects.link(o); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
b = bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-4)
parts, todo = [], set(b.verts)                                                                        # letter boxes, to aim the camera through the first O
while todo:
    st, comp = [next(iter(todo))], []
    while st:
        v = st.pop()
        if v in todo: todo.remove(v); comp.append(v); st += [e.other_vert(v) for e in v.link_edges]
    xs, ys = [v.co.x for v in comp], [v.co.y for v in comp]; parts.append((min(xs), max(xs), min(ys), max(ys)))
parts.sort(); print("letters", [[round(q, 2) for q in p] for p in parts])
L = Model("letters")                                                                                  # chocolate letters with a cream face
whole = unary_union([Polygon([v.co.xy for v in f.verts]).buffer(.03, 2) for f in b.faces if f.calc_area() > 1e-5 and all(v.co.z > 2.3 for v in f.verts)]).buffer(-.03, 2)
def sheet(shape, z):
    """A flat cap from a clean outline: the font's own caps have cracks where its strokes overlap."""
    m = bmesh.new()
    for g in shape.geoms:
        rings = [list(r.coords)[:-1] for r in [g.exterior] + list(g.interiors)]; vs = [m.verts.new((x, y, z)) for r in rings for x, y in r]
        for t in tessellate_polygon([[Vector((x, y, 0)) for x, y in r] for r in rings]):
            if len(set(t)) == 3:
                f = m.faces.new([vs[i] for i in t]); f.normal_update()
                if f.normal.z < 0: f.normal_flip()
    return m
solid = sheet(whole.buffer(.24, 3).simplify(.01), -2.38); ex = bmesh.ops.extrude_face_region(solid, geom=solid.faces[:]); top = [e for e in ex["geom"] if isinstance(e, bmesh.types.BMVert)]
bmesh.ops.translate(solid, vec=(0, 0, 4.72), verts=top); bmesh.ops.recalc_face_normals(solid, faces=solid.faces)
rim = [e for e in solid.edges if len(e.link_faces) == 2 and all(v.co.z > 0 for v in e.verts) and abs(e.link_faces[0].normal.z - e.link_faces[1].normal.z) > .5]
bmesh.ops.bevel(solid, geom=rim, offset=.22, segments=2, profile=.5, affect="EDGES")
with L.at(0, 0, 0, rx=pi / 2): L.add(solid, CHOC, rough=.3); L.add(sheet(whole.simplify(.008), 2.38), MILK, rough=.3)
L.finish(reach=6, cull=False)
export(os.path.join(ROOT, "build", "cup.glb".replace("cup", "bigcup")))
json.dump(dict(items=items, marks=MARKS, flames=FLAMES, bridges=bridges, boats=boats, river=[[round(q, 2) for q in p] for p in river.coords][::4], letters=[[round(q, 2) for q in p] for p in parts]), open(os.path.join(ROOT, "src", "city.json"), "w"), separators=(",", ":"))
from collections import Counter; print(houses, "houses", Counter(i[0] for i in items), len(boats), "boats")

im = Image.new("RGB", (1000, 1000), "#4a230d"); d = ImageDraw.Draw(im); P = lambda p: ((p[0] + 52) * 9.6, (p[1] + 52) * 9.6)
for g in islands: d.polygon([P(p) for p in g.exterior.coords], fill="#efe0b8")
for k, x, z, r, sc, t in items: d.polygon([P(p) for p in foot(k, x, z, r, sc).exterior.coords], fill="#" + t if t != "ffffff" else "#5a9a55", outline="#40200c"); d.line([P((x, z)), P((x + math.sin(r) * 1.5, z + math.cos(r) * 1.5))], fill="black")
for q in keep: d.polygon([P(p) for p in q.exterior.coords], outline="red")
for k, (x, z, r) in MARKS.items(): d.text(P((x, z)), k, fill="red")
d.line([P(p) for p in line.coords], fill="#00f", width=2)
for b in boats: d.ellipse([P((b[0] - .7, b[1] - .7)), P((b[0] + .7, b[1] + .7))], fill="#fff")
im.save(os.path.join(ROOT, "build", "plan.png"))
