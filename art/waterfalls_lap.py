"""The cliff road and the river. After the far copy of citadel.py:
blender -b -P art/waterfalls_lap.py -- folder"""
import os, sys
sys.path.append(os.path.dirname(__file__))
from lap import *

folder = sys.argv[sys.argv.index('--') + 1]
lap = Lap(folder, 'waterfalls', 19, -60)
lap.bring('citadel')
rng = random.Random(923)
U = rng.uniform
tiles = [C(v) for v in (0x506690, 0x566C96, 0x536993, 0x4C638A)]
def asphalt(r, c):
    # The road darkens little by little toward the water that falls on it, near the ring 107.
    damp = max(0, 1 - abs(r - 107) / (9 + 2 * math.sin(c * 1.9)))
    return tiles[(r // 6 + c // 3 * 3) % 4] * (1 - .62 * damp)


lap.ribbon([(d, 0, False) for d in np.linspace(-19, 19, 16)], asphalt)
for side, edge in lap.width.items():
    def strip(profile, colors):
        offsets = [(side * d, y, False) for d, y in profile]
        lap.ribbon(offsets[::side], lambda r, c: C(colors(r, c if side > 0 else len(profile) - 2 - c)))

    strip([(19, 0), (19.12, .1), (20, .1), (20.15, -.03)], lambda r, c: 0xF4FCFF if r % 4 < 2 else 0x17BEAE)
    strip([(20.15 + (edge - 20.15) * t, -.03) for t in np.linspace(0, 1, 5)], lambda r, c: 0x50AA59 if r % 12 < 6 else 0x48A557)
    strip([(edge + d, h) for d, h in [(0, -.04), (0, .98), (.1, 1.1), (.15, 1.29), (.95, 1.29), (1.1, 1.1), (1.1, -.6), (1, -.8), (1, -2.8), (0, -3.2)]],
          lambda r, c: (0xECC17E, 0xFFF1CE, 0xEDAB40, 0xFFCD73, 0xFFF1CE, 0xF3DAB0, 0xC88B46, 0xDBAE7A, 0xB57C4D)[c])
    rail = lap.pos + lap.right * (side * (edge + .65))[:, None]
    for i in range(0, lap.n, 10):
        tangent = rail[(i + 1) % lap.n] - rail[i - 1]
        lap.put('lantern', *rail[i], yaw=math.atan2(-tangent[0], -tangent[2]))
for i in range(8, lap.n - 6, 8):
    lap.ribbon([(-.24, .03, False), (.24, .03, False)], lambda r, c: C(0xFFDA50), i, i + 4, paint=True)
lap.start(0xFFFFFF, 0x193554)

# Local coordinates at the lip, in meters right, up and ahead.
origin = lap.spot(160, 0, 0)
right = lap.right[107]
ahead = np.array([right[2], 0, -right[0]])
yaw = math.atan2(-right[2], right[0])


def local(d, h, f):
    return origin + right * d + [0, h, 0] + ahead * f


def stone(at, size, color, angle=0, bevel=.28, slope=0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2)
    for v in bm.verts:
        v.co.x *= 1 - slope * v.co.y
        v.co.y += slope * v.co.z * .65
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, profile=.5, affect='EDGES')
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.verts.index_update()
    points = np.array([v.co for v in bm.verts]) * np.array(size) / 2
    points = points @ np.array(Matrix.Rotation(angle, 3, 'Y')).T + at
    # Moss marks the walkable tops of the terraces and gardens.
    lap.ground.add(points, [[v.index for v in face.verts] for face in bm.faces], C(color), int(sector(at[0], at[2])), top=color == moss)
    bm.free()


clay = [0xBF804F, 0xDA955A, 0xB97849, 0xDFA463]
moss, wet = 0x55B64F, 0x376475


def rock(d, h, f, w, tall, depth, color=None, bevel=.36, slope=.09):
    stone(local(d, h, f), (w, tall, depth), color or rng.choice(clay), yaw, bevel, slope)


def terrace(d, f, w, depth, top):
    rock(d, (top - 62) / 2, f, w, top + 59, depth, 0xBA774B, .09, 0)
    rock(d, top - 1.6, f, w + .6, 3.2, depth + .6, moss, .12, 0)


# The right pier has only a narrow gap before the return road.
terrace(-99, 38, 128, 44, 40)
terrace(-109, -24, 76, 80, 13)
terrace(-94, 5, 50, 26, 36)
rock(-92, 27, 10, 62, 19, 18, 0xBA774B, .12, 0)
rock(-48, 34, 11, 33, 5, 17, wet, .1, 0)
rock(-25, 29, 40, 18, 20, 14, slope=0)
rock(-51, 8, 25, 43, 55, 34, slope=0)
# The vault runs continuously between the two piers. Each course curls back into the next.
rock(0, 32, 21, 72, 10, 34, 0xBD8253, .24, 0)
rock(-53, 19, 26, 47, 42, 38, slope=0)
for j in range(5):
    rows = []
    for a in np.linspace(0, math.pi, 49):
        ridge = .8*math.sin(7*a+j) + .45*math.sin(15*a-2*j)
        row = []
        for df, bulge in [(-6, 5), (-6.2, 2), (-5, .6), (-3, 0), (2, 0), (4, .45), (5, 2), (5, 6)]:
            radius = 31 + bulge + .6*ridge
            row.append(local(3 - radius*math.cos(a), 7 + (16 + bulge + ridge)*math.sin(a)**.76,
                             10 + 7*j + df + 1.3*math.sin(4*a+j)))
        rows.append(row)
    lap.grid(np.array(rows), lambda i, k: C(clay[(j+1)%4]) * (.78 if k in (0, 6) else 1), lambda i: 101)

# Low on the shared ridge only a few metres separate the two barriers.
for f in range(-87, 42, 8):
    center = np.interp(f, [-87,-60,-40,-20,0,40], [39,34.6,33.5,33.6,35,35])
    high = 17 + 12*math.sin(.048*f+2) + .08*(f+87)
    rock(center, -8, f, 2.2, 34, 12, bevel=.55, slope=.025)
    for j in range(13, max(13, int(high))+1, 6):
        rock(center, j, f, U(6, 10), 9, 12, bevel=.63, slope=.15)
        if j == 13 or j+6 > high:
            rock(center, j+3, f, 11, 2.7, 13, moss, .65)
    if f%16 == 9:
        lap.put('tree', *local(center, j+3.7, f), .8)
for f in range(7, 45, 8):
    for j in range(5):
        rock(-34, j*6, f, 11, 9, 13, bevel=.68)
for d in range(-75, 36, 5):
    rock(d, 34, 5, 7, 5, 8, wet, .62)
    if d > -25 or d%3 == 0:
        rock(d, U(35, 37), U(1, 4), U(3, 6), U(2, 4), 6, 0x204961, .7)
for d in range(-153, -122, 10):
    for f in range(-6, 57, 13):
        rock(d, 37, f, 35, U(120, 195), 35, bevel=.77, slope=.34)
rock(-122, 42, 10, 16, 24, 18, wet)
for f in (0, 20):
    rock(-123, 46, f, 15, 28, 9)
    rock(-123, 60, f, 14, 3, 9, moss)

# The two banks frame the outlet under the road.
rock(-17, -39, -147, 112, 57, 33, slope=0)
rock(6, -39, -59, 70, 57, 86, slope=0)
rock(-47, -40, -66, 46, 54, 142, slope=0)
rock(6, -40, -116, 70, 54, 34, slope=0)
for f in range(-131, -50, 6):
    rock(-69, -12, f, 9, 11, 9, wet)
for f in range(-98, 3, 7):
    rock(-24, -12, f, 6, 8, 9, wet)
for f in range(-119, -61, 13):
    rock(-76, -24, f, 20, 55, 18)
    rock(-76, 3, f, 21, 4, 18, moss)
    lap.put('tree', *local(-76, 4.7, f), U(.8, 1.2))
for d in range(-62, 42, 8):
    rock(d, -12, -132, 11, 7, 7, wet)
    if d > -23:
        rock(d, -12, -100, 11, 7, 7, wet)
for f in range(-50, 2, 7):
    rock(-69, -10, f, 10, 13, 9, wet)
    rock(-69, -4, f, 9, 3, 9, moss)
for f in (-127, -105):
    for d in (-22, 34):
        rock(d, -9, f, 5, 13, 5, 0xF5DCB2, .16, 0)
        rock(d, -4, f, 7, 2, 7, 0xE8AF51, .18, 0)


# The first texture coordinate follows the current. Shorter waves move more slowly.
def flow(name, rows, length, tint=0xFFFFFF, phase=0):
    pile = lap.shining.setdefault(name, Pile())
    pts, uv, faces = [], [], []
    for i, (a, b) in enumerate(rows):
        if i:
            phase += np.linalg.norm(np.asarray(a) - rows[i-1][0]) / length
            k = 2*i
            faces.extend([(k-2, k-1, k), (k, k-1, k+1)])
        pts.extend((a, b))
        uv.extend([(phase, 0), (phase, 1)])
    pile.add(pts, faces, C(tint), 0, np.array(uv, 'f')[np.ravel(faces)])


def across(a, b, h, f):
    return local(a, h, f), local(b, h, f)


def along(d, h, a, b):
    return local(d, h, a), local(d, h, b)


flow('river', [along(d, h, 3, 17) for d, h in [(-125, 55), (-114, 54), (-111, 52), (-108, 47), (-105, 42), (-101, 41.5), (-77, 41)]], 15)
for f in (2, 18):
    rock(-84, 39, f, 47, 4, 2, 0xE6B269, .12, 0)
    rock(-84, 41, f, 47, .6, 2.4, 0xFFF3CE, .14, 0)
# A continuous rapid rolls out of the canal. Boulders divide it into rounded lobes.
flow('river', [across(-78, 34, h, f) for h, f in [(41, 18), (41, 10), (40, 5), (37, 2), (35, 1)]], 18)


def cascade(rows, length, phase):
    # Cross sections include the sides that turn back into the cliff.
    points, faces, colors, uv = [], [], [], []
    steps = 16
    for i, (x, h, f, width, depth) in enumerate(rows):
        if i:
            phase += math.hypot(h-rows[i-1][1], f-rows[i-1][2])/length
        for j in range(steps+1):
            a = math.pi*(j/steps-.5)
            k = len(points)
            points.append(local(x+width*.5*math.sin(a), h, f-depth*math.cos(a)))
            uv.append((phase, j/steps))
            if i and j:
                faces.extend([(k-steps-2, k-steps-1, k), (k-steps-2, k, k-1)])
                colors.extend([C(0xFFFFFF)*(.36+.64*math.cos(a))]*2)
    lap.shining.setdefault('fall', Pile()).add(points, faces, colors, 0, np.array(uv, 'f')[np.ravel(faces)])


for a, b, reach in [(-78,-69,11), (-70,-64,15), (-65,-53,12), (-54,-46,16), (-47,-41,10), (-42,-31,14), (-32,-24,11)]:
    crest = U(39, 42)
    rows = [((a+b)/2, 41, 10, b-a, 0)]
    for t in np.linspace(0, 1, 22):
        rows.append(((a+b)/2 + .6*math.sin(5*t+a), crest-(crest+13)*t*t, 5-reach*t,
                     (b-a)*(1+.08*math.cos(t*7)), 3 + 2*t))
    cascade(rows, 31, U(0, 1))
    rock(a, 39, 4, 5, 5, 7, 0x194562, .66)
    for j in range(4):
        x = U(a,b)
        rock(x, -11, 1-reach, 6, U(4,8), 7, 0xCCFAFF, .86)
        flow('spray', [across(x-r, x+r, y, -reach-3) for r,y in [(5,-12),(7,-5),(4,U(0,6))]], 12, phase=U(0,1))
flow('river', [across(-77 if f == 4 else -69, -23, -12, f) for f in (4, -100, -132)], 9)
flow('river', [along(d, -12, -132, -100) for d in (-23, 41)], 10)
flow('fall', [along(41 + t*8, -12 - 55*t*t, -132, -100) for t in np.linspace(0, 1, 14)], 24)
for i in range(18):
    a = -25 + 3.2*i
    width = U(2.2, 3.6)
    rng.random()  # Keep the seeded placement of the tongues and the gardens.
    tip = U(7, 17)
    rows = [(a, 41, 9, width*1.45, 0)]
    for t in np.linspace(0, 1, 10):
        rows.append((a, 40-tip*t*t, 5-3.4*t, width*(1.5-1.3*t), 1.65-t))
    cascade(rows, 16, U(0, 1))

# Two curtains fall one in front of the other over the whole opening. The gaps between their threads let the road show, so the threads
# themselves can be strong. The color is how solid the water is: full at the lip and in front of the piers, open only over the road.
def curtain(name, reach, tile, length, strength, phase):
    pile = lap.shining.setdefault(name, Pile())
    heights = np.concatenate([np.linspace(39, 12, 16), np.linspace(10, -.1, 10)])
    sides = np.linspace(-29, 35, 17)
    middle = np.interp(np.abs(sides - 3), [13, 23], [0, 1])
    points, uv, faces, solid = [], [], [], []
    for i, h in enumerate(heights):
        if i:
            phase += (heights[i-1] - h) / length
        out = 3 - reach * math.sqrt((40 - h) / 40)
        thin = np.interp(h, [0, 1.6, 13, 25, 39], [1, .5, .46, .85, 1])
        for j, d in enumerate(sides):
            k = len(points)
            points.append(local(d, h, out))
            uv.append((phase, d / tile))
            solid.append((thin + (1 - thin) * middle[j]) * strength)
            if i and j:
                faces.extend([(k-18, k-17, k), (k-18, k, k-1)])
    colors = [C(0xFFFFFF) * np.mean([solid[k] for k in face]) for face in faces]
    pile.add(points, faces, colors, 0, np.array(uv, 'f')[np.ravel(faces)])


# Foam lies on the road where the water lands, and a low cloud of it stands behind. Both fade at their edges.
def foam(rows, tile):
    pile = lap.shining.setdefault('foam', Pile())
    points, uv, faces, colors, phase = [], [], [], [], 0
    for i, (h, f, solid) in enumerate(rows):
        if i:
            phase += math.hypot(h - rows[i-1][0], f - rows[i-1][1]) / tile
        for d in (-29, 35):
            points.append(local(d, h, f))
            uv.append((phase, d / tile))
        if i:
            k = 2 * i
            faces.extend([(k-2, k-1, k), (k, k-1, k+1)])
            colors.extend([C(0xFFFFFF) * (solid + rows[i-1][2]) / 2] * 2)
    pile.add(points, faces, colors, 0, np.array(uv, 'f')[np.ravel(faces)])


ease = np.linspace(0, 1, 15)
foam([(.09, -8 + 9*t, math.sin(math.pi*t)**.6) for t in ease], 27)
for f, tall, tile in [(-4.6, 1.5, 19), (-1.9, 2.3, 24)]:
    foam([(tall*t, f - .5*t, .95*(1 - t)**.8) for t in ease], tile)
curtain('veil', 5, 31, 34, .85, 0)
curtain('front', 7.5, 43, 47, 1, .37)
for z in range(-700, 700, 140):
    flow('mist', [((x, -42, z), (x, -42, z+140)) for x in (-700, 700)], 140)

# The drum of the palace stands on the far bank of the canal.
rock(0, 38, 28, 70, 5, 22, moss, .12, 0)
for d, f, size, kind in [(-102, 32, 1, 'spire'), (-81, 35, 1, 'palace'), (-56, 30, 1, 'turret'),
                         (-39, 38, 1.3, 'spire'), (-22, 27, .86, 'turret'), (-2, 28, 1.08, 'palace'),
                         (18, 29, .94, 'turret'), (29, 25, 1.15, 'spire')]:
    lap.put(kind, *local(d, 40, f), size)
for d in (-97, -72):
    lap.put('arcade', *local(d, 40, 10), yaw=yaw)
for d, f, size, kind in [(-112, -29, 1.32, 'palace'), (-82, -30, 1, 'spire'), (-91, -52, .9, 'turret')]:
    lap.put(kind, *local(d, 13, f), size)
for d in range(-112, 29, 7):
    if -14 < d < 10:
        continue
    lap.put('tree', *local(d, 40, 21), U(.45, .8))
for d in (-132, -76):
    for f in range(-59, -10, 8):
        lap.put('tree', *local(d, 13, f), U(.7, 1.2))
for d in (-22, 34):
    lap.put('arcade', *local(d, -9, -116), (1, 1, 1.1), yaw)
for f in range(-52, -5, 9):
    for j in range(4):
        rock(-72, -6+j*5, f, 7, 7, 11)
    rock(-72, 12, f, 8, 3, 10, moss)
for f in range(-95, -7, 6):
    lap.put('tree', *local(-29, -2.5, f), 1.08 + .25 * math.cos(f))
    rock(-29, -8, f, 6, 12, 8, moss)

# Each garden fits in a circle clear of both edges, including the road on the other side of a bend.
gardens, garden_heights = [], []


def garden(x, z, radius, top, kind):
    if lap.around(x, z)[0] < radius + 2 or any(math.hypot(x - a, z - b) < radius + r for a, b, r in gardens):
        return
    garden_heights.append(top)
    gardens.append((x, z, radius))
    angle = U(0, 6.28)
    size = radius * 1.41
    stone((x, (top-63)/2, z), (size, top+60, size), rng.choice(clay), angle, .18)
    stone((x, top-1.8, z), (size, 3.6, size), moss, angle, .24)
    if radius > 16:
        for side in (-1, 1):
            for j in (-1, 0, 1):
                dx, dz = side*.46*size, j*.3*size
                at = np.array(Matrix.Rotation(angle, 3, 'Y')) @ [dx, 0, dz] + [x, 0, z]
                stone(at + [0, top-18, 0], (size*.32, 31, size*.39), rng.choice(clay), angle, .5, .08)
    if kind:
        scale = min(radius / 20, 1.45) if kind == 'palace' else min(radius / 11, 1.2)
        lap.put(kind, x, top - .1, z, scale, angle)
    for k in range(5 if radius > 14 else 3):
        a = angle + k*2.4
        lap.put('tree', x+.55*radius*math.cos(a), top, z+.55*radius*math.sin(a), min(radius/8, U(.62, 1.25)), a)


for s, side, radius, top, kind in [
        (266, -1, 31, 13, 'palace'), (320, -1, 18, 6, 'spire'), (514, 1, 10, 1, None),
        (765, -1, 32, 15, 'palace'), (835, -1, 23, 5, 'turret'), (910, -1, 22, 8, 'spire'),
        (1000, -1, 16, 3, None), (1520, -1, 17, 4, 'turret'), (1580, -1, 32, 22, 'palace'),
        (1670, -1, 24, 12, 'spire'), (1810, -1, 36, 7, 'palace'), (1930, -1, 23, 10, 'turret'),
        (2030, -1, 32, 17, 'palace'), (28, -1, 19, 7, 'spire')]:
    i = round(s/lap.step)
    x, _, z = lap.spot(s, side*(lap.width[side][i]+radius+6))
    garden(x, z, radius, top, kind)
for i in range(0, lap.n, 10):
    for side in (-1, 1):
        for radius in (14, 8, 5):
            x, _, z = lap.spot(i*lap.step, side*(lap.width[side][i]+radius+3))
            offset = np.array([x, 0, z])-origin
            if -185 < offset @ right < 58 and -156 < offset @ ahead < 76:
                continue
            grove = 620 < i*lap.step < 780 or 1000 < i*lap.step < 1460
            garden(x, z, radius, U(-3, 3), None if grove or radius < 12 else rng.choice(['turret', 'spire', None]))
for k in range(24):
    a = k*math.pi/12
    garden(316*math.cos(a), 375*math.sin(a), U(30, 45), U(9, 46), rng.choice(['palace', 'spire', 'turret', None]))

# Small groups leave open views between the gardens.
def petal(at, size, color):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1)
    bm.verts.index_update()
    points = np.array([v.co for v in bm.verts])*size + at
    lap.ground.add(points, [[v.index for v in f.verts] for f in bm.faces], C(color), int(sector(at[0], at[2])))
    bm.free()


