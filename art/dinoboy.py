"""Dinoboy: a boy in a T. rex costume, driving the egg he came from. Run with Blender: blender -b -P art/dinoboy.py -- photos folder"""
import sys, os, math, random, time
sys.path.append(os.path.dirname(__file__))
from toolbox import *
import toolbox as tb

GREEN, DEEP, DARK, BELLY, SKIN = 0x4FC24A, 0x37A83C, 0x1F7A35, 0xE3F3A6, 0xFFCFA6
SHELL, SHELL_SHADE, SPECK, CRACK, IVORY, MOUTH, NIGHT, VIOLET = 0xF7ECD2, 0xEADBB8, 0xB08D62, 0x6B5038, 0xFFF1D0, 0x8F2238, 0x23263A, 0xA63DFF


def materials():
    global costume, limbs, plates, skin, hair, shell, crack, ivory, mouth, rubber, dark, metal, violet, white, yellow, black, brown, plastic, thread, lips, belly
    costume = finish('costume', GREEN, 0.75, fuzz=0.35, bump=('scales', 0.062, 0.007), painted=True)
    limbs = finish('limbs', DEEP, 0.75, fuzz=0.35, bump=('scales', 0.055, 0.006))
    plates = finish('plates', DARK, 0.7, fuzz=0.3, bump=('noise', 0.02, 0.006))
    belly = finish('belly', BELLY, 0.8, fuzz=0.3, bump=('noise', 0.015, 0.006))
    skin = finish('skin', SKIN, 0.45, subsurface=0.25, painted=True)
    hair = finish('hair', 0x5B3520, 0.45, bump=('noise', 0.05, 0.01))
    shell = finish('shell', SHELL, 0.32, coat=0.35, bump=('noise', 0.03, 0.003), painted=True)
    crack = finish('crack', CRACK, 0.8)
    ivory = finish('ivory', IVORY, 0.3, coat=0.3)
    mouth = finish('mouth', MOUTH, 0.35)
    lips = finish('lips', 0x7A2230, 0.5)
    rubber = finish('rubber', 0x24252E, 0.75, bump=('noise', 0.012, 0.004))
    dark = finish('dark', NIGHT, 0.5)
    metal = finish('metal', 0xB9C0CC, 0.25, metal=1)
    violet = finish('violet', VIOLET, 0.12, coat=1, glow=0.5)
    white = finish('white', 0xFFFFFF, 0.12, coat=1)
    yellow = finish('yellow', 0xFFC21A, 0.15, coat=1)
    black = finish('black', 0x16131C, 0.08, coat=1)
    brown = finish('brown', 0x7A4520, 0.1, coat=1)
    plastic = finish('plastic', DEEP, 0.28, coat=0.5)
    thread = finish('thread', 0xD8F5B0, 0.9)
    flag = finish('flag', 0x9A35E8, 0.8, fuzz=0.3, bump=('noise', 0.01, 0.003))


def stitches(points, skin_of, way, every=0.075, size=0.016):
    """Short threads lying along the line, as on a sewn toy."""
    line = [Vector(p) for p in points]
    total, spots, d = 0, [], every
    for a, b in zip(line, line[1:]):
        for i in range(12):
            p, q = a.lerp(b, i / 12), a.lerp(b, (i + 1) / 12)
            total += (q - p).length
            if total > d:
                spots.append((q, (b - a).normalized()))
                d += every
    out = []
    for p, along in spots:
        ends = [skin_of.hit(p + along * k * every * 0.3, way, 0.008) for k in (-1, 0, 1)]
        if all(ends):
            out.append(tube(ends, size * 0.6, thread, around=6, steps=2))
    return out


