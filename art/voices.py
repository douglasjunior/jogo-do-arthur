"""Gives every voice of the heroes the same loudness, so that nobody shouts over the others in a race.

python3.13 art/voices.py original.mp3 packages/game/src/sound/voices/velocicar-win1.mp3 [...]

Needs numpy and ffmpeg. The originals stay out of the repository.
"""
import subprocess
import sys

import numpy as np

RATE = 44100
LOUDNESS = -20  # dB of the loudest stretch, where a tablet can play it.
WINDOW = 0.2  # Seconds. Shorter than most voices, so silence around one does not count.
DEEP, SHRILL = 350, 9000  # Hz. The speaker of a tablet plays little below, and nobody notices what is above.


def read(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)


def loudness(x):
    n = int(WINDOW * RATE)
    x = np.pad(x, (n, n))
    spectrum, f = np.fft.rfft(x), np.fft.rfftfreq(len(x), 1 / RATE)
    spectrum[(f < DEEP) | (f > SHRILL)] = 0
    energy = np.concatenate([[0], np.cumsum(np.fft.irfft(spectrum, len(x)) ** 2)])
    return 10 * np.log10((energy[n:] - energy[:-n]).max() / n)


def prepare(source, target):
    x = read(source)
    loud = np.flatnonzero(np.abs(x) > 0.01 * np.abs(x).max())
    x = x[max(0, loud[0] - int(0.005 * RATE)):loud[-1] + int(0.03 * RATE)]
    x *= 10 ** ((LOUDNESS - loudness(x)) / 20)
    peak = np.abs(x).max()
    assert peak < 0.9, f'{source} is too sharp for this loudness'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-b:a', '112k', target],
                   input=x.astype(np.float32).tobytes(), check=True)
    print(f'{target.split("/")[-1]:26} {len(x) / RATE:.2f} s, peak {peak:.2f}, now {loudness(read(target)):.1f} dB')


for pair in zip(sys.argv[1::2], sys.argv[2::2]):
    prepare(*pair)
