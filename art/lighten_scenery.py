"""Two light versions of the scenery of a track: one to see up close and one to see from far away. The things of each version share one
picture with their shine and small shadows, or carry paint on the mesh itself.
blender -b -P art/lighten_scenery.py -- folder sweets|outpost|computer|village|kingdom|meadow|citadel|town near|far"""
import sys, os
sys.path.append(os.path.dirname(__file__))
import lighten
from lighten import *
import numpy as np

# Triangles of each thing, in the near version and in the far one. A thing that is always far away is only in the far one.
BUDGETS = {
    'town': {
        'near': {'cottage': 7000, 'cottage6': 10800, 'wild': 4200, 'hill': 1500, 'post': 4200, 'brick': 600, 'border': 920, 'log': 480, 'shrub': 510, 'bouquet': 1500,
                 'balloon': 2100, 'island': 1300, 'bridge': 4000, 'slide': 2400, 'pennants': 950},
        'far': {'cottage': 1950, 'cottage6': 5200, 'wild': 1060, 'hill': 760, 'post': 960, 'brick': 44, 'border': 170, 'log': 84, 'shrub': 124, 'bouquet': 340,
                'balloon': 1150, 'island': 430, 'bridge': 1600, 'slide': 1050, 'pennants': 450},
    },
    'citadel': {
        'near': {'palace': 8600, 'turret': 5600, 'spire': 3500, 'tree': 1100, 'lantern': 250, 'arcade': 850, 'portal': 1800, 'brick': 600},
        'far': {'palace': 2400, 'turret': 1500, 'spire': 900, 'tree': 580, 'lantern': 58, 'arcade': 260, 'portal': 470, 'brick': 44},
    },
    'sweets': {
        'near': {'lollipop': 5600, 'chocolate': 3000, 'wrapped': 4000, 'cane': 3000, 'donut': 4000, 'iceCream': 8000, 'cotton': 4500, 'cupcake': 6500, 'gumdrop': 900, 'pebble': 560, 'post': 6000, 'brick': 600},
        'far': {'lollipop': 1300, 'chocolate': 700, 'wrapped': 900, 'cane': 800, 'donut': 1000, 'iceCream': 1500, 'cotton': 700, 'cupcake': 1300, 'gumdrop': 900, 'pebble': 90, 'post': 1500, 'brick': 44},
    },
    'outpost': {
        'near': {'fighter': 6500, 'gunship': 8000, 'bomber': 7500, 'wreck': 5000, 'raider': 1200, 'cruiser': 11000, 'bunker': 4000, 'hangar': 7500, 'radarMast': 3000, 'radarDish': 2000, 'shieldTower': 3400, 'fuelTanks': 5000, 'floodlight': 2400, 'antenna': 1200, 'landing': 2000, 'guns': 2200, 'trap': 600, 'sandbags': 2600, 'barrier': 900, 'cover': 600, 'crate': 500, 'boulder': 600, 'bollard': 240, 'soldier': 3400, 'thigh': 200, 'shin': 420, 'boot': 240, 'gateTower': 5000, 'brick': 600},
        'far': {'fighter': 1500, 'gunship': 1800, 'bomber': 1700, 'wreck': 1100, 'raider': 500, 'cruiser': 11000, 'bunker': 900, 'hangar': 1700, 'radarMast': 900, 'radarDish': 700, 'shieldTower': 900, 'fuelTanks': 1100, 'floodlight': 700, 'antenna': 350, 'landing': 700, 'guns': 600, 'trap': 150, 'sandbags': 500, 'barrier': 200, 'cover': 150, 'crate': 120, 'boulder': 160, 'bollard': 60, 'soldier': 780, 'thigh': 60, 'shin': 110, 'boot': 60, 'gateTower': 1500, 'brick': 44},
    },
    'computer': {
        'near': {'blueCan': 2600, 'redCan': 2400, 'wineCap': 2600, 'navyCap': 2400, 'powerSink': 7000, 'redMemory': 2800, 'blueBank': 2800, 'aquaBank': 2800, 'choke': 1100, 'transistor': 1700, 'brain': 5200, 'blueSink': 2200, 'sata': 2800, 'header': 1700, 'ceramics': 1500, 'resistor': 900, 'greenLamp': 500, 'amberLamp': 500, 'limeJack': 2200, 'pinkJack': 2200, 'processor': 16000, 'graphicsCard': 11000, 'backPanel': 12000, 'battery': 3000, 'arch': 7000, 'rotor': 3000, 'gateTower': 2600, 'latch': 300, 'brick': 600},
        'far': {'blueCan': 600, 'redCan': 500, 'wineCap': 600, 'navyCap': 500, 'powerSink': 1500, 'redMemory': 700, 'blueBank': 700, 'aquaBank': 700, 'choke': 250, 'transistor': 350, 'brain': 800, 'blueSink': 550, 'sata': 550, 'header': 400, 'ceramics': 300, 'resistor': 160, 'greenLamp': 90, 'amberLamp': 90, 'limeJack': 450, 'pinkJack': 450, 'processor': 4000, 'graphicsCard': 2800, 'backPanel': 3000, 'battery': 900, 'arch': 2200, 'rotor': 800, 'gateTower': 700, 'latch': 70, 'brick': 44},
    },
    'village': {
        'near': {'house': 9000, 'pine': 3600, 'greatTree': 11000, 'reindeer': 6000, 'snowman': 5000, 'bank': 700, 'peak': 2600, 'bulb': 90, 'canePost': 4500, 'brick': 600},
        'far': {'house': 1900, 'pine': 800, 'greatTree': 3000, 'reindeer': 1100, 'snowman': 900, 'sleigh': 9000, 'flyer': 1500, 'leg': 140, 'bank': 130, 'peak': 2600, 'bulb': 24, 'canePost': 1200, 'brick': 44},
    },
    'kingdom': {
        'near': {'castle': 46000, 'cloud': 3400, 'tree': 4200, 'balloon': 4600, 'bank': 720, 'skirt': 900, 'bead': 320, 'pillar': 4500, 'brick': 600, 'flag': 500},
        'far': {'castle': 15000, 'cloud': 700, 'tree': 800, 'balloon': 1000, 'bank': 140, 'skirt': 220, 'bead': 60, 'pillar': 900, 'brick': 44, 'flag': 120},
    },
    # Things made of blocks keep all of them. The light versions have simpler blocks instead of fewer triangles.
    'meadow': {version: dict.fromkeys(('tree', 'house', 'sheep', 'sheephead', 'pig', 'chick', 'fence', 'flower', 'pillar', 'brick', 'puff')) for version in ('near', 'far')},
}
SIZES = {'near': 4096, 'far': 2048}  # Of the picture.
# The share of the picture that a thing takes, when it appears larger or smaller than the others of its size.
SHARES = {'border0': 2, 'border1': 2, 'border2': 2, 'log': 1.8, 'bouquet': 1.6, 'cottage6': .84, 'pennants': 1.25,
          'lantern': 3.5, 'portal': 1.5, 'palace': 0.85, 'gumdrop0': 6, 'pebble0': 2.5, 'cruiser': 0.32, 'raider0': 0.7, 'raider1': 0.7, 'hangar': 0.8, 'soldier0': 3, 'soldier1': 3, 'thigh': 3, 'shin0': 3, 'shin1': 3, 'boot': 3, 'cover': 1.6, 'crate': 1.4, 'boulder0': 1.8, 'boulder1': 1.8, 'boulder2': 1.8, 'bollard': 1.6,
          'processor': 0.26, 'graphicsCard': 0.3, 'backPanel': 0.2, 'battery': 0.35, 'arch': 0.36, 'blueBank': 0.42, 'aquaBank': 0.42, 'redMemory': 0.5, 'powerSink': 0.4, 'rotor': 0.9,
          'blueCan': 1.6, 'redCan': 1.7, 'wineCap': 1.6, 'navyCap': 1.7, 'choke': 1.6, 'gateTower': 1.6, 'latch': 1.6, 'limeJack': 1.3, 'pinkJack': 1.3,
          'house0': 0.75, 'house1': 0.75, 'house2': 0.75, 'greatTree': 0.42, 'pine0': 0.9, 'pine1': 0.9, 'peak0': 5, 'peak1': 5, 'peak2': 5, 'bank': 1.4, 'canePost': 0.6, 'sleigh': 0.9, 'leg': 1.6,
          'castle': 0.8, 'cloud0': 0.62, 'cloud1': 0.62, 'cloud2': 0.62, 'bank0': 1.8, 'bank1': 1.8, 'bead': 2.5, 'pillar0': 0.8, 'pillar1': 0.8, 'flag': 1.5,
          'sheep': 2, 'sheephead': 2.6, 'pig': 2.4, 'chick': 2.6, 'fence': 1.7, 'flower0': 2, 'flower1': 2, 'flower2': 2, 'flower3': 2, 'flower4': 2}

