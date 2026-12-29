"""The giant sweets beside the candy track, each one standing on the ground at the origin and facing +z."""
import sys, os, math, random
sys.path.append(os.path.dirname(__file__))
from toolbox import *
from mathutils.kdtree import KDTree

PINK, RED, BLUE, PURPLE, GREEN, YELLOW, ORANGE, WHITE, CREAM, COCOA = 0xFF6FA5, 0xF0325A, 0x35B8FF, 0x9B5BF0, 0x35C46B, 0xFFC22E, 0xFF8A2B, 0xFFF8F4, 0xFFF0D2, 0x6B3A22


def sugar(color, rough=0.16):
    return finish(f'sugar{color:06x}{rough}', color, rough, coat=0.6)


def dusty(color):
    """Sugar crystals on a soft jelly."""
    return finish(f'dusty{color:06x}', color, 0.65, fuzz=0.5, bump=('noise', 0.09, 0.05))


def painted(name, rough=0.16, **more):
    return finish(f'painted{name}', 0xFFFFFF, rough, coat=0.6, painted=True, **more)


def bow(at, size, color, back=0.0):
    x, y, z = at
    cloth = finish(f'cloth{color:06x}', color, 0.6, fuzz=0.3)
    for s in (-1, 1):
        loop = [(x + s * 0.1 * size, y, z), (x + s * 0.75 * size, y + 0.55 * size, z + 0.12 * size), (x + s * 1.35 * size, y + 0.28 * size, z), (x + s * 1.2 * size, y - 0.22 * size, z), (x + s * 0.6 * size, y - 0.18 * size, z + 0.1 * size)]
        o = tube(loop, 0.27 * size, cloth, lambda t: 0.55 + 0.6 * math.sin(math.pi * t), around=14)
        tail = tube([(x, y, z), (x + s * 0.4 * size, y - 0.7 * size, z + 0.12 * size), (x + s * 0.62 * size, y - 1.5 * size, z + 0.05 * size)], 0.2 * size, cloth, lambda t: 0.8 + 0.5 * t, around=12)
    ball((x, y, z + 0.08 * size), 0.3 * size, cloth)


def lollipop(a, b, ribbon):
    tube([(0, -1, 0), (0, 5, 0), (0, 9, 0)], 0.34, sugar(WHITE), around=20)
    # Two ropes of sugar wound together.
    for color, shift in ((a, 0), (b, math.pi)):
        pts = []
        for i in range(74):
            g = i / 73 * 2.95 * 2 * math.pi
            r = 0.12 + g / (2 * math.pi) * 1.22
            pts.append((math.cos(g + shift) * r, 11.6 + math.sin(g + shift) * r, 0))
        o = tube(pts, 0.4, sugar(color), lambda t: 1 if t < 0.97 else 0.7, around=14, steps=3)
        o.data.transform(Matrix.Diagonal((1, 1, 1.55, 1)))
    ring = [(math.cos(k / 40 * 2 * math.pi) * 3.72, 11.6 + math.sin(k / 40 * 2 * math.pi) * 3.72, 0) for k in range(40)]
    tube(ring, 0.42, sugar(a), closed=True, around=16, steps=2)
    bow((0, 7.35, 0.42), 1.0, ribbon)


def chocolate(wrapper):
    cocoa = finish('cocoa', COCOA, 0.3, coat=0.4)
    slab = block((0, 6, 0), (6, 12, 0.8), cocoa, r=0.12)
    carve(slab, [ball(p, r) for p, r in (((3.2, 12, 0), 1.5), ((1.7, 12.6, 0), 0.9), ((3.6, 10.2, 0), 0.9))])
    for x in (-1.95, 0, 1.95):
        for y in (6.6, 8.6, 10.6):
            if x > 1 and y > 10:
                continue  # Someone took a bite of this corner.
            for s in (-1, 1):
                block((x, y, s * 0.46), (1.8, 1.8, 0.6), cocoa, r=0.2, shape=lambda x, y, z, s=s: (x * (0.78 if z * s > 0 else 1), y * (0.78 if z * s > 0 else 1), z), steps=3)
    foil = finish('foil', 0xE9EEF7, 0.2, metal=0.6, bump=('noise', 0.35, 0.12))
    sheet = block((0, 3.2, 0), (6.35, 6.6, 1.25), foil, r=0.15)
    luck = random.Random(3)
    carve(sheet, [block((-3 + i * 0.86, 6.5, 0), (0.62, 0.62, 3), r=0.01, rot=(0, 0, math.pi / 4 + luck.uniform(-0.2, 0.2)), steps=1) for i in range(8)])
    block((0, 2.2, 0), (6.6, 5.6, 1.5), finish(f'sleeve{wrapper:06x}', wrapper, 0.35, coat=0.3), r=0.16)
    for y in (0.75, 3.9):
        block((0, y, 0), (6.66, 0.34, 1.56), sugar(CREAM), r=0.06)
    # A heart on the sleeve.
    for s in (-1, 1):
        heart = [ball((0.42 * k, 2.62, s * 0.76), (0.56, 0.56, 0.16), sugar(CREAM)) for k in (-1, 1)]
        heart.append(block((0, 2.24, s * 0.76), (1.02, 1.02, 0.26), sugar(CREAM), r=0.12, rot=(0, 0, math.pi / 4)))


