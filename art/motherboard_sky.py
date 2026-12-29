"""The inside of the computer case as one picture of everything around: eight tall panels with rounded windows full of holes. The game
puts the glass (art/motherboard_room.py) and the line of light in front of it. A second picture has the glass too, for what shines on the karts.
Run art/motherboard_room.py before, in the same folder.
blender -b -P art/motherboard_sky.py -- folder width"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from toolbox import *
import numpy as np

folder, WIDE = sys.argv[sys.argv.index('--') + 1], int(sys.argv[sys.argv.index('--') + 2])
HIGH, PIXEL = WIDE // 2, 2 * math.pi / WIDE
SUN, _ = sun_of('motherboard')
TALL = 864 / 1536  # The glass is 1 meter wide for each meter away, and this high. The same as in src/world/computer.js.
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
# Where each direction meets the plane of the glass, and the warm light that spreads from it over the wall.
flat_ = np.hypot(SUN.x, SUN.z)
ahead = (X * SUN.x + Z * SUN.z) / flat_
gx, gy = ((v / np.maximum(1e-3, ahead)) for v in ((Z * SUN.x - X * SUN.z) / flat_, Y))
out = np.where(ahead > 0.05, np.hypot(np.maximum(0, np.abs(gx) - 0.5), np.maximum(0, np.abs(gy - TALL / 2) - TALL / 2)), 9)
sky += (np.array([0.40, 0.31, 0.14]) * (np.exp(-out * 5) * smooth(Y, -0.06, 0.05))[..., None]).astype('f')
sky = mixed(sky, np.ones(3), np.exp(-np.abs(y - 0.245) * 160) * 0.2)
sky = mixed(sky, HAZE, 1 - smooth(Y, -0.02, 0.012))  # The ground ends in the color of the air.


def save(name, colors):
    picture = bpy.data.images.new(name, WIDE, HIGH, float_buffer=False)
    picture.pixels.foreach_set(np.concatenate([np.clip(colors[::-1], 0, 1), np.ones((HIGH, WIDE, 1))], -1).astype('f').ravel())
    picture.filepath_raw, picture.file_format = f'{folder}/{name}.png', 'PNG'
    picture.save()


save('motherboard-sky', sky)
room = bpy.data.images.load(f'{folder}/motherboard-room.png')
w, h = room.size
pixels = np.empty(w * h * 4, 'f')
room.pixels.foreach_get(pixels)
seen = pixels.reshape(h, w, 4)[np.clip(gy / TALL * h, 0, h - 1).astype(int), np.clip((gx + 0.5) * w, 0, w - 1).astype(int), :3]
shine = np.where((out <= 0)[..., None], seen, sky)
shine = mixed(shine, np.broadcast_to(shine.mean(-1, keepdims=True), shine.shape), 0.45)  # Paler, so that the karts keep their own colors.
save('motherboard-mirror', shine)
print('done sky')
