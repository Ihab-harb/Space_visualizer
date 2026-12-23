"""Check the Eros shape pair and build a conservative, north-first MSI display grid."""
import argparse
from pathlib import Path
import struct
from time import sleep
from urllib.request import Request, urlopen
import zlib
from hashlib import sha256

import numpy as np
import spiceypy as spice

WIDTH = 1024
CACHE = Path('pipeline/raw/shapes')
ARCHIVE = 'https://asc-pds-individual-investigations.s3.us-west-2.amazonaws.com/eros_global-albedo-maps_golish_2023/eros_global-albedo-maps_golish_2023.zip'
KERNEL = 'https://naif.jpl.nasa.gov/pub/naif/generic_kernels/dsk/asteroids/eros/near-a-msi-5-erosshape-v1_0_512q.bds'
# Local ZIP records in the 2023 archive. Fetch just the cylindrical filter 4
# members by range. Replacements must pass the pinned uncompressed digests.
MEMBERS = {
    'lbl': (929049664, 596, 'b91269b57ebad2df1091ca3544784b1269ec07d4b22279aa23c5ad7029ff4c01'),
    'xml': (1121047021, 2999, '5e9c236b5b423104587b9dc0d351896c07fe709e635c35aff74e9c2ab7ab2c97'),
    'tif': (929050319, 191996643, 'b8dfab8238fc49e8b327f58eddca8e38619b2a684f2667e589f529a03ab14c3b'),
}


def map_cells(xyz, width=WIDTH):
    """Body-fixed +Z north, +X prime meridian, +Y 90 degrees east."""
    x, y, z = xyz.T
    east = np.arctan2(y, x) % (2 * np.pi)
    colat = np.arctan2(np.hypot(x, y), z)
    return (colat * (width / (2 * np.pi))).astype(int).clip(0, width // 2 - 1), (
        east * (width / (2 * np.pi))).astype(int) % width


