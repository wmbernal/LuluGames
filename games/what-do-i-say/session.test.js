import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("completion cancels earlier speech, celebrates once, and stops on restart or leaving", async () => {
  const content = JSON.parse(await readFile(new URL("./content.json", import.meta.url), "utf8"));
  const calls = [];
  const settings = { soundEnabled: true, soundVolume: 0.5 };
  const listeners = {};
  const elements = new Map();
  globalThis.__sayTest = { calls, settings, content };
  globalThis.document = {
    title: "",
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, { textContent: "", hidden: true });
      return elements.get(selector);
    },
  };
  globalThis.window = {
    speechSynthesis: { cancel: () => calls.push("cancel") },
    addEventListener: (name, callback) => { listeners[name] = callback; },
  };
  globalThis.fetch = async () => ({ ok: true, json: async () => content });

  const stub = (source) => `data:text/javascript,${encodeURIComponent(source)}`;
  let source = await readFile(new URL("./session.js", import.meta.url), "utf8");
  const replacements = {
    "../../shared/js/settings.js?v=2": stub("export const getSettings = () => globalThis.__sayTest.settings;"),
    "../../shared/js/audio.js?v=10": stub(`
      export const playMismatchSound = () => {};
      export const speakCardName = (text) => { globalThis.__sayTest.calls.push("speak:" + text); return true; };
    `),
    "../../shared/js/celebration.js?v=2": stub(`
      export const createCelebration = () => ({
        play: (settings) => globalThis.__sayTest.calls.push(["play", settings]),
        stop: () => globalThis.__sayTest.calls.push("stop"),
      });
    `),
    "./game.js?v=2": new URL("./game.js?v=2", import.meta.url).href,
    "./ui.js?v=5": stub(`
      export const createGameUI = (callbacks) => {
        globalThis.__sayTest.callbacks = callbacks;
        return {
          render: (state) => { globalThis.__sayTest.state = state; },
          focusAfterAnswer() {}, focusQuestion() {}, showListenUnavailable() {}, resetRenderedQuestion() {},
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
    const { callbacks } = globalThis.__sayTest;
    callbacks.onListenQuestion();
    for (let index = 0; index < content.questionsPerRound; index += 1) {
      const { state } = globalThis.__sayTest;
      callbacks.onAnswer(state.questions[state.roundIndex].answer);
      callbacks.onPracticePhrase();
      callbacks.onNext();
    }
    assert.deepEqual(calls.slice(-3), [
      `speak:${globalThis.__sayTest.state.questions.at(-1).practicePhrase}`,
      "cancel",
      ["play", settings],
    ]);
    callbacks.onNext();
    assert.equal(calls.filter((call) => Array.isArray(call) && call[0] === "play").length, 1);
    callbacks.onRestart();
    assert.deepEqual(calls.slice(-2), ["stop", "cancel"]);
    callbacks.onLeavePrompt();
    assert.deepEqual(calls.slice(-2), ["stop", "cancel"]);
    listeners.pagehide();
    assert.deepEqual(calls.slice(-2), ["stop", "cancel"]);
  } finally {
    delete globalThis.__sayTest;
    delete globalThis.document;
    delete globalThis.window;
    delete globalThis.fetch;
  }
});
