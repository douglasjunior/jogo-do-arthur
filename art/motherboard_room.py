"""The bedroom outside the computer, seen through the glass on the side of the case, with the sun in its window. It is a picture on a flat
panel, that the game stands at the sun of this track (src/world/computer.js).
blender -b -P art/motherboard_room.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from scenery import *
import numpy as np

folder = sys.argv[sys.argv.index('--') + 1]
WIDE, HIGH = 1536, 864  # For each meter away, the panel is 1 meter wide and stands on the horizon.
SUN = math.tan(math.radians(json.load(open(f'{os.path.dirname(os.path.abspath(__file__))}/../packages/game/src/world/suns.json'))['motherboard']['up']))
fresh()
paint = lambda color, rough=0.6, coat=0.1: finish(f'paint{color:06x}{rough}', color, rough, coat=coat)
WALL, WOOD, WHITE_, CORAL, NAVY, YELLOW, GREEN_, SKYBLUE = 0xF6C78E, 0xC98348, 0xFFF6E6, 0xF4694B, 0x2F4A86, 0xFFC93C, 0x4DB56A, 0x57B7E8

# ---------- The wall, with its window. The eye is at 0, and the wall is 10 meters away ----------
FAR, X, LOW, TOP_ = -10, 1.85, 1.1, 4.1
wall = block((0, 3, FAR - 0.2), (16, 9, 0.4), paint(WALL, 0.8, 0), r=0.02)
carve(wall, [block((0, (LOW + TOP_) / 2, FAR), (X * 2, TOP_ - LOW, 3), None, r=0.12)])
for s in BOTH:
    block((s * (X + 0.08), (LOW + TOP_) / 2, FAR + 0.06), (0.34, TOP_ - LOW + 0.5, 0.4), paint(WHITE_), r=0.08)
    block((s * 0.82, (LOW + TOP_) / 2, FAR + 0.02), (0.13, TOP_ - LOW, 0.2), paint(WHITE_), r=0.05)
block((0, TOP_ + 0.08, FAR + 0.06), (X * 2 + 0.5, 0.34, 0.4), paint(WHITE_), r=0.08)
block((0, LOW - 0.06, FAR + 0.3), (X * 2 + 1.0, 0.26, 0.9), paint(WHITE_), r=0.09)
# Curtains with thick folds, tied at the sides.
tube([(-3.1, 4.55, FAR + 0.6), (0, 4.55, FAR + 0.6), (3.1, 4.55, FAR + 0.6)], 0.09, paint(WOOD))
for s in BOTH:
    ball((s * 3.15, 4.55, FAR + 0.6), (0.18, 0.18, 0.18), paint(YELLOW), detail=20)
    for k in range(6):
        out = lambda t, k=k: s * (2.62 - (5 - k) * (0.21 - 0.13 * math.sin(math.pi * t) ** 2))
        tube([(out(t), 4.5 - 4.4 * t, FAR + 0.6 + 0.07 * (k % 2)) for t in (0, 0.2, 0.4, 0.55, 0.7, 0.85, 1)], 0.2, paint(CORAL, 0.8, 0), around=16)
    block((s * 2.27, 1.92, FAR + 0.72), (0.8, 0.2, 0.5), paint(YELLOW), r=0.09)

# ---------- A shelf with a toy kart on the left, a ball on the sill and a small picture on the right ----------
block((-3.72, 1.72, FAR + 0.7), (1.2, 0.16, 1.1), paint(WOOD), r=0.06)
for s in BOTH:
    block((-3.72 + s * 0.4, 1.5, FAR + 0.3), (0.12, 0.36, 0.5), paint(WOOD), r=0.05)
kart = (-3.6, 1.8, FAR + 0.9)  # A toy kart.
block((kart[0], kart[1] + 0.22, kart[2]), (0.78, 0.17, 0.42), paint(NAVY, 0.35, 0.6), r=0.08)
block((kart[0] - 0.12, kart[1] + 0.42, kart[2]), (0.26, 0.32, 0.3), paint(YELLOW, 0.35, 0.6), r=0.08)
for x in (-0.27, 0.27):
    can((kart[0] + x, kart[1] + 0.14, kart[2] + 0.24), 0.15, 0.14, paint(0x2B2D33), 'z', 0.04, 28)
    can((kart[0] + x, kart[1] + 0.14, kart[2] + 0.32), 0.07, 0.04, paint(WHITE_), 'z', 0.01, 20)
ball((-1.1, LOW + 0.33, FAR + 0.45), (0.27, 0.27, 0.27), paint(CORAL, 0.35, 0.6), detail=32)
turn([(-0.05, 0), (-0.05, 0.275), (0.05, 0.275), (0.05, 0)], paint(WHITE_, 0.35, 0.6), (-1.1, LOW + 0.33, FAR + 0.45), 'y', 40)
block((3.72, 3.1, FAR + 0.06), (1.25, 1.25, 0.14), paint(WOOD), r=0.05)
block((3.72, 3.1, FAR + 0.12), (1.0, 1.0, 0.1), paint(SKYBLUE), r=0.02)
points = [(math.sin(a) * w, math.cos(a) * w) for a, w in ((k * math.pi / 5, 0.36 if k % 2 == 0 else 0.19) for k in range(10))]
slab([(-x, y) for x, y in points], 0, 0.08, paint(YELLOW), 0.02, 2).data.transform(Matrix.Translation((3.72, 3.1, FAR + 0.2)) @ Matrix.Rotation(-math.pi / 2, 4, 'Y'))

# ---------- The desk that holds the computer, with a mug of pencils as tall as a building ----------
block((0, -0.7, -6), (16, 1.0, 7), paint(WOOD, 0.5, 0.2), r=0.1)
mug = (2.02, -0.2, -6.6)
turn([(0, 0), (0, 0.5), (0.05, 0.56), (1.2, 0.58), (1.26, 0.55), (1.2, 0.5), (0.2, 0.48), (0.2, 0)], paint(GREEN_, 0.3, 0.7), mug, 'y', 64)
tube([(mug[0] + 0.5, 0.75, mug[2]), (mug[0] + 0.86, 0.72, mug[2]), (mug[0] + 0.95, 0.42, mug[2]), (mug[0] + 0.86, 0.1, mug[2]), (mug[0] + 0.5, 0.06, mug[2])], 0.09, paint(GREEN_, 0.3, 0.7))
for x, z, high, lean, color in ((-0.24, 0.05, 1.95, 0.13, YELLOW), (0.05, -0.16, 2.2, 0.0, CORAL), (0.26, 0.08, 1.85, -0.15, SKYBLUE)):
    pencil = [turn([(0, 0), (0, 0.1), (high - 0.3, 0.1), (high - 0.3, 0)], paint(color), (0, 0, 0), 'y', 6), turn([(high - 0.3, 0.1), (high - 0.06, 0.03), (high - 0.06, 0)], paint(0xF3D3A4), (0, 0, 0), 'y', 6), turn([(high - 0.07, 0.034), (high, 0.004), (high, 0)], paint(color), (0, 0, 0), 'y', 6)]
    for o in pencil:
        o.data.transform(Matrix.Translation((mug[0] + x, mug[1] + 0.2, mug[2] + z)) @ Matrix.Rotation(lean, 4, 'Z'))

# ---------- Light: the sun behind the window and the warm air of the room ----------
s = bpy.context.scene
world = s.world = bpy.data.worlds.new('room')
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (1, 0.8, 0.6, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = 0.62


def light(kind, at, to, power, color, size=1):
    data = bpy.data.lights.new(kind, kind)
    data.energy, data.color = power, color
    if kind == 'AREA':
        data.size = size
    else:
        data.angle = 0.02
    o = bpy.data.objects.new(kind, data)
    a, b = (Vector((x, -z, y)) for x, y, z in (at, to))
    o.location, o.rotation_euler = a, (b - a).to_track_quat('-Z', 'Y').to_euler()
    s.collection.objects.link(o)


light('SUN', (0.6, 9, -20), (0, 0, -6), 5, (1, 0.82, 0.5))
light('AREA', (-4, 6, 0), (0, 2, FAR), 420, (1, 0.87, 0.72), 5)
camera = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
camera.data.lens, camera.data.sensor_width, camera.data.shift_y, camera.rotation_euler = 36, 36, HIGH / WIDE / 2, (math.pi / 2, 0, 0)
s.collection.objects.link(camera)
s.camera = camera
s.render.engine, s.cycles.samples, s.cycles.device, s.cycles.use_denoising = 'CYCLES', 32, 'CPU', True
s.view_settings.view_transform, s.render.film_transparent = 'Standard', True
s.render.resolution_x, s.render.resolution_y = WIDE, HIGH
s.render.filepath = f'{folder}/room.png'
bpy.ops.render.render(write_still=True)

# ---------- The sky of the window, the glass and the frame of the case, painted over the room ----------
picture = bpy.data.images.load(s.render.filepath)
pixels = np.empty(WIDE * HIGH * 4, 'f')
picture.pixels.foreach_get(pixels)
pixels = pixels.reshape(HIGH, WIDE, 4)
room, shut = pixels[..., :3], pixels[..., 3:]
rgb = lambda c: np.array([(c >> k & 255) / 255 for k in (16, 8, 0)], 'f')
x, y = np.meshgrid((np.arange(WIDE) + 0.5) / WIDE - 0.5, (np.arange(HIGH) + 0.5) / WIDE)


def smooth(v, a, b):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mixed(a, b, t):
    return a + (b - a) * np.asarray(t)[..., None]


PIXEL = 1 / WIDE
ink = lambda far: 1 - smooth(far, -PIXEL, PIXEL)
to_sun = np.hypot(x, y - SUN)
sky = mixed(np.broadcast_to(rgb(0xFFE9A8), room.shape), rgb(0x7CCBF2), smooth(to_sun, 0.05, 0.24))
for cx, cy, r in ((-0.135, 0.31, 0.02), (-0.112, 0.317, 0.026), (-0.09, 0.309, 0.018), (0.112, 0.352, 0.018), (0.133, 0.357, 0.023), (0.154, 0.35, 0.016)):
    sky = mixed(sky, rgb(0xFFFDF4), ink(np.hypot(x - cx, (y - cy) * 1.25) - r))
for cx, cy, r, color in ((-0.13, -0.05, 0.215, 0x9BD27A), (0.12, -0.12, 0.28, 0x7CC36B)):
    sky = mixed(sky, rgb(color), ink(np.hypot(x - cx, y - cy) - r))
view = room * shut + sky * (1 - shut) if room.max() <= 1.001 else room


def blurred(v, r):
    """A soft lens: the room is far from who is inside the computer."""
    for axis in (0, 1):
        weights = np.exp(-(np.arange(-r * 2, r * 2 + 1) / r) ** 2)
        pad = [(r * 2, r * 2) if a == axis else (0, 0) for a in range(3)]
        full = np.pad(v, pad, 'edge')
        v = sum(w * np.take(full, range(k, k + v.shape[axis]), axis) for k, w in enumerate(weights / weights.sum()))
    return v


view = blurred(view, 2)
# Light that spreads from the sun into the room, in wide soft rays.
way = np.arctan2(x, y - SUN)
rays = 0.88 + 0.12 * np.sin(way * 12) * smooth(to_sun, 0.05, 0.2)
view += rgb(0xFFD27A) * (np.exp(-np.maximum(0, to_sun - 0.05) * 8) * rays * 0.36)[..., None]
view = mixed(view, rgb(0xFFCF3A), 1 - smooth(to_sun, 0.057, 0.062))
view = mixed(view, rgb(0xFFF7C0), 1 - smooth(to_sun, 0.018, 0.056))
# The glass: a little of the color of the case, and two bands that mirror it.
view = mixed(view, rgb(0x9FE6E6), 0.07)
band = np.abs((x * 0.86 - y * 0.5 + 0.43) % 0.62 - 0.1)
view = mixed(view, np.ones(3), (ink(band - 0.034) + ink(np.abs(band - 0.056) - 0.007)) * 0.09)
# The steel around it, with a round screw in each corner.
edge = np.maximum(np.abs(x) - 0.462, np.maximum(0.028 - y, y - (HIGH / WIDE - 0.034)))
view = mixed(view, view * 0.55, ink(edge * -1 - 0.012) * 0 + np.exp(-np.maximum(0, -edge) * 90) * 0.6)
steel = mixed(np.broadcast_to(rgb(0x0E3F6B), room.shape), rgb(0x1B6E9C), smooth(y, 0.45, 0.05))
steel = mixed(steel, rgb(0x58D3E8), ink(np.abs(edge - 0.004) - 0.0022))
steel = mixed(steel, rgb(0x58D3E8), ink(0.4985 - np.abs(x)) * 0.8)
view = mixed(view, steel, ink(-edge))
for cx in (-0.481, 0.481):
    for cy in (0.14, HIGH / WIDE - 0.05):
        r = np.hypot(x - cx, y - cy)
        view = mixed(view, rgb(0xB9D6E2), ink(r - 0.0125))
        view = mixed(view, rgb(0x3E6F8C), ink(np.maximum(np.abs((x - cx) * 0.8 + (y - cy) * 0.6) - 0.0018, r - 0.009)))
view = mixed(view, rgb(0x7FE3DC), 1 - smooth(y, 0.0, 0.085))  # The foot fades in the air of the case, like the walls beside it.
picture.pixels.foreach_set(np.concatenate([np.clip(view, 0, 1), np.ones((HIGH, WIDE, 1))], -1).astype('f').ravel())
picture.filepath_raw = f'{folder}/motherboard-room.png'
picture.save()
print('done room')