# ---------- The egg ----------
def kart():
    parts = [
        loft([((0, 0.78, -1.82), 0.42, 0.2, 2.4), ((0, 0.78, -1.62), 0.82, 0.36, 2.6), ((0, 0.8, -1.05), 1.02, 0.47, 3), ((0, 0.8, 0), 1.06, 0.48, 3.2), ((0, 0.8, 0.8), 0.98, 0.46, 3), ((0, 0.78, 1.35), 0.86, 0.42, 2.8), ((0, 0.74, 1.8), 0.7, 0.32, 2.5), ((0, 0.72, 2), 0.42, 0.18, 2.3)]),
        ball((0, 1.42, -1.08), (0.94, 0.9, 0.42), detail=48),
        ball((0.88, 1.08, -0.22), (0.24, 0.4, 1.02)), ball((-0.88, 1.08, -0.22), (0.24, 0.4, 1.02)),
        ball((0, 1.0, 1.0), (0.78, 0.26, 0.55)),
    ]
    egg = fuse(parts, shell, 0.024, 10, 'egg')
    carve(egg, [loft([((0, 1.72, -0.84), 0.6, 0.74, 3.2), ((0, 1.72, -0.7), 0.72, 0.84, 3.4), ((0, 1.72, 0.1), 0.73, 0.84, 3.4), ((0, 1.72, 0.62), 0.66, 0.8, 3), ((0, 1.72, 0.74), 0.55, 0.72, 3)], smooth_rings=False)])
    # The rim broke in teeth, higher behind the seat.
    luck = random.Random(4)
    bites = []
    for i in range(9):
        a = math.pi * (0.06 + 0.88 * i / 8)
        r = 0.17 + luck.random() * 0.08
        bites.append(block((0.93 * math.cos(a), 1.46 + 0.88 * math.sin(a), -1.1), (r * 1.5, r * 1.5, 1.2), r=0.004, rot=(0, 0, a + math.pi / 4), steps=1))
    for side in (-1, 1):
        for i in range(5):
            r = 0.14 + luck.random() * 0.06
            bites.append(block((side * 0.9, 1.5, -0.62 + i * 0.29), (0.9, r * 1.5, r * 1.5), r=0.004, rot=(math.pi / 4, 0, 0), steps=1))
    carve(egg, bites)
    modify(egg, 'REMESH', mode='VOXEL', voxel_size=0.015, use_smooth_shade=True)
    modify(egg, 'SMOOTH', factor=0.5, iterations=2)
    base, shade, speck, inner = (linear(c) for c in (SHELL, SHELL_SHADE, SPECK, 0xD9BE8C))

    def egg_color(p, n):
        blot = noise.noise(p * 2.3 + Vector((3, 1, 7)))
        dots = noise.noise(p * 7.5 + Vector((1, 5, 2)))
        tiny = noise.noise(p * 17 + Vector((9, 2, 4)))
        c = mix(base, shade, smoothstep(0.0, 0.35, blot))
        c = mix(c, speck, 0.85 * smoothstep(0.36, 0.42, dots))
        c = mix(c, speck, 0.8 * smoothstep(0.44, 0.5, tiny))
        inside = abs(p.x) < 0.77 and -0.88 < p.z < 0.78 and p.y > 0.86
        return mix(c, inner, 0.8 if inside and (n.y > 0.6 or (n.x * p.x + n.z * (p.z + 0.1)) < 0) else 0)

    paint(egg, egg_color)
    on = Skin(egg)
    # Cracks run down from the broken rim.
    for side in (-1, 1):
        for z0, seed in ((-0.75, 1), (-0.1, 2), (0.45, 3)):
            lucky = random.Random(seed)
            pts, y, z = [], 1.22 if z0 < 0.4 else 1.1, z0
            for i in range(5):
                p = on.hit((side * 3, y, z), (-side, 0, 0), 0.001)
                if p:
                    pts.append(p)
                y -= 0.1 + lucky.random() * 0.05
                z += (0.11 if i % 2 else -0.1) * (0.6 + lucky.random() * 0.7)
            for a, b, k in zip(pts, pts[1:], range(9)):
                tube([a, b], 0.014 * (1 - k * 0.2), crack, around=6, steps=5)
    # A zigzag across the back, below the seat.
    pts = [on.hit((x, 1.12 + (0.07 if i % 2 else -0.06), -4), (0, 0, 1), 0.001) for i, x in enumerate([-0.8, -0.58, -0.36, -0.14, 0.1, 0.32, 0.55, 0.8])]
    pts = [p for p in pts if p]
    for a, b in zip(pts, pts[1:]):
        tube([a, b], 0.013, crack, around=6, steps=5)

    # A footprint pressed on the hood and another behind the seat.
    def footprint(at, way, size, right, up):
        at, right, up = Vector(at), Vector(right), Vector(up)
        disc = [on.hit(at + right * math.cos(a) * size * 1.18 + up * math.sin(a) * size * 1.12, way, 0.004) for a in (2 * math.pi * k / 24 for k in range(24))]
        if all(disc):
            tube(disc, size * 0.06, plastic, closed=True, around=8, steps=2)
        for (x, y), (l, w), a in [((0, -0.36), (0.36, 0.3), 0), ((-0.42, 0.24), (0.17, 0.34), 0.5), ((0, 0.42), (0.18, 0.4), 0), ((0.42, 0.24), (0.17, 0.34), -0.5)]:
            pad = []
            c = on.hit(at + right * x * size + up * y * size, way, 0)
            if c is None:
                continue
            n = -Vector(way).normalized()
            turn_ = Matrix((right, up, right.cross(up))).transposed().to_4x4()
            o = ball((0, 0, 0), (l * size, w * size, size * 0.1), plastic)
            o.data.transform(Matrix.Translation(c) @ turn_ @ Matrix.Rotation(a, 4, 'Z'))
    footprint((0, 4, 1.2), (0, -1, 0), 0.33, (1, 0, 0), (0, 0, 1))
    footprint((0, 1.5, -5), (0, 0, 1), 0.31, (-1, 0, 0), (0, 1, 0))

    # Seat and dashboard.
    fuse([block((0, 1.34, -0.72), (1.06, 1.0, 0.24), r=0.11), block((0, 0.98, -0.35), (1.08, 0.22, 0.8), r=0.1)], dark, 0.025, 3, 'seat')
    block((0, 1.16, 0.74), (1.3, 0.26, 0.2), dark, r=0.09)
    # Green cushions with little spikes over the doors.
    for side in (-1, 1):
        tube([(side * 1.03, 1.12, -0.95), (side * 1.12, 1.17, -0.5), (side * 1.13, 1.17, 0.1), (side * 1.02, 1.1, 0.62)], 0.095, plastic, lambda t: 0.75 + 0.5 * math.sin(math.pi * t), around=18)
        for i in range(5):
            z = -0.72 + i * 0.3
            tooth((side * 1.14, 1.24, z), 0.17, 0.062, ivory, (side * 0.55, 1, 0))
        # Hatching eggs hang below the doors.
        block((side * 1.06, 0.46, 0), (0.24, 0.16, 1.15), plastic, r=0.075)

    # The bumper is the kart's own jaw.
    arc = lambda y, z, r, grow=0: [(-1.12, y + 0.1 + grow, z - 0.3), (-0.98, y + 0.02, z - 0.1), (-0.55, y - 0.02, z + 0.1), (0, y - 0.03, z + 0.16), (0.55, y - 0.02, z + 0.1), (0.98, y + 0.02, z - 0.1), (1.12, y + 0.1 + grow, z - 0.3)]
    upper, lower = arc(0.8, 2.02, 0.12, -0.08), arc(0.42, 2.0, 0.12, 0.2)
    fuse([tube(upper, 0.105, around=20), tube(lower, 0.105, around=20), ball((1.13, 0.68, 1.74), (0.17, 0.22, 0.2)), ball((-1.13, 0.68, 1.74), (0.17, 0.22, 0.2))], plastic, 0.02, 4, 'jaw')
    tube(arc(0.61, 1.9, 0), 0.16, mouth, around=16)
    for i in range(9):
        x = -0.92 + i * 0.23
        z = 2.215 - 0.24 * (abs(x) / 0.95) ** 2.4
        tooth((x, 0.73, z), 0.2 if i % 2 else 0.27, 0.085, ivory, (0, -1, 0.05))
    for i in range(8):
        x = -0.8 + i * 0.23
        z = 2.2 - 0.24 * (abs(x) / 0.95) ** 2.4
        tooth((x, 0.48, z), 0.18, 0.075, ivory, (0, 1, 0.05))
    # Violet headlights look like sleepy reptile eyes.
    for side in (-1, 1):
        ball((side * 0.5, 1.03, 1.68), (0.2, 0.19, 0.17), violet)
        ball((side * 0.5, 1.04, 1.845), (0.04, 0.12, 0.025), black)
        lid = ball((side * 0.5, 1.045, 1.67), (0.235, 0.225, 0.205), detail=40)
        carve(lid, [block((side * 0.5, 0.86, 2.0), (0.8, 0.5, 0.8), r=0.01, rot=(0.12, 0, side * 0.3), steps=1)])
        fuse([lid], plastic, 0.012, 3, 'lid')

    # Spoiler on two bones.
    wing = loft([((-1.32, 1.98, -1.75), 0.02, 0.03, 2.2), ((-1.3, 1.98, -1.75), 0.03, 0.06, 2.4)], smooth_rings=False)
    bpy.data.objects.remove(wing)
    block((0, 2.0, -1.72), (2.5, 0.15, 0.62), plastic, r=0.07, rot=(-0.14, 0, 0), shape=lambda x, y, z: (x, y * (1 if z > 0 else 0.7), z))
    for side in (-1, 1):
        block((side * 1.27, 2.04, -1.72), (0.13, 0.42, 0.74), plastic, r=0.06, rot=(-0.14, 0, 0))
        fuse([tube([(side * 0.66, 1.05, -1.42), (side * 0.68, 1.5, -1.6), (side * 0.7, 1.93, -1.7)], 0.075, around=16), *[ball((side * (0.68 + k * 0.075), 1.88, -1.69), 0.11) for k in (-1, 1)], *[ball((side * (0.66 + k * 0.075), 1.1, -1.44), 0.11) for k in (-1, 1)]], ivory, 0.018, 5, 'bone')

    # Exhausts come out of broken eggs.
    for side in (-1, 1):
        cup = ball((side * 0.5, 0.72, -1.86), (0.27, 0.27, 0.34), detail=40)
        carve(cup, [ball((side * 0.5, 0.72, -1.95), (0.225, 0.225, 0.34))])
        cuts = []
        for k in range(8):
            a = 2 * math.pi * k / 8
            cuts.append(block((side * 0.5 + 0.25 * math.cos(a), 0.72 + 0.25 * math.sin(a), -2.0), (0.16, 0.3, 0.3), r=0.003, rot=(0, 0, a + math.pi / 2), steps=1, shape=lambda x, y, z: (x * (1 if z < 0 else 0.02), y, z)))
        carve(cup, cuts)
        cup = fuse([cup], shell, 0.012, 2, 'cup')
        paint(cup, egg_color)
        turn([(-1.8, 0.0), (-1.8, 0.1), (-2.2, 0.12), (-2.235, 0.14), (-2.235, 0.165), (-2.2, 0.175), (-1.75, 0.15), (-1.75, 0)], metal, (side * 0.5, 0.72, 0), 'z')
        turn([(-2.0, 0), (-2.0, 0.135)], black, (side * 0.5, 0.72, 0), 'z')
        ball((side * 0.88, 0.95, -1.5), (0.1, 0.08, 0.09), violet)


