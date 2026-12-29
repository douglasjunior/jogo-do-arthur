"""Santa Claus in his sleigh, with a sack of presents. Run with Blender: blender -b -P art/santa.py -- folder"""
import sys, os, random
sys.path.append(os.path.dirname(__file__))
from hero import *

RED, WHITE, GOLD, GREEN = 0xD8202C, 0xFFFFFF, 0xF5B52E, 0x1D7A3E


def materials():
    global skin_plain, coat, fur, hair, glove, skin, lacquer, gold, brass, pine, sack, cream, green_paint, leather, black, white, brown, dark, lips, tongue, lamp, holly, metal, boxes, ribbons
    coat = finish('coat', RED, 0.8, fuzz=0.5, bump=('noise', 0.018, 0.004))
    fur = finish('fur', 0xFBFAF6, 0.9, fuzz=0.6, bump=('noise', 0.016, 0.009))
    hair = finish('hair', 0xFAF8F4, 0.6, fuzz=0.3, bump=('noise', 0.03, 0.004))
    glove = finish('glove', 0xF1F1F6, 0.75, fuzz=0.3, bump=('noise', 0.012, 0.003))
    skin = finish('skin', 0xF7C4A3, 0.45, subsurface=0.25, painted=True)
    skin_plain = finish('skin plain', 0xF5BA98, 0.45, subsurface=0.25)
    lacquer = finish('lacquer', 0xC3141F, 0.22, coat=0.8, painted=True)
    gold = finish('gold', GOLD, 0.26, metal=0.25, coat=0.5)
    brass = finish('brass', 0xF7B021, 0.16, metal=0.35, coat=0.5)
    pine = finish('pine', 0x1F8040, 0.75, bump=('noise', 0.02, 0.012), painted=True)
    sack = finish('sack', 0x9C6A3A, 0.9, fuzz=0.3, bump=('noise', 0.014, 0.006), painted=True)
    cream = finish('cream', 0xFFF6E4, 0.3, coat=0.5)
    green_paint = finish('green paint', GREEN, 0.28, coat=0.6)
    leather = finish('leather', 0x20202C, 0.42, coat=0.2, bump=('noise', 0.015, 0.002))
    black = finish('black', 0x16131C, 0.08, coat=1)
    white = finish('white', WHITE, 0.12, coat=1)
    brown = finish('brown', 0x5A3218, 0.1, coat=1)
    dark = finish('dark', 0x2A2D40, 0.5)
    lips = finish('lips', 0x9C2B34, 0.45)
    tongue = finish('tongue', 0xF26B73, 0.35)
    lamp = finish('violet', 0xFFCF3A, 0.15, coat=1, glow=0.7)  # What shines in the game.
    holly = finish('holly', 0xE3202E, 0.15, coat=1)
    metal = finish('metal', 0xB9C0CC, 0.25, metal=1)
    boxes = [finish('box green', 0x2FA84F, 0.35, coat=0.3), finish('box blue', 0x3A86FF, 0.35, coat=0.3), finish('box pink', 0xE8449A, 0.35, coat=0.3)]
    ribbons = [finish('ribbon white', 0xFDFBF5, 0.35, fuzz=0.3), finish('ribbon yellow', 0xFFD23F, 0.35, fuzz=0.3)]


# ---------- The sleigh ----------
# Outlines from the side, as (depth, height).
KEEL = [(1.9, 1.12), (1.78, 0.74), (1.4, 0.48), (0.7, 0.4), (-0.9, 0.4), (-1.5, 0.5), (-1.88, 0.82), (-2.04, 1.3)]
RAIL = [(-2.14, 2.0), (-1.7, 1.72), (-1, 1.46), (-0.2, 1.34), (0.7, 1.34), (1.3, 1.5), (1.74, 1.82)]
flat = lambda points, between=5: [(p.x, p.y) for p in smooth_line([(z, y, 0) for z, y in points], between)]


def curl(center, start, turns, big, small, steps=14):
    """The end of the rail rolls up like a wave."""
    return [(center[0] + (big + (small - big) * t) * math.cos(start + turns * 2 * math.pi * t), center[1] + (big + (small - big) * t) * math.sin(start + turns * 2 * math.pi * t)) for t in (i / steps for i in range(steps + 1))]


