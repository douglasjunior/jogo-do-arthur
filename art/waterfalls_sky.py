"""A warm sky over mist and seamless pictures of moving water.
blender -b -P art/waterfalls_sky.py -- folder"""
import sys, os
sys.path.append(os.path.dirname(__file__))
from toolbox import *
import numpy as np

folder = sys.argv[sys.argv.index('--') + 1]


def save(name, rgb):
    h, w, _ = rgb.shape
    image = bpy.data.images.new(name, w, h, float_buffer=True)
    image.pixels.foreach_set(np.dstack((rgb, np.ones((h,w)))).astype('f').ravel())
    image.filepath_raw = f'{folder}/waterfalls-{name}.png'
    image.file_format = 'PNG'
    image.save()


def blend(a, b, amount):
    return a + (np.asarray(b)-a)*np.clip(amount, 0, 1)[...,None]


def sky(w):
    az = ((np.arange(w)+.5)/w-.5)*2*math.pi
    el = ((np.arange(w//2)[:,None]+.5)/(w//2)-.5)*math.pi
    x, y, z = np.cos(el)*np.cos(az), np.sin(el), np.cos(el)*np.sin(az)
    sun = sun_of('waterfalls')[0]
    distance = 1 - (sun.x*x + sun.y*y + sun.z*z)
    color = blend(np.array(linear(0xCEF0FA)), linear(0x2080DD), 1-np.exp(-4*np.maximum(y,0)))
    color = blend(color, linear(0x85CDE9), -y*2)
    color = blend(color, linear(0xFFE4A6), .78*np.exp(-distance*4))
    color = blend(color, linear(0xFFFADE), np.exp(-distance*45))
    color = blend(color, linear(0xFFF5AA), (.005-distance)*4000)
    color = blend(color, linear(0xFFFFE7), (.004-distance)*4000)
    # A bank of overlapping puffs, shaded from the top.
    rng = random.Random(14)
    for k in range(12):
        angle, height = k*math.pi/6, rng.uniform(.13,.54)
        if math.cos(angle)*sun.x + math.sin(angle)*sun.z > .8:
            continue
        for j in (-2,2,-1,1,0):
            a = angle+j*.052
            dx = np.sin(az-a)*np.cos(el)
            high = rng.uniform(.034,.064)*(1.5-abs(j)*.29)
            dy = (el-height-high*.22)/high
            radius = (dx/.082)**2+dy**2
            puff = blend(np.array(linear(0x9BC6DD)), linear(0xFFFDF3), .47+.62*dy)
            color = blend(color, puff, np.clip((1-radius)*18,0,1)*(np.cos(az-a)>0)*.91)
    save('sky',color)


def threads():
    """How solid the water over the road is. Red holds ribbons that split and join, with gaps between them. The color comes from the river."""
    rng = np.random.default_rng(11)
    u, v = np.meshgrid((np.arange(512)+.5)/512, (np.arange(512)+.5)/512)
    turn = lambda times: np.sin(2*math.pi*(times*u + rng.random()))
    solid = np.zeros_like(u)
    for wide, count, power in [(.042, 5, 1), (.017, 7, .95), (.007, 9, .85)]:
        for n in range(count):
            at = (n + rng.uniform(.1, .9))/count + .018*turn(1) + .007*turn(2)
            width = wide * rng.uniform(.7, 1.2) * (1 + .3*turn(1) + .2*turn(3))
            away = np.abs((v - at + .5) % 1 - .5) / width
            solid = np.maximum(solid, power * (.85 + .15*turn(2)) * np.clip((1 - away)*2.4, 0, 1))
    # Green holds the round puffs of the foam.
    foam = np.zeros_like(u)
    for _ in range(230):
        far = np.hypot((u - rng.random() + .5) % 1 - .5, (v - rng.random() + .5) % 1 - .5) / rng.uniform(.012, .045)
        foam = np.maximum(foam, np.clip((1 - far)*3, 0, 1))
    save('threads', np.stack([solid, foam, solid], -1))


def current():
    u,v = np.meshgrid(*[(np.arange(n)+.5)*2*math.pi/n for n in (512,128)])
    bend = v + .07*np.sin(2*u+v*3) + .03*np.sin(5*u-v)
    wave = .5 + .24*np.cos(3*bend-u) + .14*np.sin(7*bend+u)
    shine = np.maximum(0, np.cos(4*bend+u))**14 * (.55+.45*np.sin(2*u+4*v))
    color = blend(np.array(linear(0x00729A)), linear(0x0FE5DE), wave)
    save('current', blend(color, linear(0xDCFFFF), shine))
    threads()
    # Red carries the opacity of the spray, with highlights on both edges.
    edge = np.maximum(0,np.cos(bend))**12
    mask = (.19 + .25*wave + .44*edge + .4*shine)*np.clip(np.sin(v*.5)*12,0,1)
    save('sheet', np.stack([np.minimum(1,mask), .8+.2*shine, np.ones_like(mask)], -1))
    u,v = np.meshgrid(*[(np.arange(512)+.5)*2*math.pi/512]*2)
    haze = .5 + .18*np.sin(u+np.cos(2*v)) + .14*np.sin(3*v+2*np.sin(u)) + .1*np.cos(4*u-3*v+np.cos(5*v))
    save('haze', blend(np.array(linear(0x72B9DD)), linear(0xF1FAFF), haze))


sky(2048)
current()
