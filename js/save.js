(function (root) {
  "use strict";
  const KEY = "ic_save_v1";
  const QUESTS = [
    { id: "play", text: "Play 3 games", goal: 3, reward: 50 },
    { id: "win", text: "Win a game", goal: 1, reward: 100 },
    { id: "cap", text: "Capture 10 pieces", goal: 10, reward: 60 },
    { id: "learn", text: "Finish a lesson", goal: 1, reward: 80 }
  ];
  function today() {
    const d = new Date();
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }
  function fresh() {
    return { coins: 0, stats: { games: 0, wins: 0, losses: 0, draws: 0, best: -1, bots: {} }, lessons: {}, q: { day: today(), p: {}, c: {} } };
  }
  let d = fresh();
  const changeSubs = [];
  const doneSubs = [];
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
    changeSubs.forEach(f => f());
  }
  function rollDay() {
    if (d.q.day !== today()) d.q = { day: today(), p: {}, c: {} };
  }
  function load() {
    try {
      const r = JSON.parse(localStorage.getItem(KEY));
      if (r && typeof r === "object") {
        const f = fresh();
        d = Object.assign(f, r);
        d.stats = Object.assign(f.stats, r.stats || {});
        d.q = Object.assign(f.q, r.q || {});
      }
    } catch (e) {}
    rollDay();
  }
  function quest(id, n) {
    rollDay();
    const q = QUESTS.find(x => x.id === id);
    const before = d.q.p[id] || 0;
    if (before >= q.goal) return;
    const after = Math.min(q.goal, before + n);
    d.q.p[id] = after;
    persist();
    if (before < q.goal && after >= q.goal) doneSubs.forEach(f => f(q));
  }
  load();
  root.ICSave = {
    data: () => d,
    onChange: f => changeSubs.push(f),
    onQuestDone: f => doneSubs.push(f),
    quests() {
      rollDay();
      return QUESTS.map(q => ({ id: q.id, text: q.text, goal: q.goal, reward: q.reward, p: d.q.p[q.id] || 0, claimed: !!d.q.c[q.id] }));
    },
    startGame() {
      d.stats.games++;
      quest("play", 1);
      persist();
    },
    capture(n) { quest("cap", n); },
    result(botIdx, res) {
      const s = d.stats;
      const b = s.bots[botIdx] || (s.bots[botIdx] = { w: 0, l: 0, d: 0 });
      let gain;
      if (res === "w") { s.wins++; b.w++; gain = 30 + botIdx * 15; if (botIdx > s.best) s.best = botIdx; quest("win", 1); }
      else if (res === "d") { s.draws++; b.d++; gain = 15; }
      else { s.losses++; b.l++; gain = 5; }
      d.coins += gain;
      persist();
      return gain;
    },
    lessonDone(name) {
      const first = !d.lessons[name];
      d.lessons[name] = true;
      if (first) d.coins += 25;
      persist();
      quest("learn", 1);
      return first;
    },
    claim(id) {
      rollDay();
      const q = QUESTS.find(x => x.id === id);
      if (!q || d.q.c[id] || (d.q.p[id] || 0) < q.goal) return 0;
      d.q.c[id] = true;
      d.coins += q.reward;
      persist();
      return q.reward;
    },
    reset() {
      d = fresh();
      persist();
    }
  };
})(window);
