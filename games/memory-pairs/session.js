import { getSettings } from "../../shared/js/settings.js?v=2";
import {
  playMatchBellSound,
  playMismatchSound,
  speakCardName,
} from "../../shared/js/audio.js?v=10";
import { createCelebration } from "../../shared/js/celebration.js?v=2";
import { createMatchBoard, isGameFinished, matchCards } from "./game.js?v=5";
import { getTheme } from "./data.js?v=4";
import { createGameUI } from "./ui.js?v=8";
import { alignBoardOnLandscape } from "./landscape.js?v=1";
import { setupOrientationSuggestion } from "../../shared/js/orientation.js?v=1";

const COMPLETION_DELAY_MS = 450;
const selectedTheme = getTheme(new URLSearchParams(window.location.search).get("theme"));
const celebration = createCelebration(document.querySelector("#complete-panel"));

let state = {
  phase: "playing",
  game: null,
  sessionRound: 1,
  sessionRounds: getSettings().roundsPerSession,
  sessionActive: true,
};
let timeoutId = null;

const ui = createGameUI({
  onMatch: handleMatch,
  onCardSelected: (label) => speakCardName(label, getSettings()),
  onNext: advanceSession,
  shouldConfirmLeave: () => state.sessionActive,
  theme: selectedTheme,
});

function render() {
  ui.render(state);
}

function startBoard() {
  celebration.stop();
  if (timeoutId !== null) {
    window.clearTimeout(timeoutId);
    timeoutId = null;
  }
  state.game = createMatchBoard(selectedTheme, state.sessionRound - 1);
  state.phase = "playing";
  render();
  ui.focusFirstCard();
}

function finishRound() {
  if (state.phase !== "playing" || !isGameFinished(state.game)) {
    return;
  }
  state.phase = state.sessionRound === state.sessionRounds ? "sessionComplete" : "roundComplete";
  if (state.phase === "sessionComplete") {
    state.sessionActive = false;
  }
  render();
  celebration.play(getSettings());
}

function handleMatch(firstCardId, secondCardId) {
  if (state.phase !== "playing") {
    return "ignored";
  }
  const previousMatchedPairs = state.game.matchedPairs;
  state.game = matchCards(state.game, firstCardId, secondCardId);
  render();

  if (state.game.matchedPairs > previousMatchedPairs) {
    void playMatchBellSound(getSettings());
    if (isGameFinished(state.game)) {
      timeoutId = window.setTimeout(() => {
        timeoutId = null;
        finishRound();
      }, COMPLETION_DELAY_MS);
    }
    return "matched";
  }
  if (state.game.feedbackType === "incorrect") {
    void playMismatchSound(getSettings());
  }
  return state.game.feedbackType;
}

function advanceSession() {
  if (state.phase === "sessionComplete") {
    state.sessionRound = 1;
    state.sessionRounds = getSettings().roundsPerSession;
    state.sessionActive = true;
  } else if (state.phase === "roundComplete") {
    state.sessionRound += 1;
  } else {
    return;
  }
  startBoard();
}

startBoard();
window.addEventListener("pagehide", celebration.stop);
alignBoardOnLandscape(
  window,
  document.querySelector("#round-count"),
  () => state.phase === "playing",
);
setupOrientationSuggestion();
