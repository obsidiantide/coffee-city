"""Mark traced from the @coffeecity_az avatar. Writes src/mark.json (used by Blender and the SVG)."""
import json, math, os

CX, CY, S = 632, 488, 400.0

def catmull(pts, n=10):
    out = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for k in range(n):
            t = k / n
            out.append(tuple(0.5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t * t
                                    + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * t ** 3) for d in (0, 1)))
    out.append(pts[-1])
    return out

def stroke(pts, w, smooth=True):
    """Polyline -> closed outline with round caps."""
    p = catmull(pts) if smooth else pts
    left, right, r = [], [], w / 2
    for i, (x, y) in enumerate(p):
        a, b = p[max(i - 1, 0)], p[min(i + 1, len(p) - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dy) or 1
        nx, ny = -dy / L * r, dx / L * r
        left.append((x + nx, y + ny)); right.append((x - nx, y - ny))
    def cap(c, start):
        a0 = math.atan2(start[1] - c[1], start[0] - c[0])
        return [(c[0] + r * math.cos(a0 - math.pi * k / 8), c[1] + r * math.sin(a0 - math.pi * k / 8)) for k in range(1, 8)]
    return left + cap(p[-1], left[-1]) + right[::-1] + cap(p[0], right[0])

halo = [(80,360),(130,318),(205,305),(232,262),(300,238),(352,188),(430,170),(478,120),(490,60),(530,45),(568,62),
        (582,128),(625,175),(668,150),(708,162),(732,212),(800,208),(852,240),(866,298),(985,296),(1100,308),
        (1205,385),(1242,475),(1212,565),(1135,645),(1010,697),(952,765),(1085,775),(1112,828),(1085,888),(975,918),
        (630,928),(255,918),(70,892),(28,832),(70,778),(298,772),(205,678),(112,525),(78,420)]

brown = [
    stroke([(145,385),(172,480),(222,582),(300,668),(392,728),(482,762),(575,776),(668,766),(755,730),(842,660),(910,562),(950,465),(972,358)], 40),
    stroke([(1035,385),(1082,368),(1148,386),(1180,440),(1173,502),(1130,560),(1058,605),(975,645),(908,696)], 42),
    stroke([(92,832),(1052,832)], 22, False),
    [(165,838),(995,838),(955,872),(202,872)],
    stroke([(208,367),(380,383),(550,389),(730,378),(912,347)], 17),
    stroke([(214,378),(256,468)], 9, False),
    stroke([(906,356),(872,462)], 9, False),
]
base = 380
def block(x0, x1, top, kind="flat"):
    m = (x0 + x1) / 2
    if kind == "dome":
        return [(x0, base)] + [(m - (x1 - x0) / 2 * math.cos(math.pi * k / 10), top + 28 - 28 * math.sin(math.pi * k / 10)) for k in range(11)] + [(x1, base)]
    if kind == "flame":
        return [(x0, base), (x0, top + 90), (x0 + 6, top + 35), (x1 - 8, top), (x1 - 2, top + 60), (x1, base)]
    if kind == "slant":
        return [(x0, base), (x0, top + 40), (x1 - 8, top), (x1, top + 22), (x1, base)]
    return [(x0, base), (x0, top), (x1, top), (x1, base)]

brown += [block(*b) for b in [(258,298,318),(300,332,308),(334,374,250,"dome"),(382,422,238,"dome"),(428,444,292),
          (450,474,215,"flame"),(482,504,190),(510,538,176),(546,582,192,"flame"),(586,602,262),(606,630,244),
          (638,678,208,"flame"),(686,718,258,"dome"),(728,784,258,"slant")]]
brown.append(stroke([(524,190),(524,112)], 9, False))
brown.append(stroke([(262,372),(780,370)], 14, False))

def norm(poly): return [[round((x - CX) / S, 4), round((CY - y) / S, 4)] for x, y in poly]
data = {"halo": norm(catmull(halo + [halo[0]], 6)[:-1]), "brown": [norm(p) for p in brown]}
json.dump(data, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "mark.json"), "w"), separators=(",", ":"))