def wheels():
    for x, z, r in ((1.25, 1.15, 0.5), (1.3, -1.15, 0.6)):
        for side in (-1, 1):
            at, w = (side * x, r, z), 0.24
            out = lambda d: side * d
            turn([(-w * 0.8, r * 0.55), (-w, r * 0.72), (-w, r * 0.86), (-w * 0.8, r * 0.95), (-w * 0.3, r * 0.965), (w * 0.3, r * 0.965), (w * 0.8, r * 0.95), (w, r * 0.86), (w, r * 0.72), (w * 0.8, r * 0.55)], rubber, at, around=72)
            n = 16
            for k in range(n):
                for half in (-1, 1):
                    a = 2 * math.pi * (k + (0.5 if half > 0 else 0)) / n
                    o = block((half * w * 0.5, r * 0.955, 0), (w * 1.02, r * 0.11, r * 0.2), rubber, r=0.018, rot=(0, half * 0.42, 0), steps=2)
                    o.data.transform(Matrix.Translation(at) @ Matrix.Rotation(a, 4, 'X'))
            turn([(out(w * 0.6), 0), (out(w * 0.72), r * 0.2), (out(w * 0.66), r * 0.42), (out(w * 0.75), r * 0.55), (out(w * 1.02), r * 0.6), (out(w * 1.05), r * 0.66), (out(w * 0.95), r * 0.72), (out(w * 0.5), r * 0.73)], ivory, at, around=64)
            for (u, v), (l, h), a in [((0, -0.17), (0.2, 0.165), 0), ((-0.25, 0.13), (0.085, 0.17), 0.55), ((0, 0.24), (0.09, 0.19), 0), ((0.25, 0.13), (0.085, 0.17), -0.55)]:
                ball((at[0] + out(w * 0.7), at[1] + v * r, at[2] + u * r), (0.05, h * r, l * r), plastic, rot=(a, 0, 0))
        tube([(-x + 0.1, r, z), (x - 0.1, r, z)], 0.07, dark)


