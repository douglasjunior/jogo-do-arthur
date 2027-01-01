"""The podium, a piece of the road that rises for the winners.
blender -b -P art/podium.py -- folder [folder of the heroes, to photograph them on it]

Every track has its own, made of what that track is made of. A name that ends in "-metal" shines and one in "-glow" is a light."""
import sys, os
sys.path.append(os.path.dirname(__file__))
import colorsys, random
from toolbox import *
from items import place, tint, trophy

WHITE = 0xFFFFFF
METALS = {1: 0xFFC21A, 2: 0xE6ECF7, 3: 0xD9803F}
FLAT, RAMP, FOOT, DEEP = 2.95, 1.1, 0.75, 3.7  # Meters: the level part under each kart, the slopes between them, the ends, and across the road.
STEPS = {1: (0, 2.75), 2: (-FLAT - RAMP, 1.9), 3: (FLAT + RAMP, 1.45)}  # Middle and height. The game reads the same in src/ui/podium.js.

# The colors come from art/<track>_lap.py. "around" and "floor" are only for the photo.
LOOKS = {
    'mushrooms': dict(road=0x514B65, side=0xFFF0CA, line=0xFFCA35, around=0x6EE5FD, floor=0x514B65),
    'waterfalls': dict(road=0x506690, side=0xF3DAB0, line=0xFFDA50, joint=0xBA855D, around=0xCEF0FA, floor=0x506690),
    'clouds': dict(road=0x6A6FB0, side=0x8CCBFF, line=0xFFE27A, around=0x9FD6FF, floor=0x6A6FB0),
    'candy': dict(road=0x9C6242, side=0x7A4429, line=0xFFF3DC, joint=0x54301F, course=0.8, stone=0.95, straight=True, around=0xFFB3D4, floor=0x9C6242),
    'blocks': dict(road=0x868296, side=0x9C98AE, line=0xFFD84A, joint=0x6F6A80, around=0xFFA07A, floor=0x6F6B78),
    'northPole': dict(road=0x6D7DAB, side=0x9FD0FC, line=0xFFF3C4, joint=0xE2F1FF, around=0x34509C, floor=0x5F6F9F),
    'stars': dict(road=0x6E7280, side=0xC9804F, line=0xF2B02E, around=0x7A5A60, floor=0x5F6371),
    'motherboard': dict(road=0x35506A, side=0x2A3B50, line=0xFFFFFF, around=0x2FB5C4, floor=0x35506A),
}


def ease(t):
    return t * t * (3 - 2 * t)


def crest(n=20):
    """The line of the road from the front, from the left foot to the right one, as (x, height)."""
    (_, top), (left, a), (right, b) = STEPS[1], STEPS[2], STEPS[3]
    half, out = FLAT / 2, []
    for (x0, y0), (x1, y1) in [((left - half - FOOT, 0), (left - half, a)), ((left + half, a), (-half, top)), ((half, top), (right - half, b))]:
        out += [(x0 + (x1 - x0) * t, y0 + (y1 - y0) * ease(t)) for t in (i / n for i in range(n + 1))]
    # The ends fall like a ramp that rounds off at the top.
    out[:n + 1] = [(left - half - FOOT + FOOT * t, a * math.sin(t * math.pi / 2) ** 0.8) for t in (i / n for i in range(n + 1))]
    return out + [(right + half + FOOT * t, b * math.cos(t * math.pi / 2) ** 0.8) for t in (i / n for i in range(n + 1))]


def evenly(points, step):
    """The same line with points at equal distances, each with the direction of the line."""
    pts = [Vector((x, y, 0)) for x, y in points]
    far = [0]
    for a, b in zip(pts, pts[1:]):
        far.append(far[-1] + (b - a).length)
    n, out, k = round(far[-1] / step), [], 0
    for i in range(n + 1):
        d = far[-1] * i / n
        while k < len(pts) - 2 and far[k + 1] < d:
            k += 1
        out.append(pts[k].lerp(pts[k + 1], (d - far[k]) / (far[k + 1] - far[k])))
    return [(p, (out[min(n, i + 1)] - out[max(0, i - 1)]).normalized()) for i, p in enumerate(out)]


def outline():
    """The road from the front: over the crest to the right, and back to the left under the arch below the winner."""
    wide, high = 1.95, 1.3
    arch = [Vector((wide * math.cos(a), high * math.sin(a) ** 0.8, 0)) for a in (math.pi * i / 40 for i in range(41))]
    return [p for p, _ in evenly(crest(), 0.12)] + arch


