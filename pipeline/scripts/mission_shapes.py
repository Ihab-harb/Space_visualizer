"""Convert pinned NAIF 64Q DSKs to compact indexed geometry. Run from the project root."""
import argparse
from hashlib import sha256
from pathlib import Path
from struct import pack
from urllib.request import urlopen

import numpy as np
import spiceypy as spice


PRODUCTS = {
    "eros": ("near-a-msi-5-erosshape-v1_0_64q", 433, 2000433,
             "011364b06fde5dce2c8f5e750e542ee531e648bff16b74274e25ac4a2af64ab7"),
    "itokawa": ("hay_a_amica_5_itokawashape_v1_0_64q", 25143, 10100,
                "e7ca326b0da7e6af556dfe63c0940331e973e1019f0ab8fa0b2e94077bf180a3"),
}
RAW = Path("pipeline/raw/shapes")
OUT = Path("public/data/solar-system/shapes")


def convert(body, offline):
    stem, number, frame, digest = PRODUCTS[body]
    path = RAW / (stem + ".bds")
    if path.exists() or offline:
        data = path.read_bytes()
    else:
        url = f"https://naif.jpl.nasa.gov/pub/naif/generic_kernels/dsk/asteroids/{body}/{path.name}"
        with urlopen(url, timeout=90) as response:
            data = response.read()
    if sha256(data).hexdigest() != digest:
        raise ValueError(f"Unreviewed kernel for {body}")
    if not path.exists():
        path.write_bytes(data)

    handle = spice.dasopr(str(path))
    try:
        segment = spice.dlabfs(handle)
        desc = spice.dskgd(handle, segment)
        # Both archived DSKs use legacy asteroid codes. Check the descriptor, not the .cmt.
        if (desc.center, desc.surfce, desc.frmcde, desc.dtype) != (2000000 + number, 2000000 + number, frame, 2):
            raise ValueError("Wrong body, surface, frame or DSK type")
        if body == "itokawa" and spice.frmnam(frame) != "IAU_ITOKAWA":
            raise ValueError("Unexpected Itokawa frame")
        nv, nt = spice.dskz02(handle, segment)
        vertices = spice.dskv02(handle, segment, 1, nv)
        plates = spice.dskp02(handle, segment, 1, nt)
    finally:
        spice.dascls(handle)

    # Drop unreferenced cube-face border samples. Never merge vertices by distance.
    used, idx = np.unique(plates.ravel(), return_inverse=True)
    if used.min() < 1 or used.max() > nv or len(used) != 24578 or nt != 49152:
        raise ValueError("Unexpected 64Q topology")
    xyz = vertices[used - 1].astype("<f4")
    triangles = idx.reshape(-1, 3).astype("<u2")
    edges = {(a, b) for p in triangles.tolist() for a, b in zip(p, p[1:] + p[:1])}
    if len(edges) != nt * 3 or any((b, a) not in edges for a, b in edges):
        raise ValueError("Open or inconsistently wound surface")
    a, b, c = xyz[triangles].astype(float).transpose(1, 0, 2)
    normal = np.cross(b - a, c - a)
    radial = np.sum(a * normal, axis=1)
    if not np.isfinite(xyz).all() or (np.linalg.norm(normal, axis=1) == 0).any() or radial.sum() <= 0:
        raise ValueError("Invalid coordinates, degenerate plate or inward winding")
    result = pack("<4sI", b"DSK1", number) + xyz.tobytes() + triangles.tobytes()
    print(body, sha256(result).hexdigest(), "radially back-facing plates", (radial < 0).sum())
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--offline", action="store_true")
    args = parser.parse_args()
    RAW.mkdir(parents=True, exist_ok=True)
    models = {body: convert(body, args.offline) for body in PRODUCTS}
    OUT.mkdir(parents=True, exist_ok=True)
    for body, data in models.items():
        (OUT / (body + ".bin")).write_bytes(data)