def bell(at, out, size=0.12):
    at, out = Vector(at), Vector(out)
    ball(at, size, brass, detail=28)
    turn([(-0.02, size * 0.99), (-0.02, size * 1.09), (0.02, size * 1.09), (0.02, size * 0.99)], brass, at, 'y', 28)
    ball(at + out * size * 0.86 + Vector((0, -size * 0.42, 0)), (size * 0.24,) * 3, black, detail=12)


def garland(points, dip, out):
    """Pine hanging from bell to bell, with needles and berries."""
    out, luck, twigs = Vector(out), random.Random(8), []
    for a, b in zip(points, points[1:]):
        a, b = Vector(a), Vector(b)
        middle = a.lerp(b, 0.5) + out * 0.03 - Vector((0, dip, 0))
        line = smooth_line([a, middle, b], 9)
        twigs.append(tube([a, middle, b], 0.062, None, lambda t: 0.75 + 0.5 * math.sin(math.pi * t)))
        for p, q in zip(line, line[1:]):
            along = (q - p).normalized()
            up = along.cross(out).normalized()
            for k in range(6):
                angle = luck.uniform(-0.6, math.pi + 0.6)
                way = (up * math.cos(angle) + out * math.sin(angle) + along * luck.choice((-0.8, 0.8))).normalized()
                root_ = p.lerp(q, luck.random())
                twigs.append(tube([root_, root_ + way * 0.075, root_ + way * 0.15 - Vector((0, 0.015, 0))], 0.026, None, lambda t: 1 - 0.75 * t, around=6, steps=2))
        for t in (6, 12):
            p = line[t] + out * 0.085
            for dx in (-0.03, 0.03):
                ball(p + (b - a).normalized() * dx + Vector((0, dx * 0.6, 0)), 0.036, holly, detail=16)
    leaf = fuse(twigs, pine, 0.013, 1, 'garland')
    deep, light = linear(0x176B36), linear(0x3FAE58)
    paint(leaf, lambda p, n: mix(deep, light, smoothstep(-0.3, 0.6, noise.noise(p * 9) + 0.35 * n.y)))
    for p in points:
        bell(Vector(p) + out * 0.05, out)


def snowflake(at, size):
    """Lies on the hood."""
    x, y, z = at
    turn([(0, 0), (0.035, 0), (0.035, size * 0.98), (0.02, size), (-0.05, size)], cream, at, 'y')
    turn([(0, 0), (0.05, 0), (0.05, size * 0.87), (0.02, size * 0.885)], green_paint, at, 'y')
    arms, top = [], y + 0.055
    for i in range(6):
        a = i * math.pi / 3
        way, across = Vector((math.sin(a), 0, math.cos(a))), Vector((math.cos(a), 0, -math.sin(a)))
        at_ = lambda d, w=0: Vector((x, top, z)) + (way * d + across * w) * size
        arms.append(tube([at_(0), at_(0.4), at_(0.74)], 0.026, around=10, steps=2))
        for d, l in ((0.32, 0.17), (0.5, 0.2)):
            for w in (-1, 1):
                arms.append(tube([at_(d), at_(d + l * 0.4, w * l * 0.5), at_(d + l * 0.8, w * l)], 0.023, around=10, steps=2))
    fuse([*arms, ball((x, top, z), (0.06, 0.03, 0.06))], cream, 0.009, 2, 'snowflake')


def gift(at, size, box, ribbon, rot):
    m = Matrix.Translation(at) @ turned(rot) @ Matrix.Scale(size, 4)
    parts = [block((0, 0, 0), (1, 0.86, 1), box, r=0.05), block((0, 0.46, 0), (1.08, 0.22, 1.08), box, r=0.05), block((0, 0.03, 0), (1.12, 1.12, 0.2), ribbon, r=0.03), block((0, 0.03, 0), (0.2, 1.12, 1.12), ribbon, r=0.03), ball((0, 0.64, 0), (0.12, 0.1, 0.12), ribbon, detail=16)]
    for l in (-1, 1):
        parts.append(tube([(0, 0.62, 0), (l * 0.2, 0.84, 0.04), (l * 0.44, 0.86, 0), (l * 0.4, 0.68, -0.04), (0, 0.62, 0)], 0.085, ribbon, lambda t: 0.55 + 0.6 * math.sin(math.pi * t), around=10, steps=4))
        parts.append(tube([(0, 0.62, 0.05), (l * 0.16, 0.6, 0.3), (l * 0.3, 0.6, 0.48)], 0.06, ribbon, around=8, steps=3))
    for o in parts:
        o.data.transform(m)


