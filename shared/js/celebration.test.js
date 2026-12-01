import test from "node:test";
import assert from "node:assert/strict";
import { createCelebration } from "./celebration.js";

class Element {
  constructor() {
    this.children = [];
    this.attributes = {};
    this.classes = new Set();
    this.classList = { add: (value) => this.classes.add(value) };
  }
  append(child) { child.parent = this; this.children.push(child); }
  setAttribute(name, value) { this.attributes[name] = value; }
  remove() { this.parent.children = this.parent.children.filter((child) => child !== this); }
}

test("celebration plays once, can be stopped, and respects sound settings", () => {
  const previousWindow = globalThis.window;
  const previousDocument = globalThis.document;
  const spoken = [];
  const tones = [];
  let cancelled = 0;
  const voice = { lang: "pt-BR", name: "Natural" };
  globalThis.document = { createElement: () => new Element() };
  globalThis.window = {
    speechSynthesis: {
      getVoices: () => [voice],
      speak: (utterance) => { spoken.push(utterance); window.speechSynthesis.speaking = true; },
      cancel: () => {
        cancelled += 1;
        window.speechSynthesis.speaking = false;
        spoken.at(-1)?.listeners.error();
      },
    },
    SpeechSynthesisUtterance: class {
      constructor(text) { this.text = text; this.listeners = {}; }
      addEventListener(name, callback) { this.listeners[name] = callback; }
    },
    AudioContext: class {
      constructor() { this.state = "running"; this.currentTime = 0; this.destination = {}; }
      createOscillator() {
        return { frequency: { setValueAtTime(value) { tones.push(value); } }, connect() {}, start() {}, stop() {} };
      }
      createGain() {
        return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
      }
    },
  };
  try {
    const panel = new Element();
    const celebration = createCelebration(panel);
    const settings = { soundEnabled: true, soundVolume: 0.1 };
    window.speechSynthesis.speaking = true;
    celebration.play(settings);
    assert.equal(cancelled, 1, "previous speech is stopped before the celebration");
    assert.equal(panel.children.length, 1);
    assert.equal(panel.children[0].children.length, 12);
    assert.equal(panel.children[0].attributes["aria-hidden"], "true");
    assert.equal(spoken[0].text, "Muito bem!");
    assert.equal(spoken[0].voice, voice);
    assert.equal(spoken[0].pitch, 1.2);
    celebration.stop();
    assert.equal(panel.children.length, 0);
    assert.equal(cancelled, 2);
    assert.equal(tones.length, 0);

    celebration.play(settings);
    assert.equal(panel.children.length, 1);
    const warn = console.warn;
    console.warn = () => {};
    try { spoken[1].listeners.error(); } finally { console.warn = warn; }
    assert.equal(tones.length, 12);
    celebration.stop();
    assert.equal(cancelled, 2);

    celebration.play({ soundEnabled: false, soundVolume: 0.1 });
    assert.equal(spoken.length, 2);
    assert.equal(tones.length, 12);
    celebration.stop();

    delete window.speechSynthesis;
    console.warn = () => {};
    try { celebration.play(settings); } finally { console.warn = warn; }
    assert.equal(tones.length, 24);
    celebration.stop();
  } finally {
    globalThis.window = previousWindow;
    globalThis.document = previousDocument;
  }
});
