"""The sky of the candy lap as one picture of everything around. blender -b -P art/candy_sky.py -- folder width"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from toolbox import *
import toolbox

folder, width = sys.argv[sys.argv.index('--') + 1], int(sys.argv[sys.argv.index('--') + 2])
fresh()
s = bpy.context.scene


def shining(name, painted=True, soft=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    out, lamp, color = t.nodes.new('ShaderNodeOutputMaterial'), t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'paint'
    t.links.new(color.outputs[0], lamp.inputs[0])
    t.links.new(lamp.outputs[0], out.inputs[0])
    return m


plain = shining('plain')
dome = ball((0, 0, 0), 2000, plain, detail=256)
STOPS = [(-1, 0xFFDCEC), (0.0, 0xFFDCEC), (0.17, 0xFFA3D2), (0.4, 0xC3A0FF), (0.85, 0x78B4FF)]
SUN, LIGHT = sun_of('candy')


def sky(p, n):
    d = p.normalized()
    c = linear(STOPS[0][1])
    for (a, _), (b, color) in zip(STOPS, STOPS[1:]):
        c = mix(c, linear(color), smoothstep(a, b, d.y))
    far = math.acos(max(-1, min(1, d.dot(SUN))))
    return mix(c, linear(0xFFF0B0), 0.75 * math.exp(-max(0, far - 0.135) * 9))


paint(dome, sky)

# The sun is a lollipop: two flavors of sugar rope wound together.
face = SUN.to_track_quat('Z', 'Y').to_matrix().to_4x4()
before = set(bpy.data.objects)
glossy = lambda c: finish(f'sun{c:06x}', c, 0.2, coat=0.6, glow=0.62)
for color, shift in ((0xFFA60D, 0), (0xFFE886, math.pi)):
    pts = []
    for i in range(90):
        g = i / 89 * 3.5 * 2 * math.pi
        r = 0.03 + g / (2 * math.pi) * 0.268
        pts.append((math.cos(g + shift) * r, math.sin(g + shift) * r, 0))
    tube(pts, 0.088, glossy(color), around=20, steps=5)
tube([(math.cos(k / 60 * 2 * math.pi), math.sin(k / 60 * 2 * math.pi), 0) for k in range(60)], 0.1, glossy(0xFF9A1F), closed=True, around=20, steps=3)
lollipop = set(bpy.data.objects) - before
for o in lollipop:
    o.data.transform(Matrix.Translation(SUN * 1000) @ face @ Matrix.Scale(128, 4))

# Clouds of spun sugar.
luck = random.Random(12)
cloud_finish = finish('cloud', 0xFFFFFF, 0.95, painted=True, fuzz=0.6)
flavors = [(0xFF9ACD, 0xFFF4FA), (0x9FD4FF, 0xFFF1F9), (0xCFABFF, 0xFFF4FC)]
number = 0
for howmany, far, up, size in ((20, 420, (45, 95), (17, 27)), (13, 330, (80, 135), (17, 25)), (7, 230, (110, 150), (16, 22))):
    for i in range(howmany):
        a, l, y = (i + luck.uniform(-0.35, 0.35)) * 2 * math.pi / howmany, luck.uniform(*size), luck.uniform(*up)
        at = Vector((math.cos(a) * far, y, math.sin(a) * far))
        if at.normalized().angle(SUN) < 0.2 + 2.3 * l / at.length:
            continue
        puffs, across, back = [], Vector((-math.sin(a), 0, math.cos(a))), Vector((math.cos(a), 0, math.sin(a)))
        for k in range(17):
            u = luck.uniform(-1, 1)
            r = l * (0.85 - 0.5 * abs(u)) * luck.uniform(0.7, 1.05)
            p = at + across * u * l * 2.1 + Vector((0, r * 0.62 + luck.uniform(0, 0.7) * l * (1 - abs(u)), 0)) + back * luck.uniform(-0.6, 0.6) * l
            puffs.append(ball(p, (r, r * 0.88, r), detail=20))
        o = fuse(puffs, cloud_finish, l / 16, 3, 'cloud')
        low, top = (linear(c) for c in flavors[number % 3])
        number += 1
        paint(o, lambda p, n: mix(low, top, 0.2 + smoothstep(-0.5, 0.75, n.y) * 0.45 + 0.35 * smoothstep(at.y, at.y + l * 1.6, p.y)))

s.world = bpy.data.worlds.new('air')
s.world.use_nodes = True
s.world.node_tree.nodes['Background'].inputs[0].default_value = (1, 0.93, 0.98, 1)
s.world.node_tree.nodes['Background'].inputs[1].default_value = 0.6
# The clouds take the light of the sun. The sun itself needs one from the side of the track, or its face would be dark.
for name, towards, lit in (('sun', LIGHT, set(bpy.data.objects) - lollipop), ('face', Vector((-0.18, 0.84, 0.51)), lollipop)):
    lamp, only = bpy.data.objects.new(name, bpy.data.lights.new(name, 'SUN')), bpy.data.collections.new(name)
    lamp.data.energy, lamp.data.angle = 2.3, math.radians(20)
    shine_from(lamp, towards)
    for o in lit:
        only.objects.link(o)
    lamp.light_linking.receiver_collection = only
    s.collection.objects.link(lamp)
camera = bpy.data.objects.new('eye', bpy.data.cameras.new('eye'))
camera.data.type, camera.data.panorama_type = 'PANO', 'EQUIRECTANGULAR'
camera.data.clip_end = 5000
camera.rotation_euler = (math.pi / 2, 0, -math.pi / 2)  # The middle of the picture looks along +x.
s.collection.objects.link(camera)
s.camera = camera
s.render.engine, s.cycles.samples, s.cycles.use_denoising, s.cycles.device = 'CYCLES', 40, True, 'CPU'
s.cycles.max_bounces = 3
s.render.resolution_x, s.render.resolution_y = width, width // 2
s.view_settings.view_transform = 'Standard'
s.render.filepath = f'{folder}/candy-sky.png'
bpy.ops.render.render(write_still=True)
