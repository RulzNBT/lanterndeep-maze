// Pure WebAudio synthesis: every sound is built from oscillators and
// filtered noise, so the game ships with no audio files at all. The
// context is created lazily on the first user interaction.
export function createSoundSynth() {
  let context = null;
  let masterGain = null;
  let ambienceStarted = false;
  let muted = false;

  function resume() {
    if (!context) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      context = new AudioCtor();
      masterGain = context.createGain();
      masterGain.gain.value = muted ? 0 : 0.9;
      masterGain.connect(context.destination);
    }
    if (context.state === 'suspended') {
      context.resume();
    }
    startAmbience();
  }

  function setMuted(value) {
    muted = value;
    if (masterGain && context) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.9, context.currentTime, 0.03);
    }
  }

  function tone(frequency, duration, type, volume, slideTo, delay) {
    if (!context || muted) return;
    const start = context.currentTime + (delay || 0);
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type || 'sine';
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo) {
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + duration);
    }
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(masterGain);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.05);
  }

  function noiseBurst(duration, volume, filterFrequency, delay) {
    if (!context || muted) return;
    const start = context.currentTime + (delay || 0);
    const sampleCount = Math.floor(context.sampleRate * duration);
    const buffer = context.createBuffer(1, sampleCount, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFrequency;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    source.start(start);
  }

  function startAmbience() {
    if (!context || ambienceStarted) return;
    ambienceStarted = true;
    const gain = context.createGain();
    gain.gain.value = 0.016;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;
    [55, 82.5, 110.3].forEach((frequency) => {
      const oscillator = context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      oscillator.connect(filter);
      oscillator.start();
    });
    filter.connect(gain);
    gain.connect(masterGain);
  }

  function playFootstep() {
    noiseBurst(0.07, 0.05, 420, 0);
  }

  function playKeyChime() {
    tone(1568, 0.22, 'sine', 0.12, null, 0);
    tone(2093, 0.3, 'sine', 0.1, null, 0.07);
    tone(2637, 0.36, 'triangle', 0.06, null, 0.14);
  }

  function playDoorCreak() {
    tone(140, 0.55, 'sawtooth', 0.035, 82, 0);
    noiseBurst(0.4, 0.03, 700, 0.05);
    tone(880, 0.09, 'square', 0.05, null, 0.5);
    tone(1320, 0.14, 'sine', 0.07, null, 0.58);
  }

  function playLockedThud() {
    tone(96, 0.16, 'sine', 0.14, 60, 0);
    noiseBurst(0.08, 0.05, 300, 0);
  }

  function playWispSting() {
    tone(1180, 0.32, 'sawtooth', 0.07, 240, 0);
    tone(590, 0.4, 'triangle', 0.09, 180, 0.02);
    noiseBurst(0.2, 0.06, 2600, 0);
  }

  function playOilGulp() {
    tone(420, 0.16, 'sine', 0.1, 640, 0);
    tone(520, 0.18, 'sine', 0.1, 820, 0.13);
    tone(660, 0.24, 'triangle', 0.08, 990, 0.26);
  }

  function playCompassPulse() {
    tone(1046, 0.5, 'sine', 0.08, 1568, 0);
    tone(2093, 0.6, 'sine', 0.045, 2637, 0.05);
  }

  function playChalkScratch() {
    noiseBurst(0.16, 0.07, 3400, 0);
    noiseBurst(0.12, 0.05, 2800, 0.1);
  }

  function playFinishFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((frequency, index) => {
      tone(frequency, 0.55, 'triangle', 0.11, null, index * 0.13);
      tone(frequency * 2, 0.4, 'sine', 0.04, null, index * 0.13);
    });
  }

  function playPortalWarp() {
    tone(392, 0.5, 'sine', 0.1, 1568, 0);
    tone(1568, 0.55, 'triangle', 0.07, 523, 0.12);
    tone(2093, 0.4, 'sine', 0.045, 2637, 0.2);
    noiseBurst(0.35, 0.035, 3200, 0);
  }

  function playRelicChime() {
    tone(1318.5, 0.34, 'triangle', 0.11, null, 0);
    tone(1760, 0.4, 'sine', 0.1, null, 0.09);
    tone(2637, 0.55, 'sine', 0.08, null, 0.18);
    tone(3520, 0.5, 'triangle', 0.04, null, 0.27);
  }

  function playStoneGrind() {
    // Low stone-on-stone: filtered rumble under a falling groan.
    noiseBurst(1.1, 0.09, 220, 0);
    noiseBurst(0.8, 0.05, 480, 0.15);
    tone(72, 1.2, 'sawtooth', 0.045, 48, 0);
    tone(144, 0.9, 'triangle', 0.03, 96, 0.1);
  }

  // A warm rising third: the lantern itself being rebuilt.
  function playUpgradeChime() {
    tone(659.25, 0.4, 'triangle', 0.1, null, 0);
    tone(987.77, 0.5, 'triangle', 0.1, null, 0.12);
    tone(1318.5, 0.65, 'sine', 0.07, null, 0.24);
  }

  function playButtonClick() {
    tone(740, 0.09, 'triangle', 0.08, 980, 0);
  }

  return {
    resume,
    setMuted,
    playFootstep,
    playKeyChime,
    playDoorCreak,
    playLockedThud,
    playWispSting,
    playOilGulp,
    playCompassPulse,
    playChalkScratch,
    playFinishFanfare,
    playPortalWarp,
    playRelicChime,
    playStoneGrind,
    playUpgradeChime,
    playButtonClick,
  };
}