def wrapped(a, b):
    middle = ball((0, 2.5, 0), (3, 2.6, 2.6), painted('candy'), detail=240)
    ca, cb = linear(a), linear(b)
    paint(middle, lambda p, n: mix(ca, cb, smoothstep(-0.06, 0.06, math.sin(math.atan2(p.z, p.y - 2.5) * 5 + p.x * 1.1))))
    paper = finish(f'paper{a:06x}', a, 0.3, coat=0.4)
    for s in (-1, 1):
        tube([(s * 2.6, 2.5, 0), (s * 3.3, 2.5, 0)], 0.62, paper, around=20)
        # A pleated fan of paper.
        bm = bmesh.new()
        rings = []
        for i in range(9):
            t = i / 8
            rings.append([bm.verts.new((s * (3.15 + 2.4 * t), 2.5 + math.cos(g) * r, math.sin(g) * r)) for g in (2 * math.pi * k / 96 for k in range(96)) for r in [0.5 + 1.75 * t ** 0.8 + 0.3 * t * math.sin(g * 11)]])
        for x, y in zip(rings, rings[1:]):
            for k in range(96):
                bm.faces.new((x[k], x[(k + 1) % 96], y[(k + 1) % 96], y[k]))
        modify(from_bmesh(bm, paper), 'SOLIDIFY', thickness=0.13, offset=0)


def cane():
    pts = [(0, -1, 0), (0, 3, 0), (0, 6, 0), (0, 8.8, 0), (0.55, 10.8, 0), (2.2, 11.9, 0), (3.9, 10.9, 0), (4.35, 9.2, 0)]
    o = tube(pts, 0.86, painted('cane'), around=96, steps=40)
    red, white = linear(RED), linear(WHITE)
    line = [Vector(p) for p in pts]
    samples, total = [], 0
    for i in range(400):  # Distance along the cane, for the stripes.
        f = i / 399 * (len(line) - 1)
        k = min(int(f), len(line) - 2)
        ids = [line[max(0, min(len(line) - 1, k + j))] for j in (-1, 0, 1, 2)]
        t = f - k
        q = 0.5 * (2 * ids[1] + (ids[2] - ids[0]) * t + (2 * ids[0] - 5 * ids[1] + 4 * ids[2] - ids[3]) * t * t + (3 * ids[1] - ids[0] - 3 * ids[2] + ids[3]) * t ** 3)
        total += (q - samples[-1][0]).length if samples else 0
        samples.append((q, total))

    near = KDTree(len(samples))
    for i, (q, _) in enumerate(samples):
        near.insert(q, i)
    near.balance()

    def stripe(p, n):
        _, i, _ = near.find(p)
        q, d = samples[i]
        way = (samples[min(399, i + 1)][0] - samples[max(0, i - 1)][0]).normalized()
        out = (p - q).normalized()
        turn_ = math.atan2(out.dot(Vector((0, 0, 1))), out.dot(way.cross(Vector((0, 0, 1)))))
        wave = math.sin(d * 2.1 + turn_)
        thin = math.sin(d * 2.1 + turn_ + 1.9)
        return mix(mix(white, red, smoothstep(0.1, 0.22, wave)), red, 0.8 * smoothstep(0.9, 0.96, thin))
    paint(o, stripe)
    bow((0, 7.3, 0.9), 1.2, GREEN)


