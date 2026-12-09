(function () {
  var S = window.ICSave;
  var box = document.createElement("div");
  box.id = "devPanel";
  box.hidden = true;
  document.body.appendChild(box);
  function items() {
    var out = [];
    S.themes.forEach(function (t) { if (S.has("theme", t.id) && t.id !== "green") out.push(["theme", t.id, t.name + " board"]); });
    window.ICPowers.LIST.forEach(function (p) { if (S.has("pw", p.id)) out.push(["pw", p.id, p.name + " power"]); });
    S.titles.forEach(function (t) { if (S.has("title", t.id)) out.push(["title", t.id, t.name + " title"]); });
    return out;
  }
  function draw() {
    var list = items().map(function (r) {
      return "<div class='dvr'><span>" + r[2] + "</span><button data-k='" + r[0] + "' data-i='" + r[1] + "'>Remove</button></div>";
    }).join("") || "<p class='dvn'>Nothing to remove.</p>";
    box.innerHTML = "<h3>Dev tools</h3><label>Coins</label><div class='dvc'><input id='dvCoins' type='number' min='0' value='" + S.data().coins + "'><button id='dvSet'>Set</button></div>" +
      "<label>Powers</label><div class='dvc'><button id='dvAll'>Give all powers</button></div><label>Inventory</label><div class='dvl'>" + list + "</div><p class='dvn'>Press ` to close.</p>";
  }
  box.addEventListener("click", function (e) {
    var b = e.target;
    if (b.id === "dvSet") { S.devCoins(+document.getElementById("dvCoins").value); draw(); }
    else if (b.id === "dvAll") { S.devGiveAll(); draw(); }
    else if (b.dataset && b.dataset.k) { S.devRemove(b.dataset.k, b.dataset.i); draw(); }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "`") return;
    if (box.hidden && e.target && /input|textarea|select/i.test(e.target.tagName)) return;
    e.preventDefault();
    box.hidden = !box.hidden;
    if (!box.hidden) draw();
  });
})();
