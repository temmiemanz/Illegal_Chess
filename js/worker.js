importScripts("variants.js?v=22", "engine.js?v=22", "bot.js?v=22");
const E = self.ICEngine, B = self.ICBot;
let bot = new B.Bot(3);
self.onmessage = function (e) {
  const { fen, level, gen, analyze, ms, id } = e.data;
  if (analyze) {
    const gs = new E.State().loadFen(fen);
    self.postMessage({ analysis: bot.analyze(gs, ms || 450, 8), id });
    return;
  }
  bot.level = level;
  const g = new E.State().loadFen(fen);
  const m = bot.choose(g);
  self.postMessage({ move: m, gen });
};
