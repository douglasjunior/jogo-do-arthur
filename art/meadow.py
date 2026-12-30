"""The meadow of blocks. Everything here is made of cubes with soft edges, each with its own shade. A thing stands on the ground at the
origin and faces +z.
blender -b -P art/meadow.py -- folder              (all of them, for lighten_scenery.py)
blender -b -P art/meadow.py -- folder house0 …     (pictures of some of them)"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from scenery import *

EDGE = 0.1  # How round a block is, in relation to its shortest side.
LIT = 0xFFD27A


def template(steps):
    """A cube with round edges: for each point, its corner and the way it leaves the center of that corner."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.2, segments=steps, profile=0.5, affect='EDGES')
    points = [(Vector([math.copysign(1, c) for c in v.co]), Vector([(c - math.copysign(0.8, c)) / 0.2 for c in v.co])) for v in bm.verts]
    faces = [[v.index for v in f.verts] for f in bm.faces]
    bm.free()
    return points, faces


ROUND = {steps: template(steps) for steps in (2, 3)}


def cubes(boxes, material, name='cubes', steps=2, edge=EDGE):
    """Many blocks in one shape. Each one is (center, size, color, shade) and may have a turn, given as a matrix."""
    points, faces = ROUND[steps]
    spots, sides, colors = [], [], []
    for at, size, color, shade, *turn_ in boxes:
        half = Vector((size,) * 3 if isinstance(size, (int, float)) else size) / 2
        r, first, at = min(half) * 2 * edge, len(spots), Vector(at)
        tone = [min(1, c * shade) for c in linear(color)]
        for corner, out in points:
            p = Vector([k * (h - r) + o * r for k, h, o in zip(corner, half, out)])
            spots.append(at + (turn_[0] @ p if turn_ else p))
            colors += (*tone, 1)
        sides += [[first + i for i in f] for f in faces]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(spots, [], sides)
    o = modify(thing(mesh, material, name), 'WEIGHTED_NORMAL')
    o.data.color_attributes.new('paint', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', colors)
    return o


def painted(name, rough, **more):
    return finish(name, 0xFFFFFF, rough, painted=True, **more)


wood = lambda: painted('wood', 0.62, coat=0.1, bump=('noise', 0.16, 0.025))
stone = lambda: painted('stone', 0.8, bump=('noise', 0.22, 0.04))
leaf = lambda: painted('leaf', 0.75, fuzz=0.15, bump=('noise', 0.14, 0.03))
clay = lambda: painted('clay', 0.5, coat=0.2, bump=('noise', 0.2, 0.025))
hide = lambda: painted('hide', 0.55, coat=0.08)
wool = lambda: painted('wool', 0.95, fuzz=0.5, bump=('noise', 0.16, 0.012))
glossy = lambda: painted('glossy', 0.12, coat=1)


# ---------- Trees ----------
LEAVES = {  # The main color, the one that the light touches and the one in the shade.
    'green': (0x56B23C, 0x8CD84E, 0x2F8038), 'deep': (0x3C9A3E, 0x6CC44A, 0x22693A),
    'pink': (0xF58DBB, 0xFFBFD8, 0xD4629C), 'orange': (0xF59A2E, 0xFFC94A, 0xD96A22),
}


def crown(balls, block_, colors, seed):
    """The blocks of a crown: the ones on the outside of a few round shapes. Some stand out a little more than others."""
    luck, main, light, shade = random.Random(seed), *colors
    inside = lambda x, y, z: any(((x - a) / u) ** 2 + ((y - b) / v) ** 2 + ((z - c) / w) ** 2 < 1 for a, b, c, u, v, w in balls)
    reach = range(-8, 9)
    full = {(i, j, k) for i in reach for j in range(0, 16) for k in reach if inside(i * block_, j * block_, k * block_)}
    low, high = min(j for _, j, _ in full), max(j for _, j, _ in full)
    around = ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))
    boxes = []
    for i, j, k in sorted(full):
        open_ = [w for w in around if (i + w[0], j + w[1], k + w[2]) not in full]
        if not open_:
            continue
        out = Vector([sum(w[a] for w in open_) for a in range(3)])
        push = luck.choice((0, 0, 0.08, 0.16)) * block_
        t = (j - low) / max(1, high - low) + luck.uniform(-0.22, 0.22) + (0.12 if (0, 1, 0) in open_ else -0.12)
        color = light if t > 0.72 else shade if t < 0.2 else main
        boxes.append((Vector((i, j, k)) * block_ + (out.normalized() * push if out.length else out), block_ * luck.uniform(0.98, 1.1), color, luck.uniform(0.88, 1.1)))
    return boxes


