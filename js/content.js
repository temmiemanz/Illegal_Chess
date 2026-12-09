(function (root) {
  "use strict";
  const ALL = {
    b2: "slant", g2: "slant", a2: "slant", h2: "slant", c2: "slant", f2: "slant", d2: "slant", e2: "slant",
    b1: "vaulter", g1: "vaulter", c1: "monk", f1: "monk", a1: "charger", h1: "charger", d1: "duchess"
  };
  const pick = (list, extra) => Object.assign(list.reduce((o, k) => { o[k] = ALL[k]; return o; }, {}), extra || {});
  const BOTS = [
    { name: "Pip", rating: 250, engine: "sf", level: 1, pay: 50, art: "wp", color: "#7fcf6a", blurb: "Plain chess. No tricks.", swap: {} },
    { name: "Scout", rating: 450, engine: "js", level: 1, pay: 90, art: "wn", color: "#8fd35f", blurb: "Two Slant pawns and two Elephants.", swap: pick(["b2", "g2"], { c1: "elephant", f1: "elephant" }) },
    { name: "Dusty", rating: 650, engine: "js", level: 2, pay: 140, art: "wb", color: "#5ec8d8", blurb: "Four Slant pawns, Camels and Dabbabas.", swap: pick(["a2", "b2", "g2", "h2"], { b1: "camel", g1: "camel", a1: "dabbaba", h1: "dabbaba" }) },
    { name: "Marlowe", rating: 850, engine: "js", level: 3, pay: 200, art: "wr", color: "#5ec8d8", blurb: "Vaulters jump over everything.", swap: pick(["b1", "g1", "c2", "f2"]) },
    { name: "Nova", rating: 1050, engine: "js", level: 3, pay: 280, art: "wq", color: "#7aa2f7", blurb: "Monks slide, Slants sneak.", swap: pick(["c1", "f1", "b2", "g2"]) },
    { name: "Viktor", rating: 1250, engine: "js", level: 4, pay: 380, art: "bn", color: "#7aa2f7", blurb: "Chargers rush down the board.", swap: pick(["a1", "h1", "b1", "g1"]) },
    { name: "Saint", rating: 1500, engine: "js", level: 5, pay: 500, art: "bb", color: "#b48ce8", blurb: "Chargers, Monks and Slants.", swap: pick(["a1", "h1", "c1", "f1", "c2", "f2"]) },
    { name: "Ember", rating: 1750, engine: "js", level: 6, pay: 650, art: "br", color: "#b48ce8", blurb: "A Duchess leads the army.", swap: pick(["d1", "c1", "f1", "b1", "g1"]) },
    { name: "Atlas", rating: 2050, engine: "js", level: 7, pay: 820, art: "bq", color: "#e58a9b", blurb: "A Slant for every pawn.", swap: pick(["a2", "b2", "c2", "d2", "e2", "f2", "g2", "h2", "a1", "h1", "b1", "g1"]) },
    { name: "Overlord", rating: 2400, engine: "js", level: 8, pay: 1000, art: "bk", color: "#ff9d6c", blurb: "Every special piece at once.", swap: pick(Object.keys(ALL)) }
  ];
  const BOXES = [
    {
      id: "basic", name: "Basic Box", price: 400, kinds: ["piece"],
      blurb: "A random special piece you do not own yet.",
      weights: { common: 30, uncommon: 25, rare: 20, epic: 15, legendary: 10 }
    }
  ];
  root.ICContent = { BOTS, BOXES, startFen: bot => root.ICVariants.startFen(bot.swap) };
})(window);
