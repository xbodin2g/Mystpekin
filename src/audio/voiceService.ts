import { soundEngine } from './soundEngine.ts';
import { LocationId } from '../game/types.ts';
import voiceManifest from '../assets/voiceManifest.json';

export type VoiceRole = LocationId | 'narrator';

const STATIC_VOICE_MANIFEST = voiceManifest as Record<string, string>;

function normalizeVoiceText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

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

function getConfiguredTtsEndpoint(): string {
  const env = (import.meta as unknown as { env?: Record<string, string> }).env;
  const customBase = (env?.VITE_TTS_API_URL ?? '').trim();
  if (!customBase) return `${env?.BASE_URL ?? './'}api/tts`;
  return `${customBase.replace(/\/$/, '')}/api/tts`;
}

function hasCustomTtsEndpoint(): boolean {
  const customBase = (
    (import.meta as unknown as { env?: Record<string, string> }).env
      ?.VITE_TTS_API_URL ?? ''
  ).trim();
  return customBase.length > 0;
}

function isLikelyStaticHost(): boolean {
  if (typeof window === 'undefined') return false;
  if (hasCustomTtsEndpoint()) return false;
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

function isAndroidDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /android/i.test(navigator.userAgent || '');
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

const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

class VoiceService {
  private audioCache = new Map<string, string>();
  private currentAudio: HTMLAudioElement | null = null;
  private sharedAudio: HTMLAudioElement | null = null;
  private htmlAudioUnlocked = false;
  private cancelAudioWait: (() => void) | null = null;
  private isSpeakingFlag = false;
  private noticeMessage: string | null = null;
  private listeners = new Set<() => void>();
  private speakSeq = 0;
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private backendTtsAvailable: boolean | null = null;
  private activeChunkTimer: number | null = null;
  private startRetryTimer: number | null = null;
  private keepAliveUtterance: SpeechSynthesisUtterance | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      if (typeof Audio !== 'undefined') {
        this.sharedAudio = new Audio();
        this.sharedAudio.preload = 'auto';
      }
      if ('speechSynthesis' in window) {
        this.refreshVoices();
        try {
          window.speechSynthesis.addEventListener?.('voiceschanged', () => {
            this.refreshVoices();
          });
        } catch {
          // ignore
        }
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
    if (typeof window === 'undefined') return;
    if (this.sharedAudio && !this.htmlAudioUnlocked) {
      try {
        this.sharedAudio.muted = true;
        this.sharedAudio.src = SILENT_WAV_DATA_URI;
        const p = this.sharedAudio.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            this.htmlAudioUnlocked = true;
            if (
              this.sharedAudio &&
              this.currentAudio !== this.sharedAudio &&
              this.sharedAudio.src === SILENT_WAV_DATA_URI
            ) {
              this.sharedAudio.pause();
              this.sharedAudio.muted = false;
            }
          }).catch(() => {
            if (this.sharedAudio) this.sharedAudio.muted = false;
          });
        } else {
          this.htmlAudioUnlocked = true;
          this.sharedAudio.muted = false;
        }
      } catch {
        if (this.sharedAudio) this.sharedAudio.muted = false;
      }
    }
    if ('speechSynthesis' in window) {
      this.refreshVoices();
      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
      } catch {
        // ignore
      }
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

  public get notice(): string | null {
    return this.noticeMessage;
  }

  private setNotice(msg: string | null) {
    if (this.noticeMessage !== msg) {
      this.noticeMessage = msg;
      this.notify();
    }
  }

  private clearTimers() {
    if (typeof window === 'undefined') return;
    if (this.activeChunkTimer !== null) {
      window.clearTimeout(this.activeChunkTimer);
      this.activeChunkTimer = null;
    }
    if (this.startRetryTimer !== null) {
      window.clearTimeout(this.startRetryTimer);
      this.startRetryTimer = null;
    }
  }

  public stop(): boolean {
    let wasCancelled = false;
    this.speakSeq += 1;
    this.clearTimers();
    this.keepAliveUtterance = null;
    if (this.currentAudio) {
      this.currentAudio.onended = null;
      this.currentAudio.onerror = null;
      this.currentAudio.pause();
      try {
        this.currentAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.currentAudio = null;
      wasCancelled = true;
    }
    if (this.cancelAudioWait) {
      const resolvePending = this.cancelAudioWait;
      this.cancelAudioWait = null;
      resolvePending();
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
          wasCancelled = true;
        }
      } catch {
        // ignore
      }
    }
    if (this.isSpeakingFlag) {
      this.isSpeakingFlag = false;
      this.notify();
    }
    return wasCancelled;
  }

  private pickFrenchVoice(voiceRole: VoiceRole): SpeechSynthesisVoice | null {
    const voices = this.refreshVoices();
    if (!voices.length) return null;

    const frVoices = voices.filter((v) =>
      v.lang.toLowerCase().replace(/_/g, '-').startsWith('fr'),
    );
    if (!frVoices.length) return null;

    // On Android/PWA, prefer local offline-ready voices first to avoid silent network-voice errors
    const android = isAndroidDevice();
    const localFr = frVoices.filter((v) => v.localService);
    const pool = android && localFr.length > 0 ? localFr : frVoices;

    const prefersFemale =
      voiceRole === 'palais_jade' ||
      voiceRole === 'salon_beaute' ||
      voiceRole === 'bijouterie';
    const prefersMale =
      voiceRole === 'marche' || voiceRole === 'port' || voiceRole === 'temple';

    if (prefersMale) {
      const male = pool.find((v) =>
        /henri|thomas|paul|nicolas|alain|claude|daniel|male/i.test(v.name),
      );
      if (male) return male;
    }
    if (prefersFemale) {
      const female = pool.find((v) =>
        /denise|amélie|amelie|audrey|aurélie|aurelie|julie|hortense|celine|céline|female/i.test(
          v.name,
        ),
      );
      if (female) return female;
    }

    for (const pref of PREFERRED_FRENCH_VOICES) {
      const found = pool.find((v) => v.name.toLowerCase().includes(pref));
      if (found) return found;
    }

    return (
      pool.find((v) => v.lang.toLowerCase().replace(/_/g, '-') === 'fr-fr') ||
      pool.find((v) => v.default) ||
      pool[0]
    );
  }

  private speakViaWebSpeechSync(
    text: string,
    voiceRole: VoiceRole,
    seq: number,
    needsCancelDelay = false,
  ): Promise<void> {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (this.speakSeq === seq) {
        this.isSpeakingFlag = false;
        this.setNotice(
          'Synthèse vocale non prise en charge sur ce navigateur.',
        );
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
    const android = isAndroidDevice();
    const rate = android
      ? 1.0
      : voiceRole === 'temple'
        ? 0.92
        : voiceRole === 'marche'
          ? 0.96
          : 1.02;
    const pitch = android
      ? 1.0
      : voiceRole === 'palais_jade' ||
          voiceRole === 'salon_beaute' ||
          voiceRole === 'bijouterie'
        ? 1.12
        : voiceRole === 'marche' || voiceRole === 'port' || voiceRole === 'temple'
          ? 0.88
          : 1.0;

    return new Promise<void>((resolve) => {
      let chunkIndex = 0;
      let retriedPlainVoice = false;
      let anyAudioStarted = false;

      const finish = (errorNotice?: string) => {
        this.clearTimers();
        this.keepAliveUtterance = null;
        if (this.speakSeq === seq) {
          this.isSpeakingFlag = false;
          if (errorNotice) {
            this.noticeMessage = errorNotice;
          }
          this.notify();
        }
        resolve();
      };

      const speakChunk = (chunkText: string, usePlainFallback: boolean) => {
        if (this.speakSeq !== seq) {
          finish();
          return;
        }

        try {
          const utter = new SpeechSynthesisUtterance(chunkText);
          utter.lang = usePlainFallback ? 'fr-FR' : frVoice?.lang?.replace(/_/g, '-') || 'fr-FR';
          utter.rate = usePlainFallback ? 1.0 : rate;
          utter.pitch = usePlainFallback ? 1.0 : pitch;
          utter.volume = 1;
          if (!usePlainFallback && frVoice) {
            utter.voice = frVoice;
          }

          this.keepAliveUtterance = utter;

          let settled = false;
          let started = false;

          const proceedNext = () => {
            if (settled) return;
            settled = true;
            this.clearTimers();
            if (this.speakSeq !== seq) {
              finish();
              return;
            }
            if (chunkIndex >= chunks.length) {
              finish();
            } else {
              const nextText = chunks[chunkIndex];
              chunkIndex += 1;
              speakChunk(nextText, usePlainFallback);
            }
          };

          utter.onstart = () => {
            started = true;
            anyAudioStarted = true;
            this.setNotice(null);
          };

          utter.onend = () => {
            anyAudioStarted = true;
            proceedNext();
          };

          utter.onerror = (ev) => {
            if (settled) return;
            settled = true;
            this.clearTimers();
            if (this.speakSeq !== seq) {
              finish();
              return;
            }
            const errCode = (ev as SpeechSynthesisErrorEvent | undefined)?.error || '';
            // If canceled externally by user stop(), exit silently
            if (errCode === 'canceled' || errCode === 'interrupted') {
              finish();
              return;
            }
            // Retry once on Android/mobile without explicit voice/pitch if first attempt failed
            if (!usePlainFallback && !retriedPlainVoice) {
              retriedPlainVoice = true;
              speakChunk(chunkText, true);
              return;
            }
            if (!anyAudioStarted) {
              soundEngine.playStepTick();
              finish(
                android
                  ? 'Voix Android bloquée par le mode PWA ou sans pack vocal français (vérifiez Paramètres > Synthèse vocale Google ou ouvrez dans Chrome).'
                  : 'Synthèse vocale indisponible sur ce navigateur.',
              );
              return;
            }
            proceedNext();
          };

          // Safety timer if a browser stalls without emitting onend/onerror
          const timeoutMs = Math.max(6000, chunkText.length * 115);
          this.clearTimers();
          this.activeChunkTimer = window.setTimeout(() => {
            if (!started && !anyAudioStarted && !retriedPlainVoice && !usePlainFallback) {
              settled = true;
              retriedPlainVoice = true;
              speakChunk(chunkText, true);
            } else if (!started && !anyAudioStarted) {
              finish(
                android
                  ? 'La synthèse vocale Android n’a pas répondu (ouvrez le jeu dans Chrome ou activez Google TTS).'
                  : 'La synthèse vocale n’a pas démarré sur ce navigateur.',
              );
            } else {
              proceedNext();
            }
          }, timeoutMs);

          if (window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
          }
          window.speechSynthesis.speak(utter);
        } catch {
          finish(
            android
              ? 'Synthèse vocale indisponible dans cette application Android.'
              : 'Synthèse vocale indisponible sur ce navigateur.',
          );
        }
      };

      const startFirstChunk = () => {
        const firstText = chunks[0];
        chunkIndex = 1;
        speakChunk(firstText, false);
      };

      // Android Chromium silently drops speak() in the same tick as cancel();
      // only yield 65ms when cancel() actually ran, otherwise stay 100% synchronous!
      if (needsCancelDelay && android) {
        this.startRetryTimer = window.setTimeout(startFirstChunk, 65);
      } else {
        startFirstChunk();
      }
    });
  }

  public speak(
    text: string,
    voiceRole: VoiceRole = 'narrator',
    force = false,
  ): Promise<void> {
    const normalized = normalizeVoiceText(text);
    if (!normalized) return Promise.resolve();
    if (soundEngine.muted && !force) return Promise.resolve();

    const wasCancelled = this.stop();
    const seq = this.speakSeq;
    this.noticeMessage = null;
    this.isSpeakingFlag = true;
    this.notify();

    // 1. Pre-generated expressive Gemini neural voices (works on Android PWA, GitHub Pages & PC offline!)
    const staticFile = STATIC_VOICE_MANIFEST[`${voiceRole}::${normalized}`];
    if (staticFile) {
      const base =
        (import.meta as unknown as { env?: Record<string, string> }).env?.BASE_URL ?? './';
      const staticUrl = `${base}assets/voices/${staticFile}`;
      return this.playStaticOrFallback(staticUrl, text, voiceRole, seq, wasCancelled);
    }

    // 2. Runtime audio cache (for custom AI-generated mysteries)
    const cacheKey = `${voiceRole}:${normalized}`;
    const cachedUrl = this.audioCache.get(cacheKey);
    if (cachedUrl) {
      return this.playAudioUrl(cachedUrl, seq).then(() => undefined);
    }

    // 3. On GitHub Pages / static hosts (unless VITE_TTS_API_URL is configured),
    // invoke Web Speech API inside the click gesture for custom mysteries.
    if (isLikelyStaticHost() || this.backendTtsAvailable === false) {
      return this.speakViaWebSpeechSync(text, voiceRole, seq, wasCancelled);
    }

    return this.tryBackendThenFallback(text, voiceRole, cacheKey, seq);
  }

  private async playStaticOrFallback(
    staticUrl: string,
    text: string,
    voiceRole: VoiceRole,
    seq: number,
    wasCancelled: boolean,
  ): Promise<void> {
    const ok = await this.playAudioUrl(staticUrl, seq, false);
    if (ok || this.speakSeq !== seq) {
      if (this.speakSeq === seq) {
        this.isSpeakingFlag = false;
        this.notify();
      }
      return;
    }
    // If static clip failed (e.g. offline & not yet cached), fall back gracefully
    await this.speakViaWebSpeechSync(text, voiceRole, seq, wasCancelled);
  }

  private async playAudioUrl(
    audioUrl: string,
    seq: number,
    clearSpeakingOnEnd = true,
  ): Promise<boolean> {
    if (this.speakSeq !== seq) return false;
    let playedOk = true;
    try {
      const audio = this.sharedAudio ?? new Audio();
      audio.muted = false;
      audio.volume = 1;
      audio.preload = 'auto';
      audio.src = audioUrl;
      this.currentAudio = audio;
      playedOk = await new Promise<boolean>((resolve) => {
        let settled = false;
        const done = (ok: boolean) => {
          if (settled) return;
          settled = true;
          this.cancelAudioWait = null;
          resolve(ok);
        };
        this.cancelAudioWait = () => done(true);
        audio.onended = () => done(true);
        audio.onerror = () => done(false);
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch((err) => {
            if (err && typeof err === 'object' && 'name' in err && err.name === 'NotAllowedError') {
              this.setNotice('Appuyez sur le bouton audio pour lancer la voix.');
              done(true);
            } else {
              done(false);
            }
          });
        }
      });
      if (this.currentAudio === audio) {
        this.currentAudio = null;
      }
    } catch {
      this.currentAudio = null;
      playedOk = false;
    } finally {
      if (clearSpeakingOnEnd && this.speakSeq === seq) {
        this.isSpeakingFlag = false;
        this.notify();
      }
    }
    return playedOk;
  }

  private async tryBackendThenFallback(
    text: string,
    voiceRole: VoiceRole,
    cacheKey: string,
    seq: number,
  ): Promise<void> {
    let audioUrl: string | undefined;
    try {
      const endpoint = getConfiguredTtsEndpoint();
      const resp = await fetch(endpoint, {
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

    await this.speakViaWebSpeechSync(text, voiceRole, seq, false);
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
