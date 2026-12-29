"""Spinokart: a stocky spinosaurus with a sail on its back. Run with Blender: blender -b -P art/spinokart.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from hero import *

TEAL, DEEP, DARK, BELLY, SAIL, RED = 0x2F9A94, 0x27827F, 0x14504F, 0xE9F0C8, 0xFF7A2B, 0xD92B3A
YELLOW, STRIPE, PINE, AQUA = 0xFFC62B, 0xE97A14, 0x175A5C, 0x3FD0C4
WINE = 0x7A2230
# His head is higher and larger than the others.
TOP, SIZE = Vector((0, 2.8, -0.28)), 1.12
g = lambda x, y, z: (x * SIZE, TOP.y + y * SIZE, TOP.z + z * SIZE)
sized = lambda *n: tuple(k * SIZE for k in n)
# From the driver of the old game, which stood at the seat.
seat_ = lambda x, y, z: (x, y + 0.78, z - 0.35)


def materials():
    global hide, limbs, bone, tongue, throat, membrane, hull_paint, pine, aqua, orange, stud, lamp, claw, ivory, yellow, black, white, rubber, tread, dark, metal, seat, bumper_paint
    hide = finish('hide', TEAL, 0.5, fuzz=0.15, bump=('scales', 0.065, 0.005), painted=True)
    limbs = finish('limbs', DEEP, 0.5, fuzz=0.15, bump=('scales', 0.05, 0.005))
    bone = finish('bone', DARK, 0.45, bump=('noise', 0.03, 0.004))
    membrane = finish('membrane', SAIL, 0.6, subsurface=0.2, bump=('noise', 0.03, 0.003), painted=True)
    hull_paint = finish('hull', YELLOW, 0.22, coat=0.8, painted=True)
    bumper_paint = finish('bumper', PINE, 0.35, coat=0.4, painted=True)
    pine = finish('pine', PINE, 0.35, coat=0.4)
    aqua = finish('aqua', AQUA, 0.22, coat=0.7)
    orange = finish('orange', SAIL, 0.35, coat=0.4, painted=True)
    stud = finish('stud', SAIL, 0.3, coat=0.6)
    lamp = finish('violet', 0x25E6D8, 0.15, coat=1, glow=0.6)  # What shines in the game.
    claw = finish('claw', 0x20242E, 0.25, coat=0.5)
    throat = finish('throat', 0x3A0E1A, 0.6)
    tongue = finish('tongue', 0xF0708A, 0.3, coat=0.4)
    ivory = finish('ivory', 0xFFF6DC, 0.25, coat=0.5)
    yellow = finish('yellow', 0xFFD21F, 0.12, coat=1)
    black = finish('black', 0x16131C, 0.08, coat=1)
    white = finish('white', 0xFFFFFF, 0.12, coat=1)
    rubber = finish('rubber', 0x24252E, 0.75, bump=('noise', 0.012, 0.004))
    tread = finish('tread', PINE, 0.6, bump=('noise', 0.012, 0.003))
    dark = finish('dark', 0x23263A, 0.5)
    seat = finish('seat', 0x3C4260, 0.6, bump=('noise', 0.015, 0.003))
    metal = finish('metal', 0xB9C0CC, 0.25, metal=1)


# ---------- The kart ----------
def fin(at, across=False, size=1.0):
    """A small sail, like the one on his back."""
    x, y, z = at
    outline = [(-0.34, -0.05), (-0.3, 0.34), (-0.16, 0.27), (-0.04, 0.5), (0.1, 0.33), (0.24, 0.42), (0.34, -0.05)]
    o = fuse([slab([(u * size, v * size) for u, v in outline], -0.045, 0.045, None, 0.006, 1)], orange, 0.011, 5, 'fin')
    low, high = linear(0xF26A1E), linear(0xFF9440)
    paint(o, lambda p, n: mix(low, high, smoothstep(0.0, 0.45 * size, p.y)))
    o.data.transform(Matrix.Translation(at) @ (Matrix.Rotation(math.pi / 2, 4, 'Y') if across else Matrix.Identity(4)))


def kart():
    hull = fuse([
        loft([((0, 0.68, -1.82), 0.76, 0.24, 5), ((0, 0.69, -1.6), 0.96, 0.32, 5.5), ((0, 0.7, -0.9), 1.03, 0.34, 6), ((0, 0.7, 0.6), 1.03, 0.34, 6), ((0, 0.7, 1.2), 0.92, 0.34, 5.5), ((0, 0.7, 1.75), 0.84, 0.31, 5), ((0, 0.7, 1.9), 0.66, 0.24, 4.5)]),
        block((0, 0.99, 1.18), (1.62, 0.46, 1.3), r=0.12),
        block((0, 1.3, -1.12), (1.76, 1.2, 0.4), r=0.14),
        *[block((s * 0.9, 1.02, -0.16), (0.32, 0.56, 2.0), r=0.11) for s in (-1, 1)],
    ], hull_paint, 0.018, 4, 'hull')
    carve(hull, [block((0, 1.6, -0.12), (1.5, 1.5, 1.66), r=0.1)])
    gold, shade, stripe = linear(YELLOW), linear(0xF2A81C), linear(STRIPE)

    def wedge(along, reach, middle, half, length):
        """A tiger stripe, wide at the edge and sharp at the end."""
        return smoothstep(0.012, -0.012, abs(along - middle - 0.12 * reach) - half * (1 - reach / length)) if 0 <= reach < length else 0

    def color(p, n):
        c = mix(shade, gold, smoothstep(0.4, 0.8, p.y))
        if abs(n.x) > 0.6:
            marks = [wedge(p.z, 1.3 - p.y, m, 0.1, l) for m, l in ((-0.95, 0.62), (-0.25, 0.42), (0.42, 0.55), (1.15, 0.4))] + [wedge(p.z, p.y - 0.36, m, 0.09, l) for m, l in ((-0.62, 0.45), (0.08, 0.36), (0.8, 0.45))]
        elif n.y > 0.6:
            marks = [wedge(p.z, 0.82 - abs(p.x), m, 0.085, l) for m, l in ((0.72, 0.42), (1.12, 0.55), (1.55, 0.4))]
        elif p.z > 1.3 or p.z < -1.2:
            marks = [wedge(p.y, 0.9 - abs(p.x), m, 0.08, l) for m, l in ((0.72, 0.4), (1.1, 0.5), (1.5, 0.42))]
        else:
            marks = [0]
        return mix(c, stripe, max(marks))
    paint(hull, color)
    for s in (-1, 1):
        block((s * 0.91, 1.315, -0.16), (0.38, 0.12, 1.78), pine, r=0.05)
        # Fins on the sides, as on a swimmer.
        for z, size in ((0.42, 0.8), (0.05, 1), (-0.32, 0.8)):
            o = loft([((0, 0, 0), 0.05 * size, 0.17 * size, 2), ((0, -0.02, 0.12), 0.045 * size, 0.14 * size, 2), ((0, -0.05, 0.26 * size), 0.03 * size, 0.08 * size, 2), ((0, -0.1, 0.4 * size), 0.01, 0.012, 2)], None)
            o = fuse([o], orange, 0.009, 3, 'side fin')
            low, high = linear(0xFF9440), linear(0xE8601A)
            paint(o, lambda p, n, size=size: mix(low, high, smoothstep(0.05, 0.36 * size, p.z)))
            o.data.transform(Matrix.Translation((s * 1.0, 0.56, z)) @ Matrix.Rotation(s * math.pi / 2, 4, 'Y'))
        # Exhausts.
        turn([(-1.6, 0.0), (-1.6, 0.2), (-2.2, 0.225), (-2.26, 0.225)], aqua, (s * 0.5, 0.72, 0), 'z', 48)
        turn([(-2.2, 0.19), (-2.2, 0.24), (-2.24, 0.262), (-2.34, 0.262), (-2.38, 0.24), (-2.38, 0.205), (-2.34, 0.188), (-2.1, 0.18)], pine, (s * 0.5, 0.72, 0), 'z', 48)
        turn([(-2.14, 0), (-2.14, 0.19)], black, (s * 0.5, 0.72, 0), 'z', 40)
        # Square headlights in a thick frame.
        frame = block((s * 0.52, 1.0, 1.8), (0.48, 0.46, 0.26), r=0.09)
        carve(frame, [block((s * 0.52, 1.0, 1.98), (0.33, 0.31, 0.3), r=0.05)])
        fuse([frame], pine, 0.012, 3, 'frame')
        block((s * 0.52, 1.0, 1.84), (0.36, 0.34, 0.16), lamp, r=0.06)
        # The bumper ends in round floats.
        ball((s * 1.2, 0.56, 1.92), (0.24, 0.27, 0.27), aqua, detail=36)
    bar = fuse([block((0, 0.56, 2.02), (2.4, 0.4, 0.4), r=0.17, shape=lambda x, y, z: (x, y, z - 0.09 * x * x))], bumper_paint, 0.015, 4, 'bumper')
    pine_, light = linear(PINE), linear(0x2A8587)
    paint(bar, lambda p, n: mix(pine_, light, smoothstep(0.02, -0.02, abs(((p.x + 0.3) % 0.6) - 0.3) - 0.2 * (0.78 - p.y) / 0.4) * smoothstep(0.33, 0.37, p.y)))
    fuse([block((0, 1.36, -0.78), (1.1, 0.96, 0.22), r=0.1), block((0, 0.96, -0.4), (1.16, 0.22, 0.9), r=0.1)], seat, 0.025, 3, 'seat')
    block((0, 1.15, 0.74), (1.44, 0.28, 0.24), dark, r=0.1)

    # Small sails on the hood and on the spoiler.
    fin((0, 1.2, 1.24))
    block((0, 1.98, -1.72), (2.5, 0.15, 0.68), pine, r=0.07, rot=(-0.1, 0, 0), shape=lambda x, y, z: (x, y * (1 if z > 0 else 0.7), z))
    for s in (-1, 1):
        block((s * 0.78, 1.46, -1.56), (0.18, 1.02, 0.34), pine, r=0.06, rot=(0.12, 0, 0))
        fin((s * 0.9, 2.05, -1.74), True)


def wheels():
    """Round studs, as on the back of a swimming reptile."""
    for x, z, r in ((1.25, 1.15, 0.5), (1.3, -1.15, 0.6)):
        for s in (-1, 1):
            at, w = (s * x, r, z), 0.24
            turn([(-w * 0.8, r * 0.6), (-w, r * 0.74), (-w, r * 0.88), (-w * 0.8, r * 0.95), (-w * 0.3, r * 0.965), (w * 0.3, r * 0.965), (w * 0.8, r * 0.95), (w, r * 0.88), (w, r * 0.74), (w * 0.8, r * 0.6)], rubber, at, around=72)
            for k in range(9):
                o = block((0, r * 0.955, 0), (w * 1.9, r * 0.1, r * 0.26), tread, r=0.03, steps=3)
                o.data.transform(Matrix.Translation(at) @ Matrix.Rotation(2 * math.pi * k / 9, 4, 'X'))
            out = lambda d: s * d * w
            turn([(out(0.5), 0), (out(0.86), r * 0.2), (out(0.9), r * 0.5), (out(1.05), r * 0.6), (out(1.05), r * 0.69), (out(0.96), r * 0.74), (out(0.5), r * 0.74)], aqua, at)
            for k in range(6):
                a = 2 * math.pi * k / 6
                ball((at[0] + out(0.92), at[1] + r * 0.44 * math.cos(a), at[2] + r * 0.44 * math.sin(a)), (0.055, r * 0.12, r * 0.12), stud, detail=24)
            turn([(out(0.6), 0), (out(0.6), r * 0.27), (out(1.0), r * 0.26), (out(1.12), r * 0.2), (out(1.14), 0)], pine, at)
        tube([(-x + 0.1, r, z), (x - 0.1, r, z)], 0.07, dark)


# ---------- The spinosaurus ----------
# Slices of the snout and of the jaw: depth, bottom, top and half of the width.
SNOUT = [(0, -0.06, 0.5, 0.37), (0.4, -0.05, 0.48, 0.31), (0.8, -0.03, 0.34, 0.215), (1.2, 0.0, 0.27, 0.155), (1.42, 0.01, 0.26, 0.15), (1.68, -0.06, 0.29, 0.185), (1.88, -0.05, 0.21, 0.13), (1.99, 0.03, 0.12, 0.02)]
# The jaw hangs from the cheek, open enough to show the tongue.
drop = lambda z: 0.13 * max(0, z - 0.15)
JAW = [(z, low - drop(z), high - drop(z), wide) for z, low, high, wide in ((0, -0.5, -0.16, 0.35), (0.45, -0.47, -0.21, 0.275), (0.9, -0.42, -0.22, 0.18), (1.3, -0.4, -0.22, 0.145), (1.62, -0.43, -0.21, 0.17), (1.82, -0.38, -0.22, 0.1), (1.89, -0.32, -0.26, 0.015))]
# Teeth: depth and length outside the gum. The ones at the back are larger, and the two rows fit together.
UPPER = [(0.42, 0.17), (0.58, 0.18), (0.75, 0.17), (0.92, 0.15), (1.09, 0.13), (1.26, 0.12), (1.5, 0.12), (1.65, 0.13), (1.8, 0.1)]
LOWER = [(0.5, 0.13), (0.665, 0.14), (0.835, 0.13), (1.005, 0.12), (1.175, 0.11), (1.36, 0.1), (1.56, 0.09), (1.7, 0.08)]


def sliced(rows, material=None, square=2.4):
    return loft([(g(0, (b + t) / 2, z), w * SIZE, (t - b) / 2 * SIZE, square) for z, b, t, w in rows], material)


def between(rows, z):
    a, b = next((a, b) for a, b in zip(rows, rows[1:]) if a[0] <= z <= b[0])
    f = (z - a[0]) / (b[0] - a[0])
    return [p + (q - p) * f for p, q in zip(a, b)]


def head():
    clay = [
        ball(g(0, 0.14, -0.03), sized(0.41, 0.43, 0.47), detail=48), sliced(SNOUT), sliced(JAW),
        tube([g(0, -0.8, 0), g(0, -0.45, 0), g(0, 0.02, -0.04)], 0.41 * SIZE, None, lambda t: 1 - 0.14 * t, around=36),
    ]
    for s in (-1, 1):
        clay += [
            ball(g(s * 0.28, 0.4, 0.2), sized(0.175, 0.19, 0.22)),
            # The cheek and the raised corner of the mouth make him laugh.
            ball(g(s * 0.29, -0.1, 0.05), sized(0.15, 0.27, 0.27)),
            ball(g(s * 0.1, 0.26, 1.72), sized(0.075, 0.06, 0.1)),
        ]
    # The mouth goes on into the cheek, where it gets thinner and turns up in a smile.
    over = [(0.07, 0.115), (0.13, 0.085), (0.21, 0.03), (0.3, -0.02), (0.4, -0.045), (0.56, -0.05)]
    under_ = [(0.07, 0.1), (0.14, 0.035), (0.22, -0.055), (0.31, -0.14), (0.4, -0.195), (0.56, -0.215)]
    under_ = [(z, y - drop(z)) for z, y in under_]
    edge = [(TOP.z + z * SIZE, TOP.y + y * SIZE) for z, y in over + under_[::-1]]
    skull = carve(fuse(clay, None, 0.018, 6, 'skull'), [slab(edge, *sorted((s * 0.29 * SIZE, s * 0.7)), None, 0.003, 1) for s in (-1, 1)])
    skull = fuse([skull], hide, 0.013, 2, 'skull')
    height = lambda line, z: next(y0 + (y1 - y0) * (z - z0) / (z1 - z0) for (z0, y0), (z1, y1) in zip(line, line[1:]) if z <= z1)
    skin, deep, mark, pale, wine = linear(TEAL), linear(DEEP), linear(DARK), linear(BELLY), linear(WINE)

    def color(p, n):
        q = (p - TOP) / SIZE
        c = mix(skin, deep, 0.6 * smoothstep(0.1, 0.5, noise.noise(p * 4)) * smoothstep(0.1, 0.5, n.y))
        # Marks at the back of the cheeks.
        for y in (0.04, 0.22):
            c = mix(c, mark, smoothstep(1.12, 0.92, math.hypot((q.y - y) / 0.035, (q.z + 0.14) / 0.19)) * smoothstep(0.2, 0.25, abs(q.x)))
        under = smoothstep(-0.36, -0.39, q.y + drop(q.z)) * smoothstep(-0.35, -0.6, n.y) * smoothstep(0.02, 0.1, q.z) * smoothstep(-0.62, -0.58, q.y)
        c = mix(c, pale, under)
        if 0.07 < q.z < 0.5 and abs(q.x) > 0.2:
            c = mix(c, wine, smoothstep(-0.012, 0.0, min(q.y - height(under_, q.z), height(over, q.z) - q.y)))
        # The palate and the floor of the mouth, inside the lips.
        if 0.3 < q.z < 1.86:
            for rows, way in ((SNOUT, -1), (JAW, 1)):
                _, low, high, w = between(rows, q.z)
                lip = low if way < 0 else high
                c = mix(c, wine, smoothstep(0.45, 0.65, n.y * way) * smoothstep(0.05, 0.03, abs(q.y - lip)) * smoothstep(0.92, 0.84, abs(q.x) / w))
        return c
    paint(skull, color)
    # The throat is dark and narrower than the lips, so there is depth behind the teeth.
    # Its edge curves back, from the palate to the root of the tongue.
    sliced([(0.1, -0.3, 0.02, 0.27), (0.35, -0.32, 0.02, 0.2), (0.5, -0.34, 0.02, 0.1)], throat)
    back = [(0.3, 0.03), (1.25, 0.05), (1.05, -0.02), (0.88, -0.09), (0.76, -0.17), (0.7, -0.25), (0.68, -0.36), (0.3, -0.36)]
    slab([(TOP.z + z * SIZE, TOP.y + y * SIZE) for z, y in back], -0.075, 0.075, throat, 0.03, 4)
    # The tongue lies on the jaw, with a groove along the middle and the tip up.
    floor = lambda z: between(JAW, z)[2]
    licks = [(0.3, 0.03, 0.2, 0.07), (0.6, 0.05, 0.175, 0.078), (0.95, 0.055, 0.135, 0.075), (1.22, 0.06, 0.122, 0.07), (1.42, 0.075, 0.115, 0.062), (1.56, 0.1, 0.09, 0.05), (1.64, 0.12, 0.045, 0.028)]
    lick = loft([(g(0, floor(z) + up, z), wide * SIZE, thick * SIZE, 2.2) for z, up, wide, thick in licks])
    groove = tube([g(0, floor(z) + up + thick * 1.05, z) for z, up, _, thick in licks[:-2]], 0.026 * SIZE, around=12)
    fuse([carve(lick, [groove])], tongue, 0.01, 3, 'tongue')
    # The gum hides the roots, and the teeth lean to the inside.
    for rows, teeth, way, wide in ((SNOUT, UPPER, -1, 0.72), (JAW, LOWER, 1, 0.66)):
        for z, long in teeth:
            _, low, high, w = between(rows, z)
            lip = low if way < 0 else high
            for s in (-1, 1):
                tooth(g(s * w * wide, lip - way * 0.08, z), (long + 0.08) * SIZE, 0.043 * SIZE * (0.65 + long * 2.2), ivory, (s * 0.06, way, 0.03))
    for s in (-1, 1):
        tooth(g(s * 0.06, 0.0, 1.9), 0.13 * SIZE, 0.04 * SIZE, ivory, (0, -1, 0.05))

    # A small crest between the eyes, of the same color as the sail.
    crest = fuse([sliced([(0.16, 0.42, 0.5, 0.03), (0.45, 0.4, 0.72, 0.065), (0.7, 0.3, 0.6, 0.06), (0.97, 0.24, 0.33, 0.02)], None, 2)], membrane, 0.012, 3, 'crest')
    warm, hot = linear(SAIL), linear(RED)
    paint(crest, lambda p, n: mix(warm, hot, smoothstep(0.5, 0.85, (p.z - TOP.z) / SIZE)))
    for s in (-1, 1):
        ball(g(s * 0.1, 0.315, 1.74), sized(0.03, 0.018, 0.05), black, rot=(0.15, 0, 0), detail=16)
        # Alert eyes under slanted brows.
        eye, way = Vector(g(s * 0.325, 0.4, 0.3)), Vector((s * 0.35, 0.02, 1)).normalized()
        yaw = math.atan2(way.x, way.z)
        ball(eye, sized(0.13, 0.145, 0.13), yellow, detail=44)
        ball(eye + way * 0.122, sized(0.036, 0.1, 0.03), black, rot=(0, yaw, 0))
        ball(eye + way * 0.148 + Vector((0.03, 0.045, 0)), sized(0.022, 0.026, 0.013), white, detail=20)
        ball(eye + way * 0.148 + Vector((-0.02, -0.045, 0)), sized(0.01, 0.011, 0.008), white, detail=14)
        tube([eye + Vector((-s * 0.19, 0.05, 0.14)), eye + Vector((-s * 0.07, 0.13, 0.16)), eye + Vector((s * 0.09, 0.185, 0.09)), eye + Vector((s * 0.17, 0.19, -0.05))], 0.066, bone, lambda t: 0.65 + 0.5 * math.sin(math.pi * min(1, t * 1.1)), around=18)
        tube([eye + Vector((-s * 0.15, -0.07, 0.1)), eye + Vector((-s * 0.02, -0.165, 0.085)), eye + Vector((s * 0.13, -0.1, 0.03))], 0.034, limbs, lambda t: 0.5 + 0.6 * math.sin(math.pi * t), around=12)


# Spines of the sail: height and depth of the root, and of the tip. They stay clear of the neck, which turns with the head.
SPINES = [(1.02, -0.43, 1.9, -0.74), (1.06, -0.5, 2.75, -0.92), (1.1, -0.57, 3.32, -1.18), (1.12, -0.66, 3.42, -1.54), (1.13, -0.8, 3.08, -1.98), (1.14, -0.92, 2.4, -2.26), (1.14, -1, 1.6, -2.22)]
FOLD = 0.2  # They lean to one side and the other, so that the sail has a shape when seen from behind.


def sail():
    BETWEEN, HIGH, n = 12, 20, len(SPINES) - 1
    lean = lambda i: (1 if i % 2 else -1) * FOLD
    bm, rows = bmesh.new(), []
    for i in range(n * BETWEEN + 1):
        d = min(n - 1, i // BETWEEN)
        f = i / BETWEEN - d
        y0, z0, y1, z1 = (a + (b - a) * f for a, b in zip(SPINES[d], SPINES[d + 1]))
        dip = 1 - 0.13 * math.sin(f * math.pi) ** 0.8 if 0 < f < 1 else 1
        rows.append([bm.verts.new(seat_((lean(d) + (lean(d + 1) - lean(d)) * f) * v, y0 + (y1 - y0) * v, z0 + (z1 - z0) * v)) for v in (j / HIGH * dip for j in range(HIGH + 1))])
    for a, b in zip(rows, rows[1:]):
        for j in range(HIGH):
            bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
    sheet = modify(from_bmesh(bm, membrane, 'sail'), 'SOLIDIFY', thickness=0.045, offset=0)
    low, middle, top = linear(TEAL), linear(SAIL), linear(RED)
    root = Vector(seat_(0, 1.1, -0.65))

    def color(p, n_):
        # The distance to the root, compared with the length of the spines in that direction.
        q = p - root
        way = math.atan2(q.y, -q.z)
        far = 0.9 + 1.55 * smoothstep(0.15, 1.2, way) * smoothstep(2.3, 1.6, way)
        v = q.length / far + 0.06 * noise.noise(p * 5)
        return mix(mix(low, middle, smoothstep(0.08, 0.42, v)), top, smoothstep(0.55, 1.0, v))
    paint(sheet, color)
    for i, (y0, z0, y1, z1) in enumerate(SPINES):
        tube([seat_(lean(i) * v, y0 + (y1 - y0) * v, z0 + (z1 - z0) * v) for v in (0, 0.25, 0.5, 0.75, 1.05)], 0.078, bone, lambda t: 1 - 0.68 * t, around=16)


def tail():
    path = [seat_(*p) for p in ((0, 0.55, -0.6), (-0.04, 0.6, -1.3), (-0.28, 0.72, -1.95), (-0.72, 1.05, -2.25), (-0.98, 1.55, -2.2), (-0.88, 2.05, -2.15), (-0.58, 2.35, -2.3))]
    o = tube(path, 0.28, hide, lambda t: 1 - 0.86 * t, around=28, steps=10)
    line = [Vector(p) for p in smooth_line(path, 12)]
    skin, mark = linear(TEAL), linear(DARK)

    def color(p, n):
        t = min(range(len(line)), key=lambda i: (line[i] - p).length_squared) / (len(line) - 1)
        return mix(skin, mark, max(smoothstep(0.0, 0.004, t - a) * smoothstep(a + 0.062, a + 0.058, t) for a in (0.26, 0.38, 0.5, 0.62, 0.74, 0.86)))
    paint(o, color)


def body():
    trunk = [ball(seat_(0, 0.66, -0.02), (0.68, 0.8, 0.55), detail=56), ball((0, 1.06, -0.2), (0.64, 0.28, 0.5))]
    sleeve = lambda s: [ball((s * 0.66, 1.86, -0.32), (0.3, 0.29, 0.3)), tube([(s * 0.66, 1.84, -0.32), (s * 0.87, 1.56, -0.08), (s * 0.78, 1.42, 0.2), (s * 0.5, 1.45, 0.42)], 0.2, None, lambda t: 1.08 - 0.34 * t, around=24)]
    for s in (-1, 1):
        trunk.append(tube([(s * 0.28, 1.02, 0), (s * 0.36, 1.12, 0.33), (s * 0.36, 0.95, 0.58)], 0.2, around=18))
    trunk += sleeve(1)  # The right shoulder belongs to the arm, which gives way to the raised one.
    skin, deep, mark, pale, band = linear(TEAL), linear(DEEP), linear(DARK), linear(BELLY), linear(0xCBD6A0)
    paint(belongs(fuse(sleeve(-1), hide, 0.02, 7, 'right arm'), 'arm'), lambda p, n: skin)
    trunk = fuse(trunk, hide, 0.02, 8, 'trunk')

    def color(p, n):
        c = mix(skin, deep, 0.5 * smoothstep(0.1, 0.5, noise.noise(p * 4)))
        if p.z < -0.3:  # Stripes on the back.
            for y in (1.3, 1.58, 1.86):
                c = mix(c, mark, smoothstep(1.1, 0.95, math.hypot((abs(p.x) - 0.52) / 0.24, (p.y - y - (abs(p.x) - 0.52) * 0.5) / 0.05)))
        edge = (p.x / 0.4) ** 2 + ((p.y - 1.36) / 0.52) ** 2
        chest = smoothstep(1.06, 0.94, edge) * (1 if n.z > 0.05 and p.z > -0.2 and abs(p.x) < 0.45 else 0)
        return mix(c, mix(pale, band, smoothstep(0.3, 0.8, math.sin(p.y * 38))), chest)
    paint(trunk, color)
    steering_wheel(dark, metal, aqua)
    for s in (-1, 1):
        for tip, way in hand(s, limbs, (-0.8, 0, 0.8), 0.064, 0.165):
            belongs(tooth(tip, 0.12, 0.044, claw, way), side(s))


def raised_arm():
    # It hangs from the shoulder. The game brings it to the kart and swings it.
    at = lambda x, y, z: (AWAY + x, y, z)
    paint(fuse([ball(at(0, 0, 0), 0.29), tube([at(0, 0, 0), at(-0.03, -0.4, 0.02), at(0, -0.8, 0.05)], 0.2, None, lambda t: 1.05 - 0.28 * t, around=22)], hide, 0.02, 7, 'raised sleeve'), lambda p, n: linear(TEAL))
    clay = [ball(at(0, -0.9, 0.06), (0.19, 0.19, 0.16)), tube([at(0, -0.7, 0.04), at(0, -0.9, 0.06)], 0.145, around=16)]
    for x in (-0.13, 0, 0.13):
        clay.append(tube([at(x * 0.7, -0.94, 0.07), at(x * 1.3, -1.09, 0.09), at(x * 1.4, -1.17, 0.12)], 0.068, None, lambda t: 1.1 - 0.25 * t, around=14))
        tooth(at(x * 1.42, -1.19, 0.13), 0.13, 0.044, claw, (x, -1, 0.25))
    fuse(clay, limbs, 0.014, 5, 'raised hand')


def socket():
    flag_socket(dark)


if __name__ == '__main__':
    run('spinokart', materials, [(kart, 'kart'), (wheels, 'wheels'), (head, 'head'), (sail, 'body'), (tail, 'kart'), (body, 'body'), (raised_arm, 'raised'), (socket, 'kart')])
