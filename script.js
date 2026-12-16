/* =========================================================
   script.js  —  everything about how the page BEHAVES
   Four small pieces. Each one works on its own.
   ========================================================= */

// Tell the CSS that JavaScript is running (used for the scroll animation)
document.documentElement.classList.add("js");

/* ---------- 1. Hero video ---------- */
const heroVideo = document.getElementById("heroVideo");

// The hero video always plays muted, with no sound control.
if (heroVideo) { heroVideo.muted = true; heroVideo.play().catch(function () {}); }

// If the visitor has turned animations off, do not autoplay
if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  heroVideo.pause();
}

/* ---------- 2. Animate sections in as you scroll ---------- */
const revealItems = document.querySelectorAll(".reveal");

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target); // animate once only
        }
      });
    },
    { threshold: 0.15 }
  );
  revealItems.forEach(function (item) {
    if (!item.classList.contains("slide-right")) observer.observe(item);
  });

  // The statement line starts off-screen to the right, so watch its
  // section instead and slide it in once the section is well in view.
  const slideObserver = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.querySelectorAll(".slide-right").forEach(function (el) {
            el.classList.add("visible");
          });
          slideObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.5 }
  );
  document.querySelectorAll(".slide-right").forEach(function (el) {
    slideObserver.observe(el.closest("section") || el.parentElement);
  });
} else {
  // Very old browsers: just show everything
  revealItems.forEach(function (item) {
    item.classList.add("visible");
  });
}

/* ---------- 2b. Count the problem numbers up ---------- */
// Each .stat-num has data-target (the number), and optional data-prefix
// and data-suffix. When it scrolls into view it counts from 0 to the target.
function countUp(el) {
  const target = parseFloat(el.dataset.target) || 0;
  const prefix = el.dataset.prefix || "";
  const suffix = el.dataset.suffix || "";
  const duration = 1800; // milliseconds
  const start = performance.now();
  function tick(now) {
    const t = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - t, 3); // fast at first, slows at the end
    el.textContent = prefix + Math.round(target * eased) + suffix;
    if (t < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

/* ---------- 2c0. The problem: the full-screen store photo turns into a spatial view as you scroll ---------- */
const spatialCanvas = document.getElementById("spatialCanvas");
if (spatialCanvas) {
  const section = document.getElementById("problems");
  const charts = Array.from(section.querySelectorAll(".chart"));
  const ctx = spatialCanvas.getContext("2d");
  const photo = new Image();
  photo.src = "assets/store.jpg";
  let W = 0, H = 0, dpr = 1, spatial = null, shownP = -1;
  const clamp01 = function (v) { return Math.max(0, Math.min(1, v)); };
  const ease = function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };

  function coverRect(zoom) {
    const s = Math.max(W / photo.width, H / photo.height) * zoom;
    const w = photo.width * s, h = photo.height * s;
    return [(W - w) * 0.55, (H - h) * 0.45, w, h];
  }
  // A clean spatial view: an even grid of dots in one green, only a few sizes,
  // with light areas left empty so it stays calm and readable
  function build() {
    const r = spatialCanvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.round(r.width * dpr); H = Math.round(r.height * dpr);
    if (!W || !H) return false;
    spatialCanvas.width = W; spatialCanvas.height = H;
    const cell = Math.max(4, Math.round(5 * dpr));          // small square pixels, like a 3D capture
    const cols = Math.ceil(W / cell), rows = Math.ceil(H / cell);
    const small = document.createElement("canvas");
    small.width = cols; small.height = rows;
    const sx = small.getContext("2d", { willReadFrequently: true });
    sx.imageSmoothingQuality = "high";
    const cr = coverRect(1);
    sx.drawImage(photo, cr[0] / cell, cr[1] / cell, cr[2] / cell, cr[3] / cell);
    const px = sx.getImageData(0, 0, cols, rows).data;
    const lum = new Float32Array(cols * rows);
    let lo = 1, hi = 0;
    for (let k = 0; k < cols * rows; k++) {
      const v = (0.3 * px[k * 4] + 0.59 * px[k * 4 + 1] + 0.11 * px[k * 4 + 2]) / 255;
      lum[k] = v; if (v < lo) lo = v; if (v > hi) hi = v;
    }
    spatial = document.createElement("canvas");
    spatial.width = W; spatial.height = H;
    const g = spatial.getContext("2d");
    g.fillStyle = "#f7fbf9"; g.fillRect(0, 0, W, H);       // white, like a clean scan
    // five tones from pale mint to deep green; light parts of the photo stay white
    const TONES = ["", "#d4eee2", "#a3dcc2", "#5fbf94", "#2b9a6a", "#13704a"];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const L = clamp01((lum[y * cols + x] - lo) / ((hi - lo) || 1));
        const d = 1 - L;
        const step = Math.min(5, Math.floor(d * 6.2));
        if (step <= 0) continue;
        // pale tones are drawn smaller, so light areas read as a fine dotted texture
        const size = step <= 2 ? cell * 0.55 : cell - Math.max(1, dpr);
        const off = (cell - size) / 2;
        g.fillStyle = TONES[step];
        g.fillRect(x * cell + off, y * cell + off, size, size);
      }
    }
    return true;
  }
  function draw(p) {
    if (!spatial) return;
    const t = ease(clamp01((p - 0.1) / 0.4));              // the scan runs top to bottom
    const z = 1.06 - 0.06 * ease(clamp01(p / 0.5));        // the photo settles in slightly
    const cr = coverRect(z);
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(photo, cr[0], cr[1], cr[2], cr[3]);
    const yy = t * H;
    if (yy > 0) ctx.drawImage(spatial, 0, 0, W, yy, 0, 0, W, yy);
    if (t > 0 && t < 1) {
      const grd = ctx.createLinearGradient(0, yy - 60 * dpr, 0, yy);
      grd.addColorStop(0, "rgba(46,196,130,0)"); grd.addColorStop(1, "rgba(46,196,130,0.35)");
      ctx.fillStyle = grd; ctx.fillRect(0, yy - 60 * dpr, W, 60 * dpr);
      ctx.fillStyle = "#7fe0b4"; ctx.fillRect(0, yy - 1 * dpr, W, 2 * dpr);
    }
    charts.forEach(function (c, i) { c.style.transitionDelay = (i * 0.18) + "s"; c.classList.toggle("on", p >= 0.42); });
  }
  function progress() {
    const r = section.getBoundingClientRect();
    return clamp01(-r.top / (section.offsetHeight - window.innerHeight));
  }
  function loop() {
    const p = progress();
    if (Math.abs(p - shownP) > 0.0005) { draw(p); shownP = p; }
    requestAnimationFrame(loop);
  }
  photo.onload = function () {
    if (build()) requestAnimationFrame(loop);
    let tm;
    window.addEventListener("resize", function () { clearTimeout(tm); tm = setTimeout(function () { build(); shownP = -1; }, 150); });
  };
}