def sleigh(garland=garland):
    hull = slab(flat([*KEEL, (-1.2, 1.24)]) + flat([(-1.0, 1.24), (0.7, 1.2), (1.3, 1.22), (1.9, 1.12)])[:-1], -1.02, 1.02, lacquer, 0.05)
    cabin = block((0, 1.5, -0.12), (1.6, 1.36, 1.72), r=0.14)
    carve(hull, [cabin])
    back = block((0, 1.36, -1.12), (1.74, 1.1, 0.34), lacquer, r=0.15, shape=lambda x, y, z: (x * (1 if y < 0 else 0.9), y, z))
    red, deep = linear(0xD01824), linear(0xA40E19)
    glaze = lambda p, n: mix(deep, red, smoothstep(0.35, 1.0, p.y))
    paint(hull, glaze)
    paint(back, glaze)
    for s in (-1, 1):
        board = slab(flat(KEEL)[:-1] + flat(RAIL), s * 1.0, s * 1.15, lacquer, 0.045)
        paint(board, glaze)
        # The gold rail ends in curls, and a thin line follows the keel.
        rear = curl((-2.31, 2.02), 0, 1.35, 0.17, 0.05)[::-1]
        front = curl((1.93, 1.77), math.pi * 0.86, -1.35, 0.17, 0.05)
        tube([(s * 1.08, y, z) for z, y in [*rear, *RAIL[1:-1], *front]], 0.085, gold, around=16, steps=4)
        for (z, y) in (rear[0], front[-1]):
            ball((s * 1.08, y, z), (0.11, 0.09, 0.09), brass, detail=20)
        tube([(s * 1.15, y, z) for z, y in KEEL], 0.05, gold, around=12, steps=5)
        # A painted line inside the edge.
        tube([(s * 1.15, y, z) for z, y in ((-1.86, 1.55), (-1.5, 1.38), (-0.9, 1.2), (-0.1, 1.1), (0.7, 1.1), (1.1, 1.17), (1.42, 1.28))], 0.016, cream, around=8, steps=5)
        tube([(s * 1.15, y, z) for z, y in ((-1.8, 1.0), (-1.45, 0.68), (-0.9, 0.56), (0.7, 0.55), (1.35, 0.65), (1.66, 0.95))], 0.016, cream, around=8, steps=5)
        garland([(s * 1.18, 1.4, -1.6), (s * 1.18, 1.1, -0.6), (s * 1.18, 1.06, 0.42), (s * 1.18, 1.28, 1.36)], 0.27, (s, 0, 0))
        # The ski is wide and flat, as large as the wheels of the other karts.
        path = [(-2.15, 0.075), (-1, 0.07), (0.6, 0.07), (1.35, 0.075), (1.9, 0.2), (2.24, 0.52), (2.24, 0.88), (1.98, 1.02), (1.8, 0.88), (1.86, 0.72)]
        ski = tube([(0, y, z) for z, y in path], 0.07, gold, lambda t: 1 if t < 0.93 else 0.95, around=20, steps=7)
        ski.data.transform(Matrix.Translation((s * 1.36, 0, 0)) @ Matrix.Diagonal((2.9, 1, 1, 1)))
        ball((s * 1.36, 0.75, 1.88), (0.24, 0.1, 0.1), brass, detail=24)
        ball((s * 1.36, 0.08, -2.14), (0.21, 0.08, 0.1), brass, detail=24)
        for z in (-1.15, 0, 1.1):
            fuse([tube([(s * 1.08, 0.62, z), (s * 1.2, 0.42, z), (s * 1.36, 0.1, z)], 0.075, None, lambda t: 1.15 - 0.6 * math.sin(math.pi * t), around=16), ball((s * 1.36, 0.13, z), (0.15, 0.06, 0.16)), ball((s * 1.12, 0.62, z), (0.09, 0.14, 0.14))], gold, 0.014, 3, 'strut')
        # A lantern on each side of the front.
        turn([(1.72, 0), (1.72, 0.17), (1.86, 0.22), (1.95, 0.22), (1.97, 0.19), (1.93, 0.17)], gold, (s * 0.62, 0.98, 0), 'z', 40)
        ball((s * 0.62, 0.98, 1.92), (0.175, 0.175, 0.09), lamp, detail=32)
        ball((s * 0.72, 0.95, -2.04), (0.1, 0.1, 0.06), holly, detail=20)
    garland([(-0.96, 0.92, 1.95), (-0.32, 0.72, 1.92), (0.32, 0.72, 1.92), (0.96, 0.92, 1.95)], 0.13, (0, 0, 1))
    snowflake((0, 1.215, 1.24), 0.53)
    # Seat, dashboard and the fur over the backrest.
    fuse([block((0, 1.32, -0.86), (1.16, 0.96, 0.22), r=0.1), block((0, 0.98, -0.42), (1.2, 0.22, 0.86), r=0.1)], green_paint, 0.025, 3, 'seat')
    block((0, 1.16, 0.76), (1.42, 0.24, 0.2), dark, r=0.09)
    ruffle(fuse([ball((i * 0.25, 1.9 - abs(i) * 0.012, -1.12), (0.2, 0.15, 0.24), detail=20) for i in range(-3, 4)], fur, 0.02, 3, 'fur'), 0.13, 0.035)