# ---------- The boy and his costume ----------
# The builders of the pieces that move together in the game.
PARTS = {'kart': 'kart', 'socket': 'kart', 'wheels': 'wheels', 'costume_head': 'head', 'boy': 'head', 'body': 'body', 'raised_arm': 'raised'}
AWAY = -12  # Meters to the side.
HEAD = Vector((0, 2.5, -0.28))
h = lambda x, y, z: (HEAD.x + x, HEAD.y + y, HEAD.z + z)


def costume_head():
    parts = [
        ball(h(0, 0.06, -0.08), (0.9, 0.88, 0.86), detail=48),
        loft([(h(0, 0.55, -0.1), 0.6, 0.42, 2.2), (h(0, 0.63, 0.35), 0.64, 0.36, 2.3), (h(0, 0.63, 0.8), 0.6, 0.31, 2.5), (h(0, 0.62, 1.15), 0.52, 0.27, 2.5), (h(0, 0.61, 1.4), 0.4, 0.22, 2.4), (h(0, 0.6, 1.54), 0.2, 0.12, 2.2)]),
        loft([(h(0, -0.6, -0.4), 0.5, 0.2, 2.2), (h(0, -0.66, 0.1), 0.62, 0.19, 2.4), (h(0, -0.68, 0.6), 0.58, 0.15, 2.5), (h(0, -0.66, 0.95), 0.44, 0.13, 2.4), (h(0, -0.63, 1.14), 0.2, 0.08, 2.2)]),
    ]
    for s in (-1, 1):
        parts += [
            ball(h(s * 0.7, -0.18, 0.12), (0.2, 0.52, 0.3)),
            ball(h(s * 0.2, 0.84, 1.3), (0.15, 0.12, 0.18)),
            ball(h(s * 0.47, 0.86, 0.22), (0.27, 0.27, 0.3)),
            tube([h(s * 0.12, 0.96, 0.78), h(s * 0.3, 1.02, 0.56), h(s * 0.54, 1.13, 0.36), h(s * 0.72, 1.04, 0.08)], 0.11, None, lambda t: 0.6 + 0.6 * math.sin(math.pi * min(1, t * 1.15))),
        ]
        for i, z in enumerate((1.02, 0.86)):
            parts.append(tube([h(s * 0.04, 0.93, z + 0.04), h(s * 0.17, 0.95 - i * 0.0, z), h(s * 0.3, 0.87, z - 0.06)], 0.045, None, lambda t: math.sin(math.pi * t) ** 0.5))
    head = fuse(parts, costume, 0.022, 10, 'costume head')
    hole = lambda: ball(h(0, -0.12, 0.78), (0.6, 0.48, 1.0), detail=48)
    carve(head, [hole(), *[ball(h(s * 0.21, 0.87, 1.47), (0.06, 0.05, 0.07)) for s in (-1, 1)], *[ball(h(s * 0.5, 0.9, 0.42), (0.18, 0.17, 0.17)) for s in (-1, 1)]])
    modify(head, 'REMESH', mode='VOXEL', voxel_size=0.018, use_smooth_shade=True)
    modify(head, 'SMOOTH', factor=0.5, iterations=5)
    green, deep, pale, red = (linear(c) for c in (GREEN, 0x2E9438, 0xA9E07A, MOUTH))

    def head_color(p, n):
        q = p - HEAD
        inside = ((q.x) / 0.6) ** 2 + ((q.y + 0.12) / 0.48) ** 2 + ((q.z - 0.78) / 1.0) ** 2
        c = mix(green, pale, smoothstep(-0.45, -0.8, q.y) * 0.9)
        stripe = smoothstep(0.35, 0.75, math.sin(q.z * 9 + 1.2 * noise.noise(p * 2) + abs(q.x) * 2.2))
        c = mix(c, deep, 0.8 * stripe * smoothstep(0.35, 0.8, q.y) * smoothstep(0.35, 0.0, q.z))
        return mix(c, red, smoothstep(1.17, 1.05, inside))

    paint(head, head_color)
    on = Skin(head)
    for s in (-1, 1):  # Eyes of the costume.
        ball(h(s * 0.49, 0.89, 0.36), (0.18, 0.18, 0.18), yellow, detail=40)
        ball(h(s * 0.5, 0.89, 0.525), (0.035, 0.115, 0.03), black)
        ball(h(s * 0.5 + 0.05, 0.96, 0.52), (0.03, 0.035, 0.02), white)
    for i in range(11):  # Upper teeth. The largest are the fangs.
        a, size = (i / 10 * 2 - 1) * 1.22, [0.15, 0.2, 0.17, 0.3, 0.18, 0.16, 0.18, 0.3, 0.17, 0.2, 0.15][i]
        x, z = math.sin(a) * 0.52, 0.42 + math.cos(a) * 0.98
        gum = on.hit(h(x, -0.05, z), (0, 1, 0))
        if gum:
            tooth(gum, size, 0.3 * size + 0.02, ivory, (x * 0.15, -1, 0.1))
    for i in range(7):
        a, size = (i / 6 * 2 - 1) * 1.2, [0.14, 0.21, 0.15, 0.14, 0.15, 0.21, 0.14][i]
        x, z = math.sin(a) * 0.42, 0.34 + math.cos(a) * 0.68
        gum = on.hit(h(x, -0.2, z), (0, -1, 0))
        if gum:
            tooth(gum, size, 0.3 * size + 0.02, ivory, (x * 0.15, 1, 0.05))
    # Felt plates down the back.
    for y, z, t, lean in ((1.0, -0.22, 0.17, 0.35), (0.86, -0.56, 0.22, 0.75), (0.5, -0.84, 0.25, 1.2), (0.06, -0.95, 0.22, 1.6), (-0.34, -0.86, 0.17, 1.95)):
        o = block((0, 0, 0), (0.22, t * 2.3, t * 2), plates, r=0.075, shape=lambda x, y, z: (x * (1 if y < 0 else 0.7), y, z * (1 if y < 0 else 0.25)))
        o.data.transform(Matrix.Translation(h(0, y, z)) @ Matrix.Rotation(-lean, 4, 'X'))
    # The seam of the costume runs beside the plates.
    for s in (-1, 1):
        line = [on.hit(h(s * 0.2 + 0, 0.05 + math.sin(a) * 3, -0.08 - math.cos(a) * 3), (0, -math.sin(a), math.cos(a)), 0.0) for a in (math.radians(d) for d in range(-25, 82, 8))]
        line = [p for p in line if p]
        for a, b in zip(line, line[1:]):
            mid = a.lerp(b, 0.5)
            way = (Vector(h(0, 0.05, -0.08)) - mid).normalized()
            e = [on.hit(a.lerp(b, t) - way * 0.5, way, 0.006) for t in (0.2, 0.5, 0.8)]
            if all(e):
                tube(e, 0.011, thread, around=6, steps=2)


