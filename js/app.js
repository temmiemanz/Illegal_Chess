(function () {
  "use strict";
  const E = window.ICEngine, N = window.ICNotation;
  const OF = E.OF, FILE = E.FILE, RANK = E.RANK, ABS = E.ABS;

  const ROSTER = [
    ["Pip", 350, 1], ["Scout", 600, 2], ["Dusty", 850, 3], ["Marlowe", 1100, 4],
    ["Nova", 1350, 5], ["Viktor", 1600, 6], ["Saint", 1900, 7], ["Mirror", 2200, 8],
    ["Kaiju", 2500, 8], ["Overlord", 2850, 8]
  ];
  const GLYPH = { 1: "wp", 2: "wn", 3: "wb", 4: "wr", 5: "wq", 6: "wk" };
  const ART = window.ICPIECES || {};
  function code(p) { const c = GLYPH[ABS(p)]; return p > 0 ? c : "b" + c[1]; }
  function img(p) { return ART[code(p)] || ""; }

  const SCALE = { 1: 0.74, 2: 0.84, 3: 0.86, 4: 0.8, 5: 0.92, 6: 0.94 };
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
    let ctx = null, muted = false;
    try { muted = localStorage.getItem("ic_mute") === "1"; } catch (e) {}
    function get() {
      if (!AC) return null;
      if (!ctx) ctx = new AC();
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    }
    function noiseBuf(c, dur) {
      const n = Math.floor(c.sampleRate * dur);
      const b = c.createBuffer(1, n, c.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
      return b;
    }
    function thud(at, vol, freq, cut) {
      const c = get(); if (!c || muted) return;
      const t = c.currentTime + at;
      const o = c.createOscillator(), g = c.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(freq * 0.45, t + 0.09);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      o.connect(g); g.connect(c.destination);
      o.start(t); o.stop(t + 0.12);
      const n = c.createBufferSource(), f = c.createBiquadFilter(), ng = c.createGain();
      n.buffer = noiseBuf(c, 0.06);
      f.type = "bandpass"; f.frequency.value = cut; f.Q.value = 0.9;
      ng.gain.setValueAtTime(vol * 1.4, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      n.connect(f); f.connect(ng); ng.connect(c.destination);
      n.start(t);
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
      move() { thud(0, 0.35, 190, 1500); },
      capture() { thud(0, 0.5, 150, 2400); thud(0.07, 0.3, 120, 1800); },
      castle() { thud(0, 0.35, 190, 1500); thud(0.14, 0.35, 210, 1500); },
      check() { tone(0, 880, 0.14, 0.12); tone(0.12, 660, 0.2, 0.12); },
      promote() { [523, 659, 784, 1047].forEach((f, i) => tone(i * 0.08, f, 0.22, 0.12)); },
      start() { thud(0, 0.3, 200, 1500); thud(0.12, 0.3, 240, 1500); },
      win() { [523, 659, 784, 1047].forEach((f, i) => tone(i * 0.12, f, 0.35, 0.14)); },
      lose() { [392, 330, 262, 196].forEach((f, i) => tone(i * 0.16, f, 0.4, 0.14, "sine")); },
      draw() { tone(0, 440, 0.3, 0.12); tone(0.18, 440, 0.4, 0.12); }
    };
  })();

  const boardEl = document.getElementById("board");
  const movesEl = document.getElementById("moves");
  const statusEl = document.getElementById("status");
  const topCard = document.getElementById("topCard");
  const botCard = document.getElementById("botCard");
  const overlay = document.getElementById("overlay");

  let game = E.startPosition();
  let humanWhite = true;
  let botIndex = 4;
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
  const pieceEls = {};
  let worker = null;

  function initWorker() {
    try {
      worker = new Worker("js/worker.js?v=4");
      worker.onmessage = e => { if (e.data && e.data.move) onBotMove(e.data.move, e.data.gen); };
      worker.onerror = () => { worker = null; if (thinking) runInline(ROSTER[botIndex][2], gen); };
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
  function resetHistory() { plies = []; snaps = [game.toFen()]; keys = [posKey(game)]; viewPly = 0; viewCache = null; }
  function isLive() { return viewPly === plies.length; }
  function viewState() {
    if (isLive()) return game;
    if (!viewCache || viewCache.ply !== viewPly) viewCache = { ply: viewPly, st: new E.State().loadFen(snaps[viewPly]) };
    return viewCache.st;
  }

  function renderPieces() {
    const seen = {};
    const st = viewState();
    for (let s = 0; s < 64; s++) {
      const p = st.sq[s];
      if (p === 0) continue;
      seen[s] = true;
      let el = pieceEls[s];
      if (!el) { el = document.createElement("div"); el.className = "pc born"; boardEl.appendChild(el); pieceEls[s] = el; }
      setArt(el, p);
      const { x, y } = xy(s);
      el.style.left = (x * 12.5) + "%";
      el.style.top = (y * 12.5) + "%";
      el.dataset.sq = s;
    }
    for (const k in pieceEls) { if (!seen[k]) { pieceEls[k].remove(); delete pieceEls[k]; } }
  }

  function renderHighlights() {
    clearLayer("hl");
    for (const k in pieceEls) pieceEls[k].classList.toggle("lift", +k === selected);
    const st = viewState();
    if (viewPly > 0) { const lm = plies[viewPly - 1].mv; addHl(lm.from, "last"); addHl(lm.to, "last"); }
    if (selected >= 0) {
      addHl(selected, "sel");
      for (const m of legalSel) {
        if (game.sq[m.to] !== 0 || m.flag === E.FLAG.EnPassant) addHl(m.to, "cap");
        else addHl(m.to, "dot");
      }
    }
    if ((!gameOver || !isLive()) && E.inCheck(st, st.wtm)) {
      const ks = st.kingSquare(st.wtm);
      if (ks >= 0) addHl(ks, "check");
    }
  }

  function render() { renderPieces(); renderHighlights(); updateCards(); markCurrent(); }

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
    const name = ROSTER[botIndex][0] + " · " + ROSTER[botIndex][1];
    const human = { nm: "You", cap: humanWhite ? whiteCapStr : blackCapStr, adv: advStr(humanWhite ? diff : -diff), white: humanWhite };
    const bot = { nm: name, cap: humanWhite ? blackCapStr : whiteCapStr, adv: advStr(humanWhite ? -diff : diff), white: !humanWhite };
    fillCard(topCard, bot, isTurn(bot.white));
    fillCard(botCard, human, isTurn(human.white));
  }
  function advStr(d) { return d > 0 ? " +" + d : ""; }
  function isTurn(white) { return !gameOver && isLive() && game.wtm === white; }
  function fillCard(card, data, active) {
    card.querySelector(".nm").textContent = data.nm;
    card.querySelector(".capx").innerHTML = data.cap + (data.adv ? "<span class='adv'>" + data.adv + "</span>" : "");
    card.querySelector(".av img").src = ART[data.white ? "wk" : "bk"] || "";
    card.classList.toggle("active", active);
  }

  function humanToMove() { return !gameOver && !thinking && isLive() && game.wtm === humanWhite; }

  function onSquareClick(s) {
    if (!humanToMove()) return;
    const p = game.sq[s];
    if (selected >= 0) {
      const targets = legalSel.filter(m => m.to === s);
      if (targets.length > 0) { chooseMove(targets); return; }
    }
    if (p !== 0 && (p > 0) === humanWhite) {
      selected = s;
      legalSel = E.generateLegal(game).filter(m => m.from === s);
      renderHighlights();
    } else { selected = -1; legalSel = []; renderHighlights(); }
  }

  function chooseMove(targets) {
    if (targets.length === 1) { applyHuman(targets[0]); return; }
    showPromo(targets[0].to > targets[0].from ? humanWhite : humanWhite, promo => {
      const m = targets.find(t => t.promo === promo) || targets[0];
      applyHuman(m);
    });
  }

  function applyHuman(m) {
    pushMove(m);
    selected = -1; legalSel = [];
    render();
    const g0 = gen;
    if (!checkEnd()) setTimeout(() => botTurn(g0), 220);
  }

  function pushMove(m) {
    if (!isLive()) { viewPly = plies.length; renderPieces(); }
    const san = N.toSan(game, m);
    const num = game.full;
    const wasWhite = game.wtm;
    const epSq = m.flag === E.FLAG.EnPassant ? (wasWhite ? m.to - 8 : m.to + 8) : -1;
    const took = game.sq[m.to] !== 0 || epSq >= 0;
    game.make(m);
    plies.push({ mv: m, san, white: wasWhite });
    snaps.push(game.toFen());
    keys.push(posKey(game));
    viewPly = plies.length;
    shiftPieces(m, epSq);
    addMoveRow(num, wasWhite, san, plies.length);
    if (E.inCheck(game, game.wtm)) Sound.check();
    else if (m.flag === E.FLAG.Promotion) Sound.promote();
    else if (m.flag === E.FLAG.CastleKing || m.flag === E.FLAG.CastleQueen) Sound.castle();
    else if (took) Sound.capture();
    else Sound.move();
  }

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

  function botTurn(g0) {
    if (g0 !== undefined && g0 !== gen) return;
    if (gameOver || thinking) return;
    if (game.wtm === humanWhite) return;
    thinking = true;
    thinkStart = Date.now();
    if (isLive()) setStatus(ROSTER[botIndex][0] + " is thinking…");
    const level = ROSTER[botIndex][2];
    const g1 = gen;
    if (worker) {
      worker.postMessage({ fen: game.toFen(), level, gen: g1 });
      setTimeout(() => { if (thinking && g1 === gen && replyGen !== g1) { worker = null; runInline(level, g1); } }, 6000);
    } else runInline(level, g1);
  }
  function runInline(level, g1) {
    setTimeout(() => {
      if (g1 !== gen || replyGen === g1) return;
      const b = new window.ICBot.Bot(level);
      onBotMove(b.choose(game.clone()), g1);
    }, 30);
  }
  function onBotMove(m, g1) {
    if (g1 !== gen || replyGen === g1) return;
    replyGen = g1;
    const wait = Math.max(0, 450 - (Date.now() - thinkStart));
    setTimeout(() => {
      if (g1 !== gen) return;
      thinking = false;
      if (gameOver || !m) { liveStatus(); return; }
      pushMove(E.mv(m.from, m.to, m.flag, m.promo));
      selected = -1; legalSel = [];
      render();
      checkEnd();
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
    movesEl.querySelectorAll("td.m").forEach(td => td.classList.toggle("cur", +td.dataset.ply === viewPly));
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
    const st = E.status(game);
    if (thinking) setStatus(ROSTER[botIndex][0] + " is thinking…");
    else if (st === E.RESULT.Check) setStatus("Check!", true);
    else setStatus(game.wtm === humanWhite ? "Your move." : "");
  }
  function undo() {
    if (thinking) return;
    const n = game.wtm === humanWhite ? 2 : 1;
    const min = humanWhite ? 0 : 1;
    if (plies.length - n < min) return;
    gen++;
    for (let i = 0; i < n; i++) game.unmake();
    plies.length -= n; snaps.length -= n; keys.length -= n;
    viewPly = plies.length; viewCache = null;
    gameOver = false; resultTag = "*";
    selected = -1; legalSel = [];
    overlay.classList.remove("show");
    rebuildMoves();
    render();
    liveStatus();
  }

  function checkEnd() { return applyStatus(E.status(game)); }
  function applyStatus(st) {
    renderHighlights();
    if (st !== E.RESULT.Checkmate && st !== E.RESULT.Stalemate) {
      const last = keys[keys.length - 1];
      if (keys.filter(k => k === last).length >= 3) { gameOver = true; resultTag = "1/2-1/2"; endScreen("Draw", "Threefold repetition.", "draw"); return true; }
    }
    if (st === E.RESULT.Checkmate) {
      gameOver = true;
      const winner = game.wtm ? "Black" : "White";
      resultTag = winner === "White" ? "1-0" : "0-1";
      const youWon = (winner === "White") === humanWhite;
      endScreen(youWon ? "You win!" : "Checkmate", winner + " wins by checkmate.", youWon ? "win" : "lose");
      return true;
    }
    if (st === E.RESULT.Stalemate) { gameOver = true; resultTag = "1/2-1/2"; endScreen("Draw", "Stalemate — no legal moves."); return true; }
    if (st === E.RESULT.DrawFifty) { gameOver = true; resultTag = "1/2-1/2"; endScreen("Draw", "Fifty-move rule."); return true; }
    if (st === E.RESULT.DrawMaterial) { gameOver = true; resultTag = "1/2-1/2"; endScreen("Draw", "Insufficient material."); return true; }
    if (st === E.RESULT.Check) setStatus("Check!", true);
    else setStatus(game.wtm === humanWhite ? "Your move." : "");
    return false;
  }
  function setStatus(t, bold) { statusEl.textContent = t; statusEl.classList.toggle("b", !!bold); }

  function endScreen(title, sub, kind) {
    setTimeout(() => Sound[kind || "draw"](), 350);
    overlay.innerHTML =
      "<div class='modal'><h3>" + title + "</h3><p>" + sub + "</p>" +
      "<button class='btn' id='again'>Rematch</button>" +
      "<button class='btn ghost' id='close'>Close</button></div>";
    overlay.classList.add("show");
    document.getElementById("again").onclick = () => { overlay.classList.remove("show"); newGame(); };
    document.getElementById("close").onclick = () => overlay.classList.remove("show");
  }

  function showPromo(white, cb) {
    overlay.innerHTML = "<div class='modal'><h3>Promote</h3><div class='promo'></div></div>";
    const row = overlay.querySelector(".promo");
    [5, 4, 3, 2].forEach(t => {
      const b = document.createElement("button");
      b.style.backgroundImage = "url('" + (ART[(humanWhite ? "w" : "b") + GLYPH[t][1]] || "") + "')";
      b.onclick = () => { overlay.classList.remove("show"); cb(t); };
      row.appendChild(b);
    });
    overlay.classList.add("show");
  }

  function newGame() {
    const sideSel = document.querySelector("#sideSeg .on").dataset.side;
    humanWhite = sideSel === "w" ? true : sideSel === "b" ? false : Math.random() < 0.5;
    botIndex = parseInt(document.getElementById("botSel").value, 10);
    flip = !humanWhite;
    game = E.startPosition();
    gen++;
    resultTag = "*";
    resetHistory();
    for (const k in pieceEls) { pieceEls[k].remove(); delete pieceEls[k]; }
    selected = -1; legalSel = []; gameOver = false; thinking = false;
    overlay.classList.remove("show");
    movesEl.querySelector("tbody").innerHTML = "";
    buildSquares();
    render();
    setStatus(humanWhite ? "Your move." : "");
    Sound.start();
    const g0 = gen;
    if (!humanWhite) setTimeout(() => botTurn(g0), 300);
  }

  let dragEl = null, dragFrom = -1, dragMoved = false;
  boardEl.addEventListener("pointerdown", e => {
    if (!humanToMove()) return;
    const s = squareAt(e.clientX, e.clientY);
    const p = game.sq[s];
    if (p !== 0 && (p > 0) === humanWhite) {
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

  document.querySelectorAll("#sideSeg button").forEach(b => {
    b.onclick = () => { document.querySelectorAll("#sideSeg button").forEach(x => x.classList.remove("on")); b.classList.add("on"); };
  });
  document.getElementById("newBtn").onclick = newGame;
  const muteBtn = document.getElementById("muteBtn");
  function paintMute() { muteBtn.textContent = Sound.isMuted() ? "Sound: off" : "Sound: on"; }
  muteBtn.onclick = () => { Sound.toggle(); paintMute(); Sound.unlock(); };
  paintMute();
  document.getElementById("undoBtn").onclick = undo;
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
    resultTag = humanWhite ? "0-1" : "1-0";
    endScreen("Resigned", (humanWhite ? "White" : "Black") + " resigned.", "lose");
  };

  function pgnText() {
    const d = new Date();
    const pad = n => (n < 10 ? "0" : "") + n;
    const bot = ROSTER[botIndex][0];
    let out = '[Event "Illegal Chess"]\n[Site "temmiemanz.github.io/Illegal_Chess"]\n[Date "' + d.getFullYear() + "." + pad(d.getMonth() + 1) + "." + pad(d.getDate()) + '"]\n';
    out += '[White "' + (humanWhite ? "You" : bot) + '"]\n[Black "' + (humanWhite ? bot : "You") + '"]\n[Result "' + resultTag + '"]\n\n';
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

  (function () {
    const sel = document.getElementById("botSel");
    ROSTER.forEach((b, i) => { const o = document.createElement("option"); o.value = i; o.textContent = b[0] + " — " + b[1]; sel.appendChild(o); });
    sel.value = 4;
  })();

  initWorker();
  resetHistory();
  buildSquares();
  render();
  setStatus("Your move.");
})();
