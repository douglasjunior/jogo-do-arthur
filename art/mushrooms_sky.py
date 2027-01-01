"""Puff hearts and rolling hills. blender -b -P art/mushrooms_sky.py -- folder 4096"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from scenery import *
from kingdom import heap
from mushrooms import bonbon

folder, width = sys.argv[sys.argv.index('--') + 1], int(sys.argv[sys.argv.index('--') + 2])
fresh()
s = bpy.context.scene
AIR = 0xBEF5FF  # The same as the air of the track in src/world/worlds.js.
STOPS = [(-1, 0xDDF0FF), (0.0, AIR), (0.1, 0x6EE5FD), (0.32, 0x19BDF4), (0.85, 0x3478E6)]
SUN, LIGHT = sun_of('mushrooms')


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

luck = random.Random(13)
for count, far, colors in [(27, 1450, (0x938CEB, 0x819EFF, 0xB696F5)), (36, 1100, (0x62BFEC, 0x70B3FC, 0x80D1E9))]:
    for i in range(count):
        a = math.tau * i / count
        hill = ball((far * math.cos(a), -95, far * math.sin(a)), (235, far * luck.uniform(.16, .23), 235), shining('hill'), detail=48)
        color = linear(luck.choice(colors))
        paint(hill, lambda p, n: mix(linear(AIR), color, smoothstep(-.02, .08, p.y / far) * (.94 - .18 * n.dot(LIGHT))))


def heart():
    rng = random.Random(41)
    body = bonbon(None, 80)
    # Widen the shoulders and round the lobes while keeping a soft point.
    for v in body.data.vertices:
        p = v.co
        p.x *= 1.08
        p.y += .095*math.exp(-((abs(p.x)-.55)/.31)**2)*smoothstep(.25, .65, p.y)
        p.y -= .15*math.exp(-38*p.x*p.x)*smoothstep(.12, .49, p.y)
    body.data.update()
    puffs = [body]
    # Sample the skin, keeping the space between the lobes clear.
    for v in body.data.vertices:
        p = v.co
        if (abs(p.x) < .18 and p.y > .19) or rng.random() > .21:
            continue
        radius = rng.uniform(.082, .186) * (1 if p.y > -.55 else .76)
        puffs.append(ball(p-v.normal*radius*.38, radius, detail=16))
    return puffs


white = finish('cloud', 0xFFFFFF, 1, painted=True, fuzz=.5)
hearts = []
for kind, parts in enumerate((heart(), heap(1, .45, .6, 8), heap(1, .6, .6, 14))):
    cloud = fuse(parts, white, .018, 5, 'cloud')
    paint(cloud, lambda p, n: mix(linear(0xDED8FC), linear(0xFFFFFF), .65*smoothstep(-.8, .63, p.y)+.35*smoothstep(-.9, .6, n.y)))
    cloud.hide_render = True
    for i in range(10):
        a = math.radians(-62 + i * 36 + kind * 12 + luck.uniform(-3, 3))
        up = (luck.uniform(.19, .26), luck.uniform(.115, .18), luck.uniform(.34, .48))[kind]
        size = luck.uniform(46, 74) if not kind else luck.uniform(50, 85)
        if kind == 0 and i == 0:
            a, up, size = math.radians(-77), .224, 75
        if kind == 0 and i == 9:
            a, up, size = math.radians(-114), .295, 44
        at = Vector((math.cos(a), up, math.sin(a))) * 760
        # Compare directions in 3D so the gap survives the seam of the panorama.
        radius = math.atan(size/760)
        if at.angle(SUN) < radius+.09 or any(at.angle(center) < radius+r+.05 for center, r in hearts):
            continue
        if kind == 0:
            hearts.append((at, radius))
        one = bpy.data.objects.new('puffs', cloud.data)
        s.collection.objects.link(one)
        # Y stays upright as the cloud turns toward the camera.
        face = Matrix.Rotation(-a-math.pi/2, 4, 'Y') @ Matrix.Rotation(math.atan(up), 4, 'X')
        one.matrix_world = Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Translation(at) @ face @ Matrix.Scale(size, 4)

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
s.render.engine, s.cycles.samples, s.cycles.use_denoising, s.cycles.device = 'CYCLES', 12, True, 'CPU'
s.cycles.max_bounces = 3
s.render.resolution_x, s.render.resolution_y = width, width // 2
s.view_settings.view_transform = 'Standard'
s.render.filepath = f'{folder}/mushrooms-sky.png'
bpy.ops.render.render(write_still=True)