def presents():
    # The sack is a bag of cloth with folds that gather at its mouth.
    bag = turn([(0.86, 0), (0.88, 0.5), (0.98, 0.68), (1.2, 0.8), (1.45, 0.81), (1.7, 0.72), (1.88, 0.58), (1.96, 0.54), (2.06, 0.6), (2.1, 0.62), (2.1, 0.56), (2.0, 0.47), (1.8, 0.4), (1.78, 0)], None, (0, 0, 0), 'y', 120)
    modify(bag, 'SUBSURF', levels=1)
    for v in bag.data.vertices:
        a, r = math.atan2(v.co.z, v.co.x), math.hypot(v.co.x, v.co.z)
        fold = 1 + 0.055 * smoothstep(1.2, 1.95, v.co.y) * math.sin(a * 13 + 2 * math.sin(a * 2)) + 0.05 * noise.noise(v.co * 2.6)
        v.co = Vector((v.co.x * fold, v.co.y + 0.03 * math.sin(a * 3 + 1) * smoothstep(1.7, 2.1, v.co.y), v.co.z * fold * 0.66 - 1.86))
    bag = fuse([bag], sack, 0.018, 2, 'sack')
    light, shade = linear(0xAF7842), linear(0x7A4E28)
    paint(bag, lambda p, n: mix(light, shade, 0.7 * smoothstep(0.0, 0.5, noise.noise(p * 3.1)) + 0.5 * smoothstep(1.6, 1.9, p.y) * smoothstep(2.05, 1.9, p.y)))
    on = Skin(bag)
    ring = [on.hit((3 * math.cos(a), 1.86, -1.86 + 3 * math.sin(a)), (-math.cos(a), 0, -math.sin(a)), 0.012) for a in (2 * math.pi * k / 40 for k in range(40))]
    tube([p for p in ring if p], 0.04, gold, closed=True, around=12, steps=2)
    # A sewn patch on the back, where the other players see it.
    corner = lambda x, y, out=0.012: on.hit((x, y, -5), (0, 0, 1), out)
    grid, bm = 12, bmesh.new()
    verts = [[bm.verts.new(corner(-0.02 + 0.46 * i / grid, 1.12 + 0.4 * j / grid + 0.04 * i / grid, 0.022)) for i in range(grid + 1)] for j in range(grid + 1)]
    for j in range(grid):
        for i in range(grid):
            bm.faces.new((verts[j][i], verts[j][i + 1], verts[j + 1][i + 1], verts[j + 1][i]))
    patch = from_bmesh(bm, green_paint, 'patch')
    modify(patch, 'SOLIDIFY', thickness=0.04, offset=0)
    edge = [(i / 6, 0.0) for i in range(6)] + [(1.0, i / 6) for i in range(6)] + [(1 - i / 6, 1.0) for i in range(6)] + [(0.0, 1 - i / 6) for i in range(6)]
    for u, v in edge:
        inward = Vector((0.5 - u, 0.5 - v)).normalized() * 0.06
        a, b = (corner(-0.02 + 0.46 * (u + d * inward.x), 1.12 + 0.4 * (v + d * inward.y) + 0.04 * u, 0.05) for d in (-0.7, 1.0))
        tube([a, b], 0.012, cream, around=6, steps=2)
    gift((-0.27, 2.17, -1.83), 0.42, boxes[0], ribbons[0], (0.12, 0.35, 0.16))
    gift((0.25, 2.13, -1.92), 0.38, boxes[1], ribbons[1], (-0.1, -0.4, -0.2))
    gift((0.02, 2.1, -1.62), 0.3, boxes[2], ribbons[0], (0.3, 0.7, 0.05))


