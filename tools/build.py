"""Describe every tag (corners + what the label says), then render and composite."""
import json, math, subprocess, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from detect import detect
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'images/src'); OUT = os.path.join(ROOT, 'images/gallery')
TMP = sys.argv[1] if len(sys.argv) > 1 else '/tmp/labels'
ONLY = sys.argv[2:] 
os.makedirs(TMP, exist_ok=True)

def d(a, b): return math.dist(a, b)
def aspect(q): return ((d(q[0], q[1]) + d(q[3], q[2])) / 2) / ((d(q[0], q[3]) + d(q[1], q[2])) / 2)
def P(v):                       # "2.49" -> main "2", dec "49"
    a, _, b = v.partition('.'); return a, b

images = {}

# ---------- 3: UK noodle aisle ----------
images['noodles'] = dict(src='3.webp', crop=[6, 0, 600, 717], opts=dict(blur=0.55, noise=2.5, tint=[1.0, 0.99, 0.97]), tags=[
  dict(q=[(207,17),(327,11),(328,62),(208,67)], name='Bamboo shoots 80 g', sub='Each · Zero rated', price='0.49', cur='£', oos='Temporarily out of stock'),
  dict(q=[(330,11),(456,4),(457,56),(331,62)], name='Special chicken 75 g', sub='Each · Zero rated', price='0.45', cur='£'),
  dict(q=[(47,346),(147,350),(143,398),(36,393)], name='Chicken flavour 70 g', sub='Each · Zero rated', price='0.39', cur='£', unit='55p / 100 g'),
  dict(q=[(446,361),(524,362),(524,411),(444,410)], name='Five-pack noodles', sub='Each · Zero rated', price='2.49', cur='£', promo='Multibuy', opts=dict(keep=['skin'])),
  dict(q=[(527,362),(640,364),(640,412),(527,411)], name='Mi goreng BBQ 80 g', sub='Each · Zero rated', price='0.55', cur='£'),
])

# ---------- 4: drinks fridge (film grain) ----------
images['fridge'] = dict(src='4.webp', opts=dict(blur=0.9, noise=8, sat=0.8, tint=[1.0, 0.99, 0.98]), tags=[
  dict(q=[(196,805),(487,817),(503,900),(201,893)], name='Zero sugar berry soda', sub='330 ml can', price='4.50', cur='$', unit='$1.36 / 100 ml', layout='strip', opts=dict(keep=['color'])),
  dict(q=[(491,818),(625,822),(628,904),(507,903)], name='Zero sugar passionfruit', sub='330 ml can', price='4.50', cur='$', unit='$1.36 / 100 ml'),
  dict(q=[(624,828),(770,832),(770,914),(627,909)], name='Zero sugar lemonade', sub='330 ml can', price='4.50', cur='$', promo='2 for $8'),
])

# ---------- 2: produce wall (yellow tags, rupees) ----------
band = dict(layout='band', cur='₹', ink='yellow')
images['produce'] = dict(src='2.webp', opts=dict(blur=0.6, noise=3, tint=[1.02, 1.0, 0.95], paper=1.0), tags=[
  dict(q=[(373,618),(404,620),(403,639),(372,637)], name='Bell pepper', price='120', per='/kg', **band),
  dict(q=[(467,515),(505,514),(504,534),(466,533)], name='Avocado', price='84', per='/pc', **band),
  dict(q=[(521,519),(568,520),(567,538),(520,537)], name='Brinjal long', price='70', per='/kg', **band),
  dict(q=[(515,640),(558,647),(556,664),(513,657)], name='Capsicum', price='140', per='/kg', **band),
  dict(q=[(629,656),(680,664),(677,690),(625,682)], name='Zucchini green', price='140', per='/kg', **band),
  dict(q=[(682,665),(748,677),(743,703),(678,691)], name='Zucchini yellow', price='180', per='/kg', **band),
  dict(q=[(501,768),(546,779),(542,797),(498,786)], name='Red cabbage', price='160', per='/kg', **band),
  dict(q=[(564,785),(610,798),(608,819),(561,806)], name='Drumstick', price='240', per='/kg', **band),
  dict(q=[(671,808),(725,831),(716,853),(661,830)], name='Broccoli', price='260', per='/kg', **band),
  dict(q=[(627,391),(671,387),(673,406),(629,410)], name='Brinjal small', price='84', per='/kg', **band),
  dict(q=[(681,385),(729,381),(730,401),(682,405)], name='Raw mango', price='220', per='/kg', **band),
])

