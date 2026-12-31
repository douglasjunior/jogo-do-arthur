"""Makes the version that the game draws: few triangles, with the detail of the model kept in textures.
blender -b -P art/lighten.py -- folder model triangles [reach]
reach is how far from the surface, in meters, it looks for the detail. A face with fine features needs a short one,
or the search starts inside the nose."""
import itertools, sys, os, time
sys.path.append(os.path.dirname(__file__))
from toolbox import *

began = time.time()


# Where each moving part turns, in meters of the game: right, up and forward.
PIVOTS = {'head': (0, 2.05, -0.3), 'steering': (0, 1.44, 0.6), 'arm': (-0.47, 1.68, -0.28), 'raised': (-12, 0, 0), 'leftWing': (0.56, 1.52, 0.35), 'rightWing': (-0.56, 1.52, 0.35)}


def say(*words):
    print(f'[{time.time() - began:.0f}s]', *words, flush=True)


def triangles(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def light_copy(sources, budget, name):
    """Larger parts get more triangles, but not in full proportion, so that small ones keep their shape.
    A part with a "fine" value gets that many times more, as a face with delicate features needs."""
    area = {o: sum(p.area for p in o.data.polygons) ** 0.6 * o.get('fine', 1) for o in sources}
    total, copies = sum(area.values()), []
    for o in sources:
        c = copy(o)
        want, have = max(20, budget * area[o] / total), triangles(o)
        if have > want:
            modify(c, 'DECIMATE', ratio=want / have)
        copies.append(c)
    light = join(copies, None, name)
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    modify(light, 'TRIANGULATE')
    return light


def number_pieces(sources):
    """Writes on every triangle which piece of the model it comes from."""
    for k, o in enumerate(sources):
        layer = o.data.attributes.new('piece', 'INT', 'FACE')
        layer.data.foreach_set('value', [k] * len(o.data.polygons))


def number_parts(sources):
    """Writes on every triangle which moving part it belongs to, so that the parts can share one set of textures."""
    for o in sources:
        if o['part'] == 'wheels':  # The axles stay with the kart.
            o['part'] = 'kart'
    names = sorted({o['part'] for o in sources})
    for o in sources:
        layer = o.data.attributes.new('part', 'INT', 'FACE')
        layer.data.foreach_set('value', [names.index(o['part'])] * len(o.data.polygons))
    return names


WHEEL = 3000  # Triangles.
HOP = 0.3  # Meters that the driver rises from the seat to celebrate, as in kart.js.


def drop_hidden(o, names=(), tries=60, spacing=0.03):
    """Removes the triangles that no one can see from outside, such as the part of a tooth inside the gum.
    It looks at points all over each triangle, because a large one may show only through a gap.
    A part that moves may uncover what is behind it, so a triangle is hidden only by its own part, by the body of the
    driver, if it moves with it, and by the kart, if it does so during the whole hop of the driver."""
    points, faces = [v.co.copy() for v in o.data.vertices], [p.vertices[:] for p in o.data.polygons]
    of = [d.value for d in o.data.attributes['part'].data] if names else [0] * len(faces)
    tree = lambda parts: BVHTree.FromPolygons(points, [f for f, k in zip(faces, of) if k in parts])
    name_of = lambda k: names[k] if names else 'all'
    hops = lambda k: name_of(k) not in ('all', 'kart', 'steering')
    trees = {k: tree({k, names.index('body')} if hops(k) else {k}) for k in set(of)}
    kart = tree({names.index('kart')}) if names else None
    rises = [Vector((0, 0, HOP * t)) for t in (0, 0.5, 1)]
    luck = random.Random(1)
    ways = [Vector((luck.gauss(0, 1), luck.gauss(0, 1), luck.gauss(0, 1))).normalized() for _ in range(tries)]
    bm = bmesh.new()
    bm.from_mesh(o.data)
    hidden = []
    for f, part in zip(bm.faces, of):
        a, b, c = (v.co for v in f.verts)
        n = min(24, max(3, math.ceil(max(e.calc_length() for e in f.edges) / spacing)))
        spots = ((a * (i + 1 / 3) + b * (j + 1 / 3) + c * (n - i - j - 2 / 3)) / n for i in range(n) for j in range(n - i))
        outward = [w for w in ways if w.dot(f.normal) > 0.05]
        start = f.normal * 0.002
        free = lambda p, w: trees[part].ray_cast(p + start, w)[0] is None and (not hops(part) or any(kart.ray_cast(p + start + up, w)[0] is None for up in rises))
        if not any(free(p, w) for p in spots for w in outward):
            hidden.append(f)
    say('hidden', len(hidden), 'of', len(bm.faces))
    bmesh.ops.delete(bm, geom=hidden, context='FACES')
    bm.to_mesh(o.data)
    bm.free()


def split(o, names, pivots):
    """One object per part, each turning around its own point."""
    out = []
    o.name = 'parts together'  # One of the parts may want its name.
    of = [d.value for d in o.data.attributes['part'].data]
    for k, name in enumerate(names):
        c = copy(o)
        c.name = c.data.name = name
        bm = bmesh.new()
        bm.from_mesh(c.data)
        bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[f for f, part in zip(bm.faces, of) if part != k], context='FACES')
        bm.to_mesh(c.data)
        bm.free()
        for number in ('part', 'piece'):
            c.data.attributes.remove(c.data.attributes[number])
        c.data.validate()
        x, y, z = pivots.get(name, (0, 0, 0))
        c.data.transform(Matrix.Translation((-x, z, -y)))
        c.location = (x, -z, y)
        say(name, triangles(c), 'triangles')
        out.append(c)
    return out