def donut(icing):
    def ring(r, tube_r, squash=1.0, grow=None):
        bm, loops = bmesh.new(), []
        for i in range(160):
            a = 2 * math.pi * i / 160
            loop = []
            for k in range(48):
                b = 2 * math.pi * k / 48
                rr = tube_r + (grow(a, b) if grow else 0)
                d = r + rr * math.cos(b)
                loop.append(bm.verts.new((d * math.cos(a), 3.3 + d * math.sin(a), rr * squash * math.sin(b))))
            loops.append(loop)
        for i in range(160):
            for k in range(48):
                bm.faces.new((loops[i][k], loops[(i + 1) % 160][k], loops[(i + 1) % 160][(k + 1) % 48], loops[i][(k + 1) % 48]))
        return bm
    dough = from_bmesh(ring(3.5, 1.65, 1.05), painted('dough', 0.6, bump=('noise', 0.25, 0.05)))
    brown, pale = linear(0xD9914A), linear(0xF6D49A)
    paint(dough, lambda p, n: mix(brown, pale, math.exp(-(p.z / 0.35) ** 2)))
    # The icing runs down in drops on both faces.
    drip = lambda a: 0.45 + 0.16 * math.sin(a * 9) + 0.12 * math.sin(a * 14 + 1) + 0.08 * math.sin(a * 23 + 2)
    for s in (1, -1):
        def grow(a, b, s=s):
            up = s * math.sin(b)
            edge = 0.62 - drip(a + (0 if math.cos(b) > 0 else 2)) * 0.95
            return 0.17 * smoothstep(edge - 0.02, edge + 0.16, up) - 0.14 * (1 - smoothstep(edge - 0.06, edge, up))
        from_bmesh(ring(3.5, 1.65, 1.05, grow), sugar(icing, 0.1))
    luck = random.Random(5)
    colors = [0xFFFFFF, YELLOW, BLUE, RED, GREEN, 0xFFFFFF]
    for s in (1, -1):
        for i in range(46):
            a, b = i * 2.399, math.radians(90 + luck.uniform(-46, 46))
            d = 3.5 + 1.86 * math.cos(b)
            at, spin = Vector((d * math.cos(a), 3.3 + d * math.sin(a), s * 1.94 * math.sin(b))), luck.random() * 6
            way = Vector((math.cos(spin), math.sin(spin), 0)) * 0.27
            tube([at - way, at, at + way], 0.115, sugar(colors[i % 6]), around=8, steps=2)


def cherry(at, r):
    x, y, z = at
    ball(at, r, sugar(0xE3173A, 0.08))
    tube([(x, y + r * 0.8, z), (x + r * 0.25, y + r * 1.8, z), (x + r * 0.95, y + r * 2.7, z)], r * 0.1, finish('stem', 0x4C7A2A, 0.6), around=8)


def ice_cream(first, second):
    cone = turn([(-0.9, 0), (-0.9, 0.05), (0, 0.55), (6.6, 2.55), (6.9, 2.75), (7.3, 2.78), (7.4, 2.5), (7.2, 0)], finish('wafer', 0xE3A45C, 0.6), (0, 0, 0), 'y', 96)
    ridge = finish('ridge', 0xC98540, 0.6)
    for way in (-1, 1):
        for i in range(12):
            pts = []
            for k in range(13):
                t = k / 12
                a, r = i / 12 * 2 * math.pi + way * t * 1.5, 0.55 + 2.0 * t + 0.03
                pts.append((math.cos(a) * r, 6.6 * t, math.sin(a) * r))
            tube(pts, 0.1, ridge, around=8, steps=2)
    for y, r, c, seed in ((8.5, 3.0, first, 1), (11.9, 2.45, second, 2)):
        cream = finish(f'cream{c:06x}', c, 0.42, coat=0.2, bump=('noise', 0.5, 0.12))
        skirt = [ball((math.cos(a) * r * 0.86, y - r * 0.55 + 0.16 * math.sin(a * 3 + seed), math.sin(a) * r * 0.86), (0.72, 0.5, 0.72), detail=16) for a in (2 * math.pi * k / 13 for k in range(13))]
        fuse([ball((0, y, 0), (r, r * 0.95, r), detail=48), *skirt], cream, 0.11, 5, 'scoop')
    sauce = [ball((0, 13.2, 0), (1.75, 1.35, 1.75), detail=32)]
    for i in range(7):
        a, l = 2 * math.pi * i / 7, 1.3 + 0.7 * ((i * 3) % 4) / 3
        sauce.append(tube([(math.cos(a) * q * 1.0, h, math.sin(a) * q) for q, h in ((1.3, 13.9), (2.15, 13.1), (2.45, 13.0 - l))], 0.33, None, lambda t: 0.9 + 0.35 * t, around=12))
        sauce.append(ball((math.cos(a) * 2.43, 13.0 - l, math.sin(a) * 2.43), 0.44, detail=12))
    fuse(sauce, finish('sauce', 0x5B2A17 if second != 0x8A5234 else 0xFF5F96, 0.08, coat=1), 0.09, 4, 'sauce')
    cherry((0, 15.1, 0), 0.85)
    tube([(-1.3, 12.6, -0.4), (-2.9, 16.4, -0.9)], 0.38, painted('wafer-roll', 0.5), around=16, steps=30)
    roll = bpy.context.scene.collection.objects[-1]
    pale, dark = linear(0xF0C27A), linear(0x8A5234)
    paint(roll, lambda p, n: mix(pale, dark, smoothstep(0.2, 0.3, math.sin(p.y * 5 + math.atan2(p.z + 0.6, p.x + 2) * 1.0))))


