"""The giant computer around the Gamer Circuit: the parts soldered along the road, the great cooler, the graphics card, the memory, the
ports, the cables over the road and the gate.
blender -b -P art/computer.py -- folder [names to photograph]"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from scenery import *

BLACK, INK, IVORY, SILVER, STEEL, GOLD, COPPER = 0x2B3644, 0x161E29, 0xFFF0CF, 0xE4ECF2, 0x9FB0BD, 0xFFC02E, 0xF08A4B
BLUE, AQUA, RED, LIME, PINK, ORANGE, TAN, BOARD, WHITE, SILK = 0x1F6DFF, 0x12C2B6, 0xF52F42, 0x9BD62E, 0xFF6FA8, 0xFF8420, 0xE0A468, 0x0F7F52, 0xFFFFFF, 0xEFF4EE
UP = (-math.pi / 2, 0, 0)  # Turns a print that faces +z toward the sky.
BACK = (0, math.pi, 0)  # Turns it to the other side.
turned_by = lambda p: math.atan2(p.y, p.x) / 2 / math.pi
ROTOR = 10  # The radius of the blades as they are modeled. The game makes them larger or smaller.


def metal(color, rough=0.34):
    """Real metal: it shows no color of its own, only what is around it (art/lighten_scenery.py)."""
    return finish(f'metal{color:06x}{rough}', color, rough, metal=1)


def plastic(color):
    return coat(color, 0.46)


def epoxy(color=0x26292E):
    """The matte black of chips and coils, with a fine grain."""
    return finish(f'epoxy{color:06x}', color, 0.66, bump=('noise', 0.16, 0.035))


ALUMINUM, TIN = 0xDDE2E7, 0xC8CED4


# ---------- What every part has: solder, printed outlines and colored marks ----------
def dyed(o, material, *cuts):
    """Gives another material to what is beyond all the planes, each one given as (point, normal), with a clean edge."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    cuts = [(Vector(p), Vector(n).normalized()) for p, n in cuts]
    for p, n in cuts:
        bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=p, plane_no=n, dist=1e-5)
    for face in bm.faces:
        if all((face.calc_center_median() - p).dot(n) > 0 for p, n in cuts):
            face.material_index = 1
    bm.to_mesh(o.data)
    bm.free()
    o.data.materials.append(material)
    return o


def solder(x, z, w, d):
    """A gold contact of the board with a drop of tin."""
    block((x, 0.14, z), (w * 1.35, 0.28, d * 1.3), metal(GOLD), r=0.1, steps=2)
    ball((x, 0.26, z), (w * 0.56, 0.5, d * 0.52), metal(TIN, 0.2), detail=16)


def silk(outline, wide=0.26):
    """A white line printed on the board, around a part."""
    corners = [Vector((x, 0, z)) for x, z in outline]
    for p, q in zip(corners, corners[1:] + corners[:1]):
        way = q - p
        block((p + q) / 2 + Vector((0, 0.08, 0)), (way.length + wide, 0.16, wide), plastic(SILK), r=0.04, rot=(0, -math.atan2(way.z, way.x), 0), steps=1)


def silk_box(w, d):
    silk([(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)])


def silk_circle(r):
    """The circle of a capacitor. The filled half says where its negative leg goes."""
    turn([(0, r), (0.16, r), (0.16, r + 0.3), (0, r + 0.3)], plastic(SILK), (0, 0, 0), 'y', 56)
    half = [(math.cos(k * math.pi / 28) * r, math.sin(k * math.pi / 28) * r) for k in range(29)]
    slab([(z, x) for x, z in half], 0, 0.13, plastic(SILK), 0.02, 1).data.transform(Matrix.Rotation(math.pi / 2, 4, 'Z'))


def engraved(text, at, high, rot=(0, 0, 0), wide=None):
    """Letters pressed into a dark part: a light edge under a darker letter."""
    shift = Matrix.Rotation(0, 3, 'X') if rot == (0, 0, 0) else turned(rot).to_3x3()
    words(text, Vector(at) + shift @ Vector((high * 0.03, -high * 0.045, 0)), high, 0x7B828B, rot, wide=wide)
    words(text, Vector(at) + shift @ Vector((0, 0, 0.02)), high, 0x0E1013, rot, wide=wide)


# ---------- Capacitors ----------
def shoulder(h, r, rim):
    """The round edge at the top of a can, as points of a profile."""
    return [(h - rim + rim * math.sin(a), r - rim + rim * math.cos(a)) for a in (k * math.pi / 16 for k in range(9))]


def polymer(r, h, color):
    """A bare aluminum can. A colored half moon covers its top and folds over the edge, where the numbers are printed."""
    silk_circle(r * 1.24)
    foot = [(0, 0), (0, r * 1.02), (0.18, r * 1.08), (0.55, r * 1.09), (0.8, r * 1.03), (1.05, r * 0.95), (1.45, r * 0.92), (1.85, r * 0.95), (2.15, r * 0.995), (2.5, r)]
    body = turn([*foot, *((k * (h - 2.5) / 6 + 2.5, r) for k in range(1, 6)), *shoulder(h, r, r * 0.13), (h, r * 0.8), (h - 0.1, r * 0.76), (h - 0.1, 0)], metal(ALUMINUM), (0, 0.1, 0), 'y', 72)
    dyed(body, plastic(color), ((0, 0, r * 0.34), (0, 0, 1)), ((0, h * 0.89, 0), (0, 1, 0)))
    words('270', (0, h * 0.62, 0), h * 0.19, color, wrap=r * 1.012, wide=r * 1.25)
    words('16V KT', (0, h * 0.41, 0), h * 0.11, color, wrap=r * 1.012, wide=r * 1.25)
    flip = (-math.pi / 2, math.pi, 0)
    words('KT', (0, h + 0.05, r * 0.52), r * 0.26, WHITE, flip)
    words('270', (0, h + 0.05, r * 0.06), r * 0.42, color, flip)
    words('16V', (0, h + 0.05, -r * 0.44), r * 0.36, color, flip)


