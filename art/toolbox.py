"""Clay, cutters and finishes for the models. Coordinates are the game's: x right, y up, +z to the front, in meters."""
import bpy, bmesh, json, math, os, random
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree

root = None


def fresh():
    global root
    bpy.ops.wm.read_factory_settings(use_empty=True)
    root = bpy.data.objects.new('root', None)
    bpy.context.scene.collection.objects.link(root)
    root.rotation_euler.x = math.pi / 2  # Blender looks up along z, the game along y.


def linear(color):
    return [(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4) for c in (((color >> s) & 255) / 255 for s in (16, 8, 0))]


# ---------- Finishes ----------
finishes = {}


def finish(name, color, rough=0.35, metal=0.0, coat=0.0, bump=None, glow=0.0, fuzz=0.0, subsurface=0.0, painted=False):
    """bump is (kind, size of the detail in meters, depth). A painted finish takes its color from the points."""
    if name in finishes:
        return finishes[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    b = nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*linear(color), 1)
    for key, value in {'Roughness': rough, 'Metallic': metal, 'Coat Weight': coat, 'Coat Roughness': 0.12, 'Sheen Weight': fuzz, 'Sheen Roughness': 0.4, 'Subsurface Weight': subsurface, 'Subsurface Scale': 0.05}.items():
        b.inputs[key].default_value = value
    if glow:
        b.inputs['Emission Color'].default_value = (*linear(color), 1)
        b.inputs['Emission Strength'].default_value = glow
    if painted:
        paint = nodes.new('ShaderNodeVertexColor')
        paint.layer_name = 'paint'
        links.new(paint.outputs['Color'], b.inputs['Base Color'])
    if bump:
        kind, size, depth = bump
        place = nodes.new('ShaderNodeTexCoord')
        hill = nodes.new('ShaderNodeBump')
        hill.inputs['Distance'].default_value = depth
        if kind == 'scales':
            cells = nodes.new('ShaderNodeTexVoronoi')
            cells.feature = 'DISTANCE_TO_EDGE'
            cells.inputs['Scale'].default_value = 1 / size
            ramp = nodes.new('ShaderNodeMapRange')
            ramp.interpolation_type = 'SMOOTHSTEP'
            ramp.inputs['From Max'].default_value = 0.22
            links.new(place.outputs['Object'], cells.inputs['Vector'])
            links.new(cells.outputs['Distance'], ramp.inputs['Value'])
            links.new(ramp.outputs['Result'], hill.inputs['Height'])
        elif kind == 'mesh':  # Crossed wires over dark holes, as on the head of a microphone, for a part that lies along x.
            def sum_(how, a, c, clamp=False):
                n = nodes.new('ShaderNodeMath')
                n.operation, n.use_clamp = how, clamp
                for i, v in enumerate((a, c)):
                    if isinstance(v, (int, float)):
                        n.inputs[i].default_value = v
                    else:
                        links.new(v, n.inputs[i])
                return n.outputs[0]
            axes = nodes.new('ShaderNodeSeparateXYZ')
            links.new(place.outputs['Object'], axes.inputs[0])
            x, up = axes.outputs[0], sum_('SUBTRACT', axes.outputs[1], axes.outputs[2])
            waves = [sum_('ABSOLUTE', sum_('SINE', sum_('MULTIPLY', sum_(way, x, up), math.pi / size), 0), 0) for way in ('ADD', 'SUBTRACT')]
            wire = sum_('SUBTRACT', 1.35, sum_('MULTIPLY', sum_('MINIMUM', *waves), 1.9), True)
            links.new(wire, hill.inputs['Height'])
            tint = nodes.new('ShaderNodeMix')
            tint.data_type = 'RGBA'
            tint.inputs['A'].default_value, tint.inputs['B'].default_value = (0.012, 0.012, 0.018, 1), (*linear(color), 1)
            links.new(wire, tint.inputs['Factor'])
            links.new(tint.outputs['Result'], b.inputs['Base Color'])
        else:
            grit = nodes.new('ShaderNodeTexNoise')
            grit.inputs['Scale'].default_value = 1 / size
            grit.inputs['Detail'].default_value = 3
            links.new(place.outputs['Object'], grit.inputs['Vector'])
            links.new(grit.outputs['Fac'], hill.inputs['Height'])
        links.new(hill.outputs['Normal'], b.inputs['Normal'])
    finishes[name] = m
    return m