def boy():
    face = fuse([ball(h(0, -0.08, 0.02), (0.63, 0.6, 0.56), detail=48), ball(h(0, -0.13, 0.59), (0.085, 0.075, 0.08)), *[ball(h(s * 0.33, -0.24, 0.3), (0.24, 0.2, 0.22)) for s in (-1, 1)], ball(h(0, -0.46, 0.3), (0.22, 0.13, 0.2))], skin, 0.02, 9, 'face')
    grin = Skin(face)
    # A crooked open smile, cut into the clay.
    lip = [(-0.2, -0.235), (-0.1, -0.29), (0.03, -0.3), (0.17, -0.25), (0.27, -0.15), (0.2, -0.33), (0.07, -0.415), (-0.08, -0.38)]
    bm = bmesh.new()
    front = [bm.verts.new(grin.front(HEAD.x + x, HEAD.y + y, 0.1)) for x, y in lip]
    back = [bm.verts.new(v.co - Vector((0, 0, 0.24))) for v in front]
    for i in range(len(lip)):
        j = (i + 1) % len(lip)
        bm.faces.new((front[i], front[j], back[j], back[i]))
    bm.faces.new(front[::-1])
    bm.faces.new(back)
    cutter = from_bmesh(bm, None)
    modify(cutter, 'TRIANGULATE')
    carve(face, [cutter])
    modify(face, 'REMESH', mode='VOXEL', voxel_size=0.012, use_smooth_shade=True)
    modify(face, 'SMOOTH', factor=0.5, iterations=4)
    tone, blush, inner = linear(SKIN), linear(0xFF8D76), linear(0x7A2230)

    def face_color(p, n):
        q = p - HEAD
        c = tone
        for s in (-1, 1):
            c = mix(c, blush, 0.62 * math.exp(-(((q.x - s * 0.38) / 0.11) ** 2 + ((q.y + 0.2) / 0.085) ** 2)))
        c = mix(c, blush, 0.35 * math.exp(-((q.x / 0.09) ** 2 + ((q.y + 0.13) / 0.08) ** 2)))
        spot = grin.front(p.x, p.y)
        depth = (spot.z - p.z) if spot and -0.45 < q.y < -0.13 and abs(q.x) < 0.3 else 0
        return mix(c, inner, smoothstep(0.015, 0.05, depth))

    paint(face, face_color)
    ball(h(0.04, -0.4, 0.4), (0.13, 0.06, 0.09), finish('tongue', 0xF26B73, 0.35))
    top = [grin.front(HEAD.x + x, HEAD.y + y, -0.035) for x, y in ((-0.12, -0.3), (0.03, -0.315), (0.17, -0.27))]
    tube(top, 0.032, white, lambda t: 0.75 + 0.35 * math.sin(math.pi * t), around=14)
    for s in (-1, 1):
        at = grin.front(HEAD.x + s * 0.215, HEAD.y + 0.02)
        yaw = s * 0.32
        ball(at - Vector((0, 0, 0.035)), (0.125, 0.14, 0.075), white, rot=(0, yaw, 0), detail=40)
        look = at + Vector((0.025 - s * 0.0, -0.01, 0.022))
        ball(look, (0.077, 0.092, 0.03), brown, rot=(0, yaw, 0))
        ball(look + Vector((s * 0.003, 0, 0.012)), (0.05, 0.062, 0.027), black, rot=(0, yaw, 0))
        ball(look + Vector((0.027, 0.036, 0.034)), (0.021, 0.025, 0.012), white)
        ball(look + Vector((-0.025, -0.035, 0.03)), (0.01, 0.011, 0.007), white)
        lid = [(-0.13, 0.005 + (0.03 if s < 0 else -0.0)), (-0.08, 0.1), (0, 0.133), (0.08, 0.1), (0.13, 0.005 + (0.03 if s > 0 else 0))]
        tube([grin.front(at.x + x, at.y + y, 0.016) for x, y in lid], 0.019, hair, lambda t: 0.35 + 0.65 * math.sin(math.pi * t), around=10)
        brow = [(-0.38, 0.215), (-0.24, 0.225), (-0.09, 0.165)] if s < 0 else [(0.08, 0.215), (0.22, 0.29), (0.37, 0.265)]
        tube([grin.front(HEAD.x + x, HEAD.y + y, 0.02) for x, y in brow], 0.034, hair, lambda t: 0.45 + 0.6 * math.sin(math.pi * (0.15 + 0.8 * t)), around=12)
    # A few locks escape from the hood.
    locks = [tube([h(x, 0.47, 0.32), h(x * 1.05, 0.42, 0.52), h(x + b, 0.3, 0.59), h(x + b * 1.7, 0.2 + abs(b) * 0.2, 0.585)], 0.095, None, lambda t: math.sin(math.pi * (0.3 + 0.7 * t)) ** 0.8 + 0.04, around=14) for x, b in ((-0.3, 0.06), (-0.1, 0.09), (0.12, 0.1), (0.3, 0.04))]
    fuse(locks, hair, 0.012, 2, 'locks')


