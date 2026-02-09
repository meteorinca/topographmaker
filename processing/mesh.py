"""
Mesh generation from a 2D height-map array.
Produces a watertight STL mesh with terrain surface, base plate, and side walls.
"""
import numpy as np
from stl import mesh as stl_mesh


def generate_stl(heightmap, px_per_unit, z_exaggeration=1.0,
                 base_thickness=2.0, image_scale=1.0):
    rows, cols = heightmap.shape
    eff = max(px_per_unit * image_scale, 0.001)
    s = 1.0 / eff
    mw, md = cols * s, rows * s
    mh = min(mw, md) * 0.3

    x = np.arange(cols, dtype=np.float32) * s
    y = np.arange(rows, dtype=np.float32) * s
    xx, yy = np.meshgrid(x, y)
    zz_top = heightmap * mh * z_exaggeration + base_thickness

    top_v = np.column_stack([xx.ravel(), yy.ravel(), zz_top.ravel()])
    bot_v = np.column_stack([xx.ravel(), yy.ravel(), np.zeros(rows * cols, dtype=np.float32)])
    verts = np.vstack([top_v, bot_v]).astype(np.float32)
    n = rows * cols

    ri, ci = np.arange(rows - 1), np.arange(cols - 1)
    rr, cc = np.meshgrid(ri, ci, indexing="ij")
    rr, cc = rr.ravel(), cc.ravel()
    tl = rr * cols + cc; tr = tl + 1; bl = tl + cols; br = bl + 1

    fl = [
        np.column_stack([tl, tr, bl]), np.column_stack([tr, br, bl]),
        np.column_stack([n+tl, n+bl, n+tr]), np.column_stack([n+tr, n+bl, n+br]),
    ]

    ce = np.arange(cols - 1)
    fl.append(np.column_stack([ce, n+ce, ce+1]))
    fl.append(np.column_stack([ce+1, n+ce, n+ce+1]))
    o = (rows-1)*cols
    fl.append(np.column_stack([o+ce, o+ce+1, n+o+ce]))
    fl.append(np.column_stack([o+ce+1, n+o+ce+1, n+o+ce]))

    re = np.arange(rows - 1)
    lt0, lt1 = re*cols, (re+1)*cols
    fl.append(np.column_stack([lt0, lt1, n+lt0]))
    fl.append(np.column_stack([lt1, n+lt1, n+lt0]))
    rt0, rt1 = re*cols+(cols-1), (re+1)*cols+(cols-1)
    fl.append(np.column_stack([rt0, n+rt0, rt1]))
    fl.append(np.column_stack([rt1, n+rt0, n+rt1]))

    faces = np.vstack(fl)
    model = stl_mesh.Mesh(np.zeros(len(faces), dtype=stl_mesh.Mesh.dtype))
    for ax in range(3):
        model.vectors[:, ax, :] = verts[faces[:, ax]]
    return model


def generate_preview_data(heightmap, px_per_unit, z_exaggeration=1.0,
                          base_thickness=2.0, image_scale=1.0):
    rows, cols = heightmap.shape
    eff = max(px_per_unit * image_scale, 0.001)
    s = 1.0 / eff
    mw, md = cols * s, rows * s
    mh = min(mw, md) * 0.3

    x = np.arange(cols, dtype=np.float32) * s
    y = np.arange(rows, dtype=np.float32) * s
    xx, yy = np.meshgrid(x, y)
    zz = heightmap * mh * z_exaggeration + base_thickness
    cx, cy = mw / 2, md / 2

    v = np.column_stack([(xx.ravel()-cx), zz.ravel(), -(yy.ravel()-cy)])
    ri, ci = np.arange(rows-1), np.arange(cols-1)
    rr, cc = np.meshgrid(ri, ci, indexing="ij")
    rr, cc = rr.ravel(), cc.ravel()
    tl = rr*cols+cc; tr = tl+1; bl = tl+cols; br = bl+1
    f = np.column_stack([tl, bl, tr, tr, bl, br]).ravel()

    return {"vertices": v.ravel().tolist(), "indices": f.tolist(),
            "rows": rows, "cols": cols}