# ---------- 5: Brazilian supermarket, hanging price signs ----------
sign = dict(layout='sign', cur='R$', sep=',')
images['mercado'] = dict(src='5.webp', opts=dict(blur=0.7, noise=3.5, tint=[1.0, 0.99, 0.97], grow=1.5), tags=[
  dict(q=[(-3,69),(46,72),(47,133),(-3,134)], head='APROVEITE', ink='red', name='Goiaba', sub='vermelha', price='5.19', unit='kg', **sign),
  dict(q=[(75,72),(123,77),(123,136),(76,140)], head='OFERTA', ink='yellow', name='Mamão', sub='formosa', price='3.29', unit='kg', **sign),
  dict(q=[(156,83),(200,86),(200,140),(157,143)], head='APROVEITE', ink='red', name='Abacate', price='10.99', unit='kg', **sign),
  dict(q=[(212,91),(252,93),(252,147),(213,149)], head='APROVEITE', ink='red', name='Abacaxi', sub='pérola', price='6.39', unit='un', **sign),
  dict(q=[(264,95),(301,97),(301,151),(265,153)], head='APROVEITE', ink='red', name='Melão', sub='amarelo', price='3.99', unit='kg', **sign),
  dict(q=[(313,100),(350,102),(350,156),(313,158)], head='APROVEITE', ink='red', name='Tâmara', sub='a granel', price='7.99', unit='100 g', **sign),
  dict(q=[(443,112),(473,115),(473,163),(444,166)], head='APROVEITE', ink='red', name='Mamão', sub='papaia', price='8.99', unit='kg', **sign),
  dict(q=[(483,115),(512,118),(512,166),(484,168)], head='OFERTA', ink='yellow', name='Manga', sub='palmer', price='2.99', unit='kg', **sign),
  dict(q=[(519,120),(547,122),(547,167),(520,169)], head='APROVEITE', ink='red', name='Abacaxi', sub='grande', price='15.49', unit='un', **sign),
  dict(q=[(563,124),(591,126),(591,169),(564,171)], head='APROVEITE', ink='red', name='Manga', sub='tommy', price='3.29', unit='kg', **sign),
  dict(q=[(600,129),(626,131),(626,173),(601,174)], head='OFERTA', ink='yellow', name='Limão', sub='tahiti', price='2.49', unit='kg', **sign),
  dict(q=[(636,130),(662,132),(662,175),(637,176)], head='OFERTA', ink='yellow', name='Laranja', sub='pera', price='2.79', unit='kg', **sign),
])

# ---------- 1: UK corner shop, rows of small rail tags (found automatically) ----------
white = lambda r, g, b: (r > 150) & (g > 150) & (b > 140) & (abs(r - b) < 45)
im1 = Image.open(os.path.join(SRC, '1.webp'))
row1 = [q for q in detect(im1, (30, 172, 800, 202), white, min_px=60, min_w=18) if (q[2][1] - q[1][1]) > 11]
spirits = []
for i in range(6):
    x0 = 538 + i * 42.2; x1 = x0 + 40
    spirits.append([(x0, 334), (x1, 333.5), (x1, 352.5), (x0, 353)])
row3 = [q for q in detect(im1, (640, 486, 800, 508), white, min_px=60, min_w=18)]
wine = ['29.99','35.49','54.99','27.49','41.99','41.99','47.99','44.99','26.99','21.99','19.99']
sp = ['10.99','10.99','12.99','6.70','6.59','12.99']
tags1 = []
for i, q in enumerate(sorted(row1, key=lambda q: q[0][0])):
    tags1.append(dict(q=q, name='Champagne 75cl' if i < 8 else 'Energy drink', price=wine[i % len(wine)], cur='£', promo='-£5' if i == 4 else None))
tags1 += [dict(q=q, name='Spirits 70cl', price=sp[i], cur='£') for i, q in enumerate(spirits)]
tags1 += [dict(q=[(485,332),(526,331),(526,348),(485,349)], name='Liqueur 50cl', price='9.99', cur='£')]
tags1 += [dict(q=q, name='Vodka 35cl', price=['9.99', '8.59'][i % 2], cur='£') for i, q in enumerate(row3)]
tags1 += [dict(q=[(194,1309),(279,1308),(281,1339),(196,1341)], name='Mars Duo', sub='2 × 39 g', price='0.70', cur='£', unit='90p / 100 g', promo='70p')]
images['cornershop'] = dict(src='1.webp', opts=dict(blur=0.5, noise=3, tint=[1.0, 1.0, 1.02], grow=1.0), tags=tags1)

# ---------- render + composite ----------
for key, cfg in images.items():
    if ONLY and key not in ONLY: continue
    specs, ctags = [], []
    for i, t in enumerate(cfg['tags']):
        a = aspect(t['q'])
        if t.get('layout') == 'sign': w = 260; h = w / a
        else: h = 220; w = h * a
        main, dec = P(t['price'])
        sid = f'{key}-{i}'
        specs.append(dict(id=sid, w=round(w), h=round(h), name=t.get('name'), sub=t.get('sub'), unit=t.get('unit'),
                          main=main, dec=dec, cur=t.get('cur'), sep=t.get('sep', '.'), per=t.get('per'), promo=t.get('promo'),
                          oos=t.get('oos'), ink=t.get('ink', 'yellow'), layout=t.get('layout'), head=t.get('head')))
        ctags.append(dict(id=sid, quad=[list(map(float, p)) for p in t['q']], opts=t.get('opts', {})))
    sp_path = os.path.join(TMP, key + '-specs.json')
    json.dump(specs, open(sp_path, 'w'))
    subprocess.run(['node', os.path.join(ROOT, 'tools/render.js'), sp_path, TMP], check=True)
    cc = dict(src=os.path.join(SRC, cfg['src']), out=os.path.join(OUT, key + '.jpg'), crop=cfg.get('crop'), opts=cfg['opts'], tags=ctags)
    cp = os.path.join(TMP, key + '-comp.json'); json.dump(cc, open(cp, 'w'))
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools/composite.py'), cp, TMP], check=True)
