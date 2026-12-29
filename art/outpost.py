"""The outpost beside the stars track: ships, buildings, soldiers and rocks as chunky toys. Each one stands on the ground at the origin
and faces +z. What shines by itself, such as a window or an engine, is a simple shape apart, which the game draws without shade.
blender -b -P art/outpost.py -- folder [names to photograph]"""
import sys, os, math, random
sys.path.append(os.path.dirname(__file__))
from toolbox import *

HULL, PLATE, DARK, STEEL, BONE, RUST, SAND, OLIVE, CONCRETE, RED, YELLOW = 0x5C6B82, 0x7E8DA3, 0x2B303B, 0x98A3B3, 0xEBDFC4, 0xC65A32, 0xD0AC78, 0x76834A, 0xB3A594, 0xC9362C, 0xF2B02E
AMBER, ENGINE, WARM, ICE, GREEN = 0xFFA62B, 0x6FD8FF, 0xFFD896, 0xC4EEFF, 0x5CFF9A
FRONT = (math.pi / 2, 0, 0)  # Turns a shape made along y toward +z.
BOTH = (-1, 1)


def coat(color, rough=0.38):
    return finish(f'coat{color:06x}{rough}', color, rough, coat=0.35)


def stone(color):
    return finish(f'stone{color:06x}', color, 0.8, bump=('noise', 0.5, 0.06))


def glass():
    return finish('glass', 0x22405F, 0.08, coat=1)


def lamp(o, color):
    """Marks a shape that shines."""
    o['lamp'] = color
    return o


def can(at, r, long, material, axis='y', edge=0.12, around=40, top=None):
    """A thick disk or a tank with round edges, centered. `top` is another radius for its far end."""
    h, e, b = long / 2, min(edge, long / 2.1, r / 2), r if top is None else top
    return turn([(-h, 0), (-h, r - e), (-h + e * 0.3, r - e * 0.3), (-h + e, r), (h - e, b), (h - e * 0.3, b - e * 0.3), (h, b - e), (h, 0)], material, at, axis, around)


def rod(a, b, r, material, around=14):
    a, b = Vector(a), Vector(b)
    return tube([a, (a + b) / 2, b], r, material, around=around, steps=1)


def plank(points, y, thick, material, r=0.08, tilt=0.0, at=(0, 0, 0)):
    """A board that lies flat, cut along (x, z) points. `tilt` raises it to one side."""
    o = slab([(z, -x) for x, z in points], y - thick / 2, y + thick / 2, material, r)
    o.data.transform(Matrix.Translation(at) @ Matrix.Rotation(tilt, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'Z'))
    return o


def shining_disk(at, r, color, axis='z', around=14):
    return lamp(turn([(0, 0), (0, r)], None, at, axis, around), color)


def shining_box(at, size, color, rot=(0, 0, 0)):
    return lamp(block(at, size, None, r=min(size) * 0.2, rot=rot, steps=1), color)


def shining_ball(at, r, color):
    return lamp(ball(at, r, detail=8), color)


def engine(x, y, z, r, material=None):
    """A nozzle that points back, with its fire inside."""
    turn([(0.9 * r, 0), (0.9 * r, r * 0.82), (0.5 * r, r), (-0.6 * r, r * 1.08), (-0.75 * r, r * 1.0), (-0.7 * r, r * 0.78), (0.0, r * 0.72), (0.0, 0)], material or coat(DARK), (x, y, z), 'z', 32)
    shining_disk((x, y, z - r * 0.28), r * 0.74, ENGINE)
    shining_disk((x, y, z - r * 0.36), r * 0.36, 0xF2FCFF)


def leg(x, z, high):
    rod((x, 0.2, z), (x * 0.9, high, z), 0.2, coat(STEEL))
    can((x, 0.17, z), 0.48, 0.34, coat(DARK), edge=0.1, around=24)


# ---------- Ships ----------
def fighter():
    """A fast one: a fat pointed body, swept wings with a rocket on each tip, and two leaning fins."""
    hull, trim, dark = coat(PLATE), coat(RED), coat(DARK)
    loft([((0, 2.3, -4.6), 0.9, 0.75, 3), ((0, 2.35, -3.8), 1.2, 0.95, 3), ((0, 2.4, -0.5), 1.35, 1.05, 2.8), ((0, 2.35, 3), 1.05, 0.9, 2.5), ((0, 2.25, 5.6), 0.62, 0.55, 2.2), ((0, 2.18, 7.0), 0.3, 0.27, 2), ((0, 2.17, 7.4), 0.05, 0.05, 2)], hull)
    loft([((0, 2.23, 5.25), 0.76, 0.66, 2.2), ((0, 2.19, 6.4), 0.5, 0.46, 2), ((0, 2.17, 7.2), 0.27, 0.25, 2), ((0, 2.17, 7.62), 0.06, 0.06, 2)], trim)
    ball((0, 3.1, 1.9), (0.72, 0.72, 1.75), glass(), detail=36)
    block((0, 3.2, 0.1), (1.2, 0.75, 1.2), hull, r=0.25)
    block((0, 3.45, -2.3), (0.75, 0.5, 3.6), dark, r=0.2)
    for x in BOTH:
        plank([(0, 1.9), (x * 5.2, -1.7), (x * 5.2, -3.7), (x * 2.4, -3.6), (0, -4.2)][::x], 0, 0.42, hull, 0.16, -x * 0.08, (x * 0.9, 2.2, 0))
        plank([(x * 2.7, -0.35), (x * 3.7, -1.05), (x * 3.7, -3.55), (x * 2.7, -3.5)][::x], 0, 0.5, trim, 0.1, -x * 0.08, (x * 0.9, 2.2, 0))
        can((x * 6.1, 1.8, -2.6), 0.36, 3.2, coat(BONE), 'z', 0.2, 24)
        turn([(-1.0, 0), (-1.0, 0.37), (-0.5, 0.3), (-0.12, 0.13), (0, 0)], trim, (x * 6.1, 1.8, 0), 'z', 24)
        loft([((x * 1.45, 2.35, -5.0), 0.62, 0.62, 2.6), ((x * 1.5, 2.35, -3.5), 0.72, 0.74, 2.8), ((x * 1.5, 2.4, 0.6), 0.62, 0.66, 3), ((x * 1.45, 2.4, 0.9), 0.55, 0.58, 3)], hull, 28)
        block((x * 1.45, 2.4, 0.92), (0.82, 0.86, 0.16), dark, r=0.06)
        engine(x * 1.45, 2.35, -5.2, 0.6)
        fin = slab([(-0.6, 0), (-2.2, 2.1), (-3.3, 2.1), (-3.1, 0)], -0.16, 0.16, hull, 0.08)
        cap = slab([(-1.85, 1.62), (-2.22, 2.16), (-3.36, 2.16), (-3.32, 1.62)], -0.2, 0.2, trim, 0.08)
        for o in (fin, cap):
            o.data.transform(Matrix.Translation((x * 1.45, 2.85, -1.6)) @ Matrix.Rotation(-x * 0.42, 4, 'Z'))
        leg(x * 1.7, -2, 1.9)
        shining_ball((x * 6.1, 2.2, -3.6), 0.17, RED if x < 0 else GREEN)
    leg(0, 3.6, 1.8)
    shining_box((0, 3.74, -2.3), (0.22, 0.12, 0.9), AMBER)