# The round shapes of each crown: center and half sizes.
CROWNS = (
    (6.0, ((0, 7.6, 0, 3.7, 2.7, 3.7), (0.8, 9.4, -0.4, 2.4, 2.0, 2.4))),
    (5.2, ((0, 6.0, 0, 3.6, 1.5, 3.6), (0, 8.1, 0, 2.8, 1.5, 2.8), (0, 10.1, 0, 1.9, 1.5, 1.9), (0, 11.8, 0, 0.9, 1.1, 0.9))),
    (6.4, ((-1.5, 7.4, 0.4, 3.1, 2.1, 3.0), (2.2, 8.7, -0.5, 2.9, 2.0, 2.7))),
)


def tree(shape_, colors, seed):
    luck, (high, balls) = random.Random(seed), CROWNS[shape_]
    bark, side = (0x8A5A36, 0x9C6A40, 0x7A4D30), 0.78
    trunk = []
    for j in range(round(high / side) + 1):
        for x in BOTH:
            for z in BOTH:
                trunk.append(((x * side * 0.48, (j + 0.5) * side - 0.4, z * side * 0.48), side * luck.uniform(0.98, 1.08), luck.choice(bark), luck.uniform(0.88, 1.1)))
    for x, z, tall in ((1.05, 0.35, 0.75), (-1.05, -0.3, 0.9), (0.3, -1.05, 0.65), (-0.35, 1.05, 0.8)):  # Roots.
        trunk.append(((x, tall / 2 - 0.2, z), (0.72, tall + 0.4, 0.72), luck.choice(bark), 0.95))
    if shape_ != 1:  # Two arms hold the crown.
        for s, y in ((1, high - 0.3), (-1, high - 0.8)):
            for n in range(3):
                trunk.append(((s * (0.95 + n * 0.6), y + n * 0.42, 0), 0.68, luck.choice(bark), 1))
    cubes(trunk, wood(), 'trunk')
    cubes(crown(balls, 0.86, LEAVES[colors], seed), leaf(), 'crown')


# ---------- House ----------
def row(boxes, a, b, high, thick, side, colors, luck, gap=lambda x: False):
    """Blocks in a line from a to b, with joints in different places."""
    a, b = Vector(a), Vector(b)
    way, at = (b - a).normalized(), 0
    long = (b - a).length
    while at < long - 1e-3:
        size = min(long - at, side * luck.uniform(0.75, 1.35))
        if long - at - size < side * 0.45:
            size = long - at
        middle = a + way * (at + size / 2)
        if not gap(middle):
            along = abs(way.x) > 0.5
            boxes.append((middle, (size, high, thick) if along else (thick, high, size), luck.choice(colors), luck.uniform(0.9, 1.08)))
        at += size


