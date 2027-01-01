"""What the laps of all tracks share: the road and the land as one shape with plain colors, the scenery that shades it, the light worked
out in Blender, and the pieces that a game can skip when they are out of view."""
import sys, os, json, time
sys.path.append(os.path.dirname(__file__))
from toolbox import *
from shade import Atlas
import numpy as np

began = time.time()
say = lambda *w: print(f'[{time.time() - began:.0f}s]', *w, flush=True)
C = lambda c: np.array(linear(c))
CHUNK = 50  # Points of the lap in each piece.
AROUND = 12  # Pieces of the land around the track, from number 100 on. The horizon is number 112.
HORIZON = 112


def sector(x, z):
    """The piece of the land where a point is."""
    return 100 + ((np.arctan2(z, x) / math.pi + 1) * (AROUND / 2 - 0.001)).astype(int)


class Pile:
    def __init__(self):
        self.tops = []
        self.points, self.faces, self.tints, self.uvs, self.chunks, self.count = [], [], [], [], [], 0

    def add(self, points, faces, tint, chunk, uv=None, top=False):
        """tint: one color per face, or a single one. uv: one pair per corner. Each top has its own view from above."""
        points, faces = np.asarray(points, 'f'), np.asarray(faces, 'i')
        if top:
            self.tops.append((len(self.faces), points, faces))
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