def ambiguous_cells(vertices, plates, width=WIDTH):
    """Mask every cell intersecting a radially back-facing plate, on either mesh.

    In an outward-wound closed mesh an extra pair of crossings includes an
    inward crossing. Bound each such plate with a spherical cap, then cover its
    entire latitude/longitude box. This deliberately masks some extra area.
    """
    mask = np.zeros((width // 2, width), bool)
    scale = width / (2 * np.pi)
    count = 0
    for start in range(0, len(plates), 100000):
        tri = vertices[plates[start:start + 100000]]
        a, b, c = tri.transpose(1, 0, 2)
        dot = (np.cross(b - a, c - a) * a).sum(axis=1)
        back = tri[dot <= 0]
        count += len(back)
        if not len(back):
            continue
        center = back.mean(axis=1)
        center /= np.linalg.norm(center, axis=1)[:, None]
        unit = back / np.linalg.norm(back, axis=2)[:, :, None]
        radius = np.arccos((unit * center[:, None, :]).sum(axis=2).min(axis=1).clip(-1, 1))
        if (radius >= np.pi / 2).any():
            raise ValueError('Unexpected plate spanning a hemisphere')
        lat = np.arcsin(center[:, 2])
        lon = np.arctan2(center[:, 1], center[:, 0])
        for phi, lam, r in zip(lat, lon, radius):
            y = (np.pi / 2 - phi) * scale
            rows = slice(max(0, int(np.floor(y - r * scale))), int(np.floor(y + r * scale)) + 1)
            if abs(phi) + r >= np.pi / 2:
                mask[rows, :] = True
            else:
                delta = np.arcsin(min(1, np.sin(r) / np.cos(phi)))
                cols = np.arange(np.floor((lam - delta) * scale), np.floor((lam + delta) * scale) + 1, dtype=int)
                mask[rows, cols % width] = True
    print('Back-facing plates and excluded cells:', count, mask.sum())
    return mask


def downsample(data, cols, rows, width=WIDTH):
    """Bin source centres. Never average across a missing sample."""
    sums = np.zeros((width // 2, width))
    for y, row in zip(rows, data):
        if 0 <= y < width // 2:
            values = np.where(np.isfinite(row) & (row >= 0), row, np.nan)
            sums[y] += np.bincount(cols, values, minlength=width)
    hits = np.bincount(rows[(rows >= 0) & (rows < width // 2)], minlength=width // 2)
    weights = hits[:, None] * np.bincount(cols, minlength=width)
    return sums / np.where(weights > 0, weights, np.nan)


def shape(q):
    path = CACHE / f'near-a-msi-5-erosshape-v1_0_{q}q.bds'
    handle = spice.dasopr(str(path))
    try:
        segment = spice.dlabfs(handle)
        desc = spice.dskgd(handle, segment)
        if (desc.center, desc.surfce, desc.frmcde, desc.dtype) != (2000433, 2000433, 2000433, 2):
            raise ValueError('Expected Eros in EROS_FIXED')
        nv, nt = spice.dskz02(handle, segment)
        if (nv, nt) != (6 * (q + 1)**2, 12 * q**2):
            raise ValueError('Unexpected ICQ mesh')
        return spice.dskv02(handle, segment, 1, nv), spice.dskp02(handle, segment, 1, nt) - 1
    finally:
        spice.dascls(handle)


def correspondence(low, plates, high):
    '''Measure ICQ vertices at corresponding face/row/column indices in km.'''
    coarse = low.reshape(6, 65, 65, 3)
    fine = high.reshape(6, 513, 513, 3)
    error = np.linalg.norm(coarse - fine[:, ::8, ::8], axis=-1)
    print('Shared node differences (km), median / p95 / max:', np.percentile(error, [50, 95, 100]))
    # NAIF orders quads by face, column, row. The two possible triangle
    # pairs are (A,D,B) (A,C,D) and (A,C,B) (B,C,D), for corners AB / CD.
    # Use the actual referenced vertices, including welded face boundaries.
    pairs = plates.reshape(6, 64, 64, 2, 3).swapaxes(1, 2)
    main = pairs[..., 0, 1] == pairs[..., 1, 2]
    a, b = low[pairs[..., 0, 0]], low[pairs[..., 0, 2]]
    c, d = low[pairs[..., 1, 1]], low[pairs[..., 1, 2]]
    print('Quads split on AD and BC:', main.sum(), (~main).sum())
    errors = []
    idx = np.arange(513)
    x = np.minimum(idx // 8, 63)
    u = (idx / 8 - x)[:, None]
    for face, reference in enumerate(fine):
        for row in idx:
            key = face, x[row], x
            v = u[row]
            # D's weight determines the other three barycentric weights.
            w = np.where(main[key][:, None], np.minimum(u, v), np.maximum(0, u + v - 1))
            interp = (a[key] * (1 - u - v + w) + b[key] * (u - w)
                      + c[key] * (v - w) + d[key] * w)
            errors.append(np.linalg.norm(interp - reference[row], axis=1))
    print('ICQ interpolation differences (km), median / p95 / max:', np.percentile(errors, [50, 95, 100]))
    return error.max()


def resample(pixels):
    # ISIS uses the upper-left edge, not the centre of the first pixel.
    # The extra first line falls north of the pole and contains only NoData.
    lon = np.pi + (-53410 + (np.arange(10682) + .5) * 10) / 17000
    lat = (26710 - (np.arange(5341) + .5) * 10) / 17000
    rows = np.floor((np.pi / 2 - lat) * WIDTH / (2 * np.pi)).astype(int)
    cols = np.floor(lon * WIDTH / (2 * np.pi)).astype(int) % WIDTH
    null = np.float32(-3.40282265508890445e38)
    if not (pixels[0] == null).all() or rows[0] != -1:
        raise ValueError('Unexpected polar row')
    if not np.isfinite(pixels).all() or ((pixels < 0) & (pixels != null)).any():
        raise ValueError('Unknown special pixels')
    print('Source missing:', (pixels == null).sum(), 'of', pixels.size)
    return downsample(pixels, cols, rows)


def placement(grid):
    # https://planetarynames.wr.usgs.gov/SearchResults?Feature+Type=9_Crater%2C+craters&Target=137_Eros
    # https://science.nasa.gov/photojournal/a-look-at-psyche/
    # The IAU Gazetteer puts Psyche at 31.6 N, 94.6 E. NEAR observed
    # bright exposures on its walls. Compare a neighbourhood with reflected
    # and half-turned controls, without using the readings as physical facts.
    y, x = np.ogrid[:WIDTH//2, :WIDTH]
    north = 90 - (y + .5) * 360 / WIDTH
    east = (x + .5) * 360 / WIDTH
    region = (north - 31.6)**2 + ((east - 94.6) * np.cos(np.radians(31.6)))**2 < 10**2
    trials = [grid, grid[:, ::-1], grid[::-1], np.roll(grid, WIDTH // 2, axis=1)]
    bright = [float(np.nanpercentile(t[region], 90)) for t in trials]
    print('Psyche bright tail vs E/W flip, N/S flip, half turn:', bright)
    if not all(bright[0] > control for control in bright[1:]):
        raise ValueError('Check orientation against Psyche')


def encode(grid):
    valid = np.isfinite(grid)
    # An unlit contrast view. Reserve 0 for unknown instead of painting gaps black.
    lo, hi = np.percentile(grid[valid], [2, 98])
    print('Display stretch:', lo, hi, 'excluded cells:', (~valid).sum())
    output = np.zeros(grid.shape, np.uint8)
    output[valid] = 1 + np.rint(np.clip((grid[valid] - lo) / (hi - lo), 0, 1) * 254).astype(np.uint8)
    return output.tobytes()


def build():
    low, plates = shape(64)
    fine, triangles = shape(512)
    delta = correspondence(low, plates, fine)
    if not np.isfinite(delta) or delta > .03:
        raise ValueError('ICQ nodes differ by more than 30 m')
    pixels = np.memmap(CACHE / 'eros_nearmsi_filter4.tif', dtype='<f4', mode='r',
                       offset=32709, shape=(5341, 10682))
    grid = resample(pixels)
    print('Cells excluded by source alone:', np.isnan(grid).sum())
    excluded = ambiguous_cells(low.astype(np.float32).astype(float), plates)
    excluded |= ambiguous_cells(fine, triangles)
    grid[excluded] = np.nan
    placement(grid)
    return encode(grid)


def fetch_range(url, offset, length):
    end = offset + length - 1
    request = Request(url, headers={'Range': f'bytes={offset}-{end}'})
    for attempt in range(3):
        try:
            with urlopen(request, timeout=180) as response:
                if response.status != 206 or not response.headers['Content-Range'].startswith(f'bytes {offset}-{end}/'):
                    raise ValueError('Archive no longer serves the requested range')
                data = response.read()
                if len(data) != length:
                    raise OSError('Short range')
                return data
        except OSError:
            if attempt == 2:
                raise
            sleep(2 ** attempt)


def cached(name, digest, offline, member=None):
    path = CACHE / name
    if not path.exists() and not offline:
        if member is None:
            url, start, length = KERNEL, 0, 111434752
        else:
            url = ARCHIVE
            offset, length, _ = member
            header = fetch_range(url, offset, 128)
            n, extra = struct.unpack_from('<HH', header, 26)
            if (header[:4] != b'PK\x03\x04' or struct.unpack_from('<H', header, 8)[0] != 8
                    or header[30:30+n] != ('data/' + name).encode()):
                raise ValueError('Unexpected ZIP entry')
            start = offset + 30 + n + extra
        chunk = 4 * 1024 * 1024
        partial = path.with_suffix(path.suffix + '.part')
        with partial.open('wb') as output:
            decoder = zlib.decompressobj(-15) if member else None
            for pos in range(0, length, chunk):
                data = fetch_range(url, start + pos, min(chunk, length - pos))
                output.write(decoder.decompress(data) if decoder else data)
            if decoder and not decoder.eof:
                raise ValueError('Incomplete compressed member')
        if sha256(partial.read_bytes()).hexdigest() != digest:
            raise ValueError('Changed source: ' + name)
        partial.replace(path)
    elif sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError('Wrong cached source: ' + name)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--offline', action='store_true')
    args = parser.parse_args()
    CACHE.mkdir(parents=True, exist_ok=True)
    # The 64Q kernel is already checked and cached by the geometry converter.
    cached('near-a-msi-5-erosshape-v1_0_64q.bds',
           '011364b06fde5dce2c8f5e750e542ee531e648bff16b74274e25ac4a2af64ab7', True)
    cached(KERNEL.rsplit('/', 1)[1], '43aea1117e115ff2fa987bd4ca72daab6faaa94b6978a2a81c9321e6e22d7865', args.offline)
    for suffix, member in MEMBERS.items():
        cached('eros_nearmsi_filter4.' + suffix, member[2], args.offline, member)
    result = build()
    print('Eros albedo SHA-256:', sha256(result).hexdigest())
    Path('public/data/solar-system/shapes/eros-albedo.bin').write_bytes(result)
