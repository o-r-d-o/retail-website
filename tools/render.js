// Renders Pixie label artwork (transparent PNGs) from a JSON list of specs.
// usage: node render.js specs.json outdir
const { chromium } = require('playwright');
const fs = require('fs');
const specs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const out = process.argv[3];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function html(s) {
  const { w, h } = s;
  const layout = s.layout || (w / h < 1.1 ? 'sign' : w / h > 2.9 ? 'strip' : 'std');
  const em = layout === 'sign' ? w / 10 : h / 10;
  const cur = esc(s.cur || '£'), main = esc(s.main), dec = esc(s.dec ?? '');
  const sep = esc(s.sep ?? '.');
  const accent = { yellow: '#ffd200', red: '#e4322b', bw: '#111' }[s.ink || 'yellow'];
  const accentInk = s.ink === 'yellow' ? '#111' : '#fff';
  const price = `<div class="pr"><span class="cur">${cur}</span>${main}${dec !== '' ? `<span class="dec">${sep}${dec}</span>` : ''}${s.per ? `<span class="per">${esc(s.per)}</span>` : ''}</div>`;
  let body;
  if (layout === 'sign') {
    body = `<div class="hd">${esc(s.head || 'OFERTA')}</div><div class="nm c">${esc(s.name)}</div><div class="sb c">${esc(s.sub || '')}</div>${price}<div class="un c">${esc(s.unit || '')}</div>`;
  } else if (layout === 'band') {      // coloured header with the name, price below (produce tags)
    body = `<div class="hd l">${esc(s.name)}</div>${price}<i class="bc"></i>`;
  } else if (layout === 'strip') {
    body = `<div class="col"><div class="nm">${esc(s.name)}</div><div class="sb">${esc(s.sub || '')}</div><div class="un">${esc(s.unit || '')}</div></div>${price}${s.promo ? `<div class="pm">${esc(s.promo)}</div>` : ''}<i class="qr"></i>`;
  } else {
    body = `<div class="nm">${esc(s.name)}</div><div class="sb">${esc(s.sub || '')}</div>${price}<div class="un">${esc(s.unit || '')}</div>${s.promo ? `<div class="pm">${esc(s.promo)}</div>` : ''}${s.oos ? `<div class="oos">${esc(s.oos)}</div>` : ''}<i class="bc"></i>`;
  }
  const bez = s.bezel === 'white' ? '#e9eaec' : '#2a2c31';
  return `<!DOCTYPE html><html><head><style>
  *{box-sizing:border-box;margin:0}
  html,body{background:transparent}
  .esl{width:${w}px;height:${h}px;font-family:Inter,sans-serif;font-size:${em}px;position:relative;
    background:linear-gradient(170deg, ${bez}, ${s.bezel === 'white' ? '#cfd1d5' : '#1c1d21'});
    border-radius:${Math.min(w, h) * 0.07}px;padding:${Math.min(w, h) * 0.05}px ${Math.min(w, h) * 0.05}px ${Math.min(w, h) * (layout === 'sign' ? 0.06 : 0.1)}px;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.25)}
  .scr{position:relative;width:100%;height:100%;background:#e9e8e2;color:#121212;border-radius:${Math.min(w, h) * 0.02}px;overflow:hidden;
    padding:.35em .45em;display:flex;flex-direction:column}
  .nm{font-weight:700;font-size:.95em;line-height:1.05;white-space:nowrap;overflow:hidden}
  .sb,.un{font-size:.62em;color:#333;white-space:nowrap}
  .pr{margin-top:auto;font-weight:800;font-size:5em;line-height:.85;letter-spacing:-.04em;white-space:nowrap}
  .cur{font-size:.5em;vertical-align:.72em;margin-right:.03em}
  .dec{font-size:.5em;vertical-align:.72em}
  .per{font-size:.28em;font-weight:600;letter-spacing:0;margin-left:.15em}
  .bc{position:absolute;right:.45em;bottom:.45em;width:2.6em;height:1.3em;
    background:repeating-linear-gradient(90deg,#121212 0 1.5px,transparent 1.5px 4px,#121212 4px 7px,transparent 7px 9px)}
  .qr{position:absolute;left:.45em;bottom:.45em;width:1.7em;height:1.7em;background:
    conic-gradient(#121212 25%,transparent 0 50%,#121212 0 75%,transparent 0) 0 0/.42em .42em;outline:.12em solid #121212}
  .pm{position:absolute;top:0;right:0;background:${accent};color:${accentInk};font-weight:800;font-size:.8em;padding:.2em .5em;border-bottom-left-radius:.3em}
  .oos{position:absolute;left:0;right:0;bottom:0;background:#e4322b;color:#fff;font-weight:800;font-size:.72em;padding:.25em .55em;text-align:left}
  ${layout === 'strip' ? `.scr{flex-direction:row;align-items:stretch;gap:.4em}.col{flex:1;min-width:0;display:flex;flex-direction:column}.pr{margin:auto 0 .1em;font-size:4.4em}.col .un{margin-top:auto;padding-left:2.2em}` : ''}
  ${layout === 'band' ? `.scr{padding:0}.hd{background:${accent};color:${accentInk};font-weight:800;font-size:1.5em;padding:.18em .3em;white-space:nowrap;overflow:hidden}
     .pr{margin:auto .25em .2em;font-size:4.2em}.bc{width:1.6em;height:1.6em}` : ''}
  ${layout === 'sign' ? `.scr{padding:0;align-items:stretch}.hd{background:${accent};color:${accentInk};font-weight:900;font-size:1.55em;text-align:center;padding:.3em 0;letter-spacing:.02em}
     .c{text-align:center}.nm{margin-top:.6em;font-size:1.25em;white-space:normal;padding:0 .3em}.sb{font-size:.9em}
     .pr{margin:auto auto .1em;font-size:4em}.un{margin-bottom:.6em;font-size:.85em}` : ''}
  .scr::after{content:"";position:absolute;left:0;right:0;bottom:0;height:0}
  </style></head><body><div class="esl" id="l"><div class="scr">${body}</div></div></body></html>`;
}

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ deviceScaleFactor: 1 });
  for (const s of specs) {
    await p.setViewportSize({ width: Math.ceil(s.w) + 4, height: Math.ceil(s.h) + 4 });
    await p.setContent(html(s));
    await p.evaluate(() => document.fonts.ready);
    await (await p.$('#l')).screenshot({ path: `${out}/${s.id}.png`, omitBackground: true });
  }
  await b.close();
})();