def window(at, yaw):
    """A lit window with a frame, a cross and a box of flowers."""
    place = Matrix.Translation(at) @ Matrix.Rotation(yaw, 4, 'Y')
    light = shining_box((0, 0, 0.06), (1.7, 1.7, 0.16), LIT)
    frame = [((x * 0.95, 0, 0.14), (0.3, 2.2, 0.36), 0x7A4A2A, 1) for x in BOTH] + [((0, y * 0.98, 0.14), (2.3, 0.3, 0.4), 0x7A4A2A, 1.05) for y in BOTH]
    frame += [((0, 0, 0.14), (0.15, 1.8, 0.2), 0x7A4A2A, 1), ((0, 0, 0.14), (1.8, 0.15, 0.2), 0x7A4A2A, 1)]
    frame.append(((0, -1.35, 0.42), (2.3, 0.5, 0.62), 0x9C6238, 1))
    made = [light, cubes(frame, wood(), 'frame', 3, 0.16)]
    luck = random.Random(round(at[0] * 7 + at[2] * 3))
    made.append(cubes([((x, -1.02, 0.42 + luck.uniform(-0.08, 0.08)), 0.4, 0x4FA63C, luck.uniform(0.85, 1.1)) for x in (-0.85, -0.42, 0, 0.42, 0.85)], leaf(), 'box'))
    made.append(cubes([((x, -0.78 + luck.uniform(0, 0.08), 0.5), 0.27, luck.choice((0xFF5C6C, 0xFFD53E, 0xFFFFFF)), 1) for x in (-0.8, -0.28, 0.28, 0.8)], hide(), 'petals'))
    for o in made:
        o.data.transform(place)


