"""The kingdom above the clouds. A thing stands on the ground at the origin and faces +z, and a balloon hangs around it.
blender -b -P art/kingdom.py -- folder              (all of them, for lighten_scenery.py)
blender -b -P art/kingdom.py -- folder castle …     (pictures of some of them)"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from scenery import *
import numpy as np

IVORY, ROSE, GOLD = 0xFFF1E2, 0xFFB3CB, 0xFFC93F
TOP, SIDE, HOLLOW, BELOW = (linear(c) for c in (0xFFFFFF, 0xF6EDFB, 0xB9A2EC, 0xF4B9D2))
LIT = 0xFFDC8A


def painted(name, rough, **more):
    return finish(name, 0xFFFFFF, rough, painted=True, **more)


# ---------- Clouds ----------
def hollows(o, reach):
    """How deep each point lies between the puffs around it: 0 on top of one, 1 in a crease."""
    skin, found = Skin(o), []
    for v in o.data.vertices:
        side = v.normal.orthogonal().normalized()
        other = v.normal.cross(side)
        walls = 0
        for k in range(6):
            a = k * math.pi / 3
            way = (side * math.cos(a) + other * math.sin(a)) * 0.86 + v.normal * 0.5
            spot, _, _, far = skin.tree.ray_cast(v.co + v.normal * reach * 0.03, way.normalized(), reach)
            walls += 1 - far / reach if spot else 0
        found.append(walls / 6)
    # Neighbors share what they found, so that the shade fades softly.
    ends, deep = np.empty(len(o.data.edges) * 2, int), np.array(found)
    o.data.edges.foreach_get('vertices', ends)
    a, b = ends.reshape(-1, 2).T
    near = np.bincount(ends, minlength=len(deep))
    for _ in range(14):
        deep = (deep + (np.bincount(a, deep[b], len(deep)) + np.bincount(b, deep[a], len(deep))) / near) / 2
    return deep


def fluffy(puffs, grain, reach, low, high, name='cloud', tones=(TOP, SIDE, HOLLOW, BELOW), soften=4):
    """Melts the puffs into one soft body, white on top, lilac in the creases and rosy below."""
    o = fuse(puffs, painted('cotton', 0.95, fuzz=0.35, bump=('noise', 0.5, 0.035)), grain, soften, name)
    top, side, hollow, below = tones
    deep = iter(hollows(o, reach))

    def tone(p, n):
        c = mix(side, top, smoothstep(-0.1, 0.7, n.y))
        c = mix(c, below, 0.9 * smoothstep(0.35, -0.75, n.y) * smoothstep(high, low, p.y))
        return mix(c, hollow, 0.9 * smoothstep(0.04, 0.42, next(deep)))
    paint(o, tone)
    return o


def puffs_over(at, half, many, low, high, luck, deepest=-1.0, out=0.78):
    """Puffs of many sizes over a large one, down to a height from 1 at its top to -1 at its bottom. They overlap, as in a real cloud."""
    found = []
    for i in range(many):
        a, u = i * 2.399 + luck.uniform(-0.3, 0.3), 1 - (1 - deepest) * (i + 0.5) / many
        ring, r = math.sqrt(max(0, 1 - u * u)), low + (high - low) * luck.random() ** 1.6
        found.append(ball(at + Vector((math.cos(a) * ring * half.x, u * half.y, math.sin(a) * ring * half.z)) * out, (r * 1.08, r, r * 1.04), detail=18))
    return found


def heap(long, high, deep, seed):
    """The puffs of a cloud: a few domes that lean on each other, the tallest near the middle, over a flat bottom."""
    luck, puffs = random.Random(seed), []
    domes = [(0.0, -0.05, 1), (-0.4, 0.05, 0.78), (0.4, 0, 0.84), (-0.17, 0.38, 0.62), (0.24, 0.4, 0.58), (-0.2, -0.4, 0.62), (0.24, -0.4, 0.6), (-0.72, 0, 0.5), (0.74, 0.04, 0.54), (-0.52, 0.34, 0.42), (0.55, 0.32, 0.44), (-0.5, -0.34, 0.42), (0.55, -0.32, 0.44)]
    for x, z, size in domes:
        tall = high * size
        half = Vector((long * 0.3 * size ** 0.5, tall * 0.72, deep * 0.36 * size ** 0.5))
        at = Vector((x * long, tall * 0.22 - high * 0.12, z * deep))
        puffs.append(ball(at, half * 0.9, detail=24))
        puffs += puffs_over(at, half, round(8 + 9 * size), high * 0.17, high * 0.36 * size ** 0.4, luck, -0.45)
    return puffs


def cloud(long, high, deep, seed):
    fluffy(heap(long, high, deep, seed), 0.12, 1.5, -high * 0.5, high * 0.25, soften=7)


# ---------- Trees of cotton candy ----------
CANOPIES = (0xFF6FAE, 0x3FCB9B, 0xFFC145, 0xA085FF, 0x3DB8F2)
SHAPES = (
    ((0, 0, 1, 0.86, 0.95), (-0.6, -0.16, 0.55, 0.52, 0.63), (0.57, -0.08, 0.62, 0.59, 0.66)),
    ((0, -0.2, 0.84, 0.68, 0.82), (0.16, 0.57, 0.68, 0.7, 0.67), (-0.06, 1.15, 0.43, 0.48, 0.44)),
    ((0, 0.04, 1.24, 0.52, 0.92), (-0.81, -0.12, 0.72, 0.44, 0.65), (0.75, -0.09, 0.72, 0.44, 0.68)),
)


def tree(shape_, color, seed):
    size, luck = 2.5, random.Random(seed)
    high = (2.78 if shape_ == 1 else 2.35) * size
    bark = finish('bark', 0xC98A86, 0.7, bump=('noise', 0.22, 0.05))
    wood = [tube([(0, -0.7, 0), (0.1, 0.5, 0.04), (-0.12, high * 0.5, 0), (0, high + 0.3, 0)], 0.62, None, lambda t: 1.4 - 0.85 * t + 0.6 * (1 - min(1, t * 4)) ** 2, around=24, steps=10)]
    for k in range(5):  # Roots.
        a = k * 1.2566 + 0.3
        wood.append(tube([(math.cos(a) * 0.35, 0.95, math.sin(a) * 0.35), (math.cos(a) * 0.85, 0.28, math.sin(a) * 0.85), (math.cos(a) * 1.45, -0.25, math.sin(a) * 1.45)], 0.34, None, lambda t: 1 - 0.35 * t, around=14))
    for a, y in ((0.5, 0.6), (2.7, 0.52), (4.4, 0.66)):  # Short branches that hold the candy.
        wood.append(tube([(0, high * y, 0), (math.cos(a) * 0.8, high * (y + 0.12), math.sin(a) * 0.7), (math.cos(a) * 1.7, high * (y + 0.34), math.sin(a) * 1.4)], 0.27, None, lambda t: 1 - 0.3 * t, around=14))
    fuse(wood, bark, 0.07, 8, 'trunk')
    puffs = []
    for x, y, w, h, d in SHAPES[shape_]:
        at, half = Vector((x * size, high + y * size, 0)), Vector((w * size * 1.02, h * size, d * size))
        puffs.append(ball(at, half * 0.88, detail=24))
        puffs += puffs_over(at, half, round(30 * w), 0.42, 0.98 * (0.6 + 0.4 * w), luck, -0.85)
    base = linear(color)
    white = linear(0xFFFFFF)
    dark = [c ** 1.35 * 0.8 for c in base]
    fluffy(puffs, 0.075, 0.8, high - size, high + size, 'canopy', (mix(base, white, 0.3), mix(base, white, 0.06), dark, mix(base, linear(0xFF8FB8), 0.2)), 4)


# ---------- Balloon ----------
OUTLINE = ((-3.05, 0.86), (-2.86, 0.98), (-2.3, 1.36), (-1.38, 2.12), (-0.05, 2.9), (1.2, 3.15), (2.63, 2.86), (3.56, 1.98), (4.02, 0.98), (4.19, 0.02))


def balloon(main, second):
    """Sixteen sewn pieces of cloth that the air pushes out, over a wicker basket."""
    pieces, across = 16, 10
    line = smooth_line([(r, y, 0) for y, r in OUTLINE], 8)
    bm, rows, around = bmesh.new(), [], pieces * across
    for p in line:
        fat = smoothstep(0, 1.2, p.x)
        rows.append([bm.verts.new((math.cos(a) * r, p.y, math.sin(a) * r)) for a, r in ((2 * math.pi * k / around, p.x * (0.955 + 0.075 * fat * math.sin(math.pi * (k % across) / across) ** 0.6)) for k in range(around))])
    for a, b in zip(rows, rows[1:]):
        for k in range(around):
            bm.faces.new((a[k], a[(k + 1) % around], b[(k + 1) % around], b[k]))
    cloths = [finish(f'cloth{c:06x}', c, 0.45, coat=0.15, fuzz=0.15) for c in (main, second)]
    bag = from_bmesh(bm, cloths[0], 'bag')
    bag.data.materials.append(cloths[1])
    for face in bag.data.polygons:
        face.material_index = int(math.atan2(face.center.z, face.center.x) % (2 * math.pi) / (2 * math.pi) * pieces) % 2
    gold, rope = finish('gold', GOLD, 0.3, metal=0.2, coat=0.5), finish('rope', 0x9A6A48, 0.8)
    can((0, 4.17, 0), 0.5, 0.18, gold, edge=0.08)
    ball((0, 4.34, 0), 0.2, gold, detail=16)
    turn([(-3.3, 0.8), (-3.3, 1.0), (-3.2, 1.08), (-2.98, 1.05), (-2.9, 0.98), (-2.95, 0.84)], gold, (0, 0, 0), 'y', 48)
    ball((0, -2.95, 0), (0.9, 0.05, 0.9), finish('inside', 0x7A5560, 0.9), detail=24)
    # The basket is woven: bands that go over and under each other.
    bm, rows, around, wide, deep = bmesh.new(), [], 128, 0.92, 0.74
    for j in range(41):
        t, row = j / 40, []
        for k in range(around):
            a = 2 * math.pi * k / around
            c, s_ = math.cos(a), math.sin(a)
            weave = 0.045 * math.sin(a * 16 + math.pi * (int(t * 7.999) % 2)) * math.sin(math.pi * (t * 8 % 1))
            out = 0.86 + 0.14 * t + weave
            row.append(bm.verts.new((wide * out * math.copysign(abs(c) ** 0.55, c), -5.2 + 1.05 * t, deep * out * math.copysign(abs(s_) ** 0.55, s_))))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for k in range(around):
            bm.faces.new((a[k], a[(k + 1) % around], b[(k + 1) % around], b[k]))
    bm.faces.new(rows[0][::-1])
    bm.faces.new(rows[-1])
    from_bmesh(bm, finish('wicker', 0xC98B52, 0.7), 'basket')
    rim = lambda y, out: [(wide * out * math.copysign(abs(math.cos(a)) ** 0.55, math.cos(a)), y, deep * out * math.copysign(abs(math.sin(a)) ** 0.55, math.sin(a))) for a in (2 * math.pi * k / 32 for k in range(32))]
    tube(rim(-4.13, 1.02), 0.12, finish('leather', 0xF6D7A4, 0.5, coat=0.2), closed=True, steps=2, around=14)
    tube(rim(-5.18, 0.87), 0.09, finish('foot', 0x8C5A36, 0.6), closed=True, steps=2, around=12)
    for x in BOTH:
        for z in BOTH:
            rod((x * 0.8, -4.12, z * 0.63), (x * 0.72, -3.12, z * 0.62), 0.05, rope, 10)
            turn([(-0.27, 0), (-0.26, 0.12), (-0.16, 0.19), (0.02, 0.18), (0.14, 0.09), (0.18, 0.055), (0.24, 0.1), (0.25, 0)], finish('sack', 0xE9C48C, 0.85), (x * 1.0, -4.62, z * 0.32), 'y', 20)


# ---------- Castle ----------
def scales(profile, color, across, rows, thick=0.24):
    """A pointed roof covered in rounded tiles, each row over the one below. The profile lists (height, radius) from the edge to the tip."""
    line = smooth_line([(r, y, 0) for y, r in profile], 14)
    lengths = [0]
    for a, b in zip(line, line[1:]):
        lengths.append(lengths[-1] + (b - a).length)

    def at(t):
        want = t * lengths[-1]
        i = next((i for i in range(1, len(line)) if lengths[i] >= want), len(line) - 1)
        return line[i - 1].lerp(line[i], (want - lengths[i - 1]) / max(1e-6, lengths[i] - lengths[i - 1]))
    steps, around, bm, loops, shades = 9, across * 10, bmesh.new(), [], []
    for j in range(rows * steps + 1):
        v = j / steps
        p = at(min(1, v / rows))
        q = at(min(1, v / rows + 0.01)) - at(max(0, v / rows - 0.01))
        out = Vector((q.y, -q.x)).normalized() if q.length else Vector((1, 0))
        loop = []
        for k in range(around):
            row, part = int(v), v % 1
            for _ in range(2):  # The round end of a tile shows the one below it at its corners.
                u = (k / around * across + 0.5 * (row % 2)) % 1 * 2 - 1
                end = 0.42 * (1 - math.sqrt(max(0, 1 - u * u)))
                if part >= end or row == 0:
                    break
                row, part = row - 1, part + 1
            lift = thick * (1 - 0.62 * min(1, (part - end * 0.6))) * min(1, (1 - abs(u)) * 7 + 0.35) * min(1, p.x / 0.8)
            a = 2 * math.pi * k / around
            r = max(0.001, p.x + out.x * lift)
            loop.append(bm.verts.new((math.cos(a) * r, p.y + out.y * lift, math.sin(a) * r)))
            luck = random.Random(row * 131 + int(k / around * across + 0.5 * (row % 2)) % across).random()
            shades.append(0.86 + 0.2 * luck)
        loops.append(loop)
    for a, b in zip(loops, loops[1:]):
        for k in range(around):
            bm.faces.new((a[k], a[(k + 1) % around], b[(k + 1) % around], b[k]))
    o = from_bmesh(bm, painted('tiles', 0.4, coat=0.35), 'roof')
    base, shade = linear(color), iter(shades)
    paint(o, lambda p, n: [min(1, c * k) for k in (next(shade),) for c in base])
    return o


def arch(at, wide, high, color, yaw=0, frame=None, deep=0.3):
    """A window or a door with a round top."""
    def outline(w, h):
        return [(-w / 2, 0), (w / 2, 0)] + [(w / 2 * math.cos(a), h - w / 2 + w / 2 * math.sin(a)) for a in (math.pi * k / 40 for k in range(41))]
    place = Matrix.Translation(at) @ Matrix.Rotation(yaw, 4, 'Y') @ Matrix.Rotation(-math.pi / 2, 4, 'Y')
    made = []
    for w, h, y, d, m in ((wide + 0.62, high + 0.62, -0.31, deep, frame or finish('rose', ROSE, 0.45, coat=0.2)), (wide, high, 0, deep + 0.1, color)):
        o = slab(outline(w, h), -0.35, d, m, 0.1 if m else 0.02)
        o.data.transform(Matrix.Translation((0, y, 0)))
        o.data.transform(place)
        made.append(o)
    return made


def lit(at, wide, high, yaw):
    frame, light = arch(at, wide, high, None, yaw)
    lamp(light, LIT)
    # A cross in front of the light.
    turn_ = Matrix.Translation(at) @ Matrix.Rotation(yaw, 4, 'Y')
    for size, y in (((0.18, high, 0.2), high / 2), ((wide, 0.18, 0.2), high * 0.52)):
        block((0, y, 0.42), size, finish('rose', ROSE), r=0.04).data.transform(turn_)
    block((0, -0.4, 0.34), (wide + 0.9, 0.3, 0.75), finish('ivory', IVORY), r=0.12).data.transform(turn_)


def tower(x, z, r, high, roof, windows, seed):
    ivory, rose, gold = finish('ivory', IVORY, 0.6, bump=('noise', 0.7, 0.05)), finish('rose', ROSE, 0.45, coat=0.2), finish('gold', GOLD, 0.25, metal=0.3, coat=0.6)
    before, luck = set(bpy.data.objects), random.Random(seed)
    turn([(-3, 0), (-3, r * 1.12), (0.3, r * 1.12), (0.75, r * 1.06), (1.05, r), (high - 2.4, r * 0.95), (high - 1.75, r * 1.0), (high - 1.1, r * 1.13), (high - 0.2, r * 1.15), (high, r * 1.1), (high, 0)], ivory, (0, 0, 0), 'y', 72)
    for y, out, fat in ((1.0, 1.05, 0.24), (high - 2.3, 0.98, 0.22), (high - 0.35, 1.17, 0.3)):
        tube([(math.cos(a) * r * out, y, math.sin(a) * r * out) for a in (2 * math.pi * k / 24 for k in range(24))], fat, rose, closed=True, steps=3, around=14)
    # Small arches hold the wider top.
    around = max(10, round(r * 3.4))
    for k in range(around):
        a = 2 * math.pi * (k + 0.5) / around
        block((math.sin(a) * r * 1.13, high - 1.35, math.cos(a) * r * 1.13), (0.62, 1.05, 0.62), finish('ivory', IVORY), 0.2, (0, a, 0), lambda x, y, z: (x * (1 if y > 0 else 0.7), y, z if z < 0 or y > 0 else -0.2))
    # A few stones show on the wall.
    for _ in range(round(r * 5)):
        a, y = luck.uniform(0, 2 * math.pi), luck.uniform(1.8, high - 3.4)
        if any(abs((a - w + math.pi) % (2 * math.pi) - math.pi) * r < 1.7 and abs(y - wy - 1) < 2.3 for w, wy in windows):
            continue
        block((0, y, r * (1 - 0.05 * y / high) - 0.02), (luck.uniform(0.9, 1.4), 0.55, 0.26), coat(luck.choice((0xF7DDD3, 0xE4D5F3)), 0.6), r=0.11).data.transform(Matrix.Rotation(a, 4, 'Y'))
    for a, y in windows:
        out = r * (1 - 0.05 * y / high) - 0.1
        lit((math.sin(a) * out, y, math.cos(a) * out), 1.0 + 0.1 * r, 2.1, a)
    tall = r * 2.15
    scales(((high - 0.35, r * 1.42), (high + tall * 0.08, r * 1.27), (high + tall * 0.32, r * 0.86), (high + tall * 0.62, r * 0.45), (high + tall, 0.12)), roof, round(r * 5.4), round(r * 3.1))
    turn([(high - 0.45, 0), (high - 0.45, r * 1.38), (high - 0.3, r * 1.42), (high - 0.1, r * 1.3)], finish('eaves', 0xE9C7E8, 0.6), (0, 0, 0), 'y', 64)
    top = high + tall
    ball((0, top + 0.1, 0), 0.55, gold, detail=20)
    turn([(top - 0.75, 0.62), (top - 0.6, 0.72), (top - 0.42, 0.6), (top - 0.3, 0.3)], gold, (0, 0, 0), 'y', 32)
    rod((0, top, 0), (0, top + 3.2, 0), 0.11, finish('pole', 0xC78859, 0.5))
    ball((0, top + 3.25, 0), 0.2, gold, detail=14)
    for o in set(bpy.data.objects) - before:
        if o.type == 'MESH':
            o.data.transform(Matrix.Translation((x, 0, z)))


def wall(a, b, high):
    """A wall between two towers, with rounded teeth on top."""
    a, b = Vector((a[0], 0, a[1])), Vector((b[0], 0, b[1]))
    way, middle = b - a, (a + b) / 2
    place = Matrix.Translation(middle) @ Matrix.Rotation(math.atan2(-way.z, way.x), 4, 'Y')
    long = way.length
    ivory, rose = finish('ivory', IVORY, 0.6), finish('rose', ROSE, 0.45, coat=0.2)
    parts = [block((0, high / 2 - 1.5, 0), (long, high + 3, 2.2), ivory, r=0.12), block((0, high + 0.1, 0), (long, 0.55, 2.8), rose, r=0.22)]
    many = round(long / 2.1)
    for i in range(many):
        x = (i + 0.5 - many / 2) * long / many
        parts.append(block((x, high + 0.95, 0.85), (1.25, 1.5, 0.75), ivory, r=0.3))
        parts.append(block((x, high + 0.95, -0.85), (1.25, 1.5, 0.75), ivory, r=0.3))
    for o in parts:
        o.data.transform(place)


def castle():
    quarter = math.pi / 2
    tower(0, -0.5, 4.7, 19, 0x8573F0, [(0, 12.6), (quarter, 12.6), (2 * quarter, 12.6), (3 * quarter, 12.6), (0.72, 8.6), (-0.72, 8.6)], 1)
    for i, (x, z, high, roof) in enumerate(((-10, -7, 12.4, 0x3FAFEE), (10, -7, 14, 0xFF6F9E), (-10, 7, 13.1, 0xFF6F9E), (10, 7, 11.6, 0x3FAFEE))):
        side, front = (-1 if x < 0 else 1) * quarter, 0 if z > 0 else 2 * quarter
        tower(x, z, 3.3, high, roof, [(side, high * 0.56), (front, high * 0.56), (front + quarter * (1 if (x < 0) == (z > 0) else -1) * 0, 2.6)], 5 + i)
    wall((-10, 7), (10, 7), 7.2)
    wall((-10, -7), (10, -7), 7.2)
    wall((-10, -7), (-10, 7), 7.2)
    wall((10, -7), (10, 7), 7.2)
    # The hall around the great tower.
    ivory = finish('ivory', IVORY, 0.6)
    block((0, 4.2, 0), (15, 9.4, 9), ivory, r=0.4)
    # Gate, with two leaves of wood, studs and a round window above.
    for z, yaw in ((8.1, 0), (-8.1, math.pi)):
        place = Matrix.Translation((0, 0, z)) @ Matrix.Rotation(yaw, 4, 'Y')
        parts = arch((0, 0, 0.1), 4.2, 5.4, finish('door', 0xB5713F, 0.55, bump=('noise', 0.35, 0.05)), 0, finish('goldstone', 0xF7C56B, 0.5, coat=0.2), 0.45)
        parts.append(block((0, 2.6, 0.68), (0.14, 5.1, 0.1), finish('gap', 0x6E4128, 0.7), r=0.03))
        for y in (1.1, 3.3):
            for s in BOTH:
                parts.append(block((s * 1.02, y, 0.68), (1.75, 0.26, 0.14), finish('gold', GOLD), r=0.05))
        for s in BOTH:
            parts.append(ball((s * 0.42, 2.3, 0.8), 0.19, finish('gold', GOLD), detail=16))
        for o in parts:
            o.data.transform(place)


# ---------- Edge of the track ----------
def bank(seed):
    """A piece of the soft wall, 4.6 m along z. Its ends go into the next ones."""
    luck, puffs = random.Random(seed), [ball((0, 0.1, 0), (0.62, 0.62, 2.5), detail=20)]
    for z, r in ((-1.75, 0.8), (-0.55, 1.0), (0.7, 0.86), (1.8, 0.96)):
        puffs.append(ball((luck.uniform(-0.12, 0.12), r * 0.32, z), (r * 0.98, r, r * 0.98), detail=20))
    for i in range(12):
        side, z = (-1 if i % 2 else 1), -2.1 + i * 0.38
        puffs.append(ball((side * luck.uniform(0.5, 0.75), luck.uniform(-0.05, 0.75), z), luck.uniform(0.34, 0.52), detail=16))
    fluffy(puffs, 0.05, 0.6, -0.6, 0.3, 'bank', soften=5)


def skirt(seed):
    """What hangs under the edge of the track, 13 m along z. The near half of it goes under the road."""
    luck, puffs = random.Random(seed), [ball((0, 0, 0), (2.6, 1.7, 6.6), detail=24)]
    for i in range(20):
        z, a = -6 + i * 0.63, luck.uniform(-0.9, 0.35)
        r = luck.uniform(1.0, 1.75)
        puffs.append(ball((1.9 * math.cos(a), 1.5 * math.sin(a) - 0.3, z), (r, r * 0.9, r), detail=18))
    fluffy(puffs, 0.13, 1.5, -2.6, 0.4, 'skirt', soften=6)


def bead():
    """The colored balls on the wall. The game gives the color."""
    ball((0, 0, 0), (0.86, 0.8, 0.86), coat(0xFFFFFF, 0.3), detail=40)


TOYS = (0xFF7FB5, 0xFFC145, 0x5CCB8F, 0x8E7BFF, 0x3FB4F0)


def pillar(first):
    """A leg of the start gate, 13 m tall: balls, one on top of the other, between two small clouds."""
    for i in range(6):
        color = TOYS[(i + first) % 5]
        ball((0, 1.3 + i * 2.05, 0), (1.42, 1.18, 1.42), coat(color, 0.3), detail=40)
        if i:
            can((0, 0.28 + i * 2.05, 0), 0.92, 0.3, finish('gold', GOLD, 0.25, metal=0.3, coat=0.6), edge=0.12)
    for y, k, seed in ((0.1, 1, 4), (12.7, 0.74, 9)):
        luck, puffs = random.Random(seed), [ball((0, y, 0), (1.7 * k, 0.6 * k, 1.5 * k), detail=20)]
        for i in range(13):
            a, r = i * 2.399, luck.uniform(0.6, 0.95) * k
            puffs.append(ball((math.cos(a) * 1.55 * k, y + luck.uniform(-0.15, 0.35) * k, math.sin(a) * 1.35 * k), r, detail=16))
        fluffy(puffs, 0.07, 0.8, y - 0.8 * k, y + 0.3 * k, 'foot', soften=4)


def brick():
    block((0, 0, 0), (3.7, 1.3, 0.7), coat(0xFFFFFF, 0.4), r=0.12)


def flag():
    """A cloth with two tails that leaves its pole along +x. The game gives the color and moves it."""
    bm, rows, across, up = bmesh.new(), [], 22, 8
    for face in (-1, 1):
        for i in range(across + 1):
            u, row = i / across, []
            for j in range(up + 1):
                v = j / up * 2 - 1
                tail = 1 - 0.3 * (1 - abs(v)) * smoothstep(0.5, 1, u)
                x = 3.3 * u * tail
                edge = min(1, (1 - abs(v)) * 6 + 0.15, (1 - u) * 14 + 0.15)
                row.append(bm.verts.new((x, v * (0.78 - 0.16 * u), 0.3 * math.sin(u * 5.2) * u + face * 0.07 * edge)))
            rows.append(row)
    half = across + 1
    for f in (0, half):
        for i in range(across):
            for j in range(up):
                bm.faces.new((rows[f + i][j], rows[f + i + 1][j], rows[f + i + 1][j + 1], rows[f + i][j + 1]))
    for i in range(across):
        for j in (0, up):
            bm.faces.new((rows[i][j], rows[i + 1][j], rows[half + i + 1][j], rows[half + i][j]))
    for j in range(up):
        for i in (0, across):
            bm.faces.new((rows[i][j], rows[i][j + 1], rows[half + i][j + 1], rows[half + i][j]))
    from_bmesh(bm, finish('flag', 0xFFFFFF, 0.7, fuzz=0.2), 'flag')


RAINBOW_COLORS = (0x9B6AEB, 0x489CF5, 0x4ED593, 0xFFDF63, 0xFFA54B, 0xFF638A)


def rainbow():
    """Six soft ropes of light over the road, which goes along z. It shines by itself, a little darker at the sides."""
    for i, color in enumerate(RAINBOW_COLORS):
        r = 29.1 + 1.2 * i
        o = tube([(math.cos(a) * r, math.sin(a) * r * 0.91 - 1.5, 0) for a in (math.pi * (k / 40 * 1.06 - 0.03) for k in range(41))], 0.68, None, around=14, steps=2)
        o.data.transform(Matrix.Scale(1.25, 4, (0, 0, 1)))
        lamp(o, color, share=lambda p, n: 0.86 + 0.14 * n.y)


THINGS = {
    'bank0': (bank, 2), 'bank1': (bank, 6), 'skirt0': (skirt, 5), 'skirt1': (skirt, 8), 'bead': (bead,), 'pillar0': (pillar, 0), 'pillar1': (pillar, 2), 'brick': (brick,), 'flag': (flag,), 'rainbow': (rainbow,),
    'castle': (castle,),
    'cloud0': (cloud, 9, 3.4, 6, 3), 'cloud1': (cloud, 8, 3.8, 6.4, 11), 'cloud2': (cloud, 10.4, 3.2, 5.6, 20),
    'tree0': (tree, 0, CANOPIES[0], 1), 'tree1': (tree, 2, CANOPIES[1], 2), 'tree2': (tree, 0, CANOPIES[2], 3), 'tree3': (tree, 1, CANOPIES[3], 4), 'tree4': (tree, 2, CANOPIES[4], 5),
    'balloon0': (balloon, 0x438DE7, 0xF7F1FF), 'balloon1': (balloon, 0xFF648C, 0xFFCF68), 'balloon2': (balloon, 0x8663E2, 0xF2BEFF), 'balloon3': (balloon, 0x38BDA6, 0xD5F896),
    'balloon4': (balloon, 0xFFA658, 0xFFED9D), 'balloon5': (balloon, 0x6F79E8, 0xA8E8FF), 'balloon6': (balloon, 0xFF7FB5, 0xFFE9A3), 'balloon7': (balloon, 0x43B4EC, 0xB7F6DB),
}

if __name__ == '__main__':
    make('kingdom', THINGS)
