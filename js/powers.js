(function (root) {
  "use strict";
  const E = root.ICEngine;
  const OF = E.OF, FILE = E.FILE, RANK = E.RANK, ONB = E.ONB, ABS = E.ABS, FLAG = E.FLAG;

  const RARITIES = ["common", "rare", "epic", "legendary"];
  const PIECES = [["p", "Pawn", "Pawns"], ["n", "Knight", "Knights"], ["b", "Bishop", "Bishops"], ["r", "Rook", "Rooks"], ["q", "Queen", "Queens"], ["k", "King", "Kings"]];
  const TYPE = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 };
  const CATS = [["basic", "Basic"], ["random", "Random"], ["anime", "Anime"]];

  const LIST = [
    { id: "spearhead", name: "Spearhead", piece: "p", cat: "basic", rarity: "common", kind: "active", uses: 2, cd: 4, aim: "target",
      desc: "Capture the enemy in front of this pawn and move into its square. Not kings or queens.", quote: "Poke the thing in front of you." },
    { id: "advance", name: "Advance", piece: "k", cat: "basic", rarity: "common", kind: "active", uses: 2, cd: 4, aim: "now",
      desc: "All your pawns step forward one square if they can.", quote: "All the pawns move forward. That's it. That's the power." },
    { id: "decree", name: "Royal Decree", piece: "k", cat: "basic", rarity: "common", kind: "active", uses: 2, cd: 4, aim: "target",
      desc: "Push an enemy next to your king one square away. Not kings.", quote: "Because I said so. - The King" },
    { id: "guard", name: "Royal Guard", piece: "r", cat: "basic", rarity: "common", kind: "active", uses: 2, cd: 3, aim: "target",
      desc: "This rook jumps next to your king.", quote: "A guard. Next to the king. Guarding." },
    { id: "ricochet", name: "Ricochet", piece: "b", cat: "basic", rarity: "common", kind: "active", uses: 2, cd: 3, aim: "target",
      desc: "Slide diagonally and bounce off the edge once. You can capture after the bounce.", quote: "The wall is not the end. It is a suggestion to turn." },
    { id: "trample", name: "Trample", piece: "n", cat: "basic", rarity: "common", kind: "active", uses: 1, cd: 0, aim: "target",
      desc: "Jump to an empty square and crush the enemy pawns beside it.", quote: "Sorry about the pawns. (Not sorry.)" },
    { id: "cannon", name: "Cannon", piece: "r", cat: "basic", rarity: "rare", kind: "active", uses: 2, cd: 4, aim: "target",
      desc: "Jump one piece in a line and capture the enemy behind it. Not kings.", quote: "It's a cannon. You know what it does." },
    { id: "airdrop", name: "Airdrop", piece: "b", cat: "basic", rarity: "rare", kind: "active", uses: 1, cd: 0, aim: "two",
      desc: "Mark 2 empty squares. Two moves later, a bishop lands on each.", quote: "Two bishops, delivered. Tipping is optional." },
    { id: "hydra", name: "Hydra", piece: "p", cat: "basic", rarity: "epic", kind: "passive", uses: 3, cd: 0, aim: "",
      desc: "A taken pawn grows back on its starting square, 3 times a game.", quote: "Take a pawn. It grows back. Rude." },
    { id: "vampirism", name: "Vampirism", piece: "q", cat: "basic", rarity: "epic", kind: "passive", uses: 0, cd: 0, aim: "",
      desc: "When your queen takes a knight or bigger, a used charge comes back. Your queen's own powers first, even one-use ones. Other powers need 2 or more uses.", quote: "She takes a bite. You feel better." },
    { id: "hypergamy", name: "Hypergamy", piece: "p", cat: "random", rarity: "common", kind: "active", uses: 2, cd: 4, aim: "target",
      desc: "The enemy in front of this pawn dies. The pawn stays put. Not kings or queens.", quote: "Evil Hypergamy." },
    { id: "guilt", name: "Guilt", piece: "b", cat: "random", rarity: "rare", kind: "passive", uses: 0, cd: 0, aim: "",
      desc: "Whatever takes this bishop cannot move for 2 turns. Not kings.", quote: "Guilt is just a move you can't take back." },
    { id: "purple", name: "Hollow Purple", piece: "q", cat: "anime", rarity: "legendary", kind: "active", uses: 1, cd: 0, aim: "line",
      desc: "Erase everything in a straight line to the edge of the board, yours too. Kings block it. Your queen rests 3 turns.", quote: "Throughout Heaven and Earth, I alone am the honored one." },
    { id: "timestop", name: "The World", piece: "k", cat: "anime", rarity: "legendary", kind: "active", uses: 1, cd: 0, aim: "now",
      desc: "Time stops. Every piece freezes, even yours, but your king can still move. You get 5 free king moves.", quote: "ZA WARUDO!" },
    { id: "bankai", name: "Bankai", piece: "p", cat: "anime", rarity: "legendary", kind: "active", uses: 2, cd: 0, aim: "target",
      desc: "A pawn that has moved twice is a queen for one move. Reach the last rank to keep it.", quote: "Bankai! Tensa Zangetsu." },
    { id: "thorns", name: "Thorns", piece: "p", cat: "basic", rarity: "rare", kind: "passive", uses: 2, cd: 0, aim: "",
      desc: "When a pawn or knight takes one of your pawns, that piece dies too. 2 times a game.", quote: "Pretty. Sharp. Not for you." },
    { id: "tower", name: "Tower", piece: "r", cat: "basic", rarity: "epic", kind: "active", uses: 1, cd: 0, aim: "target",
      desc: "Your rook becomes one corner of a 2x2 tower. Tap the opposite corner. The tower cannot move or be taken and blocks lines for 5 turns.", quote: "I am a rook. I am also a building now." },
    { id: "confession", name: "Confession", piece: "b", cat: "random", rarity: "rare", kind: "active", uses: 2, cd: 0, aim: "target", free: true, noBot: true,
      desc: "Pick one enemy piece you can capture. For 3 turns, hover it to see its powers. Not its uses. This does not use your turn.", quote: "Bless me. I know what you did." },
    { id: "elephant", name: "Elephant", piece: "n", cat: "random", rarity: "epic", kind: "active", uses: 1, cd: 0, aim: "now",
      desc: "A 2x2 elephant appears at the closest free spot next to this knight. It wanders on its own for 12 moves. It cannot take or be taken, and it blocks lines.", quote: "The elephant in the room. Literally." },
    { id: "mahoraga", name: "Summon Mahoraga", piece: "q", cat: "anime", rarity: "legendary", kind: "active", uses: 1, cd: 0, aim: "now",
      desc: "Your queen is replaced by Mahoraga. It moves like a king, sees twice as far, and hunts the weakest then closest piece of either team. It cannot be taken.", quote: "I'm dying first. Good luck." },
    { id: "snail", name: "Immortal Snail", piece: "q", cat: "random", rarity: "legendary", kind: "active", uses: 1, cd: 0, aim: "target",
      desc: "Put a snail on a free middle square. It crawls like a king after one random enemy piece (not a queen or king) and dies when it takes it. It cannot be taken.", quote: "Slow. Patient. Inevitable." }
  ];
  const BYID = {};
  LIST.forEach(p => { BYID[p.id] = p; });
  const RRANK = { common: 0, rare: 1, epic: 2, legendary: 3 };
  const RNAME = r => (r ? r[0].toUpperCase() + r.slice(1) : "");

  const DIR8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const ORTH = DIR8.slice(0, 4), DIAG = DIR8.slice(4);
  const KN = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const PASS = 99;
  const LOCK = 3;
  const MID = [27, 28, 35, 36];
  const WEIGHT = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6 };
  const SOLID = 7;
  const isSolid = p => ABS(p) >= SOLID;
  const sd = white => (white ? 0 : 1);
  const fwd = white => (white ? 1 : -1);
  const lastRank = white => (white ? 7 : 0);

  function emptyLoad() { return { p: [null, null], n: [null, null], b: [null, null], r: [null, null], q: [null, null], k: [null, null] }; }
  function normLoad(l) {
    const o = emptyLoad();
    for (const k in o) {
      const src = (l && l[k]) || [];
      for (let i = 0; i < 2; i++) {
        const id = src[i];
        const p = id ? BYID[id] : null;
        o[k][i] = p && p.piece === k && o[k].indexOf(id) < 0 ? id : null;
      }
    }
    return o;
  }
  function newState(g, loadW, loadB) {
    const ps = { load: [normLoad(loadW), normLoad(loadB)], uses: [{}, {}], cd: [{}, {}], hydra: [3, 3], fz: [], drops: [], pw: {}, ts: null,
      tn: [0, 0], id: {}, nid: 0, tw: [], cr: [], conf: [], rs: (Math.random() * 4294967296) | 0 };
    for (let s = 0; s < 64; s++) {
      if (ABS(g.sq[s]) === 1) ps.pw[s] = { m: 0, f: FILE(s) };
      if (g.sq[s] !== 0 && !isSolid(g.sq[s])) ps.id[s] = ++ps.nid;
    }
    return ps;
  }
  function rnd(ps) {
    let t = (ps.rs = (ps.rs + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function idAt(ps, sq) { if (!ps.id[sq]) ps.id[sq] = ++ps.nid; return ps.id[sq]; }
  function sqOfId(g, ps, id) {
    if (!id) return -1;
    for (const k in ps.id) if (ps.id[k] === id && g.sq[k] !== 0) return +k;
    return -1;
  }
  function mvid(ps, a, b) { if (ps.id[a]) { ps.id[b] = ps.id[a]; delete ps.id[a]; } }
  function cells4(o) { return [o, o + 1, o + 8, o + 9]; }
  function towerCells(rk, c) { return [rk, c, OF(FILE(c), RANK(rk)), OF(FILE(rk), RANK(c))]; }
  function clonePs(ps) { return JSON.parse(JSON.stringify(ps)); }
  function equippedIds(ps, white) {
    const out = [], l = ps.load[sd(white)];
    PIECES.forEach(p => l[p[0]].forEach(id => { if (id && out.indexOf(id) < 0) out.push(id); }));
    return out;
  }
  function has(ps, white, id) { return equippedIds(ps, white).indexOf(id) >= 0; }
  function anyLoad(ps) { return equippedIds(ps, true).length + equippedIds(ps, false).length > 0; }
  function usesLeft(ps, white, id) { const v = ps.uses[sd(white)][id]; return v === undefined ? BYID[id].uses : v; }
  function cdLeft(ps, white, id) { return ps.cd[sd(white)][id] || 0; }
  function unlocked(ps, white) { return ps.tn[sd(white)] >= LOCK; }
  function avail(ps, white, id) {
    const p = BYID[id];
    return !!p && p.kind === "active" && has(ps, white, id) && usesLeft(ps, white, id) > 0 && cdLeft(ps, white, id) === 0 && unlocked(ps, white);
  }
  function whyNot(ps, white, id) {
    if (usesLeft(ps, white, id) <= 0) return "No uses left";
    if (!unlocked(ps, white)) return "Powers unlock on turn " + (LOCK + 1);
    const c = cdLeft(ps, white, id);
    return c > 0 ? "Ready in " + c + (c === 1 ? " turn" : " turns") : "";
  }

  function frozenAt(ps, g, sq) {
    for (const e of ps.fz) if (e.sq === sq && g.sq[sq] === e.pc) return e;
    return null;
  }
  function mahNear(g, white) {
    const k = g.kingSquare(white);
    if (k < 0) return false;
    const f = FILE(k), r = RANK(k);
    for (const d of DIR8) if (ONB(f + d[0], r + d[1]) && ABS(g.sq[OF(f + d[0], r + d[1])]) === 10) return true;
    return false;
  }
  function inCheckPw(g, ps, white) {
    if (mahNear(g, white)) return true;
    if (!ps.fz.length) return E.inCheck(g, white);
    const hid = [];
    for (const e of ps.fz) if (g.sq[e.sq] === e.pc && (e.pc > 0) !== white) { hid.push([e.sq, e.pc]); g.sq[e.sq] = white ? 1 : -1; }
    const r = E.inCheck(g, white);
    for (const h of hid) g.sq[h[0]] = h[1];
    return r;
  }
  function legalMoves(g, ps) {
    const white = g.wtm, out = [];
    for (const m of E.generatePseudo(g)) {
      if (ABS(g.sq[m.to]) >= 6) continue;
      if (ps.fz.length) {
        if (frozenAt(ps, g, m.from)) continue;
        if (m.flag === E.FLAG.CastleKing && frozenAt(ps, g, m.from + 3)) continue;
        if (m.flag === E.FLAG.CastleQueen && frozenAt(ps, g, m.from - 4)) continue;
      }
      g.make(m);
      const bad = inCheckPw(g, ps, white);
      g.unmake();
      if (!bad) out.push(m);
    }
    return out;
  }

  function newInfo(kind, white) { return { kind, white, pw: "", from: -1, to: -1, moved: [], removed: [], added: [], promoted: [], notes: [], thaw: [], fx: [] }; }
  function sqn(s) { return E.sqName(s); }

  function takeAt(g, ps, sq, by, bySq, info) {
    const pc = g.sq[sq];
    if (!pc) return;
    const tr = ps.pw[sq];
    delete ps.pw[sq];
    delete ps.id[sq];
    ps.fz = ps.fz.filter(e => e.sq !== sq);
    g.sq[sq] = 0;
    info.removed.push({ sq, pc, by, bySq, tr });
  }
  function shift(g, ps, from, to, info, inc) {
    const pc = g.sq[from];
    g.sq[to] = pc;
    g.sq[from] = 0;
    const tr = ps.pw[from];
    if (tr) { delete ps.pw[from]; ps.pw[to] = { m: tr.m + (inc || 0), f: tr.f }; }
    mvid(ps, from, to);
    for (const e of ps.fz) if (e.sq === from) e.sq = to;
    g._rookRights(from);
    g._rookRights(to);
    info.moved.push({ from, to });
  }
  function promoteIfLast(g, ps, sq, info) {
    const pc = g.sq[sq];
    if (ABS(pc) === 1 && RANK(sq) === lastRank(pc > 0)) {
      g.sq[sq] = pc > 0 ? 5 : -5;
      delete ps.pw[sq];
      info.promoted.push(sq);
    }
  }
  function recharge(ps, white, info) {
    const s = sd(white);
    let best = null, gap = 0;
    const scan = queenOnly => equippedIds(ps, white).forEach(id => {
      const p = BYID[id];
      if (p.kind !== "active") return;
      if (queenOnly ? p.piece !== "q" : p.uses < 2) return;
      const miss = p.uses - usesLeft(ps, white, id);
      if (miss > gap) { gap = miss; best = id; }
    });
    scan(true);
    if (!best) scan(false);
    if (best) {
      ps.uses[s][best] = usesLeft(ps, white, best) + 1;
      info.notes.push({ id: "vampirism", white, text: "Vampirism gave back a charge of " + BYID[best].name });
    } else info.notes.push({ id: "vampirism", white, text: "Vampirism had nothing to refill" });
    info.fx.push({ t: "vamp", id: best || "" });
  }
  function resolve(g, ps, info, start) {
    for (let i = start || 0; i < info.removed.length; i++) {
      const r = info.removed[i];
      const white = r.pc > 0, s = sd(white), t = ABS(r.pc);
      if (t === 1 && r.tr && has(ps, white, "hydra") && ps.hydra[s] > 0) {
        const start = OF(r.tr.f, white ? 1 : 6);
        if (g.sq[start] === 0) {
          g.sq[start] = r.pc;
          if (inCheckPw(g, ps, info.white)) { g.sq[start] = 0; continue; }
          ps.pw[start] = { m: 0, f: r.tr.f };
          ps.id[start] = ++ps.nid;
          ps.hydra[s]--;
          info.added.push({ sq: start, pc: r.pc });
          info.fx.push({ t: "hydra", sq: start });
          info.notes.push({ id: "hydra", white, text: "Hydra grew a pawn back on " + sqn(start) });
        }
      }
      if (r.by && r.bySq >= 0) {
        const bt = ABS(r.by), bw = r.by > 0;
        if (t === 1 && (bt === 1 || bt === 2) && has(ps, white, "thorns") && usesLeft(ps, white, "thorns") > 0 && g.sq[r.bySq] === r.by) {
          ps.uses[s].thorns = usesLeft(ps, white, "thorns") - 1;
          takeAt(g, ps, r.bySq, 0, -1, info);
          info.fx.push({ t: "thorns", sq: r.bySq, from: r.sq });
          info.notes.push({ id: "thorns", white, text: "Thorns killed the piece that took the pawn on " + sqn(r.sq) });
          continue;
        }
        if (t === 3 && has(ps, white, "guilt") && bt < 6 && g.sq[r.bySq] !== 0 && (g.sq[r.bySq] > 0) === bw) {
          ps.fz = ps.fz.filter(e => e.sq !== r.bySq);
          ps.fz.push({ sq: r.bySq, pc: g.sq[r.bySq], side: sd(bw), t: 2, n: 1 });
          info.fx.push({ t: "guilt", sq: r.bySq });
          info.notes.push({ id: "guilt", white, text: "Guilt froze the piece on " + sqn(r.bySq) + " for 2 turns" });
        }
        if (bt === 5 && t >= 2 && has(ps, bw, "vampirism")) recharge(ps, bw, info);
      }
    }
  }
  function expireTower(g, ps, w, info) {
    w.cells.forEach(q => { g.sq[q] = 0; });
    g.sq[w.rk] = w.pc;
    info.fx.push({ t: "towerend", cells: w.cells });
    info.notes.push({ id: "tower", white: w.side === 0, text: "The Tower fell. The rook on " + sqn(w.rk) + " can move again" });
  }
  function endTurn(g, ps, white, usedId, info) {
    const s = sd(white), cd = ps.cd[s];
    ps.tn[s]++;
    for (const id in cd) if (id !== usedId && cd[id] > 0) cd[id]--;
    if (usedId) cd[usedId] = BYID[usedId].cd;
    const keep = [];
    for (const e of ps.fz) {
      if (e.side === s) { if (e.n) e.n = 0; else e.t--; }
      if (e.t > 0 && g.sq[e.sq] === e.pc) keep.push(e);
      else if (g.sq[e.sq] === e.pc) { info.thaw.push(e.sq); info.notes.push({ id: "", white: e.pc > 0, text: "The piece on " + sqn(e.sq) + " can move again" }); }
    }
    ps.fz = keep;
    if (ps.ts && !ps.fz.length) { ps.ts = null; info.fx.push({ t: "tsend" }); }
    const rest = [];
    for (const d of ps.drops) {
      if (d.side === s) { if (d.n) d.n = 0; else d.t--; }
      if (d.t > 0) { rest.push(d); continue; }
      if (g.sq[d.sq] === 0) {
        const pc = d.side === 0 ? 3 : -3;
        g.sq[d.sq] = pc;
        info.added.push({ sq: d.sq, pc });
        info.fx.push({ t: "drop", sq: d.sq });
        info.notes.push({ id: "airdrop", white: d.side === 0, text: "Airdrop: a bishop landed on " + sqn(d.sq) });
      } else info.notes.push({ id: "airdrop", white: d.side === 0, text: "Airdrop missed. " + sqn(d.sq) + " was taken" });
    }
    ps.drops = rest;
    if (!ps.ts && ps.tw.length) {
      const tk = [];
      for (const w of ps.tw) {
        if (w.n) { w.n = 0; tk.push(w); continue; }
        w.t--;
        if (w.t > 0) tk.push(w); else expireTower(g, ps, w, info);
      }
      ps.tw = tk;
    }
    if (ps.conf.length) {
      ps.conf = ps.conf.filter(c => {
        if (c.side === s) c.t--;
        return c.t > 0 && sqOfId(g, ps, c.id) >= 0;
      });
    }
    if (!white) creatures(g, ps, info);
  }

  function pathNext(g, ps, from, to, o) {
    const dist = new Array(64).fill(1e9), first = new Array(64).fill(-1), done = new Array(64).fill(false), near = new Array(64).fill(false);
    if (o.avoidKing) for (let k = 0; k < 64; k++) if (ABS(g.sq[k]) === 6) around(k).forEach(q => { near[q] = true; });
    dist[from] = 0;
    for (;;) {
      let u = -1, b = 1e9;
      for (let k = 0; k < 64; k++) if (!done[k] && dist[k] < b) { b = dist[k]; u = k; }
      if (u < 0 || u === to) break;
      done[u] = true;
      for (const q of around(u)) {
        if (done[q]) continue;
        const p = g.sq[q];
        if (isSolid(p)) continue;
        let c = 1 + rnd(ps) * 0.3;
        if (p !== 0 && q !== to) {
          if (!o.grab) continue;
          c += ABS(p) === 6 ? 40 : 9;
        }
        if (o.avoidKing && near[q]) c += 12;
        if (dist[u] + c < dist[q]) { dist[q] = dist[u] + c; first[q] = u === from ? q : first[u]; }
      }
    }
    return dist[to] < 1e9 ? first[to] : -1;
  }
  function inSight(a, b) {
    const dx = FILE(a) - FILE(b), dy = RANK(a) - RANK(b);
    return dx * dx + dy * dy <= 5;
  }
  function mahPick(g, ps, c) {
    const out = [];
    for (let q = 0; q < 64; q++) {
      const p = g.sq[q];
      if (p === 0 || isSolid(p) || !inSight(c.sq, q)) continue;
      const dx = FILE(q) - FILE(c.sq), dy = RANK(q) - RANK(c.sq);
      out.push({ q, w: WEIGHT[ABS(p)], d: dx * dx + dy * dy, r: rnd(ps) });
    }
    out.sort((a, b) => a.w - b.w || a.d - b.d || a.r - b.r);
    return out.length ? out[0].q : -1;
  }
  function mahStep(g, ps, c, info) {
    let tsq = sqOfId(g, ps, c.tg);
    if (tsq < 0) {
      c.tg = 0;
      const pick = mahPick(g, ps, c);
      if (pick < 0) return true;
      c.tg = idAt(ps, pick);
      tsq = pick;
    }
    const nx = pathNext(g, ps, c.sq, tsq, { grab: true, avoidKing: ABS(g.sq[tsq]) !== 6 });
    if (nx < 0) return true;
    const mine = g.sq[c.sq], hit = nx === tsq && g.sq[nx] !== 0;
    if (g.sq[nx] !== 0) takeAt(g, ps, nx, 0, -1, info);
    g.sq[nx] = mine;
    g.sq[c.sq] = 0;
    info.moved.push({ from: c.sq, to: nx });
    c.sq = nx;
    if (hit) {
      c.tg = 0;
      info.fx.push({ t: "wheel", sq: nx });
      info.notes.push({ id: "mahoraga", white: c.side === 0, text: "Mahoraga took its target on " + sqn(nx) + " and adapted" });
    }
    return true;
  }
  function snailPick(g, ps, side) {
    const list = [];
    for (let q = 0; q < 64; q++) {
      const p = g.sq[q];
      if (p === 0 || isSolid(p) || ABS(p) >= 5) continue;
      if ((p > 0) === (side === 0)) continue;
      list.push(q);
    }
    return list.length ? list[Math.floor(rnd(ps) * list.length)] : -1;
  }
  function snailStep(g, ps, c, info) {
    let tsq = sqOfId(g, ps, c.tg);
    if (tsq < 0) {
      const pick = snailPick(g, ps, c.side);
      if (pick < 0) {
        g.sq[c.sq] = 0;
        info.fx.push({ t: "snaildie", sq: c.sq });
        info.notes.push({ id: "snail", white: c.side === 0, text: "The snail has nothing left to chase and slipped away" });
        return false;
      }
      c.tg = idAt(ps, pick);
      tsq = pick;
    }
    const nx = pathNext(g, ps, c.sq, tsq, { grab: false, avoidKing: false });
    if (nx < 0) return true;
    if (nx === tsq) {
      takeAt(g, ps, nx, 0, -1, info);
      info.moved.push({ from: c.sq, to: nx });
      g.sq[c.sq] = 0;
      info.fx.push({ t: "snaileat", sq: nx });
      info.notes.push({ id: "snail", white: c.side === 0, text: "The snail caught its target on " + sqn(nx) + " and died happy" });
      return false;
    }
    g.sq[nx] = g.sq[c.sq];
    g.sq[c.sq] = 0;
    info.moved.push({ from: c.sq, to: nx });
    c.sq = nx;
    return true;
  }
  function eleStep(g, ps, c, info) {
    c.t--;
    const old = cells4(c.o);
    if (c.t <= 0) {
      old.forEach(q => { g.sq[q] = 0; });
      info.fx.push({ t: "eleend", o: c.o });
      info.notes.push({ id: "elephant", white: true, text: "The elephant wandered off" });
      return false;
    }
    const f0 = FILE(c.o), r0 = RANK(c.o), opts = [];
    for (const d of DIR8) {
      const nf = f0 + d[0], nr = r0 + d[1];
      if (nf < 0 || nr < 0 || nf > 6 || nr > 6) continue;
      const no = OF(nf, nr);
      if (cells4(no).every(q => g.sq[q] === 0 || old.indexOf(q) >= 0)) opts.push(no);
    }
    if (!opts.length) return true;
    const no = opts[Math.floor(rnd(ps) * opts.length)];
    old.forEach(q => { g.sq[q] = 0; });
    cells4(no).forEach(q => { g.sq[q] = 8; });
    info.fx.push({ t: "elemove", from: c.o, to: no });
    c.o = no;
    return true;
  }
  function creatures(g, ps, info) {
    if (ps.ts || !ps.cr.length) return;
    const st = info.removed.length, keep = [];
    for (const c of ps.cr) {
      const live = c.k === "ele" ? eleStep(g, ps, c, info) : c.k === "snl" ? snailStep(g, ps, c, info) : mahStep(g, ps, c, info);
      if (live) keep.push(c);
    }
    ps.cr = keep;
    for (let i = st; i < info.removed.length; i++) info.removed[i].cr = true;
    resolve(g, ps, info, st);
  }

  function playMove(g, ps, m) {
    const white = g.wtm, pc = g.sq[m.from], info = newInfo("move", white);
    info.from = m.from; info.to = m.to;
    const capSq = m.flag === FLAG.EnPassant ? (white ? m.to - 8 : m.to + 8) : m.to;
    const victim = g.sq[capSq], vtr = ps.pw[capSq];
    g.make(m);
    if (victim) { delete ps.pw[capSq]; delete ps.id[capSq]; ps.fz = ps.fz.filter(e => e.sq !== capSq); }
    mvid(ps, m.from, m.to);
    if (ABS(pc) === 1) {
      const tr = ps.pw[m.from];
      delete ps.pw[m.from];
      if (tr && m.flag !== FLAG.Promotion) ps.pw[m.to] = { m: tr.m + 1, f: tr.f };
    }
    info.moved.push({ from: m.from, to: m.to });
    if (m.flag === FLAG.CastleKing) { info.moved.push({ from: m.to + 1, to: m.to - 1 }); mvid(ps, m.to + 1, m.to - 1); }
    else if (m.flag === FLAG.CastleQueen) { info.moved.push({ from: m.to - 2, to: m.to + 1 }); mvid(ps, m.to - 2, m.to + 1); }
    if (victim) info.removed.push({ sq: capSq, pc: victim, by: pc, bySq: m.to, tr: vtr });
    resolve(g, ps, info);
    endTurn(g, ps, white, null, info);
    return info;
  }

  function purpleLine(g, from, dx, dy) {
    const out = [];
    let f = FILE(from), r = RANK(from);
    for (let k = 0; k < 8; k++) {
      f += dx; r += dy;
      if (!ONB(f, r)) break;
      const s = OF(f, r);
      if (ABS(g.sq[s]) >= 6) break;
      out.push(s);
    }
    return out;
  }
  function ricochetTargets(g, from, white) {
    const seen = {}, out = [];
    const f0 = FILE(from), r0 = RANK(from);
    for (const d of DIAG) {
      let dx = d[0], dy = d[1], f = f0, r = r0, bounced = false;
      for (let step = 0; step < 40; step++) {
        const nf = f + dx, nr = r + dy;
        if (!ONB(nf, nr)) {
          if (bounced) break;
          bounced = true;
          if (nf < 0 || nf > 7) dx = -dx;
          if (nr < 0 || nr > 7) dy = -dy;
          continue;
        }
        const s = OF(nf, nr), p = s === from ? 0 : g.sq[s];
        if (p !== 0) {
          if (bounced && (p > 0) !== white && ABS(p) < 6 && !seen[s]) { seen[s] = 1; out.push(s); }
          break;
        }
        if (bounced && !seen[s]) { seen[s] = 1; out.push(s); }
        f = nf; r = nr;
      }
    }
    return out;
  }
  function enemyAt(g, s, white) { const p = g.sq[s]; return p !== 0 && !isSolid(p) && (p > 0) !== white; }
  function around(sq) {
    const out = [], f = FILE(sq), r = RANK(sq);
    for (const d of DIR8) if (ONB(f + d[0], r + d[1])) out.push(OF(f + d[0], r + d[1]));
    return out;
  }
  function queenSlides(g, from, white) {
    const out = [], f0 = FILE(from), r0 = RANK(from);
    for (const d of DIR8) {
      let f = f0 + d[0], r = r0 + d[1];
      while (ONB(f, r)) {
        const s = OF(f, r), p = g.sq[s];
        if (p === 0) out.push(s);
        else { if ((p > 0) !== white && ABS(p) < 6) out.push(s); break; }
        f += d[0]; r += d[1];
      }
    }
    return out;
  }

  function froms(g, white, id, from) {
    const t = TYPE[BYID[id].piece] * (white ? 1 : -1);
    if (from >= 0) return g.sq[from] === t ? [from] : [];
    const out = [];
    for (let s = 0; s < 64; s++) if (g.sq[s] === t) out.push(s);
    return out;
  }
  const MOVES_PIECE = { tower: 1, spearhead: 1, guard: 1, ricochet: 1, trample: 1, cannon: 1, bankai: 1, purple: 1, hypergamy: 1, decree: 1, advance: 1, timestop: 1 };

  const GEN = {
    spearhead(g, ps, white, s) {
      const t = s + 8 * fwd(white);
      if (t < 0 || t > 63 || !enemyAt(g, t, white) || ABS(g.sq[t]) >= 5) return [];
      return [{ pw: "spearhead", from: s, to: t }];
    },
    hypergamy(g, ps, white, s) {
      const t = s + 8 * fwd(white);
      if (t < 0 || t > 63 || !enemyAt(g, t, white) || ABS(g.sq[t]) >= 5) return [];
      return [{ pw: "hypergamy", from: s, to: t }];
    },
    advance(g, ps, white, s) {
      const d = 8 * fwd(white);
      for (let q = 0; q < 64; q++) {
        if (g.sq[q] !== (white ? 1 : -1) || frozenAt(ps, g, q)) continue;
        const t = q + d;
        if (t >= 0 && t < 64 && g.sq[t] === 0) return [{ pw: "advance", from: s, to: s }];
      }
      return [];
    },
    decree(g, ps, white, s) {
      const out = [], f = FILE(s), r = RANK(s);
      for (const d of DIR8) {
        const nf = f + d[0], nr = r + d[1], tf = nf + d[0], tr = nr + d[1];
        if (!ONB(nf, nr) || !ONB(tf, tr)) continue;
        const n = OF(nf, nr), t = OF(tf, tr);
        if (!enemyAt(g, n, white) || ABS(g.sq[n]) >= 6 || g.sq[t] !== 0) continue;
        if (ABS(g.sq[n]) === 1 && (tr === 0 || tr === 7)) continue;
        out.push({ pw: "decree", from: s, to: n, to2: t });
      }
      return out;
    },
    guard(g, ps, white, s) {
      const k = g.kingSquare(white);
      if (k < 0) return [];
      return around(k).filter(q => g.sq[q] === 0).map(q => ({ pw: "guard", from: s, to: q }));
    },
    ricochet(g, ps, white, s) { return ricochetTargets(g, s, white).map(q => ({ pw: "ricochet", from: s, to: q })); },
    trample(g, ps, white, s) {
      const out = [], f = FILE(s), r = RANK(s);
      for (const d of KN) if (ONB(f + d[0], r + d[1]) && g.sq[OF(f + d[0], r + d[1])] === 0) out.push({ pw: "trample", from: s, to: OF(f + d[0], r + d[1]) });
      return out;
    },
    cannon(g, ps, white, s) {
      const out = [], f0 = FILE(s), r0 = RANK(s);
      for (const d of ORTH) {
        let f = f0 + d[0], r = r0 + d[1], screen = false;
        while (ONB(f, r)) {
          const q = OF(f, r), p = g.sq[q];
          if (p !== 0) {
            if (!screen) screen = true;
            else { if ((p > 0) !== white && ABS(p) < 6) out.push({ pw: "cannon", from: s, to: q }); break; }
          }
          f += d[0]; r += d[1];
        }
      }
      return out;
    },
    airdrop(g, ps, white, s) { return []; },
    purple(g, ps, white, s) {
      const out = [];
      for (const d of DIR8) {
        const line = purpleLine(g, s, d[0], d[1]);
        if (line.length) out.push({ pw: "purple", from: s, to: line[line.length - 1], dx: d[0], dy: d[1] });
      }
      return out;
    },
    timestop(g, ps, white, s) {
      for (let q = 0; q < 64; q++) if (enemyAt(g, q, white) && !frozenAt(ps, g, q)) return [{ pw: "timestop", from: s, to: s }];
      return [];
    },
    tower(g, ps, white, s) {
      const out = [], f = FILE(s), r = RANK(s);
      for (const d of DIAG) {
        const cf = f + d[0], cr = r + d[1];
        if (!ONB(cf, cr)) continue;
        if ([OF(cf, r), OF(f, cr), OF(cf, cr)].every(q => g.sq[q] === 0)) out.push({ pw: "tower", from: s, to: OF(cf, cr) });
      }
      return out;
    },
    elephant(g, ps, white, s) {
      const kf = FILE(s), kr = RANK(s);
      let best = -1, bd = 1e9;
      for (let c = 0; c <= 6; c++) for (let r = 0; r <= 6; r++) {
        const o = OF(c, r), cs = cells4(o);
        if (!cs.every(q => g.sq[q] === 0)) continue;
        if (!cs.some(q => Math.max(Math.abs(FILE(q) - kf), Math.abs(RANK(q) - kr)) === 1)) continue;
        const d = Math.hypot(c + 0.5 - kf, r + 0.5 - kr);
        if (d < bd - 1e-9) { bd = d; best = o; }
      }
      return best < 0 ? [] : [{ pw: "elephant", from: s, to: best }];
    },
    mahoraga(g, ps, white, s) { return [{ pw: "mahoraga", from: s, to: s }]; },
    snail(g, ps, white, s) {
      if (snailPick(g, ps, sd(white)) < 0) return [];
      return MID.filter(q => g.sq[q] === 0).map(q => ({ pw: "snail", from: s, to: q }));
    },
    confession(g, ps, white, s) {
      const out = [], seen = {};
      for (const m of legalMoves(g, ps)) {
        const v = g.sq[m.to];
        if (v === 0 || seen[m.to] || isSolid(v) || ABS(v) === 6) continue;
        seen[m.to] = 1;
        out.push({ pw: "confession", from: s, to: m.to });
      }
      return out;
    },
    bankai(g, ps, white, s) {
      const tr = ps.pw[s];
      if (!tr || tr.m < 2) return [];
      return queenSlides(g, s, white).filter(q => RANK(q) !== (white ? 0 : 7)).map(q => ({ pw: "bankai", from: s, to: q }));
    }
  };

  const FX = {
    spearhead(g, ps, a, info, white) {
      const pawn = g.sq[a.from];
      takeAt(g, ps, a.to, pawn, a.to, info);
      shift(g, ps, a.from, a.to, info, 1);
      promoteIfLast(g, ps, a.to, info);
    },
    hypergamy(g, ps, a, info) { takeAt(g, ps, a.to, 0, -1, info); },
    advance(g, ps, a, info, white) {
      const d = 8 * fwd(white), pawn = white ? 1 : -1, list = [];
      for (let q = 0; q < 64; q++) if (g.sq[q] === pawn) list.push(q);
      if (white) list.reverse();
      for (const q of list) {
        if (frozenAt(ps, g, q)) continue;
        const t = q + d;
        if (t < 0 || t > 63 || g.sq[t] !== 0) continue;
        shift(g, ps, q, t, info, 1);
        promoteIfLast(g, ps, t, info);
      }
    },
    decree(g, ps, a, info) { shift(g, ps, a.to, a.to2, info, 0); },
    guard(g, ps, a, info) { shift(g, ps, a.from, a.to, info, 0); },
    ricochet(g, ps, a, info) {
      const by = g.sq[a.from];
      if (g.sq[a.to]) takeAt(g, ps, a.to, by, a.to, info);
      shift(g, ps, a.from, a.to, info, 0);
    },
    trample(g, ps, a, info, white) {
      const by = g.sq[a.from];
      shift(g, ps, a.from, a.to, info, 0);
      around(a.to).forEach(q => { if (enemyAt(g, q, white) && ABS(g.sq[q]) === 1) takeAt(g, ps, q, by, a.to, info); });
    },
    cannon(g, ps, a, info) {
      const by = g.sq[a.from];
      takeAt(g, ps, a.to, by, a.to, info);
      shift(g, ps, a.from, a.to, info, 0);
    },
    airdrop(g, ps, a, info, white) {
      ps.drops.push({ sq: a.to, side: sd(white), t: 2, n: 1 });
      ps.drops.push({ sq: a.to2, side: sd(white), t: 2, n: 1 });
      info.marks = [a.to, a.to2];
    },
    purple(g, ps, a, info, white) {
      const q = g.sq[a.from];
      purpleLine(g, a.from, a.dx, a.dy).forEach(s => takeAt(g, ps, s, 0, -1, info));
      ps.fz.push({ sq: a.from, pc: q, side: sd(white), t: 3, n: 1 });
    },
    timestop(g, ps, a, info, white) {
      ps.ts = { s: sd(white) };
      for (let q = 0; q < 64; q++) {
        const pc = g.sq[q];
        if (!pc) continue;
        const mine = (pc > 0) === white;
        if (isSolid(pc)) continue;
        if (mine && ABS(pc) === 6) continue;
        ps.fz = ps.fz.filter(e => e.sq !== q);
        ps.fz.push(mine ? { sq: q, pc, side: sd(white), t: 5, n: 1 } : { sq: q, pc, side: sd(!white), t: 5 });
        info.frozen = (info.frozen || []).concat(q);
      }
    },
    bankai(g, ps, a, info) {
      const by = g.sq[a.from];
      if (g.sq[a.to]) takeAt(g, ps, a.to, by, a.to, info);
      shift(g, ps, a.from, a.to, info, 1);
      promoteIfLast(g, ps, a.to, info);
    },
    tower(g, ps, a, info, white) {
      const rk = a.from, cs = towerCells(rk, a.to), sg = white ? 1 : -1;
      ps.tw.push({ cells: cs, rk, pc: g.sq[rk], side: sd(white), t: 5, n: 1 });
      cs.forEach(q => { g.sq[q] = SOLID * sg; });
      g.hasVar = true;
      info.fx.push({ t: "tower", cells: cs });
    },
    elephant(g, ps, a, info) {
      cells4(a.to).forEach(q => { g.sq[q] = 8; });
      g.hasVar = true;
      ps.cr.push({ k: "ele", o: a.to, t: 12 });
      info.fx.push({ t: "ele", o: a.to });
    },
    mahoraga(g, ps, a, info, white) {
      takeAt(g, ps, a.from, 0, -1, info);
      g.sq[a.from] = white ? 10 : -10;
      g.hasVar = true;
      ps.cr.push({ k: "mah", sq: a.from, side: sd(white), tg: 0 });
      info.fx.push({ t: "mahsummon", sq: a.from });
    },
    snail(g, ps, a, info, white) {
      g.sq[a.to] = white ? 9 : -9;
      g.hasVar = true;
      const c = { k: "snl", sq: a.to, side: sd(white), tg: 0 };
      const pick = snailPick(g, ps, c.side);
      if (pick >= 0) c.tg = idAt(ps, pick);
      ps.cr.push(c);
      info.fx.push({ t: "snailspawn", sq: a.to });
    },
    confession(g, ps, a, info, white) {
      ps.conf = ps.conf.filter(c => c.side !== sd(white));
      ps.conf.push({ side: sd(white), id: idAt(ps, a.to), t: 3 });
    }
  };

  function perform(g, ps, a, info) {
    if (BYID[a.pw].free) { FX[a.pw](g, ps, a, info, g.wtm); return; }
    FX[a.pw](g, ps, a, info, g.wtm);
    g.ep = -1;
    g.half = 0;
    resolve(g, ps, info);
  }
  function actionLegal(g, ps, a) {
    const white = g.wtm, g2 = g.clone(), ps2 = clonePs(ps);
    perform(g2, ps2, a, newInfo("power", white));
    return !inCheckPw(g2, ps2, white);
  }
  function generate(g, ps, white, id, from) {
    const out = [];
    if (id === "airdrop") return out;
    for (const s of froms(g, white, id, from)) {
      if (MOVES_PIECE[id] && frozenAt(ps, g, s)) continue;
      for (const a of GEN[id](g, ps, white, s)) out.push(a);
    }
    return out;
  }
  function actionsFor(g, ps, id, from) {
    const white = g.wtm;
    if (!avail(ps, white, id)) return [];
    return generate(g, ps, white, id, from).filter(a => actionLegal(g, ps, a));
  }
  function airdropOk(g, ps, a) {
    const white = g.wtm;
    if (!avail(ps, white, "airdrop")) return false;
    if (a.to === a.to2 || g.sq[a.to] !== 0 || g.sq[a.to2] !== 0) return false;
    return actionLegal(g, ps, a);
  }
  function allActions(g, ps, white) {
    const out = [];
    equippedIds(ps, white).forEach(id => {
      if (id === "airdrop" || BYID[id].noBot || !avail(ps, white, id)) return;
      generate(g, ps, white, id, -1).forEach(a => { if (actionLegal(g, ps, a)) out.push(a); });
    });
    return out;
  }
  function airdropPicks(g, ps, white) {
    if (!avail(ps, white, "airdrop")) return [];
    const bs = froms(g, white, "airdrop", -1);
    if (!bs.length) return [];
    const r = white ? 3 : 4, pairs = [[2, 5], [3, 4], [1, 6], [2, 4], [3, 5]], out = [];
    pairs.forEach(p => {
      const a = { pw: "airdrop", from: bs[0], to: OF(p[0], r), to2: OF(p[1], r) };
      if (g.sq[a.to] === 0 && g.sq[a.to2] === 0 && actionLegal(g, ps, a)) out.push(a);
    });
    return out;
  }
  function anyAction(g, ps, white) {
    if (allActions(g, ps, white).length) return true;
    return airdropPicks(g, ps, white).length > 0;
  }

  function applyAction(g, ps, a) {
    const white = g.wtm, s = sd(white), info = newInfo("power", white);
    info.pw = a.pw; info.from = a.from; info.to = a.to;
    perform(g, ps, a, info);
    ps.uses[s][a.pw] = usesLeft(ps, white, a.pw) - 1;
    g.wtm = !white;
    if (!white) g.full++;
    endTurn(g, ps, white, a.pw, info);
    return info;
  }
  function applyFree(g, ps, a) {
    const white = g.wtm, s = sd(white), info = newInfo("free", white);
    info.pw = a.pw; info.from = a.from; info.to = a.to;
    FX[a.pw](g, ps, a, info, white);
    ps.uses[s][a.pw] = usesLeft(ps, white, a.pw) - 1;
    return info;
  }
  function seen(g, ps, white, sq) {
    const pc = g.sq[sq];
    if (!pc || isSolid(pc)) return null;
    const c = ps.conf.find(x => x.side === sd(white) && x.id === ps.id[sq]);
    if (!c) return null;
    const row = ps.load[sd(pc > 0)]["pnbrqk"[ABS(pc) - 1]].filter(Boolean);
    return { t: c.t, list: row.map(id => BYID[id]) };
  }
  function doPass(g, ps) {
    const white = g.wtm, info = newInfo("pass", white);
    g.ep = -1;
    g.half++;
    g.wtm = !white;
    if (!white) g.full++;
    endTurn(g, ps, white, null, info);
    return info;
  }

  function insufficient(g, ps) {
    let minors = 0, others = 0;
    for (let i = 0; i < 64; i++) {
      const t = ABS(g.sq[i]);
      if (t === 0 || t === 6) continue;
      others++;
      if (t === 2 || t === 3) minors++;
    }
    if (anyLoad(ps)) return others === 0;
    return others === minors && minors <= 1;
  }
  function loserWhite(g) {
    if (g.kingSquare(true) < 0) return true;
    if (g.kingSquare(false) < 0) return false;
    return g.wtm;
  }
  function status(g, ps) {
    const white = g.wtm;
    if (g.kingSquare(true) < 0 || g.kingSquare(false) < 0) return E.RESULT.Checkmate;
    const moves = legalMoves(g, ps);
    const chk = inCheckPw(g, ps, white);
    if (moves.length === 0 && !anyAction(g, ps, white)) {
      if (ps.fz.some(e => e.side === sd(white) && g.sq[e.sq] === e.pc)) return PASS;
      if (chk) return E.RESULT.Checkmate;
      return E.RESULT.Stalemate;
    }
    if (g.half >= 100) return E.RESULT.DrawFifty;
    if (insufficient(g, ps)) return E.RESULT.DrawMaterial;
    return chk ? E.RESULT.Check : E.RESULT.Ongoing;
  }
  function sig(ps) {
    return JSON.stringify([ps.uses, ps.cd, ps.hydra, ps.fz.map(e => [e.sq, e.t, e.side]), ps.drops.map(d => [d.sq, d.t, d.side]),
      ps.tn.map(x => Math.min(x, LOCK)), ps.tw.map(w => [w.rk, w.t]), ps.cr.map(c => [c.k, c.sq === undefined ? c.o : c.sq, c.t || 0]), ps.conf.map(c => [c.side, c.t])]);
  }

  const VAL = { 1: 100, 2: 320, 3: 330, 4: 500, 5: 900, 6: 0 };
  function bonusFor(a, g) {
    if (a.pw === "airdrop") return 380;
    if (a.pw === "purple") return -150;
    if (a.pw === "mahoraga") return 1000;
    if (a.pw === "snail") return 300;
    if (a.pw === "tower") return 120;
    if (a.pw === "elephant") return 150;
    if (a.pw === "timestop") {
      const best = {}, ks = g.kingSquare(g.wtm);
      for (const m of E.generatePseudo(g)) {
        if (m.from !== ks) continue;
        const v = g.sq[m.to] ? ABS(g.sq[m.to]) : 0;
        if (v && v !== 6) best[m.to] = VAL[v];
      }
      const vals = Object.values(best).sort((x, y) => y - x);
      return Math.round(((vals[0] || 0) + (vals[1] || 0) + (vals[2] || 0)) * 0.8);
    }
    return 0;
  }
  function botTurn(g, ps, level) {
    const white = g.wtm;
    const moves = legalMoves(g, ps);
    let acts = allActions(g, ps, white).concat(airdropPicks(g, ps, white));
    if (acts.length > 14) {
      acts = acts.map(a => [a, g.sq[a.to] ? VAL[ABS(g.sq[a.to])] || 0 : 0]).sort((x, y) => y[1] - x[1]).slice(0, 14).map(x => x[0]);
    }
    const extras = acts.map(a => {
      const g2 = g.clone(), ps2 = clonePs(ps);
      perform(g2, ps2, a, newInfo("power", white));
      g2.wtm = !white;
      if (!white) g2.full++;
      return { a, g: g2, bonus: bonusFor(a, g) };
    });
    const bot = new root.ICBot.Bot(level);
    return bot.choose(g, moves, extras);
  }

  function rollLoad(spec, rng) {
    const out = emptyLoad(), rf = rng || Math.random;
    for (const k in spec) {
      const taken = [];
      (spec[k] || []).forEach((rar, i) => {
        if (!rar || i > 1 || !out[k]) return;
        const all = LIST.filter(p => p.piece === k && !p.noBot && taken.indexOf(p.id) < 0);
        let pool = all.filter(p => p.rarity === rar);
        if (!pool.length && all.length) {
          const best = Math.min.apply(null, all.map(p => Math.abs(RRANK[p.rarity] - RRANK[rar])));
          pool = all.filter(p => Math.abs(RRANK[p.rarity] - RRANK[rar]) === best);
        }
        if (!pool.length) return;
        const pick = pool[Math.floor(rf() * pool.length)];
        out[k][i] = pick.id;
        taken.push(pick.id);
      });
    }
    return out;
  }
  function specRarities(spec) {
    const out = [];
    for (const k in spec || {}) (spec[k] || []).forEach((r, i) => { if (r && i < 2) out.push(r); });
    return out.sort((a, b) => RRANK[a] - RRANK[b]);
  }

  root.ICPowers = {
    LIST, BYID, PIECES, CATS, RARITIES, RRANK, RNAME, TYPE, PASS, LOCK, MID, rollLoad, specRarities, applyFree, seen, loserWhite, unlocked, isSolid, cells4, sqOfId,

    emptyLoad, normLoad, newState, clonePs, equippedIds, has, anyLoad, usesLeft, cdLeft, avail, whyNot,
    frozenAt, inCheckPw, legalMoves, playMove, applyAction, doPass, actionsFor, allActions, airdropOk, airdropPicks,
    status, sig, botTurn, purpleLine, ricochetTargets
  };
})(typeof window !== "undefined" ? window : globalThis);
