import { getSettings } from "../../shared/js/settings.js?v=2";
import { playMismatchSound, speakCardName } from "../../shared/js/audio.js?v=10";
import { createCelebration } from "../../shared/js/celebration.js?v=2";
import { THEMES } from "./data.js?v=7";
import { chooseAnswer, createSession, nextRound } from "./game.js?v=4";
import { createGameUI } from "./ui.js?v=8";
import { focusGameOnEntry } from "../../shared/js/initial-focus.js?v=2";
import { setupOrientationSuggestion } from "../../shared/js/orientation.js?v=1";

const requestedTheme = new URLSearchParams(window.location.search).get("theme");
const theme = THEMES.find((item) => item.id === requestedTheme) ?? THEMES[0];
const rounds = theme.scenes.length;
const celebration = createCelebration(document.querySelector("#complete-panel"));

let state = createSession(theme.scenes, rounds);
const ui = createGameUI({
  theme,
  isActive: () => state.phase === "playing" || state.phase === "correct",
  onAnswer(optionId) {
    if (state.phase !== "playing") return;
    state = chooseAnswer(state, optionId);
    ui.render(state);
    if (state.phase === "correct") {
      const answer = state.scenes[state.roundIndex].options.find((option) => option.id === optionId);
      speakCardName(answer.text, getSettings());
      ui.focusNext();
    } else {
      void playMismatchSound(getSettings());
    }
  },
  onNext() {
    const wasComplete = state.phase === "complete";
    state = nextRound(state);
    ui.render(state);
    if (state.phase === "playing") ui.focusFirstAnswer();
    if (state.phase === "complete" && !wasComplete) celebration.play(getSettings());
  },
});

window.addEventListener("pagehide", celebration.stop);
ui.render(state);
focusGameOnEntry(() => ui.focusFirstAnswer());
setupOrientationSuggestion();
