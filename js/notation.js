(function (root) {
  "use strict";
  const E = root.ICEngine;
  const ABS = E.ABS, FILE = E.FILE, RANK = E.RANK, sqName = E.sqName;

  function letter(type) {
    const v = root.ICVariants && root.ICVariants.byId[type];
    return ({ 2: "N", 3: "B", 4: "R", 5: "Q", 6: "K" })[type] || (v ? v.san : "");
  }
  function disambig(g, m, piece) {
    const others = [];
    for (const mvm of E.generateLegal(g))
      if (mvm.to === m.to && mvm.from !== m.from && ABS(g.sq[mvm.from]) === piece) others.push(mvm.from);
    if (others.length === 0) return "";
    let sameFile = false, sameRank = false;
    for (const o of others) {
      if (FILE(o) === FILE(m.from)) sameFile = true;
      if (RANK(o) === RANK(m.from)) sameRank = true;
    }
    if (!sameFile) return String.fromCharCode(97 + FILE(m.from));
    if (!sameRank) return String.fromCharCode(49 + RANK(m.from));
    return String.fromCharCode(97 + FILE(m.from)) + String.fromCharCode(49 + RANK(m.from));
  }
  function toSan(g, m) {
    let san;
    const piece = ABS(g.sq[m.from]);
    const capture = g.sq[m.to] !== 0 || m.flag === E.FLAG.EnPassant;
    if (m.flag === E.FLAG.CastleKing) san = "O-O";
    else if (m.flag === E.FLAG.CastleQueen) san = "O-O-O";
    else if (piece === 1) {
      san = "";
      if (capture) san += String.fromCharCode(97 + FILE(m.from)) + "x";
      san += sqName(m.to);
      if (m.flag === E.FLAG.Promotion) san += "=" + letter(m.promo);
    } else {
      san = letter(piece) + disambig(g, m, piece);
      if (capture) san += "x";
      san += sqName(m.to);
      if (m.flag === E.FLAG.Promotion) san += "=" + letter(m.promo);
    }
    g.make(m);
    const check = E.inCheck(g, g.wtm);
    const noMoves = E.generateLegal(g).length === 0;
    g.unmake();
    if (check && noMoves) san += "#";
    else if (check) san += "+";
    return san;
  }
  root.ICNotation = { toSan };
})(typeof window !== "undefined" ? window : globalThis);