def road(look):
    line, r = outline(), 0.1
    bm, n, loops = bmesh.new(), len(line), []
    normals = [Vector((line[(i + 1) % n].y - line[i - 1].y, line[i - 1].x - line[(i + 1) % n].x, 0)).normalized() for i in range(n)]
    for z, inside in [(-DEEP / 2, r), (-DEEP / 2 + r * 0.3, r * 0.3), (-DEEP / 2 + r, 0), (DEEP / 2 - r, 0), (DEEP / 2 - r * 0.3, r * 0.3), (DEEP / 2, r)]:
        loops.append([bm.verts.new((*(p + m * inside if p.y > 0.01 else p).xy, z)) for p, m in zip(line, normals)])
    for a, b in zip(loops, loops[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(loops[0][::-1])
    bm.faces.new(loops[-1])
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4], ngon_method='BEAUTY')
    o = modify(from_bmesh(bm, None, 'road'), 'WEIGHTED_NORMAL', keep_sharp=True)
    return tint(o, lambda p: look['road'] if p.normal.y > 0.35 else look['side'])


def inside(x, y, room=0.0):
    """Whether a point of the front is on the wall, at least that far from its edges."""
    line = [(p.x, p.y) for p in outline()]

    def within(x, y):
        odd = False
        for (ax, ay), (bx, by) in zip(line, line[1:] + line[:1]):
            if (ay > y) != (by > y) and x < ax + (y - ay) / (by - ay) * (bx - ax):
                odd = not odd
        return odd
    return within(x, y) and within(x - room, y) and within(x + room, y) and within(x, y + room) and (y < room or within(x, y - room))


def joints(color, course=0.68, stone=1.45, straight=False):
    """The thin lines between large blocks."""
    parts = []
    lines = [[(k * 0.05 - 7, course * c) for k in range(280)] for c in range(1, 5)]
    for c in range(5):
        for k in range(-5, 6):
            lines.append([(stone * (k + (0 if straight else 0.5 * (c % 2))), course * c + 0.02 + t * (course - 0.04) / 14) for t in range(15)])
    for points in lines:
        run = []
        for q in points + [None]:
            if q and inside(*q, 0.16):
                run.append(q)
            elif len(run) > 1:
                (ax, ay), (bx, by) = run[0], run[-1]
                for z in (-DEEP / 2, DEEP / 2):
                    parts.append(tint(block(((ax + bx) / 2, (ay + by) / 2, z), (bx - ax + 0.035, by - ay + 0.035, 0.012), None, r=0.004, steps=1), color))
                run = []
            else:
                run = []
    return parts


