"""The land of blocks of Arthur's Track with its light already worked out, and the places of what stands on it, which the game draws one
by one (src/world/things.js).
blender -b -P art/blocks_lap.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from lap import *

folder = sys.argv[sys.argv.index('--') + 1]
luck = random.Random(41)
lap = Lap(folder, 'blocks', 19.0, -4.0)
POS, RIGHT, WIDTH, N, STEP, FLOOR, HALF, LENGTH = lap.pos, lap.right, lap.width, lap.n, lap.step, lap.floor, lap.half, lap.length
ribbon, ground, put, around = lap.ribbon, lap.ground, lap.put, lap.around
GREEN, EARTH = [C(c) for c in (0x78C246, 0x6EB83F, 0x82CC4E, 0x73BD42)], [C(c) for c in (0xAE7650, 0xA06A46, 0xBB825A, 0x93603F)]
ROCK, PEBBLE, SAND = [C(c) for c in (0xAEB2C0, 0x9CA1B1, 0xBDC1CC, 0x9095A6)], C(0xBFC2CC), [C(0xF2DC9A), C(0xEAD08A)]
some = lambda items, *at: items[hash(tuple(round(v) for v in at)) * 2654435761 % 2 ** 32 >> 24 & len(items) - 1]
BOX = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
halves = lambda faces: [f for a, b, c, d in faces for f in ((a, b, c), (a, c, d))]


def facing(a, b, out):
    """Whether a wall from a to b has its light on the side of `out`. If not, its ends change places."""
    return (b[0] - a[0]) * out[1] - (b[1] - a[1]) * out[0] > 0


def slab(a, b, top, bottom, out, thick, tint, chunk):
    """A block on a wall that goes from a to b, seen from the side of `out`. `top` and `bottom` are heights at each end."""
    if not facing(a, b, out):
        a, b, top, bottom = b, a, top[::-1], bottom[::-1]
    a, b, push = np.array(a), np.array(b), np.array(out) * thick
    p = [(a[0], bottom[0], a[1]), (b[0], bottom[1], b[1]), (b[0], top[1], b[1]), (a[0], top[0], a[1])]
    q = [(x + push[0], y, z + push[1]) for x, y, z in p]
    ground.add([*p, *q], halves(BOX[1:]), tint, chunk)


def pillow(a, b, top, bottom, out, tint, chunk, rise=0.14, edge=0.12):
    """A block of a wall with its edges cut, so that it catches the light."""
    a, b = (a, b) if facing(a, b, out) else (b, a)
    a, b, out = np.array(a), np.array(b), np.array(out)
    way = (b - a) / np.linalg.norm(b - a) * edge
    p = [(a[0], bottom, a[1]), (b[0], bottom, b[1]), (b[0], top, b[1]), (a[0], top, a[1])]
    c, d = a + way + out * rise, b - way + out * rise
    q = [(c[0], bottom + edge, c[1]), (d[0], bottom + edge, d[1]), (d[0], top - edge, d[1]), (c[0], top - edge, c[1])]
    ground.add([*p, *q], halves(BOX[1:]), tint, chunk)


def plain(a, b, top, bottom, out, tint, chunk):
    """The same block far from the road, where nobody sees its edges."""
    a, b = (a, b) if facing(a, b, out) else (b, a)
    ground.add([(a[0], bottom, a[1]), (b[0], bottom, b[1]), (b[0], top, b[1]), (a[0], top, a[1])], [(0, 1, 2), (0, 2, 3)], tint, chunk)


# ---------- Road ----------
STONES, CURB = [C(c) for c in (0x8E8A9E, 0x868296, 0x9592A5, 0x8A869A)], [C(0xE8503C), C(0xFFFFFF)]
# Flat stones, 10 across the road, with a thin dark line around each one. Every other row of them starts half a stone later.
LINE, ACROSS, WIDE, LONG = 0.07, 10, HALF / 5, 4  # Meters, stones, meters and points of the lap.
sides = [d for k in range(ACROSS) for d in (k * WIDE - HALF + LINE, (k + 0.5) * WIDE - HALF, (k + 1) * WIDE - HALF - LINE)]
sides[0], sides[-1] = -HALF, HALF
rows = np.array([[lap.spot(k * STEP + shift, d, 0) for d in sides] for k in range(0, N, LONG // 2) for shift in (-LINE, LINE)] + [[lap.spot(-LINE, d, 0) for d in sides]])


def stone(r, c):
    row, column = r // 2 + (c // 3 % 2), c // 3
    seam = c % 3 == 2 or (r % 2 == 0 and row % 2 == 0)
    return some(STONES, row // 2, column) * (0.72 if seam else 1)


lap.grid(rows, stone, lambda r: r // 2 * (LONG // 2) // CHUNK)
for s in (-1, 1):
    order = lambda items: items if s > 0 else items[::-1]
    ribbon(order([(s * HALF, 0.0, False), (s * (HALF + 0.12), 0.09, False), (s * (HALF + 0.9), 0.09, False), (s * (HALF + 1.05), -0.02, False)]), lambda r, c: CURB[(r >> 2) % 2])
    ribbon(order([(s * (HALF + 1.0 + (WIDTH[s] - HALF - 1.0) * t), -0.02, False) for t in np.linspace(0, 1, 7)]), lambda r, c: some(GREEN, r // 2, c, s))
    # The grass hangs over the edge, and blocks of earth hold the track.
    line = POS + RIGHT * ((WIDTH[s] + 0.05) * s)[:, None]
    for r in range(0, N, 2):
        a, b, out = line[r], line[(r + 2) % N], RIGHT[r][[0, 2]] * s
        long = luck.choice((0.55, 0.8, 1.15, 1.5))
        slab(a[[0, 2]], b[[0, 2]], (a[1] - 0.02, b[1] - 0.02), (a[1] - long, b[1] - long), out, 0.3, some(GREEN, r, 9, s), r // CHUNK)
        y = min(a[1], b[1]) - 0.3
        while y > FLOOR:
            pillow(a[[0, 2]], b[[0, 2]], y, max(FLOOR - 0.1, y - 1.5), out, PEBBLE if luck.random() < 0.05 else luck.choice(EARTH), r // CHUNK)
            y -= 1.5
for k in range(8, N - 6, 8):
    ribbon([(-0.27, 0.03, False), (0.27, 0.03, False)], lambda r, c: C(0xFFD84A), k, k + 4)
lap.start(0xFFFFFF, 0x2B2D36)
say('road', ground.count)

# ---------- Hills, pools and the places of the houses ----------
SIDE, EDGE_ = 8, 312  # Meters: a block of land, and how far they go. The middle of one is at every multiple.
lap.bring('meadow')
rough = lambda x, z: math.sin(x * 0.021 + 1.3) * 1.6 + math.sin(z * 0.026 - x * 0.011) * 1.7 + math.sin((x + z) * 0.047) * 0.8
line = range(-EDGE_, EDGE_ + 1, SIDE)
gap = {(x, z): around(x, z)[0] for x in line for z in line}
level, pool, sand = {}, set(), set()
for (x, z), far in gap.items():
    if far < 9:
        continue
    h = rough(x, z)
    level[x, z] = max(0, min(math.floor(h + (1.5 if far > 70 else 0)), int((far - 9) // 9) + 1, 5))
    if level[x, z] == 0 and h < -1.9:
        (pool if h < -2.3 else sand).add((x, z))
home = lambda v: round(v / SIDE) * SIDE
near = lambda x, z, n=1: [(x + i * SIDE, z + k * SIDE) for i in range(-n, n + 1) for k in range(-n, n + 1)]

houses = []
for n in range(900):  # Most of them are near the road, along the whole lap, and the others far away.
    if len(houses) == 14:
        break
    if len(houses) < 9:
        s, side = (len(houses) + n * 0.37) / 9 * LENGTH, luck.choice((-1, 1))
        i = int(s / STEP) % N
        x, _, z = lap.spot(s, side * (WIDTH[side][i] + luck.uniform(20, 30)))
    else:
        x, z = luck.uniform(-230, 230), luck.uniform(-230, 230)
    x, z = home(x), home(z)
    spot_gap, i = around(x, z)
    if not 15 < spot_gap < 90 or any(math.hypot(x - a, z - b) < (75 if len(houses) < 9 else 34) for a, b, _ in houses) or any(c not in level for c in near(x, z)):
        continue
    here = min(level[x, z], 2)
    for c in near(x, z):  # Level ground around the house.
        level[c] = here
        pool.discard(c)
        sand.discard(c)
    way = POS[i] - [x, 0, z]
    houses.append((x, z, round(math.atan2(way[0], way[2]) / (math.pi / 2)) * math.pi / 2))
say(len(houses), 'houses', len(pool), 'pools')

top = lambda x, z: FLOOR + 3 * level.get((home(x), home(z)), 0)
rim = [(math.cos(a) * r, FLOOR - 0.3, math.sin(a) * r) for r in (300, 900) for a in (2 * math.pi * k / 48 for k in range(48))]
ground.add(rim, [f for k in range(48) for f in ((k, 48 + (k + 1) % 48, 48 + k), (k, (k + 1) % 48, 48 + (k + 1) % 48))], GREEN[0], HORIZON)


def turf(x, z, y, many):
    """The top of a block of land. Small squares give a shape to the shadows."""
    cell, corner, colors = SIDE / many, (x - SIDE / 2, z - SIDE / 2), SAND if (x, z) in sand else GREEN
    rows = np.array([[(corner[0] + a * cell, y, corner[1] + b * cell) for a in range(many, -1, -1)] for b in range(many + 1)])
    lap.grid(rows, lambda r, c: some(colors, (corner[0] + (many - c - 0.5) * cell) // 4, (corner[1] + (r + 0.5) * cell) // 4), lambda r: int(sector(x, z)))


for (x, z), far in gap.items():
    if far > -8 and (x, z) not in pool:
        turf(x, z, FLOOR + 3 * level.get((x, z), 0), 6 if far < 45 else 2)
FRINGE = (0.6, 0.6, 0.9, 1.3)
for (x, z), n in level.items():
    chunk, close = int(sector(x, z)), gap[x, z] < 45
    for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        beside = level.get((x + dx * SIDE, z + dz * SIDE), 0)
        middle, along = np.array((x + dx * SIDE / 2, z + dz * SIDE / 2)), np.array((dz, -dx))
        if (x, z) in pool and (x + dx * SIDE, z + dz * SIDE) not in pool and beside == 0:
            for k in range(4):  # Blocks of sand around the water.
                a, b = middle + along * (k * 2 - 4), middle + along * (k * 2 - 2)
                tint, high = luck.choice(SAND), FLOOR + luck.choice((0.3, 0.36, 0.42))
                slab(a, b, (high, high), (FLOOR - 0.1,) * 2, (-dx, -dz), 0.9, tint, chunk)
                plain(a, b, high, FLOOR - 0.1, (dx, dz), tint, chunk)
        if beside >= n:
            continue
        for j in range(beside, n):
            for h in range(2):
                for k in range(4):
                    low = FLOOR + 3 * j + 1.5 * h
                    a, b = middle + along * (k * 2 - 4), middle + along * (k * 2 - 2)
                    tint = luck.choice(ROCK if j >= 3 else EARTH) if luck.random() > 0.06 else PEBBLE
                    (pillow if close else plain)(a, b, low + 1.5, low, (dx, dz), tint, chunk)
        for k in range(8 if close else 4):
            w = 8 / (8 if close else 4)
            a, b, long = middle + along * (k * w - 4), middle + along * ((k + 1) * w - 4), luck.choice(FRINGE)
            slab(a, b, (FLOOR + 3 * n,) * 2, (FLOOR + 3 * n - long,) * 2, (dx, dz), 0.32, luck.choice(GREEN), chunk)
lap.standing['water'] = [[x, z] for x, z in sorted(pool)]
say('land', ground.count)

# ---------- Fence ----------
for side in (-1, 1):
    line = POS + RIGHT * ((WIDTH[side] - 0.4) * side)[:, None]
    along = np.r_[0, np.cumsum(np.linalg.norm(np.roll(line, -1, 0) - line, axis=1))]
    total = round(along[-1] / 4)

    def at(n):
        d = n % total / total * along[-1]
        i = min(N - 1, int(np.searchsorted(along, d, 'right') - 1))
        return line[i] + (line[(i + 1) % N] - line[i]) * (d - along[i]) / (along[i + 1] - along[i])
    for n in range(total):
        p, way = at(n), at(n + 1) - at(n)
        flat = math.hypot(way[0], way[2])
        put('fence', *p, (1, 1, math.hypot(flat, way[1]) / 4), math.atan2(way[0], way[2]), (-math.atan2(way[1], flat), 0))

# ---------- What stands on the land ----------
dry = lambda x, z: (home(x), home(z)) not in pool and max(abs(x), abs(z)) < EDGE_
taken = [(x, z, 9.5) for x, z, _ in houses]


def beside_road(each, first, last, clearance, start, size, snap=True):
    """Places on both sides of the lap, at about the same distance from each other. One without room looks for another nearby."""
    s = start
    while s < LENGTH - 4:
        for side in (-1, 1):
            for _ in range(8):
                here = s + luck.uniform(-0.45, 0.45) * each
                i = int(here / STEP) % N
                x, _, z = lap.spot(here, side * (WIDTH[side][i] + luck.uniform(first, last)))
                if place(x, z, clearance, size, snap):
                    yield taken[-1][:2]
                    break
        s += each


def off_road(count, area, clearance, size):
    found = 0
    for _ in range(count * 20):
        if found < count and place(luck.uniform(-area, area), luck.uniform(-area, area), clearance, size, True):
            found += 1
            yield taken[-1][:2]


def place(x, z, clearance, size, snap):
    if snap and level.get((home(x), home(z)), 0):  # The middle of a block, so that nothing hangs off its edge.
        x, z = home(x), home(z)
    spread = min(size + 0.6, 2.6)  # Nothing goes into the side of a hill, or hangs over the water.
    if any(not dry(x + a, z + b) or top(x + a, z + b) != top(x, z) for a in (-spread, 0, spread) for b in (-spread, 0, spread)) or around(x, z)[0] < clearance or any(math.hypot(x - a, z - b) < size + r for a, b, r in taken):
        return False
    taken.append((x, z, size))
    return True


CHIMNEY, DOOR = (2.5, 11.0, -1.9), 6.4  # As in art/meadow.py.
for n, (x, z, yaw) in enumerate(houses):
    y = top(x, z)
    put(f'house{n % 3}', x, y, z, 1.05, yaw)
    for a, b, c, power in ((0, DOOR, 2.2, 520), (-6.2, 0, 2.6, 300), (6.2, 0, 2.6, 300)):
        lap.lamp((x + a * math.cos(yaw) + b * math.sin(yaw), y + c, z - a * math.sin(yaw) + b * math.cos(yaw)), 0xFFB65A, power)
KINDS = (0, 3, 1, 2, 4, 5, 0, 1, 4, 3, 2)
trees = [*beside_road(15, 6.2, 16, 5.8, 5, 3.4), *off_road(130, 300, 14, 4.2)]
for n, (x, z) in enumerate(trees):
    put(f'tree{KINDS[(n * 4 + n // 11) % 11]}', x, top(x, z), z, luck.uniform(0.82, 1.25), luck.randrange(4) * math.pi / 2)
SUN, _ = sun_of('blocks')
animals = [*beside_road(41, 4, 10, 3.5, 20, 1.6), *off_road(30, 220, 12, 2)]
for n, (x, z) in enumerate(animals):
    kind = ('sheep', 'pig', 'chick')[n % 3]
    tint = luck.choice((0xFFFFFF, 0xFFFFFF, 0xEFE6D6, 0xFFCBE0, 0x8F8896)) if kind == 'sheep' else 0xFFFFFF
    size, yaw = luck.uniform(1.2, 1.6), luck.randrange(8) * math.pi / 4
    put(kind, x, top(x, z), z, size, yaw, tint=tint)
    # They are too small for the light of the land, so a darker square goes under each one.
    wide, long = {'sheep': (0.95, 1.5), 'pig': (0.85, 1.35), 'chick': (0.55, 0.55)}[kind]
    corners = [(x + size * (a * math.cos(yaw) + b * math.sin(yaw)) - SUN.x * 0.35, top(x, z) + 0.05, z + size * (b * math.cos(yaw) - a * math.sin(yaw)) - SUN.z * 0.35) for a, b in ((-wide, -long), (-wide, long), (wide, long), (wide, -long))]
    ground.add(corners, [(0, 1, 2), (0, 2, 3)], some(GREEN, x // 4, z // 4) * 0.5, int(sector(x, z)))
flowers = [*beside_road(7, 2.2, 8, 2, 0, 0.6, False)]
for x, z in flowers:
    put(f'flower{luck.randrange(5)}', x, top(x, z), z, luck.uniform(1.0, 1.3), luck.uniform(0, 1.57))
say(len(trees), 'trees', len(animals), 'animals', len(flowers), 'flowers')

lap.gate(('pillar0', 'pillar1'), 'brick', 0xFFFFFF, 0x2B2D36)
lap.finish('blocks-things', (0.95, 0.78, 0.92), 0.95, (1, 0.8, 0.55), 2.7, upright=True, buried=0.1)