def vertex_numbers(o, attribute):
    """Joined pieces have separate vertices. Each corner belongs to just one piece and one moving part."""
    import numpy as np
    number, corner, count = np.empty(len(o.data.polygons), 'i'), np.empty(len(o.data.loops), 'i'), np.empty(len(o.data.polygons), 'i')
    o.data.attributes[attribute].data.foreach_get('value', number)
    o.data.loops.foreach_get('vertex_index', corner)
    o.data.polygons.foreach_get('loop_total', count)
    of = np.zeros(len(o.data.vertices), 'i')
    of[corner] = np.repeat(number, count)
    return of


def shift(o, attribute, way):
    """Moves the triangles of a shape. `way` gives the movement in the scene for the numbers of an attribute."""
    import numpy as np
    places = np.empty(len(o.data.vertices) * 3, 'f')
    o.data.vertices.foreach_get('co', places)
    places.reshape(-1, 3)[:] += way(vertex_numbers(o, attribute)) @ np.array(o.matrix_world.to_3x3().inverted()).T
    o.data.vertices.foreach_set('co', places)
    o.data.update()


def lift(o, names, height):
    """Raises the parts of the driver out of the kart."""
    import numpy as np
    driver = [names.index(n) for n in names if n not in ('kart', 'steering')]
    shift(o, 'part', lambda of: np.isin(of, driver)[:, None] * np.array((0, 0, height)))


