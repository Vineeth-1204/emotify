import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { AudioPlayerStatus } from './types';

class EmotifyAudioPlayer {
  private currentSound: AudioPlayer | null = null;
  private status: AudioPlayerStatus = 'idle';
  private onStatusChangeListeners: Set<(status: AudioPlayerStatus) => void> = new Set();
  private isAudioModeConfigured = false;

  private async ensureAudioMode() {
    if (this.isAudioModeConfigured) return;
    try {
      await setAudioModeAsync({
        allowsRecording: false,
        shouldPlayInBackground: false,
        playsInSilentMode: true,
        interruptionMode: 'duckOthers',
        shouldRouteThroughEarpiece: false,
      });
      this.isAudioModeConfigured = true;
    } catch (e) {
      console.warn('Failed to configure Audio mode:', e);
    }
  }

  public subscribeStatus(listener: (status: AudioPlayerStatus) => void): () => void {
    this.onStatusChangeListeners.add(listener);
    listener(this.status);
    return () => {
      this.onStatusChangeListeners.delete(listener);
    };
  }

  private setStatus(newStatus: AudioPlayerStatus) {
    this.status = newStatus;
    this.onStatusChangeListeners.forEach((listener) => {
      try {
        listener(newStatus);
      } catch (err) {
        console.error('Error in audio status listener:', err);
      }
    });
  }

  public getStatus(): AudioPlayerStatus {
    return this.status;
  }

  public async stopAudio(): Promise<void> {
    if (this.currentSound) {
      try {
        const sound = this.currentSound;
        this.currentSound = null;
        sound.pause();
        sound.remove();
      } catch (err) {
        // Ignore unload errors if already unloaded
      }
    }
    this.setStatus('idle');
  }

  public async pauseAudio(): Promise<void> {
    if (this.currentSound && this.status === 'playing') {
      try {
        this.currentSound.pause();
        this.setStatus('paused');
      } catch (err) {
        console.warn('Failed to pause audio:', err);
      }
    }
  }

  public async resumeAudio(): Promise<void> {
    if (this.currentSound && this.status === 'paused') {
      try {
        this.currentSound.play();
        this.setStatus('playing');
      } catch (err) {
        console.warn('Failed to resume audio:', err);
      }
    }
  }

  public async playAudioUri(
    uri: string,
    onFinish?: () => void,
    onError?: (error: any) => void
  ): Promise<void> {
    await this.ensureAudioMode();
    await this.stopAudio();

    this.setStatus('loading');

    try {
      const sound = createAudioPlayer({ uri }, { updateInterval: 200 });
      this.currentSound = sound;
      sound.addListener('playbackStatusUpdate', (playback) => {
        if (this.currentSound !== sound) return;
        if (playback.error) {
          console.warn('Playback status error:', playback.error);
          this.setStatus('error');
          onError?.(playback.error);
        } else if (playback.didJustFinish) {
          this.setStatus('idle');
          this.currentSound = null;
          sound.remove();
          onFinish?.();
        } else if (playback.playing && this.status !== 'playing') {
          this.setStatus('playing');
        }
      });
      sound.play();
      this.setStatus('playing');
    } catch (err) {
      console.warn('Failed to load or play audio:', err);
      this.setStatus('error');
      this.currentSound = null;
      onError?.(err);
      throw err;
    }
  }
}

export const audioPlayer = new EmotifyAudioPlayer();
