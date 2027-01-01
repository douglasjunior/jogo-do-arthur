"""The ground of the candy lap with its light already worked out, and the places of the sweets, which the game draws one by one
(src/world/things.js).
blender -b -P art/candy_lap.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from lap import *

folder = sys.argv[sys.argv.index('--') + 1]
HAPPY = [0xFF4F7B, 0xFFC22E, 0x35C4FF, 0x9B6BFF, 0x4FD47A, 0xFF8A3C]
luck = random.Random(23)
lap = Lap(folder, 'candy', 19.0, -5.0)
POS, RIGHT, WIDTH, N, STEP, FLOOR, HALF = lap.pos, lap.right, lap.width, lap.n, lap.step, lap.floor, lap.half
around, ribbon, ground, put = lap.around, lap.ribbon, lap.ground, lap.put


# ---------- Road ----------
ROAD, LAWN, CURB = [C(0x9C6242), C(0xA76B48)], [C(0xFFA6CC), C(0xFFB3D4)], [C(0xF0325A), C(0xFFFFFF)]
ribbon([(d, 0, False) for d in np.linspace(-HALF, HALF, 20)], lambda r, c: ROAD[(r >> 3) % 2])
steps = np.arange(N)
for s in (-1, 1):
    order = lambda items: items if s > 0 else items[::-1]
    ribbon(order([(s * HALF, 0.0, False), (s * (HALF + 0.12), 0.09, False), (s * (HALF + 0.9), 0.09, False), (s * (HALF + 1.05), -0.02, False)]), lambda r, c: CURB[(r >> 2) % 2])
    edge = WIDTH[s]
    ribbon(order([(s * (HALF + 1.05 + (edge - HALF - 1.05) * t), -0.02, False) for t in np.linspace(0, 1, 8)]), lambda r, c: LAWN[(r >> 3) % 2])
    # Icing rolls over the edge and drips down the cookie below.
    drip = 1.5 + 0.7 * np.sin(steps * 2 * np.pi * 180 / N) + 0.5 * np.sin(steps * 2 * np.pi * 97 / N + s) + 0.3 * np.sin(steps * 2 * np.pi * 311 / N)
    ribbon(order([(s * edge, -0.02, False), (s * (edge + 0.5), 0.12, False), (s * (edge + 1.0), 0.0, False), (s * (edge + 1.25), -0.5, False), (s * (edge + 1.35), -np.maximum(0.7, drip), False), (s * (edge + 1.0), -np.maximum(0.8, drip) - 0.12, False)]), lambda r, c: C(0xFFF1F7))
    ribbon(order([(s * (edge + 0.9), -0.3, False), (s * (edge + 1.7), np.minimum(POS[:, 1] - 2.2, -2.6), True), (s * (edge + 2.6), FLOOR - 0.3, True)]), lambda r, c: C([0xE2A869, 0xE9B277][(r >> 2) % 2]))
dash = [k for k in range(8, N) if k % 8 == 0 and k < N - 6]
for k in dash:
    ribbon([(-0.24, 0.03, False), (0.24, 0.03, False)], lambda r, c: C(0xFFF3DC), k, k + 4, paint=True)
lap.start(0xFFFAF0, 0x4A2A1C)
say('road', ground.count)

# ---------- The pink floor ----------
lap.land(lambda x, z: C(0xFFC3DC), lap.flat(lambda x, z: 0.22 * noise.noise(Vector((x * 0.045, z * 0.045, 0)))))


def off_track(count, clearance, area=320):
    out = []
    for _ in range(count * 14):
        x, z = luck.uniform(-area, area), luck.uniform(-area, area)
        gap, i = around(x, z)
        if gap > clearance and all(math.hypot(q[0] - x, q[1] - z) > clearance for q in out):
            out.append((x, z, i))
        if len(out) == count:
            break
    return out


for n, (x, z, i) in enumerate(off_track(26, 24)):  # Chocolate and icing lakes with a round rim.
    l, p, turn_, kind = luck.uniform(11, 20), luck.uniform(9, 17), luck.random() * 6, C([0x6B3A22, 0xFFF1F7, 0xB79BFF][n % 3])
    pts = [(x, FLOOR + 0.3, z)]
    for r, y in ((0.55, 0.3), (0.9, 0.3), (0.97, 0.42), (1.05, 0.3), (1.09, -0.3)):
        for k in range(40):
            a = 2 * math.pi * k / 40
            w = r * (1 + 0.09 * math.sin(3 * a + n) + 0.05 * math.sin(5 * a + 2 * n))
            u, v = math.cos(a) * w * l, math.sin(a) * w * p
            pts.append((x + u * math.cos(turn_) + v * math.sin(turn_), FLOOR + y, z - u * math.sin(turn_) + v * math.cos(turn_)))
    f = [(0, 1 + (k + 1) % 40, 1 + k) for k in range(40)]
    for ring in range(4):
        for k in range(40):
            a, b = 1 + ring * 40 + k, 1 + ring * 40 + (k + 1) % 40
            f += [(a, b, b + 40), (a, b + 40, a + 40)]
    ground.add(pts, f, kind, 100 + int((math.atan2(z, x) / math.pi + 1) * 5.999), top=True)

# ---------- Sweets ----------
lap.bring('sweets')
parts = lap.parts
for s in (-1, 1):  # The wall of small candies, with a gap between them.
    wall = POS + RIGHT * ((WIDTH[s] - 0.3) * s)[:, None]
    along = np.r_[0, np.cumsum(np.linalg.norm(np.roll(wall, -1, 0) - wall, axis=1))]
    total = round(along[-1] / 4)
    for n in range(total):
        d = n / total * along[-1]
        i = min(N - 1, int(np.searchsorted(along, d, 'right') - 1))
        p = wall[i] + (wall[(i + 1) % N] - wall[i]) * (d - along[i]) / (along[i + 1] - along[i])
        put('pebble0', p[0], p[1] + 0.35, p[2], (0.95, 0.85, 0.95), n * 1.3, tint=HAPPY[n % 6])
for x, z, i in off_track(34, 34, 430):
    l = luck.uniform(14, 30)
    put('gumdrop0', x, FLOOR - 0.4, z, (l, l * luck.uniform(0.7, 1.05), l), luck.random() * 6, tint=luck.choice([0xFF9CC4, 0xC9A6FF, 0x9ADCFF, 0xFFD98A, 0xA8EBC0]))

APART = 7.5  # Meters between two large sweets of the usual size, so that none grows into another.
KINDS = ['lollipop', 'chocolate', 'wrapped', 'cane', 'donut', 'lollipop', 'iceCream', 'chocolate', 'cotton', 'wrapped', 'lollipop', 'cupcake']
HOW_MANY = {k: len([n for n in parts if n.startswith(k)]) for k in set(KINDS)}
used, places = {k: 0 for k in HOW_MANY}, []
for n in range(int(lap.length / 13)):
    for side in (-1, 1):
        i = int(((6 + n * 13 + luck.uniform(-4, 4)) / STEP) % N)
        d = WIDTH[side][i] + luck.uniform(7, 17)
        x, z = POS[i, 0] + RIGHT[i, 0] * d * side, POS[i, 2] + RIGHT[i, 2] * d * side
        if around(x, z)[0] < 6.5:
            continue
        t = POS[(i + 1) % N] - POS[i - 1]
        places.append((x, z, i, math.atan2(-t[0], -t[2]) + side * 0.35, luck.uniform(0.9, 1.35)))
places += [(x, z, i, luck.random() * 6, luck.uniform(1.3, 2)) for x, z, i in off_track(60, 22)]
kept = []
for n, (x, z, i, yaw, size) in enumerate(places):
    kind = KINDS[(n * 5 + (n >> 3)) % 12]
    used[kind] += 1
    lean = {'chocolate': (luck.uniform(-0.1, 0.1), luck.choice((-1, 1)) * luck.uniform(0.08, 0.2)), 'wrapped': (0, luck.uniform(-0.15, 0.15))}.get(kind, (0, 0))
    if any(math.hypot(u - x, v - z) < APART * (size + other) / 2 for u, v, other in kept):
        continue
    kept.append((x, z, size))
    put(f'{kind}{used[kind] % HOW_MANY[kind]}', x, FLOOR - (0.3 if kind == 'chocolate' else 0), z, size, yaw, lean)
for n in range(int(lap.length / 6)):
    for side in (-1, 1):
        i = luck.randrange(N)
        d = WIDTH[side][i] + luck.uniform(4, 24)
        x, z = POS[i, 0] + RIGHT[i, 0] * d * side, POS[i, 2] + RIGHT[i, 2] * d * side
        if around(x, z)[0] > 3.5:
            put('pebble0', x, FLOOR + 0.3, z, luck.uniform(0.5, 1.1), n, tint=HAPPY[n % 6])

lap.gate('post0', 'brick0', 0xFFFAF0, 0xF0325A)
say(len(kept), 'of', len(places), 'sweets')
lap.finish('candy-sweets', (0.86, 0.84, 1.0), 0.62, (1, 0.93, 0.8), 2.5)
