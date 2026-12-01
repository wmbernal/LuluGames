import test from "node:test";
import assert from "node:assert/strict";
import { THEMES } from "./data.js";

class Element {
  constructor() {
    this.children = [];
    this.dataset = {};
    this.listeners = {};
    this.classList = { add() {}, toggle() {} };
  }
  addEventListener(name, callback) { this.listeners[name] = callback; }
  setAttribute() {}
  append(...children) {
    for (const child of children) child.parent = this;
    this.children.push(...children);
  }
  replaceChildren(...children) { this.children = children; }
  querySelector(selector) {
    if (selector === "button") return this.children[0];
    if (selector === ".answer__mark") return this.children[0];
    return null;
  }
  remove() { this.parent.children = this.parent.children.filter((child) => child !== this); }
  focus() {}
  click() { this.listeners.click?.(); }
}

test("completion celebrates once with current settings and stops when leaving", async () => {
  const elements = new Map();
  const windowListeners = {};
  const spoken = [];
  let cancelled = 0;
  const url = "http://localhost/games/image-interpretation/index.html?theme=animals";
  globalThis.window = {
    location: { href: url, search: new URL(url).search },
    localStorage: { getItem() { return null; }, setItem() {} },
    matchMedia() { return { matches: false }; },
    addEventListener(name, callback) { windowListeners[name] = callback; },
    SpeechSynthesisUtterance: class {
      constructor(text) { this.text = text; this.listeners = {}; }
      addEventListener(name, callback) { this.listeners[name] = callback; }
    },
    speechSynthesis: {
      getVoices() { return []; },
      speak(utterance) { spoken.push(utterance); },
      cancel() { cancelled += 1; spoken.at(-1).listeners.error?.(); },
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

  const { updateSettings } = await import("../../shared/js/settings.js?v=2");
  updateSettings({ soundEnabled: false });
  await import("./session.js");
  const panel = elements.get("#complete-panel");
  const next = elements.get("#next-button");
  assert.equal(panel.hidden, true);

  for (const scene of THEMES[0].scenes) {
    next.click();
    assert.equal(panel.hidden, true);
    const answer = elements.get("#answer-list").children.find((button) => button.dataset.optionId === scene.answer);
    answer.click();
    if (scene === THEMES[0].scenes.at(-1)) updateSettings({ soundEnabled: true });
    next.click();
  }
  assert.equal(panel.hidden, false);
  assert.equal(spoken.length, 1);
  assert.equal(spoken[0].text, "Muito bem!");
  assert.equal(panel.children.length, 1);
  next.click();
  assert.equal(spoken.length, 1);
  assert.equal(panel.children.length, 1);

  windowListeners.pagehide();
  assert.equal(cancelled, 1);
  assert.equal(panel.children.length, 0);
});