folder, name, version = sys.argv[sys.argv.index('--') + 1:][:3]
budget, size = BUDGETS[name][version], SIZES[version]
bpy.ops.wm.open_mainfile(filepath=f'{folder}/{name}.blend')
s = bpy.context.scene
prints = {o.name.removesuffix('-print'): o for o in bpy.data.objects if o.name.endswith('-print')}  # Only the detailed version has them.
things = [o for o in bpy.data.objects if o.type == 'MESH' and o not in prints.values() and o.name.rstrip('0123456789') in budget]
lights = []
if name == 'meadow':
    import meadow, toolbox
    toolbox.root = bpy.data.objects['root']
    meadow.simpler = 1 if version == 'near' else 0
    simple, lamps, _ = meadow.build(meadow.THINGS)
    for o in lamps.values():
        bpy.data.objects.remove(o)
for i, o in enumerate(sorted(things, key=lambda o: o.name)):
    big = SHARES.get(o.name, 1)
    for shape in (o, prints.get(o.name)):
        if shape:
            shape.data.transform(Matrix.Translation((i * 40, 0, 0)) @ Matrix.Scale(big, 4))
    if name == 'meadow':
        c = simple[o.name]
        c.data.transform(Matrix.Translation((i * 40, 0, 0)) @ Matrix.Scale(big, 4))
        for layer in list(c.data.color_attributes):
            c.data.color_attributes.remove(layer)
    else:
        c = copy(o)
        limit = budget.get(o.name, budget[o.name.rstrip('0123456789')])
        modify(c, 'DECIMATE', ratio=min(1, limit / triangles(o)))
    c.name = f'light-{o.name}'
    modify(c, 'TRIANGULATE')
    if name == 'meadow':
        drop_hidden(c, tries=24, spacing=0.3 * big)  # Most sides of a block touch other blocks.
    elif name == 'town':
        drop_hidden(c, tries=24, spacing=.14*big)
    elif o.name != 'castle':  # Some of its walls show only through the gap between two towers, and there is only one castle.
        drop_hidden(c, tries=24)
    # Closely spaced trim keeps its own normals so it cannot borrow the cap's light.
    if name != 'town':
        modify(c, 'DATA_TRANSFER', object=o, use_loop_data=True, data_types_loops={'CUSTOM_NORMAL'}, loop_mapping='POLYINTERP_NEAREST')
    mark = c.data.attributes.new('thing', 'INT', 'FACE')
    mark.data.foreach_set('value', [i] * len(c.data.polygons))
    lights.append((o.name, big, triangles(c), c))
