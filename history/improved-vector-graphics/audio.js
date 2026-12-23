"use strict";

(() => {
  const towerCues = {
    small: ["audio/towers/warden-a.ogg", "audio/towers/warden-b.ogg"],
    fast: ["audio/towers/gearshot-a.ogg", "audio/towers/gearshot-b.ogg"],
    tall: ["audio/towers/anvil-a.ogg", "audio/towers/anvil-b.ogg"],
    wide: ["audio/towers/furnace-a.ogg", "audio/towers/furnace-b.ogg"],
    ember: ["audio/towers/brewer-a.ogg", "audio/towers/brewer-b.ogg"],
  };
  const towerClipVolumes = {
    small: [0.12, 0.1],
    fast: [0.12, 0.05],
    tall: [0.12, 0.12],
    wide: [0.04, 0.12],
    ember: [0.065, 0.065],
  };
  const cues = {
    goblinSpawn: { group: "goblinSpawn", notes: [
      { type: "triangle", frequency: 190, endFrequency: 125, duration: 0.14, volume: 0.007 },
      { noise: true, filter: "bandpass", frequency: 650, duration: 0.1, volume: 0.005 },
    ] },
    goblinEscape: { group: "goblinEscape", notes: [
      { type: "triangle", frequency: 155, endFrequency: 220, duration: 0.17, volume: 0.008 },
      { noise: true, filter: "bandpass", frequency: 520, duration: 0.12, volume: 0.005 },
    ] },
    announcementSpin: { group: "spin", notes: [
      { noise: true, filter: "bandpass", frequency: 450, endFrequency: 1500, duration: 0.32, attack: 0.07, volume: 0.009 },
      { type: "sine", frequency: 180, endFrequency: 280, duration: 0.24, attack: 0.05, volume: 0.003 },
    ] },
    waveStart: { notes: [
      { type: "sawtooth", frequency: 147, duration: 0.42, attack: 0.07, volume: 0.011 },
      { type: "triangle", frequency: 220, offset: 0.13, duration: 0.38, attack: 0.06, volume: 0.014 },
      { type: "sine", frequency: 294, offset: 0.28, duration: 0.35, attack: 0.05, volume: 0.009 },
    ] },
    waveEnd: { notes: [
      { type: "sine", frequency: 440, endFrequency: 390, duration: 0.19, volume: 0.014 },
      { type: "triangle", frequency: 587, endFrequency: 520, offset: 0.13, duration: 0.2, volume: 0.009 },
    ] },
    gameOver: { notes: [
      { type: "sawtooth", frequency: 220, endFrequency: 130, duration: 0.5, attack: 0.04, volume: 0.01 },
      { type: "triangle", frequency: 165, endFrequency: 98, offset: 0.16, duration: 0.52, attack: 0.05, volume: 0.012 },
    ] },
    milestone: { notes: [
      { type: "triangle", frequency: 392, offset: 0, duration: 0.17, volume: 0.014 },
      { type: "triangle", frequency: 494, offset: 0.13, duration: 0.17, volume: 0.014 },
      { type: "triangle", frequency: 587, offset: 0.26, duration: 0.17, volume: 0.014 },
      { type: "sine", frequency: 784, offset: 0.39, duration: 0.3, volume: 0.016 },
    ] },
  };
  const groupIntervals = { goblinSpawn: 4000, goblinEscape: 250 };
  const masterGain = 32;
  const maxTowerClips = 6;
  const waveCries = [
    "audio/creatures/battlecry0.ogg",
    "audio/creatures/battlecry1.ogg",
    "audio/creatures/battlecry2.ogg",
  ];
  const deathCries = Array.from({ length: 15 }, (_, index) =>
    `audio/goblin-pain/slightscream-${String(index + 1).padStart(2, "0")}.flac`);

  class TowerDefenceAudio {
    constructor() {
      this.context = null;
      this.output = null;
      this.volumeOutput = null;
      this.noiseBuffer = null;
      this.unavailable = false;
      this.level = 1;
      this.sources = new Set();
      this.spinSources = new Set();
      this.generation = 0;
      this.spinGeneration = 0;
      this.lastPlayed = new Map();
      this.creatureClips = new Map();
      this.towerClips = new Map();
      this.towerVariants = new WeakMap();
      this.creatureGeneration = 0;
      this.creatureSeed = Math.floor(performance.now() * 1000) >>> 0;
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
      if (!event.isTrusted || this.level === 0) return;
      const context = this._getContext();
      if (!context || context.state !== "suspended") return;
      try {
        context.resume()?.catch(() => {});
      } catch {
        this.unavailable = true;
      }
    }

    _stopSources(sources) {
      sources.forEach((source) => {
        try {
          source.stop();
        } catch {
          this.unavailable = true;
        }
        this.sources.delete(source);
        this.spinSources.delete(source);
      });
    }

    _cancelSpin() {
      this.spinGeneration += 1;
      this._stopSources(this.spinSources);
    }

    stopCreatureClips() {
      this.creatureGeneration += 1;
      this.creatureClips.forEach((volume, clip) => clip.pause());
      this.creatureClips.clear();
    }

    setLevel(level) {
      if (![0, 0.5, 1].includes(level)) throw new RangeError("Invalid sound level");
      if (this.level === level) return;
      this.level = level;
      this.creatureClips.forEach((volume, clip) => { clip.volume = volume * level; });
      this.towerClips.forEach(({ volume }, clip) => { clip.volume = volume * level; });
      if (this.volumeOutput) {
        try {
          this.volumeOutput.gain.setValueAtTime(level, this.context.currentTime);
        } catch {
          this.unavailable = true;
        }
      }
      if (level === 0) {
        this.stopCreatureClips();
        this.stopTowerClips();
        this.generation += 1;
        this._cancelSpin();
        this._stopSources(this.sources);
      }
    }

    _getOutput(context) {
      if (!this.output) {
        this.output = context.createGain();
        this.output.gain.setValueAtTime(masterGain, context.currentTime);
        const limiter = context.createWaveShaper();
        const curve = new Float32Array(65537);
        for (let i = 0; i < curve.length; i += 1) {
          const sample = i * 2 / (curve.length - 1) - 1;
          const magnitude = Math.abs(sample);
          curve[i] = magnitude <= 0.7 ? sample
            : Math.sign(sample) * (0.7 + 0.25 * Math.sin((magnitude - 0.7) / 0.3 * Math.PI / 2));
        }
        limiter.curve = curve;
        this.volumeOutput = context.createGain();
        this.volumeOutput.gain.setValueAtTime(this.level, context.currentTime);
        this.output.connect(limiter);
        limiter.connect(this.volumeOutput);
        this.volumeOutput.connect(context.destination);
      }
      return this.output;
    }

    _getNoiseBuffer(context) {
      if (!this.noiseBuffer) {
        const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * 0.6), context.sampleRate);
        const samples = buffer.getChannelData(0);
        let seed = 2005;
        for (let i = 0; i < samples.length; i += 1) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          samples[i] = (seed / 4294967296) * 2 - 1;
        }
        this.noiseBuffer = buffer;
      }
      return this.noiseBuffer;
    }

    stopTowerClips(tower = null) {
      this.towerClips.forEach(({ owner }, clip) => {
        if (tower && owner !== tower) return;
        this.towerClips.delete(clip);
        clip.pause();
      });
    }

    resetTowerSounds() {
      this.stopTowerClips();
      this.towerVariants = new WeakMap();
    }

    forgetTower(tower) {
      this.stopTowerClips(tower);
      this.towerVariants.delete(tower);
    }

    playTower(tower) {
      const clips = towerCues[tower.type];
      if (!clips) throw new Error(`Missing sound for tower type: ${tower.type}`);
      const variant = this.towerVariants.get(tower) ?? 0;
      this.towerVariants.set(tower, 1 - variant);
      if (this.level === 0 || !this.context || this.unavailable) return;
      const url = clips[variant];
      const volume = towerClipVolumes[tower.type][variant];
      this.stopTowerClips(tower);
      if (this.towerClips.size >= maxTowerClips) {
        const oldest = this.towerClips.keys().next().value;
        this.towerClips.delete(oldest);
        oldest.pause();
      }
      let clip;
      try {
        clip = new Audio(url);
        clip.volume = volume * this.level;
        this.towerClips.set(clip, { owner: tower, volume });
        const reportFailure = (error) => {
          if (!this.towerClips.delete(clip)) return;
          console.warn(`Tower sound unavailable (${url}):`, error);
        };
        clip.addEventListener("ended", () => this.towerClips.delete(clip), { once: true });
        clip.addEventListener("error", () => reportFailure(clip.error), { once: true });
        Promise.resolve(clip.play()).then(() => {
          if (!this.towerClips.has(clip)) clip.pause();
        }, reportFailure);
      } catch (error) {
        if (clip) this.towerClips.delete(clip);
        console.warn(`Tower sound unavailable (${url}):`, error);
      }
    }

    _playCreatureClip(url, volume) {
      if (this.level === 0 || !this.context) return;
      const clip = new Audio(url);
      const generation = this.creatureGeneration;
      this.creatureClips.set(clip, volume);
      clip.volume = volume * this.level;
      let reported = false;
      const reportFailure = (error) => {
        if (reported || generation !== this.creatureGeneration) return;
        reported = true;
        this.creatureClips.delete(clip);
        console.warn(`Creature sound unavailable (${url}):`, error);
      };
      clip.addEventListener("ended", () => this.creatureClips.delete(clip), { once: true });
      clip.addEventListener("error", () => reportFailure(clip.error), { once: true });
      try {
        Promise.resolve(clip.play()).then(() => {
          if (generation !== this.creatureGeneration) clip.pause();
        }, reportFailure);
      } catch (error) {
        reportFailure(error);
      }
    }

    _playRandomCreatureClip(clips, volume) {
      if (this.level === 0 || !this.context) return;
      this.creatureSeed = (this.creatureSeed * 1664525 + 1013904223) >>> 0;
      const index = Math.floor(this.creatureSeed / 4294967296 * clips.length);
      this._playCreatureClip(clips[index], volume);
    }

    playWaveCry() {
      this._playRandomCreatureClip(waveCries, 1);
    }

    playGoblinDeath() {
      this._playRandomCreatureClip(deathCries, 0.2);
    }

    play(name, delay = 0) {
      const cue = cues[name];
      const isSpin = name === "announcementSpin";
      if (isSpin) this._cancelSpin();
      if (!cue || this.unavailable || this.level === 0 || !this.context) return;
      const now = performance.now();
      const interval = groupIntervals[cue.group];
      if (interval && now - (this.lastPlayed.get(cue.group) ?? -Infinity) < interval) return;
      if (interval) this.lastPlayed.set(cue.group, now);
      const context = this.context;
      const generation = this.generation;
      const spinGeneration = this.spinGeneration;

      const schedule = () => {
        if (this.level === 0 || generation !== this.generation) return;
        if (isSpin && (spinGeneration !== this.spinGeneration || performance.now() - now > 200)) return;
        if (context.state !== "running") return;
        const limit = interval ? 12 : 24;
        if (this.sources.size + cue.notes.length > limit) return;
        try {
          const output = this._getOutput(context);
          const baseTime = context.currentTime + delay;
          cue.notes.forEach((note) => {
            const source = note.noise ? context.createBufferSource() : context.createOscillator();
            const gain = context.createGain();
            const startTime = baseTime + (note.offset ?? 0);
            let frequency;
            if (note.noise) {
              source.buffer = this._getNoiseBuffer(context);
              const filter = context.createBiquadFilter();
              filter.type = note.filter;
              frequency = filter.frequency;
              source.connect(filter);
              filter.connect(gain);
            } else {
              source.type = note.type;
              frequency = source.frequency;
              source.connect(gain);
            }
            frequency.setValueAtTime(note.frequency, startTime);
            if (note.endFrequency) frequency.exponentialRampToValueAtTime(note.endFrequency, startTime + note.duration);
            gain.gain.setValueAtTime(0.0001, startTime);
            gain.gain.exponentialRampToValueAtTime(note.volume, startTime + (note.attack ?? 0.01));
            gain.gain.exponentialRampToValueAtTime(0.0001, startTime + note.duration);
            gain.connect(output);
            source.start(startTime);
            this.sources.add(source);
            if (isSpin) this.spinSources.add(source);
            source.onended = () => {
              this.sources.delete(source);
              this.spinSources.delete(source);
            };
            source.stop(startTime + note.duration + 0.01);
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

  const musicTracks = [
    "audio/music/celtic-impulse.mp3",
    "audio/music/angevin.mp3",
    "audio/music/the-descent.mp3",
  ];

  class TowerDefenceMusic {
    constructor(onStatus) {
      this.clip = document.createElement("audio");
      this.clip.loop = true;
      this.clip.preload = "none";
      this.onStatus = onStatus;
      this.mapIndex = null;
      this.requested = false;
      this.generation = 0;
    }

    update(mapIndex, level, enabled, inCutscene = false) {
      const source = musicTracks[mapIndex];
      if (!source) throw new RangeError("Missing map music");
      if (this.mapIndex !== mapIndex) {
        this.generation += 1;
        this.requested = false;
        this.clip.pause();
        this.mapIndex = mapIndex;
        this.clip.src = source;
        this.onStatus("");
      }
      this.clip.volume = level * (inCutscene ? 0.15 : 0.5);
      if (!enabled || level === 0) {
        if (level === 0) this.onStatus("");
        if (this.requested) {
          this.generation += 1;
          this.requested = false;
          this.clip.pause();
        }
        return;
      }
      if (this.requested) return;
      this.requested = true;
      const generation = ++this.generation;
      let reported = false;
      const reportFailure = (error) => {
        if (reported || generation !== this.generation) return;
        reported = true;
        this.requested = false;
        console.warn("Background music unavailable:", error);
        this.onStatus(error?.name === "NotAllowedError"
          ? "Music blocked by the browser; toggle sound to retry."
          : "Background music unavailable.");
      };
      this.onStatus("");
      this.clip.onerror = () => reportFailure(this.clip.error);
      try {
        Promise.resolve(this.clip.play()).then(() => {
          if (generation !== this.generation && !this.requested) this.clip.pause();
        }, reportFailure);
      } catch (error) {
        reportFailure(error);
      }
    }
  }

  window.TowerDefenceAudio = TowerDefenceAudio;
  window.TowerDefenceMusic = TowerDefenceMusic;
})();
