"""What the powers put on the track, and the trophy.
blender -b -P art/items.py -- folder

A name that ends in "-ink" or "-accent" is white here, and the game paints it with the colors of its owner."""
import sys, os
sys.path.append(os.path.dirname(__file__))
from toolbox import *

PURPLE, EDGE, YELLOW, NIGHT, CREAM, GREY, WHITE = 0x8D45F2, 0xD3A6FF, 0xFFCF33, 0x502B48, 0xFFFAF0, 0x4A5270, 0xFFFFFF


def tint(o, color, solid=lambda p: 1):
    """color is one for the whole shape, or a function of each face. `solid` says how much of what is behind a face it hides."""
    colors = [c for p in o.data.polygons for c in (*linear(color(p) if callable(color) else color), solid(p)) * p.loop_total]
    o.data.color_attributes.new('paint', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', colors)
    return o


def plate(points, thick, edge=0.04, at=(0, 0, 0)):
    """A flat drawing, cut out of a thick plate that faces the front."""
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((x, y, -thick / 2)) for x, y in points])
    top = bmesh.ops.extrude_face_region(bm, geom=[face])['geom']
    bmesh.ops.translate(bm, verts=[v for v in top if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, thick))
    if edge:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=edge, segments=2, profile=0.5, affect='EDGES', clamp_overlap=True)
    bm.transform(Matrix.Translation(at))
    o = from_bmesh(bm, None, 'plate')
    modify(o, 'WEIGHTED_NORMAL')
    return o


def place(o, matrix):
    o.data.transform(matrix)
    return o


around_y = lambda n, of=4: Matrix.Rotation(2 * math.pi * n / of, 4, 'Y')
around_z = lambda n, of=4: Matrix.Rotation(2 * math.pi * n / of, 4, 'Z')
star = lambda big, small, turned=0: [((small if i % 2 else big) * math.sin(math.pi * i / 5 + turned), (small if i % 2 else big) * math.cos(math.pi * i / 5 + turned)) for i in range(10)]


def cube(upside_down):
    o = block((0, 0, 0), (1.8, 1.8, 1.8), None, r=0.2, steps=4)
    modify(o, 'WEIGHTED_NORMAL')
    parts = [tint(o, lambda p: PURPLE if p.area > 1 else EDGE)]
    for n in range(4):
        parts.append(tint(place(plate(star(0.72, 0.34, math.pi if upside_down else 0), 0.24, 0.05, (0, 0, 0.94)), around_y(n)), YELLOW))
        if upside_down:  # Up close, a mischievous face gives the trap away.
            face = [ball((s * 0.14, 0.1, 1.07), (0.05, 0.1, 0.035), rot=(0, 0, s * 0.6), detail=12) for s in (-1, 1)]
            face.append(tube([(-0.18, -0.07, 1.075), (0.02, -0.2, 1.075), (0.19, -0.05, 1.075)], 0.032, around=8, steps=6))
            parts += [tint(place(f, around_y(n)), NIGHT) for f in face]
    return parts


def missile():
    body = turn([(-0.86, 0), (-0.86, 0.24), (-0.74, 0.34), (-0.45, 0.4), (0.3, 0.4), (0.52, 0.36), (0.52, 0)], None, axis='z', around=28)
    ring = turn([(-0.62, 0.36), (-0.62, 0.43), (-0.46, 0.45), (-0.46, 0.38)], None, axis='z', around=28)
    window = [ball((0, 0.33, 0.12), (0.17, 0.13, 0.2), detail=16)]
    ink = [turn([(0.48, 0.4), (0.62, 0.38), (0.84, 0.27), (1.02, 0.12), (1.08, 0)], None, axis='z', around=28)]
    for n in range(4):  # Fins lie along the body: drawn from the side, then turned around it.
        fin = place(plate([(-0.95, 0.3), (-1.02, 0.74), (-0.72, 0.74), (-0.12, 0.34)], 0.13, 0.04), Matrix.Rotation(-math.pi / 2, 4, 'Y'))
        ink.append(place(fin, around_z(n)))
    return [tint(body, CREAM), tint(ring, GREY), *(tint(w, 0x4CC3FF) for w in window)], [tint(i, WHITE) for i in ink]


