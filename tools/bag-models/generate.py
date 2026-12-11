"""Build a Habi bag GLB from a product's three_config.

    blender -b --factory-startup --python-exit-code 1 \
        --python tools/bag-models/generate.py -- CONFIG.json OUT.glb

CONFIG.json holds the three_config object that the admin form saves:
shape, dimensions (cm), colors, handle_style, material, lining, pockets
and an optional pattern and local raster photo. The script reads it defensively, so a missing
or unknown value falls back to a default. It never fails on bad input.

The output follows docs/BLENDER-3D-HANDOFF.md: metres, +Y up, front
toward +Z, floor at y = 0. It has the nodes the viewer binds: BagRoot,
Body, Interior, InteriorTarget, FlapPivot (with openAngle) and
HandlePivot_Front/Back. All textures are generated here with NumPy, so
the script needs nothing outside Blender.
"""
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

TAU = 2 * math.pi
GENERATOR = 'habi-bag-models/1'

SHAPE_HANDLES = {
    'tote': ['double_handles', 'none'],
    'satchel': ['top_handle', 'none'],
    'sling': ['top_handle', 'crossbody_strap', 'none'],
    'clutch': ['none'],
}
MATERIALS = {'buri', 'pandan', 'tikog', 'abaca', 'rattan', 'canvas', 'leather'}
POCKETS = {'interior_zip', 'slip_pocket', 'interior_slip', 'bottle_slip', 'pen_slip',
           'divider_pocket', 'back_slip', 'key_leash', 'exterior_zip'}
DEFAULT_COLORS = {'body': '#C9A47A', 'trim': '#6D5A4B', 'lining': '#F3E7D3'}
BRASS = '#C9A24B'

# Silhouette per shape: (height fraction, half-width scale, half-depth scale)
# and the superellipse exponent of the footprint (2 = oval, 6 = boxy).
PROFILES = {
    'tote': ([(0, .86, .80), (.015, .89, .87), (.06, .92, .94), (.25, .95, .98), (.6, .98, 1), (1, 1, 1)], 6.0),
    'satchel': ([(0, .95, .86), (.015, .97, .93), (.06, .99, .98), (.3, 1, 1), (.75, .985, .99), (1, .96, .96)], 5.0),
    'sling': ([(0, .80, .70), (.02, .86, .80), (.10, .93, .92), (.4, 1, 1), (.8, .99, .98), (1, .95, .94)], 3.2),
    'clutch': ([(0, .97, .55), (.03, .99, .85), (.12, 1, .98), (.5, 1, 1), (.9, 1, .97), (1, 1, .92)], 5.0),
}
RING_HEIGHTS = [0, .008, .02, .04, .07, .11, .17, .25, .35, .47, .6, .73, .86, 1]
AROUND = 96
WALL = .003      # outer weave to lining
FLOOR = .004     # lining floor above the base


# ------------------------------------------------------------------ config

def is_hex(value):
    return isinstance(value, str) and len(value) == 7 and value[0] == '#' and all(
        c in '0123456789abcdefABCDEF' for c in value[1:])


def srgb(value):
    """'#RRGGBB' to an sRGB float triple."""
    return np.array([int(value[i:i + 2], 16) / 255 for i in (1, 3, 5)], dtype=np.float32)


def linear(value):
    c = srgb(value)
    return tuple(np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)) + (1.0,)


def number(raw, low, high, fallback):
    try:
        value = float(raw)
    except (TypeError, ValueError):
        return fallback
    return min(high, max(low, value)) if math.isfinite(value) else fallback


def read_config(raw):
    raw = raw if isinstance(raw, dict) else {}
    shape = raw.get('shape') if raw.get('shape') in SHAPE_HANDLES else 'tote'
    dims = raw.get('dimensions') if isinstance(raw.get('dimensions'), dict) else {}
    defaults = {'tote': (36, 30, 12), 'satchel': (28, 21, 10), 'sling': (24, 17, 8), 'clutch': (27, 15, 3)}[shape]
    width = number(dims.get('width'), 8, 70, defaults[0])
    height = number(dims.get('height'), 6, 60, defaults[1])
    depth = number(dims.get('depth'), 2, 35, defaults[2])
    depth = min(depth, width * .8)
    given = raw.get('colors') if isinstance(raw.get('colors'), dict) else {}
    colors = {key: given[key] if is_hex(given.get(key)) else value for key, value in DEFAULT_COLORS.items()}
    colors['handle'] = given['handle'] if is_hex(given.get('handle')) else colors['trim']
    colors['binding'] = given['binding'] if is_hex(given.get('binding')) else colors['trim']
    handle = raw.get('handle_style') if raw.get('handle_style') in SHAPE_HANDLES[shape] else SHAPE_HANDLES[shape][0]
    pockets = raw.get('pockets') if isinstance(raw.get('pockets'), list) else []
    return {
        'shape': shape,
        'W': width / 100, 'H': height / 100, 'D': depth / 100,
        'colors': colors,
        'handle': handle,
        'material': raw.get('material') if raw.get('material') in MATERIALS else 'buri',
        'lining': raw.get('lining') if raw.get('lining') in ('cotton', 'canvas') else 'cotton',
        'pockets': [p for p in dict.fromkeys(pockets) if p in POCKETS],
        'pattern': read_pattern(raw.get('pattern')),
    }


def read_pattern(raw):
    """The same validation as bagFactory.js normalizePattern; None means plain weave."""
    if not isinstance(raw, dict):
        return None
    kind = raw.get('kind')
    if kind == 'checker':
        cell = number(raw.get('cell'), .3, 10, 0)
        colors = raw.get('colors')
        if not cell or not isinstance(colors, list) or len(colors) < 2 or not all(map(is_hex, colors[:2])):
            return None
        bands = []
        for band in raw.get('bands') if isinstance(raw.get('bands'), list) else []:
            if not isinstance(band, dict) or not isinstance(band.get('colors'), list):
                continue
            palette = [c for c in band['colors'] if is_hex(c)]
            at, size = number(band.get('at'), 0, 1, -1), number(band.get('height'), 0, 1, -1)
            if palette and at >= 0 and size > 0:
                bands.append({'at': at, 'height': size, 'colors': palette})
        return {'kind': 'checker', 'cell': cell, 'colors': colors[:2], 'bands': bands}
    if kind == 'stripes':
        period = number(raw.get('period'), .5, 40, 0)
        colors = raw.get('colors')
        if not period or not isinstance(colors, list) or not colors or not all(map(is_hex, colors)):
            return None
        widths = raw.get('widths')
        if not isinstance(widths, list) or len(widths) != len(colors) or not all(
                number(w, 0, 1e9, 0) > 0 for w in widths):
            widths = [1] * len(colors)
        widths = [float(w) for w in widths]
        lines = number(raw.get('lines'), 0, 40, 0)
        return {'kind': 'stripes', 'period': period, 'colors': colors,
                'widths': [w / sum(widths) for w in widths], 'lines': lines if lines > .1 else 0}
    if kind == 'pixel':
        tile = number(raw.get('tile'), 1, 40, 0)
        grid = round(number(raw.get('grid'), 5, 25, 0))
        if not tile or not grid or not is_hex(raw.get('base')) or not is_hex(raw.get('motif')):
            return None
        return {'kind': 'pixel', 'tile': tile, 'grid': grid, 'base': raw['base'], 'motif': raw['motif'],
                'accent': raw['accent'] if is_hex(raw.get('accent')) else None}
    return None


# ---------------------------------------------------------------- textures

STRAND_CM = {'buri': 1.0, 'abaca': .8, 'pandan': .6, 'tikog': .5, 'rattan': .7, 'canvas': .12, 'leather': .4}
ROUGHNESS = {'buri': .80, 'pandan': .62, 'tikog': .58, 'abaca': .85, 'rattan': .72, 'canvas': .92, 'leather': .48}


def fit(length, period):
    """A period near `period` that repeats a whole number of times over `length`."""
    return length / max(1, round(length / period))


def pad(across, along):
    """Height and tone of one woven strand; inputs are 0..1 inside its cell."""
    margin = np.minimum(across, 1 - across)
    crown = 1 - np.exp(-(margin / .12) ** 1.5)
    bridge = .62 + .38 * np.sin(np.pi * np.clip(along, 0, 1)) ** .6
    fibre = np.sin(TAU * (across * 5 + .12 * np.sin(TAU * along)))
    height = crown * bridge + .05 * fibre * crown
    tone = (.80 + .22 * height + .03 * fibre) * (.72 + .28 * crown)
    return height, tone


def plait(x, y, strand, twill):
    """Diagonal plait (banig) used when there is no dyed pattern."""
    a, b = (x + y) / strand, (x - y) / strand
    ia, ib = np.floor(a), np.floor(b)
    over = ((ia - ib) % 4 < 2) if twill else ((ia + ib) % 2 == 0)
    fa, fb = a - ia, b - ib
    across = np.where(over, fb, fa)
    along = np.where(over, fa, fb)
    height, tone = pad(across, along)
    if twill:  # a float covers two crossings
        run = np.where(over, ((ia - ib) % 2 + fa) / 2, ((ia - ib) % 2 + fb) / 2)
        height, tone = pad(across, run)
    dye = 1 + .035 * np.sin(TAU * np.where(over, ia, ib) / 7)
    return height, tone * dye


