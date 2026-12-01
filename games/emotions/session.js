import { getSettings } from "../../shared/js/settings.js?v=2";
import { playMismatchSound, speakCardName } from "../../shared/js/audio.js?v=10";
import { createCelebration } from "../../shared/js/celebration.js?v=2";
import { chooseAnswer, createSession, nextRound, validateContent } from "./game.js?v=4";
import { createGameUI } from "./ui.js?v=4";
import { focusGameOnEntry } from "../../shared/js/initial-focus.js?v=2";
import { setupOrientationSuggestion } from "../../shared/js/orientation.js?v=1";

const requestedLevel = new URLSearchParams(window.location.search).get("level");
const loadError = document.querySelector("#load-error");
const celebration = createCelebration(document.querySelector("#complete-panel"));
window.addEventListener("pagehide", celebration.stop);
setupOrientationSuggestion();

async function loadContent() {
  const response = await fetch("./content.json", { cache: "no-cache" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function start(content) {
  const problems = validateContent(content);
  if (problems.length > 0) {
    console.warn("O conteúdo do Jogo das Emoções precisa de ajustes:", problems);
  }

  const level = content.levels.find((item) => item.id === requestedLevel) ?? content.levels[0];
  document.title = `${content.title} — ${level.label}`;
  document.querySelector("#game-title").textContent = level.heading ?? content.title;
  document.querySelector("#game-eyebrow").textContent = content.title;

  let state = createSession(level);
  const ui = createGameUI({
    level,
    rounds: state.rounds,
    isActive: () => state.phase === "playing" || state.phase === "correct",
    onAnswer(optionId) {
      if (state.phase !== "playing") return;
      state = chooseAnswer(state, optionId);
      ui.render(state);
      if (state.phase === "correct") {
        if (level.speakExplanation !== false) {
          speakCardName(state.questions[state.roundIndex].explanation, getSettings());
        }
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
    onReplayExplanation() {
      if (state.phase !== "correct") return;
      speakCardName(state.questions[state.roundIndex].explanation, getSettings());
    },
    onRestart() {
      celebration.stop();
      state = createSession(level);
      ui.resetRenderedQuestion();
      ui.render(state);
      ui.focusFirstAnswer();
    },
  });

  ui.render(state);
  focusGameOnEntry(() => ui.focusFirstAnswer());
}

loadContent()
  .then(start)
  .catch((error) => {
    console.error("Não consegui abrir as perguntas do Jogo das Emoções.", error);
    loadError.hidden = false;
  });
