"""Nutella: a shih tzu with long fur, a topknot and a bow. Run with Blender: blender -b -P art/nutella.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from hero import *
from mathutils.kdtree import KDTree

CREAM, HONEY, SHADOW, CARAMEL, PAW, WHITE = 0xF6E6C6, 0xD9B983, 0xA98F68, 0xD0935F, 0xB87445, 0xFFFAF0
PINK, RED, GOLD, RIBBON, MAUVE = 0xFF8FC0, 0xE0243A, 0xF5C14E, 0xFF8FA8, 0xB97A97
luck = random.Random(4)
seat_ = lambda x, y, z: (x, y + 0.78, z - 0.3)


def materials():
    global coat, skin, paws, hull_paint, red, cream, gold, ribbon, stone, lamp, print_, black, white, mouth, tongue, rubber, tread, dark, metal, seat
    coat = finish('coat', CREAM, 0.7, fuzz=0.35, bump=('noise', 0.02, 0.003), painted=True)
    skin = finish('skin', CARAMEL, 0.65, fuzz=0.3, bump=('noise', 0.02, 0.003))
    paws = finish('paws', PAW, 0.6, fuzz=0.25, bump=('noise', 0.02, 0.003))
    hull_paint = finish('hull', PINK, 0.22, coat=0.8, painted=True)
    red = finish('red', RED, 0.25, coat=0.7)
    cream = finish('cream', 0xFFF1E0, 0.35, coat=0.5)
    gold = finish('gold', GOLD, 0.3, metal=0.5, coat=0.4)
    ribbon = finish('ribbon', RIBBON, 0.45, fuzz=0.2)
    stone = finish('stone', 0x0F7A4C, 0.08, coat=1)
    lamp = finish('violet', 0xFF5CB8, 0.15, coat=1, glow=0.6)  # What shines in the game.
    print_ = finish('print', PAW, 0.4, coat=0.4)
    black = finish('black', 0x17121A, 0.08, coat=1)
    white = finish('white', WHITE, 0.12, coat=1)
    mouth = finish('mouth', 0x3A1C20, 0.5)
    tongue = finish('tongue', 0xF08A9A, 0.3, coat=0.4)
    rubber = finish('rubber', 0x24252E, 0.75, bump=('noise', 0.012, 0.004))
    tread = finish('tread', MAUVE, 0.6, bump=('noise', 0.012, 0.003))
    dark = finish('dark', 0x23263A, 0.5)
    seat = finish('seat', 0x3C4260, 0.6, bump=('noise', 0.015, 0.003))
    metal = finish('metal', 0xB9C0CC, 0.25, metal=1)


# ---------- Fur ----------
class Fur:
    """Locks of hair that melt into one skin, and each keeps its color."""

    def __init__(self):
        self.parts, self.spots = [], []

    def ball(self, at, size, color):
        self.parts.append(ball(at, size, detail=40))
        size = size if isinstance(size, tuple) else (size,) * 3
        self.spots += [(v.co.copy() * 0.97 + Vector(at) * 0.03, 0.02, color) for v in list(self.parts[-1].data.vertices)[::3]]

    def lock(self, points, r, color, sway=0.03, strands=5):
        """Thick near the root and thin at the tip, with a groove between one strand and the next."""
        pts = [Vector(p) for p in points]
        for i in range(1, len(pts)):
            pts[i] += Vector([luck.uniform(-sway, sway) for _ in range(3)]) * (i / (len(pts) - 1))
        around, shape = 40, lambda t: 0.08 + 0.92 * math.sin(math.pi * min(1, 0.22 + t * 0.78)) ** 0.7
        o = tube(pts, r, None, shape, around=around, steps=9)
        spots, phase, twist = o.data.vertices, luck.uniform(0, 6), luck.uniform(-0.05, 0.05)
        rings = len(spots) // around
        for i in range(rings):
            ring = spots[i * around:(i + 1) * around]
            middle = sum((v.co for v in ring), Vector()) / around
            for k, v in enumerate(ring):
                v.co = middle + (v.co - middle) * (1 + 0.1 * (abs(math.cos((k / around) * math.pi * strands + phase + i * twist)) * 2 - 1.2))
            self.spots.append((middle, r * shape(i / (rings - 1)), color))
        self.parts.append(o)

    def melt(self, name, grain=0.013):
        o = fuse(self.parts, coat, grain, 1, name)
        tree = KDTree(len(self.spots))
        for i, (at, _, _) in enumerate(self.spots):
            tree.insert(at, i)
        tree.balance()

        def color(p, n):
            near = [(d - self.spots[i][1], self.spots[i][2]) for _, i, d in tree.find_n(p, 24)]
            closest = min(d for d, _ in near)
            shares = {}
            for d, name_ in near:  # Each color counts once, by its closest spot.
                shares[name_] = max(shares.get(name_, 0), math.exp((closest - d) / 0.012))
            total = sum(shares.values())
            c = [sum(linear(k)[i] * share for k, share in shares.items()) / total for i in range(3)]
            fine = noise.noise(Vector((p.x * 26, p.y * 3, p.z * 26)))
            return mix(c, [k * 0.8 for k in c], smoothstep(0.05, 0.6, fine) * 0.6)
        paint(o, color)
        return o


# ---------- The kart ----------
def paw_print(place, size, material, thick):
    """A pad and four toes. place(u, v, out) gives a point of the surface."""
    m = lambda u, v, a, b: (Matrix.Translation(place(u * size, v * size, 0)), a * size, b * size)
    for u, v, a, b, lean in ((0, -0.18, 0.3, 0.22, 0), (-0.38, 0.1, 0.105, 0.14, 0.45), (-0.14, 0.27, 0.115, 0.155, 0.12), (0.14, 0.27, 0.115, 0.155, -0.12), (0.38, 0.1, 0.105, 0.14, -0.45)):
        c = Vector(place(u * size, v * size, 0))
        x, y, z = (Vector(place(u * size + i, v * size + j, k)) - c for i, j, k in ((1, 0, 0), (0, 1, 0), (0, 0, 1)))
        turned_ = Matrix((x, y, z)).transposed() @ Matrix.Rotation(lean, 3, 'Z')
        o = ball((0, 0, 0), (a * size, b * size, thick), material, detail=28)
        o.data.transform(Matrix.Translation(c) @ turned_.to_4x4())


def bow(at, size, tilt=0.0):
    """Red behind, a gold edge, pink in front, and a green stone in the middle."""
    def leaf(s, k):
        q = lambda x, y: Vector((x * k, y * k, 0))
        curve = lambda a, b, c: [a * (1 - t) ** 2 + b * 2 * t * (1 - t) + c * t * t for t in (i / 8 for i in range(8))]
        return [(p.x * s, p.y) for p in curve(q(0, -0.06), q(0.16, -0.21), q(0.35, -0.25)) + curve(q(0.35, -0.25), q(0.42, 0), q(0.35, 0.25)) + curve(q(0.35, 0.25), q(0.16, 0.21), q(0, 0.06))]
    place = Matrix.Translation(at) @ Matrix.Rotation(tilt, 4, 'X') @ Matrix.Scale(size, 4)
    made = []
    for s in (-1, 1):
        for k, z0, z1, material, lean in ((1.14, -0.07, 0.0, red, 0.12), (1.02, -0.04, 0.03, gold, 0), (0.9, -0.02, 0.075, ribbon, 0)):
            o = slab([(u, v) for u, v in leaf(s, k)][::s], -z1, -z0, material, 0.02, 3)
            o.data.transform(Matrix.Rotation(s * lean, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'Y'))
            made.append(o)
        made.append(tube([(s * 0.07, 0, 0.075), (s * 0.18, 0.03, 0.082), (s * 0.27, 0.075, 0.075)], 0.014, ribbon, lambda t: 1 - 0.8 * t, around=10))
        made.append(tube([(s * 0.07, -0.02, 0.075), (s * 0.18, -0.045, 0.082), (s * 0.27, -0.09, 0.075)], 0.014, ribbon, lambda t: 1 - 0.8 * t, around=10))
    made += [ball((0, 0, 0.07), (0.095, 0.14, 0.06), gold), ball((0, 0, 0.105), (0.064, 0.105, 0.05), stone), ball((-0.02, 0.045, 0.15), (0.013, 0.022, 0.008), white, detail=14)]
    for o in made:
        o.data.transform(place)


def bone(x, z0, z1, lean):
    """The two knobs lean outwards, so that it reads as a bone from behind and from the side."""
    parts = [tube([(x, 0.72, z0), (x, 0.72, z1)], 0.125, around=28)]
    parts += [ball((x + s * 0.1, 0.72 + s * lean * 0.1, z1 - 0.05), (0.15, 0.15, 0.145), detail=32) for s in (-1, 1)]
    fuse(parts, cream, 0.012, 6, 'bone')


def kart():
    hull = fuse([
        loft([((0, 0.68, -1.82), 0.76, 0.24, 5), ((0, 0.69, -1.6), 0.96, 0.32, 5.5), ((0, 0.7, -0.9), 1.03, 0.34, 6), ((0, 0.7, 0.6), 1.03, 0.34, 6), ((0, 0.7, 1.2), 0.92, 0.34, 5.5), ((0, 0.7, 1.75), 0.84, 0.31, 5), ((0, 0.7, 1.9), 0.66, 0.24, 4.5)]),
        block((0, 0.99, 1.18), (1.62, 0.46, 1.3), r=0.14),
        block((0, 1.3, -1.12), (1.76, 1.2, 0.4), r=0.16),
        *[block((s * 0.9, 1.02, -0.16), (0.32, 0.56, 2.0), r=0.12) for s in (-1, 1)],
    ], hull_paint, 0.018, 5, 'hull')
    carve(hull, [block((0, 1.6, -0.12), (1.5, 1.5, 1.66), r=0.1)])
    light, deep = linear(PINK), linear(0xF272AC)
    paint(hull, lambda p, n: mix(deep, light, smoothstep(0.4, 0.95, p.y)))
    for s in (-1, 1):
        block((s * 0.91, 1.315, -0.16), (0.38, 0.12, 1.78), red, r=0.05)
        # A soft cushion around the kart.
        fuse([ball((s * 1.05, 0.52, z), (0.19, 0.21, 0.25), detail=32) for z in (-0.36, 0.05, 0.46)], cream, 0.013, 3, 'cushion')
        bone(s * 0.5, -1.6, -2.36, s)
        frame = block((s * 0.52, 1.0, 1.8), (0.48, 0.46, 0.26), r=0.09)
        carve(frame, [block((s * 0.52, 1.0, 1.98), (0.33, 0.31, 0.3), r=0.05)])
        fuse([frame], red, 0.012, 3, 'frame')
        block((s * 0.52, 1.0, 1.84), (0.36, 0.34, 0.16), lamp, r=0.06)
        ball((s * 1.2, 0.56, 1.92), (0.24, 0.28, 0.28), cream, detail=36)
    block((0, 0.56, 2.02), (2.4, 0.4, 0.4), red, r=0.17, shape=lambda x, y, z: (x, y, z - 0.09 * x * x))
    bow((0, 0.6, 2.27), 1.15)
    fuse([block((0, 1.36, -0.78), (1.1, 0.96, 0.22), r=0.1), block((0, 0.96, -0.4), (1.16, 0.22, 0.9), r=0.1)], seat, 0.025, 3, 'seat')
    block((0, 1.15, 0.74), (1.44, 0.28, 0.24), dark, r=0.1)
    # Her paw on the hood, on the back and on the wheels.
    turn([(-0.05, 0), (-0.05, 0.56), (0.022, 0.56), (0.034, 0.545), (0.034, 0.5), (0.026, 0.49), (0.026, 0)], red, (0, 1.215, 1.24), 'y', 72)
    turn([(0, 0), (0.0, 0.492), (0.032, 0.49), (0.034, 0.48), (0.034, 0)], cream, (0, 1.215, 1.24), 'y', 72)
    paw_print(lambda u, v, out: (u, 1.25 + out, 1.235 - v), 0.78, print_, 0.022)
    paw_print(lambda u, v, out: (-u, 1.36 + v, -1.315 - out), 0.95, cream, 0.075)
    block((0, 1.98, -1.72), (2.5, 0.15, 0.68), red, r=0.07, rot=(-0.1, 0, 0), shape=lambda x, y, z: (x, y * (1 if z > 0 else 0.7), z))
    for s in (-1, 1):
        block((s * 0.78, 1.46, -1.56), (0.18, 1.02, 0.34), red, r=0.06, rot=(0.12, 0, 0))


def wheels():
    for x, z, r in ((1.25, 1.15, 0.5), (1.3, -1.15, 0.6)):
        for s in (-1, 1):
            at, w = (s * x, r, z), 0.24
            turn([(-w * 0.8, r * 0.6), (-w, r * 0.74), (-w, r * 0.88), (-w * 0.8, r * 0.95), (-w * 0.3, r * 0.965), (w * 0.3, r * 0.965), (w * 0.8, r * 0.95), (w, r * 0.88), (w, r * 0.74), (w * 0.8, r * 0.6)], rubber, at, around=72)
            for k in range(9):
                o = block((0, r * 0.955, 0), (w * 1.9, r * 0.1, r * 0.22), tread, r=0.03, steps=3)
                o.data.transform(Matrix.Translation(at) @ Matrix.Rotation(2 * math.pi * k / 9, 4, 'X'))
            out = lambda d: s * d * w
            turn([(out(0.5), 0), (out(0.98), 0), (out(0.98), r * 0.56), (out(1.07), r * 0.62), (out(1.07), r * 0.7), (out(0.96), r * 0.75), (out(0.5), r * 0.75)], cream, at)
            paw_print(lambda u, v, o, at=at, s=s: (at[0] + s * (w * 0.99 + o), at[1] + v, at[2] - s * u), r * 1.18, red, 0.045)
        tube([(-x + 0.1, r, z), (x - 0.1, r, z)], 0.07, dark)


# ---------- The dog ----------
def head():
    fur = Fur()
    fur.ball(h(0, 0, 0), (0.7, 0.66, 0.6), CREAM)
    # A short snout, with a caramel beard under it.
    for s in (-1, 1):
        fur.ball(h(s * 0.12, -0.2, 0.63), (0.165, 0.125, 0.145), WHITE)
        fur.ball(h(s * 0.3, -0.02, 0.47), (0.215, 0.235, 0.14), CARAMEL)  # Around the eyes.
    fur.ball(h(0, -0.06, 0.6), (0.12, 0.13, 0.12), WHITE)
    for x, to, size in ((0, 0, 0.62), (-0.13, -0.17, 0.58), (0.13, 0.17, 0.58)):
        fur.lock([h(x, -0.3, 0.48), h(x * 1.2, -0.48, 0.57), h(to, -0.2 - size, 0.5)], 0.13, CARAMEL)
    for s in (-1, 1):
        L = lambda color, r, *points, **more: fur.lock([h(s * x, y, z) for x, y, z in points], r, color, **more)
        # A long moustache.
        L(WHITE, 0.115, (0.05, -0.16, 0.7), (0.24, -0.27, 0.74), (0.34, -0.56, 0.67), (0.3, -0.84, 0.58))
        L(CREAM, 0.13, (0.14, -0.14, 0.66), (0.39, -0.27, 0.63), (0.49, -0.55, 0.56), (0.47, -0.8, 0.48))
        L(HONEY, 0.125, (0.4, -0.16, 0.5), (0.57, -0.32, 0.43), (0.62, -0.56, 0.39), (0.58, -0.8, 0.34))
        # The hair of the forehead goes up to the bow.
        for color, x, y, z, size in ((WHITE, 0.068, 0.12, 0.625, 0.07), (CREAM, 0.255, 0.245, 0.58, 0.092), (HONEY, 0.495, 0.21, 0.425, 0.105)):
            fur.ball(h(s * x, y, z), size, color)  # Round ends.
        L(WHITE, 0.095, (0.065, 0.1, 0.62), (0.08, 0.36, 0.57), (0.03, 0.66, 0.36), sway=0.01)
        L(CREAM, 0.125, (0.25, 0.23, 0.58), (0.24, 0.46, 0.48), (0.05, 0.7, 0.28), sway=0.01)
        L(HONEY, 0.145, (0.49, 0.2, 0.43), (0.42, 0.48, 0.32), (0.08, 0.72, 0.2), sway=0.01)
        # The ears fall like curtains.
        for color, r, z, x, y in ((CREAM, 0.165, 0.27, 0.8, -0.68), (HONEY, 0.17, 0.12, 0.88, -0.78), (CREAM, 0.17, -0.04, 0.9, -0.72), (SHADOW, 0.16, -0.19, 0.86, -0.78), (CREAM, 0.16, -0.32, 0.78, -0.7)):
            L(color, r, (0.38, 0.5, z * 0.7), (x - 0.14, 0.28, z), (x, -0.2, z * 1.1), (x - 0.02, y * 0.75, z * 1.15), (x - 0.06, y, z * 1.12), sway=0.04)
        # The topknot opens like a fountain.
        L(CREAM, 0.185, (0, 0.62, 0.2), (0.13, 0.94, 0.17), (0.38, 1.0, 0.1), (0.6, 0.66, 0.05))
        L(HONEY, 0.18, (0, 0.62, 0.14), (0.1, 1.0, 0.04), (0.33, 1.05, -0.12), (0.54, 0.64, -0.26))
        L(CREAM, 0.17, (0, 0.62, 0.1), (0.06, 1.04, -0.05), (0.18, 1.06, -0.3), (0.3, 0.58, -0.5))
    fur.lock([h(0, 0.62, 0.16), h(0, 1.03, 0.06), h(0, 1.08, -0.24), h(0, 0.62, -0.56)], 0.19, HONEY)
    for i in range(7):  # The nape.
        x = -0.6 + 0.2 * i
        fur.lock([h(x * 0.6, 0.5, -0.36), h(x, 0.1, -0.6 + 0.35 * x * x), h(x * 1.08, -0.35, -0.6 + 0.35 * x * x), h(x * 1.08, -0.72, -0.48 + 0.3 * x * x)], 0.15, (CREAM, HONEY)[i % 2], sway=0.04)
    fur.melt('mane')

    ball(h(0, -0.335, 0.655), (0.125, 0.09, 0.09), mouth)
    ball(h(0, -0.365, 0.71), (0.078, 0.055, 0.075), tongue)
    ball(h(0, -0.095, 0.765), (0.115, 0.085, 0.075), black)
    ball(h(-0.03, -0.045, 0.822), (0.034, 0.014, 0.012), white, rot=(-0.6, 0, 0), detail=14)
    for s in (-1, 1):
        ball(h(s * 0.285, 0.045, 0.555), (0.165, 0.175, 0.1), white, detail=44)
        ball(h(s * 0.272, 0.04, 0.592), (0.143, 0.156, 0.09), black, detail=44)
        ball(h(s * 0.272 + 0.045, 0.098, 0.674), (0.038, 0.045, 0.016), white, detail=20)
        ball(h(s * 0.272 - 0.045, -0.005, 0.676), (0.018, 0.022, 0.01), white, detail=16)
    bow(h(0, 0.72, 0.45), 0.84, 0.12)


def body():
    fur = Fur()
    fur.ball(seat_(0, 0.55, 0), (0.6, 0.64, 0.48), CREAM)
    fur.ball((0, 1.06, -0.18), (0.58, 0.28, 0.48), CREAM)
    for s in (-1, 1):
        fur.parts.append(tube([(s * 0.26, 1.02, 0), (s * 0.34, 1.12, 0.32), (s * 0.34, 0.98, 0.52)], 0.2, around=18))
    for x, y in ((0, 0.98), (-0.22, 0.92), (0.22, 0.92), (-0.11, 0.72), (0.11, 0.72), (0, 0.52), (-0.24, 0.55), (0.24, 0.55)):
        fur.lock([seat_(x, y + 0.1, 0.34), seat_(x * 1.1, y - 0.08, 0.52), seat_(x * 1.2, y - 0.34, 0.49)], 0.14, HONEY if x == 0 and y < 0.9 else CREAM)
    # Long fur on the arms down to the elbow, and caramel paws.
    def sleeve(to, s):
        to.ball((s * 0.52, 1.64, -0.28), (0.25, 0.25, 0.25), CREAM)
        to.parts.append(tube([(s * 0.52, 1.64, -0.28), (s * 0.76, 1.44, -0.08), (s * 0.68, 1.4, 0.14)], 0.19, around=24))
        for k, (x, y, z) in enumerate(((0.62, 1.7, -0.36), (0.68, 1.66, -0.16), (0.74, 1.5, -0.02), (0.7, 1.46, 0.08))):
            to.lock([(s * x, y, z), (s * (x + 0.13), y - 0.12, z + 0.06), (s * (x + 0.08), y - 0.3, z + 0.12)], 0.1, (CREAM, HONEY)[k % 2])
    sleeve(fur, 1)
    right = Fur()
    sleeve(right, -1)
    belongs(right.melt('right sleeve'), 'arm')
    fur.melt('trunk')
    for s in (-1, 1):
        belongs(tube([(s * 0.72, 1.42, 0.05), (s * 0.66, 1.4, 0.18), (s * 0.5, 1.45, 0.4)], 0.145, skin, around=24), side(s))
        hand(s, paws, (-0.85, 0, 0.85), 0.085, 0.15)
        fuse([ball((s * 0.34, 0.9, 0.66), (0.19, 0.15, 0.2)), *[ball((s * 0.34 + x, 0.86, 0.82), (0.075, 0.08, 0.08), detail=18) for x in (-0.11, 0, 0.11)]], paws, 0.014, 3, 'foot')
    steering_wheel(dark, metal, red)


def tail():
    """A plume that curls up behind the seat. It is darker than the hair, so that it shows in front of it."""
    fur = Fur()
    path = [seat_(0, 0.8, -0.72), seat_(0.02, 1.3, -0.9), seat_(0.08, 1.74, -1.0), seat_(0.2, 2.0, -0.9)]
    line = smooth_line(path, 8)
    fur.parts.append(tube(path, 0.15, around=24))
    fur.spots += [(p, 0.15, HONEY) for p in line]
    for i in range(5):
        a = line[int((0.42 + i * 0.13) * (len(line) - 1))]
        long = 0.42 - 0.025 * i
        for s in (-1, 1):
            fur.lock([a + Vector((s * 0.02, 0.04, -0.06)), a + Vector((s * 0.2, 0.02, -0.12)), a + Vector((s * 0.34, -long * 0.45, -0.12)), a + Vector((s * 0.32, -long, -0.08))], 0.12, (SHADOW, HONEY)[i % 2], sway=0.015, strands=4)
    tip = line[-1]
    for x, color in ((-0.16, WHITE), (0.0, WHITE), (0.16, WHITE)):
        fur.lock([tip + Vector((-0.06, -0.06, 0)), tip + Vector((x * 0.6, 0.1, -0.06)), tip + Vector((x * 1.5, 0.02, -0.18)), tip + Vector((x * 1.7, -0.22, -0.2))], 0.12, color, sway=0.015, strands=4)
    fur.melt('tail')


def raised_arm():
    # It hangs from the shoulder. The game brings it to the kart and swings it.
    at = lambda x, y, z: (AWAY + x, y, z)
    fur = Fur()
    fur.ball(at(0, 0, 0), 0.23, CREAM)
    fur.parts.append(tube([at(0, 0, 0), at(-0.03, -0.3, 0.02), at(-0.02, -0.5, 0.04)], 0.185, around=24))
    for k, (x, y, z) in enumerate(((0.1, -0.1, 0.1), (-0.12, -0.12, 0.08), (0.12, -0.14, -0.08), (-0.1, -0.12, -0.1), (0, -0.1, 0.14), (0, -0.12, -0.14))):
        fur.lock([at(x * 0.7, y, z * 0.7), at(x * 1.7, y - 0.2, z * 1.7), at(x * 1.5, y - 0.44, z * 1.5)], 0.1, (CREAM, HONEY)[k % 2])
    fur.melt('raised sleeve')
    tube([at(-0.02, -0.4, 0.03), at(0, -0.78, 0.05)], 0.145, skin, around=24)
    fuse([ball(at(0, -0.86, 0.06), (0.2, 0.19, 0.16)), *[ball(at(x, -1.0 - 0.03 * (x == 0), 0.08), (0.085, 0.1, 0.09)) for x in (-0.13, 0, 0.13)]], paws, 0.013, 4, 'raised paw')


def socket():
    flag_socket(dark)


if __name__ == '__main__':
    run('nutella', materials, [(kart, 'kart'), (wheels, 'wheels'), (head, 'head'), (body, 'body'), (tail, 'kart'), (raised_arm, 'raised'), (socket, 'kart')])