/* ---------- 2c. X-ray lens on the problem cards ---------- */
// Hover a card: it opens, its number counts up, and a round lens follows
// the cursor over the picture, showing the hidden "x-ray" picture inside it.
const canHover = window.matchMedia("(hover: hover)").matches;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const statCards = document.querySelectorAll(".stat");

function showFinal(num) {
  num.textContent = (num.dataset.prefix || "") + num.dataset.target + (num.dataset.suffix || "");
}

statCards.forEach(function (card) {
  const art = card.querySelector(".xray");
  const num = card.querySelector(".stat-num");

  let lastX = 0, lastY = 0;
  function placeLens() {
    const r = art.getBoundingClientRect();
    card.style.setProperty("--mx", (lastX - r.left) + "px");
    card.style.setProperty("--my", (lastY - r.top) + "px");
  }
  function moveLens(e) {
    lastX = e.clientX; lastY = e.clientY;
    placeLens();
  }
  function open() {
    if (card.classList.contains("open")) return;
    card.classList.add("open");
    if (reduceMotion) showFinal(num); else countUp(num);
    // The card widens for a moment, so keep the lens under the cursor while it does
    const until = performance.now() + 700;
    (function follow() {
      if (!card.classList.contains("open")) return;
      placeLens();
      if (performance.now() < until) requestAnimationFrame(follow);
    })();
  }
  function close() {
    card.classList.remove("open");
  }

  if (canHover) {
    card.addEventListener("pointerenter", function (e) { moveLens(e); open(); });
    card.addEventListener("pointermove", moveLens);
    card.addEventListener("pointerleave", close);
    // Keyboard users: focusing a card opens it with the lens in the middle
    card.addEventListener("focus", function () {
      card.style.setProperty("--mx", "50%");
      card.style.setProperty("--my", "50%");
      open();
    });
    card.addEventListener("blur", close);
  }
});

// Touch screens: cards are always open, so count the numbers up when they scroll into view
if (!canHover) {
  const nums = document.querySelectorAll(".stat-num");
  if ("IntersectionObserver" in window && !reduceMotion) {
    const statObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          countUp(entry.target);
          statObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.6 });
    nums.forEach(function (el) { statObserver.observe(el); });
  } else {
    nums.forEach(showFinal);
  }
}

/* ---------- 2c2. Product features: badge box (left) + spec list (right) ----------
   The badge never moves. Choosing a spec (by scrolling through the pinned
   section, or by clicking it) changes the box's colour and its text. */