# ---------- Shapes ----------
def thing(mesh, material=None, name='part', smooth=True):
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    o.parent = root
    if material:
        mesh.materials.clear()
        mesh.materials.append(material)
    mesh.polygons.foreach_set('use_smooth', [smooth] * len(mesh.polygons))
    return o


def from_bmesh(bm, material, name='part'):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # Blender turns some closed shapes inside out, and whatever looks for hidden triangles would remove them.
    if all(e.is_manifold for e in bm.edges) and bm.calc_volume(signed=True) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return thing(mesh, material, name)


def turned(rot):
    from mathutils import Euler
    return Euler(rot).to_matrix().to_4x4()


def ball(at, size, material=None, rot=(0, 0, 0), detail=32):
    bm = bmesh.new()
    size = (size,) * 3 if isinstance(size, (int, float)) else size
    bmesh.ops.create_uvsphere(bm, u_segments=detail, v_segments=detail * 2 // 3, radius=1, matrix=Matrix.Translation(at) @ turned(rot) @ Matrix.Diagonal((*size, 1)))
    return from_bmesh(bm, material, 'ball')


def block(at, size, material=None, r=0.05, rot=(0, 0, 0), shape=None, steps=4):
    """A box with round edges. shape(x, y, z) moves the corners, given from -1 to 1, before rounding."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2)
    for v in bm.verts:
        c = Vector(shape(*v.co)) if shape else v.co
        v.co = Vector((c.x * size[0] / 2, c.y * size[1] / 2, c.z * size[2] / 2))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=steps, profile=0.5, affect='EDGES', clamp_overlap=True)
    bm.transform(Matrix.Translation(at) @ turned(rot))
    return from_bmesh(bm, material, 'block')


def loft(rings, material=None, around=48, smooth_rings=True):
    """Each ring is (center, half width, half height, squareness), standing across the z axis."""
    bm = bmesh.new()
    if smooth_rings:
        rings = curve_through(rings)
    loops = []
    for (x, y, z), w, h, square in rings:
        loop = []
        for i in range(around):
            a = 2 * math.pi * i / around
            c, s = math.cos(a), math.sin(a)
            loop.append(bm.verts.new((x + w * math.copysign(abs(c) ** (2 / square), c), y + h * math.copysign(abs(s) ** (2 / square), s), z)))
        loops.append(loop)
    for a, b in zip(loops, loops[1:]):
        for i in range(around):
            bm.faces.new((a[i], a[(i + 1) % around], b[(i + 1) % around], b[i]))
    bm.faces.new(loops[0][::-1])
    bm.faces.new(loops[-1])
    return from_bmesh(bm, material, 'loft')


def smooth_line(points, between=6):
    """More points along a curve through the given ones."""
    pts, out = [Vector(p) for p in points], []
    for i in range(len(pts) - 1):
        a, b, c, d = (pts[max(0, min(len(pts) - 1, i + k))] for k in (-1, 0, 1, 2))
        for s in range(between):
            t = s / between
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [pts[-1]]


def slab(outline, x0, x1, material=None, r=0.04, steps=3):
    """A board cut along an outline of (depth, height) points, from x0 to x1, with round edges."""
    bm = bmesh.new()
    a, b = ([bm.verts.new((x, y, z)) for z, y in outline] for x in (x0, x1))
    faces = [bm.faces.new(a), bm.faces.new(b[::-1])]
    for i in range(len(a)):
        j = (i + 1) % len(a)
        bm.faces.new((a[j], a[i], b[i], b[j]))
    bmesh.ops.bevel(bm, geom=list({e for f in faces for e in f.edges}), offset=r, segments=steps, profile=0.5, affect='EDGES', clamp_overlap=True)
    return modify(from_bmesh(bm, material, 'slab'), 'WEIGHTED_NORMAL')  # Keeps the large faces flat.


def curve_through(rings, between=6):
    flat = [[*c, w, h, s] for c, w, h, s in rings]
    out = []
    for i in range(len(flat) - 1):
        p0, p1, p2, p3 = (flat[max(0, min(len(flat) - 1, i + k))] for k in (-1, 0, 1, 2))
        for step in range(between):
            t = step / between
            v = [0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(p0, p1, p2, p3)]
            out.append((v[:3], max(v[3], 0.001), max(v[4], 0.001), max(2, v[5])))
    f = flat[-1]
    return out + [(f[:3], f[3], f[4], f[5])]


def tube(points, r, material=None, taper=None, around=12, closed=False, steps=8):
    """A rope through the points. taper(t) scales its thickness from the first point to the last."""
    pts = [Vector(p) for p in points]
    n, path = len(pts), []
    for i in range(n if closed else n - 1):
        ids = [(i + k) % n if closed else max(0, min(n - 1, i + k)) for k in (-1, 0, 1, 2)]
        a, b, c, d = (pts[j] for j in ids)
        for s in range(steps):
            t = s / steps
            path.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed:
        path.append(pts[-1])
    bm, loops, side, m = bmesh.new(), [], None, len(path)
    for i, p in enumerate(path):
        way = (path[(i + 1) % m] - path[i - 1]) if closed else (path[min(m - 1, i + 1)] - path[max(0, i - 1)])
        way.normalize()
        side = way.orthogonal() if side is None else side - way * side.dot(way)
        side.normalize()
        up, size = way.cross(side), r * (taper(i / (m - 1)) if taper else 1)
        loops.append([bm.verts.new(p + (side * math.cos(a) + up * math.sin(a)) * max(size, 0.0005)) for a in (2 * math.pi * k / around for k in range(around))])
    for i in range(m if closed else m - 1):
        a, b = loops[i], loops[(i + 1) % m]
        shift = min(range(around), key=lambda k: (a[0].co - b[k].co).length) if closed and i == m - 1 else 0
        for k in range(around):
            bm.faces.new((a[k], a[(k + 1) % around], b[(k + 1 + shift) % around], b[(k + shift) % around]))
    if not closed:
        bm.faces.new(loops[0][::-1])
        bm.faces.new(loops[-1])
    return from_bmesh(bm, material, 'tube')


def turn(profile, material=None, at=(0, 0, 0), axis='x', around=64):
    """A shape made on a lathe. The profile lists (along the axis, radius)."""
    bm, loops = bmesh.new(), []
    for a in (2 * math.pi * k / around for k in range(around)):
        loops.append([bm.verts.new({'x': (d, r * math.cos(a), r * math.sin(a)), 'y': (r * math.cos(a), d, r * math.sin(a)), 'z': (r * math.cos(a), r * math.sin(a), d)}[axis]) for d, r in profile])
    for i in range(around):
        a, b = loops[i], loops[(i + 1) % around]
        for k in range(len(profile) - 1):
            bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.transform(Matrix.Translation(at))
    return from_bmesh(bm, material, 'turned')


def tooth(at, length, r, material, way=(0, -1, 0), bend=(0, 0, 0)):
    at, way, bend = Vector(at), Vector(way).normalized(), Vector(bend)
    return tube([at - way * length * 0.15, at + way * length * 0.35 + bend * 0.25, at + way * length * 0.75 + bend * 0.7, at + way * length + bend], r, material, lambda t: (1 - t ** 1.7) * 0.94 + 0.06, around=14, steps=5)


# ---------- Clay ----------
def active(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def modify(o, kind, **options):
    active(o)
    m = o.modifiers.new(kind, kind)
    for k, v in options.items():
        setattr(m, k, v)
    bpy.ops.object.modifier_apply(modifier=m.name)
    return o


def join(parts, material=None, name='joined'):
    active(parts[0])
    for o in parts:
        o.select_set(True)
    if len(parts) > 1:
        bpy.ops.object.join()
    o = parts[0]
    o.name = name
    if material:
        o.data.materials.clear()
        o.data.materials.append(material)
        o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons))
    return o


def fuse(parts, material, grain=0.02, soften=6, name='clay'):
    """Melts the parts into a single skin, with soft creases where they met."""
    o = join(parts, material, name)
    modify(o, 'REMESH', mode='VOXEL', voxel_size=grain, use_smooth_shade=True)
    if soften:
        modify(o, 'SMOOTH', factor=0.5, iterations=soften)
    return o


def ruffle(o, size, depth):
    """Uneven bumps, as on fur or cloth."""
    moved = [v.co + v.normal * noise.noise(v.co / size) * depth for v in o.data.vertices]
    o.data.vertices.foreach_set('co', [c for p in moved for c in p])
    o.data.update()
    return o


def carve(o, cutters):
    for c in cutters:
        modify(o, 'BOOLEAN', operation='DIFFERENCE', object=c, solver='EXACT')
        bpy.data.objects.remove(c)
    return o


def copy(o, mirror=False):
    c = o.copy()
    c.data = o.data.copy()
    bpy.context.scene.collection.objects.link(c)
    if mirror:
        c.data.transform(Matrix.Diagonal((-1, 1, 1, 1)))
        c.data.flip_normals()
    return c


def both(o):
    return [o, copy(o, True)]


def paint(o, color_at):
    """color_at(point, normal) gives a color for each point of the shape."""
    # Writing a color makes Blender forget the normals, so every point is read first.
    points = [(v.co.copy(), v.normal.copy()) for v in o.data.vertices]
    colors = [c for p, n in points for c in (*color_at(p, n), 1)]
    o.data.color_attributes.new('paint', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', colors)


def mix(a, b, t):
    t = max(0, min(1, t))
    return [x + (y - x) * t for x, y in zip(a, b)]


def smoothstep(a, b, x):
    t = max(0, min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


class Skin:
    """Finds the surface of a shape, so that details lie on it."""

    def __init__(self, o):
        self.tree = BVHTree.FromPolygons([v.co.copy() for v in o.data.vertices], [p.vertices[:] for p in o.data.polygons])

    def hit(self, start, way, out=0.0):
        spot, normal, _, _ = self.tree.ray_cast(Vector(start), Vector(way).normalized())
        if spot is None:
            return None
        if normal.dot(Vector(way)) > 0:
            normal = -normal
        return spot + normal * out

    def front(self, x, y, out=0.0, z=6):
        return self.hit((x, y, z), (0, 0, -1), out)


# ---------- Photo ----------
def studio(size=(1100, 900), samples=64):
    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE'
    s.eevee.taa_render_samples = samples
    s.eevee.use_raytracing = True
    s.render.resolution_x, s.render.resolution_y = size
    s.view_settings.view_transform = 'Standard'
    s.world = bpy.data.worlds.new('sky')
    s.world.use_nodes = True
    s.world.node_tree.nodes['Background'].inputs[0].default_value = (0.72, 0.8, 1, 1)
    s.world.node_tree.nodes['Background'].inputs[1].default_value = 0.55
    ground = bpy.data.materials.new('ground')
    ground.use_nodes = True
    ground.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.36, 0.52, 0.62, 1)
    bpy.ops.mesh.primitive_plane_add(size=80)
    bpy.context.object.data.materials.append(ground)
    for at, power, wide, color in [((-5, -6, 8), 900, 4, (1, 0.94, 0.84)), ((7, -3, 4), 220, 5, (0.8, 0.9, 1)), ((2, 8, 6), 500, 4, (1, 0.96, 0.9))]:
        lamp = bpy.data.objects.new('lamp', bpy.data.lights.new('lamp', 'AREA'))
        lamp.data.energy, lamp.data.size, lamp.data.color = power, wide, color
        lamp.location = at
        lamp.rotation_euler = (Vector((0, 0, 1)) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
        s.collection.objects.link(lamp)


def photo(path, eye, to, lens=50):
    s = bpy.context.scene
    camera = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    s.collection.objects.link(camera)
    place = lambda p: Vector((p[0], -p[2], p[1]))
    camera.location = place(eye)
    camera.rotation_euler = (place(to) - place(eye)).to_track_quat('-Z', 'Y').to_euler()
    camera.data.lens = lens
    s.camera = camera
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)


def sun_of(track):
    """Where the sun, or the moon, of a track is in the sky, and where its light comes from. The game reads the same file."""
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../packages/game/src/world/suns.json')
    with open(path) as file:
        sun = json.load(file)[track]

    def towards(up):
        a, e = math.radians(sun['around']), math.radians(up)
        return Vector((math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)))
    return towards(sun['up']), towards(sun['lightUp'])


def shine_from(lamp, towards):
    """Turns a sun lamp of Blender, where z goes up, to a direction of the game."""
    lamp.rotation_euler = Vector((towards.x, -towards.z, towards.y)).to_track_quat('Z', 'Y').to_euler()