def boomerang():
    bend = [(-1.5, 0, 1.05), (-0.98, 0, 0.3), (-0.45, 0, -0.5), (0, 0, -0.85), (0.45, 0, -0.5), (0.98, 0, 0.3), (1.5, 0, 1.05)]
    flat = Matrix.Diagonal((1, 0.5, 1, 1))
    wood = place(tube(bend, 0.44, None, lambda t: 1.15 - 0.35 * abs(2 * t - 1), around=20), flat)
    tips = [place(tube([(s * 1.2, 0, 0.62), (s * 1.36, 0, 0.85), (s * 1.52, 0, 1.08), (s * 1.62, 0, 1.23)], 0.41, None, lambda t: 1 if t < 0.7 else 1 - (t - 0.7) * 1.6, around=20), flat) for s in (-1, 1)]
    return [tint(t, CREAM) for t in tips], [tint(wood, WHITE)]


def web():
    rays = [Vector((r * math.cos(a), 0, r * math.sin(a))) for a, r in ((i / 10 * 2 * math.pi + 0.09 * math.sin(i * 2.4), 2.05 + 0.18 * math.sin(i * 3.1)) for i in range(10))]
    parts = []
    for i, p in enumerate(rays):
        parts.append(tube([(0, 0, 0), p * 0.5, p], 0.045, around=6, steps=2))
        for r in (0.26, 0.49, 0.73, 0.97):
            a, b = p * r, rays[(i + 1) % 10] * r
            parts.append(tube([a, (a + b) / 2 * 0.86, b], 0.038, around=5, steps=4))
    return [tint(p, CREAM) for p in parts]


def rocket():
    hull = turn([(-1.95, 0), (-1.95, 0.5), (-1.5, 0.78), (-1, 0.92), (-0.5, 1), (0.4, 1), (1.3, 0.86), (1.3, 0)], None, axis='z', around=40)
    nozzle = turn([(-1.8, 0.45), (-2.25, 0.72), (-2.3, 0.66), (-1.9, 0.3), (-1.9, 0)], None, axis='z', around=32)
    ink = [turn([(1.24, 0.9), (1.36, 0.87), (2.1, 0.62), (2.7, 0.28), (2.95, 0)], None, axis='z', around=40)]
    for n in range(4):
        wing = place(plate([(-0.4, 0.7), (-1.7, 1.75), (-2.3, 1.75), (-1.6, 0.6)], 0.2, 0.06), Matrix.Rotation(-math.pi / 2, 4, 'Y'))
        ink.append(place(wing, around_z(n + 0.5)))
    ring = lambda z, r, thick: tube([(r * math.cos(a), r * math.sin(a), z) for a in (2 * math.pi * k / 20 for k in range(20))], thick, closed=True, around=12, steps=2)
    accent = [ring(0.35, 1.0, 0.1), ring(-1.2, 0.88, 0.08), tube([(0.62 * math.cos(a), 0.9, 0.1 + 0.62 * math.sin(a)) for a in (2 * math.pi * k / 20 for k in range(20))], 0.15, closed=True, around=14, steps=2)]
    return [tint(hull, CREAM), tint(nozzle, GREY)], [tint(i, WHITE) for i in ink], [tint(a, WHITE) for a in accent]


def rounded(profile, r, steps=4):
    """Rounds the corners of a profile of (outwards, height) points."""
    pts, out = [Vector(p) for p in profile], []
    for i, p in enumerate(pts):
        if i in (0, len(pts) - 1):
            out.append(p)
            continue
        a, b = pts[i - 1] - p, pts[i + 1] - p
        k = min(r, a.length * 0.49, b.length * 0.49)
        a, b = p + a.normalized() * k, p + b.normalized() * k
        out += [a * (1 - t) ** 2 + p * 2 * t * (1 - t) + b * t * t for t in (s / steps for s in range(steps + 1))]
    return out


# The light inside a stone: some faces shine, some split it into the colors of the rainbow and some let everything through.
SPARKS = [(0xFFFFFF, 0.85), (0x5CC8FF, 0.5), (0xFFFFFF, 0.08), (0xFF7FCB, 0.5), (0xFFFFFF, 0.6), (0xB08CFF, 0.5), (0xFFFFFF, 0.05), (0x6BF0D0, 0.45), (0xFFE066, 0.5)]