const fxRows = Array.from(document.querySelectorAll(".fx-row"));
if (fxRows.length) {
  const section = document.querySelector(".feats-scroll");
  const stage = document.getElementById("fxStage");
  const copy = document.getElementById("fxCopy");
  const num = document.getElementById("fxNum"), title = document.getElementById("fxTitle"), desc = document.getElementById("fxDesc");
  const wide = window.matchMedia("(min-width: 861px)");
  let current = 0, swapTimer;

  function setActive(i) {
    if (i === current) return;
    current = i;
    const r = fxRows[i];
    fxRows.forEach(function (b, j) { b.classList.toggle("on", j === i); b.setAttribute("aria-pressed", j === i); });
    stage.style.setProperty("--bg", r.dataset.bg);
    document.getElementById("fxBadge").dataset.on = i;   // light up only this spec's spots
    // quick fade so the text swap isn't jarring
    copy.classList.add("swap");
    clearTimeout(swapTimer);
    swapTimer = setTimeout(function () {
      num.textContent = String(i + 1).padStart(2, "0");
      title.textContent = r.dataset.title;
      desc.textContent = r.dataset.desc;
      copy.classList.remove("swap");
    }, 200);
  }

  // Desktop: the section stays pinned while you scroll, stepping 01 to 06
  function update() {
    if (wide.matches) {
      const rect = section.getBoundingClientRect();
      const span = section.offsetHeight - window.innerHeight;
      const p = Math.max(0, Math.min(0.9999, -rect.top / span));
      setActive(Math.floor(p * fxRows.length));
    }
    requestAnimationFrame(update);
  }
  requestAnimationFrame(update);

  // Clicking a spec: on desktop scroll to its step (so scroll and list stay in
  // sync); on phones just show it
  fxRows.forEach(function (b, i) {
    b.addEventListener("click", function () {
      if (!wide.matches) { setActive(i); return; }
      const top = section.getBoundingClientRect().top + window.scrollY;
      const span = section.offsetHeight - window.innerHeight;
      window.scrollTo({ top: top + span * (i + 0.5) / fxRows.length, behavior: "smooth" });
    });
  });
}

/* ---------- 2b2. Header + booking pop-up ---------- */
const siteNav = document.getElementById("siteNav");
if (siteNav) {
  const onScroll = function () { siteNav.classList.toggle("scrolled", window.scrollY > 40); };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}
const calModal = document.getElementById("calModal");
if (calModal) {
  const frame = document.getElementById("calFrame");
  const CAL = "https://cal.com/ishika-ordo/chat-1-1";
  function openCal(e) {
    if (e) e.preventDefault();
    if (!frame.src) frame.src = CAL + "?embed=true&theme=dark&layout=month_view";
    calModal.hidden = false;
    document.body.style.overflow = "hidden";
    calModal.querySelector(".cal-close").focus();
  }
  function closeCal() {
    calModal.hidden = true;
    document.body.style.overflow = "";
  }
  document.querySelectorAll("[data-cal]").forEach(function (a) { a.addEventListener("click", openCal); });
  calModal.querySelectorAll("[data-close]").forEach(function (el) { el.addEventListener("click", closeCal); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !calModal.hidden) closeCal(); });
}

/* ---------- 2c3. Camera eyes: they follow the pointer, dart around, blink and wink ---------- */
const eyes = Array.from(document.querySelectorAll(".sees-eyes .eye"));
if (eyes.length) {
  let mx = null, my = null, lastMove = 0;
  let gx = 0, gy = 0, nextGlance = 0;
  window.addEventListener("pointermove", function (e) { mx = e.clientX; my = e.clientY; lastMove = performance.now(); });
  function look(now) {
    const idle = mx === null || now - lastMove > 2500;
    if (idle && now > nextGlance) {              // nobody moving the mouse: dart to a new spot
      const a = Math.random() * Math.PI * 2, d = 0.5 + Math.random() * 0.5;
      gx = Math.cos(a) * d; gy = Math.sin(a) * d * 0.8;
      if (Math.random() < 0.25) { gx = 0; gy = 0; }  // sometimes look straight out
      nextGlance = now + 700 + Math.random() * 1300;
    }
    eyes.forEach(function (eye) {
      let tx = gx, ty = gy;
      if (!idle) {
        const r = eye.getBoundingClientRect();
        const dx = mx - (r.left + r.width / 2), dy = my - (r.top + r.height / 2);
        const d = Math.hypot(dx, dy) || 1, pull = Math.min(1, d / 220);
        tx = dx / d * pull; ty = dy / d * pull;
      }
      // the lens rolls a lot, the whole camera leans a little the same way
      eye.querySelector(".eye-look").style.transform = "translate(" + (tx * 32).toFixed(1) + "px," + (ty * 32).toFixed(1) + "px)";
      eye.style.transform = "translate(" + (tx * 10).toFixed(1) + "px," + (ty * 8).toFixed(1) + "px) rotate(" + (tx * 4).toFixed(1) + "deg)";
    });
    requestAnimationFrame(look);
  }
  requestAnimationFrame(look);
  function shut(list, ms, cls) {
    list.forEach(function (e) { e.classList.add(cls || "shut"); });
    setTimeout(function () { list.forEach(function (e) { e.classList.remove(cls || "shut"); }); }, ms);
  }
  function wink() {
    const k = Math.random() < 0.5 ? 0 : 1;
    shut([eyes[k]], 520);                       // one eye closes
    shut([eyes[1 - k]], 520, "squint");         // the other narrows a little, like a real wink
  }
  (function blinkLoop() {
    const r = Math.random();
    if (r < 0.4) wink();
    else if (r < 0.55) { shut(eyes, 120); setTimeout(function () { shut(eyes, 120); }, 280); }  // double blink
    else shut(eyes, 150);
    setTimeout(blinkLoop, 1800 + Math.random() * 2200);
  })();
}

