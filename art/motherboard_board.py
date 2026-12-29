"""The drawing of the circuit board, which repeats without a seam: traces that turn at 45 degrees, golden contacts, white outlines and
codes, small parts and the holes of the screws. Everything is a flat shape, photographed from above.
blender -b -P art/motherboard_board.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from scenery import *
import numpy as np

folder, SIDE, PIXELS = sys.argv[sys.argv.index('--') + 1], 105.0, 2048  # Meters and pixels. The grain of the ground repeats at 7 meters.
fresh()
luck, inks, shapes = random.Random(11), {}, []
MASK, TRACES, SHADE, WHITE, GOLD, HOLE, TIN = 0x0F8152, (0x1D9A66, 0x17905D, 0x26A571), 0x0A6A42, 0xE9F2EA, 0xEDB53C, 0x08372A, 0xC3CBD0


def ink(color):
    if color not in inks:
        m = inks[color] = bpy.data.materials.new(f'ink{color:06x}')
        m.use_nodes = True
        t = m.node_tree
        t.nodes.clear()
        light, out = t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeOutputMaterial')
        light.inputs[0].default_value = (*linear(color), 1)
        t.links.new(light.outputs[0], out.inputs[0])
    return inks[color]


def flat(points, color, z):
    mesh = bpy.data.meshes.new('flat')
    mesh.from_pydata([(x, y, z) for x, y in points], [], [range(len(points))])
    o = thing(mesh, ink(color), 'flat', False)
    shapes.append(o)
    return o


def dot(x, y, r, color, z, around=28):
    flat([(x + math.cos(a) * r, y + math.sin(a) * r) for a in (2 * math.pi * k / around for k in range(around))], color, z)


def box(x, y, w, h, color, z):
    flat([(x - w / 2, y - h / 2), (x + w / 2, y - h / 2), (x + w / 2, y + h / 2), (x - w / 2, y + h / 2)], color, z)


def frame(x, y, w, h, wide, color, z):
    for s in BOTH:
        box(x + s * w / 2, y, wide, h + wide, color, z)
        box(x, y + s * h / 2, w + wide, wide, color, z)


def line(points, wide, color, z):
    """A line with round ends and corners."""
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        far = math.hypot(x1 - x0, y1 - y0) or 1
        u, v = -(y1 - y0) / far * wide / 2, (x1 - x0) / far * wide / 2
        flat([(x0 + u, y0 + v), (x0 - u, y0 - v), (x1 - u, y1 - v), (x1 + u, y1 + v)], color, z)
    for x, y in points:
        dot(x, y, wide / 2, color, z, 14)


def text(what, x, y, high, z=0.7, color=WHITE, upright=False):
    o = words(what, (0, 0, 0), high, color)
    o.data.materials.clear()
    o.data.materials.append(ink(color))
    o.data.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.pi / 2 if upright else 0, 4, 'Z'))
    o.rotation_euler = (0, 0, 0)
    shapes.append(o)


def via(x, y, r=0.72, z=0.5):
    dot(x, y, r, GOLD, z)
    dot(x, y, r * 0.45, HOLE, z + 0.01)


# What is already taken, in squares of half a meter that wrap around the edges, because two traces never cross on a real board.
spots = [(12, 14, 'chip', 'U3'), (41, 9, 'cap', 'C12'), (70, 17, 'res', 'R47'), (92, 38, 'chip', 'U8'), (24, 44, 'res', 'R10'), (56, 40, 'cap', 'C7'), (9, 72, 'cap', 'C31'), (43, 71, 'chip', 'Q5'), (77, 66, 'res', 'R22'), (24, 95, 'res', 'R6'), (62, 93, 'cap', 'C10'), (93, 87, 'cap', 'C18')]
CELL, taken = 0.5, set()
SCREWS = ((81, 90), (30, 70))


def squares(points, room):
    """The squares within `room` of a line."""
    cells, reach, side = set(), math.ceil(room / CELL), round(SIDE / CELL)
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        steps = max(1, math.ceil(math.hypot(x1 - x0, y1 - y0) / CELL))
        for k in range(steps + 1):
            i, j = round((x0 + (x1 - x0) * k / steps) / CELL), round((y0 + (y1 - y0) * k / steps) / CELL)
            cells |= {((i + a) % side, (j + b) % side) for a in range(-reach, reach + 1) for b in range(-reach, reach + 1)}
    return cells


for x, y, kind, _ in spots:
    taken |= squares([(x, y - 1), (x, y + 3)], 6.5 if kind == 'chip' else 5)
for x, y in SCREWS:
    taken |= squares([(x, y), (x, y)], 5.5)
taken |= squares([(48, 54), (66, 54)], 6.5)

# Buses of traces. Each line has a dark side, as if it stood out of the board.
laid = 0
for _ in range(6000):
    if laid == 26:
        break
    x, y, lines = luck.uniform(0, SIDE), luck.uniform(0, SIDE), 3 + luck.randrange(5)
    run, drop, tail, upright = luck.uniform(4, 17), luck.uniform(3, 9) * luck.choice(BOTH), luck.uniform(4, 15), luck.random() < 0.5
    paths, cells = [], set()
    for k in range(lines):
        v, bend = k * 1.25, run - math.copysign(1, drop) * k * 0.52
        path = [(0, v), (bend, v), (bend + abs(drop), v + drop), (bend + abs(drop) + tail, v + drop)]
        paths.append([(x - q, y + p) if upright else (x + p, y + q) for p, q in path])
        cells |= squares(paths[-1], 1.2)
    if cells & taken:
        continue
    taken |= cells
    for path in paths:
        line([(a + 0.14, b - 0.14) for a, b in path], 0.62, SHADE, 0.1)
        line(path, 0.56, TRACES[laid % 3], 0.11)
        for end in (path[0], path[-1]):
            via(*end)
    laid += 1

# Rows of small contacts in the room that is left.
rows = 0
for _ in range(3000):
    x, y, across, down = luck.uniform(0, SIDE), luck.uniform(0, SIDE), 3 + luck.randrange(4), 2 + luck.randrange(3)
    cells = set().union(*(squares([(x, y + j * 1.6), (x + across * 1.6, y + j * 1.6)], 1) for j in range(down)))
    if rows == 12 or cells & taken:
        continue
    taken |= cells
    rows += 1
    for i in range(across):
        for j in range(down):
            via(x + i * 1.6, y + j * 1.6, 0.42, 0.45)
print('buses', laid, 'rows', rows)


# Little parts inside their white outline, with a code beside them.
def small(x, y, kind, code):
    w, h = {'cap': (5.4, 3.0), 'res': (5.0, 2.6), 'chip': (8.4, 7.4)}[kind]
    box(x, y, w + 2.4, h + 2.0, MASK, 0.55)
    frame(x, y, w + 2.0, h + 1.7, 0.22, WHITE, 0.6)
    box(x + 0.3, y - 0.3, w + 0.5, h + 0.3, SHADE, 0.61)
    if kind == 'chip':
        for i in range(5):
            for s in BOTH:
                box(x + s * w * 0.46, y + (i - 2) * 1.35, 1.7, 0.6, GOLD, 0.62)
                box(x + s * w * 0.44, y + (i - 2) * 1.35, 1.1, 0.42, TIN, 0.63)
        box(x, y, w * 0.74, h, 0x24282D, 0.64)
        box(x, y + h * 0.47, w * 0.74, h * 0.06, 0x3C434B, 0.65)
        dot(x - w * 0.27, y - h * 0.36, 0.35, 0x111417, 0.66)
        text('KT', x, y, 1.7, 0.67, 0xB9C2C9)
    else:
        for s in BOTH:
            box(x + s * w * 0.4, y, w * 0.3, h * 1.12, GOLD, 0.62)
            box(x + s * w * 0.37, y, w * 0.2, h * 0.9, TIN, 0.64)
        box(x, y, w * 0.56, h * 0.9, 0xA87B4C if kind == 'cap' else 0x24282D, 0.65)
        box(x, y + h * 0.4, w * 0.9, h * 0.08, 0xD9DEE2 if kind == 'cap' else 0x4A525A, 0.66)
        if kind == 'res':
            text('103', x, y, 1.1, 0.67, 0xE8EDF0)
    text(code, x, y + h / 2 + 2.2, 1.9)


for spot in spots:
    small(*spot)
for x, y in SCREWS:  # The holes of the screws.
    for r, color, z in ((4.2, WHITE, 0.6), (2.9, TIN, 0.61), (2.5, 0x9AA3A9, 0.62), (2.1, 0x3B4348, 0.63), (1.6, 0x14191C, 0.64)):
        dot(x, y, r, color, z, 40)
text('KARTHUR X-10', 57, 55.5, 2.8)
text('REV 6', 57, 51.8, 1.8)
frame(57, 54, 26, 9, 0.24, WHITE, 0.6)

whole = join(shapes, None, 'board')
whole.parent = None
whole.rotation_euler = (0, 0, 0)
for i in range(-1, 2):
    for j in range(-1, 2):
        o = bpy.data.objects.new('copy', whole.data)
        o.location = (i * SIDE, j * SIDE, 0)
        bpy.context.scene.collection.objects.link(o)
bpy.data.objects.remove(whole)
base = flat([(-9, -9), (SIDE + 9, -9), (SIDE + 9, SIDE + 9), (-9, SIDE + 9)], MASK, 0)
base.parent, base.rotation_euler = None, (0, 0, 0)
s = bpy.context.scene
camera = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
camera.data.type, camera.data.ortho_scale = 'ORTHO', SIDE
camera.location = (SIDE / 2, SIDE / 2, 10)
s.collection.objects.link(camera)
s.camera = camera
s.render.engine, s.cycles.samples, s.cycles.device = 'CYCLES', 24, 'CPU'
s.cycles.use_denoising, s.cycles.max_bounces = False, 0
s.view_settings.view_transform = 'Standard'
s.render.resolution_x = s.render.resolution_y = PIXELS
s.render.filepath = f'{folder}/motherboard-board.png'
bpy.ops.render.render(write_still=True)
# The ground lays the picture along z, that goes down on a map.
picture = bpy.data.images.load(s.render.filepath)
pixels = np.empty(PIXELS * PIXELS * 4, 'f')
picture.pixels.foreach_get(pixels)
picture.pixels.foreach_set(pixels.reshape(PIXELS, PIXELS, 4)[::-1].ravel())
picture.save()
print('done board')
