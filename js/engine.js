(function (root) {
  "use strict";

  const FILE = s => s & 7;
  const RANK = s => s >> 3;
  const OF = (f, r) => r * 8 + f;
  const ONB = (f, r) => f >= 0 && f < 8 && r >= 0 && r < 8;
  const ABS = v => (v < 0 ? -v : v);
  function sqName(s) {
    if (s < 0 || s > 63) return "-";
    return String.fromCharCode(97 + FILE(s)) + String.fromCharCode(49 + RANK(s));
  }

  const VAR = (typeof window !== "undefined" ? window : globalThis).ICVariants || { byId: {}, byFen: {} };

  const FLAG = { Normal: 0, DoublePush: 1, EnPassant: 2, CastleKing: 3, CastleQueen: 4, Promotion: 5 };

  const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const KING = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const ROOKD = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const BISHOPD = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

  class State {
    constructor() {
      this.sq = new Int8Array(64);
      this.wtm = true;
      this.WK = true; this.WQ = true; this.BK = true; this.BQ = true;
      this.ep = -1;
      this.half = 0;
      this.full = 1;
      this.hist = [];
      this.hasVar = false;
    }
    clone() {
      const g = new State();
      g.sq.set(this.sq);
      g.wtm = this.wtm; g.WK = this.WK; g.WQ = this.WQ; g.BK = this.BK; g.BQ = this.BQ;
      g.ep = this.ep; g.half = this.half; g.full = this.full; g.hasVar = this.hasVar;
      return g;
    }
    kingSquare(white) {
      const t = white ? 6 : -6;
      for (let i = 0; i < 64; i++) if (this.sq[i] === t) return i;
      return -1;
    }
    isColor(s, white) { return white ? this.sq[s] > 0 : this.sq[s] < 0; }

    make(m) {
      const u = {
        m, cap: this.sq[m.to], moved: this.sq[m.from],
        WK: this.WK, WQ: this.WQ, BK: this.BK, BQ: this.BQ,
        ep: this.ep, half: this.half
      };
      const piece = this.sq[m.from];
      const type = ABS(piece);
      const white = piece > 0;

      this.half++;
      const vd = type > 6 ? VAR.byId[type] : null;
      if (type === 1 || (vd && vd.pawn) || this.sq[m.to] !== 0) this.half = 0;
      this.ep = -1;

      this.sq[m.to] = piece;
      this.sq[m.from] = 0;

      if (m.flag === FLAG.EnPassant) {
        const capSq = white ? m.to - 8 : m.to + 8;
        u.cap = this.sq[capSq];
        this.sq[capSq] = 0;
        this.half = 0;
      } else if (m.flag === FLAG.DoublePush) {
        this.ep = white ? m.from + 8 : m.from - 8;
      } else if (m.flag === FLAG.Promotion) {
        this.sq[m.to] = white ? m.promo : -m.promo;
      } else if (m.flag === FLAG.CastleKing) {
        const rank = white ? 0 : 7;
        this.sq[OF(5, rank)] = this.sq[OF(7, rank)];
        this.sq[OF(7, rank)] = 0;
      } else if (m.flag === FLAG.CastleQueen) {
        const rank = white ? 0 : 7;
        this.sq[OF(3, rank)] = this.sq[OF(0, rank)];
        this.sq[OF(0, rank)] = 0;
      }

      if (type === 6) { if (white) { this.WK = false; this.WQ = false; } else { this.BK = false; this.BQ = false; } }
      this._rookRights(m.from);
      this._rookRights(m.to);

      if (!white) this.full++;
      this.wtm = !this.wtm;
      this.hist.push(u);
    }
    _rookRights(s) {
      if (s === OF(0, 0)) this.WQ = false;
      else if (s === OF(7, 0)) this.WK = false;
      else if (s === OF(0, 7)) this.BQ = false;
      else if (s === OF(7, 7)) this.BK = false;
    }
    unmake() {
      const u = this.hist.pop();
      const m = u.m;
      this.wtm = !this.wtm;
      const white = this.wtm;
      if (!white) this.full--;

      this.sq[m.from] = u.moved;
      this.sq[m.to] = u.cap;

      if (m.flag === FLAG.EnPassant) {
        this.sq[m.to] = 0;
        const capSq = white ? m.to - 8 : m.to + 8;
        this.sq[capSq] = u.cap;
      } else if (m.flag === FLAG.CastleKing) {
        const rank = white ? 0 : 7;
        this.sq[OF(7, rank)] = this.sq[OF(5, rank)];
        this.sq[OF(5, rank)] = 0;
      } else if (m.flag === FLAG.CastleQueen) {
        const rank = white ? 0 : 7;
        this.sq[OF(0, rank)] = this.sq[OF(3, rank)];
        this.sq[OF(3, rank)] = 0;
      }
      this.WK = u.WK; this.WQ = u.WQ; this.BK = u.BK; this.BQ = u.BQ;
      this.ep = u.ep; this.half = u.half;
    }
    loadFen(fen) {
      this.sq.fill(0);
      this.hist = [];
      this.hasVar = false;
      const parts = fen.split(" ");
      const ranks = parts[0].split("/");
      for (let r = 0; r < 8; r++) {
        let file = 0;
        const row = ranks[7 - r];
        for (const c of row) {
          if (c >= "1" && c <= "8") { file += c.charCodeAt(0) - 48; continue; }
          const pc = charToPiece(c);
          if (ABS(pc) > 6) this.hasVar = true;
          this.sq[OF(file, r)] = pc;
          file++;
        }
      }
      this.wtm = parts.length < 2 || parts[1] === "w";
      this.WK = this.WQ = this.BK = this.BQ = false;
      if (parts.length >= 3 && parts[2] !== "-") {
        for (const c of parts[2]) {
          if (c === "K") this.WK = true;
          else if (c === "Q") this.WQ = true;
          else if (c === "k") this.BK = true;
          else if (c === "q") this.BQ = true;
        }
      }
      this.ep = (parts.length >= 4 && parts[3] !== "-") ? nameToSq(parts[3]) : -1;
      this.half = parts.length >= 5 ? parseInt(parts[4], 10) : 0;
      this.full = parts.length >= 6 ? parseInt(parts[5], 10) : 1;
      return this;
    }
    toFen() {
      let s = "";
      for (let r = 7; r >= 0; r--) {
        let empty = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.sq[OF(f, r)];
          if (p === 0) { empty++; continue; }
          if (empty > 0) { s += empty; empty = 0; }
          s += pieceToChar(p);
        }
        if (empty > 0) s += empty;
        if (r > 0) s += "/";
      }
      s += this.wtm ? " w " : " b ";
      let rights = "";
      if (this.WK) rights += "K";
      if (this.WQ) rights += "Q";
      if (this.BK) rights += "k";
      if (this.BQ) rights += "q";
      s += rights === "" ? "-" : rights;
      s += " " + (this.ep >= 0 ? sqName(this.ep) : "-");
      s += " " + this.half + " " + this.full;
      return s;
    }
  }

  function charToPiece(c) {
    const white = c >= "A" && c <= "Z";
    const l = white ? c.toLowerCase() : c;
    const map = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 };
    let t = map[l] || 0;
    if (!t && VAR.byFen[l]) t = VAR.byFen[l].id;
    return white ? t : -t;
  }
  function pieceToChar(p) {
    const t = ABS(p);
    const map = { 1: "p", 2: "n", 3: "b", 4: "r", 5: "q", 6: "k" };
    const c = map[t] || (VAR.byId[t] ? VAR.byId[t].fen : " ");
    return p > 0 ? c.toUpperCase() : c;
  }
  function nameToSq(n) { return OF(n.charCodeAt(0) - 97, n.charCodeAt(1) - 49); }

  function startPosition(fen) {
    return new State().loadFen(fen || "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
  }

  function mv(from, to, flag, promo) { return { from, to, flag: flag || 0, promo: promo || 0 }; }

  function slideAttack(g, f, r, df, dr, a, b) {
    let nf = f + df, nr = r + dr;
    while (ONB(nf, nr)) {
      const p = g.sq[OF(nf, nr)];
      if (p !== 0) return p === a || p === b;
      nf += df; nr += dr;
    }
    return false;
  }

  function variantAttacks(g, square, byWhite) {
    const tf = FILE(square), tr = RANK(square);
    const dir = byWhite ? 1 : -1;
    for (let s = 0; s < 64; s++) {
      const p = g.sq[s];
      if (p === 0 || (p > 0) !== byWhite) continue;
      const d = VAR.byId[ABS(p)];
      if (!d) continue;
      const f = FILE(s), r = RANK(s);
      const hit = d.leap && d.leap.some(o => f + o[0] === tf && r + o[1] * dir === tr) ||
        d.capt && d.capt.some(o => f + o[0] === tf && r + o[1] * dir === tr);
      if (hit) return true;
      if (d.slide) {
        for (const o of d.slide) {
          const max = o[2] || 8;
          let nf = f, nr = r;
          for (let k = 1; k <= max; k++) {
            nf += o[0]; nr += o[1] * dir;
            if (!ONB(nf, nr)) break;
            if (nf === tf && nr === tr) return true;
            if (g.sq[OF(nf, nr)] !== 0) break;
          }
        }
      }
    }
    return false;
  }

  function isSquareAttacked(g, square, byWhite) {
    if (g.hasVar && variantAttacks(g, square, byWhite)) return true;
    const f = FILE(square), r = RANK(square);
    const pawnDir = byWhite ? -1 : 1;
    const pawnPiece = byWhite ? 1 : -1;
    for (const df of [-1, 1]) {
      const pf = f + df, pr = r + pawnDir;
      if (ONB(pf, pr) && g.sq[OF(pf, pr)] === pawnPiece) return true;
    }
    const knight = byWhite ? 2 : -2;
    for (const s of KNIGHT) {
      const nf = f + s[0], nr = r + s[1];
      if (ONB(nf, nr) && g.sq[OF(nf, nr)] === knight) return true;
    }
    const king = byWhite ? 6 : -6;
    for (const s of KING) {
      const nf = f + s[0], nr = r + s[1];
      if (ONB(nf, nr) && g.sq[OF(nf, nr)] === king) return true;
    }
    const rook = byWhite ? 4 : -4;
    const queen = byWhite ? 5 : -5;
    for (const d of ROOKD) if (slideAttack(g, f, r, d[0], d[1], rook, queen)) return true;
    const bishop = byWhite ? 3 : -3;
    for (const d of BISHOPD) if (slideAttack(g, f, r, d[0], d[1], bishop, queen)) return true;
    return false;
  }

  function inCheck(g, white) {
    const ks = g.kingSquare(white);
    if (ks < 0) return false;
    return isSquareAttacked(g, ks, !white);
  }

  function addPromotions(from, to, out) {
    out.push(mv(from, to, FLAG.Promotion, 5));
    out.push(mv(from, to, FLAG.Promotion, 4));
    out.push(mv(from, to, FLAG.Promotion, 3));
    out.push(mv(from, to, FLAG.Promotion, 2));
  }

  function generatePseudo(g) {
    const out = [];
    const white = g.wtm;
    for (let s = 0; s < 64; s++) {
      const p = g.sq[s];
      if (p === 0) continue;
      if (white ? p < 0 : p > 0) continue;
      const type = ABS(p);
      const f = FILE(s), r = RANK(s);
      switch (type) {
        case 1: pawnMoves(g, s, f, r, white, out); break;
        case 2: stepMoves(g, s, f, r, white, KNIGHT, out); break;
        case 6: kingMoves(g, s, f, r, white, out); break;
        case 3: slideMoves(g, s, f, r, white, BISHOPD, out); break;
        case 4: slideMoves(g, s, f, r, white, ROOKD, out); break;
        case 5: slideMoves(g, s, f, r, white, BISHOPD, out); slideMoves(g, s, f, r, white, ROOKD, out); break;
        default: if (VAR.byId[type]) variantMoves(g, s, f, r, white, VAR.byId[type], out);
      }
    }
    return g.hasVar ? out.filter(m => ABS(g.sq[m.to]) < 7) : out;
  }

  function variantMoves(g, s, f, r, white, d, out) {
    const dir = white ? 1 : -1;
    const promoRank = white ? 7 : 0;
    const put = (t, tr) => {
      if (d.promo && tr === promoRank) addPromotions(s, t, out);
      else out.push(mv(s, t));
    };
    if (d.leap) for (const o of d.leap) {
      const nf = f + o[0], nr = r + o[1] * dir;
      if (!ONB(nf, nr)) continue;
      const t = OF(nf, nr);
      if (g.sq[t] === 0 || g.isColor(t, !white)) put(t, nr);
    }
    if (d.move) for (const o of d.move) {
      const nf = f + o[0], nr = r + o[1] * dir;
      if (ONB(nf, nr) && g.sq[OF(nf, nr)] === 0) put(OF(nf, nr), nr);
    }
    if (d.capt) for (const o of d.capt) {
      const nf = f + o[0], nr = r + o[1] * dir;
      if (!ONB(nf, nr)) continue;
      const t = OF(nf, nr);
      if (g.sq[t] !== 0 && g.isColor(t, !white)) put(t, nr);
    }
    if (d.slide) for (const o of d.slide) {
      const max = o[2] || 8;
      let nf = f, nr = r;
      for (let k = 1; k <= max; k++) {
        nf += o[0]; nr += o[1] * dir;
        if (!ONB(nf, nr)) break;
        const t = OF(nf, nr);
        if (g.sq[t] === 0) { put(t, nr); continue; }
        if (g.isColor(t, !white)) put(t, nr);
        break;
      }
    }
  }
  function pawnMoves(g, s, f, r, white, out) {
    const dir = white ? 1 : -1;
    const startRank = white ? 1 : 6;
    const promoRank = white ? 7 : 0;
    const oneR = r + dir;
    if (ONB(f, oneR)) {
      const one = OF(f, oneR);
      if (g.sq[one] === 0) {
        if (oneR === promoRank) addPromotions(s, one, out);
        else out.push(mv(s, one));
        if (r === startRank) {
          const two = OF(f, r + 2 * dir);
          if (g.sq[two] === 0) out.push(mv(s, two, FLAG.DoublePush));
        }
      }
    }
    for (const df of [-1, 1]) {
      const cf = f + df, cr = r + dir;
      if (!ONB(cf, cr)) continue;
      const c = OF(cf, cr);
      if (g.sq[c] !== 0 && g.isColor(c, !white)) {
        if (cr === promoRank) addPromotions(s, c, out);
        else out.push(mv(s, c));
      } else if (c === g.ep) out.push(mv(s, c, FLAG.EnPassant));
    }
  }
  function stepMoves(g, s, f, r, white, steps, out) {
    for (const st of steps) {
      const nf = f + st[0], nr = r + st[1];
      if (!ONB(nf, nr)) continue;
      const t = OF(nf, nr);
      if (g.sq[t] === 0 || g.isColor(t, !white)) out.push(mv(s, t));
    }
  }
  function slideMoves(g, s, f, r, white, dirs, out) {
    for (const d of dirs) {
      let nf = f + d[0], nr = r + d[1];
      while (ONB(nf, nr)) {
        const t = OF(nf, nr);
        if (g.sq[t] === 0) out.push(mv(s, t));
        else { if (g.isColor(t, !white)) out.push(mv(s, t)); break; }
        nf += d[0]; nr += d[1];
      }
    }
  }
  function kingMoves(g, s, f, r, white, out) {
    stepMoves(g, s, f, r, white, KING, out);
    const rank = white ? 0 : 7;
    if (s !== OF(4, rank)) return;
    if (inCheck(g, white)) return;
    const kingSide = white ? g.WK : g.BK;
    const queenSide = white ? g.WQ : g.BQ;
    const rk = white ? 4 : -4;
    if (kingSide && g.sq[OF(7, rank)] === rk && g.sq[OF(5, rank)] === 0 && g.sq[OF(6, rank)] === 0 &&
      !isSquareAttacked(g, OF(5, rank), !white) && !isSquareAttacked(g, OF(6, rank), !white))
      out.push(mv(s, OF(6, rank), FLAG.CastleKing));
    if (queenSide && g.sq[OF(0, rank)] === rk && g.sq[OF(3, rank)] === 0 && g.sq[OF(2, rank)] === 0 && g.sq[OF(1, rank)] === 0 &&
      !isSquareAttacked(g, OF(3, rank), !white) && !isSquareAttacked(g, OF(2, rank), !white))
      out.push(mv(s, OF(2, rank), FLAG.CastleQueen));
  }

  function generateLegal(g) {
    const pseudo = generatePseudo(g);
    const legal = [];
    const white = g.wtm;
    for (const m of pseudo) {
      g.make(m);
      if (!inCheck(g, white)) legal.push(m);
      g.unmake();
    }
    return legal;
  }

  const RESULT = { Ongoing: 0, Check: 1, Checkmate: 2, Stalemate: 3, DrawFifty: 4, DrawMaterial: 5 };
  function status(g) {
    const legal = generateLegal(g);
    const check = inCheck(g, g.wtm);
    if (legal.length === 0) return check ? RESULT.Checkmate : RESULT.Stalemate;
    if (g.half >= 100) return RESULT.DrawFifty;
    if (insufficient(g)) return RESULT.DrawMaterial;
    return check ? RESULT.Check : RESULT.Ongoing;
  }
  function insufficient(g) {
    let minors = 0;
    for (let i = 0; i < 64; i++) {
      const t = ABS(g.sq[i]);
      if (t === 0 || t === 6) continue;
      if (t > 6) return false;
      if (t === 1 || t === 4 || t === 5) return false;
      minors++;
    }
    return minors <= 1;
  }
  function perft(g, depth) {
    if (depth === 0) return 1;
    const moves = generateLegal(g);
    if (depth === 1) return moves.length;
    let nodes = 0;
    for (const m of moves) { g.make(m); nodes += perft(g, depth - 1); g.unmake(); }
    return nodes;
  }

  root.ICEngine = {
    State, startPosition, generateLegal, generatePseudo, isSquareAttacked, inCheck,
    status, perft, FLAG, RESULT, FILE, RANK, OF, ONB, ABS, sqName, mv
  };
})(typeof window !== "undefined" ? window : globalThis);
