importScripts("variants.js?v=25", "engine.js?v=25", "bot.js?v=25", "powers.js?v=25");
const E = self.ICEngine, B = self.ICBot, P = self.ICPowers;
let bot = new B.Bot(3);
self.onmessage = function (e) {
  const { fen, level, gen, analyze, ms, id, ps } = e.data;
  if (analyze) {
    const gs = new E.State().loadFen(fen);
    self.postMessage({ analysis: bot.analyze(gs, ms || 450, 8), id });
    return;
  }
  const g = new E.State().loadFen(fen);
  if (ps) {
    self.postMessage({ move: P.botTurn(g, ps, level), gen });
    return;
  }
  bot.level = level;
  self.postMessage({ move: bot.choose(g), gen });
};
