import { playMatchCompletionBellSound, speakCheerful } from "./audio.js?v=10";

export function createCelebration(panel) {
  let confetti;
  let speechActive = false;
  let celebrationId = 0;
  window.speechSynthesis?.getVoices?.();
  panel.classList.add("celebration-target");

  function stop() {
    celebrationId += 1;
    if (speechActive) window.speechSynthesis.cancel();
    speechActive = false;
    if (confetti) confetti.remove();
    confetti = null;
  }

  function play(settings) {
    stop();
    if (window.speechSynthesis?.speaking || window.speechSynthesis?.pending) {
      window.speechSynthesis.cancel();
    }
    confetti = document.createElement("div");
    confetti.className = "celebration-confetti";
    confetti.setAttribute("aria-hidden", "true");
    for (let index = 0; index < 12; index += 1) {
      confetti.append(document.createElement("span"));
    }
    panel.append(confetti);

    const id = celebrationId;
    speechActive = true;
    const started = speakCheerful("Muito bem!", settings, () => {
      if (id === celebrationId) speechActive = false;
    }, () => {
      if (id === celebrationId) {
        console.warn("Optional celebration speech could not be played.");
        void playMatchCompletionBellSound(settings);
      }
    });
    if (!started) {
      speechActive = false;
      void playMatchCompletionBellSound(settings);
    }
  }

  return { play, stop };
}