def house(roof, seed):
    luck = random.Random(seed)
    half, floor, top = 4.2, 1.5, 6.3
    greys, planks, logs = (0xA7ABB6, 0x959AA8, 0xB9BCC4), (0xE0AE70, 0xD39D5E, 0xEABB80), (0x8A5733, 0x7C4C2C)
    base = []
    for j, (out, high) in enumerate(((0.5, 0.95), (0.32, 0.95))):
        y = j * 0.95 - 0.1
        for s in BOTH:
            row(base, (-half - out, y, s * (half + out - 0.5)), (half + out, y, s * (half + out - 0.5)), high, 1, 1.5, greys, luck)
            row(base, (s * (half + out - 0.5), y, -half - out + 1), (s * (half + out - 0.5), y, half + out - 1), high, 1, 1.5, greys, luck)
    for n, (y, z) in enumerate(((0.1, 5.3), (0.55, 4.85))):  # Steps to the door.
        base.append(((0, y - 0.1, z), (2.9 - n * 0.4, 0.55, 0.9), greys[n], 1.05))
    cubes(base, stone(), 'base')
    walls, rows = [], 6
    high = (top - floor) / rows
    for j in range(rows):
        y = floor + (j + 0.5) * high
        door = lambda p: False
        for s in BOTH:
            row(walls, (-half + 0.3, y, s * (half - 0.25)), (half - 0.3, y, s * (half - 0.25)), high * 1.02, 0.5, 2.6, planks, luck)
            row(walls, (s * (half - 0.25), y, -half + 0.3), (s * (half - 0.25), y, half - 0.3), high * 1.02, 0.5, 2.6, planks, luck)
    for x in BOTH:
        for z in BOTH:
            for j in range(4):
                walls.append(((x * half, floor + (j + 0.5) * 1.22 - 0.05, z * half), (0.85, 1.24, 0.85), logs[j % 2], luck.uniform(0.95, 1.08)))
    # The roof goes up in steps from both sides, and the wall under it follows.
    tiers, deep = 6, half + 1.1
    side, rise = (half + 1.15) / tiers, 0.82
    for n in range(tiers):
        inner = half + 0.55 - n * side
        if n and inner > 0.3:
            for s in BOTH:
                row(walls, (-inner, top + (n - 0.5) * rise, s * (half - 0.25)), (inner, top + (n - 0.5) * rise, s * (half - 0.25)), rise * 1.02, 0.5, 2.6, planks, luck)
    cubes(walls, wood(), 'walls', edge=0.08)
    tiles = []
    for n in range(tiers):
        x, y = half + 1.15 - (n + 0.5) * side, top + (n + 0.12) * rise
        for s in BOTH:
            row(tiles, (s * x, y, -deep), (s * x, y, deep), rise * 1.1, side * 1.16, 1.15, (roof,), luck)
    row(tiles, (0, top + tiers * rise - 0.05, -deep - 0.12), (0, top + tiers * rise - 0.05, deep + 0.12), 0.7, 1.0, 1.4, (roof,), luck)
    for n in range(tiers):  # Boards under the tiles, so that no light goes through their joints.
        for s in BOTH:
            tiles.append(((s * (half + 0.95 - (n + 0.8) * side), top + (n + 0.02) * rise, 0), (side * 1.3, rise * 0.8, 2 * deep - 0.9), roof, 0.7))
    cubes([(a, s_, c, k * luck.uniform(0.86, 1.14)) for a, s_, c, k in tiles], clay(), 'roof', edge=0.12)
    chimney = []
    for j in range(5):
        for x in BOTH:
            for z in BOTH:
                chimney.append(((2.5 + x * 0.42, 7.1 + j * 0.8, -1.9 + z * 0.42), (0.86, 0.82, 0.86), luck.choice(greys), luck.uniform(0.9, 1.06)))
    for x in BOTH:
        chimney += [((2.5 + x * 0.72, 10.86, -1.9), (0.5, 0.5, 1.95), 0x7E8494, 1), ((2.5, 10.86, -1.9 + x * 0.72), (1.0, 0.5, 0.5), 0x7E8494, 1)]
    cubes(chimney, stone(), 'chimney')
    ball((2.5, 10.75, -1.9), (0.5, 0.05, 0.5), finish('soot', 0x2A2430, 0.9), detail=12)
    # Door of wide boards, with a frame, a small lit window and a knob.
    door = [((x * 0.62, floor + 1.7, half + 0.06), (0.6, 3.3, 0.3), (0x9A5E33, 0x8A5230, 0xA5683A)[x + 1], 1) for x in (-1, 0, 1)]
    door += [((s * 1.12, floor + 1.75, half + 0.12), (0.4, 3.7, 0.55), 0x6B4026, 1) for s in BOTH] + [((0, floor + 3.6, half + 0.14), (2.9, 0.42, 0.6), 0x6B4026, 1.08)]
    cubes(door, wood(), 'door', 3)
    shining_box((0, floor + 2.55, half + 0.2), (0.75, 0.75, 0.14), LIT)
    cubes([((0.62, floor + 1.5, half + 0.3), 0.26, 0xFFC93F, 1)], glossy(), 'knob', 3, 0.25)
    for x in BOTH:
        window((x * 2.75, 4.05, half), 0)
        window((x * half, 4.05, 0), x * math.pi / 2)
        window((x * 2.2, 4.05, -half), math.pi)


# ---------- Animals ----------
def face(x, y, z, size):
    """Two living eyes, with the light on the same side."""
    boxes = []
    for s in BOTH:
        boxes += [((s * x, y, z), (size, size * 1.15, 0.1), 0x201A2C, 1), ((s * x + size * 0.18, y + size * 0.26, z + 0.03), (size * 0.38, size * 0.38, 0.06), 0xFFFFFF, 1)]
    cubes(boxes, glossy(), 'eyes', 3, 0.22)


def paws(x, z, high, wide, color, hoof):
    boxes = []
    for a in BOTH:
        for b in BOTH:
            boxes += [((a * x, high / 2 + 0.16, b * z), (wide, high, wide), color, 1), ((a * x, 0.13, b * z), (wide * 1.12, 0.28, wide * 1.12), hoof, 1)]
    cubes(boxes, hide(), 'legs', 3, 0.18)


