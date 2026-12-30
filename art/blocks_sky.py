"""The sky of Arthur's Track as one picture of everything around: a sunset with a square sun and flat clouds of blocks.
blender -b -P art/blocks_sky.py -- folder width"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from scenery import *

folder, width = sys.argv[sys.argv.index('--') + 1], int(sys.argv[sys.argv.index('--') + 2])
fresh()
s = bpy.context.scene
AIR = 0xFFAE7C  # The same as the air of the track in src/world/worlds.js.
STOPS = [(-1, AIR), (0.0, AIR), (0.15, 0xFF8480), (0.36, 0xC468AC), (0.8, 0x5F58AE)]
SUN, _ = sun_of('blocks')
ASIDE = Vector((0, 1, 0)).cross(SUN).normalized()
FACE = Matrix((ASIDE, SUN.cross(ASIDE), SUN)).transposed()  # The sun stands straight.


def shining(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    out, light, color = t.nodes.new('ShaderNodeOutputMaterial'), t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'paint'
    t.links.new(color.outputs[0], light.inputs[0])
    t.links.new(light.outputs[0], out.inputs[0])
    return m


def sky(p, n):
    d = p.normalized()
    c = linear(STOPS[0][1])
    for (a, _), (b, color) in zip(STOPS, STOPS[1:]):
        c = mix(c, linear(color), smoothstep(a, b, d.y))
    far = math.acos(max(-1, min(1, d.dot(SUN))))
    return mix(c, linear(0xFFD27A), 0.85 * math.exp(-max(0, far - 0.08) * 5) * smoothstep(-0.02, 0.06, d.y))


look = shining('plain')
paint(ball((0, 0, 0), 2000, look, detail=256), sky)
for half, thick, inner, outer, away in ((66, 8, 0xFFFBD8, 0xFFF0A4, 1000), (88, 8, 0xFFCF4D, 0xFFB92E, 1010)):  # The sun: a light block inside a golden one.
    o = block((0, 0, 0), (half * 2, half * 2, thick), look, r=12, steps=6)
    paint(o, lambda p, n: mix(linear(inner), linear(outer), smoothstep(0.35, 1, max(abs(p.x), abs(p.y)) / half)))
    o.data.transform(Matrix.Translation(SUN * away) @ FACE.to_4x4())

# The low sun lights the clouds from its side and a little from below.
SIDE = 6  # Meters: a block of a cloud.
luck, count = random.Random(19), 0


def cloud(at):
    """A flat cloud of large blocks, with a second floor in the middle."""
    long, deep, far = luck.randint(2, 4), luck.randint(1, 2), smoothstep(150, 420, math.hypot(at.x, at.z)) * 0.4
    for i in range(-long, long + 1):
        for k in range(-deep, deep + 1):
            out = (i / (long + 0.6)) ** 2 + (k / (deep + 0.6)) ** 2 + luck.uniform(-0.15, 0.15)
            for floor in range((out < 0.95) + (out < 0.4)):
                shade = luck.uniform(0.93, 1.05)

                def tone(p, n):
                    c = mix(linear(0xEE8CA8), linear(0xC98AD2), smoothstep(-0.2, 0.9, n.y))
                    c = mix(c, linear(0xFFB98C), smoothstep(0.1, 0.8, -n.y))
                    c = mix(c, linear(0xFFEDBE), smoothstep(0.2, 0.9, n.x * SUN.x + n.z * SUN.z))
                    return mix([v * shade for v in c], linear(AIR), far)
                paint(block(at + Vector((i, floor, k)) * SIDE, (SIDE - 0.1,) * 3, look, r=0.5, steps=2), tone)


for i in range(40):
    x, z = luck.uniform(-340, 340), luck.uniform(-340, 340)
    at = Vector((x, luck.uniform(64, 92), z))
    if at.normalized().angle(SUN) > 0.3 and math.hypot(x, z) > 70:
        cloud(at)
        count += 1

s.world = bpy.data.worlds.new('air')
camera = bpy.data.objects.new('eye', bpy.data.cameras.new('eye'))
camera.data.type, camera.data.panorama_type = 'PANO', 'EQUIRECTANGULAR'
camera.data.clip_end = 5000
camera.rotation_euler = (math.pi / 2, 0, -math.pi / 2)  # The middle of the picture looks along +x.
s.collection.objects.link(camera)
s.camera = camera
s.render.engine, s.cycles.samples, s.cycles.use_denoising, s.cycles.device = 'CYCLES', 16, False, 'CPU'
s.cycles.max_bounces = 0
s.render.resolution_x, s.render.resolution_y = width, width // 2
s.view_settings.view_transform = 'Standard'
s.render.filepath = f'{folder}/blocks-sky.png'
bpy.ops.render.render(write_still=True)
print('done sky', count, 'clouds')
