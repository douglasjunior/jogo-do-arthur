"""Velocicar: a lean velociraptor in a red kart torn by claws. Run with Blender: blender -b -P art/velocicar.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from hero import *

SAND, DEEP, BROWN, BELLY = 0xCDA06C, 0xB58A58, 0x74492A, 0xF6E3BD
RED, STRIPE, NIGHT, ORANGE = 0xE5372F, 0x8A1A20, 0x33303F, 0xFF9A2E
WINE = 0x7A2230
# From the driver of the old game, which stood at the seat.
seat_ = lambda x, y, z: (x, y + 0.78, z - 0.35)


def materials():
    global hide, limbs, bone, tongue, throat, hull_paint, night, orange, lamp, claw, ivory, amber, black, white, rubber, tread, dark, metal, seat, steel, torn
    hide = finish('hide', SAND, 0.5, fuzz=0.15, bump=('scales', 0.06, 0.005), painted=True)
    limbs = finish('limbs', DEEP, 0.5, fuzz=0.15, bump=('scales', 0.05, 0.005))
    bone = finish('bone', BROWN, 0.45, bump=('noise', 0.03, 0.004))
    hull_paint = finish('hull', RED, 0.22, coat=0.8, painted=True)
    night = finish('night', NIGHT, 0.4, coat=0.3)
    orange = finish('orange', ORANGE, 0.25, coat=0.6)
    lamp = finish('violet', 0x2F8BFF, 0.15, coat=1, glow=0.6)  # What shines in the game.
    steel = finish('steel', 0xE9EDF4, 0.35, metal=0.5)
    torn = finish('torn', 0x4D0D12, 0.7)
    claw = finish('claw', 0x241A16, 0.25, coat=0.5)
    throat = finish('throat', 0x3A0E1A, 0.6)
    tongue = finish('tongue', 0xF0708A, 0.3, coat=0.4)
    ivory = finish('ivory', 0xFFF6DC, 0.25, coat=0.5)
    amber = finish('amber', 0xFFB81F, 0.12, coat=1)
    black = finish('black', 0x16131C, 0.08, coat=1)
    white = finish('white', 0xFFFFFF, 0.12, coat=1)
    rubber = finish('rubber', 0x24252E, 0.75, bump=('noise', 0.012, 0.004))
    tread = finish('tread', 0x565C74, 0.7, bump=('noise', 0.012, 0.003))
    dark = finish('dark', 0x23263A, 0.5)
    seat = finish('seat', 0x3C4260, 0.6, bump=('noise', 0.015, 0.003))
    metal = finish('metal', 0xB9C0CC, 0.25, metal=1)


# ---------- The kart ----------
def scratches(on, middle, along, across, way, lines, wide=0.036):
    """Claw marks on the bodywork: bare metal, hollow in the middle, inside a dark tear.
    Each line is (place across, beginning, end). way points into the surface."""
    middle, along, across, way = (Vector(v) for v in (middle, along, across, way))
    for k, (place, begin, end) in enumerate(lines):
        for material, grow, edge, deep in ((torn, 0.02, 0.003, 0.003), (steel, 0, 0.009, 0.004)):
            bm, rows = bmesh.new(), []
            for i in range(25):
                t = i / 24
                size = math.sin(math.pi * t) ** 0.7
                half = (wide + grow) * size * (0.9 + 0.25 * noise.noise(Vector((t * 9, k * 3.1, 0)))) + 0.001
                spot = middle + along * (begin - grow + (end - begin + 2 * grow) * t) + across * (place + 0.3 * (t - 0.5) + 0.02 * math.sin(t * 5 + k))
                row = [on.hit(spot + across * half * v - way * 0.5, way, edge if abs(v) == 1 else deep) for v in (-1, -0.4, 0.4, 1)]
                if all(row):
                    rows.append([bm.verts.new(p) for p in row])
            for a, b in zip(rows, rows[1:]):
                for j in range(3):
                    bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
            o = from_bmesh(bm, material, 'scratch')
            if sum(p.normal.dot(way) for p in o.data.polygons) > 0:
                o.data.flip_normals()


def kart():
    hull = fuse([
        loft([((0, 0.68, -1.82), 0.76, 0.24, 5), ((0, 0.69, -1.6), 0.96, 0.32, 5.5), ((0, 0.7, -0.9), 1.03, 0.34, 6), ((0, 0.7, 0.6), 1.03, 0.34, 6), ((0, 0.7, 1.2), 0.92, 0.34, 5.5), ((0, 0.7, 1.75), 0.84, 0.31, 5), ((0, 0.7, 1.9), 0.66, 0.24, 4.5)]),
        block((0, 0.99, 1.18), (1.62, 0.46, 1.3), r=0.12),
        block((0, 1.3, -1.12), (1.76, 1.2, 0.4), r=0.14),
        *[block((s * 0.9, 0.98, -0.16), (0.32, 0.64, 2.0), r=0.09) for s in (-1, 1)],
    ], hull_paint, 0.018, 4, 'hull')
    carve(hull, [block((0, 1.6, -0.12), (1.5, 1.5, 1.66), r=0.1)])
    red, shade, mark = linear(RED), linear(0xC92822), linear(STRIPE)

    def color(p, n):
        c = mix(shade, red, smoothstep(0.4, 0.8, p.y))
        # Stripes of an animal, short and sharp at both ends.
        u, v = (p.z, p.y) if abs(n.x) > 0.6 else (p.x, p.z) if n.y > 0.6 else (p.x, p.y)
        for i, (x, y) in enumerate(((-0.72, 0.62), (0.7, 0.7), (-0.75, 1.02), (0.78, 1.5), (-0.66, 1.46), (0.66, 1.05), (0.86, 0.5))):
            f = (u - x) / (0.24 + 0.05 * (i % 3))
            if abs(f) < 1:
                c = mix(c, mark, smoothstep(0.01, -0.01, abs(v - y - 0.05 * f) - 0.034 * (1 - f * f)))
        return c
    paint(hull, color)
    on = Skin(hull)
    scratches(on, (0, 1.2, 1.3), (0, 0, -1), (1, 0, 0), (0, -1, 0), ((-0.42, -0.34, 0.3), (-0.15, -0.44, 0.42), (0.13, -0.46, 0.4), (0.4, -0.34, 0.28)))
    scratches(on, (0, 1.3, -1.32), (0, 1, 0), (1, 0, 0), (0, 0, 1), ((-0.45, -0.18, 0.4), (-0.15, -0.24, 0.5), (0.15, -0.24, 0.48), (0.45, -0.2, 0.36)), 0.044)
    for s in (-1, 1):
        scratches(on, (s * 1.0, 0.84, 0.14), (0, 1, 0), (0, 0, 1), (-s, 0, 0), ((-0.42, -0.2, 0.26), (-0.17, -0.32, 0.36), (0.09, -0.32, 0.34), (0.35, -0.2, 0.24)), 0.034)
        block((s * 0.91, 1.315, -0.16), (0.38, 0.12, 1.78), night, r=0.05)
        # Off-road guards over the rear wheels, which end in claws.
        guard = [block((s * 1.31, 1.325, -1.08), (0.72, 0.13, 1.16), r=0.055), block((s * 1.31, 1.2, -1.78), (0.72, 0.13, 0.56), r=0.055, rot=(-0.6, 0, 0))]
        fuse(guard, night, 0.012, 4, 'guard')
        for x in (-0.22, 0, 0.22):
            tooth((s * 1.31 + x, 1.08, -1.95), 0.32, 0.075, ivory, (0, -0.25, -1), (0, -0.12, 0.02))
        # Side tubes.
        turn([(-0.48, 0), (-0.48, 0.09), (-0.45, 0.12), (0.45, 0.12), (0.48, 0.09), (0.48, 0)], orange, (s * 1.08, 0.46, 0.05), 'z', 32)
        # Exhausts.
        turn([(-1.6, 0.0), (-1.6, 0.2), (-2.2, 0.225), (-2.26, 0.225)], night, (s * 0.5, 0.72, 0), 'z', 48)
        turn([(-2.2, 0.19), (-2.2, 0.24), (-2.24, 0.262), (-2.34, 0.262), (-2.38, 0.24), (-2.38, 0.205), (-2.34, 0.188), (-2.1, 0.18)], orange, (s * 0.5, 0.72, 0), 'z', 48)
        turn([(-2.14, 0), (-2.14, 0.19)], black, (s * 0.5, 0.72, 0), 'z', 40)
        # Square headlights in a thick frame.
        frame = block((s * 0.52, 1.0, 1.8), (0.48, 0.46, 0.26), r=0.09)
        carve(frame, [block((s * 0.52, 1.0, 1.98), (0.33, 0.31, 0.3), r=0.05)])
        fuse([frame], night, 0.012, 3, 'frame')
        block((s * 0.52, 1.0, 1.84), (0.36, 0.34, 0.16), lamp, r=0.06)
    # The bumper is a paw with curved claws.
    bend = lambda x: -0.07 * x * x
    knuckles = [ball((x, 0.6, 2.1 + bend(x)), (0.13, 0.17, 0.17)) for s in (-1, 1) for x in (s * 1.02, s * 0.73, s * 0.44)]
    fuse([block((0, 0.56, 1.99), (2.5, 0.42, 0.42), r=0.14, shape=lambda x, y, z: (x, y, z - 0.45 * x * x)), *knuckles], night, 0.015, 5, 'bumper')
    for s in (-1, 1):
        for x in (1.02, 0.73, 0.44):
            tooth((s * x, 0.6, 2.22 + bend(x)), 0.34, 0.085, ivory, (0, -0.2, 1), (0, -0.16, -0.04))
    fuse([block((0, 1.36, -0.78), (1.1, 0.96, 0.22), r=0.1), block((0, 0.96, -0.4), (1.16, 0.22, 0.9), r=0.1)], seat, 0.025, 3, 'seat')
    block((0, 1.15, 0.74), (1.44, 0.28, 0.24), dark, r=0.1)
    block((0, 1.98, -1.72), (2.6, 0.16, 0.7), night, r=0.07, rot=(-0.1, 0, 0), shape=lambda x, y, z: (x, y * (1 if z > 0 else 0.7), z))
    for s in (-1, 1):
        block((s * 0.78, 1.46, -1.56), (0.18, 1.02, 0.34), night, r=0.06, rot=(0.12, 0, 0))


def wheels():
    """Claws point outward from the hub."""
    for x, z, r in ((1.25, 1.15, 0.5), (1.3, -1.15, 0.6)):
        for s in (-1, 1):
            at, w = (s * x, r, z), 0.24
            turn([(-w * 0.8, r * 0.6), (-w, r * 0.74), (-w, r * 0.88), (-w * 0.8, r * 0.95), (-w * 0.3, r * 0.965), (w * 0.3, r * 0.965), (w * 0.8, r * 0.95), (w, r * 0.88), (w, r * 0.74), (w * 0.8, r * 0.6)], rubber, at, around=72)
            for k in range(10):
                o = block((0, r * 0.955, 0), (w * 1.9, r * 0.1, r * 0.24), tread, r=0.03, steps=3)
                o.data.transform(Matrix.Translation(at) @ Matrix.Rotation(2 * math.pi * k / 10, 4, 'X'))
            out = lambda d: s * d * w
            turn([(out(0.5), 0), (out(0.86), r * 0.2), (out(0.9), r * 0.5), (out(1.05), r * 0.6), (out(1.05), r * 0.69), (out(0.96), r * 0.74), (out(0.5), r * 0.74)], orange, at)
            for k in range(5):
                a = 2 * math.pi * k / 5
                way = Vector((0, math.cos(a), math.sin(a)))
                side_ = Vector((0, -math.sin(a), math.cos(a)))
                tooth(Vector(at) + Vector((out(0.93), 0, 0)) + way * r * 0.16, r * 0.42, r * 0.115, claw, way, side_ * r * 0.09)
            turn([(out(0.6), 0), (out(0.6), r * 0.25), (out(1.0), r * 0.24), (out(1.14), r * 0.18), (out(1.16), 0)], claw, at)
            turn([(out(1.1), 0), (out(1.1), r * 0.12), (out(1.22), r * 0.1), (out(1.24), 0)], orange, at, around=32)
        tube([(-x + 0.1, r, z), (x - 0.1, r, z)], 0.07, dark)


# ---------- The velociraptor ----------
# Slices of the deep snout and of the strong jaw: depth, bottom, top and half of the width.
SNOUT = [(0, -0.08, 0.56, 0.43), (0.35, -0.12, 0.55, 0.375), (0.62, -0.14, 0.5, 0.325), (0.86, -0.14, 0.45, 0.285), (1.02, -0.1, 0.39, 0.235), (1.12, -0.02, 0.3, 0.14), (1.155, 0.08, 0.2, 0.02)]
# The jaw hangs from the cheek.
drop = lambda z: 0.16 * max(0, z - 0.1)
JAW = [(z, low - drop(z), high - drop(z), wide) for z, low, high, wide in ((0, -0.58, -0.2, 0.37), (0.35, -0.55, -0.26, 0.325), (0.62, -0.51, -0.27, 0.28), (0.84, -0.47, -0.27, 0.22), (0.95, -0.42, -0.29, 0.13), (0.99, -0.36, -0.32, 0.02))]
# Teeth: depth and length outside the gum. Every third one is a fang.
UPPER = [(0.34, 0.07), (0.45, 0.08), (0.56, 0.12), (0.67, 0.08), (0.775, 0.085), (0.88, 0.14), (0.975, 0.085)]
LOWER = [(0.4, 0.06), (0.505, 0.065), (0.61, 0.1), (0.715, 0.065), (0.82, 0.1)]


def sliced(rows, material=None, square=2.5):
    return loft([(h(0, (b + t) / 2, z), w, (t - b) / 2, square) for z, b, t, w in rows], material)


def between(rows, z):
    a, b = next((a, b) for a, b in zip(rows, rows[1:]) if a[0] <= z <= b[0])
    f = (z - a[0]) / (b[0] - a[0])
    return [p + (q - p) * f for p, q in zip(a, b)]


# The nape, from the crown to the back: height and depth.
NAPE = [(0.7, -0.14), (0.56, -0.36), (0.3, -0.485), (0.0, -0.5), (-0.3, -0.49)]


def head():
    clay = [
        ball(h(0, 0.21, -0.02), (0.5, 0.52, 0.47), detail=48), sliced(SNOUT), sliced(JAW),
        tube([h(0, -0.85, -0.06), h(0, -0.45, -0.13), h(0, 0.02, -0.09)], 0.4, None, lambda t: 1 - 0.1 * t, around=36),
    ]
    for s in (-1, 1):
        clay += [
            ball(h(s * 0.34, 0.45, 0.22), (0.2, 0.2, 0.23)),
            ball(h(s * 0.37, -0.1, 0.03), (0.16, 0.31, 0.27)),  # A strong cheek.
            # A ridge from the eye to the nose.
            tube([h(s * 0.33, 0.55, 0.3), h(s * 0.23, 0.535, 0.62), h(s * 0.13, 0.4, 0.95)], 0.075, None, lambda t: 1.1 - 0.4 * t, around=16),
        ]
    # The mouth goes on into the cheek, where it gets thinner and turns up in a grin.
    over = [(0.0, 0.05), (0.06, 0.0), (0.14, -0.06), (0.22, -0.1), (0.32, -0.12), (0.5, -0.135)]
    under_ = [(0.0, 0.035), (0.07, -0.05), (0.15, -0.14), (0.23, -0.21), (0.32, -0.25), (0.5, -0.262)]
    under_ = [(z, y - drop(z)) for z, y in under_]
    edge = [(HEAD.z + z, HEAD.y + y) for z, y in over + under_[::-1]]
    skull = carve(fuse(clay, None, 0.018, 6, 'skull'), [slab(edge, *sorted((s * 0.33, s * 0.8)), None, 0.003, 1) for s in (-1, 1)])
    skull = fuse([skull], hide, 0.013, 2, 'skull')
    height = lambda line, z: next(y0 + (y1 - y0) * (z - z0) / (z1 - z0) for (z0, y0), (z1, y1) in zip(line, line[1:]) if z <= z1)
    skin, deep, mark, pale, wine = linear(SAND), linear(DEEP), linear(BROWN), linear(BELLY), linear(WINE)

    def color(p, n):
        q = p - HEAD
        c = mix(skin, deep, 0.6 * smoothstep(0.1, 0.5, noise.noise(p * 4)) * smoothstep(0.1, 0.5, n.y))
        # Stripes from the nape to the cheeks, sharp at the front.
        for y, z, long in ((0.3, -0.5, 0.42), (0.06, -0.52, 0.46), (-0.2, -0.54, 0.4), (-0.46, -0.54, 0.38)):
            f = (q.z - z) / long
            if f < 1:
                c = mix(c, mark, smoothstep(0.01, -0.01, abs(q.y - y - 0.1 * max(0, f)) - 0.05 * (1 - max(0, f))))
        under = smoothstep(-0.4, -0.43, q.y + drop(q.z)) * smoothstep(-0.3, -0.55, n.y) * smoothstep(0.0, 0.08, q.z) * smoothstep(-0.72, -0.68, q.y)
        c = mix(c, pale, max(under, smoothstep(1.05, 0.95, math.hypot(q.x / 0.24, (q.y + 0.85) / 0.36)) * smoothstep(0.05, 0.12, q.z)))
        if 0.0 < q.z < 0.45 and abs(q.x) > 0.24:
            c = mix(c, wine, smoothstep(-0.012, 0.0, min(q.y - height(under_, q.z), height(over, q.z) - q.y)))
        # The palate and the floor of the mouth, inside the lips.
        if 0.25 < q.z < 1.08:
            for rows, way in ((SNOUT, -1), (JAW, 1)):
                if q.z > rows[-1][0]:
                    continue
                _, low, high, w = between(rows, q.z)
                lip = low if way < 0 else high
                c = mix(c, wine, smoothstep(0.45, 0.65, n.y * way) * smoothstep(0.06, 0.04, abs(q.y - lip)) * smoothstep(0.92, 0.84, abs(q.x) / w))
        return c
    paint(skull, color)
    # The throat is dark and narrower than the lips, so there is depth behind the teeth.
    sliced([(0.0, -0.36, 0.0, 0.33), (0.22, -0.38, -0.04, 0.26), (0.36, -0.4, -0.06, 0.13)], throat)
    # The tongue lies on the jaw, with a groove along the middle and the tip up.
    floor = lambda z: between(JAW, z)[2]
    licks = [(0.2, 0.03, 0.22, 0.07), (0.4, 0.045, 0.2, 0.075), (0.58, 0.055, 0.17, 0.07), (0.7, 0.075, 0.13, 0.058), (0.78, 0.1, 0.06, 0.035)]
    lick = loft([(h(0, floor(z) + up, z), wide, thick, 2.2) for z, up, wide, thick in licks])
    groove = tube([h(0, floor(z) + up + thick * 1.05, z) for z, up, _, thick in licks[:-1]], 0.026, around=12)
    fuse([carve(lick, [groove])], tongue, 0.01, 3, 'tongue')
    # The gum hides the roots, and the teeth lean to the inside.
    for rows, teeth, way, wide in ((SNOUT, UPPER, -1, 0.8), (JAW, LOWER, 1, 0.76)):
        for z, long in teeth:
            _, low, high, w = between(rows, z)
            lip = low if way < 0 else high
            for s in (-1, 1):
                tooth(h(s * w * wide, lip - way * 0.07, z), long + 0.07, 0.024 + long * 0.17, ivory, (s * 0.04, way, 0.05))
    for s in (-1, 1):
        tooth(h(s * 0.065, -0.03, 1.04), 0.13, 0.036, ivory, (0, -1, 0.05))
        tooth(h(s * 0.06, floor(0.88) - 0.05, 0.9), 0.12, 0.032, ivory, (0, 1, 0.05))

    # Bony plates from the crown to the nape.
    for i, (y, z) in enumerate(NAPE):
        a = math.atan2(z + 0.02, y - 0.1) if i < 3 else -math.pi / 2
        ball(h(0, y, z), (0.17 - 0.012 * abs(i - 1), 0.075, 0.075), bone, rot=(a + 0.4, 0, 0), detail=28)
    for s in (-1, 1):
        ball(h(s * 0.125, 0.33, 1.07), (0.034, 0.045, 0.045), black, detail=20)
        # Alert eyes under slanted brows.
        eye, way = Vector(h(s * 0.4, 0.45, 0.31)), Vector((s * 0.38, 0.0, 1)).normalized()
        yaw = math.atan2(way.x, way.z)
        ball(eye, (0.155, 0.17, 0.15), amber, detail=44)
        ball(eye + way * 0.14, (0.042, 0.115, 0.03), black, rot=(0, yaw, 0))
        ball(eye + way * 0.15 + Vector((0.03, 0.055, -0.006)), (0.026, 0.031, 0.014), white, detail=20)
        ball(eye + way * 0.156 + Vector((-0.02, -0.05, 0)), (0.011, 0.012, 0.008), white, detail=14)
        tube([eye + Vector((-s * 0.16, 0.075, 0.125)), eye + Vector((-s * 0.08, 0.125, 0.145)), eye + Vector((s * 0.07, 0.175, 0.08)), eye + Vector((s * 0.145, 0.175, -0.05)), eye + Vector((s * 0.13, 0.15, -0.18))], 0.062, bone, lambda t: 0.4 + 0.7 * math.sin(math.pi * min(1, 0.12 + t * 0.88)), around=18)
        tube([eye + Vector((-s * 0.17, -0.08, 0.12)), eye + Vector((-s * 0.02, -0.185, 0.1)), eye + Vector((s * 0.15, -0.12, 0.03))], 0.036, limbs, lambda t: 0.5 + 0.6 * math.sin(math.pi * t), around=12)


def tail():
    # It comes out beside the seat and rises at the right, away from the flag.
    path = [seat_(*p) for p in ((0, 0.55, -0.6), (-0.04, 0.6, -1.3), (-0.3, 0.72, -1.95), (-0.78, 1.0, -2.2), (-1.08, 1.5, -2.15), (-1.05, 2.05, -2.1), (-0.8, 2.45, -2.2))]
    o = tube(path, 0.25, hide, lambda t: 1 - 0.88 * t, around=28, steps=36)
    line = [Vector(p) for p in smooth_line(path, 12)]
    skin, mark = linear(SAND), linear(BROWN)

    def color(p, n):
        t = min(range(len(line)), key=lambda i: (line[i] - p).length_squared) / (len(line) - 1)
        return mix(skin, mark, max(smoothstep(0.0, 0.004, t - a) * smoothstep(a + 0.062, a + 0.058, t) for a in (0.15, 0.26, 0.38, 0.5, 0.62, 0.74, 0.86)))
    paint(o, color)


def body():
    trunk = [ball(seat_(0, 0.56, -0.02), (0.5, 0.66, 0.45), detail=56), ball((0, 1.06, -0.2), (0.54, 0.28, 0.48))]
    sleeve = lambda s: [ball((s * 0.52, 1.66, -0.3), (0.23, 0.23, 0.23)), tube([(s * 0.52, 1.66, -0.3), (s * 0.74, 1.42, -0.1), (s * 0.68, 1.36, 0.16), (s * 0.48, 1.45, 0.42)], 0.165, None, lambda t: 1.1 - 0.32 * t, around=24)]
    for s in (-1, 1):
        trunk.append(tube([(s * 0.26, 1.02, 0), (s * 0.34, 1.12, 0.33), (s * 0.34, 0.95, 0.58)], 0.19, around=18))
    trunk += sleeve(1)  # The right shoulder belongs to the arm, which gives way to the raised one.
    skin, deep, mark, pale, band = linear(SAND), linear(DEEP), linear(BROWN), linear(BELLY), linear(0xE3C894)
    paint(belongs(fuse(sleeve(-1), hide, 0.02, 7, 'right arm'), 'arm'), lambda p, n: skin)
    trunk = fuse(trunk, hide, 0.02, 8, 'trunk')

    def color(p, n):
        c = mix(skin, deep, 0.5 * smoothstep(0.1, 0.5, noise.noise(p * 4)))
        if p.z < -0.3:  # Stripes on the back.
            for y in (1.2, 1.42, 1.64):
                c = mix(c, mark, smoothstep(1.1, 0.95, math.hypot((abs(p.x) - 0.4) / 0.22, (p.y - y - (abs(p.x) - 0.4) * 0.5) / 0.045)))
        edge = (p.x / 0.33) ** 2 + ((p.y - 1.36) / 0.5) ** 2
        chest = smoothstep(1.06, 0.94, edge) * (1 if n.z > 0.05 and p.z > -0.2 and abs(p.x) < 0.38 else 0)
        return mix(c, mix(pale, band, smoothstep(0.3, 0.8, math.sin(p.y * 38))), chest)
    paint(trunk, color)
    steering_wheel(dark, metal, orange)
    for s in (-1, 1):
        for tip, way in hand(s, limbs, (-0.8, 0, 0.8), 0.062, 0.165):
            belongs(tooth(tip, 0.13, 0.044, claw, way), side(s))


def raised_arm():
    # It hangs from the shoulder. The game brings it to the kart and swings it.
    at = lambda x, y, z: (AWAY + x, y, z)
    paint(fuse([ball(at(0, 0, 0), 0.22), tube([at(0, 0, 0), at(-0.03, -0.38, 0.02), at(0, -0.74, 0.05)], 0.165, None, lambda t: 1.08 - 0.28 * t, around=22)], hide, 0.02, 7, 'raised sleeve'), lambda p, n: linear(SAND))
    clay = [ball(at(0, -0.84, 0.06), (0.175, 0.18, 0.15)), tube([at(0, -0.64, 0.04), at(0, -0.84, 0.06)], 0.135, around=16)]
    for x in (-0.12, 0, 0.12):
        clay.append(tube([at(x * 0.7, -0.88, 0.07), at(x * 1.3, -1.02, 0.09), at(x * 1.4, -1.1, 0.12)], 0.066, None, lambda t: 1.1 - 0.25 * t, around=14))
        tooth(at(x * 1.42, -1.12, 0.13), 0.14, 0.044, claw, (x, -1, 0.25))
    fuse(clay, limbs, 0.014, 5, 'raised hand')


def socket():
    flag_socket(dark)


if __name__ == '__main__':
    run('velocicar', materials, [(kart, 'kart'), (wheels, 'wheels'), (head, 'head'), (tail, 'kart'), (body, 'body'), (raised_arm, 'raised'), (socket, 'kart')])
