import { THEMES, LEVELS } from "./data.js?v=2";
import { createPuzzle, placePiece, selectPiece } from "./game.js";
import { shuffleCards } from "../memory-pairs/game.js";
import { getSettings } from "../../shared/js/settings.js?v=2";
import { playMatchBellSound, playMatchCompletionBellSound, playMismatchSound, speakCheerful } from "../../shared/js/audio.js?v=10";
import { setupOrientationSuggestion } from "../../shared/js/orientation.js?v=1";
import { focusGameOnEntry } from "../../shared/js/initial-focus.js";

const params = new URLSearchParams(window.location.search);
const theme = THEMES.find((entry) => entry.id === params.get("theme"));
const level = LEVELS.find((entry) => entry.id === params.get("level"));
const playingPanel = document.querySelector("#playing-panel");
const completePanel = document.querySelector("#complete-panel");
const board = document.querySelector("#board");
const tray = document.querySelector("#pieces");
const feedback = document.querySelector("#feedback");
const count = document.querySelector("#round-count");
const preview = document.querySelector("#preview");
const previewButton = document.querySelector("#preview-button");
const referenceDialog = document.querySelector("#reference-dialog");
const referenceImage = document.querySelector("#reference-image");
const completedImage = document.querySelector("#completed-image");
const completionTitle = document.querySelector("#completion-title");
const completionMessage = document.querySelector("#completion-message");
const nextButton = document.querySelector("#next-button");
const leaveDialog = document.querySelector("#leave-dialog");

let puzzle;
let scenes = [];
let round = 0;
let rounds = 0;
let phase = "error";
let destination = "";
let allowNavigation = false;
let feedbackSpeechId = 0;
let feedbackSpeechActive = false;

// Request the voice list early; some browsers populate it asynchronously.
window.speechSynthesis?.getVoices?.();

function stopFeedbackSpeech() {
  feedbackSpeechId += 1;
  if (feedbackSpeechActive) window.speechSynthesis.cancel();
  feedbackSpeechActive = false;
}

function speakFeedback(text, fallback, toneAfterSpeech = false) {
  const speechId = feedbackSpeechId;
  const settings = getSettings();
  let speechFailed = false;
  feedbackSpeechActive = true;
  const started = speakCheerful(text, settings, () => {
    if (speechId === feedbackSpeechId) {
      feedbackSpeechActive = false;
      if (toneAfterSpeech && !speechFailed) void fallback(getSettings());
    }
  }, () => {
    speechFailed = true;
    if (speechId === feedbackSpeechId) {
      console.warn("Optional puzzle feedback speech could not be played.");
      void fallback(getSettings());
    }
  });
  if (!started) {
    feedbackSpeechActive = false;
    void fallback(settings);
  }
}

preview.addEventListener("error", () => {
  feedback.textContent = "Não consegui abrir esta imagem. Tente recarregar a página.";
});

function locationName(index) {
  return `linha ${Math.floor(index / level.columns) + 1}, coluna ${index % level.columns + 1}`;
}

function setPicture(button, piece, scene) {
  button.style.backgroundImage = `url("${scene.image}")`;
  button.style.backgroundSize = `${level.columns * 100}% ${level.rows * 100}%`;
  button.style.backgroundPosition = `${(piece % level.columns) * 100 / (level.columns - 1)}% ${Math.floor(piece / level.columns) * 100 / (level.rows - 1)}%`;
}

function updateControls() {
  for (const button of tray.children) {
    const piece = Number(button.dataset.piece);
    const placed = puzzle.placed[piece];
    button.classList.toggle("piece--selected", puzzle.selected === piece);
    button.classList.toggle("piece--placed", placed);
    button.setAttribute("aria-pressed", String(puzzle.selected === piece));
    button.setAttribute("aria-disabled", String(placed));
    button.setAttribute("aria-label", `Fragmento da imagem. Dica: ${locationName(piece)}${placed ? ", já colocado" : ""}`);
    button.draggable = !placed;
  }
  for (const button of board.children) {
    const slot = Number(button.dataset.slot);
    const placed = puzzle.placed[slot];
    button.classList.toggle("slot--filled", placed);
    button.setAttribute("aria-disabled", String(placed));
    button.setAttribute("aria-label", `${locationName(slot)}, ${placed ? "peça colocada" : "lugar vazio"}`);
    if (placed) {
      button.textContent = "";
      setPicture(button, slot, scenes[round]);
    }
  }
}

function choosePiece(piece) {
  if (phase !== "playing" || puzzle.placed[piece]) return;
  stopFeedbackSpeech();
  puzzle = selectPiece(puzzle, piece);
  feedback.classList.remove("puzzle-feedback--error");
  feedback.textContent = puzzle.selected === null
    ? "Peça desmarcada."
    : "Peça escolhida. Agora escolha um lugar.";
  updateControls();
}

function chooseSlot(slot) {
  if (phase !== "playing") return;
  const result = placePiece(puzzle, slot);
  puzzle = result.state;
  if (result.outcome === "ignored") return;
  stopFeedbackSpeech();
  feedback.classList.toggle("puzzle-feedback--error", result.outcome === "incorrect");
  if (result.outcome === "select") {
    feedback.textContent = "Primeiro, escolha uma peça.";
  } else if (result.outcome === "incorrect") {
    feedback.textContent = "Ow, ow! Tente novamente.";
    speakFeedback("Ow, ow! Tente novamente.", playMismatchSound, true);
  } else {
    feedback.textContent = "Peça no lugar!";
    updateControls();
    if (result.outcome === "complete") {
      finishRound();
    } else {
      void playMatchBellSound(getSettings());
    }
  }
}