class Lap:
    """`half` is half of the width of the road and `floor` the height of the land, in meters."""

    def __init__(self, folder, name, half, floor):
        lap = json.load(open(f'{folder}/{name}-lap.json'))
        self.folder, self.name, self.half, self.floor, self.length = folder, name, half, floor, lap['length']
        self.pos, self.right, self.width = np.array(lap['pos']), np.array(lap['right']), {-1: np.array(lap['left']), 1: np.array(lap['rightWidth'])}
        self.n = len(self.pos)
        self.step = self.length / self.n
        self.atlas = Atlas(self)
        self.moving = Pile()
        self.ground, self.paint, self.scenery, self.standing, self.parts, self.shining, self.lamps = Pile(), Pile(), Pile(), {}, {}, {}, []

    def around(self, x, z):
        """Meters to the nearest edge of the track, negative inside it, and where along the lap that is."""
        dx, dz = x - self.pos[:, 0], z - self.pos[:, 2]
        side = np.where(dx * self.right[:, 0] + dz * self.right[:, 2] < 0, self.width[-1], self.width[1])
        gap = np.hypot(dx, dz) - side
        i = int(gap.argmin())
        return gap[i], i

    # ---------- Ground ----------
    def grid(self, rows, colors, chunks, pile=None, road=None):
        """Rows of points, given as an array (rows, columns, 3). colors(row, column) paints each square."""
        n, m, _ = rows.shape
        i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij')
        a = (i * m + j).ravel()
        faces = np.stack([np.c_[a, a + 1, a + m + 1], np.c_[a, a + m + 1, a + m]], 1).reshape(-1, 3)
        tint = np.repeat(np.array([colors(r, c) for r, c in zip(i.ravel(), j.ravel())]), 2, 0)
        uv = None
        if road is not None:
            along, side = road
            uv = self.atlas.strip(along.ravel()[faces], side.ravel()[faces]).reshape(-1, 2)
        (pile or self.ground).add(rows.reshape(-1, 3), faces, tint, np.repeat(np.array([chunks(r) for r in i.ravel()]), 2), uv)

    def ribbon(self, offsets, colors, first=0, last=None, paint=False):
        """offsets: a list of (meters to the right for each point of the lap, height, whether it is a height in the world instead of above the road).
        `paint` is for thin lines on the ground, which give no shade to what is under them."""
        rows = self.strip(offsets, first, last)
        along = np.arange(first, first + len(rows))
        ids = along % self.n
        side = np.stack([np.broadcast_to(d, self.n)[ids] for d, _, _ in offsets], 1)
        # Only the surface between the barriers has one height at each offset.
        road = None
        if np.all(np.diff(side) > 0) and np.all(side[:, 0] < self.width[1][ids]) and np.all(side[:, -1] > -self.width[-1][ids]):
            road = np.broadcast_to(along[:, None], side.shape), side
        self.grid(rows, lambda r, c: colors((r + first) % self.n, c), lambda r: ((r + first) % self.n) // CHUNK, self.paint if paint else None, road)

    def glow(self, name, offsets, along, row, first=0, last=None):
        """A strip that shines, in pieces of its own called after `name`. along(point) and row say where it is in the moving picture of the lamps."""
        rows = self.strip(offsets, first, last)
        n, m, _ = rows.shape
        i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij')
        i, j = i.ravel(), j.ravel()
        a = i * m + j
        faces = np.stack([np.c_[a, a + 1, a + m + 1], np.c_[a, a + m + 1, a + m]], 1).reshape(-1, 3)
        ends = np.stack([np.c_[i, i, i + 1], np.c_[i, i + 1, i + 1]], 1).reshape(-1) + first
        uv = np.c_[[along(e) for e in ends], np.full(len(ends), row)].astype('f')
        self.shining.setdefault(name, Pile()).add(rows.reshape(-1, 3), faces, (1, 1, 1), np.repeat((i + first) % self.n // (CHUNK * 2), 2), uv)

    def strip(self, offsets, first, last):
        N = self.n
        ids = np.arange(first, (N if last is None else last) + 1) % N
        rows = np.zeros((len(ids), len(offsets), 3))
        for c, (d, y, world) in enumerate(offsets):
            rows[:, c] = self.pos[ids] + self.right[ids] * np.broadcast_to(d, N)[ids][:, None]
            if world:
                rows[:, c, 1] = np.broadcast_to(y, N)[ids]
            else:
                rows[:, c, 1] += np.broadcast_to(y, N)[ids]
        return rows

    def spot(self, s, d, up=0.04):
        """A place of the road, in meters along the lap and to the right."""
        f = s / self.step % self.n
        i, j, k = int(f), (int(f) + 1) % self.n, f % 1
        return (self.pos[i] * (1 - k) + self.pos[j] * k) + (self.right[i] * (1 - k) + self.right[j] * k) * d + [0, up, 0]

    def start(self, light, dark):
        """The checkered line and the places of src/race/grid.js: a line across the nose and a short one along each side, open at the back."""
        house, light, dark = self.half / 5, C(light), C(dark)
        for x in range(10):
            for y in range(2):
                self.ribbon([(x * house - self.half, 0.035, False), ((x + 1) * house - self.half, 0.035, False)], lambda r, c, x=x, y=y: light if (x + y) % 2 else dark, y * 2, y * 2 + 2, paint=True)

        def paint_slot(s0, s1, d0, d1):
            along = np.array([s0, s0, s1, s1]) / self.step % self.n
            faces = np.array([(0, 1, 2), (0, 2, 3)])
            uv = self.atlas.strip(along[faces], np.array([d0, d1, d1, d0])[faces])
            self.paint.add([self.spot(s0, d0), self.spot(s0, d1), self.spot(s1, d1), self.spot(s1, d0)], faces, light, (self.n - 1) // CHUNK, uv.reshape(-1, 2))
        for id_ in range(10):
            front, center, line = -6 - id_ * 4 + 3, (1 if id_ % 2 else -1) * self.half * 0.35, 0.28
            left, right = center - 2.3, center + 2.3
            paint_slot(front - line, front, left, right)
            paint_slot(front - 2.4, front - line, left, left + line)
            paint_slot(front - 2.4, front - line, right - line, right)

    def flat(self, rough=lambda x, z: 0):
        """Land at the height of the floor, with bumps that disappear near the track."""
        return lambda x, z, gap: self.floor + rough(x, z) * smoothstep(0, 12, gap)

    def land(self, color, height, reach=340, cell=3.2):
        """The land around the track, in small squares so that shadows have a shape. color(x, z) paints it and height(x, z, gap) says how high it is, `gap` meters from the track."""
        line = np.arange(-reach, reach + 1, cell)
        where, spots, cells = {}, [], []
        gaps = np.array([[self.around(x, z)[0] for x in line] for z in line])
        for a, z in enumerate(line):
            for b, x in enumerate(line):
                where[a, b] = len(spots)
                spots.append((x, height(x, z, gaps[a, b]), z))
        for a in range(len(line) - 1):
            for b in range(len(line) - 1):
                if gaps[a:a + 2, b:b + 2].min() > -5:
                    i, j, k, l = where[a, b], where[a, b + 1], where[a + 1, b + 1], where[a + 1, b]
                    cells += [(i, k, j), (i, l, k)]
        cells = np.array(cells)
        middle = np.array(spots)[cells].mean(1)
        self.ground.add(spots, cells, np.array([color(x, z) for x, _, z in middle]), sector(middle[:, 0], middle[:, 2]), top=True)
        rim = [(math.cos(a) * r, self.floor - 0.3, math.sin(a) * r) for r in (reach - 10, 900) for a in (2 * math.pi * k / 48 for k in range(48))]
        self.ground.add(rim, [f for k in range(48) for f in ((k, 48 + (k + 1) % 48, 48 + k), (k, (k + 1) % 48, 48 + (k + 1) % 48))], color(reach, 0), HORIZON)

    # ---------- Scenery ----------
    def bring(self, file):
        """The simple version of each piece of the scenery, to cast its shade on the ground."""
        with bpy.data.libraries.load(f'{self.folder}/{file}-far.blend') as (src, dst):
            dst.objects = [file]
        model = dst.objects[0]
        me = model.data
        P, V, OF = np.empty(len(me.vertices) * 3, 'f'), np.empty(len(me.loops), 'i'), np.empty(len(me.polygons), 'i')
        me.vertices.foreach_get('co', P)
        me.loops.foreach_get('vertex_index', V)
        me.attributes['thing'].data.foreach_get('value', OF)
        P, V = P.reshape(-1, 3), V.reshape(-1, 3)
        for i, (name, big) in enumerate(zip(model['names'], model['big'])):
            ids, faces = np.unique(V[OF == i], return_inverse=True)
            self.parts[name] = ((P[ids] - [i * 40, 0, 0]) / big, faces.reshape(-1, 3))

    def shade(self, name, x, y, z, size=1, yaw=0, lean=(0, 0), tint=0xFFFFFF):
        """Moving things only contribute to the soft vertex light."""
        self.caster(self.moving, name, x, y, z, size, yaw, lean, tint)

    def caster(self, pile, name, x, y, z, size, yaw, lean, tint):
        size = np.broadcast_to(size, 3)
        if name in self.parts:
            points, faces = self.parts[name]
            m = np.array((Matrix.Rotation(yaw, 3, 'Y') @ Matrix.Rotation(lean[0], 3, 'X') @ Matrix.Rotation(lean[1], 3, 'Z')))
            pile.add((points * size) @ m.T + [x, y, z], faces, C(tint), 0)

    def put(self, name, x, y, z, size=1, yaw=0, lean=(0, 0), tint=0xFFFFFF):
        self.caster(self.scenery, name, x, y, z, size, yaw, lean, tint)
        size = np.broadcast_to(size, 3)
        self.standing.setdefault(name, []).append([round(float(v), 3) for v in (x, y, z, *size, yaw % (2 * math.pi), *lean)] + [tint])

    def lamp(self, at, color, power, size=0.6):
        """A lamp that lights what is around it. It only exists in the light that Blender works out."""
        self.lamps.append((at, color, power, size))

    def gate(self, post, brick, light, dark):
        """Two posts and a checkered banner over the line. `post` names both, or one for each side."""
        i = 2
        wide = min(self.width[-1][i], self.width[1][i]) - 1.8
        t = self.pos[i + 1] - self.pos[i - 1]
        yaw = math.atan2(t[0], t[2])
        spin = np.array(Matrix.Rotation(yaw, 3, 'Y'))
        for s, name in zip((-1, 1), (post, post) if isinstance(post, str) else post):
            self.put(name, *(np.array([s * wide, 0, 0]) @ spin.T + self.pos[i]), yaw=yaw)
        cell = (wide * 2 + 1.7) / 14
        for k in range(28):
            self.put(brick, *(np.array([(k % 14 - 6.5) * cell, 11.6 + (k // 14) * 1.3, 0]) @ spin.T + self.pos[i]), (cell / 3.7, 1, 1), yaw, tint=light if (k % 14 + k // 14) % 2 else dark)

    # ---------- Light ----------
    def finish(self, places, sky, strength, sun_color, energy, upright=False, darkest=0, calm=None, buried=0, bounce=None):
        """Works out the light and writes the pieces and the places. `upright` lays the grain on the walls too, instead of only from above.
        `darkest` is the least light of the land, as a share of the usual: its points are far apart, so the dark under a thing spreads around it.
        `calm(points)` says which points take the light of the ones beside them too, which clears stains.
        A point with less light than `buried` is inside something, and takes the light of the ones beside it, or its dark would reach what the player sees.
        `bounce` is the color and the strength of the light that comes back from far below, for a track that floats."""
        json.dump(self.standing, open(f'{self.folder}/{places}.json', 'w'), separators=(',', ':'))
        A, B = self.scenery.mesh('scenery lap'), self.ground.mesh('ground lap')
        baked = [(B, self.ground)]
        if self.paint.count:
            baked.append((self.paint.mesh('paint lap'), self.paint))
            baked[1][0].visible_diffuse = baked[1][0].visible_shadow = False
        lit = [A, *(o for o, _ in baked)]
        if self.moving.count:
            moving = self.moving.mesh('moving')
            lit.append(moving)
        say('placed', *(len(o.data.polygons) for o in lit), 'triangles')
        s = bpy.context.scene
        for o in list(s.objects):  # Blender opens with a lamp and a cube of its own.
            if o not in lit:
                bpy.data.objects.remove(o)
        clay = bpy.data.materials.new('clay')
        clay.use_nodes = True
        b = clay.node_tree.nodes['Principled BSDF']
        b.inputs['Roughness'].default_value, b.inputs['Specular IOR Level'].default_value = 1, 0
        colors = clay.node_tree.nodes.new('ShaderNodeVertexColor')
        colors.layer_name = 'tint'
        clay.node_tree.links.new(colors.outputs[0], b.inputs[0])
        for o in lit:
            o.data.materials.append(clay)
            o.data.color_attributes.active_color = o.data.color_attributes['light']
            o.data.color_attributes.render_color_index = 1
        world = s.world = bpy.data.worlds.new('sky')
        world.use_nodes = True
        world.node_tree.nodes['Background'].inputs[0].default_value = (*sky, 1)
        world.node_tree.nodes['Background'].inputs[1].default_value = strength
        sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
        sun.data.energy, sun.data.angle, sun.data.color = energy, math.radians(3), sun_color
        shine_from(sun, sun_of(self.name)[1])
        s.collection.objects.link(sun)
        if bounce:
            back = bpy.data.objects.new('bounce', bpy.data.lights.new('bounce', 'SUN'))
            back.data.color, back.data.energy, back.data.angle = bounce[0], bounce[1], math.radians(120)
            shine_from(back, Vector((0, -1, 0)))
            s.collection.objects.link(back)
        for (x, y, z), color, power, size in self.lamps:
            o = bpy.data.objects.new('lamp', bpy.data.lights.new('lamp', 'POINT'))
            o.data.energy, o.data.color, o.data.shadow_soft_size, o.location = power, linear(color), size, (x, -z, y)
            s.collection.objects.link(o)
        s.render.engine, s.cycles.samples, s.cycles.max_bounces, s.cycles.diffuse_bounces = 'CYCLES', int(os.environ.get('SAMPLES', 64)), 2, 2  # Fewer are enough for a draft.
        s.cycles.device = 'CPU'
        bake = s.render.bake
        bake.target, bake.use_pass_direct, bake.use_pass_indirect, bake.use_pass_color = 'VERTEX_COLORS', True, True, False

        def vertex_light(o):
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
            each = total / np.maximum(times, 1)
            return each, ids

        # Keep full light where no single shadow can describe a face.
        finals, maps, minimum = [], [], 0
        for o, pile in baked:
            each, ids = vertex_light(o)
            uv = self.atlas.layout(pile) if pile is self.ground else np.concatenate(pile.uvs).reshape(-1, 3, 2)
            faces = ids.reshape(-1, 3)
            a, b = faces.ravel(), faces[:, [1, 2, 0]].ravel()
            hidden = each.max(1) < buried
            uv[hidden[faces].any(1)] = 0
            for _ in range(12 if buried else 0):
                around, beside = np.zeros_like(each), np.zeros(len(each))
                for p, q in ((a, b), (b, a)):
                    seen = ~hidden[q]
                    around += np.stack([np.bincount(p[seen], each[q[seen], c], len(each)) for c in range(3)], 1)
                    beside += np.bincount(p[seen], minlength=len(each))
                found = hidden & (beside > 0)
                each[found] = around[found] / beside[found][:, None]
                hidden &= ~found
            if calm:
                chosen = calm(np.concatenate(pile.points))
                uv[chosen[faces].any(1)] = 0
                for _ in range(10):
                    around = sum(np.stack([np.bincount(p, each[q, c], len(each)) for c in range(3)], 1) for p, q in ((a, b), (b, a)))
                    beside = np.bincount(a, minlength=len(each)) + np.bincount(b, minlength=len(each))
                    each[chosen] = (each * 0.4 + 0.6 * around / np.maximum(beside, 1)[:, None])[chosen]
            light = each[ids]
            # The far floor starts under the near one, in the dark, so it takes the usual light of open ground.
            if HORIZON in pile.chunk:
                light[np.repeat(pile.chunk == HORIZON, 3)] = np.median(light[np.repeat(pile.chunk >= 100, 3)], 0)
            if darkest and np.any(pile.chunk >= 100):
                land = np.repeat(pile.chunk >= 100, 3)
                floor = np.median(light[land], 0) * darkest
                minimum = floor @ [.2126, .7152, .0722]
                light[land] = np.maximum(light[land], floor)
            say(o.name, 'light from', light.min(0).round(2), 'to', light.max(0).round(2), 'usual', np.median(light, 0).round(2))
            maps.append(uv)
            finals.append(light)

        # Only the open light goes into the colors of the mapped faces.
        if self.moving.count:
            moving.hide_render = True
        sun.data.angle = math.radians(1)
        A.hide_render = True
        B.visible_shadow = False
        for i, (o, part) in enumerate(baked):
            opened, ids = vertex_light(o)
            if o is B:
                road_light = opened[ids]
            uv = maps[i].reshape(-1, 2)
            mapped = uv[:, 0] > 0
            finals[i][mapped] = opened[ids[mapped]]
            finals[i] = np.clip(finals[i] * np.repeat(part.tint, 3, 0) / 2, 0, 1)
        B.visible_shadow = True
        A.hide_render = False
        say('shade', self.atlas.width, self.atlas.height)
        self.atlas.bake(B, clay, maps[0], road_light, minimum)
        pile = Pile()
        for o, part in baked:
            pile.add(np.concatenate(part.points), np.concatenate(part.faces), part.tint, part.chunk)
            bpy.data.objects.remove(o)
        o, final = pile.mesh('ground lap'), np.concatenate(finals)
        o.data.color_attributes['light'].data.foreach_set('color', np.c_[final, np.ones(len(final))].astype('f').ravel())

        # ---------- Pieces ----------
        pieces = []
        o.data.color_attributes.remove(o.data.color_attributes['tint'])
        points, faces = np.concatenate(pile.points), np.concatenate(pile.faces)
        # The grain of the ground follows the world, in meters.
        flat = points[faces.ravel()]
        uv = flat[:, [0, 2]].copy()
        if upright:
            a, b, c = flat[::3], flat[1::3], flat[2::3]
            way = np.cross(b - a, c - a)
            way = np.repeat(np.abs(way) / np.maximum(1e-9, np.linalg.norm(way, axis=1, keepdims=True)), 3, 0)
            for axis, other in ((0, 2), (2, 0)):
                wall = (way[:, 1] < 0.6) & (way[:, axis] >= way[:, other])
                uv[wall] = flat[wall][:, [other, 1]]
        o.data.uv_layers[0].data.foreach_set('uv', (uv / 7).astype('f').ravel())

        shade = self.atlas.coordinates(maps)
        o.data.uv_layers.new(name='shade').data.foreach_set('uv', shade.astype('f').ravel())

        def cut(o, chunks, name):
            slot = {c: k for k, c in enumerate(sorted(set(chunks)))}
            for c in slot:
                o.data.materials.append(bpy.data.materials.new(f'{name}-{c}'))
            o.data.polygons.foreach_set('material_index', [slot[c] for c in chunks])
            active(o)
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.mesh.separate(type='MATERIAL')
            bpy.ops.object.mode_set(mode='OBJECT')
            for q in bpy.context.selected_objects:
                q.name = q.data.materials[q.data.polygons[0].material_index].name
                q.data.materials.clear()
                q.data.color_attributes.active_color_index = 0
                pieces.append(q)
        cut(o, pile.chunk, 'ground')
        for name, shine in self.shining.items():
            o = shine.mesh(name)
            o.data.color_attributes.remove(o.data.color_attributes['light'])
            cut(o, shine.chunk, name)
        bpy.ops.object.select_all(action='DESELECT')
        for q in pieces:
            q.select_set(True)
        bpy.ops.object.transform_apply(rotation=True)
        bpy.ops.export_scene.gltf(filepath=f'{self.folder}/{self.name}-lap.glb', export_format='GLB', export_draco_mesh_compression_enable=True, export_draco_position_quantization=17, export_draco_texcoord_quantization=14, use_selection=True, export_materials='NONE', export_normals=False, export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_animations=False)
        bpy.ops.wm.save_as_mainfile(filepath=f'{self.folder}/{self.name}-lap.blend')
        say('done', len(pieces), 'pieces', os.path.getsize(f'{self.folder}/{self.name}-lap.glb') // 1024, 'KB')
