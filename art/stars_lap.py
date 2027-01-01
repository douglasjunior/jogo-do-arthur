"""The ground, the road and the canyon of the stars lap with their light already worked out, and the places of what stands on them, which
the game draws one by one (src/world/things.js). stars_places.json says where each thing stands.
blender -b -P art/stars_lap.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from lap import *
from mathutils.geometry import delaunay_2d_cdt

folder = sys.argv[sys.argv.index('--') + 1]
luck = random.Random(131)
lap = Lap(folder, 'stars', 19.0, -4.0)
POS, RIGHT, WIDTH, N, STEP, FLOOR, HALF = lap.pos, lap.right, lap.width, lap.n, lap.step, lap.floor, lap.half
ribbon, ground, put = lap.ribbon, lap.ground, lap.put
PLACES = json.load(open(f'{os.path.dirname(os.path.abspath(__file__))}/stars_places.json'))
DUST, CLAY, ASH = C(0xC79468), C(0xA06A50), C(0x7D6166)
STRATA = [C(c) for c in (0x9A5540, 0xC9804F, 0xAC6547, 0xDDA067, 0xA35C48, 0xE8B981)]

# ---------- Road: metal plates, seven across, so that no point hides under the line in the middle and turns it dark ----------
PLATES, ACROSS = [C(c) for c in (0x6E7280, 0x676B79, 0x757988, 0x626673)], 21
shades = [luck.randrange(4) for _ in range(997)]
ribbon([(d, 0, False) for d in np.linspace(-HALF, HALF, ACROSS + 1)], lambda r, c: PLATES[shades[(r // 9 * 13 + c // 3 * 7) % 997]])
CURB, WARNING, WALL, CAP = [C(0xC9362C), C(0xF6EFE2)], [C(0x2B303B), C(0xF2B02E)], [C(0xB3A594), C(0xA39584)], C(0x5C6B82)
for s in (-1, 1):
    order = lambda items: items if s > 0 else items[::-1]
    flip = lambda c, of: c if s > 0 else of - 1 - c
    ribbon(order([(s * HALF, 0.0, False), (s * (HALF + 0.12), 0.09, False), (s * (HALF + 0.9), 0.09, False), (s * (HALF + 1.05), -0.02, False)]), lambda r, c: CURB[(r >> 2) % 2])
    edge = WIDTH[s]
    ribbon(order([(s * (HALF + 1.0 + (edge - HALF - 1.0) * t), -0.02, False) for t in np.linspace(0, 1, 8)]), lambda r, c: DUST * (0.94 if (r >> 3) % 2 else 1.02))
    # A thick concrete wall with round edges, and a band of warning stripes along some stretches.
    wall = lambda r, c: (WARNING[(r >> 1) % 2] if (r >> 6) % 3 == 0 else WALL[(r >> 3) % 2] * 0.8) if flip(c, 7) < 1 else CAP if flip(c, 7) in (3, 4) else WALL[(r >> 3) % 2]
    ribbon(order([(s * edge, -0.04, False), (s * (edge + 0.03), 0.36, False), (s * (edge + 0.06), 0.8, False), (s * (edge + 0.2), 0.97, False), (s * (edge + 0.55), 1.02, False), (s * (edge + 0.9), 0.97, False), (s * (edge + 1.05), 0.8, False), (s * (edge + 1.1), -0.5, False)]), wall)
    foot = np.minimum(POS[:, 1] - 1.0, FLOOR + 1.2)
    ribbon(order([(s * (edge + 1.05), -0.3, False), (s * (edge + 1.5), np.maximum(foot, FLOOR + 0.5), True), (s * (edge + 2.8), FLOOR - 0.3, True)]), lambda r, c: STRATA[0 if flip(c, 2) else 2] * (0.95 if (r >> 4) % 2 else 1.05))
for k in range(8, N - 6, 8):
    ribbon([(-0.24, 0.03, False), (0.24, 0.03, False)], lambda r, c: WARNING[1], k, k + 4, paint=True)
lap.start(0xF6EFE2, 0x2B303B)
for _ in range(34):  # Where shots have hit the road.
    s0, d0, r0, turn_ = luck.uniform(30, lap.length - 60), luck.uniform(-15, 15), luck.uniform(1, 2.4), luck.random() * 6
    for size, up, tint in ((1, 0.02, 0x565A66), (0.62, 0.03, 0x3C3F4A)):
        reach = [r0 * size * (1 + 0.16 * math.sin(3 * a + turn_) + 0.1 * math.sin(5 * a + 2 * turn_)) for a in (2 * math.pi * k / 24 for k in range(24))]
        spots = [(s0, d0), *((s0 + math.cos(2 * math.pi * k / 24) * reach[k] * 1.3, d0 + math.sin(2 * math.pi * k / 24) * reach[k]) for k in range(24))]
        faces = np.array([(0, 1 + (k + 1) % 24, 1 + k) for k in range(24)])
        along, side = np.array(spots).T
        lap.paint.add([lap.spot(s, d, up) for s, d in spots], faces, C(tint), int(s0 / STEP) // CHUNK, lap.atlas.strip(along[faces] / STEP, side[faces]).reshape(-1, 2))
say('road', ground.count)

# ---------- Dust, clay and ash ----------
def soil(x, z):
    blend = math.sin(x * 0.031 + math.sin(z * 0.023) * 2) + math.sin(z * 0.037 - x * 0.012)
    a = DUST + (CLAY - DUST) * smoothstep(0.1, 1.1, blend)
    return a + (ASH - a) * 0.8 * smoothstep(0.6, 1.5, -blend)


CRATERS = np.array(PLACES['crater'])


def bumps(x, z):
    """Small hills, flat around each crater so that its rim shows."""
    near = (np.hypot(CRATERS[:, 0] - x, CRATERS[:, 2] - z) / CRATERS[:, 3]).min()
    return 0.5 * noise.noise(Vector((x * 0.04, z * 0.04, 0))) * smoothstep(1.7, 3.2, near)


lap.land(soil, lap.flat(bumps))


def column(place, rings, around, chunk, square=2.0, wobble=0.0, seed=0, shelf=0):
    """A mass of rock. A shelf stays clear of the wall of the track, and its top has a point every
    `shelf` meters, to take the shadows of what stands on it. Each ring is (how wide, how high, color of the band above it), from 0 to 1."""
    x, y, z, wide, tall, deep, yaw = place[:7]
    waves = random.Random(seed)
    phases = [waves.random() * 6.28 for _ in range(4)]
    pts = []
    for k in range(around):
        a = 2 * math.pi * k / around
        r = 1 + wobble * (0.55 * math.sin(2 * a + phases[0]) + 0.6 * math.sin(3 * a + phases[1]) + 0.4 * math.sin(5 * a + phases[2]) + 0.25 * math.sin(9 * a + phases[3]))
        c, s = math.cos(a), math.sin(a)
        pts.append((math.copysign(abs(c) ** (2 / square), c) * r / 2 * wide, math.copysign(abs(s) ** (2 / square), s) * r / 2 * deep))
    spin, points, faces, tints = np.array(Matrix.Rotation(yaw, 3, 'Y')), [], [], []
    if shelf:
        shares = []
        for u, v in pts:
            share = 1
            while share > 0.3 and lap.around(*(np.array([u, 0, v]) * share * 1.07 @ spin.T + [x, 0, z])[[0, 2]])[0] < 1.8:
                share -= 0.01
            shares.append(share)
        # The least of the neighbors and then their average, so that the edge has no steps.
        near = lambda list_, k: [list_[(k + i) % around] for i in range(-4, 5)]
        least = [min(near(shares, k)) for k in range(around)]
        pts = [(u * sum(near(least, k)) / 9, v * sum(near(least, k)) / 9) for k, (u, v) in enumerate(pts)]
    for r, h, _ in rings:
        points += [np.array([u * r, h * tall, v * r]) @ spin.T + [x, y, z] for u, v in pts]
    for i in range(len(rings) - 1):
        for k in range(around):
            a, b = i * around + k, i * around + (k + 1) % around
            faces += [(a, b + around, b), (a, a + around, b + around)]
            tints += [rings[i][2]] * 2
    top, last, height = len(points), (len(rings) - 1) * around, rings[-1][1] * tall
    edge = [Vector((u * rings[-1][0], v * rings[-1][0])) for u, v in pts]
    if shelf:
        inside = [Vector((u, v)) for u in np.arange(-wide / 2, wide / 2, shelf) for v in np.arange(-deep / 2, deep / 2, shelf) if max(abs(u) / wide, abs(v) / deep) < 0.5]
        spots, _, cells, *_ = delaunay_2d_cdt(edge + inside, [(k, (k + 1) % around) for k in range(around)], [], 1, 1e-4)
        points += [np.array([p.x, height, p.y]) @ spin.T + [x, y, z] for p in spots]
        flat = [tuple(top + i for i in cell) for cell in cells]
        up = lambda f: np.cross(points[f[1]] - points[f[0]], points[f[2]] - points[f[0]])[1] > 0
        flat = [f if up(f) else f[::-1] for f in flat]
    else:
        points.append(np.array([0, height, 0]) + [x, y, z])
        flat = [(top, last + (k + 1) % around, last + k) for k in range(around)]
    faces += flat
    tints += [rings[-1][2]] * len(flat)
    ground.add(points, faces, np.array(tints), chunk, top=bool(shelf))


def bands(layers, seed, flat=1.0):
    """Layers of rock with round edges, one on top of the other: (bottom, top, how wide at the bottom, at the top). `flat` is the height
    divided by the width: the lower the rock, the smaller the curve of its edges."""
    out = []
    for n, (low, high, a, b) in enumerate(layers):
        color, e = STRATA[(n + seed) % len(STRATA)], (high - low) * 0.24
        lip = min(0.06, e * flat * 1.6)
        out += [(a - lip, low, color), (a, low + e, color), (b, high - e, color), (b - lip * 0.4, high - e * 0.35, color), (b - lip, high, color)]
    return out[:-1] + [(out[-1][0], 1.0, DUST)]


# ---------- Canyon ----------
MESAS = [
    [(0, 0.2, 1.3, 1.06), (0.2, 0.46, 0.98, 0.92), (0.46, 0.56, 1.0, 0.98), (0.56, 0.84, 0.86, 0.78), (0.84, 1, 0.84, 0.74)],
    [(0, 0.3, 1.25, 1.0), (0.3, 0.42, 1.04, 1.02), (0.42, 0.72, 0.88, 0.8), (0.72, 0.8, 0.9, 0.88), (0.8, 1, 0.74, 0.64)],
    [(0, 0.14, 1.36, 1.2), (0.14, 0.36, 1.06, 0.98), (0.36, 0.62, 0.9, 0.86), (0.62, 0.74, 0.96, 0.92), (0.74, 1, 0.82, 0.7)],
]
LOW = [
    [(0, 0.5, 1.16, 1.04), (0.5, 1, 0.92, 0.84)],
    [(0, 0.4, 1.2, 1.08), (0.4, 0.72, 0.96, 0.9), (0.72, 1, 0.72, 0.66)],
]
for n, place in enumerate(PLACES['mesa']):
    x, z = place[0], place[2]
    flat = place[4] / place[3]
    far = math.hypot(x, z) > 345
    column(place, bands(LOW[n % 2] if flat < 0.5 else MESAS[n % 3], n, flat), 26 if far else 36, int(sector(np.array(x), np.array(z))), 2.3, 0.16, n)
# The rock shelves under the buildings and the squads. Their tops are flat.
for n, place in enumerate(PLACES['shelf']):
    x, y, z, wide, tall, deep, yaw = place
    column((x, y - tall / 2, z, wide * 0.9, tall, deep * 0.9, yaw), bands([(0, 0.45, 1.06, 1.03), (0.45, 1, 1.01, 1.0)], n, tall / wide), 64, int(sector(np.array(x), np.array(z))), 5, 0.02, n, 1.6)
STAGE = 1.8
for n, place in enumerate(PLACES['ledge']):
    x, y, z, *_, yaw = place
    tall = y - FLOOR + 0.5
    column((x, y - tall, z, 24.5 * STAGE, tall, 8.6 * STAGE, yaw), bands([(0, 0.5, 1.05, 1.02), (0.5, 1, 1.01, 1.0)], n + 1, tall / 44), 176, int(sector(np.array(x), np.array(z))), 5, 0.02, n, 0.5)

# ---------- Craters with a round rim ----------
for n, (x, y, z, l, *_) in enumerate(PLACES['crater']):
    rings = ((0.0, 0.1, 0x33292F), (0.72, 0.1, 0x33292F), (0.86, 0.22, 0x6B4A44), (0.97, 0.52, 0xD9A578), (1.1, 0.56, 0xD9A578), (1.24, 0.34, 0xC79468), (1.55, -0.3, 0xC79468))
    pts, faces, tints = [], [], []
    for r, h, _ in rings:
        for k in range(28):
            a = 2 * math.pi * k / 28
            w = r * (1 + 0.05 * math.sin(3 * a + n) + 0.04 * math.sin(5 * a + 2 * n))
            pts.append((x + math.cos(a) * w * l, y + 0.12 + h * (0.4 + l * 0.18) * (1 + 0.25 * math.sin(4 * a + n) * (r > 0.9)), z + math.sin(a) * w * l))
    for i in range(len(rings) - 1):
        for k in range(28):
            a, b = i * 28 + k, i * 28 + (k + 1) % 28
            faces += [(a, b, b + 28), (a, b + 28, a + 28)]
            tints += [C(rings[i][2])] * 2
    ground.add(pts, faces, np.array(tints), int(sector(np.array(x), np.array(z))))
say('land', ground.count)

# ---------- What stands on it ----------
lap.bring('outpost')


def still(name, x, y, z, size, yaw):
    """A thing that the game draws by itself but that never leaves its place, so it casts a clear shadow too."""
    lap.caster(lap.scenery, name, x, y, z, size, yaw, (0, 0), 0xFFFFFF)


STILL = ['landing', 'fighter', 'gunship', 'bomber', 'wreck', 'hangar', 'bunker', 'radarMast', 'radarDish', 'shieldTower', 'fuelTanks', 'guns', 'floodlight', 'antenna', 'trap', 'sandbags', 'barrier', 'beacon', 'fire']
for name in STILL:
    for x, y, z, w, h, d, yaw, *lean in PLACES[name]:
        put(name, x, y, z, (w, h, d), yaw, lean or (0, 0))
for n, (x, y, z, w, h, d, yaw) in enumerate(PLACES['boulder']):
    put(f'boulder{n % 3}', x, y + h * 0.35, z, (w, h, d), yaw, tint=(0xC08A66, 0x9C6656, 0xD6A878)[n * 7 % 3])
for x, y, z, *_, yaw in PLACES['ledge']:
    spin = np.array(Matrix.Rotation(yaw, 3, 'Y')) * STAGE
    at = lambda u, h, v: np.array([u, h, v]) @ spin.T + [x, y, z]
    for side in (-1, 1):
        for i, depth in enumerate((-2.4, 0, 2.3)):
            put('cover', *at(side * 5.2, 0, depth), STAGE, yaw + side * math.pi / 2 + (i - 1) * 0.14)
        put('crate', *at(side * 10.6, 0, 2.7), STAGE, yaw + 0.3)
    for i, (u, v) in enumerate(((-12.6, 2), (-12, -2.6), (12.2, -2.4), (12.6, 2.2))):
        put(f'boulder{i % 3}', *at(u, -0.5, v), (2.7, 3.2, 2.7), i * 2.1, tint=0xC08A66)
    lap.standing.setdefault('ledge', []).append([x, y, z, yaw])
    # The game bends the soldiers (src/world/battle.js), but they never leave their place, so their shade is already on the ground.
    for u, v, _ in PLACES['post']:
        for s, team in ((-1, 0), (1, 1)):
            face = yaw - s * math.pi / 2
            still(f'soldier{team}', *at(s * u, 0.62 * 1.77, v), STAGE * 1.77, face)
            for foot in (-1, 1):
                ahead, aside = -foot * 0.2, foot * 0.17
                where = at(s * u - s * ahead * 1.77, 0.14 * 1.77, v + aside * 1.77)
                still('boot', *where, STAGE * 1.77, face)
                still(f'shin{team}', *(where + [0, 0.3 * STAGE * 1.77, 0]), STAGE * 1.77, face)
lap.standing['post'] = PLACES['post']

# Posts along the wall, with a lamp on one of every three, and lamps in the road.
for s in (-1, 1):
    wall = POS + RIGHT * ((WIDTH[s] - 0.1) * s)[:, None]
    along = np.r_[0, np.cumsum(np.linalg.norm(np.roll(wall, -1, 0) - wall, axis=1))]
    total = round(along[-1] / 8)
    for n in range(total):
        d = n / total * along[-1]
        i = min(N - 1, int(np.searchsorted(along, d, 'right') - 1))
        way = wall[(i + 1) % N] - wall[i]
        p = wall[i] + way * (d - along[i]) / (along[i + 1] - along[i])
        yaw = math.atan2(way[0], way[2])
        put('bollard', p[0], p[1], p[2], 1, yaw)
        if n % 3 == 0:
            put('postLamp', p[0], p[1] + 1.55, p[2], 1, yaw)
    for d in range(8, int(lap.length) - 4, 12):
        p, i = lap.spot(d, s * 17.4, 0.04), int(d / STEP) % N
        t = POS[(i + 1) % N] - POS[i - 1]
        put('laneLamp', p[0], p[1], p[2], 1, math.atan2(t[0], t[2]))
lap.gate('gateTower', 'brick', 0xF6EFE2, 0x2B303B)
lap.finish('stars-things', (0.62, 0.64, 1.0), 0.62, (1, 0.74, 0.46), 3.0, upright=True)
