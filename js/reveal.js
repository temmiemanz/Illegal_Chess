window.ICReveal = (function () {
  const LV = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
  const SHAKE = [
    { hits: 9, g0: 600, g1: 90, amp: 4, leak: 0, rise: 0, zoom: 0, dust: 4, vol: 0.55 },
    { hits: 12, g0: 580, g1: 70, amp: 5.5, leak: 0, rise: 0, zoom: 0, dust: 5, vol: 0.65 },
    { hits: 16, g0: 560, g1: 55, amp: 7, leak: 1, rise: 1, zoom: 0, dust: 6, vol: 0.8 },
    { hits: 20, g0: 540, g1: 45, amp: 9, leak: 1, rise: 1, zoom: 1, dust: 8, vol: 0.95 },
    { hits: 26, g0: 520, g1: 38, amp: 12, leak: 2, rise: 2, zoom: 2, dust: 10, vol: 1.1 }
  ];

  const FX = [
    { px: 0 },
    { px: 1, ring: 1, sparks: 26, shake: 6, bloom: 0, shock: 0, split: 0, rays: 0, bolt: 0, glow: 0, again: 0, bars: 0, embers: 0, boom: 0.55 },
    { px: 1, ring: 2, sparks: 55, shake: 10, bloom: 0.5, shock: 0, split: 5, rays: 0, bolt: 0, glow: 0.2, again: 0, bars: 0, embers: 0, boom: 0.75 },
    { px: 1, ring: 3, sparks: 95, shake: 16, bloom: 0.7, shock: 1, split: 10, rays: 0.4, bolt: 5, glow: 0.28, again: 0, bars: 0, embers: 0, boom: 0.95 },
    { px: 1, ring: 3, sparks: 150, shake: 24, bloom: 0.95, shock: 1.6, split: 16, rays: 0.55, bolt: 9, glow: 0.34, again: 1, bars: 1, embers: 1, boom: 1.15 }
  ];

  let libP = null, ac = null, master = null, rev = null, nzb = null;
  let timers = [], anims = [], live = null;

  function muted() { try { return localStorage.getItem("ic_mute") === "1"; } catch (e) { return false; } }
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

  function audio() {
    if (muted()) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (ac) { if (ac.state === "suspended") ac.resume(); return ac; }
    ac = new AC();
    master = ac.createGain();
    master.gain.value = 0.85;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.2;
    master.connect(comp); comp.connect(ac.destination);
    const len = Math.floor(ac.sampleRate * 2.2), buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    rev = ac.createConvolver(); rev.buffer = buf;
    const rg = ac.createGain(); rg.gain.value = 0.32; rev.connect(rg); rg.connect(master);
    const nl = ac.sampleRate * 2; nzb = ac.createBuffer(1, nl, ac.sampleRate);
    const nd = nzb.getChannelData(0); for (let i = 0; i < nl; i++) nd[i] = Math.random() * 2 - 1;
    return ac;
  }
  function route(n, wet) { n.connect(master); if (wet) { const s = ac.createGain(); s.gain.value = wet; n.connect(s); s.connect(rev); } }
  function env(g, t, v, a, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function noise(t, dur, type, f, q, v, wet) {
    const s = ac.createBufferSource(); s.buffer = nzb; s.loop = true;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ac.createGain(); env(g, t, v, 0.003, dur);
    s.connect(fl); fl.connect(g); route(g, wet || 0); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  function knock(t, v, p) {
    p = p * (0.92 + Math.random() * 0.16);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(p * 1.5, t); o.frequency.exponentialRampToValueAtTime(p * 0.6, t + 0.08);
    env(g, t, v, 0.002, 0.12); o.connect(g); route(g, 0.12); o.start(t); o.stop(t + 0.16);
    noise(t, 0.05, "bandpass", p * 4.2, 7, v * 1.1, 0.1);
    noise(t, 0.02, "highpass", 2600, 0.7, v * 0.4, 0);
  }
  function thump(t, v, f) {
    f = f || 95;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.26);
    env(g, t, v, 0.004, 0.3); o.connect(g); route(g, 0.1); o.start(t); o.stop(t + 0.34);
    noise(t, 0.09, "lowpass", 260, 0.7, v * 0.55, 0);
  }
  function creak(t, dur, v) {
    const o = ac.createOscillator(), lf = ac.createOscillator(), ld = ac.createGain(), fl = ac.createBiquadFilter(), g = ac.createGain();
    o.type = "sawtooth"; o.frequency.setValueAtTime(150 + Math.random() * 60, t); o.frequency.linearRampToValueAtTime(95 + Math.random() * 40, t + dur);
    lf.frequency.value = 7 + Math.random() * 5; ld.gain.value = 9; lf.connect(ld); ld.connect(o.frequency);
    fl.type = "bandpass"; fl.frequency.setValueAtTime(380, t); fl.frequency.linearRampToValueAtTime(900, t + dur); fl.Q.value = 5;
    env(g, t, v, dur * 0.3, dur * 0.7); o.connect(fl); fl.connect(g); route(g, 0.15);
    o.start(t); lf.start(t); o.stop(t + dur + 0.05); lf.stop(t + dur + 0.05);
  }
  function riser(t, dur, v) {
    const o = ac.createOscillator(), o2 = ac.createOscillator(), fl = ac.createBiquadFilter(), g = ac.createGain();
    o.type = "sawtooth"; o2.type = "sawtooth";
    o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(640, t + dur);
    o2.frequency.setValueAtTime(70.8, t); o2.frequency.exponentialRampToValueAtTime(646, t + dur);
    fl.type = "lowpass"; fl.Q.value = 4; fl.frequency.setValueAtTime(260, t); fl.frequency.exponentialRampToValueAtTime(4800, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dur * 0.96); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(fl); o2.connect(fl); fl.connect(g); route(g, 0.2);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
    const s = ac.createBufferSource(); s.buffer = nzb; s.loop = true;
    const bf = ac.createBiquadFilter(); bf.type = "bandpass"; bf.Q.value = 1.2;
    bf.frequency.setValueAtTime(300, t); bf.frequency.exponentialRampToValueAtTime(7000, t + dur);
    const ng = ac.createGain(); ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(v * 0.8, t + dur * 0.96); ng.gain.linearRampToValueAtTime(0, t + dur);
    s.connect(bf); bf.connect(ng); route(ng, 0.15); s.start(t); s.stop(t + dur + 0.05);
  }
  function hum(t, dur, v) {
    const o = ac.createOscillator(), tr = ac.createOscillator(), td = ac.createGain(), m = ac.createGain(), g = ac.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(98, t); o.frequency.exponentialRampToValueAtTime(196, t + dur);
    tr.frequency.setValueAtTime(3, t); tr.frequency.exponentialRampToValueAtTime(16, t + dur);
    td.gain.value = 0.5; tr.connect(td); m.gain.value = 0.5; td.connect(m.gain);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.05);
    o.connect(m); m.connect(g); route(g, 0.2);
    o.start(t); tr.start(t); o.stop(t + dur + 0.1); tr.stop(t + dur + 0.1);
  }
  function impact(t, v) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(26, t + 0.9);
    env(g, t, v, 0.003, 1.1); o.connect(g); route(g, 0.25); o.start(t); o.stop(t + 1.2);
    noise(t, 0.5, "lowpass", 3200, 0.6, v * 0.7, 0.5);
    noise(t, 0.12, "highpass", 1200, 0.7, v * 0.5, 0.3);
    const o3 = ac.createOscillator(), g3 = ac.createGain();
    o3.type = "triangle"; o3.frequency.setValueAtTime(58, t); o3.frequency.exponentialRampToValueAtTime(40, t + 0.6);
    env(g3, t, v * 0.7, 0.01, 0.8); o3.connect(g3); route(g3, 0.1); o3.start(t); o3.stop(t + 0.9);
  }
  function shimmer(t, v) {
    [1, 1.5, 2, 3].forEach((m, i) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = "sine"; o.frequency.value = 660 * m;
      env(g, t + i * 0.05, v / (i + 1.4), 0.02, 1.2); o.connect(g); route(g, 0.6); o.start(t + i * 0.05); o.stop(t + i * 0.05 + 1.4);
    });
  }
  function zap(t, v) {
    const s = ac.createBufferSource(); s.buffer = nzb;
    const f = ac.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 2;
    f.frequency.setValueAtTime(5000, t); f.frequency.exponentialRampToValueAtTime(600, t + 0.25);
    const g = ac.createGain(); env(g, t, v, 0.002, 0.28);
    s.connect(f); f.connect(g); route(g, 0.2); s.start(t, Math.random()); s.stop(t + 0.35);
  }

  const PENT = [0, 3, 5, 7, 10];
  function tick(t, v, p) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "square"; o.frequency.setValueAtTime(p, t); o.frequency.exponentialRampToValueAtTime(p * 0.7, t + 0.025);
    env(g, t, v * 0.3, 0.001, 0.03); o.connect(g); route(g, 0.1); o.start(t); o.stop(t + 0.05);
    noise(t, 0.022, "bandpass", p * 1.6, 9, v, 0.05);
  }
  function arpNote(t, f, v) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "triangle"; o.frequency.value = f;
    env(g, t, v, 0.004, 0.12); o.connect(g); route(g, 0.3); o.start(t); o.stop(t + 0.18);
  }
  function bell(t, f, v, dur, wet) {
    [[1, 1], [2.76, 0.4], [5.4, 0.18]].forEach(pr => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = "sine"; o.frequency.value = f * pr[0];
      env(g, t, v * pr[1], 0.004, dur / Math.sqrt(pr[0])); o.connect(g); route(g, wet); o.start(t); o.stop(t + dur + 0.1);
    });
  }
  function sub(t, v, f0, f1, dur) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.8);
    env(g, t, v, 0.006, dur); o.connect(g); route(g, 0.12); o.start(t); o.stop(t + dur + 0.1);
  }
  function swell(t, dur, v) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(38, t); o.frequency.exponentialRampToValueAtTime(95, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dur * 0.95); g.gain.linearRampToValueAtTime(0, t + dur + 0.02);
    o.connect(g); route(g, 0.05); o.start(t); o.stop(t + dur + 0.05);
  }
  function sweep(t, dur, f0, f1, v, q, wet) {
    const s = ac.createBufferSource(); s.buffer = nzb; s.loop = true;
    const fl = ac.createBiquadFilter(); fl.type = "bandpass"; fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ac.createGain(); env(g, t, v, 0.004, dur);
    s.connect(fl); fl.connect(g); route(g, wet); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  function pad(t, notes, dur, v, cut, wet) {
    const fl = ac.createBiquadFilter(), g = ac.createGain();
    fl.type = "lowpass"; fl.Q.value = 1.2;
    fl.frequency.setValueAtTime(cut * 0.25, t); fl.frequency.exponentialRampToValueAtTime(cut, t + dur * 0.35);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dur * 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    fl.connect(g); route(g, wet);
    notes.forEach(f => [-7, 7].forEach(dt => {
      const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = dt;
      o.connect(fl); o.start(t); o.stop(t + dur + 0.05);
    }));
  }
  function choir(t, f, dur, v) {
    const g = ac.createGain(), lf = ac.createOscillator(), ld = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lf.frequency.value = 5.5; ld.gain.value = 14; lf.connect(ld);
    [[700, 6], [1150, 8], [2600, 10]].forEach(fm => {
      const bf = ac.createBiquadFilter(); bf.type = "bandpass"; bf.frequency.value = fm[0]; bf.Q.value = fm[1];
      bf.connect(g);
      [-9, 0, 9].forEach(dt => {
        const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = dt; ld.connect(o.detune);
        o.connect(bf); o.start(t); o.stop(t + dur + 0.05);
      });
    });
    lf.start(t); lf.stop(t + dur + 0.05);
    route(g, 0.45);
  }
  function glitter(t, n, span, v) {
    for (let i = 0; i < n; i++) {
      const o = ac.createOscillator(), g = ac.createGain(), tt = t + Math.random() * span;
      o.type = "sine"; o.frequency.value = 2200 + Math.random() * 4200;
      env(g, tt, v * (0.4 + Math.random() * 0.6), 0.003, 0.14 + Math.random() * 0.2); o.connect(g); route(g, 0.5); o.start(tt); o.stop(tt + 0.4);
    }
  }
  function cymbal(t, v, dur) {
    noise(t, dur, "highpass", 6500, 0.6, v, 0.4);
    noise(t, dur * 0.6, "bandpass", 9500, 1.2, v * 0.6, 0.3);
  }
  function stab(t, v) {
    noise(t, 0.12, "highpass", 1800, 0.7, v, 0.2);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.18);
    env(g, t, v, 0.002, 0.2); o.connect(g); route(g, 0.1); o.start(t); o.stop(t + 0.25);
  }
  function arp(t, base, steps, gap, v, dur, wet) {
    steps.forEach((st, i) => bell(t + i * gap, base * Math.pow(2, st / 12), v, dur, wet));
  }
  function revealSfx(t, lv) {
    sub(t, 0.8 + 0.06 * lv, 120, 26, 1 + 0.25 * lv);
    sweep(t, 0.55 + 0.18 * lv, 7000, 160, 0.5 + 0.1 * lv, 0.8, 0.5);
    noise(t, 0.03, "highpass", 2500, 0.7, 0.5, 0.1);
    if (lv === 0) bell(t + 0.02, 659.25, 0.1, 0.9, 0.4);
    if (lv === 1) {
      bell(t + 0.02, 659.25, 0.12, 1.2, 0.5); bell(t + 0.09, 987.77, 0.1, 1.2, 0.5);
      glitter(t + 0.1, 6, 0.6, 0.05);
    }
    if (lv === 2) {
      arp(t + 0.02, 659.25, [0, 4, 7, 12, 16], 0.07, 0.1, 1.6, 0.6);
      shimmer(t + 0.05, 0.05); glitter(t + 0.15, 10, 0.9, 0.05);
    }
    if (lv === 3) {
      arp(t + 0.02, 523.25, [0, 4, 7, 12, 16, 19, 24], 0.06, 0.11, 1.8, 0.6);
      pad(t, [261.63, 329.63, 392, 523.25], 2.2, 0.05, 2600, 0.5);
      zap(t + 0.02, 0.25); zap(t + 0.3, 0.15); glitter(t + 0.15, 16, 1.2, 0.06); cymbal(t, 0.22, 1.4);
    }
    if (lv === 4) {
      arp(t + 0.02, 440, [0, 4, 7, 12, 16, 19, 24, 28, 31], 0.055, 0.12, 2.2, 0.65);
      pad(t, [220, 329.63, 440, 659.25, 880], 3.4, 0.06, 3200, 0.55);
      choir(t + 0.05, 220, 3.2, 0.07); choir(t + 0.05, 329.63, 3.2, 0.045);
      cymbal(t, 0.32, 2.2); zap(t + 0.02, 0.3); zap(t + 0.25, 0.2); zap(t + 0.5, 0.2);
      glitter(t + 0.15, 28, 2, 0.07);
      sub(t + 0.52, 0.7, 100, 28, 1.2); noise(t + 0.52, 0.4, "lowpass", 3000, 0.6, 0.45, 0.4);
      bell(t + 0.52, 880, 0.12, 2.2, 0.6); bell(t + 0.52, 1318.51, 0.09, 2.2, 0.6);
    }
  }

  function later(ms, f) { timers.push(setTimeout(() => { if (live) f(); }, ms)); }
  function an(el, kf, o) { const a = el.animate(kf, Object.assign({ fill: "both" }, o)); anims.push(a); return a; }
  function clean(kf) { const seen = new Set(), out = []; kf.forEach(x => { const q = x.offset.toFixed(5); if (!seen.has(q)) { seen.add(q); out.push(x); } }); return out; }
  function piv(px, py, a, extra) { return "translate(" + px + "px," + py + "px) rotate(" + a + "deg) translate(" + (-px) + "px," + (-py) + "px)" + (extra || ""); }
  function seq(n, g0, g1, pw) { const t = []; let x = 0; for (let i = 0; i < n; i++) { t.push(x); const f = n > 1 ? i / (n - 1) : 0; x += g0 * Math.pow(g1 / g0, Math.pow(f, pw || 1)); } return { times: t, total: x }; }

  function dust(host, x, y, n, k) {
    for (let i = 0; i < n; i++) {
      const d = document.createElement("i"), s = 10 + Math.random() * 16 * k;
      d.className = "rvdust";
      d.style.cssText = "width:" + s + "px;height:" + s + "px;left:" + (x - s / 2) + "px;top:" + (y - s / 2) + "px";
      host.appendChild(d);
      const dx = (Math.random() - 0.5) * 110 * k, dy = -Math.random() * 50 * k - 6;
      const a = d.animate([{ opacity: 0.55, transform: "translate(0,0) scale(.5)" }, { opacity: 0, transform: "translate(" + dx + "px," + dy + "px) scale(1.9)" }], { duration: 520 + Math.random() * 320, easing: "ease-out", fill: "both" });
      a.onfinish = () => d.remove();
    }
  }

  function leakSvg(c) {
    const seams = "M77.5 60V150M100 60V150M122.5 60V150";
    const bars = "55,60 67,60 145,138 145,150 133,150 55,72 M145,60 133,60 55,138 55,150 67,150 145,72";
    return "<svg viewBox='0 0 200 200' style='width:100%;height:100%;overflow:visible'><defs><filter id='rvb1' x='-40%' y='-10%' width='180%' height='120%'><feGaussianBlur stdDeviation='2.2'/></filter><filter id='rvb2' x='-80%' y='-10%' width='260%' height='120%'><feGaussianBlur stdDeviation='6'/></filter>" +
      "<mask id='rvm' maskUnits='userSpaceOnUse' x='0' y='0' width='200' height='200'><rect x='55' y='60' width='90' height='90' fill='#fff'/><polygon points='55,60 67,60 145,138 145,150 133,150 55,72' fill='#000'/><polygon points='145,60 133,60 55,138 55,150 67,150 145,72' fill='#000'/></mask></defs>" +
      "<g mask='url(#rvm)'><g stroke='" + c + "' fill='none'><g filter='url(#rvb2)' stroke-width='7' opacity='.7'><path d='" + seams + "'/></g><g filter='url(#rvb1)' stroke-width='2.4'><path d='" + seams + "'/></g>" +
      "<g stroke='#fff' stroke-width='0.9' opacity='.85'><path d='" + seams + "'/></g></g></g></svg>";
  }

  function stop() {
    timers.forEach(clearTimeout); timers = [];
    anims.forEach(a => { try { a.cancel(); } catch (e) {} }); anims = [];
  }

  function makePx(host, c) {
    return loadLibs().then(ok => {
      if (!ok || !live) return null;
      const app = new PIXI.Application();
      return app.init({ resizeTo: host, backgroundAlpha: 0, antialias: true, resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true }).then(() => {
        if (!live) { try { app.destroy(true, { children: true, texture: true }); } catch (e) {} return null; }
        host.appendChild(app.canvas);
        const px = { app, c: parseInt(c.slice(1), 16), tw: [], parts: [], dead: false, embers: 0 };
        px.glow = glowTex(); px.ring = ringTex(); px.flare = flareTex();
        px.world = new PIXI.Container(); px.world.visible = false; app.stage.addChild(px.world);
        px.bg = new PIXI.Graphics(); px.world.addChild(px.bg);
        px.back = new PIXI.Container(); px.world.addChild(px.back);
        px.piece = new PIXI.Sprite(); px.piece.anchor.set(0.5); px.piece.visible = false; px.world.addChild(px.piece);
        px.fx = new PIXI.Container(); px.world.addChild(px.fx);
        app.ticker.add(tk => {
          if (px.dead) return;
          const dt = Math.min(0.05, tk.deltaMS / 1000);
          if (px.rays) px.rays.time += dt * 0.9;
          for (let i = px.tw.length - 1; i >= 0; i--) {
            const w = px.tw[i];
            w.t += dt;
            if (w.t < w.delay) continue;
            const n = Math.min(1, (w.t - w.delay) / w.dur);
            try { w.fn(ease(n, w.e), n); } catch (e) { px.tw.splice(i, 1); continue; }
            if (n >= 1) { px.tw.splice(i, 1); if (w.done) { try { w.done(); } catch (e) {} } }
          }
          for (let i = px.parts.length - 1; i >= 0; i--) {
            const p = px.parts[i];
            p.age += dt;
            const n = p.age / p.life;
            if (n >= 1 || p.s.destroyed) { if (!p.s.destroyed) p.s.destroy(); px.parts.splice(i, 1); continue; }
            p.vy += p.grav * dt; p.s.x += p.vx * dt; p.s.y += p.vy * dt;
            p.s.alpha = 1 - n * n; p.s.scale.set(p.size * (1 - n * 0.7));
          }
          if (px.embers > 0) {
            px.embers -= dt;
            if (Math.random() < 0.6) spark(px, Math.random() * app.screen.width, app.screen.height + 10, (Math.random() - 0.5) * 40, -90 - Math.random() * 120, 2.4 + Math.random() * 1.6, 0.08 + Math.random() * 0.12, px.c, -10);
          }
        });
        return px;
      }).catch(() => { try { app.destroy(true, { children: true, texture: true }); } catch (e) {} return null; });
    }).catch(() => null);
  }
  function ease(n, k) { return k === "out" ? 1 - Math.pow(1 - n, 3) : k === "in" ? n * n * n : n; }
  function tw(px, o) { px.tw.push(Object.assign({ t: 0, delay: 0, e: "out" }, o)); }
  function glowTex() { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.25, "rgba(255,255,255,.55)"); g.addColorStop(0.6, "rgba(255,255,255,.12)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return PIXI.Texture.from(c); }
  function ringTex() { const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"), g = x.createRadialGradient(128, 128, 90, 128, 128, 126); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.75, "rgba(255,255,255,.9)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return PIXI.Texture.from(c); }
  function flareTex() {
    const c = document.createElement("canvas"); c.width = 512; c.height = 64;
    const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 512, 0);
    g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.5, "rgba(255,255,255,1)"); g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.save(); x.translate(0, 32); x.scale(1, 0.12); x.translate(0, -32); x.fillRect(0, 0, 512, 64); x.restore();
    return PIXI.Texture.from(c);
  }
  function spark(px, x, y, vx, vy, life, size, col, grav) {
    const s = new PIXI.Sprite(px.glow);
    s.anchor.set(0.5); s.x = x; s.y = y; s.tint = col; s.blendMode = "add"; s.scale.set(size);
    px.fx.addChild(s);
    px.parts.push({ s, vx, vy, life, age: 0, size, grav: grav || 0 });
  }

  function fxFlash(px, W, H) {
    const f = new PIXI.Graphics(); f.rect(0, 0, W, H).fill(0xf2fbef); px.fx.addChild(f);
    tw(px, { dur: 0.5, fn: n => { f.alpha = 1 - n; }, done: () => f.destroy() });
  }
  function fxBloom(px, k, base) { tw(px, { dur: 0.9, fn: n => { px.bloom.bloomScale = base + 0.6 * k * (1 - n); px.bloom.brightness = 1 + 0.08 * k * (1 - n); } }); }
  function fxShock(px, k) {
    px.shock.centerX = px.cx; px.shock.centerY = px.cy; px.shock.time = 0; px.shock.amplitude = 26 * k;
    tw(px, { dur: 1.1, e: "none", fn: (n, r) => { px.shock.time = r * 1.1; px.shock.amplitude = 26 * k * (1 - Math.max(0, (r - 0.5) / 0.5)); }, done: () => { px.shock.amplitude = 0; } });
  }
  function fxSplit(px, k) { tw(px, { dur: 0.55, fn: n => { const a = (1 - n) * k; px.split.red = [-a, 0]; px.split.blue = [a, 0]; px.split.green = [0, a * 0.3]; } }); }
  function fxRays(px, k) { px.rays.alpha = 0; tw(px, { dur: 0.25, fn: n => { px.rays.alpha = n * k; } }); tw(px, { delay: 0.6, dur: 1.2, e: "in", fn: n => { px.rays.alpha = k * (1 - n); } }); }
  function fxSparks(px, n, k) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 250 + Math.random() * 900 * k;
      spark(px, px.cx, px.cy, Math.cos(a) * v, Math.sin(a) * v, 0.6 + Math.random() * 1.1, 0.12 + Math.random() * 0.34, Math.random() < 0.35 ? 0xffffff : px.c, 520);
    }
  }
  function fxRing(px, n, k) {
    for (let i = 0; i < n; i++) {
      const r = new PIXI.Sprite(px.ring);
      r.anchor.set(0.5); r.x = px.cx; r.y = px.cy; r.tint = i ? px.c : 0xffffff; r.blendMode = "add"; px.fx.addChild(r);
      tw(px, { delay: i * 0.12, dur: 0.9, fn: m => { r.scale.set(0.2 + m * (3.2 + i * 1.2) * k); r.alpha = (1 - m) * (0.9 - i * 0.2); }, done: () => r.destroy() });
    }
    const f = new PIXI.Sprite(px.flare);
    f.anchor.set(0.5); f.x = px.cx; f.y = px.cy; f.tint = px.c; f.blendMode = "add"; px.fx.addChild(f);
    tw(px, { dur: 0.8, fn: m => { f.scale.set((1 + m * 3) * k, 1 + m * 0.5); f.alpha = 1 - m; }, done: () => f.destroy() });
  }
  function fxBolt(px, n, W, H) {
    for (let b = 0; b < n; b++) {
      const a = Math.random() * Math.PI * 2, len = Math.min(W, H) * (0.3 + Math.random() * 0.3), g = new PIXI.Graphics(), pts = [[px.cx, px.cy]], seg = 14;
      for (let i = 1; i <= seg; i++) {
        const f = i / seg, j = (1 - f * 0.4) * 38;
        pts.push([px.cx + Math.cos(a) * len * f + (Math.random() - 0.5) * j, px.cy + Math.sin(a) * len * f + (Math.random() - 0.5) * j]);
      }
      const draw = (w, cc, al) => { g.moveTo(pts[0][0], pts[0][1]); pts.forEach(p => g.lineTo(p[0], p[1])); g.stroke({ width: w, color: cc, alpha: al, cap: "round", join: "round" }); };
      draw(9, px.c, 0.35); draw(4, px.c, 0.8); draw(1.6, 0xffffff, 1);
      g.blendMode = "add"; px.fx.addChild(g);
      tw(px, { delay: b * 0.03, dur: 0.32 + Math.random() * 0.2, e: "none", fn: (m, r) => { g.alpha = (Math.random() < 0.4 ? 0.35 : 1) * (1 - r); }, done: () => g.destroy() });
    }
  }
  function fxGlow(px, k) {
    const g = new PIXI.Sprite(px.glow);
    g.anchor.set(0.5); g.x = px.cx; g.y = px.cy; g.tint = px.c; g.blendMode = "add"; g.scale.set(0); px.back.addChild(g);
    tw(px, { dur: 0.6, fn: n => { g.scale.set(n * 3.2); g.alpha = k; }, done: () => { tw(px, { dur: 3, e: "none", fn: (n, r) => { g.alpha = k - r * k * 0.35 + Math.sin(r * 14) * 0.04; g.scale.set(3.2 + Math.sin(r * 10) * 0.15); } }); } });
  }
  function fxShake(px, k) {
    tw(px, { dur: 0.6, e: "none", fn: (n, r) => { const a = (1 - r) * k; px.world.x = (Math.random() - 0.5) * a; px.world.y = (Math.random() - 0.5) * a; }, done: () => { px.world.x = 0; px.world.y = 0; } });
  }
  function fxPiece(px, base) {
    px.piece.visible = true; px.piece.alpha = 0; px.piece.scale.set(base * 0.2);
    tw(px, { delay: 0.03, dur: 0.5, fn: n => { px.piece.alpha = Math.min(1, n * 3); px.piece.scale.set(base * (0.2 + 0.8 * n + (1 - n) * 0.45)); } });
  }

  function burst(px, cfg, W, H, again) {
    const k = again ? 1.2 : 1;
    fxRing(px, cfg.ring, k);
    fxSparks(px, Math.round(cfg.sparks * (again ? 0.6 : 1)), again ? 0.8 : 1);
    if (cfg.shock) fxShock(px, cfg.shock * k);
    if (cfg.split) fxSplit(px, cfg.split * k);
    if (cfg.bloom) fxBloom(px, cfg.bloom * k, 0.25);
    if (cfg.shake) fxShake(px, cfg.shake * k);
  }

  function play(o) {
    if (live) return;
    const lv = LV[o.rarity] == null ? 0 : LV[o.rarity];
    const sh = SHAKE[lv], fx = FX[lv], c = o.color || "#b1b1b1";
    const root = document.createElement("div");
    root.id = "rv"; root.className = "rv"; root.style.setProperty("--rc", c);
    const crate = (o.crate || "").replace(/<ellipse[^>]*>/, "");
    root.innerHTML = "<div class='rvfx'></div><div class='rvcam'><div class='rvg'><div class='rvcw'><i class='rvshd'></i><i class='rvdl'></i><div class='rvcr'>" + crate + "<div class='rvleak'></div></div></div></div></div>" +
      "<div class='rvsc'></div><div class='rvbar t'></div><div class='rvbar b'></div><div class='rvov'></div><button class='rvx' type='button'>Close</button>";
    document.body.appendChild(root);
    live = { root, closed: false };
    const q = s => root.querySelector(s);
    const cw = q(".rvcw"), cr = q(".rvcr"), dl = q(".rvdl"), cam = q(".rvcam"), leak = q(".rvleak"), shd = q(".rvshd"), ov = q(".rvov"), sc = q(".rvsc"), fxHost = q(".rvfx");
    const S = cw.getBoundingClientRect().width, u = S / 200;
    let px = null, pxReady = false;
    const a0 = audio();
    const t0 = a0 ? a0.currentTime + 0.05 : 0;

    function close() {
      if (!live) return;
      live = null;
      stop();
      if (px) { px.dead = true; try { px.app.destroy(true, { children: true, texture: true }); } catch (e) {} }
      root.remove();
      if (o.onClose) o.onClose();
    }
    q(".rvx").onclick = close;

    if (fx.px) makePx(fxHost, c).then(p => { if (!live) { if (p) { p.dead = true; try { p.app.destroy(true, { children: true, texture: true }); } catch (e) {} } return; } px = p; pxReady = true; });

    const n = sh.hits, sq = seq(n, sh.g0, sh.g1, 1), times = sq.times, total = sq.total, T = total + 520, lastGap = 250;
    const L = [35 * u, 170 * u], Rr = [165 * u, 170 * u];
    const kf = [{ offset: 0, transform: piv(0, 0, 0) }];
    times.forEach((tm, i) => {
      const f = n > 1 ? i / (n - 1) : 0, side = i % 2 === 0, gap = i < n - 1 ? times[i + 1] - tm : lastGap, ang = (3.5 + 8 * f * (sh.amp / 9)) * (gap < 90 ? 0.6 : 1) * (side ? -1 : 1), pv = side ? L : Rr;
      kf.push({ offset: tm / T, transform: piv(0, 0, 0) });
      kf.push({ offset: (tm + gap * 0.46) / T, transform: piv(pv[0], pv[1], ang), easing: "ease-in" });
      kf.push({ offset: (tm + gap * 0.62) / T, transform: piv(0, 0, 0, "scale(1.05,.94)") });
      kf.push({ offset: (tm + gap * 0.82) / T, transform: piv(0, 0, 0) });
    });
    kf.push({ offset: 1, transform: piv(0, 0, 0) });
    an(cr, clean(kf), { duration: T, easing: "linear" });

    if (sh.leak) {
      leak.innerHTML = leakSvg(c);
      const beats = Math.round(8 + 4 * sh.leak), pulses = [];
      for (let i = 0; i <= beats * 2; i++) { const f = Math.pow(i / (beats * 2), 1.1); pulses.push({ offset: Math.min(1, i / (beats * 2)), opacity: (i % 2 ? 0.35 : 1) * (0.1 + 0.9 * f) * (sh.leak === 1 ? 0.8 : 1) }); }
      an(leak, pulses, { duration: T, easing: "ease-out" });
      an(cr, [{ filter: "brightness(1)" }, { filter: "brightness(" + (1.1 + 0.06 * sh.leak) + ")" }], { duration: T, easing: "ease-in" });
    }
    if (sh.zoom) an(cam, [{ transform: "scale(1)" }, { transform: "scale(" + (1 + 0.06 * sh.zoom) + ")" }], { duration: T, easing: "ease-in" });

    const lead = total * 0.4;
    const wk = [{ opacity: 0 }, { opacity: 0, offset: 1 - lead / T }, { opacity: 0.35, offset: 1 - lead * 0.55 / T }, { opacity: 0.8, offset: 1 - lead * 0.2 / T }, { opacity: 1 }];
    an(ov, wk, { duration: T, easing: "ease-in" });
    if (lv === 4) {
      [T - 560, T - 280].forEach(ms => later(ms, () => an(ov, [{ opacity: 0.9, backgroundColor: "#fff" }, { opacity: 0 }], { duration: 150, fill: "none" })));
    }

    times.forEach((tm, i) => {
      const f = n > 1 ? i / (n - 1) : 0, gap = i < n - 1 ? times[i + 1] - tm : lastGap, side = i % 2 === 0, hitT = (tm + gap * 0.62) / 1000, upT = (tm + gap * 0.2) / 1000;
      if (a0) {
        if (gap >= 110) {
          if (lv >= 1 && i % 2 === 0 && f < 0.6) creak(t0 + upT, 0.22, 0.04 + 0.05 * f);
          thump(t0 + hitT, sh.vol * (0.4 + 0.55 * f), 100 - f * 25);
          knock(t0 + hitT + 0.005, 0.35 + 0.4 * f, 210 + f * 140);
        } else {
          tick(t0 + hitT, sh.vol * (0.3 + 0.45 * f), 900 + f * 2400);
          if (i % 2 === 0) thump(t0 + hitT, sh.vol * 0.3, 150);
        }
        const k = i - Math.floor(n * 0.3);
        if (lv >= 1 && k >= 0) arpNote(t0 + hitT + 0.004, 220 * Math.pow(2, (PENT[k % 5] + 12 * Math.min(4, Math.floor(k / 5))) / 12), (0.03 + 0.012 * lv) * (0.5 + f));
      }
      later(hitT * 1000, () => {
        if (gap < 110) return;
        dust(dl, side ? 158 * u : 42 * u, 172 * u, sh.dust / 2 + Math.round(sh.dust / 2 * f), 0.7 + f * 0.8);
        const a = f * sh.amp * 0.5;
        an(cam, [{ transform: cam.style.transform || "none" }, { transform: "translate(" + a + "px," + (a * 0.6) + "px)" }, { transform: "translate(" + (-a * 0.6) + "px,0)" }, { transform: "none" }], { duration: 200, fill: "none" });
      });
    });
    const tImp = t0 + (T + 60 + 60 + (lv === 4 ? 420 : 0) - 20) / 1000;
    if (a0) {
      if (lv >= 1) riser(t0 + total * 0.3 / 1000, tImp - 0.16 - (t0 + total * 0.3 / 1000), 0.05 + 0.035 * lv);
      if (lv >= 2) swell(t0 + total * 0.2 / 1000, tImp - 0.16 - (t0 + total * 0.2 / 1000), 0.3 + 0.06 * lv);
      if (sh.rise >= 2) { hum(t0, T / 1000, 0.18); }
      if (sh.leak) for (let i = 0; i < 3; i++) creak(t0 + (T * 0.18 + i * T * 0.2) / 1000, 0.35, 0.03 + 0.02 * i);
      if (lv === 4) [T - 560, T - 280].forEach(ms => stab(t0 + ms / 1000, 0.5));
      if (lv >= 2) {
        master.gain.cancelScheduledValues(tImp - 0.3);
        master.gain.setValueAtTime(0.85, tImp - 0.16);
        master.gain.linearRampToValueAtTime(0.06, tImp - 0.13);
        master.gain.setValueAtTime(0.06, tImp - 0.004);
        master.gain.linearRampToValueAtTime(0.85, tImp + 0.01);
      }
      revealSfx(tImp, lv);
    }

    let revealed = false;
    later(T + 60, reveal);

    function reveal() {
      if (revealed) return;
      revealed = true;
      q(".rvcam").style.display = "none";
      root.classList.add("rvdone");
      const ph = Math.round(Math.min(innerHeight * 0.32, 300)), label = (o.rarity ? window.ICVariants.rarityName(o.rarity) : "") + (o.type ? " " + o.type : "");
      const art = o.art ? "<img class='rvimg' alt='' src='" + o.art + "' style='height:" + ph + "px;width:" + ph + "px'>" : "<div class='rvhtml' style='min-height:" + ph + "px'>" + (o.html || "") + "</div>";
      sc.innerHTML = "<div class='rvbox'><div class='rvlab' style='font-size:" + (24 + lv * 2) + "px'>" + label + "</div><div class='rvpw' style='height:" + ph + "px;width:" + ph + "px'><i class='rvdisc'></i>" + art + "</div>" +
        "<div class='rvnm' style='font-size:" + Math.min(40 + lv * 4, innerWidth * 0.12) + "px'>" + (o.name || "") + "</div>" +
        "<div class='rvds'>" + (o.flavor ? "<p class='fv'>“" + o.flavor.replace(/^“|”$/g, "") + "”</p>" : "") + "<p>" + (o.sub || "") + "</p></div><button class='btn rvok' type='button'>Nice</button></div>";
      const col = q(".rvbox"), l = q(".rvlab"), pw = q(".rvpw"), im = q(".rvimg") || q(".rvhtml"), disc = q(".rvdisc"), nm = q(".rvnm"), ds = q(".rvds"), ok = q(".rvok");
      ok.onclick = close;
      const hitAt = 60 + (lv === 4 ? 420 : 0);
      an(ov, [{ backgroundColor: "#f2fbef", opacity: 1 }, { backgroundColor: "#f2fbef", opacity: 0 }], { duration: lv === 0 ? 500 : 750, easing: "ease-out" });
      if (lv === 4) {
        q(".rvbar.t").classList.add("in"); q(".rvbar.b").classList.add("in");
        an(ov, [{ backgroundColor: "#f2fbef", opacity: 1 }, { backgroundColor: c, opacity: 1, offset: 0.25 }, { backgroundColor: c, opacity: 0 }], { duration: 950, easing: "ease-out" });
      }
      an(l, [{ opacity: 0, transform: "translateY(-10px)" }, { opacity: 1, transform: "none" }], { duration: 400, delay: hitAt + 100, easing: "ease-out" });
      an(disc, [{ opacity: 0, transform: "scale(.4)" }, { opacity: lv === 0 ? 0.16 : 0.26, transform: "scale(1)" }], { duration: 600, delay: hitAt, easing: "ease-out" });
      an(nm, [{ opacity: 0, transform: "translateY(14px) scale(.94)" }, { opacity: 1, transform: "none" }], { duration: 450, delay: hitAt + 520, easing: "ease-out" });
      an(ds, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 500, delay: hitAt + 1500, easing: "ease-out" });
      an(ok, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 400, delay: hitAt + 2200, easing: "ease-out" });
      const usePx = !!(fx.px && px && pxReady && o.art);
      if (usePx) disc.style.display = "none";
      if (!usePx) {
        im.style.opacity = 0;
        an(im, [{ opacity: 0, transform: "scale(.3)" }, { opacity: 1, transform: "scale(1.12)", offset: 0.6 }, { opacity: 1, transform: "scale(1)" }], { duration: 520, delay: hitAt, easing: "cubic-bezier(.2,.9,.2,1)" });
      }
      later(hitAt - 20, () => {
        if (!usePx) {
          const hit = document.createElement("div");
          hit.className = "rvhit"; hit.style.background = c; sc.appendChild(hit);
          an(hit, [{ opacity: lv === 0 ? 0.12 : 0.3 }, { opacity: 0 }], { duration: 500, easing: "ease-out" });
          return;
        }
        const W = innerWidth, H = innerHeight, r = im.getBoundingClientRect();
        px.cx = r.left + r.width / 2; px.cy = r.top + r.height / 2;
        px.bg.clear(); px.bg.rect(0, 0, W, H).fill(0x0d150d);
        const filters = [];
        if (fx.rays) { px.rays = new PIXI.filters.GodrayFilter({ angle: 30, gain: 0.5, lacunarity: 2.4, parallel: false, center: { x: px.cx, y: px.cy - H * 0.05 }, alpha: 0, time: 0 }); filters.push(px.rays); }
        if (fx.shock) { px.shock = new PIXI.filters.ShockwaveFilter({ center: { x: px.cx, y: px.cy }, speed: 500, amplitude: 0, wavelength: 170, brightness: 1.15, radius: Math.max(W, H) }); filters.push(px.shock); }
        if (fx.split) { px.split = new PIXI.filters.RGBSplitFilter({ red: [0, 0], green: [0, 0], blue: [0, 0] }); filters.push(px.split); }
        if (fx.bloom) { px.bloom = new PIXI.filters.AdvancedBloomFilter({ threshold: 0.9, bloomScale: 0.25, brightness: 1, blur: 6, quality: 5 }); filters.push(px.bloom); }
        px.world.filters = filters.length ? filters : null;
        const tex = new Image();
        tex.onload = () => {
          if (!live || px.dead) return;
          const cv = document.createElement("canvas"); cv.width = cv.height = 512;
          cv.getContext("2d").drawImage(tex, 0, 0, 512, 512);
          px.piece.texture = PIXI.Texture.from(cv);
          px.piece.x = px.cx; px.piece.y = px.cy;
          const base = r.width / 512;
          px.world.visible = true;
          px.piece.base = base;
          fxPiece(px, base);
          fxFlash(px, W, H);
          burst(px, fx, W, H, false);
          if (fx.rays) { later(80, () => { if (!px.dead) fxRays(px, fx.rays); }); }
          if (fx.bolt) fxBolt(px, fx.bolt, W, H);
          if (fx.glow) later(250, () => { if (!px.dead) fxGlow(px, fx.glow); });
          if (fx.embers) { px.embers = 5; }
          if (fx.again) later(520, () => { if (px.dead) return; burst(px, fx, W, H, true); });
          if (!fx.glow) {
            const g = new PIXI.Sprite(px.glow);
            g.anchor.set(0.5); g.x = px.cx; g.y = px.cy; g.tint = px.c; g.blendMode = "add"; px.back.addChild(g);
            tw(px, { dur: 1.2, fn: n => { g.scale.set(1.3 + n * 1.2); g.alpha = 0.3 * (1 - n); } });
          }
        };
        tex.src = o.art;
        px.piece.visible = false;
      });
      if (usePx && o.art) im.style.opacity = 0;
    }
  }

  return { play, preload: loadLibs };
})();
