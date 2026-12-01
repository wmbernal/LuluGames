let audioContext;

export async function playInstructionAudio(source, settings) {
  if (!source || !settings.soundEnabled || settings.soundVolume <= 0) {
    return false;
  }

  try {
    const instructionAudio = new Audio(source);
    instructionAudio.volume = Math.min(settings.soundVolume * 4, 1);
    await instructionAudio.play();
    return true;
  } catch (error) {
    console.warn("Optional scenario audio could not be played.", error);
    return false;
  }
}

async function playToneSequence(settings, frequencies, noteInterval) {
  if (!settings.soundEnabled || settings.soundVolume <= 0) {
    return;
  }

  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) {
    console.warn("This browser does not support optional game audio.");
    return;
  }

  try {
    if (!audioContext) {
      audioContext = new AudioContextConstructor();
    }
    if (audioContext.state === "suspended") {
      await audioContext.resume();
    }

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const now = audioContext.currentTime;
    oscillator.type = "sine";
    frequencies.forEach((frequency, index) => {
      oscillator.frequency.setValueAtTime(frequency, now + index * noteInterval);
    });
    gain.gain.setValueAtTime(settings.soundVolume * 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + frequencies.length * noteInterval + 0.12);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + frequencies.length * noteInterval + 0.12);
  } catch (error) {
    console.warn("Optional game audio could not be played.", error);
  }
}

export function playPositiveSound(settings) {
  return playToneSequence(settings, [660, 784], 0.09);
}

export function playCompletionSound(settings) {
  return playToneSequence(settings, [523, 659, 784], 0.12);
}

export async function celebrateCompletion(settings, isCurrent = () => true) {
  if (!settings.soundEnabled || settings.soundVolume <= 0) {
    return false;
  }
  await playCompletionSound(settings);
  await new Promise((resolve) => setTimeout(resolve, 520));
  if (!isCurrent()) return false;
  return speakCardName("Parabéns!", settings);
}

async function playBellSequence(settings, frequencies, noteInterval, decaySeconds, volumeMultiplier = 1) {
  if (!settings.soundEnabled || settings.soundVolume <= 0) {
    return;
  }

  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) {
    console.warn("This browser does not support optional game audio.");
    return;
  }

  try {
    if (!audioContext) {
      audioContext = new AudioContextConstructor();
    }
    if (audioContext.state === "suspended") {
      await audioContext.resume();
    }

    const now = audioContext.currentTime;
    const partials = [
      [1, 0.16],
      [2.76, 0.045],
      [5.4, 0.018],
    ];
    frequencies.forEach((frequency, index) => {
      const startTime = now + index * noteInterval;
      for (const [ratio, volume] of partials) {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        const peakGain = settings.soundVolume * volume * volumeMultiplier;
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequency * ratio, startTime);
        gain.gain.setValueAtTime(peakGain, startTime);
        gain.gain.exponentialRampToValueAtTime(peakGain * 0.01, startTime + decaySeconds);
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.start(startTime);
        oscillator.stop(startTime + decaySeconds);
      }
    });
  } catch (error) {
    console.warn("Optional game audio could not be played.", error);
  }
}

export function playMatchBellSound(settings) {
  return playBellSequence(settings, [784, 988], 0.12, 0.3);
}

export function playMatchCompletionBellSound(settings) {
  return playBellSequence(settings, [659, 784, 988, 1175], 0.13, 0.42);
}

export function playMismatchSound(settings) {
  return playBellSequence(settings, [587, 392], 0.2, 0.38, 1.5);
}

export function speakCardName(label, settings, onSpeechEnd, onSpeechError, options = {}) {
  if (!label || !settings.soundEnabled || settings.soundVolume <= 0) {
    return false;
  }

  if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== "function") {
    console.warn("This browser does not support spoken card names.");
    return false;
  }

  try {
    const utterance = new window.SpeechSynthesisUtterance(label);
    utterance.lang = "pt-BR";
    utterance.volume = Math.min(settings.soundVolume * 4, 1);
    if (options.voice) utterance.voice = options.voice;
    if (options.pitch !== undefined) utterance.pitch = options.pitch;
    if (options.rate !== undefined) utterance.rate = options.rate;
    if (typeof onSpeechEnd === "function" || typeof onSpeechError === "function") {
      let finished = false;
      const finish = (speechFailed = false) => {
        if (finished) return;
        finished = true;
        if (speechFailed && typeof onSpeechError === "function") onSpeechError();
        if (typeof onSpeechEnd === "function") onSpeechEnd();
      };
      utterance.addEventListener("end", () => finish(), { once: true });
      utterance.addEventListener("error", () => finish(true), { once: true });
    }
    window.speechSynthesis.speak(utterance);
    return true;
  } catch (error) {
    console.warn("Optional card-name speech could not be played.", error);
    return false;
  }
}

export function speakCheerful(label, settings, onSpeechEnd, onSpeechError) {
  const voices = window.speechSynthesis?.getVoices?.() ?? [];
  const brazilianVoices = voices.filter((voice) => voice.lang.toLowerCase().replace("_", "-") === "pt-br");
  const voice = brazilianVoices.find((entry) => /child|criança|infantil|kids/i.test(entry.name))
    ?? brazilianVoices.find((entry) => /natural|neural|enhanced|premium/i.test(entry.name))
    ?? brazilianVoices.find((entry) => /microsoft maria/i.test(entry.name))
    ?? brazilianVoices.find((entry) => entry.default)
    ?? brazilianVoices[0];
  return speakCardName(label, settings, onSpeechEnd, onSpeechError, { voice, pitch: 1.2, rate: 1.03 });
}
