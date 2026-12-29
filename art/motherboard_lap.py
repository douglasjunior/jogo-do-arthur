"""The road of the Gamer Circuit and the board under it with their light already worked out, and the places of what stands on them, which
the game draws one by one (src/world/things.js). motherboard_places.json says where each part stands.
blender -b -P art/motherboard_lap.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from lap import *
from scenery import RAINBOW, PULSE

folder = sys.argv[sys.argv.index('--') + 1]
lap = Lap(folder, 'motherboard', 19.0, -2.4)
POS, RIGHT, WIDTH, N, STEP, FLOOR, HALF = lap.pos, lap.right, lap.width, lap.n, lap.step, lap.floor, lap.half
ribbon, ground, put = lap.ribbon, lap.ground, lap.put
PLACES = json.load(open(f'{os.path.dirname(os.path.abspath(__file__))}/motherboard_places.json'))
GOLD, INK, IVORY = C(0xFFC02E), C(0x1B2430), C(0xFFF0CF)


def between(a, b, t):
    """A color between two, mixed as on a screen."""
    return C(sum(round((a >> s & 255) * (1 - t) + (b >> s & 255) * t) << s for s in (16, 8, 0)))


# ---------- Road: large plates ----------
TILES, ACROSS = [0x35506A, 0x324C66, 0x38536D, 0x344E68], 21
ribbon([(d, 0, False) for d in np.linspace(-HALF, HALF, ACROSS + 1)], lambda r, c: C(TILES[((r >> 4) * 3 + c // 7 * 5) % 4]))
SLOTS = round(N / 44)  # Memory slots in a row, blue and turquoise in turns, make the wall.
WALLS = [(C(0x12B4A9), C(0x3FE0D2)), (C(0x1F6DFF), C(0x4C90FF))]


def slot(r):
    """Which slot of the wall is at a point, and how many points after its start."""
    place = r * SLOTS / N
    return int(place), (place % 1) * N / SLOTS


for s in (-1, 1):
    order = lambda items: items if s > 0 else items[::-1]
    flip = lambda c, of: c if s > 0 else of - 1 - c
    ribbon(order([(s * HALF, 0.0, False), (s * (HALF + 0.12), 0.09, False), (s * (HALF + 0.9), 0.09, False), (s * (HALF + 1.05), -0.02, False)]), lambda r, c: GOLD if r % 5 < 4 else C(0x0F7A4C))
    edge = WIDTH[s]
    ribbon(order([(s * (HALF + 1.0 + (edge - HALF - 1.0) * t), -0.02, False) for t in np.linspace(0, 1, 8)]), lambda r, c: C(0x1BA868) if (r >> 3) % 2 else C(0x179C5F))
    for share in (0.34, 0.42, 0.5):  # Paler traces that follow the wall.
        middle = HALF + 1.4 + (edge - HALF - 1.4) * share
        ribbon(order([(s * (middle - 0.17), 0.015, False), (s * (middle + 0.17), 0.015, False)]), lambda r, c: C(0x57E3A2), paint=True)

    def wall(r, c):
        number, since = slot(r)
        k = flip(c, 8)
        if since < 3:
            return IVORY
        if k == 5:
            return GOLD if r % 2 else INK  # The contacts inside the slot.
        return WALLS[number % 2][1 if k in (3, 4) else 0] * (0.86 if k < 1 else 1)
    ribbon(order([(s * (edge + d), y, False) for d, y in ((0, -0.04), (0.03, 0.36), (0.06, 1.12), (0.12, 1.36), (0.28, 1.48), (0.5, 1.5), (0.98, 1.5), (1.0, 1.42), (1.0, 1.3))]), wall)
    # A bar of light on the lip of the wall, that the rainbow crosses.
    lap.glow('glow', order([(s * (edge + d), y, False) for d, y in ((0.98, 1.46), (1.0, 1.98), (1.12, 2.13), (1.3, 2.18), (1.52, 2.13), (1.64, 1.98), (1.66, 1.38))]), lambda i: i / N * round(lap.length / 70), RAINBOW)
    foot = np.minimum(POS[:, 1] - 1.0, FLOOR + 0.5)
    ribbon(order([(s * (edge + 1.62), 1.42, False), (s * (edge + 1.86), 1.36, False), (s * (edge + 1.95), 1.1, False), (s * (edge + 1.98), -0.6, False), (s * (edge + 2.05), foot, True), (s * (edge + 2.1), FLOOR - 0.3, True)]), lambda r, c: IVORY if slot(r)[1] < 3 else WALLS[slot(r)[0] % 2][0])
for k in range(8, N - 6, 8):
    ribbon([(-0.24, 0.03, False), (0.24, 0.03, False)], lambda r, c: IVORY, k, k + 4, paint=True)
lap.start(0xFFFFFF, 0x1D2B3A)


# ---------- Gold traces painted along both edges, that change lanes at 45 degrees and carry pulses of light ----------
# They stay faint, so that nobody takes them for lines of the road, and leave the starting places clear.
def lane(at):
    u = at % 150
    return np.clip(u - 40, 0, 2.4) - np.clip(u - 112, 0, 2.4)


ALONG, FIRST, LAST, FAINT = np.arange(N) * STEP, math.ceil(14 / STEP), int((lap.length - 58) / STEP), between(0x35506A, 0xFFC83D, 0.4)
PERIOD = round(lap.length / 125)  # The picture of the lamps has two pulses in 125 meters, and moves as fast as a kart.
for s in (-1, 1):
    for k in (-1, 0, 1):
        d = s * (HALF * 0.86 + k * 0.8 - lane(ALONG + k * 0.33 + (75 if s > 0 else 0)))
        ribbon([(d - 0.15, 0.035, False), (d + 0.15, 0.035, False)], lambda r, c: FAINT, FIRST, LAST, paint=True)
        lap.glow('pulse', [(d - 0.17, 0.075, False), (d + 0.17, 0.075, False)], lambda i, k=k: i / N * PERIOD + k * 0.045 + (0.25 if s > 0 else 0), PULSE, FIRST, LAST)
        for i in range(40 + k * 4, N - 60, 104):  # A gold contact on the way.
            rim = [lap.spot(i * STEP + math.sin(a) * r, d[i] + math.cos(a) * r, 0.045) for r in (0.24, 0.62) for a in (2 * math.pi * q / 18 for q in range(18))]
            lap.paint.add(rim, [f for q in range(18) for f in ((q, 18 + q, 18 + (q + 1) % 18), (q, 18 + (q + 1) % 18, (q + 1) % 18))], FAINT, i // CHUNK)
say('road', ground.count)

# The board is flat, and its drawing is a picture that the game lays on it.
lap.land(lambda x, z: np.ones(3), lambda x, z: 0, 440, 4)
say('board', ground.count)

# ---------- What stands on it ----------
lap.bring('computer')
for name, places in PLACES.items():
    if name == 'arch':
        for x, z, left, right, yaw in places:
            middle = (left + right) / 2
            put('arch', x + math.cos(yaw) * middle, FLOOR, z - math.sin(yaw) * middle, ((right - left) / 100, 1, 1), yaw)
    else:
        for x, z, size, yaw in places:
            put(name, x, FLOOR, z, size, yaw)


def fans(x, z, yaw, places):
    """The blades, which the game turns: where each fan is on its landmark, its radius and where it looks."""
    spin = np.array(Matrix.Rotation(yaw, 3, 'Y'))
    for at, r, look in places:
        spot = np.array(at) @ spin.T + [x, FLOOR, z]
        lap.shade('rotor', *spot, r / 10, yaw + look)
        lap.standing.setdefault('rotor', []).append([round(float(v), 3) for v in (*spot, r / 10, yaw + look)])


put('processor', 0, FLOOR, 0, 1, -0.62)
fans(0, 0, -0.62, [((0, 33, 15.4), 19, 0), ((0, 33, -15.4), 19, math.pi)])
put('graphicsCard', -150, FLOOR, 212, 1, 1.8)
fans(-150, 212, 1.8, [((x, 21, 5.6), 11.6, 0) for x in (-31, 0, 31)])
for i in range(4):
    put('blueBank' if i % 2 else 'aquaBank', 135 + i * 6 - 9, FLOOR, 205 + i * 13 - 19.5)
put('backPanel', 8, FLOOR, -398)
put('battery', -150, FLOOR, -178, 1, 0.5)

# An ivory clip where two slots of the wall meet.
for s in (-1, 1):
    for n in range(SLOTS):
        i = int(n * N / SLOTS + 1.5)
        p, t = POS[i] + RIGHT[i] * (WIDTH[s][i] + 1.02) * s, POS[(i + 1) % N] - POS[i - 1]
        put('latch', *p, (1.05, 1, 1.1), math.atan2(t[0], t[2]))
lap.gate('gateTower', 'brick', 0xFFFFFF, 0x1D2B3A)
lap.finish('motherboard-things', (0.86, 0.97, 1.0), 0.95, (1, 0.96, 0.88), 2.9, upright=True, darkest=0.42)