# ---------- Santa ----------
def lock(points, r, tip=0.12):
    """A lock of hair, thick in the middle and curled at the end."""
    return tube(points, r, None, lambda t: tip + (1 - tip) * math.sin(math.pi * (0.22 + 0.78 * t)) ** 0.75, around=14, steps=5)


def head():
    face = fuse([ball(h(0, 0, 0), (0.67, 0.65, 0.62), detail=48), *[ball(h(s * 0.33, -0.15, 0.4), (0.24, 0.2, 0.22)) for s in (-1, 1)], ball(h(0, 0.27, 0.38), (0.42, 0.16, 0.24)), *[ball(h(s * 0.7, -0.02, 0.0), (0.12, 0.18, 0.12)) for s in (-1, 1)]], skin, 0.02, 9, 'face')
    carve(face, [ball(h(s * 0.79, -0.01, 0.07), (0.05, 0.1, 0.06)) for s in (-1, 1)])
    modify(face, 'REMESH', mode='VOXEL', voxel_size=0.014, use_smooth_shade=True)
    modify(face, 'SMOOTH', factor=0.5, iterations=4)
    tone, blush = linear(0xF7C4A3), linear(0xF2766A)

    def face_color(p, n):
        q, c = p - HEAD, tone
        for s in (-1, 1):
            c = mix(c, blush, 0.75 * math.exp(-(((q.x - s * 0.37) / 0.13) ** 2 + ((q.y + 0.13) / 0.1) ** 2)) * (1 if q.z > 0.2 else 0))
            c = mix(c, blush, 0.45 * math.exp(-(((q.x - s * 0.76) / 0.07) ** 2 + ((q.y + 0.02) / 0.12) ** 2)))
        return c
    paint(face, face_color)
    on = Skin(face)
    nose = fuse([ball(h(0, -0.06, 0.7), (0.135, 0.115, 0.12)), *[ball(h(s * 0.09, -0.09, 0.64), (0.07, 0.06, 0.07)) for s in (-1, 1)]], skin, 0.012, 4, 'nose')
    paint(nose, lambda p, n: mix(tone, linear(0xF07F70), 0.9 * smoothstep(0.55, 0.72, p.z - HEAD.z)))
    for s in (-1, 1):
        at, yaw = on.front(HEAD.x + s * 0.235, HEAD.y + 0.1), s * 0.3
        ball(at - Vector((0, 0, 0.035)), (0.125, 0.14, 0.075), white, rot=(0, yaw, 0), detail=40)
        look = at + Vector((-s * 0.012, -0.005, 0.022))
        ball(look, (0.083, 0.098, 0.03), brown, rot=(0, yaw, 0))
        ball(look + Vector((s * 0.003, 0, 0.012)), (0.056, 0.068, 0.027), black, rot=(0, yaw, 0))
        ball(look + Vector((0.027, 0.038, 0.036)), (0.023, 0.027, 0.012), white)
        ball(look + Vector((-0.026, -0.036, 0.031)), (0.011, 0.012, 0.007), white)
        # The lower lid rises, because he is smiling.
        tube([on.front(at.x + x, at.y + y, 0.012) for x, y in ((-0.13, -0.06), (-0.06, -0.125), (0.06, -0.125), (0.13, -0.06))], 0.026, skin_plain, lambda t: 0.4 + 0.6 * math.sin(math.pi * t), around=10)
        # Bushy eyebrows.
        brow = [lock([on.front(HEAD.x + s * (0.07 + 0.075 * i), HEAD.y + 0.265 + 0.035 * math.sin(i * 0.9), 0.0), on.front(HEAD.x + s * (0.12 + 0.075 * i), HEAD.y + 0.33 + 0.04 * math.sin(i * 0.9), 0.06), on.front(HEAD.x + s * (0.2 + 0.07 * i), HEAD.y + 0.3 + 0.03 * math.sin(i * 0.9), 0.04)], 0.055) for i in range(5)]
        fuse(brow, hair, 0.01, 1, 'brow')
        # Round glasses.
        center = Vector((at.x + s * 0.01, at.y - 0.005, at.z + 0.115))
        turn_ = Matrix.Rotation(s * 0.22, 3, 'Y')
        rim = [center + turn_ @ Vector((0.175 * math.cos(a), 0.175 * math.sin(a), 0)) for a in (2 * math.pi * k / 28 for k in range(28))]
        tube(rim, 0.022, gold, closed=True, around=12, steps=2)
        tube([center + turn_ @ Vector((s * 0.175, 0.02, 0)), h(s * 0.63, 0.13, 0.42), h(s * 0.72, 0.12, 0.08)], 0.018, gold, around=10)
    tube([h(-0.075, 0.115, 0.755), h(0, 0.15, 0.785), h(0.075, 0.115, 0.755)], 0.02, gold, around=10)

    # The beard: rows of curls, from the chest up to the ears, over a soft base.
    luck = random.Random(3)
    base = [ball(h(0, -0.5, 0.2), (0.56, 0.42, 0.42)), ball(h(0, -0.8, 0.32), (0.32, 0.26, 0.24)), ball(h(0, -0.04, -0.16), (0.73, 0.64, 0.58), detail=40)]
    curls = []
    for y, wide, deep, z, count, length, r in ((-0.66, 0.34, 0.3, 0.3, 8, 0.44, 0.105), (-0.5, 0.48, 0.4, 0.24, 11, 0.44, 0.105), (-0.34, 0.58, 0.48, 0.16, 13, 0.4, 0.1)):
        for i in range(count):
            a = (i / (count - 1) * 2 - 1) * 1.45
            c, s_ = math.sin(a), math.cos(a)
            sway = (1 if i % 2 else -1) * 0.09 + luck.uniform(-0.04, 0.04)
            if abs(a) < 0.3 and y > -0.4:  # The mouth is here.
                continue
            top = Vector(h(c * wide, y, z + s_ * deep))
            out = Vector((c, 0, s_))
            side_ = Vector((s_, 0, -c))
            l = length * (1 - 0.35 * abs(a) / 1.45) * luck.uniform(0.92, 1.08)
            curls.append(lock([top - out * 0.05, top + out * 0.09 + Vector((0, -l * 0.35, 0)) + side_ * sway, top + out * 0.07 + Vector((0, -l * 0.75, 0)) - side_ * sway * 0.4, top + out * 0.02 + Vector((0, -l, 0)) - side_ * sway * 1.5 - Vector((c * 0.08, 0, 0))], r))
    # Sideburns and the hair under the hat, down to the neck.
    for i in range(17):
        a = math.pi * (0.5 + i / 16)
        c, s_ = math.cos(a - math.pi / 2), math.sin(a - math.pi / 2)  # From one ear, around the back, to the other.
        out = Vector((c, 0, -s_))
        side_ = Vector((s_, 0, c)) * luck.choice((-1, 1)) * luck.uniform(0.06, 0.12)
        top = Vector(h(c * 0.66, 0.34, -0.14 - s_ * 0.5))
        for y, l, push in ((0.0, 0.5, 0.06), (-0.3, 0.46, 0.02)):
            l *= luck.uniform(0.8, 1.15)
            p = top + Vector((0, y + luck.uniform(-0.05, 0.05), 0)) + (side_ if y else -side_) * 0.6
            curls.append(lock([p, p + out * (0.08 + push) + Vector((0, -l * 0.4, 0)) + side_, p + out * (0.06 + push) + Vector((0, -l * 0.8, 0)) - side_ * 0.5, p + out * 0.02 + Vector((0, -l * 1.1, 0)) - side_ * 1.3], 0.125 * luck.uniform(0.85, 1.1)))
    beard = fuse([*base, *curls], hair, 0.014, 2, 'beard')
    # The face looks out of the hair, and the mouth out of the beard.
    carve(beard, [ball(h(0, 0.09, 0.62), (0.56, 0.36, 0.62), detail=48), *[ball(h(s * 0.75, 0.02, 0.06), (0.17, 0.2, 0.15)) for s in (-1, 1)]])
    ball(h(0, -0.34, 0.55), (0.17, 0.11, 0.1), lips)
    ball(h(0, -0.385, 0.61), (0.1, 0.055, 0.06), tongue)
    ball(h(0, -0.285, 0.625), (0.11, 0.035, 0.03), white)
    for s in (-1, 1):  # A moustache with ends that turn up.
        hairs = []
        for k, (dy, dz, r) in enumerate(((0.035, 0.03, 0.075), (-0.01, 0.055, 0.085), (-0.05, 0.03, 0.07))):
            hairs.append(lock([h(s * 0.0, -0.19 + dy * 0.4, 0.69), h(s * 0.17, -0.235 + dy, 0.71 + dz), h(s * 0.36, -0.25 + dy, 0.62 + dz), h(s * 0.52, -0.16 + dy * 1.3, 0.5 + dz * 0.6), h(s * (0.6 - k * 0.03), -0.05 + dy * 1.4, 0.44)], r, 0.2))
        fuse(hairs, hair, 0.01, 1, 'moustache')

    # The hat falls to one side.
    cap = tube([h(0, 0.55, -0.06), h(0, 0.7, -0.08), h(0.1, 0.94, -0.14), h(0.42, 1.08, -0.22), h(0.76, 0.95, -0.28), h(0.9, 0.72, -0.3)], 1, None, lambda t: 0.63 * (1 - t) ** 0.72 * (1 + 0.05 * math.sin(t * 24)) + 0.1, around=64, steps=10)
    cap = fuse([cap], coat, 0.018, 4, 'hat')
    ruffle(cap, 0.3, 0.05)
    band = [ball(h(0.65 * math.cos(a), 0.5 + 0.03 * math.sin(a * 2) - 0.05 * math.sin(a), -0.06 + 0.65 * math.sin(a)), (0.16, 0.15, 0.16), detail=20) for a in (2 * math.pi * k / 26 for k in range(26))]
    ruffle(fuse(band, fur, 0.018, 3, 'band'), 0.13, 0.035)
    ruffle(fuse([ball(h(0.94, 0.6, -0.3), 0.2)], fur, 0.014, 1, 'pompom'), 0.1, 0.045)


