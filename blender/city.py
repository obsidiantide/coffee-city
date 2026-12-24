"""Everything the coffee city is built from. Run: python blender/city.py (needs bpy), then node tools/pack.mjs"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import kit
from kit import *
RAW = os.path.join(HERE, "..", "build"); os.makedirs(RAW, exist_ok=True)
new_scene(); pi = math.pi

def ring(m, r, z, n, fn, a0=0, a1=2 * pi, skip=()):
    """Place things around a round wall, each looking outwards."""
    for i in range(n):
        if i in skip: continue
        a = a0 + (a1 - a0) * i / n
        with m.at(0, 0, z, rz=a): fn(0, -r, i)

# ------------------------------------------------ houses
def cup_shell(m, r, h, z=0, lip=True, tint=1, handle=0, foam=True):
    p = [(0, 0), (.60, 0), (.64, .02), (.66, .06), (.84, .26), (.95, .54), (1.0, .94), (.995, 1.0), (.93, 1.0), (.92, .9)]
    m.lathe([(a * r, b * h) for a, b in p], z=z, seg=40, col=MILK, tint=tint, rough=.22)
    if lip: m.lathe([(1.004 * r, h * .955), (1.03 * r, h * .985), (.965 * r, h * 1.025), (.92 * r, h * .985)], z=z, seg=40, col=CHOC, rough=.3)
    if foam: m.lathe([(.93 * r, h * .93), (.55 * r, h * .945), (0, h * .95)], z=z, seg=40, col="8a4c1f", rough=.3)
    if foam: m.lathe([(.60 * r, h * .952), (.45 * r, h * .968), (0, h * .975)], z=z, seg=24, col=CREAM, rough=.5)
    if handle: m.tube([(handle * r * .93, 0, z + h * .82), (handle * r * 1.38, 0, z + h * .86), (handle * r * 1.52, 0, z + h * .56), (handle * r * 1.24, 0, z + h * .28), (handle * r * .8, 0, z + h * .26)], r * .095, col=MILK, tint=tint, rough=.22)

def cup_house():
    m = Model("cuphouse", 3); r, h = 2.0, 2.9
    m.lathe([(0, 0), (2.25, 0), (2.5, .1), (2.55, .2), (2.42, .24), (1.7, .16), (0, .16)], seg=40, col=MILK, tint=1, rough=.25)
    cup_shell(m, r, h, .14, handle=1)
    with m.at(0, 0, .16):
        m.door(0, -1.44, 0, .66, 1.2, col=CHOC)
        m.awning(0, -1.62, 1.72, 1.1, .5, 5, a=TERRA)
        for a in (-1.05, -.62, .62, 2.2, 2.75, 3.3, 3.9, 4.4):
            with m.at(rz=a): m.window(0, -1.78, 1.25, .44, .62, arch=True)
        for a in (-1.0, 1.0, 2.6, 3.7):
            with m.at(rz=a): m.window(0, -1.45, .35, .3, .42, sill=False)
    return m.finish()

def cup_tower():
    m = Model("cuptower", 4); z = 0
    m.lathe([(0, 0), (2.1, 0), (2.3, .1), (2.3, .18), (0, .18)], seg=40, col=CHOC, rough=.4)
    for k, (r, h, a) in enumerate([(1.75, 2.5, 0), (1.62, 2.3, 2.4), (1.48, 2.1, 4.6)]):
        with m.at(z=z + .16, rz=a): cup_shell(m, r, h, handle=1, foam=k == 2, tint=1 if k != 1 else .25)
        with m.at(z=z + .16):
            n = 9
            for i in range(n):
                b = 2 * pi * i / n + .15
                if abs((b - a - pi / 2 + pi) % (2 * pi) - pi) < .35: continue
                if k == 0 and i in (0,): continue
                with m.at(rz=b): m.window(0, -r * .97, h * .5, .36, .58, arch=True, sill=False)
        z += h * .94
    with m.at(z=.18): m.door(0, -1.3, 0, .62, 1.1, col=GREEN)
    return m.finish()

def cezve():
    m = Model("cezve", 5)
    p = [(0, 0), (1.35, 0), (1.75, .25), (1.95, .8), (1.9, 1.5), (1.55, 2.3), (1.22, 3.0), (1.18, 3.5), (1.42, 4.15), (1.62, 4.45), (1.55, 4.5), (1.36, 4.3)]
    m.lathe([(0, 0), (2.1, 0), (2.1, .2), (0, .2)], seg=36, col=ESPRESSO)
    with m.at(z=.18):
        m.lathe(p, seg=40, col=COPPER, metal=.9, rough=.3)
        m.lathe([(1.45, 4.22), (.9, 4.55), (0, 4.75)], seg=30, col="c98d4e", rough=.6)     # foam cap
        for z, r in ((.62, 1.94), (2.72, 1.36)): m.lathe([(r + .02, z), (r + .09, z + .06), (r + .02, z + .14)], seg=40, col=GOLD, metal=1, rough=.25)
        m.tube([(1.3, 0, 3.6), (1.9, 0, 3.95), (3.1, 0, 5.0)], .16, col=COPPER, metal=.9, rough=.3)
        m.tube([(3.0, 0, 4.92), (3.9, 0, 5.7), (4.5, 0, 6.2)], .2, r1=.26, col=CHOC, rough=.45)
        m.door(0, -1.72, 0, .68, 1.25, col=CHOC)
        for i in range(10):
            a = 2 * pi * i / 10 + .63
            with m.at(rz=a): m.window(0, -1.88, 1.05, .38, .6, frame=GOLD, arch=True, sill=False)
        for i in range(8):
            with m.at(rz=2 * pi * i / 8): m.window(0, -1.22, 3.02, .28, .48, frame=GOLD, arch=True, sill=False, depth=.12)
    return m.finish()

def moka():
    m = Model("moka", 6); n = 8
    def octa(prof, **k): m.lathe(prof, seg=n, a0=pi / n, a1=2 * pi + pi / n, **k)
    steel = dict(col=STEEL, metal=.75, rough=.32)
    octa([(0, 0), (1.95, 0), (1.95, .2), (0, .2)], col=ESPRESSO)
    octa([(0, .2), (1.75, .2), (1.8, .3), (1.42, 3.3), (0, 3.3)], **steel)
    m.lathe([(1.35, 3.25), (1.58, 3.3), (1.58, 3.75), (1.35, 3.8)], seg=32, col=COPPER, metal=.9, rough=.3)
    octa([(1.2, 3.75), (1.25, 3.85), (1.85, 7.2), (1.92, 7.25), (1.92, 7.4), (0, 7.4)], **steel)
    octa([(1.8, 7.4), (1.6, 7.62), (.4, 8.15), (0, 8.2)], **steel)
    m.cyl(.16, .3, z=8.1, col=CHOC, seg=12); m.ball(.28, z=8.55, col=CHOC, rough=.3)
    m.tube([(1.75, 0, 7.0), (2.7, 0, 7.05), (2.95, 0, 6.3), (2.75, 0, 4.9)], .17, col=CHOC, rough=.35, r1=.2)
    m.slab([(-1.75, 6.0), (-2.55, 7.3), (-1.8, 7.3)], .55, col=STEEL, metal=.75, rough=.32)
    for i in range(n):
        a = 2 * pi * i / n
        with m.at(rz=a):
            ca = math.cos(pi / n)
            for row in range(3):
                z = .7 + row * .82; r = (1.8 - .38 * (z + .3) / 3) * ca
                if i == 0 and row == 0: continue
                for x in (-.32, .32): m.window(x, -r - .02, z, .3, .5, sill=False, depth=.16)
            if i in (2, 6): continue
            for row in range(3):
                z = 4.45 + row * .85; r = (1.25 + .6 * (z + .3 - 3.85) / 3.35) * ca
                m.window(0, -r - .01, z, .5, .52, sill=False, depth=.2)
    m.door(0, -1.66, .2, .6, 1.1, col=TERRA)
    return m.finish()

def sugar():
    m = Model("sugar", 7); s = 1.5; rr = m.rnd
    m.box(3.9, 3.9, .16, col=CHOC, bevel=.04)
    cells = [(0, 0, 0), (1, 0, 0), (0, 1, 0), (1, 1, 0), (0, 0, 1), (1, 1, 1), (0, 1, 1), (1, 0, 1), (0, 1, 2), (1, 1, 2)]
    for i, j, k in cells:
        x, y, z = (i - .5) * (s + .05) + rr.uniform(-.06, .06), (j - .5) * (s + .05) + rr.uniform(-.06, .06), .16 + k * (s + .02)
        with m.at(x, y, z, rz=rr.uniform(-.05, .05)):
            m.box(s, s, s, col=MILK, bevel=.13, seg=3, rough=.85, tint=.35)
            for f in range(4):
                if (f == 0 and (i, j, k) == (0, 0, 0)): continue
                hidden = {0: j == 1 and (i, 0, k) in cells, 1: i == 0 and (1, j, k) in cells, 2: j == 0 and (i, 1, k) in cells, 3: i == 1 and (0, j, k) in cells}[f]
                if hidden: continue
                with m.at(rz=f * pi / 2): m.window(0, -s / 2 - .01, .42, .52, .66, frame=CHOC)
    with m.at(-.775, 0, .16):
        m.door(0, -.775 - .75, 0, .6, 1.05, col=GREEN)
    m.awning(.78, -1.56, 1.42, 1.3, .55, 5, a=CARAMEL)
    m.box(.5, .5, .9, .8, .8, 4.7, col=CHOC, bevel=.04)
    return m.finish()

def press():
    m = Model("press", 8); r = 1.42
    m.cyl(1.8, .25, col=ESPRESSO, seg=36); m.cyl(1.62, .35, z=.25, col=GOLD, metal=1, rough=.28, seg=36)
    m.lathe([(r, .6), (r, 5.4), (r - .1, 5.45)], seg=40, col="4a2411", rough=.08)
    m.lathe([(r + .01, 4.55), (r + .015, 5.4)], seg=40, col="d9b98a", rough=.15)                 # crema under the lid
    for k in range(5): m.lathe([(r + .01, 1.15 + k * .82), (r + .07, 1.18 + k * .82), (r + .01, 1.24 + k * .82)], seg=40, col=GOLD, metal=1, rough=.28)
    for i in range(6):
        a = 2 * pi * i / 6 + pi / 6
        with m.at(rz=a): m.box(.16, .12, 5.0, 0, -r - .06, .55, col=GOLD, metal=1, rough=.28, bevel=.03, seg=1)
    for i in range(18):
        if i % 3 == 1: continue
        with m.at(rz=2 * pi * i / 18 + pi / 6):
            for k in range(4): m.box(.3, .06, .5, 0, -r + .005, 1.32 + k * .82, col=GLASS, bevel=0, glow=m.rnd.uniform(.2, 1), rough=.1)
    m.lathe([(1.62, 5.4), (1.66, 5.55), (1.5, 5.75), (.9, 6.15), (.25, 6.3), (0, 6.3)], seg=40, col=GOLD, metal=1, rough=.28)
    m.cyl(.07, 1.5, z=6.2, col=STEEL, metal=1, rough=.3, seg=10); m.ball(.27, z=7.85, col=ESPRESSO, rough=.3)
    m.tube([(1.5, 0, 5.0), (2.5, 0, 5.05), (2.62, 0, 3.4), (2.4, 0, 1.7), (1.5, 0, 1.6)], .17, col=ESPRESSO, rough=.35)
    m.door(0, -1.6, .1, .64, 1.15, col=CHOC)
    return m.finish()

def armudu():
    """The pear-shaped glass of Azerbaijan as a lantern tower."""
    m = Model("armudu", 9)
    m.lathe([(0, 0), (1.9, 0), (2.05, .12), (2.0, .22), (1.3, .2), (0, .2)], seg=40, col=MILK, tint=1, rough=.25)
    m.lathe([(1.86, .14), (2.0, .23), (1.8, .235)], seg=40, col=GOLD, metal=1, rough=.25)
    p = [(0, .2), (.95, .2), (1.0, .32), (.82, .5), (1.15, .85), (1.38, 1.4), (1.3, 2.0), (1.0, 2.6), (.92, 3.0), (1.06, 3.6), (1.35, 4.3)]
    m.lathe(p, seg=40, col="b8571c", glow=.75, rough=.07)
    m.lathe([(1.35, 4.3), (1.5, 4.75), (1.46, 4.78), (1.3, 4.3), (0, 4.28)], seg=40, col="e8d9b8", rough=.1, glow=.4)
    m.lathe([(1.4, 4.42), (1.47, 4.5), (1.44, 4.56)], seg=40, col=GOLD, metal=1, rough=.25)
    m.lathe([(1.0, 2.9), (1.02, 3.0), (.99, 3.1)], seg=40, col=GOLD, metal=1, rough=.25)
    return m.finish()

def house(name, seed, w, d, floors, roof, cols):
    m = Model(name, seed); fh = 1.28; h = floors * fh + .25; b = .16
    m.box(w + .3, d + .3, b, col=STEEL, bevel=.04)
    m.box(w, d, h, z=b, col=MILK, tint=1, bevel=.06, rough=.8)
    m.box(w + .08, d + .08, .32, z=b, col=CHOC, bevel=.04, rough=.6)
    m.box(w + .16, d + .16, .1, z=b + fh + .1, col=MILK, bevel=.03, seg=1)                          # belt course
    m.box(w + .24, d + .24, .16, z=b + h - .1, col=MILK, bevel=.05)
    step = w / cols
    for side in range(4):
        L = w if side % 2 == 0 else d; D = d if side % 2 == 0 else w; n = cols if side % 2 == 0 else max(1, round(d / step)); st = L / n
        with m.at(rz=side * pi / 2):
            for f in range(floors):
                for c in range(n):
                    if side == 0 and f == 0: continue
                    m.window(-L / 2 + st * (c + .5), -D / 2 - .01, b + f * fh + .5, min(.46, st * .6), .68, arch=roof == "arch" and f == floors - 1)
    m.door(-w / 2 + step * .5, -d / 2, b, .58, 1.08, col=[GREEN, CHOC, TERRA][seed % 3])
    sw = w - step - .15                                                                            # shop window
    m.slab([(-sw / 2, 0), (sw / 2, 0), (sw / 2, .8), (-sw / 2, .8)], .07, step / 2, -d / 2 - .02, b + .3, col=GLASS, bevel=0, glow=.95, rough=.1)
    for k in range(3): m.box(.05, .1, .84, step / 2 + (k - 1) * sw / 2, -d / 2 - .03, b + .28, col=CHOC, bevel=0)
    m.awning(step / 2, -d / 2, b + 1.32, sw + .14, .55, 2 * round(sw / .5) // 2 | 1, a=[TERRA, GREEN, CARAMEL][seed % 3])
    if floors > 2:                                                                                 # balcony
        z = b + 2 * fh + .28; m.box(step * 1.5, .5, .08, 0, -d / 2 - .25, z, col=MILK, bevel=.03, seg=1)
        for k in range(9): m.box(.03, .03, .36, -step * .7 + step * 1.4 * k / 8, -d / 2 - .46, z + .06, col=ESPRESSO, bevel=0)
        m.box(step * 1.5, .06, .05, 0, -d / 2 - .46, z + .42, col=ESPRESSO, bevel=0)
    top = b + h + .04
    if roof == "wafer":
        rh = w * .52
        m.slab([(-w / 2 - .02, 0), (w / 2 + .02, 0), (0, rh)], d - .04, z=top, col=MILK, tint=1, bevel=.02, rough=.8)
        L = math.hypot(w / 2 + .3, rh * (w / 2 + .3) / (w / 2)); an = math.atan2(rh, w / 2)
        for s in (-1, 1):
            with m.at(0, 0, top + rh + .06, ry=s * an):
                m.box(L, d + .36, .1, s * L / 2, 0, -.05, col=WAFER, bevel=.03, rough=.75)
                nx, ny = max(3, round(L / .4)), max(3, round((d + .3) / .4))
                for i in range(nx + 1): m.box(.07, d + .34, .06, s * (L * i / nx * .97 + .03), 0, .04, col="c98d42", bevel=0, rough=.75, keep=True)
                for j in range(ny + 1): m.box(L * .98, .07, .06, s * L / 2, -(d + .3) / 2 + (d + .3) * j / ny, .04, col="c98d42", bevel=0, rough=.75, keep=True)
        with m.at(0, -d / 2 - .02, top + rh * .28): m.window(0, 0, 0, .34, .5, arch=True, sill=False)
        m.box(.36, .36, 1.1, w * .28, d * .2, top + rh * .3, col=CHOC, bevel=.03)
    elif roof == "choc":                                                                           # chocolate-bar mansard
        m.box(w + .12, d + .12, .85, z=top, col=CHOC, bevel=.1, taper=.72, rough=.3)
        nx, ny = max(2, round(w / .8)), max(2, round(d / .8))
        for i in range(nx):
            for j in range(ny): m.box(w * .68 / nx, d * .68 / ny, .14, (i - (nx - 1) / 2) * w * .72 / nx, (j - (ny - 1) / 2) * d * .72 / ny, top + .8, col="7d411b", bevel=.06, rough=.28)
        for s in (0, 2):
            with m.at(rz=s * pi / 2):
                for c in (-1, 1): m.box(.44, .4, .55, c * w * .2, -d / 2 + .16, top + .08, col=MILK, bevel=.04); m.window(c * w * .2, -d / 2 - .04, top + .16, .26, .36, sill=False)
    else:                                                                                          # parapet with a roof terrace
        for side in range(4):
            L = w if side % 2 == 0 else d; D = d if side % 2 == 0 else w
            with m.at(rz=side * pi / 2):
                m.box(L + .2, .12, .34, 0, -D / 2 - .03, top, col=MILK, tint=1, bevel=.03)
                for k in range(round(L / .5) + 1): m.box(.16, .16, .16, -L / 2 + L * k / round(L / .5), -D / 2 - .03, top + .32, col=MILK, bevel=.04, seg=1)
        m.lathe([(0, .62), (.62, .42), (.66, .36), (.6, .36), (0, .5)], x=-w * .16, z=top + .55, seg=10, col=TERRA, rough=.8); m.cyl(.035, 1.1, x=-w * .16, z=top, col=CHOC, seg=8)
        m.cyl(.3, .3, x=-w * .16, z=top + .1, col=CARAMEL, seg=14)
        m.ball(.36, w * .26, d * .22, top + .5, seg=10, rings=6, col=LEAF, rough=.9); m.cyl(.2, .3, w * .26, d * .22, top, col=TERRA, seg=10)
    return m.finish()

def flame():
    m = Model("flame", 11); H = 21
    prof = [(.0, 0), (1.9, 0), (2.35, .12), (2.62, .28), (2.55, .45), (2.2, .62), (1.55, .8), (.75, .93), (.06, 1)]
    def radius(t):
        for (r0, t0), (r1, t1) in zip(prof[1:], prof[2:]):
            if t <= t1: k = (t - t0) / (t1 - t0); k = k * k * (3 - 2 * k) if False else k; return r0 + (r1 - r0) * k
        return .06
    N, S = 34, 30; rings = []
    lean = lambda t: 1.7 * t ** 2.1
    b = bmesh.new()
    sm = [sum(radius(max(0, min(1, i / N + o))) for o in (-.05, -.025, 0, .025, .05)) / 5 for i in range(N + 1)]
    P = lambda i, k, off=0: Vector(((sm[i] + off) * math.cos(2 * pi * k / S) * (1 if math.cos(2 * pi * k / S) > 0 else .86) + lean(i / N), (sm[i] + off) * .78 * math.sin(2 * pi * k / S), H * i / N))
    for i in range(N + 1): rings.append([b.verts.new(P(i, k)) for k in range(S)])
    for p, q in zip(rings, rings[1:]):
        for k in range(S): b.faces.new((p[k], p[(k + 1) % S], q[(k + 1) % S], q[k]))
    m.add(b, "7a3b16", rough=.14, metal=.25)
    for i in range(1, N - 1):                                                                       # one lit pane per cell
        for k in range(S):
            if (k % 5 == 4): continue
            b = bmesh.new(); e = .055
            q = [P(i, k, .03), P(i, k + 1, .03), P(i + 1, k + 1, .03), P(i + 1, k, .03)]; c = sum(q, Vector()) / 4
            b.faces.new([b.verts.new(c + (v - c) * .74) for v in q]); m.add(b, "5b2f16", glow=m.rnd.choice([.2, .45, .6, .75, .9, 1]), rough=.08, metal=.3)
    m.lathe([(0, 0), (3.1, 0), (3.1, .5), (2.6, .6), (0, .6)], seg=40, col=MILK, sy=.85, rough=.4)
    for k in range(8):
        with m.at(rz=2 * pi * k / 8): m.window(0, -2.62, .08, .7, .42, sill=False, glow=1)
    return m.finish(rays=16)

def clock():
    m = Model("clock", 12); w = 2.5
    m.box(3.3, 3.3, .3, col=STEEL, bevel=.06); m.box(3.0, 3.0, .5, z=.3, col=CHOC, bevel=.06)
    m.box(w, w, 7.2, z=.7, col=CREAM, bevel=.08, rough=.8)
    for z in (2.6, 5.0, 7.7): m.box(w + .26, w + .26, .16, z=z, col=MILK, bevel=.05)
    for s in range(4):
        with m.at(rz=s * pi / 2):
            for z in (3.1, 5.5):
                for x in (-.6, .6): m.window(x, -w / 2 - .01, z, .48, 1.35, arch=True)
            if s: m.window(0, -w / 2 - .01, 1.1, .6, 1.1, arch=True)
            for x in (-1, 1): m.box(.2, .1, 7.0, x * (w / 2 - .1), -w / 2 - .02, .7, col=MILK, bevel=.03, seg=1)
    m.door(0, -w / 2, .7, .8, 1.5, col=GREEN)
    m.box(3.0, 3.0, 3.0, z=7.85, col=MILK, bevel=.1, rough=.7)
    for s in range(4):                                                                             # saucer faces, bean numerals
        with m.at(0, 0, 9.35, rz=s * pi / 2):
            with m.at(0, -1.52, 0, rx=pi / 2):
                m.lathe([(0, .0), (1.32, .0), (1.42, .16), (1.36, .2), (1.15, .1), (0, .08)], seg=44, col=CREAM, rough=.2, glow=.12)
                m.lathe([(1.38, .17), (1.43, .19), (1.36, .22)], seg=44, col=CHOC, rough=.3)
                for k in range(12):
                    with m.at(rz=2 * pi * k / 12): m.ball(.085 if k % 3 else .13, 0, 1.02, .12, seg=8, rings=5, squash=.5, sy=1.5, col=ESPRESSO, rough=.4)
    m.box(3.4, 3.4, .2, z=10.85, col=CHOC, bevel=.06)
    m.lathe([(1.75, 0), (1.7, .5), (1.2, 1.35), (.5, 2.0), (.18, 2.5), (.12, 3.0), (0, 3.4)], z=11.05, seg=4, a0=pi / 4, a1=2 * pi + pi / 4, col=GREEN, rough=.45)
    m.ball(.24, z=14.35, col=GOLD, metal=1, rough=.25)
    return m.finish()

def hand(name, L, w):                                                                              # a teaspoon
    m = Model(name, 1); m.box(w, .05, L * .72, z=-.15, col=ESPRESSO, bevel=.02, rough=.3)
    m.ball(L * .17, 0, 0, L * .7, seg=14, rings=8, squash=1.35, sy=.18, col=ESPRESSO, rough=.3); m.ball(w * 1.1, seg=10, rings=6, sy=.6, col=GOLD, metal=1)
    return m.finish(ao=False)

# ------------------------------------------------ landmarks
def roastery():
    m = Model("roastery", 13)
    m.box(9.5, 6.4, .25, col=STEEL, bevel=.06)
    with m.at(-1.8, 1.0, .25):                                                                      # brick hall
        m.box(5.2, 4.0, 3.6, col=TERRA, bevel=.06, rough=.85); m.box(5.35, 4.15, .4, col=CHOC, bevel=.05); m.box(5.5, 4.3, .22, z=3.5, col=MILK, bevel=.05)
        for i in range(3):                                                                          # saw-tooth roof
            m.slab([(0, 0), (1.72, 0), (0, 1.25)], 4.0, -2.6 + i * 1.74, 0, 3.7, col=CHOC, bevel=.03)
            m.box(.05, 3.4, .8, -2.63 + i * 1.74, 0, 3.86, col=GLASS, bevel=0, glow=.9, rough=.1)
        for s, L, D in ((0, 5.2, 4.0), (1, 4.0, 5.2), (2, 5.2, 4.0), (3, 4.0, 5.2)):
            with m.at(rz=s * pi / 2):
                for i in range(int(L / 1.2)): m.window(-L / 2 + (i + .5) * L / int(L / 1.2), -D / 2 - .01, 1.15, .78, 1.7, frame=CHOC, arch=True, glow=.95)
    with m.at(-3.7, 2.2, .25):
        m.cyl(.62, 8.2, r2=.42, col=TERRA, seg=24, rough=.85)
        for z in (3, 5, 7): m.lathe([(.5, z), (.62, z + .05), (.62, z + .22), (.45, z + .28)], seg=24, col=MILK)
        m.lathe([(.4, 8.1), (.56, 8.2), (.56, 8.5), (.4, 8.52), (.34, 8.2)], seg=24, col=CHOC)
    with m.at(2.6, -.7, .25):                                                                       # drum roaster
        for x in (-1.1, 1.1):
            for y in (-.9, .9): m.box(.26, .26, 1.5, x, y, 0, col=ESPRESSO, bevel=.04)
        m.box(2.9, 2.4, .22, z=1.4, col=ESPRESSO, bevel=.05)
        with m.at(0, 0, 3.05, rx=pi / 2):
            m.lathe([(0, -1.5), (1.45, -1.5), (1.55, -1.4), (1.55, 1.4), (1.45, 1.5), (0, 1.5)], seg=48, col=GREEN, rough=.3)
            for z in (-1.35, 1.2): m.lathe([(1.55, z), (1.63, z + .03), (1.63, z + .15), (1.55, z + .18)], seg=48, col=GOLD, metal=1, rough=.25)
            m.lathe([(1.2, 1.48), (1.22, 1.62), (1.05, 1.66), (1.0, 1.55)], seg=40, col=GOLD, metal=1, rough=.25)
            m.lathe([(1.02, 1.54), (0, 1.56)], seg=32, col="d9641e", glow=1, rough=.1)
        m.lathe([(.3, 0), (.34, .5), (1.05, 1.5), (1.1, 1.55), (1.0, 1.55), (.3, .6)], z=4.5, seg=32, col=COPPER, metal=.9, rough=.3)
        m.tube([(-.9, .6, 4.3), (-1.0, .7, 5.6), (-2.2, .9, 6.0), (-3.4, 1.4, 5.4), (-4.4, 1.7, 4.2)], .24, col=COPPER, metal=.9, rough=.3, seg=14)
        m.cyl(1.75, .3, 0, -2.2, .55, col=STEEL, metal=.8, rough=.3, seg=40); m.lathe([(1.6, .3), (1.6, .2), (0, .2)], 0, -2.2, .62, seg=40, col=ESPRESSO, rough=.5)
        for k in range(3): m.cyl(.08, .6, 1.2 * math.cos(k * 2.1), -2.2 + 1.2 * math.sin(k * 2.1), 0, col=ESPRESSO, seg=8)
    return m.finish()

def donut():
    m = Model("donut", 14); R, r = 5.0, 1.45
    def torus(R, r, col, a0, a1, wob=0, **fx):
        b = bmesh.new(); N, S = 96, 14; g = []
        for i in range(N):
            a = 2 * pi * i / N; w = wob * (math.sin(a * 7) * .5 + math.sin(a * 11 + 1) * .5); row = []
            for k in range(S + 1):
                p = a0 - w + (a1 - a0 + 2 * w) * k / S; q = R + r * math.cos(p); row.append(b.verts.new((q * math.cos(a), -r * math.sin(p) * .8, q * math.sin(a))))
            g.append(row)
        for i in range(N):
            for k in range(S): b.faces.new((g[i][k], g[(i + 1) % N][k], g[(i + 1) % N][k + 1], g[i][k + 1]))
        m.add(b, col, **fx)
    torus(R, r, "d9984c", 0, 2 * pi, rough=.75)
    for s in (0, pi):                                                                               # icing on both faces
        torus(R, r * 1.06, "5a2a12" if s else "f0a9a0", s + .32, s + pi - .32, .12, rough=.2)
        for i in range(120):
            a, p = m.rnd.uniform(0, 2 * pi), s + pi / 2 + m.rnd.uniform(-.75, .75); q = R + r * 1.08 * math.cos(p)
            with m.at(q * math.cos(a), -r * 1.08 * math.sin(p) * .8, q * math.sin(a), ry=m.rnd.uniform(0, 3)): m.box(.09, .09, .4, z=-.2, col=m.rnd.choice([MILK, GOLD, SAGE, TERRA, CARAMEL]), bevel=.035, seg=1, rough=.4)
    for i in range(8):
        with m.at(ry=2 * pi * i / 8): m.box(.16, .16, R - r + .3, z=0, col=GOLD, metal=1, rough=.3, bevel=.04, seg=1)
    with m.at(rx=pi / 2): m.cyl(.7, 1.9, z=-.95, col=CHOC, seg=28, rough=.3); m.cyl(.36, 2.5, z=-1.25, col=GOLD, metal=1, rough=.25, seg=20)
    return m.finish(ground=False)

def wheelbase():
    m = Model("wheelbase", 15); H = 9.2
    m.box(9.5, 4.2, .3, col=STEEL, bevel=.06); m.box(8.8, 3.4, .25, z=.3, col=CHOC, bevel=.05)
    for y in (-1.45, 1.45):
        for s in (-1, 1): m.tube([(s * 3.7, y * 1.05, .4), (s * 1.8, y * 1.02, H * .52), (0, y, H)], .26, r1=.2, col=GREEN, rough=.4, steps=5)
        m.box(4.0, .16, .22, 0, y * 1.03, 4.3, col=GREEN, bevel=.03); m.ball(.42, 0, y, H, col=GOLD, metal=1, rough=.25)
    m.box(1.7, 1.2, 1.7, -3.2, -2.2, .3, col=MILK, bevel=.08); m.window(-3.2, -2.82, 1.0, .9, .6, glow=1); m.awning(-3.2, -2.8, 2.0, 1.7, .55, 5, a=TERRA); m.box(1.9, 1.4, .16, -3.2, -2.2, 2.0, col=CHOC, bevel=.04)
    return m.finish()

def gondola():
    m = Model("gondola", 16); cup_shell(m, .85, 1.1, -1.35, handle=1); m.tube([(-.75, 0, -.35), (0, 0, .15), (.75, 0, -.35)], .05, col=GOLD, metal=1, rough=.3, seg=8)
    return m.finish(ground=False)

def pourer():
    """The giant cezve above the harbour; the site tilts it and draws the stream."""
    m = Model("pourer", 17)
    p = [(0, 0), (1.5, 0), (2.0, .25), (2.3, .9), (2.2, 1.7), (1.75, 2.7), (1.45, 3.4), (1.5, 3.9), (1.85, 4.5), (1.78, 4.55), (1.5, 4.2)]
    m.lathe(p, seg=48, col=COPPER, metal=.9, rough=.28)
    m.lathe([(1.52, 4.18), (0, 4.2)], seg=32, col="6b3512", rough=.3)
    for z, r in ((.7, 2.24), (3.0, 1.62)): m.lathe([(r + .02, z), (r + .1, z + .08), (r + .02, z + .18)], seg=48, col=GOLD, metal=1, rough=.25)
    m.slab([(-1.55, 3.9), (-2.35, 4.62), (-1.5, 4.55)], .7, col=COPPER, metal=.9, rough=.28)
    m.tube([(1.6, 0, 3.9), (2.6, 0, 4.4), (4.2, 0, 5.6)], .2, col=COPPER, metal=.9, rough=.28); m.tube([(4.1, 0, 5.52), (5.4, 0, 6.5), (6.4, 0, 7.2)], .27, r1=.34, col=CHOC, rough=.4)
    return m.finish(ground=False)

def gantry():
    m = Model("gantry", 18)
    m.lathe([(0, 0), (3.2, 0), (3.2, .35), (2.6, .5), (0, .5)], seg=40, col=STEEL, rough=.6)
    for y in (-2.75, 2.75): m.tube([(.9, y * .75, .4), (.6, y, 3.4), (0, y, 7.0)], .34, r1=.24, col=GREEN, rough=.4, seg=12); m.ball(.5, 0, y, 7.0, col=GOLD, metal=1, rough=.25)
    m.box(.3, 4.6, .3, .85, 0, 2.6, col=GREEN, bevel=.05)
    return m.finish()

def cafe():
    m = Model("cafe", 19); W, D, H = 8.4, 5.4, 4.1
    m.box(W + 1.6, D + 3.4, .22, 0, -1.0, 0, col=STEEL, bevel=.06)
    f = -D / 2
    with m.at(z=.22):
        m.box(W, .3, H, 0, D / 2 - .15, 0, col=GREEN, bevel=.03, rough=.7)                              # back and sides
        for s in (-1, 1): m.box(.3, D, H, s * (W / 2 - .15), 0, 0, col=GREEN, bevel=.03, rough=.7)
        m.box(W, D, .16, z=0, col="7a4422", bevel=.02, rough=.4); m.box(W, D, .2, z=H - .2, col=CREAM, bevel=.02)
        m.box(W - .7, .05, H - .3, 0, D / 2 - .34, .15, col="efc98c", bevel=0, glow=1, rough=.9)         # lit wall
        for x in (-W / 2 + .3, -1.05, 1.05, W / 2 - .3): m.box(.42, .5, H, x, f + .1, 0, col=GREEN, bevel=.05, rough=.5)
        for x, w in ((-2.45, 2.4), (2.45, 2.4)):                                                       # two shop windows
            m.box(w, .34, .75, x, f + .1, 0, col=GREEN, bevel=.04, rough=.5); m.box(w - .3, .1, .4, x, f - .09, .18, col="2c7a4b", bevel=.05, rough=.45)
            m.box(w + .1, .5, .1, x, f + .05, .74, col=CHOC, bevel=.03)
            for k in (-1, 0, 1): m.box(.07, .12, 1.95, x + k * w / 2 * .97, f + .1, .8, col=CHOC, bevel=.015, seg=1)
            m.box(w, .12, .07, x, f + .1, 2.2, col=CHOC, bevel=.015, seg=1)
        m.box(1.5, .1, .1, 0, f + .1, 2.55, col=CHOC, bevel=.02)                                        # door, half open
        with m.at(-.72, f + .1, .12, rz=-.85):
            m.box(1.42, .09, .7, .71, 0, 0, col=CHOC, bevel=.03); m.box(.12, .09, 2.3, .06, 0, 0, col=CHOC, bevel=.03); m.box(.12, .09, 2.3, 1.36, 0, 0, col=CHOC, bevel=.03); m.box(1.42, .09, .14, .71, 0, 2.2, col=CHOC, bevel=.03)
            m.box(.05, .16, .5, 1.24, -.08, 1.0, col=GOLD, metal=1, rough=.25, bevel=.02)
        m.box(W + .2, .7, .85, 0, f + .05, 2.95, col=GREEN, bevel=.07, rough=.5)                         # fascia with raised letters
        m.box(W + .5, .95, .16, 0, f + .05, H - .3, col=CREAM, bevel=.05)
        m.awning(0, f - .3, 2.98, W, 1.25, 15, a=GREEN, b=MILK, drop=.5)
        m.box(5.4, .75, 1.05, .8, 1.2, .16, col=CHOC, bevel=.05, rough=.4); m.box(5.6, .9, .1, .8, 1.2, 1.2, col=CREAM, bevel=.03, rough=.2)
        with m.at(-.7, 1.2, 1.3):                                                                      # espresso machine
            m.box(1.5, .7, .7, col=STEEL, metal=.9, rough=.25, bevel=.09, seg=3); m.box(1.6, .8, .1, z=.7, col=COPPER, metal=.9, rough=.25, bevel=.03)
            for x in (-.4, .4): m.cyl(.1, .16, x, -.42, .28, col=ESPRESSO, seg=12); m.tube([(x, -.42, .34), (x, -.75, .3)], .04, col=CHOC, seg=6)
            for k in range(4): cup_shell_small(m, -.5 + k * .33, 0, .8, .13)
        for k, x in enumerate((1.0, 1.55, 2.1, 2.65)):
            m.lathe([(0, 0), (.24, .02), (.26, .05), (0, .05)], x, 1.1, 1.3, seg=20, col=MILK); m.lathe([(.17 * abs(math.cos(a)) + .0, .05 + .1 * math.sin(a)) for a in (0, .5, 1.0, 1.57)], x, 1.1, 1.3, seg=16, col=[CARAMEL, "5a2a12", "f0a9a0", WAFER][k])
        for z in (2.05, 2.75):                                                                         # shelves
            m.box(5.2, .34, .07, .8, D / 2 - .5, z, col=CHOC, bevel=.02)
            for k in range(13): h = m.rnd.uniform(.22, .42); m.cyl(.13, h, -1.55 + k * .39, D / 2 - .5, z + .07, col=m.rnd.choice([MILK, GREEN, CARAMEL, TERRA, COPPER]), seg=12, rough=.35)
        for x in (-2.7, 0, 2.7):                                                                       # lamps
            m.cyl(.02, .8, x, -.8, H - 1.0, col=ESPRESSO, seg=6, bevel=0); m.lathe([(.07, .36), (.14, .3), (.44, 0), (.4, .0), (.1, .26)], x, -.8, H - 1.32, seg=24, col=TERRA, rough=.4); m.ball(.14, x, -.8, H - 1.3, seg=12, rings=8, col="ffe2a8", glow=1)
        # flat roof with a terrace and the sign's posts
        m.box(W + .3, D + .3, .25, z=H, col=CREAM, bevel=.06)
        for s in (-1, 1): m.box(.12, .12, .8, s * 1.0, f + .5, H + .2, col=CHOC, bevel=.02)
        for x, y in ((-3.3, 1.2), (3.3, 1.2), (-3.3, -1.0), (3.3, -1.0)): m.cyl(.34, .45, x, y, H + .25, r2=.42, col=TERRA, seg=16); m.ball(.55, x, y, H + 1.1, seg=14, rings=8, col=LEAF, rough=.9)
    for x, y in ((-3.6, f - 1.5), (3.6, f - 1.5)):                                                      # tables outside
        with m.at(x, y, .22): table(m)
    for x in (-1.25, 1.25): m.cyl(.3, .55, x, f - .75, .22, r2=.36, col=TERRA, seg=16); m.ball(.44, x, f - .75, 1.05, seg=14, rings=8, col=LEAF, rough=.9)
    return m.finish(cull=False)

def cup_shell_small(m, x, y, z, s): m.lathe([(0, 0), (s * .6, 0), (s, s * .8), (s, s * 1.3), (s * .85, s * 1.3), (s * .8, s), (0, s)], x, y, z, seg=14, col=MILK, rough=.25)

def table(m, umbrella=None):
    m.cyl(.62, .07, z=.72, col=CREAM, seg=24, rough=.4); m.cyl(.05, .72, col=ESPRESSO, seg=8); m.cyl(.3, .05, col=ESPRESSO, seg=16)
    cup_shell_small(m, .22, -.12, .8, .11); cup_shell_small(m, -.2, .15, .8, .11)
    for a in (.6, 2.7, 4.6):
        with m.at(.98 * math.cos(a), .98 * math.sin(a), rz=a):
            m.cyl(.26, .06, z=.44, col=GREEN, seg=16); m.box(.05, .42, .5, .22, 0, .48, col=GREEN, bevel=.02, seg=1)
            for k in (-1, 1): m.box(.04, .04, .44, k * .15, .14, 0, col=ESPRESSO, bevel=0); m.box(.04, .04, .44, k * .15, -.14, 0, col=ESPRESSO, bevel=0)
    if umbrella:
        m.cyl(.04, 2.3, col=CHOC, seg=8)
        for i in range(8): m.lathe([(0, .62), (.7, .4), (1.45, .02), (1.45, -.1), (1.4, 0), (0, .55)], z=1.75, seg=3, a0=2 * pi * i / 8, a1=2 * pi * (i + 1) / 8, col=umbrella if i % 2 else MILK, tint=1 if i % 2 else 0, rough=.8)

def croissant():
    """A bridge: an arched croissant with a footpath and railings."""
    m = Model("croissant", 20); N = 11
    def P(t): a = (t - .5) * 2.5; return Vector((6.4 * math.sin(a) / math.sin(1.25), 0, 6.6 * (math.cos(a) - math.cos(1.25)) / (1 - math.cos(1.25)) - .5))
    for i in range(N):
        t0, t1 = i / N, (i + 1) / N; mid = abs((t0 + t1) - 1); fat = 1.05 * (1 - mid ** 2.2) + .6
        col = ["d8923c", "c97f2f", "dc9a45"][i % 3]
        m.tube([P(t0 - .012), P(t0 + .3 * (t1 - t0)), P(t0 + .7 * (t1 - t0)), P(t1 + .012)], (lambda f: lambda k: f * (.82 + .3 * math.sin(pi * min(1, k * 1.05)) ** .8))(fat), seg=20, steps=4, col=col, rough=.42, flat=1.05)
    return m.finish()

def lamp():
    m = Model("lamp", 21); m.cyl(.2, .14, col=ESPRESSO, seg=12); m.lathe([(.12, .1), (.055, .4), (.045, 2.0), (.07, 2.1)], seg=8, col=ESPRESSO, rough=.4)
    m.lathe([(0, 0), (.13, 0), (.2, .3), (.13, .34), (0, .34)], z=2.1, seg=12, col="ffdf9e", glow=1, rough=.2); m.lathe([(.25, .3), (.12, .46), (0, .54)], z=2.1, seg=12, col=ESPRESSO, rough=.4)
    return m.finish()

def tree(name, seed, col):
    m = Model(name, seed); m.lathe([(.14, 0), (.09, .5), (.08, 1.2)], seg=8, col=CHOC, rough=.9); r = m.rnd
    blobs = [(0, 0, 1.75, .78)] + [(math.cos(a) * .5, math.sin(a) * .5, 1.45 + .3 * (k % 2), .5) for k, a in enumerate([.3, 1.6, 2.9, 4.1, 5.3])]
    for x, y, z, s in blobs: m.ball(s, x, y, z, seg=12, rings=8, col=col, rough=.9)
    for i in range(16):
        x, y, z, s = r.choice(blobs); a, b = r.uniform(0, 6.28), r.uniform(-.4, 1); q = math.sqrt(1 - min(1, b * b)); m.ball(.075, x + math.cos(a) * q * s, y + math.sin(a) * q * s, z + b * s, seg=6, rings=4, col=CHERRY, rough=.3)
    return m.finish(rays=20)

def terrace():
    m = Model("terrace", 22); table(m, TERRA); return m.finish()

def kiosk():
    """A stack of macarons that sells macarons."""
    m = Model("kiosk", 23)
    for k, (z, c) in enumerate([(0, "e79a8c"), (1.05, "a8c49a"), (2.1, "f0cf82")]):
        s = 1.15 - k * .18
        m.lathe([(0, 0), (.9 * s, 0), (1.05 * s, .12), (1.05 * s, .34), (.98 * s, .38)], z=z, seg=32, col=c, rough=.6); m.lathe([(.94 * s, .36), (.99 * s, .5), (.94 * s, .64)], z=z, seg=32, col=MILK, rough=.5)
        m.lathe([(.98 * s, .62), (1.05 * s, .66), (1.02 * s, .84), (.8 * s, 1.0), (0, 1.06)], z=z, seg=32, col=c, rough=.6)
    m.window(0, -1.0, .3, .8, .5, glow=1, depth=.2); m.awning(0, -1.05, 1.1, 1.2, .5, 5, a=CHOC)
    return m.finish()

def boat():
    m = Model("boat", 24)
    m.lathe([(0, 0), (.45, .04), (.8, .22), (.95, .5), (.9, .52), (.75, .34), (0, .22)], seg=28, sy=1.75, col=CHOC, rough=.35)
    m.box(1.2, .22, .07, 0, .5, .36, col=WAFER, bevel=.02, seg=1); m.box(1.2, .22, .07, 0, -.45, .36, col=WAFER, bevel=.02, seg=1)
    m.cyl(.045, 2.4, 0, .1, .25, col=CHOC, seg=8)
    m.slab([(.0, 0), (1.05, .1), (.12, 1.7), (0, 1.75)], .03, 0, .1, .75, col=CREAM, tint=1, bevel=0); m.slab([(-.08, .1), (-.7, .15), (-.08, 1.4)], .03, 0, .1, .75, col=MILK, bevel=0)
    m.ball(.07, .0, -1.45, .75, seg=8, rings=5, col="ffd68a", glow=1)
    return m.finish()

def bush():
    m = Model("bush", 25); r = m.rnd                                                                # fern, after the logo
    for i in range(9):
        a = 2 * pi * i / 9 + r.uniform(-.2, .2); L = r.uniform(.8, 1.15)
        for k in range(1, 9):
            t = k / 9; px, pz = L * t * .95, L * (.95 * t - .75 * t * t) * 1.25; w = .34 * math.sin(pi * (t * .8 + .15)) * L
            for s in (-1, 1):
                b = bmesh.new(); q = [Vector((px, 0, pz)), Vector((px + .05, s * w * .5, pz + .05)), Vector((px + .1, s * w, pz - .03)), Vector((px - .03, s * w * .55, pz + .02))]
                R = Matrix.Rotation(a, 4, "Z"); f = [b.verts.new(R @ v) for v in q]; b.faces.new(f if s > 0 else f[::-1]); m.add(b, r.choice([LEAF, "2f7a3b", "4d9a55"]), rough=.8)
    return m.finish(ao=False)

def plinth():
    m = Model("plinth", 26)
    m.lathe([(0, 0), (3.6, 0), (3.6, .3), (3.2, .34), (3.2, .62), (2.7, .66), (2.7, .95), (0, .95)], seg=56, col=CREAM, rough=.6)
    for i in range(16):
        with m.at(rz=2 * pi * i / 16): m.ball(.16, 0, -3.4, .4, seg=8, rings=5, col=ESPRESSO, rough=.35, squash=.7)
    return m.finish()

if __name__ == "__main__":
    town = lambda: (croissant(), boat(), kit.FAR < 2 and bush(), gondola(), cup_house(), cup_tower(), cezve(), moka(), sugar(), kit.FAR < 2 and press(), armudu(),
        house("wafer2", 31, 2.7, 2.5, 2, "wafer", 3), house("wafer3", 32, 2.4, 2.4, 3, "wafer", 2), house("choc3", 33, 3.2, 2.6, 3, "choc", 3),
        house("choc4", 34, 2.8, 2.6, 4, "choc", 3), house("arch3", 35, 3.4, 2.8, 3, "arch", 3), house("arch2", 36, 2.6, 2.6, 2, "arch", 2),
        kit.FAR < 2 and (clock(), roastery()), tree("tree1", 41, LEAF), tree("tree2", 42, "2f7a3b"), lamp())
    for kit.FAR in (0, 1, 2): town()
    kit.FAR = 0
    flame(); hand("hourhand", .95, .12); hand("minutehand", 1.35, .08); donut(); wheelbase(); pourer(); gantry(); cafe()
    terrace(); kiosk(); plinth()
    export(os.path.join(RAW, "city.glb"))
