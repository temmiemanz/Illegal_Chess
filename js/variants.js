(function (root) {
  "use strict";
  const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const RN = r => (r ? r[0].toUpperCase() + r.slice(1) : "");
  root.ICVariants = { rarityName: RN, list: [], byId: {}, byKey: {}, byFen: {}, startFen: () => START };
})(typeof window !== "undefined" ? window : globalThis);
