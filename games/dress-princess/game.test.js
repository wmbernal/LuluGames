import test from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES, ITEMS, SCENARIOS } from "./data.js";

class Element {
  constructor() {
    this.children = [];
    this.dataset = {};
    this.style = {};
    this.listeners = {};
    this.classes = new Set();
    this.classList = {
      add: (name) => this.classes.add(name),
      remove: (name) => this.classes.delete(name),
      toggle: (name, enabled) => enabled ? this.classes.add(name) : this.classes.delete(name),
    };
  }
  set className(value) { this.classes = new Set(value.split(/\s+/)); }
  setAttribute() {}
  addEventListener(name, callback) { this.listeners[name] = callback; }
  dispatch(name, event = {}) { this.listeners[name](event); }
  append(...children) {
    for (const child of children) {
      child.parent = this;
      this.children.push(child);
    }
  }
  replaceChildren(...children) { this.children = []; this.append(...children); }
  remove() { this.parent.children = this.parent.children.filter((child) => child !== this); }
  querySelector(selector) {
    if (!this.layers) this.layers = new Map();
    if (!this.layers.has(selector)) this.layers.set(selector, new Element());
    return this.layers.get(selector);
  }
  querySelectorAll(selector) {
    return this.children.flatMap((child) => [
      ...(selector === ".item-choice" && child.classes.has("item-choice") ? [child] : []),
      ...child.querySelectorAll(selector),
    ]);
  }
}

test("celebrates only at session completion and stops on replay and page exit", async () => {
  const elements = new Map();
  const settings = { soundEnabled: true, soundVolume: 0.1, animationsEnabled: true, roundsPerSession: 3, settingsVersion: 2 };
  const storage = new Map([["lulu-games-settings", JSON.stringify(settings)]]);
  const spoken = [];
  let cancelled = 0;
  const windowListeners = {};
  const previousWindow = globalThis.window;
  const previousDocument = globalThis.document;
  globalThis.document = {
    documentElement: { dataset: {} },
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, new Element());
      return elements.get(selector);
    },
    querySelectorAll() { return []; },
    createElement() { return new Element(); },
    addEventListener() {},
  };
  globalThis.window = {
    location: { href: "https://example.test/games/dress-princess/" },
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
    matchMedia: () => ({ matches: false }),
    addEventListener: (name, callback) => { windowListeners[name] = callback; },
    speechSynthesis: {
      getVoices: () => [{ lang: "pt-BR", name: "Natural" }],
      speak: (utterance) => spoken.push(utterance),
      cancel: () => { cancelled += 1; },
    },
    SpeechSynthesisUtterance: class {
      constructor(text) { this.text = text; }
      addEventListener() {}
    },
    AudioContext: class {
      constructor() { this.state = "running"; this.currentTime = 0; this.destination = {}; }
      createOscillator() {
        return { frequency: { setValueAtTime() {} }, connect() {}, start() {}, stop() {} };
      }
      createGain() {
        return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
      }
    },
  };
  try {
    const form = document.querySelector("#settings-form");
    form.elements = { animationsEnabled: {}, roundsPerSession: {} };
    await import("./game.js");
    const primary = document.querySelector("#primary-action");
    const panel = document.querySelector("#complete-panel");
    const tray = document.querySelector("#item-tray");

    function finishSession() {
      primary.dispatch("click");
      primary.dispatch("click");
      assert.equal(spoken.length, cancelled);
      for (let index = 0; index < 3; index += 1) {
        const scenario = SCENARIOS[index];
        for (const category of CATEGORIES) {
          const item = ITEMS.find((entry) => entry.category === category.id
            && !entry.unlockKey && entry.tags.some((tag) => scenario.requiredTags.includes(tag)));
          tray.querySelectorAll(".item-choice")
            .find((button) => button.dataset.itemId === item.id).dispatch("click");
        }
        primary.dispatch("click");
        assert.equal(spoken.length, cancelled);
        primary.dispatch("click");
      }
    }

    finishSession();
    assert.equal(spoken.length, 1);
    assert.equal(spoken[0].text, "Muito bem!");
    assert.equal(panel.children.length, 1);
    assert.equal(storage.get("dress-princess-flower-crown"), "true");
    finishSession();
    assert.equal(cancelled, 1);
    assert.equal(spoken.length, 2);
    assert.equal(panel.children.length, 1);
    windowListeners.pagehide();
    assert.equal(cancelled, 2);
    assert.equal(panel.children.length, 0);
  } finally {
    globalThis.window = previousWindow;
    globalThis.document = previousDocument;
  }
});
