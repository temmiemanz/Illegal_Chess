(function (root) {
  "use strict";
  const KEY = "ic_save_v2";
  const DAILY = [
    { id: "play", text: "Play 3 games", goal: 3, reward: 50 },
    { id: "win", text: "Win a game", goal: 1, reward: 100 },
    { id: "cap", text: "Capture 10 pieces", goal: 10, reward: 60 },
    { id: "learn", text: "Finish a lesson", goal: 1, reward: 80 }
  ];
  const WEEKLY = [
    { id: "wplay", text: "Play 15 games", goal: 15, reward: 200 },
    { id: "wwin", text: "Win 5 games", goal: 5, reward: 300 },
    { id: "wcap", text: "Capture 60 pieces", goal: 60, reward: 250 },
    { id: "wlearn", text: "Finish 3 lessons", goal: 3, reward: 200 }
  ];
  const THEMES = [
    { id: "green", name: "Classic Green", price: 0, light: "#eaecd0", dark: "#6f9456" },
    { id: "ocean", name: "Ocean", price: 300, light: "#e3ecf3", dark: "#5f86ad" },
    { id: "slate", name: "Slate", price: 300, light: "#dcdfe3", dark: "#6c7886" },
    { id: "mint", name: "Mint", price: 400, light: "#e4f2ec", dark: "#5fa58a" },
    { id: "rose", name: "Rose", price: 400, light: "#f3e1e6", dark: "#b0647a" },
    { id: "violet", name: "Violet", price: 500, light: "#e6e1f1", dark: "#7d6aa8" },
    { id: "wood", name: "Walnut", price: 600, light: "#ead7bf", dark: "#a2714b" },
    { id: "midnight", name: "Midnight", price: 700, light: "#c3cde0", dark: "#3d4a6b" }
  ];
  const TITLES = [
    { id: "pawn", name: "Pawn Pusher", price: 150 },
    { id: "checker", name: "Check Enthusiast", price: 250 },
    { id: "tactician", name: "Tactician", price: 350 },
    { id: "gambit", name: "Gambiteer", price: 450 },
    { id: "wizard", name: "Endgame Wizard", price: 600 },
    { id: "illegal", name: "Illegal Mind", price: 800 }
  ];
  const BOX = 1000;
  const ACH = [
    { id: "first", name: "First move", desc: "Play your first game", ok: d => d.stats.games >= 1 },
    { id: "win1", name: "Sweet victory", desc: "Win a game", ok: d => d.stats.wins >= 1 },
    { id: "win10", name: "Ten wins", desc: "Win 10 games", ok: d => d.stats.wins >= 10 },
    { id: "inter", name: "Stepping up", desc: "Beat an Intermediate bot", ok: d => d.stats.best >= 4 },
    { id: "adv", name: "Advanced", desc: "Beat an Advanced bot", ok: d => d.stats.best >= 7 },
    { id: "master", name: "Master slayer", desc: "Beat a Master bot", ok: d => d.stats.best >= 10 },
    { id: "gm", name: "Giant killer", desc: "Beat the strongest bot", ok: d => d.stats.best >= 13 },
    { id: "scholar", name: "Scholar", desc: "Finish all 6 lessons", ok: d => Object.keys(d.lessons).length >= 6 },
    { id: "rich", name: "Coin collector", desc: "Earn 1000 coins in total", ok: d => d.earned >= 1000 },
    { id: "shopper", name: "Shopper", desc: "Buy something in the Shop", ok: d => d.owned.theme.length > 1 || d.owned.title.length > 0 },
    { id: "streak3", name: "On a roll", desc: "Reach a 3 day streak", ok: d => d.streak.n >= 3 }
  ];
  function dayKey(off) {
    const d = new Date();
    d.setDate(d.getDate() + (off || 0));
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }
  function weekKey() {
    const d = new Date();
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }
  function fresh() {
    return {
      coins: 0, earned: 0,
      stats: { games: 0, wins: 0, losses: 0, draws: 0, best: -1, bots: {} },
      lessons: {},
      q: { day: dayKey(), p: {}, c: {} },
      w: { wk: weekKey(), p: {}, c: {} },
      streak: { last: "", n: 0 },
      ach: {},
      owned: { theme: ["green"], title: [] },
      eq: { theme: "green", title: "" }
    };
  }
  let d = fresh();
  const changeSubs = [], doneSubs = [], achSubs = [];
  function roll() {
    if (d.q.day !== dayKey()) d.q = { day: dayKey(), p: {}, c: {} };
    if (d.w.wk !== weekKey()) d.w = { wk: weekKey(), p: {}, c: {} };
  }
  function checkAch() {
    ACH.forEach(a => {
      if (!d.ach[a.id] && a.ok(d)) { d.ach[a.id] = true; achSubs.forEach(f => f(a)); }
    });
  }
  function persist() {
    checkAch();
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
    changeSubs.forEach(f => f());
  }
  function load() {
    try {
      const r = JSON.parse(localStorage.getItem(KEY));
      if (r && typeof r === "object") {
        const f = fresh();
        d = Object.assign(f, r);
        d.stats = Object.assign(f.stats, r.stats || {});
        d.q = Object.assign(f.q, r.q || {});
        d.w = Object.assign(f.w, r.w || {});
        d.streak = Object.assign(f.streak, r.streak || {});
        d.owned = Object.assign(f.owned, r.owned || {});
        d.eq = Object.assign(f.eq, r.eq || {});
      }
    } catch (e) {}
    roll();
  }
  function bump(ev, n) {
    roll();
    [[d.q, DAILY, ev], [d.w, WEEKLY, "w" + ev]].forEach(g => {
      const q = g[1].find(x => x.id === g[2]);
      if (!q) return;
      const before = g[0].p[q.id] || 0;
      if (before >= q.goal) return;
      const after = Math.min(q.goal, before + n);
      g[0].p[q.id] = after;
      if (after >= q.goal) doneSubs.forEach(f => f(q));
    });
  }
  function touch() {
    const t = dayKey();
    if (d.streak.last === t) return;
    d.streak.n = d.streak.last === dayKey(-1) ? d.streak.n + 1 : 1;
    d.streak.last = t;
  }
  function earn(n) { d.coins += n; d.earned += n; }
  function list(g, defs) {
    roll();
    return defs.map(q => ({ id: q.id, text: q.text, goal: q.goal, reward: q.reward, p: g.p[q.id] || 0, claimed: !!g.c[q.id] }));
  }
  function has(kind, id) { return d.owned[kind].indexOf(id) >= 0; }
  function find(kind, id) { return (kind === "theme" ? THEMES : TITLES).find(x => x.id === id); }
  load();
  root.ICSave = {
    data: () => d,
    themes: THEMES, titles: TITLES, boxPrice: BOX, achievements: ACH,
    onChange: f => changeSubs.push(f),
    onQuestDone: f => doneSubs.push(f),
    onAchieve: f => achSubs.push(f),
    daily: () => list(d.q, DAILY),
    weekly: () => list(d.w, WEEKLY),
    achList: () => ACH.map(a => ({ id: a.id, name: a.name, desc: a.desc, got: !!d.ach[a.id] })),
    msToReset() {
      const n = new Date();
      return new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1) - n;
    },
    base(elo) { return Math.max(10, Math.round((20 + elo * 0.06) / 5) * 5); },
    winPay(idx, elo) {
      const b = d.stats.bots[idx];
      const first = !(b && b.w > 0);
      const base = this.base(elo);
      return { first, pay: first ? base : Math.max(5, Math.floor(base * 0.75 / 5) * 5) };
    },
    result(botIdx, elo, res, caps) {
      const s = d.stats;
      const b = s.bots[botIdx] || (s.bots[botIdx] = { w: 0, l: 0, d: 0 });
      let gain;
      touch();
      s.games++;
      bump("play", 1);
      if (caps) bump("cap", caps);
      if (res === "w") { gain = this.winPay(botIdx, elo).pay; s.wins++; b.w++; if (botIdx > s.best) s.best = botIdx; bump("win", 1); }
      else if (res === "d") { gain = Math.max(5, Math.round(this.base(elo) * 0.25 / 5) * 5); s.draws++; b.d++; }
      else { gain = 5; s.losses++; b.l++; }
      earn(gain);
      persist();
      return gain;
    },
    lessonDone(name) {
      const first = !d.lessons[name];
      d.lessons[name] = true;
      if (first) earn(25);
      touch();
      bump("learn", 1);
      persist();
      return first;
    },
    claim(id) {
      roll();
      const hit = [[d.q, DAILY], [d.w, WEEKLY]].map(g => [g[0], g[1].find(x => x.id === id)]).find(g => g[1]);
      if (!hit) return 0;
      const g = hit[0], q = hit[1];
      if (g.c[id] || (g.p[id] || 0) < q.goal) return 0;
      g.c[id] = true;
      earn(q.reward);
      persist();
      return q.reward;
    },
    has,
    buy(kind, id) {
      const it = find(kind, id);
      if (!it || has(kind, id)) return false;
      if (d.coins < it.price) return false;
      d.coins -= it.price;
      d.owned[kind].push(id);
      persist();
      return true;
    },
    openBox() {
      if (d.coins < BOX) return null;
      const pool = [];
      THEMES.forEach(t => { if (!has("theme", t.id)) pool.push(["theme", t.id]); });
      TITLES.forEach(t => { if (!has("title", t.id)) pool.push(["title", t.id]); });
      d.coins -= BOX;
      let res;
      if (!pool.length) { earn(400); res = { kind: "coins", id: "400" }; }
      else {
        const p = pool[Math.floor(Math.random() * pool.length)];
        d.owned[p[0]].push(p[1]);
        res = { kind: p[0], id: p[1] };
      }
      persist();
      return res;
    },
    equip(kind, id) {
      if (kind === "title" && id === "") d.eq.title = "";
      else if (has(kind, id)) d.eq[kind] = id;
      persist();
    },
    reset() { d = fresh(); persist(); }
  };
})(window);
