"""Arthur: a judo fighter in a white uniform with a blue belt, in a kart dressed like him. Run with Blender: blender -b -P art/arthur.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from hero import *
from mathutils.bvhtree import BVHTree

SKIN, BLUSH, LIP, THROAT = 0xF8C39B, 0xF0967C, 0xEE8477, 0x8E2C38
HAIR, LOCK, BROW = 0x5C3517, 0x74461F, 0x86603F
WHITE, COLLAR, BLUE, SUN, INK = 0xF6F8FD, 0xDFE5F2, 0x1F5FE0, 0xE8332A, 0x17171D
BAMBOO, KNOT, LIME = 0xC9D45A, 0x7F9A2C, 0xC6FF1A


def materials():
    global skin, hair, brow, lips, enamel, lash, white, black, brown, cloth, lapel, belt, hull_paint, trim, sun, door, lamp, night, bamboo, knot, rubber, tread, dark, seat, metal
    skin = finish('skin', SKIN, 0.45, subsurface=0.25, painted=True)
    hair = finish('hair', HAIR, 0.5, painted=True)
    brow = finish('brow', BROW, 0.55)
    lips = finish('lips', LIP, 0.5)
    lash = finish('lash', 0x35201A, 0.5)
    enamel = finish('enamel', 0xFFF8EC, 0.2, coat=0.8, glow=0.4)  # Or the shade of the mouth would turn the teeth gray.
    white = finish('white', 0xFFFFFF, 0.15, coat=1)
    black = finish('black', 0x17121A, 0.1, coat=1)
    brown = finish('brown', 0x4A2F22, 0.1, coat=1)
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
# The head was measured over a drawing of it from the front, the side and the back, in points that go down from the
# top. These turn a place on the drawing into meters.
DOT, NECK = 0.0026, 328
up = lambda y: 1.83 + (667 - y) * DOT
deep = lambda z: -0.3 + (NECK - z) * DOT
angles = lambda n: [2 * math.pi * i / n for i in range(n)]
# Slices of the face: height, half the width, the front and the back.
FACE = [(648, 12, 168, 190), (643, 56, 132, 235), (631, 88, 118, 275), (612, 115, 112, 310), (585, 140, 106, 345), (555, 161, 99, 390), (525, 177, 92, 430), (490, 188, 87, 470), (455, 190, 85, 500), (415, 188, 84, 530), (370, 184, 75, 548), (320, 178, 69, 555), (260, 168, 74, 550), (200, 146, 96, 520), (150, 112, 140, 470), (110, 62, 215, 420), (95, 15, 290, 350)]

# Soft hills and valleys of each half of the face: across, height, how wide, how tall and how far out.
RELIEF = [(112, 512, 56, 46, 20), (0, 562, 72, 40, 13), (84, 422, 50, 40, -8)]  # Cheeks, the mouth and the eyes.

# The smile, drawn over a close picture of it, from the middle to one corner. Its lines, from the top: where the upper
# lip starts, where it ends, where the lower lip starts and where it ends.
SMILE = [
    [(0, 292), (100, 284), (200, 268), (300, 244), (405, 219)],
    [(0, 318), (100, 311), (200, 291), (300, 258), (405, 222)],
    [(0, 424), (100, 415), (200, 382), (300, 321), (405, 224)],
    [(0, 486), (100, 476), (200, 437), (300, 362), (405, 226)],
]
# Two large front teeth and smaller ones beside them, each apart from the next: where each starts and ends, and how low it goes.
TEETH = [(2, 122, 412), (125, 218, 388)]
SMILE_SIZE, SMILE_AT = 0.00052, 555  # Meters for each point of that picture, and the height of its middle on the face.
MOUTH_DEPTH, TEETH_DEPTH = 0.1, 0.02  # Meters behind the face.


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


def slice_(y, wide, front, back):
    ring, middle = [], (front + back) / 2 + 30 * (1 - smoothstep(480, 640, y))
    for a in angles(160):
        c, reach = math.cos(a), (middle - front) if math.cos(a) > 0 else (back - middle)
        x, z = wide * math.sin(a), middle - reach * c
        for cx, cy, wide_, tall, out in RELIEF if c > 0 else ():
            z -= out * smoothstep(0, 0.4, c) * math.exp(-((abs(x) - cx) / wide_) ** 2 - ((y - cy) / tall) ** 2)
        ring.append(Vector((x * DOT, up(y), deep(z))))
    return ring


def ear(s, tone, blush):
    """A large ear that stands out, with a rolled rim."""
    rim = [(-0.106, 0.043), (-0.089, 0.144), (-0.025, 0.198), (0.062, 0.186), (0.118, 0.11), (0.122, 0.008), (0.082, -0.108), (0.012, -0.186), (-0.055, -0.181)]
    clay = [ball((0, 0.011, -0.027), (0.149, 0.215, 0.059)), ball((-0.028, -0.151, 0.004), (0.089, 0.081, 0.066)), tube([(x, y, 0.021) for x, y in rim], 0.034, steps=4), tube([(0.01, 0.13, 0.004), (0.058, 0.076, 0.017), (0.05, 0.006, 0.013), (0.005, -0.075, 0.016)], 0.025), ball((-0.09, -0.033, 0.018), (0.04, 0.05, 0.04))]
    o = fuse(clay, skin, 0.007, 12, 'ear')
    paint(o, lambda p, n: mix(tone, blush, 0.12 + 0.5 * math.exp(-((p.x + 0.022) / 0.093) ** 2 - (p.y / 0.125) ** 2)))
    o.data.transform(Matrix.Translation((s * 0.545, up(446), deep(368))) @ Matrix.Rotation(s * 0.85, 4, 'Y') @ Matrix.Rotation(-s * 0.2, 4, 'Z') @ Matrix.Scale(1.0, 4) @ Matrix.Scale(s, 4, (1, 0, 0)))
    if s < 0:
        o.data.flip_normals()


def solid(loops, material=None):
    """A closed piece through loops of points, whichever way they turn."""
    o = shell(loops, material, 'solid')
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(o.data)
    bm.free()
    return o


def smile(face, surface):
    """Opens the mouth in the face. The lips roll into it, and the teeth stand well behind them."""
    lines = [smooth_line([(-x, y, 0) for x, y in reversed(line[1:])] + [(x, y, 0) for x, y in line], 12) for line in SMILE]

    def height(k, x):
        for a, b in zip(lines[k], lines[k][1:]):
            if x <= b.x:
                return a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x)
        return lines[k][-1].y
    at = lambda x, y, out: surface.front(x * SMILE_SIZE, up(SMILE_AT) - (y - 340) * SMILE_SIZE, out)
    full = lambda x: max(0, 1 - (x / 405) ** 2) ** 0.6
    across = lambda half, n: [half * math.sin(math.pi / 2 * (i / n - 1)) for i in range(2 * n + 1)]

    # The hollow is taller inside than at the lips.
    hollow, depths = [], (0.05, 0, -0.008, -0.016, -0.024, -0.034, -0.05, -0.07, -MOUTH_DEPTH)
    for x in across(388, 36):
        room = lambda d: 22 * full(x) * smoothstep(0.014, 0.034, -d)
        hollow.append([at(x, height(1, x) - room(d), d) for d in depths] + [at(x, height(2, x) + room(d), d) for d in reversed(depths)])
    carve(face, [solid(hollow)])
    assert Skin(face).front(0, up(SMILE_AT) - 0.02).z < at(0, 380, -0.05).z, 'the mouth did not open'

    steps = [i / 12 for i in range(13)]
    for inner, outer, swell in ((1, 0, 0.007), (2, 3, 0.022)):
        rows = []
        for x in across(403, 36):
            edge = height(inner, x) + (4 if inner == 1 else -4) * full(x)
            out = lambda t: 0.001 + full(x) * (swell * math.sin(math.pi * min(1, 0.15 + 0.85 * t)) ** 0.7 - 0.016 * max(0, 1 - t / 0.25) ** 2)
            front = [at(x, edge + (height(outer, x) - edge) * t, out(t)) for t in steps]
            rows.append(front + [q - Vector((0, 0, 0.012)) for q in reversed(front)])
        solid(rows, lips)['fine'] = 3

    # Few, thick and round teeth. The whole row of the picture looked like dentures at this size.
    for start, end, low in TEETH:
        middle, half = (start + end) / 2, (end - start) / 2
        for s in (-1, 1):
            rows = []
            for i in range(21):
                u = 0.995 * math.sin(math.pi / 2 * (i / 10 - 1))
                x = middle + half * u
                top = height(1, x) - 14 * full(x)
                bottom = top + (low - top) * (1 - abs(u) ** 8) ** 0.3
                back = TEETH_DEPTH + 0.035 * (x / 260) ** 2
                front = [at(s * x, top + (bottom - top) * t, 0.01 * (1 - u ** 6) * (1 - max(0, t - 0.6) ** 2 * 5) - back) for t in steps]
                rows.append(front + [q - Vector((0, 0, 0.022)) for q in reversed(front)])
            solid(rows, enamel)['fine'] = 8


def head():
    base = shell([slice_(*r) for r in smooth_line(FACE, 8)], None, 'skull')
    # A round nose that points forward.
    clay = [base, tube([(0, up(440), deep(110)), (0, up(468), deep(98)), (0, up(490), deep(84))], 0.044, None, lambda t: 0.8 + 0.4 * t, around=20, steps=5), ball((0, up(497), deep(74)), (0.068, 0.058, 0.066))]
    for s in (-1, 1):
        clay.append(ball((s * 0.058, up(505), deep(88)), (0.038, 0.034, 0.04)))
    face = fuse(clay, skin, 0.01, 22, 'face')
    face['fine'] = 5
    smooth = Skin(face)
    tone, blush = linear(SKIN), linear(BLUSH)

    def color(p, n):
        rosy = lambda cx, cy, sx, sy: math.exp(-((abs(p.x) - cx) / sx) ** 2 - ((p.y - cy) / sy) ** 2)
        if abs(p.x) < 0.24 and up(602) < p.y < up(525):
            inside = smooth.front(p.x, p.y).z - p.z
            if 0.004 < inside < MOUTH_DEPTH + 0.02:
                return mix(linear(LIP), linear(THROAT), smoothstep(0.004, 0.02, inside))
        return mix(tone, blush, (0.6 * rosy(0.31, up(505), 0.12, 0.09) + 0.3 * rosy(0, up(505), 0.09, 0.06)) * (p.z > -0.1))
    smile(face, smooth)
    paint(face, color)
    paint(tube([(0, 1.62, -0.31), (0, 1.8, -0.31), (0, 2.1, -0.36)], 0.235, skin, None, around=40, steps=4), lambda p, n: tone)

    for s in (-1, 1):
        ear(s, tone, blush)
        at = lambda x, y, out=0.0: smooth.front(s * x, y, out)
        cx, cy, w, tall = 0.218, up(420), 0.134, 0.122
        eye, yaw = at(cx, cy), s * 0.42
        white_of_eye = ball(eye - Vector((s * 0.012, 0, 0.028)), (w, tall, 0.066), white, rot=(0, yaw, 0), detail=48)
        white_of_eye['fine'] = 3
        dome = Skin(white_of_eye)

        def disk(x, y, r, lift, material):
            """A round piece that lies on the eye."""
            rings = [[dome.front(x + r * i / 8 * math.sin(a), y + r * i / 8 * math.cos(a), lift) for a in angles(40)] for i in range(1, 9)]
            shell(rings + [[p - Vector((0, 0, 0.03)) for p in rings[-1]]], material, 'disk')['fine'] = 4
        x, y = s * (cx - 0.012), cy - 0.002
        disk(x, y, 0.09, 0.004, brown)
        disk(x, y, 0.056, 0.007, black)
        disk(x + 0.03, y + 0.037, 0.025, 0.011, white)
        disk(x - 0.03, y - 0.035, 0.012, 0.009, white)
        # The lid and the lashes follow the top of the eye.
        rim = lambda k, a: (cx - 0.012 + math.cos(a) * w * k * 0.9, cy + math.sin(a) * tall * k * 0.9)
        arc = [math.radians(d) for d in (172, 150, 125, 100, 75, 50, 28, 8)]
        lid = tube([at(*rim(1.13, a), -0.004) for a in arc], 0.026, skin, lambda t: 0.35 + 0.65 * math.sin(math.pi * t), around=14, steps=5)
        lid['fine'] = 3
        paint(lid, lambda p, n: mix(tone, blush, 0.12))
        tube([at(*rim(1.0, a), 0.014) for a in arc], 0.0105, lash, lambda t: 0.3 + 0.65 * min(1, t * 1.6) * (1 - 0.5 * t ** 4), around=10, steps=5)
        tube([at(x, y, -0.004) for x, y in ((0.125, up(347)), (0.195, up(337)), (0.28, up(340)), (0.35, up(356)))], 0.021, brow, lambda t: (0.85 + 0.25 * math.sin(math.pi * min(1, t * 1.3))) * (1 - 0.65 * t ** 3), around=14, steps=5)


# ---------- Hair ----------
# The outside of the hair: height, half the width, the front and the back.
HAIR_SHAPE = [(24, 18, 300, 360), (32, 62, 250, 412), (45, 88, 228, 442), (60, 112, 198, 478), (80, 140, 161, 503), (100, 163, 134, 532), (120, 184, 113, 553), (140, 200, 92, 568), (160, 212, 78, 579), (180, 220, 68, 587), (200, 227, 61, 596), (220, 231, 56, 602), (260, 233, 53, 610), (300, 230, 55, 611), (340, 222, 58, 602), (380, 210, 62, 588), (420, 197, 66, 572), (460, 190, 70, 548), (500, 176, 74, 520), (540, 158, 82, 492), (590, 136, 95, 466)]
# How low the hair goes, from the forehead around to the nape.
HAIRLINE = [(0, 212), (9, 238), (25, 238), (45, 250), (62, 325), (72, 405), (80, 438), (87, 415), (95, 368), (104, 380), (113, 520), (128, 562), (180, 570)]
# Every lock was drawn over the picture, from its root to its tip, with half its width at the end.
FRONT = [
    [(620, 110), (740, 190), (830, 275), (900, 350), (930, 400), 46], [(700, 80), (800, 150), (880, 235), (925, 320), 42],
    [(780, 320), (850, 385), (905, 450), (915, 520), (880, 545), 40], [(410, 120), (320, 180), (240, 260), (195, 350), (180, 450), (195, 560), 48],
    [(400, 220), (345, 330), (265, 420), (240, 490), (262, 570), (300, 575), 50], [(470, 240), (440, 350), (420, 430), (440, 510), (510, 545), (580, 512), 50],
    [(500, 190), (560, 280), (645, 350), (670, 430), (615, 490), (530, 465), 50], [(520, 110), (630, 190), (700, 280), (760, 355), (850, 350), 52],
    [(710, 390), (790, 430), (850, 480), (850, 540), (797, 535), 40], [(410, 440), (330, 465), (300, 530), (335, 590), (292, 612), 34],
    [(505, 135), (435, 160), (415, 225), (440, 290), 40], [(560, 70), (500, 60), (430, 85), (380, 125), 40], [(520, 75), (600, 50), (680, 80), (740, 120), 40],
]
SIDE = [
    [(380, 490), (480, 530), (550, 590), (590, 640), 46], [(420, 520), (460, 600), (515, 680), (515, 765), 44], [(640, 460), (740, 540), (755, 650), (800, 740), (760, 850), (700, 960), 50],
    [(850, 590), (890, 700), (840, 820), (780, 920), (740, 995), 46], [(890, 270), (950, 380), (930, 500), (880, 600), (910, 700), 46], [(780, 190), (860, 300), (890, 400), (830, 500), (815, 600), 50],
    [(520, 360), (620, 420), (700, 480), (715, 580), 46], [(650, 160), (660, 250), (750, 320), (800, 410), (770, 510), (790, 630), 50], [(230, 390), (290, 430), (335, 480), (320, 545), (272, 530), 38],
    [(270, 180), (245, 270), (280, 345), (380, 390), (480, 440), (550, 530), 52], [(510, 170), (510, 265), (580, 340), (670, 365), (730, 405), 46], [(470, 120), (405, 200), (420, 290), (480, 370), (500, 410), 50],
    [(520, 85), (580, 140), (605, 210), (625, 275), 42], [(700, 100), (800, 160), (870, 230), (900, 290), 44], [(980, 320), (1015, 450), (985, 580), (940, 700), (890, 800), 46],
]
BACK = [
    [(180, 330), (160, 450), (180, 570), (215, 690), 46], [(920, 430), (915, 560), (880, 690), 44], [(250, 600), (290, 720), (360, 830), (405, 985), 46], [(850, 560), (835, 680), (755, 780), (705, 870), (692, 985), 46],
    [(390, 560), (350, 660), (400, 760), (455, 860), (470, 995), 48], [(480, 620), (450, 700), (500, 800), (535, 870), 42], [(520, 400), (480, 480), (560, 560), (605, 650), (550, 740), (520, 810), (555, 900), (545, 1005), 50],
    [(700, 370), (690, 470), (780, 540), (780, 630), (700, 760), (640, 860), (625, 998), 48], [(280, 340), (260, 430), (300, 520), (322, 580), (297, 650), 42], [(810, 260), (870, 370), (855, 480), (800, 580), 44],
    [(350, 290), (335, 420), (420, 530), 42], [(790, 210), (885, 320), (930, 430), 42], [(660, 200), (690, 290), (610, 380), (590, 480), (690, 560), (755, 640), (742, 690), 48],
    [(600, 190), (580, 280), (530, 340), (503, 405), 40], [(540, 180), (500, 270), (400, 300), (380, 400), (450, 500), (472, 580), (442, 650), 48], [(600, 180), (700, 200), (762, 280), (755, 380), (768, 440), 42],
    [(500, 175), (420, 185), (345, 220), (300, 290), (295, 340), 42], [(460, 160), (370, 140), (280, 185), (210, 265), 42], [(500, 155), (480, 90), (420, 70), (350, 125), 38],
    [(540, 140), (560, 70), (640, 60), (715, 105), 38], [(760, 110), (850, 190), (920, 285), 40], [(530, 165), (600, 112), (690, 130), (760, 190), (782, 235), 44],
]
PICTURE = 1.719  # Points of the pictures for each point of the measures.


def outside(y):
    """Half the width of the hair at a height, and how far it goes ahead of the neck and behind it."""
    for a, b in zip(HAIR_SHAPE, HAIR_SHAPE[1:]):
        if y <= b[0]:
            t = max(0, (y - a[0]) / (b[0] - a[0]))
            wide, front, back = (p + (q - p) * t for p, q in zip(a[1:], b[1:]))
            break
    else:
        _, wide, front, back = HAIR_SHAPE[-1]
    return wide, NECK - front, back - NECK


def on_hair(view, x, y):
    """Where a point of a picture lies on the hair."""
    x, y = x / PICTURE, max(25, y / PICTURE)
    wide, ahead, behind = outside(y)
    if view == 'side':
        z = NECK - x
        c = max(-0.985, min(0.985, z / (ahead if z > 0 else behind)))
        return Vector((wide * math.sqrt(1 - c * c) * DOT, up(y), deep(NECK - z)))
    s = max(-0.985, min(0.985, (x - 323) / wide))
    c = math.sqrt(1 - s * s)
    return Vector((s * wide * DOT, up(y), deep(NECK - ahead * c))) if view == 'front' else Vector((-s * wide * DOT, up(y), deep(NECK + behind * c)))


def lock(points, half, color, flip=1):
    """A thick lock that swells after the root and ends in a point."""
    rows, path = [], smooth_line(points, 6)
    n = len(path) - 1
    for i, p in enumerate(path):
        t = i / n
        way = (path[min(n, i + 1)] - path[max(0, i - 1)]).normalized()
        out = Vector((p.x * 1.1, (p.y - 2.78) * 0.9, (p.z + 0.3) * 0.75)).normalized()
        across = way.cross(out).normalized()
        out = across.cross(way)
        w = half * (0.4 + 0.6 * smoothstep(0, 0.3, t)) * (1 - 0.88 * smoothstep(0.5, 1, t) ** 1.3)
        middle = p - out * half * 0.25
        rows.append([Vector(((q := middle + across * w * math.sin(a) + out * w * 0.8 * (1 + 0.07 * math.cos(6 * a)) * math.cos(a)).x * flip, q.y, q.z)) for a in angles(24)])
    o = shell(rows, None, 'lock')
    if flip < 0:
        o.data.flip_normals()
    o['color'] = color
    return o


def waves():
    line = lambda a: next(p + (q - p) * (d - c) / (e - c) for (c, p), (e, q) in zip(HAIRLINE, HAIRLINE[1:]) if (d := min(180, abs(math.degrees(math.atan2(math.sin(a), math.cos(a)))))) <= e)

    def under(a, y, thick):
        wide, ahead, behind = outside(y)
        c = math.cos(a)
        return Vector(((max(4, wide - thick)) * math.sin(a) * DOT, up(y + thick * 0.5), deep(NECK - c * max(4, (ahead if c > 0 else behind) - thick))))
    cap = [[under(a, 26 + (line(a) - 26) * (i / 40) ** 1.6, 13) for a in angles(120)] for i in range(41)]
    cap += [[under(a, line(a) - 6, 50) for a in angles(120)], [Vector((0.05 * math.sin(a), up(200), -0.3 + 0.05 * math.cos(a))) for a in angles(120)]]
    made = [shell(cap, None, 'cap')]
    made[0]['color'] = HAIR
    k = 0
    for view, drawn in (('side', SIDE), ('back', BACK), ('front', FRONT)):
        for *points, half in drawn:
            k += 1
            for flip in ((1, -1) if view == 'side' else (1,)):
                made.append(lock([on_hair(view, *p) for p in points], half / PICTURE * DOT * 1.12, LOCK if k % 3 == 0 else HAIR, flip))
    # Each lock keeps its color after they melt together.
    colors = [linear(o['color']) for o in made for _ in o.data.polygons]
    points, faces = [], []
    for o in made:
        faces += [[len(points) + v for v in p.vertices] for p in o.data.polygons]
        points += [v.co.copy() for v in o.data.vertices]
    tree = BVHTree.FromPolygons(points, faces)
    o = fuse(made, hair, 0.009, 4, 'hair')

    def color(p, n):
        around = [colors[i] for _, _, i, _ in tree.find_nearest_range(p, 0.02)] or [colors[tree.find_nearest(p)[2]]]
        return [sum(c) / len(around) for c in zip(*around)]
    paint(o, color)
    o['fine'] = 1.6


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
    paint(chest, lambda p, n: mix(tone, blush, 0.35))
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

    run('arthur', materials, [(kart, 'kart'), (jacket_back, 'kart'), (wheels, 'wheels'), (head, 'head'), (waves, 'head'), (body, 'body'), (raised_arm, 'raised'), (socket, 'kart')])
