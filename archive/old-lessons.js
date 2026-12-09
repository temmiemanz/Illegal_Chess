window.ICOldLessons = [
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
