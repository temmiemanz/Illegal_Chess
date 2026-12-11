(function (root) {
  "use strict";
  const E = root.ICEngine;
  const OF = E.OF, ABS = E.ABS, FLAG = E.FLAG;
  const piece = t => (m, g) => ABS(g.sq[m.from]) === t;
  const to = (f, r) => m => m.to === OF(f, r);
  const df = m => Math.abs(E.FILE(m.to) - E.FILE(m.from)), dr = m => Math.abs(E.RANK(m.to) - E.RANK(m.from));
  root.ICLessons = [
    {
      name: "Pawn", art: "wp", steps: [
        { text: "Pawns march forward only. On the first move you may go one square or two.", fen: "7k/8/8/8/8/8/3PP3/K7 w - - 0 1", accept: piece(1) },
        { text: "Pawns capture diagonally, never straight ahead. Take the black pawn.", fen: "7k/8/8/4p3/3P4/8/8/K7 w - - 0 1", accept: to(4, 4) },
        { text: "En passant: a pawn that just skipped two squares past yours can be taken as if it moved one. Capture it.", fen: "7k/8/8/3pP3/8/8/8/K7 w - d6 0 1", accept: m => m.flag === FLAG.EnPassant },
        { text: "Reach the last rank and the pawn promotes. Push it and become a queen!", fen: "7k/1P6/8/8/8/8/8/K7 w - - 0 1", accept: m => m.flag === FLAG.Promotion }
      ]
    },
    {
      name: "Knight", art: "wn", steps: [
        { text: "Knights move in an L and leap over anything in the way. Hop out of the pawns.", fen: "7k/8/8/2ppp3/2pNp3/2ppp3/8/K7 w - - 0 1", accept: piece(2) },
        { text: "A knight captures where it lands. Take the black knight with an L-jump.", fen: "7k/8/8/3n4/1N6/8/8/K7 w - - 0 1", accept: to(3, 4) }
      ]
    },
    {
      name: "Bishop", art: "wb", steps: [
        { text: "Bishops glide along diagonals and never leave their color. Slide it across.", fen: "7k/8/8/8/3B4/8/8/K7 w - - 0 1", accept: piece(3) },
        { text: "It captures anything on its diagonal. Take the black pawn.", fen: "7k/6p1/8/8/3B4/8/8/K7 w - - 0 1", accept: to(6, 6) }
      ]
    },
    {
      name: "Rook", art: "wr", steps: [
        { text: "Rooks slide in straight lines along ranks and files. Move it far.", fen: "7k/8/8/8/3R4/8/8/K7 w - - 0 1", accept: piece(4) },
        { text: "A rook captures down its line. Take the black pawn.", fen: "7k/8/8/3p4/3R4/8/8/K7 w - - 0 1", accept: to(3, 4) }
      ]
    },
    {
      name: "Queen", art: "wq", steps: [
        { text: "The queen is rook and bishop in one: any line, any distance. Move her.", fen: "7k/8/8/8/3Q4/8/8/K7 w - - 0 1", accept: piece(5) },
        { text: "She strikes from across the board. Take the black pawn.", fen: "7k/8/8/8/3Q2p1/8/8/K7 w - - 0 1", accept: to(6, 3) }
      ]
    },
    {
      name: "King", art: "wk", steps: [
        { text: "The king moves one square in any direction. Step it forward.", fen: "k7/8/8/8/4K3/8/8/8 w - - 0 1", accept: (m, g) => ABS(g.sq[m.from]) === 6 },
        { text: "Castling tucks the king to safety beside a rook. It is the king's only two-square move. Castle kingside.", fen: "4k3/8/8/8/8/8/8/4K2R w K - 0 1", accept: m => m.flag === FLAG.CastleKing },
        { text: "The king can grab an undefended piece next to it. Take the pawn.", fen: "7k/8/8/8/3Kp3/8/8/8 w - - 0 1", accept: to(4, 3) },
        { text: "Lose the king and you lose. Check means it is attacked and must escape. Checkmate means it cannot. Keep it safe out there!" }
      ]
    }
  ];
  const n = s => OF(s.charCodeAt(0) - 97, s.charCodeAt(1) - 49);
  const pwIs = id => a => a.pw === id;
  const kmove = (m, g) => !m.pw && ABS(g.sq[m.from]) === 6;
  const L = (id, piece, name, steps) => ({ name, pw: id, art: "w" + piece, steps });
  const S = (id, load, rest) => Object.assign({ load, accept: pwIs(id) }, rest);
  const HOW = "Tap your piece, press its power under the board, then follow the highlights.";
  root.ICLessons = root.ICLessons.concat([
    L("spearhead", "p", "Spearhead", [
      S("spearhead", { p: ["spearhead"] }, { text: "Spearhead: your pawn pokes the enemy in front of it and jumps into that square. " + HOW, fen: "4k3/8/8/4p3/4P3/8/8/4K3 w - - 0 1", hint: ["e4", "e5"] }),
      { text: "It cannot take queens or kings. You get 2 uses, then it rests for 4 turns." }
    ]),
    L("hypergamy", "p", "Hypergamy", [
      S("hypergamy", { p: ["hypergamy"] }, { text: "Hypergamy: the enemy in front of your pawn just dies. Your pawn stays where it is. " + HOW, fen: "4k3/8/8/4n3/4P3/8/8/4K3 w - - 0 1", hint: ["e4", "e5"] }),
      { text: "Not queens or kings. 2 uses, 4 turn rest. Evil Hypergamy." }
    ]),
    L("advance", "k", "Advance", [
      S("advance", { k: ["advance"] }, { text: "Advance: every pawn you have steps forward one square, all at once. Use it from your king. " + HOW, fen: "4k3/8/8/8/8/8/PPP2P2/4K3 w - - 0 1", hint: ["e1", "e1"] }),
      { text: "A pawn that reaches the last rank becomes a queen. 2 uses, 4 turn rest." }
    ]),
    L("decree", "k", "Royal Decree", [
      S("decree", { k: ["decree"] }, { text: "Royal Decree: shove an enemy piece next to your king one square away from it. Pick the black pawn. " + HOW, fen: "4k3/8/8/8/8/3pK3/8/8 w - - 0 1", hint: ["e3", "d3"] }),
      { text: "The square behind it must be empty. It never works on kings. 2 uses, 4 turn rest." }
    ]),
    L("guard", "r", "Royal Guard", [
      S("guard", { r: ["guard"] }, { text: "Royal Guard: your rook jumps to an empty square right next to your king. " + HOW, fen: "4k3/8/8/8/8/8/8/R3K3 w - - 0 1", hint: ["a1", "a1"] }),
      { text: "Great for blocking checks fast. 2 uses, 3 turn rest." }
    ]),
    L("ricochet", "b", "Ricochet", [
      S("ricochet", { b: ["ricochet"] }, { text: "Ricochet: the bishop slides to the wall, bounces, and lands after the bounce. It can take the first enemy it hits. " + HOW, fen: "4k3/8/8/8/3B4/8/8/4K3 w - - 0 1", hint: ["d4", "d4"] }),
      { text: "Kings cannot be taken. 2 uses, 3 turn rest." }
    ]),
    L("trample", "n", "Trample", [
      S("trample", { n: ["trample"] }, { text: "Trample: your knight jumps like normal, but it crushes every enemy pawn around where it lands. " + HOW, fen: "4k3/8/8/8/8/3p4/8/1N2K3 w - - 0 1", hint: ["b1", "c3"] }),
      { text: "Only 1 use per game, so pick the moment." }
    ]),
    L("cannon", "r", "Cannon", [
      S("cannon", { r: ["cannon"] }, { text: "Cannon: your rook jumps over exactly one piece and captures the next enemy behind it. " + HOW, fen: "4k3/8/8/8/R3p1p1/8/8/4K3 w - - 0 1", hint: ["a4", "g4"] }),
      { text: "Kings cannot be taken. 2 uses, 4 turn rest." }
    ]),
    L("airdrop", "b", "Airdrop", [
      S("airdrop", { b: ["airdrop"] }, { text: "Airdrop: pick 2 empty squares. After your 2nd turn from now, a bishop lands on each. " + HOW, fen: "4k3/8/8/8/8/8/8/2B1K3 w - - 0 1", hint: ["c1", "c1"] }),
      { text: "If someone stands on a square when the bishop lands, that bishop is lost. 1 use per game." }
    ]),
    L("hydra", "p", "Hydra", [
      { text: "Hydra is always on. When a pawn of yours is taken, it grows back on its starting square. Move your king to f2 and watch.", fen: "4k3/8/8/8/3p4/4P3/8/4K3 w - - 0 1", load: { p: ["hydra"] }, accept: (m, g) => !m.pw && m.to === n("f2") && ABS(g.sq[m.from]) === 6, reply: { mv: ["d4", "e3"] }, hint: ["e1", "f2"] },
      { text: "It works 3 times a game. Taken or erased, the pawn comes back if its square is empty." }
    ]),
    L("vampirism", "q", "Vampirism", [
      { text: "Vampirism is always on. When your queen takes a knight or bigger, one used charge comes back. Hypergamy is used up here. Take the knight with your queen.", fen: "4k3/8/8/3n4/8/8/3Q4/4K3 w - - 0 1", load: { q: ["vampirism"], p: ["hypergamy"] }, setup: (g, ps) => { ps.uses[0].hypergamy = 1; ps.cd[0].hypergamy = 0; }, accept: (m, g) => !m.pw && m.to === n("d5") && ABS(g.sq[m.from]) === 5, hint: ["d2", "d5"] },
      { text: "Your queen's own powers come back first, even one-use ones like Hollow Purple. Other powers need 2 or more uses." }
    ]),
    L("guilt", "b", "Guilt", [
      { text: "Guilt is always on. Whatever takes your bishop cannot move for 2 turns. Move your king to f2 and watch the black rook.", fen: "4k3/8/8/8/3r4/8/8/3BK3 w - - 0 1", load: { b: ["guilt"] }, accept: (m, g) => !m.pw && m.to === n("f2") && ABS(g.sq[m.from]) === 6, reply: { mv: ["d4", "d1"] }, hint: ["e1", "f2"] },
      { text: "Kings are not affected. A frozen piece cannot move but can still be taken." }
    ]),
    L("purple", "q", "Hollow Purple", [
      S("purple", { q: ["purple"] }, { text: "Hollow Purple: your queen fires a beam that erases everything in a line to the edge of the board, even your own pieces. " + HOW + " Tap where the line ends, then Confirm.", fen: "3rk3/pppppppp/8/8/3p4/8/PPPP4/R2QK2R w KQ - 0 1", hint: ["d1", "d8"] }),
      { text: "Kings block the beam and are never erased. After it fires, your queen rests for 3 turns. 1 use per game." }
    ]),
    L("timestop", "k", "The World", [
      S("timestop", { k: ["timestop"] }, { text: "The World: the whole world freezes. Every piece, even yours, cannot move. Only your king can. " + HOW, fen: "4k3/8/8/8/3p4/8/8/R2QK2R w KQ - 0 1", reply: { pass: true }, hint: ["e1", "e1"] }),
      { text: "Time is stopped. Black skips its turn. Walk your king one step.", accept: kmove, reply: { pass: true } },
      { text: "Black is frozen again, so you move again. Keep walking!", accept: kmove, reply: { pass: true } },
      { text: "One more king step. You get 5 free king moves in a real game.", accept: kmove },
      { text: "That was 3 of your 5 free moves. Then time starts again. 1 use per game." }
    ]),
    L("thorns", "p", "Thorns", [
      { text: "Thorns is always on. When a pawn or knight takes one of your pawns, that piece dies too. Move your king to f2 and watch the black pawn.", fen: "4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1", load: { p: ["thorns"] }, accept: (m, g) => !m.pw && m.to === n("f2") && ABS(g.sq[m.from]) === 6, reply: { mv: ["d5", "e4"] }, hint: ["e1", "f2"] },
      { text: "Bishops, rooks and bigger pieces are safe to take your pawn. 2 times a game." }
    ]),
    L("tower", "r", "Tower", [
      S("tower", { r: ["tower"] }, { text: "Tower: your rook becomes one corner of a 2x2 tower. " + HOW + " Then tap the opposite corner.", fen: "4k3/8/8/8/8/8/8/R3K3 w - - 0 1", hint: ["a1", "b2"] }),
      { text: "The tower cannot move or be taken, and it blocks lines. The number is how many turns until it goes back to normal. All four squares must be empty. 1 use per game." }
    ]),
    L("confession", "b", "Confession", [
      S("confession", { b: ["confession"] }, { text: "Confession: pick an enemy piece you can capture. For 3 turns you can hover it to see its powers. Tap the black pawn. " + HOW, fen: "4k3/8/8/3p4/4B3/8/8/4K3 w - - 0 1", setup: (g, ps) => { ps.load[1].p = ["hydra", "thorns"]; }, hint: ["e4", "d5"] }),
      { text: "Now hover (or tap) the black pawn to read its powers. You see the powers, never how many uses are left. This does not use your turn. 2 uses per game." }
    ]),
    L("elephant", "n", "Elephant", [
      S("elephant", { n: ["elephant"] }, { text: "Elephant: a 2x2 elephant appears on the closest free spot next to your knight. " + HOW, fen: "4k3/8/8/8/3N4/8/8/4K3 w - - 0 1", reply: { mv: ["e8", "e7"] }, hint: ["d4", "d4"] }),
      { text: "It wanders on its own after every Black move, for 12 moves. It cannot take or be taken, and it blocks lines. 1 use per game." }
    ]),
    L("mahoraga", "q", "Summon Mahoraga", [
      S("mahoraga", { q: ["mahoraga"] }, { text: "Summon Mahoraga: your queen is replaced by Mahoraga. " + HOW, fen: "4k3/8/8/8/8/1p6/8/Q3K3 w - - 0 1", reply: { mv: ["e8", "e7"] }, hint: ["a1", "a1"] }),
      { text: "After every Black move it hunts the weakest piece in sight, then the closest, of either team. It walks around pieces if it can and takes them if it must. It cannot be taken. 1 use per game." }
    ]),
    L("snail", "q", "Immortal Snail", [
      S("snail", { q: ["snail"] }, { text: "Immortal Snail: a snail appears on a free middle square. " + HOW, fen: "4k3/8/3p4/8/8/8/8/Q3K3 w - - 0 1", reply: { mv: ["e8", "e7"] }, hint: ["a1", "d5"] }),
      { text: "It crawls after one random enemy piece (never a queen or king) and dies when it takes it. It cannot be taken. 1 use per game." }
    ]),
    L("bankai", "p", "Bankai", [
      S("bankai", { p: ["bankai"] }, { text: "Bankai: a pawn that has moved at least twice slides like a queen for one move. " + HOW, fen: "4k3/8/8/8/4P3/8/8/4K3 w - - 0 1", setup: (g, ps) => { ps.pw[n("e4")] = { m: 3, f: 4 }; }, hint: ["e4", "e4"] }),
      { text: "It cannot land on its own back rank. Reach the last rank and it promotes. 2 uses per game." }
    ])
  ]);
})(window);
