(function (root) {
  "use strict";
  const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const RN = r => (r ? r[0].toUpperCase() + r.slice(1) : "");
  const SOLIDS = [{ id: 7, fen: "w", baseT: 0 }, { id: 8, fen: "e", baseT: 0 }, { id: 9, fen: "s", baseT: 0 }, { id: 10, fen: "m", baseT: 0 }];
  const byId = {}, byFen = {};
  SOLIDS.forEach(v => { byId[v.id] = v; byFen[v.fen] = v; });
  root.ICVariants = { rarityName: RN, list: [], byId, byKey: {}, byFen, startFen: () => START };
})(typeof window !== "undefined" ? window : globalThis);
