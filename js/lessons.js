(function (root) {
  "use strict";
  const E = root.ICEngine;
  const OF = E.OF, ABS = E.ABS, FLAG = E.FLAG;
  const piece = t => (m, g) => ABS(g.sq[m.from]) === t;
  const to = (f, r) => m => m.to === OF(f, r);
  const VR = root.ICVariants;
  const vp = k => (m, g) => ABS(g.sq[m.from]) === VR.byKey[k].id;
  const vm = (k, f) => (m, g) => vp(k)(m, g) && f(m);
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
    },
    {
      name: "Slant", piece: "slant", art: "ws", steps: [
        { text: "The Slant sidesteps. It moves one square diagonally forward, left or right. Move it.", fen: "7k/8/8/8/8/8/4S3/K7 w - - 0 1", accept: vp("slant") },
        { text: "It captures the piece straight in front of it, not diagonally. Take the black pawn.", fen: "7k/8/8/4p3/4S3/8/8/K7 w - - 0 1", accept: to(4, 4) },
        { text: "Reach the last rank and a Slant promotes, just like a pawn. Step it up!", fen: "7k/4S3/8/8/8/8/8/K7 w - - 0 1", accept: m => m.flag === FLAG.Promotion }
      ]
    },
    {
      name: "Camel", piece: "camel", art: "wc", steps: [
        { text: "The Camel jumps in a longer L: three squares one way and one the other. Move it.", fen: "7k/8/8/8/3L4/8/8/K7 w - - 0 1", accept: vp("camel") },
        { text: "Like a knight, it leaps over anything in the way. Jump out of the pawns.", fen: "7k/8/8/3ppp2/3pLp2/3ppp2/8/K7 w - - 0 1", accept: vp("camel") },
        { text: "It captures where it lands. Take the black pawn with the long jump.", fen: "7k/8/8/8/4p3/8/8/K2L4 w - - 0 1", accept: to(4, 3) }
      ]
    },
    {
      name: "Elephant", piece: "elephant", art: "we", steps: [
        { text: "The Elephant jumps exactly two squares diagonally. Move it.", fen: "7k/8/8/8/3E4/8/8/K7 w - - 0 1", accept: vp("elephant") },
        { text: "Nothing can block it. Hop over the pawns around it.", fen: "7k/8/8/3ppp2/3pEp2/3ppp2/8/K7 w - - 0 1", accept: vp("elephant") },
        { text: "It captures where it lands. Take the black pawn two squares away.", fen: "7k/8/8/5p2/8/3E4/8/K7 w - - 0 1", accept: to(5, 4) }
      ]
    },
    {
      name: "Dabbaba", piece: "dabbaba", art: "wd", steps: [
        { text: "The Dabbaba jumps exactly two squares up, down, left or right. Move it.", fen: "7k/8/8/8/3A4/8/8/K7 w - - 0 1", accept: vp("dabbaba") },
        { text: "It hops over anything in between. Jump over the pawn in front of it.", fen: "7k/8/8/8/8/3p4/3A4/K7 w - - 0 1", accept: to(3, 3) },
        { text: "It captures where it lands. Take the black pawn two squares away.", fen: "7k/8/8/3p4/8/3A4/8/K7 w - - 0 1", accept: to(3, 4) }
      ]
    }
  ];
})(window);
