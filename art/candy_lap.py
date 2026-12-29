"""The whole candy lap with its light already worked out, in pieces that a game can skip when they are out of view.
blender -b -P art/candy_lap.py -- folder"""
import sys, os, json, time
sys.path.append(os.path.dirname(__file__))
from toolbox import *
import numpy as np

began = time.time()
say = lambda *w: print(f'[{time.time() - began:.0f}s]', *w, flush=True)
folder = sys.argv[sys.argv.index('--') + 1]
lap = json.load(open(f'{folder}/candy-lap.json'))
POS, RIGHT = np.array(lap['pos']), np.array(lap['right'])
WIDTH = {-1: np.array(lap['left']), 1: np.array(lap['rightWidth'])}
N, STEP, FLOOR, HALF, CHUNK = len(POS), lap['length'] / len(POS), -5.0, 19.0, 50
HAPPY = [0xFF4F7B, 0xFFC22E, 0x35C4FF, 0x9B6BFF, 0x4FD47A, 0xFF8A3C]
luck = random.Random(23)


def around(x, z):
    """Meters to the nearest edge of the track, negative inside it, and where along the lap that is."""
    dx, dz = x - POS[:, 0], z - POS[:, 2]
    side = np.where(dx * RIGHT[:, 0] + dz * RIGHT[:, 2] < 0, WIDTH[-1], WIDTH[1])
    gap = np.hypot(dx, dz) - side
    i = int(gap.argmin())
    return gap[i], i


