import test from "node:test";
import assert from "node:assert/strict";
import { THEMES } from "./data.js";

class Element {
  constructor() {
    this.children = [];
    this.dataset = {};
    this.attributes = {};
    this.listeners = {};
    this.classes = new Set();
    this.classList = {
      add: (name) => this.classes.add(name),
      remove: (name) => this.classes.delete(name),
      contains: (name) => this.classes.has(name),
      toggle: (name, enabled) => enabled ? this.classes.add(name) : this.classes.delete(name),
    };
  }

  set className(value) { this.classes = new Set(value.split(/\s+/)); }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, callback) { this.listeners[name] = callback; }
  append(...children) {
    for (const child of children) child.parent = this;
    this.children.push(...children);
  }
  replaceChildren(...children) { this.children = []; this.append(...children); }
  remove() { this.parent.children = this.parent.children.filter((child) => child !== this); }
  focus() {}
  querySelectorAll(selector) {
    return this.children.flatMap((child) => [
      ...(selector === ".match-card" && child.classes.has("match-card") ? [child] : []),
      ...child.querySelectorAll(selector),
    ]);
  }
  querySelector(selector) {
    if (selector === ".match-card:not(:disabled)") {
      return this.querySelectorAll(".match-card").find((card) => !card.disabled);
    }
    return null;
  }
  click() { this.listeners.click({ preventDefault() {} }); }
}

test("each completed board celebrates once and continuation or leaving stops it", async () => {
  const elements = new Map();
  const spoken = [];
  const windowListeners = {};
  const timers = new Map();
  let nextTimer = 0;
  let cancelled = 0;
  const url = "http://localhost/games/memory-pairs/index.html?theme=princess";
  globalThis.window = {
    location: { href: url, search: new URL(url).search },
    localStorage: { getItem() { return null; }, setItem() {} },
    matchMedia() { return { matches: false, addEventListener() {} }; },
    addEventListener(name, callback) { windowListeners[name] = callback; },
    setTimeout(callback, delay) { timers.set(++nextTimer, { callback, delay }); return nextTimer; },
    clearTimeout(id) { timers.delete(id); },
    speechSynthesis: {
      getVoices() { return []; },
      speak(utterance) { spoken.push(utterance.text); },
      cancel() { cancelled += 1; },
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
  globalThis.document = {
    documentElement: { dataset: {} },
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, new Element());
      return elements.get(selector);
    },
    querySelectorAll() { return []; },
    createElement() { return new Element(); },
  };

  const { updateSettings } = await import("../../shared/js/settings.js?v=2");
  await import("./session.js");
  const board = elements.get("#memory-board");
  const panel = elements.get("#complete-panel");
  const card = (id) => board.querySelectorAll(".match-card").find((item) => item.dataset.cardId === id);
  const celebrationCount = () => spoken.filter((text) => text === "Muito bem!").length;
  const confetti = () => panel.children.filter((child) => child.classList.contains("celebration-confetti"));
  const finishBoard = (round) => {
    for (const pair of THEMES[0].rounds[round]) {
      card(`${pair.pairId}-left`).click();
      card(`${pair.pairId}-right`).click();
    }
    assert.equal(timers.size, 1);
    const [id, { callback, delay }] = timers.entries().next().value;
    assert.ok(delay >= 420, "completion waits for the final match bell to finish");
    timers.delete(id);
    callback();
    callback();
  };

  finishBoard(0);
  assert.equal(celebrationCount(), 1);
  assert.equal(confetti().length, 1);
  assert.equal(confetti()[0].children.length, 12);
  elements.get("#next-button").click();
  assert.equal(confetti().length, 0);
  assert.equal(cancelled, 1);

  finishBoard(1);
  assert.equal(celebrationCount(), 2);
  elements.get("#next-button").click();
  updateSettings({ soundEnabled: false, animationsEnabled: false });
  finishBoard(2);
  assert.equal(celebrationCount(), 2);
  assert.equal(document.documentElement.dataset.animations, "off");
  assert.equal(elements.get("#next-button").textContent, "Jogar de novo");
  elements.get("#next-button").click();
  assert.equal(confetti().length, 0);

  updateSettings({ soundEnabled: true });
  finishBoard(0);
  assert.equal(celebrationCount(), 3);
  windowListeners.pagehide();
  assert.equal(confetti().length, 0);
  assert.equal(cancelled, 3);
});