def sleeved(r, h, color):
    """A can in a colored sleeve that folds over its top, with a pale band on the negative side and a pressed cross that lets the gas out."""
    silk_circle(r * 1.2)
    skin = finish(f'sleeve{color:06x}', color, 0.36, coat=0.5)
    body = turn([(0, 0), (0, r * 0.9), (0.2, r * 0.97), (0.9, r), (1.25, r * 0.965), (1.6, r * 0.93), (1.95, r * 0.965), (2.3, r), *((k * (h - 2.3) / 6 + 2.3, r) for k in range(1, 6)), *shoulder(h, r, r * 0.12), (h + 0.02, r * 0.8), (h - 0.12, r * 0.77), (h - 0.3, r * 0.77)], skin, (0, 0.1, 0), 'y', 72)
    pale, to = plastic(0xEBDCB8), lambda a: Vector((math.sin(a), 0, math.cos(a)))
    dyed(body, pale, (to(1.02) * 0.001, to(1.02 + math.pi / 2)), (to(1.55) * 0.001, to(1.55 - math.pi / 2)), ((0, 2.5, 0), (0, 1, 0)))
    for k in range(4):
        y = 2.5 + (h - 2.5) * (k + 0.5) / 4.3
        panel(to(1.285) * 0, r * 0.3, r * 0.09, color, 0.1, wrap=r * 1.012).data.transform(Matrix.Rotation(1.285, 4, 'Y') @ Matrix.Translation((0, y, 0)))
    turn([(0, 0), (0, r * 0.8), (0.12, r * 0.78), (0.12, 0)], metal(ALUMINUM), (0, h - 0.18, 0), 'y', 56)
    for k in range(3):  # The cross of three arms.
        a = k * math.pi * 2 / 3 + 0.4
        block(to(a) * r * 0.33 + Vector((0, h - 0.02, 0)), (r * 0.07, 0.07, r * 0.66), metal(0x6D747C), r=0.02, rot=(0, a, 0), steps=1)
    gold = 0xF6DFA0
    words('KARTHUR', (0, h * 0.8, 0), h * 0.07, gold, rot=(0, -0.25, 0), wrap=r * 1.012, wide=r * 1.3)
    words('16V', (0, h * 0.6, 0), h * 0.17, gold, rot=(0, -0.25, 0), wrap=r * 1.012, wide=r * 1.2)
    words('1000µF', (0, h * 0.4, 0), h * 0.12, gold, rot=(0, -0.25, 0), wrap=r * 1.012, wide=r * 1.35)


# ---------- Coils and chips ----------
def choke():
    """A coil inside a cube of pressed iron powder, over two folded feet of tin."""
    silk_box(12.4, 12.4)
    iron = finish('iron', 0x474A50, 0.72, bump=('noise', 0.14, 0.05))
    for x in BOTH:
        solder(x * 4.4, 0, 2.2, 5)
        block((x * 4.55, 1.4, 0), (0.5, 2.6, 4.6), metal(TIN), r=0.18)
    block((0, 4.9, 0), (9.2, 8.9, 9.2), iron, r=0.5)
    block((0, 1.5, 0), (9.45, 1.6, 9.45), iron, r=0.35)
    engraved('R30', (0, 5.4, 4.62), 2.7, wide=6.6)
    engraved('R30', (0, 9.37, 0), 3.3, UP, wide=6.8)


def pins_of(side, places, out, y, wide):
    """Legs that leave the body, step down and lie on their contacts, on one of four sides."""
    spin = Matrix.Rotation(side * math.pi / 2, 4, 'Y')
    before = set(bpy.data.objects)
    for x in places:
        line = [(out - 0.4, y), (out + 0.5, y), (out + 0.95, y - 0.25), (out + 1.3, y * 0.5), (out + 1.6, 0.66), (out + 2.0, 0.5), (out + 3.1, 0.5)]
        tall = 0.24
        edge = [(z, h + tall) for z, h in line] + [(z, h - tall) for z, h in reversed(line)]
        slab(edge, -wide / 2, wide / 2, metal(TIN), 0.07, 2).data.transform(Matrix.Translation((x, 0, 0)))
        solder(x, out + 2.5, wide, 1.5)
    for o in set(bpy.data.objects) - before:
        o.data.transform(spin)


def transistor():
    """A power chip: a wide tab of copper behind, and two legs in front with a cut one between them."""
    silk_box(15.6, 17.5)
    solder(0, -5.4, 9.6, 3.4)
    block((0, 1.0, -4.2), (11.4, 0.9, 6), metal(COPPER), r=0.22)
    block((0, 3.0, 0.4), (13, 4.2, 8.6), epoxy(), r=0.4, shape=lambda x, y, z: (x * (0.96 if y > 0 else 1), y, z * (0.94 if y > 0 else 1)))
    pins_of(0, (-4, 4), 4.7, 2.2, 1.7)
    block((0, 2.2, 5.0), (1.7, 0.5, 1.1), metal(TIN), r=0.12)
    can((-4.9, 5.09, 3.1), 0.65, 0.12, epoxy(0x15171A), edge=0.04, around=24)
    words('KART-6', (0, 5.13, 0.1), 1.7, 0xC9D0D6, UP, wide=9)
    words('P10 K3', (0, 5.13, 2.6), 1.1, 0xC9D0D6, UP, wide=6)
    words('KART-6', (0, 3.2, 4.72), 1.3, 0xC9D0D6, wide=8.6)


def brain():
    """A square chip with many thin legs on its four sides."""
    silk_box(26, 26)
    block((0, 2.5, 0), (17, 3.0, 17), epoxy(), r=0.45, shape=lambda x, y, z: (x * (0.965 if y > 0 else 1), y, z * (0.965 if y > 0 else 1)))
    for side in range(4):
        pins_of(side, [(i - 4) * 1.75 for i in range(9)], 8.5, 2.3, 0.8)
    can((-6.6, 4.0, 6.6), 0.75, 0.12, epoxy(0x15171A), edge=0.04, around=24)
    words('KARTHUR', (0, 4.04, -3.4), 2.3, 0xDDE3E8, UP, wide=12.4)
    words('TURBO X-10', (0, 4.04, 0.2), 1.6, 0xDDE3E8, UP, wide=12)
    words('10 KARTS', (0, 4.04, 3.2), 1.3, 0xDDE3E8, UP, wide=9)
    words('TURBO X-10', (0, 2.9, 8.42), 0.95, 0xDDE3E8, wide=8)


def heat_sink():
    """Blue anodized fins, held by a spring wire with a hook on each side."""
    silk_box(22, 18)
    block((0, 0.8, 0), (18.6, 1.6, 15), plastic(BOARD), r=0.25)
    block((0, 2.3, 0), (12, 1.6, 12), epoxy(), r=0.25)
    blue = metal(0x2F74E8, 0.4)
    block((0, 4.0, 0), (17.4, 1.9, 13.4), blue, r=0.25)
    for k in range(9):
        block(((k - 4) * 2.02, 8.8, 0), (0.85, 8.6, 13.2), blue, r=0.22)
    wire = metal(TIN, 0.24)
    tube([(-10.4, 0.5, 5.6), (-10.2, 5, 4.6), (-9.9, 11.4, 2.2), (-9.4, 13.3, 1.2), (-7.4, 13.7, 0.7), (0, 13.5, 0), (7.4, 13.7, -0.7), (9.4, 13.3, -1.2), (9.9, 11.4, -2.2), (10.2, 5, -4.6), (10.4, 0.5, -5.6)], 0.34, wire, steps=6)
    for s in BOTH:
        turn([(-0.2, 0.55), (0, 0.3), (0.25, 0.55), (0, 0.85), (-0.2, 0.55)], wire, (s * 10.4, 0.7, -s * 5.6), 'x', 24)


