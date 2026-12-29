"""Two light versions of the scenery of a track: one to see up close and one to see from far away. The things of each version share one
picture that already holds their shine and small shadows.
blender -b -P art/lighten_scenery.py -- folder sweets|outpost near|far"""
import sys, os, time
sys.path.append(os.path.dirname(__file__))
import lighten
from lighten import *

# Triangles of each thing, in the near version and in the far one.
BUDGETS = {
    'sweets': {
        'near': {'lollipop': 5600, 'chocolate': 3000, 'wrapped': 4000, 'cane': 3000, 'donut': 4000, 'iceCream': 8000, 'cotton': 4500, 'cupcake': 6500, 'gumdrop': 900, 'pebble': 560, 'post': 6000, 'brick': 600},
        'far': {'lollipop': 1300, 'chocolate': 700, 'wrapped': 900, 'cane': 800, 'donut': 1000, 'iceCream': 1500, 'cotton': 700, 'cupcake': 1300, 'gumdrop': 900, 'pebble': 90, 'post': 1500, 'brick': 44},
    },
    'outpost': {
        'near': {'fighter': 6500, 'gunship': 8000, 'bomber': 7500, 'wreck': 5000, 'raider': 1200, 'cruiser': 11000, 'bunker': 4000, 'hangar': 7500, 'radarMast': 3000, 'radarDish': 2000, 'shieldTower': 3400, 'fuelTanks': 5000, 'floodlight': 2400, 'antenna': 1200, 'landing': 2000, 'guns': 2200, 'trap': 600, 'sandbags': 2600, 'barrier': 900, 'cover': 600, 'crate': 500, 'boulder': 600, 'bollard': 240, 'soldier': 3400, 'thigh': 200, 'shin': 420, 'boot': 240, 'gateTower': 5000, 'brick': 600},
        'far': {'fighter': 1500, 'gunship': 1800, 'bomber': 1700, 'wreck': 1100, 'raider': 500, 'cruiser': 11000, 'bunker': 900, 'hangar': 1700, 'radarMast': 900, 'radarDish': 700, 'shieldTower': 900, 'fuelTanks': 1100, 'floodlight': 700, 'antenna': 350, 'landing': 700, 'guns': 600, 'trap': 150, 'sandbags': 500, 'barrier': 200, 'cover': 150, 'crate': 120, 'boulder': 160, 'bollard': 60, 'soldier': 780, 'thigh': 60, 'shin': 110, 'boot': 60, 'gateTower': 1500, 'brick': 44},
    },
}
SIZES = {'near': 4096, 'far': 2048}  # Of the picture.
# The share of the picture that a thing takes, when it appears larger or smaller than the others of its size.
SHARES = {'gumdrop0': 6, 'pebble0': 2.5, 'cruiser': 0.32, 'raider0': 0.7, 'raider1': 0.7, 'hangar': 0.8, 'soldier0': 3, 'soldier1': 3, 'thigh': 3, 'shin0': 3, 'shin1': 3, 'boot': 3, 'cover': 1.6, 'crate': 1.4, 'boulder0': 1.8, 'boulder1': 1.8, 'boulder2': 1.8, 'bollard': 1.6}

folder, name, version = sys.argv[sys.argv.index('--') + 1:][:3]
budget, size = BUDGETS[name][version], SIZES[version]
bpy.ops.wm.open_mainfile(filepath=f'{folder}/{name}.blend')
s = bpy.context.scene
things = [o for o in bpy.data.objects if o.type == 'MESH']
lights = []
for i, o in enumerate(sorted(things, key=lambda o: o.name)):
    big = SHARES.get(o.name, 1)
    o.data.transform(Matrix.Translation((i * 40, 0, 0)) @ Matrix.Scale(big, 4))
    c = copy(o)
    c.name = f'light-{o.name}'
    want = budget[o.name.rstrip('0123456789')]
    modify(c, 'DECIMATE', ratio=min(1, want / triangles(o)))
    modify(c, 'TRIANGULATE')
    drop_hidden(c, tries=24)
    # The light follows the round shape of the model instead of the flat triangles.
    modify(c, 'DATA_TRANSFER', object=o, use_loop_data=True, data_types_loops={'CUSTOM_NORMAL'}, loop_mapping='POLYINTERP_NEAREST')
    mark = c.data.attributes.new('thing', 'INT', 'FACE')
    mark.data.foreach_set('value', [i] * len(c.data.polygons))
    lights.append((o.name, big, triangles(c), c))
say('lightened', {n: t for n, _, t, _ in lights})
names = [n for n, *_ in lights]
light = join([c for *_, c in lights], None, name)
unfold(light, size)
whole = join(things, None, 'whole')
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
bpy.ops.export_scene.gltf(filepath=f'{folder}/{name}-{version}.glb', export_format='GLB', export_draco_mesh_compression_enable=True, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=14, use_selection=True, export_materials='NONE', export_vertex_color='NONE', export_animations=False)
say('done', os.path.getsize(f'{folder}/{name}-{version}.glb') // 1024, 'KB')
