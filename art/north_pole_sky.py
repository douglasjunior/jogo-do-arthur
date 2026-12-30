"""The sky of the North Pole as one picture of everything around: a clear night, small stars, the glow of the northern lights and a moon
of chalk. The curtains of the lights and the large stars move, so the game draws them (src/world/winter.js).
blender -b -P art/north_pole_sky.py -- folder width"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from toolbox import *
import numpy as np

folder, WIDE = sys.argv[sys.argv.index('--') + 1], int(sys.argv[sys.argv.index('--') + 2])
HIGH = WIDE // 2
MOON, _ = sun_of('northPole')
rgb = lambda c: np.array([(c >> s & 255) / 255 for s in (16, 8, 0)], 'f')
AIR, LOW, HIGH_BLUE, TOP = rgb(0x4465B0), rgb(0x3054A6), rgb(0x16296E), rgb(0x080E38)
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


# ---------- Night ----------
sky = mixed(np.broadcast_to(AIR, (HIGH, WIDE, 3)), LOW, smooth(Y, 0.0, 0.16))
sky = mixed(sky, HIGH_BLUE, smooth(Y, 0.08, 0.46))
sky = mixed(sky, TOP, smooth(Y, 0.36, 0.95))
to_moon = np.arccos(np.clip(X * MOON.x + Y * MOON.y + Z * MOON.z, -1, 1))
# The green that the northern lights leave behind them, low and wide.
for middle, wide, height, tint in ((0.95, 0.9, 0.27, (0.05, 0.34, 0.27)), (-2.75, 0.8, 0.3, (0.05, 0.3, 0.34)), (2.75, 0.7, 0.24, (0.16, 0.12, 0.36))):
    away = np.angle(np.exp(1j * (around - middle)))
    sky += np.array(tint, 'f') * (np.exp(-(away / wide) ** 2) * np.exp(-((Y - height) / 0.13) ** 2) * 0.75)[..., None]

# ---------- Stars ----------
luck = random.Random(77)
for howmany, radius, bright in ((900, 0.0014, 0.7), (150, 0.0026, 0.9)):
    for _ in range(howmany):
        y, a = luck.uniform(0.1, 1), luck.uniform(-math.pi, math.pi)
        light = bright * (0.5 + 0.5 * luck.random()) * smoothstep(0.08, 0.35, y)
        color = np.array(luck.choice([(1, 1, 1), (1, 1, 1), (0.74, 0.86, 1), (1, 0.94, 0.74)]))
        e = math.asin(y)
        row, column, tall, wide = (0.5 - e / math.pi) * HIGH, (a / 2 / math.pi + 0.5) * WIDE, radius / PIXEL, radius / PIXEL / max(0.05, math.cos(e))
        rows = np.arange(max(0, int(row - tall * 4)), min(HIGH, int(row + tall * 4) + 2))
        columns = np.arange(int(column - wide * 4), int(column + wide * 4) + 2)
        far = np.hypot((rows[:, None] + 0.5 - row) / tall, (columns[None] + 0.5 - column) / wide)
        shape = np.clip(1.25 - far, 0, 1) + 0.25 * np.exp(-far * 1.6) * (far < 4)
        sky[rows[:, None], columns[None] % WIDE] += (color * light * shape[..., None]).astype('f')

# ---------- Moon ----------
SIZE = 0.088
right = MOON.cross(Vector((0, 1, 0))).normalized()
above = right.cross(MOON)
ahead = X * MOON.x + Y * MOON.y + Z * MOON.z
x, y = (np.where(ahead > 0.1, (X * w.x + Y * w.y + Z * w.z) / np.maximum(ahead, 0.1) / SIZE, 9) for w in (right, above))
r = np.hypot(x, y)
sky += np.array((0.62, 0.74, 1.0), 'f') * (0.34 * np.exp(-np.maximum(0, to_moon - SIZE) * 5) + 0.3 * np.exp(-np.maximum(0, to_moon - SIZE) * 22))[..., None]
n = np.stack([x, y, np.sqrt(np.clip(1 - r * r, 0, 1))], -1)
bend = np.zeros_like(n)
skin = np.broadcast_to(rgb(0xFFF3CF), sky.shape).copy()
for middle, wide in (((-0.42, 0.34, 0.8), 0.3), ((0.38, 0.05, 0.9), 0.21), ((-0.1, -0.52, 0.8), 0.26), ((0.42, 0.6, 0.65), 0.17), ((0.02, 0.2, 1), 0.1), ((-0.72, -0.2, 0.6), 0.15), ((0.66, -0.45, 0.55), 0.19), ((0.05, 0.75, 0.6), 0.11)):
    m = np.array(middle, 'f') / np.linalg.norm(middle)
    away = np.linalg.norm(n - m, axis=-1) / wide
    skin = mixed(skin, rgb(0xE9D3A2), (1 - smooth(away, 0.78, 0.96)) * 0.75)
    bend -= ((n - m) / wide) * (smooth(away, 0.6, 0.92) * (1 - smooth(away, 0.92, 1.12)))[..., None] * 0.7
n2 = n + bend
n2 /= np.maximum(1e-6, np.linalg.norm(n2, axis=-1, keepdims=True))
lit = np.clip((n2 * np.array((-0.4, 0.5, 0.77), 'f')).sum(-1), 0, 1)
skin = skin * (0.74 + 0.32 * smooth(lit, 0.15, 0.95))[..., None]
soft = PIXEL / SIZE * 0.8
sky = mixed(sky, skin, 1 - smooth(r, 1 - soft, 1 + soft))
sky = mixed(sky, AIR, 1 - smooth(Y, -0.02, 0.05))  # The ground ends in the color of the air.


def save(name, colors):
    picture = bpy.data.images.new(name, WIDE, HIGH, float_buffer=False)
    picture.pixels.foreach_set(np.concatenate([np.clip(colors[::-1], 0, 1), np.ones((HIGH, WIDE, 1))], -1).astype('f').ravel())
    picture.filepath_raw, picture.file_format = f'{folder}/northPole-{name}.png', 'PNG'
    picture.save()


save('sky', sky)
# What lights the shaded side of karts and things: the same sky, less blue, and the snow of the ground, that gives light back.
soft = (sky @ np.array((0.3, 0.45, 0.25), 'f'))[..., None] * np.array((1.0, 1.08, 1.24), 'f')
save('mirror', mixed(mixed(sky, soft, 0.45), rgb(0x8FA2D8), 1 - smooth(Y, -0.12, 0.0)))