def cut_star(big, small, thick=0.1, rise=0.2):
    """A star cut like a precious stone. Its faces are flat, so that each one catches the light at its own moment."""
    ring = lambda size, z: [(x * size, y * size, z) for x, y in star(big, small)]
    bm = bmesh.new()
    rows = [[bm.verts.new(p) for p in ring(size, z)] for size, z in ((1, -thick), (1, 0), (0.62, rise * 0.72))]
    top = bm.verts.new((0, 0, rise))
    for low, high in zip(rows, rows[1:]):
        for k in range(10):
            n = (k + 1) % 10
            bm.faces.new((low[k], low[n], high[n]))
            bm.faces.new((low[k], high[n], high[k]))
    for k in range(10):
        bm.faces.new((rows[-1][k], rows[-1][(k + 1) % 10], top))
    o = from_bmesh(bm, None, 'star')
    o.data.polygons.foreach_set('use_smooth', [False] * len(o.data.polygons))
    return o


def trophy():
    """1.9 m tall, for the game to resize. It is white, because its metal depends on the place."""
    cup = turn(rounded([(0, 0), (0, 0.56), (0.2, 0.56), (0.27, 0.4), (0.46, 0.2), (0.6, 0.2), (0.66, 0.3), (0.78, 0.36), (0.92, 0.6), (1.3, 0.76), (1.76, 0.8), (1.8, 0.88), (1.9, 0.88), (1.92, 0.78), (1.86, 0.7), (1.35, 0.64), (1.02, 0.45), (0.96, 0)], 0.085, 4), None, axis='y', around=44)
    handles = [tube([(s * 0.7, 1.58, 0), (s * 0.98, 1.68, 0), (s * 1.2, 1.52, 0), (s * 1.18, 1.24, 0), (s * 0.95, 1.04, 0), (s * 0.6, 1.0, 0)], 0.125, around=16) for s in (-1, 1)]
    # A star on each side, leaning with the wall of the cup.
    lean = Matrix.Translation((0, 1.3, 0.75)) @ Matrix.Rotation(-0.15, 4, 'X')
    stars = [place(cut_star(0.46, 0.23), around_y(n, 2) @ lean) for n in range(2)]
    return [tint(o, WHITE) for o in (cup, *handles)], [tint(o, lambda p: SPARKS[p.index * 4 % 9][0], lambda p: SPARKS[p.index * 4 % 9][1]) for o in stars]


if __name__ == '__main__':
    folder = sys.argv[sys.argv.index('--') + 1]
    fresh()
    white, ink = missile()
    wooden, wood = boomerang()
    hull, nose, rings = rocket()
    cup, stars = trophy()
    things = {'box': cube(False), 'trap': cube(True), 'missile': white, 'missile-ink': ink, 'boomerang': wooden, 'boomerang-ink': wood, 'web': web(),
              'rocket': hull, 'rocket-ink': nose, 'rocket-accent': rings, 'trophy': cup, 'trophy-ink': stars}
    made = []
    for name, parts in things.items():
        o = join(parts, None, name)
        o.data.name = name
        o.data.materials.clear()
        active(o)
        bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        o.data.color_attributes.active_color_index = 0
        modify(o, 'TRIANGULATE', keep_custom_normals=True)
        print(name, len(o.data.polygons), 'triangles', flush=True)
        made.append(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in made:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f'{folder}/items.glb', export_format='GLB', export_draco_mesh_compression_enable=True, export_draco_position_quantization=14, export_draco_texcoord_quantization=12, use_selection=True, export_materials='NONE', export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_texcoords=False, export_animations=False)
    # A photo of everything on one shelf.
    paper = finish('paint', 0xFFFFFF, 0.25, painted=True)
    for o in made:
        o.data.materials.append(paper)
        k = [n for n in things if '-' not in n].index(o.name.split('-')[0])
        o.location = ((k % 4 - 1.5) * 5.2, 0, 1.3 if k < 4 else 6.2)
    studio()
    photo(f'{folder}/items.png', (-5, 9, 22), (0, 4, 0), 42)
