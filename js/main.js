// main.js: everything interactive on the Pixie page.
// Wrapped in { } so our variable names don't clash with anything else.
{
  // ---------- 1. Mobile menu ----------
  const menuBtn = document.getElementById('menuBtn');
  const menu = document.getElementById('menu');
  menuBtn.addEventListener('click', () => {
    const open = menu.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', open);
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  });
  menu.addEventListener('click', e => {
    if (e.target.tagName === 'A') { menu.classList.remove('open'); menuBtn.setAttribute('aria-expanded', false); }
  });

  // ---------- 2. The Pixie label: one function builds it, one updates it ----------
  // makeLabel() creates an empty label; setLabel() fills in the text safely (textContent),
  // so whatever someone types in the demo can never break the page.
  function makeLabel(size) {
    const el = document.createElement('div');
    el.className = 'esl ' + size;
    el.setAttribute('role', 'img');
    el.innerHTML = '<div class="scr"><b class="nm"></b><span class="sb"></span>' +
      '<span class="pr"><small>$</small><span class="w"></span><sup class="c"></sup></span>' +
      '<span class="un"></span><span class="pm"></span><i class="bc"></i></div><i class="led"></i>';
    return el;
  }
  function setLabel(el, d) {
    const price = Number(d.price);
    const [whole, cents] = price.toFixed(2).split('.');
    el.querySelector('.nm').textContent = d.name;
    el.querySelector('.sb').textContent = d.sub || '';
    el.querySelector('.w').textContent = whole;
    el.querySelector('.c').textContent = '.' + cents;
    el.querySelector('.un').textContent = d.unit || '';
    el.querySelector('.pm').textContent = d.promo || '';
    el.classList.toggle('on-promo', !!d.promo);
    el.classList.remove('ink-bw', 'ink-red', 'ink-yellow');
    el.classList.add('ink-' + (d.ink || 'red'));
    el.setAttribute('aria-label', `Pixie label: ${d.name}, $${price.toFixed(2)}${d.promo ? ', ' + d.promo : ''}`);
    return el;
  }
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function refresh(el) {            // the e-paper flicker when a label redraws
    el.classList.remove('refresh');
    void el.offsetWidth;            // restart the CSS animation
    el.classList.add('refresh');
  }
  const label = (size, d) => setLabel(makeLabel(size), d);

  // ---------- 3. Hero: the 3D label that follows your pointer ----------
  // We store where the pointer is (target), then every frame ease the label
  // a little towards it (current). Easing is what makes the tilt feel smooth.
  const hero = document.getElementById('hero');
  const stage = document.getElementById('stage3d');
  const card = document.getElementById('heroCard');
  const floor = stage.querySelector('.floor');
  const heroRegular = { name: 'Wildflower honey', sub: 'Raw, set · 340 g', price: 6.49, unit: '$1.91 / 100 g', ink: 'yellow' };
  const heroPromo   = { ...heroRegular, price: 4.99, promo: 'Save $1.50' };
  let promoOn = true;
  setLabel(card, heroPromo);

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let target = { x: 0, y: 0 }, now = { x: 0, y: 0 }, lastMove = -9999;
  hero.addEventListener('pointermove', e => {
    const r = stage.getBoundingClientRect();
    target.x = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1, 1);
    target.y = clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2), -1, 1);
    lastMove = performance.now();
  });
  hero.addEventListener('pointerleave', () => { target = { x: 0, y: 0 }; });

  function frame(t) {
    // after a few still seconds, let the label sway gently on its own
    if (!reduceMotion && t - lastMove > 3000) {
      target = { x: Math.sin(t / 1700) * 0.45, y: Math.cos(t / 2300) * 0.3 };
    }
    now.x += (target.x - now.x) * 0.08;
    now.y += (target.y - now.y) * 0.08;
    card.style.setProperty('--ry', (now.x * 20).toFixed(2) + 'deg');
    card.style.setProperty('--rx', (-now.y * 16).toFixed(2) + 'deg');
    card.style.setProperty('--gx', (50 + now.x * 50).toFixed(1) + '%');
    card.style.setProperty('--gy', (40 + now.y * 50).toFixed(1) + '%');
    card.style.setProperty('--fx', (50 + now.x * 45).toFixed(1) + '%');
    floor.style.setProperty('--sx', (-now.x * 26).toFixed(1) + 'px');
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function flipHero() {
    promoOn = !promoOn;
    setLabel(card, promoOn ? heroPromo : heroRegular);
    refresh(card);
  }
  card.addEventListener('click', flipHero);
  card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flipHero(); } });

  // ---------- 3b. Live label wall ----------
  // Three shelves of Pixie labels. Choose a campaign and send it: labels update
  // left to right like a real roll-out. Hover a label to refresh it alone.
  const goods = [
    ['Oat milk 1 L', 2.49], ['Sourdough loaf', 4.99], ['Free-range eggs', 5.29], ['Basmati rice 2 kg', 6.99],
    ['Olive oil 1 L', 11.49], ['Greek yoghurt', 3.29], ['Coffee beans', 12.99], ['Peanut butter', 3.89],
    ['Pasta 500 g', 1.79], ['Passata', 1.49], ['Honey 340 g', 6.49], ['Oats 1 kg', 2.99],
    ['Orange juice', 3.59], ['Dark chocolate', 2.79], ['Sparkling water', 0.99], ['Granola', 4.69],
    ['Butter 250 g', 3.19], ['Cheddar 400 g', 5.79], ['Almond milk', 2.89], ['Green tea', 3.99],
  ];
  const tints = ['#c9d6ea', '#e7d7b8', '#d8e4d2', '#ead0cc', '#d9d2e8', '#efe3b0'];
  const wallBox = document.getElementById('wallBox');
  const rows = 3, perRow = 10;
  const wallLabels = [];
  let gi = 0;
  for (let r = 0; r < rows; r++) {
    const shelf = document.createElement('div');
    shelf.className = 'w-shelf';
    shelf.style.setProperty('--d', (r % 2 ? 1 : -1) * (4 + r * 3));
    let products = '';
    for (let k = 0; k < perRow * 3; k++) {
      const t = tints[(k * 5 + r * 2) % tints.length], hgt = 40 + ((k * 13 + r * 17) % 34), wid = 34 + ((k * 11 + r * 5) % 30);
      products += `<i style="--c:${t};height:${hgt}px;width:${wid}px"></i>`;
    }
    shelf.innerHTML = `<div class="w-goods">${products}</div><div class="w-rail"></div><div class="w-tags"></div>`;
    const tags = shelf.querySelector('.w-tags');
    for (let k = 0; k < perRow; k++) {
      const [name, price] = goods[gi++ % goods.length];
      const d = { name, price, unit: 'Each', ink: 'yellow' };
      const el = label('s', d);
      el.dataset.base = JSON.stringify(d);
      tags.appendChild(el);
      wallLabels.push(el);
    }
    wallBox.appendChild(shelf);
  }
  document.getElementById('wallCount').textContent = `Aisle 7 · ${wallLabels.length} labels`;

  const campaigns = {
    sale:    { name: 'Weekend sale', apply: d => ({ ...d, price: +(d.price * 0.8).toFixed(2), promo: '−20%', ink: 'red' }) },
    member:  { name: 'Member price', apply: d => ({ ...d, price: +(d.price * 0.9).toFixed(2), promo: 'Members', ink: 'yellow' }) },
    regular: { name: 'Regular prices', apply: d => d },
  };
  let chosen = 'sale', current = 'regular', saleRunning = false;
  const campSeg = document.getElementById('campSeg');
  campSeg.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || saleRunning) return;
    chosen = b.dataset.c;
    campSeg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
  });

  const lastHit = new WeakMap();
  wallBox.addEventListener('pointerover', e => {
    const el = e.target.closest('.esl'); if (!el || saleRunning) return;
    const t = performance.now(); if (t - (lastHit.get(el) || 0) < 900) return;
    lastHit.set(el, t);
    const d = campaigns[current].apply(JSON.parse(el.dataset.base));
    const nudged = Math.max(0.49, d.price + (Math.round(Math.random() * 40) - 20) / 100);
    setLabel(el, { ...d, price: +nudged.toFixed(2) }); refresh(el);
  });

  const wallBtn = document.getElementById('wallBtn'), wallStat = document.getElementById('wallStat');
  const wallBar = document.getElementById('wallBar'), wallState = document.getElementById('wallState');
  wallBtn.addEventListener('click', () => {
    if (saleRunning) return;
    saleRunning = true; wallBtn.disabled = true;
    const camp = campaigns[chosen];
    const box = wallBox.getBoundingClientRect();
    const order = wallLabels.map(el => ({ el, x: el.getBoundingClientRect().left - box.left }));
    const t0 = performance.now();
    let done = 0;
    wallBar.style.width = '0%';
    wallStat.textContent = `Sending ${camp.name.toLowerCase()}…`;
    order.forEach(({ el, x }) => {
      setTimeout(() => {
        setLabel(el, camp.apply(JSON.parse(el.dataset.base)));
        refresh(el);
        const led = el.querySelector('.led'); led.classList.add('on');
        setTimeout(() => led.classList.remove('on'), 1200);
        done++;
        wallBar.style.width = (done / order.length * 100) + '%';
        wallStat.textContent = `${done} of ${order.length} labels updated`;
        if (done === order.length) {
          const secs = ((performance.now() - t0) / 1000).toFixed(1);
          current = chosen;
          wallState.textContent = camp.name;
          wallState.dataset.c = chosen;
          wallStat.textContent = `${camp.name} live on all ${order.length} labels in ${secs} s (simulated).`;
          wallBtn.disabled = false; saleRunning = false;
        }
      }, (reduceMotion ? 0 : Math.max(0, x) * 1.5 + Math.random() * 120));
    });
  });

  let wallRaf = 0;
  wallBox.addEventListener('pointermove', e => {
    if (reduceMotion || wallRaf) return;
    wallRaf = requestAnimationFrame(() => {
      const r = wallBox.getBoundingClientRect();
      wallBox.style.setProperty('--px', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
      wallRaf = 0;
    });
  });
  wallBox.addEventListener('pointerleave', () => wallBox.style.setProperty('--px', 0));

  // ---------- 3c. Scroll progress bar ----------
  const bar = document.getElementById('progress');
  const navEl = document.querySelector('.nav');
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    navEl.classList.toggle('scrolled', scrollY > 40);
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // ---------- 4. How it looks: size, colour and promo controls ----------
  const sizes = [
    { id: 's',  name: '1.6"', use: 'Small items: spices, cosmetics, pharmacy shelves.' },
    { id: 'm',  name: '2.9"', use: 'The everyday label for most grocery shelves.' },
    { id: 'l',  name: '4.2"', use: 'Room for promotions, unit prices and stock notes.' },
    { id: 'xl', name: '7.5"', use: 'Fresh counters, end-of-aisle displays and big-ticket items.' },
  ];
  const inks = [
    { id: 'bw',     name: 'Black & white', sw: '#111' },
    { id: 'red',    name: '+ Red',         sw: '#e4322b' },
    { id: 'yellow', name: '+ Yellow',      sw: '#f6c400' },
  ];
  const modes = [{ id: 'reg', name: 'Regular price' }, { id: 'promo', name: 'Promotion' }];
  const look = { size: 'm', ink: 'yellow', mode: 'promo' };

  function buildSeg(id, list, key, swatch) {
    const box = document.getElementById(id);
    box.innerHTML = list.map(o =>
      `<button type="button" data-v="${o.id}">${swatch ? `<span class="swatch" style="background:${o.sw}"></span>` : ''}${o.name}</button>`).join('');
    box.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      look[key] = b.dataset.v; drawLook();
    });
  }
  buildSeg('sizeSeg', sizes, 'size');
  buildSeg('inkSeg', inks, 'ink', true);
  buildSeg('modeSeg', modes, 'mode');

  const flip = document.getElementById('flip');
  const viewer = document.getElementById('viewer');
  const lookCap = document.getElementById('lookCap');
  const models = { s: 'PX-16', m: 'PX-29', l: 'PX-42', xl: 'PX-75' };

  // The back of the label: rail clips, battery door, radio grille and a model plate
  function makeBack(size) {
    const s = sizes.find(x => x.id === size);
    const b = document.createElement('div');
    b.className = 'esl-back face f-back';
    b.innerHTML = `<i class="hk t"></i><i class="hk b"></i>
      <div class="bdoor"><i class="sc"></i><span class="cells">2 × CR2450</span><span class="open">Open ›</span><i class="sc"></i></div>
      <i class="grille"></i>
      <div class="plate"><b>pixie</b><span>${models[size]} · ${s.name} e-paper</span><span>NFC · LED · radio</span></div>
      <i class="bqr"></i>`;
    return b;
  }

  function drawLook() {
    const promo = look.mode === 'promo';
    const front = label(look.size, {
      name: 'Greek yoghurt', sub: 'Natural, 0% fat', unit: '$0.66 / 100 g', ink: look.ink,
      price: promo ? 2.99 : 3.29, promo: promo ? '2 for $5' : ''
    });
    front.classList.add('face', 'f-front');
    front.insertAdjacentHTML('beforeend', '<i class="glare"></i>');
    const back = makeBack(look.size);
    flip.replaceChildren(front);
    // measure the front, then size the case, edges and back to match
    const w = front.offsetWidth, hgt = front.offsetHeight;
    const t = Math.max(10, hgt * 0.09);                 // case thickness
    flip.style.width = w + 'px'; flip.style.height = hgt + 'px';
    flip.style.setProperty('--t', (t / 2) + 'px');
    back.style.fontSize = getComputedStyle(front).fontSize;
    const edges = [];
    for (let k = 1; k < 8; k++) edges.push(`<i class="edge" style="--z:${(-t / 2 + (t * k) / 8).toFixed(1)}px"></i>`);
    flip.insertAdjacentHTML('afterbegin', edges.join(''));
    flip.appendChild(back);
    viewer.style.setProperty('--fw', w + 'px');
    refresh(front);
    const s = sizes.find(x => x.id === look.size);
    lookCap.innerHTML = `<b>${s.name}</b> · ${s.use}`;
    document.querySelectorAll('#sizeSeg button, #inkSeg button, #modeSeg button').forEach(b => {
      const key = b.parentElement.id.replace('Seg', '');
      b.setAttribute('aria-pressed', look[key] === b.dataset.v);
    });
  }
  drawLook();

  // turning the label: drag, buttons, or spin
  const rot = { ry: -24, rx: 8, try: -24, trx: 8 };
  let drag = null, spinning = false;
  viewer.addEventListener('pointerdown', e => {
    drag = { x: e.clientX, y: e.clientY, ry: rot.try, rx: rot.trx };
    viewer.setPointerCapture(e.pointerId); viewer.classList.add('drag'); setSpin(false);
  });
  viewer.addEventListener('pointermove', e => {
    if (!drag) return;
    rot.try = drag.ry + (e.clientX - drag.x) * 0.6;
    rot.trx = clamp(drag.rx - (e.clientY - drag.y) * 0.3, -35, 35);
  });
  const endDrag = () => { drag = null; viewer.classList.remove('drag'); };
  viewer.addEventListener('pointerup', endDrag);
  viewer.addEventListener('pointercancel', endDrag);

  const viewBtns = document.getElementById('viewBtns');
  function setSpin(on) {
    spinning = on;
    viewBtns.querySelector('[data-view=spin]').setAttribute('aria-pressed', on);
  }
  function turnTo(deg) {                     // shortest way round to the chosen side
    const cur = rot.try, k = Math.round((cur - deg) / 360);
    rot.try = deg + k * 360; rot.trx = 6;
  }
  viewBtns.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const v = b.dataset.view;
    if (v === 'spin') { setSpin(!spinning); return; }
    setSpin(false);
    turnTo(v === 'front' ? 0 : 180);
  });

  function spinFrame() {
    if (spinning) rot.try += reduceMotion ? 0 : 0.5;
    const ease = reduceMotion ? 1 : 0.1;
    rot.ry += (rot.try - rot.ry) * ease;
    rot.rx += (rot.trx - rot.rx) * ease;
    flip.style.setProperty('--ry', rot.ry.toFixed(2) + 'deg');
    flip.style.setProperty('--rx', rot.rx.toFixed(2) + 'deg');
    const a = ((rot.ry % 360) + 360) % 360;
    const showingBack = a > 90 && a < 270;
    flip.style.setProperty('--gx', (50 + Math.sin(rot.ry * Math.PI / 180) * 60).toFixed(1) + '%');
    viewBtns.querySelector('[data-view=front]').setAttribute('aria-pressed', !spinning && !showingBack);
    viewBtns.querySelector('[data-view=back]').setAttribute('aria-pressed', !spinning && showingBack);
    requestAnimationFrame(spinFrame);
  }
  requestAnimationFrame(spinFrame);

  // ---------- 5. Breakdown: numbered parts on the front and back ----------
  const parts = [
    { name: 'E-paper display', text: 'Looks like printed paper and uses power only while the picture changes.', view: 'front', x: 42, y: 45 },
    { name: 'LED light', text: 'Flashes in a colour you choose to guide staff to the right shelf for restocking or picking online orders.', view: 'front', x: 94, y: 93 },
    { name: 'NFC tag', text: 'Tap with a phone to see stock levels or link the label to a different product.', view: 'front', x: 7, y: 93 },
    { name: 'Rail clips', text: 'Top and bottom hooks snap onto a standard shelf price rail, no tools needed.', view: 'back', x: 50, y: 9 },
    { name: 'Battery', text: 'Replaceable coin cells that last for years, with low-battery warnings in the dashboard.', view: 'back', x: 7, y: 50 },
    { name: 'Radio', text: 'Receives encrypted updates from the store base station and confirms every change.', view: 'back', x: 82, y: 37 },
  ];
  const front = document.getElementById('front');
  front.prepend(label('m', { name: 'Sourdough loaf', sub: 'Baked in store', price: 3.75, unit: '$4.69 / kg', ink: 'red' }));
  // The Back view uses the same modelled back as "How it looks", sized to match the front label
  const bdBack = document.querySelector('.back');
  const bdBackFace = makeBack('m');
  bdBackFace.className = 'esl-back';
  bdBack.appendChild(bdBackFace);
  function sizeBdBack() {
    const fl = front.querySelector('.esl');
    bdBack.style.width = fl.offsetWidth + 'px';
    bdBack.style.height = fl.offsetHeight + 'px';
    bdBack.style.fontSize = getComputedStyle(fl).fontSize;
  }
  sizeBdBack();
  window.addEventListener('resize', sizeBdBack);
  const backFig = bdBack.parentElement;
  [front, backFig].forEach(f => { f.style.position = 'relative'; });

  parts.forEach((p, i) => {
    const host = p.view === 'front' ? front.querySelector('.esl') : document.querySelector('.back');
    const dot = document.createElement('button');
    dot.className = 'dot'; dot.type = 'button'; dot.dataset.p = i;
    dot.textContent = i + 1;
    dot.setAttribute('aria-label', p.name);
    dot.setAttribute('aria-expanded', 'false');
    dot.style.left = p.x + '%'; dot.style.top = p.y + '%';
    host.appendChild(dot);
  });
  // clicking a numbered badge pops up a card explaining that part
  const tip = document.createElement('div');
  tip.className = 'tip'; tip.hidden = true; tip.setAttribute('aria-live', 'polite');
  let openI = null;
  function activate(i) {
    document.querySelectorAll('#bd .dot').forEach(el => {
      const on = +el.dataset.p === i;
      el.classList.toggle('act', on);
      el.setAttribute('aria-expanded', on);
    });
  }
  function closeTip() { tip.hidden = true; openI = null; activate(-1); }
  function openTip(i, dot) {
    if (openI === i) return closeTip();
    openI = i;
    const p = parts[i];
    tip.innerHTML = `<b>${i + 1}. ${p.name}</b><p>${p.text}</p>`;
    const fig = dot.closest('figure');
    fig.appendChild(tip); tip.hidden = false;
    const fr = fig.getBoundingClientRect(), dr = dot.getBoundingClientRect();
    const w = tip.offsetWidth;
    tip.style.left = clamp(dr.left + dr.width / 2 - fr.left - w / 2, 0, Math.max(0, fr.width - w)) + 'px';
    tip.style.top = (dr.bottom - fr.top + 10) + 'px';
    activate(i);
  }
  document.addEventListener('click', e => {
    const d = e.target.closest('#bd .dot');
    if (d) openTip(+d.dataset.p, d);
    else if (openI !== null && !e.target.closest('.tip')) closeTip();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && openI !== null) closeTip(); });
  window.addEventListener('resize', () => { if (openI !== null) closeTip(); });

  // ---------- 6. Demo: type a price, send it to the shelf ----------
  const demoRail = document.getElementById('demoRail');
  const demoMain = label('m', { name: 'Organic oat milk', unit: '1 L carton', price: 2.49, ink: 'yellow' });
  demoMain.classList.add('me');
  demoRail.append(
    label('m', { name: 'Rolled oats', unit: '500 g bag', price: 3.19, ink: 'red' }),
    demoMain,
    label('m', { name: 'Almond milk', unit: '1 L carton', price: 2.89, ink: 'red' })
  );

  const dash = document.getElementById('dash');
  const dMsg = document.getElementById('dMsg');
  let ledTimer;
  dash.addEventListener('submit', e => {
    e.preventDefault();
    const name = document.getElementById('dName').value.trim();
    const priceText = document.getElementById('dPrice').value.trim().replace(',', '.').replace('$', '');
    const price = Number(priceText);
    const priceOk = priceText !== '' && price > 0 && price < 10000;
    document.getElementById('dName').setAttribute('aria-invalid', !name);
    document.getElementById('dPrice').setAttribute('aria-invalid', !priceOk);
    if (!name || !priceOk) {
      dMsg.className = 'form-msg err';
      dMsg.textContent = !name ? 'Give the product a name.' : 'Enter a price, like 2.49.';
      return;
    }
    setLabel(demoMain, {
      name, price, ink: 'yellow',
      unit: document.getElementById('dUnit').value.trim(),
      promo: document.getElementById('dPromo').value.trim()
    });
    refresh(demoMain);
    const led = demoMain.querySelector('.led');
    clearTimeout(ledTimer);
    if (document.getElementById('dLed').checked) {
      led.classList.add('on');
      ledTimer = setTimeout(() => led.classList.remove('on'), 4000);
    } else led.classList.remove('on');
    const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    dMsg.className = 'form-msg ok';
    dMsg.textContent = `Sent to label A7-03. Shelf confirmed the new price at ${t}.`;
  });

  // ---------- 7. Use-case tabs ----------
  const useCases = [
    { name: 'Grocery', big: "Fresh food prices change daily, and markdowns can't wait for staff to re-tag.",
      points: ['Automatic end-of-day markdowns on fresh lines', 'Promotions start and end on time, in every store', 'LED flashes guide staff picking online orders'] },
    { name: 'Electronics', big: 'Competitors change prices hourly. Pixie lets you match them in minutes.',
      points: ['Large 7.5" labels for specs and comparisons', 'Prices always match the website and the till', 'NFC tap for stock in the back room'] },
    { name: 'Pharmacy', big: 'Small shelves, small products, and labels that must always be correct.',
      points: ['Compact 1.6" labels fit narrow shelf edges', 'Clear unit prices for easy comparison', 'Fewer pricing complaints at the counter'] },
    { name: 'Home & DIY', big: 'Huge ranges and long aisles mean thousands of tags to manage.',
      points: ['Peg-hook adapters for hanging products', 'Bulk price updates by department', 'Find any item fast with LED search'] },
  ];
  const tabs = document.getElementById('tabs');
  const panel = document.getElementById('panel');
  tabs.innerHTML = useCases.map((u, i) => `<button class="tab" role="tab" data-i="${i}">${u.name}</button>`).join('');
  function showTab(i) {
    const u = useCases[i];
    tabs.querySelectorAll('.tab').forEach(t => t.setAttribute('aria-selected', t.dataset.i == i));
    panel.innerHTML = `<p class="big">${u.big}</p><ul>${u.points.map(p => `<li>${p}</li>`).join('')}</ul>`;
    try { localStorage.setItem('pixie-tab', i); } catch (e) {}
  }
  tabs.addEventListener('click', e => { if (e.target.dataset.i) showTab(+e.target.dataset.i); });
  let saved = 0;
  try { saved = +(localStorage.getItem('pixie-tab') || 0); } catch (e) {}
  showTab(useCases[saved] ? saved : 0);

  // ---------- 8. Fade items in as you scroll ----------
  document.querySelectorAll('.steps li, details, .trio article, .benefits > div').forEach(el => el.classList.add('reveal'));
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); revealObserver.unobserve(e.target); } });
  }, { threshold: 0.1 });
  document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

  // ---------- 9. Contact form ----------
  const form = document.getElementById('form');
  const msg = document.getElementById('formMsg');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const name = form.elements.name.value.trim();
    const email = form.elements.email.value.trim();
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    form.elements.name.setAttribute('aria-invalid', !name);
    form.elements.email.setAttribute('aria-invalid', !emailOk);
    if (!name || !emailOk) {
      msg.className = 'form-msg err';
      msg.textContent = !name ? 'Please enter your name.' : 'Please enter a valid email address.';
      return;
    }
    msg.className = 'form-msg';
    msg.textContent = `Thanks, ${name}. This demo form isn't connected yet, so nothing was sent.`;
    form.reset();
  });

  // ---------- 10. Gallery: store photos with Pixie labels, plus the originals to compare ----------
  const shots = [
    { img: 'cornershop', orig: '1', title: 'Corner shop', text: 'Small rail labels on every bottle shelf, behind the counter.', w: 1000, h: 1249 },
    { img: 'mercado', orig: '5', title: 'Fruit hall', text: 'Large hanging signs for daily offers, priced in reais.', w: 736, h: 552 },
    { img: 'noodles', orig: '3', title: 'World foods aisle', text: 'Out-of-stock notice shown right on the label.', w: 594, h: 717 },
    { img: 'produce', orig: '2', title: 'Fresh produce wall', text: 'Yellow-banded labels for prices by the kilo.', w: 736, h: 981 },
    { img: 'fridge', orig: '4', title: 'Drinks fridge', text: 'Wide labels with unit prices and a multibuy flag.', w: 735, h: 1103 },
  ];
  const gal = document.getElementById('gal');
  gal.innerHTML = shots.map((s, i) => `
    <figure class="shot" data-i="${i}">
      <button type="button" class="open" aria-label="View ${s.title} photo large">
        <img src="images/gallery/${s.img}.jpg" width="${s.w}" height="${s.h}" loading="lazy" alt="${s.title}: store shelves with Pixie electronic shelf labels">
        <span class="tag">With Pixie</span>
      </button>
      <figcaption><div><b>${s.title}</b><span>${s.text}</span></div><button type="button" class="cmp" aria-pressed="false">Original</button></figcaption>
    </figure>`).join('');
  const srcFor = (s, orig) => orig ? `images/src/${s.orig}.webp` : `images/gallery/${s.img}.jpg`;
  gal.addEventListener('click', e => {
    const fig = e.target.closest('.shot'); if (!fig) return;
    const i = +fig.dataset.i, s = shots[i];
    if (e.target.closest('.cmp')) {
      const orig = fig.classList.toggle('orig');
      fig.querySelector('img').src = srcFor(s, orig);
      fig.querySelector('.tag').textContent = orig ? 'Original photo' : 'With Pixie';
      fig.querySelector('.cmp').textContent = orig ? 'With Pixie' : 'Original';
      fig.querySelector('.cmp').setAttribute('aria-pressed', orig);
    } else if (e.target.closest('.open')) openLb(i);
  });
  const lb = document.getElementById('lb'), lbImg = document.getElementById('lbImg'), lbCap = document.getElementById('lbCap');
  let lbIndex = 0;
  function showLb(i) {
    lbIndex = (i + shots.length) % shots.length;
    const s = shots[lbIndex];
    const orig = gal.children[lbIndex].classList.contains('orig');
    lbImg.src = srcFor(s, orig);
    lbImg.alt = s.title + (orig ? ': original photo' : ': with Pixie labels');
    lbCap.textContent = `${s.title}: ${orig ? 'original photo' : 'with Pixie labels'}`;
  }
  function openLb(i) { showLb(i); if (lb.showModal) lb.showModal(); else lb.setAttribute('open', ''); }
  function closeLb() { if (lb.close) lb.close(); else lb.removeAttribute('open'); }
  document.getElementById('lbPrev').addEventListener('click', () => showLb(lbIndex - 1));
  document.getElementById('lbNext').addEventListener('click', () => showLb(lbIndex + 1));
  document.getElementById('lbClose').addEventListener('click', closeLb);
  lb.addEventListener('click', e => { if (e.target === lb) closeLb(); });
  lb.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') showLb(lbIndex - 1);
    if (e.key === 'ArrowRight') showLb(lbIndex + 1);
  });

  // ---------- 11. Footer sign-up (not connected to a mailing list yet) ----------
  const news = document.getElementById('news');
  news.addEventListener('submit', e => {
    e.preventDefault();
    const input = document.getElementById('newsEmail'), out = document.getElementById('newsMsg');
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim());
    input.setAttribute('aria-invalid', !ok);
    out.className = 'news-msg ' + (ok ? 'ok' : 'err');
    out.textContent = ok ? "Thanks! This demo isn't connected to a mailing list yet, so nothing was sent." : 'Please enter a valid email address.';
    if (ok) news.reset();
  });

  // ---------- 12. Menu: highlight the section you're reading ----------
  const menuLinks = [...document.querySelectorAll('#menu a[href^="#"]:not(.nav-cta)')];
  const spy = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      menuLinks.forEach(l => {
        const on = l.getAttribute('href') === '#' + en.target.id;
        l.classList.toggle('on', on);
        if (on) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  menuLinks.forEach(l => { const s = document.querySelector(l.getAttribute('href')); if (s) spy.observe(s); });

  document.getElementById('year').textContent = new Date().getFullYear();
}
