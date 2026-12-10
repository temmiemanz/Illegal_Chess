(function (root) {
  "use strict";
  const BOTS = [
    { name: "Pip", rating: 250, engine: "sf", level: 1, pay: 50, art: "wp", color: "#7fcf6a", blurb: "Plain chess. No tricks.", pw: {} },
    { name: "Scout", rating: 450, engine: "js", level: 1, pay: 90, art: "wn", color: "#8fd35f", blurb: "Pawns that poke. Spearhead on every pawn.", pw: { p: ["spearhead"] } },
    { name: "Dusty", rating: 650, engine: "js", level: 2, pay: 140, art: "wb", color: "#5ec8d8", blurb: "Spearhead pawns and a rook that guards the king.", pw: { p: ["spearhead"], r: ["guard"] } },
    { name: "Marlowe", rating: 850, engine: "js", level: 3, pay: 200, art: "wr", color: "#5ec8d8", blurb: "Bouncing bishops and a trampling knight.", pw: { b: ["ricochet"], n: ["trample"] } },
    { name: "Nova", rating: 1050, engine: "js", level: 3, pay: 280, art: "wq", color: "#7aa2f7", blurb: "Cannon rooks, an Advance king and Spearhead pawns.", pw: { r: ["cannon"], k: ["advance"], p: ["spearhead"] } },
    { name: "Viktor", rating: 1250, engine: "js", level: 4, pay: 380, art: "bn", color: "#7aa2f7", blurb: "Royal Decree, Airdrop bishops and Cannon rooks.", pw: { k: ["decree"], b: ["airdrop"], r: ["cannon"] } },
    { name: "Saint", rating: 1500, engine: "js", level: 5, pay: 500, art: "bb", color: "#b48ce8", blurb: "Pawns grow back. Bishops punish whoever takes them.", pw: { p: ["hydra", "spearhead"], b: ["guilt", "ricochet"] } },
    { name: "Ember", rating: 1750, engine: "js", level: 6, pay: 650, art: "br", color: "#b48ce8", blurb: "A hungry queen, Cannon rooks and Hypergamy pawns.", pw: { q: ["vampirism"], r: ["cannon", "guard"], p: ["hypergamy", "hydra"] } },
    { name: "Atlas", rating: 2050, engine: "js", level: 7, pay: 820, art: "bq", color: "#e58a9b", blurb: "Bankai pawns, The World and a Vampirism queen.", pw: { p: ["hydra", "bankai"], q: ["vampirism"], k: ["advance", "timestop"], r: ["cannon", "guard"] } },
    { name: "Overlord", rating: 2400, engine: "js", level: 8, pay: 1000, art: "bk", color: "#ff9d6c", blurb: "Hollow Purple, The World, Bankai. Almost everything.", pw: { p: ["hydra", "bankai"], n: ["trample"], b: ["guilt", "airdrop"], r: ["cannon", "guard"], q: ["purple", "vampirism"], k: ["timestop", "decree"] } }
  ];
  const BOXES = [
    { id: "basic", name: "Basic Box", cat: "basic", price: 400, kinds: ["power"], blurb: "A random cool move you do not own yet.", weights: { common: 60, rare: 28, epic: 12 } },
    { id: "random", name: "Random Box", cat: "random", price: 1000, kinds: ["power"], blurb: "A random weird or funny power you do not own yet.", weights: { common: 40, rare: 30, epic: 20, legendary: 10 } },
    { id: "anime", name: "Anime Box", cat: "anime", price: 1600, kinds: ["power"], blurb: "A random anime power you do not own yet.", weights: { legendary: 100 } }
  ];
  root.ICContent = { BOTS, BOXES };
})(window);