def belongs(o, part):
    """Parts that move by themselves in the game."""
    o['part'] = part
    return o


def body():
    parts = [loft([], None) if False else ball((0, 1.42, -0.34), (0.56, 0.62, 0.44), detail=48), ball((0, 1.75, -0.3), (0.44, 0.3, 0.36)), ball((0, 1.08, -0.2), (0.6, 0.3, 0.52))]
    # The right arm is a part of its own, because it leaves the wheel to celebrate.
    sleeve = lambda s: [ball((s * 0.47, 1.68, -0.28), (0.2, 0.2, 0.2)), tube([(s * 0.46, 1.68, -0.28), (s * 0.7, 1.43, -0.1), (s * 0.66, 1.36, 0.16), (s * 0.47, 1.45, 0.42)], 0.165, None, lambda t: 1.05 - 0.25 * t, around=20)]
    for s in (-1, 1):
        parts.append(tube([(s * 0.26, 1.02, 0), (s * 0.34, 1.12, 0.35), (s * 0.34, 0.95, 0.62)], 0.19, around=18))
    parts += [*sleeve(1), ball((-0.47, 1.68, -0.28), (0.17, 0.17, 0.17))]
    paint(belongs(fuse(sleeve(-1), costume, 0.022, 9, 'right sleeve'), 'arm'), lambda p, n: linear(GREEN))
    suit = fuse(parts, costume, 0.022, 9, 'suit')
    green, pale, stripe = linear(GREEN), linear(BELLY), linear(0xB9D672)

    def suit_color(p, n):
        edge = (p.x / 0.36) ** 2 + ((p.y - 1.4) / 0.5) ** 2
        c = mix(pale, stripe, 0.9 * smoothstep(0.55, 0.8, math.sin(p.y * 38)))
        return mix(green, c, smoothstep(1.03, 0.97, edge) * (1 if n.z > 0.1 and p.z > -0.1 and abs(p.x) < 0.4 else 0))

    paint(suit, suit_color)
    on = Skin(suit)
    ring_ = [on.front(0.37 * math.cos(a), 1.4 + 0.51 * math.sin(a), 0.004, z=0.3) for a in (2 * math.pi * k / 34 for k in range(34))]
    for a, b in zip(ring_, ring_[1:]):
        if a and b and (a - b).length < 0.2:
            tube([a.lerp(b, 0.15), a.lerp(b, 0.75)], 0.011, thread, around=6, steps=2)
    # The wheel and two hands around it.
    center, tilt = Vector((0, 1.44, 0.6)), Matrix.Rotation(0.42, 3, 'X')
    spot = lambda a, r=0.42, out=0.0: center + tilt @ Vector((r * math.cos(a), r * math.sin(a), out))
    belongs(tube([spot(2 * math.pi * k / 24) for k in range(24)], 0.052, dark, closed=True, around=16, steps=3), 'steering')
    for a in (math.radians(d) for d in (0, 180, 270)):
        belongs(tube([spot(a, 0.08, -0.03), spot(a, 0.4)], 0.042, metal, around=12), 'steering')
    belongs(ball(center + tilt @ Vector((0, 0, -0.02)), (0.12, 0.12, 0.07), plastic, rot=(-0.42, 0, 0)), 'steering')
    belongs(tube([center, (0, 1.16, 0.82)], 0.055, dark), 'kart')
    for s in (-1, 1):
        a = 0.22 if s > 0 else math.pi - 0.22
        grip = spot(a)
        across = tilt @ Vector((math.cos(a), math.sin(a), 0))
        along = tilt @ Vector((-math.sin(a), math.cos(a), 0))
        out = tilt @ Vector((0, 0, 1))
        hand = [ball(grip - out * 0.12 + across * 0.02, (0.15, 0.16, 0.12)), tube([(s * 0.47, 1.45, 0.4), grip - out * 0.12], 0.135, around=16)]
        tips = []
        for k in (-0.5, 0.5):
            p = grip + along * k * 0.17
            hand.append(tube([p - out * 0.1 + across * 0.08, p + across * 0.115 + out * 0.03, p + out * 0.1 + across * 0.02, p + out * 0.075 - across * 0.075], 0.068, None, lambda t: 1.1 - 0.25 * t, around=14))
            tips.append(tooth(p + out * 0.075 - across * 0.085, 0.13, 0.042, ivory, -across - out * 0.55))
        for o in (fuse(hand, limbs, 0.014, 5, 'hand'), *tips):
            belongs(o, 'body' if s > 0 else 'arm')