def sata():
    """Two plugs with their L-shaped tongue, and a flat cable that climbs from one of them and goes back into the board."""
    silk_box(20.4, 12)
    for x in (-4.4, 4.4):
        red = plastic(0xD82234)
        for z in (-3.2, 3.2):
            block((x, 4.2, z), (7.8, 8.4, 1.3), red, r=0.26)
        for k in BOTH:
            block((x + k * 3.3, 4.2, 0), (1.2, 8.4, 7.4), red, r=0.26)
        block((x, 2.6, 0), (6, 5, 6), plastic(0x8E1420), r=0.15)
        block((x, 5.2, 0.3), (5, 4.6, 0.9), plastic(INK), r=0.14)
        block((x + 2.1, 5.2, -0.6), (0.8, 4.6, 2.0), plastic(INK), r=0.14)
        for k in range(7):
            block((x + (k - 3.2) * 0.62, 5.3, 0.8), (0.34, 4, 0.16), metal(GOLD), r=0.05, steps=1)
    block((4.4, 10.4, 0), (6.2, 6.2, 4.6), epoxy(0x22252A), r=0.6)
    block((4.4, 10.2, 2.5), (3.0, 4.6, 0.36), metal(TIN), r=0.14)
    block((4.4, 11.9, 2.8), (3.0, 0.5, 0.5), metal(TIN), r=0.16)
    for s in BOTH:
        tube([(4.4 + s * 1.25, 12.6, 0), (4.4 + s * 1.25, 15.4, -0.5), (4.8 + s * 1.25, 17.6, -4.6), (5.4 + s * 1.25, 14.8, -9.4), (6 + s * 1.25, 7, -12.6), (6.1 + s * 1.25, -1, -13.4)], 1.32, plastic(0xD82234), around=20)


def header():
    """The cream socket of a fan: a tall back with a notch, and four square golden pins."""
    silk_box(20.4, 10.4)
    cream = plastic(0xF3E7C6)
    block((0, 1.6, 0), (17, 3.2, 6.6), cream, r=0.35)
    for x in (-5.1, 5.1):
        block((x, 5.8, -2.6), (4.4, 9.2, 1.3), cream, r=0.34)
        block((x, 9.4, -2.0), (4.4, 1.2, 1.7), cream, r=0.3)
    for i in range(4):
        x = (i - 1.5) * 4
        block((x, 5.4, 0.5), (0.95, 8.4, 0.95), metal(GOLD, 0.26), r=0.16, shape=lambda x_, y, z: (x_ * (0.5 if y > 0 else 1), y, z * (0.5 if y > 0 else 1)))
        block((x, 3.2, 0.5), (1.9, 0.3, 1.9), plastic(0xD9CBA4), r=0.08)
    words('CPU FAN', (0, 1.7, 3.33), 1.4, 0x5C5038, wide=9)


def ceramics():
    """Three little ceramic blocks with ends of tin."""
    silk_box(18.8, 9.4)
    for x, h in ((-5.6, 3.8), (0, 4.8), (5.6, 3.4)):
        for z in BOTH:
            solder(x, z * 2.7, 3.2, 1.5)
            block((x, h / 2 + 0.35, z * 2.35), (3.75, h + 0.25, 1.6), metal(TIN), r=0.4)
        block((x, h / 2 + 0.35, 0), (3.5, h, 4.4), plastic(0xB98A58), r=0.35)


def resistor(code):
    """A white ceramic base with a black face and ends of tin."""
    for x in BOTH:
        solder(x * 5.3, 0, 2.2, 5)
        block((x * 4.6, 2, 0), (2.1, 4, 5.2), metal(TIN), r=0.42)
    block((0, 1.9, 0), (8.6, 3.5, 4.9), plastic(0xECEFF0), r=0.25)
    block((0, 3.75, 0), (6.9, 0.5, 4.7), epoxy(), r=0.16)
    block((0, 2.2, 2.35), (6.9, 2.5, 0.5), epoxy(), r=0.16)
    words(code, (0, 2.2, 2.63), 1.7, WHITE)
    words(code, (0, 4.03, 0), 2.6, WHITE, UP)


def small_lamp(color):
    for x in BOTH:
        solder(x * 2.4, 0, 1.4, 3)
        block((x * 1.95, 0.8, 0), (0.9, 1.6, 3.1), metal(GOLD), r=0.2)
    block((0, 0.75, 0), (3.6, 1.4, 3.2), plastic(0xF4F6F2), r=0.25)
    dome = turn([(0, 0), (0, 1.35), (0.5, 1.28), (0.95, 0.95), (1.25, 0.45), (1.32, 0)], None, (0, 1.35, 0), 'y', 14)
    lamp(dome, color, BLINK, lambda p: 0)


def audio_jack(color):
    """A stepped block of colored plastic with a round mouth, a ring of metal inside it and a strap of tin over its back."""
    silk_box(11.4, 15)
    body = plastic(color)
    block((0, 4.2, -2.2), (8.2, 8.0, 8), body, r=0.4)
    block((0, 4.5, 1.6), (7.4, 7.2, 2.4), body, r=0.3)
    turn([(0, 0), (0, 3.3), (2.7, 3.3), (2.95, 3.2), (3.05, 2.95), (3.05, 2.1), (2.6, 1.95), (0.6, 1.95), (0.6, 0)], body, (0, 4.6, 2.6), 'z', 56)
    turn([(0, 1.96), (0.2, 1.62), (0.9, 1.62), (1.1, 1.96)], metal(GOLD), (0, 4.6, 4.7), 'z', 48)
    can((0, 4.6, 3.6), 1.9, 0.6, plastic(INK), 'z', 0.05, 40)
    block((0, 8.3, -2.6), (3.6, 0.4, 5.4), metal(TIN), r=0.14)
    block((0, 5.2, -6.35), (3.6, 6.2, 0.4), metal(TIN), r=0.14)
    for x in BOTH:
        for z in (-4.6, 0.6):
            solder(x * 4.6, z, 1.1, 1.6)
            block((x * 4.25, 1.4, z), (0.4, 2.6, 1.3), metal(TIN), r=0.12)


