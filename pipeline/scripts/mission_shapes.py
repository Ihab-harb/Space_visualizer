"""Convert pinned NAIF asteroid DSKs to compact indexed geometry. Run from the project root."""
import argparse
from hashlib import sha256
from pathlib import Path
from struct import pack
from urllib.request import urlopen

import numpy as np
import spiceypy as spice


GENERIC = "https://naif.jpl.nasa.gov/pub/naif/generic_kernels/dsk/asteroids/"
HAYABUSA2 = "https://naif.jpl.nasa.gov/pub/naif/pds/pds4/hyb2/hyb2_spice/spice_kernels/dsk/"
# Product path without extension, designation, surface ID, frame ID and digest.
PRODUCTS = {
    "eros": (GENERIC + "eros/near-a-msi-5-erosshape-v1_0_64q", 433, 2000433, 2000433,
             "011364b06fde5dce2c8f5e750e542ee531e648bff16b74274e25ac4a2af64ab7"),
    "itokawa": (GENERIC + "itokawa/hay_a_amica_5_itokawashape_v1_0_64q", 25143, 2025143, 10100,
                "e7ca326b0da7e6af556dfe63c0940331e973e1019f0ab8fa0b2e94077bf180a3"),
    "ryugu": (HAYABUSA2 + "ryugu_shape_spc_49k_v20200323", 162173, 200049044, 2162173,
              "44913712e7dae4505e95de33347a803a9e425c177e9c31af614106dec72e46fe"),
}
RAW = Path("pipeline/raw/shapes")
OUT = Path("public/data/solar-system/shapes")


def convert(body, offline):
    product, number, surface, frame, digest = PRODUCTS[body]
    url = product + ".bds"
    path = RAW / url.rsplit("/", 1)[1]
    if path.exists() or offline:
        data = path.read_bytes()
    else:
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
        # The DSKs use legacy centre codes. Hayabusa2 assigns each surface its own ID.
        if (desc.center, desc.surfce, desc.frmcde, desc.dtype) != (2000000 + number, surface, frame, 2):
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
        raise ValueError("Unexpected plate topology")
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
