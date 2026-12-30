"""Kartodactyl: a pterodactyl with its wings half open. Run with Blender: blender -b -P art/kartodactyl.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from hero import *

ORANGE, DEEP, BONE, CREST, BELLY, WING, BEAK, TIP = 0xFF8A2B, 0xF07418, 0xCF4F12, 0xC23A1C, 0xFFE7B8, 0xFFC27A, 0xFFD063, 0xC97A22
PURPLE, SHADOW, NAVY, AMBER, MOON = 0x7A3FD6, 0x5B27B0, 0x2F2358, 0xFFB02E, 0xFFE9A8


def materials():
    global hide, limbs, bone, crest, beak, membrane, hull_paint, navy, amber, orange, cream, moon, lamp, claw, mouth, tongue, yellow, black, white, rubber, tread, dark, metal, seat
    hide = finish('hide', ORANGE, 0.6, fuzz=0.25, bump=('scales', 0.06, 0.005), painted=True)
    limbs = finish('limbs', DEEP, 0.6, fuzz=0.25, bump=('scales', 0.05, 0.005))
    bone = finish('bone', BONE, 0.5, bump=('noise', 0.03, 0.004))
    crest = finish('crest', CREST, 0.4, coat=0.3, bump=('noise', 0.05, 0.006), painted=True)
    beak = finish('beak', BEAK, 0.3, coat=0.4, bump=('noise', 0.06, 0.003), painted=True)
    membrane = finish('membrane', WING, 0.65, subsurface=0.2, bump=('noise', 0.03, 0.003), painted=True)
    hull_paint = finish('hull', PURPLE, 0.22, coat=0.8, painted=True)
    navy = finish('navy', NAVY, 0.35, coat=0.4)
    amber = finish('amber', AMBER, 0.25, coat=0.6)
    orange = finish('orange', ORANGE, 0.28, coat=0.6)
    cream = finish('cream', 0xFFF6E4, 0.3, coat=0.5)
    moon = finish('moon', MOON, 0.35, coat=0.4)
    lamp = finish('violet', 0xFF8A1F, 0.15, coat=1, glow=0.6)  # What shines in the game.
    claw = finish('claw', 0x3A2418, 0.25, coat=0.5)
    mouth = finish('mouth', 0x7A2230, 0.4)
    tongue = finish('tongue', 0xF26B73, 0.35)
    yellow = finish('yellow', 0xFFDC32, 0.12, coat=1)
    black = finish('black', 0x16131C, 0.08, coat=1)
    white = finish('white', 0xFFFFFF, 0.12, coat=1)
    rubber = finish('rubber', 0x24252E, 0.75, bump=('noise', 0.012, 0.004))
    tread = finish('tread', 0x4A4E60, 0.7, bump=('noise', 0.012, 0.003))
    dark = finish('dark', 0x23263A, 0.5)
    seat = finish('seat', 0x3C4260, 0.6, bump=('noise', 0.015, 0.003))
    metal = finish('metal', 0xB9C0CC, 0.25, metal=1)


# ---------- The kart ----------
def arc(a, by, b, steps=8):
    """A curve from a to b, pulled toward by. The last point is left out."""
    return [tuple((1 - t) ** 2 * p + 2 * t * (1 - t) * q + t * t * r for p, q, r in zip(a, by, b)) for t in (i / steps for i in range(steps))]


def badge(place):
    """The pterodactyl flying in front of the moon, 1 m wide and facing +z."""
    at = lambda x, y: ((x - 128) / 252, (128 - y) / 252)
    parts = [
        turn([(-0.03, 0), (-0.03, 0.5), (0.018, 0.5), (0.03, 0.488), (0.03, 0.455), (0.0, 0.445), (0.0, 0)], cream, axis='z', around=72),
        turn([(-0.02, 0), (-0.02, 0.45), (0.016, 0.45), (0.016, 0)], navy, axis='z', around=72),
        turn([(0.0, 0), (0.0, 0.31), (0.024, 0.31), (0.032, 0.3), (0.032, 0)], moon, (0, 0.04, 0), 'z', 64),
    ]
    half = [*arc((128, 104), (172, 66), (230, 92)), *arc((230, 92), (204, 104), (194, 132)), *arc((194, 132), (172, 122), (160, 150)), *arc((160, 150), (142, 140), (128, 186))]
    wings = half + [(128, 186)] + [(256 - x, y) for x, y in half[:0:-1]]
    head_ = [(70, 62), (118, 64), *arc((118, 64), (130, 60), (180, 36)), (180, 36), (146, 82), (138, 118), (116, 118), (114, 84)]
    bird = fuse([slab([at(*p) for p in outline], -deep, 0, None, 0.006, 1) for outline, deep in ((wings, 0.055), (head_, 0.07))], orange, 0.008, 3, 'bird')
    bird.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Y'))
    parts.append(bird)
    parts.append(ball((*at(130, 74), 0.07), (0.018, 0.018, 0.012), black, detail=14))
    for o in parts:
        o.data.transform(place)


def kart():
    hull = fuse([
        loft([((0, 0.68, -1.82), 0.74, 0.22, 4), ((0, 0.69, -1.6), 0.96, 0.31, 4.5), ((0, 0.7, -0.9), 1.03, 0.34, 5), ((0, 0.7, 0.6), 1.03, 0.34, 5), ((0, 0.7, 1.2), 0.9, 0.34, 4.5), ((0, 0.7, 1.75), 0.76, 0.3, 4), ((0, 0.7, 1.92), 0.55, 0.2, 3.5)]),
        block((0, 0.98, 1.2), (1.5, 0.44, 1.2), r=0.15, shape=lambda x, y, z: (x * (1 if z < 0 else 0.88), y, z)),
        block((0, 1.32, -1.12), (1.76, 1.24, 0.4), r=0.17, shape=lambda x, y, z: (x * (1 if y < 0 else 0.9), y, z)),
        *[block((s * 0.9, 1.02, -0.16), (0.32, 0.56, 2.0), r=0.13) for s in (-1, 1)],
    ], hull_paint, 0.02, 5, 'hull')
    carve(hull, [block((0, 1.6, -0.12), (1.5, 1.5, 1.66), r=0.1)])
    body_, deep, light = linear(PURPLE), linear(SHADOW), linear(0x9A62F0)
    paint(hull, lambda p, n: mix(mix(deep, body_, smoothstep(0.4, 0.95, p.y)), light, 0.5 * smoothstep(1.1, 1.9, p.y)))
    on = Skin(hull)
    # Panels, as on an airplane.
    for s in (-1, 1):
        door = [(0.62, 1.12), (-0.62, 1.12), (-0.74, 0.7), (-0.6, 0.56), (0.58, 0.56), (0.72, 0.7)]
        line = [on.hit((s * 3, y, z), (-s, 0, 0), 0.0) for z, y in door]
        tube([p for p in line if p], 0.014, navy, closed=True, around=8, steps=5)
        for z, y in ((0.52, 1.02), (-0.54, 1.02), (0.56, 0.66), (-0.6, 0.66)):
            p = on.hit((s * 3, y, z), (-s, 0, 0), 0.004)
            if p:
                ball(p, (0.02, 0.034, 0.034), amber, detail=14)
        block((s * 0.91, 1.315, -0.16), (0.36, 0.11, 1.74), navy, r=0.05)
        # A round tank on each side.
        turn([(-0.5, 0), (-0.5, 0.09), (-0.44, 0.155), (-0.38, 0.17), (0.38, 0.17), (0.44, 0.155), (0.5, 0.09), (0.5, 0)], amber, (s * 1.13, 0.5, 0.05), 'z', 40)
        for z in (-0.24, 0.34):
            turn([(-0.045, 0.165), (-0.045, 0.186), (0.045, 0.186), (0.045, 0.165)], navy, (s * 1.13, 0.5, z), 'z', 40)
        # Exhausts.
        turn([(-1.6, 0.0), (-1.6, 0.21), (-2.2, 0.235), (-2.26, 0.235)], amber, (s * 0.5, 0.72, 0), 'z', 48)
        turn([(-2.2, 0.2), (-2.2, 0.25), (-2.24, 0.272), (-2.34, 0.272), (-2.38, 0.25), (-2.38, 0.215), (-2.34, 0.198), (-2.1, 0.19)], orange, (s * 0.5, 0.72, 0), 'z', 48)
        turn([(-2.14, 0), (-2.14, 0.2)], black, (s * 0.5, 0.72, 0), 'z', 40)
        # Orange headlights under heavy lids.
        turn([(1.5, 0), (1.5, 0.18), (1.8, 0.188), (1.84, 0.18), (1.84, 0.165), (1.8, 0.155)], navy, (s * 0.5, 0.98, 0), 'z', 48)
        ball((s * 0.5, 0.98, 1.81), (0.165, 0.165, 0.1), lamp, detail=36)
        lid = ball((s * 0.5, 0.985, 1.75), (0.23, 0.23, 0.21), detail=40)
        carve(lid, [block((s * 0.5, 0.72, 1.85), (0.9, 0.6, 0.9), r=0.01, rot=(0, 0, s * 0.3), steps=1)])
        fuse([lid], navy, 0.012, 3, 'lid')
    badge(Matrix.Translation((0, 1.205, 1.27)) @ Matrix.Rotation(-math.pi / 2, 4, 'X') @ Matrix.Scale(0.9, 4))
    badge(Matrix.Translation((0, 1.43, -1.33)) @ Matrix.Rotation(math.pi, 4, 'Y') @ Matrix.Scale(0.84, 4))
    fuse([block((0, 1.36, -0.78), (1.1, 0.96, 0.22), r=0.1), block((0, 0.96, -0.4), (1.16, 0.22, 0.9), r=0.1)], seat, 0.025, 3, 'seat')
    block((0, 1.15, 0.74), (1.44, 0.28, 0.24), dark, r=0.1)

    # The bumper is the head of a flying reptile.
    block((0, 0.57, 1.96), (2.46, 0.36, 0.36), navy, r=0.15, shape=lambda x, y, z: (x, y, z - 0.5 * abs(x)))
    for s in (-1, 1):
        ball((s * 1.2, 0.58, 1.83), (0.22, 0.25, 0.26), orange, detail=36)
    upper = loft([((0, 0.7, 1.86), 0.42, 0.15, 2.3), ((0, 0.7, 2.12), 0.38, 0.15, 2.3), ((0, 0.67, 2.4), 0.26, 0.115, 2.2), ((0, 0.62, 2.66), 0.13, 0.07, 2.1), ((0, 0.54, 2.84), 0.04, 0.035, 2)])
    lower = loft([((0, 0.48, 1.86), 0.36, 0.09, 2.3), ((0, 0.47, 2.12), 0.32, 0.085, 2.3), ((0, 0.47, 2.4), 0.2, 0.06, 2.2), ((0, 0.48, 2.62), 0.07, 0.03, 2)])
    yellow_, tip = linear(BEAK), linear(TIP)
    for o in (upper, lower):
        paint(fuse([o], beak, 0.014, 3, 'bumper beak'), lambda p, n: mix(yellow_, tip, smoothstep(2.5, 2.8, p.z)))
    loft([((0, 0.57, 1.9), 0.33, 0.07, 2.2), ((0, 0.57, 2.2), 0.28, 0.06, 2.2), ((0, 0.56, 2.45), 0.14, 0.04, 2)], mouth)
    for s in (-1, 1):
        ball((s * 0.13, 0.815, 2.24), (0.035, 0.02, 0.07), black, rot=(0.2, 0, 0), detail=16)

    # The spoiler ends in the tips of two wings.
    block((0, 1.98, -1.72), (2.42, 0.15, 0.66), navy, r=0.07, rot=(-0.1, 0, 0), shape=lambda x, y, z: (x, y * (1 if z > 0 else 0.7), z))
    for s in (-1, 1):
        block((s * 0.74, 1.46, -1.56), (0.16, 1.02, 0.34), navy, r=0.06, rot=(0.12, 0, 0))
        tip_ = [*arc((-1.32, 1.88), (-1.62, 2.4), (-2.3, 2.54), 14), *arc((-2.3, 2.54), (-2.02, 2.32), (-2.16, 2.18), 8), *arc((-2.16, 2.18), (-1.98, 2.1), (-2.04, 1.88), 7), (-2.04, 1.88)]
        fuse([slab(tip_, *sorted((s * 1.18, s * 1.3)), None, 0.01, 1)], orange, 0.016, 6, 'wing tip')
        tube([(s * 1.24, y, z) for z, y in ((-1.32, 1.9), (-1.5, 2.13), (-1.72, 2.31), (-2.0, 2.45), (-2.32, 2.54))], 0.075, bone, lambda t: 1 - 0.6 * t, around=16)
        tube([(s * 1.24, y, z) for z, y in ((-1.4, 1.95), (-1.78, 2.12), (-2.14, 2.2))], 0.07, bone, lambda t: 1 - 0.5 * t, around=14)


def wheels():
    """The rims are propellers."""
    for x, z, r in ((1.25, 1.15, 0.5), (1.3, -1.15, 0.6)):
        for s in (-1, 1):
            at, w = (s * x, r, z), 0.24
            turn([(-w * 0.8, r * 0.6), (-w, r * 0.74), (-w, r * 0.88), (-w * 0.8, r * 0.95), (-w * 0.3, r * 0.965), (w * 0.3, r * 0.965), (w * 0.8, r * 0.95), (w, r * 0.88), (w, r * 0.74), (w * 0.8, r * 0.6)], rubber, at, around=72)
            for k in range(10):
                o = block((0, r * 0.955, 0), (w * 2.06, r * 0.1, r * 0.24), tread, r=0.022, steps=2)
                o.data.transform(Matrix.Translation(at) @ Matrix.Rotation(2 * math.pi * k / 10, 4, 'X'))
            out = lambda d: s * d * w
            turn([(out(0.45), 0), (out(0.45), r * 0.62)], dark, at)
            turn([(out(0.4), r * 0.6), (out(0.95), r * 0.58), (out(1.07), r * 0.62), (out(1.07), r * 0.7), (out(0.98), r * 0.75), (out(0.5), r * 0.75)], amber, at)
            for k in range(6):
                a = 2 * math.pi * k / 6
                way = lambda d, turn_: (at[1] + r * d * math.cos(a + turn_), at[2] + r * d * math.sin(a + turn_))
                blade = tube([(at[0] + out(0.82 - 0.12 * i), *way(d, t)) for i, (d, t) in enumerate(((0.12, 0), (0.3, 0.12), (0.46, 0.4), (0.62, 0.78)))], r * 0.105, amber, lambda t: 0.8 + 0.5 * math.sin(math.pi * t), around=16)
                blade.data.transform(Matrix.Translation((at[0] + out(0.72), 0, 0)) @ Matrix.Diagonal((0.62, 1, 1, 1)) @ Matrix.Translation((-at[0] - out(0.72), 0, 0)))
            ball((at[0] + out(0.86), r, z), (0.075, r * 0.2, r * 0.2), orange, detail=32)
        tube([(-x + 0.1, r, z), (x - 0.1, r, z)], 0.07, dark)


# ---------- The pterodactyl ----------
def head():
    skull = [
        ball(h(0, 0.14, -0.04), (0.45, 0.45, 0.5), detail=48),
        loft([(h(0, 0.21, 0.0), 0.4, 0.31, 2.2), (h(0, 0.2, 0.4), 0.35, 0.27, 2.3), (h(0, 0.165, 0.7), 0.28, 0.205, 2.3), (h(0, 0.14, 0.86), 0.2, 0.15, 2.2)]),
        loft([(h(0, -0.23, -0.1), 0.35, 0.18, 2.2), (h(0, -0.3, 0.35), 0.315, 0.165, 2.3), (h(0, -0.335, 0.66), 0.265, 0.15, 2.3), (h(0, -0.335, 0.8), 0.18, 0.1, 2.2)]),
        loft([(h(0, -0.07, 0.0), 0.37, 0.3, 2.3), (h(0, -0.08, 0.4), 0.335, 0.28, 2.3), (h(0, -0.09, 0.68), 0.27, 0.24, 2.3), (h(0, -0.09, 0.82), 0.18, 0.18, 2.2)]),
        tube([h(0, -0.86, -0.04), h(0, -0.5, -0.12), h(0, -0.05, -0.08)], 0.27, around=28),
    ]
    for s in (-1, 1):
        skull += [ball(h(s * 0.29, 0.3, 0.24), (0.2, 0.21, 0.23)), ball(h(s * 0.3, -0.12, 0.12), (0.13, 0.16, 0.22))]
    # The mouth is a single cut from the cheek to the tip, which goes up at the corner and opens toward the front.
    line = [(0.37, -0.045), (0.42, -0.05), (0.52, -0.045), (0.75, -0.025), (1.25, 0.005), (1.7, -0.03), (2.0, -0.135), (2.4, -0.34), (2.4, -0.4), (1.98, -0.215), (1.7, -0.215), (1.25, -0.235), (0.85, -0.225), (0.62, -0.18), (0.46, -0.105), (0.39, -0.065)]
    cut = lambda: slab([(HEAD.z + z, HEAD.y + y) for z, y in line], -0.7, 0.7, None, 0.004, 1)
    skull = fuse(skull, None, 0.018, 7, 'skull')
    carve(skull, [cut()])
    skull = fuse([skull], hide, 0.014, 3, 'skull')
    wine = linear(0x7A2230)
    inside = lambda q, n, wide: smoothstep(0.5, 0.7, abs(n.y)) * smoothstep(-0.27, -0.24, q.y) * smoothstep(0.04, 0.02, q.y) * smoothstep(wide, wide * 0.9, abs(q.x))
    skin, pale, band, stripe = linear(ORANGE), linear(BELLY), linear(0xF4CF93), linear(0xE8661A)

    def skin_color(p, n):
        q = p - HEAD
        c = mix(skin, stripe, 0.55 * smoothstep(0.1, 0.55, noise.noise(p * 4.5)) * smoothstep(0.15, -0.35, q.z))
        front = smoothstep(0.24, 0.19, abs(q.x)) * smoothstep(-0.3, -0.38, q.y) * smoothstep(0.0, 0.06, q.z)
        c = mix(c, mix(pale, band, smoothstep(0.3, 0.8, math.sin(q.y * 42))), front)
        return mix(c, wine, smoothstep(0.36, 0.39, q.z) * smoothstep(-0.025, -0.01, q.y + min(0.225, 0.06 + 0.5 * (q.z - 0.4))) * smoothstep(-0.005, -0.02, q.y) * smoothstep(0.0, -0.015, abs(q.x) - 0.315 + 0.23 * (q.z - 0.4)))
    paint(skull, skin_color)

    # The beak covers the end of the snout, like a horn.
    upper = loft([(h(0, 0.155, 0.62), 0.29, 0.2, 2.3), (h(0, 0.15, 0.8), 0.25, 0.19, 2.3), (h(0, 0.11, 1.25), 0.165, 0.13, 2.2), (h(0, 0.045, 1.68), 0.095, 0.085, 2.1), (h(0, -0.055, 1.98), 0.045, 0.055, 2), (h(0, -0.17, 2.1), 0.02, 0.03, 2)])
    # The jaw is as thick as the beak above it.
    lower = loft([(h(0, y, z), w, t, 2.3) for z, y, w, t in ((0.62, -0.3, 0.285, 0.2), (0.8, -0.295, 0.25, 0.19), (1.25, -0.27, 0.165, 0.14), (1.62, -0.235, 0.09, 0.085), (1.82, -0.21, 0.045, 0.05), (1.93, -0.2, 0.014, 0.016))])
    base, horn, tip = linear(0xFFA63C), linear(BEAK), linear(TIP)
    for o in (upper, lower):
        carve(o, [cut()])
        paint(fuse([o], beak, 0.009, 5, 'beak'), lambda p, n: mix(mix(mix(base, horn, smoothstep(0.6, 1.0, p.z - HEAD.z)), tip, smoothstep(1.55, 2.0, p.z - HEAD.z)), wine, inside(p - HEAD, n, 0.245 - 0.17 * (p.z - HEAD.z - 0.8)) * smoothstep(1.7, 1.55, p.z - HEAD.z)))
    # A flat tongue that lies on the jaw and curls up at the tip.
    loft([(h(0, -0.2, 0.55), 0.13, 0.05, 2.2), (h(0, -0.205, 0.8), 0.14, 0.05, 2.2), (h(0, -0.2, 1.05), 0.11, 0.042, 2.2), (h(0, -0.175, 1.24), 0.075, 0.034, 2.1), (h(0, -0.15, 1.33), 0.03, 0.02, 2)], tongue)

    # The bony crest carries the line of the beak backward.
    ridge = fuse([loft([(h(0, 0.42, 0.62), 0.05, 0.04, 2), (h(0, 0.5, 0.32), 0.11, 0.14, 2), (h(0, 0.58, -0.2), 0.145, 0.28, 2), (h(0, 0.76, -0.75), 0.105, 0.24, 2), (h(0, 0.98, -1.28), 0.065, 0.14, 2), (h(0, 1.18, -1.68), 0.025, 0.04, 2)])], crest, 0.014, 4, 'crest')
    red, shade, glow_ = linear(0xD9401C), linear(0x9C2614), linear(0xF26A2A)

    def crest_color(p, n):
        q = p - HEAD
        c = mix(red, shade, smoothstep(-0.7, -1.6, q.z))
        return mix(c, glow_, 0.75 * smoothstep(0.55, 0.85, math.sin((q.y * 0.9 + q.z * 0.35) * 26)) * smoothstep(0.3, 0.0, q.z) * smoothstep(-1.4, -0.9, q.z))
    paint(ridge, crest_color)

    for s in (-1, 1):
        ball(h(s * 0.11, 0.29, 1.02), (0.022, 0.028, 0.09), claw, rot=(0.2, 0, 0), detail=16)
        # Alert eyes under slanted brows.
        eye, way = Vector(h(s * 0.33, 0.31, 0.33)), Vector((s * 0.42, 0.02, 1)).normalized()
        yaw = math.atan2(way.x, way.z)
        ball(eye, (0.15, 0.165, 0.14), yellow, detail=44)
        ball(eye + way * 0.118, (0.056, 0.105, 0.035), black, rot=(0, yaw, 0))
        ball(eye + way * 0.146 + Vector((0.026, 0.045, 0)), (0.024, 0.029, 0.014), white, detail=20)
        ball(eye + way * 0.146 + Vector((-0.02, -0.045, 0)), (0.011, 0.012, 0.008), white, detail=14)
        tube([eye + Vector((-s * 0.17, 0.045, 0.13)), eye + Vector((-s * 0.06, 0.12, 0.15)), eye + Vector((s * 0.07, 0.17, 0.09)), eye + Vector((s * 0.13, 0.17, -0.02))], 0.062, bone, lambda t: 0.65 + 0.5 * math.sin(math.pi * min(1, t * 1.1)), around=18)
        # The lower lid keeps the eye inside the head.
        tube([eye + Vector((-s * 0.15, -0.07, 0.1)), eye + Vector((-s * 0.02, -0.165, 0.085)), eye + Vector((s * 0.13, -0.1, 0.03))], 0.032, limbs, lambda t: 0.5 + 0.6 * math.sin(math.pi * t), around=12)


# Where the fingers of a half open wing end, and the hand that they come from. The left wing.
GRIP = Vector((0.56, 1.52, 0.35))
FINGERS = [(2.1, 2.98, -0.45), (2.65, 2.23, -1.1), (2.1, 1.7, -1.45), (1.25, 1.52, -1.3), (0.42, 1.53, -0.75)]


def wing(grip, ends, part, size=1.0):
    """The skin hangs between the fingers and dips at its edge."""
    BETWEEN, OUT, ARC = 12, 14, 0.2 * size
    grip, ends = Vector(grip), [Vector(e) for e in ends]
    ways, n = [e - grip for e in ends], len(ends) - 1
    rise = lambda way, v: way * v + Vector((0, ARC * math.sin(v * math.pi), 0))
    bm, rows = bmesh.new(), []
    for i in range(n * BETWEEN + 1):
        d = min(n - 1, i // BETWEEN)
        f = i / BETWEEN - d
        sag = math.sin(f * math.pi)
        edge = ways[d].lerp(ways[d + 1], f) * (1 - 0.3 * max(0, sag) ** 0.8)
        rows.append([bm.verts.new(grip + rise(edge, v) - Vector((0, 0.1 * size * sag * math.sin(v * math.pi), 0))) for v in (0.04 + 0.96 * j / OUT for j in range(OUT + 1))])
    for a, b in zip(rows, rows[1:]):
        for j in range(OUT):
            bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
    sheet = modify(from_bmesh(bm, membrane, 'membrane'), 'SOLIDIFY', thickness=0.045 * size, offset=0)
    near, far = linear(0xFF9A3E), linear(WING)
    longest = max(w.length for w in ways)
    paint(sheet, lambda p, n_: mix(mix(near, far, smoothstep(0.1, 0.62, (p - grip).length / longest)), near, 0.3 * smoothstep(0.1, 0.5, noise.noise(p * 5))))
    belongs(sheet, part)
    # The bone at the front of the wing is the thickest.
    bones = [ball(grip, 0.13 * size, detail=24)]
    for k, way in enumerate(ways[:-1]):
        bones.append(tube([grip + rise(way, 1.05 * t) for t in (0, 0.2, 0.4, 0.6, 0.8, 1)], (0.082 if k else 0.12) * size, None, lambda t: 1 - 0.72 * t, around=16, steps=5))
        if not k:
            bones += [ball(grip + rise(way, 0.45), 0.115 * size, detail=20)]
    belongs(fuse(bones, bone, 0.016, 3, 'bones'), part)


def wings():
    for s, part in ((1, 'leftWing'), (-1, 'rightWing')):
        flip = lambda p: (s * p[0], p[1], p[2])
        wing(flip(GRIP), [flip(e) for e in FINGERS], part)


def body():
    trunk = [ball((0, 1.36, -0.34), (0.54, 0.62, 0.45), detail=48), ball((0, 1.68, -0.32), (0.48, 0.3, 0.36)), ball((0, 1.06, -0.2), (0.58, 0.28, 0.5))]
    sleeve = lambda s: [ball((s * 0.47, 1.66, -0.28), (0.21, 0.21, 0.21)), tube([(s * 0.46, 1.66, -0.28), (s * 0.72, 1.42, -0.1), (s * 0.67, 1.36, 0.16), (s * 0.47, 1.45, 0.42)], 0.155, None, lambda t: 1.1 - 0.3 * t, around=20)]
    for s in (-1, 1):
        trunk.append(tube([(s * 0.26, 1.02, 0), (s * 0.34, 1.12, 0.33), (s * 0.34, 0.95, 0.58)], 0.18, around=18))
    trunk += [*sleeve(1), ball((-0.47, 1.66, -0.28), (0.18, 0.18, 0.18))]
    paint(belongs(fuse(sleeve(-1), hide, 0.02, 7, 'right arm'), 'arm'), lambda p, n: linear(ORANGE))
    trunk = fuse(trunk, hide, 0.02, 8, 'trunk')
    skin, pale, band = linear(ORANGE), linear(BELLY), linear(0xF4CF93)

    def color(p, n):
        edge = (p.x / 0.34) ** 2 + ((p.y - 1.42) / 0.56) ** 2
        return mix(skin, mix(pale, band, smoothstep(0.3, 0.8, math.sin(p.y * 42))), smoothstep(1.06, 0.94, edge) * (1 if n.z > 0.05 and p.z > -0.12 and abs(p.x) < 0.4 else 0))
    paint(trunk, color)
    steering_wheel(dark, metal, amber)
    for s in (-1, 1):
        for tip, way in hand(s, limbs, (-0.8, 0, 0.8), 0.06, 0.16):
            belongs(tooth(tip, 0.13, 0.042, claw, way), side(s))


def raised_arm():
    # It hangs from the shoulder. The game brings it to the kart and swings it, with its wing open.
    at = lambda x, y, z: (AWAY + x, y, z)
    paint(fuse([ball(at(0, 0, 0), 0.2), tube([at(0, 0, 0), at(-0.03, -0.36, 0.02), at(0, -0.7, 0.05)], 0.16, None, lambda t: 1.05 - 0.25 * t, around=20)], hide, 0.02, 7, 'raised sleeve'), lambda p, n: linear(ORANGE))
    clay = [ball(at(0, -0.8, 0.06), (0.17, 0.18, 0.15)), tube([at(0, -0.6, 0.04), at(0, -0.8, 0.06)], 0.13, around=16)]
    for x in (-0.12, 0, 0.12):
        clay.append(tube([at(x * 0.7, -0.84, 0.07), at(x * 1.3, -0.98, 0.09), at(x * 1.4, -1.06, 0.12)], 0.064, None, lambda t: 1.1 - 0.25 * t, around=14))
        tooth(at(x * 1.42, -1.08, 0.13), 0.13, 0.042, claw, (x, -1, 0.25))
    fuse(clay, limbs, 0.014, 5, 'raised hand')
    # The fingers of the wing, as they look with the arm up: to the side and up. The arm turns this much.
    c, s = math.cos(2.6), math.sin(2.6)
    wing(at(0, -0.72, -0.08), [at(-(a * c + b * s) * 0.8, (b * c - a * s) * 0.8, -0.28) for a, b in ((1.35, 1.35), (1.95, 0.5), (1.5, -0.2), (0.8, -0.55), (0, -0.45))], 'raised', 0.85)


def socket():
    flag_socket(dark)


if __name__ == '__main__':
    run('kartodactyl', materials, [(kart, 'kart'), (wheels, 'wheels'), (head, 'head'), (wings, 'leftWing'), (body, 'body'), (raised_arm, 'raised'), (socket, 'kart')])