def sheep_body():
    luck, boxes, side = random.Random(3), [], 0.46
    for i in range(5):
        for j in range(4):
            for k in range(6):
                if 0 < i < 4 and 0 < j < 3 and 0 < k < 5 or (j in (0, 3)) and (i in (0, 4) or k in (0, 5)) or (i in (0, 4) and k in (0, 5)):
                    continue
                out = Vector((i - 2, j - 1.5, k - 2.5)).normalized() * luck.choice((0, 0.03, 0.06))
                boxes.append((Vector(((i - 2) * side, 1.02 + j * side, (k - 2.5) * side)) + out, side * luck.uniform(1.0, 1.14), 0xFFF9F0, luck.uniform(0.9, 1.06)))
    boxes += [((0, 1.95, -1.5), 0.42, 0xFFF9F0, 1), ((0, 1.7, 0), (2.0, 1.55, 2.45), 0xFFF9F0, 0.95)]  # The tail, and what shows between the blocks.
    cubes(boxes, wool(), 'wool', 3, 0.2)
    paws(0.58, 0.8, 0.85, 0.42, 0xC79A78, 0x5A4038)


def sheep_head():
    """Around its neck, so that the game can lower it to the grass."""
    cubes([((0, 0.18, 0.62), (0.98, 0.98, 0.9), 0xE9C4A2, 1), ((0, -0.04, 1.1), (0.72, 0.5, 0.32), 0xF6DCC2, 1)] + [((s * 0.7, 0.3, 0.42), (0.52, 0.28, 0.3), 0xE0B592, 1) for s in BOTH], hide(), 'head', 3, 0.16)
    cubes([((s * 0.17, 0.04, 1.26), (0.13, 0.12, 0.06), 0x8E5A50, 1) for s in BOTH] + [((s * 0.44, -0.02, 1.07), (0.16, 0.14, 0.06), 0xF79C9C, 1) for s in BOTH], hide(), 'nose', 3, 0.2)
    luck = random.Random(8)
    cubes([(((i - 1) * 0.37, 0.76 + luck.uniform(0, 0.07), 0.3 + k * 0.36), 0.42, 0xFFF9F0, luck.uniform(0.92, 1.05)) for i in range(3) for k in range(3)] + [((0, 0.1, 0.02), (0.9, 0.95, 0.5), 0xFFF9F0, 0.95)], wool(), 'fringe', 3, 0.2)
    face(0.29, 0.34, 1.09, 0.22)


def pig():
    paws(0.48, 0.72, 0.5, 0.44, 0xF08FA6, 0x9A5464)
    pink, light = 0xFBA9BC, 0xFFC4D0
    cubes([((0, 1.32, -0.05), (1.6, 1.35, 2.35), pink, 1), ((0, 1.72, 1.35), (1.36, 1.22, 1.0), pink, 1.04), ((0, 1.52, 1.95), (0.78, 0.52, 0.34), light, 1)]
          + [((s * 0.5, 2.42, 1.28), (0.42, 0.4, 0.24), 0xF08FA6, 1, Matrix.Rotation(-s * 0.25, 3, 'Z')) for s in BOTH]
          + [((0, 1.72, -1.3), (0.2, 0.2, 0.26), 0xF08FA6, 1), ((0.14, 1.88, -1.4), 0.2, 0xF08FA6, 1), ((0, 2.02, -1.42), 0.18, 0xF08FA6, 1)], hide(), 'pig', 3, 0.14)
    cubes([((s * 0.17, 1.53, 2.12), (0.14, 0.2, 0.06), 0xB9586E, 1) for s in BOTH] + [((s * 0.56, 1.45, 1.85), (0.2, 0.16, 0.06), 0xFF7F9A, 1) for s in BOTH], hide(), 'snout', 3, 0.2)
    face(0.42, 1.94, 1.86, 0.24)


