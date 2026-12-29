"""Night Monkey: a boy with his mask rolled up like a beanie, in a buggy covered in webs. Run with Blender: blender -b -P art/nightMonkey.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from hero import *

GREEN, YELLOW, RED, BLUE, SUIT_BLUE, SKIN, HAIR, WEB = 0x27B045, 0xFFC91F, 0xE8283C, 0x1F6FE5, 0x1D55BE, 0xE3A677, 0x6A3E25, 0xF6FBFF


def materials():
    global skin, hair, suit, glove, mask, seam, shine, enamel, tongue, white, black, iris, hull_paint, green, yellow, red, blue, thread, ink, lamp, rubber, tread, dark, seat, metal
    skin = finish('skin', SKIN, 0.45, subsurface=0.25, painted=True)
    hair = finish('hair', HAIR, 0.4, coat=0.2, bump=('noise', 0.05, 0.006))
    suit = finish('suit', RED, 0.7, fuzz=0.25, bump=('noise', 0.02, 0.003), painted=True)
    glove = finish('glove', RED, 0.7, fuzz=0.25, bump=('noise', 0.02, 0.003))
    mask = finish('mask', RED, 0.7, fuzz=0.25, bump=('noise', 0.02, 0.003))
    seam = finish('seam', 0x5E0E1E, 0.6)
    shine = finish('shine', 0xFFFFFF, 0.15, coat=1, glow=0.35)
    enamel = finish('enamel', 0xFFFFFF, 0.2, coat=0.8, glow=0.4)
    tongue = finish('tongue', 0xF26B73, 0.4, glow=0.2)
    white = finish('white', 0xFFFFFF, 0.14, coat=1)
    black = finish('black', 0x17131C, 0.08, coat=1)
    iris = finish('iris', 0x6B3B1D, 0.12, coat=1)
    hull_paint = finish('hull', GREEN, 0.25, coat=0.9, painted=True)
    green = finish('green', GREEN, 0.25, coat=0.9)
    yellow = finish('yellow', YELLOW, 0.25, coat=0.9)
    red = finish('red', RED, 0.25, coat=0.9)
    blue = finish('blue', BLUE, 0.25, coat=0.9)
    thread = finish('thread', WEB, 0.35, coat=0.5)
    ink = finish('ink', 0x1B1C2C, 0.3, coat=0.7)
    lamp = finish('violet', 0xFF2A2A, 0.15, coat=1, glow=0.6)  # What shines in the game.
    rubber = finish('rubber', 0x25262F, 0.75, bump=('noise', 0.012, 0.004))
    tread = finish('tread', 0x3A3C49, 0.7, bump=('noise', 0.012, 0.003))
    dark = finish('dark', 0x23263A, 0.5)
    seat = finish('seat', 0x2B4C9B, 0.65, bump=('noise', 0.015, 0.003))
    metal = finish('metal', 0xC3CAD6, 0.25, metal=1)


def hoop(at, way, radius, thick, material):
    """A ring around a direction."""
    at, way = Vector(at), Vector(way).normalized()
    a = way.orthogonal().normalized()
    b = way.cross(a)
    return tube([at + (a * math.cos(k * math.pi / 12) + b * math.sin(k * math.pi / 12)) * radius for k in range(24)], thick, material, closed=True, around=16, steps=3)


# ---------- The buggy ----------
def web(on, at, way, right, up, half, spokes, rings, turned=0.0, hole=0.0, thick=0.019, material=None, keep=lambda p: True):
    """Threads lying on a surface. `half` is how far they go to the side and up, and `hole` leaves the middle free."""
    at, right, up = Vector(at), Vector(right), Vector(up)
    angles = [turned + 2 * math.pi * k / spokes for k in range(spokes)]
    reach = lambda a: min(half[0] / max(1e-4, abs(math.cos(a))), half[1] / max(1e-4, abs(math.sin(a))))

    def lies(a, r):
        p = on.hit(at + (right * math.cos(a) + up * math.sin(a)) * r, way, thick * 0.35)
        return p if p and keep(p) else None

    def string(points, size):
        """The thread breaks where the surface ends or steps down."""
        run = []
        for p in points + [None]:
            if p is not None and (not run or (p - run[-1]).length < 0.16):
                run.append(p)
                continue
            if len(run) > 2:
                tube(run, size, material or thread, around=10, steps=3)
            run = [p] if p is not None else []
    for a in angles:
        string([lies(a, hole + (reach(a) - hole) * t / 9) for t in range(10)], thick)
    for f in rings:
        for a, b in zip(angles, angles[1:] + [angles[0] + 2 * math.pi]):
            ra, rb = (hole + (reach(c) - hole) * f for c in (a, b))
            # Between two spokes the thread sags toward the middle.
            string([lies(a + (b - a) * t / 6, (ra + (rb - ra) * t / 6) * (1 - 0.17 * math.sin(math.pi * t / 6))) for t in range(7)], thick * 0.82)


def spider(on, at, size):
    """A round and friendly spider, resting on the hood with its head toward the driver."""
    at = Vector(at)
    on_hood = lambda x, y, lift: on.hit(at + Vector((x * size, 2, -y * size)), (0, -1, 0), lift)
    for s in (-1, 1):
        for bones in (((0.3, 0.45), (0.62, 0.62), (0.76, 0.88)), ((0.35, 0.15), (0.78, 0.2), (0.98, 0.4)), ((0.25, -0.2), (0.7, -0.22), (0.92, -0.46)), ((0.15, -0.42), (0.5, -0.56), (0.64, -0.86))):
            tube([on_hood(s * x, y, 0.028) for x, y in bones], 0.14 * size, ink, lambda t: math.sqrt(max(0.03, 1 - max(0, (t - 0.8) / 0.2) ** 2)), around=16)['fine'] = 2
    middle = on_hood(0, 0, 0)
    slope = on_hood(0, 0.4, 0) - on_hood(0, -0.4, 0)
    place = Matrix.Translation(middle) @ Matrix.Rotation(-math.pi / 2 + math.atan2(slope.y, -slope.z), 4, 'X') @ Matrix.Scale(size, 4)
    made = [fuse([ball((0, -0.44, 0.06), (0.36, 0.34, 0.22), detail=40), ball((0, 0.2, 0.1), (0.58, 0.5, 0.3), detail=40)], ink, 0.02, 3, 'spider')]
    for s in (-1, 1):
        made += [ball((s * 0.22, 0.26, 0.335), (0.19, 0.215, 0.09), white, detail=32), ball((s * 0.19, 0.235, 0.4), (0.105, 0.13, 0.05), black), ball((s * 0.19 + 0.04, 0.295, 0.444), (0.04, 0.045, 0.016), shine)]
        made.append(ball((s * 0.4, 0.01, 0.275), (0.085, 0.055, 0.04), tongue))
    made.append(tube([(-0.12, -0.02, 0.375), (0, -0.075, 0.37), (0.12, -0.02, 0.375)], 0.03, white, around=12))
    for o in made:
        o.data.transform(place)
        o['fine'] = 2


def kart():
    hull = fuse([
        loft([((0, 0.7, -1.8), 0.72, 0.3, 3), ((0, 0.72, -1.5), 0.95, 0.4, 3.4), ((0, 0.74, -0.8), 1.03, 0.43, 3.6), ((0, 0.74, 0.5), 1.03, 0.42, 3.6), ((0, 0.72, 1.1), 0.9, 0.4, 3.2), ((0, 0.7, 1.6), 0.78, 0.34, 2.8), ((0, 0.68, 1.92), 0.62, 0.24, 2.5)]),
        loft([((0, 0.98, 0.62), 0.82, 0.32, 3), ((0, 0.97, 1.0), 0.8, 0.3, 2.8), ((0, 0.9, 1.5), 0.7, 0.24, 2.5), ((0, 0.8, 1.85), 0.5, 0.16, 2.3)]),
        block((0, 1.32, -1.14), (1.8, 1.24, 0.44), r=0.2, shape=lambda x, y, z: (x * (1 if y < 0 else 0.86), y, z)),
        *[block((s * 0.93, 1.0, -0.2), (0.32, 0.66, 1.9), r=0.14) for s in (-1, 1)],
    ], hull_paint, 0.014, 8, 'hull')
    carve(hull, [block((0, 1.6, -0.12), (1.5, 1.5, 1.66), r=0.1)])
    paint(hull, lambda p, n: mix(linear(YELLOW), linear(GREEN), smoothstep(0.585, 0.597, p.y)))
    hull['fine'] = 1.6
    on = Skin(hull)
    spider(on, (0, 0, 1.3), 0.42)
    web(on, (0, 3, 1.27), (0, -1, 0), (1, 0, 0), (0, 0, -1), (0.74, 0.55), 12, (0.36, 0.66, 0.95), math.pi / 12)
    web(on, (0, 1.5, -4), (0, 0, 1), (-1, 0, 0), (0, 1, 0), (0.7, 0.35), 12, (0.2, 0.44, 0.7, 0.96), math.pi / 12)
    for s in (-1, 1):
        web(on, (s * 4, 0.96, 0.02), (-s, 0, 0), (0, 0, -s), (0, 1, 0), (0.72, 0.33), 10, (0.3, 0.62, 0.95), math.pi / 10)
    edge = [(-0.88, 1.36, -0.95), (-0.9, 1.36, -0.2), (-0.88, 1.33, 0.52), (-0.72, 1.31, 0.8), (-0.3, 1.33, 0.88), (0.3, 1.33, 0.88), (0.72, 1.31, 0.8), (0.88, 1.33, 0.52), (0.9, 1.36, -0.2), (0.88, 1.36, -0.95)]
    tube(edge, 0.075, yellow, around=16)
    # The bumper has arrows that point up, and round red ends.
    front = lambda x: 2.02 - 0.2 * (abs(x) / 1.1) ** 2.2
    tube([(x, 0.56, front(x)) for x in (-1.12, -0.75, -0.38, 0, 0.38, 0.75, 1.12)], 0.215, yellow, around=28)
    for x in (-0.5, 0, 0.5):
        z = front(x) + 0.2
        fuse([tube([(x - 0.15, 0.49, z), (x, 0.63, z + 0.005), (x + 0.15, 0.49, z)], 0.05, None, around=14, steps=1)], red, 0.012, 2, 'arrow')
    for s in (-1, 1):
        ball((s * 1.17, 0.56, 1.8), (0.23, 0.28, 0.29), red)
        hoop((s * 1.03, 0.56, 1.86), (s, 0, -0.35), 0.225, 0.045, blue)
        # Round lamps on the nose.
        turn([(1.3, 0), (1.3, 0.17), (1.6, 0.22), (1.78, 0.225), (1.83, 0.2), (1.8, 0.165), (1.74, 0.16), (1.74, 0)], blue, (s * 0.74, 1.0, 0), 'z', 48)
        hoop((s * 0.74, 1.0, 1.79), (0, 0, 1), 0.19, 0.045, yellow)
        ball((s * 0.74, 1.0, 1.73), (0.165, 0.165, 0.12), lamp)
        # Blue cushions on the sides.
        tube([(s * 1.1, 0.5, -0.5), (s * 1.13, 0.5, -0.2), (s * 1.13, 0.5, 0.25), (s * 1.1, 0.5, 0.56)], 0.17, blue, lambda t: min(1, 0.55 + 4 * t, 0.55 + 4 * (1 - t)), around=24)
        for z in (-0.32, 0.38):
            hoop((s * 1.125, 0.5, z), (0, 0, 1), 0.165, 0.05, yellow)
        # Exhausts.
        turn([(-1.6, 0), (-1.6, 0.17), (-1.95, 0.19), (-2.0, 0.17), (-2.0, 0)], red, (s * 0.5, 0.72, 0), 'z', 48)
        turn([(-1.95, 0.13), (-2.0, 0.165), (-2.2, 0.21), (-2.3, 0.225), (-2.33, 0.2), (-2.3, 0.175), (-2.05, 0.15), (-2.05, 0)], yellow, (s * 0.5, 0.72, 0), 'z', 48)['fine'] = 2.5
        turn([(-2.07, 0), (-2.07, 0.16)], dark, (s * 0.5, 0.72, 0), 'z', 40)
        # The wing.
        tube([(s * 0.6, 1.5, -1.3), (s * 0.62, 1.85, -1.5), (s * 0.64, 2.06, -1.66)], 0.085, blue, around=18)
        block((s * 1.24, 2.14, -1.68), (0.17, 0.46, 0.76), red, r=0.08, rot=(-0.14, 0, 0))
    block((0, 2.12, -1.68), (2.4, 0.16, 0.62), yellow, r=0.075, rot=(-0.14, 0, 0))
    fuse([block((0, 1.4, -0.76), (1.1, 1.04, 0.24), r=0.11), block((0, 0.96, -0.38), (1.14, 0.22, 0.9), r=0.1)], seat, 0.025, 3, 'seat')
    block((0, 1.14, 0.72), (1.4, 0.26, 0.24), dark, r=0.1)


def wheels():
    for x, z, r in ((1.25, 1.15, 0.5), (1.3, -1.15, 0.6)):
        for s in (-1, 1):
            at, w = (s * x, r, z), 0.24
            turn([(-w * 0.8, r * 0.6), (-w, r * 0.74), (-w, r * 0.86), (-w * 0.8, r * 0.94), (-w * 0.3, r * 0.955), (w * 0.3, r * 0.955), (w * 0.8, r * 0.94), (w, r * 0.86), (w, r * 0.74), (w * 0.8, r * 0.6)], rubber, at, around=72)
            for k in range(14):
                for half in (-1, 1):
                    o = block((half * w * 0.5, r * 0.95, 0), (w * 0.86, r * 0.1, r * 0.22), tread, r=0.022, steps=3)
                    o.data.transform(Matrix.Translation(at) @ Matrix.Rotation(2 * math.pi * (k + (0.5 if half > 0 else 0)) / 14, 4, 'X'))
            out = lambda d: s * d * w
            turn([(out(0.5), r * 0.78), (out(1.05), r * 0.78), (out(1.15), r * 0.75), (out(1.15), r * 0.66), (out(1.05), r * 0.62), (out(0.7), r * 0.61)], red, at, 'x', 72)
            turn([(out(0.5), r * 0.64), (out(0.9), r * 0.64), (out(0.98), r * 0.3), (out(1.0), 0)], blue, at, 'x', 72)
            face = lambda a, d: Vector(at) + Vector((out(0.92 + 0.08 * (1 - d / 0.64)) + s * 0.008, math.cos(a) * d * r, math.sin(a) * d * r))
            for k in range(8):
                a, b = math.pi * k / 4, math.pi * (k + 1) / 4
                tube([face(a, 0.1), face(a, 0.36), face(a, 0.63)], 0.021, thread, around=10, steps=3)
                for d in (0.34, 0.54):
                    tube([face(a + (b - a) * t / 4, d * (1 - 0.15 * math.sin(math.pi * t / 4))) for t in range(5)], 0.017, thread, around=10, steps=3)
            turn([(out(0.8), r * 0.17), (out(1.2), r * 0.17), (out(1.33), r * 0.12), (out(1.37), 0)], yellow, at, 'x', 40)
        tube([(-x + 0.1, r, z), (x - 0.1, r, z)], 0.07, dark)


# ---------- The boy ----------
SMILE_HALF, SMILE_AT, SMILE_DEEP = 0.215, -0.275, 0.14


def head():
    face = fuse([
        ball(h(0, 0, -0.02), (0.74, 0.7, 0.68), detail=56),
        ball(h(0, -0.075, 0.68), (0.1, 0.085, 0.085)),
        ball(h(0, -0.27, 0.2), (0.56, 0.42, 0.47), detail=48),
        *[ball(h(s * 0.3, -0.2, 0.36), (0.27, 0.23, 0.24)) for s in (-1, 1)],
        *[ball(h(s * 0.75, -0.05, 0.02), (0.13, 0.19, 0.14)) for s in (-1, 1)],
        tube([h(0, -0.5, -0.05), h(0, -0.82, -0.04)], 0.27, around=20),
    ], skin, 0.018, 26, 'face')
    for v in face.data.vertices:  # The face gets narrower toward the chin.
        low = v.co.y - HEAD.y
        v.co.x *= 1 - 0.1 * smoothstep(-0.08, -0.6, low) * smoothstep(-0.95, -0.7, low)
    face.data.update()
    for s in (-1, 1):
        carve(face, [ball(h(s * 0.86, -0.05, 0.1), (0.07, 0.11, 0.08))])
    grin = Skin(face)
    # A wide open smile, cut into the clay.
    n = 14
    bend = lambda t: math.sqrt(max(0, 1 - t * t))
    lip = [(t * SMILE_HALF, SMILE_AT + 0.05 * t * t) for t in (2 * i / n - 1 for i in range(n + 1))]
    lip += [(t * SMILE_HALF, SMILE_AT + 0.05 * t * t - SMILE_DEEP * bend(t) ** 0.7) for t in (1 - 2 * i / n for i in range(1, n))]
    bm = bmesh.new()
    ahead = [bm.verts.new(grin.front(HEAD.x + x, HEAD.y + y, 0.1)) for x, y in lip]
    behind = [bm.verts.new(v.co - Vector((0, 0, 0.26))) for v in ahead]
    for i in range(len(lip)):
        j = (i + 1) % len(lip)
        bm.faces.new((ahead[i], ahead[j], behind[j], behind[i]))
    bm.faces.new(ahead[::-1])
    bm.faces.new(behind)
    cutter = from_bmesh(bm, None)
    modify(cutter, 'TRIANGULATE')
    carve(face, [cutter])
    modify(face, 'REMESH', mode='VOXEL', voxel_size=0.012, use_smooth_shade=True)
    modify(face, 'SMOOTH', factor=0.5, iterations=4)
    assert Skin(face).front(HEAD.x, HEAD.y - 0.35).z < grin.front(HEAD.x, HEAD.y - 0.35).z - 0.08, 'the mouth did not open'
    tone, blush, inner = linear(SKIN), linear(0xF0785A), linear(0x7A2230)

    def face_color(p, n):
        q = p - HEAD
        c = tone
        for s in (-1, 1):
            c = mix(c, blush, 0.5 * math.exp(-(((q.x - s * 0.4) / 0.12) ** 2 + ((q.y + 0.17) / 0.085) ** 2)))
        c = mix(c, blush, 0.25 * math.exp(-((q.x / 0.1) ** 2 + ((q.y + 0.08) / 0.09) ** 2)) * (1 if q.z > 0 else 0))
        at = grin.front(p.x, p.y) if -0.47 < q.y < -0.2 and abs(q.x) < 0.24 and q.z > 0 else None
        return mix(c, inner, smoothstep(0.015, 0.05, at.z - p.z) if at else 0)
    paint(face, face_color)
    face['fine'] = 1.8
    ball(grin.front(HEAD.x, HEAD.y - 0.395) - Vector((0, 0, 0.115)), (0.105, 0.04, 0.075), tongue)
    # The upper teeth are one soft band, set behind the lip.
    top = [grin.front(HEAD.x + x, HEAD.y + y, -0.085) for x, y in ((-0.175, -0.262), (-0.09, -0.289), (0, -0.297), (0.09, -0.289), (0.175, -0.262))]
    tube(top, 0.048, enamel, lambda t: 0.8 + 0.2 * math.sin(math.pi * t), around=16)
    for s in (-1, 1):
        at, yaw = grin.front(HEAD.x + s * 0.27, HEAD.y + 0.02), s * 0.36
        ball(at - Vector((0, 0, 0.04)), (0.135, 0.155, 0.085), white, rot=(0, yaw, 0), detail=40)
        look = at + Vector((-s * 0.012, -0.004, 0.027))
        ball(look, (0.092, 0.112, 0.032), iris, rot=(0, yaw, 0))
        ball(look + Vector((s * 0.004, 0, 0.012)), (0.063, 0.08, 0.029), black, rot=(0, yaw, 0))
        ball(look + Vector((0.03, 0.042, 0.036)), (0.027, 0.031, 0.013), shine)
        ball(look + Vector((-0.028, -0.042, 0.032)), (0.012, 0.013, 0.008), shine)
        tube([grin.front(at.x + x, at.y + y, 0.018) for x, y in ((-0.14, 0.02), (-0.085, 0.115), (0, 0.15), (0.085, 0.115), (0.14, 0.02))], 0.021, hair, lambda t: 0.4 + 0.6 * math.sin(math.pi * t), around=10)
        tube([grin.front(HEAD.x + s * x, HEAD.y + y, 0.016) for x, y in ((0.13, 0.215), (0.27, 0.262), (0.42, 0.205))], 0.034, hair, lambda t: 0.5 + 0.55 * math.sin(math.pi * (0.15 + 0.75 * t)), around=12)
    hair_and_mask()


MASK, MASK_SIZE = Vector((0, 0.05, -0.06)), Vector((0.81, 0.79, 0.8))
HEM = lambda z: 0.15 + 0.3 * (z + 0.06)  # The mask ends higher in front, above the eyebrows, and lower at the nape.


def hair_and_mask():
    # The mask is rolled up on the head and worn like a beanie, a little loose at the top.
    beanie = fuse([ball(h(*MASK), MASK_SIZE, detail=56), ball(h(0, 0.58, -0.34), (0.46, 0.34, 0.42), detail=40), ball(h(0, 0.47, 0.18), (0.6, 0.43, 0.54), detail=40), ball(h(0, 0.55, -0.08), (0.56, 0.37, 0.5), detail=40)], mask, 0.016, 14, 'beanie')
    carve(beanie, [block(h(0, HEM(-0.06) - 0.75, -0.06), (2.6, 1.5, 2.6), r=0.01, shape=lambda x, y, z: (x, y + 0.3 * z, z))])
    on = Skin(beanie)

    def edge(k, grow=0.0, lift=0.0):
        a = 2 * math.pi * k / 48
        y = HEM(MASK.z + 0.76 * math.cos(a))
        round_ = math.sqrt(1 - ((y - MASK.y) / MASK_SIZE.y) ** 2)
        z = MASK.z + (MASK_SIZE.z * round_ + grow) * math.cos(a)
        return Vector(h((MASK_SIZE.x * round_ + grow) * math.sin(a), HEM(z) + lift, z))
    tube([edge(k, 0.0, 0.015) for k in range(48)], 0.075, mask, closed=True, around=18, steps=2)
    tube([edge(k, 0.03, 0.095) for k in range(48)], 0.016, seam, closed=True, around=8, steps=2)

    # The threads leave from between the eyes of the mask and go around the head.
    front = Vector((0, math.sin(0.62), math.cos(0.62)))
    side_, up = Vector((1, 0, 0)), Vector((0, math.cos(0.62), -math.sin(0.62)))

    def lies(polar, turned):
        way = front * math.cos(polar) + (side_ * math.cos(turned) + up * math.sin(turned)) * math.sin(polar)
        p = on.hit(Vector(h(*MASK)) + way * 3, -way, 0.004)
        return p if p and p.y - HEAD.y > HEM(p.z - HEAD.z) + 0.11 else None

    def string(points, size):
        run = []
        for p in points + [None]:
            if p is not None:
                run.append(p)
                continue
            if len(run) > 4:
                tube(run, size, seam, around=8, steps=3)
            run = []
    spokes = 16
    for k in range(spokes):
        string([lies(math.pi * (0.03 + 0.93 * i / 40), 2 * math.pi * (k + 0.5) / spokes) for i in range(41)], 0.0125)
    for polar in (0.42, 0.72, 1.02, 1.32, 1.62, 1.92, 2.22, 2.5):
        for k in range(spokes):
            string([lies(polar - 0.055 * math.sin(math.pi * t / 6), 2 * math.pi * (k + 0.5 + t / 6) / spokes) for t in range(7)], 0.0105)

    # The eyes of the mask look up from the forehead.
    way = Vector((0, -math.sin(0.5), -math.cos(0.5)))
    rise = Vector((0, math.cos(0.5), -math.sin(0.5)))
    for s in (-1, 1):
        lean = 0.36

        def spot(a, far, lift):
            # Wide and round outside, narrower toward the nose.
            u, v = 0.205 * math.cos(a) * far, 0.15 * math.sin(a) * far * (1 + 0.32 * math.cos(a))
            x, y = u * math.cos(lean) - v * math.sin(lean), u * math.sin(lean) + v * math.cos(lean)
            q = Vector(h(0, 0.655, 0.6)) + side_ * s * (0.265 + x) + rise * y
            return on.hit(q - way * 2, way, lift)
        bm, rings = bmesh.new(), []
        for i in range(9):
            far = i / 8
            rings.append([bm.verts.new(spot(2 * math.pi * k / 40, far, 0.012 + 0.04 * math.sqrt(max(0, 1 - far * far)))) for k in range(40)])
        for a, b in zip(rings, rings[1:]):
            for k in range(40):
                f = (a[k], b[k], b[(k + 1) % 40], a[(k + 1) % 40])
                bm.faces.new(f if s > 0 else f[::-1])
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        eye = from_bmesh(bm, white)
        eye['fine'] = 1.5
        tube([spot(2 * math.pi * k / 40, 1.06, 0.018) for k in range(40)], 0.04, black, closed=True, around=14, steps=2)

    # The hair escapes from under it: a fringe in front and spikes at the nape.
    cap = ball(h(0, 0.05, -0.08), (0.765, 0.72, 0.73), detail=48)
    carve(cap, [block(h(0, -0.62, 0.72), (2.4, 1.9, 1.5), r=0.12, rot=(0.1, 0, 0)), block(h(0, -1.05, 0), (2.4, 1.2, 2.4), r=0.05), block(h(0, -0.78, 0.24), (2.4, 1.2, 1.2), r=0.1, rot=(math.pi / 4, 0, 0))])
    locks = [cap]

    def lying(around, height, out):
        a, e = math.radians(around), math.radians(height)
        return h(math.sin(a) * math.cos(e) * 0.8 * out, 0.05 + math.sin(e) * 0.75 * out, -0.06 - math.cos(a) * math.cos(e) * 0.75 * out)
    for height, r, turns, lift in ((-10, 0.185, (-66, -34, 4, 38, 68), 1.26), (-32, 0.165, (-46, -14, 20, 50), 1.16)):
        for k, around in enumerate(turns):
            swing, tip = 9 if k % 2 else -9, lift + (0.06 if k % 2 else 0)  # The tips point to different sides, so the hair looks messy.
            locks.append(tube([lying(around, height + 14, 0.7), lying(around + swing * 0.3, height, 0.92), lying(around + swing, height - 12, 0.6 + tip * 0.4), lying(around + swing * 1.8, height - 22, tip)], r, None, lambda t: min(1.08 - 0.86 * t ** 1.5, 0.6 + 2 * t), around=18))
    for x, long in ((-0.36, 0.08), (-0.14, 0.12), (0.1, 0.11), (0.32, 0.07)):
        z = lambda q: 0.66 * math.sqrt(max(0, 1 - (q / 0.74) ** 2)) - 0.02
        locks.append(tube([h(x, 0.4, z(x) * 0.8), h(x + 0.03, 0.35, z(x) - 0.01), h(x + 0.09, 0.36 - long * 0.6, z(x + 0.09) + 0.045), h(x + 0.17, 0.36 - long, z(x + 0.17) + 0.04)], 0.1, None, lambda t: min(1.05 - 0.8 * t ** 1.4, 0.5 + 2 * t), around=16))
    fuse(locks, hair, 0.012, 4, 'hair')['fine'] = 1.6


def arm_web(o, path, keep):
    """Threads along a red sleeve and around it."""
    on, made, path = Skin(o), [], [Vector(p) for p in path]
    lengths = [0]
    for a, b in zip(path, path[1:]):
        lengths.append(lengths[-1] + (b - a).length)

    def lies(d, turned):
        i = next((i for i in range(len(path) - 1) if d <= lengths[i + 1]), len(path) - 2)
        along = (path[i + 1] - path[i]).normalized()
        middle = path[i] + along * (d - lengths[i])
        a = along.cross(Vector((0, 0, 1))).normalized()
        way = a * math.cos(turned) + along.cross(a) * math.sin(turned)
        p = on.hit(middle + way * 0.6, -way, 0.003)
        return p if p and keep(p) and (p - middle).length < 0.3 else None

    def string(points, size):
        run = []
        for p in points + [None]:
            if p is not None and (not run or (p - run[-1]).length < 0.12):
                run.append(p)
                continue
            if len(run) > 2:
                made.append(tube(run, size, seam, around=8, steps=2))
            run = [p] if p is not None else []
    for k in range(8):
        string([lies(lengths[-1] * i / 30, math.pi * k / 4) for i in range(31)], 0.0105)
    for i in range(round(lengths[-1] / 0.115) + 1):
        string([lies(0.03 + i * 0.115 - 0.022 * abs(math.sin(2 * math.pi * k / 12)), 2 * math.pi * k / 48) for k in range(49)], 0.009)
    return made


def body():
    path = lambda s: [(s * 0.48, 1.66, -0.3), (s * 0.7, 1.43, -0.1), (s * 0.66, 1.37, 0.16), (s * 0.5, 1.44, 0.38)]
    sleeve = lambda s: [ball(path(s)[0], 0.21), tube(path(s), 0.17, None, lambda t: 1.08 - 0.25 * t, around=20)]
    trunk = [ball((0, 1.4, -0.34), (0.52, 0.6, 0.43), detail=48), ball((0, 1.68, -0.31), (0.47, 0.27, 0.36)), tube([(0, 1.75, -0.31), (0, 1.98, -0.31)], 0.32, around=28), *sleeve(1)]
    trunk += [tube([(s * 0.27, 1.02, 0), (s * 0.35, 1.12, 0.35), (s * 0.35, 0.95, 0.62)], 0.19, around=18) for s in (-1, 1)]
    red_, blue_ = linear(RED), linear(SUIT_BLUE)

    def red_at(p, half=0.006):
        """Red on the chest, the shoulders and the forearms. Blue on the sides, the upper arms and the legs."""
        chest = smoothstep(-half, half, 0.17 + 0.19 * smoothstep(1.15, 1.7, p.y) - abs(p.x)) if p.z < 0.12 else 0
        shoulder = smoothstep(1.58 - half, 1.58 + half, p.y)
        forearm = smoothstep(0.1 - half, 0.1 + half, p.z) if abs(p.x) > 0.36 and p.y > 1.18 else 0
        return max(chest, shoulder, forearm) * smoothstep(1.05 - half, 1.05 + half, p.y)
    red_only = lambda p: red_at(p) > 0.9
    trunk = fuse(trunk, suit, 0.013, 8, 'suit')
    paint(trunk, lambda p, n: mix(blue_, red_, red_at(p)))
    trunk['fine'] = 1.5
    arm = fuse(sleeve(-1), suit, 0.013, 8, 'right sleeve')
    paint(arm, lambda p, n: mix(blue_, red_, red_at(p)))
    belongs(arm, 'arm')
    web(Skin(trunk), (0, 1.5, 3), (0, 0, -1), (1, 0, 0), (0, 1, 0), (0.46, 0.46), 16, (0.2, 0.38, 0.56, 0.74, 0.92), math.pi / 16, thick=0.0105, material=seam, keep=lambda p: red_only(p) and abs(p.x) < 0.42 and p.z < 0.12)
    arm_web(trunk, path(1), lambda p: red_only(p) and p.x > 0.42)
    for o in arm_web(arm, path(-1), red_only):
        belongs(o, 'arm')
    steering_wheel(dark, metal, yellow)
    for s in (-1, 1):
        hand(s, glove, (-0.75, 0, 0.75), 0.064, 0.15)


def raised_arm():
    # It hangs from the shoulder. The game brings it to the kart and swings it.
    at = lambda x, y, z: (AWAY + x, y, z)
    path = [at(0, 0, 0), at(-0.03, -0.36, 0.02), at(0, -0.72, 0.05)]
    sleeve = fuse([ball(path[0], 0.2), tube(path, 0.17, None, lambda t: 1.08 - 0.25 * t, around=20)], suit, 0.013, 8, 'raised sleeve')
    red_at = lambda p: max(smoothstep(-0.106, -0.094, p.y), smoothstep(-0.394, -0.406, p.y))
    paint(sleeve, lambda p, n: mix(linear(SUIT_BLUE), linear(RED), red_at(p)))
    arm_web(sleeve, path, lambda p: red_at(p) > 0.9)
    clay = [ball(at(0, -0.86, 0.06), (0.165, 0.16, 0.125))]
    for x, long in ((-0.11, 0.2), (0, 0.24), (0.11, 0.2)):  # An open hand that waves.
        clay.append(tube([at(x, -0.92, 0.06), at(x * 1.2, -0.95 - long * 0.5, 0.065), at(x * 1.45, -0.95 - long, 0.06)], 0.064, None, lambda t: 1.08 - 0.15 * t, around=14))
    clay.append(tube([at(-0.1, -0.8, 0.07), at(-0.21, -0.87, 0.09), at(-0.26, -0.97, 0.1)], 0.06, None, lambda t: 1.1 - 0.15 * t, around=14))
    fuse(clay, glove, 0.012, 4, 'raised glove')


def socket():
    flag_socket(dark)


if __name__ == '__main__':
    run('nightMonkey', materials, [(kart, 'kart'), (wheels, 'wheels'), (head, 'head'), (body, 'body'), (raised_arm, 'raised'), (socket, 'kart')])