def raised_arm():
    # It hangs from the shoulder, far from the kart so that neither shades the other. The game brings it back and swings it.
    at = lambda x, y, z: (AWAY + x, y, z)
    paint(fuse([ball(at(0, 0, 0), (0.2, 0.2, 0.2)), tube([at(0, 0, 0), at(-0.03, -0.36, 0.02), at(0, -0.7, 0.05)], 0.165, None, lambda t: 1.05 - 0.25 * t, around=20)], costume, 0.022, 9, 'raised sleeve'), lambda p, n: linear(GREEN))
    hand = [ball(at(0, -0.8, 0.06), (0.17, 0.18, 0.15)), tube([at(0, -0.6, 0.04), at(0, -0.8, 0.06)], 0.135, around=16)]
    for x in (-0.12, 0, 0.12):
        hand.append(tube([at(x * 0.7, -0.84, 0.07), at(x * 1.3, -0.98, 0.09), at(x * 1.4, -1.06, 0.12)], 0.068, None, lambda t: 1.1 - 0.25 * t, around=14))
        tooth(at(x * 1.42, -1.08, 0.13), 0.13, 0.042, ivory, (x, -1, 0.25))
    fuse(hand, limbs, 0.014, 5, 'raised hand')


def socket():
    # The flag pole, which the game bends, stands here behind the spoiler.
    block((0.98, 0.72, -1.94), (0.2, 0.18, 0.74), dark, r=0.06)