def body(wheel=True):
    trunk = [ball((0, 1.4, -0.34), (0.68, 0.64, 0.52), detail=48), ball((0, 1.74, -0.3), (0.5, 0.3, 0.38)), ball((0, 1.08, -0.2), (0.66, 0.3, 0.56))]
    sleeve = lambda s: [ball((s * 0.52, 1.68, -0.28), (0.22, 0.22, 0.22)), tube([(s * 0.5, 1.68, -0.28), (s * 0.78, 1.43, -0.1), (s * 0.7, 1.36, 0.14), (s * 0.49, 1.45, 0.36)], 0.19, None, lambda t: 1.05 - 0.15 * t, around=20)]
    for s in (-1, 1):
        trunk.append(tube([(s * 0.26, 1.02, 0), (s * 0.34, 1.12, 0.32), (s * 0.34, 0.98, 0.52)], 0.21, around=18))
        fuse([tube([(s * 0.34, 1.0, 0.48), (s * 0.34, 0.9, 0.62)], 0.19), ball((s * 0.34, 0.88, 0.72), (0.18, 0.13, 0.2))], leather, 0.018, 3, 'boot')
    trunk += [*sleeve(1), ball((-0.52, 1.68, -0.28), (0.19, 0.19, 0.19))]
    belongs(ruffle(fuse(sleeve(-1), coat, 0.02, 7, 'right sleeve'), 0.2, 0.03), 'arm')
    suit = ruffle(fuse(trunk, coat, 0.022, 8, 'suit'), 0.25, 0.03)
    on = Skin(suit)
    # Fur down the front, a belt with a buckle, and cuffs.
    front = [on.front(0, y, 0.0, z=0.5) for y in (1.72, 1.62, 1.52, 1.42, 1.32)]
    ruffle(fuse([ball(p, (0.12, 0.09, 0.08), detail=16) for p in front if p], fur, 0.014, 2, 'trim'), 0.1, 0.02)
    ring = [on.hit((3 * math.cos(a), 1.2, -0.3 + 3 * math.sin(a)), (-math.cos(a), 0, -math.sin(a)), 0.01) for a in (2 * math.pi * k / 40 for k in range(40))]
    belt = tube([(p.x, 0, p.z) for p in ring if p], 0.04, leather, closed=True, around=16, steps=2)
    belt.data.transform(Matrix.Translation((0, 1.2, 0)) @ Matrix.Diagonal((1, 2.6, 1, 1)))
    at = on.front(0, 1.2, 0.05, z=0.5)
    if at:
        tube([at + Vector((x, y, 0)) for x, y in ((-0.15, -0.1), (-0.15, 0.1), (0.15, 0.1), (0.15, -0.1))], 0.03, gold, closed=True, around=10, steps=4)
    for s in (-1, 1):
        cuff = [ball((s * 0.485 + 0.15 * math.cos(a), 1.45 + 0.15 * math.sin(a), 0.36), (0.085, 0.085, 0.1), detail=16) for a in (2 * math.pi * k / 10 for k in range(10))]
        belongs(ruffle(fuse(cuff, fur, 0.014, 2, 'cuff'), 0.1, 0.025), side(s))
        hand(s, glove, (-0.8, 0, 0.8), 0.07, 0.15)
    if wheel:
        steering_wheel(dark, metal, brass)