def spread(o, apart):
    """Moves the pieces away from each other, in a grid."""
    import numpy as np
    shift(o, 'piece', lambda of: np.stack((of % 16, of // 16, of * 0), 1) * apart)


def unfold(o, size, sources=()):
    # Reserve extra pixels in the same atlas for painted details such as eyes.
    scales = [piece.get('texture_scale', 1) for piece in sources]
    if all(scale == 1 for scale in scales):
        return project(o, size)
    import numpy as np
    mesh = o.data
    places = np.empty(len(mesh.vertices) * 3, 'f')
    mesh.vertices.foreach_get('co', places)
    scale = np.array(scales, 'f')[vertex_numbers(o, 'piece')]
    try:
        mesh.vertices.foreach_set('co', places * scale.repeat(3))
        mesh.update()
        project(o, size)
    finally:
        mesh.vertices.foreach_set('co', places)
        mesh.update()


def project(o, size):
    active(o)
    while o.data.uv_layers:
        o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name='map')
    bpy.ops.object.mode_set(mode='EDIT')
    try:
        bpy.ops.mesh.select_all(action='SELECT')
        result = bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=3 / size, scale_to_bounds=False)
        if 'FINISHED' not in result:
            raise RuntimeError(f'UV projection failed for {o.name}')
    finally:
        # Leave Edit Mode before unfold restores the original vertex positions.
        bpy.ops.object.mode_set(mode='OBJECT')


def bake(sources, light, size, folder, names=(), reach=0.03):
    """Copies color, relief, shine and glow from the model to one set of textures.
    The pieces stand apart meanwhile. Otherwise, where two of them touch, each would take some of the color of the other.
    Only the shade needs them together, with the driver out of the seat. What touches the seat would turn black, and the
    game shows it when the driver hops."""
    s = bpy.context.scene
    s.render.engine, s.cycles.device = 'CYCLES', 'CPU'
    s.render.bake.use_selected_to_active, s.render.bake.cage_extrusion, s.render.bake.max_ray_distance = True, reach, reach * 3
    s.render.bake.margin = 6
    paper = bpy.data.materials.new(light.name)
    paper.use_nodes = True
    light.data.materials.clear()
    light.data.materials.append(paper)
    light.data.polygons.foreach_set('material_index', [0] * len(light.data.polygons))
    target = paper.node_tree.nodes.new('ShaderNodeTexImage')
    paper.node_tree.nodes.active = target
    used = {m for o in sources for m in o.data.materials if m}
    saved = {m: m.node_tree.nodes['Principled BSDF'] for m in used}
    outputs = {m: next(n for n in m.node_tree.nodes if n.type == 'OUTPUT_MATERIAL') for m in used}
    images = {}

    fine = size // 2  # The edges show in the color. Relief and shine do well with half of it.

    def shoot(kind, name, samples, data=True, light_of=None):
        wide = size if name == 'color' else fine
        image = bpy.data.images.new(f'{light.name}-{name}', wide, wide, float_buffer=False)
        image.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
        target.image = image
        extra = []
        if light_of:
            for m in used:
                tree, b = m.node_tree, saved[m]
                lamp = tree.nodes.new('ShaderNodeEmission')
                light_of(tree, b, lamp)
                tree.links.new(lamp.outputs[0], outputs[m].inputs['Surface'])
                extra.append((m, lamp))
        s.cycles.samples = samples
        bpy.ops.object.select_all(action='DESELECT')
        for o in sources:
            o.select_set(True)
        light.select_set(True)
        bpy.context.view_layer.objects.active = light
        bpy.ops.object.bake(type=kind)
        for m, lamp in extra:
            m.node_tree.nodes.remove(lamp)
            m.node_tree.links.new(saved[m].outputs[0], outputs[m].inputs['Surface'])
        images[name] = image
        say('baked', name)

    def color(tree, b, lamp):
        i = b.inputs['Base Color']
        if i.links:
            tree.links.new(i.links[0].from_socket, lamp.inputs[0])
        else:
            lamp.inputs[0].default_value = i.default_value

    def shine(tree, b, lamp):
        lamp.inputs[0].default_value = (1, b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value, 1)

    def glow(tree, b, lamp):
        lamp.inputs[0].default_value = [c * min(1, b.inputs['Emission Strength'].default_value) for c in b.inputs['Emission Color'].default_value]

    def raise_driver(height):
        for o in (*sources, light) if names else ():
            lift(o, names, height)

    APART = 8  # Meters. More than any piece is long.
    for o in (*sources, light):
        spread(o, APART)
    shoot('EMIT', 'color', 4, False, color)
    shoot('EMIT', 'shine', 1, True, shine)
    shoot('NORMAL', 'relief', 4)
    for o in (*sources, light):
        spread(o, -APART)
    raise_driver(HOP)  # Near enough for the kart to shade the driver.
    light.visible_diffuse = light.visible_shadow = False  # Or it would shade the model wherever it lies just outside.
    shoot('AO', 'shade', 24)
    raise_driver(-HOP)
    if any(m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value > 0 and m.name in ('violet',) for m in used):
        shoot('EMIT', 'glow', 1, False, glow)
    # The shade goes in the red of the shine, where both engines look for it.
    import numpy as np
    a, b = (np.empty(fine * fine * 4, 'f') for _ in range(2))
    images['shine'].pixels.foreach_get(a)
    images['shade'].pixels.foreach_get(b)
    a[0::4] = b[0::4]
    images['shine'].pixels.foreach_set(a)
    for name, image in images.items():
        image.filepath_raw, image.file_format = f'{folder}/{model}-{light.name}-{name}.png', 'PNG'
        image.save()
    dress(paper, target, images)


def dress(paper, target, images):
    tree = paper.node_tree
    tree.nodes.remove(target)
    b = tree.nodes['Principled BSDF']

    def picture(name):
        n = tree.nodes.new('ShaderNodeTexImage')
        n.image = images[name]
        return n
    tree.links.new(picture('color').outputs[0], b.inputs['Base Color'])
    split = tree.nodes.new('ShaderNodeSeparateColor')
    tree.links.new(picture('shine').outputs[0], split.inputs[0])
    tree.links.new(split.outputs[1], b.inputs['Roughness'])
    tree.links.new(split.outputs[2], b.inputs['Metallic'])
    bump = tree.nodes.new('ShaderNodeNormalMap')
    tree.links.new(picture('relief').outputs[0], bump.inputs['Color'])
    tree.links.new(bump.outputs[0], b.inputs['Normal'])
    if 'glow' in images:
        tree.links.new(picture('glow').outputs[0], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = 1
    # The exporter finds the shade through a group with this name.
    group = bpy.data.node_groups.get('glTF Material Output') or bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
    if not group.interface.items_tree:
        group.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    out = tree.nodes.new('ShaderNodeGroup')
    out.node_tree = group
    tree.links.new(split.outputs[0], out.inputs['Occlusion'])


def export(objects, path):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_draco_mesh_compression_enable=True, export_draco_position_quantization=14, export_draco_texcoord_quantization=14, use_selection=True, export_image_format='WEBP', export_image_quality=88, export_tangents=False, export_vertex_color='NONE', export_animations=False)


if __name__ == '__main__':
    folder, model, budget, *reach = sys.argv[sys.argv.index('--') + 1:]
    budget, reach = int(budget), float(reach[0]) if reach else 0.03
    bpy.ops.wm.open_mainfile(filepath=f'{folder}/{model}.blend')
    bpy.context.view_layer.update()
    pieces = [o for o in bpy.data.objects if o.type == 'MESH' and 'part' in o and o['part'] != 'flag']  # The game waves the flag itself.
    middle = lambda o: sum((o.matrix_world @ v.co for v in o.data.vertices), Vector()) / len(o.data.vertices)
    spinning = {o: middle(o) for o in pieces if o['part'] == 'wheels'}
    wheel = [o for o, m in spinning.items() if m.x > 0.9 and m.y > 0]  # The right back wheel serves for all four.
    others = [o for o, m in spinning.items() if abs(m.x) > 0.9 and o not in wheel]
    body = [o for o in pieces if o not in wheel and o not in others]
    for sources in (body, wheel):
        number_pieces(sources)
    names, results = number_parts(body), []
    rolls = bool(wheel)  # A sleigh has skis, which are part of the kart.
    for name, sources, share, size in (('body', body, budget - 4 * WHEEL * rolls, 4096), ('wheel', wheel, WHEEL, 1024))[:1 + rolls]:
        light = light_copy(sources, share, name)
        if name == 'body':
            drop_hidden(light, names)
        else:
            drop_hidden(light)
        unfold(light, size, sources)
        say(name, triangles(light), 'triangles from', sum(triangles(o) for o in sources))
        # Blender bakes once per source, and all parts share the same coordinates, so one source is enough.
        whole = join([copy(o) for o in sources], None, f'{name} whole')
        for o in bpy.data.objects:  # Two copies in the same place would shade each other.
            o.hide_render = o.type == 'MESH' and o not in (whole, light)
        bake([whole], light, size, folder, names if name == 'body' else (), reach)
        whole.hide_render = True
        results.append(light)
    if rolls:
        results[1].data.transform(Matrix.Translation((-1.3, -1.15, -0.6)))
    parts = split(results[0], names, PIVOTS)
    results[0].hide_render = True
    export([*parts, *results[1:]], f'{folder}/{model}.glb')
    # The game shows the raised arm only in celebrations.
    next(o for o in parts if o.name == 'raised').hide_render = True
    # Four wheels for the photo.
    for x, z, r in ((1.25, 1.15, 0.5), (1.3, -1.15, 0.6)):
        for side, wheel in itertools.product((-1, 1), results[1:]):
            c = copy(wheel)
            c.data.transform(Matrix.Translation((side * x, -z, r)) @ Matrix.Rotation(0 if side > 0 else math.pi, 4, 'Z') @ Matrix.Diagonal((1, r / 0.6, r / 0.6, 1)))
    for o in bpy.data.objects:
        o.hide_render = o in pieces or o.name.endswith(' whole') or o in results or o.name == 'raised'
    bpy.context.scene.render.engine = 'BLENDER_EEVEE'
    for name, view in {'menu': ((-4.6, 3.6, 7.2), (0, 1.75, 0.1), 55), 'back': ((-1.6, 4.4, -8), (0, 1.75, 0), 50), 'face': ((-1.3, 2.7, 4.6), (0, 2.45, 0.2), 60)}.items():
        photo(f'{folder}/{model}-light-{name}.png', *view)
    say('done', os.path.getsize(f'{folder}/{model}.glb') // 1024, 'KB')
