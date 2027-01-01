"""Arthur: a judo fighter in a white uniform with a blue belt, in a kart dressed like him. Run with Blender: blender -b -P art/arthur.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from hero import *
import numpy as np
from mathutils.bvhtree import BVHTree

SKIN, BLUSH, BLUSH_FACE = 0xF9B988, 0xE97853, 0xFF8969
HAIR, LOCK = 0x3D1F13, 0x794427
WHITE, COLLAR, BLUE, SUN, INK = 0xF6F8FD, 0xDFE5F2, 0x1F5FE0, 0xE8332A, 0x17171D
BAMBOO, KNOT, LIME = 0xC9D45A, 0x7F9A2C, 0xC6FF1A


def materials():
    global skin, hair, black, cloth, lapel, belt, hull_paint, trim, sun, door, lamp, night, bamboo, knot, rubber, tread, dark, seat, metal
    skin = finish('skin', SKIN, 0.45, subsurface=0.25, painted=True)
    hair = finish('hair', HAIR, 0.46, painted=True)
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


def head():
    face = face_shell()
    # Sample the uncut surface so that teeth, lips and the tint inside the mouth
    # follow the same cheek contour, even after cutting and remeshing.
    surface = Skin(face)
    cut_smile(face, surface)
    paint_face(face, surface)
    smile(surface)
    eyes_and_ears(surface)


def face_shell():
    # Keep the landmarks in drawing units until we close the rings.
    guide = np.array(smooth_line(FACE, 24))
    heights = np.linspace(109, 1070, 258)
    radius, front, back = [np.interp(heights, guide[:, 0], col)[:, None] for col in guide.T[1:]]
    a = np.linspace(-math.pi, math.pi, 320, endpoint=False)
    y = heights[:, None]
    u = np.abs(radius * np.sin(a))
    c = np.cos(a)
    center = (front + back) / 2 + 42 * ease(1040, 819, y)
    z = np.where(c > 0, center - (center - front) * np.maximum(c, 0) ** 0.72, center - (back - center) * c)

    def bump(x0, y0, w, h):
        return np.exp(-(((u - x0) / w) ** 2 + ((y - y0) / h) ** 2))

    # Smooth cheek volumes and a little lift below each eye. No painted shadows.
    brow = 7 * bump(150, 507, 118, 54) - 11 * bump(145, 618, 108, 78)
    cheek = 39 * bump(202, 751, 85, 104) + 22 * bump(212, 820, 83, 100) - 11 * bump(147, 855, 23, 27)
    smile = 25 * bump(0, 860, 121, 72) - 14 * bump(133, 883, 56, 69) + 13 * bump(0, 1007, 97, 52)
    smile += 8 * bump(0, 857 - 0.00095 * u * u, 100, 25) + 11 * bump(0, 945 - 0.0018 * u * u, 90, 24)
    plane = z - brow - cheek - smile
    # Blend away the tiny creases while keeping the nose bridge and the turned-up tip.
    tip = nose_profile(u * 0.98, 775 + (y - 775) * 1.02)
    influence = ease(118, 22, u) * ease(538, 666, y) * ease(858, 814, y)
    tip += 6 * bump(64, 779, 20, 25) - 6 * bump(46, 804, 18, 10)
    relief = plane - 0.955 * influence * (tip + plane)
    z += ease(0.08, 0.62, c) * (relief - z)
    width = 1.025 + 0.036 * ease(955, 800, y) + 0.039 * ease(970, 1053, y)
    x = radius * np.sin(a) * width
    rows = [zip(xs * DOT, [up(h)] * len(xs), deep(zs)) for xs, zs, h in zip(x, z, heights)]
    face = shell(rows, skin, 'face')
    # Round the contour to keep only the large planes of the nose.
    modify(face, 'SMOOTH', factor=0.67, iterations=11)
    return face


def lip(t):
    # The smile rises a little more on one side.
    return 0.239 * t + 0.005, up(874) + 0.042 * t * t + 0.012 * t


def cut_smile(face, surface):
    def opening(t):
        return 0.090 * (max(0, 1 - t * t)) ** 0.74

    # Sweep the opening around the cheek at both corners.
    rim = []
    for a in angles(80):
        t = math.cos(a)
        xx, yy = lip(t)
        if math.sin(a) < 0:
            yy -= opening(t)
        rim.append(surface.front(xx, yy))
    bm = bmesh.new()
    near = [bm.verts.new(v + Vector((0, 0, 0.064))) for v in rim]
    far = [bm.verts.new(v - Vector((0, 0, 0.116))) for v in rim]
    for i in range(len(rim)):
        bm.faces.new((near[i - 1], near[i], far[i], far[i - 1]))
    bm.faces.new(near)
    bm.faces.new(far[::-1])
    tool = from_bmesh(bm, None)
    modify(tool, 'TRIANGULATE')
    carve(face, [tool])
    modify(face, 'REMESH', mode='VOXEL', voxel_size=0.008, use_smooth_shade=True)
    modify(face, 'SMOOTH', factor=0.61, iterations=7)
    if Skin(face).front(0, up(903)).z >= surface.front(0, up(903)).z - 0.08:
        raise ValueError('The mouth needs room behind the lip for the teeth.')


def paint_face(face, surface):
    tone, rose, cavity = linear(SKIN), linear(BLUSH_FACE), linear(0x7A2230)

    def tint(p, n):
        if p.z < -0.1:
            return tone
        xx = abs(p.x)
        c = mix(tone, rose, 0.51 * math.exp(-(((xx - 0.34) / 0.135) ** 2 + ((p.y - up(765)) / 0.095) ** 2)))
        c = mix(c, rose, 0.33 * math.exp(-((p.x / 0.117) ** 2 + ((p.y - up(769)) / 0.081) ** 2)))
        if p.z > 0.10:
            c = mix(c, linear(0xC96751), 0.36 * math.exp(-(((xx - 0.068) / 0.025) ** 2 + ((p.y - up(802)) / 0.012) ** 2)))
            c = mix(
                c,
                linear(0xEC7A65),
                0.42 * math.exp(-((p.x / 0.154) ** 4 + ((p.y - up(938 - 65 * (p.x / 0.24) ** 2)) / 0.018) ** 2)),
            )
        if xx < 0.26 and p.z > 0.095 and up(973) < p.y < up(815):
            q = surface.front(p.x, p.y)
            if q is not None:
                return mix(c, cavity, smoothstep(0.006, 0.028, q.z - p.z))
        return c

    paint(face, tint)
    face['fine'] = 4.35
    face['texture_scale'] = 1.5


def smile(surface):
    enamel = finish('enamel', 0xFFFAF2, 0.20, coat=0.75)
    inner = finish('tongue', 0xF16C70, 0.38)
    # A continuous arc follows the mouth, set behind the lip.
    arc = []
    for i in range(13):
        t = 0.82 * (i / 6 - 1)
        xx, yy = lip(t)
        arc.append(surface.front(xx, yy) + Vector((0, -0.006, -0.063)))
    teeth = tube(arc, 0.031, enamel, lambda t: 0.52 + 0.48 * math.sin(t * math.pi) ** 0.6, around=24, steps=3)
    teeth.name = 'smile'
    teeth['fine'] = 1.9
    ball(surface.front(0.015, up(931)) - Vector((0, 0, 0.092)), (0.106, 0.027, 0.046), inner).name = 'tongue'


def eyes_and_ears(surface):
    white = finish('eye white', 0xFFFDFC, 0.22, coat=1)
    iris = finish('warm brown', 0x633517, 0.21, coat=1)
    shine = finish('glint', 0xFFFFFF, 0.10, coat=1, glow=0.27)
    brow_mat = finish('brow', 0x60311D, 0.49)
    lash = finish('rim', 0x361D16, 0.44)
    for s in (-1, 1):
        # Curved whites with a separate brown iris, pupil and two inlaid highlights.
        origin = surface.front(s * 0.225, up(630))
        yaw = s * 0.287
        rot = (0, yaw, 0)
        local = Matrix.Rotation(yaw, 3, 'Y')

        def eye_part(label, at, size, mat, detail=40, fine=1.65):
            o = ball(origin + local @ Vector(at), size, mat, rot=rot, detail=detail)
            o.name = label
            o['fine'] = fine
            o['texture_scale'] = 1.65
            return o

        radii = (0.140, 0.127, 0.074)
        inset = 0.032
        eye = eye_part('eye', (0, 0, -inset), radii, white, 56)

        def zcornea(dx, dy):
            return -inset + radii[2] * math.sqrt(max(0, 1 - (dx / radii[0]) ** 2 - (dy / radii[1]) ** 2))

        # Both shells follow the cornea. Turn their rims inward to close the edge.
        def lens(label, material, rx, ry, height):
            rows = []
            for r, d in [
                (0.04, 0),
                (0.3, 0),
                (0.55, 0),
                (0.72, 0),
                (0.85, 0),
                (0.93, 0),
                (0.977, -0.0006),
                (1, -0.002),
                (0.995, -0.006),
                (0.95, -0.016),
                (0.3, -0.024),
            ]:
                row = []
                for a in angles(60):
                    dx = -s * 0.013 + rx * r * math.cos(a)
                    dy = -0.003 + ry * r * math.sin(a)
                    dz = zcornea(dx, dy) + height + d - 0.0015 * r * r
                    row.append(origin + local @ Vector((dx, dy, dz)))
                rows.append(row)
            o = shell(rows, material, label)
            o['fine'] = 2.0
            o['texture_scale'] = 1.85

        lens('iris', iris, 0.086, 0.095, 0.006)
        lens('pupil', black, 0.058, 0.067, 0.011)
        for x0, y0, r in [(0.024, 0.031, 0.019), (-0.027, -0.037, 0.009)]:
            dx = x0 - s * 0.013
            eye_part('glint', (dx, y0, zcornea(dx, y0) + 0.011), (r, r * 1.1, 0.008), shine, 28)
        upper_lid(origin, surface, Skin(eye), lash)
        points = [(0.105, 0.150), (0.165, 0.177), (0.228, 0.186), (0.299, 0.173), (0.357, 0.132)]
        brow = tube(
            [surface.front(s * xx, origin.y + yy + s * 0.007, 0.009) for xx, yy in points],
            0.019,
            brow_mat,
            lambda t: (0.22 + 0.83 * math.sin(t * math.pi) ** 0.6) * (1.22 - 0.41 * t),
            around=20,
            steps=7,
        )
        brow.name = 'brow'
        brow['fine'] = 1.7
        ear(s, linear(SKIN), linear(BLUSH_FACE))


def upper_lid(origin, surface, globe, lash):
    # Bisect each ray to find where the curved white meets the cheek or brow.
    lid = []
    for j in range(23):
        a = math.pi * (j / 22)
        lo, hi = 0.17, 1.3
        for _ in range(12):
            t = (lo + hi) * 0.5
            xx = origin.x + 0.143 * math.cos(a) * t
            yy = origin.y + 0.117 * math.sin(a) * t + 0.003
            outer = surface.front(xx, yy)
            ballpoint = globe.front(xx, yy)
            if ballpoint is not None and ballpoint.z > outer.z:
                lo = t
            else:
                hi = t
        lid.append(Vector((xx, yy, outer.z + 0.004)))
    tube(lid, 0.015, lash, lambda t: 0.25 + 0.75 * math.sin(t * math.pi) ** 0.7, around=16, steps=3).name = 'lid'


def ear(s, tone, rose):
    # Open, scooped ears that stick out level with the eyes.
    levels = [
        (2, -47),
        (55, -38),
        (89, -2),
        (98, 27),
        (96, 50),
        (83, 66),
        (66, 72),
        (56, 62),
        (50, 37),
        (39, 23),
        (20, 24),
        (2, 27),
    ]
    rows = []
    pigment = []
    for radius, depth in smooth_line(levels, 5):
        row = []
        for a in angles(60):
            y = radius * 1.23 * math.sin(a)
            w = radius * math.cos(a) * (1 + 0.13 * math.sin(a)) + 0.21 * y
            row.append((s * (332 + w * 0.77 + depth * 0.638) * DOT, up(729 - y), deep(48 + w * 0.638 - depth * 0.77)))
            pigment.append(mix(tone, rose, 0.085 + 0.48 * smoothstep(66, 26, radius) * smoothstep(-8, 18, depth)))
        rows.append(row)
    o = shell(rows, skin, 'ear')
    attr = o.data.color_attributes.new('paint', 'FLOAT_COLOR', 'POINT')
    attr.data.foreach_set('color', [v for rgb in pigment for v in (*rgb, 1)])
    o['fine'] = 1.9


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
    around = 416
    a = np.linspace(0, 2 * math.pi, around, endpoint=False)
    end = np.interp(np.degrees(np.arccos(np.cos(a))), *edge.T)
    for t in np.linspace(0, 1, 176):
        y = 55 + (end - 55) * t ** 1.6
        sweep = 0.046 * np.sin(y * 0.015 + a * 3) + 0.115 * np.cos(y * 0.006 + a)
        phase = 12 * (a + sweep * ease(62, 305, y)) + 0.52 * np.sin(7 * a + y * 0.014)
        group = (0.5 + 0.5 * np.cos(phase)) ** 0.48
        groove = np.cos(phase * 4 + np.sin(phase + 3 * a))
        grain = np.cos(phase * 11 + np.sin(2 * phase) + 5 * a)
        y += (31 * group - 7) * t ** 10
        w, front, back = [np.interp(y, cuts[:, 0], column) for column in cuts.T[1:]]
        delta = (29 * group + 0.25 * groove + 5 * np.sin(5 * a + y / 120) - 35 * t ** 52) * ease(55, 160, y)
        x = (w * 1.041 + delta) * np.sin(a)
        z = (front + back) / 2 - ((back - front) / 2 + delta) * np.cos(a)
        rows.append([Vector(p) for p in zip(x * DOT, up(y), deep(z))])
        colors.extend(0.12 + 0.36 * group + 0.012 * groove + 0.008 * grain + 0.082 * np.cos(4 * a + y / 118))
    rows.append([Vector((p.x * 0.69, p.y + 0.076, (p.z + 0.3) * 0.64 - 0.3)) for p in rows[-1]])
    rows.append([Vector((0.06 * math.sin(a), up(400), -0.3 + 0.06 * math.cos(a))) for a in angles(around)])
    hair_color(shell(rows, hair, 'waves'), colors + [0] * (2 * around))
    for phase, stroke in LOCKS:
        lock([(x * 1.036, y, z, r * 1.12) for x, y, z, r in stroke], phase)
    for phase, stroke in SIDES:
        for side in (-1, 1):
            lock([(side * x * 1.043, y, z, w * 1.28) for x, y, z, w in stroke], phase + side)


def lock(stroke, phase):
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
        for a in angles(48):
            t = i / len(path)
            groove = 15 * a + 1.1 * math.sin(3 * a + t * 4 + phase)
            stripe = math.cos(groove)
            relief = 0.009 * math.cos(5 * a + 4 * t)
            row.append(p + (across * math.sin(a) + out * 0.66 * math.cos(a)) * DOT * max(1, size) * (1 + relief))
            colors.append(0.32 + 0.23 * math.cos(a) + 0.12 * math.sin(phase * 15) + 0.015 * stripe + 0.015 * math.cos(a * 36 + 2 * t + math.sin(6 * a)))
        rows.append(row)
    hair_color(shell(rows, hair, 'lock'), colors)


# Color phase and points from root to tip. The last value in each point is its half width.
LOCKS = [
    # Loose strands on the forehead and the tiny upturned hook.
    (0, [(-40, 204, -364, 30), (-44, 260, -400, 63), (-76, 332, -426, 46), (-116, 401, -426, 26), (-154, 453, -395, 3)]),
    (2, [(49, 260, -393, 29), (102, 329, -424, 26), (133, 399, -416, 21), (120, 451, -418, 17), (85, 482, -425, 11), (47, 480, -426, 6), (19, 467, -424, 1)]),
    # Layered sweep to the right.
    (4, [(33, 191, -313, 34), (95, 243, -393, 77), (162, 309, -392, 68), (222, 399, -362, 58), (266, 461, -320, 29), (309, 489, -275, 2)]),
    (5, [(-46, 98, -313, 28), (-92, 164, -420, 55), (-34, 240, -445, 71), (94, 290, -451, 58), (188, 327, -429, 37), (246, 361, -387, 14), (298, 400, -313, 2)]),
    (6, [(-111, 229, -337, 32), (-72, 135, -384, 65), (33, 136, -412, 74), (140, 207, -433, 77), (222, 248, -374, 62), (307, 333, -293, 39), (348, 431, -258, 4)]),
    (7, [(-68, 123, -281, 29), (-29, 64, -249, 53), (55, 96, -310, 67), (168, 135, -317, 64), (270, 203, -245, 57), (355, 296, -211, 29), (398, 359, -162, 2)]),
    # Swept left from the crown.
    (9, [(10, 130, -259, 52), (-94, 172, -351, 90), (-152, 243, -373, 76), (-199, 293, -390, 43), (-218, 346, -354, 3)]),
    (10, [(-4, 107, -224, 44), (-108, 79, -225, 62), (-190, 129, -287, 75), (-247, 206, -314, 74), (-253, 282, -365, 56), (-222, 341, -365, 31), (-184, 374, -354, 3)]),
    (11, [(-123, 162, -230, 37), (-213, 228, -279, 56), (-272, 327, -309, 70), (-296, 410, -273, 45), (-318, 461, -249, 25), (-361, 471, -219, 2)]),
    (12, [(-99, 81, -148, 20), (-206, 130, -214, 62), (-320, 230, -212, 55), (-359, 334, -183, 45), (-345, 424, -191, 31), (-360, 486, -184, 3)]),
    # Short flyaways and the part.
    (15, [(39, 130, -153, 41), (110, 72, -149, 52), (208, 94, -143, 50), (282, 167, -86, 6)]),
    # The combed top crosses the seam at the crown.
    (20, [(-197, 124, -144, 32), (-151, 87, -184, 46), (-56, 59, -170, 53), (40, 71, -172, 52), (146, 126, -173, 33), (226, 202, -160, 3)]),
    (22, [(10, 90, -269, 31), (-49, 50, -179, 58), (-92, 59, -57, 66), (-111, 91, 93, 67), (-161, 160, 219, 65), (-171, 214, 316, 29), (-224, 309, 340, 3)]),
    (23, [(-36, 86, -126, 35), (18, 49, -36, 72), (4, 80, 123, 79), (-26, 158, 266, 87), (-17, 239, 373, 61), (-51, 355, 446, 22), (-96, 421, 439, 3)]),
    (25, [(152, 111, -141, 45), (218, 130, -88, 52), (243, 144, 25, 76), (186, 176, 193, 64), (217, 249, 304, 70), (271, 355, 333, 44), (260, 473, 338, 3)]),
]

SIDES = [
    (0, [(160, 107, -135, 26), (245, 135, -70, 57), (294, 186, 54, 60), (291, 239, 176, 65), (323, 338, 252, 59), (337, 463, 244, 39), (297, 571, 240, 2)]),
    (2, [(253, 193, -173, 41), (324, 240, -98, 61), (372, 320, -32, 58), (395, 432, 48, 51), (378, 504, 52, 37), (343, 583, 17, 3)]),
    (4, [(291, 379, -245, 31), (340, 422, -210, 53), (358, 482, -135, 50), (323, 573, -103, 38), (303, 633, -109, 14), (294, 688, -134, 2)]),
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


def neck():
    # It belongs to the torso. It curves out into the jaw above and into the shoulders below,
    # around the axis that the head turns on, so the joint looks the same at every steering angle.
    sections = [
        (2.235, 0.262, -0.560, -0.040),
        (2.17, 0.246, -0.546, -0.056),
        (2.11, 0.222, -0.526, -0.080),
        (2.05, 0.206, -0.512, -0.096),
        (1.99, 0.206, -0.512, -0.094),
        (1.93, 0.220, -0.526, -0.078),
        (1.87, 0.242, -0.540, -0.046),
        (1.80, 0.262, -0.530, -0.004),
        (1.70, 0.262, -0.460, 0.026),
        (1.605, 0.240, -0.400, 0.024),
        (1.528, 0.200, -0.354, -0.002),
        (1.44, 0.14, -0.308, -0.052),
    ]
    chest = shell(
        [
            [(rx * math.sin(a), y, (front + back) / 2 + (front - back) * math.cos(a) / 2) for a in angles(60)]
            for y, rx, back, front in smooth_line(sections, 5)
        ],
        skin,
        'neck',
    )
    chest['fine'] = 1.5
    return chest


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
    chest = neck()
    paint(chest, lambda p, n: mix(tone, blush, 0.14 * smoothstep(1.86, 1.54, p.y)))
    on = Skin(jacket)
    # One band goes around the nape and crosses over the chest, the left side over the right one.
    side_of = lambda x, lift: [Vector((x * 0.2, 1.935, -0.49)), Vector((x * 0.272, 1.91, -0.31)), Vector((x * 0.24, 1.82, -0.1))] + [on.front(x * a, b, lift) for a, b in ((0.15, 1.62), (0.02, 1.42), (-0.15, 1.22))]
    ribbon(side_of(-1, 0.03)[::-1] + [Vector((0, 1.945, -0.57))] + side_of(1, 0.065), 0.17, 0.07, lapel, lambda p: p - Vector((0, p.y - 0.08, -0.38)))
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
