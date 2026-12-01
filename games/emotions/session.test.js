import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

class Element {
  constructor() {
    this.children = [];
    this.dataset = {};
    this.listeners = {};
    this.classes = new Set();
    this.classList = {
      add: (name) => this.classes.add(name),
      toggle: (name, enabled) => enabled ? this.classes.add(name) : this.classes.delete(name),
    };
  }

  setAttribute() {}
  addEventListener(name, callback) { this.listeners[name] = callback; }
  append(...children) {
    for (const child of children) child.parent = this;
    this.children.push(...children);
  }
  replaceChildren(...children) { this.children = []; this.append(...children); }
  remove() { this.parent.children = this.parent.children.filter((child) => child !== this); }
  querySelector(selector) {
    if (selector === "button") return this.children[0];
    if (selector === ".answer__mark") return this.children.find((child) => child.className === "answer__mark");
    return null;
  }
  focus() {}
  click() { this.listeners.click?.({ preventDefault() {} }); }
}

test("celebration starts only on completion and stops on restart or leaving", async () => {
  const content = JSON.parse(await readFile(new URL("./content.json", import.meta.url), "utf8"));
  const level = content.levels.find((item) => item.id === "gesture");
  const elements = new Map();
  const events = {};
  const spoken = [];
  let cancelled = 0;
  globalThis.window = {
    location: { href: "http://localhost/games/emotions/index.html?level=gesture", search: "?level=gesture" },
    localStorage: { getItem() { return null; }, setItem() {} },
    matchMedia() { return { matches: false }; },
    addEventListener(name, callback) { events[name] = callback; },
    SpeechSynthesisUtterance: class {
      constructor(text) { this.text = text; }
      addEventListener() {}
    },
    speechSynthesis: {
      getVoices() { return []; },
      speak(utterance) { spoken.push(utterance.text); },
      cancel() { cancelled += 1; },
    },
  };
  globalThis.document = {
    documentElement: { dataset: {} },
    querySelector(selector) {
      if (selector === ".orientation-dialog[open]") return null;
      if (!elements.has(selector)) elements.set(selector, new Element());
      return elements.get(selector);
    },
    querySelectorAll() { return []; },
    createElement() { return new Element(); },
  };
  globalThis.fetch = async () => ({ ok: true, json: async () => content });
  await import("./session.js?celebration-test");
  await new Promise((resolve) => setImmediate(resolve));

  const panel = elements.get("#complete-panel");
  const answers = elements.get("#answer-list");
  const next = elements.get("#next-button");
  const playRound = () => {
    for (let index = 0; index < level.questionsPerRound; index += 1) {
      const question = level.questions.find((item) => item.image === elements.get("#scene-image").src);
      answers.children.find((button) => button.dataset.optionId === question.answer).click();
      assert.equal(panel.children.length, 0);
      next.click();
    }
  };

  playRound();
  assert.equal(panel.hidden, false);
  assert.deepEqual(spoken, ["Muito bem!"]);
  assert.equal(panel.children.length, 1);
  next.click();
  assert.deepEqual(spoken, ["Muito bem!"]);
  assert.equal(panel.children.length, 1);

  elements.get("#again-button").click();
  assert.equal(cancelled, 1);
  assert.equal(panel.children.length, 0);
  playRound();
  assert.deepEqual(spoken, ["Muito bem!", "Muito bem!"]);
  events.pagehide();
  assert.equal(cancelled, 2);
  assert.equal(panel.children.length, 0);

  const { updateSettings } = await import("../../shared/js/settings.js?v=2");
  updateSettings({ soundEnabled: false, animationsEnabled: false });
  elements.get("#again-button").click();
  playRound();
  assert.deepEqual(spoken, ["Muito bem!", "Muito bem!"]);
  assert.equal(document.documentElement.dataset.animations, "off");
  events.pagehide();
});
