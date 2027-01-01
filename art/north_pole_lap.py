"""The snow, the road and the ice tunnels of the North Pole with their light already worked out, and the places of what stands on them,
which the game draws one by one (src/world/things.js).
blender -b -P art/north_pole_lap.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from lap import *

folder = sys.argv[sys.argv.index('--') + 1]
luck = random.Random(77)
lap = Lap(folder, 'northPole', 19.0, -0.6)
POS, RIGHT, WIDTH, N, STEP, FLOOR, HALF = lap.pos, lap.right, lap.width, lap.n, lap.step, lap.floor, lap.half
ribbon, grid, ground, put = lap.ribbon, lap.grid, lap.ground, lap.put
SNOW, SHADY, ICE, SEAM = C(0xF4F8FF), C(0xE4ECFC), [C(c) for c in (0x86BDF8, 0x9FD0FC, 0x72ABF0)], C(0xE2F1FF)
lumps = lambda x, y, z, size: noise.noise(Vector((x / size, y / size, z / size)))

# ---------- Land: it follows the height of the road ----------
def level(x, z):
    """The land beside the road is a little lower than it. Between two roads it goes down to the lower one, and far away to the floor."""
    dx, dz = x - POS[:, 0], z - POS[:, 2]
    gap = np.maximum(0, np.hypot(dx, dz) - np.where(dx * RIGHT[:, 0] + dz * RIGHT[:, 2] < 0, WIDTH[-1], WIDTH[1]))
    near = (gap + 2) ** -3
    mean = FLOOR + ((POS[:, 1] - 0.6 - FLOOR) * near).sum() / near.sum() * (1 - smoothstep(20, 110, gap.min()))
    return mean, (POS[:, 1] - 0.6 + gap * 0.5).min()


# ---------- Tunnels: where a loop passes over itself ----------
CROSSINGS = [(0.2615, 0.3918), (0.4776, 0.6079), (0.8211, 0.9514)]  # The same as NORTH_POLE_CROSSINGS in src/world/layouts.js.
INSIDE, OUTSIDE, HIGH, THICK, SQUARE = 21.3, 22.1, 9.7, 0.8, 2.8


def beside(low, x, z):
    """Meters to the middle of the lower road, and how many points past the crossing."""
    ids = (low + np.arange(-60, 61)) % N
    far = np.hypot(POS[ids, 0] - x, POS[ids, 2] - z)
    k = int(far.argmin())
    return far[k], k - 60


tunnels = []
for u, v in CROSSINGS:
    a, b = round(u * N), round(v * N)
    _, i, j = min((math.hypot(*(POS[x % N] - POS[y % N])[[0, 2]]), x % N, y % N) for x in range(a - 25, a + 26) for y in range(b - 25, b + 26))
    low, top = (i, j) if POS[i, 1] < POS[j, 1] else (j, i)
    reach = [0]
    for e in range(-45, 46):
        for side in (-1, -0.5, 0, 0.5, 1):
            k = (top + e) % N
            far, past = beside(low, *(POS[k] + RIGHT[k] * side * 20.8)[[0, 2]])
            if far < 20.8 + 1.5:
                reach.append(past)
    tunnels.append((low, top, low * STEP + min(reach) * STEP - 2.5, low * STEP + max(reach) * STEP + 2.5))
say('tunnels', [(round(a), round(b), round(b - a)) for _, _, a, b in tunnels])


def arch(s, wide, high, angle):
    """A point of the arch over the place s of the road. The angle goes from the left foot to the right one."""
    c, d = -math.cos(angle), math.sin(angle)
    p = lap.spot(s, math.copysign(abs(c) ** (2 / SQUARE), c) * wide, 0)
    return p + [0, high * max(0, d) ** (2 / SQUARE), 0]


def shell(first, last, wide, high, along, around, color, inward=False, rough=0.0):
    """along and around list the places of the points, from 0 to 1. Feet go down to the land."""
    rows = []
    for t in along:
        s = first + (last - first) * t
        row = [arch(s, wide, high, math.pi * a) for a in around]
        row = [[row[0][0], FLOOR - 0.2, row[0][2]], *row, [row[-1][0], FLOOR - 0.2, row[-1][2]]]
        rows.append(row[::-1] if inward else row)
    rows = np.array(rows)
    if rough:
        middle = np.array([lap.spot(first + (last - first) * t, 0, 2) for t in along])[:, None]
        way = rows - middle
        way /= np.linalg.norm(way, axis=2, keepdims=True)
        rows = rows + way * np.array([[lumps(*p, 5) * rough for p in row] for row in rows])[..., None]
    grid(rows, color, lambda r: int((first + (last - first) * along[r]) / STEP) % N // CHUNK)


def blocks(count, places):
    """Where the points of a row of blocks are: the same places inside each one."""
    return [(k + t) / count for k in range(count) for t in places] + [1.0]


def rope(path, r, chunk, color, rough=0.18, around=14):
    """A thick roll of snow along a path."""
    rows = []
    for i, p in enumerate(path):
        way = Vector(path[min(i + 1, len(path) - 1)]) - Vector(path[max(i - 1, 0)])
        way.normalize()
        side = way.cross(Vector((0, 1, 0)) if abs(way.y) < 0.9 else Vector((1, 0, 0))).normalized()
        if i and side.dot(before) < 0:
            side = -side
        before, up = side.copy(), side.cross(way)
        size = r * (1 + rough * lumps(*p, 2.2) * 2)
        rows.append([Vector(p) + (side * math.cos(a) + up * math.sin(a)) * size for a in (2 * math.pi * k / around for k in range(around + 1))])
    rows = np.array(rows)
    if np.cross(rows[1, 0] - rows[0, 0], rows[0, 1] - rows[0, 0]).dot(rows[0, 0] - np.array(path[0])) > 0:
        rows = rows[:, ::-1]
    grid(rows, lambda *_: color, lambda r: chunk)


over = {-1: {}, 1: {}}  # Where the wall of the upper road ends on the snow of a tunnel instead of on the land.
for low, top, first, last in tunnels:
    for side in (-1, 1):
        for e in range(-60, 61):
            k = (top + e) % N
            far, past = beside(low, *(POS[k] + RIGHT[k] * side * (WIDTH[side][k] + 0.9))[[0, 2]])
            if far < OUTSIDE and first < (low + past) * STEP < last:
                over[side][k] = POS[(low + past) % N, 1] + (HIGH + THICK) * max(0, 1 - (far / OUTSIDE) ** SQUARE) ** (1 / SQUARE) - 0.6
    long = last - first
    count = round(long / 3.2)
    along, around = blocks(count, (0, 0.07, 0.53)), blocks(16, (0, 0.05, 0.5, 0.55))

    def ice(r, c, m=len(around) - 1):
        """Blocks of ice with snow in the joints, each row moved by half a block."""
        row, c = r // 3, m - 1 - min(max(c - 1, 0), m - 1) + r // 3 % 2 * 2  # The shell seen from inside goes from right to left.
        return SEAM if r % 3 == 0 or c % 4 == 0 else ICE[(row * 7 + c // 4 * 5 + row * (c // 4) % 2) % 3]
    shell(first, last, INSIDE, HIGH, along, around, ice, inward=True)
    shell(first, last, OUTSIDE, HIGH + THICK, np.linspace(0, 1, round(long / 1.6)), np.linspace(0, 1, 40), lambda r, c: SNOW, rough=0.5)
    for end, out in ((first, -1), (last, 1)):
        ring = [arch(end + out * 0.2, (INSIDE + OUTSIDE) / 2 + 0.1, HIGH + THICK / 2, math.pi * a) for a in np.linspace(0, 1, 90)]
        feet = lambda p: [[p[0], h, p[2]] for h in (p[1] - 3, p[1] - 1.6, p[1] - 0.6)]
        chunk = int(end / STEP) % N // CHUNK
        rope([*(np.array(q) for q in feet(ring[0])), *ring, *(np.array(q) for q in feet(ring[-1])[::-1])], 1.15, chunk, SNOW)
        for n in range(26):  # Icicles.
            a = 0.13 + 0.74 * (n + luck.uniform(-0.25, 0.25)) / 25
            p, l, r = arch(end + out * 0.75, INSIDE - 0.1, HIGH - 0.3, math.pi * a), luck.uniform(0.7, 1.9), luck.uniform(0.16, 0.27)
            rim = [p + [math.cos(b) * r, 0, math.sin(b) * r] for b in (2 * math.pi * k / 7 for k in range(7))]
            belly = [p + [math.cos(b) * r * 0.62, -l * 0.55, math.sin(b) * r * 0.62] for b in (2 * math.pi * k / 7 for k in range(7))]
            faces = [f for k in range(7) for f in ((k, (k + 1) % 7, 7 + (k + 1) % 7), (k, 7 + (k + 1) % 7, 7 + k), (7 + k, 7 + (k + 1) % 7, 14))]
            ground.add([*rim, *belly, p - [0, l, 0]], faces, C(0xC4E2FF), chunk)
    # The strings of lights, and the light that they leave on the ice and on the road.
    strings = round(long / 7)
    for k in range(strings + 1):
        s = first + 0.8 + (long - 1.6) * k / strings
        for i in range(1, 24):
            p = arch(s, INSIDE - 0.25, HIGH - 0.25, math.pi * i / 24)
            put(f'arch{(i + k) % 4}', *p, 1)
        for d in (-10, 10):
            lap.lamp(lap.spot(s, d, 6), 0xB4C8FF, 210, 1.5)
        for d in (-1, 1):
            lap.lamp(lap.spot(s, d * 17.5, 4.5), (0xFF5A4A, 0xFFC04A, 0x4AE88A)[(k + d) % 3], 110, 1)

# ---------- Road ----------
ROAD = [C(c) for c in (0x6D7DAB, 0x6677A5)]
ribbon([(d, 0, False) for d in np.linspace(-HALF, HALF, 22)], lambda r, c: ROAD[(r >> 3) % 2] * (0.97 if (r * 3 + c * 5) % 11 == 0 else 1))
CURB = [C(0xE0283A), C(0xFFFFFF)]
for s in (-1, 1):
    order = lambda items: items if s > 0 else items[::-1]
    flip = lambda c, of: c if s > 0 else of - 1 - c
    ribbon(order([(s * HALF, 0.0, False), (s * (HALF + 0.12), 0.09, False), (s * (HALF + 0.9), 0.09, False), (s * (HALF + 1.05), -0.02, False)]), lambda r, c: CURB[(r >> 2) % 2])
    edge = WIDTH[s] + 0.2
    ribbon(order([(s * (HALF + 1.05 + (edge + 0.5 - HALF - 1.05) * t), -0.02, False) for t in np.linspace(0, 1, 8)]), lambda r, c: SHADY if (r >> 3) % 2 else SNOW)
    # Below the snow, blocks of ice hold the road up, as far as the land or the top of a tunnel.
    foot = POS + RIGHT * ((edge + 1.0) * s)[:, None]
    bottom = np.array([over[s].get(k, min(level(foot[k, 0], foot[k, 2])) - 1.2) for k in range(N)])
    top = POS[:, 1] - 0.9
    ribbon(order([(s * (edge + 0.5), -0.02, False), (s * (edge + 1.0), -0.25, False), (s * (edge + 1.1), -0.9, False)]), lambda r, c: SNOW)
    levels = [(s * (edge + 1.0), np.clip(FLOOR + h, bottom, np.maximum(bottom, top)), True) for h in np.arange(14.4, -1.7, -1.6)]
    ribbon(order(levels), lambda r, c: ICE[((r + (flip(c, 10) % 2) * 2) // 4 * 5 + flip(c, 10) * 7) % 3])
for k in range(8, N - 6, 8):
    ribbon([(-0.24, 0.03, False), (0.24, 0.03, False)], lambda r, c: C(0xFFF3C4), k, k + 4, paint=True)
lap.start(0xFFFFFF, 0x1C2447)
say('road', ground.count)

# ---------- A giant tree in the middle of each loop ----------
trees = []
for a, b in CROSSINGS:
    ids = [int(u * N) % N for u in np.arange(a + (b - a) * 0.2, b - (b - a) * 0.2, 0.001)]
    x, _, z = POS[ids].mean(0)
    clear, x, z = max((lap.around(x + i, z + k)[0], x + i, z + k) for i in range(-10, 11) for k in range(-10, 11))
    trees.append((x, z, max(3.2, min(6.4, clear - 1.6))))
say('trees', [(round(x), round(z), round(r, 1)) for x, z, r in trees])
away = lambda x, z: min(math.hypot(x - a, z - b) for a, b, _ in trees)

# ---------- What stands on the snow, and its soft hills ----------
taken = [(x, z, 11) for x, z, _ in trees]  # What stands on the land: x, z and radius.


def free(x, z, r, gap=1.0):
    return all(math.hypot(x - a, z - b) > r + q + gap for a, b, q in taken)


hills = []
while len(hills) < 46:
    x, z = luck.uniform(-330, 330), luck.uniform(-330, 330)
    if lap.around(x, z)[0] > 17 and away(x, z) > 24 and all(math.hypot(x - a, z - b) > 17 for a, b, *_ in hills):
        r = luck.uniform(11, 20)
        hills.append((x, z, r, r * luck.uniform(0.14, 0.26)))
HILLS = np.array(hills)


def rough(x, z):
    t = np.clip(1 - np.hypot(HILLS[:, 0] - x, HILLS[:, 1] - z) / HILLS[:, 2], 0, 1)
    return float((HILLS[:, 3] * t * t * (3 - 2 * t)).max()) + 0.35 * lumps(x, 0, z, 26)


CELL = 3.2  # The side of the squares of snow.
flats = []  # Where the snow is level under a thing: x, z, radius and height.


def height(x, z, gap=None):
    mean, most = level(x, z)
    y = mean + rough(x, z) * smoothstep(0, 12, lap.around(x, z)[0] if gap is None else gap)
    if flats:
        a, b, r, h = np.array(flats).T
        far = np.hypot(a - x, b - z) - r - CELL  # A whole square of snow more, or its slope would start under the thing.
        k = int(far.argmin())
        y += (h[k] - y) * (1 - smoothstep(0, 6, far[k]))
    return min(y, most)


def bumpy(x, z, r):
    """How much the height changes around a place."""
    around = [height(x + math.cos(a) * r, z + math.sin(a) * r) for a in np.arange(0, 6.28, 0.785)]
    return max(around) - min(around)


lap.bring('village')
for x, z, r in trees:
    y = height(x, z) - 0.3
    flats.append((x, z, r, y + 0.3))
    put('greatTree', x, y, z, (r / 5, 1, r / 5), 0.4)
    for k, tint in enumerate((0xFF8A6A, 0xFFD27A, 0x8AFFB0, 0x8AC8FF)):
        a = k * math.pi / 2 + 0.6
        at = x + math.cos(a) * (r + 2), z + math.sin(a) * (r + 2)
        lap.lamp((at[0], max(y, height(*at)) + 3.7, at[1]), tint, 150, 1)
ROOM = {'house': 5.9, 'pine': 2.9, 'reindeer': 2.2, 'snowman': 2.3}
FEET = {'house': 4.6, 'pine': 0.6, 'reindeer': 0.9, 'snowman': 1.2}  # The part that touches the snow.
KINDS, stood, counts = ['house', 'pine', 'reindeer', 'house', 'snowman', 'pine'], [], dict.fromkeys(ROOM, 0)


def stand(kind, x, y, z, size, yaw):
    n = counts[kind]
    counts[kind] += 1
    name = {'house': f'house{n % 3}', 'pine': f'pine{n % 2}', 'reindeer': f'reindeer{int(n % 4 == 0)}', 'snowman': 'snowman'}[kind]
    taken.append((x, z, ROOM[kind] * size))
    stood.append((name, kind, x, y, z, size, yaw))


i = 0
for s in np.arange(9, lap.length - 4, 17):
    for side in (-1, 1):
        kind = KINDS[(i * 5 + (i >> 2)) % 6]
        i += 1
        for attempt in range(26):
            size = {'house': luck.uniform(0.95, 1.12), 'pine': luck.uniform(1.1, 1.6), 'reindeer': luck.uniform(1.15, 1.4), 'snowman': luck.uniform(1, 1.25)}[kind]
            r, at = ROOM[kind] * size, s + luck.uniform(-5, 5)
            k = int(at / STEP) % N
            x, _, z = lap.spot(at, side * (WIDTH[side][k] + r + 2.6 + luck.uniform(0, 5)))
            if lap.around(x, z)[0] > r + 1.4 and free(x, z, r) and away(x, z) > 17:
                y = min(height(x, z), *(level(x + math.cos(a) * d, z + math.sin(a) * d)[1] for d in (r, r + CELL * 1.4) for a in np.arange(0, 6.28, 0.52)))  # As low as the snow has to be around it.
                if POS[k, 1] - y > (1.6 if attempt < 14 else 2.6) or bumpy(x, z, r) > (2 if attempt < 14 else 3.5):
                    continue  # The player would not see it, or it is on a slope.
                if any(abs(h - y) > 0.7 and math.hypot(x - a, z - b) < r + q + CELL * 2 for a, b, q, h in flats):
                    continue  # The level snow of the two would cut each other.
                t = POS[(k + 1) % N] - POS[k - 1]
                facing = math.atan2(-t[0], -t[2]) - side * math.pi / 2  # To the road.
                flats.append((x, z, r, y))
                yaw = {'house': facing + side * 0.75, 'pine': luck.random() * 6, 'reindeer': facing + luck.uniform(-0.9, 0.9), 'snowman': facing + side * 0.8}[kind]  # A little toward the karts that arrive.
                stand(kind, x, y - 0.15, z, size, yaw)
                break
wild = 0
while wild < 120:
    x, z = luck.uniform(-260, 260), luck.uniform(-260, 260)
    kind = 'pine' if wild % 12 else 'reindeer'
    size = luck.uniform(1.3, 2.5) if wild % 12 else 1.3
    r = ROOM[kind] * size
    if lap.around(x, z)[0] > max(9, r + 3) and away(x, z) > 17 and free(x, z, r):
        stand(kind, x, height(x, z) - 0.2, z, size, luck.random() * 6)
        wild += 1


def drawn(x, z):
    """The height of the snow as its squares draw it, each one of two triangles."""
    u, v = (x + 340) / CELL, (z + 340) / CELL
    b, a = math.floor(u), math.floor(v)
    u, v = u - b, v - a
    one, two, three, four = (height((b + i) * CELL - 340, (a + k) * CELL - 340) for i, k in ((0, 0), (1, 0), (1, 1), (0, 1)))
    return one + (two - one) * u + (three - two) * v if u >= v else one + (four - one) * v + (three - four) * u


sunk = dict.fromkeys(ROOM, 0)
for name, kind, x, y, z, size, yaw in stood:
    r = FEET[kind] * size
    edge = [drawn(x + math.cos(t) * r, z + math.sin(t) * r) for t in np.arange(0, 6.28, 0.4)]
    sunk[kind] = max(sunk[kind], round(float(max(edge) - min(edge)), 2))
    y = min(edge) - 0.12
    put(name, x, y, z, size, yaw)
    if kind == 'house':  # The light of the windows, above the snow even where it goes up in front of them.
        a, b = x + math.sin(yaw) * 5.2 * size, z + math.cos(yaw) * 5.2 * size
        lap.lamp((a, max(y, *(height(a + i, b + k) for i in (-2, 0, 2) for k in (-2, 0, 2))) + 2.6 * size, b), 0xFFBE66, 75, 0.7)
say('standing', counts, 'most slope under them', sunk)
lap.land(lambda x, z: SNOW * (0.985 if lumps(x, 3, z, 19) > 0.1 else 1), height, cell=CELL)
say('land', ground.count)
for i in range(30):  # Mountains.
    a, r, l = i / 30 * 6.283 + luck.random() * 0.15, luck.uniform(345, 400), luck.uniform(42, 68)
    put(f'peak{i % 3}', math.cos(a) * r, FLOOR - 2, math.sin(a) * r, (l, l * luck.uniform(0.8, 1.35), l), luck.random() * 6)

# The snow along the edge of the track, with a lamp on every other pile.
for s in (-1, 1):
    wall = POS + RIGHT * ((WIDTH[s] + 0.5) * s)[:, None]
    along = np.r_[0, np.cumsum(np.linalg.norm(np.roll(wall, -1, 0) - wall, axis=1))]
    total = round(along[-1] / 4)
    for n in range(total):
        d = n / total * along[-1]
        i = min(N - 1, int(np.searchsorted(along, d, 'right') - 1))
        way = wall[(i + 1) % N] - wall[i]
        p = wall[i] + way * (d - along[i]) / (along[i + 1] - along[i])
        yaw = math.atan2(way[0], way[2])
        put('bank', p[0], p[1] - 0.05, p[2], (1, 0.9 + 0.2 * (n * 7 % 5) / 4, 1), yaw + (math.pi if n % 2 else 0))
        if n % 2:
            put(f'bulb{(n >> 1) % 4}', p[0], p[1] - 0.1, p[2], 1, yaw)
for low, _, first, last in tunnels:  # Where no snow falls: the middle, the way of the road and half of the length.
    middle, way = lap.spot((first + last) / 2, 0, 0), lap.spot(last, 0, 0) - lap.spot(first, 0, 0)
    way /= np.linalg.norm(way)
    lap.standing.setdefault('tunnels', []).append([round(float(v), 3) for v in (*middle, way[0], way[2], (last - first) / 2)])
lap.gate('canePost', 'brick', 0xFFFFFF, 0xE0283A)
json.dump({'taken': [[float(v) for v in t] for t in taken], 'tunnels': [[float(a), float(b)] for *_, a, b in tunnels]}, open(f'{folder}/northPole-check.json', 'w'))


def sheltered(points):
    """The points inside a tunnel, where many small lamps leave stains and nothing gives a clear shade."""
    out = np.zeros(len(points), bool)
    for low, _, first, last in tunnels:
        line = np.array([lap.spot(s, 0, 0) for s in np.arange(first + 1, last - 1, 2)])
        near = np.min([np.hypot(points[:, 0] - x, points[:, 2] - z) for x, _, z in line], 0)
        out |= (near < INSIDE + 0.3) & (points[:, 1] < line[:, 1].mean() + HIGH + 0.3)
    return out


lap.finish('northPole-things', (0.5, 0.64, 1.0), 0.85, (0.86, 0.92, 1.0), 2.6, upright=True, darkest=0.6, calm=sheltered, buried=0.2)
