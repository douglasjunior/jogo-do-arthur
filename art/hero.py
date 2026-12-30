"""What every hero shares: the steering wheel, the hands on it, the socket of the flag, and how a model is built and photographed."""
import sys, time
from toolbox import *

HEAD = Vector((0, 2.5, -0.28))
AWAY = -12  # Meters to the side, where the raised arm waits. Far from the kart, neither shades the other.
WHEEL, TILT = Vector((0, 1.44, 0.6)), Matrix.Rotation(0.42, 3, 'X')
h = lambda x, y, z: (HEAD.x + x, HEAD.y + y, HEAD.z + z)
spot = lambda a, r=0.42, out=0.0: WHEEL + TILT @ Vector((r * math.cos(a), r * math.sin(a), out))


def belongs(o, part):
    """Parts that move by themselves in the game."""
    o['part'] = part
    return o


def hoop(at, way, radius, thick, material):
    """A ring around a direction."""
    at, way = Vector(at), Vector(way).normalized()
    a = way.orthogonal().normalized()
    b = way.cross(a)
    return tube([at + (a * math.cos(k * math.pi / 12) + b * math.sin(k * math.pi / 12)) * radius for k in range(24)], thick, material, closed=True, around=16, steps=3)


def between(rows, z):
    """The measures of the shape at a depth, mixed from the two rows around it."""
    a, b = next((a, b) for a, b in zip(rows, rows[1:]) if a[0] <= z <= b[0])
    f = (z - a[0]) / (b[0] - a[0])
    return [p + (q - p) * f for p, q in zip(a, b)]


def steering_wheel(rim, spokes, button):
    belongs(tube([spot(2 * math.pi * k / 24) for k in range(24)], 0.052, rim, closed=True, around=16, steps=3), 'steering')
    for a in (math.radians(d) for d in (0, 180, 270)):
        belongs(tube([spot(a, 0.08, -0.03), spot(a, 0.4)], 0.042, spokes, around=12), 'steering')
    belongs(ball(WHEEL + TILT @ Vector((0, 0, -0.02)), (0.12, 0.12, 0.07), button, rot=(-0.42, 0, 0)), 'steering')
    belongs(tube([WHEEL, (0, 1.16, 0.82)], 0.055, rim), 'kart')


def hand(s, material, fingers=(-0.5, 0.5), thick=0.068, spread=0.17):
    """A hand around the wheel. s is 1 on the left, and -1 on the right, which belongs to the arm that celebrates.
    Returns where each finger ends and the way it points."""
    a = 0.22 if s > 0 else math.pi - 0.22
    grip, across, along, out = spot(a), TILT @ Vector((math.cos(a), math.sin(a), 0)), TILT @ Vector((-math.sin(a), math.cos(a), 0)), TILT @ Vector((0, 0, 1))
    clay, tips = [ball(grip - out * 0.12 + across * 0.02, (0.15, 0.16, 0.12)), tube([(s * 0.47, 1.45, 0.4), grip - out * 0.12], 0.135, around=16)], []
    for k in fingers:
        p = grip + along * k * spread
        clay.append(tube([p - out * 0.1 + across * 0.08, p + across * 0.115 + out * 0.03, p + out * 0.1 + across * 0.02, p + out * 0.075 - across * 0.075], thick, None, lambda t: 1.1 - 0.25 * t, around=14))
        tips.append((p + out * 0.075 - across * 0.085, -across - out * 0.55))
    belongs(fuse(clay, material, 0.014, 5, 'hand'), side(s))
    return tips


side = lambda s: 'body' if s > 0 else 'arm'


def flag_socket(material):
    """The game draws the flag pole, because it bends. It stands in this round holder, which leans back as much as the pole.
    The foot and the lean are the ones of SOCKET and REST in flag.js."""
    x, y, z, lean = 0.93, 0.72, -2.2, 0.13
    up = lambda d: (x, y + d * math.cos(lean), z - d * math.sin(lean))
    block((x, y, z + 0.29), (0.17, 0.17, 0.72), material, r=0.06)
    tube([up(-0.1), up(0.04), up(0.2)], 0.105, material, around=28)
    tube([up(0.17), up(0.24)], 0.125, material, around=28)


VIEWS = {'menu': ((-4.6, 3.6, 7.2), (0, 1.75, 0.1), 55), 'front': ((0, 2.9, 8.6), (0, 1.75, 0), 55), 'back': ((-1.6, 4.4, -8), (0, 1.75, 0), 50), 'side': ((9, 2.4, 0.4), (0, 1.8, 0), 50), 'hood': ((0, 5.2, 4.6), (0, 1.0, 1.0), 60), 'wheel': ((5.4, 1.4, 0.6), (0.8, 0.7, 0), 50), 'behind': ((0, 2.6, -8), (0, 1.75, 0), 55), 'beak': ((2.6, 2.0, 3.6), (0, 2.45, 0.7), 45), 'mouth': ((-1.6, 3.6, 3.6), (0, 2.35, 0.7), 40), 'snout': ((-4.8, 3.3, 5.2), (0, 2.7, 0.5), 60), 'profile': ((-8, 2.9, 1.4), (0, 2.45, 0.5), 60), 'jaw': ((4.2, 2.5, 0.9), (0, 2.45, 0.7), 45), 'face': ((-1.3, 2.7, 4.6), (0, 2.45, 0.2), 60)}


def build(materials, parts):
    """parts pairs each builder with the part of the kart it makes."""
    fresh()
    materials()
    for make, part in parts:
        began, before = time.time(), set(bpy.data.objects)
        make()
        for o in set(bpy.data.objects) - before:
            o['part'] = o.get('part', part)
        print(make.__name__, round(time.time() - began, 1), 's', flush=True)
    bpy.context.view_layer.update()


def run(name, materials, parts):
    """blender -b -P art/<name>.py -- folder [saved] [views…]: 'saved' only takes photos of the model that is there."""
    out = sys.argv[sys.argv.index('--') + 1]
    views = sys.argv[sys.argv.index('--') + 2:]
    if 'saved' in views:
        views.remove('saved')
        bpy.ops.wm.open_mainfile(filepath=f'{out}/{name}.blend')
    else:
        build(materials, parts)
        studio()
        bpy.ops.wm.save_as_mainfile(filepath=f'{out}/{name}.blend')
    print('TRIANGLES', sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for p in o.data.polygons), flush=True)
    for view in views or ['menu', 'back', 'side', 'face']:
        photo(f'{out}/{name}-{view}.png', *VIEWS[view])
