import { soundEngine } from './soundEngine.ts';
import { LocationId } from '../game/types.ts';

export type VoiceRole = LocationId | 'narrator';

const PREFERRED_FRENCH_VOICES = [
  'google français',
  'microsoft denise',
  'microsoft henri',
  'microsoft julie',
  'microsoft paul',
  'thomas',
  'amélie',
  'audrey',
  'aurélie',
  'hortense',
];

function isLikelyStaticHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  if (
    host.endsWith('github.io') ||
    host.endsWith('gitlab.io') ||
    host.endsWith('netlify.app') ||
    window.location.protocol === 'file:'
  ) {
    return true;
  }
  return false;
}

function splitFrenchIntoChunks(raw: string, maxLen = 165): string[] {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxLen) return [cleaned];

  const sentences = cleaned
    .split(/(?<=[.!?;:…])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = '';

  const pushPart = (part: string) => {
    if (part.length <= maxLen) {
      chunks.push(part);
      return;
    }
    const words = part.split(' ');
    let line = '';
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (next.length > maxLen && line) {
        chunks.push(line);
        line = w;
      } else {
        line = next;
      }
    }
    if (line) chunks.push(line);
  };

  for (const s of sentences) {
    const candidate = current ? `${current} ${s}` : s;
    if (candidate.length <= maxLen) {
      current = candidate;
    } else {
      if (current) chunks.push(current);
      if (s.length <= maxLen) {
        current = s;
      } else {
        pushPart(s);
        current = '';
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

class VoiceService {
  private audioCache = new Map<string, string>();
  private currentAudio: HTMLAudioElement | null = null;
  private isSpeakingFlag = false;
  private listeners = new Set<() => void>();
  private speakSeq = 0;
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private backendTtsAvailable: boolean | null = null;
  private activeChunkTimer: number | null = null;
  private keepAliveUtterance: SpeechSynthesisUtterance | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.refreshVoices();
      try {
        window.speechSynthesis.addEventListener?.('voiceschanged', () => {
          this.refreshVoices();
        });
      } catch {
        // ignore
      }
      const warmOnGesture = () => {
        this.unlock();
        window.removeEventListener('pointerdown', warmOnGesture);
        window.removeEventListener('keydown', warmOnGesture);
      };
      window.addEventListener('pointerdown', warmOnGesture, { passive: true });
      window.addEventListener('keydown', warmOnGesture, { passive: true });
    }
  }

  private refreshVoices(): SpeechSynthesisVoice[] {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
    try {
      const list = window.speechSynthesis.getVoices();
      if (list && list.length > 0) {
        this.cachedVoices = list;
      }
    } catch {
      // ignore
    }
    return this.cachedVoices;
  }

  public unlock() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    this.refreshVoices();
    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    } catch {
      // ignore
    }
  }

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

  private clearChunkTimer() {
    if (this.activeChunkTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.activeChunkTimer);
      this.activeChunkTimer = null;
    }
  }

  public stop() {
    this.speakSeq += 1;
    this.clearChunkTimer();
    this.keepAliveUtterance = null;
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.currentTime = 0;
      this.currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
        }
      } catch {
        // ignore
      }
    }
    if (this.isSpeakingFlag) {
      this.isSpeakingFlag = false;
      this.notify();
    }
  }

  private pickFrenchVoice(voiceRole: VoiceRole): SpeechSynthesisVoice | null {
    const voices = this.refreshVoices();
    if (!voices.length) return null;

    const frVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('fr'));
    if (!frVoices.length) return null;

    const prefersFemale =
      voiceRole === 'palais_jade' ||
      voiceRole === 'salon_beaute' ||
      voiceRole === 'bijouterie';
    const prefersMale =
      voiceRole === 'marche' || voiceRole === 'port' || voiceRole === 'temple';

    if (prefersMale) {
      const male = frVoices.find((v) =>
        /henri|thomas|paul|nicolas|alain|claude|daniel|male/i.test(v.name),
      );
      if (male) return male;
    }
    if (prefersFemale) {
      const female = frVoices.find((v) =>
        /denise|amélie|amelie|audrey|aurélie|aurelie|julie|hortense|celine|céline|female/i.test(
          v.name,
        ),
      );
      if (female) return female;
    }

    for (const pref of PREFERRED_FRENCH_VOICES) {
      const found = frVoices.find((v) => v.name.toLowerCase().includes(pref));
      if (found) return found;
    }

    return (
      frVoices.find((v) => v.lang.toLowerCase() === 'fr-fr') ||
      frVoices.find((v) => v.default) ||
      frVoices[0]
    );
  }

  private speakViaWebSpeechSync(
    text: string,
    voiceRole: VoiceRole,
    seq: number,
  ): Promise<void> {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (this.speakSeq === seq) {
        this.isSpeakingFlag = false;
        this.notify();
      }
      return Promise.resolve();
    }

    this.unlock();
    const chunks = splitFrenchIntoChunks(text);
    if (!chunks.length) {
      if (this.speakSeq === seq) {
        this.isSpeakingFlag = false;
        this.notify();
      }
      return Promise.resolve();
    }

    const frVoice = this.pickFrenchVoice(voiceRole);
    const rate = voiceRole === 'temple' ? 0.92 : voiceRole === 'marche' ? 0.96 : 1.02;
    const pitch =
      voiceRole === 'palais_jade' ||
      voiceRole === 'salon_beaute' ||
      voiceRole === 'bijouterie'
        ? 1.12
        : voiceRole === 'marche' || voiceRole === 'port' || voiceRole === 'temple'
          ? 0.88
          : 1.0;

    return new Promise<void>((resolve) => {
      let chunkIndex = 0;

      const finish = () => {
        this.clearChunkTimer();
        this.keepAliveUtterance = null;
        if (this.speakSeq === seq) {
          this.isSpeakingFlag = false;
          this.notify();
        }
        resolve();
      };

      const speakNextChunk = () => {
        if (this.speakSeq !== seq || chunkIndex >= chunks.length) {
          finish();
          return;
        }

        const chunkText = chunks[chunkIndex];
        chunkIndex += 1;

        try {
          const utter = new SpeechSynthesisUtterance(chunkText);
          utter.lang = frVoice?.lang || 'fr-FR';
          utter.rate = rate;
          utter.pitch = pitch;
          utter.volume = 1;
          if (frVoice) utter.voice = frVoice;

          // Keep strong reference to avoid Chromium GC dropping mid-utterance callbacks
          this.keepAliveUtterance = utter;

          let settled = false;
          const onDone = () => {
            if (settled) return;
            settled = true;
            this.clearChunkTimer();
            if (this.speakSeq !== seq) {
              finish();
              return;
            }
            speakNextChunk();
          };

          utter.onend = onDone;
          utter.onerror = onDone;

          // Safety timer if a browser drops onend silently
          const timeoutMs = Math.max(5500, chunkText.length * 110);
          this.clearChunkTimer();
          this.activeChunkTimer = window.setTimeout(onDone, timeoutMs);

          if (window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
          }
          window.speechSynthesis.speak(utter);
        } catch {
          finish();
        }
      };

      // Invoke immediately inside synchronous stack so browser preserves user gesture
      speakNextChunk();
    });
  }

  public speak(
    text: string,
    voiceRole: VoiceRole = 'narrator',
    force = false,
  ): Promise<void> {
    if (!text.trim()) return Promise.resolve();
    if (soundEngine.muted && !force) return Promise.resolve();

    this.stop();
    const seq = this.speakSeq;
    this.isSpeakingFlag = true;
    this.notify();

    const cacheKey = `${voiceRole}:${text}`;
    const cachedUrl = this.audioCache.get(cacheKey);
    if (cachedUrl) {
      return this.playAudioUrl(cachedUrl, seq);
    }

    // On GitHub Pages / static hosts (or once backend TTS is known unavailable),
    // invoke Web Speech API synchronously inside the click gesture so browsers allow audio.
    if (isLikelyStaticHost() || this.backendTtsAvailable === false) {
      return this.speakViaWebSpeechSync(text, voiceRole, seq);
    }

    return this.tryBackendThenFallback(text, voiceRole, cacheKey, seq);
  }

  private async playAudioUrl(audioUrl: string, seq: number): Promise<void> {
    if (this.speakSeq !== seq) return;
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
    } catch {
      this.currentAudio = null;
    } finally {
      if (this.speakSeq === seq) {
        this.isSpeakingFlag = false;
        this.notify();
      }
    }
  }

  private async tryBackendThenFallback(
    text: string,
    voiceRole: VoiceRole,
    cacheKey: string,
    seq: number,
  ): Promise<void> {
    let audioUrl: string | undefined;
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
          this.backendTtsAvailable = true;
          const binary = atob(data.audioBase64);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
          const mime = data.mimeType || 'audio/wav';
          const blob =
            mime.includes('L16') || mime.includes('pcm')
              ? pcm16ToWavBlob(bytes, 24000)
              : new Blob([bytes], { type: mime });
          audioUrl = URL.createObjectURL(blob);
          this.audioCache.set(cacheKey, audioUrl);
        }
      } else if (resp.status === 404 || resp.status === 405 || contentType.includes('text/html')) {
        this.backendTtsAvailable = false;
      }
    } catch {
      this.backendTtsAvailable = false;
    }

    if (this.speakSeq !== seq) return;

    if (audioUrl) {
      await this.playAudioUrl(audioUrl, seq);
      return;
    }

    await this.speakViaWebSpeechSync(text, voiceRole, seq);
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
