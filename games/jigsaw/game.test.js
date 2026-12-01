import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { LEVELS, THEMES } from "./data.js";
import { createPuzzle, placePiece, selectPiece } from "./game.js";

test("each difficulty creates exactly 4, 6 or 8 distinct shuffled pieces", () => {
  assert.deepEqual(LEVELS.map((level) => level.columns * level.rows), [4, 6, 8]);
  for (const level of LEVELS) {
    const puzzle = createPuzzle(level, () => 0);
    const count = level.columns * level.rows;
    assert.deepEqual([...puzzle.pieces].sort((a, b) => a - b), Array.from({ length: count }, (_, i) => i));
    assert.notDeepEqual(puzzle.pieces, Array.from({ length: count }, (_, i) => i));
    assert.equal(puzzle.placed.every((placed) => !placed), true);
  }
});

test("an incorrect location keeps the selected piece and progress for another try", () => {
  const puzzle = selectPiece(createPuzzle(LEVELS[0]), 0);
  const result = placePiece(puzzle, 1);
  assert.equal(result.outcome, "incorrect");
  assert.equal(result.state.selected, 0);
  assert.equal(result.state.placed.every((placed) => !placed), true);
  assert.equal(placePiece(createPuzzle(LEVELS[0]), 0).outcome, "select");
});

test("correct placement locks the piece, and only the last placement completes the board", () => {
  for (const level of LEVELS) {
    let puzzle = createPuzzle(level);
    const count = level.columns * level.rows;
    for (let piece = 0; piece < count; piece += 1) {
      puzzle = selectPiece(puzzle, piece);
      const result = placePiece(puzzle, piece);
      assert.equal(result.outcome, piece === count - 1 ? "complete" : "correct");
      puzzle = result.state;
      assert.equal(puzzle.selected, null);
      assert.equal(selectPiece(puzzle, piece), puzzle);
      assert.equal(placePiece(puzzle, piece).outcome, "ignored");
    }
    assert.equal(puzzle.placed.every(Boolean), true);
  }
});

test("a selected piece can be deselected and invalid positions cannot change progress", () => {
  let puzzle = createPuzzle(LEVELS[0]);
  puzzle = selectPiece(puzzle, 0);
  assert.equal(selectPiece(puzzle, 0).selected, null);
  assert.equal(selectPiece(puzzle, 99), puzzle);
  for (const slot of [-1, 4, 1.5]) {
    assert.equal(placePiece(puzzle, slot).outcome, "ignored");
    assert.equal(placePiece(puzzle, slot).state, puzzle);
  }
});

test("each requested theme has five distinct, available local scenes", async () => {
  assert.deepEqual(THEMES.map((theme) => theme.label), ["Animais", "Frutas", "Pessoas"]);
  for (const theme of THEMES) {
    assert.equal(theme.scenes.length, 5);
    assert.equal(new Set(theme.scenes.map((scene) => scene.image)).size, 5);
    assert.equal(theme.scenes.every((scene) => scene.image.startsWith("../../assets/images/jigsaw/") && scene.alt), true);
    for (const scene of theme.scenes) {
      const path = new URL(scene.image, import.meta.url);
      assert.match(path.pathname, /\.svg$/);
      const svg = await readFile(path, "utf8");
      assert.match(svg, /viewBox=["']0 0 480 360["']/);
    }
  }
});

test("theme and difficulty choices use locally available illustrations", async () => {
  for (const choice of [...THEMES, ...LEVELS]) {
    assert.match(choice.iconImage, /^(\.\.\/){2}assets\/images\/jigsaw\/.+\.svg$/);
    await access(new URL(choice.iconImage, import.meta.url));
  }
});
