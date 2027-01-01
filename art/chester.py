"""Chester: a rocker with a bleached mohawk, in a kart with an amplifier and a bumper of microphone mesh. Run with Blender: blender -b -P art/chester.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from hero import *
import numpy as np

SKIN, BLUSH, SHAVED = 0xF6BC93, 0xE98762, 0x452D28
ROOT, HAIR, TIP, BROW = 0xCE8538, 0xFFD678, 0xFFF5C4, 0x583425
GRAPHITE, NIGHT, RED, CHROME = 0x4A4E60, 0x23242E, 0xD8262C, 0xD5DAE6
FLAMES = [(0.46, 0xFFD23C), (0.74, 0xFF7A1C), (1, 0xD9281C)]
# His head is a little higher than the others.
TOP = Vector((0, 2.66, -0.3))
g = lambda x, y, z: (x, TOP.y + y, TOP.z + z)


def materials():
    global skin, cloth, hair, brow, hull_paint, flames, night, red, chrome, white, black, brown, gold, tolex, grille, lamp, vinyl, groove, rubber, tread, dark, seat, metal, bolt
    skin = finish('skin', SKIN, 0.45, subsurface=0.25, painted=True)
    cloth = finish('cloth', 0x1B1B22, 0.8, fuzz=0.3, bump=('noise', 0.02, 0.004))
    hair = finish('hair', HAIR, 0.4, painted=True)
    brow = finish('brow', BROW, 0.5)
    hull_paint = finish('hull', GRAPHITE, 0.22, coat=0.8, bump=('noise', 0.2, 0.001))
    flames = finish('flames', RED, 0.25, coat=0.7, painted=True)
    night = finish('night', NIGHT, 0.4, coat=0.3)
    red = finish('red', RED, 0.2, coat=0.9)
    chrome = finish('chrome', CHROME, 0.15, metal=0.9)
    white = finish('white', 0xFFFFFF, 0.15, coat=1)
    black = finish('black', 0x15151B, 0.12, coat=1)
    brown = finish('brown', 0x613316, 0.38, coat=1)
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
def shell(rows, material, name):
    """A closed skin over rings of points."""
    bm, last = bmesh.new(), None
    for points in rows:
        row = [bm.verts.new(p) for p in points]
        if last is None:
            bm.faces.new(row[::-1])
        else:
            for j in range(len(row)):
                bm.faces.new((last[j - 1], last[j], row[j], row[j - 1]))
        last = row
    bm.faces.new(last)
    return from_bmesh(bm, material, name)


# Height relative to the eyes, half width, forward depth, rear depth.
SECTIONS = [
    (0.746, 0.009, 0.012, 0.012),
    (0.734, 0.14, 0.143, 0.153),
    (0.695, 0.274, 0.267, 0.297),
    (0.637, 0.382, 0.361, 0.411),
    (0.543, 0.48, 0.455, 0.51),
    (0.437, 0.55, 0.524, 0.57),
    (0.288, 0.578, 0.563, 0.609),
    (0.146, 0.577, 0.576, 0.616),
    (-0.021, 0.572, 0.569, 0.59),
    (-0.155, 0.561, 0.568, 0.557),
    (-0.25, 0.557, 0.555, 0.51),
    (-0.43, 0.54, 0.56, 0.42),
    (-0.55, 0.51, 0.56, 0.34),
    (-0.64, 0.452, 0.56, 0.26),
    (-0.721, 0.355, 0.565, 0.19),
    (-0.78, 0.245, 0.52, 0.12),
    (-0.811, 0.125, 0.36, 0.05),
    (-0.820, 0.007, 0.027, 0.005),
]

# Sections across the bridge, tip, nostrils and wings.
NOSE = [
    (0.14, 0.008, 0.006, 0.003, 0, 0, 0),
    (0.078, 0.022, 0.014, 0.006, 0, 0, 0),
    (0.023, 0.043, 0.031, 0.01, 0.001, 0, 0),
    (-0.064, 0.073, 0.053, 0.017, 0.004, 0.001, 0),
    (-0.153, 0.117, 0.091, 0.041, 0.013, 0.004, 0),
    (-0.213, 0.148, 0.128, 0.074, 0.05, 0.017, 0),
    (-0.255, 0.171, 0.152, 0.105, 0.099, 0.06, 0.004),
    (-0.28, 0.180, 0.161, 0.115, 0.114, 0.079, 0.005),
    (-0.302, 0.181, 0.161, 0.085, 0.093, 0.066, 0.004),
    (-0.318, 0.175, 0.146, 0.042, 0.038, 0.016, 0),
    (-0.334, 0.16, 0.116, 0.021, 0.008, 0.002, 0),
    (-0.347, 0.127, 0.082, 0.009, 0.002, 0.001, 0),
    (-0.356, 0.079, 0.04, 0.007, 0, 0, 0),
    (-0.374, 0.016, 0.009, 0.003, 0, 0, 0),
    (-0.4, 0, 0, 0, 0, 0, 0),
]


def curve(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def relief(x, y):
    u = np.abs(x)

    def mound(cx, cy, rx, ry):
        return np.exp(-(((u - cx) / rx) ** 2 + ((y - cy) / ry) ** 2))

    # Raised brows and cheeks frame two recessed sockets.
    z = 0.023 * mound(0.239, 0.122, 0.176, 0.071) - 0.045 * mound(0.255, 0.002, 0.156, 0.078)
    z += 0.042 * mound(0.348, -0.182, 0.152, 0.124) + 0.019 * mound(0.218, -0.144, 0.137, 0.071)
    z -= 0.016 * mound(0.427, -0.352, 0.114, 0.129)
    z += 0.030 * mound(0, -0.707, 0.159, 0.076)
    z += 0.013 * mound(0, -0.395, 0.089, 0.057) + 0.006 * mound(0.031, -0.406, 0.023, 0.047)
    z += 0.032 * mound(0.25, -0.068 + 0.019 * ((u - 0.25) / 0.124) ** 2, 0.117, 0.044)
    z += 0.026 * mound(0.333, -0.307, 0.139, 0.121)
    z += lip_relief(u, y)
    points = np.array(smooth_line(NOSE, 10))[::-1]
    depth = [np.interp(y, points[:, 0], p) for p in points.T[1:]]
    offsets = [0, 0.043, 0.077, 0.105, 0.131, 0.158]
    wing = depth[-1]
    for i in range(len(offsets) - 2, -1, -1):
        b, c = depth[i], depth[i + 1]
        start = (c - depth[i - 1]) * 0.5 if i else 0
        end = (depth[i + 2] - b) * 0.5 if i + 2 < len(depth) else 0
        t = np.clip((u - offsets[i]) / (offsets[i + 1] - offsets[i]), 0, 1)
        wing = np.where(u < offsets[i + 1], b + (c - b) * t * t * (3 - 2 * t) + t * (1 - t) * (start * (1 - t) - end * t), wing)
    return z + wing * curve(0.185, 0.124, u) * curve(0.247, 0.088, y) - 0.023 * mound(0.085, -0.312, 0.023, 0.012)


def skull():
    section = np.array(smooth_line(SECTIONS, 17))
    y, w, front, back = (a[:, None] for a in section.T)
    # Denser horizontal sections around the lips retain the crease after smoothing.
    close = np.linspace(-0.405, -0.575, 64)[:, None]

    def sample(column):
        return np.interp(close, y[::-1, 0], column[::-1, 0])

    region = y[:, 0] > -0.405
    below = y[:, 0] < -0.575
    y, w, front, back = [np.vstack((col[region], sample(col), col[below])) for col in (y, w, front, back)]
    a = np.linspace(-math.pi, math.pi, 352, endpoint=False)[None, :]
    x = w * np.sin(a) * (1 - 0.115 * curve(-0.071, -0.475, y) - 0.17 * curve(-0.5, -0.81, y))
    c = np.cos(a)
    # Let the lower jaw sweep forward from below the ears to a broad chin.
    power = 2 + 0.6 * curve(0.69, 0.31, y) - 0.75 * curve(-0.2, -0.7, y)
    front_shape = np.sqrt(np.maximum(0, 1 - np.abs(np.sin(a)) ** power))
    z = np.where(c >= 0, front * front_shape, back * c)
    z += curve(0.16, 0.72, c) * curve(-0.83, -0.74, y) * relief(x, y)
    # The chin ends in front of the neck. Raise the underside toward the ear.
    z += 0.345 * curve(-0.674, -0.821, y) * (1 - z / 0.558)
    lifted = y + 0.172 * np.maximum(0.43 - z, 0) * curve(-0.376, -0.795, y)

    def outline(height):
        width = np.interp(height, section[::-1, 0], section[::-1, 1])
        return width * (1 - 0.115 * curve(-0.071, -0.475, height) - 0.17 * curve(-0.5, -0.81, height))

    x += np.sin(a) * (0.83 * (outline(lifted) - outline(y))) * curve(-0.819, -0.715, y)
    rows = [zip(xx, TOP.y + yy, TOP.z + zz) for xx, yy, zz in zip(x, lifted, z)]
    face = shell(rows, skin, 'face')
    modify(face, 'SMOOTH', factor=0.63, iterations=5)
    return face


def skin_tones(face):
    tone, rose = linear(SKIN), linear(BLUSH)
    shadow, beard, stubble = linear(0x8C4330), linear(0xA37E6B), linear(SHAVED)

    def color(p, n):
        q = p - TOP
        x, y, z = abs(q.x), q.y, q.z
        c = tone

        def near(cx, cy, w, h):
            return math.exp(-(((x - cx) / w) ** 2 + ((y - cy) / h) ** 2))

        if z > 0 and y < 0.4:
            c = mix(c, rose, 0.31 * near(0.366, -0.22, 0.123, 0.105) + 0.40 * near(0.012, -0.254, 0.125, 0.085))
            c = mix(
                c,
                shadow,
                0.28 * near(0.261, 0.03, 0.178, 0.094)
                + 0.85 * near(0.085, -0.311, 0.033, 0.012)
                + 0.26 * near(0.012, -0.353, 0.088, 0.024)
                + 0.24 * near(0.26, -0.098, 0.123, 0.018),
            )
            amount = (
                0.10 * near(0.06, -0.415, 0.149, 0.046)
                + 0.105 * near(0.051, -0.716, 0.26, 0.108)
                + 0.11 * near(0.383, -0.561, 0.174, 0.123)
            )
            c = mix(c, beard, amount * (0.84 + 0.29 * noise.noise(p * 89)))
            c = mouth_tint(c, x, y)
            c = mix(tone, c, smoothstep(0, 0.23, z))
        # Taper the short hair at the temples and around each ear.
        a = math.atan2(x, z)
        top = 0.593 + 0.023 * math.exp(-(((a - 0.48) / 0.29) ** 2)) - 0.166 * smoothstep(0.52, 1.04, a)
        side = 0.017 + 0.379 * smoothstep(1.36, 0.95, a) - 0.108 * math.exp(-(((a - 1.33) / 0.087) ** 2))
        side -= 0.50 * smoothstep(1.74, 2.59, a)
        limit = top + (side - top) * smoothstep(0.79, 1.12, a)
        grain = noise.noise(Vector((q.x * 152, q.y * 71, q.z * 152)))
        amount = smoothstep(-0.015, 0.017, y - limit + 0.005 * grain)
        shade = 0.87 + 0.121 * smoothstep(limit, limit + 0.202, y) + 0.105 * grain
        return mix(c, stubble, amount * shade)

    paint(face, color)
    face['fine'] = 5.35
    face['texture_scale'] = 1.42


def collar():
    steps = [
        (2.247, 0.163, -0.468, -0.142),
        (2.157, 0.208, -0.518, -0.124),
        (2.046, 0.211, -0.54, -0.113),
        (1.954, 0.213, -0.554, -0.124),
        (1.862, 0.22, -0.562, -0.138),
        (1.76, 0.237, -0.571, -0.148),
        (1.68, 0.198, -0.524, -0.179),
    ]
    return shell(
        [
            [(w * math.sin(a), y, (lo + hi + (hi - lo) * math.cos(a)) / 2) for a in angles(48)]
            for y, w, lo, hi in smooth_line(steps, 6)
        ],
        skin,
        'neck',
    )


def angles(n):
    return [2 * math.pi * i / n for i in range(n)]


# Relaxed lip line. Use the frontal study's distance between the pupils as the scale.
MOUTH_WIDTH = 0.188


def lip_join(x):
    t = x / MOUTH_WIDTH
    return -0.501 + 0.005 * (1 - np.exp(-((t / 0.205) ** 2))) - 0.0028 * np.exp(-(((t - 0.70) / 0.26) ** 2))


def lip_relief(x, y):
    t = x / MOUTH_WIDTH
    h = y - lip_join(x)
    bow = np.exp(-(((x - 0.053) / 0.035) ** 2))
    fade = curve(1.04, 0.24, t)
    # A narrow upper border and a padded middle on the lower lip.
    top = 0.019 * np.exp(-(((h - 0.012 - 0.003 * bow) / (0.016 + 0.005 * bow)) ** 2))
    lower = 0.023 * np.exp(-(((h + 0.024) / 0.026) ** 2)) * np.exp(-((x / 0.14) ** 2))
    seam = 0.011 * np.exp(-((h / 0.008) ** 2))
    support = 0.037 * np.exp(-((x / 0.171) ** 2 + ((y + 0.48) / 0.111) ** 2))
    under = 0.009 * np.exp(-((x / 0.112) ** 2 + ((y + 0.568) / 0.031) ** 2))
    # Tuck the ends in without lifting the cheek.
    corners = 0.009 * np.exp(-(((x - 0.185) / 0.026) ** 2 + ((y + 0.496) / 0.023) ** 2))
    return support + fade * (top + lower) - seam * curve(1.06, 0.68, t) - corners - under


def mouth_tint(c, x, y):
    if x > 0.235 or y > -0.398 or y < -0.59:
        return c
    t = x / MOUTH_WIDTH
    h = y - lip_join(x)
    f = smoothstep(1.08, 0.22, t)
    bow = math.exp(-(((x - 0.053) / 0.038) ** 2))
    top = (0.019 + 0.011 * bow) * f
    bottom = 0.048 * f
    c = mix(
        c, linear(0xC36753), 0.81 * smoothstep(top + 0.013, top - 0.008, h) * smoothstep(-0.013, 0.001, h) * smoothstep(1.05, 0.55, t)
    )
    c = mix(
        c,
        linear(0xE88975),
        0.90 * smoothstep(-bottom - 0.013, -bottom + 0.014, h) * smoothstep(0.011, -0.007, h) * smoothstep(1.08, 0.65, t),
    )
    c = mix(c, linear(0xFFB39A), 0.39 * math.exp(-((x / 0.093) ** 2 + ((h + 0.027) / 0.014) ** 2)))
    c = mix(c, linear(0xAD634B), 0.22 * math.exp(-((x / 0.11) ** 2 + ((h + 0.058) / 0.012) ** 2)))
    shade = linear(0x763328)
    c = mix(c, shade, 0.27 * math.exp(-(((x - 0.181) / 0.019) ** 2 + ((h + 0.002) / 0.013) ** 2)))
    return mix(c, shade, 0.92 * math.exp(-((h / 0.0053) ** 2)) * smoothstep(1.045, 0.871, t))


def eyes(surface):
    light = finish('catchlight', 0xFFFFFF, 0.10, coat=0.9, glow=0.2)
    rim = finish('lash', 0x3C231F, 0.53)
    lid_mat = finish('eyelid', 0xE4A17E, 0.52, subsurface=0.16)
    for s in (-1, 1):
        # Keep the upper lid close to the iris. Use a curved dome for the visible eye.
        x0 = 0.25

        def point(dx, dy, z=0):
            x = x0 + dx
            p = surface.front(s * x, TOP.y + dy)
            return p + Vector((0, 0, z + 0.039 * (1 - (dx / 0.143) ** 2 - (dy / 0.081) ** 2)))

        def contour(t, up):
            rise = (0.058 if up else -0.018) * (1 - t * t) ** (0.88 if up else 0.65)
            return rise - 0.015 + 0.002 * t - 0.006 * t * t

        def patch(label, mat, outline, h, detail=1.85):
            # Close each dome inside the socket. Clip the iris at the eyelid.
            rings = []
            for scale, offset in [
                (0.018, 0),
                (0.2, 0),
                (0.4, 0),
                (0.56, 0),
                (0.74, 0),
                (0.89, 0),
                (0.96, 0),
                (0.995, -0.0007),
                (1, -0.002),
                (0.995, -0.006),
                (0.86, -0.035),
                (0.5, -0.060),
                (0.07, -0.064),
            ]:
                row = []
                for px, py in outline:
                    dx = px * scale - 0.006 * (1 - scale)
                    dy = py * scale
                    row.append(point(dx, dy, h + offset))
                rings.append(row)
            o = shell(rings, mat, label)
            o['fine'] = detail
            o['texture_scale'] = 1.72

        white_outline = [(0.14 * math.cos(a), contour(math.cos(a), math.sin(a) > 0)) for a in angles(80)]
        patch('eye', white, white_outline, 0, 2.25)

        def lens(name, material, r, h):
            profile = []
            for a in angles(80):
                dx = -0.004 + r * math.cos(a)
                dy = 0.005 + 1.03 * r * math.sin(a)
                t = dx / 0.14
                dy = min(contour(t, True) - 0.002, max(contour(t, False) + 0.001, dy))
                profile.append((dx, dy))
            patch(name, material, profile, h)

        lens('iris', brown, 0.054, 0.004)
        lens('pupil', black, 0.032, 0.009)
        for dx, dy, r in [(-0.004 - s * 0.018, 0.019, 0.012), (-0.004 + s * 0.021, 0.023, 0.005)]:
            dot = ball(point(dx, dy, 0.011), (r, r, 0.007), light, rot=(0, s * 0.3, 0), detail=24)
            dot.name = 'glint'
            dot['fine'] = 1.65
        ts = np.linspace(-1, 1, 27)

        def taper(t):
            return 0.18 + 0.93 * math.sin(math.pi * t) ** 0.6

        top = tube([point(0.14 * t, contour(t, True), 0.004) for t in ts], 0.010, rim, taper, around=14, steps=2)
        top.name = 'upper rim'
        top['fine'] = 1.95
        for up in (True, False):
            points = [
                point(0.14 * t, contour(t, up), -0.015 if up else -0.017)
                + Vector((0, (0.016 if up else -0.012) * (1 - t * t) ** 0.68, 0))
                for t in ts
            ]
            lid = tube(points, 0.020 if up else 0.019, lid_mat, taper, around=18, steps=2)
            lid.name = 'lid'
            lid['fine'] = 1.45
        path = [(0.076, 0.085), (0.144, 0.109), (0.259, 0.133), (0.342, 0.134), (0.401, 0.124), (0.46, 0.094)]
        arch = tube(
            [surface.front(s * x, TOP.y + y + s * 0.006, 0.007) for x, y in path],
            0.026,
            brow,
            lambda t: (0.07 + 1.01 * math.sin(math.pi * t) ** 0.53) * (1.26 - 0.68 * t),
            around=18,
            steps=7,
        )
        arch.name = 'brow'
        arch['fine'] = 2


def ear(s):
    # Open bowl, thick rolled helix and the lobe holding the plug.
    levels = [
        (0.015, -0.048),
        (0.61, -0.059),
        (0.90, -0.031),
        (1, 0.006),
        (0.963, 0.041),
        (0.844, 0.068),
        (0.719, 0.051),
        (0.60, 0.015),
        (0.41, -0.006),
        (0.26, -0.013),
        (0.02, -0.020),
    ]
    center = Vector(g(s * 0.622, -0.151, 0.014))
    rot = Matrix.Rotation(s * 0.49, 3, 'Y') @ Matrix.Rotation(-s * 0.26, 3, 'Z')

    def at(x, y, z):
        return center + rot @ Vector((s * x, y, z))

    rows = []
    for r, d in smooth_line(levels, 5):
        row = []
        for a in angles(60):
            x = 0.14 * r * math.cos(a) * (1 + 0.21 * math.sin(a))
            y = 0.285 * r * math.sin(a)
            fold = (
                0.049 * math.exp(-(((x + 0.026 - 0.26 * y) / 0.074) ** 2) - ((y - 0.022) / 0.061) ** 2) * smoothstep(0.045, -0.014, d)
                if r < 0.7
                else 0
            )
            row.append(at(x, y, d + 0.011 * math.sin(a) + fold * smoothstep(-0.042, -0.019, d)))
        rows.append(row)
    o = shell(rows, skin, 'ear')
    inverse = rot.inverted()

    def ear_color(p, n):
        q = inverse @ (p - center)
        return mix(linear(SKIN), linear(BLUSH), 0.08 + 0.7 * math.exp(-((q.x / 0.083) ** 2 + (q.y / 0.172) ** 2)) * (q.z > -0.04))

    paint(o, ear_color)
    o['fine'] = 1.95
    plug_mat = finish('ebony', 0x1C1920, 0.45)
    plug = turn(
        [
            (-0.054, 0),
            (-0.053, 0.050),
            (-0.047, 0.059),
            (0.041, 0.062),
            (0.055, 0.058),
            (0.059, 0.049),
            (0.058, 0.036),
            (0.057, 0.002),
        ],
        plug_mat,
        (0, 0, 0),
        'z',
        44,
    )
    plug.data.transform(Matrix.Translation(at(-0.012, -0.202, 0.031)) @ rot.to_4x4())
    plug.name = 'plug'
    plug['fine'] = 1.9


def glasses():
    # A shallow wrap keeps the outer corners close to the temples.
    def front(x, y):
        return Vector(g(x, y, 0.632 - 0.402 * x * x + 0.016 * y))

    outline = [
        (0.067, 0.03),
        (0.098, 0.063),
        (0.226, 0.083),
        (0.383, 0.085),
        (0.479, 0.078),
        (0.5, 0.055),
        (0.487, -0.032),
        (0.457, -0.117),
        (0.410, -0.150),
        (0.305, -0.163),
        (0.163, -0.155),
        (0.106, -0.123),
        (0.076, -0.046),
    ]
    base = finish('acetate', 0x191A22, 0.23, coat=0.84)
    for s in (-1, 1):
        frame = tube(
            [front(s * x, y) for x, y in outline],
            0.0115,
            base,
            lambda t: 0.83 + 0.52 * math.exp(-(((t - 0.18) / 0.21) ** 4)),
            closed=True,
            around=16,
            steps=5,
        )
        frame['fine'] = 2.85
        frame.name = 'rim'
        arm = tube(
            [
                front(s * 0.480, 0.062),
                front(s * 0.520, 0.058),
                g(s * 0.566, 0.055, 0.456),
                g(s * 0.59, 0.053, 0.282),
                g(s * 0.60, 0.050, 0.125),
                g(s * 0.605, 0.04, 0.036),
                g(s * 0.606, -0.049, -0.046),
            ],
            0.023,
            base,
            lambda t: 1.14 - 0.40 * t,
            around=16,
            steps=5,
        )
        arm.name = 'temple'
        arm['fine'] = 2
        hinge = ball(front(s * 0.505, 0.059) + Vector((0, 0, 0.016)), (0.012, 0.007, 0.005), chrome, detail=18)
        hinge.name = 'pin'
        pad = tube([front(s * 0.080, -0.039), g(s * 0.084, -0.055, 0.62), g(s * 0.074, -0.07, 0.587)], 0.009, base, around=14, steps=5)
        pad.name = 'pad'
    bridge = tube(
        [front(x, y) for x, y in [(-0.094, 0.065), (-0.059, 0.046), (0, 0.042), (0.059, 0.046), (0.094, 0.065)]],
        0.018,
        base,
        lambda t: 0.83 + 0.20 * math.sin(math.pi * t),
        around=16,
        steps=6,
    )
    bridge.name = 'bridge'
    bridge['fine'] = 1.9


def head():
    face = skull()
    surface = Skin(face)
    ball(surface.front(0, TOP.y - 0.602, 0.006), 0.018, chrome, detail=28).name = 'stud'
    skin_tones(face)
    eyes(surface)
    for s in (-1, 1):
        ear(s)


def driving_head():
    before = set(bpy.data.objects)
    head()
    glasses()
    mohawk()
    center = Vector((0, 2.28, -0.30))
    pose = Matrix.Translation(center) @ Matrix.Rotation(math.radians(-2.3), 4, 'X') @ Matrix.Translation(-center)
    for o in set(bpy.data.objects) - before:
        o.data.transform(pose)


def mohawk():
    """Broad swept locks follow the skull, ending just above the nape."""
    root, body, light = linear(ROOT), linear(HAIR), linear(TIP)

    def lock(path):
        rows = []
        colors = []
        spine = smooth_line(path, 7)
        for i, (x, y, z, width, thick) in enumerate(spine):
            left = spine[max(i - 1, 0)]
            right = spine[min(i + 1, len(spine) - 1)]
            side = Vector((0, right[2] - left[2], left[1] - right[1])).normalized()
            t = i / (len(spine) - 1)
            middle = Vector(g(x, y, z))
            row = []
            for a in angles(32):
                groove = math.cos(7 * a - 1.4 * t)
                row.append(middle + (Vector((width * math.cos(a), 0, 0)) + side * (thick * math.sin(a))) * (1 + 0.018 * groove))
                color = mix(mix(root, body, smoothstep(0.03, 0.58, t)), light, smoothstep(0.56, 1, t) * 0.87)
                colors.append(mix(color, root, 0.07 * (1 - groove)))
            rows.append(row)
        hairpiece = shell(rows, hair, 'lock')
        hairpiece['fine'] = 1.55
        tones = iter(colors)
        paint(hairpiece, lambda p, n: next(tones))

    # The fringe starts low on the forehead and sweeps to one side.
    for x, y, shift, z, w in [
        (-0.172, 0.858, 0.095, 0.298, 0.073),
        (-0.105, 0.912, 0.137, 0.354, 0.091),
        (-0.008, 0.97, 0.161, 0.384, 0.101),
        (0.106, 0.871, 0.115, 0.371, 0.094),
        (0.185, 0.817, 0.072, 0.287, 0.075),
    ]:
        bottom = 0.561 + 0.435 * abs(x)
        lock(
            [
                (x, bottom - 0.089, z - 0.078, 0.042, 0.029),
                (x, bottom + 0.016, z, w * 0.83, 0.078),
                (x + 0.010, bottom + (y - bottom) * 0.46, z - 0.014, w, 0.085),
                (x + shift * 0.46, y - 0.063, z - 0.086, w * 0.752, 0.071),
                (x + shift * 0.86, y - 0.014, z - 0.173, w * 0.34, 0.036),
                (x + shift, y, z - 0.195, 0.005, 0.007),
            ]
        )
    # Keep a connected ridge from the crown to the back.
    for i, (a, height, length) in enumerate(
        [
            (0.21, 0.16, 0.39),
            (-0.085, 0.165, 0.375),
            (-0.39, 0.143, 0.369),
            (-0.69, 0.137, 0.36),
            (-0.98, 0.119, 0.33),
            (-1.26, 0.095, 0.32),
            (-1.53, 0.072, 0.28),
            (-1.775, 0.059, 0.235),
            (-1.99, 0.038, 0.199),
        ]
    ):
        for j in (-1, 0, 1):
            path = []
            for t, h, r in [
                (0, -0.094, 0.665),
                (0.17, -0.029, 0.93),
                (0.46, 0.46, 1),
                (0.76, 0.86, 0.66),
                (0.935, 0.979, 0.299),
                (1, 0.957, 0.042),
            ]:
                angle = a - t * t * length * 1.45 + (0.06 if j else 0)
                d = h * height * (1 - 0.26 * abs(j)) - 0.041 * abs(j) - 0.073 * smoothstep(4, 8, i)
                x = j * (0.138 - 0.036 * t) + (0.044 if j == 0 else 0.021) * math.sin(t * 1.95)
                end = 1 - 0.468 * smoothstep(3, 9, i)
                path.append(
                    (
                        x * end,
                        (0.739 + d) * math.cos(angle),
                        (0.609 + d) * math.sin(angle),
                        r * 0.107 * end,
                        r * 0.136 * (0.52 + 0.48 * end),
                    )
                )
            lock(path)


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
    neck = collar()
    paint(neck, lambda p, n: mix(linear(SKIN), linear(BLUSH), 0.13))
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
    run('chester', materials, [(kart, 'kart'), (amplifier, 'kart'), (wheels, 'wheels'), (driving_head, 'head'), (body, 'body'), (raised_arm, 'raised'), (socket, 'kart')])