def gunship():
    """A heavy carrier: a round-cornered box between four fans, with the ramp down."""
    hull, top, dark = coat(RUST), coat(BONE), coat(DARK)
    loft([((0, 2.9, -4.3), 2.1, 1.15, 6), ((0, 2.9, -3.7), 2.6, 1.35, 6), ((0, 2.9, 2.4), 2.6, 1.35, 6), ((0, 2.75, 4.6), 1.9, 1.05, 4), ((0, 2.6, 5.7), 1.1, 0.6, 3)], hull, 56)
    loft([((0, 4.15, -3.8), 1.7, 0.35, 5), ((0, 4.2, -3), 2.2, 0.5, 5), ((0, 4.2, 1.6), 2.2, 0.5, 5), ((0, 4.0, 3.1), 1.5, 0.35, 5)], top, 48)
    loft([((1.05, 4.6, 0.3), 0.7, 0.5, 4), ((1.05, 4.75, 1), 0.95, 0.75, 4), ((1.05, 4.6, 2.8), 0.95, 0.8, 4), ((1.05, 4.15, 4.2), 0.7, 0.45, 3)], hull)
    loft([((1.05, 4.95, 1.9), 0.86, 0.55, 3.5), ((1.05, 4.8, 3), 0.86, 0.6, 3.5), ((1.05, 4.4, 4.1), 0.62, 0.42, 3)], glass())
    can((-1.05, 4.85, -1.6), 0.85, 0.7, coat(HULL), edge=0.2)
    can((-1.05, 5.15, 0.0), 0.2, 2.6, dark, 'z', 0.08, 20)
    for x in BOTH:
        block((x * 2.68, 3.0, -0.2), (0.4, 0.8, 3.6), top, r=0.16)
        for z in (-2.9, 2.4):
            block((x * 3, 2.9, z), (1.8, 0.6, 1.1), dark, r=0.18)
            turn([(-0.75, 1.25), (-0.75, 1.55), (-0.45, 1.68), (0.45, 1.68), (0.75, 1.5), (0.75, 1.3), (0.5, 1.2), (-0.5, 1.2), (-0.75, 1.25)], coat(HULL), (x * 4.5, 2.9, z), 'y', 48)
            turn([(0.4, 1.7), (0.4, 1.78), (0.62, 1.7), (0.62, 1.6)], coat(YELLOW), (x * 4.5, 2.9, z), 'y', 48)
            for k in range(5):
                a = k * 2 * math.pi / 5
                block((x * 4.5 + math.cos(a) * 0.65, 3.1, z + math.sin(a) * 0.65), (1.2, 0.1, 0.42), dark, r=0.04, rot=(0.5, -a, 0), steps=2)
            ball((x * 4.5, 3.15, z), (0.36, 0.3, 0.36), coat(STEEL), detail=18)
            shining_disk((x * 4.5, 2.4, z), 1.18, ENGINE, 'y', 18)
        leg(x * 1.9, 2.6, 1.9)
        leg(x * 1.9, -2.6, 1.9)
        block((x * 1.45, 1.05, -6.1), (0.3, 0.3, 4.1), coat(YELLOW), r=0.1, rot=(-0.4, 0, 0))
    block((0, 0.9, -6.1), (2.9, 0.3, 4), coat(HULL), r=0.1, rot=(-0.4, 0, 0))
    block((0, 2.75, -4.3), (3.0, 1.9, 0.4), dark, r=0.15)
    ball((0, 1.85, 4.7), (0.75, 0.6, 0.85), dark, detail=24)
    for x in (-0.25, 0.25):
        can((x, 1.75, 5.9), 0.13, 1.7, dark, 'z', 0.05, 16)
    shining_box((0, 2.75, -4.5), (2.5, 1.4, 0.12), 0xD9772B)
    shining_box((0, 3.9, -4.3), (2.4, 0.2, 0.3), WARM)
    shining_ball((-1.05, 5.35, -1.6), 0.2, AMBER)


def bomber():
    """A slow and heavy one: a round cabin, a spine loaded with bombs and a block of four engines."""
    skin, band, dark = coat(BONE), coat(RUST), coat(DARK)
    loft([((0, 3, 3.8), 0.95, 0.9, 2.5), ((0, 3, 4.6), 1.35, 1.25, 2.6), ((0, 2.95, 6.4), 1.4, 1.2, 2.5), ((0, 2.75, 7.8), 0.95, 0.8, 2.3), ((0, 2.65, 8.5), 0.35, 0.3, 2)], skin)
    ball((0, 3.5, 6.5), (0.95, 0.85, 1.5), glass(), rot=(0.28, 0, 0), detail=40)
    can((0, 3, -0.5), 1.0, 10.4, skin, 'z', 0.2, 40)
    for z in (-3, -0.5, 2):
        can((0, 3, z), 1.18, 0.55, band, 'z', 0.14, 40)
    block((0, 4.05, 0.6), (0.7, 0.5, 5), dark, r=0.18)
    block((0, 3.05, -5.2), (3.3, 3.1, 2.4), coat(HULL), r=0.4)
    can((0, 4.45, -2.2), 0.8, 0.6, coat(HULL), edge=0.18)
    can((0, 4.55, -0.9), 0.17, 2.3, dark, 'z', 0.06, 18)
    for x in BOTH:
        plank([(0, 1.4), (x * 3.9, -1.4), (x * 3.9, -3.0), (0, -2.8)][::x], 0, 0.5, skin, 0.2, 0, (x * 0.9, 3, -3))
        slab([(-3.9, 2.0), (-4.4, 4.3), (-6.0, 4.3), (-6.3, 2.0)], x * 4.95 - 0.2, x * 4.95 + 0.2, band, 0.12)
        block((x * 1.25, 2.55, 0.4), (0.45, 0.35, 6), dark, r=0.12)
        for z in (-1.7, 0.4, 2.5):
            can((x * 1.25, 1.85, z - 0.1), 0.52, 1.5, coat(HULL), 'z', 0.2, 28)
            ball((x * 1.25, 1.85, z + 0.6), (0.52, 0.52, 0.5), coat(YELLOW), detail=24)
        for y in (2.35, 3.75):
            engine(x * 0.8, y, -6.75, 0.66)
        leg(x * 2.3, -4.2, 2.6)
        shining_ball((x * 4.95, 4.5, -5.2), 0.2, AMBER)
    leg(0, 5, 2)