def power_sink():
    """The heat sink of the power stage: a long block of dark aluminum with deep cuts, a smooth cover along its back and one copper pipe."""
    long, dark, light = 104, metal(0x4A525C, 0.42), metal(ALUMINUM)
    silk_box(long + 8, 30)
    block((0, 0.9, 0), (long, 1.8, 24), epoxy(), r=0.3)
    for i in range(9):  # The chips that it cools, seen under it.
        block(((i - 4) * 11, 2.6, 9.6), (7.6, 2.4, 6.4), epoxy(0x1C1F23), r=0.3)
        for k in BOTH:
            block(((i - 4) * 11 + k * 2.2, 1.9, 13.2), (1.5, 0.5, 2.2), metal(TIN), r=0.15)
    block((0, 5.6, -0.5), (long, 4.4, 21), dark, r=0.8)
    for i in range(17):  # Thick fins across, with a slope toward the road.
        x = (i - 8) * 6.0
        block((x, 14.4, 1.4), (4.0, 15, 17), dark, r=0.7, shape=lambda x_, y, z: (x_, y, z * (0.45 if y > 0 and z > 0 else 1)))
    tube([(-long / 2 - 3.4, 8.2, -7.6), (-long / 2 + 3, 8.2, -7.6), (long / 2 - 3, 8.2, -7.6), (long / 2 + 3.4, 8.2, -7.6)], 1.7, metal(COPPER, 0.26), around=24)
    block((0, 21.4, -6), (long + 1.6, 4.4, 11), light, r=1.1)
    for i in range(3):  # A few grooves at one end of the cover.
        block((38 + i * 4.4, 23.6, -6), (1.6, 0.5, 11.2), dark, r=0.2, rot=(0, 0.5, 0))
    words('KARTHUR X-10', (-14, 23.66, -6), 5, INK, UP, wide=52)
    block((0, 14, 8.3), (46, 9.6, 1.6), light, r=0.7, rot=(-0.29, 0, 0))
    words('KARTHUR X-10', (0, 14, 9.14), 4.4, INK, (-0.29, 0, 0), wide=39)
    for s in BOTH:
        can((s * (long / 2 - 4), 9.2, 8), 2.0, 3.2, light, edge=0.5, around=32)
        block((s * (long / 2 - 4), 10.86, 8), (2.8, 0.2, 0.6), plastic(INK), r=0.05, rot=(0, 0.6, 0), steps=1)


# ---------- Fans ----------
def spun(o, at, yaw):
    o.data.transform(Matrix.Translation(at) @ Matrix.Rotation(yaw, 4, 'Y'))
    return o


def fan(r, at, yaw=0):
    """The frame of a fan that faces +z, with its glowing ring. Its blades are apart, because the game turns them."""
    deep, half = r * 0.42, r * 1.13
    frame = block((0, 0, 0), (half * 2, half * 2, deep), epoxy(0x2A2F36), r=r * 0.07)
    carve(frame, [turn([(-deep, 0), (-deep, r * 0.98), (deep, r * 0.98), (deep, 0)], epoxy(0x2A2F36), (0, 0, 0), 'z', 72)])
    modify(frame, 'WEIGHTED_NORMAL')
    parts = [frame, can((0, 0, -deep * 0.36), r * 0.99, deep * 0.2, plastic(0x1D4152), 'z', 0.05, 56)]
    for x in BOTH:
        for y in BOTH:
            spot = (x * r * 0.95, y * r * 0.95, deep / 2)
            parts += [can(spot, r * 0.115, r * 0.09, metal(ALUMINUM), 'z', r * 0.03, 32), block((spot[0], spot[1], spot[2] + r * 0.045), (r * 0.15, r * 0.035, r * 0.02), plastic(INK), r=r * 0.006, rot=(0, 0, 0.7), steps=1)]
    for o in parts:
        spun(o, at, yaw)
    ring = turn([(r * 0.07 * math.sin(a), r * 0.985 + r * 0.075 * math.cos(a)) for a in (k * math.pi / 4 for k in range(9))], None, (0, 0, deep * 0.5), 'z', 40)
    spun(cut_seam(lamp(ring, WHITE, RAINBOW, turned_by)), at, yaw)


def blade(r, material, wide=0.62, sweep=0.5, pitch=0.15):
    """One twisted blade, from the hub to the ring."""
    bm, rows = bmesh.new(), []
    for i in range(9):
        t = i / 8
        far, row = r * (0.2 + 0.7 * t), []
        for k in range(7):
            c = k / 6 - 0.5
            a = sweep * t * t + c * wide * (0.8 + 0.35 * math.sin(t * math.pi * 0.8))
            tip = 1 - 0.09 * (2 * c) ** 2 * t
            row.append(bm.verts.new((math.cos(a) * far * tip, math.sin(a) * far * tip, c * r * pitch * 2 + r * 0.05 * math.cos(c * math.pi))))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for k in range(6):
            bm.faces.new((a[k], b[k], b[k + 1], a[k + 1]))
    mesh = bpy.data.meshes.new('blade')
    bm.to_mesh(mesh)
    bm.free()
    o = modify(thing(mesh, material), 'SOLIDIFY', thickness=r * 0.045, offset=0)
    return modify(o, 'BEVEL', width=r * 0.018, segments=2, limit_method='ANGLE')


def rotor():
    r = ROTOR
    for i in range(9):
        o = blade(r, plastic((0xF3FCFF, 0xC9F4F8, 0x8FE6EE)[i % 3]))
        o.data.transform(Matrix.Rotation(i * 2 * math.pi / 9, 4, 'Z'))
    can((0, 0, r * 0.06), r * 0.28, r * 0.3, epoxy(0x2A2F36), 'z', r * 0.06, 48)
    cut_seam(lamp(turn([(0, r * 0.15), (r * 0.025, r * 0.17), (r * 0.025, r * 0.21), (0, r * 0.23)], None, (0, 0, r * 0.21), 'z', 24), WHITE, RAINBOW, turned_by))
    star((0, 0, r * 0.215), r * 0.115, GOLD, r * 0.03)


def star(at, r, color, thick):
    outline = [(math.sin(a) * w, math.cos(a) * w) for a, w in ((k * math.pi / 5, r if k % 2 == 0 else r * 0.52) for k in range(10))]
    o = slab([(-x, y) for x, y in outline], 0, thick, plastic(color), thick * 0.3, 2)
    o.data.transform(Matrix.Translation(at) @ Matrix.Rotation(-math.pi / 2, 4, 'Y'))
    return o