def chick():
    yellow, orange = 0xFFD83A, 0xFF9429
    cubes([((s * 0.27, 0.27, 0.02), (0.14, 0.5, 0.14), orange, 1) for s in BOTH] + [((s * 0.27, 0.06, 0.14), (0.32, 0.13, 0.44), orange, 1) for s in BOTH] + [((0, 1.62, 0.98), (0.4, 0.2, 0.36), orange, 1.05), ((0, 1.47, 0.94), (0.32, 0.12, 0.26), 0xE9762A, 1)], hide(), 'feet', 3, 0.18)
    cubes([((0, 0.92, 0), (1.12, 0.92, 1.24), yellow, 1), ((0, 1.7, 0.4), (0.92, 0.88, 0.88), yellow, 1.05), ((0, 1.12, -0.74), (0.6, 0.4, 0.36), 0xF7C22A, 1), ((0, 0.86, 0.5), (0.72, 0.6, 0.36), 0xFFE98A, 1)]
          + [((s * 0.62, 1.0, -0.06), (0.2, 0.55, 0.8), 0xF7C22A, 1) for s in BOTH] + [((0, 2.24, 0.36), (0.2, 0.28, 0.24), 0xFFB52E, 1), ((0, 2.18, 0.14), (0.18, 0.2, 0.22), 0xFFB52E, 1)], wool(), 'chick', 3, 0.16)
    cubes([((s * 0.36, 1.5, 0.84), (0.14, 0.12, 0.06), 0xFF9C6B, 1) for s in BOTH], hide(), 'cheeks', 3, 0.2)
    face(0.27, 1.82, 0.85, 0.2)


# ---------- Land and edges ----------
def land(kind, seed):
    """A step of a hill, 8 m wide and 3 m tall. The top one has grass that hangs over the earth."""
    luck, side, boxes, green = random.Random(seed), 1.0, [], []
    earth = (0xA87048, 0x9B6540, 0xB57C52, 0x8D5A3A) if kind != 'rock' else (0xA9AEBB, 0x979CAB, 0xBABEC8, 0x888EA0)
    for j in range(3):
        for i in range(8):
            for way in range(4):
                color = luck.choice(earth)
                if kind != 'rock' and luck.random() < 0.07:
                    color = 0xB9BBC4  # A stone in the earth.
                p = Vector((i - 3.5, j + 0.5, 3.5 + luck.choice((0, 0, 0.05, 0.1))))
                boxes.append((Matrix.Rotation(way * math.pi / 2, 3, 'Y') @ p, side * 1.02, color, luck.uniform(0.88, 1.1)))
    if kind == 'top':
        shades = (0x72C243, 0x67B53C, 0x80CE4C)
        for i in range(4):
            for k in range(4):
                green.append(((i * 2 - 3, 2.6, k * 2 - 3), (2.04, 0.9 + luck.uniform(0, 0.08), 2.04), luck.choice(shades), luck.uniform(0.94, 1.06)))
        for way in range(4):
            for i in range(8):
                long = luck.choice((0.7, 0.9, 1.3, 1.7))
                green.append((Matrix.Rotation(way * math.pi / 2, 3, 'Y') @ Vector((i - 3.5, 3.06 - long / 2, 4.02)), (1.02, long, 0.36) if way % 2 == 0 else (0.36, long, 1.02), luck.choice(shades), luck.uniform(0.9, 1.05)))
    else:
        boxes.append(((0, 2.5, 0), (7, 0.9, 7), earth[0], 1))
    cubes(boxes, stone(), 'land')
    if green:
        cubes(green, leaf(), 'turf')


def fence():
    """A post and two rails that reach the next one, 4 m ahead along z."""
    luck = random.Random(4)
    cubes([((0, 0.62, 0), (0.52, 1.7, 0.52), 0xA66C3C, 1), ((0, 1.52, 0), (0.66, 0.24, 0.66), 0xC4884F, 1)]
          + [((0.02, y, 2), (0.24, 0.32, 4.1), c, luck.uniform(0.95, 1.05)) for y, c in ((1.08, 0xD09A5C), (0.45, 0xC58E52))], wood(), 'fence', 3, 0.16)