def grid_weave(x, y, cell):
    """Axis-aligned over/under strands, cell cm square."""
    col, row = np.floor(x / cell), np.floor(y / cell)
    fx, fy = x / cell - col, y / cell - row
    horizontal = (row + col) % 2 == 0
    height, tone = pad(np.where(horizontal, fy, fx), np.where(horizontal, fx, fy))
    return col, row, height, tone


# Keep the working photograph byte-sized after transferring Blender pixels.
def load_photo(path):
    if not isinstance(path, str) or Path(path).suffix.lower() not in {'.webp', '.png', '.jpg', '.jpeg'}:
        return None
    source = None
    try:
        source = bpy.data.images.load(path, check_existing=False)
        w, h = source.size
        if min(w, h) < 48 or max(w, h) > 6000:
            return None
        scale = min(1, 832 / max(w, h))
        if scale < 1:
            w, h = max(1, round(w * scale)), max(1, round(h * scale))
            source.scale(w, h)
        # Blender byte-image pixels expose normalized encoded samples. Float
        # images (e.g. 16-bit RGBA PNG) expose premultiplied scene-linear RGB.
        rgba = np.empty((h, w, 4), np.float32)
        source.pixels.foreach_get(rgba.ravel())
        if source.is_float:
            rgb = rgba[:, :, :3]
            np.clip(rgb, 0, 1, out=rgb)
            if source.alpha_mode == 'STRAIGHT':
                np.divide(rgb, rgba[:, :, 3:], out=rgb, where=rgba[:, :, 3:] > .01)
            rgb[:] = np.where(rgb <= .0031308, 12.92 * rgb, 1.055 * rgb ** (1 / 2.4) - .055)
        np.clip(rgba, 0, 1, out=rgba)
        rgba *= 255
        np.rint(rgba, out=rgba)
        return rgba.astype(np.uint8)
    except (OSError, RuntimeError, ValueError):
        return None
    finally:
        if source is not None:
            bpy.data.images.remove(source)


def border_seeds(h, w):
    return ([(y, x) for y in range(h) for x in (0, w - 1)]
            + [(y, x) for x in range(w) for y in (0, h - 1)])


def flood(mask, seeds):
    """Consume four-connected horizontal runs, including from every border seed."""
    pending = list(seeds)
    reached = np.zeros_like(mask)
    h, w = mask.shape
    while pending:
        y, x = pending.pop()
        if not mask[y, x] or reached[y, x]:
            continue
        left, right = x, x + 1
        while left and mask[y, left - 1]:
            left -= 1
        while right < w and mask[y, right]:
            right += 1
        reached[y, left:right] = True
        for row in (y - 1, y + 1):
            if 0 <= row < h:
                fresh = mask[row, left:right] & ~reached[row, left:right]
                starts = np.flatnonzero(fresh & ~np.r_[False, fresh[:-1]])
                pending.extend((row, left + s) for s in starts)
    return reached


def foreground(rgba):
    # Flood on a ~144 px grid. Resolve the final silhouette against native
    # alpha/color below; the grid decides connectivity, not textile detail.
    step = max(1, math.ceil(max(rgba.shape[:2]) / 144))
    small = rgba[::step, ::step]
    h, w = small.shape[:2]
    if min(w, h) < 16:
        return None
    alpha = small[:, :, 3]
    transparent = np.mean(alpha < 32) > .025
    if transparent:
        mask = alpha > 210
        solid = rgba[:, :, 3] > 235
    else:
        rgb = small[:, :, :3].astype(np.int16)
        borders = [rgb[:2].reshape(-1, 3), rgb[-2:].reshape(-1, 3),
                   rgb[:, :2].reshape(-1, 3), rgb[:, -2:].reshape(-1, 3)]
        border = np.concatenate(borders)
        center = np.median(border, axis=0)
        distance = np.max(abs(border - center), axis=1)
        if np.quantile(distance, .73) > 38:
            return None
        tolerance = np.clip(np.quantile(distance, .75) * 1.7 + 9, 14, 44)
        # Robust per-edge offsets allow a softly graded studio sweep.
        centers = [center + np.clip(np.median(edge, axis=0) - center, -16, 16) for edge in borders]

        def backdrop(pixels):
            bg = np.zeros(pixels.shape[:2], bool)
            for color in centers:
                # Per-channel comparisons avoid full-resolution float RGB copies.
                close = np.ones_like(bg)
                for c in range(3):
                    close &= (pixels[:, :, c] >= color[c] - tolerance) & (pixels[:, :, c] <= color[c] + tolerance)
                bg |= close
            return bg

        candidate = backdrop(rgb)
        mask = ~flood(candidate, border_seeds(h, w))
        solid = ~backdrop(rgba[:, :, :3])

    remaining = mask.copy()
    largest = None
    largest_area = 0
    for y, x in zip(*np.nonzero(mask)):
        if remaining[y, x]:
            component = flood(remaining, [(y, x)])
            area = np.count_nonzero(component)
            if area > largest_area:
                largest, largest_area = component, area
            remaining[component] = False
    if not (.065 * mask.size < largest_area < .92 * mask.size and largest_area >= mask.sum() * .83):
        return None
    if np.mean(np.r_[largest[0], largest[-1], largest[:, 0], largest[:, -1]]) > .38:
        return None
    # One grid cell of leeway, then native-resolution confirmation. Retain
    # enclosed backdrop-colored fabric inside an opaque silhouette.
    def expand(grid):
        return grid.repeat(step, 0).repeat(step, 1)[:rgba.shape[0], :rgba.shape[1]]

    pad = np.pad(largest, 1)
    neighbors = [pad[j:j + h, i:i + w] for j in range(3) for i in range(3)]
    allowed = expand(np.logical_or.reduce(neighbors))
    inside = allowed & solid
    fabric = inside if transparent else inside | expand(np.logical_and.reduce(neighbors))
    return fabric, inside


def spans(mask):
    """Longest continuous opaque run per scanline; ignores dangling straps."""
    ends = np.zeros((len(mask), 2), int)
    for y, row in enumerate(mask):
        edges = np.flatnonzero(np.diff(np.r_[False, row, False])).reshape(-1, 2)
        if len(edges):
            ends[y] = edges[(edges[:, 1] - edges[:, 0]).argmax()]
    return ends


