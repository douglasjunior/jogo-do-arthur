"""The Christmas village of the North Pole. A thing stands on the snow at the origin and faces +z.
blender -b -P art/village.py -- folder            (all of them, for lighten_scenery.py)
blender -b -P art/village.py -- folder house0 …   (pictures of some of them)"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from scenery import *
import santa

UP = (-math.pi / 2, 0, 0)
WHITE, RED, GREEN, GOLD, WOOD = 0xF7FAFF, 0xD92B3A, 0x1F8A4C, 0xFFC733, 0x7A4A2E
BULBS = (0xFF4040, 0xFFD23C, 0x46F07E, 0x55BDFF)


def snow():
    return finish('snow', WHITE, 0.75, fuzz=0.35, bump=('noise', 0.22, 0.05))


def wood(color=WOOD):
    return finish(f'wood{color:06x}', color, 0.7, bump=('noise', 0.16, 0.03))


def plastic(color, rough=0.35):
    return finish(f'plastic{color:06x}{rough}', color, rough, coat=0.4)


def bulb(at, n, r=0.2):
    """A small lamp of a string. The four colors take turns."""
    return lamp(ball(at, r, detail=8), BULBS[n % 4], BLINK, lambda p: (n % 4) / 20)


def warm(o, color=0xFFD27A):
    """The light of a home, that never blinks."""
    return lamp(o, color)


# ---------- Houses ----------
LONG, DEEP, WALL, SUMMIT = 7.4, 6.4, 4.2, 7.9


def window(x, y, z, yaw=0, wide=1.5, high=1.6):
    """A lit window with a frame, a cross and snow on its sill."""
    parts = [block((0, 0, 0.0), (wide + 0.5, high + 0.5, 0.3), wood(0xF4EBDC), r=0.1), block((0, 0, 0.2), (0.13, high, 0.12), wood(0xF4EBDC), r=0.03), block((0, 0, 0.2), (wide, 0.13, 0.12), wood(0xF4EBDC), r=0.03),
             warm(block((0, 0, 0.1), (wide, high, 0.16), None, r=0.03, steps=1)), ball((0, -high / 2 - 0.12, 0.24), (wide / 2 + 0.26, 0.17, 0.24), snow(), detail=20)]
    for o in parts:
        o.data.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Y'))


def house(wall, door, shutters):
    logs, slope = wood(wall), math.atan2(SUMMIT - WALL, LONG / 2 + 0.3)
    # Round logs, one on top of the other, that cross at the corners.
    rows = 7
    for k in range(rows):
        y, r = (k + 0.5) * WALL / rows, WALL / rows * 0.56
        for s in BOTH:
            can((0, y, s * (DEEP / 2 - 0.3)), r, LONG + 0.7, logs, 'x', 0.1, 20)
            can((s * (LONG / 2 - 0.3), y + 0.05, 0), r, DEEP + 0.7, logs, 'z', 0.1, 20)
    for s in BOTH:
        slab([(-LONG / 2 + 0.1, WALL - 0.1), (LONG / 2 - 0.1, WALL - 0.1), (0, SUMMIT - 0.55)], -0.16, 0.16, logs, 0.04).data.transform(Matrix.Translation((0, 0, s * (DEEP / 2 - 0.25))) @ Matrix.Rotation(math.pi / 2, 4, 'Y'))
        for x in (-1.9, 0, 1.9):  # Beams of the gable.
            top = SUMMIT - 0.7 - abs(x) * math.tan(slope)
            block((x, (WALL + top) / 2, s * (DEEP / 2 - 0.04)), (0.3, top - WALL, 0.3), wood(0x5A3522), r=0.06)
        block((0, WALL + 0.02, s * (DEEP / 2 - 0.02)), (LONG + 0.5, 0.34, 0.4), wood(0x5A3522), r=0.08)
    block((0, 0.1, 0), (LONG + 0.8, 0.7, DEEP + 0.8), finish('stones', 0x8D95AB, 0.85, bump=('noise', 0.4, 0.12)), r=0.2)
    # The roof: boards below and a fat blanket of snow on top, that hangs over the edges.
    span = math.hypot(SUMMIT - WALL, LONG / 2 + 0.3) + 0.9
    for s in BOTH:
        across = Vector((s * math.cos(slope), -math.sin(slope), 0))
        middle = Vector((0, SUMMIT - 0.25, 0)) + across * span / 2
        block(middle, (span, 0.26, DEEP + 1.7), wood(0x5A3522), r=0.07, rot=(0, 0, -s * slope))
    line = []
    for k in range(-24, 25):
        t = k / 24
        x = t * (LONG / 2 + 1.22)
        y = SUMMIT + 0.62 - (math.sqrt(x * x + 0.55) - 0.74) * math.tan(slope)
        line.append((x, y))
    bm, rings = bmesh.new(), []
    for i in range(33):
        z = (i / 32 - 0.5) * (DEEP + 2.2)
        end = 1 - abs(i / 32 - 0.5) * 2
        thick = 0.98 * min(1, (1 - (1 - min(1, end * 5)) ** 2) ** 0.5 + 0.02)
        ring = []
        for side in (1, -1):
            for k, (x, y) in enumerate(line if side > 0 else line[::-1]):
                t = abs(x) / (LONG / 2 + 1.22)
                fat = thick * min(1, (1 - max(0, (t - 0.86) / 0.14) ** 2) ** 0.5 + 0.02)
                wave = 0.09 * math.sin(x * 2.1 + z * 1.3) + 0.07 * math.sin(z * 2.7 - x)
                base = y - 0.62
                ring.append(bm.verts.new((x, base + (fat * (1 + wave) if side > 0 else -0.2 * fat - 0.34 * smoothstep(0.88, 0.98, t) * (0.7 + 0.5 * math.sin(z * 2.9)) * thick), z)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for k in range(len(a)):
            bm.faces.new((a[k], a[(k + 1) % len(a)], b[(k + 1) % len(a)], b[k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    from_bmesh(bm, snow(), 'roof')
    # Chimney.
    block((2.1, SUMMIT - 0.3, -1.5), (1.15, 3.4, 1.15), finish('bricks', 0xB0483C, 0.8, bump=('noise', 0.3, 0.06)), r=0.1)
    block((2.1, SUMMIT + 1.35, -1.5), (1.45, 0.36, 1.45), finish('bricks', 0xB0483C), r=0.1)
    ball((2.1, SUMMIT + 1.6, -1.5), (0.86, 0.38, 0.86), snow(), detail=28)
    # Door with a wreath, two steps and a lantern.
    z = DEEP / 2
    block((0, 1.75, z + 0.06), (2.1, 3.3, 0.36), wood(0xF4EBDC), r=0.12)
    block((0, 1.65, z + 0.18), (1.6, 2.9, 0.3), wood(door), r=0.1)
    for x in (-0.4, 0.4):
        block((x, 0.95, z + 0.34), (0.56, 1.0, 0.08), wood(door), r=0.04)
    tube([(0.5 * math.cos(a), 2.3 + 0.5 * math.sin(a), z + 0.42) for a in (2 * math.pi * k / 16 for k in range(16))], 0.19, finish('needles', GREEN, 0.75, bump=('noise', 0.08, 0.08)), closed=True, steps=3, around=14)
    for k in range(6):
        a = k * math.pi / 3 + 0.4
        ball((0.5 * math.cos(a), 2.3 + 0.5 * math.sin(a), z + 0.59), 0.08, plastic(RED), detail=10)
    for s in BOTH:
        ball((s * 0.18, 1.8, z + 0.58), (0.2, 0.13, 0.09), plastic(RED), rot=(0, 0, s * 0.35), detail=16)
    ball((0, 1.8, z + 0.62), 0.09, plastic(RED), detail=12)
    ball((0.58, 1.45, z + 0.4), 0.1, plastic(GOLD), detail=12)
    block((0, 0.12, z + 0.75), (2.7, 0.55, 1.1), snow(), r=0.22)
    block((0, -0.05, z + 1.4), (3.2, 0.4, 1.1), snow(), r=0.18)
    for s in BOTH:
        window(s * 2.06, 2.25, z + 0.08, 0, 0.95)
        for e in BOTH:
            block((s * 2.06 + e * 0.86, 2.25, z + 0.2), (0.28, 2.0, 0.2), wood(shutters), r=0.07)
        for at in (-1.6, 1.6):
            window(s * (LONG / 2 + 0.02), 2.25, at, s * math.pi / 2, 1.2)
    window(0, 2.35, -z - 0.02, math.pi, 1.7)
    turn([(0, 0), (0, 0.82), (0.14, 0.86), (0.28, 0.82), (0.28, 0.6)], wood(0xF4EBDC), (0, 5.55, z - 0.16), 'z', 40)
    warm(can((0, 5.55, z + 0.02), 0.6, 0.12, None, 'z', 0.02, 32))
    block((0, 5.55, z + 0.1), (0.11, 1.2, 0.08), wood(0xF4EBDC), r=0.03)
    block((0, 5.55, z + 0.1), (1.2, 0.11, 0.08), wood(0xF4EBDC), r=0.03)
    # The string of lights under the snow of the roof.
    n = 0
    for i in range(11):
        t = i / 10
        for s in (BOTH if i else (1,)):
            x = s * t * (LONG / 2 + 0.95)
            bulb((x, SUMMIT - 0.24 - (math.sqrt(x * x + 0.55) - 0.74) * math.tan(slope) - 0.2, z + 1.0), n, 0.2)
            n += 1
    for s in BOTH:
        for i in range(7):
            bulb((s * (LONG / 2 + 1.1), WALL - 0.75, z + 0.4 - i * 1.15), n, 0.2)
            n += 1
    # Snow piled against the walls.
    for x, z_, w, h, d in ((-4.1, 2.1, 1.3, 0.9, 1.7), (4.2, -1.2, 1.2, 1.0, 2.2), (-4.0, -2.2, 1.4, 0.7, 1.4), (2.9, 3.9, 1.5, 0.6, 0.8), (-2.9, 3.9, 1.3, 0.7, 0.9), (0.6, -3.9, 2.8, 0.8, 0.9)):
        ball((x, 0, z_), (w, h, d), snow(), detail=28)


# ---------- Trees ----------
def tiers(floors, color, points, seed, lumps=0.62):
    """Skirts of branches, each with thick round tips that droop, and snow that rests on it. floors: (bottom, radius, height)."""
    luck, green = random.Random(seed), finish(f'needles{color:06x}', color, 0.8, fuzz=0.3, bump=('noise', 0.16, 0.12))
    for f, (y, r, h) in enumerate(floors):
        phase = luck.random() * 6
        for kind in ('green', 'snow'):
            bm, loops, around = bmesh.new(), [], points * 8
            top = kind == 'snow'
            # From the tip of the branches to the trunk, and back below.
            profile = [(0.0, 1.0), (0.05, 1.05), (0.16, 0.96), (0.42, 0.68), (0.72, 0.36), (1.0, 0.09)] if not top else [(0.3, 0.70), (0.33, 0.80), (0.42, 0.79), (0.58, 0.63), (0.8, 0.40), (1.06, 0.12), (1.12, 0.0)]
            for i in range(around):
                a = 2 * math.pi * i / around
                wave = abs(math.cos(a * points / 2 + phase))
                loop = []
                for t, w in profile:
                    edge = smoothstep(0.75 if not top else 0.6, 0.0, t)
                    reach = w * (1 - (0.20 if not top else 0.26) * (1 - wave ** lumps) * edge)
                    drop = (0.14 if not top else 0.10) * wave ** lumps * edge * h
                    loop.append(bm.verts.new((math.cos(a) * r * reach, y + t * h - drop, math.sin(a) * r * reach)))
                loops.append(loop)
            for i in range(around):
                p, q = loops[i], loops[(i + 1) % around]
                for k in range(len(profile) - 1):
                    bm.faces.new((p[k], p[k + 1], q[k + 1], q[k]))
            bottom = bm.verts.new((0, y + h * (0.16 if not top else 0.36), 0))
            for i in range(around):
                bm.faces.new((bottom, loops[i][0], loops[(i + 1) % around][0]))
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            modify(from_bmesh(bm, snow() if top else green, kind), 'SUBSURF', levels=1)


def pine(color, floors, points, seed):
    can((0, 0.6, 0), 0.48, 2.4, wood(0x6B4128), edge=0.1, around=20)
    tiers(floors, color, points, seed)
    top = floors[-1][0] + floors[-1][2]
    ball((0, top + 0.12, 0), (0.24, 0.34, 0.24), snow(), detail=20)
    ball((0, 0, 0), (1.5, 0.45, 1.4), snow(), detail=28)


def star(at, r, color, thick, yaw):
    outline = [(math.sin(a) * w, math.cos(a) * w) for a, w in ((k * math.pi / 5, r if k % 2 == 0 else r * 0.5) for k in range(10))]
    o = slab([(-x, y) for x, y in outline], -thick / 2, thick / 2, None, thick * 0.3, 2)
    o.data.transform(Matrix.Translation(at) @ Matrix.Rotation(yaw - math.pi / 2, 4, 'Y'))
    return lamp(o, color, share=lambda p, n: 0.7 + 0.3 * max(abs(n.x), abs(n.z)))


def great_tree():
    """The tree in the middle of each loop, 5 meters to each side. The game makes it wider or narrower."""
    floors = [(1.4, 5.0, 6.4), (5.6, 4.1, 5.8), (9.6, 3.15, 5.2), (13.2, 2.2, 4.8)]
    can((0, 0.7, 0), 0.9, 3.0, wood(0x6B4128), edge=0.15, around=28)
    tiers(floors, 0x1C7A4C, 12, 5)
    n = 0
    for f, (y, r, h) in enumerate(floors):
        for t, w, count in ((0.0, 1.0, 14), (0.22, 0.86, 12)):
            for k in range(count):
                a = 2 * math.pi * (k + 0.5 * (t > 0)) / count + f * 0.7
                where = (math.cos(a) * r * w * 1.0, y + h * t - 0.16, math.sin(a) * r * w * 1.0)
                if k % 3 == 2 and not t:
                    ball(where, 0.42, plastic((RED, GOLD, 0x3F7BE0)[(k // 3 + f) % 3], 0.2), detail=20)
                    can((where[0], where[1] + 0.44, where[2]), 0.12, 0.16, plastic(GOLD), edge=0.04, around=12)
                else:
                    bulb(where, n, 0.27)
                    n += 1
    top = floors[-1][0] + floors[-1][2]
    for yaw in (0, math.pi / 2):  # Two stars that cross, to be seen from every side.
        star((0, top + 1.5, 0), 1.85, 0xFFE25A, 0.6, yaw)
    for k, (color, ribbon) in enumerate(((RED, GOLD), (0x3F7BE0, WHITE), (GOLD, RED), (GREEN, WHITE), (0x9A5BE0, GOLD))):  # Presents around the foot.
        a = 2 * math.pi * k / 5 + 0.3
        x, z, l = math.cos(a) * 3.1, math.sin(a) * 3.1, (1.5, 1.2, 1.7, 1.3, 1.4)[k]
        for size, m in (((l, l * 0.8, l), color), ((l + 0.06, l * 0.8 + 0.06, 0.28), ribbon), ((0.28, l * 0.8 + 0.06, l + 0.06), ribbon)):
            block((x, l * 0.4, z), size, plastic(m), r=0.08, rot=(0, a, 0))
        for s in BOTH:
            ball((x + s * 0.24 * math.cos(a), l * 0.8 + 0.16, z - s * 0.24 * math.sin(a)), (0.3, 0.18, 0.16), plastic(ribbon), rot=(0, a, s * 0.4), detail=16)
    ball((0, 0, 0), (4.4, 0.5, 4.4), snow(), detail=48)


# ---------- Who lives here ----------
def reindeer(red_nose=False, flies=False):
    """One that flies gallops, wears the harness of the sleigh and has no snow under it."""
    legs = [[(x * 0.38, 1.5, z), (x * 0.4, 0.9, z + 0.04), (x * 0.4, 0.3, z)] for x in BOTH for z in (-0.85, 0.65)]
    if flies:
        legs = [leg for x in BOTH for leg in ([(x * 0.38, 1.55, -0.85), (x * 0.42, 1.0, -1.35), (x * 0.42, 0.85 + x * 0.12, -2.1)], [(x * 0.38, 1.5, 0.7), (x * 0.42, 1.0, 1.4), (x * 0.42, 0.75 - x * 0.15, 2.05)])]
    fur, light, dark = (finish(n, c, 0.75, fuzz=0.5, bump=('noise', 0.05, 0.02)) for n, c in (('deer fur', 0x9C6238), ('belly', 0xF0DCBE), ('hoof', 0x4A2E20)))
    horn = finish('horn', 0xE8CFA6, 0.6, bump=('noise', 0.1, 0.02))
    fuse([ball((0, 1.75, -0.1), (0.68, 0.66, 1.2), detail=32), ball((0, 1.95, 0.7), (0.56, 0.62, 0.56), detail=28), tube([(0, 2.0, 0.75), (0, 2.6, 1.15), (0, 3.15, 1.4)], 0.42, around=20),
          ball((0, 3.4, 1.55), (0.6, 0.56, 0.62), detail=32), ball((0, 3.18, 2.05), (0.4, 0.33, 0.42), detail=28),
          *[tube(leg, 0.25, around=18) for leg in legs]], fur, 0.05, 8, 'deer')
    ball((0, 1.52, 0.02), (0.55, 0.52, 1.02), light, detail=28)
    ball((0, 3.1, 2.17), (0.36, 0.27, 0.36), light, detail=28)
    ball((0, 2.15, -1.28), (0.24, 0.32, 0.24), snow(), detail=20)
    ball((0, 1.95, 0.98), (0.42, 0.5, 0.36), light, detail=28)
    for x in BOTH:
        for tip, size in (((1.02, 5.3, 1.25), 0.072), ((0.52, 5.2, 1.5), 0.053), ((1.5, 5.25, 1.3), 0.05)):
            ball((x * tip[0], *tip[1:]), size, horn, detail=12)
        ball((x * 0.72, 3.68, 1.35), (0.34, 0.17, 0.12), fur, rot=(0, x * 0.5, x * 0.35), detail=20)
        ball((x * 0.27, 3.58, 2.02), (0.15, 0.19, 0.1), finish('white', 0xFFFFFF, 0.2, coat=1), detail=20)
        ball((x * 0.26, 3.57, 2.09), (0.095, 0.135, 0.07), finish('pupil', 0x20120E, 0.1, coat=1), detail=20)
        ball((x * 0.225, 3.62, 2.155), 0.036, finish('white', 0xFFFFFF), detail=10)
        tube([(x * 0.26, 3.82, 1.35), (x * 0.5, 4.35, 1.2), (x * 0.95, 4.75, 1.15), (x * 1.02, 5.3, 1.25)], 0.12, horn, lambda t: 1.1 - 0.5 * t, 14)
        tube([(x * 0.62, 4.5, 1.18), (x * 0.5, 4.95, 1.35), (x * 0.52, 5.2, 1.5)], 0.095, horn, lambda t: 1 - 0.45 * t, 12)
        tube([(x * 0.95, 4.76, 1.15), (x * 1.38, 4.95, 1.2), (x * 1.5, 5.25, 1.3)], 0.09, horn, lambda t: 1 - 0.45 * t, 12)
    for _, knee, foot in legs:
        way = (Vector(foot) - Vector(knee)).normalized()
        tube([Vector(foot) - way * 0.06, Vector(foot) + way * 0.08, Vector(foot) + way * 0.22], 0.29, dark, around=20)
    if red_nose:
        shining_ball((0, 3.3, 2.5), 0.2, 0xFF3A30)
    else:
        ball((0, 3.3, 2.46), (0.16, 0.13, 0.12), finish('pupil', 0x20120E), detail=16)
    # The collar goes around the neck, square to it.
    neck, spin = Vector((0, 2.5, 1.07)), Matrix.Rotation(0.62, 3, 'X')
    tube([neck + spin @ Vector((0.52 * math.cos(a), 0, 0.52 * math.sin(a))) for a in (2 * math.pi * k / 16 for k in range(16))], 0.13, plastic(RED), closed=True, steps=3, around=16)
    ball((0, 2.06, 1.58), 0.2, plastic(GOLD, 0.2), detail=20)
    if flies:
        tube([(0.78 * math.cos(a), 1.75 + 0.74 * math.sin(a), 0.12) for a in (2 * math.pi * k / 16 for k in range(16))], 0.12, plastic(RED), closed=True, steps=3, around=14)
        for x in BOTH:
            ball((x * 0.82, 1.9, 0.12), 0.17, plastic(GOLD, 0.2), detail=16)
    else:
        ball((0, 0, 0), (1.3, 0.16, 1.7), snow(), detail=28)


# The team, in meters from the sleigh: how far to the side each reindeer is, and how far ahead each pair. src/world/winter.js has the same.
ASIDE, AHEAD = 1.8, (7.6, 12.8)


def sleigh():
    """Santa Claus of the game with his sleigh, simpler, because it flies high, and the reins as far as the first pair."""
    before = set(bpy.data.objects)
    santa.materials()
    needles = finish('needles', GREEN, 0.75, bump=('noise', 0.08, 0.08))

    def garland(points, dip, out):
        for a, b in zip(points, points[1:]):
            tube([a, (Vector(a) + Vector(b)) / 2 + Vector(out) * 0.03 - Vector((0, dip, 0)), b], 0.12, needles, around=12)
        for n, p in enumerate(points):
            bulb(Vector(p) + Vector(out) * 0.08, n, 0.13)
    santa.sleigh(garland)
    santa.presents()
    santa.head()
    santa.body(wheel=False)
    for s in BOTH:
        shining_ball((s * 0.62, 0.98, 1.95), 0.19, 0xFFD27A)
    for o in set(bpy.data.objects) - before:
        if o.type == 'MESH':
            o.data.transform(Matrix.Scale(1.55, 4))
    rope = plastic(0x8A4B22)
    for s in BOTH:
        tube([(s * 0.76, 2.25, 0.62), (s * 0.85, 2.35, 3.4), (s * 0.95, 1.95, AHEAD[0]), (s * 0.95, 1.8, sum(AHEAD) / 2), (s * 0.95, 1.95, AHEAD[1] + 0.1)], 0.085, rope, around=10)
        ball((s * 0.76, 2.25, 0.62), 0.14, rope, detail=12)


def red_nose():
    shining_ball((0, 3.3, 2.5), 0.24, 0xFF3A30)


def snowman():
    coal, wool = finish('coal', 0x22222C, 0.5), finish('wool', RED, 0.8, fuzz=0.6, bump=('noise', 0.05, 0.03))
    for y, r, h in ((1.05, 1.42, 1.25), (2.75, 1.06, 0.98), (4.25, 0.86, 0.84)):
        ball((0, y, 0), (r, h, r), snow(), detail=48)
    ball((0, 0, 0), (2.0, 0.35, 2.0), snow(), detail=32)
    tooth((0, 4.38, 0.76), 1.0, 0.17, finish('carrot', 0xFF8420, 0.55, bump=('noise', 0.1, 0.03)), (0, -0.05, 1))
    for x in BOTH:
        ball((x * 0.31, 4.66, 0.7), (0.115, 0.15, 0.08), coal, detail=18)
        ball((x * 0.31 - 0.03, 4.72, 0.77), 0.035, finish('white', 0xFFFFFF, 0.2, coat=1), detail=10)
        tube([(x * 0.95, 2.95, 0), (x * 1.6, 3.35, 0.15), (x * 2.15, 3.9, 0.2)], 0.1, wood(0x5A3522), lambda t: 1.1 - 0.4 * t, 12)
        tube([(x * 1.8, 3.55, 0.17), (x * 2.2, 3.5, 0.32)], 0.07, wood(0x5A3522), around=10)
        ball((x * 2.2, 3.98, 0.2), (0.27, 0.3, 0.2), wool, detail=22)
    for k in range(7):
        a = (k - 3) * 0.24
        ball((math.sin(a) * 0.62, 4.3 - math.cos(a) * 0.3, 0.8 - 0.2 * abs(math.sin(a)) ** 1.5), 0.065, coal, detail=10)
    for y in (2.4, 2.8, 3.15):
        ball((0, y, 1.04 - abs(y - 2.75) * 0.2), 0.11, coal, detail=14)
    tube([(0.74 * math.cos(a), 3.45 + 0.03 * math.sin(3 * a), 0.74 * math.sin(a)) for a in (2 * math.pi * k / 20 for k in range(20))], 0.23, wool, closed=True, steps=3, around=18)
    tube([(0.35, 3.45, 0.82), (0.5, 3.0, 1.08), (0.52, 2.4, 1.18)], 0.2, wool, around=16)
    can((0, 5.0, 0), 0.98, 0.16, coal, edge=0.06, around=40)
    can((0, 5.53, 0), 0.66, 1.05, coal, edge=0.12, around=40, top=0.72)
    can((0, 5.18, 0), 0.7, 0.24, wool, edge=0.05, around=40)
    ball((0.1, 6.08, 0), (0.6, 0.17, 0.58), snow(), detail=28)


# ---------- What the snow is made of ----------
def bank():
    """A piece of the wall of snow at the edge of the track, 2.4 m to each side of the middle along z. The next one begins inside it."""
    o = fuse([ball((0, 0.1, 0), (1.0, 0.92, 1.7), detail=32), ball((0.12, 0.0, 1.35), (0.86, 0.78, 1.2), detail=28), ball((-0.1, 0.0, -1.35), (0.9, 0.82, 1.2), detail=28)], snow(), 0.09, 8, 'bank')
    return ruffle(o, 0.7, 0.09)


def make_bulb(n):
    can((0, 0.98, 0), 0.15, 0.3, plastic(0x2F6B4A), edge=0.05, around=14)
    o = lamp(turn([(0, 0), (0.0, 0.13), (0.14, 0.27), (0.32, 0.27), (0.52, 0.14), (0.6, 0)], None, (0, 1.1, 0), 'y', 14), BULBS[n], BLINK, lambda p: n / 20)
    return o


def ceiling_bulb(n):
    """A lamp of the arches of the tunnels."""
    lamp(ball((0, 0, 0), 0.26, detail=8), BULBS[n], BLINK, lambda p: n / 20)


def peak(seed):
    """A round mountain of the horizon with a thick hat of snow, 1 m high and 1 m to each side."""
    luck, around = random.Random(seed), 120
    phases = [luck.random() * 6.28 for _ in range(5)]

    def surface(a, t, out=0.0):
        ridge = 0.5 * math.sin(2 * a + phases[0]) + 0.6 * math.sin(3 * a + phases[1]) + 0.4 * math.sin(5 * a + phases[2])
        r = (0.8 * (1 - t) + 0.2 * math.sqrt(max(0, 1 - t))) * (1 + 0.17 * ridge * math.sin(math.pi * min(1, t * 1.15 + 0.08))) + out
        return math.cos(a) * r, t + out * 0.6, math.sin(a) * r

    def shell(rows, material, name):
        """rows(a) lists the points from the foot to the top."""
        bm, loops = bmesh.new(), []
        for i in range(around):
            loops.append([bm.verts.new(p) for p in rows(2 * math.pi * i / around)])
        for p, q in zip(loops, loops[1:] + loops[:1]):
            for k in range(len(p) - 1):
                bm.faces.new((p[k], p[k + 1], q[k + 1], q[k]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return from_bmesh(bm, material, name)
    o = shell(lambda a: [surface(a, k / 24) for k in range(25)], finish('mountain', 0x6B82C6, 0.85, painted=True), 'rock')
    paint(o, lambda p, n: mix(linear(0x5468AE), linear(0x7F97D8), 0.5 + 0.5 * math.sin(5 * math.atan2(p.z, p.x) + phases[3])))

    def hat(a):
        low = 0.5 + 0.075 * math.sin(4 * a + phases[4]) + 0.06 * math.sin(7 * a + phases[0]) + 0.035 * math.sin(11 * a + phases[1])
        lip = [surface(a, low + 0.02, -0.01), surface(a, low, 0.012), surface(a, low + 0.012, 0.032)]
        return lip + [surface(a, low + 0.012 + (1 - low - 0.012) * k / 18, 0.032 * math.sqrt(1 - (k / 18) ** 4)) for k in range(1, 19)]
    shell(hat, finish('hat', WHITE, 0.8), 'hat')


# ---------- Start gate ----------
def cane_post():
    """A candy cane as tall as the gate, wound with stripes."""
    points = [(0, 0, 0), (0, 4, 0), (0, 8, 0), (0, 12, 0), (0, 13.6, 0)]
    o = tube(points, 0.72, finish('candy', WHITE, 0.25, coat=0.8, painted=True), around=96, steps=130)
    paint(o, lambda p, n: linear(RED) if (math.atan2(p.z, p.x) / (2 * math.pi) * 2 + p.y / 2.1) % 1 < 0.5 else linear(WHITE))
    ball((0, 0, 0), (2.1, 1.1, 2.1), snow(), detail=36)
    ball((0, 13.7, 0), (1.05, 0.62, 1.05), snow(), detail=32)
    for x in BOTH:
        ball((x * 0.75, 10.4, 0.7), (0.8, 0.46, 0.32), plastic(GREEN), rot=(0, 0, x * 0.4), detail=24)
    ball((0, 10.4, 0.92), 0.36, plastic(GOLD, 0.2), detail=20)


def brick():
    block((0, 0, 0), (3.7, 1.3, 1.1), finish('brick', 0xFFFFFF, 0.35, coat=0.3), r=0.16, steps=4)


THINGS = {
    'house0': (house, 0xA5623A, 0xC92F3A, 0x2F7D4F), 'house1': (house, 0xB8443A, 0x2F7D4F, 0xF1E3C8), 'house2': (house, 0x4F7FA8, 0xE0A030, 0xC92F3A),
    'pine0': (pine, 0x1F7A58, [(1.1, 2.75, 3.3), (3.1, 2.15, 2.9), (4.9, 1.5, 2.6)], 9, 1), 'pine1': (pine, 0x2A8A5C, [(0.9, 2.5, 2.8), (2.6, 2.1, 2.6), (4.2, 1.6, 2.4), (5.7, 1.1, 2.1)], 8, 2), 'greatTree': (great_tree,),
    'reindeer0': (reindeer, False), 'reindeer1': (reindeer, True), 'snowman': (snowman,), 'sleigh': (sleigh,), 'flyer': (reindeer, False, True), 'redNose': (red_nose,), 'bank': (bank,), 'peak0': (peak, 1), 'peak1': (peak, 2), 'peak2': (peak, 3),
    **{f'bulb{n}': (make_bulb, n) for n in range(4)}, **{f'arch{n}': (ceiling_bulb, n) for n in range(4)}, 'canePost': (cane_post,), 'brick': (brick,),
}

if __name__ == '__main__':
    make('village', THINGS)
