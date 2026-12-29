"""The inside of the computer case as one picture of everything around: eight tall panels with rounded windows full of holes. The great
fan and the line of light at the foot of the panels move, so the game draws them (art/computer.py). A second picture has the fan too, for
what shines on the karts.
blender -b -P art/motherboard_sky.py -- folder width"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from toolbox import *
import numpy as np

folder, WIDE = sys.argv[sys.argv.index('--') + 1], int(sys.argv[sys.argv.index('--') + 2])
HIGH, PIXEL = WIDE // 2, 2 * math.pi / WIDE
SUN, _ = sun_of('motherboard')
FAN = 0.142  # The radius of the fan, as an angle. The same as in src/world/computer.js.
rgb = lambda c: np.array([(c >> s & 255) / 255 for s in (16, 8, 0)], 'f')
HAZE, MIDDLE, HIGH_, TOP = rgb(0x7FE3DC), rgb(0x1FA6C4), rgb(0x0C5B8F), rgb(0x083A68)

# The middle of the picture looks along +x.
around, up = np.meshgrid(((np.arange(WIDE) + 0.5) / WIDE - 0.5) * 2 * np.pi, (0.5 - (np.arange(HIGH) + 0.5) / HIGH) * np.pi)
around, up = around.astype('f'), up.astype('f')
X, Y, Z = np.cos(around) * np.cos(up), np.sin(up), np.sin(around) * np.cos(up)


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mixed(a, b, t):
    return a + (b - a) * np.asarray(t)[..., None]


def ink(far, soft):
    """1 inside a shape and 0 outside it, with an edge of about a pixel."""
    return 1 - smooth(far, -soft, soft)


def rounded(x, y, w, h, r):
    qx, qy = np.abs(x) - w + r, np.abs(y) - h + r
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r


sky = mixed(np.broadcast_to(HAZE, (HIGH, WIDE, 3)), MIDDLE, smooth(Y, 0, 0.22))
sky = mixed(sky, HIGH_, smooth(Y, 0.16, 0.48))
sky = mixed(sky, TOP, smooth(Y, 0.45, 0.95))
turn_ = np.arctan2(X, Z) / 2 / np.pi * 8 + 0.16
x, y = (turn_ - np.floor(turn_) - 0.5) * 0.785, Y / np.maximum(1e-3, np.hypot(X, Z))
soft = PIXEL * (1 + np.abs(y))
shows = smooth(Y, 0.03, 0.16) * (1 - smooth(y, 0.95, 1.5))
# Each panel is a sheet with a folded edge: dark on one side and light on the other.
sky = mixed(sky, sky * 0.8, ink(0.385 - np.abs(x), soft) * shows)
sky += (np.array([0.24, 0.5, 0.52]) * (ink(np.abs(np.abs(x) - 0.372) - 0.0035, soft) * shows * 0.5)[..., None]).astype('f')
window = rounded(x, y - 0.62, 0.30, 0.29, 0.07)
sky = mixed(sky, sky * 0.84, ink(window, soft) * shows)
sky += (np.array([0.2, 0.42, 0.46]) * (ink(np.abs(window) - 0.004, soft) * shows * 0.45)[..., None]).astype('f')
# The holes, with a little light on their lower edge.
grid = lambda a, b: np.minimum(*(np.hypot((a + 0.5 - shift) % 1 - 0.5, (b + 0.5 * 3 ** 0.5 - shift * 3 ** 0.5) % 3 ** 0.5 - 0.5 * 3 ** 0.5) for shift in (0, 0.5))) - 0.30
inside = ink(window + 0.022, soft) * shows
sky += (np.array([0.16, 0.36, 0.4]) * (ink(grid(x * 26, (y + 0.0035) * 26), soft * 26) * inside * 0.55)[..., None]).astype('f')
sky = mixed(sky, TOP * 0.55, ink(grid(x * 26, y * 26), soft * 26) * inside * 0.9)
# A soft light around the fan, and the white heart of the line of light.
to_sun = np.arccos(np.clip(X * SUN.x + Y * SUN.y + Z * SUN.z, -1, 1))
sky += (np.array([0.42, 0.4, 0.34]) * (np.exp(-np.maximum(0, to_sun - FAN) * 4.4) * smooth(Y, -0.06, 0.05))[..., None]).astype('f')
sky = mixed(sky, np.ones(3), np.exp(-np.abs(y - 0.245) * 160) * 0.2)
sky = mixed(sky, HAZE, 1 - smooth(Y, -0.02, 0.012))  # The ground ends in the color of the air.


def save(name, colors):
    picture = bpy.data.images.new(name, WIDE, HIGH, float_buffer=False)
    picture.pixels.foreach_set(np.concatenate([np.clip(colors[::-1], 0, 1), np.ones((HIGH, WIDE, 1))], -1).astype('f').ravel())
    picture.filepath_raw, picture.file_format = f'{folder}/{name}.png', 'PNG'
    picture.save()


save('motherboard-sky', sky)
m = Vector(SUN).normalized()
right = m.cross(Vector((0, 1, 0))).normalized()
above = right.cross(m)
u, v = (np.where(to_sun < 1, X * a.x + Y * a.y + Z * a.z, 9) / FAN for a in (right, above))
r, angle = np.hypot(u, v), np.arctan2(v, u) / 2 / np.pi
rainbow = np.clip(np.abs((angle[..., None] + np.array([0, 2 / 3, 1 / 3])) % 1 * 6 - 3) - 1, 0, 1)
shine = sky + rainbow * (np.exp(-np.maximum(0, r - 1) * 0.9) * 0.4 * (r < 8))[..., None]
shine = mixed(shine, rgb(0x1C2836), ink(rounded(u, v, 1.1, 1.1, 0.09), 0.02))
shine = mixed(shine, mixed(np.broadcast_to(np.ones(3), sky.shape), rainbow, smooth(r, 0.3, 0.95) * 0.8), ink(r - 1, 0.02))
shine = mixed(shine, np.broadcast_to(shine.mean(-1, keepdims=True), shine.shape), 0.45)  # Paler, so that the karts keep their own colors.
save('motherboard-mirror', shine)
print('done sky')
