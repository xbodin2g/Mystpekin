import { soundEngine } from './soundEngine.ts';
import { LocationId } from '../game/types.ts';

export type VoiceRole = LocationId | 'narrator';

class VoiceService {
  private audioCache = new Map<string, string>();
  private currentAudio: HTMLAudioElement | null = null;
  private isSpeakingFlag = false;
  private listeners = new Set<() => void>();

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public get speaking(): boolean {
    return this.isSpeakingFlag;
  }

  public stop() {
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.currentTime = 0;
      this.currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    if (this.isSpeakingFlag) {
      this.isSpeakingFlag = false;
      this.notify();
    }
  }

  public async speak(
    text: string,
    voiceRole: VoiceRole = 'narrator',
    force = false,
  ): Promise<void> {
    if (!text.trim()) return;
    if (soundEngine.muted && !force) return;

    this.stop();
    this.isSpeakingFlag = true;
    this.notify();

    const cacheKey = `${voiceRole}:${text}`;
    let audioUrl = this.audioCache.get(cacheKey);

    if (!audioUrl) {
      try {
        const resp = await fetch('./api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, voiceRole }),
        });
        const contentType = resp.headers.get('content-type') || '';
        if (resp.ok && contentType.includes('application/json')) {
          const data = (await resp.json()) as {
            audioBase64?: string;
            mimeType?: string;
          };
          if (data.audioBase64) {
            const binary = atob(data.audioBase64);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
              bytes[i] = binary.charCodeAt(i);
            }
            const mime = data.mimeType || 'audio/wav';
            const blob = mime.includes('L16') || mime.includes('pcm')
              ? pcm16ToWavBlob(bytes, 24000)
              : new Blob([bytes], { type: mime });
            audioUrl = URL.createObjectURL(blob);
            this.audioCache.set(cacheKey, audioUrl);
          }
        }
      } catch {
        // Offline or server unavailable: fall through cleanly to Web Speech API
      }
    }

    if (audioUrl) {
      try {
        const audio = new Audio(audioUrl);
        this.currentAudio = audio;
        await new Promise<void>((resolve) => {
          audio.onended = () => resolve();
          audio.onerror = () => resolve();
          audio.play().catch(() => resolve());
        });
        if (this.currentAudio === audio) {
          this.currentAudio = null;
        }
        this.isSpeakingFlag = false;
        this.notify();
        return;
      } catch {
        this.currentAudio = null;
      }
    }

    // Reliable French browser Web Speech API fallback (works on GitHub Pages & offline)
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      await new Promise<void>((resolve) => {
        try {
          const utter = new SpeechSynthesisUtterance(text);
          utter.lang = 'fr-FR';
          utter.rate = voiceRole === 'temple' ? 0.92 : voiceRole === 'marche' ? 0.96 : 1.02;
          utter.pitch =
            voiceRole === 'palais_jade' ||
            voiceRole === 'salon_beaute' ||
            voiceRole === 'bijouterie'
              ? 1.15
              : voiceRole === 'marche' || voiceRole === 'port' || voiceRole === 'temple'
                ? 0.86
                : 1.0;

          const voices = window.speechSynthesis.getVoices();
          const frVoice = voices.find((v) => v.lang.toLowerCase().startsWith('fr'));
          if (frVoice) utter.voice = frVoice;

          utter.onend = () => resolve();
          utter.onerror = () => resolve();
          window.speechSynthesis.speak(utter);
        } catch {
          resolve();
        }
      });
    }

    this.isSpeakingFlag = false;
    this.notify();
  }
}

function pcm16ToWavBlob(pcmBytes: Uint8Array, sampleRate: number): Blob {
  const wavHeader = new ArrayBuffer(44);
  const view = new DataView(wavHeader);
  const dataLen = pcmBytes.byteLength;

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataLen, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataLen, true);

  return new Blob([wavHeader, pcmBytes.buffer as ArrayBuffer], { type: 'audio/wav' });
}

export const voiceService = new VoiceService();
