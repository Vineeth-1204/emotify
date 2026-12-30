import { createAudioPlayer, type AudioPlayer } from "expo-audio";
import * as Speech from "expo-speech";

// Warmer, more natural voices first; names differ per device and browser
const PREFERRED = ["natural", "neural", "enhanced", "premium", "samantha", "serena", "aria", "jenny", "google uk english female"];
export const PAUSE_MS = 800; // a breath between sentences

let run = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let voice: string | undefined;
let playing: AudioPlayer | undefined;

async function pickVoice() {
  const english = (await Speech.getAvailableVoicesAsync()).filter((v) => v.language.startsWith("en"));
  const label = (v: Speech.Voice) => `${v.name} ${v.identifier} ${v.quality}`.toLowerCase();
  for (const want of PREFERRED) {
    const match = english.find((v) => label(v).includes(want));
    if (match) return match.identifier;
  }
}

export function stopCalm() {
  run += 1;
  clearTimeout(timer);
  playing?.remove();
  playing = undefined;
  Speech.stop();
}

/**
 * Plays the recorded `clip`; without one, or if it fails, the device voice reads `text`
 * slowly, one sentence at a time. onDone runs once, and never after stopCalm().
 */
export async function speakCalm(text: string, onDone: () => void, clip?: number) {
  stopCalm();
  const mine = run;

  if (clip !== undefined) {
    try {
      const player = createAudioPlayer(clip);
      playing = player;
      player.addListener("playbackStatusUpdate", (status) => {
        if (status.didJustFinish && mine === run) {
          stopCalm();
          onDone();
        }
      });
      player.play();
      return;
    } catch (e) {
      console.warn("Voice recording unavailable, using the device voice:", e);
    }
  }

  voice ??= await pickVoice().catch(() => undefined);
  const sentences = text.match(/[^.!?]+[.!?]*/g) ?? [text];

  const say = (i: number) => {
    if (mine !== run) return;
    if (i >= sentences.length) return onDone();
    const next = () => {
      if (mine !== run) return;
      timer = setTimeout(() => say(i + 1), PAUSE_MS);
    };
    Speech.speak(sentences[i].trim(), { voice, rate: 0.9, pitch: 1, onDone: next, onError: next });
  };
  say(0);
}
