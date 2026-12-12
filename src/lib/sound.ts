let audioCtx: AudioContext | null = null;
let soundMuted = false;

export function setSoundMuted(muted: boolean) {
  soundMuted = muted;
}

export function isSoundMuted(): boolean {
  return soundMuted;
}

export function playTone(freq: number, durationMs = 90, type: OscillatorType = 'sine', volume = 0.06) {
  if (soundMuted || typeof window === 'undefined') return;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + durationMs / 1000);
  } catch {
    // Ignore audio errors when autoplay blocked
  }
}

export function playSuccessChime() {
  playTone(523.25, 110, 'triangle', 0.07);
  setTimeout(() => playTone(659.25, 120, 'triangle', 0.07), 90);
  setTimeout(() => playTone(783.99, 180, 'triangle', 0.08), 180);
}

export function playErrorTone() {
  playTone(220, 120, 'triangle', 0.055);
  setTimeout(() => playTone(165, 160, 'triangle', 0.05), 100);
}
