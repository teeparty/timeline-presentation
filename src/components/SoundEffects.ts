// Web Audio chime synthesizer to avoid external assets and keep the application zero-dependency.

let audioCtx: AudioContext | null = null;

function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

/**
 * Play a high-quality physical bell or chime chime.
 * Synthesizes a beautiful resonant metallic strike with natural decaying harmonics.
 */
export function playBellChime() {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;

    // We can synthesize a physical strike by combining multiple sinusoids (harmonic partials)
    // ratios for a high-quality church or school bell:
    // f0 (fundamental), 1.2*f0, 1.5*f0, 2.0*f0, 2.5*f0, 2.6*f0
    const fundamentalFrequency = 440; // A4 chord
    const partials = [1.0, 1.2, 1.5, 2.0, 2.5, 2.6];
    const amplitudes = [0.5, 0.4, 0.35, 0.25, 0.15, 0.1];
    const decayTimes = [2.0, 1.6, 1.2, 0.8, 0.6, 0.4]; // Higher partials decay faster

    // Master gain node
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0, now);
    masterGain.gain.linearRampToValueAtTime(0.6, now + 0.005); // Rapid strike peak
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.5); // Warm decaying tail
    masterGain.connect(ctx.destination);

    partials.forEach((ratio, index) => {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(fundamentalFrequency * ratio, now);

      // Random slight detuning detuning to sound more organic
      osc.detune.setValueAtTime((Math.random() - 0.5) * 8, now);

      // Partial amplitude envelope
      gainNode.gain.setValueAtTime(amplitudes[index], now);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + decayTimes[index]);

      osc.connect(gainNode);
      gainNode.connect(masterGain);

      osc.start(now);
      osc.stop(now + 3.0);
    });
  } catch (error) {
    console.warn('Audio Chime failed or was blocked by browser autoplay policy:', error);
  }
}

/**
 * Text-to-Speech synthesis announcer for mimicking TeeTime voice alerts.
 */
export function speakText(text: string, rate: number = 0.7, voiceURI?: string) {
  try {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;

    // Cancel dynamic speaking to avoid backlog delays
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = rate;

    // Optional custom voice selection matching TeeTime voice choices
    if (voiceURI) {
      const voices = window.speechSynthesis.getVoices();
      const matched = voices.find(v => v.voiceURI === voiceURI);
      if (matched) {
        utterance.voice = matched;
      }
    }

    window.speechSynthesis.speak(utterance);
  } catch (error) {
    console.warn('Speech Synthesis failed or was blocked by user permissions:', error);
  }
}

/**
 * Play a gentle, dual-tone alert chime (e.g. at transition or sub-timer milestone).
 */
export function playSubtimerChime() {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc1.frequency.setValueAtTime(523.25, now); // C5
    osc2.frequency.setValueAtTime(659.25, now); // E5

    osc1.frequency.exponentialRampToValueAtTime(783.99, now + 0.3); // Arpeggiate to G5
    osc2.frequency.exponentialRampToValueAtTime(987.77, now + 0.35); // Arpeggiate to B5

    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(0.3, now + 0.05);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);

    osc1.connect(gainNode);
    osc2.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc1.start(now);
    osc1.stop(now + 0.8);
    osc2.start(now);
    osc2.stop(now + 0.82);
  } catch (error) {
    console.warn('Audio Chime failed or was blocked:', error);
  }
}

/**
 * Play a distinctive passing gap transition chime.
 */
export function playTransitionChime() {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(329.63, now); // E4
    osc1.frequency.exponentialRampToValueAtTime(440.00, now + 0.3); // Glide to A4

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(392.00, now); // G4
    osc2.frequency.exponentialRampToValueAtTime(523.25, now + 0.35); // Glide to C5

    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(0.3, now + 0.05);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);

    osc1.connect(gainNode);
    osc2.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc1.start(now);
    osc1.stop(now + 0.9);
    osc2.start(now);
    osc2.stop(now + 0.92);
  } catch (error) {
    console.warn('Transition Chime failed or was blocked:', error);
  }
}

/**
 * Stop any active synthesized chimes and speech synthesis.
 */
export function stopAllAlarmsAndVoices() {
  try {
    if (typeof window !== "undefined") {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    }
    if (audioCtx && audioCtx.state !== 'closed') {
      audioCtx.close().then(() => {
        audioCtx = null;
      }).catch(() => {
        audioCtx = null;
      });
    }
  } catch (err) {
    console.warn("Failed to stop all alarms and voices cleanly:", err);
  }
}


