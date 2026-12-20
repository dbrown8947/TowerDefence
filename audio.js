"use strict";

(() => {
  const audioSequences = {
    towerFire: [{ frequency: 760, offset: 0, duration: 0.035, volume: 0.008, type: "triangle" }],
    announcementSpin: [{ frequency: 280, endFrequency: 760, offset: 0, duration: 0.32, volume: 0.012, type: "sine" }],
    waveStart: [
      { frequency: 440, offset: 0, duration: 0.1, volume: 0.035, type: "sine" },
      { frequency: 660, offset: 0.1, duration: 0.13, volume: 0.035, type: "sine" },
    ],
    waveEnd: [
      { frequency: 587, offset: 0, duration: 0.12, volume: 0.035, type: "sine" },
      { frequency: 440, offset: 0.11, duration: 0.16, volume: 0.035, type: "sine" },
    ],
    milestone: [
      { frequency: 523, offset: 0, duration: 0.12, volume: 0.04, type: "triangle" },
      { frequency: 659, offset: 0.1, duration: 0.12, volume: 0.04, type: "triangle" },
      { frequency: 784, offset: 0.2, duration: 0.12, volume: 0.04, type: "triangle" },
      { frequency: 1047, offset: 0.3, duration: 0.22, volume: 0.04, type: "triangle" },
    ],
  };

  class TowerDefenceAudio {
    constructor() {
      this.context = null;
      this.unavailable = false;
      this.lastTowerFireSoundAt = -Infinity;
      this.spinSources = new Set();
      this.spinGeneration = 0;
    }

    _getContext() {
      if (this.context || this.unavailable) return this.context;
      const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
      if (typeof AudioContextConstructor !== "function") {
        this.unavailable = true;
        return null;
      }
      try {
        this.context = new AudioContextConstructor();
      } catch {
        this.unavailable = true;
      }
      return this.context;
    }

    unlock(event) {
      if (!event.isTrusted) return;
      const context = this._getContext();
      if (!context || context.state !== "suspended") return;
      try {
        context.resume()?.catch(() => {});
      } catch {
        this.unavailable = true;
      }
    }

    _cancelSpin() {
      this.spinGeneration += 1;
      this.spinSources.forEach((oscillator) => {
        try {
          oscillator.stop();
        } catch {
          this.unavailable = true;
        }
      });
      this.spinSources.clear();
    }

    play(name, delay = 0) {
      const sequence = audioSequences[name];
      const isSpin = name === "announcementSpin";
      if (isSpin) this._cancelSpin();
      if (!sequence || this.unavailable) return;
      if (name === "towerFire") {
        const now = performance.now();
        if (now - this.lastTowerFireSoundAt < 110) return;
        this.lastTowerFireSoundAt = now;
      }
      const context = this.context;
      if (!context) return;
      const generation = this.spinGeneration;
      const requestedAt = performance.now();

      const schedule = () => {
        if (isSpin && (generation !== this.spinGeneration || performance.now() - requestedAt > 200)) return;
        if (context.state !== "running") return;
        try {
          const baseTime = context.currentTime + delay;
          sequence.forEach((note) => {
            const oscillator = context.createOscillator();
            const gain = context.createGain();
            const startTime = baseTime + note.offset;
            oscillator.type = note.type;
            oscillator.frequency.setValueAtTime(note.frequency, startTime);
            if (note.endFrequency) oscillator.frequency.exponentialRampToValueAtTime(note.endFrequency, startTime + note.duration);
            gain.gain.setValueAtTime(0.0001, startTime);
            gain.gain.exponentialRampToValueAtTime(note.volume, startTime + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0001, startTime + note.duration);
            oscillator.connect(gain);
            gain.connect(context.destination);
            if (isSpin) {
              this.spinSources.add(oscillator);
              oscillator.onended = () => this.spinSources.delete(oscillator);
            }
            oscillator.start(startTime);
            oscillator.stop(startTime + note.duration + 0.01);
          });
        } catch {
          this.unavailable = true;
        }
      };

      if (context.state === "running") {
        schedule();
        return;
      }
      try {
        context.resume()?.then(schedule, () => {});
      } catch {
        this.unavailable = true;
      }
    }
  }

  window.TowerDefenceAudio = TowerDefenceAudio;
})();
