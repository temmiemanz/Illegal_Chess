(function (root) {
  "use strict";
  const cv = document.createElement("canvas");
  cv.id = "fx";
  document.body.appendChild(cv);
  const ctx = cv.getContext("2d");
  const box = document.createElement("div");
  box.id = "toasts";
  document.body.appendChild(box);
  let parts = [], running = false;
  const COLORS = ["#6f9f3f", "#8ac24a", "#eaecd0", "#5ec8d8", "#e879a9", "#ffffff", "#7aa2f7"];
  function fit() { cv.width = window.innerWidth; cv.height = window.innerHeight; }
  window.addEventListener("resize", fit);
  fit();
  function frame() {
    ctx.clearRect(0, 0, cv.width, cv.height);
    parts = parts.filter(p => p.life > 0 && p.y < cv.height + 30);
    for (const p of parts) {
      p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life--;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, p.life / 25);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      ctx.restore();
    }
    if (parts.length) requestAnimationFrame(frame);
    else { running = false; ctx.clearRect(0, 0, cv.width, cv.height); }
  }
  function confetti(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const v = 6 + Math.random() * 9;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: 6 + Math.random() * 7, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: COLORS[Math.floor(Math.random() * COLORS.length)], life: 90 + Math.random() * 60 });
    }
    if (!running) { running = true; requestAnimationFrame(frame); }
  }
  function toast(msg) {
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => t.remove(), 2700);
  }
  function countUp(el, target, ms) {
    const from = parseFloat(el.dataset.v || "0");
    const suf = el.dataset.suf || "";
    el.dataset.v = target;
    const t0 = performance.now();
    (function step(t) {
      const k = Math.min(1, (t - t0) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(from + (target - from) * e) + suf;
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  document.addEventListener("pointerdown", e => {
    const t = e.target.closest ? e.target.closest(".btn,.nav,.bot,.claim,.seg button") : null;
    if (!t || t.disabled) return;
    const r = t.getBoundingClientRect();
    const d = Math.max(r.width, r.height) * 2;
    const s = document.createElement("span");
    s.className = "rip";
    s.style.width = s.style.height = d + "px";
    s.style.left = (e.clientX - r.left - d / 2) + "px";
    s.style.top = (e.clientY - r.top - d / 2) + "px";
    t.appendChild(s);
    setTimeout(() => s.remove(), 600);
  });
  root.ICFx = { confetti, toast, countUp };
})(window);