def wreck():
    """A fighter that fell: burned, tipped over and half buried among its pieces."""
    before = set(bpy.data.objects)
    fighter()
    parts = [o for o in bpy.data.objects if o not in before]
    for o in [o for o in parts if o.get('lamp') is not None]:
        bpy.data.objects.remove(o)
    ship = join([o for o in bpy.data.objects if o not in before], None, 'wrecked')
    ship.data.transform(Matrix.Translation((0, -1.2, 0)) @ Matrix.Rotation(0.2, 4, 'X') @ Matrix.Rotation(0.42, 4, 'Z'))
    burned = {PLATE: 0x4A5058, RED: 0x7C3128, BONE: 0x8D8472, DARK: 0x1E2026, STEEL: 0x5C6068}
    for slot in ship.material_slots:
        for fresh_, old in burned.items():
            if slot.material.name == f'coat{fresh_:06x}0.38':
                slot.material = coat(old, 0.7)
    luck = random.Random(31)
    for i in range(13):
        a, r = i * 2.4, luck.uniform(4, 11)
        block((math.cos(a) * r, 0.15, math.sin(a) * r), (luck.uniform(0.6, 2.1), 0.32, luck.uniform(0.6, 1.5)), coat(luck.choice([0x4A5058, 0x1E2026, 0x9A4C30]), 0.7), r=0.1, rot=(luck.uniform(-0.3, 0.3), luck.random() * 6, luck.uniform(-0.3, 0.3)), steps=2)


def raider(side):
    """A small craft of the chase overhead. Each side has its own outline."""
    skin, mark = coat(SAND if side else BONE), coat(OLIVE if side else RED)
    loft([((0, 0, -3.3), 0.62, 0.6, 2.5), ((0, 0, -2.5), 0.85, 0.8, 2.5), ((0, 0, 0.4), 0.85, 0.8, 2.5), ((0, -0.05, 2.6), 0.55, 0.5, 2.2), ((0, -0.1, 4), 0.1, 0.1, 2)], skin, 28)
    ball((0, 0.6, 0.9), (0.45, 0.45, 1.0), glass(), detail=18)
    for x in BOTH:
        points = [(0, -1.2), (4.2, 1.5), (4.2, 0.0), (0, -3.2)] if side else [(0, 1.1), (4.4, -2.4), (4.4, -3.7), (0, -2.8)]
        plank([(x * a, b) for a, b in points][::-x], 0, 0.36, skin, 0.12)
        block((x * 4.3, 0, 0.7 if side else -3.0), (0.4, 0.75, 2.2), mark, r=0.15, steps=3)
        slab([(-1.2, 0), (-2.5, 1.7), (-3.4, 1.7), (-3.2, 0)], x * 0.8 - 0.13, x * 0.8 + 0.13, mark, 0.06)
    turn([(0.5, 0.6), (-0.3, 0.66), (-0.4, 0.5), (0, 0.45)], coat(DARK), (0, 0, -3.3), 'z', 20)
    shining_disk((0, 0, -3.45), 0.46, ENGINE, 'z', 12)


