"""Light versions of all the sweets, sharing one picture that already holds their shine and small shadows.
blender -b -P art/lighten_sweets.py -- folder picture-size"""
import sys, os, time
sys.path.append(os.path.dirname(__file__))
import lighten
from lighten import *

BUDGET = {'lollipop': 1300, 'chocolate': 700, 'wrapped': 900, 'cane': 800, 'donut': 1000, 'iceCream': 1500, 'cotton': 700, 'cupcake': 1300, 'gumdrop': 130, 'pebble': 70}
ENLARGED = {'gumdrop0': 6, 'pebble0': 2.5}  # These are 1 m wide and appear much larger, so they deserve more of the picture.

folder, size = sys.argv[sys.argv.index('--') + 1:][:2]
size = int(size)
bpy.ops.wm.open_mainfile(filepath=f'{folder}/sweets.blend')
s = bpy.context.scene
sweets = [o for o in bpy.data.objects if o.type == 'MESH']
lights = []
for i, o in enumerate(sorted(sweets, key=lambda o: o.name)):
    big = ENLARGED.get(o.name, 1)
    o.data.transform(Matrix.Translation((i * 40, 0, 0)) @ Matrix.Scale(big, 4))
    c = copy(o)
    c.name = f'light-{o.name}'
    want = BUDGET[o.name.rstrip('0123456789')]
    modify(c, 'DECIMATE', ratio=min(1, want / triangles(o)))
    modify(c, 'TRIANGULATE')
    drop_hidden(c, 24)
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
b.use_selected_to_active, b.cage_extrusion, b.max_ray_distance, b.margin = True, 0.16, 0.5, 6
bpy.ops.object.select_all(action='DESELECT')
whole.select_set(True)
light.select_set(True)
bpy.context.view_layer.objects.active = light
bpy.ops.object.bake(type='COMBINED')
say('baked')
target.image.filepath_raw, target.image.file_format = f'{folder}/sweets-atlas.png', 'PNG'
target.image.save()
bpy.data.objects.remove(whole)
light['names'], light['big'] = names, [float(v) for _, v, *_ in lights]
bpy.ops.wm.save_as_mainfile(filepath=f'{folder}/sweets-light.blend')
say('done')
