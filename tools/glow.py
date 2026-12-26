"""The light on a section's total and under the salary chart's line: one sweep, the same shape for every kind of money;
only its colours change. They are read from css/app.css, so run this again after changing a scale there.

    python3 tools/glow.py            writes assets/glow/<family>.png and assets/glow/salary.png (needs numpy and Pillow)

A card's picture is as wide as the card and 220 px tall, pinned to the top (css/app.css), so a taller card only shows
more of the same one. Its left, where the words are, stays near black."""
import os
import re

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSS = open(os.path.join(ROOT, 'css/app.css')).read()

# each family: the low fold's colour, and the sweep's as it rises, in its middle and at its crest (crests of close to one lightness)
GLOW = {
    'navy': ('spruce-600', ('navy-600', 'rust-600', 'rust-400')),
    'olive': ('spruce-700', ('olive-600', 'olive-500', 'sand-400')),
    'chestnut': ('heather-700', ('chestnut-600', 'chestnut-500', 'chestnut-400')),
    'stone': ('stone-600', ('stone-600', 'stone-500', 'stone-400')),
    'sand': ('olive-700', ('sand-600', 'rust-600', 'rust-400')),
}


def colour(name):
    h = name[1:] if name[0] == '#' else re.search(rf'--{name}:\s*#([0-9A-Fa-f]{{6}})', CSS).group(1)
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float) / 255


def scale(t, stops):
    """The stops as one continuous blend, by perceived lightness and smoothed, so none of them leaves a ring."""
    n, reach = 1024, 220
    x = np.linspace(-0.25, 1.25, n)
    cols = np.array([colour(c) ** (2.2 / 3) for _, c in stops])
    k = np.exp(-0.5 * (np.arange(-reach, reach + 1) / (0.085 * n / 1.5)) ** 2)
    k /= k.sum()
    out = []
    for i in range(3):
        curve = np.convolve(np.pad(np.interp(x, [p for p, _ in stops], cols[:, i]), reach, 'edge'), k, 'valid')
        out.append(np.interp(np.clip(t, 0, 1), x, curve))
    return np.stack(out, -1) ** (3 / 2.2)


def fold(u, v, at, wave, turns, phase, slope, above, below):
    """A band of light along a curve: a short edge above it, a long fade below."""
    s = v - (at + slope * (u - 0.5) + wave * np.sin(2 * np.pi * (u * turns + phase)))
    return np.where(s < 0, np.exp(-(np.abs(s) / above) ** 2), np.exp(-(np.abs(s) / below) ** 1.7))


def ease(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def save(name, rgb):
    # a step of dither, too small to see, against bands
    rgb = rgb + np.random.default_rng(0).normal(size=rgb.shape[:2])[..., None] * 0.003
    path = os.path.join(ROOT, 'assets/glow', name + '.png')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    Image.fromarray((np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8)).save(path, optimize=True)


def grid(w, h, unit):
    y, x = np.mgrid[0:h, 0:w]
    return x / w, y / unit


def main():
    u, v = grid(349, 220, 140)
    sweep = fold(u, v, 0.46, 0.09, 0.6, 0.25, -0.68, 0.10, 0.36) * ease(u, 0.36, 0.98) * (1 - 0.75 * ease(v, 0.55, 0.85))
    low = fold(u, v, 0.80, 0.10, 0.8, 0.22, -0.55, 0.20, 0.55) * ease(u, 0.05, 0.95) * 0.8
    for f, (deep, (rise, middle, crest)) in GLOW.items():
        dark = (0, f'{f}-800')
        rgb = scale(v * 0.25 + u * 0.55, [(0, '#0F0F10'), (0.5, f'{f}-800'), (1, f'{f}-700')])
        k = (low * 0.75)[..., None]
        rgb = rgb * (1 - k) + scale(low, [dark, (0.6, deep), (1, deep)]) * k
        k = (1 - (1 - np.clip(sweep, 0, 1)) ** 2.2)[..., None]
        save(f, rgb * (1 - k) + scale(sweep, [dark, (0.35, rise), (0.7, middle), (1, crest)]) * k)
    u, v = grid(320, 160, 160)
    t = 0.55 * np.clip(1 - v, 0, 1) ** 1.3 * (0.35 + 0.65 * u) + 0.65 * fold(u, v, 0.62, 0.09, 0.6, 0.25, -0.68, 0.10, 0.36) * ease(u, 0.2, 1)
    save('salary', scale(t, [(0, '#12110F'), (0.4, 'sand-800'), (0.75, 'rust-600'), (1, 'rust-400')]))


if __name__ == '__main__':
    main()
