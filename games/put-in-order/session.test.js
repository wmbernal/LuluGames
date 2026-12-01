import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("completion cancels the sentence and celebrates once; restart and exit stop it", async () => {
  const content = JSON.parse(await readFile(new URL("./content.json", import.meta.url), "utf8"));
  const calls = [];
  const settings = { soundEnabled: true, soundVolume: 0.1 };
  const listeners = {};
  const elements = new Map();
  globalThis.__orderTest = { calls, settings, content };
  globalThis.document = {
    title: "",
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, { textContent: "", hidden: true });
      return elements.get(selector);
    },
  };
  globalThis.window = {
    location: { search: "" },
    speechSynthesis: { cancel: () => calls.push("cancel") },
    addEventListener: (name, callback) => { listeners[name] = callback; },
  };
  globalThis.fetch = async () => ({ ok: true, json: async () => content });

  const stub = (source) => `data:text/javascript,${encodeURIComponent(source)}`;
  let source = await readFile(new URL("./session.js", import.meta.url), "utf8");
  const replacements = {
    "../../shared/js/settings.js?v=2": stub("export const getSettings = () => globalThis.__orderTest.settings;"),
    "../../shared/js/audio.js?v=7": stub(`
      export const playMismatchSound = () => {};
      export const speakCardName = (text) => { globalThis.__orderTest.calls.push("speak:" + text); return true; };
    `),
    "../../shared/js/celebration.js?v=2": stub(`
      export const createCelebration = () => ({
        play: (settings) => globalThis.__orderTest.calls.push(["play", { ...settings }]),
        stop: () => globalThis.__orderTest.calls.push("stop"),
      });
    `),
    "./game.js?v=2": new URL("./game.js?v=2", import.meta.url).href,
    "./ui.js?v=4": stub(`
      export const createGameUI = (callbacks) => {
        globalThis.__orderTest.callbacks = callbacks;
        return {
          render: (state) => { globalThis.__orderTest.state = state; },
          focusNext() {}, focusFirstWord() {},
        };
      };
    `),
    "../../shared/js/initial-focus.js?v=2": stub("export const focusGameOnEntry = () => {};"),
    "../../shared/js/orientation.js?v=1": stub("export const setupOrientationSuggestion = () => {};"),
  };

  try {
    for (const [original, replacement] of Object.entries(replacements)) {
      source = source.replace(`"${original}"`, `"${replacement}"`);
    }
    await import(stub(source));
    await new Promise((resolve) => setImmediate(resolve));
    const { callbacks } = globalThis.__orderTest;
    for (let round = 0; round < globalThis.__orderTest.state.rounds; round += 1) {
      const { state } = globalThis.__orderTest;
      const question = state.questions[state.roundIndex];
      question.words.forEach((_, index) => callbacks.onPlace(index, index));
      if (round === state.rounds - 1) settings.soundEnabled = false;
      callbacks.onNext();
    }
    assert.deepEqual(calls.slice(-3), [
      `speak:${globalThis.__orderTest.state.questions.at(-1).sentence}`,
      "cancel",
      ["play", { soundEnabled: false, soundVolume: 0.1 }],
    ]);
    callbacks.onNext();
    assert.equal(calls.filter((call) => Array.isArray(call) && call[0] === "play").length, 1);
    callbacks.onRestart();
    assert.equal(calls.at(-1), "stop");
    listeners.pagehide();
    assert.deepEqual(calls.slice(-2), ["stop", "stop"]);
  } finally {
    delete globalThis.__orderTest;
    delete globalThis.document;
    delete globalThis.window;
    delete globalThis.fetch;
  }
});
