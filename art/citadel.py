"""The towers and gardens above the river.
blender -b -P art/citadel.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from scenery import *
from kingdom import brick

IVORY, JADE, GOLD = 0xFFFAE5, 0x13ADAA, 0xF2AD39
CYAN, WARM = 0x88FFFF, 0xFFEC9B


def halo(y, radius, color):
    profile = [(y + .18*math.sin(a), radius + .18*math.cos(a)) for a in (i*math.pi/2 for i in range(5))]
    lamp(turn(profile, axis='y', around=32), color)


def tower(radius, h, windows, spire=False):
    ivory, gold, jade = coat(IVORY), coat(GOLD, .25), coat(JADE, .24)
    r = radius
    can((0, h/2-.25, 0), r, h+.5, ivory, edge=.32, around=56)
    for y, size, deep in [(.7, 1.09, 1.5), (h*.48, 1.025, .48), (h-1, 1.08, 1.2), (h, 1.13, .7)]:
        can((0, y, 0), r*size, deep, gold, edge=.18)
    for i in range(windows):
        a = i*2*math.pi/windows
        def radial(angle, y, distance):
            return (distance*math.sin(angle), y, distance*math.cos(angle))
        if not spire:
            b = a + math.pi/windows
            block(radial(b, h*.49, r), (.72, h*.92, .74), coat(0xE9BD78), .17, (0,b,0))
        for y in (h*.64, 2.1):
            if i%2 and y < 3:
                continue
            w = min(1.22, .25*r)
            arch = [(-w, 0), (w, 0)] + [(w*math.cos(k*math.pi/8), h*.17 + w*math.sin(k*math.pi/8)) for k in range(9)]
            at = Matrix.Translation(radial(a, y, r)) @ Matrix.Rotation(a-math.pi/2, 4, 'Y')
            slab([(x*1.19, v*1.1-.15) for x, v in arch], -.45, .18, gold, .09).data.transform(at)
            pane = [at @ Vector((.21, v, x)) for x, v in arch]
            me = bpy.data.meshes.new('window')
            me.from_pydata(pane, [], [list(reversed(range(len(pane))))])
            lamp(thing(me, None, 'window'), WARM)
    if spire:
        peak = h + 3*r
        turn([(h, 0), (h, 1.11*r), (h+1, 1.1*r), (peak, .25), (peak, 0)], jade, axis='y')
        halo(h+3, r*1.18, CYAN)
    else:
        peak = h+1.14*r
        curve = [(h + 1.14*r*math.sin(a), 1.06*r*math.cos(a)) for a in (k*math.pi/36 for k in range(19))]
        turn(curve, jade, axis='y')
        for i in range(windows):
            a = i*2*math.pi/windows
            tube([radial(a, y, d) for y,d in curve], .15, gold, around=8, steps=1)
    halo(h+.55, r*1.23, CYAN if r > 7 or spire else WARM)
    can((0, peak, 0), .17*r, 1.1, gold)
    ball((0, peak+1, 0), .15*r, gold)
    rod((0, peak, 0), (0, peak+5, 0), .15, gold)
    ball((0, peak+5, 0), .35, gold)


def tree():
    can((0, 1.7, 0), .47, 4.4, coat(0x854922), top=.33)
    leaves = coat(0x45AB42, .66)
    ball((0, 4.2, 0), (2.8, 2.4, 2.7), leaves)
    for i in range(7):
        a = i*2*math.pi/7
        ball((1.75*math.cos(a), 4.1+.48*math.sin(3*a), 1.75*math.sin(a)), (1.66, 1.52, 1.6), leaves)
    ball((.3, 5.65, 0), (2.1, 1.8, 2), coat(0x75C53D, .62))


def lantern():
    block((0, .76, 0), (1.28, 1.62, 1.26), coat(IVORY), .18)
    for y in (1.58, 2.28):
        can((0, y, 0), .56, .19, coat(GOLD), edge=.075)
    lamp(ball((0, 1.94, 0), (.5, .44, .5), detail=8), WARM)
    ball((0, 2.46, 0), .19, coat(GOLD))


def portal():
    can((0, 6, 0), 1.48, 13, coat(IVORY), top=1.16)
    for y in (1, 10.7, 12.6):
        can((0, y, 0), 1.63, .7, coat(GOLD))
    turn([(12.8, 1.52), (13.7, 1.55), (16.6, .15)], coat(JADE), axis='y')
    halo(13.2, 1.85, CYAN)
    ball((0, 16.7, 0), .4, coat(GOLD))


def arcade():
    # A stone span with a raised rim on each side.
    arch = [(-10, 6), (10, 6), (10, -1)] + [(9*math.cos(a), 5*math.sin(a)-1) for a in (k*math.pi/24 for k in range(25))] + [(-10, -1)]
    slab(arch, -1.7, 1.7, coat(IVORY), .18)
    for x in BOTH:
        block((x*1.5, 6.25, 0), (.48, .66, 20), coat(GOLD), .12)


THINGS = {'palace': (tower, 10, 21, 12), 'turret': (tower, 5, 16, 8), 'spire': (tower, 3, 26, 5, True),
          'tree': (tree,), 'lantern': (lantern,), 'arcade': (arcade,), 'portal': (portal,), 'brick': (brick,)}

if __name__ == '__main__':
    make('citadel', THINGS)