def build():
    fresh()
    materials()
    for part in (kart, wheels, costume_head, boy, body, raised_arm, socket):
        began, before = time.time(), set(bpy.data.objects)
        part()
        for o in set(bpy.data.objects) - before:
            o['part'] = o.get('part', PARTS[part.__name__])
        print(part.__name__, round(time.time() - began, 1), 's', flush=True)
    bpy.context.view_layer.update()


if __name__ == '__main__':
    out = sys.argv[sys.argv.index('--') + 1]
    only = sys.argv[sys.argv.index('--') + 2:] or ['menu', 'back', 'side', 'face']
    if only[0] == 'saved':
        bpy.ops.wm.open_mainfile(filepath=f'{out}/dinoboy.blend')
        only = only[1:]
    else:
        build()
        studio()
        bpy.ops.wm.save_as_mainfile(filepath=f'{out}/dinoboy.blend')
    print('TRIANGLES', sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for p in o.data.polygons), flush=True)
    VIEWS = {'menu': ((-4.6, 3.6, 7.2), (0, 1.75, 0.1), 55), 'front': ((0, 2.9, 8.6), (0, 1.75, 0), 55), 'back': ((-1.6, 4.4, -8), (0, 1.75, 0), 50), 'side': ((9, 2.4, 0.4), (0, 1.8, 0), 50), 'face': ((-1.3, 2.7, 4.6), (0, 2.45, 0.2), 60)}
    for name in only:
        photo(f'{out}/{name}.png', *VIEWS[name])
