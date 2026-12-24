/*!
 * OrgTraces New Year snow, v5.0
 * A matte bank of snow along the bottom of the screen with a small snowman
 * in it. Light snow falls for the first 20 seconds. The cursor carves
 * through the bank, throwing up clumps, and the snow fills back in. Click
 * the snowman and he throws a snowball. A small switch turns winter off.
 *
 * Nothing in it takes clicks except the small off switch, which only shows
 * when the cursor is near it; every other click goes to the page. It tucks
 * away at the bottom of the page and while the lead pop-up is open.
 *
 * One file, no dependencies. Add before </body>:
 *   <script src="/orgtraces-newyear.js" defer></script>
 *
 * Optional attributes on the script tag:
 *   data-start="2026-12-20"   first day it shows (visitor's local time)
 *   data-end="2027-01-07"     last day it shows (inclusive)
 *   data-position="right"     where the snowman stands: "right" or "left"
 *   data-preview              ignore the dates and the saved "off" choice
 * Add ?snow=preview to any page address to preview it outside the dates.
 */
(function () {
  "use strict";
  if (window.__otNewYearSnow) return;
  window.__otNewYearSnow = true;

  var script = document.currentScript || document.querySelector("script[src*='orgtraces-newyear']");
  var attr = function (n, d) { var v = script && script.getAttribute("data-" + n); return v == null || v === "" ? d : v; };
  var START = attr("start", "2026-12-20"), END = attr("end", "2027-01-07");
  var RIGHT = attr("position", "right") !== "left";
  var KEY = "ot-newyear-snow-hidden-" + END;
  var preview = !!(script && script.hasAttribute("data-preview")) || /[?&]snow=preview\b/.test(location.search);

  function day(s, endOfDay) {
    var p = String(s).split("-");
    return new Date(+p[0], +p[1] - 1, +p[2], endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0);
  }
  function store(val) {
    try { if (val === undefined) return localStorage.getItem(KEY); if (val) localStorage.setItem(KEY, "1"); else localStorage.removeItem(KEY); } catch (e) { return null; }
  }
  if (!preview) {
    var now = new Date();
    if (now < day(START) || now > day(END, true)) return;
    if (store() === "1") return;
  }
  var reduced = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

  var SCARF = "#cc6c54", SCARF2 = "#ba5442", TWIG = "#353535", CARROT = "#ee8a3e";

  function start() {
    var host = document.createElement("div");
    host.setAttribute("data-orgtraces-newyear", "");
    host.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147482000;";
    var root = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;
    root.innerHTML =
      "<style>" +
      ":host{all:initial}@media print{:host{display:none!important}}" +
      "canvas{position:fixed;inset:0;width:100%;height:100%;pointer-events:none}" +
      "button{font-family:Sora,system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif}" +
      ".off{position:fixed;width:28px;height:28px;border-radius:9px;border:0;padding:0;cursor:pointer;" +
      "background:rgba(14,30,40,.62);color:#fff;font:600 15px/28px Arial,sans-serif;text-align:center;" +
      "opacity:0;transform:translateY(6px) scale(.9);transition:opacity .2s,transform .2s;pointer-events:none}" +
      ".off.show{opacity:1;transform:none;pointer-events:auto}" +
      ".off:focus-visible{outline:2px solid #2FD3B0;outline-offset:2px;opacity:1;pointer-events:auto}" +
      ".tip{position:fixed;padding:4px 8px;border-radius:7px;background:#0E1E28;color:#E6EEF2;font:500 11.5px/1.2 Sora,system-ui,sans-serif;" +
      "white-space:nowrap;opacity:0;transition:opacity .15s;pointer-events:none}" +
      ".tip.show{opacity:1}" +
      ".note{position:fixed;bottom:14px;display:flex;align-items:center;gap:10px;padding:8px 8px 8px 14px;border-radius:12px;" +
      "background:#0E1E28;color:#E6EEF2;font:400 13px/1.2 Sora,system-ui,sans-serif;box-shadow:0 12px 28px -12px rgba(6,14,19,.6);" +
      "opacity:0;transform:translateY(10px);transition:opacity .25s,transform .25s;pointer-events:none}" +
      ".note.show{opacity:1;transform:none;pointer-events:auto}" +
      ".note button{border:0;border-radius:8px;padding:6px 10px;background:rgba(255,255,255,.12);color:#fff;font-size:12.5px;font-weight:600;cursor:pointer}" +
      ".note button:focus-visible{outline:2px solid #2FD3B0}" +
      "@media (prefers-reduced-motion:reduce){.off,.tip,.note{transition:none}}" +
      "</style>" +
      "<canvas aria-hidden='true'></canvas>" +
      "<button class='off' type='button' aria-label='Turn off winter'>&times;</button>" +
      "<div class='tip' aria-hidden='true'>Turn off winter</div>" +
      "<div class='note' role='status'><span>Winter is off</span><button type='button'>Undo</button></div>";
    document.body.appendChild(host);

    var canvas = root.querySelector("canvas"), ctx = canvas.getContext("2d");
    if (!ctx) return;
    var offBtn = root.querySelector(".off"), tip = root.querySelector(".tip"), note = root.querySelector(".note"), undo = note.querySelector("button");
    note.style[RIGHT ? "right" : "left"] = "14px";

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = 0, H = 0, S = 1, COL = 2, N = 0;
    var h, full;                      // bank height per 2px column, and its resting height
    var flakes = [], puffs = [], clumps = [], balls = [];
    var t = 0, last = 0, raf = 0, snowUntil = 20, running = true;
    var px = -999, py = -999, pMoved = -10, lastWipe = null;
    var offK = 0, offTarget = 0, tuckK = 0, tucked = false, nextPuff = 2;
    var grain, patches = [];
    var man = { x: 0, base: 0, look: { x: -1, y: 0 }, lookT: { x: -1, y: 0 }, blinkAt: 3, throwT: -1, queue: 0, squash: 0 };
    var dir = RIGHT ? -1 : 1; // snowballs fly toward the page

    /* ---------- the bank's shape ---------- */
    function smooth(e0, e1, x) { var k = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return k * k * (3 - 2 * k); }
    function shape() {
      var p1 = Math.random() * 6, p2 = Math.random() * 6, p3 = Math.random() * 6;
      man.x = RIGHT ? W * 0.88 : W * 0.12;
      var moundX = RIGHT ? W - 40 * S : 40 * S;
      for (var i = 0; i < N; i++) {
        var x = i * COL;
        var y = (32 + Math.sin(x / 190 + p1) * 4 + Math.sin(x / 71 + p2) * 2.2 + Math.sin(x / 29 + p3) * 0.8) * S;
        // dips to a hollow where the snowman stands
        var dm = Math.abs(x - man.x); if (dm < 60 * S) y = y + (13 * S - y) * (1 - smooth(22 * S, 60 * S, dm));
        // rises to a mound near the end
        var dd = Math.abs(x - moundX); if (dd < 70 * S) y = Math.max(y, y + (40 * S - y) * (1 - smooth(0, 70 * S, dd)));
        // rounded ends
        y *= 0.35 + 0.65 * smooth(0, 26, x) * smooth(0, 26, W - x);
        full[i] = y;
      }
      man.base = H - 13 * S + 7 * S;
      patches = [];
      for (i = 0; i < W / 70; i++) patches.push({ x: Math.random() * W, y: H - Math.random() * 30 * S, r: (14 + Math.random() * 30) * S, a: 0.25 + Math.random() * 0.3 });
    }
    function size() {
      var old = h, oldN = N;
      W = innerWidth; H = innerHeight; S = W < 600 ? 0.72 : 1;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      N = Math.ceil(W / COL) + 2;
      h = new Float32Array(N); full = new Float32Array(N);
      shape();
      for (var i = 0; i < N; i++) h[i] = old && i < oldN ? Math.min(old[i], full[i] + 4) : full[i];
      var want = reduced ? 0 : Math.round(W * H * 6e-5);
      while (flakes.length < want) flakes.push(flake(true));
      flakes.length = want;
      var ox = RIGHT ? W - 54 * S : 26 * S;
      offBtn.style.left = Math.round(ox) + "px";
      offBtn.style.top = Math.round(H - 40 * S - 40) + "px";
      tip.style.top = Math.round(H - 40 * S - 68) + "px";
      tip.style[RIGHT ? "right" : "left"] = "12px";
    }
    function col(x) { return Math.max(0, Math.min(N - 1, Math.round(x / COL))); }
    function lvl(i) { return h[i] * (1 - offK); }
    function top(x) { return H - lvl(col(x)); }

    /* ---------- falling flakes: three depths of plain off-white specks ---------- */
    function speck(size) {
      var k = 3, c = document.createElement("canvas"), s = Math.ceil((size + 3) * k);
      c.width = c.height = s;
      var g = c.getContext("2d"), m = s / 2, r = size * k / 2;
      g.beginPath();
      for (var i = 0; i < 7; i++) { var a = i / 7 * Math.PI * 2, rr = r * (0.78 + Math.random() * 0.3); g[i ? "lineTo" : "moveTo"](m + Math.cos(a) * rr, m + Math.sin(a) * rr); }
      g.closePath();
      g.shadowColor = "rgba(14,30,40,.28)"; g.shadowBlur = 1.5 * k; g.fillStyle = "#f6f8fa"; g.fill();
      c.k = k; return c;
    }
    var SPECKS = [];
    for (var si = 0; si < 12; si++) SPECKS.push(speck(si < 4 ? 2 + si * 0.15 : si < 8 ? 3 + (si - 4) * 0.15 : 4 + (si - 8) * 0.3));
    var LAYERS = [{ img: [0, 4], v: [17, 20], a: 0.4 }, { img: [4, 8], v: [21, 23], a: 0.5 }, { img: [8, 12], v: [34, 40], a: 0.7 }];
    function flake(spread) {
      var L = LAYERS[Math.random() < 0.45 ? 0 : Math.random() < 0.6 ? 1 : 2];
      return { L: L, img: SPECKS[L.img[0] + Math.floor(Math.random() * (L.img[1] - L.img[0]))],
        x: Math.random() * W, y: spread ? Math.random() * H : -6 - Math.random() * 40, v: L.v[0] + Math.random() * (L.v[1] - L.v[0]),
        amp: 5 + Math.random() * 20, w: 0.15 + Math.random() * 0.25, ph: Math.random() * 6.28, x0: 0 };
    }

    /* ---------- carving, clumps and puffs ---------- */
    function carve(cx, cy, vx) {
      var R = 52 * S, c0 = col(cx - R), c1 = col(cx + R), dug = 0;
      var bottom = Math.max(4 * S, Math.min(20 * S, H - cy));
      for (var i = c0; i <= c1; i++) {
        var d = Math.abs(i * COL - cx) / R; if (d >= 1) continue;
        var target = bottom + (full[i] - bottom) * smooth(0.18, 1, d);
        if (h[i] > target) { dug += h[i] - target; h[i] = target; }
      }
      // soft lumps pile up behind the stroke
      if (dug > 0 && vx) {
        var back = cx - Math.sign(vx) * (R + 8 * S);
        for (i = col(back - 10 * S); i <= col(back + 10 * S); i++) h[i] = Math.min(full[i] + 4 * S, h[i] + dug * 0.004 * (1 - Math.abs(i * COL - back) / (10 * S)));
      }
      return dug;
    }
    function clump(x, y, vx, big) {
      if (clumps.length > 60) return;
      clumps.push({ x: x, y: y, vx: vx * 0.25 + (Math.random() - 0.5) * 80, vy: -(140 + Math.random() * 120) * (big ? 1.2 : 1), r: (2 + Math.random() * 2) * S * (big ? 1.2 : 1) });
    }
    function wipe(cx, cy) {
      px = cx; py = cy; pMoved = t;
      if (offK > 0.01 || tucked) { lastWipe = null; return; }
      if (cy < H - 46 * S) { lastWipe = null; return; }
      var vx = 0, speed = 0;
      if (lastWipe) {
        var dx = cx - lastWipe.x, dy = cy - lastWipe.y, n = Math.max(1, Math.min(30, Math.ceil(Math.hypot(dx, dy) / 4)));
        speed = Math.hypot(dx, dy); vx = dx * 30;
        var dug = 0;
        for (var i = 1; i <= n; i++) dug += carve(lastWipe.x + dx * i / n, lastWipe.y + dy * i / n, dx);
        if (!reduced && dug > 1) { var k = Math.min(4, Math.floor(speed / 10) + (Math.random() < 0.4 ? 1 : 0)); for (i = 0; i < k; i++) clump(cx + (Math.random() - 0.5) * 30 * S, top(cx) - 2, vx, speed > 30); }
      } else carve(cx, cy, 0);
      lastWipe = { x: cx, y: cy };
      if (reduced) draw(0);
    }

    /* ---------- the snowman ---------- */
    function throwBall() { if (man.throwT < 0) man.throwT = 0; else man.queue = Math.min(6, man.queue + 1); }
    function release() {
      var hx = man.x + dir * 30 * S, hy = man.base - 58 * S;
      var dist = 245 * S, T = 0.35, g = 1300, tx = hx + dir * dist, ty = top(tx) - 2;
      balls.push({ x: hx, y: hy, vx: dir * dist / T, vy: (ty - hy - 0.5 * g * T * T) / T, g: g, r: 5 * S, trail: [] });
    }
    function impact(b) {
      var R = 24 * S, c0 = col(b.x - R), c1 = col(b.x + R);
      for (var i = c0; i <= c1; i++) { var d = Math.abs(i * COL - b.x) / R; if (d < 1) h[i] = Math.min(h[i], Math.max(3 * S, h[i] * (0.25 + 0.75 * d * d))); }
      for (i = 0; i < 20; i++) puffs.push({ x: b.x + (Math.random() - 0.5) * 10, y: b.y, vx: (Math.random() - 0.5) * 220 + b.vx * 0.15, vy: -(60 + Math.random() * 160), r: (0.8 + Math.random() * 1.8) * S, a: 1, g: 520, life: 0.9 });
    }
    function drawMan(dt) {
      var x = man.x, b = man.base, s = S, sq = 0, lean = 0, ball = null;
      if (offK > 0) sq = offK;
      if (man.throwT >= 0) {
        man.throwT += dt; var tt = man.throwT;
        if (tt < 0.15) sq = Math.max(sq, Math.sin(tt / 0.15 * Math.PI) * 0.12);
        else if (tt < 0.35) { var k = (tt - 0.15) / 0.2; lean = -dir * 0.12 * k; ball = { k: k }; }
        else if (!man.released) { man.released = true; release(); }
        if (tt > 0.35 && tt < 0.55) lean = -dir * 0.12 * (1 - (tt - 0.35) / 0.2);
        if (tt >= (man.queue ? 0.4 : 0.55)) { man.released = false; man.throwT = man.queue ? 0 : -1; if (man.queue) man.queue--; }
      }
      // eyes and nose turn toward the cursor
      var f = 1 - Math.exp(-dt / 0.08);
      man.look.x += (man.lookT.x - man.look.x) * f; man.look.y += (man.lookT.y - man.look.y) * f;
      var lx = man.look.x, ly = man.look.y;
      if (t > man.blinkAt + 0.2) man.blinkAt = t + 2.5 + Math.random() * 4;
      var blink = t > man.blinkAt ? 0.15 : 1;

      ctx.save();
      ctx.translate(x, b);
      ctx.rotate(lean);
      ctx.scale(1 + sq * 0.25, 1 - sq * 0.9);
      var bodyR = 18 * s, headR = 12.5 * s, bodyY = -bodyR, headY = -bodyR * 2 - headR + 4 * s;
      ctx.shadowColor = "rgba(14,30,40,.18)"; ctx.shadowBlur = 6;
      var gb = ctx.createRadialGradient(-6 * s, bodyY - 8 * s, 2, 0, bodyY, bodyR * 1.1);
      gb.addColorStop(0, "#ffffff"); gb.addColorStop(1, "#dde4ea");
      ctx.fillStyle = gb; ctx.beginPath(); ctx.arc(0, bodyY, bodyR, 0, 7); ctx.fill();
      var gh = ctx.createRadialGradient(-4 * s, headY - 5 * s, 1, 0, headY, headR * 1.1);
      gh.addColorStop(0, "#ffffff"); gh.addColorStop(1, "#dde4ea");
      ctx.fillStyle = gh; ctx.beginPath(); ctx.arc(0, headY, headR, 0, 7); ctx.fill();
      ctx.shadowBlur = 0;
      // forked twig arms
      ctx.strokeStyle = TWIG; ctx.lineWidth = 2 * s; ctx.lineCap = "round";
      var throwArm = ball ? -18 * s * ball.k : 0;
      [[-1, 0], [1, 0]].forEach(function (a) {
        var sx = a[0] * 14 * s, sy = bodyY - 9 * s, isThrow = a[0] === dir;
        var ex = a[0] * 34 * s, ey = bodyY - 20 * s + (isThrow ? throwArm : 0);
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey);
        var mx = sx + (ex - sx) * 0.7, my = sy + (ey - sy) * 0.7;
        ctx.moveTo(mx, my); ctx.lineTo(mx + a[0] * 4 * s, my - 6 * s);
        ctx.moveTo(ex, ey); ctx.lineTo(ex + a[0] * 4 * s, ey + 2 * s);
        ctx.stroke();
        if (isThrow && ball) { ctx.fillStyle = "#f6f8fa"; ctx.shadowColor = "rgba(14,30,40,.25)"; ctx.shadowBlur = 3; ctx.beginPath(); ctx.arc(ex, ey - 5 * s, 5 * s, 0, 7); ctx.fill(); ctx.shadowBlur = 0; }
      });
      // scarf
      var ny = headY + headR - 2 * s;
      ctx.fillStyle = SCARF;
      ctx.beginPath(); ctx.moveTo(-12 * s, ny - 2 * s); ctx.quadraticCurveTo(0, ny + 2.5 * s, 12 * s, ny - 2 * s); ctx.lineTo(12 * s, ny + 3 * s);
      ctx.quadraticCurveTo(0, ny + 7.5 * s, -12 * s, ny + 3 * s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = SCARF2;
      ctx.beginPath(); ctx.moveTo(4 * s, ny + 3 * s); ctx.lineTo(9 * s, ny + 4 * s); ctx.lineTo(10 * s, ny + 15 * s); ctx.lineTo(5 * s, ny + 15 * s); ctx.closePath(); ctx.fill();
      // eyes
      ctx.fillStyle = "#1b252c";
      var ex0 = lx * 2.6 * s, ey0 = ly * 1.6 * s;
      for (var e = -1; e <= 1; e += 2) { ctx.save(); ctx.translate(e * 4.4 * s + ex0, headY - 2.5 * s + ey0); ctx.scale(1, blink); ctx.beginPath(); ctx.arc(0, 0, 1.5 * s, 0, 7); ctx.fill(); ctx.restore(); }
      // carrot: slides with the gaze and lengthens to the side
      var nx = lx * 2.2 * s, nyy = headY + 1.2 * s + ly * 1.2 * s, len = (5 + Math.abs(lx) * 5) * s, side = lx < 0 ? -1 : 1;
      ctx.fillStyle = CARROT;
      ctx.beginPath(); ctx.moveTo(nx, nyy - 1.6 * s); ctx.lineTo(nx + side * len, nyy + 0.4 * s + ly * 1.5 * s); ctx.lineTo(nx, nyy + 1.6 * s); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    /* ---------- drawing ---------- */
    function drawBank(off) {
      ctx.save();
      ctx.translate(0, off);
      ctx.beginPath(); ctx.moveTo(0, H + 4);
      for (var i = 0; i < N; i++) ctx.lineTo(i * COL, H - lvl(i));
      ctx.lineTo(W, H + 4); ctx.closePath();
      var g = ctx.createLinearGradient(0, H - 44 * S, 0, H);
      g.addColorStop(0, "#f3f6f8"); g.addColorStop(1, "#e3e9ee");
      ctx.save(); ctx.shadowColor = "rgba(14,30,40,.2)"; ctx.shadowBlur = 8; ctx.shadowOffsetY = -1; ctx.fillStyle = g; ctx.fill(); ctx.restore();
      ctx.save(); ctx.clip();
      patches.forEach(function (p) {
        var pg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        pg.addColorStop(0, "rgba(196,210,221," + p.a + ")"); pg.addColorStop(1, "rgba(196,210,221,0)");
        ctx.fillStyle = pg; ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      });
      if (grain) { ctx.globalAlpha = 0.6; ctx.fillStyle = grain; ctx.fillRect(0, H - 50 * S, W, 50 * S + 4); ctx.globalAlpha = 1; }
      ctx.restore();
      ctx.restore();
    }
    grain = (function () {
      var c = document.createElement("canvas"); c.width = c.height = 48;
      var g = c.getContext("2d");
      for (var i = 0; i < 160; i++) { g.fillStyle = Math.random() < 0.55 ? "rgba(170,188,200,.22)" : "rgba(255,255,255,.7)"; g.fillRect(Math.random() * 48, Math.random() * 48, 1, 1); }
      return ctx.createPattern(c, "repeat");
    })();

    function draw(dt) {
      ctx.clearRect(0, 0, W, H);
      var wind = Math.sin(t * 0.21) * 10;
      // flakes: fade in at the top, fade out just above the bank, stop after 20 s
      var fadeBottom = H - 44 * S - 60;
      for (var i = flakes.length - 1; i >= 0; i--) {
        var f = flakes[i];
        f.y += f.v * dt; f.ph += f.w * dt;
        var x = f.x + Math.sin(f.ph) * f.amp;
        if (f.y > fadeBottom + 60) { if (t < snowUntil && !tucked) { var nf = flake(false); flakes[i] = nf; } else flakes.splice(i, 1); continue; }
        var a = f.L.a * (1 - offK) * Math.min(1, (f.y + 6) / 50) * Math.min(1, Math.max(0, (fadeBottom + 60 - f.y) / 60));
        if (a <= 0.01) continue;
        ctx.globalAlpha = a;
        var s = f.img.width / f.img.k;
        ctx.drawImage(f.img, x - s / 2, f.y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
      // snow fills back in: half back in about 8 s, nearly full by 25 to 30 s
      if (dt) { var k = 1 - Math.exp(-dt / 11); for (i = 0; i < N; i++) h[i] += (full[i] - h[i]) * k; }
      var off = tuckK * (60 * S + 20);
      ctx.save(); ctx.translate(0, off);
      drawMan(dt);
      ctx.restore();
      drawBank(off);
      ctx.save(); ctx.translate(0, off);
      // idle puffs off the crest, in gusts
      if (dt && t > nextPuff && offK < 0.01 && !tucked) {
        nextPuff = t + 2 + Math.random() * 2;
        var cx = Math.random() * W, n = 4 + Math.floor(Math.random() * 4);
        for (i = 0; i < n; i++) puffs.push({ x: cx + i * 3, y: top(cx) - 1, vx: (25 + Math.random() * 35) * (Math.random() < 0.5 ? -1 : 1), vy: -(8 + Math.random() * 22), r: (0.5 + Math.random() * 1) * S, a: 0.9, g: 25, life: 1.2 });
      }
      ctx.fillStyle = "#f6f8fa"; ctx.shadowColor = "rgba(14,30,40,.3)"; ctx.shadowBlur = 1.5;
      for (i = puffs.length - 1; i >= 0; i--) {
        var p = puffs[i]; p.life -= dt; p.vy += p.g * dt; p.x += (p.vx + wind) * dt; p.y += p.vy * dt;
        if (p.life <= 0 || p.y > top(p.x) + 2 && p.vy > 0) { puffs.splice(i, 1); continue; }
        ctx.globalAlpha = Math.min(1, p.life * 1.5) * p.a; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
      }
      // clumps hop up and land again
      for (i = clumps.length - 1; i >= 0; i--) {
        var c = clumps[i]; c.vy += 1400 * dt; c.x += c.vx * dt; c.y += c.vy * dt;
        if (c.vy > 0 && c.y >= top(c.x)) { var ci = col(c.x); h[ci] = Math.min(full[ci] + 3 * S, h[ci] + c.r * 0.6); clumps.splice(i, 1); continue; }
        ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 7); ctx.fill();
      }
      // snowballs with a dotted trail
      for (i = balls.length - 1; i >= 0; i--) {
        var b = balls[i];
        if (!b.done) {
          b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.trail.push({ x: b.x, y: b.y, t: t });
          if (b.vy > 0 && b.y >= top(b.x) - 2) { b.done = t; impact(b); }
        }
        var alive = false;
        for (var j = 0; j < b.trail.length; j += 3) {
          var q = b.trail[j], age = (t - q.t) / 0.5; if (age >= 1) continue; alive = true;
          ctx.globalAlpha = (1 - age) * 0.7; ctx.beginPath(); ctx.arc(q.x, q.y, 1.4 * S, 0, 7); ctx.fill();
        }
        if (!b.done) { alive = true; ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill(); }
        if (!alive) balls.splice(i, 1);
      }
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      ctx.restore();
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now; t += dt;
      offK += (offTarget - offK) * Math.min(1, dt / 0.12);
      if (Math.abs(offTarget - offK) < 0.002) offK = offTarget;
      tuckK += ((tucked ? 1 : 0) - tuckK) * Math.min(1, dt * 7);
      draw(dt);
      if (offTarget === 1 && offK === 1) { cancelAnimationFrame(raf); raf = 0; ctx.clearRect(0, 0, W, H); }
    }
    function wake() { if (!raf && running && !document.hidden && !reduced) { last = 0; raf = requestAnimationFrame(frame); } }

    /* ---------- pointer, page and dialogs ---------- */
    function onMove(e) {
      if (offTarget === 1) return;
      var ex = man.x, ey = man.base - 48 * S;
      var dx = e.clientX - ex, dy = e.clientY - ey, d = Math.hypot(dx, dy) || 1;
      man.lookT.x = dx / d * Math.min(1, d / 120); man.lookT.y = dy / d * Math.min(1, d / 120);
      if (dialogOpen() || tucked) return;
      var list = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
      if (list && list.length) for (var i = 0; i < list.length; i++) wipe(list[i].clientX, list[i].clientY);
      else wipe(e.clientX, e.clientY);
      // the off switch shows when the cursor is near it
      var r = offBtn.getBoundingClientRect(), near = Math.hypot(e.clientX - (r.left + 14), e.clientY - (r.top + 14)) < 130;
      offBtn.classList.toggle("show", near && !tucked);
      if (reduced) draw(0);
    }
    function onDown(e) {
      onMove(e);
      if (offTarget === 1 || dialogOpen() || tucked) return;
      // clicks still reach the page; on the snowman they also make him throw a snowball
      var sx = man.x, top0 = man.base - 70 * S;
      if (Math.abs(e.clientX - sx) < 36 * S && e.clientY > top0 && e.clientY < H) { if (reduced) return; throwBall(); }
    }
    function dialogOpen() {
      var lp = document.getElementById("orgtraces-lead-popup");
      if (lp && lp.shadowRoot && lp.shadowRoot.querySelector(".backdrop.open")) return true;
      return !!document.querySelector("dialog[open]");
    }
    function atEnd() {
      var doc = document.documentElement, bottom = (window.scrollY || doc.scrollTop) + innerHeight;
      return doc.scrollHeight - bottom < 160 && doc.scrollHeight > innerHeight + 40;
    }
    function check() {
      var want = atEnd() || dialogOpen();
      if (want !== tucked) { tucked = want; if (tucked) offBtn.classList.remove("show"); if (reduced) { tuckK = tucked ? 1 : 0; draw(0); } }
    }
    offBtn.addEventListener("mouseenter", function () { tip.classList.add("show"); });
    offBtn.addEventListener("mouseleave", function () { tip.classList.remove("show"); });
    offBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      offTarget = 1; store(true); offBtn.classList.remove("show"); tip.classList.remove("show");
      for (var i = 0; i < 16; i++) puffs.push({ x: man.x + (Math.random() - 0.5) * 30 * S, y: man.base - 10 * S, vx: (Math.random() - 0.5) * 140, vy: -(40 + Math.random() * 90), r: (0.8 + Math.random() * 1.5) * S, a: 1, g: 300, life: 0.7 });
      note.classList.add("show");
      clearTimeout(note._t); note._t = setTimeout(function () { note.classList.remove("show"); }, 6000);
      if (reduced) { offK = 1; ctx.clearRect(0, 0, W, H); } else wake();
    });
    undo.addEventListener("click", function () {
      store(false); offTarget = 0; note.classList.remove("show"); snowUntil = t + 20;
      size();
      if (reduced) { offK = 0; draw(0); } else wake();
    });
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("pointerdown", onDown, { passive: true });
    addEventListener("scroll", check, { passive: true });
    var rt; addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { size(); if (reduced) draw(0); }, 150); });
    setInterval(function () { if (!document.hidden) check(); }, 600);
    document.addEventListener("visibilitychange", function () { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (offTarget === 0) wake(); });

    size(); check();
    if (reduced) draw(0); else wake();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
