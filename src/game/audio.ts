import type { AnimalDef, AnimalId } from './animalsData';

export const VICTORY_VOICE_TEXT = 'Osonong kopio! Noihum nu ngawi tongotayam!';
export const MISSION_VOICE_TEXT = 'Ihumo’ hopod, tayam, id kinoyonon diti.';

export function getSpokenWord(kadazan: string): string {
  return kadazan.replace(/'/g, '’').trim();
}

export function formatPromptVoice(animal: Pick<AnimalDef, 'kadazan'>): string {
  return `Ihumo’ ${getSpokenWord(animal.kadazan)}`;
}

export function formatMissionVoice(firstTarget?: Pick<AnimalDef, 'kadazan'> | null): string {
  if (firstTarget) {
    return `${MISSION_VOICE_TEXT} ${formatPromptVoice(firstTarget)}`;
  }
  return MISSION_VOICE_TEXT;
}

export function formatCorrectVoice(
  animal: Pick<AnimalDef, 'kadazan'>,
  nextTarget: Pick<AnimalDef, 'kadazan'> | null,
): string {
  const foundWord = getSpokenWord(animal.kadazan);
  if (nextTarget) {
    const nextWord = getSpokenWord(nextTarget.kadazan);
    return `Otopot! Iti ${foundWord}. Dondoh ihumo’ ${nextWord}`;
  }
  return `Otopot! Iti ${foundWord}`;
}

export function formatWrongVoice(
  clicked: Pick<AnimalDef, 'kadazan'>,
  target: Pick<AnimalDef, 'kadazan'> | null,
): string {
  const clickedWord = getSpokenWord(clicked.kadazan);
  const targetWord = target ? getSpokenWord(target.kadazan) : '';
  if (targetWord) {
    return `Okon, iti ${clickedWord}. Ihumo’ ${targetWord}`;
  }
  return `Okon, iti ${clickedWord}`;
}

export interface VoiceLike {
  lang: string;
  name?: string;
  default?: boolean;
}

export function pickIndonesianVoice<T extends VoiceLike>(voices: readonly T[]): T | null {
  const norm = (lang: string) => lang.toLowerCase().replace(/_/g, '-');
  const exact = voices.find((v) => norm(v.lang) === 'id-id');
  if (exact) return exact;
  const prefix = voices.find((v) => norm(v.lang).startsWith('id'));
  if (prefix) return prefix;
  const byName = voices.find((v) => (v.name ?? '').toLowerCase().includes('indonesia'));
  return byName ?? null;
}

export function pickBestSpeechVoice<T extends VoiceLike>(voices: readonly T[]): T | null {
  const idVoice = pickIndonesianVoice(voices);
  if (idVoice) return idVoice;

  const norm = (lang: string) => lang.toLowerCase().replace(/_/g, '-');
  const msExact = voices.find((v) => norm(v.lang) === 'ms-my');
  if (msExact) return msExact;
  const msPrefix = voices.find((v) => norm(v.lang).startsWith('ms'));
  if (msPrefix) return msPrefix;
  const msName = voices.find((v) => (v.name ?? '').toLowerCase().includes('malay'));
  if (msName) return msName;

  const defaultVoice = voices.find((v) => v.default);
  return defaultVoice ?? voices[0] ?? null;
}

export interface UtteranceConfig {
  lang?: string;
  voice: VoiceLike | null;
}

export function isAppleMobileDevice(userAgent = '', platform = '', maxTouchPoints = 0): boolean {
  const ua = userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(ua) || (platform === 'MacIntel' && maxTouchPoints > 1);
}

export function resolveUtteranceConfig<T extends VoiceLike>(
  voices: readonly T[],
  isIOS: boolean,
  navigatorLang = 'en-US',
): { voice: T | null; lang?: string } {
  const bestVoice = pickBestSpeechVoice(voices);
  if (bestVoice) {
    return {
      voice: bestVoice,
      lang: bestVoice.lang.replace(/_/g, '-'),
    };
  }
  if (isIOS) {
    // On iOS Safari, forcing 'id-ID' when no Indonesian voice pack is downloaded causes silent failure.
    // Using the device's default locale guarantees audible speech even before getVoices() finishes loading.
    return {
      voice: null,
      lang: navigatorLang ? navigatorLang.replace(/_/g, '-') : undefined,
    };
  }
  return {
    voice: null,
    lang: 'id-ID',
  };
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private audioUnlocked = false;
  private speechWarmedUp = false;
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private activeUtterances = new Set<SpeechSynthesisUtterance>();

  constructor() {
    if (typeof window === 'undefined') return;

    // Bind global first-gesture unlocker (click/touchend are required by iOS Safari speech & audio)
    const onFirstGesture = () => {
      this.unlock();
      window.removeEventListener('touchend', onFirstGesture, true);
      window.removeEventListener('pointerup', onFirstGesture, true);
      window.removeEventListener('click', onFirstGesture, true);
    };
    window.addEventListener('touchend', onFirstGesture, { capture: true, passive: true });
    window.addEventListener('pointerup', onFirstGesture, { capture: true, passive: true });
    window.addEventListener('click', onFirstGesture, { capture: true, passive: true });

    if ('speechSynthesis' in window) {
      try {
        this.cachedVoices = window.speechSynthesis.getVoices();
        window.speechSynthesis.addEventListener?.('voiceschanged', () => {
          this.cachedVoices = window.speechSynthesis.getVoices();
        });
      } catch {
        // Ignore restricted speechSynthesis implementations
      }
    }
  }

  /**
   * Unlocks Web Audio & iOS AudioSession ('playback') synchronously inside a user gesture.
   * Note: Do NOT queue a dummy SpeechSynthesisUtterance here, because setting pending=true
   * can interfere with a synchronous real speak() inside the same Start button tap.
   */
  unlock() {
    if (typeof window === 'undefined') return;

    try {
      const navWithSession = navigator as Navigator & { audioSession?: { type: string } };
      if (navWithSession.audioSession && navWithSession.audioSession.type !== 'playback') {
        navWithSession.audioSession.type = 'playback';
      }
    } catch {
      // Ignore if audioSession is unsupported
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state !== 'running') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.audioUnlocked) {
        try {
          const buffer = this.ctx.createBuffer(1, 1, 22050);
          const source = this.ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(this.ctx.destination);
          source.start(0);
          this.audioUnlocked = true;
        } catch {
          // Ignore unlock failure
        }
      }
    }

    if ('speechSynthesis' in window) {
      try {
        const synth = window.speechSynthesis;
        const voices = synth.getVoices();
        if (voices.length > 0) {
          this.cachedVoices = voices;
        }
      } catch {
        // Ignore
      }
    }
  }

  /**
   * Warms up iOS speechSynthesis during silent navigation taps (e.g., tapping the ground
   * to walk toward an animal) so deferred arrival voice-over inside requestAnimationFrame works.
   */
  warmUpSpeechFromSilentGesture() {
    if (this.muted || this.speechWarmedUp || typeof window === 'undefined') return;
    this.unlock();
    if (!('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      if (synth.speaking || synth.pending) {
        this.speechWarmedUp = true;
        return;
      }
      const primer = new SpeechSynthesisUtterance('');
      primer.volume = 0;
      synth.speak(primer);
      this.speechWarmedUp = true;
    } catch {
      // Ignore speech primer errors
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        this.activeUtterances.clear();
      } catch {
        // Ignore speech synthesis errors in restricted environments
      }
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.14, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  playClick() {
    this.playTone(540, 0.08, 'triangle', 0.1);
  }

  playStep() {
    const pitch = 150 + (Math.random() - 0.5) * 28;
    this.playTone(pitch, 0.055, 'sine', 0.045);
  }

  playCorrect() {
    this.playTone(523.25, 0.14, 'triangle', 0.15, 0);
    this.playTone(659.25, 0.14, 'triangle', 0.15, 0.08);
    this.playTone(783.99, 0.22, 'triangle', 0.16, 0.16);
    this.playTone(1046.5, 0.3, 'sine', 0.14, 0.24);
  }

  playWrong() {
    this.playTone(280, 0.14, 'triangle', 0.12, 0);
    this.playTone(220, 0.2, 'triangle', 0.12, 0.1);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.11, 0.22, 0.34, 0.5, 0.64];
    notes.forEach((n, idx) => {
      this.playTone(n, idx === notes.length - 1 ? 0.55 : 0.16, 'triangle', 0.16, times[idx]);
    });
  }

  playAnimalChirp(id: AnimalId) {
    switch (id) {
      case 'tingau':
        this.playTone(660, 0.14, 'sine', 0.09, 0);
        this.playTone(540, 0.2, 'sine', 0.08, 0.1);
        break;
      case 'tasu':
        this.playTone(240, 0.09, 'sawtooth', 0.06, 0);
        this.playTone(300, 0.12, 'sawtooth', 0.06, 0.12);
        break;
      case 'tombolog':
        this.playTone(1250, 0.08, 'sine', 0.07, 0);
        this.playTone(1480, 0.09, 'sine', 0.07, 0.09);
        this.playTone(1360, 0.1, 'sine', 0.07, 0.18);
        break;
      case 'sada':
        this.playTone(420, 0.07, 'sine', 0.07, 0);
        this.playTone(680, 0.09, 'sine', 0.07, 0.07);
        break;
      case 'labit':
        this.playTone(720, 0.07, 'triangle', 0.08, 0);
        this.playTone(860, 0.08, 'triangle', 0.08, 0.08);
        break;
      case 'godingan':
        this.playTone(185, 0.22, 'sawtooth', 0.07, 0);
        this.playTone(260, 0.26, 'triangle', 0.08, 0.12);
        break;
      case 'mondou':
        this.playTone(145, 0.28, 'sawtooth', 0.07, 0);
        this.playTone(120, 0.24, 'triangle', 0.07, 0.15);
        break;
      case 'kara':
        this.playTone(580, 0.08, 'triangle', 0.08, 0);
        this.playTone(740, 0.08, 'triangle', 0.08, 0.09);
        break;
      case 'sapi':
        this.playTone(155, 0.36, 'triangle', 0.09, 0);
        break;
      case 'manuk':
        this.playTone(480, 0.07, 'square', 0.04, 0);
        this.playTone(560, 0.07, 'square', 0.04, 0.08);
        this.playTone(640, 0.1, 'square', 0.04, 0.16);
        break;
    }
  }

  speakIndonesian(text: string, rate = 0.88) {
    if (this.muted || typeof window === 'undefined') return;
    if (!('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      const isIOS = isAppleMobileDevice(
        navigator.userAgent,
        navigator.platform,
        navigator.maxTouchPoints,
      );

      // Avoid calling synth.cancel() immediately before speak() on iOS WebKit,
      // because Safari asynchronously cancels the newly queued utterance in the same tick.
      if (!isIOS && (synth.speaking || synth.pending)) {
        synth.cancel();
        this.activeUtterances.clear();
      }

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = rate;
      utterance.pitch = 1.05;
      utterance.volume = 1;

      const liveVoices = synth.getVoices();
      const voices = liveVoices.length > 0 ? liveVoices : this.cachedVoices;
      if (voices.length > 0) {
        this.cachedVoices = voices;
      }

      const config = resolveUtteranceConfig(voices, isIOS, navigator.language);
      if (config.voice) {
        utterance.voice = config.voice;
      }
      if (config.lang) {
        utterance.lang = config.lang;
      }

      this.activeUtterances.add(utterance);
      let retriedFallback = false;
      utterance.onend = () => {
        this.speechWarmedUp = true;
        this.activeUtterances.delete(utterance);
      };
      utterance.onerror = () => {
        this.activeUtterances.delete(utterance);
        // Retry once with bare default utterance if locale-specific voice failed on iOS/mobile
        if (!retriedFallback && (utterance.voice !== null || utterance.lang === 'id-ID')) {
          retriedFallback = true;
          try {
            const fallback = new SpeechSynthesisUtterance(text);
            fallback.rate = rate;
            fallback.pitch = 1.05;
            fallback.volume = 1;
            this.activeUtterances.add(fallback);
            fallback.onend = () => this.activeUtterances.delete(fallback);
            fallback.onerror = () => this.activeUtterances.delete(fallback);
            synth.speak(fallback);
          } catch {
            // Ignore fallback errors
          }
        }
      };

      if (synth.paused) {
        synth.resume();
      }
      synth.speak(utterance);
      this.speechWarmedUp = true;
    } catch {
      // Safe fallback when speech synthesis is unavailable
    }
  }

  speakKadazandusun(animal: AnimalDef) {
    if (this.muted || typeof window === 'undefined') return;
    this.unlock();
    this.playAnimalChirp(animal.id);
    this.speakIndonesian(getSpokenWord(animal.kadazan), 0.85);
  }

  speakMissionIntro(firstTarget?: AnimalDef | null) {
    if (this.muted || typeof window === 'undefined') return;
    this.unlock();
    this.speakIndonesian(formatMissionVoice(firstTarget), 0.86);
  }

  speakTargetPrompt(animal: AnimalDef) {
    if (this.muted || typeof window === 'undefined') return;
    this.unlock();
    this.playAnimalChirp(animal.id);
    this.speakIndonesian(formatPromptVoice(animal), 0.86);
  }

  speakCorrect(animal: AnimalDef, nextTarget: AnimalDef | null) {
    if (this.muted || typeof window === 'undefined') return;
    this.unlock();
    this.speakIndonesian(formatCorrectVoice(animal, nextTarget), 0.88);
  }

  speakWrong(clicked: AnimalDef, target: AnimalDef | null) {
    if (this.muted || typeof window === 'undefined') return;
    this.unlock();
    this.speakIndonesian(formatWrongVoice(clicked, target), 0.88);
  }

  speakVictory() {
    if (this.muted || typeof window === 'undefined') return;
    this.unlock();
    this.speakIndonesian(VICTORY_VOICE_TEXT, 0.9);
  }
}

export const soundEngine = new SoundEngine();