def raised_arm():
    # It hangs from the shoulder. The game brings it to the kart and swings it.
    at = lambda x, y, z: (AWAY + x, y, z)
    fuse([ball(at(0, 0, 0), 0.22), tube([at(0, 0, 0), at(-0.03, -0.34, 0.02), at(0, -0.62, 0.05)], 0.19, None, lambda t: 1.05 - 0.15 * t, around=20)], coat, 0.02, 7, 'raised sleeve')
    ruffle(fuse([ball(at(0.14 * math.cos(a), -0.64, 0.05 + 0.14 * math.sin(a)), (0.09, 0.09, 0.09), detail=16) for a in (2 * math.pi * k / 10 for k in range(10))], fur, 0.014, 2, 'raised cuff'), 0.1, 0.025)
    # The thumb is on the side of the head, so that it points up when the arm rises.
    clay = [ball(at(0, -0.85, 0.06), (0.17, 0.18, 0.14)), tube([at(0, -0.62, 0.04), at(0, -0.85, 0.06)], 0.13, around=16), tube([at(-0.12, -0.8, 0.07), at(-0.23, -0.88, 0.1), at(-0.27, -0.97, 0.12)], 0.068, around=14)]
    for x in (0.12, 0.02, -0.08):
        clay.append(tube([at(x * 0.7, -0.9, 0.07), at(x * 1.3, -1.04, 0.09), at(x * 1.4, -1.13, 0.12)], 0.07, None, lambda t: 1.1 - 0.25 * t, around=14))
    fuse(clay, glove, 0.014, 5, 'raised hand')


def socket():
    flag_socket(dark)


if __name__ == '__main__':
    run('santaClaus', materials, [(sleigh, 'kart'), (presents, 'kart'), (head, 'head'), (body, 'body'), (raised_arm, 'raised'), (socket, 'kart')])
