"""Sample the approved illustration onto Arthur's vertex rings. Adapt registration and masks for a new character."""
from pathlib import Path
import sys

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[4] / 'art'))
from arthur import FACE, SKIN, ease, linear, smooth_line


def face_paint(source, x, y, front):
    image = bpy.data.images.load(str(source))
    try:
        w, h = image.size
        if (w, h) != (1254, 1254):
            raise ValueError('This registration fits the approved 1254 by 1254 illustration.')
        pixels = np.empty(w * h * 4, 'f')
        image.pixels.foreach_get(pixels)
    finally:
        bpy.data.images.remove(image)
    # The painted design leans slightly to the side. Align the eyes.
    i = 630 + x * 0.9988 + 0.049 * (y - 620)
    j = 620 + (y - 620) * 0.9988 - 0.049 * x
    brush = pixels.reshape(h, w, 4)[::-1, :, :3][np.rint(j).astype(int), np.rint(i).astype(int)]
    # Fade the illustration into plain vinyl over the temples and jaw.
    u = np.abs(x)
    hairline = 490 - 14 * ease(94, 175, u)
    strength = ease(hairline, hairline + 48, y) * ease(293, 224, u) * ease(0.20, 0.51, front) * ease(1058, 966, y)
    feature = np.maximum(ease(125, 79, np.hypot(u - 138, y - 614)), ease(147, 86, np.hypot(u * 0.69, y - 848)))
    pigment = ((brush + 0.055) / 1.055) ** 2.4 * [1.11, 1.23, 1.27]
    # Keep the smile and eye highlights clear under the overhead menu light.
    pigment *= 1 + 0.32 * np.exp(-((x / 98) ** 6 + ((y - 895) / 25) ** 2))[:, :, None]
    pigment += 0.035 * np.exp(-(((u - 143) / 73) ** 2 + ((y - 677) / 25) ** 2))[:, :, None]
    t = (strength * (0.57 + 0.43 * feature))[:, :, None]
    colors = linear(SKIN) * (1 - t) + pigment * t
    spark = np.minimum(np.hypot(x + 140, y - 609), np.hypot(x - 134, y - 609))
    glow = ease(7, 4.2, spark)[:, :, None]
    return colors * (1 - glow) + glow * 1.1


def sample(source, out):
    if out.suffix != '.npz':
        raise ValueError('The vertex paint file needs the .npz extension.')
    guide = np.array(smooth_line(FACE, 32))
    height = np.r_[np.linspace(109, 475, 84, endpoint=False), np.linspace(475, 975, 375, endpoint=False), np.linspace(975, 1070, 57)]
    radius = np.interp(height, guide[:, 0], guide[:, 1])[:, None]
    angle = np.r_[np.linspace(-1.22, 1.22, 600, endpoint=False), np.linspace(1.22, 2 * np.pi - 1.22, 152, endpoint=False)]
    colors = face_paint(source, radius * np.sin(angle), height[:, None], np.cos(angle))
    rgb = np.clip(1.055 * colors ** (1 / 2.4) - 0.055, 0, 1)
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open('xb') as target:
        np.savez_compressed(target, height=height, angle=angle, rgb=np.rint(rgb * 255).astype('uint8'))


if __name__ == '__main__':
    source, out = sys.argv[sys.argv.index('--') + 1:]
    sample(Path(source).resolve(), Path(out).resolve())