# ---------- Everything goes into two big shapes: sweets, with their picture, and ground, with plain colors ----------
class Pile:
    def __init__(self):
        self.points, self.faces, self.tints, self.uvs, self.chunks, self.count = [], [], [], [], [], 0

    def add(self, points, faces, tint, chunk, uv=None):
        """tint: one color per face, or a single one. uv: one pair per corner."""
        points, faces = np.asarray(points, 'f'), np.asarray(faces, 'i')
        self.points.append(points)
        self.faces.append(faces + self.count)
        self.count += len(points)
        self.tints.append(np.broadcast_to(np.asarray(tint, 'f'), (len(faces), 3)))
        self.chunks.append(np.broadcast_to(np.asarray(chunk, 'i'), (len(faces),)))
        self.uvs.append(np.zeros((len(faces) * 3, 2), 'f') if uv is None else uv)

    def mesh(self, name):
        points, faces = np.concatenate(self.points), np.concatenate(self.faces)
        self.tint, self.chunk = np.concatenate(self.tints), np.concatenate(self.chunks)
        me = bpy.data.meshes.new(name)
        me.from_pydata(points.tolist(), [], faces.tolist())
        me.uv_layers.new(name='map').data.foreach_set('uv', np.concatenate(self.uvs).ravel())
        me.polygons.foreach_set('use_smooth', [True] * len(faces))
        for n, values in (('tint', np.repeat(self.tint, 3, 0)), ('light', np.zeros((len(faces) * 3, 3), 'f'))):
            me.color_attributes.new(n, 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', np.c_[values, np.ones(len(values))].astype('f').ravel())
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        o.rotation_euler.x = math.pi / 2
        return o


sweets, ground = Pile(), Pile()
C = lambda c: np.array(linear(c))


def grid(rows, colors, chunks):
    """Rows of points, given as an array (rows, columns, 3). colors(row, column) paints each square."""
    n, m, _ = rows.shape
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij')
    a = (i * m + j).ravel()
    faces = np.stack([np.c_[a, a + 1, a + m + 1], np.c_[a, a + m + 1, a + m]], 1).reshape(-1, 3)
    tint = np.repeat(np.array([colors(r, c) for r, c in zip(i.ravel(), j.ravel())]), 2, 0)
    ground.add(rows.reshape(-1, 3), faces, tint, np.repeat(np.array([chunks(r) for r in i.ravel()]), 2))


# ---------- Road ----------
def ribbon(offsets, colors, first=0, last=N):
    """offsets: a list of (meters to the right for each point of the lap, height above the road or a world height)."""
    ids = np.arange(first, last + 1) % N
    rows = np.zeros((len(ids), len(offsets), 3))
    for c, (d, y, world) in enumerate(offsets):
        d = np.broadcast_to(d, N)[ids]
        rows[:, c] = POS[ids] + RIGHT[ids] * d[:, None]
        if world:
            rows[:, c, 1] = np.broadcast_to(y, N)[ids]
        else:
            rows[:, c, 1] += np.broadcast_to(y, N)[ids]
    grid(rows, lambda r, c: colors((r + first) % N, c), lambda r: ((r + first) % N) // CHUNK)


ROAD, LAWN, CURB = [C(0x9C6242), C(0xA76B48)], [C(0xFFA6CC), C(0xFFB3D4)], [C(0xF0325A), C(0xFFFFFF)]
ribbon([(d, 0, False) for d in np.linspace(-HALF, HALF, 20)], lambda r, c: ROAD[(r >> 3) % 2])
steps = np.arange(N)
for s in (-1, 1):
    order = lambda items: items if s > 0 else items[::-1]
    ribbon(order([(s * HALF, 0.0, False), (s * (HALF + 0.12), 0.09, False), (s * (HALF + 0.9), 0.09, False), (s * (HALF + 1.05), -0.02, False)]), lambda r, c: CURB[(r >> 2) % 2])
    edge = WIDTH[s]
    ribbon(order([(s * (HALF + 1.0 + (edge - HALF - 1.0) * t), -0.02, False) for t in np.linspace(0, 1, 8)]), lambda r, c: LAWN[(r >> 3) % 2])
    # Icing rolls over the edge and drips down the cookie below.
    drip = 1.5 + 0.7 * np.sin(steps * 2 * np.pi * 180 / N) + 0.5 * np.sin(steps * 2 * np.pi * 97 / N + s) + 0.3 * np.sin(steps * 2 * np.pi * 311 / N)
    ribbon(order([(s * edge, -0.02, False), (s * (edge + 0.5), 0.12, False), (s * (edge + 1.0), 0.0, False), (s * (edge + 1.25), -0.5, False), (s * (edge + 1.35), -np.maximum(0.7, drip), False), (s * (edge + 1.0), -np.maximum(0.8, drip) - 0.12, False)]), lambda r, c: C(0xFFF1F7))
    ribbon(order([(s * (edge + 0.9), -0.3, False), (s * (edge + 1.7), np.minimum(POS[:, 1] - 2.2, -2.6), True), (s * (edge + 2.6), FLOOR - 0.3, True)]), lambda r, c: C([0xE2A869, 0xE9B277][(r >> 2) % 2]))
dash = [k for k in range(8, N) if k % 8 == 0 and k < N - 6]
for k in dash:
    ribbon([(-0.24, 0.03, False), (0.24, 0.03, False)], lambda r, c: C(0xFFF3DC), k, k + 4)
house = HALF / 5
for x in range(10):
    for y in range(2):
        ribbon([(x * house - HALF, 0.035, False), ((x + 1) * house - HALF, 0.035, False)], lambda r, c, x=x, y=y: C(0xFFFAF0 if (x + y) % 2 else 0x4A2A1C), y * 2, y * 2 + 2)


def paint_slot(s0, s1, d0, d1):
    """A painted rectangle between two places of the lap, in meters."""
    def spot(s, d):
        f = s / STEP % N
        i, j, k = int(f), (int(f) + 1) % N, f % 1
        return (POS[i] * (1 - k) + POS[j] * k) + (RIGHT[i] * (1 - k) + RIGHT[j] * k) * d + [0, 0.04, 0]
    ground.add([spot(s0, d0), spot(s0, d1), spot(s1, d1), spot(s1, d0)], [(0, 1, 2), (0, 2, 3)], C(0xFFFAF0), 0 if s0 > 0 else (N - 1) // CHUNK)


# The places of src/race/grid.js: a line across the nose and a short one along each side, open at the back.
for id_ in range(10):
    front, center, line_ = -6 - id_ * 4 + 3, (1 if id_ % 2 else -1) * HALF * 0.35, 0.28
    left, right_ = center - 2.3, center + 2.3
    paint_slot(front - line_, front, left, right_)
    paint_slot(front - 2.4, front - line_, left, left + line_)
    paint_slot(front - 2.4, front - line_, right_ - line_, right_)
say('road', ground.count)

# ---------- The pink floor, finer near the track so that shadows have a shape ----------
CELL, REACH = 3.2, 340
line = np.arange(-REACH, REACH + 1, CELL)
where = {}
spots, cells = [], []
gaps = np.array([[around(x, z)[0] for x in line] for z in line])
for a, z in enumerate(line):
    for b, x in enumerate(line):
        where[a, b] = len(spots)
        spots.append((x, FLOOR + 0.22 * noise.noise(Vector((x * 0.045, z * 0.045, 0))) * smoothstep(0, 12, gaps[a, b]), z))
for a in range(len(line) - 1):
    for b in range(len(line) - 1):
        if gaps[a:a + 2, b:b + 2].min() > -5:
            i, j, k, l = where[a, b], where[a, b + 1], where[a + 1, b + 1], where[a + 1, b]
            cells += [(i, k, j), (i, l, k)]
cells = np.array(cells)
middle = np.array(spots)[cells].mean(1)
sector = 100 + ((np.arctan2(middle[:, 2], middle[:, 0]) / math.pi + 1) * 5.999).astype(int)
ground.add(spots, cells, C(0xFFC3DC), sector)
rim = [(math.cos(a) * r, FLOOR - 0.3, math.sin(a) * r) for r in (330, 900) for a in (2 * math.pi * k / 48 for k in range(48))]
ground.add(rim, [f for k in range(48) for f in ((k, 48 + (k + 1) % 48, 48 + k), (k, (k + 1) % 48, 48 + (k + 1) % 48))], C(0xFFC3DC), 112)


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
    ground.add(pts, f, kind, 100 + int((math.atan2(z, x) / math.pi + 1) * 5.999))

# ---------- Sweets ----------
with bpy.data.libraries.load(f'{folder}/sweets-light.blend') as (src, dst):
    dst.objects = ['sweets']
model = dst.objects[0]
me = model.data
P, V = np.empty(len(me.vertices) * 3, 'f'), np.empty(len(me.loops), 'i')
me.vertices.foreach_get('co', P)
me.loops.foreach_get('vertex_index', V)
P, V = P.reshape(-1, 3), V.reshape(-1, 3)
U = np.empty(len(me.loops) * 2, 'f')
me.uv_layers[0].data.foreach_get('uv', U)
U = U.reshape(-1, 3, 2)
OF = np.empty(len(me.polygons), 'i')
me.attributes['sweet'].data.foreach_get('value', OF)
parts = {}
for i, (name, big) in enumerate(zip(model['names'], model['big'])):
    f = OF == i
    ids, faces = np.unique(V[f], return_inverse=True)
    parts[name] = ((P[ids] - [i * 40, 0, 0]) / big, faces.reshape(-1, 3), U[f].reshape(-1, 2))


def put(name, x, y, z, size=1, yaw=0, lean=(0, 0), tint=0xFFFFFF, chunk=0):
    points, faces, uv = parts[name]
    m = np.array((Matrix.Rotation(yaw, 3, 'Y') @ Matrix.Rotation(lean[0], 3, 'X') @ Matrix.Rotation(lean[1], 3, 'Z')))
    size = np.broadcast_to(size, 3)
    sweets.add((points * size) @ m.T + [x, y, z], faces, C(tint), chunk, uv)


for s in (-1, 1):  # The wall of small candies.
    wall = POS + RIGHT * ((WIDTH[s] - 0.3) * s)[:, None]
    along = np.r_[0, np.cumsum(np.linalg.norm(np.roll(wall, -1, 0) - wall, axis=1))]
    total = round(along[-1] / 2.1)
    for n in range(total):
        d = n / total * along[-1]
        i = min(N - 1, int(np.searchsorted(along, d, 'right') - 1))
        p = wall[i] + (wall[(i + 1) % N] - wall[i]) * (d - along[i]) / (along[i + 1] - along[i])
        put('pebble0', p[0], p[1] + 0.35, p[2], (1.05, 0.9, 1.05), n * 1.3, tint=HAPPY[n % 6], chunk=i // CHUNK)
for x, z, i in off_track(34, 34, 430):
    l = luck.uniform(14, 30)
    put('gumdrop0', x, FLOOR - 0.4, z, (l, l * luck.uniform(0.7, 1.05), l), luck.random() * 6, tint=luck.choice([0xFF9CC4, 0xC9A6FF, 0x9ADCFF, 0xFFD98A, 0xA8EBC0]), chunk=100 + int((math.atan2(z, x) / math.pi + 1) * 5.999))

KINDS = ['lollipop', 'chocolate', 'wrapped', 'cane', 'donut', 'lollipop', 'iceCream', 'chocolate', 'cotton', 'wrapped', 'lollipop', 'cupcake']
HOW_MANY = {k: len([n for n in parts if n.startswith(k)]) for k in set(KINDS)}
used, places = {k: 0 for k in HOW_MANY}, []
for n in range(int(lap['length'] / 13)):
    for side in (-1, 1):
        i = int(((6 + n * 13 + luck.uniform(-4, 4)) / STEP) % N)
        d = WIDTH[side][i] + luck.uniform(7, 17)
        x, z = POS[i, 0] + RIGHT[i, 0] * d * side, POS[i, 2] + RIGHT[i, 2] * d * side
        if around(x, z)[0] < 6.5:
            continue
        t = POS[(i + 1) % N] - POS[i - 1]
        places.append((x, z, i, math.atan2(-t[0], -t[2]) + side * 0.35, luck.uniform(0.9, 1.35), i // CHUNK))
places += [(x, z, i, luck.random() * 6, luck.uniform(1.3, 2), i // CHUNK) for x, z, i in off_track(60, 22)]
for n, (x, z, i, yaw, size, chunk) in enumerate(places):
    kind = KINDS[(n * 5 + (n >> 3)) % 12]
    used[kind] += 1
    lean = {'chocolate': (luck.uniform(-0.1, 0.1), luck.choice((-1, 1)) * luck.uniform(0.08, 0.2)), 'wrapped': (0, luck.uniform(-0.15, 0.15))}.get(kind, (0, 0))
    put(f'{kind}{used[kind] % HOW_MANY[kind]}', x, FLOOR - (0.3 if kind == 'chocolate' else 0), z, size, yaw, lean, chunk=chunk)
for n in range(int(lap['length'] / 6)):
    for side in (-1, 1):
        i = luck.randrange(N)
        d = WIDTH[side][i] + luck.uniform(4, 24)
        x, z = POS[i, 0] + RIGHT[i, 0] * d * side, POS[i, 2] + RIGHT[i, 2] * d * side
        if around(x, z)[0] > 3.5:
            put('pebble0', x, FLOOR + 0.3, z, luck.uniform(0.5, 1.1), n, tint=HAPPY[n % 6], chunk=i // CHUNK)

# ---------- Start gate: two canes and a checkered banner ----------
i = 2
wide = min(WIDTH[-1][i], WIDTH[1][i]) - 1.8
t = POS[i + 1] - POS[i - 1]
yaw = math.atan2(t[0], t[2])
spin = np.array(Matrix.Rotation(yaw, 3, 'Y'))


def gate(o, tint_of):
    modify(o, 'TRIANGULATE')
    pts = np.array([v.co[:] for v in o.data.vertices]) @ spin.T + POS[i]
    faces = np.array([p.vertices[:] for p in o.data.polygons])
    ground.add(pts, faces, np.array([tint_of(o.data.vertices[f[0]].co, p.center) for f, p in zip(faces, o.data.polygons)]), 0)
    bpy.data.objects.remove(o)


import toolbox
toolbox.root = bpy.data.objects.new('root', None)
for s in (-1, 1):
    o = turn([(-4, 0), (-4, 1.2)] + [(-4 + k * 0.5, 1.15) for k in range(1, 34)] + [(13, 0)], None, (s * wide, 0, 0), 'y', 32)
    gate(o, lambda v, c, s=s: C(0xF0325A) if math.sin(c.y * 1.8 + math.atan2(c.z, c.x - s * wide)) > 0 else C(0xFFFAF0))
    gate(ball((s * wide, 14, 0), 1.7, None, detail=20), lambda v, c: C(0xFFC22E))
cell = (wide * 2 + 1.7) / 14
for k in range(28):
    gate(block(((k % 14 - 6.5) * cell, 11.6 + (k // 14) * 1.3, 0), (cell, 1.3, 1.1), None, r=0.1, steps=1), lambda v, c, k=k: C(0xFFFAF0 if (k % 14 + k // 14) % 2 else 0xF0325A))

A, B = sweets.mesh('sweets lap'), ground.mesh('ground lap')
say('placed', len(A.data.polygons), len(B.data.polygons), 'triangles', len(places), 'sweets')

# ---------- Light ----------
s = bpy.context.scene
for o in list(s.collection.objects):
    if o not in (A, B):
        s.collection.objects.unlink(o)
clay = bpy.data.materials.new('clay')
clay.use_nodes = True
b = clay.node_tree.nodes['Principled BSDF']
b.inputs['Roughness'].default_value, b.inputs['Specular IOR Level'].default_value = 1, 0
colors = clay.node_tree.nodes.new('ShaderNodeVertexColor')
colors.layer_name = 'tint'
clay.node_tree.links.new(colors.outputs[0], b.inputs[0])
for o in (A, B):
    o.data.materials.append(clay)
    o.data.color_attributes.active_color = o.data.color_attributes['light']
    o.data.color_attributes.render_color_index = 1
world = s.world = bpy.data.worlds.new('sky')
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (0.86, 0.84, 1.0, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = 0.62
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
sun.data.energy, sun.data.angle, sun.data.color = 2.5, math.radians(3), (1, 0.93, 0.8)
sun.rotation_euler = Vector((-15, -42, 70)).to_track_quat('Z', 'Y').to_euler()
s.collection.objects.link(sun)
s.render.engine, s.cycles.samples, s.cycles.max_bounces, s.cycles.diffuse_bounces = 'CYCLES', 64, 2, 2
s.cycles.device = 'CPU'
bake = s.render.bake
bake.target, bake.use_pass_direct, bake.use_pass_indirect, bake.use_pass_color = 'VERTEX_COLORS', True, True, False
for o, pile in ((A, sweets), (B, ground)):
    active(o)
    bpy.ops.object.bake(type='DIFFUSE')
    light = np.empty(len(o.data.loops) * 4, 'f')
    o.data.color_attributes['light'].data.foreach_get('color', light)
    light, ids = light.reshape(-1, 4)[:, :3], np.empty(len(o.data.loops), 'i')
    o.data.loops.foreach_get('vertex_index', ids)
    # Corners that share a point receive the same light, which also clears the noise.
    total, times = np.zeros((len(o.data.vertices), 3)), np.bincount(ids, minlength=len(o.data.vertices))[:, None]
    for c in range(3):
        total[:, c] = np.bincount(ids, light[:, c], len(o.data.vertices))
    light = (total / np.maximum(times, 1))[ids]
    # The far floor starts under the near one, in the dark, so it takes the usual light of open ground.
    light[np.repeat(pile.chunk == 112, 3)] = np.median(light[np.repeat(pile.chunk >= 100, 3)], 0)
    say(o.name, 'light from', light.min(0).round(2), 'to', light.max(0).round(2), 'usual', np.median(light, 0).round(2))
    final = np.clip(light * np.repeat(pile.tint, 3, 0) / 2, 0, 1)  # Halved, so that strong light fits. The game doubles it.
    o.data.color_attributes['light'].data.foreach_set('color', np.c_[final, np.ones(len(final))].astype('f').ravel())

# ---------- Pieces ----------
pieces = []
for o, pile, name in ((A, sweets, 'sweets'), (B, ground, 'ground')):
    o.data.color_attributes.remove(o.data.color_attributes['tint'])
    o.data.materials.clear()
    points, faces = np.concatenate(pile.points), np.concatenate(pile.faces)
    if name == 'ground':  # The grain of the ground follows the world, in meters.
        flat = points[faces.ravel()]
        o.data.uv_layers[0].data.foreach_set('uv', (flat[:, [0, 2]] / 7).astype('f').ravel())
    slot = {c: k for k, c in enumerate(sorted(set(pile.chunk)))}
    for c in slot:
        o.data.materials.append(bpy.data.materials.new(f'{name}-{c}'))
    o.data.polygons.foreach_set('material_index', [slot[c] for c in pile.chunk])
    active(o)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.separate(type='MATERIAL')
    bpy.ops.object.mode_set(mode='OBJECT')
    for q in bpy.context.selected_objects:
        q.name = q.data.materials[q.data.polygons[0].material_index].name
        q.data.materials.clear()
        q.data.color_attributes.active_color_index = 0
        pieces.append(q)
bpy.ops.object.select_all(action='DESELECT')
for q in pieces:
    q.select_set(True)
bpy.ops.object.transform_apply(rotation=True)
bpy.ops.export_scene.gltf(filepath=f'{folder}/candy-lap.glb', export_format='GLB', export_draco_mesh_compression_enable=True, export_draco_position_quantization=17, export_draco_texcoord_quantization=14, use_selection=True, export_materials='NONE', export_normals=False, export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_animations=False)
bpy.ops.wm.save_as_mainfile(filepath=f'{folder}/candy-lap.blend')
say('done', len(pieces), 'pieces', os.path.getsize(f'{folder}/candy-lap.glb') // 1024, 'KB')