# ---------- Landmarks ----------
def processor():
    """The processor in its socket, under a cooler as tall as a skyscraper."""
    steel, dark = metal(0xC4C9CE), epoxy(0x22262C)
    silk_box(92, 92)
    block((0, 1.2, 0), (68, 2.4, 68), dark, r=0.6)
    for s in BOTH:  # The steel frame that presses the processor, with its lever.
        block((s * 26.5, 3.4, 0), (9, 1.8, 60), steel, r=0.6)
        block((0, 3.4, s * 26.5), (60, 1.8, 9), steel, r=0.6)
        block((s * 26.5, 4.4, 0), (3, 0.8, 40), steel, r=0.35)
    block((0, 4.4, 0), (46, 2.6, 46), plastic(BOARD), r=0.4)
    block((0, 6.6, 0), (39, 3.4, 39), steel, r=1.0)
    engraved('KARTHUR X-10', (0, 6.7, 19.55), 2.2, wide=30)
    for i in range(16):
        for s in BOTH:
            can(((i - 7.5) * 3.9, 2.5, s * 32.6), 0.75, 0.9, metal(GOLD), edge=0.25, around=16)
            can((s * 32.6, 2.5, (i - 7.5) * 3.9), 0.75, 0.9, metal(GOLD), edge=0.25, around=16)
    for x in BOTH:
        for z in BOTH:
            turn([(0, 4.2), (0.18, 4.2), (0.18, 7), (0, 7)], plastic(SILK), (x * 39, 0, z * 39), 'y', 48)
            can((x * 39, 1.4, z * 39), 3.8, 2.6, metal(TIN), edge=0.5)
            turn([(-1.6, 0), (-1.6, 1.5), (0.6, 1.5), (0.6, 0)], plastic(INK), (x * 39, 2.2, z * 39), 'y', 6)
    tube([(35.4, 2.6, -31), (35.8, 3.4, -20), (35.8, 3.6, 0), (35.8, 3.6, 24), (36.4, 4.4, 29), (38.6, 4.8, 30.5)], 0.85, metal(TIN, 0.24))
    ball((38.8, 4.9, 30.6), (1.7, 1.3, 1.3), dark)
    block((0, 11.2, 0), (29, 5.6, 27), metal(COPPER), r=0.7)
    for i in range(4):
        z = (i - 1.5) * 5.2
        tube([(-19.5, 54, z), (-19.5, 24, z), (-16, 13.4, z), (-8, 10.8, z), (8, 10.8, z), (16, 13.4, z), (19.5, 24, z), (19.5, 54, z)], 1.5, metal(COPPER, 0.26), around=20)
        for x in BOTH:
            can((x * 19.5, 54.6, z), 1.8, 2.6, metal(COPPER, 0.26), edge=0.9, around=28)
    for i in range(22):
        block((0, 16.4 + i * 1.5, 0), (47, 0.7, 21), metal(ALUMINUM), r=0.25, steps=2)
    block((0, 51.6, 0), (49.6, 3.6, 24), dark, r=0.8)
    lamp(block((0, 49.3, 0), (50.6, 1.1, 25), None, r=0.35, steps=1), WHITE, RAINBOW)
    words('KARTHUR', (0, 51.6, 12.06), 2.3, WHITE)
    words('KARTHUR', (0, 53.46, 0), 7, WHITE, UP, wide=30)
    fan(19, (0, 33, 15.4))
    fan(19, (0, 33, -15.4), math.pi)


CARD_FANS, CARD_FAN, CARD_HIGH = (-33.5, 0, 33.5), 14, 25  # The middle of each fan of the graphics card, its radius and its height.


def graphics_card():
    """It stands in its slot with three fans in one single cover, over the fins of its heat sink."""
    dark, light = epoxy(0x2A2F36), metal(ALUMINUM)
    silk_box(126, 16)
    block((4, 2.6, -4), (100, 5.2, 7.4), dark, r=0.8)  # The slot, with the lock at its end.
    block((55.5, 4.4, -4), (5, 8.8, 6.4), plastic(IVORY), r=0.9)
    for i in range(27):
        block(((i - 13) * 3.3 + 4, 6.6, -4), (2.1, 3.4, 2.5), metal(GOLD), r=0.25, steps=2)
    block((0, 25, -4), (106, 33, 1.8), plastic(BOARD), r=0.4)
    block((0, 25, -6.0), (107, 34, 1.6), light, r=0.7)  # The back plate.
    for i in range(6):
        block((-38 + i * 6, 25, -6.95), (2.4, 19, 0.5), dark, r=0.24, rot=(0, 0, -0.4))
    words('KARTHUR', (22, 25, -6.86), 7, INK, BACK, wide=48)
    for i in range(41):  # The fins, seen above and below the cover.
        block(((i - 20) * 2.52, 25, 0.6), (0.9, 32, 6.6), light, r=0.2, steps=2)
    # One cover with clipped corners and three round windows.
    w, h, c = 53.5, 15.8, 6
    edge = [(-w + c, -h), (-10, -h), (-7, -h + 1.6), (7, -h + 1.6), (10, -h), (w - c, -h), (w, -h + c), (w, h - c), (w - c, h), (10, h), (7, h - 1.6), (-7, h - 1.6), (-10, h), (-w + c, h), (-w, h - c), (-w, -h + c)]
    cover = slab([(-x, y) for x, y in edge], -3.2, 3.2, dark, 0.7, 3)
    cover.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'Y'))
    carve(cover, [turn([(-9, 0), (-9, CARD_FAN + 0.7), (9, CARD_FAN + 0.7), (9, 0)], dark, (x, 0, 0), 'z', 72) for x in CARD_FANS])
    modify(cover, 'WEIGHTED_NORMAL')
    cover.data.transform(Matrix.Translation((0, CARD_HIGH, 7)))
    for x in CARD_FANS:
        ring = turn([(0.75 * math.sin(a), CARD_FAN + 0.75 + 0.8 * math.cos(a)) for a in (k * math.pi / 4 for k in range(9))], None, (0, 0, 0), 'z', 48)
        spun(cut_seam(lamp(ring, WHITE, RAINBOW, turned_by)), (x, CARD_HIGH, 10.3), 0)
        can((x, CARD_HIGH, 3.9), 4.4, 1.4, dark, 'z', 0.3, 40)
    for s in BOTH:  # Two bright plates between the fans, and the four screws.
        for k in BOTH:
            slab([(-(s * 16.75 + d), CARD_HIGH + k * y) for d, y in (((-5.4, 14.2), (5.4, 14.2), (0, 6.6)) if k > 0 else ((-5.4, 14.2), (0, 6.6), (5.4, 14.2)))], 10.1, 10.9, plastic(RED) if k > 0 else light, 0.3, 2).data.transform(Matrix.Rotation(-math.pi / 2, 4, 'Y'))
            can((s * 50.4, CARD_HIGH + k * 11.2, 10.4), 1.2, 0.9, light, 'z', 0.25, 24)
    block((-56.6, 23, 1.5), (1.8, 40, 17), light, r=0.5)  # The metal plate with the video ports, and the power plug on top.
    for y in (15, 24, 33):
        block((-57.6, y, 3), (0.8, 5.4, 10), plastic(INK), r=0.3)
    block((34, 42.4, -1.6), (15, 4.2, 6), epoxy(0x15171A), r=0.5)
    lamp(block((-10, 41.6, 1), (66, 1.6, 2.6), None, r=0.5, steps=1), WHITE, RAINBOW, lambda p: p.x / 90)


