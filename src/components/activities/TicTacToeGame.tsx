import { useState } from 'react';
import { RotateCcw } from 'lucide-react';

type Cell = 'X' | 'O' | null;

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function checkWinner(board: Cell[]): Cell | 'draw' {
  for (const [a, b, c] of LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a];
    }
  }
  return board.every(Boolean) ? 'draw' : null;
}

export function TicTacToeGame({
  onFinish,
}: {
  onFinish?: (summary: string) => void;
}) {
  const [board, setBoard] = useState<Cell[]>(Array(9).fill(null));
  const [winner, setWinner] = useState<Cell | 'draw'>(null);

  const handleMove = (index: number) => {
    if (board[index] || winner) return;
    const next = [...board];
    next[index] = 'X';

    const afterPlayer = checkWinner(next);
    if (afterPlayer) {
      setBoard(next);
      setWinner(afterPlayer);
      onFinish?.(
        afterPlayer === 'X' ? 'You won Tic-Tac-Toe!' : 'Tic-Tac-Toe ended in a draw.'
      );
      return;
    }

    // Simple friendly Seorina move (O)
    const empty = next
      .map((val, idx) => (val === null ? idx : -1))
      .filter((idx) => idx !== -1);
    if (empty.length > 0) {
      const pick = empty.includes(4)
        ? 4
        : empty[Math.floor(Math.random() * empty.length)];
      next[pick] = 'O';
    }

    const afterAisha = checkWinner(next);
    setBoard(next);
    setWinner(afterAisha);
    if (afterAisha) {
      onFinish?.(
        afterAisha === 'O'
          ? 'Seorina won Tic-Tac-Toe!'
          : 'Tic-Tac-Toe ended in a draw.'
      );
    }
  };

  const reset = () => {
    setBoard(Array(9).fill(null));
    setWinner(null);
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <p className="text-xs text-[#E9D5FF]">
        {winner === 'X'
          ? 'You won! 🎉'
          : winner === 'O'
            ? 'Seorina wins this round! 💜'
            : winner === 'draw'
              ? 'It’s a sweet draw! 🤝'
              : 'You are X · Seorina is O'}
      </p>

      <div className="grid grid-cols-3 gap-2.5">
        {board.map((cell, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleMove(idx)}
            className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.05] text-2xl font-bold transition-all hover:border-[#C084FC]/50 hover:bg-white/[0.1] sm:h-18 sm:w-18"
          >
            <span
              className={
                cell === 'X' ? 'text-[#F472B6]' : 'text-[#C084FC]'
              }
            >
              {cell}
            </span>
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={reset}
        className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-4 py-1.5 text-xs font-medium text-[#E9D5FF] hover:bg-white/[0.1]"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Restart Board
      </button>
    </div>
  );
}
