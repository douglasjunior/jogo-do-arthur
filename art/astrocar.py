"""Astrocar: an astronaut with a golden visor, in a toy rocket on wheels. Run with Blender: blender -b -P art/astrocar.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from hero import *

WHITE, CREAM, ORANGE, TEAL, SLATE, NAVY = 0xF4F6FC, 0xF6F1E2, 0xFF7A1A, 0x12B5AC, 0x5F7090, 0x1F55D6
GOLD, HONEY, AMBER, CYAN = 0xFFD257, 0xF7A51C, 0xC4600E, 0x35F0E0


def materials():
    global suit, joint, glove, pack, visor, shine, hull_paint, orange, tail, teal, slate, dark, blue, yellow, white, red, green, lamp, ember, fire, rubber, tread, rim, seat
    suit = finish('suit', WHITE, 0.8, fuzz=0.25, bump=('noise', 0.03, 0.003))
    joint = finish('joint', ORANGE, 0.6, fuzz=0.15, bump=('noise', 0.02, 0.003))
    glove = finish('glove', SLATE, 0.55, bump=('noise', 0.02, 0.003))
    pack = finish('pack', 0xAEB9D0, 0.35, coat=0.5)
    visor = finish('visor', HONEY, 0.1, metal=0.25, coat=1, painted=True)
    shine = finish('shine', 0xFFF8DC, 0.2, glow=0.35)
    hull_paint = finish('hull', CREAM, 0.28, coat=0.8, painted=True)
    white = finish('white', WHITE, 0.22, coat=0.9)
    orange = finish('orange', ORANGE, 0.22, coat=0.9)
    tail = finish('tail', ORANGE, 0.22, coat=0.9, painted=True)
    teal = finish('teal', TEAL, 0.22, coat=0.9)
    slate = finish('slate', SLATE, 0.3, metal=0.3, coat=0.5)
    dark = finish('dark', 0x23263A, 0.45)
    blue = finish('blue', NAVY, 0.25, coat=0.8)
    yellow = finish('yellow', 0xFFD23F, 0.25, coat=0.8)
    red = finish('red', 0xFF4D4D, 0.2, coat=1)
    green = finish('green', 0x3DDC6A, 0.2, coat=1)
    lamp = finish('violet', CYAN, 0.15, coat=1, glow=0.7)  # What shines in the game.
    ember = finish('ember', 0xFF6A12, 0.5, glow=0.7)
    fire = finish('fire', 0xFFD84A, 0.5, glow=0.9)
    rubber = finish('rubber', 0x2B3044, 0.75, bump=('noise', 0.012, 0.004))
    tread = finish('tread', 0x56607E, 0.7, bump=('noise', 0.012, 0.003))
    rim = finish('rim', CREAM, 0.28, coat=0.8)
    seat = finish('seat', 0x3C4260, 0.6, bump=('noise', 0.015, 0.003))


def hoop(at, way, radius, thick, material):
    """A ring around a direction."""
    at, way = Vector(at), Vector(way).normalized()
    a = way.orthogonal().normalized()
    b = way.cross(a)
    return tube([at + (a * math.cos(k * math.pi / 12) + b * math.sin(k * math.pi / 12)) * radius for k in range(24)], thick, material, closed=True, around=16, steps=3)


def crest(place, size):
    """A blue shield with a star and a planet with a ring. It is made facing z."""
    half = [(0, 0.54), (0.34, 0.54), (0.46, 0.5), (0.5, 0.38), (0.48, 0.12), (0.4, -0.12), (0.26, -0.36), (0.1, -0.53), (0, -0.57)]
    shield = half + [(-x, y) for x, y in half[-2:0:-1]]
    star = [((0.32 if i % 2 == 0 else 0.15) * math.sin(i * math.pi / 5) - 0.08, (0.32 if i % 2 == 0 else 0.15) * math.cos(i * math.pi / 5) + 0.1) for i in range(10)]
    # A slab is cut across x, so it turns to face z.
    face = Matrix.Rotation(-math.pi / 2, 4, 'Y')
    made = []
    for outline, grow, z0, z1, material, r in ((shield, 1.16, -0.06, 0.03, white, 0.02), (shield, 0.98, 0, 0.07, blue, 0.02), (star, 1, 0.03, 0.12, yellow, 0.02)):
        # Fused, because the light model dents a flat star with a single large face.
        o = fuse([slab([(x * grow, y * grow) for x, y in outline], z0, z1, None, r)], material, 0.012, 3, 'crest')
        o.data.transform(face)
        made.append(o)
    made.append(ball((0.2, -0.2, 0.09), (0.125, 0.125, 0.09), white))
    made.append(tube([(0.2 + 0.23 * math.cos(a), -0.2 + 0.09 * math.cos(a) + 0.05 * math.sin(a), 0.1 - 0.11 * math.sin(a)) for a in (k * math.pi / 10 for k in range(20))], 0.026, orange, closed=True, steps=3))
    for o in made:
        o.data.transform(place @ Matrix.Scale(size, 4))
        o['fine'] = 2
    return made


# ---------- The rocket ----------
def plates(p, n):
    """Paint in large plates, with seams between them and a few colored ones."""
    seams = min(abs(p.z - z) for z in (-1.42, -0.62, 0.36, 1.22))
    level = 0.62
    seam = min(seams, abs(p.y - level) if -1.42 < p.z < 1.22 and abs(p.x) > 0.6 else 1)
    color = linear(CREAM)
    if p.z > 1.22 and p.y < 1.0:
        color = linear(ORANGE)
    elif p.y < level:
        color = linear(TEAL) if -0.62 < p.z < 0.36 else linear(0xE6E0CD)
    elif -1.42 < p.z < -0.62 and abs(p.x) > 0.8:
        color = linear(ORANGE)
    return mix(linear(0x8C8FA3), color, smoothstep(0.008, 0.02, seam))


def engine(s):
    """A large bell with fire inside."""
    x, y = s * 0.47, 0.76
    turn([(-1.55, 0), (-1.55, 0.27), (-1.72, 0.29), (-1.9, 0.27), (-1.96, 0.2), (-2.0, 0)], slate, (x, y, 0), 'z', 48)
    turn([(-1.92, 0.12), (-1.95, 0.2), (-2.05, 0.255), (-2.2, 0.31), (-2.38, 0.35), (-2.46, 0.355), (-2.49, 0.335), (-2.47, 0.3), (-2.3, 0.265), (-2.1, 0.2), (-2.06, 0.12)], white, (x, y, 0), 'z', 56)
    hoop((x, y, -2.42), (0, 0, 1), 0.338, 0.045, orange)
    hoop((x, y, -1.97), (0, 0, 1), 0.225, 0.045, teal)
    turn([(-2.08, 0), (-2.08, 0.19), (-2.2, 0.255), (-2.36, 0.29), (-2.35, 0.26), (-2.2, 0.2), (-2.16, 0)], dark, (x, y, 0), 'z', 48)
    # A flame with a bright heart.
    for wide, long, material in ((0.2, 0.26, ember), (0.12, 0.34, fire)):
        ball((x, y, -2.16), (wide, wide, long), material)['fine'] = 2


def fin(s):
    """The tail leans outward, so that it shows from behind."""
    lean = Matrix.Translation((s * 0.8, 0.9, 0)) @ Matrix.Rotation(-s * 0.26, 4, 'Z') @ Matrix.Translation((0, -0.9, 0))
    edge = [(-0.72, 0.85), (-0.95, 1.25), (-1.28, 1.8), (-1.48, 2.1), (-1.72, 2.25), (-1.95, 2.24), (-2.04, 2.08), (-2.02, 1.8), (-1.94, 1.4), (-1.86, 0.85)]
    # One piece with a painted tip. As two pieces, the light model showed stains where they met.
    o = fuse([slab([(p.x, p.y) for p in smooth_line([(z, y, 0) for z, y in edge], 5)], -0.1, 0.1, None, 0.06)], tail, 0.014, 6, 'fin')
    paint(o, lambda p, n: mix(mix(linear(ORANGE), linear(TEAL), smoothstep(1.7, 1.712, p.y)), linear(WHITE), smoothstep(1.79, 1.802, p.y)))
    o.data.transform(lean)
    o['fine'] = 1.5


def cannon(s):
    """Only for show: a toy with a round tip."""
    at = (s * 1.3, 1.24, 0)
    block((s * 1.12, 1.08, -0.22), (0.42, 0.22, 0.5), slate, r=0.07)
    turn([(-0.62, 0), (-0.62, 0.13), (-0.58, 0.19), (-0.48, 0.235), (-0.1, 0.25), (0.08, 0.235), (0.24, 0.17), (0.28, 0)], white, at, 'z', 48)
    turn([(0.2, 0), (0.2, 0.125), (0.9, 0.105), (0.94, 0)], slate, at, 'z', 40)
    turn([(0.86, 0), (0.86, 0.12), (0.9, 0.165), (1.12, 0.175), (1.17, 0.15), (1.17, 0.1), (1.1, 0.09), (1.1, 0)], orange, at, 'z', 40)
    ball((at[0], at[1], 1.13), (0.095, 0.095, 0.09), lamp)
    hoop((at[0], at[1], -0.36), (0, 0, 1), 0.235, 0.04, orange)
    hoop((at[0], at[1], 0.05), (0, 0, 1), 0.232, 0.04, teal)
    for z in (0.42, 0.56, 0.7):
        hoop((at[0], at[1], z), (0, 0, 1), 0.115, 0.032, white)


def kart():
    hull = fuse([
        loft([((0, 0.72, -1.8), 0.7, 0.3, 3.2), ((0, 0.72, -1.55), 0.94, 0.38, 3.6), ((0, 0.72, -0.8), 1.04, 0.4, 4), ((0, 0.72, 0.5), 1.04, 0.4, 4), ((0, 0.74, 1.15), 0.9, 0.42, 3.4), ((0, 0.74, 1.6), 0.72, 0.4, 2.8), ((0, 0.74, 1.95), 0.5, 0.32, 2.3)]),
        loft([((0, 0.98, 0.7), 0.78, 0.3, 3.2), ((0, 0.96, 1.1), 0.74, 0.29, 2.8), ((0, 0.9, 1.6), 0.56, 0.22, 2.4), ((0, 0.84, 1.9), 0.36, 0.14, 2.2)]),
        block((0, 1.28, -1.14), (1.72, 1.24, 0.42), r=0.19),
        *[block((s * 0.9, 1.0, -0.16), (0.32, 0.6, 2.0), r=0.13) for s in (-1, 1)],
    ], hull_paint, 0.014, 8, 'hull')
    carve(hull, [block((0, 1.6, -0.12), (1.5, 1.5, 1.66), r=0.1)])
    paint(hull, plates)
    hull['fine'] = 1.5
    on = Skin(hull)
    # The nose of the rocket.
    turn([(1.74, 0), (1.74, 0.36), (1.8, 0.43), (1.87, 0.43), (1.98, 0.36), (2.12, 0.27), (2.26, 0.175), (2.34, 0.115), (2.38, 0.06), (2.395, 0)], teal, (0, 0.74, 0), 'z', 56)
    hoop((0, 0.74, 1.84), (0, 0, 1), 0.42, 0.055, white)
    # A padded edge around the cockpit.
    edge = [(-0.86, 1.3, -0.95), (-0.88, 1.32, -0.2), (-0.86, 1.31, 0.55), (-0.7, 1.29, 0.82), (-0.3, 1.31, 0.92), (0.3, 1.31, 0.92), (0.7, 1.29, 0.82), (0.86, 1.31, 0.55), (0.88, 1.32, -0.2), (0.86, 1.3, -0.95)]
    tube(edge, 0.075, joint, around=16)
    top = on.hit((0, 3, 1.32), (0, -1, 0))
    crest(Matrix.Translation(top + Vector((0, 0.02, 0))) @ Matrix.Rotation(-math.pi / 2 + 0.16, 4, 'X'), 0.56)
    # A bumper like a short wing, with a round lamp on each side.
    fuse([block((0, 0.5, 1.72), (2.5, 0.3, 0.5), r=0.13, shape=lambda x, y, z: (x, y, z - 0.42 * x * x))], white, 0.015, 4, 'bumper')
    for s in (-1, 1):
        block((s * 1.17, 0.5, 1.56), (0.24, 0.38, 0.62), orange, r=0.1, rot=(0, s * 0.3, 0))
        turn([(1.3, 0), (1.3, 0.2), (1.62, 0.25), (1.76, 0.255), (1.8, 0.235), (1.8, 0.19), (1.74, 0.18), (1.74, 0)], white, (s * 0.72, 0.9, 0), 'z', 48)
        hoop((s * 0.72, 0.9, 1.78), (0, 0, 1), 0.215, 0.04, orange)
        ball((s * 0.72, 0.9, 1.72), (0.185, 0.185, 0.12), lamp)
        # Air vents ahead of the rear wheels.
        for i in range(3):
            block((s * 1.05, 0.78 + i * 0.13, 0.12), (0.07, 0.07, 0.4), teal, r=0.03)
        engine(s)
        fin(s)
        cannon(s)
    fuse([block((0, 1.36, -0.78), (1.1, 0.96, 0.22), r=0.1), block((0, 0.96, -0.4), (1.16, 0.22, 0.9), r=0.1)], seat, 0.025, 3, 'seat')
    block((0, 1.12, 0.74), (1.4, 0.26, 0.24), dark, r=0.1)


def life_support():
    """The part that players see during the race: air tanks around the crest."""
    block((0, 1.42, -1.44), (1.0, 0.86, 0.28), pack, r=0.09)
    crest(Matrix.Translation((0, 1.46, -1.6)) @ Matrix.Rotation(math.pi, 4, 'Y'), 0.52)
    for s in (-1, 1):
        x = s * 0.52
        turn([(1.02, 0), (1.03, 0.09), (1.09, 0.155), (1.18, 0.175), (1.66, 0.175), (1.75, 0.155), (1.81, 0.09), (1.82, 0)], teal, (x, 0, -1.56), 'y', 40)
        turn([(1.79, 0), (1.79, 0.07), (1.91, 0.07), (1.93, 0.05), (1.93, 0)], slate, (x, 0, -1.56), 'y', 32)
        for y in (1.2, 1.63):
            hoop((x, y, -1.56), (0, 1, 0), 0.172, 0.03, white)
        tube([(x, 1.88, -1.56), (x * 0.9, 1.98, -1.5), (x * 0.5, 1.98, -1.42), (x * 0.36, 1.84, -1.36)], 0.045, joint, around=14)
    for x, material in ((-0.15, red), (0, yellow), (0.15, green)):
        ball((x, 1.09, -1.585), (0.052, 0.052, 0.035), material)


def wheels():
    """Wheels of a vehicle for the Moon, with thick treads and round holes."""
    for x, z, r in ((1.25, 1.15, 0.5), (1.3, -1.15, 0.6)):
        for s in (-1, 1):
            at, w = (s * x, r, z), 0.24
            turn([(-w * 0.8, r * 0.6), (-w, r * 0.74), (-w, r * 0.86), (-w * 0.8, r * 0.92), (-w * 0.3, r * 0.935), (w * 0.3, r * 0.935), (w * 0.8, r * 0.92), (w, r * 0.86), (w, r * 0.74), (w * 0.8, r * 0.6)], rubber, at, around=72)
            for k in range(11):  # Treads in the shape of an arrow.
                for half in (-1, 1):
                    o = block((half * w * 0.48, r * 0.945, 0), (w * 1.05, r * 0.13, r * 0.2), tread, r=0.025, rot=(0, half * 0.42, 0), steps=3)
                    o.data.transform(Matrix.Translation(at) @ Matrix.Rotation(2 * math.pi * k / 11, 4, 'X'))
            out = lambda d: s * d * w
            turn([(out(0.5), r * 0.78), (out(1.06), r * 0.78), (out(1.14), r * 0.75), (out(1.14), r * 0.67), (out(1.08), r * 0.63), (out(0.7), r * 0.62)], orange, at, 'x', 72)
            turn([(out(0.5), r * 0.66), (out(0.92), r * 0.66), (out(1.04), r * 0.4), (out(1.08), 0)], rim, at, 'x', 72)
            for k in range(6):
                a = math.pi * k / 3
                o = ball((out(0.98), r * 0.455, 0), (0.035, r * 0.115, r * 0.115), dark, detail=24)
                o.data.transform(Matrix.Translation(at) @ Matrix.Rotation(a, 4, 'X'))
            turn([(out(0.8), r * 0.27), (out(1.2), r * 0.27), (out(1.36), r * 0.2), (out(1.42), 0)], teal, at, 'x', 48)
        tube([(-x + 0.1, r, z), (x - 0.1, r, z)], 0.07, dark)


# ---------- The astronaut ----------
HELMET = Vector((0.78, 0.75, 0.76))


def on_helmet(yaw, pitch, lift=1.0):
    return HEAD + Vector((math.sin(yaw) * math.cos(pitch) * HELMET.x, math.sin(pitch) * HELMET.y, math.cos(yaw) * math.cos(pitch) * HELMET.z)) * lift


def patch(yaw, pitch, wide, high, square, lift, material, steps=24, around=96):
    """A piece with round corners that lies on the helmet. lift(t) is how far out it is, from its middle to its edge."""
    bm, last = bmesh.new(), None
    corner = lambda v: math.copysign(abs(v) ** (2 / square), v)
    where = [(t, lift(t)) for t in (i / steps for i in range(1, steps + 1))] + [(1, 0.93)]
    for t, out in where:
        row = [bm.verts.new(on_helmet(yaw + wide * t * corner(math.cos(a)), pitch + high * t * corner(math.sin(a)), out)) for a in (2 * math.pi * k / around for k in range(around))]
        if last:
            for k in range(around):
                bm.faces.new((last[k - 1], last[k], row[k], row[k - 1]))
        else:
            bm.faces.new(row)
        last = row
    bm.faces.new(last[::-1])
    return from_bmesh(bm, material, 'patch')


VISOR = (0, -0.04, 0.98, 0.6, 3)


def head():
    ball(HEAD, HELMET, white, detail=72)['fine'] = 1.5
    glass = patch(*VISOR, lambda t: 1.075 - 0.065 * t ** 3, visor)
    glass['fine'] = 1.5

    def mirror(p, n):
        """The visor reflects a bright sky over the ground, as a toy painter would do it."""
        y = (p.y - HEAD.y) / HELMET.y
        sky = mix(linear(HONEY), linear(GOLD), smoothstep(-0.05, 0.45, y))
        hills = -0.17 + 0.06 * math.sin(p.x * 5 + 0.6)
        color = mix(linear(AMBER), sky, smoothstep(hills - 0.012, hills + 0.012, y))
        return mix(color, linear(HONEY), 0.45 * smoothstep(-0.2, -0.6, y))
    paint(glass, mirror)
    # Large highlights take the place of the eyes, which the visor hides.
    patch(-0.5, 0.2, 0.2, 0.17, 2.2, lambda t: 1.08 - 0.012 * t ** 3, shine, 8, 48)
    patch(-0.14, 0.33, 0.07, 0.06, 2, lambda t: 1.08 - 0.01 * t ** 3, shine, 6, 32)
    yaw, pitch, wide, high, square = VISOR
    corner = lambda v: math.copysign(abs(v) ** (2 / square), v)
    tube([on_helmet(yaw + wide * corner(math.cos(a)), pitch + high * corner(math.sin(a)), 1.02) for a in (2 * math.pi * k / 48 for k in range(48))], 0.066, glove, closed=True, around=16, steps=3)
    # Stripes from above the visor to the nape, where the race camera sees them.
    for x, thick, material in ((0, 0.085, orange), (-0.17, 0.035, teal), (0.17, 0.035, teal)):
        line = [on_helmet(0, a) for a in (0.66 + k * 0.29 for k in range(10))]
        tube([HEAD + Vector((x, (p.y - HEAD.y) * math.sqrt(1 - (x / HELMET.x) ** 2), (p.z - HEAD.z) * math.sqrt(1 - (x / HELMET.x) ** 2))) for p in line], thick, material, lambda t: min(1, 0.4 + 6 * t, 0.4 + 6 * (1 - t)), around=20)
    for s in (-1, 1):  # Ear pieces.
        at = HEAD + Vector((0, -0.06, -0.08))
        turn([(s * 0.6, 0), (s * 0.6, 0.25), (s * 0.8, 0.25), (s * 0.84, 0.22), (s * 0.84, 0)], orange, at, 'x', 48)
        turn([(s * 0.8, 0), (s * 0.8, 0.17), (s * 0.9, 0.165), (s * 0.93, 0.13), (s * 0.94, 0)], white, at, 'x', 40)
        turn([(s * 0.9, 0), (s * 0.9, 0.085), (s * 0.965, 0.07), (s * 0.975, 0)], teal, at, 'x', 32)
    # A lamp on one side and an antenna on the other.
    a = HEAD + Vector((-0.62, 0.44, 0.12))
    block(a, (0.24, 0.24, 0.36), glove, r=0.07, rot=(0, 0, 0.5))
    ball(a + Vector((0, 0, 0.18)), (0.1, 0.1, 0.05), lamp)
    a = HEAD + Vector((0.83, 0.1, -0.1))
    tube([a, a + Vector((0.05, 0.3, -0.02)), a + Vector((0.03, 0.62, -0.05))], 0.032, glove, around=14)
    ball(a + Vector((0.03, 0.67, -0.05)), 0.095, orange)


def cuffed_sleeve(points, r, rings):
    """A padded sleeve with a soft joint at the elbow."""
    return [tube(points, r, None, lambda t: 1.04 + 0.08 * math.sin(t * math.pi * rings) ** 2, around=24, steps=10)]


def body():
    trunk = [ball((0, y, -0.34), (wide, 0.2, deep_), detail=40) for y, wide, deep_ in ((1.02, 0.55, 0.46), (1.24, 0.56, 0.46), (1.46, 0.55, 0.44), (1.66, 0.5, 0.38))]
    shoulder, elbow, wrist = lambda s: (s * 0.5, 1.64, -0.31), lambda s: (s * 0.7, 1.42, 0.0), lambda s: (s * 0.52, 1.44, 0.36)
    sleeve = lambda s: [ball(shoulder(s), 0.235), *cuffed_sleeve([shoulder(s), (s * 0.66, 1.54, -0.18), elbow(s)], 0.18, 2)]
    lower = lambda s: cuffed_sleeve([elbow(s), (s * 0.66, 1.41, 0.18), wrist(s)], 0.155, 2)
    trunk += sleeve(1)  # The right shoulder belongs to the arm, which gives way to the raised one.
    for s in (-1, 1):
        trunk.append(tube([(s * 0.27, 1.02, 0), (s * 0.35, 1.12, 0.35), (s * 0.35, 0.95, 0.62)], 0.2, around=18))
    fuse(trunk, suit, 0.018, 4, 'suit')
    belongs(fuse(sleeve(-1), suit, 0.018, 4, 'right sleeve'), 'arm')
    for s in (-1, 1):
        belongs(fuse(lower(s), suit, 0.016, 4, 'forearm'), side(s))
        for k in (-1, 0, 1):  # The elbow folds like an accordion.
            belongs(hoop(Vector(elbow(s)) + Vector((s * -0.005 * k * k, -0.005 * abs(k), k * 0.055)), (s * -0.12 * k, -0.3 + 0.2 * k, 1), 0.135, 0.05, joint), side(s))
        belongs(hoop(Vector(wrist(s)) + Vector((s * 0.02, 0, -0.03)), (-s * 0.4, 0.05, 0.9), 0.14, 0.05, joint), side(s))
        before = set(bpy.data.objects)
        hand(s, glove, (-0.75, 0, 0.75), 0.066, 0.15)
        # A round patch on the shoulder.
        if s > 0:
            o = turn([(0, 0), (0, 0.11), (0.03, 0.1), (0.035, 0)], blue, (0, 0, 0), 'x', 32)
            o.data.transform(Matrix.Translation((0.735, 1.69, -0.3)) @ Matrix.Rotation(0.12, 4, 'Z'))
    hoop((0, 1.79, -0.32), (0, 1, 0), 0.4, 0.075, joint)
    hoop((0, 1.7, -0.32), (0, 1, 0), 0.42, 0.055, glove)
    # The box on the chest.
    lean = Matrix.Translation((0, 1.44, 0.1)) @ Matrix.Rotation(-0.12, 4, 'X')
    made = [block((0, 0, 0), (0.56, 0.34, 0.2), pack, r=0.06)]
    made += [ball((-0.15 + i * 0.15, 0.06, 0.1), (0.05, 0.05, 0.035), m) for i, m in enumerate((red, yellow, green))]
    made.append(block((0, -0.07, 0.1), (0.36, 0.07, 0.05), dark, r=0.02))
    for o in made:
        o.data.transform(lean)
    for s in (-1, 1):
        tube([(s * 0.24, 1.42, 0.12), (s * 0.4, 1.46, 0.16), (s * 0.42, 1.62, 0.06), (s * 0.34, 1.76, -0.1)], 0.04, joint, around=14)
    steering_wheel(dark, glove, orange)


def raised_arm():
    # It hangs from the shoulder. The game brings it to the kart and swings it.
    at = lambda x, y, z: (AWAY + x, y, z)
    fuse([ball(at(0, 0, 0), 0.215), *cuffed_sleeve([at(0, 0, 0), at(-0.02, -0.2, 0.01), at(-0.02, -0.4, 0.02)], 0.18, 2), *cuffed_sleeve([at(-0.02, -0.4, 0.02), at(-0.01, -0.55, 0.03), at(0, -0.72, 0.05)], 0.155, 2)], suit, 0.016, 4, 'raised sleeve')
    for k in (-1, 0, 1):
        hoop(at(-0.02, -0.4 + k * 0.055, 0.02), (0, 1, 0), 0.14, 0.05, joint)
    hoop(at(0, -0.72, 0.05), (0, 1, 0), 0.14, 0.05, joint)
    clay = [ball(at(0, -0.88, 0.06), (0.165, 0.16, 0.125))]
    for x, long in ((-0.11, 0.2), (0, 0.24), (0.11, 0.2)):  # An open glove that waves.
        clay.append(tube([at(x, -0.94, 0.06), at(x * 1.2, -0.97 - long * 0.5, 0.065), at(x * 1.45, -0.97 - long, 0.06)], 0.066, None, lambda t: 1.08 - 0.15 * t, around=14))
    clay.append(tube([at(-0.1, -0.82, 0.07), at(-0.21, -0.89, 0.09), at(-0.26, -0.99, 0.1)], 0.062, None, lambda t: 1.1 - 0.15 * t, around=14))
    fuse(clay, glove, 0.012, 4, 'raised glove')


def socket():
    flag_socket(slate)


if __name__ == '__main__':
    run('astrocar', materials, [(kart, 'kart'), (life_support, 'kart'), (wheels, 'wheels'), (head, 'head'), (body, 'body'), (raised_arm, 'raised'), (socket, 'kart')])