def memory(color, wide):
    """A memory module in its slot, with ivory latches and a crown of light."""
    block((0, 2, 0), (wide + 12, 4, 7.4), plastic(color), r=0.8)
    block((0, 7.4, 0), (wide, 8.4, 2), plastic(BOARD), r=0.4)
    block((0, 17, 0), (wide, 17.4, 5), epoxy(0x2A2F36), r=0.7)
    lamp(block((0, 26.8, 0), (wide * 0.96, 3.4, 4.2), None, r=1.0, steps=1), WHITE, RAINBOW, lambda p: p.x / 60)
    for x in BOTH:
        block((x * (wide / 2 + 3), 7.4, 0), (4.4, 15, 5.4), plastic(IVORY), r=1.1, rot=(0, 0, -x * 0.05))
        for z in BOTH:
            for i in range(3):
                block((x * (wide * 0.27 + i * 5.2), 17, z * 2.6), (3.5, 15.6, 1.5), metal(ALUMINUM) if i == 1 else metal(color, 0.4), r=0.35, rot=(0, 0, -x * 0.42))
    count = int(wide / 3.2)
    for i in range(count):
        block(((i - (count - 1) / 2) * 3.1, 5.9, 0), (1.9, 3.4, 2.7), metal(GOLD), r=0.3, steps=2)
    label = wide * 0.38
    for back in (0, math.pi):
        spin = Matrix.Rotation(back, 3, 'Y')
        panel(spin @ Vector((0, 17.2, 2.56)), label, 7.6, WHITE, 1.0, (0, back, 0))
        words('KARTHUR', spin @ Vector((0, 18.6, 2.62)), 2.8, INK, (0, back, 0), wide=label * 0.84)
        words('DDR 10', spin @ Vector((0, 15.1, 2.62)), 1.8, BLUE, (0, back, 0))


def back_panel():
    """The wall of ports at the back of the computer: folded boxes of tin with little springs, and blocks of colored plastic."""
    tin = metal(0xCFD4D9)
    silk_box(194, 38)
    block((0, 0.6, 0), (190, 1.2, 34), plastic(BOARD), r=0.3)

    def shell(x, w, h):
        block((x, h / 2 + 1.2, -1), (w, h, 24), tin, r=0.45)
        block((x, h / 2 + 1.2, 11.4), (w * 1.04, h * 1.02, 0.7), tin, r=0.25)
        for s in BOTH:  # Springs cut out of the sheet, on the sides and on top.
            for z in (-7, 1):
                block((x + s * (w / 2 + 0.05), h * 0.55, z), (0.7, h * 0.4, 3.4), tin, r=0.25, rot=(0, 0, s * 0.05))
                for k in BOTH:
                    block((x + s * w / 2, h * 0.55, z + k * 2.2), (0.24, h * 0.42, 0.5), plastic(INK), r=0.06, steps=1)
                block((x + s * w * 0.24, h + 1.3, z), (w * 0.2, 0.7, 5), tin, r=0.25, rot=(0.06, 0, 0))
                for k in BOTH:
                    block((x + s * w * 0.24 + k * w * 0.125, h + 1.2, z), (0.5, 0.24, 5.4), plastic(INK), r=0.06, steps=1)

    def mouth(x, y, w, h, tongue=None):
        block((x, y, 11.7), (w, h, 1.0), plastic(INK), r=0.3)
        for s in BOTH:
            block((x + s * w * 0.28, y + h * 0.5, 12.3), (w * 0.2, 0.7, 1.4), tin, r=0.25)
            block((x + s * w * 0.28, y - h * 0.5, 12.3), (w * 0.2, 0.7, 1.4), tin, r=0.25)
        if tongue:
            block((x, y + h * 0.13, 12.2), (w * 0.84, h * 0.34, 2.0), plastic(tongue), r=0.35)
            for i in (-1.5, -0.5, 0.5, 1.5):
                block((x + i * w * 0.19, y - h * 0.08, 12.5), (w * 0.11, 0.4, 1.6), metal(GOLD), r=0.12, steps=2)
    for x in (-78, -50):
        shell(x, 25, 31)
        for y in (10, 24):
            mouth(x, y, 20, 9, BLUE)
        block((x, 17, 12), (21, 1.6, 0.6), tin, r=0.2)
    shell(-18, 30, 34)
    mouth(-18, 16, 22, 17)
    block((-18, 9.2, 12.0), (9, 4, 1.4), tin, r=0.3)
    for i in range(8):
        block((-25.7 + i * 2.2, 22, 12.3), (1.2, 4.8, 0.8), metal(GOLD), r=0.2, steps=2)
    for x, color in ((-27, 0x63FF7D), (-9, 0xFFB52E)):
        lamp(block((x, 31.6, 12.1), (4, 2.8, 1.2), None, r=0.4, steps=1), color, BLINK, lambda p, x=x: x / 40)
    teal = plastic(0x0E8F93)
    block((24, 13, -2), (43, 23.6, 20), teal, r=0.7)
    for k in range(7):
        block((24 + (k - 3) * 4.4, 25.6, -3), (2.4, 2.6, 16), teal, r=0.35)
    for s in BOTH:
        block((24 + s * 19, 20, -3), (4.6, 14, 14), tin, r=0.4)
    block((24, 14.4, 9), (46, 25, 1.6), tin, r=0.6)
    port = [(-15.5, 7.2), (15.5, 7.2), (13, -7), (-13, -7)]
    outer = slab([(-x, y) for x, y in port], 9.6, 14.2, tin, 1.5, 4)
    inner = slab([(-x * 0.9, y * 0.84) for x, y in port], 12, 14.6, teal, 1.1, 4)
    for o in (outer, inner):
        o.data.transform(Matrix.Translation((24, 14.6, 0)) @ Matrix.Rotation(-math.pi / 2, 4, 'Y'))
    for row in range(3):
        for i in range(5):
            can((24 + (i - 2) * 4.6 + row % 2 * 1.5 - 0.75, 11.2 + row * 3.4, 14.7), 0.8, 0.4, plastic(INK), 'z', 0.1, 20)
    for s in BOTH:
        turn([(-1.5, 0), (-1.5, 2.6), (3, 2.6), (3.2, 2.3), (3.2, 1.3), (1.4, 1.2), (1.4, 0)], metal(0xAEB4BA), (24 + s * 19.6, 14.6, 11), 'z', 6)
    for i, color in enumerate((LIME, PINK, 0x4FA3F2)):
        y, body = 6.6 + i * 10.4, plastic(color)
        block((66, y, -1), (17, 10.1, 24), body, r=0.5)
        turn([(0, 0), (0, 4.2), (2.8, 4.2), (3.05, 4.1), (3.15, 3.85), (3.15, 2.6), (2.7, 2.4), (0.6, 2.4), (0.6, 0)], body, (66, y, 10.8), 'z', 48)
        turn([(0, 2.42), (0.2, 1.95), (1.0, 1.95), (1.2, 2.42)], metal(GOLD), (66, y, 12.6), 'z', 40)
        can((66, y, 11.6), 2.35, 0.5, plastic(INK), 'z', 0.08, 32)
    dark = epoxy(0x22262C)
    for x in (-95, 95):
        block((x, 19, -4), (3, 38, 24), dark, r=0.6)
    block((0, 38, -2), (194, 2.4, 28), dark, r=0.6)
    lamp(block((0, 39.8, 0), (190, 1.6, 3.0), None, r=0.5, steps=1), WHITE, RAINBOW, lambda p: p.x / 90)


