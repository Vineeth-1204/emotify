import { useEffect } from "react";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";

/** Loops the soft lofi track, quietly under the voice, while `active`. */
export function useCalmMusic(active: boolean) {
  useEffect(() => {
    if (!active) return;
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    try {
      const player = createAudioPlayer(require("../assets/audio/lofi-calm.wav"));
      player.loop = true;
      player.volume = 0.2;
      player.play();
      return () => player.remove();
    } catch (e) {
      console.warn("Background music unavailable:", e);
    }
  }, [active]);
}