def cotton(color):
    tube([(0, -1, 0), (0, 4, 0), (0, 7, 0)], 0.38, sugar(WHITE), around=16)
    luck = random.Random(8)
    puffs = [ball((0, 8.6, 0), 3.1, detail=24)]
    for i in range(26):
        a, u = i * 2.399, 1 - 2 * (i + 0.5) / 26
        w = math.sqrt(1 - u * u)
        puffs.append(ball((math.cos(a) * w * 2.7, 8.7 + u * 3.3, math.sin(a) * w * 2.7), luck.uniform(1.15, 1.75), detail=16))
    o = fuse(puffs, painted('cotton', 0.9, fuzz=0.8, bump=('noise', 0.3, 0.16)), 0.13, 3, 'cotton')
    low, high = linear(color), linear(0xFFF1F8)
    paint(o, lambda p, n: mix(low, high, 0.15 + 0.55 * smoothstep(-0.4, 1, n.y) * smoothstep(5, 12, p.y)))
    bow((0, 5.35, 0.45), 0.85, PURPLE)


def cupcake(cream, paper):
    bm, rings = bmesh.new(), []
    for y, r in ((-0.6, 2.3), (0, 2.42), (4.1, 3.45), (4.25, 3.35), (4.0, 3.2)):
        rings.append([bm.verts.new((math.cos(a) * (r + 0.16 * math.cos(a * 26)), y, math.sin(a) * (r + 0.16 * math.cos(a * 26)))) for a in (2 * math.pi * k / 208 for k in range(208))])
    for x, y in zip(rings, rings[1:]):
        for k in range(208):
            bm.faces.new((x[k], x[(k + 1) % 208], y[(k + 1) % 208], y[k]))
    cup = from_bmesh(bm, painted('cup', 0.6))
    a, b = linear(paper), linear(WHITE)
    paint(cup, lambda p, n: mix(a, b, smoothstep(-0.1, 0.1, math.sin(math.atan2(p.z, p.x) * 13))))
    ball((0, 3.9, 0), (3.35, 1.1, 3.35), finish('cake', 0xC98A4B, 0.8), detail=40)
    # Icing piped in one long turn.
    pts = []
    for i in range(70):
        t = i / 69
        g = t * 3.6 * 2 * math.pi
        r = 2.75 * (1 - t) ** 0.8
        pts.append((math.cos(g) * r, 4.7 + 4.4 * t ** 0.95, math.sin(g) * r))
    soft = finish(f'icing{cream:06x}', cream, 0.35, coat=0.3)
    fuse([tube(pts, 1.02, None, lambda t: 1 - 0.55 * t, around=20, steps=3), turn([(4.2, 0), (4.2, 2.6), (8.2, 0.4), (8.4, 0)], None, (0, 0, 0), 'y', 40)], soft, 0.09, 2, 'icing')
    cherry((0, 9.6, 0), 0.9)
    luck, colors, on = random.Random(2), [YELLOW, BLUE, RED, GREEN, PURPLE], Skin(bpy.context.scene.collection.objects['icing'] if 'icing' in bpy.context.scene.collection.objects else None)
    for i in range(44):
        a = i * 2.399
        start = Vector((math.cos(a) * 6, 5.2 + luck.random() * 3.4, math.sin(a) * 6))
        p = on.hit(start, (-math.cos(a), -0.15, -math.sin(a)), 0.03)
        if p:
            w = Vector((luck.gauss(0, 1), luck.gauss(0, 1), luck.gauss(0, 1))).normalized() * 0.24
            tube([p - w, p, p + w], 0.1, sugar(colors[i % 5]), around=8, steps=2)


def gumdrop():
    turn([(-0.05, 0), (-0.05, 0.94), (0.0, 1.0), (0.12, 1.0), (0.4, 0.9), (0.72, 0.68), (0.92, 0.38), (1.0, 0)], finish('gum', 0xFFFFFF, 0.6, fuzz=0.5, bump=('noise', 0.045, 0.02)), (0, 0, 0), 'y', 64)


def pebble():
    ball((0, 0, 0), (1, 0.9, 1), sugar(0xFFFFFF, 0.12), detail=32)