def extract_panel(rgba):
    masks = foreground(rgba)
    if masks is None:
        return None
    fabric, solid = masks
    ends = spans(fabric)
    width = ends[:, 1] - ends[:, 0]
    if not np.any(width):
        return None
    reference = np.quantile(width[width > 0], .85)
    # Color evidence separates an enclosed handle arch from the body on an
    # opaque backdrop. The actual sampling mask still includes pale panels.
    dense = (width > reference * .57) & (solid.sum(axis=1) > reference * .40)
    runs = np.flatnonzero(np.diff(np.r_[False, dense, False])).reshape(-1, 2)
    if not len(runs):
        return None
    bottom, rim = max(runs, key=lambda pair: pair[1] - pair[0])
    n = rim - bottom
    if n < 36 or reference < 42 or not .24 < n / reference < 2.4:
        return None
    # Exclude the rounded base, rim hardware and any border-color halo.
    start, stop = bottom + max(2, round(n * .025)), rim - max(2, round(n * .035))
    rows = ends[start:stop].copy()
    # Strap intersections may briefly enlarge one edge. Limit excursions
    # relative to the robust top/bottom trend, always staying inside the run.
    lower, upper = (np.median(chunk, axis=0) for chunk in np.array_split(rows, 2))
    t = np.linspace(-.5, 1.5, len(rows))[:, None]
    trend = lower + t * (upper - lower)
    left = np.maximum(rows[:, 0], trend[:, 0] - reference * .025)
    right = np.minimum(rows[:, 1], trend[:, 1] + reference * .025) - 1
    tx = np.linspace(.065, .935, min(640, round(reference)), dtype=np.float32)
    x = np.rint(left[:, None] + (right - left)[:, None] * tx).astype(np.int32)
    y = np.arange(start, stop)[:, None]
    if np.any(right <= left) or not np.all(fabric[y, x]):
        return None
    panel = rgba[y, x, :3]
    top = rgba[rim + max(2, n // 30)::2, ::2]
    valid = solid[rim + max(2, n // 30)::2, ::2]
    handle = None
    pixels = top[:, :, :3][valid] if valid.sum() > 60 else panel[-max(1, n // 40):, ::3].reshape(-1, 3)
    if len(pixels):
        # Densest coarse RGB bin avoids backdrop edges and specular glints.
        bins = pixels.astype(np.int32) // 32
        ids = bins @ [64, 8, 1]
        group = np.bincount(ids).argmax()
        handle = '#%02X%02X%02X' % tuple(np.median(pixels[ids == group], axis=0).astype(int))
    ratio = (lower[1] - lower[0]) / max(1, upper[1] - upper[0])
    return panel, handle, ratio ** 2


def moving_mean(values, radius, axis, mode='reflect'):
    pad = [(0, 0)] * values.ndim
    pad[axis] = (radius + 1, radius)
    sums = np.cumsum(np.pad(values, pad, mode=mode), axis=axis, dtype=np.float32)
    window = 2 * radius + 1
    along = np.moveaxis(sums, axis, 0)
    mean = along[window:] - along[:-window]
    mean /= window
    return np.moveaxis(mean, 0, axis)


def strip_clutch_flap(panel):
    """Remove a baked envelope flap crease/piping from a uniform clutch weave."""
    h, w = panel.shape[:2]
    if h < 80 or w < 80:
        return panel, None
    f = panel.astype(np.float32)
    macro = moving_mean(moving_mean(f, max(4, w // 25), 1), max(4, h // 25), 0)
    lo_y0, lo_y1 = round(h * .06), round(h * .30)
    hi_y0, hi_y1 = round(h * .70), round(h * .94)
    lo_med = np.median(macro[lo_y0:lo_y1].reshape(-1, 3), axis=0)
    hi_med = np.median(macro[hi_y0:hi_y1].reshape(-1, 3), axis=0)
    lo_std = float(np.mean(np.std(macro[lo_y0:lo_y1].reshape(-1, 3), axis=0)))
    hi_std = float(np.mean(np.std(macro[hi_y0:hi_y1].reshape(-1, 3), axis=0)))
    if lo_std > 12 or hi_std > 12 or float(np.linalg.norm(lo_med - hi_med)) > 28:
        return panel, None
    mid_y0, mid_y1 = round(h * .28), round(h * .72)
    mid = f[mid_y0:mid_y1]
    dist_lo = np.linalg.norm(f[lo_y0:lo_y1] - lo_med, axis=2)
    dist_mid = np.minimum(np.linalg.norm(mid - lo_med, axis=2), np.linalg.norm(mid - hi_med, axis=2))
    seam = dist_mid > max(36.0, float(np.quantile(dist_lo, .992)) * 1.15)
    if seam.any(axis=0).mean() < .80 or not .01 < seam.mean() < .25:
        return panel, None

    piping = None
    px = mid[seam]
    u_px = px / np.maximum(1e-3, np.linalg.norm(px, axis=1, keepdims=True))
    u_base = lo_med / max(1e-3, float(np.linalg.norm(lo_med)))
    colored = px[(np.linalg.norm(u_px - u_base, axis=1) > .18) & (np.ptp(px, axis=1) > 25)]
    if len(colored) >= max(40, w // 2):
        lum = colored @ np.array([.2126, .7152, .0722], np.float32)
        lit = colored[lum >= np.quantile(lum, .65)]
        piping = '#%02X%02X%02X' % tuple(np.clip(np.median(lit, axis=0), 0, 255).astype(int))

    cols = np.arange(w)
    has = seam.any(axis=0)
    y_lo = np.full(w, np.nan, np.float32)
    y_hi = np.full(w, np.nan, np.float32)
    for x in np.flatnonzero(has):
        ys = np.flatnonzero(seam[:, x])
        y_lo[x] = mid_y0 + ys[0]
        y_hi[x] = mid_y0 + ys[-1]
    good = ~np.isnan(y_lo)
    y_lo = np.interp(cols, cols[good], y_lo[good]).astype(np.float32)
    y_hi = np.interp(cols, cols[good], y_hi[good]).astype(np.float32)
    smooth = max(3, w // 40)
    y_lo = np.clip(moving_mean(y_lo, smooth, 0) - max(6, round(h * .028)), 2, h - 4)
    y_hi = np.clip(moving_mean(y_hi, smooth, 0) + max(5, round(h * .020)), y_lo + 4, h - 2)

    out = f.copy()
    yy = np.arange(h, dtype=np.float32)[:, None]
    tone = np.clip(lo_med / np.maximum(1.0, hi_med), .86, 1.14)
    upper_w = np.clip((yy - y_lo[None, :]) / np.maximum(1.0, (y_hi - y_lo)[None, :]), 0.0, 1.0)
    out *= 1.0 + upper_w[:, :, None] * (tone[None, None, :] - 1.0)
    np.clip(out, 0, 255, out=out)

    band = (yy >= y_lo[None, :]) & (yy <= y_hi[None, :])
    span = np.maximum(4.0, (y_hi - y_lo + 1.0)[None, :])
    src_lo = np.clip(np.rint(yy - span).astype(np.int32), 0, h - 1)
    src_hi = np.clip(np.rint(yy + span).astype(np.int32), 0, h - 1)
    xx = np.broadcast_to(cols[None, :], (h, w))
    blended = out[src_lo, xx] * (1.0 - upper_w[:, :, None]) + out[src_hi, xx] * upper_w[:, :, None]
    out[band] = blended[band]
    return np.rint(np.clip(out, 0, 255)).astype(np.uint8), piping


def remove_fittings(panel, shape, handle):
    """Use clean weave on either side of a narrow strap/tab as a fabric donor."""
    h, w = panel.shape[:2]
    if shape == 'satchel':
        # On a vertically striped flap bag, the exposed lower panel continues
        # behind the closure. Verify that the distinctive column profile is
        # present at both heights before extending it past the tongue and lock.
        strips = [panel[round(h * a):round(h * b)].mean(axis=0) for a, b in
                  ((.08, .2), (.25, .37), (.68, .82))]
        profiles = [moving_mean(s, max(1, w // 45), 0) for s in strips]
        contrast = np.mean(np.std(profiles[0], axis=0))
        if contrast > 15 and all(np.median(abs(p - profiles[0])) < .55 * contrast for p in profiles[1:]):
            end = max(2, round(h * .40))
            index = np.arange(h) % (2 * end)
            return panel[np.minimum(index, 2 * end - index - 1)]

    rgb = panel.astype(np.int16)
    mark = fitting_mask(rgb, handle)
    return repair_weave(panel, rgb, mark) if mark.any() else panel


def fitting_mask(rgb, handle):
    h, w = rgb.shape[:2]
    # Learn the palette of the exposed lower front. Quantize luminance and
    # two opponent channels separately, so brown leather stays distinct from
    # shadows on cream reed or navy yarn. Leave widespread new dye bands alone.
    r, g, b = rgb.transpose(2, 0, 1)
    bins = np.stack([(r + 2*g + b) // 64, (r - g + 256) // 16, (g - b + 256) // 16], axis=-1)

    def ids(v):
        return (v[..., 0].astype(np.int32) * 32 + v[..., 1]) * 32 + v[..., 2]

    base = bins[h // 14:max(h // 14 + 1, h // 5), w // 5:w - w // 5]
    counts = np.bincount(ids(base).ravel(), minlength=16 * 32 * 32).reshape(16, 32, 32)
    # Allow small exposure and chroma variation around each observed color.
    known = counts >= max(3, base.shape[0] * base.shape[1] * .0006)
    pad = np.pad(known, 1)
    known = np.logical_or.reduce([pad[i:i+16, j:j+32, k:k+32] for i in range(3)
                                  for j in range(3) for k in range(3)])
    novel = ~known.ravel()[ids(bins)]
    if handle:
        tone = srgb(handle) * 255
        if tone.max() < 90 and np.ptp(tone) < 18:
            novel = (rgb.max(axis=2) < 100) & (np.ptp(rgb, axis=2) < 20)
    density = moving_mean(moving_mean(novel, max(2, w // 95), 1), max(2, h // 100), 0)
    mark = density > .43
    # Fill small gaps (silver rivets/clasp inside a leather fitting).
    for axis, radius in ((1, max(2, w // 54)), (0, max(2, h // 20))):
        grown = moving_mean(mark, radius, axis) > .005
        mark = moving_mean(grown, radius, axis) > .995
    # A metal insert can sit wholly inside the leather silhouette.
    coarse = mark[::3, ::3]
    outside = flood(~coarse, border_seeds(*coarse.shape))
    mark |= (~outside).repeat(3, 0).repeat(3, 1)[:h, :w]
    mark = moving_mean(moving_mean(mark, max(2, w // 135), 1), max(2, h // 110), 0) > .025
    mark[mark.mean(axis=1) > .55] = False
    # Only retouch fittings connected to the opening. Isolated accent dyes
    # inside the body can be just as rare as leather in the lower palette.
    coarse = mark[::3, ::3]
    top_rows = range(len(coarse) - max(1, len(coarse) // 12), len(coarse))
    attached = flood(coarse, [(y, x) for y in top_rows for x in np.flatnonzero(coarse[y])])
    mark &= attached.repeat(3, 0).repeat(3, 1)[:h, :w]
    return mark


def repair_weave(panel, rgb, mark):
    h, w = mark.shape
    # Search for a translation of clean weave that continues the visible
    # pattern on both sides of each fitting. Diagonal offsets matter on plait.
    result = panel.copy()
    block, margin = max(8, h // 28), max(4, w // 78)
    integral = np.pad(mark.astype(np.int32), ((1, 0), (1, 0)))
    np.cumsum(integral, axis=0, dtype=np.int32, out=integral)
    np.cumsum(integral, axis=1, dtype=np.int32, out=integral)
    for y in range(0, h, block):
        stop = min(h, y + block)
        bad = moving_mean(mark[y:stop].any(axis=0), margin, 0) > .01
        runs = np.flatnonzero(np.diff(np.r_[False, bad, False])).reshape(-1, 2)
        for left, right in runs:
            width = right - left
            if not 2 * margin <= width <= .35 * w:
                continue
            # Stencil includes the already restored preceding row band. It
            # discourages a change of weave phase between adjacent patches.
            by, bx = np.mgrid[y:stop:max(2, block // 4), left-2*margin:right+2*margin:3]
            edge = ((bx < left) | (bx >= right)) & (bx >= 0) & (bx < w)
            yy, xx = by[edge], bx[edge]
            if y:
                top = np.arange(left, right, max(2, width // 15))
                yy = np.r_[yy, np.full_like(top, y - 1)]
                xx = np.r_[xx, top]
            if not len(yy):
                continue
            sample = result[yy, xx].astype(np.int16)

            def match(dy, dx):
                y0, x0, y1, x1 = y + dy, left + dx, stop + dy, right + dx
                keep = ((y0 >= int(y > 0)) & (y1 <= h) & (x0 >= 0) & (x1 <= w)
                        & (xx.min() + dx >= 0) & (xx.max() + dx < w))
                y0, x0, y1, x1, dy, dx = (v[keep] for v in (y0, x0, y1, x1, dy, dx))
                clear = integral[y1, x1] - integral[y1, x0] - integral[y0, x1] + integral[y0, x0] == 0
                dy, dx = dy[clear], dx[clear]
                if not len(dy):
                    return None
                donors = rgb[dy[:, None] + yy, dx[:, None] + xx]
                error = abs(donors - sample).mean(axis=(1, 2))
                # Prefer fabric with the local dye palette through the patch,
                # as well as a phase match along its two edges.
                mid = np.linspace(left, right - 1, 11, dtype=int)
                interior = rgb[(dy + (y + stop) // 2)[:, None], dx[:, None] + mid]
                color_error = abs(interior.mean(axis=1) - sample.mean(axis=0)).mean(axis=1)
                cost = error + .38 * color_error + 7 * abs(dx) / w + 26 * abs(dy) / h
                k = cost.argmin()
                return dy[k], dx[k]

            step = max(5, min(h, w) // 42)
            dy, dx = np.mgrid[-h//3:h//3+1:step, -w//2:w//2+1:step]
            best = match(dy.ravel(), dx.ravel())
            if best is None:
                continue
            dy, dx = np.mgrid[-step:step+1, -step:step+1]
            sy, sx = match(dy.ravel() + best[0], dx.ravel() + best[1])
            result[y:stop, left:right] = panel[y+sy:stop+sy, left+sx:right+sx]
    return result


def photo_surface(cfg, perimeter_cm, height_cm):
    panel = cfg['panel']
    if cfg['shape'] == 'sling':
        # A gathered cloth collar has a smooth, narrowing band above the
        # textured body. Stop the atlas at the last woven rim on such bags.
        grain = abs(np.diff(panel[:, ::2].astype(np.int16), axis=1)).mean(axis=(1, 2))
        if grain[-max(2, len(grain) // 25):].mean() < .45 * np.median(grain):
            textured_rows = np.flatnonzero(grain > .68 * np.median(grain))
            if len(textured_rows) and textured_rows[-1] > .75 * len(grain):
                panel = panel[:textured_rows[-1] + 1]
    panel = remove_fittings(panel, cfg['shape'], cfg['sampled_handle'])
    ph, pw = panel.shape[:2]
    # Enough texels for the source panel, with a fixed cap on map memory.
    ppcm = min(24, 1408 / perimeter_cm, 576 / height_cm)
    w, h = round(perimeter_cm * ppcm), round(height_cm * ppcm)
    u = (np.arange(w, dtype=np.float32) + .5) / w
    # The outward-facing sides turn at u=.25/.75. A panel and its reflection
    # meet there. The two halves of the back join at its center, even across u=1.
    distance = .25 - np.abs((u - .25) % 1 - .5)
    face = min(.245, cfg['W'] * 50 / perimeter_cm)
    # Constant detail density on the front face. Ease the last few percent
    # of the donor image around each gusset with a horizontal tangent.
    d = np.abs(distance)
    side = np.clip((d - face) / (.25 - face), 0, 1)
    slope = 1 / (face + .25)
    tx = .5 + np.sign(distance) * slope * (np.minimum(d, face) + (.25 - face) * (side - .5 * side ** 2))
    # distance is negative on the left half of the front.
    px = np.clip(tx * (pw - 1), 0, pw - 1)
    # Bilinear sampling retains diagonals and single-reed highlights.
    py = np.linspace(0, ph - 1, h, dtype=np.float32)
    ix, iy = px.astype(int), py.astype(int)
    jx = np.minimum(ix + 1, pw - 1)
    fx = (px - ix).astype(np.float32)[:, None]
    samples = np.arange(256, dtype=np.float32) / 255
    lut = np.where(samples <= .04045, samples / 12.92, ((samples + .055) / 1.055) ** 2.4)
    weights = np.array([.2126, .7152, .0722], np.float32)
    # Only correct a broad horizontal irradiance ramp. Estimate it on the
    # donor columns in linear light, preserving horizontal bands and checks.
    columns = sum(weight * lut[panel[:, :, c]].mean(axis=0) for c, weight in enumerate(weights))
    light = moving_mean(columns[ix] * (1 - fx[:, 0]) + columns[jx] * fx[:, 0], max(1, w // 9), 0, 'wrap')
    gain = np.clip(((np.median(light) + .025) / (light + .025)) ** .23, .80, 1.22)
    albedo = np.empty((h, w, 3), np.uint8)
    height = np.empty((h, w), np.float32)
    for first in range(0, h, 24):
        block = slice(first, first + 24)
        row = iy[block, None]
        next_row = np.minimum(row + 1, ph - 1)
        fy = (py[block] - iy[block]).astype(np.float32)[:, None, None]
        lower = lut[panel[row, ix]] * (1 - fx) + lut[panel[row, jx]] * fx
        upper = lut[panel[next_row, ix]] * (1 - fx) + lut[panel[next_row, jx]] * fx
        rgb = lower * (1 - fy) + upper * fy
        # Perceptual luminance retains ridge contrast on dark dyed fabric.
        np.sqrt(rgb @ weights, out=height[block])
        rgb *= gain[:, None]
        np.minimum(rgb, 1, out=rgb)
        encoded = np.where(rgb <= .0031308, 12.92 * rgb, 1.055 * rgb ** (1 / 2.4) - .055)
        albedo[block] = np.rint(encoded * 255)
    blur = moving_mean(moving_mean(height, 3, 1, 'wrap'), 3, 0)
    height -= blur
    height *= 1.9
    np.clip(height, -.38, .38, out=height)
    # Reuse the blur buffer for the matched roughness map.
    rough = blur
    np.multiply(height, -.18, out=rough)
    rough += ROUGHNESS[cfg['material']]
    np.clip(rough, .30, .98, out=rough)
    x = (u * perimeter_cm)[None, :]
    strand = fit(perimeter_cm, STRAND_CM[cfg['material']] * 2) / 2
    for first in range(0, h, 24):
        y = ((np.arange(first, min(h, first + 24), dtype=np.float32) + .5) / ppcm)[:, None]
        micro = pebble(x, y, strand) if cfg['material'] == 'leather' else twill(x, y, strand / 3)
        height[first:first + 24] += .095 * micro
    return albedo, height, rough, ppcm


def body_surface(cfg, perimeter_cm, height_cm):
    """Albedo (sRGB), height and roughness covering perimeter x height cm."""
    if 'panel' in cfg:
        return photo_surface(cfg, perimeter_cm, height_cm)
    ppcm = min(20, 2048 / perimeter_cm, 2048 / height_cm)
    w, h = int(round(perimeter_cm * ppcm)), int(round(height_cm * ppcm))
    y, x = np.indices((h, w), dtype=np.float32)
    x = (x + .5) / ppcm
    y = (y + .5) / ppcm  # row 0 is the bottom of the bag
    pattern = cfg['pattern']
    kind = cfg['material']
    rough = ROUGHNESS[kind]
    if pattern and pattern['kind'] == 'checker':
        cell = fit(perimeter_cm, pattern['cell'] * 2) / 2
        col, row, height, tone = grid_weave(x, y, cell)
        dyes = np.stack([srgb(c) for c in pattern['colors']])
        albedo = dyes[((row + col) % 2).astype(int)]
        for band in pattern['bands']:
            lo = band['at'] * height_cm
            inside = (y >= lo) & (y < lo + band['height'] * height_cm)
            palette = np.stack([srgb(c) for c in band['colors']])
            albedo[inside] = palette[((row + col)[inside] % len(palette)).astype(int)]
            edge = inside & ((y - lo < cell * .12) | (lo + band['height'] * height_cm - y < cell * .12))
            tone[edge] *= .6
    elif pattern and pattern['kind'] == 'stripes':
        period = fit(perimeter_cm, pattern['period'])
        f = (x / period) % 1
        bounds = np.cumsum(pattern['widths'])
        index = np.minimum(np.searchsorted(bounds, f, side='right'), len(bounds) - 1)
        albedo = np.stack([srgb(c) for c in pattern['colors']])[index]
        thread = .12
        across = (x / thread) % 1
        height, tone = pad(across, (y / (thread * 3)) % 1)
        tone = .9 + .1 * tone
        if pattern['lines']:
            weft = (y / pattern['lines']) % 1
            tone = tone * np.where(weft < .14, .82, 1)
            height = height * np.where(weft < .14, .6, 1)
    elif pattern and pattern['kind'] == 'pixel':
        tile = fit(perimeter_cm, pattern['tile'])
        n = pattern['grid']
        cell = tile / n
        col, row, height, tone = grid_weave(x, y, cell)
        c = (n - 1) / 2
        s = np.abs(col % n - c) + np.abs(row % n - c)
        albedo = np.broadcast_to(srgb(pattern['base']), (h, w, 3)).copy()
        albedo[s <= c] = srgb(pattern['motif'])
        if pattern['accent']:
            albedo[s <= c * .4] = srgb(pattern['accent'])
    elif kind == 'leather':
        height = pebble(x, y, .25)
        tone = .93 + .07 * height
        albedo = np.broadcast_to(srgb(cfg['colors']['body']), (h, w, 3)).copy()
    elif kind == 'canvas':
        height = twill(x, y, .08)
        tone = .9 + .1 * height
        albedo = np.broadcast_to(srgb(cfg['colors']['body']), (h, w, 3)).copy()
    else:
        strand = fit(perimeter_cm, STRAND_CM[kind] * 2) / 2
        height, tone = plait(x, y, strand, kind in ('tikog', 'pandan'))
        albedo = np.broadcast_to(srgb(cfg['colors']['body']), (h, w, 3)).copy()
    albedo = np.clip(albedo * tone[..., None], 0, 1)
    roughness = np.clip(rough + .16 * (1 - height), 0, 1)
    return albedo, height, roughness, ppcm


def pebble(x, y, size):
    """Seamless-enough leather grain from overlapping sines."""
    u, v = x / size, y / size
    g = (np.sin(TAU * (u + .3 * np.sin(TAU * v * .37))) * np.sin(TAU * (v + .3 * np.sin(TAU * u * .41))))
    return .5 + .5 * np.abs(g) ** .6


def twill(x, y, thread):
    return .5 + .5 * np.sin(TAU * (x + y) / (thread * 2)) * (.7 + .3 * np.sin(TAU * x / thread))


def normal_map(height, strength, wrap_v=True):
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * .5
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * .5
    if not wrap_v:
        dy[0] = height[1] - height[0]
        dy[-1] = height[-1] - height[-2]
    n = np.stack((-strength * dx, -strength * dy, np.ones_like(dx)), axis=-1)
    return .5 + .5 * n / np.linalg.norm(n, axis=-1, keepdims=True)


def image(name, rgb, color_data=True):
    h, w = rgb.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False)
    img.colorspace_settings.name = 'sRGB' if color_data else 'Non-Color'
    rgba = np.empty((h, w, 4), np.float32)
    rgba[:, :, :3] = rgb if rgb.ndim == 3 else rgb[:, :, None]
    if rgb.dtype == np.uint8:
        rgba[:, :, :3] *= 1 / 255
    rgba[:, :, 3] = 1
    img.pixels.foreach_set(rgba.ravel())
    img.file_format = 'PNG'
    img.pack()
    return img


def cloth_tile(color, canvas, size=256, cm=6.0):
    """A square tile of lining cloth, `cm` across."""
    y, x = np.indices((size, size), dtype=np.float32) * (cm / size)
    if canvas:
        thread = .1
        rel = .5 + .25 * np.sin(TAU * x / thread) + .25 * np.sin(TAU * y / thread)
    else:
        rel = twill(x, y, .06)
    slub = .5 + .5 * np.sin(TAU * (y / cm * 3 + .2 * np.sin(TAU * x / cm * 2)))
    albedo = srgb(color) * (.9 + .08 * rel + .02 * slub)[..., None]
    return np.clip(albedo, 0, 1), rel


# --------------------------------------------------------------- materials

def principled(name, color, roughness, metal=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = linear(color)
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metal
    mat.diffuse_color = linear(color)
    return mat


def textured(name, albedo, normal=None, rough=None, strength=1.0):
    mat = principled(name, '#FFFFFF', .8)
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    shader = nodes.get('Principled BSDF')

    def node(img):
        n = nodes.new('ShaderNodeTexImage')
        n.image = img
        return n

    base = node(albedo)
    link(base.outputs['Color'], shader.inputs['Base Color'])
    if normal is not None:
        bump = nodes.new('ShaderNodeNormalMap')
        bump.inputs['Strength'].default_value = strength
        link(node(normal).outputs['Color'], bump.inputs['Color'])
        link(bump.outputs['Normal'], shader.inputs['Normal'])
    if rough is not None:
        link(node(rough).outputs['Color'], shader.inputs['Roughness'])
    nodes.active = base
    return mat


def grained(name, color, roughness, grain):
    """Solid color with a shared leather or cloth normal map."""
    mat = principled(name, color, roughness)
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = grain
    bump = nodes.new('ShaderNodeNormalMap')
    bump.inputs['Strength'].default_value = .5
    link(tex.outputs['Color'], bump.inputs['Color'])
    link(bump.outputs['Normal'], nodes.get('Principled BSDF').inputs['Normal'])
    return mat


# ---------------------------------------------------------------- geometry

class Bag:
    def __init__(self, cfg):
        self.cfg = cfg
        self.W, self.H, self.D = cfg['W'], cfg['H'], cfg['D']
        profile, self.exp = PROFILES[cfg['shape']]
        self.pk = [p[0] for p in profile]
        self.psx = [p[1] for p in profile]
        self.psy = [p[2] for p in profile]
        if 'base_ratio' in cfg:
            adjustment = np.clip(cfg['base_ratio'] * self.psx[-1] / self.psx[0] - 1, -.10, .10)
            self.psx = [w * (1 + adjustment * (1 - k)) for k, w in zip(self.pk, self.psx)]
        self.base = .005 if cfg['shape'] == 'satchel' else 0.0
        self.collection = bpy.context.collection

    # --- primitives

    def empty(self, name, parent=None, loc=(0, 0, 0)):
        obj = bpy.data.objects.new(name, None)
        self.collection.objects.link(obj)
        obj.parent = parent
        obj.location = loc
        obj.empty_display_size = .01
        bpy.context.view_layer.update()
        return obj

    def mesh(self, name, verts, faces, mat, parent, uvs=None, smooth=True):
        origin = parent.matrix_world.translation
        data = bpy.data.meshes.new(name)
        data.from_pydata([Vector(p) - origin for p in verts], [], faces)
        data.update()
        obj = bpy.data.objects.new(name, data)
        self.collection.objects.link(obj)
        obj.parent = parent
        data.materials.append(mat)
        layer = data.uv_layers.new(name='UVMap')
        if uvs:
            for poly, coords in zip(data.polygons, uvs):
                for index, uv in zip(poly.loop_indices, coords):
                    layer.data[index].uv = uv
        if smooth:
            for p in data.polygons:
                p.use_smooth = True
        return obj

    def tube(self, name, path, wide, deep, mat, parent, hint=(0, -1, 0), sides=10, closed=False):
        """Elliptical tube along a path. `hint` (or one per point) is the flat side's normal."""
        pts = [Vector(p) for p in path]
        if closed:
            pts.append(pts[0].copy())
        hints = hint if isinstance(hint, list) else [hint] * len(pts)
        if closed:
            hints = hints + [hints[0]]
        verts, faces, uvs = [], [], []
        length = [0.0]
        for a, b in zip(pts, pts[1:]):
            length.append(length[-1] + (b - a).length)
        for j, p in enumerate(pts):
            direction = (pts[min(j + 1, len(pts) - 1)] - pts[max(j - 1, 0)])
            if closed and j in (0, len(pts) - 1):
                direction = pts[1] - pts[-2]
            direction.normalize()
            h = Vector(hints[j])
            if abs(h.normalized().dot(direction)) > .995:
                h = Vector((1, 0, 0)) if abs(direction.x) < .9 else Vector((0, 0, 1))
            a_axis = h.cross(direction).normalized()
            b_axis = direction.cross(a_axis).normalized()
            for k in range(sides):
                t = TAU * k / sides
                verts.append(p + a_axis * (wide * math.cos(t)) + b_axis * (deep * math.sin(t)))
            if j:
                for k in range(sides):
                    s, e = (j - 1) * sides + k, (j - 1) * sides + (k + 1) % sides
                    faces.append([s, e, e + sides, s + sides])
                    v0, v1 = length[j - 1] / .03, length[j] / .03
                    uvs.append([(v0, k / sides), (v0, (k + 1) / sides), (v1, (k + 1) / sides), (v1, k / sides)])
        if not closed:
            for j in (0, len(pts) - 1):
                cap = list(range(j * sides, (j + 1) * sides))
                if not j:
                    cap.reverse()
                faces.append(cap)
                uvs.append([(.5, .5)] * sides)
        return self.mesh(name, verts, faces, mat, parent, uvs)

    def oval(self, name, center, radii, mat, parent):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=7, location=center)
        obj = bpy.context.object
        obj.name = name
        obj.scale = radii
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        obj.parent = parent
        obj.location = Vector(center) - parent.matrix_world.translation
        obj.data.materials.append(mat)
        for p in obj.data.polygons:
            p.use_smooth = True
        return obj

    def box(self, name, center, dims, mat, parent, edge=.0012):
        bpy.ops.mesh.primitive_cube_add(size=1, location=center)
        obj = bpy.context.object
        obj.name = name
        obj.dimensions = dims
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        obj.parent = parent
        obj.location = Vector(center) - parent.matrix_world.translation
        obj.data.materials.append(mat)
        bevel = obj.modifiers.new('Rounded edges', 'BEVEL')
        bevel.width = min(edge, min(dims) * .45)
        bevel.segments = 2
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=bevel.name)
        return obj

    def ring(self, name, center, rx, rz, wire, mat, parent, tilt=0.0):
        path = [(center[0] + rx * math.cos(t) * math.cos(tilt), center[1] + rx * math.cos(t) * math.sin(tilt),
                 center[2] + rz * math.sin(t)) for t in np.linspace(0, TAU, 24, endpoint=False)]
        return self.tube(name, path, wire, wire, mat, parent, (-math.sin(tilt), math.cos(tilt), 0), 7, True)

    def planar_uv(self, obj, tile):
        """Box-projected UVs in units of `tile` metres for grained parts."""
        data = obj.data
        uv = data.uv_layers.active
        for poly in data.polygons:
            axis = max(range(3), key=lambda a: abs(poly.normal[a]))
            for i in poly.loop_indices:
                p = data.vertices[data.loops[i].vertex_index].co
                uv.data[i].uv = ((p.y if axis == 0 else p.x) / tile, (p.y if axis == 2 else p.z) / tile)

    # --- the shell's cross-sections

    def half(self, z, inset=0.0):
        """Outer half-width and half-depth at height z, minus an inset."""
        k = (z - self.base) / (self.H - self.base)
        a = self.W / 2 * np.interp(k, self.pk, self.psx) - inset
        b = self.D / 2 * np.interp(k, self.pk, self.psy) - inset
        return a, b

    def outline(self, a, b, count=AROUND):
        """Superellipse with even arc spacing, starting at the back centre, anticlockwise."""
        angle = np.linspace(math.pi / 2, math.pi / 2 + TAU, 2049)
        xx, yy = np.cos(angle), np.sin(angle)
        xs = a * np.sign(xx) * np.abs(xx) ** (2 / self.exp)
        ys = b * np.sign(yy) * np.abs(yy) ** (2 / self.exp)
        arc = np.r_[0, np.cumsum(np.hypot(np.diff(xs), np.diff(ys)))]
        d = np.linspace(0, arc[-1], count, endpoint=False)
        return list(zip(np.interp(d, arc, xs), np.interp(d, arc, ys))), arc[-1]

    def wall_y(self, x, z, inset=0.0):
        """Distance from the centre plane to the wall at x, z (front and back are symmetric)."""
        a, b = self.half(z, inset)
        f = max(0.0, 1 - abs(x / a) ** self.exp)
        return b * f ** (1 / self.exp)

    def loft(self, name, rings, mat, parent, uv_scale, invert=False, cap=None, cap_uv=(1, 1), cap_v=.5, uv_floor=0):
        """Rings of AROUND points. uv: u around (fraction), v = z * uv_scale."""
        n = AROUND
        verts, faces, uvs = [], [], []
        for j, ring in enumerate(rings):
            verts.extend(ring)
            if not j:
                continue
            for i in range(n):
                s, t = (j - 1) * n + i, (j - 1) * n + (i + 1) % n
                quad = [s, t, t + n, s + n]
                za, zb = (rings[j - 1][0][2] - uv_floor) * uv_scale, (ring[0][2] - uv_floor) * uv_scale
                coords = [(i / n, za), ((i + 1) / n, za), ((i + 1) / n, zb), (i / n, zb)]
                faces.append(quad[::-1] if invert else quad)
                uvs.append(coords[::-1] if invert else coords)
        if cap is not None:
            ids = list(range(cap * n, (cap + 1) * n))
            if (cap == 0) != invert:
                ids.reverse()
            faces.append(ids)
            uvs.append([(verts[i][0] * cap_uv[0] + .5, verts[i][1] * cap_uv[1] + cap_v) for i in ids])
        return self.mesh(name, verts, faces, mat, parent, uvs)

    # --- build

    def build(self):
        cfg, W, H, D = self.cfg, self.W, self.H, self.D
        self.root = self.empty('BagRoot')
        self.body = self.empty('Body', self.root)
        self.interior = self.empty('Interior', self.root)
        self.empty('InteriorTarget', self.root, (0, 0, H * .45))
        self.materials()

        rings = []
        for k in RING_HEIGHTS:
            z = self.base + (H - self.base) * k
            pts, perimeter = self.outline(*self.half(z))
            rings.append([(x, y, z) for x, y in pts])
        self.perimeter = perimeter
        photo = 'panel' in cfg
        cap_scale = min(1 / H, .72 / D) if photo else 1 / H
        cap_v = D * cap_scale / 2 + .025 if photo else .5
        floor = self.base if photo else 0
        self.loft('Woven body', rings, self.weave, self.body, 1 / (H - floor), cap=0,
                  cap_uv=(1 / perimeter, cap_scale), cap_v=cap_v, uv_floor=floor)
        self.rim = rings[-1]

        lining = []
        for f in np.linspace(0, 1, 9):
            z = self.base + FLOOR + (H - self.base - FLOOR) * f ** 1.2
            pts, _ = self.outline(*self.half(z, WALL))
            lining.append([(x, y, z) for x, y in pts])
        self.loft('Lining', lining, self.lining, self.interior, 1 / .06, invert=True, cap=0, cap_uv=(1 / .06, 1 / .06))
        self.lining_top = lining[-1]

        top = [rings[-1], lining[-1]]
        verts = top[0] + top[1]
        faces = [[i, (i + 1) % AROUND, AROUND + (i + 1) % AROUND, AROUND + i] for i in range(AROUND)]
        uvs = [[(i / AROUND * 30, 0), ((i + 1) / AROUND * 30, 0), ((i + 1) / AROUND * 30, 1), (i / AROUND * 30, 1)]
               for i in range(AROUND)]
        self.mesh('Bound rim', verts, faces, self.binding, self.body, uvs)
        a, b = self.half(H)
        welt, _ = self.outline(a + .0006, b + .0006)
        self.tube('Rolled rim welt', [(x, y, H + .0006) for x, y in welt], .0021, .0021,
                  self.binding, self.body, (0, 0, 1), 8, True)
        self.tube('Base welt', rings[1], .0011, .0011, self.binding, self.body, (0, 0, 1), 6, True)

        self.pockets()
        shape, handle = cfg['shape'], cfg['handle']
        if shape in ('satchel', 'clutch'):
            self.flap()
        if handle == 'double_handles':
            self.tote_handles()
        elif handle == 'top_handle':
            self.top_handle()
        elif handle == 'crossbody_strap':
            self.strap()
        if shape == 'satchel':
            for x in (-W * .34, W * .34):
                for y in (-D * .3, D * .3):
                    # Below the lining floor (base + FLOOR), so the feet never show inside.
                    self.oval('Brass foot', (x, y, .0035), (.006, .006, .0035), self.brass, self.body)
        for obj in self.root.children_recursive:
            if obj.type == 'MESH' and obj.data.materials and obj.data.materials[0] in self.grained:
                self.planar_uv(obj, .03)
        self.cavity()

    def cavity(self):
        """Darken the interior toward the floor, as light reaches less of it (exported as COLOR_0)."""
        depth = self.H - self.base
        for obj in self.interior.children_recursive:
            if obj.type != 'MESH':
                continue
            attr = obj.data.color_attributes.new(name='Cavity', type='FLOAT_COLOR', domain='POINT')
            offset = obj.matrix_world.translation.z
            for vertex in obj.data.vertices:
                k = min(1.0, max(0.0, (vertex.co.z + offset - self.base) / depth))
                value = .42 + .58 * k ** .65
                attr.data[vertex.index].color = (value, value, value, 1)

    def materials(self):
        cfg = self.cfg
        colors = cfg['colors']
        perimeter_cm = self.outline(*self.half(self.H))[1] * 100
        albedo, height, rough, ppcm = body_surface(cfg, perimeter_cm, self.H * 100)
        strength = 2.2 if cfg['material'] in ('canvas', 'leather') else 3.0
        photo = 'panel' in cfg
        slope = .14 * ppcm if photo else strength * 20 / ppcm
        self.weave = textured('Woven ' + cfg['material'], image('photo-weave-albedo' if photo else 'weave-albedo', albedo),
                              image('weave-normal', normal_map(height, slope, wrap_v=not photo), False),
                              image('weave-roughness', rough, False), .9)
        canvas = cfg['lining'] == 'canvas'
        cloth, relief = cloth_tile(colors['lining'], canvas)
        cloth_normal = image('cloth-normal', normal_map(relief, 2.0), False)
        self.lining = textured('Lining ' + cfg['lining'], image('lining-albedo', cloth), cloth_normal, None, .5)
        self.lining.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value = .93
        pocket_color = '#%02X%02X%02X' % tuple(int(v * 255) for v in (srgb(colors['lining']) * .62 + srgb(colors['trim']) * .38))
        cloth, _ = cloth_tile(pocket_color, canvas)
        self.pocket_cloth = textured('Pocket cloth', image('pocket-albedo', cloth), cloth_normal, None, .5)
        self.pocket_cloth.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value = .93
        y, x = np.indices((256, 256), dtype=np.float32) * (3 / 256)
        leather_grain = image('leather-normal', normal_map(pebble(x, y, .2), 1.5), False)
        self.handle_leather = grained('Handle leather', colors['handle'], .5, leather_grain)
        self.trim_leather = grained('Trim leather', colors['trim'], .5, leather_grain)
        self.binding = principled('Woven binding', colors['binding'], .72)
        self.brass = principled('Brass', BRASS, .28, .95)
        self.zip_tape = principled('Zip tape', '#3A302A', .9)
        self.grained = {self.handle_leather, self.trim_leather}

    # --- pockets

    def panel(self, name, side, x0, width, z0, z1, mat, bulge=.006, channels=1, inset=0.0):
        """A sewn patch pocket on the lining wall; side -1 is the front wall."""
        cols, rows = 16, 4
        verts, faces, uvs = [], [], []
        for j in range(rows + 1):
            v = j / rows
            z = z0 + (z1 - z0) * v
            for i in range(cols + 1):
                u = i / cols
                x = x0 + (u - .5) * width
                ease = bulge * abs(math.sin(math.pi * channels * u)) ** .8 * v ** .7
                y = side * (self.wall_y(x, z, WALL) - .0012 - inset - ease)
                verts.append((x, y, z))
                if i and j:
                    n = j * (cols + 1) + i
                    quad = [n - cols - 2, n - cols - 1, n, n - 1]
                    faces.append(quad if side > 0 else quad[::-1])
                    c = [((x - width / cols) / .06, (z - (z1 - z0) / rows) / .06), (x / .06, (z - (z1 - z0) / rows) / .06),
                         (x / .06, z / .06), ((x - width / cols) / .06, z / .06)]
                    uvs.append(c if side > 0 else c[::-1])
        obj = self.mesh(name, verts, faces, mat, self.interior, uvs)
        solid = obj.modifiers.new('Cloth', 'SOLIDIFY')
        solid.thickness = .0008
        mouth = verts[-(cols + 1):]
        self.tube(name + ' hem', mouth, .0011, .0009, self.binding, self.interior, (0, side, 0), 6)
        return mouth

    def pockets(self):
        H, cfg = self.H, self.cfg
        low, high = self.base + FLOOR + H * .18, self.base + H * .68
        a = self.half(high, WALL)[0]
        front = [p for p in cfg['pockets'] if p in ('slip_pocket', 'interior_slip', 'bottle_slip', 'pen_slip')]
        weights = {'slip_pocket': 1, 'interior_slip': 1, 'bottle_slip': .5, 'pen_slip': .4}
        if front:
            total = sum(weights[p] for p in front)
            span = a * 2 * .78
            gap = .012
            x = -span / 2
            for p in front:
                width = (span - gap * (len(front) - 1)) * weights[p] / total
                top = high + (H * .08 if p == 'bottle_slip' else 0)
                self.panel(p.replace('_', ' ').capitalize(), -1, x + width / 2, width, low, top, self.pocket_cloth,
                           channels=2 if p == 'pen_slip' else 1)
                x += width + gap
        if 'interior_zip' in cfg['pockets']:
            self.zipper(1, self.base + H * .80, a * 1.3, self.interior, WALL + .0016, inward=True)
        if 'back_slip' in cfg['pockets']:
            top = self.base + H * (.62 if 'interior_zip' in cfg['pockets'] else .68)
            self.panel('Back slip pocket', 1, 0, a * 2 * .7, low, top, self.pocket_cloth)
        if 'divider_pocket' in cfg['pockets']:
            self.divider()
        if 'key_leash' in cfg['pockets']:
            self.key_leash(a)
        if 'exterior_zip' in cfg['pockets']:
            self.zipper(-1, self.base + H * .62, a * 1.2, self.body, -.0012, inward=False)

    def zipper(self, side, z, width, parent, inset, inward):
        xs = np.linspace(-width / 2, width / 2, 33)
        sign = -1 if inward else 1

        def line(dz, off):
            return [(x, side * (self.wall_y(x, z + dz, 0) - inset * 1 - sign * off), z + dz) for x in xs]
        a, b = line(-.005, 0), line(.005, 0)
        n = len(xs)
        faces = [[i, i + 1, n + i + 1, n + i] if side * (1 if inward else -1) < 0 else [i, n + i, n + i + 1, i + 1]
                 for i in range(n - 1)]
        self.mesh('Zip tape', a + b, faces, self.zip_tape, parent)
        self.tube('Zip teeth', line(0, .0008), .0013, .0011, self.brass, parent, (0, side, 0), 5)
        x = -width * .32
        y = side * (self.wall_y(x, z, 0) - inset - sign * .0025)
        self.box('Zip slider', (x, y, z), (.008, .0035, .0045), self.brass, parent, .0008)
        self.box('Zip pull', (x + .001, y + side * sign * .0006, z - .011), (.005, .0016, .014),
                 self.trim_leather, parent, .0006)

    def divider(self):
        z0, z1 = self.base + FLOOR + .002, self.base + self.H * .6
        a = self.half(z1, WALL)[0] * .96
        verts, faces = [], []
        cols = 12
        for j, z in enumerate((z0, z1)):
            for i in range(cols + 1):
                x = (i / cols - .5) * 2 * a
                verts.append((x, .0025 * math.sin(math.pi * i / cols * 2) * j, z))
        faces = [[i, i + 1, cols + 2 + i, cols + 1 + i] for i in range(cols)]
        obj = self.mesh('Divider pocket', verts, faces, self.pocket_cloth, self.interior)
        self.planar_uv(obj, .06)
        solid = obj.modifiers.new('Cloth', 'SOLIDIFY')
        solid.thickness = .0018
        solid.offset = 0
        self.tube('Divider hem', verts[cols + 1:], .0016, .0012, self.binding, self.interior, (0, 1, 0), 6)

    def key_leash(self, a):
        x = a * .55
        z = self.base + self.H * .86
        y = self.wall_y(x, z, WALL) - .002
        self.box('Key leash', (x, y, z - .022), (.011, .0025, .045), self.trim_leather, self.interior, .001)
        self.ring('Key ring', (x, y - .003, z - .05), .008, .008, .0012, self.brass, self.interior, 0)

    # --- closures

    def flap(self):
        W, H, D, cfg = self.W, self.H, self.D, self.cfg
        clutch = cfg['shape'] == 'clutch'
        top_b = self.half(H)[1]
        hinge_y = top_b - (.004 if clutch else .012)
        photo = 'panel' in cfg
        if photo and not clutch:
            hinge_y = max(-.4 * top_b, hinge_y - .006)
        # Leave room for the lining thickness above the rolled rim.
        lift = .0065 if photo else .0035
        pivot = self.empty('FlapPivot', self.root, (0, hinge_y, H + lift))
        pivot['openAngle'] = -math.radians(172 if clutch else 120)
        flap = self.empty('Flap', pivot)
        gap = .0045
        r = min(.012, max(.006, D * .08))
        front_top = max(top_b, self.half(max(self.base, H - r))[1]) + gap
        # The centre path: across the top, tangent over the shoulder, then down the front wall.
        path = [Vector((0, hinge_y, H + lift)), Vector((0, -front_top + r, H + lift))]
        corner = [Vector((0, -front_top + r - r * math.sin(t), H + lift - r + r * math.cos(t)))
                  for t in np.linspace(0, math.pi / 2, 6)[1:]]
        path += corner
        for z in np.linspace(path[-1].z - .004, self.base + H * .02, 30):
            path.append(Vector((0, -max(front_top, self.half(z)[1] + gap), z)))
        arc = np.r_[0, np.cumsum([(b - a).length for a, b in zip(path, path[1:])])]
        flat_len = arc[1]
        top_len = arc[len(corner) + 1]

        def drop(u):
            if clutch:
                return H * (.40 + .22 * (1 - abs(u)) ** 1.3)
            return H * .42 - .014 * (1 - math.sqrt(max(0.0, 1 - abs(u) ** 6)))

        half_w = self.half(H)[0] * (1.0 if clutch else .94)
        cols = 20
        n_flat, n_corner, n_drop = 8, 4, 14
        rows = n_flat + n_corner + n_drop
        verts, faces, uvs, along = [], [], [], []
        perimeter = self.perimeter
        for i in range(cols + 1):
            u = i / cols * 2 - 1
            d_u = drop(u)
            reach = top_len + d_u
            samples = np.concatenate([
                np.linspace(0, flat_len, n_flat, endpoint=False),
                np.linspace(flat_len, top_len, n_corner, endpoint=False),
                np.linspace(top_len, reach, n_drop + 1),
            ])
            for s in samples:
                p = [np.interp(s, arc, [q[c] for q in path]) for c in range(3)]
                x = u * half_w
                # Pull the flap edges back smoothly to the rounded corners of the body.
                back = (abs(u) ** 6) * .25 * max(0.0, top_b - self.wall_y(min(abs(x), half_w * .999), p[2]))
                ease = min(1.0, max(0.0, (s - top_len) / max(.018, d_u * .28)))
                verts.append((x, p[1] + back * ease, p[2]))
                along.append(float(s))
        front = np.array(self.rim[AROUND // 4:3 * AROUND // 4 + 1])
        front_u = np.linspace(.25, .75, len(front))

        def flap_uv(k):
            if 'panel' in cfg:
                # The closed flap registers with the upright front panel. Fold
                # the upper weave back over the lid at the rounded shoulder.
                u = np.interp(verts[k][0], front[:, 0], front_u)
                v = min(1, (verts[k][2] - self.base) / (H - self.base)) - max(0, top_len - along[k]) / H
                return u, max(0, v)
            return verts[k][0] / perimeter + .5, 1 - along[k] / H

        for i in range(cols):
            for j in range(rows):
                a, b = i * (rows + 1) + j, (i + 1) * (rows + 1) + j
                faces.append([a, a + 1, b + 1, b])
                uvs.append([flap_uv(k) for k in (a, a + 1, b + 1, b)])
        outer = self.mesh('Woven flap', verts, faces, self.weave, flap, uvs)
        bpy.context.view_layer.update()
        normals = [v.normal.copy() for v in outer.data.vertices]
        inner = [Vector(v) - nrm * .0028 for v, nrm in zip(verts, normals)]
        lining_uv = [[(inner[k].x / .06, (inner[k].y + inner[k].z) / .06) for k in reversed(f)] for f in faces]
        self.mesh('Flap lining', inner, [f[::-1] for f in faces], self.lining, flap, lining_uv)
        edge = [Vector(verts[k]) - normals[k] * .0014 for k in range(rows + 1)]
        edge += [Vector(verts[i * (rows + 1) + rows]) - normals[i * (rows + 1) + rows] * .0014 for i in range(1, cols)]
        edge += [Vector(verts[cols * (rows + 1) + j]) - normals[cols * (rows + 1) + j] * .0014 for j in range(rows, -1, -1)]
        self.tube('Flap binding', edge, .0019, .0019, self.binding, flap, (0, 0, 1), 7)
        tip = Vector(verts[cols // 2 * (rows + 1) + rows])
        if clutch:
            self.oval('Brass snap', (0, tip.y - .002, tip.z + .012), (.0065, .0025, .0065), self.brass, flap)
            return
        # Satchel: a leather tongue over the flap into a brass lock on the body.
        tongue = []
        for s in np.linspace(top_len * .55, top_len + drop(0) + .016, 22):
            p = [np.interp(s, arc, [q[c] for q in path]) for c in range(3)]
            tongue.append(Vector((0, p[1] - .0035 if s > top_len else p[1], p[2] + (.0035 if s <= top_len else 0))))
        verts = [p + Vector((dx, 0, 0)) for p in tongue for dx in (-.016, .016)]
        faces = [[2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2] for j in range(len(tongue) - 1)]
        tab = self.mesh('Leather tongue', verts, faces, self.trim_leather, flap)
        solid = tab.modifiers.new('Leather', 'SOLIDIFY')
        solid.thickness = .0025
        end = tongue[-1]
        self.box('Lock plate', (0, end.y - .001, end.z - .002), (.034, .006, .024), self.brass, self.body, .002)
        self.oval('Push lock', (0, end.y - .0045, end.z + .006), (.011, .003, .007), self.brass, flap)

    # --- handles and strap

    def tote_handles(self):
        W, H, D = self.W, self.H, self.D
        span = W * .22
        tall = min(H * .6, .2)
        for side, label in ((-1, 'Front'), (1, 'Back')):
            y0 = side * (self.wall_y(0, H) + (.006 if 'panel' in self.cfg else .0035))
            anchor_z = H - (.03 if 'panel' in self.cfg else .006)
            pivot = self.empty('HandlePivot_' + label, self.root, (0, y0, anchor_z))
            path = [(-span * math.cos(t), y0 + side * .004 * math.sin(t),
                     H - .03 + (tall + .024) * max(0.0, math.sin(t)) ** .85) for t in np.linspace(0, math.pi, 49)]
            self.tube('Handle_' + label, path, .0075, .0024, self.handle_leather, pivot, (0, side, 0), 10)
            for x in (-span, span):
                y = side * (self.wall_y(x, H - .03) + .0028)
                self.box('Handle tab', (x, y, H - .03), (.022, .004, .048), self.handle_leather, self.body, .0016)
                for dz in (-.008, -.04):
                    self.oval('Rivet', (x, y + side * .0024, H - .03 + dz + .016), (.0032, .0016, .0032),
                              self.brass, self.body)

    def top_handle(self):
        W, H, cfg = self.W, self.H, self.cfg
        if cfg['shape'] == 'satchel':
            # Fixed handle behind the flap hinge, leaning back so the open flap clears it.
            span = W * .24
            # Photo flaps register with the front panel. Seat the fixed
            # mounts on the rear welt, clear of the hinge throughout Peek.
            y0 = self.half(H)[1] + (.004 if 'panel' in cfg else -.006)
            tall = min(H * .45, .1)
            path = [(-span * math.cos(t), y0 + .85 * tall * max(0.0, math.sin(t)) ** .9,
                     H + .012 + tall * max(0.0, math.sin(t)) ** .9) for t in np.linspace(0, math.pi, 49)]
            self.tube('Top handle', path, .0068, .0068, self.handle_leather, self.body, (0, -1, 1), 12)
            for x in (-span, span):
                self.box('Handle mount', (x, y0, H + .004), (.012, .016, .012), self.trim_leather, self.body, .002)
                self.ring('Handle ring', (x, y0, H + .012), .0045, .0065, .0015, self.brass, self.body)
            return
        # Sling: a handle across the opening, hinged at the sides so Peek folds it back.
        a = self.half(H)[0]
        pivot = self.empty('HandlePivot_Back', self.root, (0, 0, H - .012))
        tall = min(H * .55, .12)
        span = max(a, self.half(H - .012)[0]) + .010 if 'panel' in cfg else a * .96
        path = [(-span * math.cos(t), 0, H - .012 + tall * max(0.0, math.sin(t)) ** .8)
                for t in np.linspace(0, math.pi, 49)]
        self.tube('Handle_Back', path, .0065, .0065, self.handle_leather, pivot, (0, -1, 0), 12)
        for s in (-1, 1):
            self.box('Side tab', (s * (a + .002), 0, H - .018), (.004, .018, .03), self.trim_leather, self.body, .0012)
            self.ring('Side ring', (s * (a + .004), 0, H - .012), .006, .006, .0014, self.brass, self.body,
                      math.pi / 2)

    def strap(self):
        H, D = self.H, self.D
        a = self.half(H)[0]
        b = self.half(H)[1]
        for s in (-1, 1):
            self.box('Strap tab', (s * (a + .002), 0, H - .02), (.004, .016, .03), self.trim_leather, self.body, .0012)
            self.ring('Strap D-ring', (s * (a + .004), 0, H - .006), .006, .006, .0015, self.brass, self.body,
                      math.pi / 2)
        controls = [(-a - .004, 0, H), (-a * .95, b + .03, H + .03), (-a * .8, b + .06, H * .45),
                    (-a * .55, b + .08, .006), (0, b + .11, .004), (a * .55, b + .08, .006),
                    (a * .8, b + .06, H * .45), (a * .95, b + .03, H + .03), (a + .004, 0, H)]
        path = catmull(controls, 10)
        hints = []
        for p in path:
            out = Vector((p.x, p.y, 0)).normalized() if p.xy.length > 1e-6 else Vector((0, 1, 0))
            w = min(1.0, max(0.0, 1 - p.z / .03))
            hints.append(tuple((out * (1 - w) + Vector((0, 0, 1)) * w).normalized()))
        self.tube('Crossbody strap', path, .009, .0018, self.handle_leather, self.body, hints, 10)


def catmull(controls, steps):
    p = [Vector(c) for c in controls]
    seq = [p[0]] + p + [p[-1]]
    out = []
    for a, b, c, d in zip(seq, seq[1:], seq[2:], seq[3:]):
        for t in np.linspace(0, 1, steps, endpoint=False):
            out.append(.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t
                             + (-a + 3 * b - 3 * c + d) * t * t * t))
    return out + [p[-1]]


def main():
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if len(args) != 2:
        raise SystemExit('usage: generate.py -- CONFIG.json OUT.glb')
    source, target = Path(args[0]), Path(args[1])
    try:
        raw = json.loads(source.read_text())
    except (OSError, ValueError):
        raw = {}
    cfg = read_config(raw)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'
    bpy.context.scene['generator'] = GENERATOR
    rgba = load_photo(raw.get('photo') if isinstance(raw, dict) else None)
    extracted = extract_panel(rgba) if rgba is not None else None
    del rgba
    if extracted is not None:
        panel, sampled, cfg['base_ratio'] = extracted
        panel, piping = strip_clutch_flap(panel)
        cfg['panel'] = panel
        cfg['sampled_handle'] = sampled
        colors = cfg['colors']
        if sampled:
            for key in ('trim', 'handle', 'binding'):
                if colors[key].upper() == DEFAULT_COLORS['trim']:
                    colors[key] = sampled
        if piping and colors['binding'].upper() in (DEFAULT_COLORS['trim'], (sampled or '').upper()):
            colors['binding'] = piping
    bag = Bag(cfg)
    bag.build()

    bpy.ops.object.select_all(action='DESELECT')
    for obj in [bag.root, *bag.root.children_recursive]:
        obj.select_set(True)
    target.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(target), export_format='GLB', use_selection=True, export_apply=True,
        export_yup=True, export_extras=True, export_vertex_color='ACTIVE', export_image_format='WEBP', export_image_quality=85,
        export_animations=False, export_cameras=False, export_lights=False,
    )
    triangles = sum(len(p.vertices) - 2 for o in bag.root.children_recursive if o.type == 'MESH'
                    for p in o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.polygons)
    print(json.dumps({'ok': True, 'shape': cfg['shape'], 'triangles': triangles,
                      'photo': extracted is not None, 'bytes': target.stat().st_size}), flush=True)


main()
