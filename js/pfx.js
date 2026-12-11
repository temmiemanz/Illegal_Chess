window.ICPfx = (function () {
  "use strict";
  let libP = null, ready = null, app = null, world = null, cv = null, tex = {};
  let tws = [], parts = [], busy = 0, skip = false, live = null;
  let ac = null, master = null, rev = null, nz = null;
  let tsOn = false, tsTimer = 0, tsFlip = 0, clockEl = null, clockOff = 0;
  let filt = {};
  let ups = [];

  function enabled() { try { return localStorage.getItem("ic_fxoff") !== "1"; } catch (e) { return true; } }
  function setEnabled(v) { try { localStorage.setItem("ic_fxoff", v ? "0" : "1"); } catch (e) {} }
  function muted() { try { return localStorage.getItem("ic_mute") === "1"; } catch (e) { return false; } }
  const rnd = (a, b) => a + Math.random() * (b - a);
  const later = (fn, ms) => setTimeout(fn, ms);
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

  let clipG = null;
  function clip(ctx) {
    try {
      const bb = boardBox(ctx);
      if (clipG) { try { clipG.destroy(); } catch (e) {} clipG = null; }
      clipG = new PIXI.Graphics();
      clipG.rect(bb.x - bb.s / 2, bb.y - bb.s / 2, bb.s, bb.s).fill(0xffffff);
      app.stage.addChild(clipG);
      world.mask = clipG;
    } catch (e) {}
  }
  function begin() { busy++; cv.classList.add("on"); app.ticker.start(); }
  function end() {
    busy = Math.max(0, busy - 1);
    if (busy) return;
    setTimeout(() => {
      if (busy) return;
      world.removeChildren().forEach(c => { try { c.destroy({ children: true }); } catch (e) {} });
      world.filters = null; filt = {};
      world.mask = null; if (clipG) { try { clipG.destroy(); } catch (e) {} clipG = null; }
      tws = []; parts = []; ups = [];
      cv.classList.remove("on"); app.ticker.stop();
    }, 60);
  }

  const EASE = { lin: n => n, out: n => 1 - Math.pow(1 - n, 3), in: n => n * n * n, in2: n => n * n, io: n => n < 0.5 ? 4 * n * n * n : 1 - Math.pow(-2 * n + 2, 3) / 2 };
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
      try { w.fn(w.e(n), n); } catch (e) { console.error("pfxerr", e && e.message); tws.splice(i, 1); w.res(); continue; }
      if (n >= 1) { tws.splice(i, 1); w.res(); }
    }
    for (let i = ups.length - 1; i >= 0; i--) { try { ups[i](dt); } catch (e) { console.error('pfxerr', e && e.message); } }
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
  function pulse(x, y, color, size, alpha, dur) {
    const g = glow(x, y, color, size, alpha);
    tw(dur || 0.5, (e, n) => { g.alpha = (alpha === undefined ? 1 : alpha) * (1 - n); }, { e: "lin" }).then(() => { if (!g.destroyed) g.destroy(); });
    return g;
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
  const PA = { m4a: "assets/purple.m4a?v=30", mp3: "assets/purple.mp3?v=30" };
  let paBuf = null, paTry = null, paOn = false;
  function loadPA() {
    if (paBuf) return Promise.resolve(paBuf);
    if (paTry) return paTry;
    const c = A();
    if (!c) return Promise.resolve(null);
    const get = u => fetch(u).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((res, rej) => { const p = c.decodeAudioData(b, res, rej); if (p && p.catch) p.catch(rej); }));
    paTry = get(PA.m4a).catch(() => get(PA.mp3)).then(b => { paBuf = b; return b; }).catch(() => { paTry = null; return null; });
    return paTry;
  }
  function playPA() {
    const c = A();
    if (!c || !paBuf) return null;
    const src = c.createBufferSource(); src.buffer = paBuf;
    const g = c.createGain(); g.gain.value = 0.95;
    src.connect(g); g.connect(c.destination);
    src.start();
    paOn = true;
    return {
      stop(fade) {
        const t = c.currentTime;
        paOn = false;
        try { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade); src.stop(t + fade + 0.05); } catch (e) {}
      }
    };
  }
  const TWA = { m4a: "assets/theworld.m4a?v=30", mp3: "assets/theworld.mp3?v=30" };
  let twBuf = null, twTry = null;
  function loadTW() {
    if (twBuf) return Promise.resolve(twBuf);
    if (twTry) return twTry;
    const c = A();
    if (!c) return Promise.resolve(null);
    const get = u => fetch(u).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((res, rej) => { const p = c.decodeAudioData(b, res, rej); if (p && p.catch) p.catch(rej); }));
    twTry = get(TWA.m4a).catch(() => get(TWA.mp3)).then(b => { twBuf = b; return b; }).catch(() => { twTry = null; return null; });
    return twTry;
  }
  function playTW() {
    const c = A();
    if (!c || !twBuf) return null;
    const src = c.createBufferSource(); src.buffer = twBuf;
    const g = c.createGain(); g.gain.value = 1;
    src.connect(g); g.connect(c.destination);
    src.start();
    return src;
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
    tsBuild(d) {
      noise("bandpass", 150, 900, 1.2, 0, d, 0.22, 0.3, d * 0.9);
      osc("sawtooth", 55, 110, 0, d, 0.08, 0.3, d * 0.95);
      osc("sine", 80, 160, 0, d, 0.25, 0.3, d * 0.9);
      for (let k = 1; k <= 84; k++) { const t = Math.pow(k / 84, 1 / 2.2) * d; if (t < d - 0.03) osc("sine", k % 2 ? 1500 : 2100, k % 2 ? 1100 : 1700, t, 0.05, 0.08 + 0.12 * (t / d), 0.1, 0.002); }
      [0.4, 1.2, 1.9, 2.5, 3.0, 3.4, 3.75, 4.05].forEach(t => { if (t < d - 0.1) osc("sine", 70, 38, t, 0.22, 0.5, 0.1, 0.004); });
    },
    tsLock() {
      noise("lowpass", 3000, 60, 0.6, 0, 1.4, 1, 0.5, 0.005);
      osc("sine", 70, 22, 0, 1.6, 1, 0.3, 0.005);
      osc("square", 1760, 440, 0, 0.15, 0.1, 0.2, 0.002);
      [110, 165, 277, 415].forEach((f, i) => osc("sine", f, f * 0.995, 0, 2.2 - i * 0.2, 0.2 / (i + 1), 0.5, 0.005));
    },
    pvSeq() {
      const ex = (t, f0, f1, d, v, w) => osc("sine", f0, f1, t, d, v, w || 0.3, 0.01);
      osc("sine", 55, 110, 0, 9.4, 0.22, 0.4, 8);
      osc("sawtooth", 82, 164, 0, 9.4, 0.05, 0.5, 8.5);
      noise("bandpass", 200, 3000, 1.5, 4.0, 5.3, 0.07, 0.3, 4.8);
      ex(0.85, 90, 30, 1.2, 0.8); noise("lowpass", 3000, 200, 0.6, 0.85, 0.7, 0.6, 0.5, 0.004);
      [1, 1.3, 1.7].forEach((k, i) => osc("sine", 660 * k, 660 * k, 0.9 + i * 0.12, 1.6, 0.06, 0.8, 0.02));
      ex(4.15, 70, 24, 1.4, 1); noise("lowpass", 3500, 150, 0.6, 4.15, 0.9, 0.8, 0.5, 0.004);
      [196, 233, 311].forEach((f, i) => osc("sawtooth", f, f * 0.99, 4.15, 1.6, 0.07, 0.7, 0.05));
      [5.3, 5.9, 6.4, 7.0, 7.4, 7.8, 8.1].forEach((t, i) => { noise("highpass", 2500 + i * 300, 7000, 1, t, 0.16, 0.25, 0.4, 0.002); osc("square", 1500 + i * 120, 400, t, 0.12, 0.05, 0.3, 0.002); });
      osc("sawtooth", 110, 1760, 7.9, 1.5, 0.1, 0.6, 1.3);
      noise("bandpass", 400, 9000, 3, 7.9, 1.5, 0.25, 0.5, 1.3);
      ex(9.4, 80, 20, 1.8, 1, 0.4); noise("lowpass", 4000, 80, 0.6, 9.4, 1.4, 1, 0.5, 0.005);
      osc("sine", 70, 40, 9.5, 3.2, 0.14, 0.6, 0.6);
      [330, 495, 660].forEach((f, i) => osc("sine", f, f * 0.98, 9.8, 3.0, 0.035, 0.9, 0.6));
      for (let i = 0; i < 22; i++) osc("sine", rnd(900, 2600), rnd(1200, 3000), 9.95 + i * 0.09 + Math.random() * 0.06, 0.14, 0.05 * (1 - i / 30), 0.7, 0.004);
    },
    purpleForm() { osc("sine", 60, 140, 0, 0.9, 0.5, 0.4, 0.5); noise("bandpass", 300, 4000, 2, 0, 0.9, 0.2, 0.5, 0.6); osc("triangle", 392, 392, 0.7, 1.0, 0.07, 0.8, 0.01); },
    purpleBuild(d) {
      osc("sine", 110, 110, 0, d, 0.12, 0.4, d * 0.6);
      osc("sine", 164, 164, 0, d, 0.07, 0.4, d * 0.6);
      noise("bandpass", 1800, 2600, 3, 0, d, 0.05, 0.3, d * 0.9);
      [[220, 0.15], [262, 0.7], [330, 1.25], [392, 1.8], [330, 2.25], [262, 2.55]].forEach(n => {
        osc("triangle", n[0], n[0], n[1], 1.8, 0.2, 0.55, 0.006);
        osc("sine", n[0] * 2, n[0] * 2, n[1], 1.1, 0.07, 0.55, 0.006);
      });
    },
    purpleMerge() { noise("lowpass", 4000, 80, 0.6, 0, 1.2, 1, 0.5, 0.005); osc("sine", 90, 26, 0, 1.4, 1, 0.3, 0.005); osc("sawtooth", 440, 110, 0, 0.8, 0.18, 0.5, 0.01); },
    purpleLaunch(d) { noise("bandpass", 300, 3000, 1.5, 0, d, 0.5, 0.4, 0.05); osc("sawtooth", 110, 55, 0, d + 0.3, 0.18, 0.5, 0.02); osc("sine", 70, 30, 0, d, 0.9, 0.3, 0.01); },
    purpleHit() { SND.boom(1); noise("highpass", 3000, 6000, 1, 0, 0.5, 0.4, 0.5, 0.01); },
    bankaiBuild(d) {
      noise("lowpass", 200, 60, 0.7, 0, d, 0.3, 0.3, d * 0.8);
      osc("sine", 45, 45, 0, d, 0.5, 0.1, d * 0.7);
      osc("sawtooth", 98, 196, 0, d, 0.07, 0.6, d * 0.9);
      osc("sawtooth", 147, 294, 0, d, 0.06, 0.6, d * 0.9);
      [0.5, 1.3, 1.9, 2.3, 2.6, 2.8].forEach(t => { if (t < d) osc("sine", 60, 32, t, 0.25, 0.55, 0.1, 0.005); });
      for (let i = 0; i < 6; i++) noise("bandpass", 3000 + i * 900, 9000, 4, 0.4 + i * 0.4, 0.22, 0.14, 0.3, 0.01);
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

  function boardBox(ctx) {
    const a = center(ctx.rect(ctx.OF(3, 3))), b = center(ctx.rect(ctx.OF(4, 4))), q = ctx.rect(ctx.OF(0, 0)).w;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, s: q * 8, q };
  }
  function invFlash(ms) {
    document.documentElement.classList.add("pfx-inv");
    setTimeout(() => document.documentElement.classList.remove("pfx-inv"), ms || 160);
  }
  async function cutsceneTimeStop(m, white, ctx) {
    if (!(await stage())) return;
    const bb = boardBox(ctx), W = window.innerWidth, H = window.innerHeight, R = Math.max(W, H);
    await Promise.race([loadTW(), new Promise(r => setTimeout(r, 3000))]);
    const rad = bb.s * 0.3, D = twBuf && A() ? 2.0 : 4.4;
    begin();
    const wa = playTW();
    if (!wa) SND.tsBuild(D);
    const lift = veil(0x000000, 0.5, 1.2);
    const rays = new PIXI.Graphics(); rays.blendMode = "add"; rays.x = bb.x; rays.y = bb.y; world.addChild(rays);
    const dial = new PIXI.Container(); dial.x = bb.x; dial.y = bb.y; dial.alpha = 0; world.addChild(dial);
    const dg = new PIXI.Graphics();
    dg.circle(0, 0, rad).stroke({ width: 5, color: 0xffffff, alpha: 0.95 });
    dg.circle(0, 0, rad * 0.87).stroke({ width: 2, color: 0xffffff, alpha: 0.6 });
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, c = Math.cos(a), s2 = Math.sin(a), big = i % 3 === 0; dg.moveTo(c * rad * 0.76, s2 * rad * 0.76).lineTo(c * rad * (big ? 0.6 : 0.68), s2 * rad * (big ? 0.6 : 0.68)).stroke({ width: big ? 6 : 3, color: 0xffffff }); }
    dial.addChild(dg);
    const hand = new PIXI.Graphics(); hand.moveTo(0, rad * 0.12).lineTo(0, -rad * 0.8).stroke({ width: 6, color: 0xffffff }); dial.addChild(hand);
    const hand2 = new PIXI.Graphics(); hand2.moveTo(0, 0).lineTo(0, -rad * 0.52).stroke({ width: 9, color: 0xdfe8df }); dial.addChild(hand2);
    const dot = new PIXI.Graphics(); dot.circle(0, 0, rad * 0.06).fill(0xffffff); dial.addChild(dot);
    const cog1 = gear(rad * 0.5, 14, rad * 0.09, 0xffffff, 0.7, 4), cog2 = gear(rad * 0.7, 18, rad * 0.1, 0xffffff, 0.6, 4);
    cog1.x = bb.x - rad * 1.5; cog1.y = bb.y + rad * 0.25; cog2.x = bb.x + rad * 1.4; cog2.y = bb.y - rad * 0.35;
    cog1.alpha = cog2.alpha = 0; world.addChild(cog1); world.addChild(cog2);
    let lastShake = 0;
    await tw(D, (e, n) => {
      dial.alpha = Math.min(1, n * 3.5) * 0.95;
      dial.scale.set(0.7 + 0.3 * Math.min(1, n * 3));
      hand.rotation = Math.pow(n, 2.2) * Math.PI * 14;
      hand2.rotation = hand.rotation / 12;
      cog1.rotation = hand.rotation * 0.45; cog2.rotation = -hand.rotation * 0.32; cog1.alpha = cog2.alpha = Math.min(1, n * 3);
      rays.clear(); rays.rotation = n * 0.9;
      for (let i = 0; i < 28; i++) {
        const a = i * Math.PI * 2 / 28, r0 = rad * 1.12, r1 = rad * (1.12 + (i % 3 ? 0.3 : 0.65) * n);
        rays.moveTo(Math.cos(a) * r0, Math.sin(a) * r0).lineTo(Math.cos(a) * r1, Math.sin(a) * r1).stroke({ width: 2 + (i % 4 === 0 ? 2 : 0), color: 0xffffff, alpha: 0.65 * n });
      }
      if (Math.random() < 0.25 + n * 0.6) { const a = Math.random() * Math.PI * 2, r = rad * rnd(1.7, 3); spark(bb.x + Math.cos(a) * r, bb.y + Math.sin(a) * r, -Math.cos(a) * r * 1.3, -Math.sin(a) * r * 1.3, 0.7, 0.26, 0xffffff, 0); }
      if (n - lastShake > 0.1) { lastShake = n; shake(1.5 + n * 7, 0.2); }
    }, { e: "lin" });
    if (!wa) SND.tsLock();
    invFlash(180);
    flash(0xffffff, 1, 0.55);
    shake(24, 0.8);
    if (ctx.world !== false) world_(true);
    const sh = mkShock(bb.x, bb.y, 42, 240, 1000); if (sh) addFilter("shock", sh);
    ring(bb.x, bb.y, 0xffffff, rad, R * 0.9, 1.2, 0.95);
    ring(bb.x, bb.y, 0xdfe8df, rad * 0.8, R * 0.7, 1.0, 0.8, 0.12);
    burst(bb.x, bb.y, 70, 0xffffff, 760, 0.9, 0.3, 0);
    tw(0.9, (e, n) => { dial.scale.set(1 + e * 0.6); dial.alpha = 0.95 * (1 - n); rays.alpha = 1 - n; cog1.alpha = cog2.alpha = 1 - n; });
    lift();
    await wait(0.8);
    if (sh) tw(0.5, e => { sh.amplitude = 42 * (1 - e); });
    await wait(0.6);
    delete filt.shock; world.filters = null;
    end();
  }

  async function cutsceneStrike(m, white, ctx) {
    if (!(await stage())) return;
    await loadImgs();
    const a = center(ctx.rect(m.from)), b = center(ctx.rect(m.to)), w0 = ctx.rect(m.to).w;
    const ang = Math.atan2(b.y - a.y, b.x - a.x), ux = Math.cos(ang), uy = Math.sin(ang);
    begin(); clip(ctx);
    try {
      if (m.pw === "spearhead") {
        SND.pierce();
        const h = w0 * 1.25, reach = h * 0.7071, sp = imgSprite("spear", h);
        const hit = () => {
          ctx.vanish(m.to);
          flash(0xffffff, 0.1, 0.12);
          ring(b.x, b.y, 0xffffff, 8, w0 * 1.6, 0.45, 1);
          burst(b.x, b.y, 22, 0xffffff, 380, 0.5, 0.3, 0);
          for (let k = 0; k < 8; k++) streak(b.x, b.y, b.x + Math.cos(ang + rnd(-0.9, 0.9)) * w0 * rnd(0.8, 1.6), b.y + Math.sin(ang + rnd(-0.9, 0.9)) * w0 * rnd(0.8, 1.6), 0xdff4ff, 5, 0.22);
          shake(8, 0.3);
        };
        if (sp) {
          sp.rotation = ang + Math.PI * 0.75; sp.alpha = 0;
          const c0x = a.x - ux * w0 * 0.1, c0y = a.y - uy * w0 * 0.1, c1x = a.x - ux * w0 * 0.55, c1y = a.y - uy * w0 * 0.55;
          const c2x = b.x - ux * reach * 0.8, c2y = b.y - uy * reach * 0.8;
          await tw(0.18, (e, n) => { sp.x = c0x + (c1x - c0x) * e; sp.y = c0y + (c1y - c0y) * e; sp.alpha = Math.min(1, n * 4); }, { e: "out" });
          await tw(0.11, e => { sp.x = c1x + (c2x - c1x) * e; sp.y = c1y + (c2y - c1y) * e; streak(sp.x - ux * reach, sp.y - uy * reach, sp.x + ux * reach * 0.6, sp.y + uy * reach * 0.6, 0xffffff, 6, 0.1); }, { e: "in" });
          hit();
          await tw(0.3, (e, n) => { sp.x = c2x + rnd(-1.5, 1.5) * (1 - n); sp.y = c2y + rnd(-1.5, 1.5) * (1 - n); }, { e: "lin" });
          await tw(0.2, (e, n) => { sp.alpha = 1 - n; sp.x = c2x + ux * w0 * 0.3 * e; sp.y = c2y + uy * w0 * 0.3 * e; }, { e: "lin" });
          if (!sp.destroyed) sp.destroy();
        } else { streak(a.x, a.y, b.x, b.y, 0xffffff, 18, 0.3); await wait(0.25); hit(); await wait(0.3); }
      } else if (m.pw === "hypergamy") {
        SND.evil();
        const sp = imgSprite("hyper", w0 * 1.4);
        const hit = () => {
          ctx.vanish(m.to);
          flash(0xd0388f, 0.2, 0.2);
          ring(b.x, b.y, 0xd0388f, 10, w0 * 1.9, 0.5, 1);
          burst(b.x, b.y, 22, 0xd0388f, 340, 0.6, 0.34, 0);
          pulse(b.x, b.y, 0xd0388f, 3, 0.7, 0.6);
          shake(9, 0.3);
        };
        if (sp) {
          const T = 0.38, bs = sp.baseScale, ar = Math.hypot(b.x - a.x, b.y - a.y);
          sp.x = a.x; sp.y = a.y; sp.scale.set(bs * 0.5);
          await tw(T, (e, n) => { sp.x = a.x + (b.x - a.x) * e; sp.y = a.y + (b.y - a.y) * e - Math.sin(n * Math.PI) * Math.min(ar * 0.25, w0 * 1.2); sp.rotation = e * Math.PI * 6; sp.scale.set(bs * (0.5 + 0.6 * e)); }, { e: "in" });
          hit(); sp.rotation = 0.18;
          await tw(0.35, (e, n) => { sp.x = b.x + rnd(-2, 2) * (1 - n); sp.y = b.y + rnd(-2, 2) * (1 - n); }, { e: "lin" });
          await tw(0.22, (e, n) => { sp.alpha = 1 - n; sp.scale.set(sp.baseScale * (1.1 + 0.2 * e)); }, { e: "lin" });
          if (!sp.destroyed) sp.destroy();
        } else { streak(a.x, a.y, b.x, b.y, 0xd0388f, 18, 0.3); await wait(0.25); hit(); await wait(0.3); }
      } else {
        SND.cannon();
        const dist = Math.hypot(b.x - a.x, b.y - a.y), T = Math.min(0.42, Math.max(0.2, dist / 1900));
        pulse(a.x, a.y, 0xff6a2a, 2.6, 0.9, 0.4); burst(a.x, a.y, 16, 0xff6a2a, 300, 0.4, 0.34, 0);
        const ball = imgSprite("ball", w0 * 0.6);
        if (ball) {
          let lx = a.x, ly = a.y;
          await tw(T, (e, n) => {
            ball.x = a.x + (b.x - a.x) * e; ball.y = a.y + (b.y - a.y) * e - Math.sin(n * Math.PI) * w0 * 0.35;
            ball.rotation = e * Math.PI * 7; ball.scale.set(ball.baseScale * (1 + 0.35 * Math.sin(n * Math.PI)));
            streak(lx, ly, ball.x, ball.y, 0xffb070, w0 * 0.22, 0.14); lx = ball.x; ly = ball.y;
          }, { e: "lin" });
          if (!ball.destroyed) ball.destroy();
        } else { streak(a.x, a.y, b.x, b.y, 0xffffff, 12, 0.22, { grow: 3 }); await wait(0.2); }
        ctx.vanish(m.to);
        burst(b.x, b.y, 40, 0xff6a2a, 480, 0.8, 0.5, 120); pulse(b.x, b.y, 0xffffff, 3.4, 0.95, 0.5); ring(b.x, b.y, 0xff6a2a, 10, w0 * 2.8, 0.55, 1); shake(14, 0.45);
        await wait(0.45);
      }
    } finally { end(); }
  }

  function mix(c1, c2, k) {
    const r = (c1 >> 16 & 255) * (1 - k) + (c2 >> 16 & 255) * k, g = (c1 >> 8 & 255) * (1 - k) + (c2 >> 8 & 255) * k, b = (c1 & 255) * (1 - k) + (c2 & 255) * k;
    return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
  }
  function gear(r, teeth, th, color, alpha, w) {
    const g = new PIXI.Graphics(), st = Math.PI / teeth / 2, pts = [];
    for (let i = 0; i < teeth; i++) {
      const a = i * Math.PI * 2 / teeth;
      pts.push(Math.cos(a) * r, Math.sin(a) * r, Math.cos(a + st * 0.5) * (r + th), Math.sin(a + st * 0.5) * (r + th), Math.cos(a + st * 1.5) * (r + th), Math.sin(a + st * 1.5) * (r + th), Math.cos(a + st * 2) * r, Math.sin(a + st * 2) * r);
    }
    g.poly(pts, true).stroke({ width: w || 4, color, alpha });
    g.circle(0, 0, r * 0.55).stroke({ width: (w || 4) * 0.7, color, alpha });
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55).lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95).stroke({ width: (w || 4) * 0.7, color, alpha }); }
    return g;
  }
  function mkOrb(x, y, r) {
    const c = new PIXI.Container(); c.x = x; c.y = y; world.addChild(c);
    const mk = (col, d, al) => { const g = new PIXI.Sprite(tex.glow); g.anchor.set(0.5); g.tint = col; g.blendMode = "add"; g.scale.set(d / 128); g.alpha = al; c.addChild(g); return g; };
    mk(0x5a14c0, r * 4.2, 0.4); mk(0x9b2cff, r * 2.6, 0.8);
    const body = new PIXI.Graphics(); body.circle(0, 0, r * 0.95).fill({ color: 0x7a1fe0, alpha: 0.92 }); c.addChild(body);
    const sw = new PIXI.Graphics();
    for (let k = 0; k < 3; k++) {
      const a0 = k * Math.PI * 2 / 3;
      for (let i = 0; i <= 14; i++) { const t = i / 14, a = a0 + t * 3.2, rr = r * (0.12 + 0.82 * t), px = Math.cos(a) * rr, py = Math.sin(a) * rr; if (i === 0) sw.moveTo(px, py); else sw.lineTo(px, py); }
      sw.stroke({ width: r * 0.17, color: 0x180032, alpha: 0.78 });
    }
    c.addChild(sw);
    mk(0xf1e2ff, r * 1.05, 0.9);
    const rim = new PIXI.Sprite(tex.ring); rim.anchor.set(0.5); rim.tint = 0xc98bff; rim.blendMode = "add"; rim.alpha = 0.8; rim.scale.set(r * 0.95 / 110); c.addChild(rim);
    const cr = new PIXI.Graphics(); c.addChild(cr);
    c.sw = sw; c.cr = cr; c.r = r;
    return c;
  }
  function orbTick(o) {
    o.sw.rotation += 0.22;
    o.cr.clear();
    const r = o.r;
    for (let i = 0; i < 5; i++) {
      let a = Math.random() * 6.28, rr = r * 0.95;
      o.cr.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      const L = r * rnd(0.4, 0.9);
      for (let k = 1; k <= 3; k++) { a += rnd(-0.5, 0.5); rr += L / 3; o.cr.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      o.cr.stroke({ width: 2.5, color: Math.random() < 0.6 ? 0x14002b : 0xe6c8ff, alpha: 0.9 });
    }
  }

  function sGlow(layer, color) { const s = new PIXI.Sprite(tex.glow); s.anchor.set(0.5); s.tint = color; s.blendMode = "add"; layer.addChild(s); return s; }
  function gSet(s, x, y, rx, ry, a) { s.x = x; s.y = y; s.scale.set(rx / 64, (ry === undefined ? rx : ry) / 64); s.alpha = a === undefined ? 1 : a; }
  function star4(g, x, y, r, rot, col, a) {
    const p = [];
    for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * 0.16 : r, an = rot + i * Math.PI / 4; p.push(x + Math.cos(an) * rr, y + Math.sin(an) * rr); }
    g.poly(p).fill({ color: col, alpha: a });
  }
  function zap(g, x1, y1, x2, y2, col, w, segs, jit) {
    const pts = [[x1, y1]], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    for (let i = 1; i < segs; i++) { const u = i / segs, o = rnd(-1, 1) * L * (jit || 0.1); pts.push([x1 + dx * u + nx * o, y1 + dy * u + ny * o]); }
    pts.push([x2, y2]);
    const path = () => { g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); };
    path(); g.stroke({ width: w * 4.5, color: col, alpha: 0.16 });
    path(); g.stroke({ width: w * 2, color: col, alpha: 0.5 });
    path(); g.stroke({ width: w * 0.8, color: 0xffffff, alpha: 0.95 });
  }
  function ringL(layer, x, y, color, r0, r1, dur, alpha, delay, flat) {
    const s = new PIXI.Sprite(tex.ring);
    s.anchor.set(0.5); s.x = x; s.y = y; s.tint = color; s.blendMode = "add"; s.alpha = 0;
    layer.addChild(s);
    return tw(dur, (e, n) => {
      const r = r0 + (r1 - r0) * e;
      s.scale.set(r / 128, r / 128 * (flat || 1)); s.alpha = (alpha || 1) * (n < 0.12 ? n / 0.12 : 1 - (n - 0.12) / 0.88);
    }, { delay: delay || 0, e: "out" }).then(() => { if (!s.destroyed) s.destroy(); });
  }

  function mkOrbV(layer, kind) {
    const pal = { blue: [0x2a6bff, 0x7fb4ff], red: [0xff2a1a, 0xff8a6a], purple: [0x8a2bff, 0xc99bff] }[kind];
    const h1 = sGlow(layer, pal[0]), h2 = sGlow(layer, pal[1]), g = new PIXI.Graphics();
    layer.addChild(g);
    const o = {
      h1, h2, g, x: 0, y: 0, r: 0,
      set(x, y, r, t, k) {
        k = k === undefined ? 1 : k; o.x = x; o.y = y; o.r = r;
        gSet(h1, x, y, r * 3.6, r * 3.6, 0.6 * k); gSet(h2, x, y, r * 1.8, r * 1.8, 0.95 * k);
        g.clear();
        if (kind === "blue") {
          g.circle(x, y, r).fill(0x1647d9);
          g.circle(x, y, r * 0.86).fill(0x2f7bff);
          g.circle(x - r * 0.06, y - r * 0.06, r * 0.62).fill(0x7fb4ff);
          g.circle(x - r * 0.1, y - r * 0.1, r * 0.32).fill(0xeaf5ff);
          for (let a = 0; a < 3; a++) {
            const a0 = a * Math.PI * 2 / 3 + t * 3.4;
            for (let i = 0; i <= 12; i++) { const u = i / 12, an = a0 + u * 2.4, rr = r * (0.94 - 0.66 * u); if (i === 0) g.moveTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); else g.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); }
            g.stroke({ width: Math.max(2, r * 0.07), color: 0xffffff, alpha: 0.75 });
          }
          g.circle(x, y, r).stroke({ width: Math.max(2, r * 0.05), color: 0xdcecff, alpha: 0.95 });
        } else if (kind === "red") {
          for (let i = 0; i < 10; i++) {
            const a = i * Math.PI / 5 - t * 1.3, w = 0.17, rr = r * (1.38 + 0.2 * Math.sin(t * 9 + i));
            g.poly([x + Math.cos(a - w) * r * 0.9, y + Math.sin(a - w) * r * 0.9, x + Math.cos(a) * rr, y + Math.sin(a) * rr, x + Math.cos(a + w) * r * 0.9, y + Math.sin(a + w) * r * 0.9]).fill({ color: 0xff3a2a, alpha: 0.95 });
          }
          g.circle(x, y, r).fill(0x8f0c16);
          g.circle(x, y, r * 0.86).fill(0xe0242c);
          g.circle(x - r * 0.06, y - r * 0.06, r * 0.6).fill(0xff7a5e);
          g.circle(x - r * 0.1, y - r * 0.1, r * 0.3).fill(0xfff1e6);
          g.circle(x, y, r).stroke({ width: Math.max(2, r * 0.05), color: 0xffd9cc, alpha: 0.95 });
        } else {
          g.circle(x, y, r).fill(0x2a0a5c);
          g.circle(x, y, r * 0.9).fill(0x6a24c8);
          g.circle(x, y, r * 0.66).fill(0x0d0120);
          g.circle(x, y, r * 0.66).stroke({ width: r * 0.1, color: 0xd9b6ff, alpha: 0.95 });
          for (let a = 0; a < 3; a++) {
            const a0 = a * Math.PI * 2 / 3 + t * 4.2;
            for (let i = 0; i <= 14; i++) { const u = i / 14, an = a0 + u * 2.6, rr = r * (0.2 + 0.72 * u); if (i === 0) g.moveTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); else g.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); }
            g.stroke({ width: Math.max(2, r * 0.08), color: a ? 0xb98cff : 0xf1e1ff, alpha: 0.85 });
          }
          g.circle(x, y, r).stroke({ width: Math.max(2, r * 0.06), color: 0xf1e1ff, alpha: 0.95 });
          g.circle(x - r * 0.42, y - r * 0.44, r * 0.09).fill(0xffffff);
        }
      },
      kill() { [h1, h2, g].forEach(c => { if (!c.destroyed) c.destroy(); }); }
    };
    return o;
  }

  const MH = { mp4: "assets/mahoraga.mp4?v=30" };
  let mhVid = null;
  function prefetchMah() {
    if (mhVid) return;
    try { mhVid = document.createElement("video"); mhVid.preload = "auto"; mhVid.playsInline = true; mhVid.setAttribute("playsinline", ""); mhVid.src = MH.mp4; mhVid.load(); } catch (e) { mhVid = null; }
  }
  const PV = { mp4: "assets/purple.mp4?v=30", webm: "assets/purple.webm?v=30", orb: "assets/orb.webp?v=30" };
  let orbTex = null, orbTry = false;
  const IMG = { hyper: "assets/hyper.webp?v=30", spear: "assets/spear.png?v=30", ball: "assets/ball.webp?v=30", radio: "assets/radio.webp?v=30" };
  let imgT = null, imgTry = null;
  function loadImgs() {
    if (imgT) return Promise.resolve(imgT);
    if (imgTry) return imgTry;
    imgTry = Promise.all(Object.keys(IMG).map(k => Promise.resolve().then(() => PIXI.Assets.load(IMG[k])).then(t => [k, t]).catch(() => [k, null]))).then(a => {
      imgT = {};
      a.forEach(x => { imgT[x[0]] = x[1]; });
      if (imgT.spear && imgT.spear.source) imgT.spear.source.scaleMode = "nearest";
      return imgT;
    });
    return imgTry;
  }
  function imgSprite(k, h) {
    if (!imgT || !imgT[k]) return null;
    const s = new PIXI.Sprite(imgT[k]);
    s.anchor.set(0.5);
    s.scale.set(h / imgT[k].height);
    s.baseScale = s.scale.x;
    world.addChild(s);
    return s;
  }
  function loadOrb() {
    if (orbTex || orbTry) return Promise.resolve(orbTex);
    orbTry = true;
    return Promise.resolve().then(() => PIXI.Assets.load(PV.orb)).then(t => { orbTex = t; return t; }).catch(() => null);
  }
  function prefetchPurple() {
    try {
      if (window.__pvPre) return;
      window.__pvPre = 1;
      const v = document.createElement("video");
      v.preload = "auto"; v.muted = true; v.setAttribute("playsinline", "");
      v.innerHTML = "<source src='" + PV.mp4 + "' type='video/mp4'><source src='" + PV.webm + "' type='video/webm'>";
      v.style.cssText = "position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:-9px;top:-9px";
      document.body.appendChild(v);
      v.load();
      setTimeout(() => { try { v.remove(); } catch (e) {} }, 60000);
    } catch (e) {}
  }

  function starTail(g, x, y, r, rot, col, a) {
    const arms = [2.6, 1, 0.8, 1], p = [];
    for (let i = 0; i < 4; i++) {
      const an = rot + i * Math.PI / 2, an2 = an + Math.PI / 4;
      p.push(x + Math.cos(an) * r * arms[i], y + Math.sin(an) * r * arms[i], x + Math.cos(an2) * r * 0.13, y + Math.sin(an2) * r * 0.13);
    }
    g.poly(p).fill({ color: col, alpha: a });
  }
  function wispPoly(G, r, w, col, alpha) {
    const N = 12, L = [], R = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, an = w.a + u * w.sw * (w.sp < 0 ? -1 : 1), rr = r * (w.d + 0.12 * Math.sin(w.ph + u * 5)) + rnd(-1, 1) * r * 0.012;
      const tp = Math.pow(Math.sin(Math.PI * u), 0.8) * r * w.w, cx = Math.cos(an) * rr, cy = Math.sin(an) * rr, rx = Math.cos(an + 0.5), ry = Math.sin(an + 0.5);
      L.push(cx + rx * tp, cy + ry * tp); R.push(cx - rx * tp * 0.6, cy - ry * tp * 0.6);
    }
    const pts = L.slice();
    for (let i = N; i >= 0; i--) pts.push(R[i * 2], R[i * 2 + 1]);
    G.poly(pts).fill({ color: col, alpha });
  }
  function mkPurpleOrb(layer) {
    const oc = new PIXI.Container(); layer.addChild(oc);
    const h1 = sGlow(oc, 0x7a1fe8), h2 = sGlow(oc, 0xc99bff);
    const bodyA = orbTex ? new PIXI.Sprite(orbTex) : null, bodyB = orbTex ? new PIXI.Sprite(orbTex) : null;
    if (bodyA) { bodyA.anchor.set(0.5); oc.addChild(bodyA); bodyB.anchor.set(0.5); bodyB.blendMode = "add"; oc.addChild(bodyB); }
    const g = new PIXI.Graphics(); oc.addChild(g);
    const ga = new PIXI.Graphics(); ga.blendMode = "add"; oc.addChild(ga);
    const core = sGlow(oc, 0xffffff);
    const gs = new PIXI.Graphics(); gs.blendMode = "add"; layer.addChild(gs);
    const wisps = [];
    for (let i = 0; i < 11; i++) wisps.push({ a: rnd(0, 6.28), d: rnd(1.18, 1.95), sw: rnd(0.8, 1.7), w: rnd(0.06, 0.15), sp: rnd(0.6, 1.7) * (Math.random() < 0.5 ? -1 : 1), ph: rnd(0, 6.28), dark: i % 3 === 0 });
    let starT = 0, starA = 0, starX = 0, starY = 0, starR = 0, starRot = 0, lastZ = 0;
    const o = {
      x: 0, y: 0, r: 0,
      set(x, y, r, t, k, dt, st) {
        k = k === undefined ? 1 : k; dt = dt || 0.016; st = st || {};
        o.x = x; o.y = y; o.r = r;
        oc.x = x; oc.y = y; oc.rotation = st.ang || 0; oc.scale.set(st.sx || 1, st.sy || 1);
        gSet(h1, 0, 0, r * 3.6, r * 3.6, 0.75 * k); gSet(h2, 0, 0, r * 2.0, r * 2.0, 0.85 * k);
        const pul = 1 + 0.05 * Math.sin(t * 17);
        if (bodyA) {
          const sc = r * 1.05 / 150 * pul;
          bodyA.scale.set(sc); bodyA.rotation = t * 0.9 - (st.ang || 0); bodyA.alpha = k;
          bodyB.scale.set(sc * 0.9); bodyB.rotation = -t * 1.7 + 1 - (st.ang || 0); bodyB.alpha = 0.55 * k;
        }
        g.clear(); ga.clear();
        if (!bodyA) { g.circle(0, 0, r).fill(0x6a24c8); g.circle(0, 0, r * 0.55).fill(0xd9b6ff); }
        for (let a = 0; a < 4; a++) {
          const a0 = a * Math.PI / 2 + t * 3.4;
          for (let i = 0; i <= 16; i++) { const u = i / 16, an = a0 + u * 3.0, rr = r * (0.92 - 0.66 * u); if (i === 0) g.moveTo(Math.cos(an) * rr, Math.sin(an) * rr); else g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
          g.stroke({ width: Math.max(2, r * 0.07), color: 0x1a0540, alpha: 0.5 * k });
          for (let i = 0; i <= 16; i++) { const u = i / 16, an = a0 + 0.2 + u * 3.0, rr = r * (0.92 - 0.66 * u); if (i === 0) ga.moveTo(Math.cos(an) * rr, Math.sin(an) * rr); else ga.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
          ga.stroke({ width: Math.max(1.5, r * 0.025), color: 0xc9a0ff, alpha: 0.5 * k });
        }
        ga.circle(0, 0, r * 1.0).stroke({ width: r * 0.34, color: 0x9d4dff, alpha: 0.22 * k });
        ga.circle(0, 0, r * 1.0).stroke({ width: r * 0.13, color: 0xc99bff, alpha: 0.7 * k });
        ga.circle(0, 0, r * 1.0).stroke({ width: Math.max(2, r * 0.045), color: 0xffffff, alpha: 0.96 * k });
        gSet(core, 0, 0, r * (0.62 + 0.07 * Math.sin(t * 23)), r * (0.62 + 0.07 * Math.sin(t * 23)), 0.97 * k);
        wisps.forEach(w => {
          w.a += w.sp * dt; w.ph += dt * 2.2;
          if (w.dark) wispPoly(g, r, w, 0x04010a, 0.95 * k); else wispPoly(ga, r, w, 0xcba6ff, 0.88 * k);
        });
        lastZ += dt;
        if (lastZ > 0.06) { lastZ = 0; const n2 = 1 + (Math.random() < 0.6 ? 1 : 0); for (let i = 0; i < n2; i++) { const a = rnd(0, 6.28), a2 = a + rnd(-0.9, 0.9); zap(ga, Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2, Math.cos(a2) * r * rnd(0.7, 1.15), Math.sin(a2) * r * rnd(0.7, 1.15), 0xe6caff, 1.6, 5, 0.16); } }
        starT -= dt;
        if (starT <= 0) { starT = rnd(0.2, 0.5); starA = 1; const a = rnd(0, 6.28); starRot = rnd(0, 6.28); starX = Math.cos(a) * r * rnd(1.1, 1.6); starY = Math.sin(a) * r * rnd(1.1, 1.6); starR = r * rnd(0.45, 0.8); }
        gs.clear();
        if (starA > 0) {
          starA = Math.max(0, starA - dt * 3.2);
          const ca = Math.cos(st.ang || 0), sa = Math.sin(st.ang || 0);
          starTail(gs, x + starX * ca - starY * sa, y + starX * sa + starY * ca, starR * (0.5 + starA * 0.5), starRot, 0xf6ecff, starA * k);
        }
      },
      kill() { [oc, gs].forEach(c => { if (c && !c.destroyed) c.destroy({ children: true }); }); }
    };
    return o;
  }

  function discL(layer, x, y, ang, color, r0, r1, dur, alpha, flat) {
    const s = new PIXI.Sprite(tex.ring); s.anchor.set(0.5); s.x = x; s.y = y; s.tint = color; s.blendMode = "add"; s.rotation = ang; s.alpha = 0;
    layer.addChild(s);
    return tw(dur, (e2, n) => { const r = r0 + (r1 - r0) * e2; s.scale.set(r / 128 * flat, r / 128); s.alpha = alpha * (n < 0.1 ? n / 0.1 : 1 - (n - 0.1) / 0.9); }, { e: "out" }).then(() => { if (!s.destroyed) s.destroy(); });
  }
  function mkEnv(ctx, m, q, E, dx, dy, sz, dist, line, blocked, fxL, po, R0, bb) {
    const e = { ctx, q, E, dx, dy, nx: -dy, ny: dx, sz, dist, line, blocked, fxL, po, R0, ang: Math.atan2(dy, dx), T: 0, ex: q.x, ey: q.y, van: {} };
    e.orb = (x, y, k, sx, sy, r) => { e.ex = x; e.ey = y; e.T += 0.016; po.set(x, y, r || R0, e.T, k === undefined ? 1 : k, 0.016, { ang: e.ang, sx: sx || 1, sy: sy || 1 }); };
    e.pass = (x, y, cb) => {
      line.forEach(s => {
        if (e.van[s]) return;
        const c = center(ctx.rect(s));
        if (Math.hypot(c.x - x, c.y - y) <= sz * 0.5 || (x - c.x) * dx + (y - c.y) * dy > 0) {
          e.van[s] = 1; ctx.vanish(s); if (ctx.grey) ctx.grey([s], 10);
          for (let k = 0; k < 10; k++) spark(c.x, c.y, rnd(-340, 340), rnd(-340, 340), 0.45, 0.12, k % 2 ? 0xd9b6ff : 0xffffff, 0, { layer: fxL });
          if (cb) cb(c, s);
        }
      });
    };
    e.finish = () => { line.forEach(s => { if (!e.van[s]) { e.van[s] = 1; ctx.vanish(s); if (ctx.grey) ctx.grey([s], 10); } }); };
    e.at = u => ({ x: q.x + (E.x - q.x) * u, y: q.y + (E.y - q.y) * u });
    e.suck = (n, rad) => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), rr = sz * rnd(rad * 0.7, rad); spark(q.x + Math.cos(a) * rr, q.y + Math.sin(a) * rr, -Math.cos(a) * rr * 3.4, -Math.sin(a) * rr * 3.4, 0.3, 0.1, 0xc99bff, 0, { layer: fxL }); } };
    return e;
  }

  async function shotVoid(e) {
    const { q, sz, fxL, ang } = e, cx = Math.cos(ang), cy = Math.sin(ang);
    const dark = new PIXI.Sprite(tex.glow); dark.anchor.set(0.5); dark.tint = 0x000000; fxL.addChildAt(dark, 0);
    const swirl = new PIXI.Graphics(); fxL.addChildAt(swirl, 1);
    const swirlA = new PIXI.Graphics(); swirlA.blendMode = "add"; fxL.addChild(swirlA);
    const drawSwirl = (x, y, rr, t, a) => {
      swirl.clear(); swirlA.clear();
      for (let k = 0; k < 5; k++) {
        const a0 = t * 4 + k * Math.PI * 2 / 5;
        for (let i = 0; i <= 18; i++) { const u = i / 18, an = a0 + u * 3.6, r2 = rr * (1.0 - 0.7 * u) * 1.9; const px = x + Math.cos(an) * r2, py = y + Math.sin(an) * r2 * 0.92; if (i === 0) swirl.moveTo(px, py); else swirl.lineTo(px, py); }
        swirl.stroke({ width: rr * 0.1, color: 0x050109, alpha: 0.8 * a });
        for (let i = 0; i <= 18; i++) { const u = i / 18, an = a0 + 0.13 + u * 3.6, r2 = rr * (1.0 - 0.7 * u) * 1.9; const px = x + Math.cos(an) * r2, py = y + Math.sin(an) * r2 * 0.92; if (i === 0) swirlA.moveTo(px, py); else swirlA.lineTo(px, py); }
        swirlA.stroke({ width: Math.max(1.5, rr * 0.03), color: 0xc99bff, alpha: 0.7 * a });
      }
    };
    await tw(0.26, (ez, n) => {
      e.orb(q.x, q.y, 1, 1, 1, e.R0 * (1 + 0.1 * ez));
      gSet(dark, q.x, q.y, e.R0 * 3.8 * ez, e.R0 * 3.8 * ez, 0.7 * ez);
      drawSwirl(q.x, q.y, e.R0 * (0.6 + 0.8 * ez), n, ez);
      e.suck(4, 3.2);
    }, { e: "out" });
    flash(0xe6ccff, 0.5, 0.16); shake(24, 0.55);
    ringL(fxL, q.x, q.y, 0xe6c8ff, sz * 0.8, sz * 5.2, 0.5, 1);
    const T2 = Math.min(0.54, Math.max(0.34, e.dist / 2100));
    if (!paOn) SND.purpleLaunch(T2);
    await tw(T2, (ez, n) => {
      const p = e.at(ez);
      e.orb(p.x, p.y, 1, 1.15, 1);
      gSet(dark, p.x, p.y, e.R0 * 3.8, e.R0 * 3.8, 0.7 * (1 - n * 0.4));
      drawSwirl(p.x, p.y, e.R0 * 1.4, n * 3 + 1, 1 - n * 0.3);
      for (let i = 0; i < 4; i++) { const a = rnd(0, 6.28), rr = sz * rnd(1.8, 3.2); spark(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr, -Math.cos(a) * rr * 1.6, -Math.sin(a) * rr * 1.6, 0.4, 0.08, 0xc99bff, 0, { layer: fxL }); }
      if (n > 0.1 && Math.random() < 0.3) discL(fxL, p.x, p.y, ang, 0x9d4dff, sz * 0.5, sz * 2.4, 0.4, 0.7, 0.3);
      e.pass(p.x, p.y);
      if (n > 0.05) shake(8, 0.06);
    }, { e: "in2" });
    [dark, swirl, swirlA].forEach(s => { if (!s.destroyed) s.destroy(); });
  }

  async function cutscenePurple(m, white, ctx) {
    if (!(await stage())) return;
    const qr = ctx.rect(m.from), q = center(qr), sz = qr.w, line = ctx.line || [], bb = boardBox(ctx);
    const lastSq = line.length ? line[line.length - 1] : -1;
    const lastC = lastSq >= 0 ? center(ctx.rect(lastSq)) : q;
    let dx = lastC.x - q.x, dy = lastC.y - q.y;
    const dl = Math.hypot(dx, dy) || 1;
    dx /= dl; dy /= dl;
    let blocked = false;
    if (lastSq >= 0) { const nf = ctx.FILE(lastSq) + (m.dx || 0), nr = ctx.RANK(lastSq) + (m.dy || 0); blocked = nf >= 0 && nf <= 7 && nr >= 0 && nr <= 7; }
    const E = blocked ? lastC : { x: lastC.x + dx * sz * 12, y: lastC.y + dy * sz * 12 };
    const dist = Math.hypot(E.x - q.x, E.y - q.y);
    const nx = -dy, ny = dx;
    await loadOrb();
    const art = (window.ICPIECES || {})[(white ? "w" : "b") + "q"] || "";
    const ov = dom("pfx-pv", "<div class='st'><video muted playsinline preload='auto'><source src='" + PV.mp4 + "' type='video/mp4'><source src='" + PV.webm + "' type='video/webm'></video><img class='qn' alt='' src='" + art + "'></div>");
    const vid = ov.querySelector("video"), qn = ov.querySelector(".qn");
    let vOk = ctx.world !== false && !document.hidden;
    try { vid.muted = true; vid.defaultMuted = true; vid.playsInline = true; vid.setAttribute("webkit-playsinline", ""); vid.controls = false; vid.disablePictureInPicture = true; } catch (e) {}
    if (vOk) {
      await new Promise(res => {
        let done = false;
        const fin = () => { if (!done) { done = true; res(); } };
        if (vid.readyState >= 3) return fin();
        ["canplay", "canplaythrough", "loadeddata"].forEach(n => vid.addEventListener(n, () => { if (vid.readyState >= 3) fin(); }));
        vid.addEventListener("error", () => { vOk = false; fin(); }, { once: true });
        vid.querySelectorAll("source").forEach(x => x.addEventListener("error", () => { if (vid.networkState === 3) { vOk = false; fin(); } }));
        try { vid.load(); } catch (e) {}
        setTimeout(fin, 5000);
      });
      if (vid.readyState < 2) vOk = false;
    }
    let skipV = false, audio = null;
    if (vOk) await loadPA();
    if (vOk) {
      requestAnimationFrame(() => ov.classList.add("on"));
      await wait(0.45);
      let started = false;
      const startedP = new Promise(res => { vid.addEventListener("playing", () => { started = true; res(); }, { once: true }); });
      let pr = null;
      try { pr = vid.play(); } catch (e) { skipV = true; }
      if (pr && pr.catch) pr.catch(() => { skipV = true; });
      await Promise.race([startedP, new Promise(res => setTimeout(res, 3500))]);
      if (!started || skipV) { skipV = true; try { vid.pause(); } catch (e) {} }
      if (!skipV) {
        audio = playPA();
        if (!audio) SND.pvSeq();
        const cues = [
          [0.3, () => qn.classList.add("on")],
          [4.5, () => { qn.classList.remove("on"); qn.classList.add("gone"); }]
        ];
        let ci = 0;
        const dur = isFinite(vid.duration) && vid.duration > 1 ? vid.duration : 12.9;
        await new Promise(res => {
          let fin = false;
          const done = () => { if (!fin) { fin = true; res(); } };
          const tick = () => {
            if (fin) return;
            const t = vid.currentTime;
            while (ci < cues.length && t >= cues[ci][0]) { try { cues[ci][1](); } catch (e) {} ci++; }
            if (vid.ended || t >= dur - 0.03) return done();
            requestAnimationFrame(tick);
          };
          vid.addEventListener("ended", done, { once: true });
          vid.addEventListener("error", done, { once: true });
          requestAnimationFrame(tick);
          setTimeout(done, (dur + 3) * 1000);
        });
        while (ci < cues.length) { try { cues[ci][1](); } catch (e) {} ci++; }
        await wait(2.0);
      }
    }
    if (!vOk || skipV) {
      try { vid.pause(); } catch (e) {}
      ov.remove(); qn.style.display = "none";
    }
    ov.classList.remove("on");
    later(() => { try { ov.remove(); } catch (e) {} }, 800);
    if (vOk && !skipV) await wait(0.45);
    begin();
    const lift = veil(0x04000a, 0.8, 0.01);
    const fxL = new PIXI.Container(); world.addChild(fxL);
    const po = mkPurpleOrb(fxL);
    const R0 = sz * 1.0;
    let T = 0, lastRp = 0;
    if (!audio) SND.purpleForm();
    const sh0 = mkShock(q.x, q.y, 36, 180, 900); if (sh0) addFilter("shock", sh0);
    await tw(0.28, (e, n) => {
      T += 0.016;
      po.set(q.x, q.y, R0 * (0.08 + 0.92 * e) + Math.sin(n * 30) * 1.5 * n, T, Math.min(1, n * 5), 0.016);
      for (let i = 0; i < 3; i++) { const a = rnd(0, 6.28), rr = sz * rnd(2.2, 3.6); spark(q.x + Math.cos(a) * rr, q.y + Math.sin(a) * rr, -Math.cos(a) * rr * 3, -Math.sin(a) * rr * 3, 0.32, 0.1, 0xc99bff, 0, { layer: fxL }); }
      if (n - lastRp > 0.5) { lastRp = n; ringL(fxL, q.x, q.y, 0xb36bff, sz * 3.2, sz * 0.8, 0.3, 0.9); }
    }, { e: "out" });
    lift();
    const env = mkEnv(ctx, m, q, E, dx, dy, sz, dist, line, blocked, fxL, po, R0, bb);
    env.T = T;
    await shotVoid(env);
    env.finish();
    if (blocked) {
      if (!audio) SND.purpleHit();
      flash(0xffffff, 0.8, 0.28); shake(22, 0.6);
      ringL(fxL, E.x, E.y, 0xe6c8ff, 10, sz * 5, 0.55, 1); ringL(fxL, E.x, E.y, 0xffffff, 8, sz * 3, 0.4, 0.8, 0.05);
      for (let k = 0; k < 30; k++) { const a = rnd(0, 6.28), v = rnd(200, 800); spark(E.x, E.y, Math.cos(a) * v, Math.sin(a) * v, 0.6, 0.16, 0xd9b6ff, 0, { layer: fxL }); }
      const sh1 = mkShock(E.x, E.y, 30, 160, 900); if (sh1) addFilter("shock2", sh1);
      await tw(0.3, (e2, n) => { po.set(E.x, E.y, R0 * (1 - e2 * 0.9), env.T, 1 - n, 0.016); }, { e: "in" });
    } else {
      shake(8, 0.3);
    }
    if (audio) audio.stop(10);
    po.kill();
    await wait(0.9);
    delete filt.shock; delete filt.shock2; world.filters = null;
    end();
  }

  async function cutsceneMahoraga(m, white, ctx) {
    if (document.hidden) return;
    prefetchMah();
    const vid = mhVid;
    if (!vid) return;
    mhVid = null;
    const ov = dom("pfx-mh", "<div class='sk'>Tap to skip</div>");
    ov.insertBefore(vid, ov.firstChild);
    let skipped = false, ended = false;
    const finish = () => { if (!ended) { ended = true; try { vid.pause(); } catch (e) {} } };
    ov.addEventListener("pointerdown", () => { skipped = true; finish(); });
    try { vid.currentTime = 0; } catch (e) {}
    vid.muted = muted();
    vid.controls = false;
    vid.disablePictureInPicture = true;
    requestAnimationFrame(() => ov.classList.add("on"));
    await wait(0.4);
    const ready = await new Promise(res => {
      let done = false;
      const fin = v => { if (!done) { done = true; res(v); } };
      if (vid.readyState >= 3) return fin(true);
      ["canplay", "canplaythrough", "loadeddata"].forEach(n => vid.addEventListener(n, () => { if (vid.readyState >= 3) fin(true); }));
      vid.addEventListener("error", () => fin(false), { once: true });
      try { vid.load(); } catch (e) {}
      setTimeout(() => fin(vid.readyState >= 2), 6000);
    });
    let started = false;
    if (ready && !skipped) {
      const startedP = new Promise(res => vid.addEventListener("playing", () => { started = true; res(); }, { once: true }));
      let pr = null;
      try { pr = vid.play(); } catch (e) { pr = null; }
      if (pr && pr.catch) {
        await pr.catch(async () => {
          vid.muted = true;
          try { await vid.play(); } catch (e) {}
        });
      }
      await Promise.race([startedP, new Promise(res => setTimeout(res, 3500))]);
    }
    if (started && !skipped) {
      await new Promise(res => {
        const done = () => res();
        vid.addEventListener("ended", done, { once: true });
        vid.addEventListener("error", done, { once: true });
        const chk = setInterval(() => { if (skipped || ended || vid.ended) { clearInterval(chk); done(); } }, 80);
        setTimeout(() => { clearInterval(chk); done(); }, ((isFinite(vid.duration) ? vid.duration : 27) + 4) * 1000);
      });
    }
    finish();
    ov.querySelector(".sk").style.display = "none";
    later(() => ov.classList.remove("on"), 150);
    later(() => { try { ov.remove(); } catch (e) {} }, 1500);
  }

  async function cutsceneBankai(m, white, ctx) {
    if (!(await stage())) return;
    const pr = ctx.rect(m.from), p = center(pr), sz = pr.w, bb = boardBox(ctx);
    const L = bb.x - bb.s / 2, Tp = bb.y - bb.s / 2, Rg = bb.x + bb.s / 2, Bt = bb.y + bb.s / 2;
    const tgt = m.to >= 0 ? center(ctx.rect(m.to)) : { x: p.x, y: Tp };
    begin();
    const fx = new PIXI.Container(); world.addChild(fx);
    const mk = new PIXI.Graphics(); mk.rect(L, Tp, bb.s, bb.s).fill(0xffffff); world.addChild(mk); fx.mask = mk;
    const dim = new PIXI.Graphics(); fx.addChild(dim);
    const H0 = p.y - Tp + sz * 0.5;
    const pillarY = p.y - H0 / 2 + sz * 0.5;
    const cr = new PIXI.Graphics(); cr.blendMode = "add"; fx.addChild(cr);
    const hz = sGlow(fx, 0x4a8cff), colO = sGlow(fx, 0x2a6bff), colM = sGlow(fx, 0x9fd0ff), colC = sGlow(fx, 0xffffff);
    [hz, colO, colM, colC].forEach(s => gSet(s, p.x, p.y, 1, 1, 0));
    const beam = new PIXI.Graphics(); beam.blendMode = "add"; fx.addChild(beam);
    const wf = new PIXI.Graphics(); fx.addChild(wf);
    const rd = sGlow(fx, 0xff1a1a);
    gSet(rd, p.x, p.y, 1, 1, 0);
    const blk = new PIXI.Graphics(); fx.addChild(blk);
    const top = new PIXI.Graphics(); top.blendMode = "add"; fx.addChild(top);
    const cracks = [];
    for (let i = 0; i < 9; i++) {
      let a = i * Math.PI * 2 / 9 + rnd(-0.2, 0.2), x = 0, y = 0;
      const pts = [[0, 0]];
      for (let k = 0; k < 9; k++) { a += rnd(-0.45, 0.45); const l = sz * rnd(0.45, 0.85); x += Math.cos(a) * l; y += Math.sin(a) * l; pts.push([x, y]); }
      cracks.push(pts);
    }
    SND.bankaiBuild(2.6);
    let lastRg = 0, lastShk = 0, fi = 0, fl = 0;
    const fT = [0.5, 0.72, 0.86, 0.94];
    await tw(2.6, (e, n) => {
      const t = n * 2.6;
      dim.clear(); dim.rect(L, Tp, bb.s, bb.s).fill({ color: 0x000000, alpha: 0.66 * Math.min(1, n * 5) });
      cr.clear();
      cracks.forEach(pts => {
        const cnt = Math.max(1, Math.floor(Math.min(1, n * 1.4) * (pts.length - 1)));
        const draw = () => { cr.moveTo(p.x, p.y); for (let k = 1; k <= cnt; k++) cr.lineTo(p.x + pts[k][0], p.y + pts[k][1]); };
        draw(); cr.stroke({ width: 10 + 6 * n, color: 0x2a6bff, alpha: 0.2 + 0.2 * n });
        draw(); cr.stroke({ width: 4, color: 0x9fd0ff, alpha: 0.55 + 0.4 * n });
        draw(); cr.stroke({ width: 1.6, color: 0xffffff, alpha: 0.95 });
      });
      const pulse2 = 0.7 + 0.3 * Math.sin(t * (6 + 14 * n));
      gSet(hz, p.x, p.y, sz * (0.9 + 1.5 * n), sz * (0.9 + 1.5 * n), (0.35 + 0.55 * n) * pulse2);
      gSet(colO, p.x, pillarY, sz * (0.12 + 0.55 * n * n), H0 * 0.5, 0.3 + 0.5 * n);
      gSet(colM, p.x, pillarY, sz * (0.07 + 0.3 * n * n), H0 * 0.5, 0.5 + 0.4 * n);
      gSet(colC, p.x, pillarY, sz * (0.025 + 0.12 * n * n), H0 * 0.5, 0.7 + 0.3 * n);
      const cnt2 = 2 + Math.floor(n * 5);
      for (let i = 0; i < cnt2; i++) { const a = rnd(0, 6.28), rr = sz * rnd(2, 4.2); spark(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr, -Math.cos(a) * rr * 3.2, -Math.sin(a) * rr * 3.2, 0.34, 0.1, i % 3 ? 0x9fd0ff : 0xffffff, 0, { layer: fx }); }
      const gap = 0.42 - 0.28 * n;
      if (n - lastRg > gap) { lastRg = n; ringL(fx, p.x, p.y, 0xbfe0ff, sz * 3.6, sz * 0.5, 0.45, 0.95); }
      if (fi < fT.length && n >= fT[fi]) { fi++; fl = 0.55; }
      if (fl > 0) { cr.rect(L, Tp, bb.s, bb.s).fill({ color: 0xcfe6ff, alpha: fl }); fl = Math.max(0, fl - 0.05); }
      if (n - lastShk > 0.1) { lastShk = n; shake(1.5 + n * 7, 0.2); }
    }, { e: "lin" });
    SND.bankai();
    cr.clear();
    invFlash(70);
    shake(28, 1.0);
    const bf = new PIXI.Graphics(); fx.addChild(bf);
    bf.rect(L, Tp, bb.s, bb.s).fill({ color: 0xffffff, alpha: 1 });
    const shk = mkShock(p.x, p.y, 38, 220, 1000); if (shk) addFilter("shock", shk);
    ringL(fx, p.x, p.y, 0xffffff, sz * 0.5, sz * 6, 0.7, 1);
    ringL(fx, p.x, p.y, 0x8fc8ff, sz * 0.4, sz * 4.4, 0.6, 0.9, 0.06);
    ringL(fx, p.x, p.y, 0x4a8cff, sz * 0.4, sz * 3, 0.5, 0.8, 0.12, 0.38);
    const sp = [];
    let lastWf = 0;
    await tw(1.2, (e, n) => {
      const t = n * 1.2;
      bf.alpha = Math.max(0, 1 - n * 5);
      const grow = Math.min(1, t / 0.12), wob = 1 + 0.08 * Math.sin(t * 26);
      gSet(hz, p.x, p.y, sz * 3.2, sz * 3.2, 0.85 * (1 - n * 0.3));
      gSet(colO, p.x, pillarY, sz * 2.3 * wob, H0 * 0.5 * grow, 0.95);
      gSet(colM, p.x, pillarY, sz * 1.25 * wob, H0 * 0.5 * grow, 1);
      gSet(colC, p.x, pillarY, sz * 0.55, H0 * 0.5 * grow, 1);
      beam.clear();
      { const hy = p.y - H0 * grow, ww = sz * (0.5 + 0.06 * Math.sin(t * 40)); beam.rect(p.x - ww * 1.5, hy, ww * 3, p.y - hy).fill({ color: 0x8fc8ff, alpha: 0.55 }); beam.rect(p.x - ww, hy, ww * 2, p.y - hy).fill({ color: 0xdff0ff, alpha: 0.9 }); beam.rect(p.x - ww * 0.45, hy, ww * 0.9, p.y - hy).fill({ color: 0xffffff, alpha: 1 }); }
      dim.clear(); dim.rect(L, Tp, bb.s, bb.s).fill({ color: 0x000000, alpha: 0.5 });
      wf.clear();
      if (n - lastWf > 0.04) { lastWf = n; for (let i = 0; i < 3; i++) { const yy = p.y - rnd(0, H0 * grow), xx = p.x + rnd(-0.9, 0.9) * sz; sp.push(1); spark(xx, yy, rnd(-30, 30), rnd(-900, -500), 0.5, 0.1, 0xeaf5ff, 0, { layer: fx }); } }
      for (let i = 0; i < 2; i++) { const yy = p.y - rnd(0, H0 * grow); zap(wf, p.x + rnd(-0.5, 0.5) * sz, yy, p.x + rnd(-1.1, 1.1) * sz, yy - rnd(0.3, 1) * sz, 0x9fd0ff, 1.8, 3, 0.2); }
      if (n < 0.7) ringL(fx, p.x, p.y + sz * 0.45, 0x9fd0ff, sz * 0.5, sz * 2.2, 0.35, 0.6, 0, 0.35);
    }, { e: "lin" });
    bf.destroy();
    wf.clear();
    delete filt.shock; world.filters = null;
    const fl2 = new PIXI.Graphics(); fx.addChild(fl2);
    const colP = (hf, w0, w1, ph, amp) => {
      const pts = [], n = 22, topY = p.y - H0 * hf;
      for (let i = 0; i <= n; i++) { const u = i / n, y = p.y - (p.y - topY) * u, w = w0 + (w1 - w0) * u + Math.sin(y * 0.035 + ph) * amp; pts.push(p.x + w, y); }
      for (let i = n; i >= 0; i--) { const u = i / n, y = p.y - (p.y - topY) * u, w = w0 + (w1 - w0) * u + Math.sin(y * 0.035 + ph + 2.4) * amp; pts.push(p.x - w, y); }
      return pts;
    };
    SND.boom(0.9);
    let lastRg2 = 0;
    await tw(1.5, (e, n) => {
      const t = n * 1.5;
      const k = Math.min(1, n / 0.22);
      const sh = n > 0.34 ? Math.min(1, (n - 0.34) / 0.66) : 0;
      const e2 = sh * sh * (3 - 2 * sh);
      const hh = (1 - e2 * 0.93);
      const a = 1 - k;
      gSet(hz, p.x, p.y, sz * 3.2, sz * 3.2, 0.85 * a);
      gSet(colO, p.x, pillarY, sz * 2.3, H0 * 0.5, 0.95 * a); gSet(colM, p.x, pillarY, sz * 1.25, H0 * 0.5, a); gSet(colC, p.x, pillarY, sz * 0.55, H0 * 0.5, a); beam.alpha = a;
      gSet(rd, p.x, p.y - H0 * hh / 2 + sz * 0.3, sz * (0.95 - 0.25 * e2), H0 * hh * 0.5 + sz * 0.5, 0.85 * k);
      blk.clear(); top.clear();
      const nT = 11, wall = sz * (0.62 - 0.22 * e2), hmax = H0 * hh;
      const fps = [];
      for (let i = 0; i < nT; i++) {
        const u = i / (nT - 1) * 2 - 1, wv = Math.sin(t * 7 + i * 1.7), hgt = hmax * (0.62 + 0.38 * (1 - Math.abs(u) * 0.55)) * (0.9 + 0.1 * wv), bw = sz * 0.3 * (1 - e2 * 0.3);
        const x0 = p.x + u * wall, y0 = p.y + sz * 0.15;
        const sway = wv * sz * 0.18 + u * sz * 0.12;
        const fp = [x0 - bw, y0, x0 - bw * 1.1 + sway * 0.3, y0 - hgt * 0.4, x0 - bw * 0.35 + sway * 0.7, y0 - hgt * 0.75, x0 + sway, y0 - hgt, x0 + bw * 0.35 + sway * 0.7, y0 - hgt * 0.72, x0 + bw * 1.1 + sway * 0.3, y0 - hgt * 0.38, x0 + bw, y0];
        fps.push(fp);
      }
      fps.forEach(fp => blk.poly(fp).stroke({ width: 7, color: 0xff2a2a, alpha: k }));
      fps.forEach(fp => blk.poly(fp).fill({ color: 0x040106, alpha: Math.min(1, k * 1.3) }));
      if (Math.random() < 0.9) spark(p.x + rnd(-0.5, 0.5) * sz, p.y - rnd(0, H0 * hh * 0.8), rnd(-40, 40), rnd(-500, -200), 0.6, 0.12, Math.random() < 0.6 ? 0xff3a3a : 0x4a8cff, 0, { layer: fx });
      if (n - lastRg2 > 0.3) { lastRg2 = n; ringL(fx, p.x, p.y + sz * 0.4, 0xff2a2a, sz * 0.5, sz * 2.4, 0.4, 0.8, 0, 0.35); }
      if (n < 0.5) shake(6, 0.1);
      const ad = Math.max(0, (n - 0.4) / 0.6);
      dim.clear(); dim.rect(L, Tp, bb.s, bb.s).fill({ color: 0x000000, alpha: 0.5 + 0.1 * ad });
    }, { e: "lin" });
    blk.clear(); top.clear();
    const aura = new PIXI.Graphics(); fx.addChild(aura);
    const dirx = tgt.x - p.x, diry = tgt.y - p.y, dist = Math.hypot(dirx, diry) || 1, ca = Math.atan2(diry, dirx);
    const cc = new PIXI.Container(); fx.addChild(cc);
    const cgl = sGlow(cc, 0xff1a1a); gSet(cgl, 0, 0, sz * 1.6, sz * 1.6, 0.8);
    const cg = new PIXI.Graphics(); cc.addChild(cg);
    const Rr = sz * 0.85, A = 1.91, B = 1.447, pts = [];
    for (let i = 0; i <= 24; i++) { const a2 = -A + 2 * A * i / 24; pts.push(Math.cos(a2) * Rr, Math.sin(a2) * Rr); }
    for (let i = 0; i <= 24; i++) { const b2 = B - 2 * B * i / 24; pts.push(-0.45 * Rr + Math.cos(b2) * 0.95 * Rr, Math.sin(b2) * 0.95 * Rr); }
    cg.poly(pts, true).fill(0x030104); cg.poly(pts, true).stroke({ width: 4, color: 0xff2a2a }); cg.poly(pts.map(v => v * 1.1), true).stroke({ width: 1.6, color: 0xffd0c8, alpha: 0.7 });
    cc.rotation = ca; cc.x = p.x; cc.y = p.y; cc.alpha = 0;
    let cast = 0;
    const T3 = Math.min(0.32, 0.16 + dist / 3200);
    SND.boom(0.8);
    await tw(0.5, (e, n) => {
      aura.clear(); cast += 0.12;
      const a = 1;
      gSet(rd, p.x, p.y - sz * 0.35, sz * 1.15, sz * 1.1, 0.8 * a);
      for (let i = 0; i < 7; i++) {
        const b = cast * 0.7 + i * Math.PI * 2 / 7, wob = Math.sin(cast * 1.3 + i * 2) * 0.5 + 0.5, hgt = sz * (0.8 + 0.7 * wob);
        const x0 = p.x + Math.cos(b) * sz * 0.34, y0 = p.y + Math.sin(b) * sz * 0.16 + sz * 0.1;
        const pp = [x0 - sz * 0.13, y0, x0 - sz * 0.2 + Math.sin(cast + i) * sz * 0.1, y0 - hgt * 0.55, x0 + Math.sin(cast * 1.4 + i) * sz * 0.12, y0 - hgt, x0 + sz * 0.17, y0 - hgt * 0.5, x0 + sz * 0.13, y0];
        aura.poly(pp).fill({ color: 0x040106, alpha: 0.96 }); aura.poly(pp).stroke({ width: 3, color: 0xff2a2a, alpha: 0.95 });
      }
      if (Math.random() < 0.8) spark(p.x + rnd(-0.5, 0.5) * sz, p.y - rnd(0, sz), rnd(-30, 30), rnd(-260, -120), 0.6, 0.1, 0xff3a3a, 0, { layer: fx });
      cc.alpha = n > 0.8 ? 1 : 0; cc.x = p.x; cc.y = p.y; cc.scale.set(0.7);
    }, { e: "lin" });
    cc.alpha = 1;
    shake(10, 0.2);
    await tw(T3, (e, n) => { cc.x = p.x + dirx * e; cc.y = p.y + diry * e; cc.scale.set(0.7 + 0.5 * e); aura.alpha = 1 - n; gSet(rd, p.x, p.y - sz * 0.35, sz * 1.15, sz * 1.1, 0.8 * (1 - n)); }, { e: "in2" });
    cc.destroy({ children: true });
    flash(0xffe6e0, 0.0, 0.1);
    ringL(fx, tgt.x, tgt.y, 0xff2a2a, sz * 0.3, sz * 2.4, 0.4, 1); ringL(fx, tgt.x, tgt.y, 0xffffff, sz * 0.2, sz * 1.5, 0.3, 0.9, 0.03);
    for (let k = 0; k < 22; k++) { const a = rnd(0, 6.28), v = rnd(200, 650); spark(tgt.x, tgt.y, Math.cos(a) * v, Math.sin(a) * v, 0.55, 0.15, k % 3 ? 0xff3a3a : 0xffffff, 0, { layer: fx }); }
    const sh2 = mkShock(tgt.x, tgt.y, 26, 150, 900); if (sh2) addFilter("shock", sh2);
    shake(16, 0.45);
    await tw(0.6, (e, n) => { dim.clear(); dim.rect(L, Tp, bb.s, bb.s).fill({ color: 0x000000, alpha: 0.6 * (1 - n) }); }, { e: "lin" });
    delete filt.shock; world.filters = null;
    await wait(0.15);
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
    init().then(ok => ok ? loadImgs().then(() => ok) : ok).then(ok => {
      if (!ok) return;
      const pw = m && m.pw;
      let any = false, began = false;
      const bg = () => { if (!began) { began = true; begin(); clip(ctx); } };
      const at = s => center(ctx.rect(s));
      try {
        if (pw === "spearhead" || pw === "hypergamy" || pw === "cannon") {
          bg(); any = true;
        } else if (pw === "bankai") {
          const a = at(m.from), b = at(m.to), w0 = ctx.rect(m.to).w; bg(); any = true; SND.swish();
          flash(0x8fdcff, 0.38, 0.4);
          pulse(b.x, b.y, 0x2f86ff, w0 * 7 / 256, 0.95, 0.7);
          pulse(b.x, b.y, 0xd6f6ff, w0 * 3 / 256, 0.95, 0.4);
          streak(a.x, a.y, b.x, b.y, 0x6fc4ff, w0 * 0.34, 0.26);
          burst(a.x, a.y, 14, 0xdff0ff, w0 * 4, 0.5, 0.1, 0);
          burst(b.x, b.y, 30, 0x9fe0ff, w0 * 7, 0.6, 0.1, 0);
          ring(b.x, b.y, 0xe4f9ff, w0 * 0.4, w0 * 4.6, 0.55, 0.9);
          ring(b.x, b.y, 0x3ea6ff, w0 * 0.3, w0 * 6.5, 0.8, 0.75, 0.08);
          for (let k = 0; k < 40; k++) { const r0 = rnd(0, w0 * 1.1), an = rnd(0, 6.28); spark(b.x + Math.cos(an) * r0, b.y + Math.sin(an) * r0, rnd(-30, 30), rnd(-70, -190), rnd(0.8, 1.6), rnd(0.03, 0.07), k % 3 ? 0xaee6ff : 0xffffff, 0); }
          shake(6, 0.28);
        } else if (pw === "advance") {
          bg(); any = true; SND.march();
          info.moved.forEach((mm, i) => { const b = at(mm.to); for (let k = 0; k < 3; k++) spark(b.x + rnd(-8, 8), b.y + 10, 0, -240 - k * 40, 0.55, 0.45, 0x8ac24a, 0); ring(b.x, b.y, 0x8ac24a, 6, ctx.rect(mm.to).w * 0.9, 0.4, 0.8, i * 0.03); });
        } else if (pw === "decree") {
          const a = at(m.from); bg(); any = true; SND.horn();
          pulse(a.x, a.y, 0xffffff, 3.5, 0.8, 0.6); ring(a.x, a.y, 0xffffff, 10, ctx.rect(m.from).w * 4, 0.7, 1);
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
        } else if (pw === "airdrop") {
          bg(); any = true; info.removed = info.removed || [];
          [m.to, m.to2].forEach((sq, i) => {
            if (sq === undefined || sq < 0) return;
            const b = at(sq), w0 = ctx.rect(sq).w, r = imgSprite("radio", w0 * 0.78);
            if (!r) return;
            r.alpha = 0; r.rotation = -0.24;
            tw(0.34, (e, n) => { r.x = b.x; r.y = b.y - (1 - e) * w0 * 4.5; r.alpha = Math.min(1, n * 5); r.rotation = -0.24 + (1 - e) * 0.9; }, { e: "in", delay: i * 0.12 })
              .then(() => { ring(b.x, b.y, 0x9fdcff, 6, w0 * 1.5, 0.45, 0.9); burst(b.x, b.y, 12, 0xdfeeff, 200, 0.4, 0.3, 80); shake(4, 0.15); return tw(0.18, (e, n) => { r.alpha = 1 - n; }, { e: "lin" }); })
              .then(() => { if (!r.destroyed) r.destroy(); });
          });
        }
        fxs.forEach(f => {
          if (f.t === "drop") {
            const b = at(f.sq), sz = ctx.rect(f.sq).w; bg(); any = true; SND.drop();
            const g = new PIXI.Graphics(); world.addChild(g); g.blendMode = "add";
            tw(0.4, (e, n) => { g.clear(); g.rect(b.x - sz * 0.35, 0, sz * 0.7, b.y * Math.min(1, e * 1.5)).fill({ color: 0xbfe3ff, alpha: 0.8 * (1 - n * n) }); }, { e: "in" });
            setTimeout(() => { ring(b.x, b.y, 0xbfe3ff, 10, sz * 2.4, 0.5, 1); burst(b.x, b.y, 26, 0xdfeeff, 340, 0.7, 0.4, 160); pulse(b.x, b.y, 0xffffff, 3, 0.9, 0.5); shake(9, 0.35); }, 330);
          } else if (f.t === "hydra") {
            const b = at(f.sq), sz = ctx.rect(f.sq).w; bg(); any = true; SND.grow();
            ring(b.x, b.y, 0x5ee09a, 6, sz * 1.8, 0.6, 1); burst(b.x, b.y, 22, 0x5ee09a, 240, 0.7, 0.36, -80);
            for (let i = 0; i < 3; i++) spark(b.x + rnd(-sz * 0.3, sz * 0.3), b.y + sz * 0.3, 0, -rnd(150, 280), 0.8, 0.4, 0x8cf5b8, 0);
          } else if (f.t === "guilt") {
            const b = at(f.sq), sz = ctx.rect(f.sq).w; bg(); any = true; SND.chains();
            ring(b.x, b.y, 0x9fdcff, 8, sz * 1.6, 0.6, 1);
            for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; streak(b.x + Math.cos(a) * sz * 1.3, b.y + Math.sin(a) * sz * 1.3, b.x, b.y, 0xbfe9ff, 6, 0.35, {}); }
            burst(b.x, b.y, 18, 0xbfe9ff, 200, 0.7, 0.3, 40);
          } else if (f.t === "tower" || f.t === "ele") {
            const cs = f.t === "tower" ? f.cells : [f.o, f.o + 1, f.o + 8, f.o + 9];
            const pts = cs.map(q => at(q)), cx = pts.reduce((n, p) => n + p.x, 0) / 4, cy = pts.reduce((n, p) => n + p.y, 0) / 4, sz = ctx.rect(cs[0]).w;
            bg(); any = true; f.t === "tower" ? SND.clang() : SND.stomp();
            ring(cx, cy, f.t === "tower" ? 0xdfe8ff : 0xd9c9a0, 8, sz * 3.2, 0.6, 1); ring(cx, cy, 0xffffff, 6, sz * 2.2, 0.45, 0.8, 0.08);
            burst(cx, cy, 30, f.t === "tower" ? 0xcfd8f0 : 0xb8a888, 300, 0.8, 0.4, 140);
            shake(f.t === "tower" ? 9 : 7, 0.35);
          } else if (f.t === "towerend") {
            const pts = f.cells.map(q => at(q)), cx = pts.reduce((n, p) => n + p.x, 0) / 4, cy = pts.reduce((n, p) => n + p.y, 0) / 4, sz = ctx.rect(f.cells[0]).w;
            bg(); any = true; SND.hit(0.5);
            burst(cx, cy, 24, 0xb9bfd0, 260, 0.7, 0.4, 160); ring(cx, cy, 0xffffff, 8, sz * 2.4, 0.4, 0.7);
          } else if (f.t === "mahsummon") {
            const b = at(f.sq), sz = ctx.rect(f.sq).w;
            bg(); any = true; SND.drain();
            flash(0x2a1a4a, 0.5, 0.5);
            pulse(b.x, b.y, 0x8a5cff, sz * 5 / 128, 0.9, 0.9); ring(b.x, b.y, 0xc6a8ff, 8, sz * 4.5, 0.8, 1); ring(b.x, b.y, 0x6a3cff, 6, sz * 3, 0.6, 0.8, 0.1);
            burst(b.x, b.y, 40, 0xb18cff, 300, 0.9, 0.4, -60); shake(10, 0.45);
          } else if (f.t === "snailspawn") {
            const b = at(f.sq), sz = ctx.rect(f.sq).w;
            bg(); any = true; SND.grow();
            ring(b.x, b.y, 0x8fe08a, 6, sz * 1.8, 0.6, 1); burst(b.x, b.y, 18, 0xbff5b0, 200, 0.7, 0.3, 40);
          } else if (f.t === "snaileat" || f.t === "snaildie") {
            const b = at(f.sq), sz = ctx.rect(f.sq).w;
            bg(); any = true; SND.hit(0.5);
            ring(b.x, b.y, 0xbff5b0, 6, sz * 2, 0.5, 1); burst(b.x, b.y, 22, 0x9fe08a, 240, 0.7, 0.3, 80);
          } else if (f.t === "thorns") {
            const b = at(f.sq), sz = ctx.rect(f.sq).w;
            bg(); any = true; SND.hit(0.7);
            for (let i = 0; i < 10; i++) { const an = i * Math.PI / 5; streak(b.x, b.y, b.x + Math.cos(an) * sz * 1.3, b.y + Math.sin(an) * sz * 1.3, 0xe86a8a, 5, 0.3, {}); }
            ring(b.x, b.y, 0xe86a8a, 6, sz * 1.8, 0.5, 1); burst(b.x, b.y, 20, 0xff9ab0, 260, 0.6, 0.3, 80);
          } else if (f.t === "vamp") {
            const q = info.to >= 0 ? at(info.to) : null;
            if (q) {
              bg(); any = true; SND.drain();
              ring(q.x, q.y, 0xd0203a, 8, ctx.rect(info.to).w * 1.8, 0.7, 1);
              for (let i = 0; i < 18; i++) { const a = Math.random() * Math.PI * 2, d = rnd(60, 120); spark(q.x + Math.cos(a) * d, q.y + Math.sin(a) * d, -Math.cos(a) * d * 2, -Math.sin(a) * d * 2, 0.5, 0.35, 0xd0203a, 0); }
              pulse(q.x, q.y, 0xd0203a, 2.4, 0.7, 0.7);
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
      } catch (e) {}
      if (began) setTimeout(end, 1600);
    });
  }

  function placeClock() {
    const b = document.getElementById("board");
    if (!b || !clockEl) return;
    const r = b.getBoundingClientRect(), sz = r.width * 0.46;
    clockEl.style.width = clockEl.style.height = sz + "px";
    clockEl.style.left = (r.left + r.width / 2 - sz / 2) + "px";
    clockEl.style.top = (r.top + r.height / 2 - sz / 2) + "px";
  }
  function ensureClock() {
    if (clockEl) return clockEl;
    let t = "";
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, c = Math.cos(a), s2 = Math.sin(a), big = i % 3 === 0; t += "<line x1='" + (50 + c * 38).toFixed(1) + "' y1='" + (50 + s2 * 38).toFixed(1) + "' x2='" + (50 + c * (big ? 30 : 34)).toFixed(1) + "' y2='" + (50 + s2 * (big ? 30 : 34)).toFixed(1) + "' stroke-width='" + (big ? 3 : 1.6) + "'/>"; }
    clockEl = dom("tsclock", "<svg viewBox='0 0 100 100' fill='none' stroke='#fff' stroke-linecap='round'><circle cx='50' cy='50' r='46' stroke-width='2.4'/><circle cx='50' cy='50' r='41' stroke-width='.8' opacity='.6'/>" + t + "<line class='h2' x1='50' y1='50' x2='50' y2='28' stroke-width='3.4'/><line class='h' x1='50' y1='56' x2='50' y2='10' stroke-width='2'/><circle cx='50' cy='50' r='2.6' fill='#fff'/></svg>");
    window.addEventListener("resize", placeClock);
    return clockEl;
  }
  function tsOutro() {
    const b = document.getElementById("board");
    if (!b || !enabled()) return;
    const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = Math.max(window.innerWidth, window.innerHeight);
    if (!muted()) SND.tsEnd();
    init().then(ok => {
      if (!ok) return;
      begin();
      ring(cx, cy, 0xffffff, R * 0.85, r.width * 0.08, 1.0, 0.9);
      ring(cx, cy, 0xdfe8df, R * 0.6, r.width * 0.05, 0.9, 0.7, 0.12);
      flash(0xffffff, 0.3, 0.7);
      setTimeout(end, 1500);
    });
  }
  function world_(on, quiet) {
    on = !!on;
    if (on === tsOn) return;
    tsOn = on;
    clearInterval(tsTimer); clearTimeout(clockOff);
    const c = ensureClock();
    if (on) {
      document.body.classList.add("ts");
      c.classList.remove("rev"); placeClock(); c.classList.add("on");
      const h = c.querySelector(".h"), h2 = c.querySelector(".h2");
      let n = 0;
      if (h) h.style.transform = "rotate(0deg)";
      if (h2) h2.style.transform = "rotate(0deg)";
      tsTimer = setInterval(() => {
        tsFlip ^= 1; n++; placeClock();
        if (h) h.style.transform = "rotate(" + (n * 30) + "deg)";
        if (h2) h2.style.transform = "rotate(" + (n * 2.5) + "deg)";
        if (enabled() && !muted()) { A(); if (ac) tickSnd(0.12, tsFlip); }
      }, 1000);
    } else {
      document.body.classList.remove("ts");
      if (quiet || !enabled()) { c.classList.remove("on", "rev"); return; }
      c.classList.add("rev"); tsOutro();
      clockOff = setTimeout(() => c.classList.remove("on", "rev"), 1100);
    }
  }

  function warm() { if (enabled()) init().then(ok => { if (ok) loadImgs(); }); }

  return {
    enabled, setEnabled, warm, warmPw(id) { if (enabled() && id === "purple") { prefetchPurple(); loadPA(); } else if (enabled() && id === "timestop") loadTW(); else if (enabled() && id === "mahoraga") prefetchMah(); }, post, world: world_,
    pre(m, white, ctx) {
      if (!enabled()) return Promise.resolve();
      const fn = m.pw === "timestop" ? cutsceneTimeStop : m.pw === "purple" ? cutscenePurple : m.pw === "mahoraga" ? cutsceneMahoraga : (m.pw === "spearhead" || m.pw === "hypergamy" || m.pw === "cannon") ? cutsceneStrike : null;
      if (!fn) return Promise.resolve();
      live = [];
      return Promise.race([fn(m, white, ctx), new Promise(r => setTimeout(r, 40000))]).catch(() => {}).then(() => { live = null; });
    },
    hasPre(id) { return enabled() && (id === "timestop" || id === "purple" || id === "mahoraga" || id === "spearhead" || id === "hypergamy" || id === "cannon"); }
  };
})();
