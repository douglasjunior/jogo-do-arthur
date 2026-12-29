"""The Adventurer: a boy made of blocks, in a camouflaged kart with a treasure chest. Run with Blender: blender -b -P art/adventurer.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from hero import *

GREEN, DEEP, LIGHT, NIGHT = 0x3FA63A, 0x1F6B2C, 0x86DB55, 0x1D2A24
ORANGE, YELLOW, CYAN, SKIN, HAIR, SHIRT = 0xFF6A1F, 0xFFC928, 0x4FE6E8, 0xF2B48A, 0x25203A, 0x4DB4F7


def materials():
    global skin, blush, nose, hair, lock, shirt, stripe, pants, white, black, iris, shine, mouth, enamel, tongue, green, camouflage, orange, yellow, cyan, diamond, diamond_light, jade, leather, gem, wood, plank, iron, gold, ink, lamp, rubber, tread, dark, seat, pipe, metal
    skin = finish('skin', SKIN, 0.45, subsurface=0.25)
    blush = finish('blush', 0xF39478, 0.5, subsurface=0.25)
    nose = finish('nose', 0xE89F74, 0.45, subsurface=0.25)
    hair = finish('hair', HAIR, 0.4, coat=0.3)
    lock = finish('lock', 0x3A3358, 0.4, coat=0.3)
    shirt = finish('shirt', SHIRT, 0.75, fuzz=0.25, bump=('noise', 0.02, 0.003))
    stripe = finish('stripe', 0xFFFFFF, 0.75, fuzz=0.2, bump=('noise', 0.02, 0.003))
    pants = finish('pants', 0x54418A, 0.75, fuzz=0.2, bump=('noise', 0.02, 0.003))
    white = finish('white', 0xFFFFFF, 0.14, coat=1)
    black = finish('black', 0x15121C, 0.08, coat=1)
    iris = finish('iris', 0x1FA463, 0.12, coat=1)
    shine = finish('shine', 0xFFFFFF, 0.15, coat=1, glow=0.35)
    mouth = finish('mouth', 0x8A2636, 0.5)
    enamel = finish('enamel', 0xFFFFFF, 0.2, coat=0.8, glow=0.4)
    tongue = finish('tongue', 0xF26B73, 0.4, glow=0.2)
    green = finish('green', GREEN, 0.28, coat=0.8)
    camouflage = {c: finish(f'camouflage {c}', c, 0.28, coat=0.8) for c in (DEEP, LIGHT, NIGHT)}
    orange = finish('orange', ORANGE, 0.25, coat=0.9)
    yellow = finish('yellow', YELLOW, 0.25, coat=0.9)
    cyan = finish('cyan', CYAN, 0.12, coat=1)
    diamond = finish('diamond', 0x12BFC4, 0.2, coat=0.9)
    diamond_light = finish('diamond light', 0x5BE8DA, 0.2, coat=0.9)
    jade = finish('jade', 0x22CDBB, 0.2, coat=0.9)
    leather = finish('leather', 0x5E3D1C, 0.35, coat=0.6)
    gem = finish('gem', 0xFF3F78, 0.1, coat=1)
    wood = finish('wood', 0xA9652C, 0.55, coat=0.2, bump=('noise', 0.05, 0.006))
    plank = finish('plank', 0xC47F3B, 0.55, coat=0.2, bump=('noise', 0.05, 0.006))
    iron = finish('iron', 0x4B2D16, 0.6)
    gold = finish('gold', 0xFFC21A, 0.22, coat=1)
    ink = finish('ink', 0x232638, 0.35, coat=0.6)
    lamp = finish('violet', 0x3DFF5A, 0.15, coat=1, glow=0.6)  # What shines in the game.
    rubber = finish('rubber', 0x25262F, 0.75, bump=('noise', 0.012, 0.004))
    tread = finish('tread', 0x434555, 0.7, bump=('noise', 0.012, 0.003))
    dark = finish('dark', 0x23263A, 0.5)
    seat = finish('seat', 0x2C3150, 0.65, bump=('noise', 0.015, 0.003))
    pipe = finish('pipe', 0x8E97AB, 0.35, coat=0.4)
    metal = finish('metal', 0xC3CAD6, 0.25, metal=1)


def cube(at, size, material, r=0.04, axes=None, steps=3):
    """A block with flat faces and round edges. `axes` are the directions of its width, height and depth."""
    size = (size,) * 3 if isinstance(size, (int, float)) else size
    o = modify(block((0, 0, 0), size, material, r=min(r, min(size) * 0.45), steps=steps), 'WEIGHTED_NORMAL')
    turn_ = Matrix(axes).transposed().to_4x4() if axes else Matrix()
    o.data.transform(Matrix.Translation(Vector(at)) @ turn_)
    return o


def beam(a, b, wide, material, r=0.05, up=(0, 0, 1), grow=0.0):
    """A block from one point to another."""
    a, b = Vector(a), Vector(b)
    along = (b - a).normalized()
    x = along.cross(Vector(up)).normalized()
    return cube((a + b) / 2, (wide, (b - a).length + grow, wide), material, r, (x, along, x.cross(along)))


# ---------- The kart ----------
def camouflage_on(corner, across, up, columns, rows, side, seed, patches, free=lambda u, v: True):
    """Raised squares in diagonal steps, on a flat face. `corner` is its lower left one, seen from outside."""
    corner, across, up = Vector(corner), Vector(across), Vector(up)
    luck, cells = random.Random(seed), {}
    for i in range(patches):
        color, u, v = (DEEP, LIGHT, NIGHT, DEEP, LIGHT)[i % 5], luck.randrange(columns), luck.randrange(rows)
        for k in range(luck.choice((2, 3))):
            for du, dv in ((0, 0), (1, 0), *(((0, 1),) if luck.random() < 0.5 else ())):
                cells[u + k + du, v + k + dv] = color
    rise = {DEEP: 0.022, LIGHT: 0.036, NIGHT: 0.014}
    for v in range(rows):
        u = 0
        while u < columns:
            color, start = cells.get((u, v)), u
            u += 1
            if color is None or not free(start, v):
                continue
            while u < columns and cells.get((u, v)) == color and free(u, v):  # Neighbors of the same color are one block.
                u += 1
            long = (u - start) * side
            cube(corner + across * (start * side + long / 2) + up * (v + 0.5) * side, (long - 0.006, side - 0.006, rise[color] * 2), camouflage[color], 0.018, (across, up, across.cross(up)), 2)


SWORD = """
.............EEE
............EdlE
...........EdldE
..........EdldE.
.........EdldE..
........EdldE...
..GG...EdldE....
..GGG.EdldE.....
...GGGEldE......
...GGGEEE.......
....GGGG........
...HHGGGG.......
..HHH.GGGG......
GGHH....GG......
GPG.............
GGG.............
"""  # Seen from the seat, with the tip to the front.


def sword(at, size):
    """The diamond sword of the hood, in small cubes like the toy: a checkered blade, a guard in steps and a brown handle."""
    looks = {'E': (diamond, 0.085), 'd': (diamond, 0.1), 'l': (diamond_light, 0.1), 'G': (jade, 0.095), 'P': (jade, 0.12), 'H': (leather, 0.09)}
    for j, row in enumerate(SWORD.split()):
        for i, mark in enumerate(row):
            if mark in looks:
                material, high = looks[mark]
                cube(Vector(at) + Vector(((7.5 - i) * size, high / 2 - 0.02, (7.5 - j) * size)), (size - 0.002, high, size - 0.002), material, 0.007, steps=2)


def kart():
    cube((0, 0.68, -0.02), (2.06, 0.56, 3.6), green, 0.07)
    cube((0, 1.0, 1.2), (1.72, 0.5, 1.26), green, 0.07)
    cube((0, 1.32, -1.12), (1.86, 1.24, 0.42), green, 0.07)
    for s in (-1, 1):
        cube((s * 0.89, 1.02, -0.2), (0.3, 0.64, 1.7), green, 0.06)
        cube((s * 0.89, 1.37, -0.17), (0.42, 0.13, 1.82), orange, 0.045)
        # The corner is the lower left one, so it changes ends with the side.
        camouflage_on((s * 1.03, 0.62, 0.7 if s > 0 else -1.1), (0, 0, -s), (0, 1, 0), 9, 3, 0.2, 5 + s, 7)
        camouflage_on((s * 0.86, 1.02, 1.78 if s > 0 else 0.62), (0, 0, -s), (0, 1, 0), 6, 1, 0.19, 9 + s, 3)
        camouflage_on((s * 0.93, 1.38, -0.94 if s > 0 else -1.3), (0, 0, -s), (0, 1, 0), 2, 3, 0.18, 3 + s, 2)
    camouflage_on((-0.8, 1.25, 1.79), (1, 0, 0), (0, 0, -1), 8, 6, 0.2, 4, 13, lambda u, v: u in (0, 7))
    camouflage_on((-0.8, 0.8, 1.83), (1, 0, 0), (0, 1, 0), 8, 2, 0.2, 8, 5)
    camouflage_on((0.9, 1.32, -1.33), (-1, 0, 0), (0, 1, 0), 9, 3, 0.2, 12, 7)
    camouflage_on((-0.9, 1.94, -0.93), (1, 0, 0), (0, 0, -1), 9, 2, 0.2, 21, 5)
    camouflage_on((1.0, 0.44, -1.82), (-1, 0, 0), (0, 1, 0), 10, 2, 0.2, 16, 5)
    sword((0, 1.25, 1.315), 0.058)
    lanterns()
    chest()
    # The bumper is a row of cubes.
    cube((0, 0.56, 1.98), (2.44, 0.34, 0.34), orange, 0.06)
    for x, size, material in ((-1.1, 0.5, yellow), (-0.55, 0.36, cyan), (0, 0.42, yellow), (0.55, 0.36, cyan), (1.1, 0.5, yellow)):
        cube((x, 0.56, 2.1), (size, size, size * 0.9), material, 0.06)
    for s in (-1, 1):
        for z, material in ((-0.36, orange), (0.02, yellow), (0.4, orange)):
            cube((s * 1.08, 0.46, z), 0.3, material, 0.045)
        # Square exhausts.
        cube((s * 0.5, 0.7, -2.0), (0.38, 0.38, 0.6), pipe, 0.045)
        rim = cube((s * 0.5, 0.7, -2.28), (0.48, 0.48, 0.18), orange, 0.045)
        carve(rim, [cube((s * 0.5, 0.7, -2.34), (0.3, 0.3, 0.2), None, 0.02)])
        cube((s * 0.5, 0.7, -2.26), (0.34, 0.34, 0.18), ink, 0.01)
        # The wing.
        cube((s * 0.8, 1.56, -1.42), (0.18, 1.2, 0.3), orange, 0.045)
        cube((s * 1.24, 2.22, -1.42), (0.24, 0.3, 0.68), yellow, 0.05)
    cube((0, 2.2, -1.42), (2.4, 0.16, 0.56), orange, 0.05)
    cube((0, 1.42, -0.8), (1.14, 1.02, 0.24), seat, 0.07)
    cube((0, 0.98, -0.36), (1.2, 0.2, 0.9), seat, 0.06)
    cube((0, 1.16, 0.68), (1.46, 0.26, 0.26), dark, 0.06)


def lanterns():
    """Square lanterns: a green light in a dark cage."""
    for s in (-1, 1):
        x, y, z, half, bar = s * 0.62, 0.96, 1.95, 0.17, 0.06
        cube((x, y, z), half * 2 - 0.03, lamp, 0.03)
        for a, b in ((-1, -1), (-1, 1), (1, -1), (1, 1)):
            cube((x + a * half, y + b * half, z), (bar, bar, half * 2 + bar), ink, 0.018)
            cube((x + a * half, y, z + b * half), (bar, half * 2 + bar, bar), ink, 0.018)
            cube((x, y + a * half, z + b * half), (half * 2 + bar, bar, bar), ink, 0.018)


def chest():
    """The treasure chest at the back is what the others see during a race. It is a little open, full of gold."""
    z, wide, deep, low, high = -1.66, 1.28, 0.62, 0.95, 1.46
    for k in range(3):  # Boards.
        tall = (high - low) / 3
        cube((0, low + tall * (k + 0.5), z), (wide, tall - 0.004, deep), (wood, plank, wood)[k], 0.022)
    cube((0, high - 0.03, z), (wide + 0.05, 0.09, deep + 0.05), iron, 0.02)
    hinge, open_ = Vector((0, high + 0.02, z + deep / 2)), 0.36
    back, rise = Vector((0, math.sin(open_), -math.cos(open_))), Vector((0, math.cos(open_), math.sin(open_)))
    lid = lambda x, y, d: hinge + Vector((x, 0, 0)) + rise * y + back * d
    axes = (Vector((1, 0, 0)), rise, -back)
    cube(lid(0, 0.035, deep / 2), (wide + 0.05, 0.08, deep + 0.05), iron, 0.02, axes)
    cube(lid(0, 0.14, deep / 2), (wide, 0.15, deep), plank, 0.03, axes)
    cube(lid(0, 0.255, deep / 2), (wide - 0.1, 0.1, deep - 0.12), wood, 0.03, axes)
    for s in (-1, 1):
        cube((s * 0.44, (low + high) / 2, z), (0.15, high - low + 0.02, deep + 0.08), gold, 0.025)
        cube(lid(s * 0.44, 0.12, deep / 2), (0.15, 0.25, deep + 0.08), gold, 0.025, axes)
        cube(lid(s * 0.44, 0.275, deep / 2), (0.15, 0.12, deep - 0.06), gold, 0.025, axes)
    cube(lid(0, 0.02, deep + 0.03), (0.26, 0.3, 0.1), gold, 0.03, axes)
    cube(lid(0, 0.0, deep + 0.085), (0.07, 0.13, 0.03), ink, 0.01, axes)
    # The treasure.
    luck = random.Random(4)
    for k, x in enumerate((-0.52, -0.33, -0.2, -0.05, 0.1, 0.24, 0.36, 0.53)):
        size = 0.17 + 0.03 * luck.random()
        lean = Matrix.Rotation(luck.uniform(-0.5, 0.5), 3, 'Y') @ Matrix.Rotation(luck.uniform(-0.25, 0.25), 3, 'X')
        cube((x, high + 0.045 + 0.03 * (k % 2), z - 0.17 + 0.05 * (k % 3)), size, (gold, gold, gem, gold, gold, cyan, gold, gold)[k], 0.028, tuple(lean.transposed()))


def wheels():
    """Two crossed blocks keep the wheel round enough to roll."""
    for x, z, r in ((1.25, 1.15, 0.5), (1.3, -1.15, 0.6)):
        for s in (-1, 1):
            at, w = Vector((s * x, r, z)), 0.48
            spin = lambda a: (Vector((1, 0, 0)), Vector((0, math.cos(a), math.sin(a))), Vector((0, -math.sin(a), math.cos(a))))
            for a in (0, math.pi / 4):
                cube(at, (w, r * 1.42, r * 1.42), rubber, 0.05, spin(a))
            for k in range(8):
                axes = spin(math.pi * (k + 0.5) / 4)
                cube(at + axes[1] * r * 0.9, (w + 0.05, r * 0.22, r * 0.34), tread, 0.035, axes)
            out = lambda d: at + Vector((s * d, 0, 0))
            for far, size, material in ((0.24, 0.98, yellow), (0.275, 0.64, orange), (0.31, 0.28, yellow)):
                cube(out(far), (0.08, r * size, r * size), material, 0.028)
        tube([(-x + 0.1, r, z), (x - 0.1, r, z)], 0.07, dark)


# ---------- The boy ----------
FACE = 0.63  # How far the face is from the middle of the head.


def head():
    face = cube(h(0, 0, 0), (1.42, 1.28, FACE * 2), skin, 0.1, steps=5)
    # An open smile, in steps.
    carve(face, [cube(h(x, y, FACE), (wide, tall, 0.26), None, 0.012) for x, y, wide, tall in ((0, -0.33, 0.42, 0.18), (-0.24, -0.285, 0.1, 0.09), (0.24, -0.285, 0.1, 0.09), (0, -0.42, 0.28, 0.1))])
    face = fuse([face], skin, 0.011, 2, 'face')
    face['fine'] = 1.5
    cube(h(0, -0.34, FACE - 0.13), (0.8, 0.34, 0.06), mouth, 0.01)
    cube(h(0, -0.27, FACE - 0.075), (0.46, 0.09, 0.09), enamel, 0.02)
    cube(h(0, -0.445, FACE - 0.08), (0.2, 0.09, 0.12), tongue, 0.03)
    cube(h(0, -0.13, FACE + 0.02), (0.16, 0.12, 0.13), nose, 0.03)
    for s in (-1, 1):
        cube(h(s * 0.3, 0.06, FACE), (0.34, 0.36, 0.05), white, 0.03)
        cube(h(s * 0.28, 0.045, FACE + 0.015), (0.24, 0.31, 0.05), iris, 0.03)
        cube(h(s * 0.28, 0.045, FACE + 0.028), (0.15, 0.22, 0.05), black, 0.024)
        cube(h(s * 0.28 + 0.055, 0.125, FACE + 0.043), (0.09, 0.1, 0.04), shine, 0.016)
        cube(h(s * 0.28 - 0.055, -0.04, FACE + 0.038), (0.045, 0.045, 0.04), shine, 0.008)
        cube(h(s * 0.3, 0.252, FACE + 0.012), (0.37, 0.045, 0.06), hair, 0.014)
        # The brows step up toward the sides.
        cube(h(s * 0.3, 0.37, FACE + 0.015), (0.24, 0.07, 0.07), hair, 0.018)
        cube(h(s * 0.44, 0.335, FACE + 0.013), (0.1, 0.07, 0.07), hair, 0.018)
        cube(h(s * 0.48, -0.17, FACE), (0.2, 0.11, 0.03), blush, 0.014)
        cube(h(s * 0.74, -0.03, -0.02), (0.14, 0.3, 0.28), skin, 0.04)
        cube(h(s * 0.81, -0.03, -0.01), (0.03, 0.14, 0.14), nose, 0.012)
    haircut()


def haircut():
    """Every lock is a block. They end at different heights, so the hair looks messy from behind."""
    cube(h(0, 0.55, -0.06), (1.54, 0.4, 1.34), hair, 0.05)
    cube(h(0, 0.16, -0.58), (1.5, 0.9, 0.26), hair, 0.05)
    for s in (-1, 1):
        cube(h(s * 0.72, 0.3, -0.24), (0.15, 0.36, 0.72), hair, 0.04)
        cube(h(s * 0.745, 0.1, -0.44), (0.15, 0.5, 0.3), lock, 0.04)
        cube(h(s * 0.72, 0.24, 0.24), (0.13, 0.3, 0.2), hair, 0.035)  # Sideburns.
    # Three rows of locks at the back, one over the other like the tiles of a roof.
    for y, tall, out, places in ((-0.2, 0.42, 0.05, ((-0.57, 0.3, 0.0), (-0.24, 0.34, 0.1), (0.1, 0.32, -0.02), (0.38, 0.22, 0.08), (0.61, 0.22, 0.0))),
                                 (0.12, 0.44, 0.11, ((-0.62, 0.24, 0.05), (-0.38, 0.24, -0.03), (-0.07, 0.36, 0.06), (0.27, 0.3, -0.02), (0.57, 0.3, 0.04))),
                                 (0.46, 0.46, 0.16, ((-0.55, 0.38, 0.0), (-0.18, 0.34, 0.06), (0.17, 0.34, -0.03), (0.54, 0.38, 0.05)))):
        for k, (x, wide, longer) in enumerate(places):
            cube(h(x, y - longer / 2, -0.66 - out / 2), (wide - 0.008, tall + longer, 0.12 + out), lock if (k + round(y * 10)) % 3 == 0 else hair, 0.04)
    # The top, higher toward the fringe.
    for x, z, wide, deep, high, material in ((-0.5, -0.45, 0.46, 0.5, 0.09, lock), (0.0, -0.5, 0.5, 0.42, 0.13, hair), (0.48, -0.42, 0.46, 0.5, 0.08, hair), (-0.45, 0.0, 0.5, 0.5, 0.15, hair), (0.05, -0.05, 0.5, 0.5, 0.18, lock), (0.5, 0.05, 0.42, 0.46, 0.13, hair)):
        cube(h(x, 0.72 + high / 2, z), (wide, high + 0.1, deep), material, 0.04)
    # The fringe goes to one side and rises, in steps.
    for x, y, wide, tall, out, material in ((-0.6, 0.6, 0.32, 0.36, 0.74, hair), (-0.31, 0.66, 0.32, 0.4, 0.8, hair), (0.0, 0.73, 0.34, 0.46, 0.85, lock), (0.32, 0.79, 0.34, 0.5, 0.88, hair), (0.6, 0.71, 0.28, 0.44, 0.8, hair)):
        cube(h(x, y, out - 0.22), (wide - 0.01, tall, 0.44), material, 0.05)


def fist(s, material):
    """A hand of blocks, closed around the steering wheel."""
    a = 0.22 if s > 0 else math.pi - 0.22
    grip, across, along, out = spot(a), TILT @ Vector((math.cos(a), math.sin(a), 0)), TILT @ Vector((-math.sin(a), math.cos(a), 0)), TILT @ Vector((0, 0, 1))
    at = lambda x, y, z: grip + across * x + along * y + out * z
    axes = (across, along, across.cross(along))
    cube(at(0.03, 0, -0.1), (0.3, 0.32, 0.14), material, 0.045, axes)
    for k in (-1, 0, 1):
        cube(at(0.03, k * 0.107, 0.04), (0.27, 0.1, 0.24), material, 0.032, axes)
    cube(at(-0.12, (0.17 if s > 0 else -0.17) * (1 if s > 0 else -1), -0.02), (0.13, 0.1, 0.2), material, 0.032, axes)


def body():
    cube((0, 1.42, -0.35), (1.08, 0.98, 0.72), shirt, 0.08)
    cube((0, 1.47, -0.35), (1.11, 0.28, 0.75), stripe, 0.05)
    slant = math.sqrt(0.5)
    cube((0, 1.47, 0.03), (0.27, 0.27, 0.09), orange, 0.03, ((slant, slant, 0), (-slant, slant, 0), (0, 0, 1)))
    cube((0, 1.47, 0.07), (0.13, 0.13, 0.07), yellow, 0.02, ((slant, slant, 0), (-slant, slant, 0), (0, 0, 1)))
    cube((0, 1.9, -0.33), (0.62, 0.1, 0.56), stripe, 0.035)
    cube((0, 1.94, -0.32), (0.46, 0.2, 0.42), skin, 0.04)
    for s in (-1, 1):
        beam((s * 0.29, 1.1, -0.15), (s * 0.31, 1.1, 0.5), 0.34, pants, 0.05, (0, 1, 0))
        shoulder, elbow, wrist = (s * 0.63, 1.76, -0.34), (s * 0.7, 1.38, 0.0), (s * 0.5, 1.45, 0.44)
        belongs(beam(shoulder, elbow, 0.33, shirt, 0.06), side(s))
        belongs(beam(Vector(elbow) + Vector((s * 0.01, 0.02, -0.06)), wrist, 0.225, skin, 0.045, (0, 1, 0)), side(s))
        before = set(bpy.data.objects)
        fist(s, skin)
        for o in set(bpy.data.objects) - before:
            belongs(o, side(s))
    steering_wheel(dark, metal, orange)


def raised_arm():
    # It hangs from the shoulder. The game brings it to the kart and swings it.
    at = lambda x, y, z: (AWAY + x, y, z)
    cube(at(0, -0.16, 0), (0.34, 0.5, 0.34), shirt, 0.06)
    cube(at(0, -0.56, 0.02), (0.235, 0.42, 0.235), skin, 0.045)
    cube(at(0, -0.86, 0.03), (0.34, 0.26, 0.2), skin, 0.045)
    for x, long in ((-0.113, 0.17), (0, 0.22), (0.113, 0.17)):  # An open hand that waves.
        cube(at(x, -0.95 - long / 2, 0.03), (0.1, long + 0.08, 0.17), skin, 0.03)
    cube(at(-0.22, -0.88, 0.05), (0.13, 0.2, 0.15), skin, 0.032)


def socket():
    flag_socket(dark)


if __name__ == '__main__':
    run('adventurer', materials, [(kart, 'kart'), (wheels, 'wheels'), (head, 'head'), (body, 'body'), (raised_arm, 'raised'), (socket, 'kart')])
