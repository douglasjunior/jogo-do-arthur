"""Terraced gardens around the town, after the far copy of town.
SAMPLES=32 blender -b -P art/mushrooms_lap.py -- folder"""
import os, sys
from math import sin, cos, atan2, hypot, tau
sys.path.append(os.path.dirname(__file__))
from lap import *
from shade import PAD

folder = sys.argv[sys.argv.index('--') + 1]
lap = Lap(folder, 'mushrooms', 19, -3)
lap.bring('town')
# Three slightly longer strips leave room for the meadow and hill side by side below them.
atlas = lap.atlas
atlas.rows = 3
atlas.span = math.ceil(lap.n/atlas.rows)
atlas.along = round(atlas.span*lap.step/.15)
atlas.width, atlas.height = atlas.along+2*PAD, atlas.rows*atlas.pitch
luck = random.Random(52)
put = lap.put
tiles = [C(c) for c in (0x534E65, 0x565167, 0x514B61, 0x554F64)]
lap.ribbon([(d, 0, False) for d in np.linspace(-19, 19, 16)], lambda i, j: tiles[(i//7+j//3*3)%4])
for side, edge in lap.width.items():
    def strip(profile, color):
        offsets = [(side*d, y, False) for d, y in profile]
        lap.ribbon(offsets[::side], lambda i, j: C(color(i, j if side > 0 else len(profile)-2-j)))

    strip([(19, 0), (19.13, .13), (20.26, .13), (20.4, -.03)], lambda i, j: 0xFFF2D5 if i%4 < 2 else 0xFF5151)
    strip([(20.4+(edge-20.4)*t, -.03) for t in np.linspace(0, 1, 4)], lambda i, j: 0x86C636 if i%16 < 8 else 0x79BE36)
    strip([(edge+d, h) for d, h in [(0, -.04), (0, .61), (.2, .8), (2, .8), (2.2, .6), (2.2, -6)]],
          lambda i, j: (0xA04E24, 0xEB923B, 0xFFC35B, 0xCD8035, 0x62B537)[j])
    # Follow the length of the fence itself, including the short inside of a hairpin.
    line = lap.pos + lap.right*(side*(edge+1.25))[:, None]
    delta = np.roll(line, -1, 0)-line
    along = np.r_[0, np.cumsum(np.linalg.norm(delta, axis=1))]
    pairs = round(along[-1]/6.2)
    for n in range(pairs*2):
        distance = n*along[-1]/(pairs*2)
        i = np.searchsorted(along, distance, 'right')-1
        p = line[i]+delta[i]*(distance-along[i])/(along[i+1]-along[i])
        way = line[(i+2)%lap.n]-line[i-1]
        put('log' if n%2 else f'border{n//2%3}', *(p+[0, .72, 0]), yaw=atan2(way[0], way[2]), lean=(-atan2(way[1], hypot(way[0], way[2])), 0))
for i in range(8, lap.n-6, 8):
    lap.ribbon([(-.24, .03, False), (.24, .03, False)], lambda i, j: C(0xFFCA35), i, i+4, paint=True)
lap.start(0xFFF5DC, 0x322A4C)
# Leave the entire grass shoulder open beneath the banner.
left, right = -lap.width[-1][2]-6.3, lap.width[1][2]+6.3
yaw = atan2(-lap.right[2, 2], lap.right[2, 0])
for d in (left, right):
    put('post', *lap.spot(3, d, -1.62), (1, 1.13, 1), yaw)
cell = (right-left)/14
for i in range(28):
    put('brick', *lap.spot(3, left+(i%14+.5)*cell, 11.6+i//14*1.3), (cell/3.7, 1, 1), yaw,
        tint=0xFFF3D6 if (i+i//14)%2 else 0xFF4949)
lap.land(lambda x, z: C(0x87D43B)*(.94+.06*sin(x*.18)*cos(z*.2)), lap.flat(), reach=355, cell=5)

# The long axis follows the tilt of the cap. All the terraces share one top view in the shadow map.
# The summit sits to the left of the rear-view mirror on the starting grid.
levels = [(0, 200, 76, 7), (-18, 155, 55, 17), (-43, 109, 35, 27), (-91, 46, 17, 37)]


def middle(x):
    return -109-.18*x


def spot(a, center, w, d):
    x = center+w*sin(a)
    return x, middle(x)+d*cos(a)


rings = []
for center, w, d, y in levels:
    for inset, down, color in [(0, 10 if center else 11, 0x479A39), (1.5, 5, 0x56AE37), (3, 2, 0x74C735), (4.5, .35, 0x94D939),
                               (6, 0, 0xFFE09A), (10, 0, 0x8ED436), (11, 0, 0x7BC438)]:
        rings.append((center, w-inset, d-inset, y-down, C(color)))
rings.append((-91, .1, .1, 37, C(0x86CC32)))
count = 160
points, faces, tints = [], [], []
for i, (center, w, d, y, color) in enumerate(rings):
    for j in range(count):
        x, z = spot(j*tau/count, center, w, d)
        points.append((x, y, z))
        if i+1 < len(rings):
            a, b = i*count+j, i*count+(j+1)%count
            faces.extend([(a, b, a+count), (b, b+count, a+count)])
            tints.extend([color*(.96+.04*sin(j*.7))]*2)
lap.ground.add(points, faces, tints, 100, top=True)

summit = -101
put('cottage6', summit, 37, middle(summit), 3.5, .2)
for side in (-1, 1):
    # Each line falls from the turquoise brim to the crown of a smaller mushroom.
    x = -144 if side < 0 else -40
    span = (abs(x-summit)-7)*hypot(1, .18)
    drop = 73-40
    put('wild2', x, 27, middle(x), 1.35)
    put('pennants', summit+side*7, 73, middle(summit+side*7), (hypot(span, drop)/14, 3, 2),
        math.atan(.18)+(math.pi if side<0 else 0), (0, -atan2(drop, span)))

# The bridges follow the paths even where consecutive gardens have different centers.
crossings = [(9, -16), (-53, -23), (-68, -77)]
streets = [(-141, -104, -67, -31, 42, 78, 116, 151), (-126, -90, -11, 25, 61, 98), (-124, -24, 6, 34)]
for index, (center, w, d, y) in enumerate(levels):
    for j in range(round(w*.53)):
        a = tau*j/round(w*.53)
        x, z = spot(a, center, w-5, d-5)
        side_index = int(cos(a)<0)
        if any(abs(x-crossings[k][side_index]) < 5 for k in (index-1, index) if 0 <= k < len(crossings)):
            continue
        put('shrub', x, y-.56, z, luck.uniform(.81, 1.56), a)
        if j%3:
            put('bouquet', x+1.48*sin(a), y-.28, z+1.48*cos(a), luck.uniform(1.26, 1.78), a)
    if index == 3:
        break
    upper, wide, deep, high = levels[index+1]
    for side in (-1, 1):
        x = crossings[index][int(side<0)]
        start = (deep-7)*math.sqrt(1-((x-upper)/(wide-7))**2)
        end = (d-8)*math.sqrt(1-((x-center)/(w-8))**2)
        put('slide' if side>0 and index!=1 else 'bridge', x, high+.65, middle(x)+side*start,
            (1.56, (high-y)/7, (end-start)/14), 0 if side>0 else math.pi)
        for j, x in enumerate(streets[index]):
            if abs(x-crossings[index][int(side < 0)]) < 17 or (index == 2 and side < 0 and -100 < x < 0):
                continue
            a = math.asin((x-center)/(w-18))
            yaw = a*.6 if side>0 else math.pi-a*.6
            z = middle(x)+side*(d-14)*cos(a)
            size = luck.uniform(1.72, 2.26)
            put('cottage'+str((j+index*2+side)%6), x, y, z, size, yaw)
            for offset in (-1, 1):
                put('bouquet', x+offset*size*3.3, y, z+side*3, 1.76, yaw)

# Meadows beyond the fence.
occupied = [(x, z, 6) for x, _, z, *_ in lap.standing['post']]


def plant(name, x, z, size, radius):
    gap, i = lap.around(x, z)
    if gap < radius+2.3 or (x/(200+radius))**2+((z-middle(x))/(76+radius))**2 < 1:
        return
    if any(hypot(x-u, z-v) < radius+r for u, v, r in occupied):
        return
    occupied.append((x, z, radius))
    put(name, x, lap.floor, z, size, atan2(lap.pos[i, 0]-x, lap.pos[i, 2]-z))
    return True


# Low bunches beside the gate frame the town without blocking the next bend.
for side in (-1, 1):
    for s in (-16, -6, 13, 23, 36):
        i = round(s/lap.step)
        x, _, z = lap.spot(s, side*(lap.width[side][i]+10))
        plant('bouquet', x, z, 2.84, 6.2)

for n, i in enumerate(range(0, lap.n, 39)):
    size = luck.uniform(3.1, 5.2)
    x, _, z = lap.pos[i]+lap.right[i]*(lap.width[1][i]+luck.uniform(33, 64))
    house = n%3 == 1
    name = f'cottage{n%6}' if house else f'wild{n%4}'
    if plant(name, x, z, size, size*(5.8 if house else 4.6)):
        for side in (-1, 1):
            x1, _, z1 = lap.pos[(i+side*19)%lap.n]+lap.right[i]*(lap.width[1][i]+19)
            plant(f'wild{(n+side)%4}', x1, z1, 1.73, 8)
for i in range(0, lap.n, 3):
    for side in (-1, 1):
        x, _, z = lap.pos[i]+lap.right[i]*side*(lap.width[side][i]+luck.uniform(7, 36))
        size = luck.uniform(1.48, 3.38)
        if i%9:
            plant('shrub', x, z, size, 3*size)
        else:
            plant('bouquet', x, z, size, 2.24*size)

# Rounded hedges close the gap between the meadow and the painted hills.
for i in range(0, lap.n, 29):
    x, _, z = lap.pos[i]+lap.right[i]*(lap.width[1][i]+122)
    if lap.around(x, z)[0] > 84 and hypot(x, z) > 275:
        put('hill', x, lap.floor-.34, z, (14, luck.uniform(5, 10), 9), atan2(-x, -z))

# Keep the gardens clear of the road below and above the tallest nearby caps.
put('balloon1', -6, 48, -117, 2.55)
put('balloon0', -173, 39, -77, 2.14)
for n, i in enumerate(range(0, lap.n, 61)):
    x, _, z = lap.pos[i]+lap.right[i]*(lap.width[1][i]+luck.uniform(65, 119))
    gap, _ = lap.around(x, z)
    if gap < 23 or (x/239)**2+((z-middle(x))/114)**2 < 1:
        continue
    if n%2:
        if all(hypot(x-u, z-v) > 18+r for u, v, r in occupied if r > 12):
            put(f'balloon{n//2%2}', x, luck.uniform(32, 47), z, luck.uniform(1.96, 3.35))
    else:
        y = luck.uniform(59, 76)
        put('island', x, y, z, 3.1)
        for j in range(3):
            put(f'wild{(n//2+j)%4}', x+8*(j-1), y+2.35, z, 1.61 if j==1 else .83)
        put('bouquet', x, y+2.6, z+9, 1.6)

lap.finish('mushrooms-things', (.82, .92, 1), 1, (1, .95, .86), 2.9, darkest=.4, buried=.09)