def flower(color):
    cubes([((0, 0.5, 0), (0.17, 1.1, 0.17), 0x4C9E3A, 1), ((0.24, 0.42, 0), (0.42, 0.15, 0.26), 0x5DB845, 1), ((-0.22, 0.24, 0.05), (0.4, 0.15, 0.26), 0x5DB845, 0.9)], leaf(), 'stem', 3, 0.2)
    cubes([((x * 0.32, 1.15, z * 0.32), (0.4, 0.24, 0.4), color, 1) for x, z in ((1, 0), (-1, 0), (0, 1), (0, -1))] + [((0, 1.24, 0), (0.36, 0.3, 0.36), 0xFFFFFF if color == 0xFFD53E else 0xFFDF4A, 1)], hide(), 'petals', 3, 0.22)


def cloud(seed):
    """A flat cloud of blocks. The game drifts it over the sky."""
    luck, boxes = random.Random(seed), []
    for i in range(-5, 6):
        for k in range(-3, 4):
            far = (i / 5.4) ** 2 + (k / 3.4) ** 2 + luck.uniform(-0.12, 0.12)
            if far < 1:
                tall = 1 + (far < 0.55) + (far < 0.2)
                boxes.append(((i * 1.5, tall * 0.62, k * 1.5), (1.56, tall * 1.25, 1.56), 0xFFFFFF, luck.uniform(0.95, 1)))
    cubes(boxes, painted('cotton', 0.95, fuzz=0.3), 'cloud', 3, 0.16)


def pillar(first):
    """A leg of the start gate: blocks of wood and of stone, 12 m tall."""
    luck = random.Random(first)
    for i in range(6):
        y = 1 + i * 2
        if (i + first) % 2:
            cubes([((x * 0.66, y, z * 0.66), (0.68, 2.02, 0.68), luck.choice((0xC98C50, 0xB97C44, 0xD79C60)), 1) for x in (-1, 0, 1) for z in (-1, 0, 1)]
                  + [((0, y + s * 0.72, z), (2.22, 0.3, 2.22), 0x85532F, 1) for s in BOTH for z in (0,)], wood(), 'log')
        else:
            cubes([((x * 0.5, y + h * 0.5, z * 0.5), 1.04, luck.choice((0xA7ABB6, 0x959AA8, 0xB9BCC4)), luck.uniform(0.92, 1.06)) for x in BOTH for h in BOTH for z in BOTH], stone(), 'stones')


def brick():
    block((0, 0, 0), (3.7, 1.3, 0.7), coat(0xFFFFFF, 0.4), r=0.12)


def puff():
    cubes([((0, 0, 0), 1, 0xFFFFFF, 1)], painted('cotton', 0.95), 'puff', 3, 0.2)


THINGS = {
    'tree0': (tree, 0, 'green', 1), 'tree1': (tree, 1, 'deep', 2), 'tree2': (tree, 2, 'green', 3), 'tree3': (tree, 0, 'pink', 4), 'tree4': (tree, 2, 'orange', 5), 'tree5': (tree, 0, 'deep', 6),
    'house0': (house, 0xE2553F, 1), 'house1': (house, 0x3F7FD6, 2), 'house2': (house, 0x9560D0, 3),
    'sheep': (sheep_body,), 'sheephead': (sheep_head,), 'pig': (pig,), 'chick': (chick,),
    'top': (land, 'top', 1), 'earth': (land, 'earth', 2), 'rock': (land, 'rock', 3),
    'fence': (fence,), 'flower0': (flower, 0xFF5548), 'flower1': (flower, 0xFFFFFF), 'flower2': (flower, 0xFFD53E), 'flower3': (flower, 0xA678F5), 'flower4': (flower, 0xFF8FC4),
    'cloud0': (cloud, 1), 'cloud1': (cloud, 4), 'cloud2': (cloud, 9), 'pillar0': (pillar, 0), 'pillar1': (pillar, 1), 'brick': (brick,), 'puff': (puff,),
}

if __name__ == '__main__':
    make('meadow', THINGS)
