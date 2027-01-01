"""The floating carpet of the Clouds with its light already worked out, and the places of what stands around it, which the game draws one
by one (src/world/things.js). There is no land: under the track there is only the sky.
blender -b -P art/clouds_lap.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from lap import *

folder = sys.argv[sys.argv.index('--') + 1]
luck = random.Random(43)
lap = Lap(folder, 'clouds', 19.0, -24.0)
POS, RIGHT, WIDTH, N, STEP, HALF, LENGTH = lap.pos, lap.right, lap.width, lap.n, lap.step, lap.half, lap.length
ribbon, put = lap.ribbon, lap.put
BRIDGE = 1253  # Meters along the lap, where the road passes over itself.
ALONG = np.arange(N) * STEP

# ---------- Road ----------
ROAD, CLOUD, CURB = [C(c) for c in (0x6A6FB0, 0x5F64A4, 0x656AAC, 0x696EAE)], [C(0xEDEFFF), C(0xDDE4FB)], [C(0xF0468A), C(0xFFFFFF)]
ribbon([(d, 0, False) for d in np.linspace(-HALF, HALF, 21)], lambda r, c: ROAD[((r + 6 * (c // 5 % 2)) // 15 + 3 * (c // 5)) % 4])
for s in (-1, 1):
    order = lambda items: items if s > 0 else items[::-1]
    ribbon(order([(s * HALF, 0.0, False), (s * (HALF + 0.12), 0.09, False), (s * (HALF + 0.9), 0.09, False), (s * (HALF + 1.05), -0.02, False)]), lambda r, c: CURB[(r >> 2) % 2])
    ribbon(order([(s * (HALF + 1.05 + (WIDTH[s] - HALF - 1.05) * t), -0.02, False) for t in np.linspace(0, 1, 8)]), lambda r, c: CLOUD[(r >> 4) % 2])
for k in range(8, N - 6, 8):
    ribbon([(-0.24, 0.03, False), (0.24, 0.03, False)], lambda r, c: C(0xFFE27A), k, k + 4, paint=True)
lap.start(0xFFFFFF, 0x343973)

# The belly of the carpet. Where the bridge is, it grows into fat rolls of cloud across the road.
wave = np.arange(N) * 2 * np.pi * 184 / N
bridge = 1 - np.clip((np.abs(ALONG - BRIDGE) - 41) / 50, 0, 1) ** 2
belly = []
for u in np.linspace(-1, 1, 15):
    side, shoulder = (-1 if u < 0 else 1), math.sqrt(max(0, 1 - u * u))
    roll = 0.5 + 0.5 * np.cos(wave + 0.85 * u * u + 0.37 * u)
    belly.append((abs(u) * side * (WIDTH[side] - 0.2), -0.9 - shoulder * (0.5 + 0.3 * roll + bridge * (0.55 + 1.3 * roll)), False))
ribbon(belly[::-1], lambda r, c: C(0xFFF1F4))
say('road', lap.ground.count)

# ---------- Edge ----------
lap.bring('kingdom')
TOYS = (0xFF7FB5, 0xFFC145, 0x5CCB8F, 0x8E7BFF, 0x3FB4F0)


def edge(side, out, apart):
    """Places along the edge of the track: the point, the turn and the lean that follow the road."""
    line = POS + RIGHT * ((WIDTH[side] + out) * side)[:, None]
    along = np.r_[0, np.cumsum(np.linalg.norm(np.roll(line, -1, 0) - line, axis=1))]
    total = round(along[-1] / apart)
    for n in range(total):
        d = n / total * along[-1]
        i = min(N - 1, int(np.searchsorted(along, d, 'right') - 1))
        p = line[i] + (line[(i + 1) % N] - line[i]) * (d - along[i]) / (along[i + 1] - along[i])
        way = line[(i + 3) % N] - line[i - 3]
        turned = side > 0  # The pieces have their outer side on the left of the way they go.
        lean = -math.atan2(way[1], math.hypot(way[0], way[2])) * (-1 if turned else 1)
        yield n, p, math.atan2(way[0], way[2]) + (math.pi if turned else 0), lean


for side in (-1, 1):
    for n, p, yaw, lean in edge(side, -0.1, 4.2):
        put(f'bank{n % 2}', p[0], p[1] + 0.2, p[2], (1, 0.95 + 0.15 * (n * 7 % 5) / 4, 1), yaw, (lean, 0))
    for n, p, yaw, lean in edge(side, 0.1, 10.5):
        put(f'skirt{n % 2}', p[0], p[1] - 1.5, p[2], 1, yaw, (lean, 0))
    for n, p, yaw, lean in edge(side, -0.1, 10):
        put('bead', p[0], p[1] + 1.45, p[2], 1, yaw, tint=TOYS[(n + (2 if side > 0 else 0)) % 5])

# ---------- Castle, rainbow and balloons ----------
taken = [(20, -120, 29)]  # What the islands stay away from: x, z and radius.
X, Y, Z = 20, 11.5, -120
put('castle', X, Y, Z)
for name, x, y, z, yaw, size in (('cloud0', 0, -4.3, 14.5, 0, 1.7), ('cloud1', -14, -4.6, 5, 1.1, 1.6), ('cloud2', 14, -4.8, 4, 0.4, 1.5), ('cloud1', 0, -5, -9, 0.2, 2.2), ('cloud2', -12, -5, -9, 2, 1.6),
                                 ('cloud0', 13, -5, -9, 1, 1.7), ('cloud1', 5, -7.5, 6, 0.6, 2.2), ('cloud0', -7, -8, 3, 0.2, 2.2)):
    put(name, X + x, Y + y, Z + z, size, yaw)
for x, z, r, high, tint in ((0, -0.5, 4.7, 19, 0xFFCF5F), (-10, -7, 3.3, 12.4, 0xFF7F9E), (10, -7, 3.3, 14, 0xFFD25E), (-10, 7, 3.3, 13.1, 0x65CFE9), (10, 7, 3.3, 11.6, 0xFF7F9E)):  # As in art/kingdom.py.
    put('flag', X + x, Y + high + r * 2.15 + 2.3, Z + z, tint=tint)

S = 1198
p, before = lap.spot(S, 0, -0.55), lap.spot(S - 2, 0)
way = lap.spot(S + 2, 0) - before
put('rainbow', *p, yaw=math.atan2(way[0], way[2]))
for side in (-1, 1):
    a = lap.spot(S, side * 32.1, 0)
    taken.append((a[0], a[2], 10.5))
    put('cloud0', a[0], a[1] - 2.6, a[2], 0.95, math.atan2(way[0], way[2]) + 0.5 * side)
    put('cloud1', a[0], a[1] - 5.2, a[2], 0.85, math.atan2(way[0], way[2]) + 1.6 * side)
for n, (s, side, off, up, size) in enumerate(((184, 1, 64, 32, 2.2), (337, -1, 67, 44, 1.8), (565, -1, 62, 27, 2.1), (733, -1, 52, 29, 2.55), (930, -1, 54, 24, 1.75), (1113, -1, 68, 41, 2.35), (1393, 1, 70, 28, 2.05), (1494, -1, 58, 39, 1.7))):
    put(f'balloon{n}', *lap.spot(s, side * off, up), size)

# ---------- Islands with trees ----------
BEND = np.array([np.cross(POS[(i + 6) % N] - POS[i], POS[i] - POS[i - 6])[1] for i in range(N)]) / (6 * STEP) ** 3  # Positive to the right.
LONG = {'cloud0': 9.4, 'cloud1': 8.4, 'cloud2': 10.8}
DEEP = {'cloud0': 5.6, 'cloud1': 6, 'cloud2': 5.2}
# Large groups just ahead of the karts: s, side, trees, their size, first color, height over the road and whether it has balls.
ENTRIES = [(100, 1, 4, 1.03, 0, 2.5, 0), (253, 1, 3, 1.16, 3, 3.4, 0), (235, -1, 2, 1, 4, 0.5, 1), (718, -1, 4, 1.07, 1, 3.2, 0), (689, 1, 2, 0.98, 2, 0.4, 1), (827, -1, 3, 1.09, 2, 3.9, 0), (910, -1, 4, 1.04, 4, 2.8, 0), (1364, 1, 3, 1.12, 1, 2.4, 0), (1468, 1, 4, 1.06, 0, 3.1, 0)]
sites = list(ENTRIES)
ROWS = round(LENGTH / 27)
for n in range(ROWS):
    for side in (-1, 1):
        sites.append((n * LENGTH / ROWS + luck.uniform(1, 6), side, 2 if luck.random() < 0.78 else 3, luck.uniform(0.75, 1.02), luck.randrange(5), luck.uniform(0.35, 2.7), 0))


def top_of(name, size, yaw, dx, dz):
    """The height of a cloud at a place, measured from its center."""
    points, faces = lap.parts[name]
    x, z = (dx * math.cos(yaw) - dz * math.sin(yaw)) / size, (dx * math.sin(yaw) + dz * math.cos(yaw)) / size
    a, b, c = (points[faces[:, k]] for k in range(3))
    area = (b[:, 0] - a[:, 0]) * (c[:, 2] - a[:, 2]) - (c[:, 0] - a[:, 0]) * (b[:, 2] - a[:, 2])
    area = np.where(np.abs(area) < 1e-9, 1e-9, area)
    v = ((x - a[:, 0]) * (c[:, 2] - a[:, 2]) - (c[:, 0] - a[:, 0]) * (z - a[:, 2])) / area
    w = ((b[:, 0] - a[:, 0]) * (z - a[:, 2]) - (x - a[:, 0]) * (b[:, 2] - a[:, 2])) / area
    inside = (v >= 0) & (w >= 0) & (v + w <= 1)
    return float((a[:, 1] + v * (b[:, 1] - a[:, 1]) + w * (c[:, 1] - a[:, 1]))[inside].max()) * size if inside.any() else None


islands, trees = [], 0
for index, (s, side, count, big, color, up, balls) in enumerate(sites):
    entry, i = index < len(ENTRIES), int(s / STEP) % N
    low = BEND[i] * side > 0.0028  # Inside a turn, small trees leave the way ahead in sight.
    t = POS[(i + 1) % N] - POS[i - 1]
    t = t / np.linalg.norm(t)
    yaw = math.atan2(t[0], t[2]) - math.pi / 2  # Its long side follows the road.
    for off in (9.6, 8, 6.5) if entry else (luck.uniform(6.2, 9.2), 9.9, 4.8):
        depth = min(off - 1.3, 7 if entry else luck.uniform(4.4, 6.8))
        length = 10.7 if entry else luck.uniform(6.8, 8.4 if low else 9.5)
        x, _, z = lap.spot(s, side * (WIDTH[side][i] + off))
        if any(lap.around(x + u * length * t[0], z + u * length * t[2])[0] < (0.7 if u else 1) * depth + 1.5 or any(math.hypot(x + u * length * t[0] - a, z + u * length * t[2] - b) < depth + 1.5 + r for a, b, r in taken) for u in (-0.72, 0, 0.72)):
            continue
        if any(math.hypot(x - a, z - b) < (length + other) * 0.79 for a, b, other in islands):
            continue
        islands.append((x, z, length))
        name = f'cloud{(index * 2 + (index >> 2)) % 3}'
        size, thin = length / LONG[name], depth / DEEP[name]
        y = POS[i, 1] + (min(up, 0.6) if low else up) - 2.6 * size
        put(name, x, y, z, (size, size, thin), yaw)
        put(f'cloud{(index + 1) % 3}', x + 0.8 * t[0], y - 2.2 * size, z + 0.8 * t[2], (size * 0.62, size * 0.8, thin * 0.75), yaw + 0.3)
        first = {4: -0.64, 3: -0.51, 2: -0.31}[count]
        for j in range(count + (3 if balls else 0)):
            ball_ = j >= count
            along, across = ((j - count - 1) * 2.35, -side * depth * 0.5) if ball_ else ((first - j * first * 2 / (count - 1)) * length * 0.86, (0.36 if j % 2 else -0.18) * side * depth)
            dx, dz = along * t[0] + RIGHT[i, 0] * across, along * t[2] + RIGHT[i, 2] * across
            ground = top_of(name, 1, yaw, dx / size, dz / size)
            if ground is None:
                continue
            if ball_:
                put('bead', x + dx, y + ground * size + 0.5, z + dz, 1 + 0.2 * (j - count), tint=TOYS[(color + j) % 5])
                continue
            tall = big * (0.55 if low else 1) * (0.74, 1.12, 0.89, 0.62)[(j + color) % 4]
            if lap.around(x + dx, z + dz)[0] < tall * 4.2:
                continue
            put(f'tree{(color + j * 2) % 5}', x + dx, y + ground * size - 0.35, z + dz, tall, luck.uniform(0, 6.28))
            trees += 1
        break
say(len(islands), 'islands', trees, 'trees')

lap.gate(('pillar0', 'pillar1'), 'brick', 0xFFFFFF, 0x343973)
lap.finish('clouds-things', (0.78, 0.85, 1.0), 1.0, (1, 0.94, 0.84), 2.4, upright=True, buried=0.12, bounce=((1, 0.86, 0.95), 1.6))
