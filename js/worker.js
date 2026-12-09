importScripts("variants.js?v=19", "engine.js?v=19", "bot.js?v=19");
const E = self.ICEngine, B = self.ICBot;
let bot = new B.Bot(3);
self.onmessage = function (e) {
  const { fen, level, gen } = e.data;
  bot.level = level;
  const g = new E.State().loadFen(fen);
  const m = bot.choose(g);
  self.postMessage({ move: m, gen });
};