/* ---------- 2c4. Out-of-shelf cost calculator ---------- */
const roiOpen = document.getElementById("roiOpen");
if (roiOpen) {
  const calc = document.getElementById("roiCalc");
  const form = document.getElementById("roiForm");
  const out = document.getElementById("roiOut");
  const err = document.getElementById("roiError");
  const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  const num = function (id) { const v = parseFloat(document.getElementById(id).value); return isFinite(v) && v >= 0 ? v : null; };
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    const stores = num("roiStores"), price = num("roiPrice"), margin = num("roiMargin"), oos = num("roiOos");
    if ([stores, price, margin, oos].some(function (v) { return v === null; })) { err.hidden = false; return; }
    err.hidden = true;
    // Benchmarks: 40,000 items per store, each selling 0.4 units a day,
    // and half of shoppers switch to another product when theirs is missing.
    const ITEMS = 40000, UNITS_PER_DAY = 0.4, LOST_SHARE = 0.5;
    const lost = stores * ITEMS * (Math.min(100, oos) / 100) * UNITS_PER_DAY * LOST_SHARE * price * 365;
    document.getElementById("roiLost").textContent = money.format(lost);
    document.getElementById("roiProfit").textContent = money.format(lost * Math.min(100, margin) / 100);
    out.hidden = false;
    out.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
  roiOpen.addEventListener("click", function () {
    const open = calc.hidden;
    calc.hidden = !open;
    roiOpen.setAttribute("aria-expanded", String(open));
    roiOpen.textContent = open ? "Hide calculator" : "Calculate my ROI";
    if (open) calc.scrollIntoView({ behavior: "smooth", block: "start" });   // jump down past the $600,000 band
  });
}

