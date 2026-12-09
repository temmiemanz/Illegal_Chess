window.ICPfx = (function () {
  "use strict";
  let libP = null, ready = null, app = null, world = null, cv = null, tex = {};
  let tws = [], parts = [], busy = 0, skip = false, live = null;
  let ac = null, master = null, rev = null, nz = null;
  let tsOn = false, tsTimer = 0, tsFlip = 0, clockEl = null;
  let filt = {};

  function enabled() { try { return localStorage.getItem("ic_fxoff") !== "1"; } catch (e) { return true; } }
  function setEnabled(v) { try { localStorage.setItem("ic_fxoff", v ? "0" : "1"); } catch (e) {} }
  function muted() { try { return localStorage.getItem("ic_mute") === "1"; } catch (e) { return false; } }
  const rnd = (a, b) => a + Math.random() * (b - a);
  const wait = s => new Promise(r => { const t = setTimeout(r, s * 1000); if (live) live.push(t); });
  const dom = (c, h) => { const d = document.createElement("div"); d.className = c; d.innerHTML = h || ""; document.body.appendChild(d); return d; };

  function loadLibs() {
    if (window.PIXI && window.PIXI.filters) return Promise.resolve(true);
    if (libP) return libP;
    libP = new Promise(res => {
      const a = document.createElement("script");
      a.src = "js/lib/pixi.min.js?v=16";
      a.onload = () => {
        const b = document.createElement("script");
        b.src = "js/lib/pixi-filters.min.js?v=16";
        b.onload = () => res(true);
        b.onerror = () => res(false);
        document.head.appendChild(b);
      };
      a.onerror = () => res(false);
      document.head.appendChild(a);
    });
    return libP;
  }
  function mkTex(size, stops) {
    const c = document.createElement("canvas"); c.width = c.height = size;
    const x = c.getContext("2d"), g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    stops.forEach(s => g.addColorStop(s[0], s[1]));
    x.fillStyle = g; x.fillRect(0, 0, size, size);
    return PIXI.Texture.from(c);
  }
  function init() {
    if (ready) return ready;
    ready = loadLibs().then(ok => {
      if (!ok) return false;
      app = new PIXI.Application();
      return app.init({ resizeTo: window, backgroundAlpha: 0, antialias: true, resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true }).then(() => {
        cv = app.canvas; cv.id = "pfx"; document.body.appendChild(cv);
        world = new PIXI.Container(); app.stage.addChild(world);
        tex.glow = mkTex(128, [[0, "rgba(255,255,255,1)"], [0.25, "rgba(255,255,255,.55)"], [0.6, "rgba(255,255,255,.12)"], [1, "rgba(255,255,255,0)"]]);
        tex.ring = mkTex(256, [[0.7, "rgba(255,255,255,0)"], [0.86, "rgba(255,255,255,.95)"], [1, "rgba(255,255,255,0)"]]);
        tex.dot = mkTex(32, [[0, "rgba(255,255,255,1)"], [0.7, "rgba(255,255,255,.9)"], [1, "rgba(255,255,255,0)"]]);
        app.ticker.add(tick);
        app.ticker.stop();
        return true;
      }).catch(() => false);
    }).catch(() => false);
    return ready;
  }

  function begin() { busy++; cv.classList.add("on"); app.ticker.start(); }
  function end() {
    busy = Math.max(0, busy - 1);
    if (busy) return;
    setTimeout(() => {
      if (busy) return;
      world.removeChildren().forEach(c => { try { c.destroy({ children: true }); } catch (e) {} });
      world.filters = null; filt = {};
      tws = []; parts = [];
      cv.classList.remove("on"); app.ticker.stop();
    }, 60);
  }

  const EASE = { lin: n => n, out: n => 1 - Math.pow(1 - n, 3), in: n => n * n * n, io: n => n < 0.5 ? 4 * n * n * n : 1 - Math.pow(-2 * n + 2, 3) / 2 };
  function tw(dur, fn, o) {
    o = o || {};
    return new Promise(res => { tws.push({ t: 0, dur: Math.max(0.001, dur), delay: o.delay || 0, fn, e: EASE[o.e || "out"], res }); });
  }
  function tick(tk) {
    const dt = Math.min(0.05, tk.deltaMS / 1000);
    if (filt.shock) filt.shock.time += dt;
    if (filt.shock2) filt.shock2.time += dt;
    for (let i = tws.length - 1; i >= 0; i--) {
      const w = tws[i];
      w.t += dt;
      if (w.t < w.delay) continue;
      const n = Math.min(1, (w.t - w.delay) / w.dur);
      try { w.fn(w.e(n), n); } catch (e) { tws.splice(i, 1); w.res(); continue; }
      if (n >= 1) { tws.splice(i, 1); w.res(); }
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.age += dt;
      const n = p.age / p.life;
      if (n >= 1 || p.s.destroyed) { if (!p.s.destroyed) p.s.destroy(); parts.splice(i, 1); continue; }
      p.vy += p.grav * dt; p.s.x += p.vx * dt; p.s.y += p.vy * dt;
      p.s.alpha = (p.fade === 0 ? 1 : 1 - n * n);
      p.s.scale.set(p.size * (1 - n * p.shrink));
    }
  }
  function spark(x, y, vx, vy, life, size, color, grav, o) {
    o = o || {};
    const s = new PIXI.Sprite(o.tex || tex.glow);
    s.anchor.set(0.5); s.x = x; s.y = y; s.tint = color; s.blendMode = "add";
    s.scale.set(size);
    (o.layer || world).addChild(s);
    parts.push({ s, vx, vy, life, age: 0, size, grav: grav || 0, shrink: o.shrink === undefined ? 0.6 : o.shrink, fade: o.fade });
  }
  function burst(x, y, n, color, spd, life, size, grav) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = spd * (0.35 + Math.random() * 0.65);
      spark(x, y, Math.cos(a) * v, Math.sin(a) * v, life * (0.6 + Math.random() * 0.6), size * (0.5 + Math.random() * 0.8), color, grav || 0);
    }
  }
  function glow(x, y, color, size, alpha) {
    const s = new PIXI.Sprite(tex.glow);
    s.anchor.set(0.5); s.x = x; s.y = y; s.tint = color; s.blendMode = "add"; s.scale.set(size); s.alpha = alpha === undefined ? 1 : alpha;
    world.addChild(s);
    return s;
  }
  function ring(x, y, color, r0, r1, dur, alpha, delay) {
    const s = new PIXI.Sprite(tex.ring);
    s.anchor.set(0.5); s.x = x; s.y = y; s.tint = color; s.blendMode = "add"; s.alpha = 0;
    world.addChild(s);
    return tw(dur, (e, n) => {
      const r = r0 + (r1 - r0) * e;
      s.scale.set(r / 128); s.alpha = (alpha || 1) * (1 - n) * Math.min(1, n * 12);
    }, { delay: delay || 0, e: "out" }).then(() => { if (!s.destroyed) s.destroy(); });
  }
  function veil(color, a, dur, hold) {
    const g = new PIXI.Graphics();
    g.rect(0, 0, window.innerWidth, window.innerHeight).fill(color);
    g.alpha = 0; world.addChildAt(g, 0);
    tw(dur, e => { g.alpha = a * e; });
    return () => tw(0.4, e => { g.alpha = a * (1 - e); }).then(() => { if (!g.destroyed) g.destroy(); });
  }
  function flash(color, a, dur) {
    const g = new PIXI.Graphics();
    g.rect(0, 0, window.innerWidth, window.innerHeight).fill(color);
    g.alpha = a; world.addChild(g);
    return tw(dur, (e, n) => { g.alpha = a * (1 - n); }, { e: "lin" }).then(() => { if (!g.destroyed) g.destroy(); });
  }
  function streak(x1, y1, x2, y2, color, w, dur, o) {
    o = o || {};
    const g = new PIXI.Graphics();
    world.addChild(g);
    g.blendMode = "add";
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len;
    return tw(dur, (e, n) => {
      g.clear();
      const head = Math.min(1, e * (o.grow === undefined ? 1 : o.grow)), tail = Math.max(0, (n - 0.35) / 0.65) * (o.trail === undefined ? 1 : o.trail);
      const ax = x1 + dx * tail, ay = y1 + dy * tail, bx = x1 + dx * head, by = y1 + dy * head;
      const ww = w * (1 - n * 0.7);
      g.poly([ax, ay, (ax + bx) / 2 + nx * ww, (ay + by) / 2 + ny * ww, bx, by, (ax + bx) / 2 - nx * ww, (ay + by) / 2 - ny * ww]).fill({ color, alpha: 0.9 * (1 - n * 0.5) });
    }, { e: "lin" }).then(() => { if (!g.destroyed) g.destroy(); });
  }
  function shake(amp, dur) {
    const els = [document.getElementById("screenPlay")].filter(Boolean);
    const kf = [], n = Math.max(6, Math.round(dur * 30));
    for (let i = 0; i < n; i++) { const k = 1 - i / n; kf.push({ transform: "translate(" + (rnd(-1, 1) * amp * k).toFixed(1) + "px," + (rnd(-1, 1) * amp * k).toFixed(1) + "px)" }); }
    kf.push({ transform: "translate(0,0)" });
    els.forEach(e => { try { e.animate(kf, { duration: dur * 1000, easing: "linear" }); } catch (er) {} });
  }
  function title(text, sub, cls) {
    const d = dom("pfx-title " + (cls || ""), "<b>" + text + "</b>" + (sub ? "<span>" + sub + "</span>" : ""));
    setTimeout(() => d.classList.add("out"), 1500);
    setTimeout(() => d.remove(), 2000);
    return d;
  }
  function addFilter(key, f) { filt[key] = f; world.filters = Object.keys(filt).filter(k => k !== "shock" || true).map(k => filt[k]); }
  function mkShock(x, y, amp, wl, speed) {
    try { return new PIXI.filters.ShockwaveFilter({ center: { x, y }, speed: speed || 700, amplitude: amp, wavelength: wl || 160, brightness: 1.1, radius: Math.max(window.innerWidth, window.innerHeight) }); } catch (e) { return null; }
  }

  function A() {
    if (muted()) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (ac) { if (ac.state === "suspended") ac.resume(); return ac; }
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0.8;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.2;
    master.connect(comp); comp.connect(ac.destination);
    const len = Math.floor(ac.sampleRate * 2), buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    rev = ac.createConvolver(); rev.buffer = buf;
    const rg = ac.createGain(); rg.gain.value = 0.3; rev.connect(rg); rg.connect(master);
    const nl = ac.sampleRate * 2; nz = ac.createBuffer(1, nl, ac.sampleRate);
    const nd = nz.getChannelData(0); for (let i = 0; i < nl; i++) nd[i] = Math.random() * 2 - 1;
    return ac;
  }
  function out(n, wet) { n.connect(master); if (wet) { const s = ac.createGain(); s.gain.value = wet; n.connect(s); s.connect(rev); } }
  function osc(type, f0, f1, at, dur, vol, wet, atk) {
    if (!A()) return;
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + (atk || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); out(g, wet); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(ftype, f0, f1, q, at, dur, vol, wet, atk) {
    if (!A()) return;
    const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = nz; s.loop = true; f.type = ftype; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + (atk || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); out(g, wet); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  function tickSnd(v, hi) {
    osc("sine", hi ? 2100 : 1500, hi ? 1700 : 1100, 0, 0.05, v, 0.1, 0.002);
    noise("highpass", 5000, 5000, 1, 0, 0.02, v * 0.8, 0, 0.001);
  }
  const SND = {
    tsStart() {
      noise("bandpass", 200, 5200, 1.5, 0, 0.55, 0.5, 0.2, 0.5);
      osc("sawtooth", 90, 360, 0, 0.55, 0.12, 0.2, 0.5);
      osc("sine", 62, 28, 0.55, 1.6, 1, 0.2, 0.01);
      noise("lowpass", 300, 60, 0.7, 0.55, 1, 0.7, 0.2, 0.01);
      [110, 165, 277, 415, 554].forEach((f, i) => osc("sine", f, f * 0.995, 0.55, 2.4 - i * 0.2, 0.22 / (i + 1), 0.5, 0.005));
      osc("square", 880, 440, 0.55, 0.12, 0.08, 0.2, 0.002);
    },
    tsClock() { for (let i = 0; i < 8; i++) { const t = 1.0 + i * 0.22; osc("sine", i % 2 ? 2100 : 1500, i % 2 ? 1700 : 1100, t, 0.05, 0.28, 0.12, 0.002); noise("highpass", 5000, 5000, 1, t, 0.02, 0.22, 0, 0.001); } },
    tsEnd() {
      noise("bandpass", 4200, 180, 1.5, 0, 0.5, 0.4, 0.3, 0.02);
      osc("sine", 330, 90, 0, 0.5, 0.3, 0.3, 0.01);
      [523, 784, 1047].forEach((f, i) => osc("sine", f, f, 0.18 + i * 0.07, 0.9, 0.12, 0.6, 0.01));
    },
    purpleCharge() {
      noise("bandpass", 120, 1800, 2.2, 0, 1.15, 0.38, 0.4, 0.9);
      osc("sawtooth", 70, 420, 0, 1.15, 0.12, 0.3, 1);
      osc("sine", 440, 880, 0, 1.1, 0.22, 0.4, 0.9);
      osc("sine", 466, 940, 0, 1.1, 0.2, 0.4, 0.9);
      osc("sine", 55, 55, 0, 1.2, 0.35, 0.1, 1);
    },
    purpleFire() {
      noise("lowpass", 2200, 90, 0.6, 0, 1.4, 1, 0.5, 0.01);
      osc("sine", 80, 24, 0, 1.4, 1, 0.3, 0.01);
      noise("highpass", 3500, 7000, 0.8, 0.02, 1.2, 0.5, 0.4, 0.05);
      osc("sawtooth", 220, 55, 0, 0.9, 0.25, 0.5, 0.01);
      osc("sine", 880, 440, 0.05, 1.5, 0.12, 0.7, 0.02);
    },
    bankai() {
      noise("bandpass", 2500, 9000, 3, 0, 0.3, 0.55, 0.4, 0.01);
      osc("sine", 70, 26, 0.12, 1.2, 0.95, 0.3, 0.01);
      noise("lowpass", 900, 80, 0.7, 0.12, 0.9, 0.7, 0.3, 0.01);
      [196, 294, 392].forEach(f => osc("sawtooth", f, f * 1.01, 0.1, 1.4, 0.06, 0.8, 0.2));
      for (let i = 0; i < 3; i++) noise("bandpass", 3000 + i * 1500, 9000, 4, 0.2 + i * 0.12, 0.18, 0.35, 0.3, 0.005);
    },
    hit(v) { osc("sine", 130, 40, 0, 0.22, 0.7 * v, 0.1, 0.004); noise("lowpass", 1800, 200, 0.7, 0, 0.18, 0.5 * v, 0.1, 0.002); },
    boom(v) { osc("sine", 90, 28, 0, 0.7, 0.9 * v, 0.3, 0.005); noise("lowpass", 2600, 120, 0.6, 0, 0.6, 0.8 * v, 0.4, 0.003); },
    swish() { noise("bandpass", 1500, 6000, 2, 0, 0.18, 0.35, 0.15, 0.03); },
    pierce() { SND.swish(); osc("square", 1200, 300, 0.1, 0.1, 0.12, 0.1, 0.002); SND.hit(0.6); },
    evil() { osc("sawtooth", 233, 110, 0, 0.7, 0.16, 0.5, 0.01); osc("sawtooth", 247, 117, 0, 0.7, 0.14, 0.5, 0.01); noise("lowpass", 700, 80, 0.8, 0, 0.5, 0.4, 0.3, 0.01); },
    horn() { [220, 277, 330, 440].forEach(f => { osc("sawtooth", f, f, 0, 0.6, 0.07, 0.6, 0.08); }); osc("sine", 110, 110, 0, 0.6, 0.25, 0.3, 0.05); },
    clang() { [523, 1047, 1568, 2093].forEach((f, i) => osc("sine", f, f, 0, 0.7 - i * 0.1, 0.16 / (i + 1), 0.4, 0.002)); noise("highpass", 4000, 4000, 1, 0, 0.06, 0.3, 0.1, 0.001); },
    ping() { osc("sine", 1568, 1568, 0, 0.35, 0.18, 0.5, 0.002); osc("sine", 2093, 2093, 0.14, 0.35, 0.14, 0.5, 0.002); },
    stomp() { for (let i = 0; i < 3; i++) { osc("sine", 110, 36, i * 0.09, 0.2, 0.7, 0.1, 0.004); noise("lowpass", 900, 100, 0.8, i * 0.09, 0.15, 0.4, 0.1, 0.002); } },
    whoosh() { noise("bandpass", 4000, 300, 1.5, 0, 0.45, 0.4, 0.3, 0.05); },
    drop() { SND.whoosh(); osc("sine", 90, 30, 0.35, 0.5, 0.9, 0.3, 0.005); noise("lowpass", 1500, 100, 0.7, 0.35, 0.4, 0.6, 0.3, 0.005); },
    grow() { osc("sine", 180, 520, 0, 0.35, 0.2, 0.4, 0.05); osc("sine", 240, 700, 0.08, 0.3, 0.14, 0.4, 0.05); noise("bandpass", 800, 2000, 3, 0, 0.3, 0.12, 0.2, 0.05); },
    chains() { for (let i = 0; i < 7; i++) { noise("bandpass", 3500 + Math.random() * 3000, 3500, 6, i * 0.045, 0.05, 0.3, 0.2, 0.002); osc("sine", 2400 + Math.random() * 800, 1800, i * 0.045, 0.06, 0.1, 0.2, 0.002); } osc("sine", 1320, 1320, 0.3, 0.6, 0.12, 0.7, 0.005); },
    drain() { osc("sine", 60, 60, 0, 0.14, 0.7, 0.1, 0.005); osc("sine", 60, 60, 0.22, 0.14, 0.55, 0.1, 0.005); noise("bandpass", 300, 2500, 2, 0.35, 0.5, 0.25, 0.4, 0.2); },
    march() { for (let i = 0; i < 4; i++) { osc("sine", 140, 60, i * 0.1, 0.12, 0.4, 0.1, 0.004); osc("triangle", 330 + i * 60, 330 + i * 60, i * 0.1, 0.1, 0.1, 0.2, 0.004); } },
    cannon() { SND.boom(1); noise("highpass", 3000, 3000, 1, 0, 0.12, 0.5, 0.2, 0.002); }
  };

  const GR = [0x7ec8ff, 0x4da7e5, 0xb35cff, 0xff8a3d];
  function center(r) { return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }

  async function stage() {
    if (!enabled()) return false;
    const ok = await init();
    return ok;
  }
  function stopAll() { if (live) { live.forEach(clearTimeout); } skip = true; }

  async function cutsceneTimeStop(m, white, ctx) {
    if (!(await stage())) return;
    const k = center(ctx.rect(m.from)), W = window.innerWidth, H = window.innerHeight, R = Math.max(W, H);
    begin();
    SND.tsStart();
    for (let i = 0; i < 4; i++) ring(k.x, k.y, 0xdfe8df, R * 0.7, 20, 0.55, 0.9, i * 0.1);
    const lift = veil(0x000000, 0.35, 0.5);
    glow(k.x, k.y, 0xffffff, 0.5, 0.0).alpha = 0;
    await wait(0.55);
    document.documentElement.classList.add("pfx-inv");
    setTimeout(() => document.documentElement.classList.remove("pfx-inv"), 160);
    flash(0xffffff, 0.95, 0.4);
    shake(16, 0.55);
    const sh = mkShock(k.x, k.y, 36, 220, 900); if (sh) addFilter("shock", sh);
    const dial = new PIXI.Container(); dial.x = k.x; dial.y = k.y; world.addChild(dial);
    const dg = new PIXI.Graphics();
    dg.circle(0, 0, 120).stroke({ width: 5, color: 0xffffff, alpha: 0.95 });
    dg.circle(0, 0, 104).stroke({ width: 2, color: 0xffffff, alpha: 0.6 });
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, c = Math.cos(a), s = Math.sin(a); dg.moveTo(c * 92, s * 92).lineTo(c * (i % 3 ? 102 : 84), s * (i % 3 ? 102 : 84)).stroke({ width: i % 3 ? 3 : 6, color: 0xffffff }); }
    dial.addChild(dg);
    const hand = new PIXI.Graphics(); hand.moveTo(0, 0).lineTo(0, -92).stroke({ width: 7, color: 0xffffff }); dial.addChild(hand);
    const hand2 = new PIXI.Graphics(); hand2.moveTo(0, 0).lineTo(0, -62).stroke({ width: 9, color: 0xdfe8df }); dial.addChild(hand2);
    const maxS = (R * 1.1) / 120;
    tw(1.3, (e, n) => { dial.scale.set(0.3 + (maxS - 0.3) * e); dial.alpha = 1 - n * n; hand.rotation = n * Math.PI * 10; hand2.rotation = n * Math.PI * 1.2; });
    burst(k.x, k.y, 60, 0xffffff, 700, 0.8, 0.28, 0);
    title("ZA WARUDO!", "TIME HAS STOPPED", "ts");
    SND.tsClock();
    await wait(0.95);
    if (sh) tw(0.6, e => { sh.amplitude = 36 * (1 - e); });
    ring(k.x, k.y, 0xffffff, 20, R * 0.5, 0.8, 0.8);
    await wait(0.9);
    lift();
    await wait(0.4);
    delete filt.shock; world.filters = null;
    end();
  }

  async function cutscenePurple(m, white, ctx) {
    if (!(await stage())) return;
    const q = center(ctx.rect(m.from)), line = ctx.line || [], sz = ctx.rect(m.from).w;
    const W = window.innerWidth, H = window.innerHeight;
    const last = line.length ? center(ctx.rect(line[line.length - 1])) : q;
    let dx = last.x - q.x, dy = last.y - q.y;
    const dl = Math.hypot(dx, dy) || 1;
    dx /= dl; dy /= dl;
    const ex = last.x + dx * sz * 0.5, ey = last.y + dy * sz * 0.5;
    begin();
    const lift = veil(0x05010c, 0.62, 0.5);
    SND.purpleCharge();
    const blue = glow(q.x, q.y, 0x2e9bff, 1.2), red = glow(q.x, q.y, 0xff2f4a, 1.2);
    const bloom = new PIXI.filters.AdvancedBloomFilter({ threshold: 0.35, bloomScale: 1.1, brightness: 1.1, blur: 7, quality: 6 });
    addFilter("bloom", bloom);
    const spin0 = Math.random() * 6;
    await tw(1.1, (e, n) => {
      const r = sz * 2.8 * (1 - e) + 6, a = spin0 + n * n * 14, grow = 1.2 + e * 1.6;
      blue.x = q.x + Math.cos(a) * r; blue.y = q.y + Math.sin(a) * r; blue.scale.set(grow);
      red.x = q.x + Math.cos(a + Math.PI) * r; red.y = q.y + Math.sin(a + Math.PI) * r; red.scale.set(grow);
      if (Math.random() < 0.9) { spark(blue.x, blue.y, rnd(-30, 30), rnd(-30, 30), 0.5, 0.4, 0x2e9bff, 0); spark(red.x, red.y, rnd(-30, 30), rnd(-30, 30), 0.5, 0.4, 0xff2f4a, 0); }
    }, { e: "in" });
    blue.destroy(); red.destroy();
    const orb = glow(q.x, q.y, 0xb44cff, 3.2);
    const orbCore = glow(q.x, q.y, 0xffffff, 1.4);
    flash(0xe9c8ff, 0.8, 0.35);
    shake(12, 0.45);
    const split = new PIXI.filters.RGBSplitFilter({ red: [-6, 0], green: [0, 0], blue: [6, 0] });
    addFilter("split", split);
    title("HOLLOW PURPLE", "Throughout Heaven and Earth, I alone am the honored one.", "pur");
    tw(0.5, (e, n) => { orb.scale.set(3.2 + Math.sin(n * 20) * 0.25 + e * 0.8); orbCore.scale.set(1.4 + Math.sin(n * 26) * 0.15); });
    await wait(0.5);
    SND.purpleFire();
    const sh = mkShock(q.x, q.y, 40, 240, 1100); if (sh) addFilter("shock", sh);
    ring(q.x, q.y, 0xd9a6ff, 20, Math.max(W, H) * 0.6, 0.9, 1);
    ring(q.x, q.y, 0xffffff, 10, Math.max(W, H) * 0.4, 0.6, 1, 0.05);
    flash(0xffffff, 0.9, 0.45);
    shake(26, 0.9);
    const L = Math.hypot(ex - q.x, ey - q.y), ang = Math.atan2(dy, dx);
    const beam = new PIXI.Container(); beam.x = q.x; beam.y = q.y; beam.rotation = ang; world.addChild(beam);
    const g1 = new PIXI.Graphics(), g2 = new PIXI.Graphics(), g3 = new PIXI.Graphics();
    beam.addChild(g1, g2, g3);
    [g1, g2, g3].forEach(g => { g.blendMode = "add"; });
    const wd = sz * 1.45;
    const draw = (len, wm) => {
      g1.clear(); g1.roundRect(-sz * 0.3, -wd * wm / 2, len + sz * 0.3, wd * wm, wd * wm / 2).fill({ color: 0x8a2be2, alpha: 0.55 });
      g2.clear(); g2.roundRect(-sz * 0.3, -wd * wm * 0.34, len + sz * 0.3, wd * wm * 0.68, wd * wm * 0.34).fill({ color: 0xd49bff, alpha: 0.85 });
      g3.clear(); g3.roundRect(-sz * 0.3, -wd * wm * 0.16, len + sz * 0.3, wd * wm * 0.32, wd * wm * 0.16).fill({ color: 0xffffff, alpha: 1 });
    };
    const T = 0.2;
    const vanished = {};
    tw(T, (e) => {
      draw(L * e, 1);
      line.forEach(s => {
        if (vanished[s]) return;
        const c = center(ctx.rect(s)), d = Math.hypot(c.x - q.x, c.y - q.y);
        if (d <= L * e + sz * 0.3) { vanished[s] = 1; ctx.vanish(s); burst(c.x, c.y, 18, 0xd49bff, 380, 0.7, 0.35, 0); glow(c.x, c.y, 0xffffff, 1.6, 0.9); }
      });
    }, { e: "out" });
    for (let i = 0; i < 70; i++) { const t = Math.random(), x = q.x + dx * L * t, y = q.y + dy * L * t; spark(x, y, rnd(-160, 160) - dy * 120, rnd(-160, 160) + dx * 120, rnd(0.5, 1.1), rnd(0.2, 0.5), Math.random() < 0.5 ? 0xd49bff : 0xffffff, 0); }
    orb.destroy(); orbCore.destroy();
    await wait(0.2);
    await tw(0.75, (e, n) => { draw(L, 1 - e * 0.95); beam.alpha = 1 - n * n; if (sh) sh.amplitude = 40 * (1 - e); }, { e: "in" });
    lift();
    await wait(0.4);
    delete filt.shock; delete filt.split; delete filt.bloom; world.filters = null;
    end();
  }

  async function cutsceneBankai(m, white, ctx) {
    if (!(await stage())) return;
    const p = center(ctx.rect(m.from)), W = window.innerWidth, H = window.innerHeight, sz = ctx.rect(m.from).w;
    begin();
    const lift = veil(0x000000, 0.7, 0.35);
    SND.bankai();
    const bloom = new PIXI.filters.AdvancedBloomFilter({ threshold: 0.4, bloomScale: 0.8, brightness: 1, blur: 6, quality: 5 });
    addFilter("bloom", bloom);
    await wait(0.18);
    flash(0xffffff, 1, 0.3);
    shake(18, 0.6);
    const sh = mkShock(p.x, p.y, 30, 200, 900); if (sh) addFilter("shock", sh);
    for (let i = 0; i < 7; i++) {
      const a = rnd(-0.9, 0.9) + (i % 2 ? 0.7 : -0.7), cx = rnd(W * 0.2, W * 0.8), cy = rnd(H * 0.2, H * 0.8), L = Math.max(W, H);
      streak(cx - Math.cos(a) * L, cy - Math.sin(a) * L, cx + Math.cos(a) * L, cy + Math.sin(a) * L, 0xffffff, rnd(8, 20), 0.32, {});
    }
    const col = new PIXI.Graphics(); col.blendMode = "normal"; world.addChild(col);
    tw(1.4, (e, n) => {
      col.clear();
      const w = sz * (0.7 + 0.5 * Math.sin(n * 9)) * (1 - n * 0.6);
      col.rect(p.x - w, p.y - H * 1.2 * Math.min(1, e * 2), w * 2, H * 1.2 * Math.min(1, e * 2) + sz).fill({ color: 0x07060c, alpha: 0.85 * (1 - n * n) });
      col.rect(p.x - w - 3, p.y - H * 1.2 * Math.min(1, e * 2), 6, H * 1.2 * Math.min(1, e * 2) + sz).fill({ color: 0xffffff, alpha: 0.8 * (1 - n) });
      col.rect(p.x + w - 3, p.y - H * 1.2 * Math.min(1, e * 2), 6, H * 1.2 * Math.min(1, e * 2) + sz).fill({ color: 0xffffff, alpha: 0.8 * (1 - n) });
    });
    for (let i = 0; i < 60; i++) spark(p.x + rnd(-sz, sz), p.y + rnd(-sz * 0.5, sz), rnd(-40, 40), rnd(-420, -120), rnd(0.8, 1.5), rnd(0.2, 0.5), Math.random() < 0.5 ? 0xffffff : 0x9aa0b8, -120);
    ring(p.x, p.y, 0xffffff, 10, Math.max(W, H) * 0.5, 0.8, 1);
    title("BANKAI!", "Tensa Zangetsu.", "bk");
    await wait(1.0);
    if (sh) tw(0.5, e => { sh.amplitude = 30 * (1 - e); });
    lift();
    await wait(0.5);
    delete filt.shock; delete filt.bloom; world.filters = null;
    end();
  }

  function ricochetPath(from, to, FILE, RANK, OF) {
    const f0 = FILE(from), r0 = RANK(from), res = [];
    for (const d of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      let dx = d[0], dy = d[1], f = f0, r = r0, bounced = false, pts = [[f0, r0]];
      for (let step = 0; step < 40; step++) {
        const nf = f + dx, nr = r + dy;
        if (nf < 0 || nf > 7 || nr < 0 || nr > 7) {
          if (bounced) break;
          bounced = true; pts.push([f, r]);
          if (nf < 0 || nf > 7) dx = -dx;
          if (nr < 0 || nr > 7) dy = -dy;
          continue;
        }
        f = nf; r = nr;
        if (OF(f, r) === to) { pts.push([f, r]); return pts; }
      }
    }
    return [[f0, r0], [FILE(to), RANK(to)]];
  }

  function post(info, m, white, ctx) {
    if (!enabled() || !info) return;
    const fxs = info.fx || [];
    init().then(ok => {
      if (!ok) return;
      const pw = m && m.pw;
      let any = false, began = false;
      const bg = () => { if (!began) { began = true; begin(); } };
      const at = s => center(ctx.rect(s));
      try {
        if (pw === "spearhead" || pw === "hypergamy") {
          const a = at(m.from), b = at(m.to);
          const col = pw === "spearhead" ? 0xffffff : 0xd0388f;
          bg(); any = true;
          if (pw === "spearhead") SND.pierce(); else SND.evil();
          streak(a.x, a.y, b.x, b.y, col, 18, 0.3);
          ring(b.x, b.y, col, 10, ctx.rect(m.to).w * 1.4, 0.5, 1, 0.1);
          burst(b.x, b.y, 22, col, 360, 0.6, 0.34, 0);
          if (pw === "hypergamy") { glow(b.x, b.y, 0xd0388f, 3, 0.7); tw(0.5, (e, n) => {}); }
          shake(5, 0.25);
        } else if (pw === "bankai") {
          const a = at(m.from), b = at(m.to); bg(); any = true; SND.swish();
          streak(a.x, a.y, b.x, b.y, 0xffffff, 22, 0.35); ring(b.x, b.y, 0xffffff, 8, ctx.rect(m.to).w * 2, 0.5, 1, 0.1);
          burst(b.x, b.y, 26, 0xffffff, 380, 0.6, 0.34, 0); shake(7, 0.3);
        } else if (pw === "advance") {
          bg(); any = true; SND.march();
          info.moved.forEach((mm, i) => { const b = at(mm.to); for (let k = 0; k < 3; k++) spark(b.x + rnd(-8, 8), b.y + 10, 0, -240 - k * 40, 0.55, 0.45, 0x8ac24a, 0); ring(b.x, b.y, 0x8ac24a, 6, ctx.rect(mm.to).w * 0.9, 0.4, 0.8, i * 0.03); });
        } else if (pw === "decree") {
          const a = at(m.from); bg(); any = true; SND.horn();
          glow(a.x, a.y, 0xffffff, 3.5, 0.8); ring(a.x, a.y, 0xffffff, 10, ctx.rect(m.from).w * 4, 0.7, 1);
          info.moved.forEach(mm => { const f = at(mm.from), t = at(mm.to); streak(f.x, f.y, t.x, t.y, 0xdfe8df, 14, 0.3); burst(t.x, t.y, 10, 0xffffff, 200, 0.5, 0.3, 0); });
          shake(6, 0.3);
        } else if (pw === "guard") {
          const b = at(m.to); bg(); any = true; SND.clang();
          ring(b.x, b.y, 0x4da7e5, 8, ctx.rect(m.to).w * 1.5, 0.5, 1); ring(b.x, b.y, 0xffffff, 6, ctx.rect(m.to).w * 1.1, 0.4, 0.8, 0.06);
          burst(b.x, b.y, 14, 0x7ec8ff, 260, 0.5, 0.3, 0);
        } else if (pw === "ricochet") {
          const R = ctx.rect;
          const path = ricochetPath(m.from, m.to, ctx.FILE, ctx.RANK, ctx.OF).map(p => at(ctx.OF(p[0], p[1])));
          bg(); any = true; SND.ping();
          let d = 0;
          for (let i = 0; i + 1 < path.length; i++) { streak(path[i].x, path[i].y, path[i + 1].x, path[i + 1].y, 0x7ec8ff, 14, 0.28); }
          ring(path[1].x, path[1].y, 0xffffff, 6, 60, 0.35, 0.9, 0.1);
          const b = path[path.length - 1]; burst(b.x, b.y, 18, 0x7ec8ff, 320, 0.5, 0.3, 0);
        } else if (pw === "trample") {
          const b = at(m.to), sz = ctx.rect(m.to).w; bg(); any = true; SND.stomp();
          ring(b.x, b.y, 0xb9b09a, 10, sz * 2.6, 0.55, 1); ring(b.x, b.y, 0xffffff, 6, sz * 1.8, 0.4, 0.7, 0.08);
          burst(b.x, b.y, 34, 0x9a8f78, 300, 0.9, 0.45, 160);
          info.removed.forEach(r => { const c = at(r.sq); burst(c.x, c.y, 10, 0xd9d2c0, 220, 0.5, 0.3, 120); });
          shake(10, 0.4);
        } else if (pw === "cannon") {
          const a = at(m.from), b = at(m.to); bg(); any = true; SND.cannon();
          glow(a.x, a.y, 0xff6a2a, 2.6, 0.9); burst(a.x, a.y, 16, 0xff6a2a, 300, 0.4, 0.34, 0);
          streak(a.x, a.y, b.x, b.y, 0xffffff, 12, 0.22, { grow: 3 });
          setTimeout(() => { burst(b.x, b.y, 40, 0xff6a2a, 480, 0.8, 0.5, 120); glow(b.x, b.y, 0xffffff, 3.4, 0.95); ring(b.x, b.y, 0xff6a2a, 10, ctx.rect(m.to).w * 2.8, 0.55, 1); shake(14, 0.45); }, 200);
        } else if (pw === "airdrop") {
          bg(); any = true; info.removed = info.removed || [];
        }
        fxs.forEach(f => {
          if (f.t === "drop") {
            const b = at(f.sq), sz = ctx.rect(f.sq).w; bg(); any = true; SND.drop();
            const g = new PIXI.Graphics(); world.addChild(g); g.blendMode = "add";
            tw(0.4, (e, n) => { g.clear(); g.rect(b.x - sz * 0.35, 0, sz * 0.7, b.y * Math.min(1, e * 1.5)).fill({ color: 0xbfe3ff, alpha: 0.8 * (1 - n * n) }); }, { e: "in" });
            setTimeout(() => { ring(b.x, b.y, 0xbfe3ff, 10, sz * 2.4, 0.5, 1); burst(b.x, b.y, 26, 0xdfeeff, 340, 0.7, 0.4, 160); glow(b.x, b.y, 0xffffff, 3, 0.9); shake(9, 0.35); }, 330);
          } else if (f.t === "hydra") {
            const b = at(f.sq), sz = ctx.rect(f.sq).w; bg(); any = true; SND.grow();
            ring(b.x, b.y, 0x5ee09a, 6, sz * 1.8, 0.6, 1); burst(b.x, b.y, 22, 0x5ee09a, 240, 0.7, 0.36, -80);
            for (let i = 0; i < 3; i++) spark(b.x + rnd(-sz * 0.3, sz * 0.3), b.y + sz * 0.3, 0, -rnd(150, 280), 0.8, 0.4, 0x8cf5b8, 0);
          } else if (f.t === "guilt") {
            const b = at(f.sq), sz = ctx.rect(f.sq).w; bg(); any = true; SND.chains();
            ring(b.x, b.y, 0x9fdcff, 8, sz * 1.6, 0.6, 1);
            for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; streak(b.x + Math.cos(a) * sz * 1.3, b.y + Math.sin(a) * sz * 1.3, b.x, b.y, 0xbfe9ff, 6, 0.35, {}); }
            burst(b.x, b.y, 18, 0xbfe9ff, 200, 0.7, 0.3, 40);
          } else if (f.t === "vamp") {
            const q = info.to >= 0 ? at(info.to) : null;
            if (q) {
              bg(); any = true; SND.drain();
              ring(q.x, q.y, 0xd0203a, 8, ctx.rect(info.to).w * 1.8, 0.7, 1);
              for (let i = 0; i < 18; i++) { const a = Math.random() * Math.PI * 2, d = rnd(60, 120); spark(q.x + Math.cos(a) * d, q.y + Math.sin(a) * d, -Math.cos(a) * d * 2, -Math.sin(a) * d * 2, 0.5, 0.35, 0xd0203a, 0); }
              glow(q.x, q.y, 0xd0203a, 2.4, 0.7);
            }
          }
        });
        if (!pw && m && info.removed && info.removed.length) {
          const v = Math.max.apply(null, info.removed.map(r => Math.abs(r.pc)));
          if (v >= 3) {
            const b = at(m.to), sz = ctx.rect(m.to).w, big = v >= 5;
            bg(); any = true; SND.hit(big ? 1 : 0.6);
            ring(b.x, b.y, 0xffffff, 8, sz * (big ? 3 : 1.8), 0.45, 0.9); burst(b.x, b.y, big ? 36 : 16, 0xffffff, big ? 420 : 260, 0.6, 0.32, 80);
            shake(big ? 9 : 4, 0.3);
          }
        }
        if (fxs.some(f => f.t === "tsend")) { SND.tsEnd(); bg(); any = true; flash(0xffffff, 0.5, 0.5); }
      } catch (e) {}
      if (began) setTimeout(end, 1600);
    });
  }

  function ensureClock() {
    if (clockEl) return clockEl;
    clockEl = dom("tsclock", "<svg viewBox='0 0 40 40'><circle cx='20' cy='20' r='17' fill='none' stroke='#fff' stroke-width='2.5'/><g stroke='#fff' stroke-width='2'><line x1='20' y1='4' x2='20' y2='8'/><line x1='36' y1='20' x2='32' y2='20'/><line x1='20' y1='36' x2='20' y2='32'/><line x1='4' y1='20' x2='8' y2='20'/></g><line class='h' x1='20' y1='20' x2='20' y2='8' stroke='#fff' stroke-width='3' stroke-linecap='round'/></svg><span>TIME STOPPED</span>");
    return clockEl;
  }
  function world_(on) {
    on = !!on;
    if (on === tsOn) return;
    tsOn = on;
    document.body.classList.toggle("ts", on);
    clearInterval(tsTimer);
    const c = ensureClock();
    c.classList.toggle("on", on);
    if (on) {
      const h = c.querySelector(".h");
      let n = 0;
      tsTimer = setInterval(() => {
        tsFlip ^= 1; n++;
        if (h) h.style.transform = "rotate(" + (n * 30) + "deg)";
        if (enabled() && !muted()) { A(); if (ac) tickSnd(0.12, tsFlip); }
      }, 1000);
    }
  }

  function warm() { if (enabled()) init(); }

  return {
    enabled, setEnabled, warm, post, world: world_,
    pre(m, white, ctx) {
      if (!enabled()) return Promise.resolve();
      const fn = m.pw === "timestop" ? cutsceneTimeStop : m.pw === "purple" ? cutscenePurple : m.pw === "bankai" ? cutsceneBankai : null;
      if (!fn) return Promise.resolve();
      live = [];
      return Promise.race([fn(m, white, ctx), new Promise(r => setTimeout(r, 6000))]).catch(() => {}).then(() => { live = null; });
    },
    hasPre(id) { return enabled() && (id === "timestop" || id === "purple" || id === "bankai"); }
  };
})();
