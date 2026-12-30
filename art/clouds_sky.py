"""The sky of the Clouds as one picture of everything around: a clear morning with a warm sun, and a sea of clouds far below the track.
The clouds that move are drawn by the game (src/world/morning.js).
blender -b -P art/clouds_sky.py -- folder width"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from scenery import *
from kingdom import heap

folder, width = sys.argv[sys.argv.index('--') + 1], int(sys.argv[sys.argv.index('--') + 2])
fresh()
s = bpy.context.scene
AIR = 0xCFEAFF  # The same as the air of the track in src/world/worlds.js.
STOPS = [(-1, 0xDDF0FF), (0.0, AIR), (0.1, 0xA9DAFF), (0.32, 0x62B4F8), (0.85, 0x3388E6)]
SUN, LIGHT = sun_of('clouds')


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
    return mix(c, linear(0xFFF0C2), 0.8 * math.exp(-max(0, far - 0.1) * 8))


dome = ball((0, 0, 0), 2000, shining('air'), detail=256)
paint(dome, sky)
dome.visible_shadow = dome.visible_diffuse = False  # It would keep the sun and the light of the air away from the clouds.

# The sun is a fat round button, lighter in the middle.
face, disk = SUN.to_track_quat('Z', 'Y').to_matrix().to_4x4(), shining('sun')
for r, inner, outer, at in ((98, 0xFFFBE2, 0xFFE58A, 0), (112, 0xFFD25A, 0xFFC23E, 6)):
    o = can((0, 0, 0), r, 4, disk, 'z', around=96)
    paint(o, lambda p, n: mix(linear(inner), linear(outer), smoothstep(0.2, 1, math.hypot(p.x, p.y) / r)))
    o.data.transform(Matrix.Translation(SUN * (1000 + at)) @ face)

# ---------- Clouds ----------
luck = random.Random(7)
white = finish('cloud', 0xFFFFFF, 1, painted=True, fuzz=0.5)
KINDS = [fuse(heap(1, 0.42, 0.6, seed), white, 1 / 60, 5, 'cloud') for seed in (3, 11, 20, 31, 46)]  # One meter to each side.
low, top, air = linear(0xC9C4F4), linear(0xFFFFFF), linear(AIR)
number = 0
# Rows of clouds: how many, how far, between which heights and how long. The first ones are the sea below the track, closer together
# and paler toward the horizon.
for howmany, far, up, size in ((44, 1500, (-92, -70), (150, 210)), (40, 1100, (-105, -88), (115, 160)), (32, 800, (-118, -100), (95, 130)), (24, 560, (-128, -112), (80, 112)), (17, 370, (-138, -124), (70, 95)), (11, 210, (-146, -134), (60, 82)), (6, 80, (-152, -142), (50, 66)),
                               (11, 1000, (110, 210), (85, 150)), (8, 950, (290, 430), (70, 120))):
    row, haze = [], 0.68 * smoothstep(250, 1500, far) if up[0] < 0 else 0.3
    for kind in KINDS:
        o = kind.copy()
        o.data = kind.data.copy()
        s.collection.objects.link(o)
        paint(o, lambda p, n: mix(mix(low, top, smoothstep(-0.7, 0.45, n.y) * 0.6 + 0.4 * smoothstep(-0.15, 0.2, p.y)), air, haze))
        row.append(o)
    for i in range(howmany):
        a, long = (i + luck.uniform(-0.35, 0.35)) * 2 * math.pi / howmany, luck.uniform(*size)
        at = Vector((math.cos(a) * far, luck.uniform(*up), math.sin(a) * far))
        if at.y > 0 and at.normalized().angle(SUN) < 0.16 + 1.3 * long / at.length:
            continue
        number += 1
        one = bpy.data.objects.new('cloud', luck.choice(row).data)
        s.collection.objects.link(one)
        one.matrix_world = Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Translation(at) @ Matrix.Rotation(-a + math.pi / 2 + luck.uniform(-0.3, 0.3), 4, 'Y') @ Matrix.Scale(long, 4)
    for o in row:
        o.hide_render = True
for o in KINDS:
    o.hide_render = True

s.world = bpy.data.worlds.new('air')
s.world.use_nodes = True
s.world.node_tree.nodes['Background'].inputs[0].default_value = (0.86, 0.86, 1, 1)
s.world.node_tree.nodes['Background'].inputs[1].default_value = 0.86
sun = bpy.data.objects.new('light', bpy.data.lights.new('light', 'SUN'))
sun.data.energy, sun.data.angle, sun.data.color = 1.9, math.radians(12), (1, 0.93, 0.82)
shine_from(sun, LIGHT)
s.collection.objects.link(sun)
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
s.render.filepath = f'{folder}/clouds-sky.png'
bpy.ops.render.render(write_still=True)
print('done sky', number, 'clouds')
