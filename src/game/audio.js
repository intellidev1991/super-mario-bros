// Retro Web Audio API Synthesizer for Super Mario Bros. 2D
// Reliable cross-browser unlock on first user gesture + master GainNode + clear retro volumes

class SoundManager {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicEnabled = true;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmTheme = 'overworld';
    this.bgmVariant = 'day';
    this.bgmPlaying = false;
    this.unlocked = false;

    this._installAutoUnlock();
  }

  _installAutoUnlock() {
    const unlock = () => {
      this.ensureContext(true);
      if (this.unlocked && this.bgmPlaying && !this.muted && this.musicEnabled && this.bgmTimer === null) {
        this._startBgmLoop();
      }
    };
    ['pointerdown', 'touchstart', 'mousedown', 'keydown', 'click'].forEach((evt) => {
      window.addEventListener(evt, unlock, { passive: true });
    });
  }

  ensureContext(isGesture = false) {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.75;
      this.master.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().then(() => {
        if (this.ctx.state === 'running') {
          this.unlocked = true;
        }
      }).catch(() => {});
    } else if (this.ctx.state === 'running') {
      this.unlocked = true;
    }

    // iOS/Safari silent buffer unlock trick on gesture
    if (isGesture && this.ctx && !this.unlocked) {
      try {
        const buffer = this.ctx.createBuffer(1, 1, 22050);
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(this.master);
        src.start(0);
      } catch {
        // ignore
      }
    }

    return this.ctx;
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.master) {
      this.master.gain.value = this.muted ? 0 : 0.75;
    }
    if (this.muted) {
      this._clearBgmTimer();
    } else if (this.bgmPlaying && this.musicEnabled) {
      this.ensureContext(true);
      this._startBgmLoop();
    }
  }

  /** Music-only switch: sound effects keep working while the BGM is off. */
  setMusicEnabled(on) {
    this.musicEnabled = !!on;
    if (this.musicEnabled === false) {
      this._clearBgmTimer();
    } else if (this.bgmPlaying && !this.muted) {
      this.ensureContext(true);
      this._startBgmLoop();
    }
  }

  toggleMusic() {
    this.setMusicEnabled(!this.musicEnabled);
    return this.musicEnabled;
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  tone(freq, duration, type = 'square', volume = 0.16, delay = 0, slideTo = null) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.master);

    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  playJump(isBig = false) {
    if (isBig) {
      this.tone(185, 0.2, 'square', 0.16, 0, 560);
    } else {
      this.tone(280, 0.18, 'square', 0.15, 0, 740);
    }
  }

  playCoin() {
    this.tone(988, 0.07, 'square', 0.16, 0);
    this.tone(1319, 0.22, 'square', 0.15, 0.07);
  }

  playStarCoin() {
    this.tone(784, 0.08, 'square', 0.15, 0);
    this.tone(1046, 0.08, 'square', 0.15, 0.07);
    this.tone(1319, 0.09, 'square', 0.15, 0.14);
    this.tone(1568, 0.26, 'square', 0.15, 0.22);
  }

  playStomp() {
    this.tone(440, 0.09, 'square', 0.18, 0, 120);
    this.tone(200, 0.09, 'triangle', 0.16, 0.04, 80);
  }

  playBump() {
    this.tone(150, 0.09, 'triangle', 0.22, 0, 68);
  }

  playBreak() {
    this.tone(220, 0.07, 'sawtooth', 0.19, 0, 70);
    this.tone(140, 0.09, 'square', 0.16, 0.04, 52);
  }

  playPowerUpAppear() {
    [330, 440, 554, 659].forEach((f, i) => {
      this.tone(f, 0.08, 'triangle', 0.16, i * 0.055);
    });
  }

  playPowerUp() {
    [523, 659, 784, 1046, 784, 1046, 1319].forEach((f, i) => {
      this.tone(f, 0.09, 'square', 0.14, i * 0.055);
    });
  }

  playHurt() {
    this.tone(360, 0.12, 'sawtooth', 0.2, 0, 140);
    this.tone(220, 0.16, 'sawtooth', 0.18, 0.1, 88);
  }

  playDeath() {
    this.stopBGM();
    [523, 494, 466, 440, 392, 330, 262].forEach((f, i) => {
      this.tone(f, 0.12, 'square', 0.16, i * 0.085);
    });
  }

  playCheckpoint() {
    this.tone(587, 0.09, 'square', 0.15, 0);
    this.tone(880, 0.2, 'square', 0.15, 0.09);
  }

  playFlagpole() {
    this.stopBGM();
    const notes = [392, 523, 659, 784, 1046, 784, 1046];
    notes.forEach((f, i) => {
      this.tone(f, i === notes.length - 1 ? 0.35 : 0.11, 'square', 0.15, i * 0.1);
    });
  }

  playSelect() {
    this.tone(660, 0.06, 'triangle', 0.14, 0, 880);
  }

  playEggCrack(stage = 1) {
    const base = 240 + stage * 80;
    this.tone(base, 0.06, 'sawtooth', 0.19, 0, base * 1.3);
    this.tone(base * 0.7, 0.09, 'square', 0.14, 0.05, 110);
  }

  playEggHatch() {
    [392, 523, 659, 784, 1046, 1319].forEach((f, i) => {
      this.tone(f, 0.1, 'square', 0.16, i * 0.055);
    });
  }

  playThrowBullet() {
    this.tone(520, 0.08, 'square', 0.16, 0, 260);
    this.tone(360, 0.06, 'triangle', 0.12, 0.04, 180);
  }

  playSplash() {
    this.tone(520, 0.09, 'sine', 0.12, 0, 180);
    this.tone(300, 0.12, 'triangle', 0.09, 0.04, 120);
  }

  playThunder() {
    this.tone(74, 0.5, 'sawtooth', 0.1, 0, 42);
    this.tone(52, 0.7, 'triangle', 0.12, 0.12, 30);
  }

  _clearBgmTimer() {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  _startBgmLoop() {
    this._clearBgmTimer();
    const melodies = {
      overworld: [
        659, 0, 659, 0, 0, 659, 0, 523,
        659, 0, 784, 0, 0, 0, 392, 0,
        523, 0, 0, 392, 0, 0, 330, 0,
        440, 0, 494, 0, 466, 440, 0, 392
      ],
      underground: [
        262, 523, 220, 440, 233, 466, 0, 0,
        262, 523, 220, 440, 233, 466, 0, 0,
        175, 349, 147, 294, 156, 311, 0, 0,
        175, 349, 147, 294, 156, 311, 0, 0
      ],
      sky: [
        587, 740, 880, 0, 740, 880, 1175, 0,
        988, 880, 740, 0, 659, 740, 880, 0,
        523, 659, 784, 0, 659, 784, 1046, 0,
        988, 880, 784, 659, 587, 0, 0, 0
      ],
      castle: [
        196, 233, 262, 233, 196, 175, 196, 0,
        220, 262, 294, 262, 220, 196, 220, 0,
        175, 208, 233, 208, 175, 156, 175, 0,
        147, 175, 220, 175, 196, 0, 0, 0
      ]
    };

    const bassLine = {
      overworld: [131, 0, 196, 0, 165, 0, 196, 0, 175, 0, 196, 0, 131, 0, 147, 0],
      underground: [131, 0, 0, 0, 110, 0, 0, 0, 117, 0, 0, 0, 98, 0, 0, 0],
      sky: [147, 0, 220, 0, 196, 0, 220, 0, 165, 0, 196, 0, 147, 0, 196, 0],
      castle: [98, 0, 98, 0, 110, 0, 110, 0, 87, 0, 87, 0, 98, 0, 98, 0]
    };

    const seq = melodies[this.bgmTheme] || melodies.overworld;
    const bass = bassLine[this.bgmTheme] || bassLine.overworld;
    let tempo = this.bgmTheme === 'castle' ? 185 : this.bgmTheme === 'underground' ? 195 : 158;
    // Season / weather variants: night is slower and lower, rain is a touch slower
    let pitch = 1;
    if (this.bgmVariant === 'night') {
      tempo *= 0.84;
      pitch = 0.89;
    } else if (this.bgmVariant === 'rain') {
      tempo *= 0.93;
      pitch = 0.94;
    }

    this.bgmTimer = window.setInterval(() => {
      if (this.muted || !this.bgmPlaying || !this.musicEnabled) return;
      const step = this.bgmStep;
      const note = seq[step % seq.length];
      const bNote = bass[step % bass.length];
      if (note > 0) {
        this.tone(note * pitch, 0.12, 'triangle', 0.085);
      }
      if (bNote > 0) {
        this.tone(bNote * pitch, 0.14, 'square', 0.032);
      }
      this.bgmStep += 1;
    }, tempo);
  }

  startBGM(theme = 'overworld', variant = 'day') {
    this.bgmTheme = theme;
    this.bgmVariant = variant;
    this.bgmPlaying = true;
    this.bgmStep = 0;
    if (this.muted || !this.musicEnabled) return;
    this.ensureContext();
    this._startBgmLoop();
  }

  stopBGM() {
    this.bgmPlaying = false;
    this._clearBgmTimer();
  }
}

export const sound = new SoundManager();