def battery():
    """A coin battery lying in its round holder, held by a golden clip on one side and a dark catch on the other."""
    dark, coin = epoxy(0x2A2F36), metal(ALUMINUM)
    turn([(0, 28.6), (0.5, 28.6), (0.5, 29.8), (0, 29.8)], plastic(SILK), (0, 0, 0), 'y', 72)
    can((0, 2, 0), 27, 4, dark, edge=1.0, around=72)
    for k in range(4):  # The walls of the holder leave the coin in sight between them.
        a = k * math.pi / 2 + math.pi / 4
        block((math.sin(a) * 25.2, 7, math.cos(a) * 25.2), (12, 10, 3.2), dark, r=0.9, rot=(0, a, 0))
    can((0, 7.4, 0), 21.5, 4, coin, edge=0.6, around=72)
    can((0, 11.2, 0), 23, 4.6, coin, edge=1.1, around=72)
    can((0, 13.55, 0), 20.6, 0.5, metal(ALUMINUM, 0.42), edge=0.2, around=72)
    words('+', (0, 13.86, -10), 9, 0x3C4D5C, UP)
    words('3V', (0, 13.86, 1.6), 9, 0x3C4D5C, UP)
    words('KARTHUR', (0, 13.86, 11.6), 2.8, 0x3C4D5C, UP)
    block((0, 8.6, -25.6), (9, 13, 1.6), metal(GOLD), r=0.5)
    block((0, 14.9, -20.6), (9, 1.4, 11), metal(GOLD), r=0.5)
    block((0, 8.6, 25), (8, 13.4, 2.6), dark, r=0.8)
    block((0, 14.6, 22.6), (8, 1.9, 6.4), dark, r=0.7)


def arch():
    """Seven cables over the road, half of them lit, held side by side by ivory combs. The lap makes it as wide as each place asks."""
    left, right, top, gap, cables = -50, 50, 33, 2.5, 7
    path = [(left, 0), (left, 12), (left * 0.86, 25), (left * 0.45, top - 1), (0, top), (right * 0.45, top - 1), (right * 0.86, 25), (right, 12), (right, 0)]
    for i in range(cables):
        z = (i - (cables - 1) / 2) * gap
        points = [(x, y, z) for x, y in path]
        if i % 2:
            lamp(tube(points, 1.02, None, around=8, steps=5), WHITE, RAINBOW, lambda p, z=z: p.x / 110 + z * 0.012)
        else:
            tube(points, 1.12, epoxy(0x2A2F36), around=16)
    for x in (left, right):
        block((x, 3.5, 0), (9.6, 7, cables * gap + 4.6), epoxy(0x2A2F36), r=1.3)
        block((x, 7, 0), (10, 1.7, cables * gap + 5), metal(GOLD), r=0.6)
        for z in (-8, 0, 8):
            block((x - math.copysign(4.9, x), 3.4, z), (0.7, 3.4, 3.4), metal(GOLD), r=0.3)
    line = smooth_line([(x, y, 0) for x, y in path], 12)
    for share in (0.27, 0.39, 0.5, 0.61, 0.73):
        k = int(share * (len(line) - 1))
        way = line[k + 1] - line[k - 1]
        block(line[k], (1.9, 3.9, cables * gap + 1.9), plastic(IVORY), r=0.7, rot=(0, 0, math.atan2(way.y, way.x)))


def gate_tower():
    """A memory module that stands on its end."""
    block((0, 1.3, 0), (7.8, 3.4, 7.8), plastic(BLUE), r=1.0)
    block((0, 8.9, 0), (2.8, 13.4, 5.8), epoxy(0x2A2F36), r=0.9)
    for z in BOTH:
        lamp(block((0, 9, z * 3.3), (1.9, 13.4, 1.7), None, r=0.6, steps=1), WHITE, RAINBOW, lambda p: p.y / 24)
    for x in BOTH:
        for i in range(4):
            block((x * 1.45, 4.6 + i * 2.9, 0), (0.8, 2.0, 4), metal(ALUMINUM) if i % 2 else metal(GOLD), r=0.32, rot=(0.5, 0, 0))
    for z in BOTH:
        for i in range(3):
            block((0, 4.8 + i * 4.2, z * 2.95), (1.7, 1.1, 0.4), metal(GOLD), r=0.15, steps=2)
    block((0, 16.2, 0), (4.6, 2.4, 7.9), plastic(IVORY), r=0.9)


def latch():
    """The ivory clip where two memory slots of the wall meet."""
    block((0, 0.85, 0), (1.55, 2.0, 3.4), plastic(IVORY), r=0.38)
    block((0, 1.95, 0), (1.95, 0.75, 2.2), plastic(IVORY), r=0.33)
    for z in (-0.95, 0.95):
        block((0, 1.0, z), (1.7, 1.3, 0.24), plastic(0xE3CF9F), r=0.1, steps=2)


def brick():
    block((0, 0, 0), (3.7, 1.3, 1.1), finish('brick', 0xFFFFFF, 0.35, coat=0.3), r=0.16, steps=4)


