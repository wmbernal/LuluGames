import { getSettings } from "../../shared/js/settings.js?v=2";
import { playMismatchSound, speakCardName } from "../../shared/js/audio.js?v=10";
import { createCelebration } from "../../shared/js/celebration.js?v=2";
import { chooseAnswer, createSession, currentQuestion, nextRound, validateContent } from "./game.js?v=2";
import { createGameUI } from "./ui.js?v=5";
import { focusGameOnEntry } from "../../shared/js/initial-focus.js?v=2";
import { setupOrientationSuggestion } from "../../shared/js/orientation.js?v=1";

const loadError = document.querySelector("#load-error");
let questionSpeechId = 0;
const celebration = createCelebration(document.querySelector("#complete-panel"));
setupOrientationSuggestion();

async function loadContent() {
  const response = await fetch("./content.json", { cache: "no-cache" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function speak(text, onSpeechError) {
  if (!text) return false;
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  return speakCardName(text, getSettings(), undefined, onSpeechError);
}

function stopSpeech() {
  questionSpeechId += 1;
  if (window.speechSynthesis) window.speechSynthesis.cancel();
}

window.addEventListener("pagehide", () => {
  celebration.stop();
  stopSpeech();
});

function start(content) {
  const problems = validateContent(content);
  if (problems.length > 0) {
    console.warn("O conteúdo de O que eu digo? precisa de ajustes:", problems);
  }

  document.title = `${content.title} — Lulu Games`;
  document.querySelector("#game-title").textContent = content.heading ?? content.title;
  document.querySelector("#game-eyebrow").textContent = content.eyebrow ?? content.title;

  let state = createSession(content);
  const ui = createGameUI({
    content,
    rounds: state.rounds,
    isActive: () => state.phase === "playing" || state.phase === "correct",
    onAnswer(optionId) {
      if (state.phase !== "playing") return;
      stopSpeech();
      state = chooseAnswer(state, optionId);
      ui.render(state);
      if (state.phase === "correct") {
        ui.focusAfterAnswer();
      } else {
        void playMismatchSound(getSettings());
      }
    },
    onNext() {
      const wasComplete = state.phase === "complete";
      stopSpeech();
      state = nextRound(state);
      ui.render(state);
      if (state.phase === "playing") ui.focusQuestion();
      if (state.phase === "complete" && !wasComplete) {
        celebration.play(getSettings());
      }
    },
    onListenQuestion() {
      if (state.phase !== "playing") return false;
      const question = currentQuestion(state);
      const speechId = ++questionSpeechId;
      return speak(question.question, () => {
        if (speechId === questionSpeechId
          && state.phase === "playing"
          && currentQuestion(state).id === question.id) {
          ui.showListenUnavailable();
        }
      });
    },
    onLeavePrompt() {
      celebration.stop();
      stopSpeech();
    },
    onPracticePhrase() {
      if (state.phase !== "correct") return;
      speak(currentQuestion(state).practicePhrase);
    },
    onRestart() {
      celebration.stop();
      stopSpeech();
      state = createSession(content);
      ui.resetRenderedQuestion();
      ui.render(state);
      ui.focusQuestion();
    },
  });

  ui.render(state);
  focusGameOnEntry(() => ui.focusQuestion());
}

loadContent()
  .then(start)
  .catch((error) => {
    console.error("Não consegui abrir as perguntas de O que eu digo?.", error);
    loadError.hidden = false;
  });
