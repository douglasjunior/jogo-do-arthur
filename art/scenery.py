"""What the scripts of the scenery share: the pieces that its things are made of, and how they are written or photographed. A thing stands
on the ground at the origin and faces +z. What shines by itself is a simple shape apart, which the game draws without shade."""
import sys, math, time
from toolbox import *

FRONT = (math.pi / 2, 0, 0)  # Turns a shape made along y toward +z.
BOTH = (-1, 1)


def shining(name):
    """The painted colors alone, with no light on them, as in a sky."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    out, light, color = t.nodes.new('ShaderNodeOutputMaterial'), t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'paint'
    t.links.new(color.outputs[0], light.inputs[0])
    t.links.new(light.outputs[0], out.inputs[0])
    return m


def coat(color, rough=0.38):
    return finish(f'coat{color:06x}{rough}', color, rough, coat=0.35)


def glass():
    return finish('glass', 0x22405F, 0.08, coat=1)


# How a lamp shines: rows of the picture that the game moves over the lamps (src/world/lamps.js), from the bottom.
STEADY, RAINBOW, BLINK, PULSE = ((row + 0.5) / 4 for row in range(4))


def lamp(o, color, row=STEADY, along=None, share=None):
    """Marks a shape that shines. along(point) says where each point is in the moving picture, that repeats at every 1. share(point,
    normal) darkens some of the points, and the row may also change from point to point."""
    o['lamp'] = color
    along = along or (lambda p: (p.x + p.y + p.z * 0.8) * 0.016)
    places = [along(v.co) for v in o.data.vertices]
    o.data.uv_layers.new(name='along').data.foreach_set('uv', [c for l in o.data.loops for c in (places[l.vertex_index], row(o.data.vertices[l.vertex_index].co) if callable(row) else row)])
    if share:
        tint, shares = linear(color), [share(v.co, v.normal) for v in o.data.vertices]
        o.data.color_attributes.new('paint', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', [c for l in o.data.loops for c in (*(k * shares[l.vertex_index] for k in tint), 1)])
    return o


def cut_seam(o):
    """The picture goes once around, so the last piece ends at 1 instead of going back to 0."""
    uv = o.data.uv_layers['along'].data
    for face in o.data.polygons:
        us = [uv[i].uv[0] for i in face.loop_indices]
        if max(us) - min(us) > 0.5:
            for i in face.loop_indices:
                if uv[i].uv[0] < 0:
                    uv[i].uv[0] += 1
    return o


# ---------- Prints: thin sheets that only exist in the detailed version and end up in the picture of the thing ----------
def printed(o):
    o['print'] = True
    return o


def placed(o, at, rot, wrap):
    """Lays a flat drawing on a wall that faces +z, or around a can of radius `wrap` that stands up."""
    if wrap:
        for v in o.data.vertices:
            v.co = Vector((math.sin(v.co.x / wrap) * wrap, v.co.y, math.cos(v.co.x / wrap) * wrap))
    o.data.transform(Matrix.Translation(at) @ turned(rot))
    return printed(o)


def panel(at, wide, high, color, r=0.3, rot=(0, 0, 0), wrap=0):
    """A label with round corners."""
    bm, r, rows = bmesh.new(), min(r, wide / 2, high / 2), []
    for x in [-wide / 2 + r * (1 - math.cos(a * math.pi / 16)) for a in range(9)] + [-wide / 2 + r + (wide - 2 * r) * k / 16 for k in range(1, 16)] + [wide / 2 - r * (1 - math.sin(a * math.pi / 16)) for a in range(9)]:
        inside = max(0, abs(x) - (wide / 2 - r))
        y = high / 2 - r + math.sqrt(max(0, r * r - inside * inside))
        rows.append([bm.verts.new((x, s * y, 0)) for s in (-1, 1)])
    for (a, b), (c, d) in zip(rows, rows[1:]):
        bm.faces.new((a, c, d, b))
    mesh = bpy.data.meshes.new('panel')
    bm.to_mesh(mesh)
    bm.free()
    return placed(thing(mesh, finish(f'ink{color:06x}', color, 0.5), 'panel'), at, rot, wrap)


def words(text, at, high, color, rot=(0, 0, 0), wrap=0, wide=None):
    """Printed letters, `high` meters tall, or less to fit in `wide`."""
    path = '/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf'
    curve = bpy.data.curves.new('words', 'FONT')
    curve.body, curve.font, curve.align_x, curve.align_y, curve.space_line = text, bpy.data.fonts.load(path, check_existing=True), 'CENTER', 'CENTER', 0.85
    draft = bpy.data.objects.new('words', curve)
    bpy.context.scene.collection.objects.link(draft)
    mesh = bpy.data.meshes.new_from_object(draft.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(draft)
    xs = [v.co.x for v in mesh.vertices]
    size = min(high / 0.72, wide / (max(xs) - min(xs)) if wide else 1e9)
    mesh.transform(Matrix.Scale(size, 4))
    return placed(thing(mesh, finish(f'ink{color:06x}', color, 0.5), 'words'), at, rot, wrap)


def can(at, r, long, material, axis='y', edge=0.12, around=40, top=None):
    """A thick disk or a tank with round edges, centered. `top` is another radius for its far end."""
    h, e, b = long / 2, min(edge, long / 2.1, r / 2), r if top is None else top
    return turn([(-h, 0), (-h, r - e), (-h + e * 0.3, r - e * 0.3), (-h + e, r), (h - e, b), (h - e * 0.3, b - e * 0.3), (h, b - e), (h, 0)], material, at, axis, around)


def rod(a, b, r, material, around=14):
    a, b = Vector(a), Vector(b)
    return tube([a, (a + b) / 2, b], r, material, around=around, steps=1)


def shining_disk(at, r, color, axis='z', around=14):
    return lamp(turn([(0, 0), (0, r)], None, at, axis, around), color)


def shining_box(at, size, color, rot=(0, 0, 0)):
    return lamp(block(at, size, None, r=min(size) * 0.2, rot=rot, steps=1), color)


def shining_ball(at, r, color):
    return lamp(ball(at, r, detail=8), color)


def build(things, only=None):
    """Every thing as one object, its lamps as another and its prints as a third. `things` gives the function that makes each one."""
    made, lamps, prints = {}, {}, {}
    for name, (maker, *how) in things.items():
        if only and name not in only:
            continue
        before = set(bpy.data.objects)
        maker(*how)
        fresh_ = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
        shining = [o for o in fresh_ if o.get('lamp') is not None]
        for o in shining:
            o.data.materials.clear()
            if 'paint' in o.data.color_attributes:
                continue
            color = [*linear(o['lamp']), 1]
            share = [max(0, 1 + o.data.vertices[l.vertex_index].co.z / o['fades']) ** 2 for l in o.data.loops] if o.get('fades') else [1] * len(o.data.loops)
            o.data.color_attributes.new('paint', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', [c for k in share for c in (color[0] * k, color[1] * k, color[2] * k, 1)])
        flat = [o for o in fresh_ if o.get('print')]
        if flat:
            prints[name] = join(flat, None, f'{name}-print')
        solid = [o for o in fresh_ if o not in shining and o not in flat]
        if solid:
            made[name] = join(solid, None, name)
        if shining:
            lamps[name] = join(shining, None, f'{name}-lamps')
    return made, lamps, prints


def make(file, things):
    """Builds every thing and writes them, or only takes pictures of the ones named after the folder."""
    folder, *show = sys.argv[sys.argv.index('--') + 1:]
    began = time.time()
    fresh()
    made, lamps, prints = build(things, show)
    count = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)
    print('BUILT', round(time.time() - began), 's', {n: count(o) // 1000 for n, o in made.items()}, 'lamps', {n: count(o) for n, o in lamps.items()}, flush=True)
    if not show:
        bpy.ops.object.select_all(action='DESELECT')
        for name, o in lamps.items():
            o.parent = None
            o.rotation_euler.x = math.pi / 2
            o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.transform_apply(rotation=True)
        bpy.ops.export_scene.gltf(filepath=f'{folder}/{file}-lamps.glb', export_format='GLB', export_draco_mesh_compression_enable=True, export_draco_position_quantization=14, use_selection=True, export_materials='NONE', export_normals=False, export_texcoords=file in ('computer', 'village'), export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_animations=False)
        for o in lamps.values():
            bpy.data.objects.remove(o)
        bpy.ops.wm.save_as_mainfile(filepath=f'{folder}/{file}.blend')
    else:
        studio((900, 700), 24)
        lights = [(o, o.data.energy, o.location.copy(), o.data.size) for o in bpy.data.objects if o.type == 'LIGHT']
        for name, o in lamps.items():
            m = bpy.data.materials.new('lamp')
            m.use_nodes = True
            b, paint_ = m.node_tree.nodes['Principled BSDF'], m.node_tree.nodes.new('ShaderNodeVertexColor')
            paint_.layer_name = 'paint'
            m.node_tree.links.new(paint_.outputs[0], b.inputs['Emission Color'])
            b.inputs['Emission Strength'].default_value = 1
            b.inputs['Base Color'].default_value = (0, 0, 0, 1)
            o.data.materials.append(m)
        for name, o in made.items():
            for other in [*made.values(), *lamps.values(), *prints.values()]:
                other.hide_render = other not in (o, lamps.get(name), prints.get(name))
            points = [v.co for v in o.data.vertices]
            low, high = (Vector([f(p[i] for p in points) for i in range(3)]) for f in (min, max))
            middle, far = (low + high) / 2, (high - low).length
            for lamp_, power, at, wide in lights:
                k = far / 5
                lamp_.data.energy, lamp_.location, lamp_.data.size = power * k * k, at * k, wide * k
            for view, eye in (('a', (0.75, 0.42, 1.1)), ('b', (-0.9, 0.5, -0.95))):
                photo(f'{folder}/look/{name}-{view}.png', middle + Vector(eye) * far * 1.02, middle, 50)
