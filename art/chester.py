"""Chester: a rocker with a bleached mohawk, in a kart with an amplifier and a bumper of microphone mesh. Run with Blender: blender -b -P art/chester.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from hero import *

SKIN, BLUSH, LIP, SHAVED = 0xF3C3A0, 0xE2A183, 0xDB9C86, 0x8B6A55
ROOT, HAIR, TIP, BROW = 0xD9A83C, 0xFFE07A, 0xFFF8D2, 0x6B4A36
GRAPHITE, NIGHT, RED, CHROME = 0x4A4E60, 0x23242E, 0xD8262C, 0xD5DAE6
FLAMES = [(0.46, 0xFFD23C), (0.74, 0xFF7A1C), (1, 0xD9281C)]
# His head is a little higher than the others.
TOP = Vector((0, 2.66, -0.3))
g = lambda x, y, z: (x, TOP.y + y, TOP.z + z)


def materials():
    global skin, cloth, hair, brow, lips, wine, hull_paint, flames, night, red, chrome, white, black, brown, gold, tolex, grille, lamp, vinyl, groove, rubber, tread, dark, seat, metal, bolt
    skin = finish('skin', SKIN, 0.45, subsurface=0.25, painted=True)
    cloth = finish('cloth', 0x1B1B22, 0.8, fuzz=0.3, bump=('noise', 0.02, 0.004))
    hair = finish('hair', HAIR, 0.4, painted=True)
    brow = finish('brow', BROW, 0.5, bump=('noise', 0.03, 0.006))
    lips = finish('lips', LIP, 0.4)
    wine = finish('wine', 0x6E3530, 0.6)
    hull_paint = finish('hull', GRAPHITE, 0.22, coat=0.8, bump=('noise', 0.2, 0.001))
    flames = finish('flames', RED, 0.25, coat=0.7, painted=True)
    night = finish('night', NIGHT, 0.4, coat=0.3)
    red = finish('red', RED, 0.2, coat=0.9)
    chrome = finish('chrome', CHROME, 0.15, metal=0.9)
    white = finish('white', 0xFFFFFF, 0.15, coat=1)
    black = finish('black', 0x15151B, 0.12, coat=1)
    brown = finish('brown', 0x4A2D1C, 0.1, coat=1)
    gold = finish('gold', 0xE0B24A, 0.3, metal=0.6)
    bolt = finish('bolt', 0xFFD93B, 0.25, coat=0.6)
    tolex = finish('tolex', 0x2A2B35, 0.7, bump=('scales', 0.02, 0.002))
    grille = finish('grille', 0xC9CFDC, 0.3, metal=0.75, bump=('mesh', 0.075, 0.012))
    lamp = finish('violet', 0xEAF0FF, 0.15, coat=1, glow=0.6)  # What shines in the game.
    vinyl = finish('vinyl', 0x111116, 0.18, coat=1)
    groove = finish('groove', 0x565A6B, 0.3, coat=0.5)
    rubber = finish('rubber', 0x24252E, 0.75, bump=('noise', 0.012, 0.004))
    tread = finish('tread', 0x565C74, 0.7, bump=('noise', 0.012, 0.003))
    dark = finish('dark', 0x23263A, 0.5)
    seat = finish('seat', 0x3C4260, 0.6, bump=('noise', 0.015, 0.003))
    metal = finish('metal', 0xB9C0CC, 0.25, metal=1)


# ---------- Drawings ----------
FRONT, UP = Matrix(((0, 0, 1, 0), (0, 1, 0, 0), (-1, 0, 0, 0), (0, 0, 0, 1))), Matrix(((0, 0, 1, 0), (-1, 0, 0, 0), (0, -1, 0, 0), (0, 0, 0, 1)))


def flat(outline, low, high, material, place, facing=FRONT, r=0.01, steps=2):
    """A plate cut along an outline of (side, height) points, from low to high above its place, facing the front or up."""
    o = slab(outline, -high, -low, material, r, steps)
    o.data.transform(place @ facing)
    return o


def grown(outline, by):
    """The same outline, with every edge moved out."""
    pts, out = [Vector(p) for p in outline], []
    turn_ = 1 if sum(a.x * b.y - b.x * a.y for a, b in zip(pts, pts[1:] + pts[:1])) > 0 else -1
    for a, b, c in zip(pts[-1:] + pts[:-1], pts, pts[1:] + pts[:1]):
        n1, n2 = (Vector((d.y, -d.x)).normalized() * turn_ for d in (b - a, c - b))
        middle = (n1 + n2).normalized()
        out.append(tuple(b + middle * min(by * 2.4, by / max(0.3, middle.dot(n1)))))
    return out


def fire(t, u, tall, outline=0.0):
    """The color of the flames at t from their root, or None outside them. Every unit of u is a tongue of fire that sways."""
    u += 0.22 * math.sin(t * 6 + 0.6)
    i = math.floor(u)
    reach = tall[i % len(tall)] * (1 - abs(2 * (u - i) - 1)) ** 0.8 + 0.03
    for part, color in FLAMES:
        if t < reach * part:
            return linear(color)
    return linear(0x1D1416) if t < reach + outline else None


BOLT = [(0.2, 0.86), (-0.42, -0.12), (-0.04, -0.12), (-0.22, -0.86), (0.44, 0.2), (0.06, 0.2), (0.42, 0.86)]


# ---------- The kart ----------
def kart():
    hull = fuse([
        loft([((0, 0.68, -1.82), 0.76, 0.24, 5), ((0, 0.69, -1.6), 0.96, 0.32, 5.5), ((0, 0.7, -0.9), 1.03, 0.34, 6), ((0, 0.7, 0.6), 1.03, 0.34, 6), ((0, 0.7, 1.2), 0.92, 0.34, 5.5), ((0, 0.7, 1.75), 0.84, 0.31, 5), ((0, 0.7, 1.9), 0.66, 0.24, 4.5)]),
        block((0, 0.99, 1.18), (1.62, 0.46, 1.3), r=0.12),
        block((0, 1.3, -1.12), (1.76, 1.2, 0.4), r=0.14),
        *[block((s * 0.9, 0.98, -0.16), (0.32, 0.64, 2.0), r=0.09) for s in (-1, 1)],
    ], hull_paint, 0.018, 4, 'hull')
    carve(hull, [block((0, 1.6, -0.12), (1.5, 1.5, 1.66), r=0.1)])
    on = Skin(hull)
    for s in (-1, 1):
        block((s * 0.91, 1.315, -0.16), (0.38, 0.12, 1.78), red, r=0.05)
        # Flames run along the doors, from the front to the back.
        bm, spots, step, begin, low, high = bmesh.new(), {}, 0.0075, 0.76, 0.5, 1.24
        nz, ny = int(1.5 / step), int((high - low) / step)
        colors = {}
        for i in range(nz + 1):
            for j in range(ny + 1):
                t, y = i * step, low + j * step
                c = fire(t, (y - low) / (high - low) * 4, (1.15, 0.8, 1.3, 0.72))
                p = c and on.hit((s * 2, y, begin - t), (-s, 0, 0), 0.004)
                if p:
                    spots[i, j] = v = bm.verts.new(p)
                    colors[v] = c
        for i, j in spots:
            corners = [spots.get(k) for k in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))]
            if all(corners):
                bm.faces.new(corners)
        tones = [(*c, 1) for v, c in colors.items()]
        o = from_bmesh(bm, flames, 'door flames')
        o.data.color_attributes.new('paint', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', [k for c in tones for k in c])
        if sum(p.normal.x for p in o.data.polygons) * s < 0:
            o.data.flip_normals()
        # Square headlights in a thick frame.
        frame = block((s * 0.52, 1.0, 1.8), (0.48, 0.46, 0.26), r=0.09)
        carve(frame, [block((s * 0.52, 1.0, 1.98), (0.33, 0.31, 0.3), r=0.05)])
        fuse([frame], night, 0.012, 3, 'frame')
        block((s * 0.52, 1.0, 1.84), (0.36, 0.34, 0.16), lamp, r=0.06)
        # Chrome exhausts.
        turn([(-1.6, 0), (-1.6, 0.165), (-2.3, 0.17), (-2.32, 0.2), (-2.44, 0.2), (-2.47, 0.18), (-2.47, 0.14), (-2.2, 0.13)], chrome, (s * 0.55, 0.64, 0), 'z', 48)
        turn([(-2.22, 0), (-2.22, 0.15)], black, (s * 0.55, 0.64, 0), 'z', 40)
    # A star with a lightning bolt on the hood.
    top = Matrix.Translation(on.hit((0, 3, 1.22), (0, -1, 0)))
    star = [((0.5 if k % 2 == 0 else 0.26) * math.sin(math.pi * k / 5), (0.5 if k % 2 == 0 else 0.26) * math.cos(math.pi * k / 5)) for k in range(10)]
    small = [(x * 0.44, y * 0.44) for x, y in BOLT]
    flat(grown(star, 0.035), -0.03, 0.01, white, top, UP, 0.006)
    flat(star, -0.03, 0.018, red, top, UP, 0.006)
    flat(grown(small, 0.024), -0.03, 0.028, black, top, UP, 0.006)
    flat(small, -0.03, 0.038, bolt, top, UP, 0.006)
    fuse([block((0, 0.56, 1.95), (2.5, 0.44, 0.44), r=0.18, shape=lambda x, y, z: (x, y, z - 0.3 * x * x))], grille, 0.015, 4, 'bumper')
    fuse([block((0, 1.36, -0.78), (1.1, 0.96, 0.22), r=0.1), block((0, 0.96, -0.4), (1.16, 0.22, 0.9), r=0.1)], seat, 0.025, 3, 'seat')
    block((0, 1.15, 0.74), (1.44, 0.28, 0.24), dark, r=0.1)
    # Studs on the spoiler.
    block((0, 2.0, -1.72), (2.6, 0.16, 0.7), night, r=0.07, rot=(-0.1, 0, 0), shape=lambda x, y, z: (x, y * (1 if z > 0 else 0.7), z))
    for s in (-1, 1):
        block((s * 0.84, 1.46, -1.5), (0.16, 1.04, 0.34), night, r=0.06, rot=(0.12, 0, 0))
    for i in range(-4, 5):
        turn([(0, 0), (0, 0.092), (0.03, 0.09), (0.05, 0.07), (0.2, 0.022), (0.225, 0.012), (0.23, 0)], chrome, (i * 0.28, 2.06, -1.74), 'y', 28)


def amplifier():
    """The most visible part during the race: two loudspeakers behind the seat."""
    y, back = 1.3, -1.87
    block((0, y, -1.6), (1.5, 1.04, 0.54), tolex, r=0.05)
    for s in (-1, 1):
        for up in (-1, 1):  # Metal corners, as on real ones.
            ball((s * 0.72, y + up * 0.49, back + 0.035), (0.085, 0.085, 0.06), chrome, detail=24)
    for up in (-1, 1):
        block((0, y + up * 0.5, back + 0.02), (1.4, 0.05, 0.07), chrome, r=0.02)
    for s in (-1, 1):
        at = (s * 0.35, y - 0.1, back)
        turn([(0.03, 0.3), (-0.02, 0.325), (-0.05, 0.325), (-0.075, 0.305), (-0.075, 0.28), (-0.05, 0.262), (0.02, 0.26)], chrome, at, 'z', 64)
        turn([(0.01, 0.268), (-0.045, 0.262), (-0.055, 0.235), (-0.04, 0.21), (-0.002, 0.2)], groove, at, 'z', 64)
        turn([(-0.012, 0.21), (0.0, 0.2), (-0.002, 0.0)], vinyl, at, 'z', 64)
        ball((at[0], at[1], back - 0.005), (0.1, 0.1, 0.065), red, detail=32)
    block((0, y + 0.35, back), (1.32, 0.18, 0.07), gold, r=0.025)
    for i in range(-3, 4):
        x = -i * 0.17
        turn([(0.02, 0.058), (-0.075, 0.05), (-0.085, 0.04), (-0.085, 0)], red if i == 3 else black, (x, y + 0.35, back - 0.02), 'z', 24)
        if i != 3:
            block((x + 0.012 * i, y + 0.37, back - 0.105), (0.014, 0.05, 0.012), white, r=0.004, rot=(0, 0, 0.3 * i))


def wheels():
    """A vinyl record, with a white wall around it."""
    for x, z, r in ((1.25, 1.15, 0.5), (1.3, -1.15, 0.6)):
        for s in (-1, 1):
            at, w = (s * x, r, z), 0.24
            turn([(-w * 0.8, r * 0.6), (-w, r * 0.74), (-w, r * 0.88), (-w * 0.8, r * 0.95), (-w * 0.3, r * 0.965), (w * 0.3, r * 0.965), (w * 0.8, r * 0.95), (w, r * 0.88), (w, r * 0.74), (w * 0.8, r * 0.6)], rubber, at, around=72)
            for k in range(9):
                o = block((0, r * 0.955, 0), (w * 1.9, r * 0.14, r * 0.26), tread, r=0.03, steps=3)
                o.data.transform(Matrix.Translation(at) @ Matrix.Rotation(2 * math.pi * k / 9, 4, 'X'))
            out = lambda d: s * d * w
            ring = lambda big, small, d, material: turn([(out(0.6), r * big), (out(d - 0.03), r * big), (out(d), r * (big - 0.02)), (out(d), r * (small + 0.02)), (out(d - 0.03), r * small), (out(0.6), r * small)], material, at, 'x', 72)
            ring(0.84, 0.72, 1.1, white)
            turn([(out(0.6), r * 0.74), (out(1.0), r * 0.74), (out(1.0), 0)], vinyl, at, around=72)
            ring(0.62, 0.585, 1.03, groove)
            ring(0.48, 0.45, 1.03, groove)
            turn([(out(0.6), r * 0.35), (out(1.05), r * 0.35), (out(1.08), r * 0.33), (out(1.08), 0)], red, at)
            ball((at[0] + out(1.08), at[1] + r * 0.21, at[2]), (0.02, r * 0.07, r * 0.07), bolt, detail=20)
            turn([(out(0.6), r * 0.09), (out(1.14), r * 0.09), (out(1.18), r * 0.06), (out(1.18), 0)], chrome, at, around=32)
        tube([(-x + 0.1, r, z), (x - 0.1, r, z)], 0.07, dark)


# ---------- Chester ----------
# The face at each height, measured on photographs: half its width, how far it comes forward, how far it goes back and
# how square its front is. The forehead is tall and slopes back, and the jaw stays wide down to a strong chin.
OUTLINE = [(0.59, 0.0, 0.0, 0.0), (0.579, 0.21, 0.2, 0.2), (0.522, 0.404, 0.36, 0.38), (0.417, 0.52, 0.47, 0.5), (0.275, 0.572, 0.535, 0.57), (0.14, 0.578, 0.57, 0.6), (-0.05, 0.572, 0.56, 0.58), (-0.25, 0.557, 0.555, 0.51), (-0.43, 0.54, 0.56, 0.42), (-0.55, 0.51, 0.56, 0.34), (-0.64, 0.452, 0.56, 0.26), (-0.721, 0.355, 0.565, 0.19), (-0.78, 0.245, 0.52, 0.12), (-0.811, 0.125, 0.36, 0.05), (-0.82, 0.0, 0.0, 0.0)]
# Soft hills and valleys of each half of the face: x, y, how wide, how tall and how deep. Deeper ones, or folds in the
# skin, make a toy look like a wax figure.
RELIEF = [
    (0.27, 0.0, 0.16, 0.1, -0.03),  # The eyes,
    (0.4, -0.14, 0.14, 0.1, 0.022),  # the cheekbones,
    (0.0, -0.45, 0.2, 0.12, 0.016),  # the mouth
    (0.0, -0.715, 0.15, 0.07, 0.026),  # and a strong chin.
]


def skull():
    bm, lap, rows = bmesh.new(), 150, []
    for y, wide, front, back in smooth_line(OUTLINE, 7)[1:-1]:
        row = []
        square = 2.6 - 0.75 * smoothstep(-0.2, -0.7, y)
        for j in range(lap):
            a = 2 * math.pi * j / lap
            x, depth = max(0.002, wide) * math.sin(a), math.cos(a)
            z = front * max(0, 1 - abs(math.sin(a)) ** square) ** 0.5 if depth > 0 else back * depth
            if depth > 0:
                z += sum(deep * math.exp(-((abs(x) - cx) / sx) ** 2 - ((y - cy) / sy) ** 2) for cx, cy, sx, sy, deep in RELIEF)
            row.append(bm.verts.new(g(x, y, z)))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for j in range(lap):
            bm.faces.new((a[j], b[j], b[(j + 1) % lap], a[(j + 1) % lap]))
    bm.faces.new(rows[0])
    bm.faces.new(rows[-1][::-1])
    return from_bmesh(bm, None, 'skull')


def ear(s):
    """A large ear that stands away from the head, with a rim, a hollow and a black plug in the lobe."""
    place = Matrix.Translation(g(s * 0.635, -0.2, 0.0)) @ Matrix.Rotation(s * 0.7, 4, 'Y') @ Matrix.Rotation(-s * 0.14, 4, 'Z') @ Matrix.Scale(1.13, 4)
    at = lambda o: (o.data.transform(place), o)[1]
    rim = [(-0.05, 0.06), (-0.02, 0.17), (0.05, 0.215), (0.11, 0.17), (0.125, 0.07), (0.1, -0.05), (0.06, -0.14), (0.01, -0.21), (-0.05, -0.2)]
    shell = [at(ball((s * 0.03, 0.03, -0.015), (0.105, 0.19, 0.035))), at(ball((s * 0.0, -0.17, 0.0), (0.066, 0.07, 0.034))), at(tube([(s * x, y, 0.012) for x, y in rim], 0.024, None, lambda t: 1.1 - 0.35 * t, around=12))]
    shell.append(at(tube([(s * 0.07, 0.12, 0.0), (s * 0.075, 0.03, 0.01), (s * 0.03, -0.07, 0.008)], 0.02, None, around=10)))
    shell.append(at(ball((-s * 0.035, -0.02, 0.012), (0.025, 0.035, 0.02))))
    flesh = fuse(shell, None, 0.009, 3, 'ear')
    carve(flesh, [at(ball((s * 0.022, -0.02, 0.035), (0.04, 0.075, 0.036)))])
    o = fuse([flesh], skin, 0.009, 2, 'ear')
    tone, blush, back = linear(SKIN), linear(BLUSH), place.inverted()

    def color(p, n):
        q = back @ p
        return mix(tone, blush, 0.25 + 0.65 * math.exp(-(((q.x - s * 0.022) / 0.05) ** 2 + ((q.y + 0.02) / 0.09) ** 2)) * (q.z > -0.02))
    paint(o, color)
    at(turn([(-0.04, 0), (-0.04, 0.046), (0.03, 0.05), (0.046, 0.044), (0.044, 0.034), (0.034, 0.0)], black, (s * 0.0, -0.175, 0), 'z', 36))


def head():
    # A simple nose with a narrow bridge and a wide round tip.
    clay = [skull(), tube([g(0, 0.07, 0.535), g(0, -0.06, 0.575), g(0, -0.17, 0.625), g(0, -0.235, 0.645)], 0.056, None, lambda t: 0.75 + 0.4 * t, around=20, steps=5), ball(g(0, -0.245, 0.645), (0.094, 0.07, 0.074))]
    clay += [ball(g(s * 0.075, -0.258, 0.6), (0.058, 0.048, 0.06)) for s in (-1, 1)]
    face = fuse(clay, skin, 0.009, 16, 'face')
    face['fine'] = 5
    smooth = Skin(face)
    tone, blush, shaved, stubble, beard = linear(SKIN), linear(BLUSH), linear(SHAVED), linear(0x6F5140), linear(0xB08A74)

    def color(p, n):
        q = p - TOP
        x, c = abs(q.x), tone
        near = lambda cx, cy, sx, sy: math.exp(-((x - cx) / sx) ** 2 - ((q.y - cy) / sy) ** 2)
        if q.z > 0:
            c = mix(c, blush, 0.4 * near(0.0, -0.25, 0.12, 0.06) + 0.4 * near(0.4, -0.27, 0.12, 0.1))
            # The shadow of a beard, over the lip and on the chin.
            c = mix(c, beard, 0.8 * max(near(0.09, -0.375, 0.1, 0.03), near(0.0, -0.74, 0.3, 0.09), 0.8 * near(0.42, -0.6, 0.14, 0.12)))
        # The sides are shaved, from the temples to the nape.
        line = 0.13 + 0.2 * max(0, min(1, q.y / 0.48))
        floor = -0.02 - 0.42 * smoothstep(-0.1, -0.26, q.z) - 0.2 * smoothstep(0.03, 0.07, q.z) * smoothstep(0.13, 0.09, q.z)
        return mix(c, mix(shaved, stubble, 0.7 * smoothstep(-0.4, 0.5, noise.noise(p * 75))), min(smoothstep(-0.012, 0.012, line - q.z), smoothstep(-0.015, 0.015, q.y - floor)))
    paint(face, color)

    # A closed mouth with half a smile, over a soft lower lip.
    spot = lambda x, y, out=0.0: smooth.front(x, TOP.y + y, out)
    ends = lambda t: 0.45 + 0.55 * math.sin(math.pi * t) ** 0.6
    tube([spot(x, y, -0.012) for x, y in ((-0.12, -0.478), (-0.06, -0.494), (0.005, -0.498), (0.075, -0.49), (0.135, -0.466))], 0.03, lips, ends, around=16, steps=5)
    tube([spot(x, y, -0.012) for x, y in ((-0.13, -0.447), (-0.045, -0.438), (0.005, -0.446), (0.055, -0.434), (0.145, -0.425))], 0.022, lips, ends, around=14, steps=5)
    tube([spot(x, y, 0.006) for x, y in ((-0.175, -0.45), (-0.09, -0.464), (0.0, -0.468), (0.1, -0.458), (0.195, -0.42))], 0.0105, wine, ends, around=12, steps=5)
    ball(spot(0, -0.572, 0.006), 0.017, chrome, detail=20)
    for s in (-1, 1):
        ear(s)
        # Dark eyes, half under the lid.
        spot = lambda x, y, out=0.0: smooth.front(s * x, TOP.y + y, out)
        eye, yaw = spot(0.258, -0.005), s * 0.28
        ball(eye - Vector((0, 0, 0.026)), (0.128, 0.084, 0.056), white, rot=(0, yaw, 0), detail=44)
        look = eye + Vector((-s * 0.004, 0.004, 0.014))
        ball(look, (0.074, 0.076, 0.024), brown, rot=(0, yaw, 0))
        ball(look + Vector((s * 0.002, 0, 0.01)), (0.045, 0.048, 0.022), black, rot=(0, yaw, 0))
        ball(look + Vector((0.026, 0.026, 0.026)), (0.019, 0.02, 0.012), white, detail=16)
        ball(look + Vector((-0.02, -0.03, 0.025)), (0.009, 0.01, 0.007), white, detail=12)
        upper = [(0.13, 0.002), (0.18, 0.052), (0.258, 0.072), (0.34, 0.052), (0.39, 0.0)]
        lid = tube([spot(x, y + 0.012, 0.012) for x, y in upper], 0.028, skin, lambda t: 0.4 + 0.6 * math.sin(math.pi * t), around=14, steps=5)
        paint(lid, lambda p, n: mix(tone, blush, 0.3))
        tube([spot(x, y - 0.008, 0.032) for x, y in upper], 0.011, black, lambda t: 0.5 + 0.6 * math.sin(math.pi * t), around=10, steps=5)
        # The brow rises from the nose and drops at the end.
        tube([spot(x, y, -0.004) for x, y in ((0.1, 0.148), (0.17, 0.167), (0.27, 0.182), (0.36, 0.168), (0.44, 0.122))], 0.034, brow, lambda t: (0.8 + 0.35 * math.sin(math.pi * min(1, t * 1.3))) * (1 - 0.5 * t ** 3), around=14, steps=5)
        # The narrow black glasses of his blond years.
        front = lambda x, y: Vector((s * x, TOP.y + y, TOP.z + 0.665 - 0.5 * x * x))
        rim = [(0.09, 0.082), (0.17, 0.094), (0.27, 0.098), (0.39, 0.096), (0.462, 0.084), (0.462, 0.0), (0.445, -0.085), (0.37, -0.11), (0.25, -0.112), (0.135, -0.1), (0.094, -0.035)]
        tube([front(x, y) for x, y in rim], 0.016, black, closed=True, around=12, steps=4)['fine'] = 2
        tube([front(x, y) for x, y in rim[:5]], 0.025, black, around=12, steps=4)
        tube([front(0.095, 0.035), front(0.05, 0.048), front(0, 0.05)], 0.019, black, around=12)
        tube([front(0.455, 0.07), g(s * 0.54, 0.055, 0.5), g(s * 0.595, 0.045, 0.3), g(s * 0.625, 0.02, 0.02)], 0.02, black, around=12)


def mohawk():
    """Thick spikes that fan from the forehead to the nape, with dark roots and almost white tips."""
    center, spikes, count = Vector(g(0, 0.02, -0.08)), [], 10

    def spike(a, side_, long, thick, offset, lean):
        way = Vector((side_, math.cos(a), math.sin(a))).normalized()
        back = Vector((0, -math.sin(a), math.cos(a))) * lean
        spikes.append(tube([center + way * offset, center + way * (offset + long * 0.4) + back * long * 0.02, center + way * (offset + long * 0.75) + back * long * 0.08, center + way * (offset + long) + back * long * 0.2], thick, None, lambda t: (1 - t ** 1.35) * 0.94 + 0.06, around=16, steps=5))
    for i in range(count):
        t = i / (count - 1)
        a = 0.86 - t * 2.76
        high = (0.54 if i else 0.42) + 0.2 * math.sin(math.pi * min(1, t * 1.25 + 0.12))
        spike(a, 0, high, 0.15 if i else 0.11, 0.48, -1)
        for s in (-1, 1):
            spike(a - 0.14, s * 0.19, high * 0.82, 0.125, 0.48, -1)
            spike(a - 0.04, s * 0.26, high * 0.42, 0.12, 0.47, -1)
    o = fuse(spikes, hair, 0.014, 2, 'mohawk')
    root_, middle, tip = linear(ROOT), linear(HAIR), linear(TIP)

    def color(p, n):
        far = (p - center).length + 0.05 * noise.noise(p * 7)
        # Fine strands from the root to the tip.
        way = (p - center).normalized()
        strand = 0.5 + 0.5 * math.sin(math.atan2(way.z, way.y) * 90 + way.x * 60)
        return mix(mix(mix(root_, middle, smoothstep(0.55, 0.85, far)), tip, smoothstep(0.9, 1.25, far)), root_, 0.18 * strand)
    paint(o, color)


TALL = (0.42, 0.3, 0.45, 0.33, 0.4, 0.28)


def tattooed(o, begin, end):
    """Flames climb the arm from the wrist to the elbow, and a little of the hand. begin is the elbow and end is the wrist."""
    begin, end = Vector(begin), Vector(end)
    axis = (end - begin).normalized()
    a = axis.orthogonal().normalized()
    b, tone = axis.cross(a), linear(SKIN)

    def color(p, n):
        q = p - begin
        t = (end - p).dot(axis)
        return fire(t if t > 0 else -2.2 * t, 6 * (math.atan2(q.dot(b), q.dot(a)) / (2 * math.pi) + 0.5), TALL, 0.022) or tone
    paint(o, color)


def body():
    trunk = [ball((0, 1.42, -0.35), (0.5, 0.66, 0.4), detail=48), ball((0, 1.7, -0.34), (0.5, 0.24, 0.32)), ball((0, 1.02, -0.3), (0.5, 0.24, 0.42))]
    sleeve = lambda s: [ball((s * 0.52, 1.72, -0.31), (0.21, 0.21, 0.21)), tube([(s * 0.52, 1.72, -0.31), (s * 0.66, 1.52, -0.14), (s * 0.71, 1.41, 0.08)], 0.185, None, lambda t: 1.05 - 0.05 * t, around=24)]
    trunk += sleeve(1)  # The right shoulder belongs to the arm, which gives way to the raised one.
    for s in (-1, 1):
        trunk.append(tube([(s * 0.27, 1.02, 0), (s * 0.35, 1.12, 0.35), (s * 0.35, 0.95, 0.62)], 0.18, around=18))
    shirt = fuse(trunk, cloth, 0.02, 8, 'shirt')
    belongs(fuse(sleeve(-1), cloth, 0.02, 6, 'right sleeve'), 'arm')
    neck = tube([(0, 1.7, -0.36), (0, 1.95, -0.35), (0, 2.12, -0.33)], 0.2, skin, around=28)
    paint(neck, lambda p, n: mix(linear(SKIN), linear(BLUSH), 0.4))
    tube([Vector((0.225 * math.cos(a), 1.885 + 0.05 * -math.sin(a), -0.35 + 0.225 * math.sin(a))) for a in (2 * math.pi * k / 20 for k in range(20))], 0.04, cloth, closed=True, around=12, steps=2)
    # The bolt on the shirt.
    on = Skin(shirt)
    spot = on.front(0, 1.5)
    flat([(x * 0.32, y * 0.32) for x, y in BOLT], -0.05, 0.03, red, Matrix.Translation(spot) @ Matrix.Rotation(-0.14, 4, 'X'), r=0.012)
    steering_wheel(dark, metal, red)
    for s in (-1, 1):
        elbow, wrist = (s * 0.71, 1.41, 0.06), tuple(spot_ for spot_ in (s * 0.46, 1.46, 0.44))
        belongs(tattoo_part(lambda: fuse([tube([elbow, (s * 0.64, 1.4, 0.24), wrist], 0.145, None, lambda t: 1.05 - 0.12 * t, around=22)], skin, 0.007, 4, 'forearm'), elbow, wrist), side(s))
        tattoo_part(lambda: hand(s, skin, (-0.9, -0.3, 0.3, 0.9), 0.052, 0.125), elbow, wrist)


def tattoo_part(make, begin, end):
    """Tattoos what make() models."""
    before = set(bpy.data.objects)
    make()
    o = next(o for o in bpy.data.objects if o not in before)
    tattooed(o, begin, end)
    return o


def raised_arm():
    # It hangs from the shoulder. The game brings it to the kart and swings it.
    at = lambda x, y, z: (AWAY + x, y, z)
    fuse([ball(at(0, 0, 0), 0.205), tube([at(0, 0, 0), at(-0.02, -0.2, 0.01), at(-0.02, -0.4, 0.02)], 0.18, None, lambda t: 1.05 - 0.05 * t, around=22)], cloth, 0.02, 6, 'raised sleeve')
    # The horns of rock: the index and the little finger up.
    clay = [tube([at(-0.02, -0.34, 0.02), at(0, -0.56, 0.04), at(0, -0.78, 0.06)], 0.142, None, lambda t: 1.05 - 0.15 * t, around=20), ball(at(0, -0.86, 0.06), (0.165, 0.16, 0.125))]
    for x in (-0.125, 0.125):
        clay.append(tube([at(x * 0.9, -0.92, 0.06), at(x * 1.1, -1.08, 0.06), at(x * 1.35, -1.24, 0.06)], 0.056, None, lambda t: 1.08 - 0.22 * t, around=14))
    for x in (-0.042, 0.042):  # The middle ones close over the palm.
        clay.append(tube([at(x, -0.93, 0.06), at(x, -1.02, 0.12), at(x, -0.96, 0.2), at(x, -0.87, 0.19)], 0.052, None, around=14))
    clay.append(tube([at(-0.14, -0.8, 0.12), at(-0.07, -0.87, 0.22), at(0.05, -0.89, 0.24)], 0.052, None, lambda t: 1.1 - 0.2 * t, around=14))
    tattooed(fuse(clay, skin, 0.012, 4, 'raised hand'), at(0, -0.36, 0.02), at(0, -0.76, 0.06))


def socket():
    flag_socket(dark)


if __name__ == '__main__':
    run('chester', materials, [(kart, 'kart'), (amplifier, 'kart'), (wheels, 'wheels'), (head, 'head'), (mohawk, 'head'), (body, 'body'), (raised_arm, 'raised'), (socket, 'kart')])
