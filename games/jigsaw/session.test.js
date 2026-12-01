import test from "node:test";
import assert from "node:assert/strict";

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
    this.style = { setProperty() {} };
  }

  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, callback) { this.listeners[name] = callback; }
  replaceChildren(...children) { this.children = children; }
  querySelector(selector) {
    if (selector === "button") return this.children[0];
    if (selector === '[aria-disabled="false"]') {
      return this.children.find((child) => child.attributes["aria-disabled"] === "false");
    }
    return null;
  }
  focus() {}
  click() { this.listeners.click({ detail: 1 }); }
}

test("puzzle feedback supports retries and celebrates every theme and level", async () => {
  const spoken = [];
  const tones = [];
  let currentSpeech;
  let voices = [];
  let cancelled = 0;
  const windowListeners = {};
  globalThis.window = {
    location: {},
    history: { replaceState() {} },
    localStorage: { getItem() { return null; }, setItem() {} },
    matchMedia() { return { matches: false }; },
    addEventListener(name, callback) { windowListeners[name] = callback; },
    SpeechSynthesisUtterance: class {
      constructor(text) { this.text = text; this.listeners = {}; }
      addEventListener(name, callback) { this.listeners[name] = callback; }
    },
    speechSynthesis: {
      getVoices() { return voices; },
      speak(utterance) { spoken.push(utterance); currentSpeech = utterance; },
      cancel() { cancelled += 1; currentSpeech?.listeners.error?.(); currentSpeech = null; },
    },
    AudioContext: class {
      constructor() { this.state = "running"; this.currentTime = 0; this.destination = {}; }
      createOscillator() {
        return {
          frequency: { setValueAtTime(value) { tones.push(value); } },
          connect() {}, start() {}, stop() {},
        };
      }
      createGain() {
        return {
          gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
          connect() {},
        };
      }
    },
  };
  let elements;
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
  for (const theme of ["animals", "fruits", "people"]) {
    for (const [level, count] of [["easy", 4], ["medium", 6], ["hard", 8]]) {
      elements = new Map();
      const url = `http://localhost/games/jigsaw/index.html?theme=${theme}&level=${level}`;
      window.location = { href: url, search: new URL(url).search };
      await import(`./session.js?test=${theme}-${level}`);
      const tray = elements.get("#pieces");
      const board = elements.get("#board");
      const piece = (index) => tray.children.find((button) => Number(button.dataset.piece) === index);
      const slot = (index) => board.children.find((button) => Number(button.dataset.slot) === index);
      const maria = { name: "Microsoft Maria", lang: "pt-BR" };
      const natural = { name: "Natural voice", lang: "pt-br" };
      const child = { name: "Child voice", lang: "pt_BR" };
      const otherLanguage = { name: "Child voice", lang: "en-US" };
      voices = theme === "animals" && level === "easy"
        ? [otherLanguage, maria, natural, child]
        : theme === "animals" && level === "medium"
          ? [maria, natural]
          : theme === "people" && level === "easy" ? [otherLanguage] : [maria];
      const expectedVoice = voices.at(-1) === otherLanguage ? undefined : voices.at(-1);
      piece(0).click();
      slot(1).click();
      assert.equal(elements.get("#feedback").textContent, "Ow, ow! Tente novamente.");
      assert.equal(elements.get("#feedback").classList.contains("puzzle-feedback--error"), true);
      assert.equal(spoken.at(-1).text, "Ow, ow! Tente novamente.");
      assert.equal(spoken.at(-1).voice, expectedVoice);
      assert.equal(spoken.at(-1).pitch, 1.2);
      assert.equal(spoken.at(-1).rate, 1.03);
      assert.equal(piece(0).attributes["aria-pressed"], "true");
      if (theme === "animals" && level === "easy") {
        const warnings = [];
        const warn = console.warn;
        console.warn = (message) => warnings.push(message);
        const beforeFailure = tones.length;
        try {
          currentSpeech.listeners.error();
        } finally {
          console.warn = warn;
        }
        assert.equal(tones.length, beforeFailure + 6);
        assert.equal(warnings.length, 1);
        slot(1).click();
        const beforeEnd = tones.length;
        currentSpeech.listeners.end();
        assert.equal(tones.length, beforeEnd + 6);
        slot(1).click();
      }
      const tonesBeforeCancel = tones.length;
      slot(0).click();
      assert.equal(tones.length, tonesBeforeCancel + 6);
      assert.equal(elements.get("#feedback").classList.contains("puzzle-feedback--error"), false);
      for (let index = 1; index < count; index += 1) {
        piece(index).click();
        slot(index).click();
      }
      assert.equal(elements.get("#complete-panel").hidden, false);
      assert.equal(spoken.at(-1).text, "Muito bem!");
      assert.equal(spoken.at(-1).voice, expectedVoice);
      assert.equal(spoken.at(-1).pitch, 1.2);
      assert.equal(spoken.at(-1).rate, 1.03);
      if (theme === "animals" && level === "easy") {
        const beforePagehide = cancelled;
        windowListeners.pagehide();
        assert.equal(cancelled, beforePagehide + 1);
      }
    }
  }

  elements.get("#next-button").click();
  updateSettings({ soundEnabled: false });
  const beforeMuted = spoken.length;
  const tonesBeforeMuted = tones.length;
  const tray = elements.get("#pieces");
  const board = elements.get("#board");
  for (let index = 0; index < 8; index += 1) {
    tray.children.find((button) => Number(button.dataset.piece) === index).click();
    board.children.find((button) => Number(button.dataset.slot) === (index === 0 ? 1 : index)).click();
    if (index === 0) board.children[0].click();
  }
  assert.equal(spoken.length, beforeMuted);
  assert.equal(tones.length, tonesBeforeMuted);
  assert.equal(elements.get("#complete-panel").hidden, false);
  updateSettings({ soundEnabled: true });
});