def sweep(line, shape, color):
    """A solid that follows a line. shape gives its section at each point, as (across the road, up), and color the color of a face by its place along the line and around it."""
    bm, loops = bmesh.new(), []
    for i, (p, way) in enumerate(line):
        up = Vector((-way.y, way.x, 0))
        loops.append([bm.verts.new(p + up * y + Vector((0, 0, z))) for z, y in shape(i)])
    around = len(loops[0])
    for a, b in zip(loops, loops[1:]):
        for j in range(around):
            bm.faces.new((a[j], a[(j + 1) % around], b[(j + 1) % around], b[j]))
    bm.faces.new(loops[0][::-1])
    bm.faces.new(loops[-1])
    return tint(from_bmesh(bm, None, 'sweep'), lambda p: color(min(p.index // around, len(line) - 2), p.index % around))


def section(wide, high, square=0.55, around=20, turned=0.0):
    out = []
    for j in range(around):
        a = 2 * math.pi * j / around + turned
        out.append(tuple(k * math.copysign(abs(f) ** square, f) for k, f in ((wide, math.cos(a)), (high, math.sin(a)))))
    return out


# ---------- The two edges of the road ----------
def pieces(z, one, other, length=0.62):
    """Thick pieces of two colors, with a soft groove where they meet."""
    line, each = evenly(crest(), length / 8), 8

    def shape(i):
        k = {0: 0.86, 1: 0.97}.get(min(i % each, each - i % each), 1)
        return [(z + a, 0.02 + b) for a, b in section(0.24 * k, 0.15 * k)]
    return [sweep(line, shape, lambda i, j: one if i // each % 2 else other)]


def cane(z):
    """The stripes turn because the points of the tube do."""
    return [sweep(evenly(crest(), 0.07), lambda i: [(z + a, 0.03 + b) for a, b in section(0.2, 0.2, 1, 24, i * 0.17)], lambda i, j: 0xF0325A if j // 6 % 2 else WHITE)]


def snow(z):
    line, out = evenly(crest(), 0.07), math.copysign(1, z)

    def shape(i):
        d = i * 0.07
        fat, low = 1 + 0.22 * noise.noise(Vector((d * 1.1, z, 0))), 0.1 + 0.2 * max(0, noise.noise(Vector((d * 1.5, z, 7))) + 0.25)
        return [(z + a * fat, 0.05 + b * fat - (low if b < -0.01 and a * out > 0 else 0) * min(1, abs(b) / 0.12)) for a, b in section(0.27, 0.17, 0.75, 24)]
    return [sweep(line, shape, lambda i, j: 0xF7FAFF)]


def cloud(z):
    """Large puffs with small ones between them, melted into one soft shape."""
    luck, line, parts, i, large = random.Random(5 if z > 0 else 6), evenly(crest(), 0.05), [], 0, True
    while i < len(line):
        r = luck.uniform(0.34, 0.42) if large else luck.uniform(0.2, 0.27)
        p = line[i][0]
        parts.append(ball((p.x, max(p.y - (0.02 if large else 0.08), r * 0.6), z + luck.uniform(-0.04, 0.04)), (r, r * 0.82, r * 0.8), None, detail=24))
        i, large = i + round(r * 1.05 / 0.05), not large
    return [tint(modify(fuse(parts, None, 0.03, 3), 'DECIMATE', ratio=0.14), WHITE)]


def rail(z):
    return [sweep(evenly(crest(), 0.1), lambda i: [(z + a, 0.02 + b) for a, b in section(0.22, 0.14)], lambda i, j: 0x1B2430)]


def lamp(z):
    """The rainbow light of the computer, along the rail."""
    line = evenly(crest(), 0.1)

    def color(i, j):
        r, g, b = colorsys.hsv_to_rgb(i / len(line) * 0.92, 0.85, 1)
        return (round(r * 255) << 16) + (round(g * 255) << 8) + round(b * 255)
    return sweep(line, lambda i: [(z + math.copysign(0.13, z) + a, 0.1 + b) for a, b in section(0.09, 0.09, 1, 14)], color)


# ---------- The walls ----------
def rainbow():
    """It lines the arch below the winner."""
    parts = []
    for k, color in enumerate((0xFF5A6E, 0xFFA23C, 0xFFDF4D, 0x58D08A, 0x4F8DFF)):
        wide, high = 1.93 - 0.115 * k, 1.28 - 0.115 * k
        line = evenly([(-wide * math.cos(a), high * math.sin(a) ** 0.8) for a in (math.pi * i / 60 for i in range(61))], 0.12)
        parts.append(sweep(line, lambda i, k=k: section(DEEP / 2 + 0.05 - 0.03 * k, 0.066, 0.3, 24), lambda i, j, color=color: color))
    return parts


def layers():
    """Layers of rock, some of them a little further out, as on the mesas."""
    parts, y = [], 0
    for high, out, color in ((0.42, 0.07, 0x9A5540), (0.5, 0.0, 0xC9804F), (0.3, 0.06, 0xE8B981), (0.46, 0.01, 0xAC6547), (0.32, 0.06, 0xDDA067), (0.8, 0.01, 0xA35C48)):
        bm = bmesh.new()
        ring = [[bm.verts.new((p.x, p.y - 0.03 if p.y > 0.03 else p.y, z)) for p in outline()] for z in (-DEEP / 2 - out, DEEP / 2 + out)]
        n = len(ring[0])
        for i in range(n):
            bm.faces.new((ring[0][i], ring[0][(i + 1) % n], ring[1][(i + 1) % n], ring[1][i]))
        bm.faces.new(ring[0][::-1])
        bm.faces.new(ring[1])
        bmesh.ops.triangulate(bm, faces=bm.faces[:], ngon_method='BEAUTY')
        for level, way in ((y, -1), (y + high, 1)):
            if level:
                found = bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=(0, level, 0), plane_no=(0, way, 0), clear_outer=True)
                bmesh.ops.holes_fill(bm, edges=[e for e in found['geom_cut'] if isinstance(e, bmesh.types.BMEdge)], sides=0)
        o = modify(from_bmesh(bm, None, 'layer'), 'BEVEL', width=0.05, segments=2, limit_method='ANGLE', angle_limit=0.9)
        parts.append(tint(modify(o, 'WEIGHTED_NORMAL'), color))
        y += high
    return parts


def contacts():
    """The gold teeth of a memory stick."""
    return [tint(block((x, 0.1, z), (0.15, 0.2, 0.05), None, r=0.015, steps=2), 0xFFC02E) for x in (k * 0.24 for k in range(-28, 29)) if min(abs(x - STEPS[n][0] - math.copysign(0.3, x)) for n in (2, 3)) > 0.62 and inside(x, 0.02, 0.1) and inside(x, 0.2, 0.1) for z in (-DEEP / 2, DEEP / 2)]


def dashes(color):
    """The line in the middle of the road."""
    line, parts = evenly(crest(), 0.1), []
    for start in range(14, len(line) - 14, 18):
        piece = line[start:start + 10]
        bm = bmesh.new()
        rows = [[bm.verts.new(p + Vector((-way.y, way.x, 0)) * 0.012 + Vector((0, 0, z))) for z in (0.09, -0.09)] for p, way in piece]
        for a, b in zip(rows, rows[1:]):
            bm.faces.new((a[0], b[0], b[1], a[1]))
        parts.append(tint(from_bmesh(bm, None, 'dash'), color))
    return parts


DIGITS = {
    1: [[(-0.2, 0.2, 0), (-0.09, 0.27, 0), (0.02, 0.34, 0)], [(0.02, 0.34, 0), (0.02, 0, 0), (0.02, -0.34, 0)], [(-0.2, -0.34, 0), (0.02, -0.34, 0), (0.24, -0.34, 0)]],
    2: [[(-0.21, 0.19, 0), (-0.13, 0.33, 0), (0.03, 0.36, 0), (0.19, 0.25, 0), (0.17, 0.05, 0), (-0.02, -0.17, 0), (-0.2, -0.34, 0)], [(-0.2, -0.34, 0), (0, -0.34, 0), (0.24, -0.34, 0)]],
    3: [[(-0.2, 0.26, 0), (-0.05, 0.36, 0), (0.14, 0.31, 0), (0.17, 0.15, 0), (-0.01, 0.03, 0)], [(-0.01, 0.03, 0), (0.18, -0.06, 0), (0.18, -0.25, 0), (0, -0.36, 0), (-0.21, -0.27, 0)]],
}


def numbers():
    parts = []
    for n, (x, high) in STEPS.items():
        size, y = {1: (1.1, 1.97), 2: (1.5, 0.86), 3: (1.2, 0.66)}[n]
        lines = [tube(line, 0.125, None, around=16, steps=6) for line in DIGITS[n]] + [ball(end, 0.125, detail=16) for line in DIGITS[n] for end in (line[0], line[-1])]
        digit = modify(fuse(lines, None, 0.018, 4), 'DECIMATE', ratio=0.22)
        parts.append(tint(place(digit, Matrix.Translation((x + (0 if n == 1 else math.copysign(0.3, x)), y, DEEP / 2 + 0.06)) @ Matrix.Diagonal((size, size, 0.7, 1))), METALS[n]))
    return parts


def podium(track):
    look = LOOKS[track]
    edge = {'mushrooms': lambda z: pieces(z, 0xFF5252, 0xFFF0CA), 'clouds': cloud, 'candy': cane, 'northPole': snow, 'motherboard': rail,
            'waterfalls': lambda z: pieces(z, 0x17BEAE, WHITE), 'blocks': lambda z: pieces(z, 0xE8503C, WHITE), 'stars': lambda z: pieces(z, 0x5C6B82, 0xF2B02E)}[track]
    parts, sides = [road(look), *dashes(look['line'])], (DEEP / 2 - 0.12, 0.12 - DEEP / 2)
    for z in sides:
        parts += edge(z)
    if 'joint' in look:
        parts += joints(look['joint'], look.get('course', 0.68), look.get('stone', 1.45), look.get('straight', False))
    parts += {'clouds': rainbow, 'stars': layers, 'motherboard': contacts}.get(track, list)()
    made = {'podium': parts, 'podium-metal': numbers()}
    if track == 'motherboard':
        made['podium-glow'] = [lamp(z) for z in sides]
    return made


# ---------- Photo ----------
def paper(color=None, metal=False):
    return finish(f'paper {metal} {color}', WHITE if color is None else color, 0.24 if metal else 0.3, 0.85 if metal else 0, 0 if metal else 0.3, painted=color is None)


def hero(folder, name, at, size):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f'{folder}/{name}.glb')
    new = {o.name.split('.')[0]: o for o in set(bpy.data.objects) - before if o.type == 'MESH'}
    whole = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(whole)
    for part, o in new.items():
        if part == 'arm' or part == 'wheel':
            continue
        o.parent = whole
        if part == 'raised':
            o.location, o.rotation_mode, o.rotation_euler = (-0.47, 0.28, 1.68), 'XYZ', (0, 2.45, 0)
            o.scale = (1.4,) * 3
    for x, z, r in ((-1.25, 1.15, 0.5), (1.25, 1.15, 0.5), (-1.3, -1.15, 0.6), (1.3, -1.15, 0.6)):
        if 'wheel' in new:
            w = copy(new['wheel'])
            w.parent, w.location, w.rotation_mode = whole, (x, -z, r), 'XYZ'
            w.rotation_euler, w.scale = (0, 0, math.pi if x < 0 else 0), (1, r / 0.6, r / 0.6)
    for part in ('arm', 'wheel'):
        if part in new:
            new[part].hide_render = True
    whole.location, whole.scale = (at[0], -at[2], at[1]), (size,) * 3


def light():
    m = finish('light', WHITE, 0.3, painted=True)
    b = m.node_tree.nodes['Principled BSDF']
    m.node_tree.links.new(b.inputs['Base Color'].links[0].from_socket, b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = 1.1
    return m


def stage(cup, heroes):
    for n, metal in METALS.items():
        x, high = STEPS[n]
        c = copy(cup)
        c.data.materials.append(paper(metal, True))
        c.location, c.scale = (x, 0, high + 3.3), (0.6,) * 3
        if heroes:
            hero(heroes, {1: 'chester', 2: 'dinoboy', 3: 'kartodactyl'}[n], (x, high + 0.04, 0), 0.72)
    cup.hide_render = True
    studio((1300, 860), 32)
    for lamp in [o for o in bpy.context.scene.objects if o.type == 'LIGHT']:
        lamp.location *= 1.9
        lamp.data.energy *= 4.2
        lamp.data.size *= 1.5


def pictures(folder, track, things):
    look = LOOKS[track]
    for name, material in {'podium': paper(), 'podium-metal': finish('metal numbers', WHITE, 0.24, 0.85, painted=True), 'podium-glow': light()}.items():
        if name in things:
            things[name].data.materials.append(material)
    # The camera sees the color of the sky, and the metals a paler one.
    sky = bpy.context.scene.world.node_tree
    if 'Seen' not in sky.nodes:
        seen, path, either = sky.nodes.new('ShaderNodeBackground'), sky.nodes.new('ShaderNodeLightPath'), sky.nodes.new('ShaderNodeMixShader')
        seen.name = 'Seen'
        for a, b in ((path.outputs['Is Camera Ray'], either.inputs[0]), (sky.nodes['Background'].outputs[0], either.inputs[1]), (seen.outputs[0], either.inputs[2]), (either.outputs[0], sky.nodes['World Output'].inputs[0])):
            sky.links.new(a, b)
    sky.nodes['Seen'].inputs[0].default_value = (*linear(look['around']), 1)
    sky.nodes['Background'].inputs[0].default_value = (*(0.75 + 0.25 * c for c in linear(look['around'])), 1)
    bpy.data.materials['ground'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*linear(look['floor']), 1)
    photo(f'{folder}/{track}-front.png', (0, 5.2, 16.8), (0, 3.1, 0), 42)
    photo(f'{folder}/{track}-close.png', (-6.5, 3.2, 8), (-2.0, 1.4, 0.8), 38)
    for o in things.values():
        o.hide_render = True


def finished(parts, name):
    o = join(parts, None, name)
    o.data.name = name
    o.data.materials.clear()
    active(o)
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.data.color_attributes.active_color_index = 0
    modify(o, 'TRIANGULATE', keep_custom_normals=True)
    print(name, len(o.data.polygons), 'triangles', flush=True)
    return o


def export(path, things):
    bpy.ops.object.select_all(action='DESELECT')
    for name, o in things.items():
        o.name = name
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_draco_mesh_compression_enable=True, export_draco_position_quantization=14, use_selection=True, export_materials='NONE', export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_texcoords=False, export_animations=False)
    for name, o in things.items():
        o.name = f'{name} done'


if __name__ == '__main__':
    folder, *rest = sys.argv[sys.argv.index('--') + 1:]
    heroes, tracks = rest[0] if rest else None, rest[1:] or list(LOOKS)
    fresh()
    metal, stars = trophy()
    cup = finished(metal + stars, 'trophy')
    stage(cup, heroes)
    for track in tracks:
        print(track, flush=True)
        made = {name: finished(parts, name) for name, parts in podium(track).items()}
        export(f'{folder}/podium-{track}.glb', made)
        pictures(folder, track, made)
