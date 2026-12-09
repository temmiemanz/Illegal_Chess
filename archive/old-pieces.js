(function (root) {
  "use strict";
  const DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const LIST = [
    {
      type: "Piece", rarity: "common", key: "slant", id: 7, name: "Slant", fen: "s", san: "S", base: "p", art: "s", value: 110, color: "#b1b1b1", pawn: true, promo: true,
      flavor: "A pawn who isn't quite straight...",
      desc: "Replaces every pawn on your side. Moves one square diagonally forward, either direction. Captures the piece directly in front of it.",
      move: [[-1, 1], [1, 1]], capt: [[0, 1]]
    },
    {
      type: "Piece", rarity: "uncommon", key: "camel", id: 12, name: "Camel", fen: "l", san: "L", base: "n", art: "c", value: 280, color: "#60aa3a",
      flavor: "A knight with a longer stride.",
      desc: "Jumps in a longer L: three squares one way and one the other. Leaps over anything in the way.",
      leap: [[1, 3], [3, 1], [-1, 3], [-3, 1], [1, -3], [3, -1], [-1, -3], [-3, -1]]
    },
    {
      type: "Piece", rarity: "common", key: "elephant", id: 13, name: "Elephant", fen: "e", san: "E", base: "b", art: "e", value: 150, color: "#b1b1b1",
      flavor: "Slow, heavy, and nothing blocks it.",
      desc: "Jumps exactly two squares diagonally. Leaps over anything in the way.",
      leap: [[2, 2], [2, -2], [-2, 2], [-2, -2]]
    },
    {
      type: "Piece", rarity: "uncommon", key: "dabbaba", id: 14, name: "Dabbaba", fen: "a", san: "A", base: "r", art: "d", value: 170, color: "#60aa3a",
      flavor: "A siege engine that hops the walls.",
      desc: "Jumps exactly two squares up, down, left or right. Leaps over anything in the way.",
      leap: [[2, 0], [-2, 0], [0, 2], [0, -2]]
    }
  ];
  const BASE_T = { p: 1, n: 2, b: 3, r: 4, q: 5 };
  const BY_ID = {}, BY_KEY = {}, BY_FEN = {};
  LIST.forEach(v => { v.baseT = BASE_T[v.base]; BY_ID[v.id] = v; BY_KEY[v.key] = v; BY_FEN[v.fen] = v; });

  function startFen(swap) {
    const rows = ["rnbqkbnr", "pppppppp", "........", "........", "........", "........", "PPPPPPPP", "RNBQKBNR"].map(r => r.split(""));
    for (const sq in swap || {}) {
      const v = BY_KEY[swap[sq]];
      if (!v) continue;
      const f = sq.charCodeAt(0) - 97, r = sq.charCodeAt(1) - 49;
      rows[7 - r][f] = v.fen.toUpperCase();
      rows[r][f] = v.fen;
    }
    return rows.map(r => r.join("").replace(/\.+/g, m => m.length)).join("/") + " w KQkq - 0 1";
  }

  function startFenEq(swap, eq, white) {
    const rows = ["rnbqkbnr", "pppppppp", "........", "........", "........", "........", "PPPPPPPP", "RNBQKBNR"].map(r => r.split(""));
    for (const sq in swap || {}) {
      const v = BY_KEY[swap[sq]];
      if (!v) continue;
      const f = sq.charCodeAt(0) - 97, r = sq.charCodeAt(1) - 49;
      rows[7 - r][f] = v.fen.toUpperCase();
      rows[r][f] = v.fen;
    }
    const mine = white ? [6, 7] : [0, 1], low = white ? (c => c.toUpperCase()) : (c => c);
    const baseCh = { p: "p", n: "n", b: "b", r: "r", q: "q" };
    mine.forEach(ri => {
      for (let f = 0; f < 8; f++) {
        const ch = rows[ri][f].toLowerCase(), bk = BY_FEN[ch] ? BY_FEN[ch].base : ch;
        if (!baseCh[bk]) continue;
        const key = (eq || {})[bk], v = key ? BY_KEY[key] : null;
        rows[ri][f] = low(v ? v.fen : bk);
      }
    });
    return rows.map(r => r.join("").replace(/\.+/g, m => m.length)).join("/") + " w KQkq - 0 1";
  }

  const RN = r => (r ? r[0].toUpperCase() + r.slice(1) : "");
  root.ICVariants = { rarityName: RN, typeName: v => (v && v.type) || "Piece", list: LIST, byId: BY_ID, byKey: BY_KEY, byFen: BY_FEN, startFen, startFenEq };
})(typeof window !== "undefined" ? window : globalThis);
