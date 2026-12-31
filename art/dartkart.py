"""Dartkart in a hovering tug. blender -b -P art/dartkart.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from hero import *


def materials():
    global bone, bronze, iron, steel, black, yellow, felt, red, white, grey, wine, blue, green, core, fire, amber
    bone = finish('ivory', 0xEADFC4, 0.36, coat=0.32)
    bronze = finish('bronze', 0xC57736, 0.27, metal=0.42, coat=0.45)
    iron = finish('iron', 0x43465A, 0.34, metal=0.45)
    steel = finish('silver', 0xAAB8CF, 0.24, metal=0.58)
    black = finish('ink', 0x171628, 0.42)
    yellow = finish('eyes', 0xFFCF16, 0.23, coat=0.6, glow=0.38)
    felt = finish('felt', 0x363444, 0.86, fuzz=0.32, bump=('noise', 0.018, 0.005))
    red = finish('lining', 0xE32439, 0.7, fuzz=0.2)
    white = finish('porcelain', 0xEFF5FF, 0.25, coat=0.8)
    grey = finish('panels', 0xAFBFD6, 0.3, coat=0.6)
    wine = finish('wine', 0xAB143C, 0.25, coat=0.8)
    blue = finish('blue light', 0x2E9BFF, 0.48, glow=1.3)
    green = finish('green light', 0x35E86F, 0.48, glow=1.3)
    core = finish('core', 0xEEFFFF, 0.15, glow=1.2)
    fire = finish('violet', 0xFF5006, 0.2, glow=2)
    amber = finish('amber', 0xFFAE34, 0.2, glow=2.2)


def cylinder(a, b, r, material, bevel=0.018):
    a, b = Vector(a), Vector(b)
    d = (b - a).length
    f = min(bevel, d * 0.48)
    o = turn([(0, 0), (0, r - f), (0.3 * f, r - 0.3 * f), (f, r), (d - f, r), (d - 0.3 * f, r - 0.3 * f), (d, r - f), (d, 0)], material, axis='z', around=40)
    o.data.transform(Matrix.Translation(a) @ (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4())
    return o


def sword(at, way, length, color):
    way = Vector(way).normalized()
    point = lambda t: Vector(at) + way * t
    cylinder(point(-0.34), point(0.32), 0.09, black)
    for a, b, r, m in [(-0.36, -0.26, 0.114, steel), (-0.37, -0.33, 0.116, color),
                       (0.15, 0.24, 0.106, steel), (0.24, 0.29, 0.11, iron),
                       (0.29, 0.39, 0.135, steel), (0.36, 0.405, 0.111, color)]:
        cylinder(point(a), point(b), r, m)
    for t in (-0.2, -0.12, -0.04, 0.04):
        cylinder(point(t), point(t + 0.04), 0.097, iron)
    profile = [(0.38, 0), (0.38, 0.088), (0.394, 0.088), (length - 0.015, 0.088)]
    for i in range(13):
        a = i * math.pi / 24
        profile.append((length + 0.088 * math.sin(a), 0.088 * math.cos(a)))
    blade = turn(profile, color, axis='z', around=48)
    blade.data.transform(Matrix.Translation(at) @ way.to_track_quat('Z', 'Y').to_matrix().to_4x4())


def engine(x, y, depth):
    at = lambda z: (x, y, z - depth)
    turn([(-0.93, 0), (-0.93, 0.25), (-1.21, 0.297), (-2.04, 0.297), (-2.1, 0.285),
          (-2.1, 0.25), (-1.94, 0.23), (-1.94, 0)], grey, at(0), 'z')
    cylinder(at(-1.39), at(-1.55), 0.31, iron)
    if y > 1.4 or abs(x) > 0.5:
        cylinder(at(-1.77), at(-1.91), 0.306, wine)
    else:
        hoop(at(-1.84), (0, 0, 1), 0.29, 0.021, steel)
    hoop(at(-2.08), (0, 0, 1), 0.272, 0.032, white)
    cylinder(at(-1.91), at(-2.03), 0.254, black)
    for i in range(9):
        fan = block((0, 0.17, 0), (0.068, 0.163, 0.05), iron, r=0.018, rot=(0, 0.36, 0.38))
        fan.data.transform(Matrix.Translation(at(-2.038)) @ Matrix.Rotation(i * math.tau / 9, 4, 'Z'))
    hoop(at(-2.06), (0, 0, 1), 0.151, 0.019, steel)
    ball(at(-2.055), (0.147, 0.147, 0.078), fire)
    ball(at(-2.106), (0.098, 0.098, 0.042), amber)


def cockpit():
    # Both sides of the coaming follow the same rounded rectangle.
    for y, height, width, depth, m in [(1.115, 0.27, 2.0, 2.04, iron), (1.24, 0.14, 2.045, 2.085, white)]:
        rim = block((0, y, -0.12), (width, height, depth), m, r=0.06)
        carve(rim, [block((0, y, -0.12), (1.55, 0.62, 1.63), r=0.155)])
        modify(rim, 'BEVEL', width=0.024, segments=3)
        modify(rim, 'WEIGHTED_NORMAL')
    fuse([block((0, 1.36, -0.78), (1.1, 0.96, 0.22), r=0.1),
          block((0, 0.96, -0.4), (1.16, 0.22, 0.9), r=0.1)], iron, 0.025, 3, 'seat')


def hull():
    # A broad keel carries the cabin. The bow steps in behind the drum.
    block((0, 0.495, -0.03), (2.54, 0.7052, 3.38), grey, r=0.19,
          shape=lambda x, y, z: (x * (0.77 if z > 0 else 1) * (0.82 if y < 0 else 1), y, z))
    block((0, 0.64, -0.07), (2.33, 0.42, 3.66), iron, r=0.1,
          shape=lambda x, y, z: (x * (0.815 if z > 0 else 1), y, z))
    block((0, 0.78, 1.33), (1.99, 0.64, 1.12), white, r=0.109)
    block((0, 1.103, 1.22), (1.62, 0.114, 0.92), steel, r=0.043)
    block((0, 1.173, 1.17), (1.48, 0.115, 0.81), white, r=0.043)
    block((0, 1.24, 1.125), (0.77, 0.115, 0.58), grey, r=0.05)
    for i in (-1, 0, 1):
        block((0, 1.296, 1.145 + i * 0.132), (0.53, 0.039, 0.067), iron, r=0.018)
    for s in (-1, 1):
        block((s * 0.584, 1.228, 1.2), (0.146, 0.042, 0.724), wine, r=0.019)
        block((s * 0.99, 0.687, 1.31), (0.19, 0.27, 0.75), wine, r=0.043)
        # A hatch on each flank sits between two armored boxes.
        block((s * 1.13, 0.68, -0.19), (0.52, 0.75, 2.75), grey, r=0.113)
        block((s * 1.13, 0.815, -0.12), (0.43, 0.54, 1.17), white, r=0.07)
        cylinder((s * 1.31, 0.717, 0.117), (s * 1.455, 0.717, 0.117), 0.319, iron)
        cylinder((s * 1.42, 0.717, 0.117), (s * 1.495, 0.717, 0.117), 0.265, white)
        hoop((s * 1.485, 0.717, 0.117), (1, 0, 0), 0.275, 0.036, wine)
        cylinder((s * 1.48, 0.717, 0.117), (s * 1.53, 0.717, 0.117), 0.18, grey)
        block((s * 1.53, 0.717, 0.117), (0.05, 0.074, 0.262), iron, r=0.024)
        for z, w, length, top in [(-1.025, 1.588, 1.35, 1.19), (0.835, 1.558, 0.734, 1.047)]:
            block((s * (w - 0.36), (top + 0.29) / 2, z), (0.72, top - 0.29, length), white, r=0.104)
            block((s * (w - 0.349), 0.65, z), (0.722, 0.19, length + 0.022), wine, r=0.042)
            block((s * (w - 0.33), top, z), (0.53, 0.09, length - 0.15), grey, r=0.042)
        block((s * 1.583, 0.943, -1.045), (0.054, 0.303, 0.94), grey, r=0.038)
        for i in range(4):
            block((s * 1.61, 0.943, -1.35 + i * 0.202), (0.048, 0.204, 0.093), iron, r=0.02, rot=(0.3, 0, 0))


def stabilizer(s):
    # The blades sweep back and out from the engine mounts.
    def plate(edge, half, material):
        o = slab(edge, -half, half, material, r=0.038, steps=5)
        for v in o.data.vertices:
            v.co.x += s * (0.767 + 0.562 * (v.co.y - 1.18))
        o.data.update()
    plate([(-0.56, 1.03), (-0.74, 1.43), (-1.596, 2.231), (-1.916, 2.145),
           (-1.68, 1.44), (-1.61, 1.02)], 0.112, white)
    plate([(-1.253, 1.89), (-1.706, 2.335), (-1.961, 2.4), (-2.05, 2.315),
           (-1.936, 2.015), (-1.568, 2.074)], 0.131, wine)


def stern():
    block((0, 0.914, -1.178), (2.117, 1.248, 0.61), iron, r=0.149)
    block((0, 1.01, -1.49), (1.986, 0.855, 0.37), black, r=0.126)
    block((0, 0.935, -1.322), (1.389, 1.54, 0.381), iron, r=0.126)
    for s in (-1, 1):
        stabilizer(s)
        block((s * 1.223, 0.752, -1.69), (0.596, 0.596, 0.212), grey, r=0.077)
        for y in (0.626, 0.87):
            tube([(s * 1.31, y, -1.732), (s * 1.272, y, -1.902), (s * 1.136, y, -1.955),
                  (s * 0.795, y + 0.098, -1.88)], 0.069, steel, around=20)
            cylinder((s * 1.31, y, -1.746), (s * 1.31, y, -1.844), 0.096, iron)
    for j in (-1, 0, 1):
        for i in ([-1, 0, 1] if j == 0 else [-0.5, 0.5]):
            # Recess the outside pair to leave room for the flag holder.
            engine(i * 0.62, 1.01 + j * 0.535, 0.04 if abs(i) == 1 else 0.347)


def kart():
    hull()
    cockpit()
    stern()
    cylinder((-1.55, 0.68, 1.925), (1.55, 0.68, 1.925), 0.37, white, 0.12)
    for x in (-0.64, -0.55, 0.55, 0.64):
        hoop((x, 0.68, 1.925), (1, 0, 0), 0.366, 0.026, grey)
    # The three slots echo the grille of the mask.
    block((0, 0.68, 2.257), (0.925, 0.395, 0.157), grey, r=0.076)
    block((0, 0.68, 2.315), (0.756, 0.316, 0.092), white, r=0.044)
    for i in (-1, 0, 1):
        block((i * 0.194, 0.68, 2.354), (0.101, 0.228, 0.059), iron, r=0.028)
    for s, color in [(-1, blue), (1, green)]:
        cylinder((s * 0.76, 0.68, 1.925), (s * 1.04, 0.68, 1.925), 0.38, wine)
        cylinder((s * 1.51, 0.68, 1.925), (s * 1.59, 0.68, 1.925), 0.283, grey)
        cylinder((s * 1.18, 0.7, 2.105), (s * 1.18, 0.7, 2.335), 0.218, iron)
        hoop((s * 1.18, 0.7, 2.323), (0, 0, 1), 0.185, 0.035, steel)
        ball((s * 1.18, 0.7, 2.31), (0.17, 0.17, 0.085), core)
        for z in (-1.25, -0.87):
            block((s * 1.3, 1.235, z), (0.32, 0.34, 0.2), grey, r=0.06)
            cylinder((s * 1.32, 1.43, z - 0.078), (s * 1.32, 1.43, z + 0.078), 0.167, wine)
        sword((s * 1.32, 1.43, -1.04), (s * 0.045, -0.055, 1), 3.03, color)
    flag_socket(steel)


# ---------- The pilot ----------
def upright(rows, material):
    o = loft([((x, -z, y), w, d, 2.6) for y, x, z, w, d in rows], material, around=64)
    o.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
    return o


def cheek_fin(s):
    # A flat cheek guard flares at the temple and leans back over the ear.
    def plate(outline, depth, material):
        o = slab(outline, -depth, depth, material, r=0.028, steps=4)
        o.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'Y'))
        for v in o.data.vertices:
            v.co.z += 0.139 - 0.241 * (v.co.y - 2.1)
        o.data.update()
    plate([(-s * x, y) for x, y in [(0.236, 2.11), (0.326, 2.1), (0.838, 2.74),
           (0.868, 3.125), (0.705, 3.39), (0.689, 3.584), (0.607, 3.575),
           (0.605, 3.168), (0.706, 3.067), (0.698, 2.776), (0.382, 2.482)]], 0.093, bone)
    plate([(-s * x, y) for x, y in [(0.601, 3.494), (0.703, 3.494), (0.691, 3.601), (0.665, 3.635), (0.628, 3.635), (0.609, 3.608)]], 0.099, bronze)


def head():
    face = upright([(1.98, 0, 0.31, 0.15, 0.12), (2.04, 0, 0.29, 0.224, 0.2),
                    (2.32, 0, 0.13, 0.27, 0.36), (2.48, 0, -0.08, 0.5, 0.56),
                    (2.61, 0, -0.18, 0.59, 0.65), (2.85, 0, -0.21, 0.58, 0.67),
                    (3.14, 0, -0.25, 0.52, 0.6), (3.34, 0, -0.27, 0.37, 0.44),
                    (3.45, 0, -0.27, 0.18, 0.22), (3.48, 0, -0.27, 0.02, 0.02)], bone)

    def socket(s):
        return block((s * 0.31, 2.671, 0.47), (0.461, 0.302, 0.54), r=0.115, rot=(0, s * 0.4, s * 0.36), steps=8,
                     shape=lambda x, y, z: (x, y * (1 + 0.19 * x * s), z))

    carve(face, [socket(s) for s in (-1, 1)])
    face = fuse([face], bone, 0.009, 6, 'mask')
    face['fine'] = 2
    on = Skin(face)
    ball((0, 2.91, on.front(0, 2.91).z), 0.03, black)
    for x in (-0.115, 0, 0.115):
        block((x, 2.195, on.front(x, 2.195).z - 0.019), (0.075, 0.252, 0.076), black, r=0.037, rot=(0, x * 2, -x * 0.6))
    for s in (-1, 1):
        ball((s * 0.29, 2.666, 0.218), (0.244, 0.19, 0.117), black, rot=(0, s * 0.36, s * 0.31))
        at = Vector((s * 0.295, 2.67, 0.35))
        ball(at, (0.126, 0.138, 0.07), yellow, rot=(0, s * 0.21, 0))
        ball(at + Vector((-s * 0.012, 0, 0.061)), (0.042, 0.107, 0.018), black)
        ball(at + Vector((0.02, 0.045, 0.078)), 0.029, core)
        tube([on.front(s * x, y) for x, y in [(0, 2.91), (0.14, 3.02), (0.29, 3.17), (0.375, 3.26)]], 0.03, black, lambda t: 1 - 0.86 * t * t)
        # A matching chevron wraps the back of the helmet.
        tube([on.hit((s * x, y, -3), (0, 0, 1)) for x, y in [(0, 2.79), (0.18, 2.88), (0.39, 3.01), (0.49, 3.13)]], 0.032, iron, lambda t: 1 - 0.7 * t * t)
        cylinder((s * 0.43, 2.72, -0.22), (s * 0.709, 2.72, -0.22), 0.279, iron)
        cylinder((s * 0.68, 2.72, -0.22), (s * 0.768, 2.72, -0.22), 0.211, bronze)
        cylinder((s * 0.73, 2.72, -0.22), (s * 0.79, 2.72, -0.22), 0.128, black)
        cheek_fin(s)
        tube([(s * 0.22, 2.13, 0.15), (s * 0.34, 2.28, 0.06), (s * 0.5, 2.58, -0.17)], 0.071, iron)
    ball((0, 2.52, -0.34), (0.54, 0.41, 0.56), iron, detail=48)


def cape():
    # Folds spread over the backrest and stop above the engines.
    def edge(u, t):
        fold = math.cos(11 * u)
        return (u * (0.52 + 0.24 * t), 2.28 - 0.47 * t - 0.21 * u * u * (1 - t) + 0.04 * fold * t,
                -1.02 - 0.27 * t + 0.58 * u * u + 0.105 * t * fold)
    for dz, m in [(0, felt), (0.052, red)]:
        bm = bmesh.new()
        rows = [[bm.verts.new(Vector(edge(i / 32, j / 16)) + Vector((0, 0, dz))) for i in range(-32, 33)] for j in range(17)]
        for a, b in zip(rows, rows[1:]):
            for i in range(64):
                bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
        modify(from_bmesh(bm, m, 'cape'), 'SOLIDIFY', thickness=0.068, offset=0)
    tube([edge(i / 16, 0) for i in range(-16, 17)], 0.052, red)
    tube([edge(i / 32, 1) for i in range(-32, 33)], 0.04, red)
    for s in (-1, 1):
        tube([edge(s, 1), edge(s, 0.5), edge(s, 0)], 0.044, red)
        path = [edge(s, 0), (s * 0.51, 1.97, -0.24), (s * 0.39, 1.86, 0.01), (s * 0.19, 1.79, 0.135), (0, 1.77, 0.15)]
        tube(path, 0.067, red)
        tube([(x, y - 0.089, z) for x, y, z in path], 0.112, felt)
    cylinder((0, 1.71, 0.205), (0, 1.71, 0.29), 0.105, bronze)


def limb(a, b, c, part):
    a, b, c = map(Vector, (a, b, c))
    pieces = [ball(a, 0.185, bone), cylinder(a, b, 0.094, iron), ball(b, 0.137, iron),
              cylinder(a.lerp(b, 0.12), a.lerp(b, 0.55), 0.144, bone, 0.043),
              cylinder(b, c, 0.091, black), cylinder(b.lerp(c, 0.23), b.lerp(c, 0.84), 0.134, bone, 0.036),
              cylinder(b.lerp(c, 0.76), b.lerp(c, 0.875), 0.137, bronze)]
    for o in pieces:
        belongs(o, part)


def body():
    ball((0, 1.36, -0.32), (0.49, 0.54, 0.42), iron)
    cylinder((0, 1.66, -0.31), (0, 2.35, -0.31), 0.25, black)
    for y in (1.84, 1.97, 2.1):
        hoop((0, y, -0.31), (0, 1, 0), 0.247, 0.034, steel)
    cape()
    steering_wheel(black, steel, wine)
    for s, m in [(-1, blue), (1, green)]:
        block((s * 0.205, 1.52, 0.034), (0.368, 0.409, 0.16), bone, r=0.075, rot=(0, s * 0.29, s * 0.28))
        limb((s * 0.47, 1.68, -0.28), (s * 0.695, 1.43, 0.043), (s * 0.47, 1.45, 0.42), side(s))
        hand(s, iron, (-0.75, 0, 0.75), 0.062, 0.15)
        p = Vector((s * 1.46, 2.475, -0.74))
        cylinder((s * 0.29, 1.63, -0.47), (s * 0.44, 1.82, -0.73), 0.12, iron)
        limb((s * 0.44, 1.82, -0.73), (s * 0.97, 2.217, -0.89), p, 'body')
        way = Vector((s * 0.55, 0.83, -0.51)).normalized()
        sword(p, way, 1.46, m)
        ball(p, (0.155, 0.163, 0.15), iron)
        for i in (-1, 0, 1):
            ball(p + way * (i * 0.089) + Vector((0, 0, 0.091)), (0.132, 0.055, 0.079), bone, rot=(0, 0, -s * 0.58))
        ball(p + Vector((-s * 0.105, 0.052, 0.074)), 0.078, iron)


def raised_arm():
    # Bend the arm forward so the enlarged wave clears the blade and the mask.
    at = lambda x, y, z: (AWAY + x - 0.12 * y, 0.79 * y, z - 0.52 * y)
    limb(at(0, 0, 0), at(-0.055, -0.38, 0.105), at(-0.08, -0.74, 0.21), 'raised')
    ball(at(-0.08, -0.84, 0.215), (0.175, 0.17, 0.122), iron)
    for i in (-1, 0, 1):
        ball(at(-0.08 + i * 0.122, -1.027, 0.223), (0.066, 0.178 - abs(i) * 0.038, 0.073), iron, rot=(0, 0, i * 0.16))
    ball(at(-0.25, -0.9, 0.234), (0.075, 0.15, 0.084), iron, rot=(0, 0, -0.55))


if __name__ == '__main__':
    # Leave room for the sword tips and the low engines in the portraits.
    for name, lens in dict(menu=46, back=41, front=49, behind=43, face=51).items():
        VIEWS[name] = (*VIEWS[name][:2], lens)
    run('dartkart', materials, [(kart, 'kart'), (head, 'head'), (body, 'body'), (raised_arm, 'raised')])
