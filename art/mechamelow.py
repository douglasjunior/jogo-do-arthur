"""Mechamelow, the mechanic of Mushroom Town.
blender -b -P art/mechamelow.py -- folder
blender -b -P art/lighten.py -- folder mechamelow 86000 0.013
node art/pack.mjs folder mechamelow
"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from hero import *
from arthur import angles, shell, ribbon, upper_lid
from math import cos, sin, pi, exp, sqrt

SKIN, ROSE, RED, CREAM = 0xFFB17A, 0xF36550, 0xDE1928, 0xFFE2A5


def materials():
    global skin, peach, hair, brow, iris, pupil, white, glint, tongue, wool, rib, cap, denim, seam, leather, boot, wood
    global red, cream, gold, teal, dark, seat, rubber, tread, grille, lamp, copper, ember, core
    skin = finish('skin', SKIN, 0.49, subsurface=0.2, painted=True)
    peach = finish('hands', SKIN, 0.49, subsurface=0.2)
    hair = finish('chestnut', 0x79381C, 0.48, painted=True)
    brow = finish('brow', 0x562610, 0.5)
    iris = finish('iris', 0x82421D, 0.24, coat=0.65, painted=True)
    pupil = finish('pupil', 0x221117, 0.2, coat=0.6)
    white = finish('ivory', 0xFFFAF1, 0.24, coat=0.4)
    glint = finish('glint', 0xFFFFFF, 0.12, glow=0.4)
    tongue = finish('tongue', 0xFF626B, 0.4)
    wool = finish('stripes', RED, 0.79, fuzz=0.2, painted=True)
    rib = finish('rolled wool', CREAM, 0.8, fuzz=0.24)
    cap = finish('cap', 0xDF1524, 0.72, fuzz=0.16, bump=('noise', 0.017, 0.002))
    denim = finish('dungarees', 0x009F9D, 0.67, fuzz=0.14)
    seam = finish('seam', 0x27C6B9, 0.65)
    leather = finish('leather', 0x673523, 0.54)
    boot = finish('boot', 0x934826, 0.48)
    wood = finish('toggle', 0xE29130, 0.38)
    red = finish('lacquer', 0xF31729, 0.23, coat=0.78)
    cream = finish('cream', CREAM, 0.3, coat=0.45)
    gold = finish('gold', 0xFFB421, 0.25, metal=0.36, coat=0.48)
    teal = finish('hubs', 0x0AC4BA, 0.3, coat=0.5)
    dark = finish('frame', 0x30242C, 0.4, metal=0.16)
    seat = finish('upholstery', 0x493136, 0.58)
    rubber = finish('tires', 0x28232B, 0.72)
    tread = finish('tread', 0x403842, 0.65)
    grille = finish('grille', 0x554540, 0.54, bump=('mesh', 0.055, 0.012))
    lamp = finish('violet', 0xFFEB91, 0.15, coat=1, glow=0.8)
    copper = finish('copper', 0xAD3B0D, 0.31, metal=0.35)
    ember = finish('ember', 0xFF4B06, 0.35, glow=1.1)
    core = finish('core', 0xFFAA22, 0.33, glow=1.35)


def color_rows(o, colors):
    attr = o.data.color_attributes.new('paint', 'FLOAT_COLOR', 'POINT')
    attr.data.foreach_set('color', [v for rgb in colors for v in (*rgb, 1)])


def heart(on, center, facing, width, material, depth=0.018):
    """Concentric rings follow the surface all the way from the cleft to the tip.
    The turned-under edge keeps its footing when the two meshes are simplified separately."""
    out = Vector(facing).normalized()
    right = Vector((0, 1, 0)).cross(out).normalized()
    up = out.cross(right)
    half = smooth_line([(0, 0.22), (0.11, 0.35), (0.27, 0.395), (0.42, 0.33),
                        (0.49, 0.18), (0.46, 0.015), (0.3, -0.173), (0.055, -0.39), (0, -0.43)], 5)
    outline = [*half, *[(-x, y) for x, y in half[-2:0:-1]]]
    rows = []
    for r, d in [(0.02, 1.32), (0.33, 1.3), (0.64, 1.2), (0.89, 1.08), (0.96, 1), (1, 0.65), (1, -1), (0.5, -1.5)]:
        row = []
        for x, y in outline:
            p = Vector(center) + (right * x + up * y) * width * r
            hit = on.hit(p + out * 2, -out)
            if hit is None:
                raise ValueError(f'Heart outside surface at {p}')
            row.append(hit + out * d * depth)
        rows.append(row)
    patch = shell(rows, material, 'heart')
    patch['fine'] = 4.2 if width > 0.2 else 8


# ---------- Smile and cheeks ----------
def head():
    rows = []
    # Height, half width, front and back. The chin turns forward under the smile.
    profile = [(-0.545, 0.01, 0.28, 0.25), (-0.516, 0.174, 0.425, 0.03),
               (-0.435, 0.353, 0.52, -0.22), (-0.29, 0.49, 0.578, -0.413),
               (-0.118, 0.56, 0.591, -0.52), (0.04, 0.558, 0.585, -0.56),
               (0.23, 0.55, 0.586, -0.54), (0.426, 0.509, 0.55, -0.492),
               (0.607, 0.4, 0.405, -0.385), (0.75, 0.013, 0.014, -0.01)]
    for y, w, front, back in smooth_line(profile, 12):
        row = []
        for a in angles(168):
            x, c = w * sin(a), cos(a)
            z = (front + back + (front - back) * math.copysign(abs(c) ** 0.77, c)) / 2
            if c > 0:
                bump = lambda u, v, dx, dy: exp(-(((abs(x) - u) / dx) ** 2 + ((y - v) / dy) ** 2))
                z += smoothstep(0, 0.6, c) * (0.068 * bump(0.342, -0.094, 0.16, 0.143)
                        - 0.038 * bump(0.225, 0.16, 0.137, 0.113) + 0.043 * bump(0, 0.085, 0.1, 0.13)
                        + 0.023 * bump(0, -0.43, 0.143, 0.065) - 0.02 * bump(0.25, -0.193, 0.049, 0.058))
            row.append(h(x, y, z))
        rows.append(row)
    face = shell(rows, skin, 'face')
    on = Skin(face)
    lip = lambda t: on.front(0.256 * t, HEAD.y - 0.202 + 0.042 * t * t + 0.006 * t)
    rim = []
    for a in angles(84):
        p = lip(cos(a))
        if sin(a) < 0:
            p.y -= 0.193 * (-sin(a)) ** 1.34
        rim.append(p)
    cutter = shell([[p + Vector((0, 0, d)) for p in rim] for d in (-0.18, 0.12)], None, 'opening')
    carve(face, [modify(cutter, 'TRIANGULATE')])
    face = fuse([face], skin, 0.009, 7, 'face')
    tone, rose, cavity = map(linear, (SKIN, ROSE, 0x671828))

    def tint(p, n):
        x, y, z = p - HEAD
        if z < 0.2:
            return tone
        c = mix(tone, rose, 0.83 * exp(-(((abs(x) - 0.406) / 0.122) ** 2 + ((y + 0.012) / 0.092) ** 2)))
        if abs(x) < 0.29 and -0.45 < y < -0.13:
            c = mix(c, cavity, smoothstep(0.005, 0.033, on.front(x, p.y).z - p.z))
        return c
    paint(face, tint)
    face['fine'], face['texture_scale'] = 4.4, 1.45
    arc = [lip(i / 11) - Vector((0, 0.024, 0.063)) for i in range(-10, 11)]
    tube(arc, 0.044, white, lambda t: 0.63 + 0.37 * sin(t * pi), around=24, steps=3)['fine'] = 2
    ball(h(0, -0.366, 0.466), (0.166, 0.066, 0.069), tongue)
    for s in (-1, 1):
        eye(s, on)
        ear(s, tone, rose)
    nose = ball(h(0, 0.026, 0.713), (0.199, 0.142, 0.169), skin, detail=64)
    paint(nose, lambda p, n: mix(tone, rose, 0.42 * smoothstep(0.54, 0.88, p.z - HEAD.z)))
    nose['fine'] = 2.2


def ear(s, tone, rose):
    rows, colors = [], []
    for r, d in smooth_line([(0.01, -0.086), (0.09, -0.05), (0.125, 0.018), (0.115, 0.076),
                             (0.084, 0.097), (0.06, 0.071), (0.042, 0.032), (0.006, 0.027)], 6):
        row = []
        for a in angles(44):
            y = 1.32 * r * sin(a)
            u = r * cos(a) + 0.15 * y
            row.append(h(s * (0.564 + 0.84 * u + 0.54 * d), y - 0.116, 0.013 - 0.54 * u + 0.84 * d))
            colors.append(mix(tone, rose, 0.08 + 0.53 * smoothstep(0.095, 0.035, r)))
        rows.append(row)
    color_rows(shell(rows, skin, 'ear'), colors)


def eye(s, on):
    origin = on.front(s * 0.223, 2.666)
    yaw = s * 0.325
    point = lambda x, y, z: origin + Matrix.Rotation(yaw, 3, 'Y') @ Vector((x, y, z))
    globe = ball(point(0, 0, -0.026), (0.155, 0.161, 0.094), white, rot=(0, yaw, 0), detail=52)
    globe['fine'] = globe['texture_scale'] = 2.3
    upper_lid(origin, on, Skin(globe), brow)

    def cornea(x, y):
        return 0.094 * sqrt(max(0, 1 - (x / 0.155) ** 2 - (y / 0.161) ** 2)) - 0.026

    for mat, w, height, lift in [(iris, 0.09, 0.113, 0.008), (pupil, 0.059, 0.082, 0.015)]:
        rows, colors = [], []
        for r, d in [(0.02, 0), (0.42, 0), (0.72, 0), (0.89, 0), (0.98, -0.001), (1, -0.004), (0.95, -0.028)]:
            row = []
            for a in angles(48):
                x, y = -s * 0.022 + w * r * cos(a), height * r * sin(a)
                row.append(point(x, y, cornea(x, y) + lift + d))
                colors.append(mix(linear(0x391814), linear(0xB15A21), (0.55 - 4 * y) * smoothstep(1, 0.78, r)))
            rows.append(row)
        lens = shell(rows, mat, mat.name)
        if mat == iris:
            color_rows(lens, colors)
        lens['fine'], lens['texture_scale'] = 2.8, 1.9
    for dx, y, r in [(-0.035, 0.047, 0.023), (0.027, -0.04, 0.01)]:
        x = dx - s * 0.022
        ball(point(x, y, cornea(x, y) + 0.016), (r, r * 1.13, 0.012), glint, detail=24)['fine'] = 2
    # Peak above the inner half of the iris so the arch opens towards the temples.
    line = [(0.104, 0.357), (0.153, 0.395), (0.219, 0.409), (0.307, 0.388), (0.388, 0.318)]
    tube([on.front(s * x, HEAD.y + y - s * 0.012, 0.012) for x, y in line],
         0.04, brow, lambda t: (0.18 + 0.88 * sin(pi * t) ** 0.57) * (1.19 - 0.4 * t), around=28)['fine'] = 2


def lock(points, out, thick=0.74, fine=1):
    """Broad locks with grooves running along the curl."""
    rows, colors = [], []
    path = smooth_line(points, 9)
    chestnut, copper = linear(0x522311), linear(0xA95628)
    for i, p in enumerate(path):
        along = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).xyz.normalized()
        across = along.cross(Vector(out)).normalized()
        normal = across.cross(along)
        row = []
        for a in angles(52):
            t = i / len(path)
            grain = cos(10 * a + 2.3 * t + sin(4 * a + 5 * t))
            size = max(0.003, p.w) * (1 + 0.023 * grain)
            row.append(HEAD + p.xyz + (across * sin(a) + normal * (thick * cos(a))) * size)
            colors.append(mix(chestnut, copper, 0.26 + 0.25 * cos(a) + 0.105 * grain + 0.065 * sin(21 * a + 5 * t)))
        rows.append(row)
    o = shell(rows, hair, 'lock')
    color_rows(o, colors)
    o['fine'] = fine


def moustache():
    # The two halves lift clear of the cheeks, curling back towards the nose.
    for s in (-1, 1):
        path = [(0, -0.076, 0.637, 0.101), (0.125, -0.074, 0.68, 0.113),
                (0.242, -0.089, 0.656, 0.109), (0.37, -0.131, 0.614, 0.089),
                (0.494, -0.121, 0.566, 0.072), (0.564, -0.052, 0.533, 0.052),
                (0.552, 0.032, 0.53, 0.03), (0.501, 0.065, 0.54, 0.005)]
        lock([(s * x, y, z, r) for x, y, z, r in path], (0, 0, 1), 0.92, 3.5)


def tousle():
    # Two overlapping rows sweep in different directions around the nape.
    ball(h(0, 0.084, -0.165), (0.566, 0.572, 0.504), brow, detail=52)
    for row, count in enumerate((10, 9)):
        for i in range(count):
            a = (i / (count - 1) - 0.5) * 2.67
            sway = 0.214 * sin(i * 16.7 + row) + 0.108
            shift = row * 0.205 + 0.069 * abs(a) ** 2 + 0.031 * cos(i * 8)
            path = []
            for r, dy, twist, width in [(0.5, 0.165, 0, 0.082), (0.612, 0.014, -0.35, 0.142),
                                         (0.607, -0.216, 0, 0.143), (0.536, -0.369, 0.81, 0.09),
                                         (0.504, -0.457 - 0.044 * cos(i * 4), 1.77, 0.009)]:
                b = a + twist * sway
                radius = r + row * 0.057 - 0.144 * smoothstep(-0.181, 0.01, dy) * row
                path.append((radius * sin(b), dy + shift, -0.076 - radius * cos(b), width))
            lock(path, (sin(a), 0, -cos(a)))
    for s in (-1, 1):
        for y, offset in [(0.15, 0.123), (0.015, 0), (-0.138, -0.11)]:
            lock([(s * x, y + dy, z + offset, w) for x, dy, z, w in [
                (0.502, 0.16, -0.081, 0.096), (0.608, 0.022, -0.103, 0.128),
                (0.682, -0.072, -0.171, 0.084), (0.749, -0.078, -0.242, 0.043),
                (0.775, -0.047, -0.306, 0.007)]], (s, 0, -0.4))
        for path in [
            [(0.44, 0.38, 0.216, 0.115), (0.526, 0.184, 0.224, 0.114), (0.54, 0.006, 0.217, 0.083), (0.513, -0.12, 0.24, 0.012)],
            [(0.4, 0.39, 0.24, 0.14), (0.534, 0.217, 0.189, 0.134), (0.637, 0.109, 0.1, 0.08), (0.758, 0.117, 0.032, 0.009)],
            [(0.338, 0.529, 0.36, 0.111), (0.488, 0.378, 0.325, 0.125), (0.62, 0.269, 0.25, 0.081), (0.717, 0.259, 0.192, 0.008)],
        ]:
            lock([(s * x, y, z, r) for x, y, z, r in path], (s * 0.51, 0, 1))
    lock([(0.226, 0.57, 0.398, 0.094), (0.074, 0.514, 0.518, 0.113),
          (-0.038, 0.44, 0.594, 0.078), (-0.052, 0.365, 0.598, 0.012)], (0, 0, 1))


def newsboy():
    # Eight puffed panels share vertices along each recessed seam.
    rows, colors = [], []
    profile = [(0.018, 0.343), (0.52, 0.284), (0.681, 0.278), (0.776, 0.389),
               (0.79, 0.538), (0.705, 0.697), (0.54, 0.858), (0.305, 0.965), (0.018, 1.003)]
    for r, y in smooth_line(profile, 12):
        row = []
        for a in angles(288):
            fold = (0.5 - 0.5 * cos(8 * a)) ** 0.43
            puff = (fold - 0.55) * 0.064 * smoothstep(0, 0.42, r)
            x, z = (r + puff) * sin(a), (r + puff) * cos(a) * 0.995
            row.append(h(x, y + z * 0.251 - x * 0.046 + puff * 0.69, z - 0.07))
            colors.append(mix(linear(0x961120), linear(0xE51C2D), 0.34 + 0.66 * fold ** 0.42))
        rows.append(row)
    crown = shell(rows, finish('panels', RED, 0.76, fuzz=0.16, painted=True), 'newsboy')
    color_rows(crown, colors)
    crown['fine'] = 2.8
    ball(h(0, 1.044, 0.011), (0.128, 0.076, 0.116), cap)
    surface = Skin(crown)
    for s in (-1, 1):
        for a in (s * 7 * pi / 8, s * 3 * pi / 8):
            heart(surface, h(0.736 * sin(a), 0.603 + 0.188 * cos(a) - 0.038 * sin(a), 0.736 * cos(a) - 0.07),
                  (sin(a), 0.36, cos(a)), 0.305, rib)
    # The short peak curves down towards the temples.
    peak = ball((0, 0, 0), (0.602, 0.083, 0.332), cap, detail=80)
    for v in peak.data.vertices:
        x, y, z = v.co
        v.co = h(x, 0.598 + y - 0.46 * x * x - 0.05 * z, 0.51 + z - 0.318 * x * x)
    peak['fine'] = 1.8
    badge(surface)


def badge(surface):
    # The enamel and the gold backing have the same mushroom silhouette.
    out = Vector((0.638, 0.145, 0.756)).normalized()
    at = surface.hit(HEAD + out * 2 + Vector((0, 0.578, 0)), -out)
    place = Matrix.Translation(at) @ Matrix.Rotation(0.706, 4, 'Y') @ Matrix.Rotation(-0.145, 4, 'X') @ Matrix.Rotation(-0.28, 4, 'Z')
    for k, z, m, stem in [(1.14, 0.007, gold, gold), (1, 0.035, red, cream)]:
        hat = ball((0, 0, 0), (0.137 * k, 0.108 * k, 0.054), m, detail=40)
        for v in hat.data.vertices:
            if v.co.y < 0:
                v.co.y *= 0.5
            v.co += Vector((0, 0.029, z))
        hat.data.update()
        foot = block((0, -0.064, z + 0.009), (0.134 * k, 0.126 * k, 0.085), stem, r=0.039)
        if m == red:
            before = set(bpy.data.objects)
            heart(Skin(hat), (0, 0.056, z), (0, 0, 1), 0.111, cream, 0.009)
            for o in set(bpy.data.objects) - before:
                o.data.transform(place)
        for o in (hat, foot):
            o['fine'] = 3.2
            o.data.transform(place)


def driving_head():
    before = set(bpy.data.objects)
    head()
    moustache()
    tousle()
    newsboy()
    pivot = Vector((0, 2.22, -0.3))
    pose = Matrix.Translation(pivot) @ Matrix.Rotation(-0.091, 4, 'X') @ Matrix.Translation(-pivot)
    for o in set(bpy.data.objects) - before:
        o.data.transform(pose)


# ---------- Work clothes ----------
def sweater():
    rows, colors = [], []
    for y, w, d in smooth_line([(1.04, 0.45, 0.34), (1.32, 0.564, 0.45), (1.54, 0.552, 0.428),
                                 (1.718, 0.518, 0.382), (1.845, 0.414, 0.31), (1.893, 0.248, 0.228)], 28):
        row = []
        for a in angles(240):
            ridge = 0.006 * cos(43 * a + 0.48 * sin(y * 38))
            row.append(((w + ridge) * sin(a), y, (d + ridge) * cos(a) - 0.296))
            stripe = cos(23 * (y - 1.641 + 0.035 * cos(a * 2)))
            colors.append(mix(linear(RED), linear(CREAM), smoothstep(0.24, 0.47, stripe)))
        rows.append(row)
    shirt = shell(rows, wool, 'sweater')
    color_rows(shirt, colors)
    return Skin(shirt)


def roll(at, direction, radius, width, ribs):
    rows = []
    rotate = Vector((0, 1, 0)).rotation_difference(Vector(direction).normalized())
    for t in angles(32):
        row = []
        for a in angles(ribs * 7):
            r = radius + width * (0.82 * sin(t) + 0.06 * cos(a * ribs))
            row.append(Vector(at) + rotate @ Vector((r * sin(a), width * cos(t), r * cos(a))))
        rows.append(row)
    # Join the last row to the first so the cuff has no end caps.
    bm = bmesh.new()
    loops = [[bm.verts.new(p) for p in row] for row in rows]
    for i, b in enumerate(loops):
        a = loops[i - 1]
        for j in range(len(b)):
            bm.faces.new((a[j - 1], a[j], b[j], b[j - 1]))
    roll = from_bmesh(bm, rib, 'roll')
    roll['fine'] = 2.15
    return roll


def overalls(on):
    # The bib runs diagonally to the single strap on his right shoulder.
    rows = []
    for t in range(21):
        f = t / 20
        row = []
        for a in angles(96):
            top = 1.347 + 0.266 * max(0, cos(a + 0.35)) ** 3 + 0.148 * max(0, -cos(a)) ** 3
            y = 1.15 + (top - 1.15) * f
            radial = Vector((sin(a), 0, cos(a)))
            p = on.hit(Vector((0, y, -0.296)) + radial * 2, -radial)
            row.append(p + radial * (0.033 + 0.016 * sin(pi * f)))
        rows.append(row)
    tube(rows[-1][::3], 0.018, seam, closed=True, steps=3)
    rows.append([p.lerp(Vector((0, 1.27, -0.296)), 0.25) for p in rows[-1]])
    shell(rows, denim, 'bib')
    front = [on.front(x, y, 0.041) for x, y in [(0.289, 1.36), (0.061, 1.555), (-0.258, 1.751), (-0.329, 1.807)]]
    rear = [on.hit((x, y, -2), (0, 0, 1), 0.036) for x, y in [(-0.32, 1.785), (-0.165, 1.664), (0.058, 1.515), (0.226, 1.354)]]
    path = front + [(-0.354, 1.887, -0.17), (-0.366, 1.905, -0.304), (-0.35, 1.875, -0.447)] + rear
    ribbon(path, 0.17, 0.066, denim, lambda p: p - Vector((0, 1.46, -0.3)))
    p = front[2] + Vector((0, 0, 0.047))
    block(p, (0.072, 0.239, 0.079), wood, 0.034, rot=(-0.25, -0.27, 0.36))
    block(p + Vector((0, 0.004, 0.04)), (0.272, 0.083, 0.083), wood, 0.038, rot=(-0.22, -0.31, 0.334))
    ball((0, 1.102, -0.247), (0.598, 0.301, 0.491), denim)
    for s in (-1, 1):
        knee = (s * 0.369, 1.164, 0.267)
        fuse([tube([(s * 0.248, 1.07, -0.21), knee, (s * 0.4, 1.017, 0.51)], 0.202, around=28),
              ball(knee, 0.218)], denim, 0.015, 6, 'leg')
        hoop((s * 0.4, 1.056, 0.461), (0, -0.52, 0.85), 0.184, 0.034, seam)
        ball((s * 0.401, 0.975, 0.551), (0.18, 0.17, 0.214), boot)


def sleeve(path):
    rows, colors = [], []
    line = smooth_line(path, 23)
    axis = Vector((1, 0, 0))
    for i, p in enumerate(line):
        way = (line[min(len(line) - 1, i + 1)] - line[max(0, i - 1)]).xyz.normalized()
        axis = (axis - way * way.dot(axis)).normalized()
        across = axis.cross(way)
        t, row = i / (len(line) - 1), []
        for a in angles(150):
            r = p.w + 0.005 * cos(a * 26 + 0.34 * sin(t * 41))
            row.append(p.xyz + (axis * sin(a) + across * cos(a)) * r)
            colors.append(mix(linear(RED), linear(CREAM), smoothstep(0.24, 0.47, cos(5 * pi * (t - 0.35)))))
        rows.append(row)
    color_rows(shell(rows, wool, 'sleeve'), colors)
    roll(line[-1].xyz, way, 0.186, 0.077, 23)


def body():
    neck = turn([(1.72, 0), (1.8, 0.274), (1.954, 0.222), (2.069, 0.23), (2.218, 0.291),
                 (2.27, 0)], peach, (0, 0, -0.3), 'y')
    modify(neck, 'SUBSURF', levels=2)
    overalls(sweater())
    roll((0, 1.88, -0.29), (0, 1, -0.1), 0.277, 0.082, 34)
    steering_wheel(dark, dark, gold)
    for s in (-1, 1):
        before = set(bpy.data.objects)
        sleeve([(s * 0.348, 1.741, -0.35, 0.123), (s * 0.482, 1.683, -0.273, 0.209),
                (s * 0.615, 1.586, -0.144, 0.214), (s * 0.684, 1.489, 0.004, 0.199), (s * 0.663, 1.46, 0.139, 0.192)])
        tube([(s * 0.67, 1.46, 0.1), (s * 0.615, 1.456, 0.281), (s * 0.46, 1.46, 0.481)],
             0.15, peach, lambda t: 1 - 0.19 * t, around=32)
        hoop((s * 0.525, 1.46, 0.398), (-s * 0.54, 0, 0.841), 0.122, 0.038, leather)
        for tip, way in hand(s, leather, (-0.88, 0, 0.88), 0.067, 0.132):
            ball(tip - way * 0.025, (0.078, 0.062, 0.066), peach, rot=(0, -s * 0.39, 0.21 * s))
        ball((s * 0.321, 1.638, 0.59), (0.07, 0.08, 0.084), peach)
        for o in set(bpy.data.objects) - before:
            belongs(o, side(s))


def raised_arm():
    # The fist hangs from the shoulder until the game swings it up beside the cap.
    at = lambda x, y, z: (AWAY + x + 0.182 * smoothstep(0.0, -0.53, y), y, z)
    sleeve([(*at(-0.04, 0.14, 0), 0.113), (*at(0, 0.006, 0), 0.19),
            (*at(0.045, -0.155, 0.022), 0.187), (*at(0.06, -0.308, 0.042), 0.177), (*at(0.051, -0.45, 0.073), 0.173)])
    tube([at(0.06, -0.39, 0.055), at(0.035, -0.602, 0.126), at(-0.017, -0.791, 0.167)],
         0.152, peach, lambda t: 1 - 0.19 * t, around=28)
    hoop(at(0, -0.73, 0.16), (0.25, 1, -0.22), 0.117, 0.047, leather)
    ball(at(-0.026, -0.877, 0.179), (0.198, 0.196, 0.144), leather)
    for i in (-1, 0, 1):
        x = -0.028 + i * 0.114
        ball(at(x, -0.992 + i * i * 0.024, 0.226), (0.077, 0.114, 0.084), leather)
        ball(at(x, -0.958 + i * i * 0.024, 0.291), (0.066, 0.082, 0.061), peach)
    ball(at(-0.17, -0.862, 0.231), (0.093, 0.099, 0.085), leather)
    ball(at(-0.145, -0.861, 0.296), (0.099, 0.062, 0.066), peach, rot=(0, 0.26, -0.36))


# ---------- Mushroom bodywork ----------
def mushroom(z, y, width, depth, height, rear=False):
    # The rolled gold edge and the red dome use the same wave.
    def point(a, r, rise):
        x = width * sin(a) * r
        wave = 0.049 * cos(3 * pi * sin(a)) * r ** 3
        return (x, y + rise + wave, z + depth * cos(a) * r)

    profile = [(0.02, -0.043), (0.83, -0.05), (0.964, -0.044), (1, 0.014)]
    for i in range(1, 33):
        a = i * pi / 65
        profile.append((cos(a), 0.014 + height * sin(a) ** (1 if rear else 1.53)))
    dome = shell([[point(a, r, dy) for a in angles(160)] for r, dy in profile], red, 'mushroom')
    dome['fine'] = 2.4
    tube([point(a, 1, 0) for a in angles(80)], 0.053, gold, closed=True, around=20, steps=3)['fine'] = 2.1
    surface = Skin(dome)
    for i in (-1, 0, 1):
        x = i * width * 0.601
        if rear:
            heart(surface, (x, y + 0.218 - abs(i) * 0.04, z - 0.276 + abs(i) * 0.066),
                  (i * 0.265, 0.652, -0.764), 0.393 if i == 0 else 0.32, cream)
        else:
            heart(surface, (x, y + 0.334 - abs(i) * 0.081, z + 0.485 - abs(i) * 0.136),
                  (i * 0.463, 0.591, 0.82), 0.451 if i == 0 else 0.222, cream)
    if rear:
        # The ribs fan out under the spoiler and disappear into the rim.
        for a in angles(28):
            tube([point(a, r, -0.064) for r in (0.1, 0.51, 0.935)], 0.05, cream,
                 lambda t: 0.46 + 0.64 * sin(t * pi), around=12, steps=6)


def bumper(z, y, wide, depth):
    # Curved ends wrap around the corners without reaching into the steering arc.
    parts = [block((0, 0, 0), (wide, 0.245, 0.327), r=0.092)]
    bar = fuse(parts, red, 0.016, 3, 'bumper')
    for v in bar.data.vertices:
        t = abs(2 * v.co.x / wide)
        v.co.y += y + 0.092 * t ** 5
        v.co.z += z - depth * (0.22 * t * t + 0.78 * t ** 6)
    bar['fine'] = 1.8


def engine():
    block((0, 0.786, -1.514), (1.91, 0.896, 0.695), red, 0.158, shape=lambda x, y, z: (x * (1 - y * 0.11), y, z))
    for z, w, height, m in [(-1.833, 0.76, 0.648, dark), (-1.906, 0.69, 0.529, seat), (-1.968, 0.594, 0.397, grille)]:
        block((0, 0.782, z), (w, height, 0.165), m, 0.068, shape=lambda x, y, z: (x * (1 - y * 0.159), y, z))
    bumper(-1.974, 0.442, 1.994, -0.104)
    for s in (-1, 1):
        # Set the bells beside the grille. The shorter outlet leaves the flag holder clear.
        at = (s * 0.606, 0.865, 0.104)
        turn([(-1.376, 0), (-1.376, 0.145), (-1.962, 0.145), (-1.962, 0)], dark, at, 'z')
        pipe = turn([(-1.654, 0), (-1.654, 0.156), (-1.734, 0.18), (-2.053, 0.21),
                     (-2.072, 0.23), (-2.148, 0.23), (-2.179, 0.203), (-2.179, 0.153),
                     (-2.154, 0.135), (-1.912, 0.124), (-1.912, 0)], gold, at, 'z')
        pipe['fine'] = 1.65
        # Stepped rings keep the glow recessed inside the brass bell.
        turn([(-2.024, 0), (-2.024, 0.138), (-2.153, 0.141), (-2.158, 0.122),
              (-2.126, 0.111), (-2.11, 0)], copper, at, 'z', 40)
        turn([(-2.084, 0), (-2.084, 0.114), (-2.135, 0.117), (-2.15, 0.102),
              (-2.142, 0.081), (-2.13, 0)], ember, at, 'z', 40)['fine'] = 2
        turn([(-2.114, 0), (-2.114, 0.089), (-2.152, 0.085), (-2.166, 0.062),
              (-2.17, 0)], core, at, 'z', 40)['fine'] = 2
        hoop((at[0], at[1], -1.89), (0, 0, 1), 0.203, 0.014, gold)
        block((s * 0.48, 1.336, -1.443), (0.157, 0.708, 0.199), dark, 0.063, rot=(-0.415, 0, -s * 0.273))
    mushroom(-1.617, 1.626, 1.278, 0.481, 0.445, True)
    flag_socket(dark)


def headlight(s):
    # The lens stands proud of the bezel so its luminous face stays clear of the rim shadow.
    at = (s * 0.583, 0.748, 0)
    housing = turn([(1.639, 0), (1.639, 0.162), (1.934, 0.184), (1.976, 0.175),
                    (1.996, 0.154), (2.0, 0.138), (2.0, 0.101), (2.0, 0)],
                   gold, at, 'z', 48)
    glass = turn([(1.964, 0), (1.964, 0.124), (2.019, 0.124), (2.025, 0.119),
                  (2.036, 0.082), (2.044, 0.043), (2.047, 0)], lamp, at, 'z', 48)
    housing['fine'], glass['fine'] = 3, 4
    housing['texture_scale'] = glass['texture_scale'] = 2


def kart():
    # Narrow the front of the chassis where the tires swing in at full lock.
    loft([((0, 0.639, -1.734), 0.804, 0.275, 5), ((0, 0.672, -1.27), 0.973, 0.323, 5),
          ((0, 0.63, -0.22), 1.024, 0.27, 5), ((0, 0.63, 0.643), 0.77, 0.252, 5),
          ((0, 0.629, 1.295), 0.78, 0.284, 5), ((0, 0.678, 1.916), 0.727, 0.308, 5)], red)
    block((0, 1.26, -0.972), (1.568, 1.176, 0.28), red, 0.134)
    fuse([block((0, 1.36, -0.78), (1.1, 0.96, 0.22), r=0.1),
          block((0, 0.96, -0.4), (1.16, 0.22, 0.9), r=0.1)], seat, 0.025, 3, 'seat')
    block((0, 1.072, 0.813), (1.292, 0.255, 0.206), dark, r=0.105)
    for s in (-1, 1):
        edge = [(-1.162, 0.633), (-1.11, 1.138), (-0.772, 1.315), (0.255, 1.115),
                (0.537, 0.837), (0.562, 0.512), (0.433, 0.381), (-0.58, 0.381)]
        slab(edge, s * 0.69, s * 0.97, cream, 0.092, 6)
        block((s * 1.014, 0.697, -0.03), (0.44, 0.594, 0.956), cream, 0.134)
        tube([(s * 0.713, 0.764, 1.56), (s * 0.709, 0.775, 0.692),
              (s * 0.828, 1.095, -0.628), (s * 0.772, 1.421, -0.944),
              (s * 0.753, 1.171, -1.312)], 0.087, red, around=24)
        headlight(s)
    mushroom(1.365, 0.953, 0.882, 0.647, 0.579)
    bumper(2.018, 0.441, 2.1, 0.183)
    engine()


def wheels():
    for x, z, r in ((1.25, 1.15, 0.5), (1.3, -1.15, 0.6)):
        for s in (-1, 1):
            at = (s * x, r, z)
            def spin(profile, m, around=64):
                return turn([(s * d, size * r) for d, size in profile], m, at, around=around)
            spin([(-0.182, 0), (-0.18, 0.572), (-0.239, 0.676), (-0.239, 0.842), (-0.205, 0.916),
                  (-0.154, 0.945), (0.154, 0.945), (0.205, 0.916), (0.239, 0.842), (0.239, 0.676),
                  (0.196, 0.55), (0.147, 0.45), (0.147, 0)], rubber, 80)['fine'] = 2.3
            for k in range(16):
                pad = block((0, r * 0.951, 0), (0.425, r * 0.091, r * 0.328), tread, r=0.024, steps=3)
                for v in pad.data.vertices:
                    v.co.y -= 0.5 * v.co.z ** 2 / r
                pad.data.transform(Matrix.Translation(at) @ Matrix.Rotation(2 * pi * k / 16, 4, 'X'))
            spin([(0.108, 0), (0.174, 0.58), (0.208, 0.64), (0.249, 0.619), (0.262, 0.58),
                  (0.262, 0.473), (0.24, 0.437), (0.19, 0.419), (0.177, 0.38), (0.177, 0)], teal)['fine'] = 1.8
            spin([(0.136, 0), (0.148, 0.211), (0.246, 0.211), (0.286, 0.163), (0.286, 0)], gold, 8)
        tube([(-x + 0.023, r, z), (x - 0.023, r, z)], 0.078, dark)


if __name__ == '__main__':
    run('mechamelow', materials, [(kart, 'kart'), (wheels, 'wheels'), (driving_head, 'head'),
                                (body, 'body'), (raised_arm, 'raised')])
