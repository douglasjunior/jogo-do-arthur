"""Arthur: a judo fighter in a white uniform with a blue belt, in a kart dressed like him. Run with Blender: blender -b -P art/arthur.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from hero import *
import numpy as np
from mathutils.bvhtree import BVHTree

SKIN, BLUSH = 0xF5B28B, 0xE57254
HAIR, LOCK = 0x271310, 0x673B26
WHITE, COLLAR, BLUE, SUN, INK = 0xF6F8FD, 0xDFE5F2, 0x1F5FE0, 0xE8332A, 0x17171D
BAMBOO, KNOT, LIME = 0xC9D45A, 0x7F9A2C, 0xC6FF1A


def materials():
    global skin, hair, black, cloth, lapel, belt, hull_paint, trim, sun, door, lamp, night, bamboo, knot, rubber, tread, dark, seat, metal
    skin = finish('skin', SKIN, 0.58, subsurface=0.12, painted=True)
    hair = finish('hair', HAIR, 0.44, painted=True)
    black = finish('black', 0x17121A, 0.1, coat=1)
    cloth = finish('cloth', WHITE, 0.85, fuzz=0.3, bump=('scales', 0.017, 0.0016))  # The weave of a judo uniform.
    lapel = finish('lapel', COLLAR, 0.8, fuzz=0.3, bump=('noise', 0.02, 0.003))
    belt = finish('belt', BLUE, 0.65, fuzz=0.25, bump=('noise', 0.02, 0.003))
    hull_paint = finish('hull', WHITE, 0.25, coat=0.8, bump=('noise', 0.2, 0.001))
    trim = finish('trim', BLUE, 0.2, coat=0.9)
    sun = finish('sun', SUN, 0.2, coat=0.9)
    door = finish('door', WHITE, 0.25, coat=0.8, painted=True)
    lamp = finish('violet', LIME, 0.15, coat=1, glow=0.6)  # What shines in the game.
    night = finish('night', 0x2B2E3D, 0.4, coat=0.3)
    bamboo = finish('bamboo', BAMBOO, 0.35, coat=0.5, painted=True)
    knot = finish('knot', KNOT, 0.4, coat=0.4)
    rubber = finish('rubber', 0x24252E, 0.75, bump=('noise', 0.012, 0.004))
    tread = finish('tread', 0x4A4E62, 0.7, bump=('noise', 0.012, 0.003))
    dark = finish('dark', 0x23263A, 0.5)
    seat = finish('seat', 0x3C4260, 0.6, bump=('noise', 0.015, 0.003))
    metal = finish('metal', 0xB9C0CC, 0.25, metal=1)


# ---------- The belt ----------
def ribbon(points, width, thick, material, out):
    """A flat band of cloth through the points. out(p) tells which way its face looks."""
    path = smooth_line(points, 5)
    bm, loops = bmesh.new(), []
    for i, p in enumerate(path):
        way = (path[min(len(path) - 1, i + 1)] - path[max(0, i - 1)]).normalized()
        face = Vector(out(p))
        face = (face - way * face.dot(way)).normalized()
        across, loop = way.cross(face), []
        for k in range(16):
            a = 2 * math.pi * k / 16
            c, s = math.cos(a), math.sin(a)
            loop.append(bm.verts.new(p + across * width / 2 * math.copysign(abs(c) ** 0.35, c) + face * thick / 2 * math.copysign(abs(s) ** 0.6, s)))
        loops.append(loop)
    for a, b in zip(loops, loops[1:]):
        for k in range(16):
            bm.faces.new((a[k], a[(k + 1) % 16], b[(k + 1) % 16], b[k]))
    bm.faces.new(loops[0][::-1])
    bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return from_bmesh(bm, material, 'ribbon')


def belt_knot(place, size, material, hang=0.5):
    """A judo knot, with both ends hanging. It is made facing z."""
    front = lambda p: (0, 0, 1)
    made = [ribbon([(s * 0.03, -0.02, 0.05), (s * 0.13, -hang * 0.42, 0.085), (s * 0.27, -hang, 0.06)], 0.17, 0.05, material, front) for s in (-1, 1)]
    made += [block((s * 0.115, 0.01, 0.045), (0.2, 0.19, 0.13), material, r=0.05, rot=(0, 0, s * 0.3)) for s in (-1, 1)]
    made.append(block((0, 0, 0.09), (0.17, 0.225, 0.14), material, r=0.055, rot=(0, 0, 0.12)))
    for o in made:
        o.data.transform(place @ Matrix.Scale(size, 4))
    return made


# ---------- The kart ----------
def writing(text, size):
    """Tells how much ink each point (u, v) of a text has. The text is centered and size tall."""
    curve = bpy.data.curves.new('writing', 'FONT')
    curve.body, curve.size, curve.align_x, curve.align_y = text, size, 'CENTER', 'CENTER'
    curve.font = bpy.data.fonts.load('/System/Library/Fonts/ヒラギノ角ゴシック W8.ttc')
    o = bpy.data.objects.new('writing', curve)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    mesh = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    points = [v.co.copy() for v in mesh.vertices]
    tree = BVHTree.FromPolygons(points, [p.vertices[:] for p in mesh.polygons])
    bpy.data.objects.remove(o)
    middle = [(min(p[i] for p in points) + max(p[i] for p in points)) / 2 for i in (0, 1)]
    inside = lambda u, v: tree.ray_cast(Vector((u + middle[0], v + middle[1], 1)), Vector((0, 0, -1)))[0] is not None
    e = 0.002
    return lambda u, v: sum(inside(u + a, v + b) for a in (-e, e) for b in (-e, e)) / 4


def lettered(on, s, ink):
    """A plate over the door, with the letters in its paint."""
    bm, step, nz, ny = bmesh.new(), 0.005, 236, 108
    rows, shades = [], []
    for i in range(nz + 1):
        row = []
        for j in range(ny + 1):
            u, v = (i - nz / 2) * step, (j - ny / 2) * step
            row.append(bm.verts.new(on.hit((s * 2, 0.965 + v, -0.16 - s * u), (-s, 0, 0), 0.006)))
            shades.append(mix(linear(WHITE), linear(INK), ink(u, v)))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for j in range(ny):
            bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))
    o = from_bmesh(bm, door, 'letters')
    o.data.color_attributes.new('paint', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', [k for c in shades for k in (*c, 1)])
    if sum(p.normal.x for p in o.data.polygons) * s < 0:
        o.data.flip_normals()


def kart():
    hull = fuse([
        loft([((0, 0.68, -1.82), 0.76, 0.24, 5), ((0, 0.69, -1.6), 0.96, 0.32, 5.5), ((0, 0.7, -0.9), 1.03, 0.34, 6), ((0, 0.7, 0.6), 1.03, 0.34, 6), ((0, 0.7, 1.2), 0.92, 0.34, 5.5), ((0, 0.7, 1.75), 0.84, 0.31, 5), ((0, 0.7, 1.9), 0.66, 0.24, 4.5)]),
        block((0, 0.99, 1.18), (1.62, 0.46, 1.3), r=0.14),
        block((0, 1.3, -1.12), (1.76, 1.2, 0.4), r=0.16),
        *[block((s * 0.9, 0.98, -0.16), (0.32, 0.64, 2.0), r=0.09) for s in (-1, 1)],
    ], hull_paint, 0.018, 4, 'hull')
    carve(hull, [block((0, 1.6, -0.12), (1.5, 1.5, 1.66), r=0.1)])
    on, ink = Skin(hull), writing('柔道', 0.52)
    for s in (-1, 1):
        block((s * 0.91, 1.315, -0.16), (0.38, 0.12, 1.78), trim, r=0.05)
        lettered(on, s, ink)
        # The belt runs along the kart, below the doors.
        block((s * 1.02, 0.6, -0.1), (0.1, 0.17, 2.3), belt, r=0.035)
        frame = block((s * 0.52, 1.0, 1.8), (0.48, 0.46, 0.26), r=0.09)
        carve(frame, [block((s * 0.52, 1.0, 1.98), (0.33, 0.31, 0.3), r=0.05)])
        fuse([frame], night, 0.012, 3, 'frame')
        block((s * 0.52, 1.0, 1.84), (0.36, 0.34, 0.16), lamp, r=0.06)
        exhaust(s)
    # The sun on the hood.
    top = on.hit((0, 3, 1.3), (0, -1, 0))
    turn([(-0.03, 0), (-0.03, 0.38), (0.008, 0.38), (0.018, 0.37), (0.02, 0.355), (0.02, 0)][::-1], sun, top, 'y', 80)
    # A padded bumper with the belt tied in front.
    bend = lambda x, y, z: (x, y, z - 0.3 * x * x)
    fuse([block((0, 0.56, 1.95), (2.5, 0.42, 0.42), r=0.17, shape=bend)], hull_paint, 0.015, 4, 'bumper')
    path = [(x / 10 * 1.27, 0.56, 1.95 + 0.215 - 0.063 * (x / 10) ** 2 - 0.16 * abs(x / 10) ** 12) for x in range(-10, 11)]
    ribbon([(-1.22, 0.56, 1.72), *path, (1.22, 0.56, 1.72)], 0.17, 0.07, belt, lambda p: (p.x * abs(p.x) ** 8 * 0.6, 0, 1))
    belt_knot(Matrix.Translation((0, 0.57, 2.17)), 1.05, belt, 0.42)
    fuse([block((0, 1.36, -0.78), (1.1, 0.96, 0.22), r=0.1), block((0, 0.96, -0.4), (1.16, 0.22, 0.9), r=0.1)], seat, 0.025, 3, 'seat')
    block((0, 1.15, 0.74), (1.44, 0.28, 0.24), dark, r=0.1)
    # The spoiler wears a belt too.
    block((0, 2.0, -1.72), (2.6, 0.16, 0.7), hull_paint, r=0.07, rot=(-0.1, 0, 0), shape=lambda x, y, z: (x, y * (1 if z > 0 else 0.7), z))
    block((0, 2.0, -1.72), (2.64, 0.2, 0.2), belt, r=0.04, rot=(-0.1, 0, 0))
    for s in (-1, 1):
        block((s * 0.84, 1.46, -1.5), (0.16, 1.04, 0.34), hull_paint, r=0.06, rot=(0.12, 0, 0))


def exhaust(s):
    """A piece of bamboo, open at the end."""
    o = turn([(-1.6, 0), (-1.6, 0.175), (-1.8, 0.165), (-2.0, 0.17), (-2.2, 0.165), (-2.46, 0.178), (-2.48, 0.17), (-2.48, 0.135), (-2.2, 0.125)], bamboo, (s * 0.55, 0.64, 0), 'z', 48)
    paint(o, lambda p, n: mix(linear(BAMBOO), linear(KNOT), 0.15 * smoothstep(0.1, 0.6, noise.noise(Vector((math.atan2(p.y - 0.64, p.x - s * 0.55) * 5, p.z * 1.5, s)))) + 0.75 * ((p - Vector((s * 0.55, 0.64, p.z))).length < 0.155)))
    turn([(-2.24, 0), (-2.24, 0.14)], black, (s * 0.55, 0.64, 0), 'z', 40)
    for z in (-1.93, -2.24):
        turn([(z - 0.045, 0.15), (z - 0.04, 0.185), (z - 0.015, 0.205), (z + 0.015, 0.205), (z + 0.04, 0.185), (z + 0.045, 0.15)], knot, (s * 0.55, 0.64, 0), 'z', 48)


def jacket_back():
    """The most visible part during the race: a judo jacket, crossed and tied."""
    y, back = 1.3, -1.6
    fuse([block((0, y, -1.46), (1.5, 1.06, 0.36), r=0.15)], cloth, 0.02, 4, 'jacket')
    away = lambda p: (0, 0, -1)
    # The left side goes over the right one, as on a real uniform.
    ribbon([(-0.56, y + 0.5, back - 0.02), (-0.2, y + 0.16, back - 0.06), (0.3, y - 0.2, back - 0.045)], 0.23, 0.07, lapel, away)
    ribbon([(0.56, y + 0.5, back - 0.02), (0.2, y + 0.16, back - 0.1), (-0.3, y - 0.2, back - 0.085)], 0.23, 0.07, lapel, away)
    ribbon([(-0.79, y - 0.26, -1.46), (-0.76, y - 0.26, back + 0.02), (-0.6, y - 0.26, back - 0.09), (0, y - 0.26, back - 0.13), (0.6, y - 0.26, back - 0.09), (0.76, y - 0.26, back + 0.02), (0.79, y - 0.26, -1.46)], 0.2, 0.08, belt, lambda p: (p.x * 1.5 * (abs(p.x) > 0.7), 0, -1))
    belt_knot(Matrix.Translation((0, y - 0.25, back - 0.13)) @ Matrix.Rotation(math.pi, 4, 'Y'), 0.95, belt, 0.4)


def wheels():
    """The belt crosses a white wheel and is tied in the middle."""
    for x, z, r in ((1.25, 1.15, 0.5), (1.3, -1.15, 0.6)):
        for s in (-1, 1):
            at, w = (s * x, r, z), 0.24
            turn([(-w * 0.8, r * 0.6), (-w, r * 0.74), (-w, r * 0.88), (-w * 0.8, r * 0.95), (-w * 0.3, r * 0.965), (w * 0.3, r * 0.965), (w * 0.8, r * 0.95), (w, r * 0.88), (w, r * 0.74), (w * 0.8, r * 0.6)], rubber, at, around=72)
            for k in range(9):
                o = block((0, r * 0.955, 0), (w * 1.9, r * 0.14, r * 0.26), tread, r=0.03, steps=3)
                o.data.transform(Matrix.Translation(at) @ Matrix.Rotation(2 * math.pi * k / 9, 4, 'X'))
            out = lambda d: s * d * w
            turn([(out(0.5), r * 0.78), (out(1.06), r * 0.78), (out(1.12), r * 0.75), (out(1.12), r * 0.66), (out(1.08), r * 0.63), (out(0.7), r * 0.62)], trim, at, 'x', 72)
            turn([(out(0.5), r * 0.66), (out(0.92), r * 0.66), (out(0.98), 0)], hull_paint, at, 'x', 72)
            for k in range(2):
                o = block((out(0.99), 0, 0), (w * 0.24, r * 1.3, r * 0.21), belt, r=0.02, steps=3)
                o.data.transform(Matrix.Translation(at) @ Matrix.Rotation(math.pi * k / 2, 4, 'X'))
            block((at[0] + out(1.1), at[1], at[2]), (w * 0.3, r * 0.33, r * 0.33), belt, r=0.03, rot=(math.pi / 4, 0, 0), steps=3)
        tube([(-x + 0.1, r, z), (x - 0.1, r, z)], 0.07, dark)


# ---------- Arthur ----------
# The front and side silhouettes share the same vertical scale. The nose points
# toward decreasing profile coordinates. Only this conversion works in meters.
DOT = 0.00156
up = lambda y: 1.88 + (1070 - y) * DOT
deep = lambda z: -0.3 - z * DOT
angles = lambda n: [2 * math.pi * i / n for i in range(n)]
# Crown to chin. Each row is height, radius across, front and back.
FACE = [
    (109, 5, -29, 30), (120, 87, -147, 139), (174, 190, -263, 241),
    (253, 253, -354, 322), (341, 287, -389, 356), (437, 303, -416, 381),
    (512, 307, -421, 387), (563, 306, -412, 382), (624, 304, -393, 364),
    (672, 302, -390, 345), (735, 293, -385, 317), (799, 280, -379, 283),
    (852, 270, -378, 239), (894, 257, -374, 188), (935, 232, -364, 116),
    (974, 187, -356, 47), (1005, 133, -354, -55), (1034, 81, -347, -163),
    (1058, 48, -332, -244), (1070, 5, -296, -290),
]


def ease(a, b, t):
    u = np.clip((t - a) / (b - a), 0, 1)
    return u * u * (3 - 2 * u)


# Each row measures the profile from the bridge to the base of the nose.
# Height, then depth at the center, along the tip, across the wing and at
# the fold where the wing meets the cheek. Both sides share these sections.
NOSE = [
    (557, 416, 414, 411, 406, 401, 398, 395),
    (600, 409, 404, 397, 387, 380, 377, 374),
    (630, 408, 404, 392, 385, 378, 375, 372),
    (660, 415, 410, 395, 386, 379, 375, 371),
    (688, 421, 417, 401, 388, 380, 375, 371),
    (713, 434, 430, 411, 395, 382, 378, 371),
    (733, 454, 449, 428, 402, 390, 379, 369),
    (751, 476, 470, 447, 419, 401, 386, 372),
    (767, 485, 479, 459, 432, 416, 399, 376),
    (780, 486, 481, 463, 437, 421, 404, 376),
    (792, 480, 473, 456, 437, 419, 398, 376),
    (799, 473, 462, 443, 421, 407, 388, 375),
    (805, 462, 448, 426, 408, 395, 379, 375),
    (812, 442, 430, 406, 396, 389, 381, 375),
    (821, 417, 414, 403, 395, 388, 381, 374),
    (839, 409, 409, 405, 398, 390, 383, 378),
    (855, 412, 411, 406, 400, 391, 385, 380),
]


def nose_profile(u, y):
    """Interpolate the cross sections in two directions with rounded edges."""
    guide = np.array(smooth_line(NOSE, 10))
    values = [np.interp(y, guide[:, 0], col) for col in guide.T[1:]]
    xs = [0, 21, 39, 54, 68, 79, 89]
    depth = values[-1]
    for i in reversed(range(len(xs) - 1)):
        a, b = values[max(0, i - 1)], values[i]
        c, d = values[i + 1], values[min(i + 2, len(xs) - 1)]
        t = np.clip((u - xs[i]) / (xs[i + 1] - xs[i]), 0, 1)
        start = (c - a) / 2 if i else 0
        finish = (d - b) / 2 if i < len(xs) - 2 else 0
        depth = np.where(u < xs[i + 1], b + (c - b) * t * t * (3 - 2 * t)
                         + t * (1 - t) * (start * (1 - t) - finish * t), depth)
    return depth


def sculpt(x, y, z, facing):
    """Shape the eye sockets, cheeks and smile around the measured profile."""
    u = np.abs(x)

    def hill(cx, cy, w, h):
        return np.exp(-(((u - cx) / w) ** 2 + ((y - cy) / h) ** 2))

    # The upper and lower lids wrap over a rounded eye. A second fold
    # above the rim catches the light even without the painted lash line.
    a = (u - 146) / 74
    span = np.clip(1 - a * a, 0, 1)
    top = 636 - 5 * a - 41 * span ** 0.83
    bottom = 636 - 5 * a + 16 * span ** 0.78
    eye = (14 * hill(150, 524, 92, 38) - 39 * hill(139, 618, 102, 59)
           + 39 * hill(142, 624, 53, 40) + 14 * hill(145, top - 6, 60, 11)
           - 6 * hill(145, top - 24, 59, 8) + 9 * hill(145, bottom + 10, 59, 14)
           - 5 * hill(140, bottom + 34, 61, 12))
    cheek = (32 * hill(194, 768, 82, 94) + 19 * hill(214, 818, 74, 82)
             - 13 * hill(145, 868 - x * 0.015, 20, 31)
             - 9 * hill(113 + (y - 819) * 0.8, 828, 17, 60)
             - 12 * hill(109, 759, 57, 64))
    # The upper lip projects ahead of the lower one. Both wrap back into
    # a dimple at each end. The painted teeth sit in the recessed strip.
    arc = 883 - 0.019 * x - 12 * (u / 128) ** 1.5
    gap = 31 * np.maximum(0, 1 - (u / 137) ** 2)
    mouth = (26 * hill(0, 858, 81, 64) - 21 * hill(111, 883, 47, 52)
             + 11 * hill(0, arc - 12, 94, 19) - 4 * hill(0, 845, 11, 21)
             - 11 * hill(0, arc + gap * 0.43, 110, 7 + gap * 0.47) * ease(150, 118, u)
             + 13 * hill(0, arc + gap + 14, 86, 20) - 9 * hill(0, 961, 83, 25)
             + 9 * hill(0, 1010, 79, 43))
    face = z - eye - cheek - mouth
    # The alar crease curls around the wing. The nostril has depth in
    # the underside of the tip, with a narrow septum between the openings.
    wing = np.exp(-((y - 778) / 33) ** 2)
    nose = (nose_profile(u, y) - 28 * hill(45, 801 - (u - 45) * 0.2, 14, 6.8)
            + 9 * hill(66, 778, 13, 19) - 5 * hill(53, 772, 9, 19))
    weight = ease(77 + 25 * wing, 28 + 47 * wing, u) * ease(557, 615, y) * ease(862, 825, y)
    return z + ease(0, 0.56, facing) * (face - z - (nose + face) * weight)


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


def ear(s, tone, blush):
    """A large ear that stands out, with a rolled rim."""
    rim = [(-0.106, 0.043), (-0.089, 0.144), (-0.025, 0.198), (0.062, 0.186), (0.118, 0.11), (0.122, 0.008), (0.082, -0.108), (0.012, -0.186), (-0.055, -0.181)]
    clay = [ball((0, 0.011, -0.027), (0.149, 0.215, 0.048)), ball((-0.028, -0.151, 0.004), (0.079, 0.078, 0.058)), tube([(x, y, 0.025) for x, y in rim], 0.032, steps=4), tube([(0.01, 0.13, 0.004), (-0.037, 0.07, 0.018), (0.027, 0.025, 0.025), (0.032, -0.046, 0.021), (-0.013, -0.099, 0.011)], 0.02), ball((-0.09, -0.033, 0.018), (0.036, 0.046, 0.033))]
    o = fuse(clay, skin, 0.0045, 6, 'ear')
    paint(o, lambda p, n: mix(tone, blush, 0.12 + 0.68 * math.exp(-((p.x + 0.022) / 0.093) ** 2 - (p.y / 0.125) ** 2)))
    o.data.transform(Matrix.Translation((s * 0.506, up(731), deep(54))) @ Matrix.Rotation(-s * 0.14, 4, 'Z') @ Matrix.Rotation(s * 0.87, 4, 'Y') @ Matrix.Rotation(-s * 0.20, 4, 'Z') @ Matrix.Scale(0.91, 4) @ Matrix.Scale(s, 4, (1, 0, 0)))
    o['fine'] = 2.4
    if s < 0:
        o.data.flip_normals()


def head():
    # Rings get denser near the smile and eyes. The paint layer stores an
    # sRGB triple for each vertex, in the same order as the rings.
    with np.load(os.path.join(os.path.dirname(__file__), 'arthur-paint.npz')) as paint_layer:
        height, angle = paint_layer['height'], paint_layer['angle']
        rgb = paint_layer['rgb'] / 255
        if rgb.shape != (height.size, angle.size, 3):
            raise ValueError('Arthur needs one RGB color per vertex, ordered by height then angle.')
        colors = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    guide = np.array(smooth_line(FACE, 32))
    radius, front, back = [np.interp(height, guide[:, 0], column)[:, None] for column in guide.T[1:]]
    y = height[:, None]
    x, c = radius * np.sin(angle), np.cos(angle)
    center = (front + back) / 2 + 42 * ease(1040, 819, y)
    z = np.where(c > 0, center - (center - front) * np.maximum(c, 0) ** 0.79, center - (back - center) * c)
    z = sculpt(x, y, z, c)
    rows = [zip(xs * DOT, [up(h)] * len(xs), deep(zs)) for xs, zs, h in zip(x, z, height)]
    face = shell(rows, skin, 'face')
    face['fine'] = 6.5
    face['texture_scale'] = 2.7
    rgba = np.ones((x.size, 4), 'f')
    rgba[:, :3] = colors.reshape(-1, 3)
    face.data.color_attributes.new('paint', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', rgba.ravel())
    tone, blush = linear(SKIN), linear(BLUSH)
    paint(tube([(0, 1.6, -0.31), (0, 1.85, -0.31), (0, 2.16, -0.34)], 0.234, skin, lambda t: 0.76 + 0.24 * smoothstep(0.07, 0.75, t), around=40, steps=4), lambda p, n: tone)
    for s in (-1, 1):
        ear(s, tone, blush)


# ---------- Hair ----------
# The edge runs from the forehead to the nape, passing over the ears.
HAIRLINE = [(0, 297), (15, 312), (26, 348), (39, 427), (53, 481), (63, 547),
            (73, 682), (82, 609), (91, 579), (101, 593), (115, 676),
            (124, 788), (143, 861), (162, 884), (180, 878)]
CAP = [
    (55, 5, -95, -84), (67, 99, -192, 90), (94, 189, -263, 167),
    (149, 267, -340, 261), (236, 333, -396, 371), (341, 380, -435, 424),
    (422, 388, -463, 445), (526, 360, -461, 434), (617, 331, -420, 402),
    (705, 312, -395, 371), (787, 286, -380, 319), (836, 259, -335, 279),
    (895, 232, -268, 203), (940, 186, -248, 132),
]


def hair_color(o, values):
    layer = o.data.color_attributes.new('paint', 'FLOAT_COLOR', 'POINT')
    dark, light = linear(HAIR), linear(LOCK)
    layer.data.foreach_set('color', [k for value in values for k in (*mix(dark, light, value), 1)])


def waves():
    # A broad wave runs from the part down the back. Narrow grooves and
    # variations in the color follow it all the way to the nape.
    cuts = np.array(smooth_line(CAP, 12))
    edge = np.array(smooth_line(HAIRLINE, 10))
    rows, colors = [], []
    around = 832
    a = np.linspace(0, 2 * math.pi, around, endpoint=False)
    end = np.interp(np.degrees(np.arccos(np.cos(a))), *edge.T)
    for t in np.linspace(0, 1, 176):
        y = 55 + (end - 55) * t ** 1.6
        sweep = 0.046 * np.sin(y * 0.015 + a * 3) + 0.115 * np.cos(y * 0.006 + a)
        phase = 17 * (a + sweep * ease(62, 305, y)) + 0.52 * np.sin(7 * a + y * 0.014)
        group = (0.5 + 0.5 * np.cos(phase)) ** 0.48
        groove = np.cos(phase * 4 + np.sin(phase + 3 * a))
        grain = np.cos(phase * 11 + np.sin(2 * phase) + 5 * a)
        y += (31 * group - 7) * t ** 10
        w, front, back = [np.interp(y, cuts[:, 0], column) for column in cuts.T[1:]]
        delta = (21 * group + 0.9 * groove + 5 * np.sin(5 * a + y / 120) - 35 * t ** 52) * ease(55, 160, y)
        x = (w + delta) * np.sin(a)
        z = (front + back) / 2 - ((back - front) / 2 + delta) * np.cos(a)
        rows.append([Vector(p) for p in zip(x * DOT, up(y), deep(z))])
        colors.extend(0.12 + 0.36 * group + 0.085 * groove + 0.15 * grain + 0.082 * np.cos(4 * a + y / 118))
    rows.append([Vector((p.x * 0.69, p.y + 0.076, (p.z + 0.3) * 0.64 - 0.3)) for p in rows[-1]])
    rows.append([Vector((0.06 * math.sin(a), up(400), -0.3 + 0.06 * math.cos(a))) for a in angles(around)])
    hair_color(shell(rows, hair, 'waves'), colors + [0] * (2 * around))
    for index, stroke in enumerate(LOCKS):
        lock(stroke, index)
    for index, stroke in enumerate(SIDES):
        for side in (-1, 1):
            lock([(side * x, y, z, w) for x, y, z, w in stroke], index + side)


def lock(stroke, index):
    # Vary the width and the thickness independently along each lock.
    path = smooth_line(stroke, 12)
    rows, colors = [], []
    for i, (x, y, z, size) in enumerate(path):
        p = Vector((x * DOT, up(y), deep(z)))
        tangent = path[min(len(path) - 1, i + 1)] - path[max(0, i - 1)]
        way = Vector((tangent.x, -tangent.y, -tangent.z)).normalized()
        out = Vector((x, 475 - y, -z)).normalized()
        across = way.cross(out).normalized()
        out = across.cross(way)
        row = []
        for a in angles(92):
            t = i / len(path)
            groove = 15 * a + 1.1 * math.sin(3 * a + t * 4 + index)
            stripe = math.cos(groove)
            relief = 0.009 * stripe + 0.019 * math.cos(6 * a + 4 * t) + 0.005 * math.sin(groove * 2.5)
            row.append(p + (across * math.sin(a) + out * 0.58 * math.cos(a)) * DOT * max(1, size) * (1 + relief))
            colors.append(0.32 + 0.23 * math.cos(a) + 0.12 * math.sin(index * 15) + 0.09 * stripe + 0.20 * math.cos(a * 36 + 2 * t + math.sin(6 * a)))
        rows.append(row)
    hair_color(shell(rows, hair, 'lock'), colors)


# Points on each lock from root to tip. The last number is its half width.
LOCKS = [
    # Loose strands on the forehead and the tiny upturned hook.
    [(-40, 204, -364, 30), (-44, 260, -400, 63), (-76, 332, -426, 46), (-116, 401, -426, 26), (-154, 453, -395, 3)],
    [(-45, 267, -386, 28), (-92, 327, -425, 38), (-146, 375, -407, 17), (-163, 403, -394, 9), (-169, 446, -374, 2)],
    [(49, 260, -393, 29), (102, 329, -424, 26), (137, 400, -407, 13), (127, 452, -405, 10), (87, 483, -414, 8), (51, 484, -416, 4), (25, 469, -422, 1)],
    [(1, 258, -381, 40), (14, 331, -422, 22), (41, 410, -418, 7), (76, 445, -411, 2)],
    # Layered sweep to the right.
    [(33, 191, -313, 34), (95, 243, -393, 77), (162, 309, -392, 68), (222, 399, -362, 58), (266, 461, -320, 29), (309, 489, -275, 2)],
    [(-46, 98, -313, 28), (-92, 164, -420, 55), (-34, 240, -445, 71), (94, 290, -451, 58), (188, 327, -429, 37), (246, 361, -387, 14), (298, 400, -313, 2)],
    [(-111, 229, -337, 32), (-72, 135, -384, 65), (33, 136, -412, 74), (140, 207, -433, 77), (222, 248, -374, 62), (307, 333, -293, 39), (348, 431, -258, 4)],
    [(-68, 123, -281, 29), (-29, 64, -249, 53), (55, 96, -310, 67), (168, 135, -317, 64), (270, 203, -245, 57), (355, 296, -211, 29), (398, 359, -162, 2)],
    [(20, 251, -297, 30), (158, 277, -365, 65), (253, 355, -335, 63), (339, 436, -217, 38), (354, 516, -145, 2)],
    # Swept left from the crown.
    [(10, 130, -259, 52), (-94, 172, -351, 90), (-152, 243, -373, 76), (-199, 293, -390, 43), (-218, 346, -354, 3)],
    [(-4, 107, -224, 44), (-108, 79, -225, 62), (-190, 129, -287, 75), (-247, 206, -314, 74), (-253, 282, -365, 56), (-222, 341, -365, 31), (-184, 374, -354, 3)],
    [(-123, 162, -230, 37), (-213, 228, -279, 56), (-272, 327, -309, 70), (-296, 410, -273, 45), (-318, 461, -249, 25), (-361, 471, -219, 2)],
    [(-99, 81, -148, 20), (-206, 130, -214, 62), (-320, 230, -212, 55), (-359, 334, -183, 45), (-345, 424, -191, 31), (-360, 486, -184, 3)],
    # Short flyaways and the part.
    [(-246, 227, -160, 39), (-329, 198, -130, 38), (-395, 241, -126, 24), (-414, 306, -149, 2)],
    [(-137, 148, -117, 25), (-201, 99, -137, 27), (-263, 87, -141, 17), (-310, 124, -123, 2)],
    [(39, 130, -153, 41), (110, 72, -149, 52), (208, 94, -143, 50), (282, 167, -86, 6)],
    [(96, 144, -108, 37), (206, 104, -143, 39), (274, 118, -99, 27), (325, 174, -124, 2)],
    [(105, 83, -184, 34), (23, 39, -141, 33), (-8, 30, -90, 14), (-24, 4, -75, 2)],
    [(-62, 90, -123, 49), (-142, 52, -104, 33), (-225, 63, -76, 3)],
    [(234, 169, -159, 58), (341, 241, -113, 54), (383, 334, -143, 37), (402, 424, -142, 2)],
    # The combed top crosses the seam at the crown.
    [(-197, 124, -144, 32), (-151, 87, -184, 46), (-56, 59, -170, 53), (40, 71, -172, 52), (146, 126, -173, 33), (226, 202, -160, 3)],
    [(-45, 130, -232, 31), (-132, 72, -196, 48), (-193, 97, -82, 63), (-228, 147, 69, 67), (-261, 162, 114, 34), (-298, 241, 149, 4)],
    [(10, 90, -269, 31), (-49, 50, -179, 58), (-92, 59, -57, 66), (-111, 91, 93, 67), (-161, 160, 219, 65), (-171, 214, 316, 29), (-224, 309, 340, 3)],
    [(-36, 86, -126, 35), (18, 49, -36, 72), (4, 80, 123, 79), (-26, 158, 266, 87), (-17, 239, 373, 61), (-51, 355, 446, 22), (-96, 421, 439, 3)],
    [(41, 120, -237, 35), (119, 73, -136, 61), (146, 85, -25, 74), (104, 108, 131, 74), (84, 167, 268, 82), (138, 257, 373, 52), (146, 362, 413, 25), (112, 433, 435, 2)],
    [(152, 111, -141, 45), (218, 130, -88, 52), (243, 144, 25, 76), (186, 176, 193, 64), (217, 249, 304, 70), (271, 355, 333, 44), (260, 473, 338, 3)],
]

SIDES = [
    [(160, 107, -135, 26), (245, 135, -70, 57), (294, 186, 54, 60), (291, 239, 176, 65), (323, 338, 252, 59), (337, 463, 244, 39), (297, 571, 240, 2)],
    [(194, 174, -161, 31), (285, 179, -109, 57), (337, 245, 3, 57), (339, 299, 123, 59), (365, 380, 170, 52), (369, 469, 147, 39), (350, 552, 90, 2)],
    [(253, 193, -173, 41), (324, 240, -98, 61), (372, 320, -32, 58), (395, 432, 48, 51), (378, 504, 52, 37), (343, 583, 17, 3)],
    [(286, 304, -183, 38), (351, 336, -147, 47), (387, 399, -67, 54), (375, 483, -41, 46), (337, 539, -68, 31), (320, 645, -95, 2)],
    [(291, 379, -245, 31), (340, 422, -210, 53), (358, 482, -135, 50), (323, 573, -103, 38), (303, 633, -109, 14), (294, 688, -134, 2)],
    [(264, 140, 63, 22), (276, 195, 176, 58), (245, 229, 269, 52), (276, 315, 314, 53), (318, 418, 275, 48), (301, 540, 273, 19), (263, 591, 255, 2)],
]


def driving_head():
    # The menu camera is above the kart. Arthur raises his chin a little to
    # look ahead. The steering and celebration pivots stay at the neck.
    before = set(bpy.data.objects)
    head()
    waves()
    pivot = Vector((0, 2.22, -0.30))
    pose = Matrix.Translation(pivot) @ Matrix.Rotation(math.radians(-5.8), 4, 'X') @ Matrix.Translation(-pivot)
    for piece in set(bpy.data.objects) - before:
        piece.data.transform(pose)


def body():
    trunk = [ball((0, 1.38, -0.35), (0.5, 0.62, 0.41), detail=48), ball((0, 1.66, -0.34), (0.48, 0.22, 0.32)), ball((0, 1.02, -0.3), (0.54, 0.24, 0.46))]
    # Wide sleeves, open at the end.
    sleeve = lambda s: [ball((s * 0.5, 1.68, -0.31), (0.21, 0.21, 0.21)), tube([(s * 0.5, 1.68, -0.31), (s * 0.65, 1.5, -0.12), (s * 0.68, 1.41, 0.1), (s * 0.61, 1.4, 0.28)], 0.18, None, lambda t: 1.0 + 0.12 * t, around=24)]
    trunk += sleeve(1)  # The right shoulder belongs to the arm, which gives way to the raised one.
    for s in (-1, 1):
        trunk.append(tube([(s * 0.27, 1.02, 0), (s * 0.35, 1.12, 0.35), (s * 0.35, 0.95, 0.62)], 0.19, around=18))
    jacket = fuse(trunk, cloth, 0.02, 7, 'jacket')
    belongs(fuse(sleeve(-1), cloth, 0.02, 6, 'right sleeve'), 'arm')
    tone, blush = linear(SKIN), linear(BLUSH)
    chest = fuse([tube([(0, 1.6, -0.32), (0, 1.9, -0.34), (0, 2.1, -0.32)], 0.195, around=28), ball((0, 1.66, -0.17), (0.25, 0.26, 0.2))], skin, 0.014, 6, 'neck')
    paint(chest, lambda p, n: mix(tone, blush, 0.14 * smoothstep(1.86, 1.54, p.y)))
    on = Skin(jacket)
    for x, lift in ((-1, 0.03), (1, 0.065)):  # The left side goes over the right one.
        line = [Vector((x * 0.2, 1.88, -0.5)), Vector((x * 0.27, 1.88, -0.3)), Vector((x * 0.24, 1.8, -0.1))]
        line += [on.front(x * a, b, lift) for a, b in ((0.15, 1.62), (0.02, 1.42), (-0.15, 1.22))]
        ribbon(line, 0.17, 0.07, lapel, lambda p: p - Vector((0, p.y - 0.08, -0.38)))
    around = lambda a, r=1.0: Vector((0.52 * r * math.sin(a), 1.17, -0.33 + 0.45 * r * math.cos(a)))
    ribbon([around(2 * math.pi * k / 24) for k in range(25)], 0.15, 0.08, belt, lambda p: p - Vector((0, p.y, -0.33)))
    belt_knot(Matrix.Translation(around(0)) @ Matrix.Rotation(-0.5, 4, 'X'), 0.72, belt, 0.36)
    steering_wheel(dark, metal, trim)
    for s in (-1, 1):
        elbow, wrist = (s * 0.68, 1.41, 0.1), (s * 0.46, 1.46, 0.44)
        arm = fuse([tube([elbow, (s * 0.61, 1.4, 0.27), wrist], 0.125, None, lambda t: 1.0 - 0.08 * t, around=20)], skin, 0.014, 4, 'forearm')
        paint(arm, lambda p, n: tone)
        belongs(arm, side(s))
        before = set(bpy.data.objects)
        hand(s, skin, (-0.9, -0.3, 0.3, 0.9), 0.052, 0.125)
        for o in set(bpy.data.objects) - before:
            paint(o, lambda p, n: mix(tone, blush, 0.12))


def raised_arm():
    # It hangs from the shoulder. The game brings it to the kart and swings it.
    at = lambda x, y, z: (AWAY + x, y, z)
    fuse([ball(at(0, 0, 0), 0.205), tube([at(0, 0, 0), at(-0.02, -0.25, 0.01), at(-0.02, -0.52, 0.02)], 0.18, None, lambda t: 1.0 + 0.12 * t, around=22)], cloth, 0.02, 6, 'raised sleeve')
    clay = [tube([at(-0.02, -0.4, 0.02), at(0, -0.6, 0.04), at(0, -0.78, 0.06)], 0.125, None, lambda t: 1.0 - 0.1 * t, around=20), ball(at(0, -0.86, 0.06), (0.155, 0.15, 0.115))]
    for x, long in ((-0.12, 0.2), (-0.042, 0.26), (0.042, 0.27), (0.12, 0.22)):  # An open hand that waves.
        clay.append(tube([at(x * 0.9, -0.92, 0.06), at(x * 1.15, -0.95 - long * 0.5, 0.065), at(x * 1.35, -0.95 - long, 0.06)], 0.05, None, lambda t: 1.08 - 0.2 * t, around=14))
    clay.append(tube([at(-0.1, -0.8, 0.07), at(-0.2, -0.87, 0.09), at(-0.25, -0.98, 0.1)], 0.052, None, lambda t: 1.1 - 0.2 * t, around=14))
    paint(fuse(clay, skin, 0.012, 4, 'raised hand'), lambda p, n: mix(linear(SKIN), linear(BLUSH), 0.12))


def socket():
    flag_socket(dark)


if __name__ == '__main__':

    run('arthur', materials, [(kart, 'kart'), (jacket_back, 'kart'), (wheels, 'wheels'), (driving_head, 'head'), (body, 'body'), (raised_arm, 'raised'), (socket, 'kart')])