say('lightened', {n: t for n, _, t, _ in lights})
names = [n for n, *_ in lights]
light = join([c for *_, c in lights], None, name)


def paint_town(light):
    """The paint belongs to each face, including the narrow welt around a cap.
    Bake only contact shadows on the actual mesh so a ray cannot pick up another part's paint."""
    mesh = light.data
    colors = np.array([m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value[:] for m in mesh.materials])
    indices = np.repeat([face.material_index for face in mesh.polygons], 3)
    base = colors[indices]
    paint = mesh.color_attributes.new('paint', 'FLOAT_COLOR', 'CORNER')
    mesh.color_attributes.active_color = paint
    active(light)
    s.render.engine = 'CYCLES'
    s.cycles.samples = 24
    s.render.bake.target = 'VERTEX_COLORS'
    bpy.ops.object.bake(type='AO')
    contact = np.empty(len(mesh.loops)*4, 'f')
    paint.data.foreach_get('color', contact)
    # Keep the reflected color even in the deepest creases.
    shade = np.clip(contact.reshape(-1, 4)[:, :1], 0, 1)
    # Leave headroom for the sun on cream and grass. The saturated cap paints
    # need the full warm fill even under the eaves of another cap.
    bright = np.array([bool(m.get('cap')) for m in mesh.materials])[indices, None]
    base[:, :3] *= np.where(bright, .84 + .16*shade, .49 + .29*shade)
    paint.data.foreach_set('color', base.astype('f').ravel())
    mesh.materials.clear()


if name == 'town':
    for source in things:
        bpy.data.objects.remove(source)
    paint_town(light)