/* ---------- 2d. Capture: the shelf picture turns into a digital scan as you scroll ---------- */
const captureCanvas = document.getElementById("captureCanvas");
if (captureCanvas) {
  const section = document.getElementById("capture");
  const frame = document.getElementById("captureFrame");
  const tags = Array.from(frame.querySelectorAll(".scan-tag"));
  const ctx = captureCanvas.getContext("2d");
  const pinned = window.matchMedia("(min-width: 861px)");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const img = new Image();
  img.src = "assets/shelf.jpg";

  let W = 0, H = 0, dpr = 1;
  let digital = null;            // the "scanned" version of the picture, drawn once
  let lastP = -1;

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  // Where things are in the photo (in its own 1200 x 795 pixels)
  const BAYS = [[42, 343], [360, 590], [603, 837], [853, 1080]];   // left/right of each shelving bay
  const TOP = 246, BOTTOM = 708;                                     // top of the goods, floor shelf
  const LIPS = [305, 365, 412, 458, 517, 576, 632];                  // the shelf edges
  const PROBLEMS = [                                                 // real issues visible in the photo
    [607, 366, 833, 412],    // half-empty shelf
    [364, 584, 588, 632],    // packets knocked over
    [857, 536, 975, 576],    // gap
  ];
  const VP = [600, 430];     // vanishing point, for the 3D depth of each bay

  // Build the scanned look once: the photo dimmed and tinted, a fine point grid,
  // and a 3D wireframe of the shelving
  function buildDigital() {
    const k = W / 1200;
    digital = document.createElement("canvas");
    digital.width = W; digital.height = H;
    const d = digital.getContext("2d");
    d.drawImage(img, 0, 0, W, H);
    d.fillStyle = "rgba(5, 14, 17, 0.55)";
    d.fillRect(0, 0, W, H);
    d.globalCompositeOperation = "color";
    d.fillStyle = "rgba(90, 200, 165, 0.55)";
    d.fillRect(0, 0, W, H);
    d.globalCompositeOperation = "source-over";

    // fine point grid, like a depth camera's point cloud
    const step = 6 * dpr;
    d.fillStyle = "rgba(191, 243, 226, 0.16)";
    for (let y = step / 2; y < H; y += step) {
      for (let x = step / 2; x < W; x += step) d.fillRect(x, y, dpr, dpr);
    }

    // 3D wireframe: each bay as a box going back towards the vanishing point
    const depth = 0.07;
    const back = (x, y) => [x + (VP[0] - x) * depth, y + (VP[1] - y) * depth];
    d.lineWidth = 1.2 * dpr;
    BAYS.forEach(function (bay) {
      const [l, r] = bay;
      const front = [[l, TOP], [r, TOP], [r, BOTTOM], [l, BOTTOM]];
      const rear = front.map(function (pt) { return back(pt[0], pt[1]); });
      d.strokeStyle = "rgba(127, 227, 196, 0.35)";
      d.beginPath();
      rear.forEach(function (pt, i) { if (i) d.lineTo(pt[0] * k, pt[1] * k); else d.moveTo(pt[0] * k, pt[1] * k); });
      d.closePath(); d.stroke();
      front.forEach(function (pt, i) {
        d.beginPath(); d.moveTo(pt[0] * k, pt[1] * k); d.lineTo(rear[i][0] * k, rear[i][1] * k); d.stroke();
      });
      d.strokeStyle = "rgba(127, 227, 196, 0.85)";
      d.strokeRect(l * k, TOP * k, (r - l) * k, (BOTTOM - TOP) * k);
      d.strokeStyle = "rgba(127, 227, 196, 0.55)";   // shelf edges
      LIPS.forEach(function (y) {
        d.beginPath(); d.moveTo(l * k, y * k); d.lineTo(r * k, y * k); d.stroke();
      });
    });
  }

  // A problem spot: the real product in full colour, boxed in red with corner marks
  function drawProblem(box, amount) {
    const k = W / 1200;
    const x1 = box[0] * k, y1 = box[1] * k, x2 = box[2] * k, y2 = box[3] * k;
    const w = x2 - x1, h = y2 - y1;
    const sx = img.naturalWidth / 1200, sy = img.naturalHeight / 795;
    ctx.save();
    ctx.globalAlpha = amount;
    ctx.drawImage(img, box[0] * sx, box[1] * sy, (box[2] - box[0]) * sx, (box[3] - box[1]) * sy, x1, y1, w, h);
    ctx.fillStyle = "rgba(255, 90, 78, 0.12)";
    ctx.fillRect(x1, y1, w, h);
    ctx.strokeStyle = "rgba(255, 90, 78, 0.9)";
    ctx.lineWidth = 1.5 * dpr;
    ctx.strokeRect(x1, y1, w, h);
    const c = Math.min(14 * dpr, w / 3, h / 2);
    ctx.lineWidth = 3 * dpr;
    ctx.strokeStyle = "#ff5a4e";
    [[x1, y1, 1, 1], [x2, y1, -1, 1], [x1, y2, 1, -1], [x2, y2, -1, -1]].forEach(function (q) {
      ctx.beginPath();
      ctx.moveTo(q[0] + c * q[2], q[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(q[0], q[1] + c * q[3]);
      ctx.stroke();
    });
    ctx.restore();
  }

  function resize() {
    const r = frame.getBoundingClientRect();
    if (!r.width || !img.complete) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.round(r.width * dpr); H = Math.round(r.height * dpr);
    captureCanvas.width = W; captureCanvas.height = H;
    buildDigital();
    lastP = -1;
    draw(progress());
  }

  function progress() {
    if (still) return 1;
    const vh = window.innerHeight;
    if (pinned.matches) {
      const r = section.getBoundingClientRect();
      return clamp01(-r.top / (section.offsetHeight - vh));
    }
    const fr = frame.getBoundingClientRect();
    return clamp01((vh * 0.85 - fr.top) / (vh * 0.6));
  }

  function draw(p) {
    if (!digital) return;
    const t = ease(clamp01((p - 0.08) / 0.72));   // how far the scan has swept (0 to 1)
    const sx = t * W;
    ctx.drawImage(img, 0, 0, W, H);
    if (sx > 0) {
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, sx, H); ctx.clip();
      ctx.drawImage(digital, 0, 0);
      ctx.restore();
    }
    // problems light up once the scan has passed them
    PROBLEMS.forEach(function (box) {
      const passed = t - box[2] / 1200;
      if (passed > 0) drawProblem(box, clamp01(passed / 0.06));
    });
    if (t > 0 && t < 1) {                          // the scan line
      const band = 80 * dpr;
      const g = ctx.createLinearGradient(sx - band, 0, sx, 0);
      g.addColorStop(0, "rgba(127,227,196,0)");
      g.addColorStop(1, "rgba(127,227,196,0.22)");
      ctx.fillStyle = g;
      ctx.fillRect(sx - band, 0, band, H);
      ctx.fillStyle = "#c9fbe9";
      ctx.fillRect(sx - 1 * dpr, 0, 2 * dpr, H);
    }
    tags.forEach(function (tag) {
      tag.classList.toggle("on", t >= parseFloat(tag.dataset.at));
    });
  }

  function loop() {
    const p = progress();
    if (Math.abs(p - lastP) > 0.0005) { draw(p); lastP = p; }
    requestAnimationFrame(loop);
  }

  img.onload = function () {
    resize();
    new ResizeObserver(resize).observe(frame);
    requestAnimationFrame(loop);
  };
}

/* ---------- 3. Contact form ---------- */
// Plain HTML/CSS/JS cannot send email by itself. Right now the form only
// checks the fields and shows a note. To really receive messages, connect
// a form service (Formspree, Netlify Forms, Web3Forms) and send the data
// to it here with fetch().
const form = document.getElementById("contactForm");
const formNote = document.getElementById("formNote");

if (form) form.addEventListener("submit", function (event) {
  event.preventDefault(); // stop the page from reloading
  const name = form.elements.name.value.trim();
  formNote.textContent =
    "Thanks, " + name + ". This form is not connected yet, so nothing was sent.";
});

/* ---------- 3b. Footer "Stay updated": signups are saved in Supabase ---------- */
// Each email is saved as a row in the `retail_signups` table of the
// "ordo-waitlist" Supabase project (Table Editor -> retail_signups).
// The key below is Supabase's *publishable* key: it is meant to be public.
// The table only lets the website ADD rows; nobody can read them with this key.
const SUPABASE_URL = "https://mynmpjnecxseeaqkurjy.supabase.co";
const SUPABASE_KEY = "sb_publishable_fmyoAwIorXnJecCt9Aam4Q_9RVfnGq7";
const footerForm = document.getElementById("footerForm");
if (footerForm) footerForm.addEventListener("submit", function (e) {
  e.preventDefault();
  const email = document.getElementById("footerEmail");
  const button = footerForm.querySelector("button");
  const error = document.getElementById("footerError");
  const done = function () {
    footerForm.hidden = true;
    error.hidden = true;
    document.getElementById("footerThanks").hidden = false;
  };
  if (!email.checkValidity()) { email.reportValidity(); return; }
  if (footerForm.elements._honey.value) { done(); return; }   // a bot filled the hidden field
  button.disabled = true;
  error.hidden = true;
  fetch(SUPABASE_URL + "/rest/v1/retail_signups", {
    method: "POST",
    headers: {
      "apikey": SUPABASE_KEY,
      "Content-Type": "application/json",
      "Prefer": "return=minimal"
    },
    body: JSON.stringify({ email: email.value.trim(), source: "retail.heyordo.com footer" })
  })
    .then(function (r) {
      // 201 = saved, 409 = this email already signed up (still a success for the visitor)
      if (r.status === 201 || r.status === 409) done();
      else throw new Error("HTTP " + r.status);
    })
    .catch(function () { error.hidden = false; })
    .finally(function () { button.disabled = false; });
});

/* ---------- 4. Current year in the footer ---------- */
document.getElementById("year").textContent = new Date().getFullYear();

/* ---------- 5. Statement line: words darken one by one as you scroll ---------- */
const statementLine = document.getElementById("statementLine");
if (statementLine) {
  const words = statementLine.textContent.trim().split(/\s+/);
  statementLine.innerHTML = words.map(function (w) { return '<span class="w">' + w + "</span>"; }).join(" ");
  const spans = statementLine.querySelectorAll(".w");
  const from = [203, 198, 187], to = [17, 30, 30];   // light grey -> dark green
  function paint() {
    const r = statementLine.getBoundingClientRect(), vh = window.innerHeight;
    // 0 when the line enters near the bottom, 1 once it reaches 40% from the top
    const p = Math.min(1, Math.max(0, (vh * 0.9 - r.top) / (vh * 0.5)));
    const lit = p * spans.length;
    spans.forEach(function (s, i) {
      const k = Math.min(1, Math.max(0, lit - i));
      s.style.color = "rgb(" + from.map(function (c, n) { return Math.round(c + (to[n] - c) * k); }).join(",") + ")";
    });
  }
  window.addEventListener("scroll", paint, { passive: true });
  window.addEventListener("resize", paint);
  paint();
}

/* ---------- 6. Menu button for small screens ---------- */
const navToggle = document.querySelector(".nav-toggle");
if (navToggle && siteNav) {
  function setMenu(open) {
    siteNav.classList.toggle("open", open);
    navToggle.setAttribute("aria-expanded", open);
    navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }
  navToggle.addEventListener("click", function () { setMenu(!siteNav.classList.contains("open")); });
  document.querySelectorAll("#siteLinks a").forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });
}

