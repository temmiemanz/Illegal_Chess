(function () {
  "use strict";
  const E = window.ICEngine, N = window.ICNotation;
  const OF = E.OF, FILE = E.FILE, RANK = E.RANK, ABS = E.ABS;

  const V = window.ICVariants, C = window.ICContent, P = window.ICPowers, Fxp = window.ICPfx;
  const RCOL = { common: "#b1b1b1", rare: "#4da7e5", epic: "#b259d3", legendary: "#d37841" };
  const ROSTER = C.BOTS.map(b => [b.name, b.rating, b.level]);
  const BOT_ART = C.BOTS.map(b => b.art);
  const GLYPH = { 1: "wp", 2: "wn", 3: "wb", 4: "wr", 5: "wq", 6: "wk" };
  const ART = window.ICPIECES || {};
  ART.snail = "assets/snail.webp?v=30";
  ART.wheel = "assets/wheel.webp?v=30";
  function code(p) {
    if (ABS(p) === 9) return "snail";
    if (ABS(p) === 10) return "wheel";
    const c = GLYPH[ABS(p)];
    return p > 0 ? c : "b" + c.slice(1);
  }
  function img(p) { return ART[code(p)] || ""; }

  const SCALE = { 1: 0.74, 2: 0.84, 3: 0.86, 4: 0.8, 5: 0.92, 6: 0.94, 9: 0.9, 10: 0.9 };
  const BOLT = "<svg viewBox='0 0 24 24'><path d='M13 2L4 14h6l-1 8 9-12h-6z'/></svg>";
  const SHLD = "<svg viewBox='0 0 24 24'><path d='M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z'/></svg>";
  function gemHtml(p) { return "<span class='gem' style='--gc:" + RCOL[p.rarity] + "'>" + (p.kind === "passive" ? SHLD : BOLT) + "</span>"; }
  function topRarity(list) { return list.reduce((a, x) => (!a || P.RRANK[x.rarity] > P.RRANK[a] ? x.rarity : a), ""); }
  function setArt(el, p) {
    const key = code(p);
    if (el.dataset.art === key) return;
    el.dataset.art = key;
    let im = el.firstChild;
    if (!im) { im = document.createElement("img"); im.alt = ""; im.draggable = false; el.appendChild(im); }
    const k = SCALE[ABS(p)];
    im.src = img(p);
    im.style.width = (k * 100) + "%";
    im.style.left = ((1 - k) / 2 * 100) + "%";
    im.style.top = ((0.89 - 0.9 * k) * 100) + "%";
  }

  const Sound = (function () {
    const AC = window.AudioContext || window.webkitAudioContext;
    let ctx = null, muted = false, probed = false;
    const files = {};
    try { muted = localStorage.getItem("ic_mute") === "1"; } catch (e) {}
    function get() {
      if (!AC) return null;
      if (!ctx) ctx = new AC();
      if (ctx.state === "suspended") ctx.resume();
      if (!probed) { probed = true; loadFiles(); }
      return ctx;
    }
    const FILE_NAMES = ["move-self", "move-opponent", "capture", "castle", "move-check", "promote", "game-start", "game-draw", "game-end", "illegal", "click", "notify", "correct", "incorrect", "achievement", "lesson_pass"];
    const CDN = "https://images.chesscomfiles.com/chess-themes/sounds/_MP3_/default/";
    const REMOTE = { "move-self": 1, "move-opponent": 1, "capture": 1, "castle": 1, "move-check": 1, "promote": 1, "game-start": 1, "game-end": 1, "game-draw": 1, "illegal": 1, "notify": 1 };
    const LOCAL_OK = location.protocol === "file:" || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    function loadOne(n) {
      const a = new Audio();
      a.preload = "auto";
      let stage = LOCAL_OK ? 0 : 1;
      const src = () => stage === 0 ? "sounds/" + n + ".mp3" : CDN + n + ".mp3";
      a.addEventListener("canplaythrough", () => { files[n] = a; }, { once: true });
      a.addEventListener("error", () => {
        if (stage === 0 && REMOTE[n]) { stage = 1; a.src = src(); }
      });
      if (stage === 1 && !REMOTE[n]) return;
      a.src = src();
    }
    function loadFiles() { FILE_NAMES.forEach(loadOne); }
    function playFile(name, vol) {
      get();
      const t = files[name];
      if (!t) return false;
      if (muted) return true;
      const a = t.cloneNode();
      a.volume = vol || 1;
      const pr = a.play();
      if (pr && pr.catch) pr.catch(() => {});
      return true;
    }
    function noiseBuf(c, dur, pw) {
      const n = Math.floor(c.sampleRate * dur);
      const b = c.createBuffer(1, n, c.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, pw);
      return b;
    }
    function wood(at, vol, pitch) {
      const c = get(); if (!c || muted) return;
      const t = c.currentTime + at;
      const n = c.createBufferSource(), hp = c.createBiquadFilter(), ng = c.createGain();
      n.buffer = noiseBuf(c, 0.03, 4);
      hp.type = "highpass"; hp.frequency.value = 2200;
      ng.gain.value = vol * 0.8;
      n.connect(hp); hp.connect(ng); ng.connect(c.destination); n.start(t);
      const o = c.createOscillator(), g = c.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(pitch, t);
      o.frequency.exponentialRampToValueAtTime(pitch * 0.55, t + 0.08);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.14);
      const r = c.createBufferSource(), bp = c.createBiquadFilter(), rg = c.createGain();
      r.buffer = noiseBuf(c, 0.07, 2);
      bp.type = "bandpass"; bp.frequency.value = pitch * 4.2; bp.Q.value = 6;
      rg.gain.value = vol * 1.6;
      r.connect(bp); bp.connect(rg); rg.connect(c.destination); r.start(t);
    }
    function tone(at, freq, dur, vol, type) {
      const c = get(); if (!c || muted) return;
      const t = c.currentTime + at;
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || "triangle";
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t); o.stop(t + dur + 0.02);
    }
    return {
      unlock: get,
      isMuted: () => muted,
      toggle() {
        muted = !muted;
        try { localStorage.setItem("ic_mute", muted ? "1" : "0"); } catch (e) {}
        return muted;
      },
      move(mine) { if (!playFile(mine === false ? "move-opponent" : "move-self") && !playFile("move-self")) wood(0, 0.5, 250); },
      illegal() { if (!playFile("illegal")) wood(0, 0.25, 130); },
      thud(v) {
        const c = get(); if (!c || muted) return;
        const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(130, t);
        o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
        g.gain.setValueAtTime(v || 0.5, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.22);
        wood(0, (v || 0.5) * 0.5, 170);
      },
      boom() {
        const c = get(); if (!c || muted) return;
        const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(110, t);
        o.frequency.exponentialRampToValueAtTime(30, t + 0.5);
        g.gain.setValueAtTime(0.9, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.62);
        const n = c.createBufferSource(), ng = c.createGain();
        n.buffer = noiseBuf(c, 0.35, 2.5);
        ng.gain.value = 0.35;
        n.connect(ng); ng.connect(c.destination); n.start(t);
      },
      click() { if (!playFile("click", 0.6)) wood(0, 0.14, 520); },
      notify() { if (!playFile("notify")) { tone(0, 880, 0.12, 0.08, "sine"); tone(0.1, 1175, 0.2, 0.08, "sine"); } },
      correct() { if (!playFile("correct")) { tone(0, 660, 0.12, 0.1, "sine"); tone(0.1, 880, 0.22, 0.1, "sine"); } },
      incorrect() { if (!playFile("incorrect")) tone(0, 200, 0.28, 0.12, "triangle"); },
      achievement() { if (!playFile("achievement")) [523, 659, 784, 1047, 1319].forEach((f, i) => tone(i * 0.09, f, 0.3, 0.1)); },
      lessonPass() { if (!playFile("lesson_pass")) [523, 659, 784, 1047].forEach((f, i) => tone(i * 0.1, f, 0.3, 0.1)); },
      capture() { if (!playFile("capture")) { wood(0, 0.7, 200); wood(0.045, 0.45, 160); } },
      castle() { if (!playFile("castle")) { wood(0, 0.5, 250); wood(0.16, 0.5, 290); } },
      check() { if (!playFile("move-check")) { wood(0, 0.55, 230); tone(0.05, 740, 0.22, 0.08, "sine"); } },
      promote() { if (!playFile("promote")) { wood(0, 0.5, 250); [523, 659, 784, 1047].forEach((f, i) => tone(0.08 + i * 0.07, f, 0.2, 0.09)); } },
      wheel() {
        const c = get(); if (!c || muted) return;
        for (let i = 0; i < 5; i++) {
          const t = c.currentTime + i * 0.075;
          const n = c.createBufferSource(), hp = c.createBiquadFilter(), ng = c.createGain();
          n.buffer = noiseBuf(c, 0.025, 3);
          hp.type = "highpass"; hp.frequency.value = 3000;
          ng.gain.value = 0.5;
          n.connect(hp); hp.connect(ng); ng.connect(c.destination); n.start(t);
          const o = c.createOscillator(), g = c.createGain();
          o.type = "square";
          o.frequency.setValueAtTime(900 + i * 70, t);
          o.frequency.exponentialRampToValueAtTime(420 + i * 40, t + 0.04);
          g.gain.setValueAtTime(0.09, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
          o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.06);
        }
        const t2 = c.currentTime + 0.4;
        [[1318, 0.5], [1976, 0.4], [2637, 0.3]].forEach(p => {
          const o = c.createOscillator(), g = c.createGain();
          o.type = "sine"; o.frequency.value = p[0];
          g.gain.setValueAtTime(0.0001, t2);
          g.gain.exponentialRampToValueAtTime(0.1, t2 + 0.01);
          g.gain.exponentialRampToValueAtTime(0.001, t2 + p[1]);
          o.connect(g); g.connect(c.destination); o.start(t2); o.stop(t2 + p[1] + 0.02);
        });
        wood(0.4, 0.4, 130);
      },
      start() { if (!playFile("game-start")) { wood(0, 0.45, 240); wood(0.13, 0.45, 280); } },
      win() { if (!playFile("game-end")) [523, 659, 784, 1047].forEach((f, i) => tone(i * 0.12, f, 0.35, 0.14)); },
      lose() { if (!playFile("game-end")) [392, 330, 262, 196].forEach((f, i) => tone(i * 0.16, f, 0.4, 0.14, "sine")); },
      draw() { if (!playFile("game-draw")) { tone(0, 440, 0.3, 0.12); tone(0.18, 440, 0.4, 0.12); } }
    };
  })();

  const RAND = [0.55, 0.35, 0.22, 0.12, 0.06, 0.03, 0, 0, 0, 0, 0, 0, 0, 0];
  const SF = (function () {
    const CFG = [
      { skill: 0, depth: 1 }, { skill: 0, depth: 1 }, { skill: 0, depth: 2 }, { skill: 2, depth: 2 },
      { skill: 4, depth: 3 }, { skill: 7, depth: 4 },
      { elo: 1400, ms: 250 }, { elo: 1500, ms: 300 }, { elo: 1800, ms: 400 }, { elo: 2100, ms: 500 },
      { elo: 2200, ms: 600 }, { elo: 2450, ms: 800 }, { elo: 2700, ms: 1000 },
      { full: true, ms: 1500 }
    ];
    let w = null, cur = null, next = null, ok = false, dead = false, done0;
    const ready = new Promise(res => { done0 = res; });
    function send(c) { if (w) w.postMessage(c); }
    function start(job) {
      const c = CFG[job.idx];
      cur = job;
      if (c.elo) {
        send("setoption name UCI_LimitStrength value true");
        send("setoption name UCI_Elo value " + c.elo);
      } else if (c.full) {
        send("setoption name UCI_LimitStrength value false");
        send("setoption name Skill Level value 20");
      } else {
        send("setoption name UCI_LimitStrength value false");
        send("setoption name Skill Level value " + c.skill);
      }
      send("position fen " + job.fen);
      send(c.elo || c.full ? "go movetime " + c.ms : "go depth " + c.depth);
      job.timer = setTimeout(() => {
        if (cur === job) { job.cancelled = true; send("stop"); job.fail(); }
      }, 12000);
    }
    function onLine(l) {
      if (l === "uciok") { send("setoption name Hash value 16"); send("isready"); }
      else if (l === "readyok") { if (!ok) { ok = true; done0(true); } }
      else if (l.indexOf("bestmove") === 0) {
        const c = cur; cur = null;
        if (c) clearTimeout(c.timer);
        if (c && !c.cancelled) c.done(l.split(" ")[1]);
        if (next) { const n = next; next = null; start(n); }
      }
    }
    function init() {
      try { w = new Worker("engine/stockfish-19-lite-single.js"); }
      catch (e) { w = null; dead = true; done0(false); return; }
      w.onmessage = e => onLine(typeof e.data === "string" ? e.data : "");
      w.onerror = () => { dead = true; done0(false); if (cur) { const c = cur; cur = null; clearTimeout(c.timer); if (!c.cancelled) c.fail(); } };
      send("uci");
      setTimeout(() => { if (!ok) { dead = true; done0(false); } }, 10000);
    }
    return {
      init, ready,
      go(fen, idx, done, fail) {
        if (!ok || dead) return false;
        const job = { fen, idx, done, fail, cancelled: false };
        if (cur) { cur.cancelled = true; clearTimeout(cur.timer); send("stop"); next = job; }
        else start(job);
        return true;
      },
      cancel() {
        if (cur) { cur.cancelled = true; clearTimeout(cur.timer); send("stop"); }
        next = null;
      }
    };
  })();

  const boardEl = document.getElementById("board");
  const movesEl = document.getElementById("moves");
  const statusEl = document.getElementById("status");
  const topCard = document.getElementById("topCard");
  const botCard = document.getElementById("botCard");
  const overlay = document.getElementById("overlay");

  let game = E.startPosition();
  let ps = P.newState(game, {}, {});
  let pstack = [];
  let armed = null;
  let pbarFor = "";
  let humanWhite = true;
  let botIndex = 4;
  let sideChoice = "w";
  let flip = false;
  let selected = -1;
  let legalSel = [];
  let thinking = false;
  let gameOver = false;
  let plies = [];
  let snaps = [];
  let keys = [];
  let viewPly = 0;
  let viewCache = null;
  let gen = 0;
  let thinkStart = 0;
  let resultTag = "*";
  let replyGen = -1;
  let reqId = 0;
  const Save = window.ICSave, Fx = window.ICFx, ALL_LESSONS = window.ICLessons;
  function lessonsNow() { return ALL_LESSONS.filter(L => !L.pw || Save.has("pw", L.pw)); }
  let LESSONS = lessonsNow();
  let mode = "game";
  let teachBusy = false;
  let lessonIdx = 0;
  let stepIdx = 0;
  let hintMove = null;
  let recorded = false;
  let voided = false;
  let gameCaps = 0;
  let review = null;
  let reviewRun = 0;
  let lastHlPly = -1;
  let lastNote = "";
  let lastReward = 0;
  const pieceEls = {};
  let worker = null;

  function initWorker() {
    try {
      worker = new Worker("js/worker.js?v=30");
      worker.onmessage = e => { if (e.data && e.data.move) onBotMove(e.data.move, e.data.gen); };
      worker.onerror = () => { worker = null; if (thinking) runInline(ROSTER[botIndex][2], reqId, P.anyLoad(ps)); };
    } catch (err) { worker = null; }
  }

  function xy(s) {
    const f = FILE(s), r = RANK(s);
    const x = flip ? (7 - f) : f;
    const y = flip ? r : (7 - r);
    return { x, y };
  }
  function squareAt(px, py) {
    const rect = boardEl.getBoundingClientRect();
    let cx = Math.floor((px - rect.left) / rect.width * 8);
    let cy = Math.floor((py - rect.top) / rect.height * 8);
    cx = Math.max(0, Math.min(7, cx)); cy = Math.max(0, Math.min(7, cy));
    const f = flip ? (7 - cx) : cx;
    const r = flip ? cy : (7 - cy);
    return OF(f, r);
  }

  function buildSquares() {
    boardEl.querySelectorAll(".sqr").forEach(e => e.remove());
    for (let s = 0; s < 64; s++) {
      const { x, y } = xy(s);
      const d = document.createElement("div");
      const light = (FILE(s) + RANK(s)) % 2 === 1;
      d.className = "sqr " + (light ? "l" : "d");
      d.style.left = (x * 12.5) + "%";
      d.style.top = (y * 12.5) + "%";
      if ((flip && x === 7) || (!flip && x === 0)) {
        const rc = document.createElement("span"); rc.className = "coord r"; rc.textContent = RANK(s) + 1; d.appendChild(rc);
      }
      if ((flip && y === 0) || (!flip && y === 7)) {
        const fc = document.createElement("span"); fc.className = "coord f"; fc.textContent = String.fromCharCode(97 + FILE(s)); d.appendChild(fc);
      }
      boardEl.appendChild(d);
    }
  }

  function clearLayer(cls) { boardEl.querySelectorAll("." + cls).forEach(e => e.remove()); }
  function addHl(s, cls) {
    const { x, y } = xy(s);
    const d = document.createElement("div");
    d.className = "hl " + cls;
    d.style.left = (x * 12.5) + "%";
    d.style.top = (y * 12.5) + "%";
    boardEl.appendChild(d);
    return d;
  }

  function posKey(g) { const f = g.toFen().split(" "); return f[0] + " " + f[1] + " " + f[2]; }
  let ovTimer = 0;
  function openOverlay() { clearTimeout(ovTimer); overlay.classList.remove("closing"); overlay.classList.add("show"); }
  function hideOverlay() {
    if (!overlay.classList.contains("show")) return;
    overlay.classList.add("closing");
    clearTimeout(ovTimer);
    ovTimer = setTimeout(() => overlay.classList.remove("show", "closing"), 170);
  }
  function resetHistory() { plies = []; pstack = []; snaps = [game.toFen()]; keys = [posKey(game) + "|" + P.sig(ps)]; viewPly = 0; viewCache = null; armed = null; }
  function isLive() { return viewPly === plies.length; }
  function viewState() {
    if (isLive()) return game;
    if (!viewCache || viewCache.ply !== viewPly) viewCache = { ply: viewPly, st: new E.State().loadFen(snaps[viewPly]) };
    return viewCache.st;
  }

  function loadFor(white, t) {
    const row = ps.load[white ? 0 : 1][GLYPH[t][1]] || [];
    return row.filter(Boolean).map(id => P.BYID[id]);
  }
  function decorate(el, p, frozen) {
    const list = ABS(p) > 6 || (mode === "teach" && !teachPw()) || (p > 0) !== humanWhite ? [] : loadFor(p > 0, ABS(p));
    const free = !!ps.ts && ABS(p) === 6 && (p > 0 ? 0 : 1) === ps.ts.s;
    const sg = list.map(x => x.id).join(",") + (frozen ? "|f" : "") + (free ? "|k" : "");
    if (el.dataset.dec === sg) return;
    el.dataset.dec = sg;
    el.classList.toggle("free", free);
    const old = el.querySelector(".gems");
    if (old) old.remove();
    el.classList.toggle("frozen", !!frozen);
    el.classList.toggle("pwr", list.length > 0);
    if (list.length) {
      el.style.setProperty("--gc", RCOL[topRarity(list)]);
      const g = document.createElement("span");
      g.className = "gems";
      g.innerHTML = list.map(gemHtml).join("");
      el.appendChild(g);
    } else el.style.removeProperty("--gc");
  }
  function renderPieces() {
    const seen = {};
    const st = viewState();
    const live = isLive();
    const lp = plies.length ? plies[plies.length - 1] : null;
    const auraSq = live && lp && lp.pw === "bankai" ? lp.mv.to : -1;
    for (let s = 0; s < 64; s++) {
      const p = st.sq[s];
      if (p === 0) continue;
      if (live && (ABS(p) === 7 || ABS(p) === 8)) continue;
      seen[s] = true;
      let el = pieceEls[s];
      if (!el) { el = document.createElement("div"); el.className = "pc born"; boardEl.appendChild(el); pieceEls[s] = el; }
      if (ABS(p) >= 7) {
        el.className = "pc " + (ABS(p) === 7 ? "blk" : ABS(p) === 8 ? "blk ele" : ABS(p) === 9 ? "snl" : "mh");
        if (ABS(p) >= 9) setArt(el, p);
        const { x, y } = xy(s);
        el.style.left = (x * 12.5) + "%";
        el.style.top = (y * 12.5) + "%";
        el.dataset.sq = s;
        if (ABS(p) === 10 && !el.querySelector(".msight")) { const ms = document.createElement("span"); ms.className = "msight"; el.insertBefore(ms, el.firstChild); }
        continue;
      }
      setArt(el, p);
      decorate(el, p, live && (mode !== "teach" || teachPw()) && !!P.frozenAt(ps, st, s));
      el.classList.toggle("conf", live && !!P.seen(st, ps, humanWhite, s));
      const { x, y } = xy(s);
      el.style.left = (x * 12.5) + "%";
      el.style.top = (y * 12.5) + "%";
      el.dataset.sq = s;
      auraSync(el, s === auraSq);
    }
    for (const k in pieceEls) { if (!seen[k]) { pieceEls[k].remove(); delete pieceEls[k]; } }
    renderBig(live);
  }
  const bigEls = {};
  function bigPlace(el, o, size) {
    const a = xy(o), b = xy(o + 9);
    el.style.left = (Math.min(a.x, b.x) * 12.5) + "%";
    el.style.top = (Math.min(a.y, b.y) * 12.5) + "%";
  }
  function renderBig(live) {
    const want = {};
    if (live) {
      ps.tw.forEach(w => {
        const key = "t" + w.rk;
        want[key] = 1;
        let el = bigEls[key];
        if (!el) {
          el = document.createElement("div");
          el.className = "big tw " + (w.side === 0 ? "wh" : "bl");
          el.innerHTML = "<span class='tcirc'></span><img alt='' draggable='false' src='" + (ART[(w.side === 0 ? "w" : "b") + "r"] || "") + "'><b class='tnum'></b>";
          boardEl.appendChild(el);
          bigEls[key] = el;
        }
        const lo = w.cells.map(q => xy(q));
        el.style.left = (Math.min.apply(null, lo.map(p => p.x)) * 12.5) + "%";
        el.style.top = (Math.min.apply(null, lo.map(p => p.y)) * 12.5) + "%";
        const n = el.querySelector(".tnum");
        if (n.textContent !== String(w.t)) { n.textContent = w.t; n.classList.remove("pop"); void n.offsetWidth; n.classList.add("pop"); }
      });
      ps.cr.forEach((c, ci) => {
        if (c.k !== "ele") return;
        const ek = "e" + ci;
        want[ek] = 1;
        let el = bigEls[ek];
        if (!el) {
          el = document.createElement("div");
          el.className = "big ele";
          el.innerHTML = "<img alt='' draggable='false' src='assets/elephant.webp?v=30'>";
          boardEl.appendChild(el);
          bigEls[ek] = el;
        }
        bigPlace(el, c.o);
      });
    }
    for (const k in bigEls) if (!want[k]) { const el = bigEls[k]; delete bigEls[k]; el.classList.add("gone"); setTimeout(() => el.remove(), 320); }
  }
  function auraSync(el, want) {
    let ae = el.querySelector(".bka");
    el.classList.toggle("bk", want);
    if (want) {
      if (!ae) {
        ae = document.createElement("span");
        ae.className = "bka";
        let h = "<b></b>";
        for (let i = 0; i < 16; i++) h += "<i style='--x:" + (22 + ((i * 37) % 56)) + "%;--d:" + (-(i * 0.29) % 2).toFixed(2) + "s;--s:" + (0.7 + (i % 3) * 0.3).toFixed(2) + "'></i>";
        ae.innerHTML = h;
        el.appendChild(ae);
        requestAnimationFrame(() => requestAnimationFrame(() => ae.classList.add("on")));
      } else ae.classList.remove("off"), ae.classList.add("on");
    } else if (ae && !ae.classList.contains("off")) {
      ae.classList.remove("on"); ae.classList.add("off");
      later(() => { if (ae.parentNode) ae.remove(); }, 1100);
    }
  }

  function renderHighlights() {
    clearLayer("hl");
    for (const k in pieceEls) pieceEls[k].classList.toggle("lift", +k === selected);
    const st = viewState();
    const fresh = viewPly !== lastHlPly;
    lastHlPly = viewPly;
    if (viewPly > 0) {
      const lm = plies[viewPly - 1].mv;
      if (lm.from >= 0) addHl(lm.from, "last" + (fresh ? " fresh" : ""));
      if (lm.to >= 0 && lm.to !== lm.from) addHl(lm.to, "last" + (fresh ? " fresh" : ""));
      if (review && lm.to >= 0) {
        const bd = addHl(lm.to, "rbadge");
        const Q = QUAL[review.q[viewPly - 1]];
        bd.innerHTML = "<i style='background:" + Q.color + "'>" + Q.sym + "</i>";
      }
    }
    if (hintMove) { addHl(hintMove.from, "hint"); addHl(hintMove.to, "hint"); }
    const rh = reviewHint();
    if (rh) { addHl(rh.from, "hint"); addHl(rh.to, "hint"); }
    if (selected >= 0) {
      addHl(selected, "sel");
      for (const m of legalSel) {
        if (game.sq[m.to] !== 0 || m.flag === E.FLAG.EnPassant) addHl(m.to, "cap");
        else addHl(m.to, "dot");
      }
    }
    if (isLive()) {
      ps.drops.forEach(d => { const h = addHl(d.sq, "mark"); h.innerHTML = "<img src='assets/radio.webp?v=30' alt='' draggable='false'>"; });
      if (armed) armedMarks().forEach(m => addHl(m[0], m[1]));
    }
    if ((!gameOver || !isLive()) && (isLive() ? P.inCheckPw(st, ps, st.wtm) : E.inCheck(st, st.wtm))) {
      const ks = st.kingSquare(st.wtm);
      if (ks >= 0) addHl(ks, "check" + (fresh ? " fresh" : ""));
    }
  }

  function render() { hideTip(); Fxp.world(!!ps.ts && !gameOver && (mode !== "teach" || teachPw())); renderPieces(); renderHighlights(); updateCards(); markCurrent(); syncReviewBtn(); renderBanner(); renderPbar(); if (review) renderFb(); }

  function updateCards() {
    const start = { 1: 8, 2: 2, 3: 2, 4: 2, 5: 1 };
    const wc = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, bc = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    const vs = viewState();
    for (let s = 0; s < 64; s++) { const p = vs.sq[s]; const t = ABS(p); if (t >= 1 && t <= 5) { if (p > 0) wc[t]++; else bc[t]++; } }
    const VAL = { 1: 1, 2: 3, 3: 3, 4: 5, 5: 9 };
    const GY = { 1: "♙", 2: "♘", 3: "♗", 4: "♖", 5: "♕" };
    let wPts = 0, bPts = 0, whiteCapStr = "", blackCapStr = "";
    for (let t = 1; t <= 5; t++) {
      const wMiss = start[t] - wc[t], bMiss = start[t] - bc[t];
      for (let i = 0; i < bMiss; i++) whiteCapStr += GY[t];
      for (let i = 0; i < wMiss; i++) blackCapStr += GY[t];
      wPts += bMiss * VAL[t]; bPts += wMiss * VAL[t];
    }
    const diff = wPts - bPts;
    if (mode === "local") {
      fillCard(topCard, { nm: "Black", cap: blackCapStr, adv: advStr(-diff), white: false, av: "bk" }, isTurn(false));
      fillCard(botCard, { nm: "White", cap: whiteCapStr, adv: advStr(diff), white: true, av: "wk" }, isTurn(true));
      paintOpp();
      return;
    }
    const name = ROSTER[botIndex][0] + " · " + ROSTER[botIndex][1];
    const human = { nm: "You", cap: humanWhite ? whiteCapStr : blackCapStr, adv: advStr(humanWhite ? diff : -diff), white: humanWhite, av: humanWhite ? "wk" : "bk" };
    const bot = { nm: name, cap: humanWhite ? blackCapStr : whiteCapStr, adv: advStr(humanWhite ? -diff : diff), white: !humanWhite, av: BOT_ART[botIndex] };
    fillCard(topCard, bot, isTurn(bot.white));
    fillCard(botCard, human, isTurn(human.white));
    paintOpp();
  }
  function paintOpp() {
    const host = document.getElementById("oppPw");
    if (!host) return;
    const ids = mode === "game" ? P.equippedIds(ps, !humanWhite) : [];
    const rs = ids.map(id => P.BYID[id].rarity).sort((a, b) => P.RRANK[a] - P.RRANK[b]);
    host.innerHTML = rs.length ? "<em>Powers</em>" + rarPips(rs) : "";
  }
  function advStr(d) { return d > 0 ? " +" + d : ""; }
  function isTurn(white) { return !gameOver && isLive() && game.wtm === white; }
  function fillCard(card, data, active) {
    card.querySelector(".nm").textContent = data.nm;
    card.querySelector(".capx").innerHTML = data.cap + (data.adv ? "<span class='adv'>" + data.adv + "</span>" : "");
    const im = card.querySelector(".av img"), src = ART[data.av] || "";
    if (im.getAttribute("src") !== src) im.src = src;
    card.querySelector(".av").classList.toggle("lt", data.av[0] === "b");
    card.classList.toggle("active", active);
  }

  function humanToMove() {
    if (mode === "teach") return !teachBusy && game.wtm;
    if (mode === "local") return !gameOver && !fxBusy && isLive();
    return !gameOver && !thinking && !fxBusy && isLive() && game.wtm === humanWhite;
  }

  function own(white) { return mode === "local" ? white === game.wtm : white === humanWhite; }
  function selectSq(s) {
    selected = s;
    legalSel = P.legalMoves(game, ps).filter(m => m.from === s);
  }
  function disarm() {
    armed = null;
    legalSel = selected >= 0 ? P.legalMoves(game, ps).filter(m => m.from === selected) : [];
    renderHighlights(); renderBanner(); renderPbar();
  }
  function onSquareClick(s) {
    if (!humanToMove()) return;
    const p = game.sq[s];
    if (armed) { if (armedClick(s)) return; disarm(); }
    if (selected >= 0) {
      const targets = legalSel.filter(m => m.to === s);
      if (targets.length > 0) { chooseMove(targets); return; }
    }
    if (p !== 0 && own(p > 0)) selectSq(s);
    else { selected = -1; legalSel = []; }
    renderHighlights();
    renderPbar();
  }

  function teachPw() { return mode === "teach" && !!LESSONS[lessonIdx] && !!LESSONS[lessonIdx].pw; }
  function chooseMove(targets) {
    if (mode === "teach" && teachPw()) { applyTeachAct(targets.find(t => t.promo === 5) || targets[0]); return; }
    if (mode === "teach") { applyTeach(targets.find(t => t.promo === 5) || targets[0]); return; }
    if (targets.length === 1) { applyHuman(targets[0]); return; }
    showPromo(game.wtm, promo => {
      const m = targets.find(t => t.promo === promo) || targets[0];
      applyHuman(m);
    });
  }

  let fxBusy = false;
  const later = (fn, ms) => setTimeout(fn, ms);
  function greySquares(list, secs) {
    const els = boardEl.querySelectorAll(".sqr");
    list.forEach(s => {
      const el = els[s];
      if (!el) return;
      el.classList.add("pvg");
      const { x, y } = xy(s);
      const d = document.createElement("div");
      d.className = "pvt";
      d.style.left = (x * 12.5) + "%";
      d.style.top = (y * 12.5) + "%";
      boardEl.appendChild(d);
      requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add("on")));
      later(() => { el.classList.remove("pvg"); d.remove(); }, secs * 1000 + 300);
    });
  }
  function fxCtx(m) {
    const br = boardEl.getBoundingClientRect(), w = br.width / 8;
    return {
      rect: s => { const p = xy(s); return { x: br.left + p.x * w, y: br.top + p.y * w, w, h: w }; },
      vanish: s => { const el = pieceEls[s]; if (el) el.classList.add("vanish"); },
      grey: greySquares,
      world: mode !== "teach" || teachPw(),
      line: m && m.pw === "purple" ? P.purpleLine(game, m.from, m.dx, m.dy) : [],
      FILE, RANK, OF
    };
  }
  function handleFx(info) {
    (info.fx || []).forEach(f => {
      if (f.t === "wheel") {
        Sound.wheel();
        const el = pieceEls[f.sq];
        if (el) {
          const im = el.querySelector("img");
          if (im) { const r = (+im.dataset.rot || 0) + 45; im.dataset.rot = r; im.style.transform = "rotate(" + r + "deg)"; }
        }
      } else if (f.t === "thorns") { Sound.capture(); }
      else if (f.t === "tower" || f.t === "ele" || f.t === "mahsummon" || f.t === "snailspawn") Sound.boom();
    });
  }
  function playPly(m, done) {
    const run = () => {
      const w = game.wtm;
      const info = pushPly(m);
      selected = -1; legalSel = [];
      render();
      handleFx(info);
      Fxp.post(info, m, w, fxCtx(m));
      done();
    };
    if (m.pw && Fxp.hasPre(m.pw)) {
      fxBusy = true;
      armed = null;
      render();
      Fxp.pre(m, game.wtm, fxCtx(m)).then(() => { fxBusy = false; run(); });
    } else run();
  }
  function applyHuman(m) {
    armed = null;
    if (mode === "teach") { applyTeachAct(m); return; }
    if (m.pw && P.BYID[m.pw].free) { applyFreeAct(m); return; }
    playPly(m, afterPly);
  }
  function applyFreeAct(a) {
    armed = null;
    P.applyFree(game, ps, a);
    selected = -1; legalSel = [];
    const pd = P.BYID[a.pw];
    addLog("<b>" + who(game.wtm) + "</b> used " + pd.name, RCOL[pd.rarity]);
    Sound.notify();
    render();
  }
  function afterPly() {
    const g0 = gen;
    if (!checkEnd() && mode !== "local") setTimeout(() => botTurn(g0), 220);
  }

  const logBox = document.getElementById("logBox");
  const chatBox = document.getElementById("chatBox");
  const bslot = document.getElementById("bslot");
  const pbarEl = document.getElementById("pbar");
  function who(white) { return mode === "local" ? (white ? "White" : "Black") : white === humanWhite ? "You" : ROSTER[botIndex][0]; }
  function addLog(html, color) {
    const d = document.createElement("div");
    d.className = "le";
    if (color) d.style.setProperty("--rc", color);
    d.innerHTML = html;
    logBox.appendChild(d);
    while (logBox.children.length > 80) logBox.firstChild.remove();
    logBox.scrollTop = logBox.scrollHeight;
  }
  function resetLog() { logBox.innerHTML = ""; chatBox.innerHTML = ""; }
  function logPly(info, m, white) {
    if (m.pw) {
      const pd = P.BYID[m.pw];
      let extra = "";
      if (m.pw === "purple") extra = ". " + info.removed.length + (info.removed.length === 1 ? " piece" : " pieces") + " erased";
      else if (m.pw === "timestop") extra = ". The World stops time. Only the king can move for 5 turns";
      else if (m.pw === "tower") extra = ". A tower rises on " + E.sqName(Math.min(m.from, m.to)) + " and nearby";
      else if (m.pw === "elephant") extra = ". An elephant appears";
      else if (m.pw === "mahoraga") extra = ". Mahoraga takes the queen's place";
      else if (m.pw === "snail") extra = ". A snail starts crawling on " + E.sqName(m.to);
      else if (info.removed.length) extra = ". " + info.removed.length + (info.removed.length === 1 ? " piece" : " pieces") + " taken";
      addLog("<b>" + who(white) + "</b> used " + pd.name + extra, RCOL[pd.rarity]);
    }
    info.notes.forEach(n => addLog(n.text, n.id ? RCOL[P.BYID[n.id].rarity] : ""));
  }
  function animate(info) {
    info.removed.forEach(r => { if (pieceEls[r.sq]) { dropEl(pieceEls[r.sq]); delete pieceEls[r.sq]; } });
    info.moved.forEach(mm => relocate(mm.from, mm.to));
  }

  function pushPly(m) {
    if (!isLive()) { viewPly = plies.length; renderPieces(); }
    const wasWhite = game.wtm, num = game.full;
    pstack.push({ g: game.clone(), ps: JSON.stringify(ps) });
    let san, info, rec;
    if (m.pw) {
      const pd = P.BYID[m.pw];
      san = pd.name + (m.to >= 0 && m.to !== m.from ? " " + E.sqName(m.to) : "");
      info = P.applyAction(game, ps, m);
      rec = { from: m.from, to: m.to, flag: 0, promo: 0 };
    } else {
      san = N.toSan(game, m);
      info = P.playMove(game, ps, m);
      rec = m;
    }
    if (mode === "game" && wasWhite === humanWhite) gameCaps += info.removed.filter(r => !r.cr && (r.pc > 0) !== wasWhite).length;
    plies.push({ mv: rec, san, white: wasWhite, pw: m.pw || "" });
    snaps.push(game.toFen());
    keys.push(posKey(game) + "|" + P.sig(ps));
    viewPly = plies.length;
    animate(info);
    addMoveRow(num, wasWhite, san, plies.length);
    logPly(info, m, wasWhite);
    if (P.inCheckPw(game, ps, game.wtm)) Sound.check();
    else if (m.pw) { if (info.removed.length) Sound.capture(); else Sound.promote(); }
    else if (m.flag === E.FLAG.Promotion) Sound.promote();
    else if (m.flag === E.FLAG.CastleKing || m.flag === E.FLAG.CastleQueen) Sound.castle();
    else if (info.removed.length) Sound.capture();
    else Sound.move(mode === "local" || wasWhite === humanWhite);
    return info;
  }
  function passTurn() {
    const white = game.wtm, num = game.full;
    pstack.push({ g: game.clone(), ps: JSON.stringify(ps) });
    const info = P.doPass(game, ps);
    plies.push({ mv: { from: -1, to: -1, flag: 0, promo: 0 }, san: "pass", white, pass: true });
    snaps.push(game.toFen());
    keys.push(posKey(game) + "|" + P.sig(ps));
    viewPly = plies.length;
    addMoveRow(num, white, "pass", plies.length);
    addLog("<b>" + who(white) + "</b> has no move, so the turn is skipped");
    info.notes.forEach(n => addLog(n.text, n.id ? RCOL[P.BYID[n.id].rarity] : ""));
    render();
  }

  function armedMarks() {
    const out = [], a = armed;
    if (a.aim === "target") a.acts.forEach(x => out.push([x.to, game.sq[x.to] !== 0 ? "hit" : "aim"]));
    else if (a.aim === "line") {
      if (a.pick) P.purpleLine(game, a.pick.from, a.pick.dx, a.pick.dy).forEach(q => out.push([q, "hit"]));
      else a.acts.forEach(x => out.push([x.to, "aim"]));
    } else if (a.aim === "two") a.picks.forEach(q => out.push([q, "aim"]));
    else if (a.id === "elephant") P.cells4(a.acts[0].to).forEach(q => out.push([q, "aim"]));
    else if (a.id === "mahoraga") out.push([a.from, "aim"]);
    else if (a.id === "advance") {
      const pawn = humanWhite ? 1 : -1, d = humanWhite ? 8 : -8;
      for (let q = 0; q < 64; q++) if (game.sq[q] === pawn && !P.frozenAt(ps, game, q) && game.sq[q + d] === 0) out.push([q, "aim"]);
    } else if (a.id === "timestop") {
      const k = game.kingSquare(humanWhite);
      for (let q = 0; q < 64; q++) {
        const pc = game.sq[q];
        if (pc === 0 || (pc > 0) === humanWhite || ABS(pc) === 6) continue;
        if (Math.max(Math.abs(FILE(q) - FILE(k)), Math.abs(RANK(q) - RANK(k))) <= 5) out.push([q, "hit"]);
      }
    }
    return out;
  }
  function armedClick(s) {
    const a = armed;
    if (a.aim === "target") {
      const act = a.acts.find(x => x.to === s);
      if (!act) return false;
      applyHuman(act);
      return true;
    }
    if (a.aim === "line") {
      const act = a.acts.find(x => x.to === s || P.purpleLine(game, x.from, x.dx, x.dy).indexOf(s) >= 0);
      if (!act) return false;
      a.pick = act;
      renderHighlights(); renderBanner();
      return true;
    }
    if (a.aim === "two") {
      if (game.sq[s] !== 0) return false;
      const i = a.picks.indexOf(s);
      if (i >= 0) a.picks.splice(i, 1);
      else if (a.picks.length < 2) a.picks.push(s);
      else a.picks[1] = s;
      renderHighlights(); renderBanner();
      return true;
    }
    return false;
  }
  function confirmPower() {
    const a = armed;
    if (!a) return;
    let act = null;
    if (a.aim === "now") act = a.acts[0];
    else if (a.aim === "line") act = a.pick;
    else if (a.aim === "two" && a.picks.length === 2) {
      act = { pw: "airdrop", from: a.from, to: a.picks[0], to2: a.picks[1] };
      if (!P.airdropOk(game, ps, act)) { Sound.incorrect(); Fx.toast("That would leave your king in check"); return; }
    }
    if (act) applyHuman(act);
  }
  const NOW_TEXT = { advance: "Advance: every pawn that can step forward will.", timestop: "The World: freeze everything? Only your king can move, for 5 moves.", elephant: "Elephant: summon it on the marked 2x2?", mahoraga: "Summon Mahoraga? Your queen is replaced. It hunts ANY piece." };
  const AIM_TEXT = { tower: "Tower: tap the opposite corner.", snail: "Immortal Snail: tap a middle square.", confession: "Confession: tap an enemy piece you can capture." };
  function renderBanner() {
    if (!armed || !humanToMove()) { bslot.innerHTML = ""; return; }
    const a = armed, p = P.BYID[a.id];
    let msg, ok = true, go = true;
    if (a.aim === "target") { msg = AIM_TEXT[a.id] || p.name + ": tap a highlighted square."; go = false; }
    else if (a.aim === "line") { msg = a.pick ? p.name + ": erase this line?" : p.name + ": tap where the line should end."; ok = !!a.pick; }
    else if (a.aim === "two") { msg = p.name + ": pick 2 empty squares (" + a.picks.length + "/2)."; ok = a.picks.length === 2; }
    else msg = NOW_TEXT[a.id];
    bslot.innerHTML = "<div class='banner' style='--rc:" + RCOL[p.rarity] + "'><span>" + msg + "</span><span class='sp'></span>" +
      (go ? "<button class='go' data-b='go'" + (ok ? "" : " disabled") + ">Confirm</button>" : "") + "<button class='no' data-b='no'>Back</button></div>";
  }
  bslot.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    if (b.dataset.b === "go") confirmPower();
    else if (b.dataset.b === "no") disarm();
  });

  function pwCell(id, key) {
    if (!id) return "<div class='pw empty'><span class='pi'>+</span><div class='tx'><div class='nmx'>Empty slot</div><div class='st'>Equip one in Inventory</div></div></div>";
    const p = P.BYID[id], c = RCOL[p.rarity], white = humanWhite;
    const art = "<span class='pi'><img alt='' src='" + (ART["w" + key] || "") + "'></span>";
    const tag = (p.kind === "active" ? "ACTIVE" : "PASSIVE") + " &middot; " + p.rarity.toUpperCase();
    if (p.kind === "passive") {
      const st = id === "hydra" ? ps.hydra[white ? 0 : 1] + " left" : id === "thorns" ? P.usesLeft(ps, white, id) + " left" : "Always on";
      return "<div class='pw passive' style='--rc:" + c + "'><span class='ptag'>PASSIVE</span>" + art + "<div class='tx'><div class='nmx'>" + p.name + "</div><div class='ty' style='color:" + c + "'>" + tag + "</div><div class='st'>" + st + "</div></div></div>";
    }
    const left = P.usesLeft(ps, white, id), cd = P.cdLeft(ps, white, id);
    let st = "";
    for (let i = 0; i < p.uses; i++) st += "<i" + (i < left ? "" : " class='off'") + "></i>";
    st = "<div class='pips'>" + st + "</div>";
    let txt = "Ready";
    const lock = !P.unlocked(ps, white);
    if (left <= 0) txt = "No uses left"; else if (lock) txt = "Unlocks on turn " + (P.LOCK + 1); else if (cd > 0) txt = "Ready in " + cd + (cd === 1 ? " turn" : " turns");
    const dead = left <= 0 || cd > 0 || lock;
    return "<button class='pw" + (dead ? " used" : "") + (armed && armed.id === id ? " armed" : "") + "' data-pw='" + id + "' style='--rc:" + c + "'>" + art +
      "<div class='tx'><div class='nmx'>" + p.name + "</div><div class='ty' style='color:" + c + "'>" + tag + "</div><div class='st'>" + txt + "</div>" + st + "</div></button>";
  }
  function renderPbar() {
    if (mode !== "game" && !teachPw()) { pbarEl.innerHTML = ""; return; }
    const t = selected >= 0 && isLive() && game.sq[selected] !== 0 && own(game.sq[selected] > 0) ? ABS(game.sq[selected]) : 0;
    if (!t) { pbarEl.innerHTML = "<div class='pw hint'>Tap one of your pieces to see its powers.</div>"; return; }
    const key = GLYPH[t][1], row = ps.load[humanWhite ? 0 : 1][key];
    pbarEl.innerHTML = row.map(id => pwCell(id, key)).join("");
  }
  function noTarget(id) {
    return { spearhead: "No enemy in front of this pawn", hypergamy: "No enemy in front of this pawn", advance: "No pawn can step forward", decree: "No enemy next to your king", guard: "No free square next to your king",
      ricochet: "No bounce shot from here", trample: "No empty square to jump to", cannon: "No piece to jump and capture", purple: "Nothing to aim at", timestop: "Nothing to freeze", bankai: "Needs a pawn that has moved twice",
      tower: "No free 2x2 corner next to this rook", elephant: "No free 2x2 spot next to this knight", snail: "Needs a free middle square and an enemy to chase", confession: "No enemy piece you can capture", mahoraga: "Cannot summon here" }[id] || "No target";
  }
  function armPower(id) {
    if (!humanToMove() || selected < 0) return;
    const p = P.BYID[id];
    if (armed && armed.id === id) { disarm(); return; }
    if (!P.avail(ps, humanWhite, id)) { Sound.incorrect(); Fx.toast(P.whyNot(ps, humanWhite, id) || "Not ready"); return; }
    let acts = [];
    if (p.aim !== "two") {
      acts = P.actionsFor(game, ps, id, selected);
      if (!acts.length) { Sound.incorrect(); Fx.toast(noTarget(id)); return; }
    }
    armed = { id, from: selected, aim: p.aim, acts, pick: null, picks: [] };
    legalSel = [];
    renderHighlights(); renderBanner(); renderPbar();
  }
  pbarEl.addEventListener("click", e => {
    const b = e.target.closest("[data-pw]");
    if (b) armPower(b.dataset.pw);
  });

  function dropEl(el) {
    el.classList.add("gone");
    setTimeout(() => el.remove(), 240);
  }
  function relocate(a, b) {
    const e = pieceEls[a];
    if (!e) return;
    delete pieceEls[a];
    pieceEls[b] = e;
    e.classList.add("fly");
    setTimeout(() => e.classList.remove("fly"), 300);
  }
  function shiftPieces(m, epSq) {
    if (pieceEls[m.to]) { dropEl(pieceEls[m.to]); delete pieceEls[m.to]; }
    if (epSq >= 0 && pieceEls[epSq]) { dropEl(pieceEls[epSq]); delete pieceEls[epSq]; }
    relocate(m.from, m.to);
    if (m.flag === E.FLAG.CastleKing) relocate(m.to + 1, m.to - 1);
    else if (m.flag === E.FLAG.CastleQueen) relocate(m.to - 2, m.to + 1);
  }

  function fromUci(u) {
    if (!u || u.length < 4) return null;
    const f = OF(u.charCodeAt(0) - 97, u.charCodeAt(1) - 49);
    const t = OF(u.charCodeAt(2) - 97, u.charCodeAt(3) - 49);
    const pr = u.length > 4 ? ({ q: 5, r: 4, b: 3, n: 2 })[u[4]] : 0;
    return E.generateLegal(game).find(m => m.from === f && m.to === t && (m.flag !== E.FLAG.Promotion || m.promo === pr)) || null;
  }
  function randomMove() {
    const all = P.legalMoves(game, ps);
    return all.length ? all[Math.floor(Math.random() * all.length)] : null;
  }
  function botTurn(g0) {
    if (g0 !== undefined && g0 !== gen) return;
    if (gameOver || thinking) return;
    if (game.wtm === humanWhite) return;
    thinking = true;
    thinkStart = Date.now();
    const r = ++reqId;
    if (isLive()) setStatus(ROSTER[botIndex][0] + " is thinking…");
    const fen = game.toFen(), idx = botIndex, pw = P.anyLoad(ps);
    if (C.BOTS[idx].engine !== "sf" || pw) { jsBot(r, fen, idx, pw); return; }
    SF.ready.then(() => {
      if (r !== reqId) return;
      const started = SF.go(fen, idx, uci => {
        if (r !== reqId) return;
        const m = RAND[idx] && Math.random() < RAND[idx] ? randomMove() : fromUci(uci);
        if (m) onBotMove(m, r); else jsBot(r, fen, idx, false);
      }, () => { if (r === reqId) jsBot(r, fen, idx, false); });
      if (!started) jsBot(r, fen, idx, false);
    });
  }
  function jsBot(r, fen, idx, pw) {
    const level = ROSTER[idx][2];
    if (worker) {
      worker.postMessage({ fen, level, gen: r, ps: pw ? ps : undefined });
      setTimeout(() => { if (thinking && r === reqId && replyGen !== r) { worker = null; runInline(level, r, pw); } }, 6000);
    } else runInline(level, r, pw);
  }
  function runInline(level, r, pw) {
    setTimeout(() => {
      if (r !== reqId || replyGen === r) return;
      const gc = game.clone();
      const m = pw ? P.botTurn(gc, P.clonePs(ps), level) : new window.ICBot.Bot(level).choose(gc);
      onBotMove(m, r);
    }, 30);
  }
  function onBotMove(m, r) {
    if (r !== reqId || replyGen === r) return;
    replyGen = r;
    const wait = Math.max(0, 450 - (Date.now() - thinkStart));
    setTimeout(() => {
      if (r !== reqId) return;
      thinking = false;
      if (gameOver || !m) { liveStatus(); return; }
      let pick = null;
      if (m.pw) {
        const ok = m.pw === "airdrop" ? P.airdropOk(game, ps, m) : P.actionsFor(game, ps, m.pw, m.from).some(x => x.to === m.to && x.to2 === m.to2 && x.dx === m.dx && x.dy === m.dy);
        if (ok) pick = m;
      } else {
        const all = P.legalMoves(game, ps);
        const f = all.find(x => x.from === m.from && x.to === m.to && x.flag === m.flag && x.promo === m.promo);
        if (f) pick = E.mv(f.from, f.to, f.flag, f.promo);
      }
      if (!pick) {
        const alt = randomMove();
        if (alt) pick = E.mv(alt.from, alt.to, alt.flag, alt.promo);
      }
      if (!pick) { liveStatus(); return; }
      playPly(pick, afterPly);
    }, wait);
  }

  function addMoveRow(num, white, san, ply) {
    const tbody = movesEl.querySelector("tbody");
    let tr;
    if (white) {
      tr = document.createElement("tr");
      tr.innerHTML = "<td class='n'>" + num + ".</td><td class='m'></td><td class='m'></td>";
      tbody.appendChild(tr);
    } else {
      tr = tbody.lastElementChild;
      if (!tr) { tr = document.createElement("tr"); tr.innerHTML = "<td class='n'>" + num + ".</td><td class='m'></td><td class='m'></td>"; tbody.appendChild(tr); }
    }
    const td = tr.children[white ? 1 : 2];
    td.textContent = san;
    td.dataset.ply = ply;
    movesEl.scrollTop = movesEl.scrollHeight;
  }
  function rebuildMoves() {
    movesEl.querySelector("tbody").innerHTML = "";
    plies.forEach((pl, i) => addMoveRow(Math.floor(i / 2) + 1, pl.white, pl.san, i + 1));
  }
  function markCurrent() {
    movesEl.querySelectorAll("td.m").forEach(td => {
      td.classList.toggle("cur", +td.dataset.ply === viewPly);
      if (review && review.q[+td.dataset.ply - 1]) td.dataset.q = review.q[+td.dataset.ply - 1]; else delete td.dataset.q;
    });
    const cur = movesEl.querySelector("td.cur");
    if (cur) { const top = cur.offsetTop, h = movesEl.clientHeight; if (top < movesEl.scrollTop || top > movesEl.scrollTop + h - 30) movesEl.scrollTop = top - h / 2; }
  }
  function goView(n) {
    n = Math.max(0, Math.min(plies.length, n));
    if (n === viewPly) return;
    viewPly = n;
    selected = -1; legalSel = [];
    render();
    if (isLive()) liveStatus();
    else setStatus("Move " + n + " of " + plies.length + " — press End or click the last move to resume.");
  }
  function liveStatus() {
    if (gameOver) return;
    const st = P.status(game, ps);
    if (thinking) setStatus(ROSTER[botIndex][0] + " is thinking…");
    else if (st === E.RESULT.Check) setStatus("Check!", true);
    else setStatus(turnText());
  }
  function turnText() {
    if (mode === "local") return game.wtm ? "White to move." : "Black to move.";
    return game.wtm === humanWhite ? "Your move." : "";
  }
  function onUndo() {
    if (thinking) return;
    if (mode === "game" && !gameOver && !recorded && !voided && plies.length > 0) { askVoid(); return; }
    undo();
  }
  function askVoid() {
    overlay.innerHTML = "<div class='modal'><h3>Use Undo?</h3><p>Taking a move back voids this game. You get no coins, no quest progress and no record. Undo is free when you review a finished game.</p>" +
      "<button class='btn' id='voidNo'>Keep playing</button><button class='btn ghost' id='voidYes'>Void game and undo</button></div>";
    openOverlay();
    document.getElementById("voidNo").onclick = hideOverlay;
    document.getElementById("voidYes").onclick = () => {
      voided = true;
      document.getElementById("voidTag").classList.remove("hide");
      hideOverlay();
      undo();
    };
  }
  function undo() {
    if (thinking) return;
    let n = 1;
    if (mode !== "local") while (n <= pstack.length && pstack[pstack.length - n].g.wtm !== humanWhite) n++;
    if (n > pstack.length) return;
    gen++;
    reqId++;
    SF.cancel();
    const e = pstack[pstack.length - n];
    game = e.g.clone();
    ps = JSON.parse(e.ps);
    pstack.length -= n;
    plies.length -= n; snaps.length -= n; keys.length -= n;
    viewPly = plies.length; viewCache = null;
    gameOver = false; resultTag = "*";
    selected = -1; legalSel = []; armed = null;
    resetReview();
    hideOverlay();
    rebuildMoves();
    render();
    liveStatus();
    addLog("A move was taken back");
  }

  function checkEnd() {
    let st = P.status(game, ps), guard = 0;
    while (st === P.PASS && guard++ < 6) { passTurn(); st = P.status(game, ps); }
    return applyStatus(st);
  }
  function applyStatus(st) {
    renderHighlights();
    if (st !== E.RESULT.Checkmate && st !== E.RESULT.Stalemate) {
      const last = keys[keys.length - 1];
      if (keys.filter(k => k === last).length >= 3) { gameOver = true; resultTag = "1/2-1/2"; settle("d"); endScreen("Draw", "Threefold repetition.", "draw"); return true; }
    }
    if (st === E.RESULT.Checkmate) {
      gameOver = true;
      const winner = P.loserWhite(game) ? "Black" : "White";
      resultTag = winner === "White" ? "1-0" : "0-1";
      if (mode === "local") { endScreen("Checkmate", winner + " wins by checkmate.", "win"); return true; }
      const youWon = (winner === "White") === humanWhite;
      settle(youWon ? "w" : "l");
      endScreen(youWon ? "You win!" : "Checkmate", winner + " wins by checkmate.", youWon ? "win" : "lose");
      return true;
    }
    if (st === E.RESULT.Stalemate) { gameOver = true; resultTag = "1/2-1/2"; settle("d"); endScreen("Draw", "Stalemate — no legal moves.", "draw"); return true; }
    if (st === E.RESULT.DrawFifty) { gameOver = true; resultTag = "1/2-1/2"; settle("d"); endScreen("Draw", "Fifty-move rule.", "draw"); return true; }
    if (st === E.RESULT.DrawMaterial) { gameOver = true; resultTag = "1/2-1/2"; settle("d"); endScreen("Draw", "Insufficient material.", "draw"); return true; }
    if (st === E.RESULT.Check) setStatus("Check!", true);
    else setStatus(turnText());
    return false;
  }
  function setStatus(t, bold) { statusEl.textContent = t; statusEl.classList.toggle("b", !!bold); }

  function settle(res, noPay) {
    lastNote = "";
    if (mode !== "game" || recorded) { lastReward = 0; return; }
    recorded = true;
    if (voided) { lastReward = 0; lastNote = "Undo was used, so this game does not count."; return; }
    if (res === "w") lastNote = Save.winPay(botIndex, ROSTER[botIndex][1]).first ? "First win bonus" : "Rematch win";
    lastReward = Save.result(botIndex, res, gameCaps, noPay);
    if (noPay) lastNote = "Resigning pays nothing.";
  }
  function endScreen(title, sub, kind) {
    syncReviewBtn();
    setTimeout(() => Sound[kind || "draw"](), 350);
    const rw = lastReward, note = lastNote;
    lastReward = 0;
    lastNote = "";
    const k = mode === "local" ? "over" : kind === "win" ? "win" : kind === "lose" ? "lose" : "draw";
    const vs = mode === "local" ? "" : ROSTER[botIndex][0];
    const kick = { win: "Victory over " + vs, lose: "Lost to " + vs, draw: "Draw with " + vs, over: "Game over" }[k];
    const art = k === "lose" ? BOT_ART[botIndex] : k === "win" && !humanWhite ? "bk" : "wk";
    const mv = Math.ceil(plies.length / 2);
    let line = sub + " " + mv + (mv === 1 ? " move" : " moves");
    if (mode !== "local") line += ", " + gameCaps + (gameCaps === 1 ? " piece taken." : " pieces taken.");
    else line += ".";
    overlay.innerHTML =
      "<div class='modal end " + k + "'><div class='eh'>" + discHtml(art) +
      "<div><span class='ek'>" + kick + "</span><h3>" + title + "</h3></div></div>" +
      "<div class='eb'><p class='esum'>" + line + "</p>" +
      (rw ? "<div class='erw'><span class='coin'></span><b>+<span id='rw'>0</span></b><em>" + (note || "") + "</em></div>"
          : note ? "<p class='enote'>" + note + "</p>" : "") +
      "<button class='btn' id='again'>Rematch</button>" +
      "<div class='ebtns'><button class='btn ghost' id='toMenu'>Menu</button>" +
      "<button class='btn ghost' id='close'>Review moves</button></div></div></div>";
    openOverlay();
    document.getElementById("again").onclick = () => { hideOverlay(); newGame(); };
    document.getElementById("toMenu").onclick = showBots;
    document.getElementById("close").onclick = () => { hideOverlay(); startReview(); };
    if (rw) setTimeout(() => Fx.countUp(document.getElementById("rw"), rw, 700), 350);
    if (kind === "win") setTimeout(() => Fx.confetti(window.innerWidth / 2, window.innerHeight / 3, 110), 300);
  }

  function showPromo(white, cb) {
    overlay.innerHTML = "<div class='modal'><h3>Promote</h3><div class='promo'></div></div>";
    const row = overlay.querySelector(".promo");
    [5, 4, 3, 2].forEach(t => {
      const b = document.createElement("button");
      b.style.backgroundImage = "url('" + (ART[(white ? "w" : "b") + GLYPH[t][1]] || "") + "')";
      b.onclick = () => { hideOverlay(); cb(t); };
      row.appendChild(b);
    });
    openOverlay();
  }

  function newGame() {
    humanWhite = mode === "local" || sideChoice === "w" ? true : sideChoice === "b" ? false : Math.random() < 0.5;
    flip = !humanWhite;
    game = E.startPosition();
    Fxp.warm();
    const bl = mode === "local" ? {} : P.rollLoad(C.BOTS[botIndex].pw), hl = mode === "local" ? {} : Save.loadout();
    ps = P.newState(game, humanWhite ? hl : bl, humanWhite ? bl : hl);
    try { if (P.has(ps, true, "purple") || P.has(ps, false, "purple")) Fxp.warmPw("purple"); } catch (e) {}
    try { if (P.has(ps, true, "timestop") || P.has(ps, false, "timestop")) Fxp.warmPw("timestop"); } catch (e) {}
    try { if (P.has(ps, true, "mahoraga") || P.has(ps, false, "mahoraga")) Fxp.warmPw("mahoraga"); } catch (e) {}
    resetLog();
    addLog("Game started" + (mode === "local" ? "" : " against " + ROSTER[botIndex][0]));
    gen++;
    reqId++;
    SF.cancel();
    resultTag = "*";
    recorded = false;
    voided = false;
    gameCaps = 0;
    resetReview();
    document.getElementById("voidTag").classList.add("hide");
    if (mode !== "local") mode = "game";
    resetHistory();
    for (const k in pieceEls) { pieceEls[k].remove(); delete pieceEls[k]; }
    selected = -1; legalSel = []; gameOver = false; thinking = false;
    hideOverlay();
    movesEl.querySelector("tbody").innerHTML = "";
    buildSquares();
    render();
    setStatus(mode === "local" ? "White to move." : humanWhite ? "Your move." : "");
    Sound.start();
    const g0 = gen;
    if (!humanWhite && mode !== "local") setTimeout(() => botTurn(g0), 300);
  }

  let dragEl = null, dragFrom = -1, dragMoved = false;
  boardEl.addEventListener("pointerdown", e => {
    if (!humanToMove()) return;
    const s = squareAt(e.clientX, e.clientY);
    const p = game.sq[s];
    if (p !== 0 && own(p > 0)) {
      onSquareClick(s);
      dragEl = pieceEls[s]; dragFrom = s; dragMoved = false;
      if (dragEl) { dragEl.classList.add("drag"); moveDragTo(e.clientX, e.clientY); boardEl.setPointerCapture(e.pointerId); }
    } else {
      onSquareClick(s);
    }
  });
  boardEl.addEventListener("pointermove", e => {
    if (!dragEl) return;
    dragMoved = true;
    moveDragTo(e.clientX, e.clientY);
  });
  boardEl.addEventListener("pointerup", e => {
    if (!dragEl) return;
    const to = squareAt(e.clientX, e.clientY);
    dragEl.classList.remove("drag");
    const el = dragEl; dragEl = null;
    if (dragMoved && to !== dragFrom) {
      const targets = legalSel.filter(m => m.to === to);
      if (targets.length > 0) { chooseMove(targets); return; }
      Sound.illegal();
    }
    const { x, y } = xy(dragFrom);
    el.style.left = (x * 12.5) + "%"; el.style.top = (y * 12.5) + "%";
  });
  function moveDragTo(px, py) {
    const rect = boardEl.getBoundingClientRect();
    const w = rect.width / 8;
    let left = px - rect.left - w / 2, top = py - rect.top - w / 2;
    dragEl.style.left = (left / rect.width * 100) + "%";
    dragEl.style.top = (top / rect.height * 100) + "%";
  }

  let tipEl = null;
  function hideTip() { if (tipEl) { tipEl.remove(); tipEl = null; } }
  function showTip(s) {
    if (!isLive() || mode === "local") { hideTip(); return; }
    const info = P.seen(game, ps, humanWhite, s);
    if (!info) { hideTip(); return; }
    if (!tipEl) { tipEl = document.createElement("div"); tipEl.className = "ctip"; boardEl.appendChild(tipEl); }
    const top = info.list.reduce((a, p) => (!a || P.RRANK[p.rarity] > P.RRANK[a] ? p.rarity : a), "");
    tipEl.style.setProperty("--rc", top ? RCOL[top] : "#4d5a4d");
    tipEl.innerHTML = "<h5>Confession<span>" + info.t + (info.t === 1 ? " turn" : " turns") + " left</span></h5>" +
      (info.list.length ? info.list.map(p => "<div class='cr' style='--rc:" + RCOL[p.rarity] + "'><b>" + p.name + "</b><span>" + (p.kind === "active" ? "Active" : "Passive") + " &middot; " + P.RNAME(p.rarity) + "</span></div>").join("") : "<div class='cr none'>No powers</div>");
    const { x, y } = xy(s), W = boardEl.clientWidth, w = tipEl.offsetWidth, h = tipEl.offsetHeight, cell = W / 8;
    let left = (x + 1) * cell + 6;
    if (left + w > W - 4) left = x * cell - w - 6;
    left = Math.max(4, Math.min(W - w - 4, left));
    let tp = y * cell + cell / 2 - h / 2;
    tp = Math.max(4, Math.min(W - h - 4, tp));
    tipEl.style.left = left + "px";
    tipEl.style.top = tp + "px";
  }
  boardEl.addEventListener("pointermove", e => { if (e.pointerType === "mouse" && !dragEl) showTip(squareAt(e.clientX, e.clientY)); });
  boardEl.addEventListener("pointerleave", hideTip);
  boardEl.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") { const s = squareAt(e.clientX, e.clientY); if (P.seen(game, ps, humanWhite, s)) showTip(s); else hideTip(); } });
  document.querySelectorAll("#sideSeg button").forEach(b => {
    b.onclick = () => { document.querySelectorAll("#sideSeg button").forEach(x => x.classList.remove("on")); b.classList.add("on"); sideChoice = b.dataset.side; };
  });
  document.getElementById("menuBtn").onclick = showBots;
  const muteBtn = document.getElementById("muteBtn");
  function paintMute() { muteBtn.textContent = Sound.isMuted() ? "Sound: off" : "Sound: on"; }
  muteBtn.onclick = () => { Sound.toggle(); paintMute(); Sound.unlock(); };
  const fxBtn = document.getElementById("fxBtn");
  function paintFx() { fxBtn.textContent = Fxp.enabled() ? "Effects: on" : "Effects: off"; }
  fxBtn.onclick = () => { Fxp.setEnabled(!Fxp.enabled()); paintFx(); if (Fxp.enabled()) Fxp.warm(); };
  paintFx();
  paintMute();
  document.getElementById("undoBtn").onclick = onUndo;
  document.getElementById("reviewBtn").onclick = startReview;
  boardEl.addEventListener("contextmenu", e => e.preventDefault());
  movesEl.addEventListener("click", e => {
    const td = e.target.closest("td.m");
    if (td && td.dataset.ply) goView(+td.dataset.ply);
  });
  document.addEventListener("keydown", e => {
    if (e.target && /select|input|textarea/i.test(e.target.tagName)) return;
    if (e.key === "ArrowLeft") { goView(viewPly - 1); e.preventDefault(); }
    else if (e.key === "ArrowRight") { goView(viewPly + 1); e.preventDefault(); }
    else if (e.key === "Home") { goView(0); e.preventDefault(); }
    else if (e.key === "End") { goView(plies.length); e.preventDefault(); }
  });
  document.getElementById("pgnBtn").onclick = copyPgn;
  const unlockEvents = ["pointerdown", "click", "touchend", "keydown"];
  function tryUnlock() {
    const c = Sound.unlock();
    if (c && c.state === "running") unlockEvents.forEach(ev => document.removeEventListener(ev, tryUnlock));
  }
  unlockEvents.forEach(ev => document.addEventListener(ev, tryUnlock));
  window.addEventListener("error", e => setStatus("Error: " + e.message + " (" + (e.filename || "").split("/").pop() + ":" + e.lineno + ")", true));
  window.addEventListener("unhandledrejection", e => setStatus("Error: " + (e.reason && e.reason.message ? e.reason.message : e.reason), true));
  document.getElementById("resignBtn").onclick = () => {
    if (gameOver) return; gameOver = true;
    const loserWhite = mode === "local" ? game.wtm : humanWhite;
    resultTag = loserWhite ? "0-1" : "1-0";
    settle("l", true);
    endScreen("Resigned", (loserWhite ? "White" : "Black") + " resigned.", mode === "local" ? "win" : "lose");
  };

  function pgnText() {
    const d = new Date();
    const pad = n => (n < 10 ? "0" : "") + n;
    const bot = ROSTER[botIndex][0];
    let out = '[Event "Illegal Chess"]\n[Site "temmiemanz.github.io/Illegal_Chess"]\n[Date "' + d.getFullYear() + "." + pad(d.getMonth() + 1) + "." + pad(d.getDate()) + '"]\n';
    const wn = mode === "local" ? "White" : humanWhite ? "You" : bot, bn = mode === "local" ? "Black" : humanWhite ? bot : "You";
    out += '[White "' + wn + '"]\n[Black "' + bn + '"]\n[Result "' + resultTag + '"]\n\n';
    let line = "";
    plies.forEach((pl, i) => { if (i % 2 === 0) line += (i / 2 + 1) + ". "; line += pl.san + " "; });
    return out + line + resultTag + "\n";
  }
  function copyPgn() {
    const text = pgnText();
    const done = () => { const t = statusEl.textContent, b = statusEl.classList.contains("b"); setStatus("PGN copied.", true); setTimeout(() => setStatus(t, b), 1500); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done);
    else {
      const ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch (e) {}
      ta.remove(); done();
    }
  }

  const SCREENS = { bots: "screenBots", online: "screenOnline", learn: "screenLearn", quests: "screenQuests", shop: "screenShop", inventory: "screenInventory", account: "screenAccount", play: "screenPlay" };
  let curScreen = "bots";
  let switching = false;
  let tickTimer = 0;
  const QUAL = {
    brilliant: { label: "Brilliant", sym: "!!", color: "#26c2a3" },
    great: { label: "Great", sym: "!", color: "#5b8bdc" },
    best: { label: "Best", sym: "★", color: "#6fae3a" },
    excellent: { label: "Excellent", sym: "✓", color: "#8cc152" },
    good: { label: "Good", sym: "•", color: "#9bb58a" },
    inaccuracy: { label: "Inaccuracy", sym: "?!", color: "#f0a35e" },
    mistake: { label: "Mistake", sym: "?", color: "#e8793d" },
    blunder: { label: "Blunder", sym: "??", color: "#e0524d" },
    pass: { label: "Skipped", sym: "-", color: "#7a8a7a" }
  };
  const QORDER = ["brilliant", "great", "best", "excellent", "good", "inaccuracy", "mistake", "blunder"];
  const Analyzer = (function () {
    let w = null, ready = null;
    function init() {
      if (ready) return ready;
      ready = new Promise((res, rej) => {
        try { w = new Worker("engine/stockfish-19-lite-single.js"); } catch (e) { ready = null; rej(e); return; }
        let ok = false;
        w.onmessage = e => {
          const l = typeof e.data === "string" ? e.data : "";
          if (l === "uciok") { w.postMessage("setoption name MultiPV value 2"); w.postMessage("isready"); }
          else if (l === "readyok" && !ok) { ok = true; res(); }
        };
        w.onerror = () => { ready = null; rej(new Error("engine")); };
        w.postMessage("uci");
        setTimeout(() => { if (!ok) { ready = null; rej(new Error("timeout")); } }, 10000);
      });
      return ready;
    }
    function evalPos(fen) {
      const st = new E.State().loadFen(fen);
      if (!E.generateLegal(st).length) return Promise.resolve({ cp: E.inCheck(st, st.wtm) ? -1000 : 0, alt: null, best: null });
      return new Promise(res => {
        const out = { cp: null, alt: null, best: null };
        w.onmessage = e => {
          const l = typeof e.data === "string" ? e.data : "";
          if (l.indexOf("info") === 0 && l.indexOf(" score ") > 0 && l.indexOf(" pv ") > 0 && l.indexOf("bound") < 0) {
            const mp = /multipv (\d+)/.exec(l);
            const k = mp ? +mp[1] : 1;
            const sc = /score (cp|mate) (-?\d+)/.exec(l);
            if (!sc) return;
            let v = sc[1] === "cp" ? +sc[2] : (+sc[2] > 0 ? 1000 : -1000);
            v = Math.max(-1000, Math.min(1000, v));
            if (k === 1) out.cp = v; else if (k === 2) out.alt = v;
          } else if (l.indexOf("bestmove") === 0) { out.best = l.split(" ")[1]; if (out.cp === null) out.cp = 0; res(out); }
        };
        w.postMessage("position fen " + fen);
        w.postMessage("go depth 10 movetime 700");
      });
    }
    return { init, evalPos };
  })();

  const JsAnalyzer = (function () {
    let w = null, jobs = {}, seq = 0, inline = false;
    function init() {
      if (w || inline) return Promise.resolve();
      try {
        w = new Worker("js/worker.js?v=30");
        w.onmessage = e => { const j = jobs[e.data.id]; if (j) { delete jobs[e.data.id]; j(e.data.analysis); } };
        w.onerror = () => { w = null; inline = true; Object.keys(jobs).forEach(k => { const j = jobs[k]; delete jobs[k]; j(undefined); }); };
      } catch (e) { w = null; inline = true; }
      return Promise.resolve();
    }
    function evalPos(fen) {
      const st = new E.State().loadFen(fen);
      if (!E.generateLegal(st).length) return Promise.resolve({ cp: E.inCheck(st, st.wtm) ? -1000 : 0, alt: null, best: null });
      const fallback = () => new Promise(res => setTimeout(() => res(new window.ICBot.Bot(5).analyze(st, 450, 8)), 15));
      if (inline || !w) return fallback();
      return new Promise(res => {
        const id = ++seq;
        jobs[id] = r => { if (r === undefined) fallback().then(res); else res(r); };
        w.postMessage({ analyze: true, fen, ms: 450, id });
      });
    }
    return { init, evalPos };
  })();

  function winPct(cp) { return 1 / (1 + Math.exp(-0.00368208 * cp)); }
  function uciToMove(st, u) {
    if (!u || u.length < 4) return null;
    const f = OF(u.charCodeAt(0) - 97, u.charCodeAt(1) - 49);
    const t = OF(u.charCodeAt(2) - 97, u.charCodeAt(3) - 49);
    const pr = u.length > 4 ? ({ q: 5, r: 4, b: 3, n: 2 })[u[4]] : 0;
    return E.generateLegal(st).find(m => m.from === f && m.to === t && (m.flag !== E.FLAG.Promotion || m.promo === pr)) || null;
  }
  const PVAL = { 1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 0 };
  function classify(R) {
    const q = [], loss = [], acc = { w: [], b: [] }, best = [];
    for (let k = 1; k < R.length; k++) {
      const pl = plies[k - 1];
      if (pl.pass) { q.push("pass"); loss.push(0); best.push(null); continue; }
      const before = R[k - 1], after = R[k];
      const wb = winPct(before.cp), wa = winPct(-after.cp);
      const l = Math.max(0, wb - wa);
      const st0 = new E.State().loadFen(snaps[k - 1]);
      const bm = before.best ? uciToMove(st0, before.best) : null;
      const isBest = !pl.pw && !!bm && bm.from === pl.mv.from && bm.to === pl.mv.to && (bm.flag !== E.FLAG.Promotion || bm.promo === pl.mv.promo);
      let c;
      if (isBest || l <= 0.005) {
        c = "best";
        const alt = before.alt === null ? null : winPct(before.alt);
        if (isBest && alt !== null && wb - alt >= 0.15 && wb < 0.9) c = "great";
        if (!pl.pw && (isBest || l <= 0.01) && wb < 0.8 && wa >= 0.45) {
          const st1 = new E.State().loadFen(snaps[k]);
          const pv = PVAL[ABS(st0.sq[pl.mv.from])] || 0;
          const cv = PVAL[ABS(st0.sq[pl.mv.to])] || 0;
          if (pv >= 3 && pv - cv >= 3) {
            let cheapest = 99;
            E.generateLegal(st1).forEach(m => { if (m.to === pl.mv.to) cheapest = Math.min(cheapest, PVAL[ABS(st1.sq[m.from])] || 99); });
            if (cheapest < pv) c = "brilliant";
          }
        }
      } else if (l <= 0.02) c = "excellent";
      else if (l <= 0.05) c = "good";
      else if (l <= 0.10) c = "inaccuracy";
      else if (l <= 0.20) c = "mistake";
      else c = "blunder";
      q.push(c);
      loss.push(l);
      best.push(before.best);
      acc[pl.white ? "w" : "b"].push(Math.max(0, Math.min(100, 103.1668 * Math.exp(-4.354 * l) - 3.1669)));
    }
    const avg = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0;
    const counts = { w: {}, b: {} };
    QORDER.forEach(k => { counts.w[k] = 0; counts.b[k] = 0; });
    q.forEach((c, i) => { if (counts.w[c] !== undefined) counts[plies[i].white ? "w" : "b"][c]++; });
    return { q, loss, best, R, acc: { w: avg(acc.w), b: avg(acc.b) }, counts };
  }

  function syncReviewBtn() {
    const b = document.getElementById("reviewBtn");
    const pg = P.anyLoad(ps);
    b.disabled = !(gameOver && plies.length > 0);
    b.title = "";
  }
  function resetReview() {
    reviewRun++;
    review = null;
    const box = document.getElementById("reviewBox");
    box.classList.add("hide");
    box.innerHTML = "";
  }
  async function startReview() {
    if (!plies.length) return;
    const run = ++reviewRun;
    const box = document.getElementById("reviewBox");
    box.classList.remove("hide");
    box.innerHTML = "<div class='rvprog'><span>Reviewing your game</span><div class='sbar'><i id='rvBar' style='width:0%'></i></div></div>";
    const useJs = P.anyLoad(ps);
    const AN = useJs ? JsAnalyzer : Analyzer;
    if (useJs) box.insertAdjacentHTML("beforeend", "<p class='rvnote'>Power games are reviewed with the built-in engine, so it takes a little longer. Powers are rated against normal chess moves.</p>");
    try { await AN.init(); } catch (e) {
      if (run === reviewRun) box.innerHTML = "<p class='rvnote'>Review needs the chess engine. Open the website or use Play.bat.</p>";
      return;
    }
    const n = plies.length, R = [];
    const fens = snaps.slice();
    for (let i = 0; i <= n; i++) {
      if (run !== reviewRun) return;
      if (i > 0 && i < n && plies[i].pass) R.push({ cp: -R[i - 1].cp, alt: null, best: null });
      else R.push(await AN.evalPos(fens[i]));
      const bar = document.getElementById("rvBar");
      if (bar) bar.style.width = Math.round(100 * (i + 1) / (n + 1)) + "%";
    }
    if (run !== reviewRun) return;
    review = classify(R);
    renderReview();
    Sound.notify();
    render();
  }
  function renderReview() {
    const box = document.getElementById("reviewBox");
    const you = mode === "game" ? (humanWhite ? "w" : "b") : "w";
    const other = you === "w" ? "b" : "w";
    const nameOf = s => mode === "local" ? (s === "w" ? "White" : "Black") : (s === you ? "You" : ROSTER[botIndex][0]);
    const col = s => {
      const rows = QORDER.map(k => review.counts[s][k] ? "<div class='rvrow'><i style='background:" + QUAL[k].color + "'>" + QUAL[k].sym + "</i><span>" + QUAL[k].label + "</span><b>" + review.counts[s][k] + "</b></div>" : "").join("");
      return "<div class='rvcol'><span class='rvn'>" + nameOf(s) + "</span><b class='rva'>" + review.acc[s] + "</b><span class='rvl'>accuracy</span>" + rows + "</div>";
    };
    box.innerHTML = "<h2>Game review</h2><div class='rvgrid'>" + col(you) + col(other) + "</div><div class='rvfb' id='rvFb'></div>";
    renderFb();
  }
  function renderFb() {
    const el = document.getElementById("rvFb");
    if (!el || !review) return;
    if (viewPly === 0) { el.innerHTML = "<span class='rvhint'>Click a move or use the arrow keys.</span>"; return; }
    const k = viewPly - 1, c = review.q[k], Q = QUAL[c];
    const cpW = (review.R[viewPly].cp) * (plies[k].white ? -1 : 1);
    const ev = (cpW / 100).toFixed(1);
    let txt = "<span class='rvbadge' style='background:" + Q.color + "'>" + Q.sym + "</span><b>" + plies[k].san + "</b> is " + Q.label.toLowerCase() + ".<em>Eval " + (cpW > 0 ? "+" : "") + ev + "</em>";
    if (c === "inaccuracy" || c === "mistake" || c === "blunder") {
      const st = new E.State().loadFen(snaps[k]);
      const m = uciToMove(st, review.best[k]);
      if (m) txt += "<div class='rvbest'>Best was <b>" + N.toSan(st, m) + "</b></div>";
    }
    el.innerHTML = txt;
  }
  function reviewHint() {
    if (!review || viewPly === 0) return null;
    const c = review.q[viewPly - 1];
    if (c !== "inaccuracy" && c !== "mistake" && c !== "blunder") return null;
    return uciToMove(new E.State().loadFen(snaps[viewPly - 1]), review.best[viewPly - 1]);
  }

  function syncNav() {
    document.querySelectorAll(".nav[data-screen]").forEach(b => {
      const on = b.dataset.screen === curScreen;
      b.classList.toggle("on", on);
    });
    document.getElementById("moreBtn").classList.toggle("on", ["online", "inventory", "account"].indexOf(curScreen) >= 0);
    syncBadges();
  }
  function bang(el, show) {
    let b = el.querySelector(".bang");
    if (!b && show) { b = document.createElement("b"); b.className = "bang"; b.textContent = "!"; el.appendChild(b); }
    if (b) b.style.display = show ? "" : "none";
  }
  function syncBadges() {
    const nl = Save.fresh("learn").length > 0 && curScreen !== "learn";
    const ni = Save.fresh("inv").length > 0 && curScreen !== "inventory";
    document.querySelectorAll(".nav[data-screen=learn]").forEach(b => bang(b, nl));
    document.querySelectorAll(".nav[data-screen=inventory]").forEach(b => bang(b, ni));
    bang(document.getElementById("moreBtn"), ni);
  }
  function go(name, after) {
    if (switching || name === curScreen) return;
    switching = true;
    const from = document.getElementById(SCREENS[curScreen]);
    const to = document.getElementById(SCREENS[name]);
    clearInterval(tickTimer);
    from.classList.remove("in");
    from.classList.add("out");
    setTimeout(() => {
      from.classList.add("hide");
      from.classList.remove("out");
      if (name !== "play") Fxp.world(false, true);
      if (name !== "play") { mode = "game"; document.getElementById("screenPlay").classList.remove("teach"); }
      const prevScreen = curScreen;
      curScreen = name;
      if (prevScreen === "learn") Save.clearFresh("learn");
      if (prevScreen === "inventory") Save.clearFresh("inv");
      document.body.classList.toggle("playing", name === "play");
      if (ENTER[name]) ENTER[name]();
      to.classList.remove("hide");
      void to.offsetWidth;
      to.classList.add("in");
      syncNav();
      switching = false;
      if (after) after();
    }, 170);
  }
  function showBots() {
    gen++; reqId++; SF.cancel(); thinking = false;
    hideOverlay();
    go("bots");
  }
  function startGame(i) {
    botIndex = i;
    mode = "game";
    document.getElementById("screenPlay").classList.remove("teach");
    go("play", newGame);
  }
  function startLocal() {
    mode = "local";
    document.getElementById("screenPlay").classList.remove("teach");
    go("play", newGame);
  }

  function discHtml(art) {
    return "<span class='disc" + (art[0] === "b" ? " lt" : "") + "'><img alt='' src='" + (ART[art] || "") + "'></span>";
  }
  function fmtTime(ms) {
    const t = Math.max(0, Math.floor(ms / 1000));
    const p = n => (n < 10 ? "0" : "") + n;
    return p(Math.floor(t / 3600)) + ":" + p(Math.floor(t / 60) % 60) + ":" + p(t % 60);
  }
  function tile(big, small, id, hot) {
    return "<div class='tile" + (hot ? " hot" : "") + "'><b" + (id ? " id='" + id + "'" : "") + ">" + big + "</b><span>" + small + "</span></div>";
  }
  function fillBars(host, quiet) {
    const els = host.querySelectorAll("[data-w]");
    if (quiet) { els.forEach(e => { e.style.width = e.dataset.w + "%"; }); return; }
    requestAnimationFrame(() => requestAnimationFrame(() => els.forEach(e => { e.style.width = e.dataset.w + "%"; })));
  }
  function themeById(id) { return Save.themes.find(t => t.id === id) || Save.themes[0]; }
  function titleById(id) { return Save.titles.find(t => t.id === id) || null; }
  function prevHtml(t, big) {
    return "<span class='prev" + (big ? " big" : "") + "' style='--l:" + t.light + ";--d:" + t.dark + "'></span>";
  }
  function applyTheme() {
    const t = themeById(Save.data().eq.theme);
    document.documentElement.style.setProperty("--light", t.light);
    document.documentElement.style.setProperty("--dark", t.dark);
  }

  function rarPips(list) {
    return list.map(r => "<i class='rp' style='--rc:" + RCOL[r] + "' title='" + P.RNAME(r) + "'></i>").join("");
  }
  function botRar(i) { return P.specRarities(C.BOTS[i].pw); }
  function pieceIcon(p) {
    return "<span class='pi' title='" + p.name + "' style='--vc:" + RCOL[p.rarity] + "'><img alt='' src='" + (ART["w" + p.piece] || "") + "'></span>";
  }
  function piecesRow(i) {
    const rs = botRar(i);
    return rs.length ? rarPips(rs) : "<span class='classic'>Classic chess</span>";
  }
  function makeBotCard(i, n) {
    const b = C.BOTS[i];
    const rec = Save.data().stats.bots[i] || { w: 0, l: 0, d: 0 };
    const beaten = rec.w > 0;
    const wp = Save.winPay(i);
    const c = document.createElement("button");
    c.className = "bot" + (beaten ? " done" : "");
    c.style.setProperty("--i", n);
    c.style.setProperty("--tc", b.color);
    c.innerHTML = "<span class='num'>" + (i + 1) + "</span>" + (beaten ? "<span class='ribbon'>Beaten</span>" : "") +
      discHtml(b.art) + "<span class='bn'>" + b.name + "</span><span class='be'>" + b.rating + "</span>" +
      "<span class='bpcs'>" + piecesRow(i) + "</span>" +
      "<span class='pay'><span class='coin'></span>+" + wp.pay + "<em>" + (wp.first ? "first win" : "rematch") + "</em></span>" +
      "<span class='brec'>" + (rec.w + rec.d + rec.l ? rec.w + "W " + rec.d + "D " + rec.l + "L" : "Not played") + "</span>";
    c.onclick = () => openBotInfo(i);
    return c;
  }
  function openBotInfo(i) {
    const b = C.BOTS[i];
    const rec = Save.data().stats.bots[i] || { w: 0, l: 0, d: 0 };
    const first = Save.winPay(i).first;
    const base = Save.base(i);
    const rs = botRar(i), cnt = {};
    rs.forEach(r => { cnt[r] = (cnt[r] || 0) + 1; });
    const rules = rs.length
      ? "<div class='rarsum'>" + P.RARITIES.filter(r => cnt[r]).map(r => "<span style='--rc:" + RCOL[r] + "'><i class='rp' style='--rc:" + RCOL[r] + "'></i>" + cnt[r] + " " + P.RNAME(r) + "</span>").join("") + "</div><p class='rarnote'>Which powers it gets is random every game.</p>"
      : "<p class='rarnote'>No powers. Just chess.</p>";
    overlay.innerHTML =
      "<div class='modal binfo' style='--tc:" + b.color + "'><div class='bih'>" + discHtml(b.art) +
      "<div><span class='ek'>Bot " + (i + 1) + " of " + C.BOTS.length + "</span><h3>" + b.name + "</h3><span class='bsub'>" + b.rating + " rating</span></div></div>" +
      "<div class='bib'><p class='bq'>" + b.blurb + "</p><h4>Powers</h4>" + rules +
      "<div class='bpay'><span class='coin'></span><b>+" + (first ? base : Save.winPay(i).pay) + "</b><em>" + (first ? "first win" : "rematch win") +
      (first ? "" : " (first win was +" + base + ")") + "</em></div>" +
      "<p class='bnote'>" + (rec.w + rec.d + rec.l ? "Your record: " + rec.w + "W " + rec.d + "D " + rec.l + "L" : "You have not played this bot yet.") + "</p>" +
      "<button class='btn' id='biPlay'>Play " + b.name + "</button><button class='btn ghost' id='biClose'>Close</button></div></div>";
    openOverlay();
    document.getElementById("biPlay").onclick = () => { hideOverlay(); startGame(i); };
    document.getElementById("biClose").onclick = hideOverlay;
  }
  function buildBotGrid() {
    const host = document.getElementById("botGrid");
    const hero = document.getElementById("botHero");
    const rec = Save.data().stats.bots;
    const total = C.BOTS.length;
    const beaten = C.BOTS.filter((b, i) => rec[i] && rec[i].w > 0).length;
    let nxt = C.BOTS.findIndex((b, i) => !(rec[i] && rec[i].w > 0));
    const all = nxt < 0;
    if (all) nxt = total - 1;
    const nb = C.BOTS[nxt], wp = Save.winPay(nxt);
    hero.className = "hero";
    hero.style.setProperty("--tc", nb.color);
    hero.innerHTML = "<div class='hav'>" + discHtml(nb.art) + "</div><div class='hinfo'><span class='hk'>" + (all ? "Every bot beaten. Go again?" : "Next challenge") + "</span><h3>" + nb.name + "</h3>" +
      "<span class='hm'>Bot " + (nxt + 1) + " · " + nb.rating + " rating</span><span class='hpcs'>" + piecesRow(nxt) + "</span><span class='hrew'><span class='coin'></span>+" + wp.pay + " for a win</span></div>" +
      "<button class='btn' id='heroPlay'>Play " + nb.name + "</button>";
    document.getElementById("heroPlay").onclick = () => startGame(nxt);
    host.innerHTML = "<div class='ladhead'><b>The ladder</b><span>" + beaten + " of " + total + " beaten</span><div class='sbar'><i style='width:" + Math.round(100 * beaten / total) + "%'></i></div></div><div class='botgrid ladder stagger'></div>";
    const grid = host.querySelector(".ladder");
    C.BOTS.forEach((b, i) => grid.appendChild(makeBotCard(i, i)));
  }

  let lessonQ = "";
  function lessonDisc(L) { return discHtml(L.art); }
  function fillLessons() {
    const grid = document.getElementById("learnGrid");
    const done = Save.data().lessons, fl = Save.fresh("learn"), q = lessonQ.trim().toLowerCase();
    grid.innerHTML = "";
    let shown = 0;
    LESSONS.forEach((L, i) => {
      if (q && L.name.toLowerCase().indexOf(q) < 0) return;
      const c = document.createElement("button");
      c.className = "bot" + (done[L.name] ? " done" : "");
      c.style.setProperty("--i", shown++);
      c.innerHTML = (L.pw && fl.indexOf(L.pw) >= 0 ? "<i class='shstar'>*</i>" : "") + lessonDisc(L) + "<span class='bn'>" + L.name + "</span><span class='be'>" + (L.pw ? "Power &middot; " : "") + L.steps.length + (L.steps.length === 1 ? " step" : " steps") + "</span>" +
        "<span class='bt'>" + (done[L.name] ? "Completed" : "New") + "</span>";
      c.onclick = () => startLesson(i);
      grid.appendChild(c);
    });
    if (!shown) grid.innerHTML = "<p class='lnone'>No lessons match \"" + lessonQ.replace(/[<>&]/g, "") + "\".</p>";
  }
  function buildLearn() {
    LESSONS = lessonsNow();
    lessonQ = "";
    const head = document.getElementById("learnHead");
    head.innerHTML = "<input id='lessonQ' class='lsearch' type='search' placeholder='Search lessons' autocomplete='off' spellcheck='false'>";
    head.querySelector("input").addEventListener("input", e => { lessonQ = e.target.value; fillLessons(); });
    fillLessons();
  }
  function startLesson(i) {
    lessonIdx = i; stepIdx = 0; mode = "teach";
    document.getElementById("screenPlay").classList.add("teach");
    go("play", loadStep);
  }
  function loadStep() {
    const L = LESSONS[lessonIdx], st = L.steps[stepIdx];
    hintMove = null; teachBusy = false;
    if (st.fen) {
      game = new E.State().loadFen(st.fen);
      ps = P.newState(game, st.load || {}, {});
      ps.tn = [P.LOCK, P.LOCK];
      if (st.setup) st.setup(game, ps);
      humanWhite = true; flip = false; gameOver = false; thinking = false;
      resetHistory();
      for (const k in pieceEls) { pieceEls[k].remove(); delete pieceEls[k]; }
      selected = -1; legalSel = [];
      buildSquares();
      render();
    }
    document.getElementById("teachTitle").textContent = L.name + " lesson";
    const txt = document.getElementById("teachText");
    txt.textContent = st.text;
    txt.classList.remove("swap"); void txt.offsetWidth; txt.classList.add("swap");
    document.getElementById("teachDots").innerHTML = L.steps.map((x, k) => "<i class='" + (k < stepIdx ? "on" : k === stepIdx ? "cur" : "") + "'></i>").join("");
    document.getElementById("teachNext").style.display = st.accept ? "none" : "block";
    document.getElementById("hintBtn").style.display = st.accept ? "block" : "none";
  }
  function applyTeach(m) {
    const L = LESSONS[lessonIdx], st = L.steps[stepIdx];
    selected = -1; legalSel = [];
    if (!st.accept || !st.accept(m, game)) {
      Sound.incorrect();
      boardEl.classList.remove("shake"); void boardEl.offsetWidth; boardEl.classList.add("shake");
      renderPieces(); renderHighlights();
      return;
    }
    teachBusy = true; hintMove = null;
    const epSq = m.flag === E.FLAG.EnPassant ? (game.wtm ? m.to - 8 : m.to + 8) : -1;
    const took = game.sq[m.to] !== 0 || epSq >= 0;
    game.make(m);
    shiftPieces(m, epSq);
    render();
    if (m.flag === E.FLAG.Promotion) Sound.promote();
    else if (m.flag === E.FLAG.CastleKing || m.flag === E.FLAG.CastleQueen) Sound.castle();
    else if (took) Sound.capture();
    else Sound.move(true);
    setTimeout(() => Sound.correct(), 170);
    const r = boardEl.getBoundingClientRect(), p = xy(m.to);
    Fx.confetti(r.left + (p.x + 0.5) * r.width / 8, r.top + (p.y + 0.5) * r.height / 8, 26);
    setTimeout(() => {
      stepIdx++;
      if (stepIdx >= L.steps.length) finishLesson(); else loadStep();
    }, 1000);
  }
  function applyTeachAct(a) {
    const L = LESSONS[lessonIdx], st = L.steps[stepIdx];
    selected = -1; legalSel = []; armed = null;
    if (!st.accept || !st.accept(a, game)) {
      Sound.incorrect();
      boardEl.classList.remove("shake"); void boardEl.offsetWidth; boardEl.classList.add("shake");
      render();
      return;
    }
    teachBusy = true; hintMove = null;
    const cut = a.pw && Fxp.hasPre(a.pw);
    const runAct = cb => { if (a.pw && P.BYID[a.pw].free) { P.applyFree(game, ps, a); Sound.notify(); render(); cb(); } else playPly(a, cb); };
    runAct(() => {
      setTimeout(() => Sound.correct(), 170);
      const r = boardEl.getBoundingClientRect(), p = xy(a.to >= 0 ? a.to : a.from);
      Fx.confetti(r.left + (p.x + 0.5) * r.width / 8, r.top + (p.y + 0.5) * r.height / 8, 26);
      if (st.reply) setTimeout(() => teachReply(st.reply), 800);
      setTimeout(() => {
        stepIdx++;
        if (stepIdx >= L.steps.length) finishLesson(); else loadStep();
      }, st.reply ? 2400 : cut ? 2200 : 1300);
    });
  }
  function teachReply(r) {
    if (mode !== "teach") return;
    if (r.pass) { passTurn(); render(); return; }
    const sq = s => OF(s.charCodeAt(0) - 97, s.charCodeAt(1) - 49);
    const f = P.legalMoves(game, ps).find(x => x.from === sq(r.mv[0]) && x.to === sq(r.mv[1]));
    if (f) playPly(E.mv(f.from, f.to, f.flag, f.promo), () => {});
  }
  function finishLesson() {
    const L = LESSONS[lessonIdx];
    const first = Save.lessonDone(L.name);
    Sound.lessonPass();
    Fx.confetti(window.innerWidth / 2, window.innerHeight / 2, 120);
    Fx.toast(first ? L.name + " lesson complete! +25 coins" : L.name + " lesson complete!");
    go("learn");
  }

  function questHtml(q, i) {
    const done = q.p >= q.goal;
    const lbl = q.claimed ? "Claimed" : done ? "Claim" : q.p + " / " + q.goal;
    return "<div class='quest" + (done ? " done" : "") + "' style='--i:" + i + "'><div class='qt'>" + q.text + "<span class='qr'><span class='coin'></span>" + q.reward + "</span></div>" +
      "<button class='claim' data-id='" + q.id + "'" + (done && !q.claimed ? "" : " disabled") + ">" + lbl + "</button>" +
      "<div class='bar'><i data-w='" + Math.round(100 * q.p / q.goal) + "'></i></div></div>";
  }
  function renderQuests(quiet) {
    const host = document.getElementById("questBody");
    const dq = Save.daily(), wq = Save.weekly(), ach = Save.achList();
    const doneN = dq.filter(q => q.p >= q.goal).length;
    const got = ach.filter(a => a.got).length;
    host.className = quiet === true ? "quiet" : "";
    host.innerHTML =
      "<div class='strip3 stagger'>" +
        tile(Save.data().streak.n, "day streak") + tile(doneN + " / " + dq.length, "daily quests done") +
        tile(fmtTime(Save.msToReset()), "until daily reset", "qReset", true) + tile(got + " / " + ach.length, "achievements") +
      "</div>" +
      "<div class='qcols'>" +
        "<section><h3 class='sub2'>Daily quests</h3><div class='qlist stagger'>" + dq.map(questHtml).join("") + "</div></section>" +
        "<section><h3 class='sub2'>Weekly quests</h3><div class='qlist stagger'>" + wq.map(questHtml).join("") + "</div></section>" +
      "</div>" +
      "<h3 class='sub2'>Achievements</h3>" +
      "<div class='achgrid stagger'>" + ach.map((a, i) =>
        "<div class='ach" + (a.got ? " got" : "") + "' style='--i:" + i + "'><span class='abadge'></span><div><b>" + a.name + "</b><span>" + a.desc + "</span>" + (a.title ? "<span class='atl'>Title: " + a.title + "</span>" : "") + "</div><i>" + (a.got ? "Unlocked" : "Locked") + "</i></div>").join("") +
      "</div>";
    fillBars(host, quiet === true);
    clearInterval(tickTimer);
    tickTimer = setInterval(() => {
      const el = document.getElementById("qReset");
      if (!el || curScreen !== "quests") return;
      const ms = Save.msToReset();
      el.textContent = fmtTime(ms);
    }, 1000);
  }

  function renderAccount() {
    const d = Save.data(), s = d.stats;
    const fin = s.wins + s.losses + s.draws;
    const lessonsDone = lessonsNow().filter(L => d.lessons[L.name]).length;
    const ttl = titleById(d.eq.title);
    document.getElementById("profile").innerHTML =
      "<div class='pf'>" + discHtml("wk") + "<div class='pfn'><b>Player</b><span>" + (ttl ? ttl.name : "No title yet") + "</span></div>" +
      "<div class='pfr'>" + prevHtml(themeById(d.eq.theme)) + "<div><span>Board</span><b>" + themeById(d.eq.theme).name + "</b></div></div></div>";
    const items = [
      [d.coins, "Coins", ""], [s.games, "Games played", ""], [s.wins, "Wins", ""],
      [fin ? Math.round(100 * s.wins / fin) : 0, "Win rate", "%"], [lessonsDone, "Lessons done", ""],
      [d.streak.n, "Day streak", ""], [s.best >= 0 ? ROSTER[s.best][1] : 0, "Strongest bot beaten", ""]
    ];
    const tiles = document.getElementById("tiles");
    tiles.innerHTML = "";
    items.forEach((it, i) => {
      const t = document.createElement("div");
      t.className = i === 0 ? "tile hot" : "tile";
      t.style.setProperty("--i", i);
      t.innerHTML = "<b data-suf='" + it[2] + "'>0</b><span>" + it[1] + "</span>";
      tiles.appendChild(t);
      Fx.countUp(t.querySelector("b"), it[0], 800);
    });
    const recs = document.getElementById("recs");
    recs.innerHTML = "";
    const bars = [];
    ROSTER.forEach((b, i) => {
      const r = s.bots[i] || { w: 0, l: 0, d: 0 };
      const tot = r.w + r.l + r.d;
      const row = document.createElement("div");
      row.className = "rec";
      row.style.setProperty("--i", i);
      row.innerHTML = discHtml(BOT_ART[i]) + "<span class='rn'>" + b[0] + "<em>" + b[1] + "</em></span>" +
        "<span class='rb'><i class='w'></i><i class='d'></i><i class='l'></i></span><span class='rs'>" + r.w + "W " + r.d + "D " + r.l + "L</span>";
      bars.push([row.querySelectorAll(".rb i"), tot ? [100 * r.w / tot, 100 * r.d / tot, 100 * r.l / tot] : [0, 0, 0]]);
      recs.appendChild(row);
    });
    requestAnimationFrame(() => requestAnimationFrame(() => bars.forEach(b => b[0].forEach((el, k) => { el.style.width = b[1][k] + "%"; }))));
  }

  function shopCard(kind, it, i) {
    const owned = Save.has(kind, it.id);
    const can = Save.data().coins >= it.price;
    const art = kind === "theme" ? prevHtml(it) : "<span class='chip'>" + it.name + "</span>";
    return "<div class='item" + (owned ? " owned" : "") + "' style='--i:" + i + "'>" + art + (kind === "theme" ? "<b>" + it.name + "</b>" : "") +
      "<button class='btn" + (owned || !can ? " ghost" : "") + "' data-buy='" + kind + ":" + it.id + "'" + (owned ? " disabled" : "") + ">" +
      (owned ? "Owned" : "<span class='coin'></span>" + it.price) + "</button></div>";
  }
  function renderShop(quiet) {
    const host = document.getElementById("shopBody");
    host.className = quiet === true ? "quiet" : "";
    const coins = Save.data().coins;
    const boxes = Save.boxes.map(bx => {
      const list = P.LIST.filter(p => p.cat === bx.cat).sort((a, b) => P.RRANK[a.rarity] - P.RRANK[b.rarity]);
      const found = list.filter(p => Save.has("pw", p.id)).length;
      const inside = list.map(p => "<span class='inx" + (Save.has("pw", p.id) ? " got" : "") + "' title='" + p.name + " (" + P.RNAME(p.rarity) + " " + (p.kind === "active" ? "Active" : "Passive") + ")'>" + pieceIcon(p) + "</span>").join("");
      const left = Save.boxLeft(bx.id);
      return "<div class='boxhero'><div class='boxart'>" + crateSvg() + "</div><div class='boxmid'><h3>" + bx.name + "</h3><p>" + bx.blurb + "</p>" +
        "<div class='inrow'>" + inside + "</div><span class='incount'>" + found + " of " + list.length + " found</span></div>" +
        "<button class='btn" + (coins >= bx.price && left ? "" : " ghost") + "' data-box='" + bx.id + "'>" + (left ? "Open <span class='coin'></span>" + bx.price : "All found") + "</button></div>";
    }).join("");
    host.innerHTML = "<div class='boxrow stagger'>" + boxes + "</div>" +
      "<h3 class='sub2'>Board themes</h3><div class='shopgrid stagger'>" + Save.themes.filter(t => t.price > 0).map((t, i) => shopCard("theme", t, i)).join("") + "</div>";
  }
  function rar(r) { return r.rarity ? V.rarityName(r.rarity) + ". " : ""; }
  function itemInfo(r) {
    if (r.kind === "theme") { const t = themeById(r.id); return { html: prevHtml(t, true), name: t.name + " board", rarity: r.rarity, sub: "New board unlocked. Equip it in Inventory." }; }
    if (r.kind === "pw") { const p = P.BYID[r.id]; return { html: "<span class='pbig'>" + pieceIcon(p) + "</span>", art: ART["w" + p.piece] || "", name: p.name, rarity: r.rarity, type: p.kind === "active" ? "Active" : "Passive", flavor: p.quote, sub: p.desc }; }
    if (r.kind === "title") { const t = titleById(r.id); return { html: "<span class='chip big'>" + t.name + "</span>", name: t.name, rarity: r.rarity, sub: "New title unlocked. Equip it in Inventory." }; }
    return { html: "<span class='coin big'></span>", name: "+" + r.id + " coins", sub: "You own everything, so here is a refund." };
  }
  function crateSvg() {
    const o = "#3b2616", bar1 = "55,60 67,60 145,138 145,150 133,150 55,72", bar2 = "145,60 133,60 55,138 55,150 67,150 145,72";
    return "<svg class='crate' viewBox='0 0 200 200'><g class='cr'><ellipse cx='100' cy='180' rx='66' ry='5' fill='#000' opacity='.3'/>" +
      "<g stroke='" + o + "' stroke-width='3.5' stroke-linejoin='round'><rect x='35' y='40' width='130' height='130' rx='4' fill='#b07a4e'/>" +
      "<rect x='55' y='60' width='90' height='90' fill='#1f130a'/><g class='panel'><rect x='55' y='60' width='90' height='90' fill='#8e5d38'/>" +
      "<path d='M77.5 60V150M100 60V150M122.5 60V150' stroke-width='2.5' fill='none'/>" +
      "<polygon points='" + bar1 + "' fill='#b07a4e'/><polygon points='" + bar2 + "' fill='#b07a4e'/>" +
      "<polygon points='" + bar1 + "' fill='#b07a4e' stroke='none'/><polygon points='" + bar2 + "' fill='#b07a4e' stroke='none'/></g></g>" +
      "<g fill='" + o + "'><circle cx='45' cy='50' r='3'/><circle cx='155' cy='50' r='3'/><circle cx='45' cy='160' r='3'/><circle cx='155' cy='160' r='3'/></g></g></svg>";
  }
  function openBox(id) {
    if (document.getElementById("rv")) return;
    const box = Save.boxes.find(x => x.id === id);
    if (Save.boxLeft(id) === 0) { Sound.incorrect(); Fx.toast("You already own everything in this box"); return; }
    if (Save.data().coins < box.price) { Sound.incorrect(); Fx.toast("You need " + box.price + " coins"); return; }
    const res = Save.openBox(id);
    const t = itemInfo(res);
    ICReveal.preload();
    ICReveal.play({ rarity: t.rarity || "common", type: t.type || "", color: RCOL[t.rarity] || RCOL.common, name: t.name, flavor: t.flavor || "", sub: t.sub || "", art: t.art || "", html: t.art ? "" : t.html, crate: crateSvg(), onClose: () => renderShop(true) });
  }
  const ROR = r => P.RRANK[r];
  function gemsOf(list) { return list.length ? "<span class='gems'>" + list.map(gemHtml).join("") + "</span>" : ""; }
  function disc(key, list, ring) {
    return "<span class='shd' style='--vc:" + (ring || "#4d5a4d") + "'><img alt='' src='" + (ART["w" + key] || "") + "'>" + gemsOf(list) + "</span>";
  }
  function rowList(d, key) { return d.eq.pw[key].filter(Boolean).map(id => P.BYID[id]); }
  function shBoard(d) {
    const t = themeById(d.eq.theme), back = ["r", "n", "b", "q", "k", "b", "n", "r"];
    const sq = (slot, f, rank) => {
      const list = rowList(d, slot), dark = rank === 1 ? f % 2 === 0 : f % 2 === 1;
      return "<div class='shs" + (dark ? " d" : "") + "'" + (list.length ? " style='--gc:" + RCOL[topRarity(list)] + "'" : "") + (list.length ? " data-glow='1'" : "") + "><img alt='' src='" + (ART["w" + slot] || "") + "'>" + gemsOf(list) + "</div>";
    };
    let h = "<div class='shb' style='--sl:" + t.light + ";--sd:" + t.dark + "'>";
    for (let f = 0; f < 8; f++) h += sq("p", f, 2);
    for (let f = 0; f < 8; f++) h += sq(back[f], f, 1);
    return h + "</div>";
  }
  let invTab = "powers", invSel = "p", invSlot = 0;
  function pwCard(p, d, fr) {
    const own = Save.has("pw", p.id), row = d.eq.pw[p.piece], at = row.indexOf(p.id), c = RCOL[p.rarity];
    let st = "Not found yet";
    if (own) st = at === invSlot ? "Equipped in Slot " + (at + 1) : at >= 0 ? "In Slot " + (at + 1) + " &middot; tap to move" : "Tap to equip";
    const uses = p.kind === "passive" ? (p.id === "hydra" ? "3 a game" : p.id === "thorns" ? "2 a game" : "Always on")
      : p.uses + (p.uses === 1 ? " use" : " uses") + (p.cd ? " &middot; " + p.cd + " turn cooldown" : " &middot; no cooldown");
    return "<button class='shc2" + (own && at === invSlot ? " on" : "") + (own ? "" : " lock") + "'" + (own ? "" : " disabled") + " data-pw='" + p.piece + ":" + p.id + "'>" +
      (fr.indexOf(p.id) >= 0 ? "<i class='shstar'>*</i>" : "") + disc(p.piece, [p], c) +
      "<span class='shct'><span class='shn'>" + p.name + "</span><span class='shr'>" + p.desc + "</span>" +
      "<span class='shq' style='color:" + c + "'>" + (p.kind === "active" ? "Active" : "Passive") + " &middot; " + P.RNAME(p.rarity) + "</span>" +
      "<span class='shu'>" + uses + "</span><span class='shq'><i>" + st + "</i></span></span></button>";
  }
  function renderInventory(quiet) {
    const host = document.getElementById("invBody");
    const d = Save.data();
    host.className = quiet === true ? "quiet" : "";
    const fr = Save.fresh("inv");
    if (quiet !== true) {
      invTab = "powers";
      const fs = P.PIECES.find(r => P.LIST.some(p => p.piece === r[0] && fr.indexOf(p.id) >= 0));
      invSel = fs ? fs[0] : "p";
      invSlot = 0;
    }
    const tabs = [["powers", "Powers"], ["boards", "Boards"], ["titles", "Titles"]].map(t =>
      "<button class='invt" + (invTab === t[0] ? " on" : "") + "' data-tab='" + t[0] + "'>" + t[1] + "</button>").join("");
    let body = "";
    if (invTab === "powers") {
      const cards = P.PIECES.map(r => {
        const list = rowList(d, r[0]), row = d.eq.pw[r[0]];
        const nw = P.LIST.some(p => p.piece === r[0] && fr.indexOf(p.id) >= 0);
        const two = row.map((id, i) => "<span><i style='--dc:" + (id ? RCOL[P.BYID[id].rarity] : "#3a4d3a") + "'></i>" + (id ? P.BYID[id].name : "Empty") + "</span>").join("");
        return "<button class='invs" + (invSel === r[0] ? " on" : "") + "' data-slot='" + r[0] + "'>" + (nw ? "<i class='shstar'>*</i>" : "") +
          disc(r[0], list, list.length ? RCOL[topRarity(list)] : "") + "<b>" + r[1] + "</b><span class='two'>" + two + "</span></button>";
      }).join("");
      const r = P.PIECES.find(x => x[0] === invSel), row = d.eq.pw[invSel];
      const mine = P.LIST.filter(p => p.piece === invSel).sort((a, b) => ROR(a.rarity) - ROR(b.rarity));
      const found = mine.filter(p => Save.has("pw", p.id)).length;
      const pills = [0, 1].map(i => "<button class='pill" + (invSlot === i ? " on" : "") + "' data-invslot='" + i + "'>Slot " + (i + 1) + "<small>" + (row[i] ? P.BYID[row[i]].name : "Empty") + "</small></button>").join("");
      const empty = "<button class='shc2 emptyc" + (row[invSlot] ? "" : " on") + "' data-pwclear='" + invSel + "'><span class='shd empt'><b>+</b></span><span class='shct'><span class='shn'>Empty slot</span><span class='shr'>Leave this slot with no power.</span>" +
        "<span class='shq'><i>" + (row[invSlot] ? "Tap to empty Slot " + (invSlot + 1) : "Slot " + (invSlot + 1) + " is empty") + "</i></span></span></button>";
      body = shBoard(d) + "<div class='invslots'>" + cards + "</div><h3 class='sub2'>" + r[1] + " powers <span class='cnt'>" + found + " of " + mine.length + " found</span></h3>" +
        "<div class='pillrow'>" + pills + "</div><div class='shg2'>" + empty + mine.map(p => pwCard(p, d, fr)).join("") + "</div>";
    } else if (invTab === "boards") {
      const th = Save.themes.filter(t => Save.has("theme", t.id)), cur = themeById(d.eq.theme);
      body = "<div class='shopgrid stagger'>" + th.map((t, i) =>
        "<div class='item" + (t.id === cur.id ? " owned" : "") + "' style='--i:" + i + "'>" + prevHtml(t) + "<b>" + t.name + "</b><button class='btn" + (t.id === cur.id ? " ghost" : "") + "' data-eq='theme:" + t.id + "'" + (t.id === cur.id ? " disabled" : "") + ">" + (t.id === cur.id ? "Equipped" : "Equip") + "</button></div>").join("") + "</div>";
    } else {
      const ti = Save.titles.filter(t => Save.has("title", t.id));
      body = "<div class='shopgrid stagger'>" + (ti.length ? ti.map((t, i) =>
        "<div class='item" + (t.id === d.eq.title ? " owned" : "") + "' style='--i:" + i + "'><span class='chip'>" + t.name + "</span><button class='btn" + (t.id === d.eq.title ? " ghost" : "") + "' data-eq='title:" + (t.id === d.eq.title ? "" : t.id) + "'>" + (t.id === d.eq.title ? "Unequip" : "Equip") + "</button></div>").join("") :
        "<div class='item empty'><span class='chip'>No titles yet</span><span class='tnote'>Earn achievements to unlock titles.</span><button class='btn' data-go='quests'>See achievements</button></div>") + "</div>";
    }
    host.innerHTML = "<div class='invtabs'>" + tabs + "</div>" + body;
  }

  function renderOnline() {
    document.getElementById("onlineBody").innerHTML =
      "<div class='oc' style='--i:0'><div class='oart duo'>" + discHtml("wk") + discHtml("bk") + "</div><h3>Pass and play</h3><p>Two people, one screen. Take turns on the same board.</p><button class='btn' id='localBtn'>Start a game</button></div>" +
      "<div class='oc' style='--i:1'><div class='oart rings'><i></i><i></i><i></i><b></b></div><h3>Quick match</h3><p>Get paired with a player at your level. Coming soon.</p><button class='btn ghost' disabled>Coming soon</button></div>" +
      "<div class='oc' style='--i:2'><div class='oart link'><i></i><i></i></div><h3>Play a friend</h3><p>Share a link and play across the world. Coming soon.</p><button class='btn ghost' disabled>Coming soon</button></div>";
  }

  const ENTER = { bots: buildBotGrid, online: renderOnline, learn: buildLearn, quests: renderQuests, shop: renderShop, inventory: renderInventory, account: renderAccount };

  const moreBtn = document.getElementById("moreBtn");
  const moreSheet = document.getElementById("moreSheet");
  document.querySelectorAll(".nav[data-screen]").forEach(b => { b.onclick = () => { moreSheet.classList.remove("open"); go(b.dataset.screen); }; });
  moreBtn.onclick = e => { e.stopPropagation(); moreSheet.classList.toggle("open"); };
  document.addEventListener("pointerdown", e => { if (!moreSheet.contains(e.target) && !moreBtn.contains(e.target)) moreSheet.classList.remove("open"); });
  document.getElementById("teachBack").onclick = () => go("learn");
  document.getElementById("teachNext").onclick = finishLesson;
  document.getElementById("hintBtn").onclick = () => {
    const st = LESSONS[lessonIdx].steps[stepIdx];
    if (!st.accept || teachBusy) return;
    if (st.hint) { const sq = s => OF(s.charCodeAt(0) - 97, s.charCodeAt(1) - 49); hintMove = { from: sq(st.hint[0]), to: sq(st.hint[1]) }; renderHighlights(); return; }
    hintMove = E.generateLegal(game).find(m => st.accept(m, game)) || null;
    renderHighlights();
  };
  document.getElementById("resetBtn").onclick = () => {
    overlay.innerHTML = "<div class='modal'><h3>Reset progress?</h3><p>Coins, stats, lessons and quests will be erased.</p>" +
      "<button class='btn' id='rsYes'>Reset</button><button class='btn ghost' id='rsNo'>Cancel</button></div>";
    openOverlay();
    document.getElementById("rsNo").onclick = () => hideOverlay();
    document.getElementById("rsYes").onclick = () => { Save.reset(); hideOverlay(); renderAccount(); Fx.toast("Progress reset"); };
  };
  document.addEventListener("pointerdown", e => {
    const t = e.target.closest ? e.target.closest(".btn,.nav,.bot,.claim,.seg button") : null;
    if (t && !t.disabled) Sound.click();
  });
  const coinNum = document.getElementById("coinNum");
  let lastCoins = Save.data().coins;
  coinNum.textContent = lastCoins;
  coinNum.dataset.v = lastCoins;
  applyTheme();
  Save.onChange(() => {
    if (curScreen === "shop") renderShop(true);
    if (curScreen === "inventory") renderInventory(true);
    applyTheme();
    syncBadges();
    const c = Save.data().coins;
    if (c === lastCoins) return;
    lastCoins = c;
    Fx.countUp(coinNum, c, 600);
    const pill = document.getElementById("coinPill");
    pill.classList.remove("pop"); void pill.offsetWidth; pill.classList.add("pop");
  });
  Save.onQuestDone(q => { Fx.toast("Quest complete: " + q.text); setTimeout(() => Sound.notify(), 300); });
  Save.onAchieve(a => { const tt = Save.titles.find(x => x.ach === a.id); Fx.toast("Achievement: " + a.name + (tt ? ". Title unlocked: " + tt.name : "")); setTimeout(() => Sound.achievement(), 700); });
  document.getElementById("questBody").addEventListener("click", e => {
    const b = e.target.closest(".claim");
    if (!b || b.disabled) return;
    const got = Save.claim(b.dataset.id);
    if (!got) return;
    const r = b.getBoundingClientRect();
    Sound.achievement();
    Fx.confetti(r.left + r.width / 2, r.top, 50);
    Fx.toast("+" + got + " coins");
    renderQuests(true);
  });
  document.getElementById("shopBody").addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    if (b.dataset.box) { openBox(b.dataset.box); return; }
    if (!b.dataset.buy) return;
    const parts = b.dataset.buy.split(":");
    if (Save.buy(parts[0], parts[1])) {
      Sound.correct();
      Fx.confetti(e.clientX, e.clientY, 30);
      Fx.toast("Bought!");
      renderShop(true);
    } else { Sound.incorrect(); Fx.toast("Not enough coins"); }
  });
  document.getElementById("invBody").addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    if (b.dataset.go) { go(b.dataset.go); return; }
    if (b.dataset.tab) { invTab = b.dataset.tab; renderInventory(true); return; }
    if (b.dataset.slot) { invSel = b.dataset.slot; renderInventory(true); return; }
    if (b.dataset.invslot) { invSlot = +b.dataset.invslot; renderInventory(true); return; }
    if (b.dataset.pwclear) { Save.equipPower(b.dataset.pwclear, invSlot, null); Sound.correct(); return; }
    if (b.dataset.pw) {
      const pp = b.dataset.pw.split(":");
      Save.equipPower(pp[0], invSlot, pp[1]);
      Sound.correct();
      return;
    }
    if (!b.dataset.eq) return;
    const parts = b.dataset.eq.split(":");
    Save.equip(parts[0], parts[1]);
    Sound.correct();
    renderInventory(true);
  });
  document.getElementById("onlineBody").addEventListener("click", e => {
    if (e.target.closest("#localBtn")) startLocal();
  });
  document.getElementById("chatForm").addEventListener("submit", e => {
    e.preventDefault();
    const inp = document.getElementById("chatIn"), t = inp.value.trim();
    if (!t) return;
    const d = document.createElement("div");
    d.className = "msg me";
    const sm = document.createElement("small");
    sm.textContent = "You";
    d.appendChild(sm);
    d.appendChild(document.createTextNode(t));
    chatBox.appendChild(d);
    chatBox.scrollTop = chatBox.scrollHeight;
    inp.value = "";
  });
  const playScreen = document.getElementById("screenPlay");
  playScreen.dataset.pane = "log";
  document.getElementById("mtabs").addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    document.querySelectorAll("#mtabs button").forEach(x => x.classList.toggle("on", x === b));
    playScreen.dataset.pane = b.dataset.pane;
  });
  initWorker();
  SF.init();
  buildBotGrid();
  resetHistory();
  buildSquares();
  render();
  setStatus("Your move.");
})();
