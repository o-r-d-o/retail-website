"""Find price-tag shaped blobs in a region of a photo and return oriented quads."""
import numpy as np
from PIL import Image, ImageDraw
from collections import deque

def components(mask, min_px=40):
    h, w = mask.shape
    seen = np.zeros_like(mask, bool)
    out = []
    ys, xs = np.nonzero(mask)
    for y0, x0 in zip(ys, xs):
        if seen[y0, x0]: continue
        q = deque([(y0, x0)]); seen[y0, x0] = True; pts = []
        while q:
            y, x = q.popleft(); pts.append((x, y))
            for dy, dx in ((1,0),(-1,0),(0,1),(0,-1)):
                ny, nx = y+dy, x+dx
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True; q.append((ny, nx))
        if len(pts) >= min_px: out.append(np.array(pts, float))
    return out

def oriented_quad(pts, lo=1, hi=99):
    c = pts.mean(0); d = pts - c
    ev, evec = np.linalg.eigh(np.cov(d.T))
    ax = evec[:, 1]                     # long axis
    if ax[0] < 0: ax = -ax
    ay = np.array([-ax[1], ax[0]])
    if ay[1] < 0: ay = -ay
    u = d @ ax; v = d @ ay
    u0, u1 = np.percentile(u, [lo, hi]); v0, v1 = np.percentile(v, [lo, hi])
    corners = [c + u0*ax + v0*ay, c + u1*ax + v0*ay, c + u1*ax + v1*ay, c + u0*ax + v1*ay]
    return [tuple(map(float, p)) for p in corners]   # TL, TR, BR, BL

def detect(img, box, rule, min_px=40, min_w=0, min_h=0, max_h=9999):
    x0, y0, x1, y1 = box
    a = np.asarray(img.convert('RGB').crop(box)).astype(int)
    m = rule(a[..., 0], a[..., 1], a[..., 2])
    res = []
    for pts in components(m, min_px):
        pts = pts + [x0, y0]
        w = np.ptp(pts[:, 0]); h = np.ptp(pts[:, 1])
        if w >= min_w and min_h <= h <= max_h:
            res.append(oriented_quad(pts))
    return sorted(res, key=lambda q: (round(q[0][1] / 40), q[0][0]))

def debug(img, quads, path):
    im = img.convert('RGB').copy(); d = ImageDraw.Draw(im)
    for i, q in enumerate(quads):
        d.polygon(q, outline=(255, 0, 255), width=2); d.text(q[0], str(i), fill=(0, 255, 0))
    im.save(path)
