"""Blend rendered Pixie labels into photos so they look photographed, not pasted.
For each tag: warp the label onto the tag's 4 corners (perspective), match the photo's
white point, lighting falloff, black level, softness and grain, add the case's edge and a
contact shadow, and keep anything that sits in front of the tag (hands, signs)."""
import json, sys, os
import numpy as np
from PIL import Image, ImageFilter, ImageDraw

def coeffs(dst, src):
    A, B = [], []
    for (x, y), (u, v) in zip(dst, src):
        A.append([x, y, 1, 0, 0, 0, -u*x, -u*y]); B.append(u)
        A.append([0, 0, 0, x, y, 1, -v*x, -v*y]); B.append(v)
    return np.linalg.solve(np.array(A, float), np.array(B, float)).tolist()

def grow(q, px):
    c = np.mean(q, 0); out = []
    for p in q:
        d = np.array(p) - c; n = np.linalg.norm(d)
        out.append(tuple(np.array(p) + d / n * px))
    return out

def lum(a): return a[..., 0]*.299 + a[..., 1]*.587 + a[..., 2]*.114

def place(img, label, quad, o):
    W, H = img.size
    S = 3                                                # supersample for clean edges
    q = grow(quad, o.get('grow', 1.2))
    xs = [p[0] for p in q]; ys = [p[1] for p in q]
    pad = 12
    bx0, by0 = max(0, int(min(xs)) - pad), max(0, int(min(ys)) - pad)
    bx1, by1 = min(W, int(max(xs)) + pad + 1), min(H, int(max(ys)) + pad + 1)
    if bx1 <= bx0 or by1 <= by0: return img
    bw, bh = bx1 - bx0, by1 - by0
    local = [((x - bx0) * S, (y - by0) * S) for x, y in q]
    lw, lh = label.size
    warped = label.transform((bw * S, bh * S), Image.PERSPECTIVE,
                             coeffs(local, [(0, 0), (lw, 0), (lw, lh), (0, lh)]), Image.BICUBIC)
    warped = warped.resize((bw, bh), Image.LANCZOS)
    lab = np.asarray(warped).astype(float)
    rgb, alpha = lab[..., :3], lab[..., 3:] / 255.0

    region = img.crop((bx0, by0, bx1, by1))
    orig = np.asarray(region).astype(float)
    qmask = Image.new('L', (bw, bh), 0)
    ImageDraw.Draw(qmask).polygon([(x - bx0, y - by0) for x, y in quad], fill=255)
    qm = np.asarray(qmask) > 0
    L = lum(orig)
    inside = L[qm] if qm.any() else L.ravel()

    # brightness and colour: e-paper sits a touch greyer than the old paper tag
    white = np.percentile(inside, 92)
    bright = white / 233.0 * o.get('paper', 0.95)
    tint = np.array(o.get('tint', [1, 1, 1]), float)
    # lighting falloff across the tag, taken from the photo itself
    lr = max(2, (max(ys) - min(ys)) * 0.8)
    light = np.asarray(Image.fromarray(np.clip(L, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(float(lr)))).astype(float)
    ref = np.percentile(light[qm], 70) if qm.any() else light.mean()
    mult = np.clip(light / max(ref, 1), 0.6, 1.12)[..., None] * o.get('light', 1.0) + (1 - o.get('light', 1.0))
    out = rgb * bright * tint * mult
    # black level: match how dark the printed ink is in this photo
    blk = o.get('black', np.percentile(inside, 3) * 0.75)
    out = blk + out * (1 - blk / 255.0)
    # saturation (faded film looks)
    sat = o.get('sat', 1.0)
    g = lum(out)[..., None]; out = g + (out - g) * sat
    out = np.clip(out, 0, 255)
    # softness
    lab_img = Image.fromarray(out.astype(np.uint8))
    if o.get('blur', 0) > 0: lab_img = lab_img.filter(ImageFilter.GaussianBlur(float(o["blur"])))
    out = np.asarray(lab_img).astype(float)
    a_img = Image.fromarray((alpha[..., 0] * 255).astype(np.uint8))
    if o.get('blur', 0) > 0: a_img = a_img.filter(ImageFilter.GaussianBlur(float(o["blur"]) * 0.8))
    alpha = np.asarray(a_img).astype(float)[..., None] / 255.0
    # grain
    rng = np.random.default_rng(o.get('seed', 7))
    n = o.get('noise', 3)
    grain = rng.normal(0, n, out.shape[:2])[..., None] + rng.normal(0, n * 0.35, out.shape)
    out = np.clip(out + grain, 0, 255)

    base = orig.copy()
    # contact shadow + the case's bottom edge (labels are thicker than paper)
    th = float(o.get('edge', max(1.0, (max(ys) - min(ys)) * 0.07)))
    sh = Image.fromarray((alpha[..., 0] * 255).astype(np.uint8)).transform(
        (bw, bh), Image.AFFINE, (1, 0, -o.get('shx', 0.0), 0, 1, -th * 1.8), Image.BILINEAR).filter(ImageFilter.GaussianBlur(float(max(1, th))))
    s = np.asarray(sh).astype(float)[..., None] / 255.0
    base = base * (1 - s * o.get('shadow', 0.35))
    ed = Image.fromarray((alpha[..., 0] * 255).astype(np.uint8)).transform(
        (bw, bh), Image.AFFINE, (1, 0, 0, 0, 1, -th), Image.BILINEAR)
    e = np.asarray(ed).astype(float)[..., None] / 255.0
    edge_col = np.array([22, 23, 26], float) * bright * 1.1 + blk * 0.6
    base = base * (1 - e) + edge_col * e

    comp = base * (1 - alpha) + out * alpha
    # anything in front of the tag stays in front
    if o.get('keep'):
        r, g2, b = orig[..., 0], orig[..., 1], orig[..., 2]
        mx = orig.max(-1); mn = orig.min(-1)
        sat_ = (mx - mn) / np.maximum(mx, 1)
        keep = np.zeros(r.shape, bool)
        if 'skin' in o['keep']: keep |= (r > 95) & (r > g2 + 12) & (g2 > b) & (r - b > 35) & (sat_ > 0.18) & (sat_ < 0.65)
        if 'color' in o['keep']: keep |= (sat_ > 0.38) & (mx > 80)
        km = Image.fromarray((keep * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
        k = np.asarray(km).astype(float)[..., None] / 255.0
        comp = comp * (1 - k) + orig * k
    img.paste(Image.fromarray(np.clip(comp, 0, 255).astype(np.uint8)), (bx0, by0))
    return img

if __name__ == '__main__':
    cfg = json.load(open(sys.argv[1]))
    labels_dir = sys.argv[2]
    img = Image.open(cfg['src']).convert('RGB')
    for t in cfg['tags']:
        lab = Image.open(os.path.join(labels_dir, t['id'] + '.png')).convert('RGBA')
        o = dict(cfg.get('opts', {})); o.update(t.get('opts', {}))
        img = place(img, lab, t['quad'], o)
    if cfg.get('crop'): img = img.crop(tuple(cfg['crop']))
    img.save(cfg['out'], quality=88, optimize=True, progressive=True)
    print('saved', cfg['out'], img.size)
