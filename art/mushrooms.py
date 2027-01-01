"""Mushroom Town. blender -b -P art/mushrooms.py -- folder"""
import os, sys
from math import sin, cos, tau
sys.path.append(os.path.dirname(__file__))
from scenery import *
from kingdom import brick

CREAM, HONEY, WOOD, BARK = 0xFFF0CA, 0xFFAE15, 0xCD7532, 0x874127
CORAL, ROSE, LEMON, AQUA, LILAC, ORANGE = 0xFF6155, 0xFF65A1, 0xFFDA28, 0x08CED0, 0xA372FA, 0xFF9228
COLORS = (CORAL, ROSE, LEMON, AQUA, LILAC, ORANGE)


def ring(n):
    return [tau*i/n for i in range(n)]


def radial(a, y, r):
    return (r*sin(a), y, r*cos(a))


def cap(y, r, h, color, petals=0, trim=CREAM):
    # Bend the lip and its piping together so the two stay nested in each scallop.
    profile = [(-.17, 0), (-.15, .62), (-.09, .9), (0, .988), (.12, 1),
               (.28, .96), (.54, .82), (.79, .59), (.94, .33), (1, 0)]
    enamel = coat(color, .29)
    enamel['cap'] = True
    dome = turn([(y+t*h, w*r) for t, w in profile], enamel, axis='y', around=96)
    for v in dome.data.vertices:
        p = v.co
        wave = cos(petals*math.atan2(p.x, p.z)) if petals else 0
        p.y += .052*r*wave*min(1, math.hypot(p.x, p.z)/r)**2
        p.x *= 1 + .035*wave
        p.z *= 1 + .035*wave
    for offset, radius, shade in [(.055, .06, trim), (-.048, .084, HONEY)]:
        def edge(a):
            wave = cos(petals*a) if petals else 0
            return radial(a, y+r*(offset+.052*wave), r*(.976+offset*.35+.035*wave))
        tube([edge(a) for a in ring(64)], r*radius, coat(shade), closed=True, steps=2)


def daisy(at, size, color=CREAM):
    for a in ring(6):
        ball(Vector(at)+Vector((sin(a), cos(a), 0))*.58*size, (.29*size, .51*size, .23*size), coat(color), (0, 0, -a), 16)
    ball(Vector(at)+Vector((0, 0, .16*size)), .37*size, coat(HONEY), detail=20)


def stem(h, r):
    turn([(h*t, r*w) for t, w in [(-.12, 0), (-.12, .88), (.02, 1), (.24, .98), (.65, .8), (.86, .82), (1, .97), (1.08, 0)]], coat(CREAM, .51), axis='y')


def cottage(k):
    h = [5, 4.6, 5.7, 5, 4.8, 5.4, 7][k]
    stem(h, 3)
    for z, r, c in [(2.54, 1.35, BARK), (2.71, 1.14, WOOD)]:
        outline = [(-r, -.15), (r, -.15)] + [(r*cos(a), 1.31+r*sin(a)) for a in ring(40)[:21]]
        arch = slab(outline, z-.36, z+.35, coat(c), .115)
        arch.data.transform(Matrix.Rotation(-math.pi/2, 4, 'Y'))
    for x in (-.72, -.36, 0, .36, .72):
        rod((x, 0, 3.065), (x, 2.3-.55*x*x, 3.065), .032, coat(BARK))
    ball((.58, 1.1, 3.12), .19, coat(HONEY))
    for a in (.89, -.89, 2.45, -2.45):
        y = h*.57
        can((0, y, 2.51), .78, .45, coat(WOOD), 'z').data.transform(Matrix.Rotation(a, 4, 'Y'))
        shining_disk((0, y, 2.75), .61, 0xFFF476, around=24).data.transform(Matrix.Rotation(a, 4, 'Y'))
        for angle in (0, 1.571):
            block((0, y, 2.78), (.106, 1.33, .12), coat(HONEY), .04, (0, 0, angle)).data.transform(Matrix.Rotation(a, 4, 'Y'))
    if k == 6:
        cap(6.6, 6.7, 3.75, AQUA, 10)
        cap(9.1, 5.8, 3.4, LILAC, 10, 0xFFD8FB)
        cap(11.5, 4.7, 3.6, ORANGE, 10)
        ball((0, 15, 0), .56, coat(HONEY))
        tube([(0, 14, 0), (1.3, 16, 1), (4, 16.5, 2), (5.9, 15.4, 2), (6, 14, 2)], .22, coat(HONEY))
        for y in (13.95, 12.1):
            can((6, y, 2), .98, .4, coat(HONEY))
        shining_ball((6, 13, 2), 1.06, 0xFFF266)
        for a in ring(5):
            rod((6+.83*sin(a), 12, 2+.83*cos(a)), (6+.83*sin(a), 14, 2+.83*cos(a)), .1, coat(HONEY))
        return
    r = (4.8, 5.5, 4.4, 5, 4.7, 4.5)[k]
    tall = (3, 2.2, 4.4, 3.6, 3, 2.9)[k]
    cap(h, r, tall, COLORS[k], (0, 12, 8, 0, 10, 8)[k])
    if k == 5:
        cap(h+1.88, 3.6, 2.23, LEMON, 8)
    elif k in (0, 3):
        for a in ring(10):
            tube([radial(a, h+t*tall, w*r) for t, w in [(1, 0), (.94, .33), (.79, .59), (.54, .82), (.28, .96), (.12, 1)]], .21 if k else .4, coat(CREAM))
        ball((0, h+tall, 0), (.86, .39, .86), coat(HONEY))
    elif k == 4:
        star = [(sin(b)*(.41 if j%2 else .89), cos(b)*(.41 if j%2 else .89)) for j, b in enumerate(ring(10))]
        for a in ring(5):
            o = slab(star, -.23, .23, coat(0xFFDE62), .095)
            o.data.transform(Matrix.Rotation(a, 4, 'Y') @ Matrix.Translation((0, h+1.7, 3.96)) @ Matrix.Rotation(-.6, 4, 'X') @ Matrix.Rotation(-math.pi/2, 4, 'Y'))
    else:
        for a in ring(8):
            ball(radial(a, h+tall*.61, r*.72), (.72, tall*.51, .47), coat(0xFFABCE if k == 1 else ORANGE), (-.92, a, 0))
    can((-2.15, h+tall-.4, -1.37), .47, 3.4, coat(WOOD))
    can((-2.15, h+tall+1.18, -1.37), .71, .57, coat(BARK))