/* ---------- 7. Ordo ESL: 3D label model (drag to turn; size, colour, price) ---------- */
(function () {
  const flip = document.getElementById("lmFlip");
  if (!flip) return;
  const viewer = document.getElementById("lmViewer");
  const cap = document.getElementById("lmCap");
  const views = document.getElementById("lmViews");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  const sizes = [
    { id: "s",  name: '1.6"', use: "Small items: spices, cosmetics, pharmacy shelves." },
    { id: "m",  name: '2.9"', use: "The everyday label for most grocery shelves." },
    { id: "l",  name: '4.2"', use: "Room for promotions, unit prices and stock notes." },
    { id: "xl", name: '7.5"', use: "Fresh counters and end-of-aisle displays." }
  ];
  const inks = [
    { id: "bw", name: "Mono", sw: "#f4f3ee" },
    { id: "red", name: "Red", sw: "#e4322b" },
    { id: "yellow", name: "Yellow", sw: "#f6c400" }
  ];
  const modes = [{ id: "reg", name: "Regular" }, { id: "promo", name: "Promotion" }];
  const look = { size: "m", ink: "red", mode: "promo" };
  const keyOf = { lmSize: "size", lmInk: "ink", lmMode: "mode" };

  function seg(id, list, swatch) {
    const box = document.getElementById(id);
    box.innerHTML = list.map(function (o) {
      return '<button type="button" data-v="' + o.id + '">' + (swatch ? '<span class="lm-sw" style="background:' + o.sw + '"></span>' : "") + o.name + "</button>";
    }).join("");
    box.addEventListener("click", function (e) {
      const b = e.target.closest("button"); if (!b) return;
      look[keyOf[id]] = b.dataset.v; draw();
    });
  }
  seg("lmSize", sizes); seg("lmInk", inks, true); seg("lmMode", modes);

  // EAN-13 barcode drawn as real bars (deterministic, valid check digit)
  function ean13(d12) {
    const L = ["0001101","0011001","0010011","0111101","0100011","0110001","0101111","0111011","0110111","0001011"];
    const R = L.map(function (c) { return c.replace(/./g, function (x) { return x === "0" ? "1" : "0"; }); });
    const G = R.map(function (c) { return c.split("").reverse().join(""); });
    const P = ["LLLLLL","LLGLGG","LLGGLG","LLGGGL","LGLLGG","LGGLLG","LGGGLL","LGLGLG","LGLGGL","LGGLGL"];
    let sum = 0; for (let i = 0; i < 12; i++) sum += +d12[i] * (i % 2 ? 3 : 1);
    const code = d12 + ((10 - (sum % 10)) % 10);
    let bits = "101";
    for (let i = 1; i < 7; i++) bits += (P[+code[0]][i - 1] === "L" ? L : G)[+code[i]];
    bits += "01010";
    for (let i = 7; i < 13; i++) bits += R[+code[i]];
    bits += "101";
    let rects = "";
    for (let i = 0; i < bits.length; i++) if (bits[i] === "1") rects += '<rect x="' + i + '" width="1" height="40"/>';
    return { svg: '<svg viewBox="0 0 95 40" preserveAspectRatio="none" shape-rendering="crispEdges" fill="#1b1b1a" aria-hidden="true">' + rects + "</svg>", code: code };
  }
  const bc = ean13("084621305517");

  function front() {
    const promo = look.mode === "promo";
    const price = (promo ? 2.79 : 3.49).toFixed(2);
    const el = document.createElement("div");
    el.className = "lm-esl lm-" + look.size + " lm-ink-" + look.ink + (promo ? " lm-on-promo" : "") + " lm-face lm-front";
    el.innerHTML =
      '<i class="lm-clip"></i>' +
      '<div class="lm-scr">' +
        '<span class="lm-br">Hillside Dairy</span>' +
        '<b class="lm-nm">' + (look.size === "s" ? "Cherry Yogurt" : "Cherry Yogurt 4&times;125g") + "</b>" +
        '<span class="lm-pm">SAVE 70&cent;</span>' +
        '<span class="lm-pr"><small>$</small>' + price + "</span>" +
        '<span class="lm-un">1KG = ' + (promo ? "5.58" : "6.98") + "</span>" +
        '<span class="lm-meta">4689222007\nAISLE 12  BAY 4\nR1218   12/16/26</span>' +
        '<span class="lm-bc">' + bc.svg + "<small>" + bc.code + "</small></span>" +
      "</div>" +
      '<span class="lm-chin">ORDO</span><i class="lm-led"></i><i class="lm-glare"></i>';
    return el;
  }
  function back() {
    const s = sizes.find(function (x) { return x.id === look.size; });
    const b = document.createElement("div");
    b.className = "lm-back lm-face";
    b.innerHTML = '<i class="lm-hk t"></i><i class="lm-hk b"></i>' +
      '<div class="lm-door"><i class="lm-sc"></i><span class="lm-cells">Battery</span><span class="lm-open">Open &rsaquo;</span><i class="lm-sc"></i></div>' +
      '<i class="lm-grille"></i><i class="lm-qr"></i>' +
      '<div class="lm-plate"><b>ordo</b><span>ESL &middot; ' + s.name + ' e-paper</span><span>NFC &middot; LED &middot; radio</span></div>';
    return b;
  }
  function draw() {
    const f = front();
    flip.replaceChildren(f);
    const w = f.offsetWidth, h = f.offsetHeight, t = Math.max(10, h * 0.09);
    flip.style.width = w + "px"; flip.style.height = h + "px";
    flip.style.setProperty("--t", (t / 2) + "px"); flip.style.setProperty("--r", getComputedStyle(f).borderRadius);
    const b = back(); b.style.fontSize = getComputedStyle(f).fontSize;
    let edges = "";
    for (let k = 1; k < 8; k++) edges += '<i class="lm-edge" style="--z:' + (-t / 2 + (t * k) / 8).toFixed(1) + 'px"></i>';
    flip.insertAdjacentHTML("afterbegin", edges);
    flip.appendChild(b);
    viewer.style.setProperty("--fw", w + "px");
    if (!reduce) { f.classList.remove("lm-refresh"); void f.offsetWidth; f.classList.add("lm-refresh"); }
    const s = sizes.find(function (x) { return x.id === look.size; });
    cap.innerHTML = "<b>" + s.name + " e-paper</b><span>" + s.use + "</span>";
    document.querySelectorAll("#lmSize button, #lmInk button, #lmMode button").forEach(function (btn) {
      btn.setAttribute("aria-pressed", look[keyOf[btn.parentElement.id]] === btn.dataset.v);
    });
  }
  draw();
  let rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(draw, 150); });

  const rot = { ry: -24, rx: 8, try: -24, trx: 8 };
  let drag = null, spinning = !reduce;   // spins by default (still for reduced-motion users)
  viewer.addEventListener("pointerdown", function (e) {
    drag = { x: e.clientX, y: e.clientY, ry: rot.try, rx: rot.trx };
    viewer.setPointerCapture(e.pointerId); viewer.classList.add("drag"); setSpin(false);
  });
  viewer.addEventListener("pointermove", function (e) {
    if (!drag) return;
    rot.try = drag.ry + (e.clientX - drag.x) * 0.6;
    rot.trx = clamp(drag.rx - (e.clientY - drag.y) * 0.3, -35, 35);
  });
  function endDrag() { drag = null; viewer.classList.remove("drag"); }
  viewer.addEventListener("pointerup", endDrag);
  viewer.addEventListener("pointercancel", endDrag);
  function setSpin(on) { spinning = on; views.querySelector("[data-view=spin]").setAttribute("aria-pressed", on); }
  setSpin(spinning);
  function turnTo(deg) { const k = Math.round((rot.try - deg) / 360); rot.try = deg + k * 360; rot.trx = 6; }
  views.addEventListener("click", function (e) {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.view === "spin") { setSpin(!spinning); return; }
    setSpin(false); turnTo(b.dataset.view === "front" ? 0 : 180);
  });
  function frame() {
    if (spinning && !reduce) rot.try += 0.5;
    const ease = reduce ? 1 : 0.1;
    rot.ry += (rot.try - rot.ry) * ease; rot.rx += (rot.trx - rot.rx) * ease;
    flip.style.setProperty("--ry", rot.ry.toFixed(2) + "deg");
    flip.style.setProperty("--rx", rot.rx.toFixed(2) + "deg");
    flip.style.setProperty("--gx", (50 + Math.sin(rot.ry * Math.PI / 180) * 60).toFixed(1) + "%");
    const a = ((rot.ry % 360) + 360) % 360, onBack = a > 90 && a < 270;
    views.querySelector("[data-view=front]").setAttribute("aria-pressed", !spinning && !onBack);
    views.querySelector("[data-view=back]").setAttribute("aria-pressed", !spinning && onBack);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
