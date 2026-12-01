import { shuffleCards } from "../memory-pairs/game.js";

export function createPuzzle(level, random = Math.random) {
  if (!Number.isInteger(level?.columns) || level.columns < 2
    || !Number.isInteger(level.rows) || level.rows < 2) {
    throw new TypeError("A puzzle level with at least two rows and columns is required.");
  }
  const count = level.columns * level.rows;
  return {
    pieces: shuffleCards(Array.from({ length: count }, (_, index) => index), random),
    placed: Array(count).fill(false),
    selected: null,
  };
}

export function selectPiece(state, piece) {
  if (!Number.isInteger(piece) || !state.pieces.includes(piece) || state.placed[piece]) {
    return state;
  }
  return { ...state, selected: state.selected === piece ? null : piece };
}

export function placePiece(state, slot) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= state.placed.length || state.placed[slot]) {
    return { state, outcome: "ignored" };
  }
  if (state.selected === null) return { state, outcome: "select" };
  if (state.selected !== slot) return { state, outcome: "incorrect" };
  const placed = [...state.placed];
  placed[slot] = true;
  return {
    state: { ...state, placed, selected: null },
    outcome: placed.every(Boolean) ? "complete" : "correct",
  };
}