else:
    unfold(light, size)
    whole = join([*things, *prints.values()], None, 'whole')
    light.data.materials.clear()
    paper = bpy.data.materials.new(name)
    paper.use_nodes = True
    light.data.materials.append(paper)
    light.data.polygons.foreach_set('material_index', [0] * len(light.data.polygons))
    target = paper.node_tree.nodes.new('ShaderNodeTexImage')
    paper.node_tree.nodes.active = target
    target.image = bpy.data.images.new(name, size, size)

    # An even light from all around, with a bright window overhead that leaves the shine.
    world = bpy.data.worlds.new('box')
    s.world = world
    world.use_nodes = True
    t = world.node_tree
    place, split, ramp = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeSeparateXYZ'), t.nodes.new('ShaderNodeMapRange')
    ramp.interpolation_type = 'SMOOTHSTEP'
    for k, v in {'From Min': 0.8, 'From Max': 0.9, 'To Min': 0.86, 'To Max': 3.2}.items():
        ramp.inputs[k].default_value = v
    t.links.new(place.outputs['Generated'], split.inputs[0])
    t.links.new(split.outputs[2], ramp.inputs['Value'])
    t.links.new(ramp.outputs[0], t.nodes['Background'].inputs[1])
    t.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)

    if name == 'computer':
        # Real metal has no color without something to mirror, so shine sees soft light and dark bands around it, while the light stays even.
        n = lambda kind, how=None, **inputs: (lambda node: (setattr(node, 'operation', how) if how else None, [setattr(node.inputs[int(k[1:])], 'default_value', v) if isinstance(v, (int, float)) else t.links.new(v, node.inputs[int(k[1:])]) for k, v in inputs.items()], node)[-1])(t.nodes.new(kind)).outputs[0]
        angle = n('ShaderNodeMath', 'ARCTAN2', _0=split.outputs[0], _1=split.outputs[1])
        waves = n('ShaderNodeMath', 'ADD', _0=n('ShaderNodeMath', 'SINE', _0=n('ShaderNodeMath', 'MULTIPLY', _0=angle, _1=3.0)), _1=n('ShaderNodeMath', 'SINE', _0=n('ShaderNodeMath', 'MULTIPLY_ADD', _0=angle, _1=7.0, _2=1.3)))
        level = n('ShaderNodeMath', 'SUBTRACT', _0=1.0, _1=n('ShaderNodeMath', 'ABSOLUTE', _0=split.outputs[2]))
        bands = n('ShaderNodeMath', 'MULTIPLY_ADD', _0=n('ShaderNodeMath', 'MULTIPLY', _0=waves, _1=level), _1=0.36, _2=0.98)
        shiny = t.nodes.new('ShaderNodeLightPath').outputs['Is Glossy Ray']
        mix_ = t.nodes.new('ShaderNodeMix')
        for k, v in ((0, shiny), (2, ramp.outputs[0]), (3, bands)):
            t.links.new(v, mix_.inputs[k])
        t.links.new(mix_.outputs[0], t.nodes['Background'].inputs[1])

    s.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == 'METAL'
    s.cycles.device, s.cycles.samples = 'GPU', 48
    s.cycles.max_bounces, s.cycles.diffuse_bounces, s.cycles.glossy_bounces = 3, 2, 2
    b = s.render.bake
    b.use_selected_to_active, b.cage_extrusion, b.max_ray_distance, b.margin = True, 0.16, 0.6, 64
    bpy.ops.object.select_all(action='DESELECT')
    whole.select_set(True)
    light.select_set(True)
    bpy.context.view_layer.objects.active = light
    bpy.ops.object.bake(type='COMBINED')
    say('baked')
    if name == 'kingdom':
        # Nothing here is black. Where the light shape is a little inside the detailed one, the picture takes the color of what is beside it.
        pixels = np.empty(size * size * 4, 'f')
        target.image.pixels.foreach_get(pixels)
        pixels = pixels.reshape(size, size, 4)
        dark = pixels[..., :3].max(-1) < 0.2
        say('dark', round(float(dark.mean()) * 100, 1), '%')
        for _ in range(48):
            total, times = np.zeros((size, size, 3), 'f'), np.zeros((size, size, 1), 'f')
            for shift, axis in ((1, 0), (-1, 0), (1, 1), (-1, 1)):
                good = np.roll(~dark, shift, axis)[..., None]
                total += np.roll(pixels[..., :3], shift, axis) * good
                times += good
            found = dark & (times[..., 0] > 0)
            pixels[found, :3] = total[found] / times[found]
            dark &= ~found
        target.image.pixels.foreach_set(pixels.ravel())
    target.image.filepath_raw, target.image.file_format = f'{folder}/{name}-{version}.png', 'PNG'
    target.image.save()
    bpy.data.objects.remove(whole)

light['names'], light['big'] = names, [float(v) for _, v, *_ in lights]
bpy.ops.wm.save_as_mainfile(filepath=f'{folder}/{name}-{version}.blend')

# ---------- One shape per thing ----------
bpy.ops.object.select_all(action='DESELECT')
for i, (thing_, big) in enumerate(zip(names, light['big'])):
    c = copy(light)
    c.name = c.data.name = thing_
    bm = bmesh.new()
    bm.from_mesh(c.data)
    layer = bm.faces.layers.int['thing']
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[layer] != i], context='FACES')
    bm.to_mesh(c.data)
    bm.free()
    c.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Scale(1 / big, 4) @ Matrix.Translation((-i * 40, 0, 0)))
    c.data.materials.clear()
    c.data.attributes.remove(c.data.attributes['thing'])
    c.select_set(True)
bpy.ops.export_scene.gltf(filepath=f'{folder}/{name}-{version}.glb', export_format='GLB', export_draco_mesh_compression_enable=True, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=14, use_selection=True, export_materials='NONE', export_vertex_color='ACTIVE' if name == 'town' else 'NONE', export_active_vertex_color_when_no_material=True, export_animations=False)
say('done', os.path.getsize(f'{folder}/{name}-{version}.glb') // 1024, 'KB')