def bonbon(material, steps=48):
    """A continuous rounded heart with a shallow cleft where the lobes meet."""
    bm = bmesh.new()
    rows = []
    for j in range(17):
        b = math.pi*(j/16-.5)
        r = cos(b)
        row = []
        for i in range(steps):
            a = tau*i/steps
            x = sin(a)*(.83+.37*cos(a))
            y = cos(a)-.52*math.exp(-((1-cos(a))*9))+.05
            row.append(bm.verts.new((x*r, y*r, .43*sin(b))))
        rows.append(row)
    for lower, upper in zip(rows, rows[1:]):
        for j in range(steps):
            bm.faces.new((lower[j-1], lower[j], upper[j], upper[j-1]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0001)
    return from_bmesh(bm, material, 'bonbon')


def hearts(y, r, color):
    for a in ring(6):
        heart = bonbon(coat(color))
        heart.data.transform(Matrix.Rotation(a, 4, 'Y') @ Matrix.Translation((0, y, r)) @ Matrix.Rotation(-.57, 4, 'X'))


def wild(color):
    stem(6, 1.94)
    tall = {ROSE: 3.45, AQUA: 2.45, ORANGE: 4.35, LILAC: 3.15}[color]
    cap(6, 4.25, tall, color, 8 if color != ROSE else 0, 0xFFE889)
    if color == ROSE:
        hearts(7.74, 3.58, 0xFFE2B3)
    elif color == AQUA:
        cap(7.55, 3.21, 2.35, LILAC, 8)
    else:
        for a in ring(8):
            tube([radial(a, 6+t*tall, w*4.25) for t, w in [(.98, .12), (.82, .55), (.56, .82), (.32, .974)]],
                 .31, coat(LEMON if color == ORANGE else 0xFFACD5))
    if color != AQUA:
        ball((0, 6+tall, 0), (.85, .45, .85), coat(HONEY))


def post():
    stem(14, 2.86)
    cap(14, 5.64, 4, CORAL, 10)
    for side in BOTH:
        for a in ring(6):
            ball((1.07*sin(a), 16.47+.88*cos(a), side*(4.14-.84*cos(a))), (.65, 1.17, .61), coat(CREAM), (-.72*side, 0, -a))
        ball((0, 16.47, side*4.46), .91, coat(HONEY))
    for side in (0, math.pi):
        tube([radial(a+side, 1+(a+1.25)*3.57, 2.7-.22*a) for a in [j*.125-1.25 for j in range(23)]], .23, coat(0x68A724))
        for i in range(6):
            a = i*.44-.92
            ball(radial(a+side, 1+(a+1.25)*3.57, 2.72-.22*a), (.98, .49, .47), coat(0x88C62B), (0, a+side, .53*(-1)**i))


def border(color):
    stem(1.54, .73)
    cap(1.53, 1.23, 1, color, 6)


def log():
    can((0, .7, 0), .82, 3.45, coat(WOOD), 'z')
    for side in BOTH:
        for radius, c, d in [(.65, 0xFFBC62, 1.71), (.41, WOOD, 1.75), (.26, 0xFFBC62, 1.79)]:
            can((0, .7, side*d), radius, .14, coat(c), 'z', .05)
    for a in ring(9):
        rod((.75*sin(a), .7+.75*cos(a), -1.58), (.75*sin(a), .7+.75*cos(a), 1.58), .116, coat(0xA85325))


def shrub():
    for x, y, z, r, c in [(0, .65, 0, 2, 0x62BD39), (-1.7, .23, .28, 1.3, 0x8BD331), (1.58, .36, .72, 1.4, 0x47A849)]:
        ball((x, y, z), r, coat(c, .63))


def bouquet():
    for x, y, c in [(-1.25, 1.61, ROSE), (.05, 2.39, CREAM), (1.36, 1.33, LEMON)]:
        rod((x, -.4, 0), (x, y, 0), .13, coat(0x4C9C29))
        for side in BOTH:
            ball((x+.34*side, .42, 0), (.39, .83, .47), coat(0x75C82D), (0, 0, -.73*side))
        daisy((x, y, .13), .76, c)


def balloon(color):
    can((0, 0, 0), 1.18, 1.62, coat(WOOD), top=1.51)
    can((0, .72, 0), 1.68, .46, coat(HONEY))
    for a in ring(8):
        rod(radial(a, .7, 1.36), radial(a, 6, 4.45), .099, coat(WOOD))
    ball((0, 6.32, 0), (4.51, 2.61, 4.51), coat(CREAM))
    cap(6, 5, 4.56, color, 8)
    hearts(8.35, 4.15, CREAM)
    for a in ring(8):
        tube([radial(a, 3.66, .2), radial(a, 4, 2.2), radial(a, 5, 3.88), radial(a, 6, 4.47)], .13, coat(HONEY))


def island():
    turn([(-5, 0), (-4, 2.35), (-1, 4.78), (0, 4.93), (.2, 0)], coat(0xB27152), axis='y')
    ball((0, 0, 0), (5.44, 1.3, 5.44), coat(0x8CD439))
    for a in ring(9):
        ball(radial(a, 0, 4.62), 1.07, coat(0x56B948))


def span(slide):
    # Stay level across the grassy lip, then ease down to the lower path.
    def point(t, x=0, y=0):
        u = smoothstep(.31, .96, t)
        return Vector((x + (sin(u*tau) if slide else 0), y-7*u, 14*t))

    bm, rows = bmesh.new(), []
    for j in range(33):
        rows.append([bm.verts.new(point(j/32, x, y)) for x, y in
                     [(-1.85, 0), (-1.98, -.14), (-1.98, -.37), (-1.85, -.51),
                      (1.85, -.51), (1.98, -.37), (1.98, -.14), (1.85, 0)]])
    for a, b in zip(rows, rows[1:]):
        for k in range(8):
            bm.faces.new((a[k-1], a[k], b[k], b[k-1]))
    bm.faces.new(rows[0])
    bm.faces.new(rows[-1])
    from_bmesh(bm, coat(AQUA if slide else BARK), 'deck')
    if not slide:
        for j in range(24):
            a, b = point(j/24), point((j+1)/24)
            block((a+b)/2, (4.08, .26, (b-a).length+.025), coat(WOOD), .07,
                  (math.atan2(a.y-b.y, b.z-a.z), 0, 0))
    for side in BOTH:
        x = side*1.8
        for t in (.51, .77):
            top = point(t, .78*x, -.2)
            rod(top, (top.x, -7.85, top.z), .28, coat(WOOD))
        if not slide:
            for i in range(5):
                rod(point(i/4, x), point(i/4, x, 2.32), .185, coat(BARK))
                ball(point(i/4, x, 2.32), .29, coat(HONEY))
        tube([point(i/32, x, .14 if slide else 2-.28*abs(sin(i*math.pi/8))) for i in range(33)],
             .36 if slide else .13, coat(LEMON if slide else CREAM), steps=2)


def hill():
    ball((0, -1, 0), (3, 3.75, 2.8), coat(0x80CB48), detail=48)


def pennants():
    tube([(i, -.85*sin(i*math.pi/14), 0) for i in range(15)], .066, coat(HONEY))
    for i in range(1, 14):
        o = slab([(-.5, .08), (.5, .08), (0, -1.19)], -.08, .08, coat(COLORS[i%6]), .065)
        o.data.transform(Matrix.Translation((i, -.85*sin(i*math.pi/14), 0)) @ Matrix.Rotation(-math.pi/2, 4, 'Y'))


THINGS = {**{f'cottage{i}': (cottage, i) for i in range(7)},
          **{f'wild{i}': (wild, c) for i, c in enumerate((ROSE, AQUA, ORANGE, LILAC))},
          'post': (post,), 'brick': (brick,), **{f'border{i}': (border, c) for i, c in enumerate((ROSE, AQUA, ORANGE))}, 'log': (log,),
          'hill': (hill,), 'shrub': (shrub,), 'bouquet': (bouquet,), 'island': (island,),
          'balloon0': (balloon, ORANGE), 'balloon1': (balloon, LILAC),
          'bridge': (span, False), 'slide': (span, True), 'pennants': (pennants,)}

if __name__ == '__main__':
    make('town', THINGS)
