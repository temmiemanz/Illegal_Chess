(function (root) {
  "use strict";
  const BOTS = [
    { name: "Pip", rating: 250, engine: "sf", level: 1, pay: 50, art: "wp", color: "#7fcf6a", blurb: "Plain chess. No tricks.", pw: {} },
    { name: "Scout", rating: 450, engine: "js", level: 1, pay: 90, art: "wn", color: "#8fd35f", blurb: "Its pawns have a common power.", pw: { p: ["common"] } },
    { name: "Dusty", rating: 650, engine: "js", level: 2, pay: 140, art: "wb", color: "#5ec8d8", blurb: "Common powers on its pawns and rook.", pw: { p: ["common"], r: ["common"] } },
    { name: "Marlowe", rating: 850, engine: "js", level: 3, pay: 200, art: "wr", color: "#5ec8d8", blurb: "Common powers on a bishop and a knight.", pw: { b: ["common"], n: ["common"] } },
    { name: "Nova", rating: 1050, engine: "js", level: 3, pay: 280, art: "wq", color: "#7aa2f7", blurb: "A rare rook, plus common king and pawn powers.", pw: { r: ["rare"], k: ["common"], p: ["common"] } },
    { name: "Viktor", rating: 1250, engine: "js", level: 4, pay: 380, art: "bn", color: "#7aa2f7", blurb: "Rare bishop and rook powers, and a common king.", pw: { k: ["common"], b: ["rare"], r: ["rare"] } },
    { name: "Saint", rating: 1500, engine: "js", level: 5, pay: 500, art: "bb", color: "#b48ce8", blurb: "An epic pawn power and rare bishop tricks.", pw: { p: ["epic", "common"], b: ["rare", "common"] } },
    { name: "Ember", rating: 1750, engine: "js", level: 6, pay: 650, art: "br", color: "#b48ce8", blurb: "An epic queen and powers on rooks and pawns.", pw: { q: ["epic"], r: ["rare", "common"], p: ["common", "epic"] } },
    { name: "Atlas", rating: 2050, engine: "js", level: 7, pay: 820, art: "bq", color: "#e58a9b", blurb: "A legendary pawn and a legendary king.", pw: { p: ["epic", "legendary"], q: ["epic"], k: ["common", "legendary"], r: ["rare", "common"] } },
    { name: "Overlord", rating: 2400, engine: "js", level: 8, pay: 1000, art: "bk", color: "#ff9d6c", blurb: "Two legendary queen powers. Almost everything.", pw: { p: ["epic", "legendary"], n: ["common", "epic"], b: ["rare", "rare"], r: ["epic", "rare"], q: ["legendary", "legendary"], k: ["legendary", "common"] } }
  ];
  const BOXES = [
    { id: "basic", name: "Basic Box", cat: "basic", price: 400, kinds: ["power"], blurb: "A random cool move you do not own yet.", weights: { common: 60, rare: 28, epic: 12 } },
    { id: "random", name: "Random Box", cat: "random", price: 1000, kinds: ["power"], blurb: "A random weird or funny power you do not own yet.", weights: { common: 40, rare: 30, epic: 20, legendary: 10 } },
    { id: "anime", name: "Anime Box", cat: "anime", price: 1600, kinds: ["power"], blurb: "A random anime power you do not own yet.", weights: { legendary: 100 } }
  ];
  root.ICContent = { BOTS, BOXES };
})(window);
