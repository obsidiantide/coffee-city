"""Procedural bean (two halves), cup and saucer. Run: python blender/models.py (needs bpy)."""
import bpy, bmesh, math, os
from mathutils import Vector, noise

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "models")

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def obj_from(name, verts, faces, mat=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.validate()
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    if mat: me.materials.append(mat)
    return o

def material(name, color, rough):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    return m

def bean_half(side, mat, inner, n=96, m=64):  # n along, m around
    # length along Z (Blender up), flat grooved face toward -Y (glTF +Z, the camera).
    A, C, BACK, FRONT = 0.69, 1.0, 0.54, 0.30
    crease = lambda t: 0.085 * math.sin(t * math.pi * 1.15) * (1 - t * t)
    verts, faces = [], []
    for i in range(n + 1):
        t = -math.cos(math.pi * i / n)            # -1..1 along the bean
        w = math.sqrt(max(0.0, 1 - t * t))
        for j in range(m + 1):
            phi = math.pi * j / m                  # front (0) -> outer edge -> back (pi)
            s, c = math.sin(phi), math.cos(phi)
            x = side * A * w * s
            depth = FRONT if c > 0 else BACK
            y = -depth * w * math.copysign(abs(c) ** (0.55 if c > 0 else 0.9), c)
            d = abs(x)
            if c > 0:                              # groove lips on the flat face
                y += 0.25 * w * math.exp(-(d / 0.11) ** 2) - 0.035 * w * math.exp(-((d - 0.18) / 0.10) ** 2)
            x += crease(t)
            r = 1 + 0.012 * noise.noise(Vector((x * 4, y * 4, t * 4)))
            verts.append((x * r, y * r, C * t * r))
    k = m + 1
    for i in range(n):
        for j in range(m):
            a = i * k + j
            faces.append((a, a + 1, a + k + 1, a + k))
    outer = len(faces)
    for i in range(n):                             # cut face closes the half
        faces.append((i * k, (i + 1) * k, (i + 1) * k + m, i * k + m))
    o = obj_from("BeanR" if side > 0 else "BeanL", verts, faces, mat)
    o.data.materials.append(inner)
    for p in o.data.polygons:
        if all(abs(o.data.vertices[v].co.x - crease(o.data.vertices[v].co.z / C)) < 0.012 for v in p.vertices):
            p.material_index = 1; p.use_smooth = False
    return o

def lathe(name, profile, mat, seg=128):
    verts, faces, n = [], [], len(profile)
    for s in range(seg):
        a = 2 * math.pi * s / seg
        verts += [(r * math.cos(a), r * math.sin(a), z) for r, z in profile]
    for s in range(seg):
        t = (s + 1) % seg
        for i in range(n - 1):
            faces.append((s * n + i, t * n + i, t * n + i + 1, s * n + i + 1))
    return obj_from(name, verts, faces, mat)

def handle(mat):
    cu = bpy.data.curves.new("h", "CURVE"); cu.dimensions = "3D"
    cu.bevel_depth = 0.085; cu.bevel_resolution = 8; cu.resolution_u = 32; cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER")
    pts = [((0.93, 0, 1.00), (0.80, 0, 0.98), (1.45, 0, 1.08)),
           ((1.40, 0, 0.68), (1.42, 0, 0.98), (1.38, 0, 0.36)),
           ((0.74, 0, 0.30), (1.10, 0, 0.24), (0.62, 0, 0.34))]
    sp.bezier_points.add(len(pts) - 1)
    for p, (co, l, r) in zip(sp.bezier_points, pts):
        p.co, p.handle_left, p.handle_right = co, l, r
    o = bpy.data.objects.new("Handle", cu); bpy.context.collection.objects.link(o)
    cu.materials.append(mat)
    return o

def export(name):
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + ".glb"), export_format="GLB",
                              export_apply=True, export_yup=True)

os.makedirs(OUT, exist_ok=True)
reset()
roast = material("Roast", (0.09, 0.035, 0.012), 0.38)
cut = material("Cut", (0.22, 0.11, 0.045), 0.7)
for side in (-1, 1): bean_half(side, roast, cut)
export("bean")

reset()
glaze = material("Glaze", (0.85, 0.80, 0.72), 0.16)
lathe("Body", [(0, 0.05), (0.52, 0.05), (0.56, 0.0), (0.62, 0.0), (0.66, 0.07), (0.86, 0.32), (0.97, 0.68),
               (1.02, 1.20), (1.015, 1.24), (0.985, 1.255), (0.955, 1.24), (0.945, 1.19), (0.90, 0.70),
               (0.79, 0.36), (0.58, 0.18), (0, 0.15)], glaze)
handle(glaze)
export("cup")

reset()
glaze = material("Glaze", (0.85, 0.80, 0.72), 0.16)
lathe("Saucer", [(0, -0.04), (0.82, -0.04), (0.86, -0.10), (0.96, -0.10), (1.20, -0.04), (1.72, 0.14),
                 (1.76, 0.18), (1.72, 0.20), (1.20, 0.05), (0.80, 0.01), (0.74, 0.03), (0.68, 0.0), (0, 0.0)], glaze)
export("saucer")

# ---- the brand mark: cream sticker with the brown drawing raised on both faces
import json

def prism(name, poly, z0, z1, mat, bevel):
    bm = bmesh.new()
    vs = [bm.verts.new((x, z0, z)) for x, z in poly]
    f = bm.faces.new(vs)
    ex = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, z1 - z0, 0), verts=[e for e in ex["geom"] if isinstance(e, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(mat)
    m = o.modifiers.new("b", "BEVEL"); m.width = bevel; m.segments = 3; m.limit_method = "ANGLE"; m.angle_limit = math.radians(50)
    return o

reset()
mark = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "mark.json")))
cream = material("Cream", (0.93, 0.85, 0.57), 0.42)
brown = material("Brown", (0.17, 0.052, 0.012), 0.3)
prism("Halo", mark["halo"], -0.07, 0.07, cream, 0.03)
for i, p in enumerate(mark["brown"]):
    d = 0.11 + 0.0008 * (i % 5)
    prism(f"Ink{i}", p, -d, d, brown, 0.008)
export("mark")

# ---- a single-mesh bean for the ones thrown by a click (up to 90 at once, each a few dozen pixels)
reset()
roast = material("Roast", (0.09, 0.035, 0.012), 0.38)
halves = [bean_half(side, roast, roast, n=48, m=32) for side in (-1, 1)]
for o in halves:
    o.data.materials.clear(); o.data.materials.append(roast)
    for p in o.data.polygons: p.material_index = 0
    o.select_set(True)
bpy.context.view_layer.objects.active = halves[0]
bpy.ops.object.join()
export("beanlo")