def cruiser():
    """The great ship that circles the outpost, 98 m long: a layered hull, a bridge to one side and four engines."""
    hull, plate, shade, dark = coat(0x6B7990), coat(0x98A4B5), coat(0x465062), coat(DARK)
    loft([((0, 0, -43), 7.2, 4.6, 5), ((0, 0, -39), 8.6, 5.4, 5), ((0, 0, -20), 9.2, 5.6, 5), ((0, 0, 8), 7.6, 4.8, 5), ((0, 0, 28), 8.6, 4.4, 5), ((0, 0.2, 44), 7.2, 2.9, 4.5), ((0, 0.3, 52), 5.2, 1.3, 4)], hull, 64)
    loft([((0, 6, -37), 4.6, 1.9, 5), ((0, 6.1, -33), 5.8, 2.3, 5), ((0, 6.1, -8), 6, 2.3, 5), ((0, 5.2, 7), 4, 1.7, 5), ((0, 4.5, 24), 2.8, 1.2, 4)], plate, 48)
    loft([((0, -6, -36), 3.4, 1.8, 4), ((0, -6.6, -30), 4.6, 2.8, 4), ((0, -6.8, -6), 4.6, 2.8, 4), ((0, -5.4, 11), 2.2, 1.4, 4)], shade, 48)
    slab([(-34, -8), (-31, -18), (-24, -17), (-14, -8)], -0.8, 0.8, coat(RUST), 0.4)
    block((3.4, 10.8, -21), (5, 7, 8.5), hull, r=0.9)
    block((3.4, 15, -20), (10, 3, 6.6), plate, r=0.9)
    block((3.4, 16.9, -21), (5.4, 1.6, 4.4), shade, r=0.5)
    for x, z, high in ((1.8, -22, 6), (5.2, -20.5, 4), (3.4, -22.6, 8)):
        rod((x, 17, z), (x, 17.5 + high, z), 0.28, dark)
    ball((-3.4, 8.6, -29), 2.7, plate, detail=32)
    block((0, 4.9, 31), (7.4, 0.7, 3), coat(RED), r=0.25)
    block((0, 3.6, 38.5), (6.4, 0.7, 1.4), coat(RED), r=0.25)

    def turret(x, y, z, size, aim=0.0):
        before = set(bpy.data.objects)
        can((0, 0.45, 0), 1.7, 0.9, dark, edge=0.2, around=28)
        block((0, 1.5, 0), (2.5, 1.4, 2.8), plate, r=0.4)
        for q in (-0.55, 0.55):
            can((q, 1.55, 2.6), 0.26, 3.2, dark, 'z', 0.1, 16)
        for o in [o for o in bpy.data.objects if o not in before]:
            o.data.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(aim, 4, 'Y') @ Matrix.Scale(size, 4))
    turret(0, 5.9, 12, 1.4)
    turret(0, 4.7, 21, 1.1)
    turret(-3, 8.2, -9, 1.2, 0.5)
    for x in BOTH:
        loft([((x * 10.6, -1, -39), 2.2, 2, 4), ((x * 11, -0.8, -34), 3.1, 2.8, 4), ((x * 11, -0.8, 0), 3.1, 2.8, 4), ((x * 10, -0.6, 12), 1.3, 1.3, 3)], shade, 40)
        for z in (-26, -12, 0):
            turret(x * 11.2, 1.8, z, 1.05, x * 1.2)
        block((x * 14, -0.9, -17), (0.7, 2, 30), plate, r=0.3)
        block((x * 8.4, 0.3, 30), (0.8, 2.6, 16), coat(RUST), r=0.35)
        for y in (-2.8, 2.6):
            can((x * 3.7, y, -44), 2.6, 3.4, shade, 'z', 0.5, 36)
            engine(x * 3.7, y, -46.4, 2.1)
        for y in (-2.0, 2.0):
            for z in range(-34, 24, 4):
                shining_box((x * (9.05 if z < -4 else 8.0 if z < 16 else 8.45), y, z + 1), (0.7, 0.55, 1.7), WARM if (z // 4 + int(y)) % 5 else ICE)
        for z in range(-31, -6, 4):
            shining_box((x * 5.95, 6.3, z), (0.5, 0.55, 1.7), WARM)
        shining_box((x * 4.55, -7, -18), (0.4, 2, 11), 0xE8842A)
        shining_ball((x * 14.2, 1.4, -34), 0.6, RED if x < 0 else GREEN)
    shining_box((3.4, 15.3, -16.6), (8.6, 0.8, 0.4), WARM)
    shining_ball((3.4, 25.9, -22.6), 0.55, RED)


# ---------- Buildings ----------
def frame(high, foot, head, material, thick=0.24, brace=0.15, levels=3):
    """A tower of four legs that narrows toward the top, with a crossed brace on each side."""
    at = lambda sx, sz, y: Vector((sx * (foot + (head - foot) * y / high), y, sz * (foot + (head - foot) * y / high)))
    corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for c in corners:
        rod(at(*c, 0), at(*c, high), thick, material)
    for n in range(levels):
        low, up = high * n / levels, high * (n + 1) / levels
        for k in range(4):
            a, b = corners[k], corners[(k + 1) % 4]
            rod(at(*a, up), at(*b, up), brace, material, 10)
            rod(at(*(a if (n + k) % 2 else b), low), at(*(b if (n + k) % 2 else a), up), brace, material, 10)


def bunker():
    wall, roof, dark = stone(CONCRETE), stone(0x8D8073), coat(DARK)
    body = block((0, 2, 0), (11, 4.4, 9), wall, r=0.5, shape=lambda x, y, z: (x * (0.78 if y > 0 else 1), y, z * (0.78 if y > 0 else 1)))
    carve(body, [block((0, 2.75, 4.4), (6.2, 1.0, 3.2), r=0.2)])
    block((0, 4.5, 0), (9.2, 1, 7.6), roof, r=0.35)
    block((0, 3.5, 4.0), (7.2, 0.55, 1.4), roof, r=0.2)
    block((0, 1.95, 4.15), (7.2, 0.4, 1.0), coat(YELLOW), r=0.14)
    can((-1.6, 2.7, 4.8), 0.24, 2.4, dark, 'z', 0.08, 18)
    can((2.5, 5.2, 0), 1.5, 0.7, coat(HULL), edge=0.2)
    can((2.5, 5.55, 0), 0.8, 0.4, coat(RED), edge=0.12)
    rod((-3, 4.8, -1.5), (-3, 8.6, -1.5), 0.14, coat(STEEL))
    for x in BOTH:
        for n, (px, py, pz) in enumerate(((5.3, 0.4, 5.2), (5.6, 0.4, 3.6), (5.3, 0.4, 2.0), (5.45, 1.1, 4.4), (5.45, 1.1, 2.8))):
            ball((x * px, py, pz), (0.72, 0.46, 0.95), finish('bag', SAND, 0.9), detail=20)
    shining_box((0, 2.75, 2.95), (5.4, 0.55, 0.2), AMBER)
    shining_ball((-3, 8.75, -1.5), 0.28, RED)


def hangar():
    shell, rib, dark = coat(HULL), coat(STEEL), coat(DARK)
    arch = lambda r: [(math.cos(a) * r, math.sin(a) * r) for a in (math.pi * k / 28 for k in range(29))]
    bm = bmesh.new()
    outline = arch(11.2) + arch(10.6)[::-1]
    rows = [[bm.verts.new((x, y, z)) for x, y in outline] for z in (-9, 9)]
    m = len(outline)
    for k in range(m):
        bm.faces.new((rows[0][k], rows[0][(k + 1) % m], rows[1][(k + 1) % m], rows[1][k]))
    for row in rows:
        for k in range(28):
            bm.faces.new((row[k], row[k + 1], row[m - 2 - k], row[m - 1 - k]))
    from_bmesh(bm, shell)
    for z in (-8.9, -4.5, 0, 4.5, 8.9):
        tube([(x, y, z) for x, y in arch(11.25)[::2]], 0.42, rib, around=12, steps=2)
    slab([(0, 0)] and [(-0.3, 0), (-0.3, 0.4), (0.3, 0.4), (0.3, 0)], -11, 11, stone(0x8D8073), 0.08)
    back = turn([(-0.25, 0), (-0.25, 10.8), (0.25, 10.8), (0.25, 0)], coat(0x4C5668), (0, 0, -8.8), 'z', 56)
    carve(back, [block((0, -6, -8.8), (24, 12, 3), r=0.01, steps=1)])
    block((0, 0.05, 1), (22.5, 0.4, 21), stone(0x857A70), r=0.15)
    for x in BOTH:
        block((x * 11.3, 4.4, 9.4), (2.6, 9, 2.2), stone(CONCRETE), r=0.35)
        block((x * 7.5, 4.1, 9.3), (5.6, 8.2, 0.8), coat(PLATE), r=0.2)
        for y in (1.7, 4.1, 6.5):
            block((x * 7.8, y, 9.75), (4.2, 1.5, 0.3), coat(0x93A1B5), r=0.14)
        for n in range(5):
            block((x * 5.05, 1 + n * 1.55, 9.78), (0.62, 0.8, 0.24), coat(YELLOW if n % 2 == 0 else DARK), r=0.08)
        block((x * 6.2, 1.4, -5), (2.8, 2.5, 2.8), coat(OLIVE), r=0.25)
        block((x * 6.4, 3.4, -5), (1.8, 1.6, 1.8), coat(RUST), r=0.2)
        shining_ball((x * 11.3, 9.3, 9.6), 0.45, RED)
    block((0, 9.5, 9.4), (14, 1.9, 1.5), stone(CONCRETE), r=0.35)
    shining_box((0, 3.4, -8.3), (12, 5.6, 0.2), 0xB87434)
    for z in (-6, 0, 6):
        shining_box((0, 10.3, z), (4, 0.3, 0.7), WARM)
    shining_box((0, 9.5, 10.2), (7.5, 0.5, 0.16), AMBER)


RADAR = 16


def radar_mast():
    frame(RADAR, 2.4, 1.1, coat(STEEL), 0.32, 0.18, 4)
    block((0, RADAR + 0.1, 0), (3.2, 0.7, 3.2), coat(HULL), r=0.2)
    can((0, RADAR + 1.2, 0), 0.55, 2.4, coat(DARK), edge=0.1)
    for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        block((x * 2.4, 0.3, z * 2.4), (1.5, 0.9, 1.5), stone(CONCRETE), r=0.2)


def radar_dish():
    """The part that turns, around its own upright axis."""
    dish = turn([(0.0, 0), (0.1, 1.2), (0.45, 2.6), (1.0, 3.8), (1.75, 4.8), (1.95, 4.95), (2.12, 4.75), (1.35, 3.7), (0.8, 2.5), (0.46, 1.2), (0.36, 0)], coat(BONE), (0, 0, 0), 'z', 56)
    rim = turn([(1.75, 4.72), (1.7, 5.0), (1.98, 5.14), (2.24, 4.98), (2.2, 4.7)], coat(RED), (0, 0, 0), 'z', 56)
    arms = [rod((math.cos(a) * 4.3, math.sin(a) * 4.3, 1.6), (0, 0, 4), 0.13, coat(DARK), 10) for a in (math.pi / 6, math.pi * 5 / 6, math.pi * 1.5)]
    head = can((0, 0, 4.1), 0.55, 0.9, coat(YELLOW), 'z', 0.18, 24)
    for o in (dish, rim, *arms, head):
        o.data.transform(Matrix.Translation((0, 1.8, 0.9)) @ Matrix.Rotation(-0.35, 4, 'X'))
    can((0, 0, 0), 1.0, 0.8, coat(HULL), edge=0.16)
    block((0, 1.0, 0.1), (1.5, 2.2, 1.5), coat(HULL), r=0.3)
    block((0, 0.9, -1.6), (1.5, 1.2, 1.3), coat(RUST), r=0.25)


def shield_tower():
    can((0, 0.9, 0), 4, 2.2, stone(CONCRETE), edge=0.4, around=8)
    can((0, 11, 0), 1.9, 18, coat(HULL), edge=0.3, top=0.95)
    for n in range(3):
        a = n * 2.0944
        o = slab([(1.2, 0), (4.0, 0), (3.5, 3.6), (1.2, 8)], -0.35, 0.35, coat(STEEL), 0.16)
        o.data.transform(Matrix.Translation((0, 1.8, 0)) @ Matrix.Rotation(a, 4, 'Y'))
    for y in (9, 13, 17):
        r = 2.5 - y * 0.055
        can((0, y - 0.55, 0), r, 0.6, coat(DARK), edge=0.2)
        can((0, y + 0.55, 0), r, 0.6, coat(DARK), edge=0.2)
        lamp(turn([(-0.28, r * 0.9), (-0.28, r * 1.0), (0.28, r * 1.0), (0.28, r * 0.9)], None, (0, y, 0), 'y', 18), ENGINE)
    for n in range(4):
        a = n * math.pi / 2
        rod((math.cos(a) * 0.7, 19.6, math.sin(a) * 0.7), (math.cos(a) * 1.7, 23.6, math.sin(a) * 1.7), 0.24, coat(BONE))
    rod((0, 19, 0), (0, 22.4, 0), 0.3, coat(STEEL))
    shining_ball((0, 23.4, 0), 1.0, ICE)


def fuel_tanks():
    for n, x in enumerate((-4.5, 0, 4.5)):
        skin = coat(BONE if n != 1 else YELLOW)
        turn([(-4.6, 0), (-4.5, 0.8), (-4.1, 1.5), (-3.4, 1.95), (3.4, 1.95), (4.1, 1.5), (4.5, 0.8), (4.6, 0)], skin, (x, 2.7, 0), 'z', 40)
        for z in (-2.3, 2.3):
            can((x, 2.7, z), 2.08, 0.6, coat(RUST), 'z', 0.12, 40)
            block((x, 0.7, z), (3, 1.7, 1.1), stone(CONCRETE), r=0.2)
        can((x, 4.8, 0), 0.5, 0.8, coat(DARK), edge=0.12, around=24)
    tube([(-4.5, 5.2, 0), (0, 5.3, 0), (4.5, 5.2, 0), (6.8, 4.6, 0), (7.2, 2, 0), (7.2, 0, 0.6)], 0.3, coat(RUST), around=16)


def floodlight():
    frame(11, 0.75, 0.35, coat(HULL), 0.17, 0.1, 4)
    block((0, 11.4, 0), (4, 1.6, 0.8), coat(DARK), r=0.25)
    for x in (-1.25, 0, 1.25):
        can((x, 11.4, 0.4), 0.56, 0.5, coat(YELLOW), 'z', 0.12, 24)
        shining_disk((x, 11.4, 0.67), 0.45, 0xFFF4D8, 'z', 14)
    block((0, 0.2, 0), (2.4, 0.8, 2.4), stone(CONCRETE), r=0.2)


def antenna():
    can((0, 0.4, 0), 1.2, 1.1, stone(CONCRETE), edge=0.25)
    rod((0, 0.5, 0), (0, 16, 0), 0.26, coat(STEEL))
    for y, wide in ((10, 3.4), (12.8, 2.6), (15.4, 1.8)):
        can((0, y, 0), 0.17, wide, coat(HULL), 'x', 0.08, 14)
        for x in BOTH:
            ball((x * wide / 2, y, 0), 0.28, coat(RED), detail=12)
    for x in BOTH:
        rod((x * 3, 0, 0), (0, 9.5, 0), 0.08, coat(DARK), 8)
    shining_ball((0, 16.3, 0), 0.34, RED)


def slab_():
    """A round landing place with a painted deck. Its deck is at y = 0."""
    can((0, -0.55, 0), 8.6, 1.1, stone(CONCRETE), edge=0.25, around=64)
    can((0, -0.02, 0), 7.8, 0.16, stone(0x756C66), edge=0.06, around=64)
    turn([(0.02, 6.1), (0.1, 6.15), (0.1, 6.75), (0.02, 6.8)], coat(YELLOW), (0, 0, 0), 'y', 64)
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        block((math.cos(a) * 4.6, 0.06, math.sin(a) * 4.6), (2.2, 0.1, 0.7), coat(YELLOW), r=0.04, rot=(0, -a, 0), steps=2)
    turn([(-6.5, 6.9), (-4, 7.4), (-1.0, 7.9)], stone(0x7E6250), (0, 0, 0), 'y', 32)
    for k in range(8):
        a = k * math.pi / 4
        block((math.cos(a) * 7.9, -2.4, math.sin(a) * 7.9), (1.1, 4, 1.5), stone(0x9A8D80), r=0.2, rot=(0, -a, 0), steps=2)


def guns():
    can((0, 0.8, 0), 3.6, 1.8, stone(CONCRETE), edge=0.35, around=8)
    can((0, 2.0, 0), 2, 1, coat(DARK), edge=0.2)
    block((0, 3.4, -0.4), (3.6, 2.2, 3.2), coat(OLIVE), r=0.45, shape=lambda x, y, z: (x * (0.8 if y > 0 else 1), y, z * (0.8 if y > 0 else 1)))
    block((-1.75, 3.5, -0.4), (0.4, 1.0, 1.7), coat(RED), r=0.12)
    block((1.8, 3.2, -0.2), (0.9, 1.2, 1.5), coat(DARK), r=0.2)
    up = Vector((0, math.sin(0.85), math.cos(0.85)))
    for x in (-0.85, 0.85):
        start = Vector((x, 3.7, 0.2))
        rod(start, start + up * 5.9, 0.3, coat(STEEL), 20)
        rod(start, start + up * 2.4, 0.52, coat(DARK), 20)
        rod(start + up * 5.3, start + up * 6.2, 0.45, coat(DARK), 20)


# ---------- Small things ----------
def trap():
    for way, color in (((1, 0.95, 0.35), RUST), ((-1, 0.95, 0.35), RUST), ((0, 0.8, -1), HULL)):
        w = Vector(way).normalized() * 1.7
        o = block((0, 0, 0), (0.5, 0.5, 3.4), coat(color), r=0.13)
        o.data.transform(Matrix.Translation((0, 1.15, 0)) @ w.to_track_quat('Z', 'Y').to_matrix().to_4x4())
    ball((0, 1.15, 0), 0.5, coat(DARK), detail=16)


def sandbags():
    for row in range(3):
        for i in range(5 - row):
            ball(((i - (4 - row) / 2) * 1.28, 0.36 + row * 0.56, 0), (0.76, 0.38, 0.6), finish(f'bag{(i + row) % 2}', SAND if (i + row) % 2 else 0xB8925F, 0.9), detail=22)


def barrier():
    block((0, 0.8, 0), (4.2, 1.8, 1.7), stone(CONCRETE), r=0.22, shape=lambda x, y, z: (x * (0.92 if y > 0 else 1), y, z * (0.5 if y > 0 else 1)))
    block((0, 1.72, 0), (2.8, 0.3, 0.95), coat(HULL), r=0.1)
    for n in range(4):
        for z in BOTH:
            block((-1.35 + n * 0.9, 0.78, z * 0.66), (0.5, 0.75, 0.16), coat(YELLOW if n % 2 else DARK), r=0.06, rot=(-z * 0.24, 0, 0), steps=2)


def cover():
    """What the squads hide behind."""
    block((0, 0.45, 0), (2.1, 1.0, 0.95), stone(CONCRETE), r=0.14, shape=lambda x, y, z: (x * (0.9 if y > 0 else 1), y, z * (0.55 if y > 0 else 1)))
    block((0, 0.98, 0), (1.4, 0.16, 0.55), coat(HULL), r=0.06)
    block((0.3, 0.5, 0.36), (0.8, 0.5, 0.1), coat(RUST), r=0.04, rot=(-0.22, 0, 0), steps=2)


def crate():
    block((0, 0.5, 0), (1.4, 1, 1.1), coat(OLIVE), r=0.1)
    for x in (-0.4, 0.4):
        block((x, 0.5, 0), (0.16, 1.06, 1.16), coat(DARK), r=0.04, steps=2)


def boulder(seed):
    luck, bm = random.Random(seed), bmesh.new()
    for i in range(17):
        u, a = 1 - 2 * (i + 0.5) / 17, i * 2.399
        w, r = math.sqrt(1 - u * u), luck.uniform(0.8, 1.15)
        bm.verts.new((math.cos(a) * w * r, u * r, math.sin(a) * w * r))
    bmesh.ops.convex_hull(bm, input=bm.verts)
    bmesh.ops.dissolve_limit(bm, angle_limit=0.32, verts=bm.verts, edges=bm.edges)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.13, segments=3, profile=0.5, affect='EDGES', clamp_overlap=True)
    modify(from_bmesh(bm, finish('rock', 0xFFFFFF, 0.85, bump=('noise', 0.16, 0.03)), 'rock'), 'WEIGHTED_NORMAL')


def bollard():
    """A metal post of the barrier."""
    block((0, 0.55, 0), (0.75, 1.35, 1.15), coat(HULL), r=0.14)
    block((0, 1.28, 0), (0.9, 0.26, 1.3), coat(DARK), r=0.1)


# ---------- Soldiers ----------
HIPS, THIGH, SHIN, SUIT = 0.8, 0.345, 0.335, 0x2C2F38


def soldier(plate, limb, trim, cloth, cape):
    """A soldier from the hips up, which are the origin: a large helmet with one amber slit, a round pack and a short cape from one
    shoulder. The legs are apart, so that the game bends the knees with the boots on the ground."""
    already = {o.name for o in bpy.data.objects}
    armor, cloth_, trim_, suit_, dark, limb_ = coat(plate), finish(f'cloth{cloth:06x}', cloth, 0.85), coat(trim), finish('suit', SUIT, 0.75), coat(DARK), coat(limb)
    loft([((0, 0, -0.16), 0.2, 0.17, 3), ((0, 0, -0.05), 0.27, 0.25, 3), ((0, 0, 0.12), 0.26, 0.24, 3), ((0, 0, 0.2), 0.18, 0.16, 3)], armor, 32).data.transform(Matrix.Translation((0, 1.17, 0.02)))
    block((0, 1.1, 0.19), (0.26, 0.1, 0.07), trim_, r=0.025)
    can((0, 0.9, 0), 0.25, 0.13, dark, edge=0.04, around=28)
    ball((0, 0.8, 0), (0.25, 0.16, 0.2), suit_, detail=20)
    block((0, 1.15, -0.26), (0.36, 0.42, 0.24), cloth_, r=0.09)
    can((0, 1.42, -0.27), 0.1, 0.44, trim_, 'x', 0.04, 18)
    # The helmet has a flat brow over the slit and a crest from front to back.
    head = loft([((0, 0, -0.24), 0.16, 0.18, 2.6), ((0, 0, -0.17), 0.25, 0.26, 2.8), ((0, 0, 0.06), 0.27, 0.27, 2.8), ((0, 0, 0.21), 0.2, 0.22, 2.8)], armor, 36)
    head.data.transform(Matrix.Translation((0, 1.68, 0)))
    block((0, 1.76, 0.19), (0.46, 0.09, 0.16), trim_, r=0.035)
    block((0, 1.67, 0.2), (0.4, 0.11, 0.08), dark, r=0.03)
    block((0, 1.52, 0.17), (0.2, 0.12, 0.12), dark, r=0.04)
    slab([(0.14, 1.86), (0.04, 2.03), (-0.17, 2.0), (-0.19, 1.8)], -0.035, 0.035, trim_, 0.02)
    can((0.28, 1.68, 0), 0.09, 0.09, dark, 'x', 0.03, 18)
    cape_ = block((-0.24, 1.0, -0.33), (0.36, 0.86, 0.07), finish(f'cape{cape:06x}', cape, 0.85), r=0.03, rot=(0.14, 0, -0.08))
    for x in BOTH:
        ball((x * 0.33, 1.3, 0), (0.16, 0.14, 0.17), trim_, detail=20)
        rod((x * 0.34, 1.24, 0.02), (x * 0.36, 1.02, 0.14), 0.085, limb_)
        rod((x * 0.36, 1.02, 0.14), (x * 0.1 + 0.05, 1.05, 0.4 + x * 0.1), 0.085, armor)
        ball((x * 0.36, 1.02, 0.14), 0.095, trim_, detail=16)
        ball((x * 0.09 + 0.05, 1.05, 0.42 + x * 0.11), 0.09, dark, detail=14)
    block((0.06, 1.1, 0.38), (0.13, 0.19, 0.7), dark, r=0.04)
    can((0.06, 1.13, 0.92), 0.055, 0.5, coat(STEEL), 'z', 0.02, 14)
    can((0.06, 1.25, 0.36), 0.05, 0.3, coat(STEEL), 'z', 0.02, 14)
    shining_box((0, 1.67, 0.242), (0.31, 0.055, 0.02), AMBER)
    for o in bpy.data.objects:
        if o.name not in already:
            o.data.transform(Matrix.Translation((0, -HIPS, 0)))


def thigh():
    """From the hip, which is the origin, down to the knee."""
    rod((0, 0, 0), (0, -THIGH, 0), 0.118, finish('suit', SUIT, 0.75))


def shin(limb, trim):
    """From the knee, which is the origin, down to the ankle."""
    ball((0, 0, 0), 0.118, finish('suit', SUIT, 0.75), detail=20)
    rod((0, -0.03, 0), (0, -SHIN, 0), 0.11, coat(limb))
    ball((0, 0, 0.085), (0.1, 0.1, 0.07), coat(trim), detail=16)


def boot():
    """The ankle is the origin."""
    block((0, -0.05, 0.05), (0.22, 0.18, 0.4), coat(DARK), r=0.07)


# ---------- Start gate ----------
def gate_tower():
    steel, dark = coat(HULL), coat(DARK)
    block((0, 0.2, 0), (3.8, 2, 3.8), stone(CONCRETE), r=0.3)
    for y, color in ((1.7, YELLOW), (2.25, DARK), (2.8, YELLOW)):
        block((0, y, 0), (2.7, 0.55, 2.7), coat(color), r=0.12)
    corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for x, z in corners:
        rod((x, 1, z), (x, 15, z), 0.3, steel)
    for n in range(4):
        low, up = 3.2 + n * 2.9, 6.1 + n * 2.9
        for k in range(4):
            a, b = corners[k], corners[(k + 1) % 4]
            rod((a[0], up, a[1]), (b[0], up, b[1]), 0.19, coat(STEEL), 12)
            a, b = (a, b) if (n + k) % 2 else (b, a)
            rod((a[0], low, a[1]), (b[0], up, b[1]), 0.19, coat(STEEL), 12)
    block((0, 15.4, 0), (3.6, 0.9, 3.0), dark, r=0.25)
    can((0, 16, 0), 0.6, 0.5, coat(RED), edge=0.12)
    shining_ball((0, 16.5, 0), 0.5, AMBER)
    for z in BOTH:
        block((0, 14.2, z * 1.45), (2.2, 1.2, 0.5), dark, r=0.18)
        for x in (-0.5, 0.5):
            shining_disk((x, 14.2, z * 1.74), 0.4, 0xFFF4D8)


# ---------- What only shines ----------
def shine(size, color):
    shining_box((0, 0, 0), size, color)


def orb(color):
    lamp(ball((0, 0, 0), 1, detail=9), color)


def flames():
    """The glow behind the engines of the great ship, which fades with the distance."""
    for x in BOTH:
        for y in (-2.8, 2.6):
            o = lamp(turn([(-20, 0.3), (-15, 0.8), (-10, 1.25), (-5, 1.6), (0, 1.8)], None, (x * 3.7, y, 0), 'z', 12), ENGINE)
            o['fades'] = 20


def fire():
    for x, z, size in ((0, 0, 1), (0.75, 0.3, 0.6), (-0.6, 0.5, 0.7), (-0.1, -0.75, 0.55)):
        for profile, color in ([(-0.1, 0), (0, 0.5), (0.4, 0.62), (0.9, 0.4), (1.5, 0.13), (1.7, 0)], 0xFF7A22), ([(0, 0), (0.1, 0.66), (0.35, 0.68), (0.6, 0)], 0xFFC04A):
            lamp(turn([(h * size, r * size) for h, r in profile], None, (x, 0, z), 'y', 12), color)


def brick():
    block((0, 0, 0), (3.7, 1.3, 1.1), finish('brick', 0xFFFFFF, 0.35, coat=0.3), r=0.16, steps=4)


THINGS = {
    'fighter': (fighter,), 'gunship': (gunship,), 'bomber': (bomber,), 'wreck': (wreck,), 'raider0': (raider, 0), 'raider1': (raider, 1), 'cruiser': (cruiser,),
    'bunker': (bunker,), 'hangar': (hangar,), 'radarMast': (radar_mast,), 'radarDish': (radar_dish,), 'shieldTower': (shield_tower,), 'fuelTanks': (fuel_tanks,), 'floodlight': (floodlight,), 'antenna': (antenna,), 'landing': (slab_,), 'guns': (guns,),
    'trap': (trap,), 'sandbags': (sandbags,), 'barrier': (barrier,), 'cover': (cover,), 'crate': (crate,), 'boulder0': (boulder, 3), 'boulder1': (boulder, 8), 'boulder2': (boulder, 21), 'bollard': (bollard,),
    'soldier0': (soldier, 0xF6F4EE, 0xE4E3E0, RED, 0xCDC6B8, RED), 'soldier1': (soldier, OLIVE, 0x4C5538, SAND, 0x6B5138, 0x8A5A34),
    'thigh': (thigh,), 'shin0': (shin, 0xE4E3E0, RED), 'shin1': (shin, 0x4C5538, SAND), 'boot': (boot,),
    'gateTower': (gate_tower,), 'brick': (brick,),
    'postLamp': (shine, (0.42, 0.3, 0.7), 0xFFB347), 'laneLamp': (shine, (0.36, 0.1, 1.2), 0xBFDCFF), 'beacon': (orb, AMBER), 'fire': (fire,), 'flames': (flames,), 'bolt': (shine, (1, 1, 1), 0xFFFFFF), 'spark': (orb, 0xFFC070),
}


def build(only=None):
    """Every thing as one object, and its lamps as another."""
    made, lamps = {}, {}
    for name, (maker, *how) in THINGS.items():
        if only and name not in only:
            continue
        before = set(bpy.data.objects)
        maker(*how)
        fresh_ = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
        shining = [o for o in fresh_ if o.get('lamp') is not None]
        for o in shining:
            color = [*linear(o['lamp']), 1]
            share = [max(0, 1 + o.data.vertices[l.vertex_index].co.z / o['fades']) ** 2 for l in o.data.loops] if o.get('fades') else [1] * len(o.data.loops)
            o.data.color_attributes.new('paint', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', [c for k in share for c in (color[0] * k, color[1] * k, color[2] * k, 1)])
            o.data.materials.clear()
        if len(fresh_) > len(shining):
            made[name] = join([o for o in fresh_ if o not in shining], None, name)
        if shining:
            lamps[name] = join(shining, None, f'{name}-lamps')
    return made, lamps


if __name__ == '__main__':
    import time
    folder, *show = sys.argv[sys.argv.index('--') + 1:]
    began = time.time()
    fresh()
    made, lamps = build(show)
    count = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)
    print('BUILT', round(time.time() - began), 's', {n: count(o) // 1000 for n, o in made.items()}, 'lamps', {n: count(o) for n, o in lamps.items()}, flush=True)
    if not show:
        bpy.ops.object.select_all(action='DESELECT')
        for name, o in lamps.items():
            o.parent = None
            o.rotation_euler.x = math.pi / 2
            o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.transform_apply(rotation=True)
        bpy.ops.export_scene.gltf(filepath=f'{folder}/outpost-lamps.glb', export_format='GLB', export_draco_mesh_compression_enable=True, export_draco_position_quantization=14, use_selection=True, export_materials='NONE', export_normals=False, export_texcoords=False, export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_animations=False)
        for o in lamps.values():
            bpy.data.objects.remove(o)
        bpy.ops.wm.save_as_mainfile(filepath=f'{folder}/outpost.blend')
    else:
        studio((900, 700), 24)
        lights = [(o, o.data.energy, o.location.copy(), o.data.size) for o in bpy.data.objects if o.type == 'LIGHT']
        for name, o in lamps.items():
            m = bpy.data.materials.new('lamp')
            m.use_nodes = True
            b, paint_ = m.node_tree.nodes['Principled BSDF'], m.node_tree.nodes.new('ShaderNodeVertexColor')
            paint_.layer_name = 'paint'
            m.node_tree.links.new(paint_.outputs[0], b.inputs['Emission Color'])
            b.inputs['Emission Strength'].default_value = 1
            b.inputs['Base Color'].default_value = (0, 0, 0, 1)
            o.data.materials.append(m)
        for name, o in made.items():
            for other in [*made.values(), *lamps.values()]:
                other.hide_render = other not in (o, lamps.get(name))
            points = [v.co for v in o.data.vertices]
            low, high = (Vector([f(p[i] for p in points) for i in range(3)]) for f in (min, max))
            middle, far = (low + high) / 2, (high - low).length
            for lamp_, power, at, wide in lights:
                k = far / 5
                lamp_.data.energy, lamp_.location, lamp_.data.size = power * k * k, at * k, wide * k
            for view, eye in (('a', (0.75, 0.42, 1.1)), ('b', (-0.9, 0.5, -0.95))):
                photo(f'{folder}/look/{name}-{view}.png', middle + Vector(eye) * far * 1.02, middle, 50)