for d in (-25, -20, 22, 26, 30):
    h = 23 - (d/10)**2
    rock(d, h, 5, 9, 2.7, 7, moss, .66)
    for i in range(7):
        x = d + U(-3, 3)
        for k in range(rng.randrange(3, 10)):
            petal(local(x+.22*math.sin(k), h-k*.62, 2), (.54,.86,.46), 0x56B443 if k%2 else 0x24854C)
for i, (x,z,r) in enumerate(gardens):
    if r < 8 or i%3:
        continue
    _, nearest = lap.around(x,z)
    delta = lap.pos[nearest] - [x,0,z]
    angle = math.atan2(delta[0],delta[2])
    top = garden_heights[i]
    for j in range(9):
        a = angle + (j-4)*.14
        point = np.array([x,top,z]) + r*.61*np.array([math.sin(a),0,math.cos(a)])
        petal(point, (2,1.64,2), 0x259B57)
        for k in range(3):
            flower = point + [U(-.7,.7),U(1.36,1.8),U(-.7,.7)]
            petal(flower, (.56,.49,.56), 0xFF7183 if i%2 else 0xFFDB48)
    if r > 14:
        rail = np.array([x,top+1,z]) + r*.47*np.array([math.sin(angle),0,math.cos(angle)])
        stone(rail+[0,1,0], (13,.54,.8), 0xFFCC62, angle)
        for j in range(-6,7,2):
            stone(rail+j*np.array([math.cos(angle),0,-math.sin(angle)]), (.75,2.2,.75), 0xFFFAD9, angle)

for s in (367, 1250):
    x, _, z = lap.spot(s, -94)
    for h, w, color in [(24,14,0x196875),(26,21,0xFFE1AB),(27,22,moss)]:
        stone((x,h,z), (w,2,w*.65), color, bevel=.65)
    lap.put('turret', x, 28,z,.64)
    for dx in (-7,7):
        lap.put('tree',x+dx,28,z,.85)

# Set the posts beyond the barriers, with the banner centered between them.
left, right_edge = (-lap.width[-1][2]-3, lap.width[1][2]+3)
for d in (left, right_edge):
    lap.put('portal', *lap.spot(3, d, -.4))
cell = (right_edge-left)/14
for k in range(28):
    lap.put('brick', *lap.spot(3, left+(k%14+.5)*cell, 11.6+k//14*1.3), (cell/3.7, 1, 1),
            math.atan2(-lap.right[2, 2], lap.right[2, 0]), tint=0xFFFFFF if (k+k//14)%2 else 0x193554)

lap.finish('waterfalls-things', (.84, .94, 1), 1.02, (1, .94, .82), 3, upright=True, buried=.09, darkest=.42,
           bounce=((.54, .81, 1), 1.3))