# ---------- The sun of this world: a great fan on the wall of the case ----------
# It only shines, so its shade is painted. Its radius is 1, and the ring of the wall has a radius of 1 too.

def relief(low=0.55, up=0.45):
    return lambda p, n: low + up * max(0, n.y * 0.7 + n.x * -0.3 + n.z * 0.35)


def flat_ring(r0, r1, z, parts=96, rows=1):
    bm = bmesh.new()
    loops = [[bm.verts.new((math.cos(a) * r, math.sin(a) * r, z)) for r in (r0 + (r1 - r0) * k / rows for k in range(rows + 1))] for a in (2 * math.pi * i / parts for i in range(parts))]
    for i in range(parts):
        for k in range(rows):
            bm.faces.new((loops[i][k], loops[i][k + 1], loops[(i + 1) % parts][k + 1], loops[(i + 1) % parts][k]))
    return from_bmesh(bm, None, 'ring')


def sun_fan():
    dark, edge = 0x1C2836, 0x3A5068
    frame = block((0, 0, -0.1), (2.2, 2.2, 0.2), None, r=0.09)
    carve(frame, [turn([(-1, 0), (-1, 0.99), (1, 0.99), (1, 0)], None, (0, 0, 0), 'z', 96)])
    lamp(frame, edge, share=relief(0.35, 0.9))
    # Behind the blades the light goes from almost white to the colors of the ring.
    cut_seam(lamp(flat_ring(0.02, 1, -0.16, rows=6), 0xFFF7DC, lambda p: STEADY + (RAINBOW - STEADY) * smoothstep(0.3, 1.0, math.hypot(p.x, p.y)) * 0.6, turned_by))
    cut_seam(lamp(turn([(0.045 * math.sin(a), 0.935 + 0.07 * math.cos(a)) for a in (k * math.pi / 5 for k in range(11))], None, (0, 0, 0.0), 'z', 96), WHITE, RAINBOW, turned_by, relief(0.8, 0.3)))
    lamp(flat_ring(0.92, 0.95, 0.055), WHITE)
    for x in BOTH:
        for y in BOTH:
            lamp(can((x * 0.93, y * 0.93, 0.01), 0.09, 0.05, None, 'z', 0.02, 28), 0xB9C8D2, share=relief(0.45, 0.8))
            lamp(block((x * 0.93, y * 0.93, 0.04), (0.12, 0.028, 0.02), None, r=0.005, rot=(0, 0, 0.6), steps=1), dark)


def sun_rotor():
    for i in range(9):
        o = blade(1, None, 0.5, 0.62, 0.1)
        o.data.transform(Matrix.Translation((0, 0, -0.07)) @ Matrix.Rotation(i * 2 * math.pi / 9, 4, 'Z'))
        cut_seam(lamp(o, WHITE, lambda p: STEADY + (RAINBOW - STEADY) * 0.72, turned_by, lambda p, n: 0.42 + 0.62 * max(0, n.y * 0.25 + n.x * -0.25 + n.z * 0.6)))
    lamp(can((0, 0, -0.03), 0.27, 0.14, None, 'z', 0.05, 48), 0x2B3B4D, share=relief(0.35, 0.9))
    cut_seam(lamp(flat_ring(0.215, 0.25, 0.043, 48), WHITE, RAINBOW, turned_by))
    lamp(star((0, 0, 0.045), 0.165, GOLD, 0.03), 0xFFDB47, share=relief(0.75, 0.35))


def sun_glow():
    """Soft rays of color that open behind the fan. The game adds them to the sky."""
    ray = lambda p: 0.55 + 0.45 * math.sin(math.atan2(p.y, p.x) * 9)
    cut_seam(lamp(flat_ring(0.7, 4.2, 0, 144, 10), WHITE, lambda p: RAINBOW - 0.09, turned_by, lambda p, n: 0.3 * math.exp(-max(0, math.hypot(p.x, p.y) - 1) * 0.95) * ray(p) * smoothstep(4.2, 2.6, math.hypot(p.x, p.y))))


def wall_light():
    """The line of light around the foot of the walls, with a soft edge. Two rainbows fit in a turn."""
    rows, parts, bm = ((-0.035, 0), (-0.013, 0.05), (-0.0045, 0.16), (-0.0024, 1), (0.0024, 1), (0.0045, 0.16), (0.013, 0.05), (0.035, 0)), 96, bmesh.new()
    loops = [[bm.verts.new((math.cos(a), h, math.sin(a))) for h, _ in rows] for a in (2 * math.pi * i / parts for i in range(parts))]
    for i in range(parts):
        for k in range(len(rows) - 1):
            bm.faces.new((loops[i][k], loops[i][k + 1], loops[(i + 1) % parts][k + 1], loops[(i + 1) % parts][k]))
    light = lambda p, n: next(share for h, share in rows if abs(h - p.y) < 1e-4)
    o = cut_seam(lamp(from_bmesh(bm, None, 'line'), WHITE, RAINBOW, lambda p: math.atan2(p.z, p.x) / 2 / math.pi, light))
    for corner in o.data.uv_layers['along'].data:
        corner.uv[0] *= 2


THINGS = {
    'blueCan': (polymer, 4.4, 12.5, BLUE), 'redCan': (polymer, 3.5, 8.6, RED), 'wineCap': (sleeved, 3.8, 13.4, 0x8E1B3A), 'navyCap': (sleeved, 3.2, 9.6, 0x24409C),
    'powerSink': (power_sink,), 'redMemory': (memory, RED, 40), 'blueBank': (memory, BLUE, 68), 'aquaBank': (memory, AQUA, 68),
    'choke': (choke,), 'transistor': (transistor,), 'brain': (brain,), 'blueSink': (heat_sink,), 'sata': (sata,), 'header': (header,), 'ceramics': (ceramics,),
    'resistor0': (resistor, '103'), 'resistor1': (resistor, '472'), 'greenLamp': (small_lamp, 0x63FF7D), 'amberLamp': (small_lamp, 0xFFB52E), 'limeJack': (audio_jack, 0x8FDB3C), 'pinkJack': (audio_jack, PINK),
    'processor': (processor,), 'graphicsCard': (graphics_card,), 'backPanel': (back_panel,), 'battery': (battery,), 'arch': (arch,), 'rotor': (rotor,), 'gateTower': (gate_tower,), 'latch': (latch,), 'brick': (brick,),
    'sunFan': (sun_fan,), 'sunRotor': (sun_rotor,), 'sunGlow': (sun_glow,), 'wallLight': (wall_light,),
}

if __name__ == '__main__':
    make('computer', THINGS)