function startRound() {
  stopFeedbackSpeech();
  phase = "playing";
  puzzle = createPuzzle(level);
  const scene = scenes[round];
  playingPanel.hidden = false;
  completePanel.hidden = true;
  count.textContent = `Quebra-cabeça · ${theme.label} · ${level.label} · Imagem ${round + 1} de ${rounds}`;
  preview.src = scene.image;
  preview.alt = scene.alt;
  previewButton.setAttribute("aria-label", `Ampliar imagem completa: ${scene.alt}`);
  feedback.textContent = "";
  feedback.classList.remove("puzzle-feedback--error");
  board.style.setProperty("--columns", level.columns);
  tray.style.setProperty("--columns", level.columns);
  board.replaceChildren(...puzzle.placed.map((_, slot) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "puzzle-slot";
    button.dataset.slot = slot;
    button.setAttribute("aria-describedby", "instructions");
    button.textContent = slot + 1;
    button.addEventListener("click", (event) => {
      const wasPlaced = puzzle.placed[slot];
      chooseSlot(slot);
      if (event.detail === 0 && !wasPlaced && puzzle.placed[slot] && phase === "playing") {
        tray.querySelector('[aria-disabled="false"]').focus();
      }
    });
    button.addEventListener("dragover", (event) => {
      if (!puzzle.placed[slot]) event.preventDefault();
    });
    button.addEventListener("drop", (event) => {
      event.preventDefault();
      const draggedPiece = event.dataTransfer.getData("application/x-lulu-jigsaw");
      if (draggedPiece === "") return;
      const piece = Number(draggedPiece);
      if (!Number.isInteger(piece) || !puzzle.pieces.includes(piece) || puzzle.placed[piece]) return;
      if (puzzle.selected !== piece) choosePiece(piece);
      chooseSlot(slot);
    });
    return button;
  }));
  tray.replaceChildren(...puzzle.pieces.map((piece) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "puzzle-piece";
    button.dataset.piece = piece;
    button.setAttribute("aria-describedby", "instructions");
    setPicture(button, piece, scene);
    button.addEventListener("click", (event) => {
      choosePiece(piece);
      if (event.detail === 0 && puzzle.selected === piece) {
        board.querySelector('[aria-disabled="false"]').focus();
      }
    });
    button.addEventListener("dragstart", (event) => {
      if (puzzle.placed[piece]) {
        event.preventDefault();
        return;
      }
      event.dataTransfer.setData("application/x-lulu-jigsaw", String(piece));
      if (puzzle.selected !== piece) choosePiece(piece);
    });
    return button;
  }));
  updateControls();
}

function finishRound() {
  phase = round + 1 === rounds ? "sessionComplete" : "roundComplete";
  completedImage.src = scenes[round].image;
  completedImage.alt = scenes[round].alt;
  completionMessage.textContent = phase === "sessionComplete"
    ? "Terminamos por hoje!"
    : `Imagem ${round + 1} de ${rounds} concluída.`;
  nextButton.textContent = phase === "sessionComplete" ? "Jogar de novo" : "Próxima imagem";
  playingPanel.hidden = true;
  completePanel.hidden = false;
  completionTitle.focus();
  speakFeedback("Muito bem!", playMatchCompletionBellSound);
}

function startSession() {
  rounds = Math.min(getSettings().roundsPerSession, theme.scenes.length);
  scenes = shuffleCards(theme.scenes).slice(0, rounds);
  round = 0;
  startRound();
}

nextButton.addEventListener("click", () => {
  if (phase === "sessionComplete") {
    startSession();
  } else if (phase === "roundComplete") {
    round += 1;
    startRound();
  }
  tray.querySelector("button").focus();
});

previewButton.addEventListener("click", () => {
  stopFeedbackSpeech();
  referenceImage.src = preview.src;
  referenceImage.alt = preview.alt;
  referenceDialog.showModal();
});

for (const button of document.querySelectorAll("[data-leave]")) {
  button.addEventListener("click", () => {
    stopFeedbackSpeech();
    destination = button.dataset.leave === "themes" ? "./themes.html" : "../../index.html";
    if (phase === "playing" || phase === "roundComplete") {
      leaveDialog.showModal();
    } else {
      allowNavigation = true;
      window.location.href = destination;
    }
  });
}
leaveDialog.addEventListener("close", () => {
  if (leaveDialog.returnValue === "leave") {
    allowNavigation = true;
    window.location.href = destination;
  }
});

window.addEventListener("beforeunload", (event) => {
  if (!allowNavigation && (phase === "playing" || phase === "roundComplete")) {
    event.preventDefault();
    event.returnValue = "";
  }
});

window.addEventListener("pagehide", stopFeedbackSpeech);

if (theme && level) {
  startSession();
  setupOrientationSuggestion();
  focusGameOnEntry(() => tray.querySelector("button").focus());
} else {
  playingPanel.hidden = true;
  document.querySelector("#error-panel").hidden = false;
}
