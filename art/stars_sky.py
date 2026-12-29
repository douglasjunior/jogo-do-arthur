"""The sky of the stars lap as one picture of everything around: dusk, dust over the horizon, a nebula, eight worlds and the sun.
blender -b -P art/stars_sky.py -- folder width"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from toolbox import *
import numpy as np

folder, WIDE = sys.argv[sys.argv.index('--') + 1], int(sys.argv[sys.argv.index('--') + 2])
HIGH = WIDE // 2
SUN, _ = sun_of('stars')
rgb = lambda c: np.array([(c >> s & 255) / 255 for s in (16, 8, 0)], 'f')
HAZE, EMBER, STEEL, NAVY = rgb(0x8C6A62), rgb(0xD98A4E), rgb(0x4A5574), rgb(0x0D132E)
PIXEL = 2 * math.pi / WIDE

# The middle of the picture looks along +x.
around, up = np.meshgrid(((np.arange(WIDE) + 0.5) / WIDE - 0.5) * 2 * np.pi, (0.5 - (np.arange(HIGH) + 0.5) / HIGH) * np.pi)
around, up = around.astype('f'), up.astype('f')
X, Y, Z = np.cos(around) * np.cos(up), np.sin(up), np.sin(around) * np.cos(up)


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mixed(a, b, t):
    return a + (b - a) * np.asarray(t)[..., None]


def cloud(x, y, z):
    """Smooth noise from 0 to 1."""
    def dice(a, b, c):
        n = np.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453
        return n - np.floor(n)
    i, j, k = (np.floor(v).astype('d') for v in (x, y, z))
    u, v, w = ((lambda t: t * t * (3 - 2 * t))(a - b) for a, b in ((x, i), (y, j), (z, k)))
    lerp = lambda a, b, t: a + (b - a) * t
    face = lambda c: lerp(lerp(dice(i, j, c), dice(i + 1, j, c), u), lerp(dice(i, j + 1, c), dice(i + 1, j + 1, c), u), v)
    return lerp(face(k), face(k + 1), w)


# ---------- Dusk ----------
to_sun = np.arccos(np.clip(X * SUN.x + Y * SUN.y + Z * SUN.z, -1, 1))
side = np.exp(-(np.arccos(np.clip((X * SUN.x + Z * SUN.z) / np.maximum(1e-4, np.hypot(X, Z) * math.hypot(SUN.x, SUN.z)), -1, 1)) / 0.75) ** 2)  # How much the horizon belongs to the sun.
sky = mixed(np.broadcast_to(HAZE, (HIGH, WIDE, 3)), EMBER, smooth(Y, 0, 0.05))
sky = mixed(sky, STEEL, smooth(Y, 0.035, 0.24))
sky = mixed(sky, NAVY, smooth(Y, 0.2, 0.55))
sky = mixed(sky, rgb(0xFF9A45), side * smooth(Y, 0.0, 0.05) * (1 - smooth(Y, 0.06, 0.3)) * 0.75)
band = np.exp(-(((Y - 0.34 - 0.2 * X + 0.12 * Z) * 3.2) ** 2)) * smooth(Y, 0.05, 0.22)
glow = smooth(0.55 * cloud(X * 3.6, Y * 3.6, Z * 3.6) + 0.3 * cloud(X * 7.6, Y * 7.6, Z * 7.6) + 0.15 * cloud(X * 15.5, Y * 15.5, Z * 15.5), 0.34, 0.85) * band * 0.85
hue = smooth(cloud(X * 2.2 + 5, Y * 2.2 + 5, Z * 2.2 + 5), 0.35, 0.65)
sky += np.stack([0.04 + 0.34 * hue, 0.2 - 0.06 * hue, 0.3 - 0.18 * hue], -1) * glow[..., None]

# ---------- Stars ----------
luck = random.Random(97)
for howmany, radius, bright in ((1300, 0.0014, 0.75), (190, 0.0024, 0.9), (26, 0.0038, 1)):
    for _ in range(howmany):
        y, a = luck.uniform(0.04, 1), luck.uniform(-math.pi, math.pi)
        light = bright * (0.55 + 0.45 * luck.random()) * smoothstep(0.03, 0.2, y)
        color = np.array(luck.choice([(1, 1, 1), (1, 1, 1), (0.66, 0.84, 1), (1, 0.92, 0.66), (1, 0.72, 0.88)]))
        e = math.asin(y)
        row, column, tall, wide = (0.5 - e / math.pi) * HIGH, (a / 2 / math.pi + 0.5) * WIDE, radius / PIXEL, radius / PIXEL / max(0.05, math.cos(e))
        rows = np.arange(max(0, int(row - tall * 4)), min(HIGH, int(row + tall * 4) + 2))
        columns = np.arange(int(column - wide * 4), int(column + wide * 4) + 2)
        far = np.hypot((rows[:, None] + 0.5 - row) / tall, (columns[None] + 0.5 - column) / wide)
        shape = np.clip(1.25 - far, 0, 1) + 0.28 * np.exp(-far * 1.6) * (far < 4)
        sky[rows[:, None], columns[None] % WIDE] += (color * light * shape[..., None]).astype('f')


# ---------- The sun and the worlds ----------
class Disk:
    """What is seen around a place of the sky. x and y go from the middle to the edge of the world, that is at 1."""

    def __init__(self, middle, radius, reach):
        m = Vector(middle).normalized()
        right = m.cross(Vector((0, 1, 0))).normalized()
        above = right.cross(m)
        e, a, far = math.asin(m.y), math.atan2(m.z, m.x), radius * reach * 1.1
        rows = slice(max(0, int((0.5 - (e + far) / math.pi) * HIGH)), min(HIGH, int((0.5 - (e - far) / math.pi) * HIGH) + 1))
        wide = min(math.pi, far / math.cos(min(1.4, abs(e) + far)))
        columns = np.arange(int((a - wide) / 2 / math.pi * WIDE + WIDE / 2), int((a + wide) / 2 / math.pi * WIDE + WIDE / 2)) % WIDE
        self.at = np.ix_(np.arange(HIGH)[rows], columns)
        d = [v[self.at] for v in (X, Y, Z)]
        ahead = sum(v * q for v, q in zip(d, m))
        self.x, self.y = (np.where(ahead > 0.1, sum(v * q for v, q in zip(d, axis)) / ahead / radius, 9) for axis in (right, above))
        self.r, self.soft, self.up = np.hypot(self.x, self.y), PIXEL / radius * 0.8, d[1]
        self.n = np.stack([self.x, self.y, np.sqrt(np.clip(1 - self.r ** 2, 0, 1))], -1)
        toward = np.array([SUN.dot(right), SUN.dot(above)])
        toward = toward / np.linalg.norm(toward) * 0.8 if np.linalg.norm(toward) > 1e-4 else toward
        self.light = np.array([*toward, 0.5]) / math.hypot(*toward, 0.5)  # The bright side always looks at the sun.

    def halo(self, tint, how=0.4, falls=6.0):
        sky[self.at] += (np.array(tint) * (np.exp(-np.maximum(0, self.r - 1) * falls) * how * (self.r >= 1))[..., None]).astype('f')

    def paint(self, tint, cover):
        sky[self.at] = mixed(sky[self.at], np.asarray(tint, 'f'), cover)

    def round(self):
        return 1 - smooth(self.r, 1 - self.soft, 1 + self.soft)

    def shaded(self, skin, normal=None):
        n = self.n if normal is None else normal
        lit = np.clip((n * self.light).sum(-1), 0, 1)
        return mixed(skin * np.array([0.42, 0.3, 0.6]), skin, smooth(lit, 0, 0.7)) + np.array([0.32, 0.14, 0.34]) * ((1 - self.n[..., 2]) ** 3 * (0.35 + 0.65 * smooth(lit, 0, 0.5)))[..., None]

    def veiled(self, color):
        """The dusty air covers what hangs low."""
        return mixed(color, HAZE, 0.45 * (1 - smooth(self.up, 0, 0.11)))


def place(yaw, up_):
    a, b = math.radians(yaw), math.radians(up_)
    return math.sin(a) * math.cos(b), math.sin(b), math.cos(a) * math.cos(b)


C = lambda *c: np.array(c, 'f')
# The sun is a world of slow fire, drawn with the same swirls as the planets.
sky += (C(1, 0.5, 0.18) * (0.5 * np.exp(-np.maximum(0, to_sun - 0.08) * 9))[..., None]).astype('f')
sky += (C(1, 0.75, 0.4) * (0.4 * np.exp(-np.maximum(0, to_sun - 0.08) * 30))[..., None]).astype('f')
d = Disk(SUN, 0.082, 2.2)
flow = d.y * 0.9 + d.x * 0.22 + 0.12 * np.sin(d.x * 4.2 + d.y * 3) + 0.05 * np.sin(d.x * 11 - d.y * 8)
fire = mixed(C(1, 0.76, 0.34), C(1, 0.9, 0.56), smooth(np.sin(flow * 9), -0.35, 0.35))
fire = mixed(fire, C(1, 0.98, 0.82), smooth(np.sin(flow * 6 + 1.4), 0.55, 0.85))
fire = mixed(fire, C(1, 0.55, 0.2), smooth(d.r, 0.62, 1.02) * 0.85)
d.paint(fire, d.round())


def small_world(yaw, up_, radius, tint, stripe, stripes):
    d = Disk(place(yaw, up_), radius, 1.8)
    d.halo(C(*tint) * 0.35)
    d.paint(d.shaded(mixed(C(*tint), C(*stripe), smooth(np.sin((d.y + 0.25 * d.x) * stripes), 0.2, 0.7))), d.round() * 0.85)


small_world(22, 14, 0.026, (0.98, 0.72, 0.56), (1, 0.88, 0.74), 7)
small_world(64, 27, 0.015, (0.66, 0.9, 0.92), (0.9, 0.98, 1), 4)
small_world(172, 13, 0.022, (0.78, 0.68, 0.98), (0.95, 0.75, 0.9), 9)
small_world(-104, 28, 0.018, (0.99, 0.66, 0.74), (0.99, 0.66, 0.74), 1)
small_world(-12, 31, 0.012, (0.94, 0.95, 0.82), (0.8, 0.86, 0.72), 5)

# A turquoise giant with swirling weather and one great storm.
d = Disk(place(-50, 18), 0.096, 1.9)
d.halo(C(0.2, 0.6, 0.7))
sx, sy = d.x - 0.24, d.y + 0.26
eye, turn_ = np.hypot(sx, sy * 1.55), np.arctan2(sy, sx)
flow = d.y * 0.95 - d.x * 0.3 + 0.11 * np.sin(d.x * 5 + d.y * 3) + 0.05 * np.sin(d.x * 13 - d.y * 7) + 0.16 * np.exp(-eye * 4) * np.sin(turn_ * 2)
skin = mixed(C(0.12, 0.62, 0.68), C(0.45, 0.88, 0.76), smooth(np.sin(flow * 12), -0.3, 0.3))
skin = mixed(skin, C(0.86, 0.99, 0.9), smooth(np.sin(flow * 7 + 2), 0.6, 0.9))
skin = mixed(skin, C(0.16, 0.32, 0.66), smooth(np.abs(flow), 0.55, 0.85))
skin = mixed(skin, mixed(C(1, 0.97, 0.88), C(1, 0.68, 0.6), 0.5 + 0.5 * np.sin(turn_ * 2 + eye * 30)), 1 - smooth(eye, 0.24, 0.36))
d.paint(d.veiled(d.shaded(skin)), d.round())

# A rusty coral world full of craters, whose walls catch the light.
d = Disk(place(-142, 19), 0.068, 1.9)
d.halo(C(0.6, 0.3, 0.25))
skin = mixed(C(0.96, 0.52, 0.42), C(0.99, 0.7, 0.46), smooth(np.sin(d.x * 4 + 1.7 * np.sin(d.y * 5)), -0.4, 0.5))
skin = mixed(skin, C(0.7, 0.34, 0.45), smooth(np.sin(d.y * 4 - d.x * 2 + 1), 0.45, 0.8) * 0.7)
normal = d.n.copy()
for middle, wide in (((-0.4, 0.3, 0.8), 0.3), ((0.35, -0.1, 0.9), 0.2), ((-0.15, -0.55, 0.75), 0.24), ((0.45, 0.55, 0.65), 0.17), ((0, 0.12, 1), 0.1), ((-0.7, -0.15, 0.6), 0.16), ((0.75, -0.45, 0.45), 0.2)):
    m = np.array(middle) / np.linalg.norm(middle)
    away = np.linalg.norm(d.n - m, axis=-1) / wide
    slope_ = smooth(away, 0.55, 0.9) * (1 - smooth(away, 0.9, 1.0)) - 0.7 * smooth(away, 0.95, 1.05) * (1 - smooth(away, 1.05, 1.3))
    normal -= ((d.n - m) / wide) * slope_[..., None] * 0.9
    skin = skin * (1 - 0.2 * (1 - smooth(away, 0.75, 0.95)))[..., None]
d.paint(d.veiled(d.shaded(skin, normal / np.linalg.norm(normal, axis=-1, keepdims=True))), d.round())

# The ringed planet, behind the podium.
d = Disk(place(111, 7.5), 0.128, 2.6)
d.halo(C(0.45, 0.24, 0.4))
qx, qy = d.x * 0.956 + d.y * 0.292, d.y * 0.956 - d.x * 0.292
ring = np.hypot(qx, qy / 0.27)
soft = d.soft * 2.4
inside = smooth(ring, 1.34 - soft, 1.34 + soft) * (1 - smooth(ring, 2.12 - soft, 2.12 + soft)) * (1 - 0.85 * (smooth(ring, 1.77 - soft, 1.77 + soft) - smooth(ring, 1.86 - soft, 1.86 + soft)))
color = mixed(C(1, 0.87, 0.72), C(0.62, 0.86, 0.94), smooth(ring, 1.5, 2)) * (0.92 + 0.08 * np.sin(ring * 34))[..., None]
d.paint(color, inside * 0.9 * (qy > 0))
lat = qy + 0.1 * qx * qx + 0.05 * np.sin(qx * 6 + qy * 9)
skin = mixed(C(1, 0.72, 0.66), C(1, 0.88, 0.7), smooth(np.sin(lat * 11), -0.2, 0.2))
skin = mixed(skin, C(0.74, 0.66, 0.96), smooth(np.sin(lat * 6 + 1.3), 0.35, 0.75))
skin = mixed(skin, C(0.6, 0.88, 0.9), smooth(lat, 0.55, 0.8))
d.paint(d.veiled(d.shaded(skin)), d.round())
d.paint(color, inside * 0.95 * (qy <= 0))

# ---------- Long banks of dust, in front of everything ----------
bank = np.sin(X * 5 + Z * 3) * 0.012 + np.sin(Z * 11 - X * 7) * 0.007
dust = mixed(HAZE * 0.76, rgb(0xE07A3A), side * 0.75)
sky = mixed(sky, dust, (1 - smooth(np.abs(Y - 0.075 - bank), 0.004, 0.02)) * 0.45)
sky = mixed(sky, dust * 1.05, (1 - smooth(np.abs(Y - 0.13 + bank), 0.002, 0.012)) * 0.4)
sky = mixed(sky, dust * 1.1, (1 - smooth(np.abs(Y - 0.185 - bank * 0.6), 0.001, 0.007)) * 0.35 * (0.3 + 0.7 * side))
sky = mixed(sky, HAZE, 1 - smooth(Y, -0.02, 0.012))  # The ground ends in the color of the air.

picture = bpy.data.images.new('sky', WIDE, HIGH, float_buffer=False)
picture.pixels.foreach_set(np.concatenate([np.clip(sky[::-1], 0, 1), np.ones((HIGH, WIDE, 1))], -1).astype('f').ravel())
picture.filepath_raw, picture.file_format = f'{folder}/stars-sky.png', 'PNG'
picture.save()
