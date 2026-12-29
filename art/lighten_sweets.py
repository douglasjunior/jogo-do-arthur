"""Two light versions of all the sweets: one to see up close and one to see from far away. The sweets of each version share one
picture that already holds their shine and small shadows.
blender -b -P art/lighten_sweets.py -- folder near|far"""
import sys, os, time
sys.path.append(os.path.dirname(__file__))
import lighten
from lighten import *

BUDGETS = {
    'near': {'lollipop': 5600, 'chocolate': 3000, 'wrapped': 4000, 'cane': 3000, 'donut': 4000, 'iceCream': 8000, 'cotton': 4500, 'cupcake': 6500, 'gumdrop': 900, 'pebble': 560, 'post': 6000, 'brick': 600},
    'far': {'lollipop': 1300, 'chocolate': 700, 'wrapped': 900, 'cane': 800, 'donut': 1000, 'iceCream': 1500, 'cotton': 700, 'cupcake': 1300, 'gumdrop': 200, 'pebble': 90, 'post': 1500, 'brick': 44},
}
SIZES = {'near': 4096, 'far': 2048}  # Of the picture.
ENLARGED = {'gumdrop0': 6, 'pebble0': 2.5}  # These are 1 m wide and appear much larger, so they deserve more of the picture.

folder, version = sys.argv[sys.argv.index('--') + 1:][:2]
budget, size = BUDGETS[version], SIZES[version]
bpy.ops.wm.open_mainfile(filepath=f'{folder}/sweets.blend')
s = bpy.context.scene
sweets = [o for o in bpy.data.objects if o.type == 'MESH']
lights = []
for i, o in enumerate(sorted(sweets, key=lambda o: o.name)):
    big = ENLARGED.get(o.name, 1)
    o.data.transform(Matrix.Translation((i * 40, 0, 0)) @ Matrix.Scale(big, 4))
    c = copy(o)
    c.name = f'light-{o.name}'
    want = budget[o.name.rstrip('0123456789')]
    modify(c, 'DECIMATE', ratio=min(1, want / triangles(o)))
    modify(c, 'TRIANGULATE')
    drop_hidden(c, tries=24)
    # The light follows the round shape of the model instead of the flat triangles.
    modify(c, 'DATA_TRANSFER', object=o, use_loop_data=True, data_types_loops={'CUSTOM_NORMAL'}, loop_mapping='POLYINTERP_NEAREST')
    mark = c.data.attributes.new('sweet', 'INT', 'FACE')
    mark.data.foreach_set('value', [i] * len(c.data.polygons))
    lights.append((o.name, big, triangles(c), c))
say('lightened', {n: t for n, _, t, _ in lights})
names = [n for n, *_ in lights]
light = join([c for *_, c in lights], None, 'sweets')
unfold(light, size)
whole = join(sweets, None, 'whole')
light.data.materials.clear()
paper = bpy.data.materials.new('sweets')
paper.use_nodes = True
light.data.materials.append(paper)
light.data.polygons.foreach_set('material_index', [0] * len(light.data.polygons))
target = paper.node_tree.nodes.new('ShaderNodeTexImage')
paper.node_tree.nodes.active = target
target.image = bpy.data.images.new('sweets', size, size)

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
target.image.filepath_raw, target.image.file_format = f'{folder}/sweets-{version}.png', 'PNG'
target.image.save()
bpy.data.objects.remove(whole)
light['names'], light['big'] = names, [float(v) for _, v, *_ in lights]
bpy.ops.wm.save_as_mainfile(filepath=f'{folder}/sweets-{version}.blend')

# ---------- One shape per sweet ----------
bpy.ops.object.select_all(action='DESELECT')
for i, (name, big) in enumerate(zip(names, light['big'])):
    c = copy(light)
    c.name = c.data.name = name
    bm = bmesh.new()
    bm.from_mesh(c.data)
    layer = bm.faces.layers.int['sweet']
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[layer] != i], context='FACES')
    bm.to_mesh(c.data)
    bm.free()
    c.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Scale(1 / big, 4) @ Matrix.Translation((-i * 40, 0, 0)))
    c.data.materials.clear()
    c.data.attributes.remove(c.data.attributes['sweet'])
    c.select_set(True)
bpy.ops.export_scene.gltf(filepath=f'{folder}/sweets-{version}.glb', export_format='GLB', export_draco_mesh_compression_enable=True, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=14, use_selection=True, export_materials='NONE', export_vertex_color='NONE', export_animations=False)
say('done', os.path.getsize(f'{folder}/sweets-{version}.glb') // 1024, 'KB')
