(function (root) {
  "use strict";
  const E = root.ICEngine;
  const ABS = E.ABS;

  const INF = 1000000, MATE = 900000, MAXPLY = 64;
  const VALUE = [0, 100, 320, 330, 500, 900, 0, 0, 0, 0, 0];
  const PHASE = [0, 0, 1, 1, 2, 4, 0, 0, 0, 0, 0];
  const VAR = root.ICVariants || { list: [], byId: {} };
  const VPST = {};
  const ANCHOR = [[0, 0], [2, 100], [5.25, 320], [8.75, 340], [14, 500], [22.75, 900], [40, 1500]];
  function fenOf(cells) {
    const rows = [];
    for (let r = 7; r >= 0; r--) {
      let row = "", gap = 0;
      for (let f = 0; f < 8; f++) {
        const c = cells[r * 8 + f];
        if (!c) { gap++; continue; }
        if (gap) { row += gap; gap = 0; }
        row += c;
      }
      rows.push(row + (gap ? gap : ""));
    }
    return rows.join("/") + " w - - 0 1";
  }
  function reach(v, s, full) {
    const cells = new Array(64).fill("");
    const wk = s === 0 ? 7 : 0, bk = s === 63 ? 56 : 63;
    if (full) for (let i = 0; i < 64; i++) cells[i] = "p";
    cells[wk] = "K"; cells[bk] = "k"; cells[s] = v.fen.toUpperCase();
    const g = new E.State().loadFen(fenOf(cells));
    const out = new Set();
    for (const m of E.generatePseudo(g)) if (m.from === s && m.to !== wk && m.to !== bk) out.add(m.to);
    return out;
  }
  function profile(v) {
    const mob = new Array(64);
    let sum = 0;
    for (let s = 0; s < 64; s++) {
      const u = reach(v, s, false);
      reach(v, s, true).forEach(x => u.add(x));
      mob[s] = u.size; sum += u.size;
    }
    const avg = sum / 64;
    let value;
    if (v.pawn) value = Math.round(70 + 12 * avg);
    else {
      let k = 0;
      while (k < ANCHOR.length - 2 && avg > ANCHOR[k + 1][0]) k++;
      const a = ANCHOR[k], b = ANCHOR[k + 1];
      value = Math.round(a[1] + (b[1] - a[1]) * Math.min(1, (avg - a[0]) / (b[0] - a[0])));
    }
    const pst = mob.map(m => Math.max(-45, Math.min(45, Math.round(6 * (m - avg)))));
    return { value, avg, pst };
  }
  VAR.list.forEach(v => {
    const pf = profile(v);
    VALUE[v.id] = pf.value; PHASE[v.id] = PHASE[v.baseT];
    VPST[v.id] = v.pawn ? null : pf.pst;
    v.autoValue = pf.value; v.autoMobility = Math.round(pf.avg * 10) / 10;
  });
  function bt(type) { return type > 6 ? VAR.byId[type].baseT : type; }

  const PawnMg = [0,0,0,0,0,0,0,0, 5,10,10,-20,-20,10,10,5, 5,-5,-10,0,0,-10,-5,5,
    0,0,0,20,20,0,0,0, 5,5,10,25,25,10,5,5, 10,10,20,30,30,20,10,10,
    50,50,50,50,50,50,50,50, 0,0,0,0,0,0,0,0];
  const PawnEg = [0,0,0,0,0,0,0,0, 10,10,10,10,10,10,10,10, 10,10,10,10,10,10,10,10,
    20,20,20,20,20,20,20,20, 35,35,35,35,35,35,35,35, 60,60,60,60,60,60,60,60,
    100,100,100,100,100,100,100,100, 0,0,0,0,0,0,0,0];
  const KnightMg = [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,5,5,0,-20,-40, -30,5,10,15,15,10,5,-30,
    -30,0,15,20,20,15,0,-30, -30,5,15,20,20,15,5,-30, -30,0,10,15,15,10,0,-30,
    -40,-20,0,0,0,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50];
  const BishopMg = [-20,-10,-10,-10,-10,-10,-10,-20, -10,5,0,0,0,0,5,-10, -10,10,10,10,10,10,10,-10,
    -10,0,10,10,10,10,0,-10, -10,5,5,10,10,5,5,-10, -10,0,5,10,10,5,0,-10,
    -10,0,0,0,0,0,0,-10, -20,-10,-10,-10,-10,-10,-10,-20];
  const RookMg = [0,0,0,5,5,0,0,0, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5,
    -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 5,10,10,10,10,10,10,5, 0,0,0,0,0,0,0,0];
  const QueenMg = [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,5,0,0,0,0,-10, -10,5,5,5,5,5,0,-10,
    0,0,5,5,5,5,0,-5, -5,0,5,5,5,5,0,-5, -10,0,5,5,5,5,0,-10,
    -10,0,0,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20];
  const KingMg = [20,30,10,0,0,10,30,20, 20,20,0,0,0,0,20,20, -10,-20,-20,-20,-20,-20,-20,-10,
    -20,-30,-30,-40,-40,-30,-30,-20, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30];
  const KingEg = [-50,-30,-30,-30,-30,-30,-30,-50, -30,-30,0,0,0,0,-30,-30, -30,-10,20,30,30,20,-10,-30,
    -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30,
    -30,-20,-10,0,0,-10,-20,-30, -50,-40,-30,-20,-20,-30,-40,-50];

  function pstMg(type, idx) {
    if (type > 6 && VPST[type]) return VPST[type][idx];
    switch (bt(type)) {
      case 1: return PawnMg[idx]; case 2: return KnightMg[idx]; case 3: return BishopMg[idx];
      case 4: return RookMg[idx]; case 5: return QueenMg[idx]; case 6: return KingMg[idx]; default: return 0;
    }
  }
  function pstEg(type, idx) {
    return type === 6 ? KingEg[idx] : (bt(type) === 1 ? PawnEg[idx] : pstMg(type, idx));
  }

  function evaluate(g) {
    let mg = 0, eg = 0, phase = 0, wb = 0, bb = 0;
    for (let i = 0; i < 64; i++) {
      const p = g.sq[i];
      if (p === 0) continue;
      const type = ABS(p), white = p > 0;
      phase += PHASE[type];
      if (type === 3) { if (white) wb++; else bb++; }
      const idx = white ? i : (i ^ 56);
      const vMg = VALUE[type] + pstMg(type, idx);
      const vEg = VALUE[type] + pstEg(type, idx);
      if (white) { mg += vMg; eg += vEg; } else { mg -= vMg; eg -= vEg; }
    }
    if (wb >= 2) { mg += 30; eg += 45; }
    if (bb >= 2) { mg -= 30; eg -= 45; }
    if (phase > 24) phase = 24;
    const score = ((mg * phase + eg * (24 - phase)) / 24) | 0;
    return (g.wtm ? score : -score) + 10;
  }

  function posHash(g) {
    let h = g.wtm ? 2166136261 : 16777619;
    for (let i = 0; i < 64; i++) h = Math.imul(h ^ (g.sq[i] + 16), 16777619);
    return h ^ (g.ep + 1) ^ ((g.WK ? 1 : 0) | (g.WQ ? 2 : 0) | (g.BK ? 4 : 0) | (g.BQ ? 8 : 0)) << 8;
  }

  class Bot {
    constructor(level) {
      this.level = level || 3;
      this.killers = Array.from({ length: MAXPLY }, () => [null, null]);
      this.history = new Int32Array(64 * 64);
      this.rng = Math.random;
    }
    cfg() {
      switch (this.level) {
        case 1: return { depth: 2, ms: 60, margin: 500 };
        case 2: return { depth: 3, ms: 120, margin: 320 };
        case 3: return { depth: 4, ms: 200, margin: 200 };
        case 4: return { depth: 5, ms: 320, margin: 120 };
        case 5: return { depth: 6, ms: 480, margin: 70 };
        case 6: return { depth: 8, ms: 700, margin: 35 };
        case 7: return { depth: 10, ms: 900, margin: 15 };
        default: return { depth: 14, ms: 1200, margin: 0 };
      }
    }
    choose(g, rootIn, extras) {
      const root = rootIn || E.generateLegal(g);
      extras = extras || [];
      if (root.length === 0 && extras.length === 0) return null;
      if (root.length === 1 && extras.length === 0) return root[0];
      const cfg = this.cfg();
      this.t0 = Date.now(); this.budget = cfg.ms; this.aborted = false; this.path = [posHash(g)];
      this.history.fill(0);
      let scored = root.map(m => [m, 0]);
      let done = 0;
      if (scored.length) {
        scored = this.orderRoot(g, scored);
        for (let depth = 1; depth <= cfg.depth; depth++) {
          const res = this.searchRoot(g, scored, depth);
          if (this.aborted) break;
          scored = res;
          done = depth;
          if (Date.now() - this.t0 > this.budget) break;
        }
      }
      if (extras.length) {
        const dd = Math.max(1, Math.min(done || 1, 4));
        this.aborted = false; this.t0 = Date.now(); this.budget = Math.max(200, cfg.ms);
        for (const x of extras) {
          this.path = [posHash(x.g)];
          let sc = -this.negamax(x.g, dd - 1, -INF, INF, 1);
          if (this.aborted) { this.aborted = false; this.t0 = Date.now(); sc = -this.quiescence(x.g, -INF, INF, 1); }
          scored.push([x.a, sc + (x.bonus || 0) - 60]);
        }
        scored.sort((a, b) => b[1] - a[1]);
      }
      return this.skillPick(scored, cfg.margin);
    }
    analyze(g, ms, maxDepth) {
      const root = E.generateLegal(g);
      if (root.length === 0) return null;
      this.t0 = Date.now(); this.budget = ms; this.aborted = false; this.path = [posHash(g)];
      this.history.fill(0);
      let scored = this.orderRoot(g, root.map(m => [m, 0]));
      for (let depth = 1; depth <= maxDepth; depth++) {
        const res = this.searchRoot(g, scored, depth);
        if (this.aborted) break;
        scored = res;
        if (Date.now() - this.t0 > ms) break;
      }
      const cl = v => Math.abs(v) > MATE - 200 ? (v > 0 ? 1000 : -1000) : Math.max(-1000, Math.min(1000, v));
      const m = scored[0][0];
      const names = "?nbrq";
      const uci = E.sqName(m.from) + E.sqName(m.to) + (m.flag === E.FLAG.Promotion ? names[m.promo - 1] : "");
      return { cp: cl(scored[0][1]), alt: scored.length > 1 ? cl(scored[1][1]) : null, best: uci };
    }
    searchRoot(g, ordered, depth) {
      const scored = [];
      for (const [m] of ordered) {
        g.make(m);
        const score = -this.negamax(g, depth - 1, -INF, INF, 1);
        g.unmake();
        if (this.aborted) { scored.sort((a, b) => b[1] - a[1]); return scored.length ? scored : ordered; }
        scored.push([m, score]);
      }
      scored.sort((a, b) => b[1] - a[1]);
      return scored;
    }
    negamax(g, depth, alpha, beta, ply) {
      if (this.aborted) return 0;
      if ((Date.now() - this.t0) > this.budget) { this.aborted = true; return 0; }
      if (depth <= 0) return this.quiescence(g, alpha, beta, ply);
      const moves = E.generateLegal(g);
      const chk = E.inCheck(g, g.wtm);
      if (moves.length === 0) return chk ? -MATE + ply : 0;
      if (g.half >= 100) return 0;
      const key = posHash(g);
      for (let i = this.path.length - 2; i >= 0; i -= 2) if (this.path[i] === key) return 0;
      if (chk && ply < 20) depth++;
      this.path.push(key);
      this.order(g, moves, ply);
      for (const m of moves) {
        g.make(m);
        const score = -this.negamax(g, depth - 1, -beta, -alpha, ply + 1);
        g.unmake();
        if (this.aborted) { this.path.pop(); return 0; }
        if (score >= beta) {
          if (g.sq[m.to] === 0 && m.flag !== E.FLAG.EnPassant) {
            this.killers[ply][1] = this.killers[ply][0];
            this.killers[ply][0] = m;
            this.history[m.from * 64 + m.to] += depth * depth;
          }
          this.path.pop();
          return beta;
        }
        if (score > alpha) alpha = score;
      }
      this.path.pop();
      return alpha;
    }
    quiescence(g, alpha, beta, ply) {
      if (ply >= MAXPLY - 1) return evaluate(g);
      const moves = E.generateLegal(g);
      const chk = E.inCheck(g, g.wtm);
      if (chk && moves.length === 0) return -MATE + ply;
      let stand = -INF;
      if (!chk) {
        stand = evaluate(g);
        if (stand >= beta) return beta;
        if (stand > alpha) alpha = stand;
      }
      const caps = [];
      for (const m of moves)
        if (chk || g.sq[m.to] !== 0 || m.flag === E.FLAG.EnPassant || m.flag === E.FLAG.Promotion) caps.push(m);
      caps.sort((a, b) => this.mvv(g, b) - this.mvv(g, a));
      for (const m of caps) {
        g.make(m);
        const score = -this.quiescence(g, -beta, -alpha, ply + 1);
        g.unmake();
        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
      }
      return alpha;
    }
    orderRoot(g, moves) { return moves.slice().sort((a, b) => this.moveScore(g, b[0], 0) - this.moveScore(g, a[0], 0)); }
    order(g, moves, ply) { moves.sort((a, b) => this.moveScore(g, b, ply) - this.moveScore(g, a, ply)); }
    moveScore(g, m, ply) {
      const victim = ABS(g.sq[m.to]);
      if (victim !== 0) return 1000000 + VALUE[victim] * 16 - VALUE[ABS(g.sq[m.from])];
      if (m.flag === E.FLAG.Promotion) return 900000 + VALUE[m.promo];
      const k = this.killers[ply];
      if (k[0] && k[0].from === m.from && k[0].to === m.to && k[0].flag === m.flag) return 800000;
      if (k[1] && k[1].from === m.from && k[1].to === m.to && k[1].flag === m.flag) return 700000;
      return this.history[m.from * 64 + m.to];
    }
    mvv(g, m) { return VALUE[ABS(g.sq[m.to])] * 16 - VALUE[ABS(g.sq[m.from])]; }
    skillPick(scored, margin) {
      if (scored.length === 0) return null;
      const best = scored[0][1];
      if (margin <= 0) return scored[0][0];
      const weights = new Array(scored.length).fill(0);
      let total = 0;
      for (let i = 0; i < scored.length; i++) {
        const loss = best - scored[i][1];
        if (loss > margin) continue;
        let w = margin - loss + 1; w *= w; weights[i] = w; total += w;
      }
      let r = this.rng() * total;
      for (let i = 0; i < scored.length; i++) { r -= weights[i]; if (r <= 0) return scored[i][0]; }
      return scored[0][0];
    }
  }

  root.ICBot = { Bot, evaluate };
})(typeof window !== "undefined" ? window : globalThis);