def post():
    """A leg of the start gate, 17 m tall. Each stripe is a band of its own, so that its edge stays sharp up close."""
    AROUND, UP, TURNS, LOW, HIGH = 40, 2, 1.8, -4, 13
    for color, first in ((RED, 0), (WHITE, 1)):
        bm = bmesh.new()
        for band in range(-6 + first, 12, 2):
            rows = []
            for j in range(UP + 1):
                points = []
                for i in range(AROUND + 1):
                    a = 2 * math.pi * i / AROUND
                    y = min(HIGH, max(LOW, (math.pi * (band + j / UP) - a) / TURNS))
                    points.append(bm.verts.new((math.cos(a) * 1.15, y, math.sin(a) * 1.15)))
                rows.append(points)
            for low, high in zip(rows, rows[1:]):
                for i in range(AROUND):
                    if high[i].co.y - low[i].co.y + high[i + 1].co.y - low[i + 1].co.y > 1e-4:
                        bm.faces.new((low[i], high[i], high[i + 1], low[i + 1]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        from_bmesh(bm, sugar(color))
    ball((0, 14, 0), 1.7, sugar(YELLOW), detail=24)


def brick():
    """A piece of the banner of the start gate."""
    block((0, 0, 0), (3.7, 1.3, 1.1), sugar(0xFFFFFF, 0.3), r=0.16, steps=4)


SWEETS = {
    'lollipop0': (lollipop, 0xFF4F7B, 0xFFF4F8, BLUE), 'lollipop1': (lollipop, 0x35B8FF, 0xFFF7C9, RED), 'lollipop2': (lollipop, 0x9B5BF0, 0xFFD0EE, YELLOW), 'lollipop3': (lollipop, 0xFF8A2B, 0xFFF3B8, GREEN),
    'chocolate0': (chocolate, 0xFF4F7B), 'chocolate1': (chocolate, 0x35B8FF), 'chocolate2': (chocolate, 0x9B6BFF),
    'wrapped0': (wrapped, 0xFF4F7B, 0xFFFFFF), 'wrapped1': (wrapped, 0x2FBF71, 0xF4FFD9), 'wrapped2': (wrapped, 0xFFB01F, 0xFFF6D8),
    'cane0': (cane,),
    'donut0': (donut, 0xFF7FB2), 'donut1': (donut, 0x7A4630), 'donut2': (donut, 0xB79BFF),
    'iceCream0': (ice_cream, 0xFFB6D0, 0xFFF3D6), 'iceCream1': (ice_cream, 0xB6F0D0, 0xFFB6D0), 'iceCream2': (ice_cream, 0xFFF3D6, 0x8A5234),
    'cotton0': (cotton, 0xFF93C8), 'cotton1': (cotton, 0x86CCFF),
    'cupcake0': (cupcake, 0xFFF6E6, 0xFF7FB2), 'cupcake1': (cupcake, 0xFFC0DA, 0x35B8FF), 'cupcake2': (cupcake, 0xC7F2DD, 0xFFC22E),
    'gumdrop0': (gumdrop,), 'pebble0': (pebble,), 'post0': (post,), 'brick0': (brick,),
}


def build():
    """Every sweet as one object, in a row 40 m apart so that none shades another."""
    made = {}
    for i, (name, (maker, *how)) in enumerate(SWEETS.items()):
        before = set(bpy.data.objects)
        maker(*how)
        parts = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
        whole = join(parts, None, name)
        made[name] = whole
    return made


if __name__ == '__main__':
    import time
    folder = sys.argv[sys.argv.index('--') + 1]
    began = time.time()
    fresh()
    made = build()
    bpy.ops.wm.save_as_mainfile(filepath=f'{folder}/sweets.blend')
    print('BUILT', round(time.time() - began), 's', {n: sum(len(p.vertices) - 2 for p in o.data.polygons) // 1000 for n, o in made.items()}, flush=True)
    studio((1900, 900), 24)
    for lamp in [o for o in bpy.data.objects if o.type == 'LIGHT']:
        lamp.data.energy *= 60
        lamp.location *= 6
        lamp.data.size *= 6
    show = ['lollipop0', 'chocolate1', 'wrapped1', 'cane0', 'donut0', 'iceCream0', 'cotton0', 'cupcake1', 'donut1', 'iceCream2']
    for n, o in made.items():
        o.hide_render = n not in show
    for i, n in enumerate(show):
        made[n].location = ((i % 5 - 2) * 10.5, 0, -(i // 5) * 14 + 4)
        made[n].rotation_euler.y = 0.3
    bpy.context.view_layer.update()
    photo(f'{folder}/sweets.png', (0, 17, 52), (0, 6.5, -2), 38)
