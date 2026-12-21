import functools
import http.server
import threading
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]


class AudioTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.playwright = sync_playwright().start()
        cls.browser = cls.playwright.chromium.launch()

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.playwright.stop()

    def setUp(self):
        self.page = self.browser.new_page()
        self.page.add_script_tag(path=str(ROOT / "audio.js"))
        self.page.evaluate("""() => {
          function parameter() {
            return {
              values: [],
              setValueAtTime(value, time) { this.values.push(["set", value, time]); },
              exponentialRampToValueAtTime(value, time) { this.values.push(["ramp", value, time]); },
            };
          }
          window.makeContext = () => ({
            state: "running", currentTime: 10, sampleRate: 44100, destination: {},
            sources: [], filters: [], gains: [],
            makeSource(kind) {
              const source = {
                kind, frequency: parameter(), stops: [], connections: [],
                connect(node) { this.connections.push(node); },
                start(time) { this.started = time; },
                stop(time) { this.stops.push(time ?? null); },
              };
              this.sources.push(source);
              return source;
            },
            createOscillator() { return this.makeSource("oscillator"); },
            createBufferSource() { return this.makeSource("noise"); },
            createBuffer(channels, length) { return {getChannelData: () => new Float32Array(length)}; },
            createBiquadFilter() {
              const filter = {frequency: parameter(), connect() {}};
              this.filters.push(filter);
              return filter;
            },
            createGain() {
              const gain = {gain: parameter(), connect() {}};
              this.gains.push(gain);
              return gain;
            },
            createWaveShaper() { return {connect() {}}; },
          });
        }""")

    def tearDown(self):
        self.page.close()

    def test_wave_creature_calls_respect_unlock_volume_mute_and_reset(self):
        result = self.page.evaluate("""async () => {
          const NativeAudio = window.Audio, warnings = console.warn, clips = [], errors = [];
          window.Audio = class {
            constructor(url) { this.url = url; this.listeners = {}; this.pauses = 0; clips.push(this); }
            addEventListener(name, callback) { this.listeners[name] = callback; }
            play() { return new Promise((resolve, reject) => { this.resolve = resolve; this.reject = reject; }); }
            pause() { this.pauses++; }
          };
          console.warn = (...args) => errors.push(args[0]);
          try {
            const audio = new TowerDefenceAudio();
            audio.playWaveCry();
            const beforeUnlock = clips.length;
            audio.context = makeContext();
            audio.creatureSeed = 42;
            for (let i = 0; i < 12; i++) audio.playWaveCry();
            const urls = clips.map(clip => clip.url);
            audio.setLevel(.5);
            const half = clips.every(clip => clip.volume === .5);
            clips[0].reject(new Error('missing'));
            await Promise.resolve();
            const reported = errors.length === 1 && errors[0].includes(clips[0].url);
            audio.setLevel(0);
            clips[1].resolve();
            await Promise.resolve();
            const stopped = clips.slice(1).every(clip => clip.pauses > 0) && audio.creatureClips.size === 0;
            const muted = clips.length;
            audio.playWaveCry();
            audio.setLevel(1);
            audio.playWaveCry();
            const current = clips.at(-1);
            audio.stopCreatureClips();
            current.resolve();
            await Promise.resolve();
            return {beforeUnlock, urls, half, reported, stopped, muted,
              afterMuted: clips.length - 1, reset:current.pauses > 0 && audio.creatureClips.size === 0};
          } finally { window.Audio = NativeAudio; console.warn = warnings; }
        }""")
        self.assertEqual(result["beforeUnlock"], 0)
        self.assertEqual(set(result["urls"]), {
            "audio/creatures/battlecry0.ogg", "audio/creatures/battlecry1.ogg",
            "audio/creatures/battlecry2.ogg",
        })
        self.assertEqual(result["muted"], result["afterMuted"])
        self.assertTrue(all(result[key] for key in ("half", "reported", "stopped", "reset")))

    def test_death_voices_use_all_clips_without_game_randomness_and_obey_sound_controls(self):
        result = self.page.evaluate("""() => {
          const NativeAudio = window.Audio, random = Math.random, clips = [];
          let randomCalls = 0;
          Math.random = () => { randomCalls++; return .5; };
          window.Audio = class {
            constructor(url) { this.url = url; this.listeners = {}; this.paused = false; clips.push(this); }
            addEventListener(name, callback) { this.listeners[name] = callback; }
            play() { return Promise.resolve(); }
            pause() { this.paused = true; }
          };
          try {
            const audio = new TowerDefenceAudio();
            audio.playGoblinDeath();
            const beforeUnlock = clips.length;
            audio.context = makeContext();
            audio.creatureSeed = 42;
            for (let i = 0; i < 300; i++) audio.playGoblinDeath();
            const urls = [...new Set(clips.map(clip => clip.url))];
            const full = clips.every(clip => clip.volume === .2);
            audio.setLevel(.5);
            const half = clips.every(clip => clip.volume === .1);
            audio.setLevel(0);
            audio.playGoblinDeath();
            return {beforeUnlock, urls, full, half, muted:clips.length === 300,
              stopped:clips.every(clip => clip.paused), randomCalls};
          } finally { window.Audio = NativeAudio; Math.random = random; }
        }""")
        self.assertEqual(result["beforeUnlock"], 0)
        self.assertEqual(set(result["urls"]), {
            f"audio/goblin-pain/slightscream-{number:02d}.flac" for number in range(1, 16)
        })
        self.assertEqual(result["randomCalls"], 0)
        self.assertTrue(all(result[key] for key in ("full", "half", "muted", "stopped")))

    def test_map_music_switching_mute_and_pending_playback(self):
        result = self.page.evaluate("""async () => {
          const nativeCreate = document.createElement.bind(document);
          const clip = {
            volume: 0, paused: true, plays: [], pauses: 0,
            play() {
              this.paused = false;
              return new Promise((resolve, reject) => this.plays.push({resolve, reject, src: this.src}));
            },
            pause() { this.paused = true; this.pauses++; },
          };
          document.createElement = name => name === "audio" ? clip : nativeCreate(name);
          const statuses = [];
          const music = new TowerDefenceMusic(message => statuses.push(message));
          music.update(0, 1, false);
          const beforeStart = clip.plays.length;
          music.update(0, 1, true);
          music.update(0, .5, true);
          const first = {src: clip.src, volume: clip.volume, plays: clip.plays.length, loop: clip.loop};
          music.update(0, .5, false);
          const paused = clip.paused;
          music.update(1, .5, true);
          const second = {src: clip.src, volume: clip.volume, plays: clip.plays.length};
          clip.plays[0].resolve();
          await Promise.resolve();
          const staleDidNotStopNewTrack = !clip.paused;
          music.update(1, 0, true);
          const muted = clip.paused;
          clip.plays[1].resolve();
          await Promise.resolve();
          const staleDidNotRestartMutedTrack = clip.paused;
          music.update(2, 1, true);
          clip.plays[2].reject(new DOMException("blocked", "NotAllowedError"));
          await Promise.resolve();
          const blocked = statuses.at(-1);
          music.update(2, 1, true);
          const retry = {src: clip.src, plays: clip.plays.length};
          document.createElement = nativeCreate;
          return {beforeStart, first, paused, second, staleDidNotStopNewTrack, muted,
                  staleDidNotRestartMutedTrack, blocked, retry};
        }""")
        self.assertEqual(result["beforeStart"], 0)
        self.assertEqual(result["first"], {"src": "audio/music/celtic-impulse.mp3", "volume": 0.25, "plays": 1, "loop": True})
        self.assertTrue(result["paused"])
        self.assertEqual(result["second"], {"src": "audio/music/angevin.mp3", "volume": 0.25, "plays": 2})
        self.assertTrue(result["staleDidNotStopNewTrack"])
        self.assertTrue(result["muted"])
        self.assertTrue(result["staleDidNotRestartMutedTrack"])
        self.assertIn("blocked", result["blocked"])
        self.assertEqual(result["retry"], {"src": "audio/music/the-descent.mp3", "plays": 4})

    def test_map_music_reports_current_errors_and_ignores_stale_ones(self):
        result = self.page.evaluate("""async () => {
          const nativeCreate = document.createElement.bind(document);
          const clip = {
            volume: 0, attempts: [],
            play() { return new Promise((resolve, reject) => this.attempts.push({resolve, reject})); },
            pause() {},
          };
          document.createElement = name => name === "audio" ? clip : nativeCreate(name);
          let status = "";
          const music = new TowerDefenceMusic(message => { status = message; });
          music.update(0, 1, true);
          music.update(1, 1, true);
          clip.attempts[0].reject(new Error("old track"));
          await Promise.resolve();
          const staleStatus = status;
          clip.attempts[1].reject(new Error("missing track"));
          await Promise.resolve();
          const currentStatus = status;
          music.update(1, 0, true);
          document.createElement = nativeCreate;
          return {staleStatus, currentStatus, mutedStatus: status};
        }""")
        self.assertEqual(result["staleStatus"], "")
        self.assertEqual(result["currentStatus"], "Background music unavailable.")
        self.assertEqual(result["mutedStatus"], "")

    def test_tower_clips_alternate_per_tower_and_obey_lifecycle(self):
        result = self.page.evaluate("""async () => {
          const NativeAudio = window.Audio, clips = [], warnings = [], warn = console.warn;
          console.warn = (...args) => warnings.push(args[0]);
          window.Audio = class {
            constructor(url) { this.url = url; this.paused = false; this.listeners = {}; clips.push(this); }
            addEventListener(name, callback) { this.listeners[name] = callback; }
            play() { return new Promise((resolve, reject) => { this.resolve = resolve; this.reject = reject; }); }
            pause() { this.paused = true; }
          };
          try {
            const audio = new TowerDefenceAudio();
            audio.context = makeContext();
            const first = {type:'small'}, second = {type:'small'}, fast = {type:'fast', upgrade:'ricochet'};
            audio.playTower(first); audio.playTower(second); audio.playTower(first); audio.playTower(first);
            audio.playTower(fast); audio.playTower(fast);
            const sequence = clips.map(clip => clip.url);
            const replaced = clips[0].paused && clips[2].paused && clips[4].paused;
            audio.setLevel(.5);
            const half = [...audio.towerClips.keys()].every(clip =>
              clip.volume === (clip.url.includes('gearshot-b') ? .025 : .06));
            audio.setLevel(0);
            const muted = audio.towerClips.size === 0 && clips.every(clip => clip.paused);
            const count = clips.length;
            audio.playTower(first);
            audio.setLevel(1);
            audio.playTower(first);
            const afterMute = clips.at(-1).url;
            clips[0].resolve();
            await Promise.resolve();
            const staleStopped = clips[0].paused && clips.length === count + 1;
            audio.forgetTower(first);
            const soldStopped = clips.at(-1).paused;
            audio.playTower(first);
            const afterSale = clips.at(-1).url;
            audio.resetTowerSounds();
            const resetStopped = clips.at(-1).paused && audio.towerClips.size === 0;
            audio.playTower(first);
            const afterReset = clips.at(-1).url;
            clips.at(-1).reject(new Error('missing'));
            await Promise.resolve();
            return {sequence, replaced, half, muted, afterMute, staleStopped, soldStopped,
              afterSale, resetStopped, afterReset, warned: warnings.length === 1,
              failedRemoved: audio.towerClips.size === 0};
          } finally { window.Audio = NativeAudio; console.warn = warn; }
        }""")
        self.assertEqual(result["sequence"], [
            "audio/towers/warden-a.ogg", "audio/towers/warden-a.ogg",
            "audio/towers/warden-b.ogg", "audio/towers/warden-a.ogg",
            "audio/towers/gearshot-a.ogg", "audio/towers/gearshot-b.ogg",
        ])
        self.assertEqual(result["afterMute"], "audio/towers/warden-a.ogg")
        self.assertEqual(result["afterSale"], "audio/towers/warden-a.ogg")
        self.assertEqual(result["afterReset"], "audio/towers/warden-a.ogg")
        self.assertTrue(all(result[key] for key in ("replaced", "half", "muted", "staleStopped",
                                                    "soldStopped", "resetStopped", "warned", "failedRemoved")))

    def test_tower_audio_polyphony_is_bounded_and_goblin_cues_remain_rate_limited(self):
        result = self.page.evaluate("""() => {
          const NativeAudio = window.Audio, clips = [];
          window.Audio = class {
            constructor(url) { this.url = url; this.paused = false; clips.push(this); }
            addEventListener() {}
            play() { return Promise.resolve(); }
            pause() { this.paused = true; }
          };
          try {
            const audio = new TowerDefenceAudio(), context = makeContext();
            audio.context = context;
            for (let i = 0; i < 10; i++) audio.playTower({type:'fast'});
            const active = audio.towerClips.size, stopped = clips.filter(clip => clip.paused).length;
            audio.play("goblinSpawn");
            audio.play("goblinEscape");
            const immediate = context.sources.length;
            audio.lastPlayed.set("goblinEscape", performance.now() - 300);
            audio.play("goblinEscape");
            return {active, stopped, immediate, later:context.sources.length};
          } finally { window.Audio = NativeAudio; }
        }""")
        self.assertEqual(result, {"active": 6, "stopped": 4, "immediate": 4, "later": 6})

    def test_spawn_and_escape_cues_do_not_mute_each_other(self):
        result = self.page.evaluate("""() => {
          const audio = new TowerDefenceAudio(), context = makeContext();
          audio.context = context;
          audio.play("goblinSpawn");
          audio.play("goblinEscape");
          const both = context.sources.length;
          audio.play("goblinSpawn");
          audio.play("goblinEscape");
          return {both, throttled:context.sources.length};
        }""")
        self.assertEqual(result, {"both": 4, "throttled": 4})

    def test_all_tower_types_and_upgrades_use_their_own_pair(self):
        result = self.page.evaluate("""() => {
          const NativeAudio = window.Audio, clips = [];
          window.Audio = class {
            constructor(url) { this.url = url; clips.push(url); }
            addEventListener() {}
            play() { return Promise.resolve(); }
            pause() {}
          };
          try {
            const audio = new TowerDefenceAudio();
            audio.context = makeContext();
            for (const [type, upgrade] of [['small', 'captain'], ['fast', 'overclock'],
                ['tall', 'shockwave'], ['wide', 'explosive'], ['ember', 'wildfire']]) {
              const tower = {type, upgrade};
              audio.playTower(tower);
              audio.playTower(tower);
            }
            return clips;
          } finally { window.Audio = NativeAudio; }
        }""")
        self.assertEqual(result, [
            f"audio/towers/{name}-{variant}.ogg"
            for name in ("warden", "gearshot", "anvil", "furnace", "brewer")
            for variant in ("a", "b")
        ])

    def test_spin_replacement_does_not_cancel_other_cues(self):
        result = self.page.evaluate("""() => {
          const audio = new TowerDefenceAudio();
          const context = makeContext();
          audio.context = context;
          audio.play("announcementSpin");
          audio.play("announcementSpin");
          audio.play("waveStart");
          audio.play("announcementSpin");
          const stops = context.sources.map(source => source.stops.slice());
          context.sources[0].onended();
          context.sources[1].onended();
          const activeBeforeEnd = audio.spinSources.size;
          context.sources[7].onended();
          context.sources[8].onended();
          return {stops, activeBeforeEnd, activeAfterEnd: audio.spinSources.size, unavailable: audio.unavailable};
        }""")
        self.assertEqual(len(result["stops"]), 9)
        self.assertTrue(all(stops[-1] is None for stops in result["stops"][:4]))
        self.assertTrue(all(len(stops) == 1 for stops in result["stops"][4:]))
        self.assertEqual((result["activeBeforeEnd"], result["activeAfterEnd"]), (2, 0))
        self.assertFalse(result["unavailable"])

    def test_mute_cancels_active_and_delayed_cues_without_replay(self):
        result = self.page.evaluate("""() => {
          const audio = new TowerDefenceAudio();
          const context = makeContext();
          audio.context = context;
          audio.play("waveEnd");
          audio.play("milestone", 0.24);
          audio.play("announcementSpin");
          const beforeMute = context.sources.length;
          audio.setLevel(0);
          const stops = context.sources.map(source => source.stops.slice());
          const mutedGain = audio.volumeOutput.gain.values.at(-1)[1];
          audio.play("gameOver");
          const whileMuted = context.sources.length;
          audio.setLevel(0.5);
          const afterUnmute = context.sources.length;
          const unmutedGain = audio.volumeOutput.gain.values.at(-1)[1];
          audio.play("gameOver");
          return {beforeMute, stops, mutedGain, whileMuted, afterUnmute, unmutedGain,
                  afterNewCue: context.sources.length, unavailable: audio.unavailable};
        }""")
        self.assertEqual(result["beforeMute"], 8)
        self.assertTrue(all(stops[-1] is None for stops in result["stops"]))
        self.assertEqual((result["mutedGain"], result["unmutedGain"]), (0, 0.5))
        self.assertEqual((result["whileMuted"], result["afterUnmute"], result["afterNewCue"]), (8, 8, 10))
        self.assertFalse(result["unavailable"])

    def test_suspended_audio_cannot_resume_old_or_muted_cues(self):
        result = self.page.evaluate("""async () => {
          const silent = new TowerDefenceAudio();
          silent.play("announcementSpin");
          silent.unlock({isTrusted: false});
          silent.setLevel(0);
          silent.unlock({isTrusted: true});
          const withoutGesture = silent.context;
          const audio = new TowerDefenceAudio();
          const context = makeContext();
          context.state = "suspended";
          const pending = [];
          context.resume = () => new Promise(resolve => pending.push(() => {
            context.state = "running";
            resolve();
          }));
          audio.context = context;
          audio.play("announcementSpin");
          audio.play("announcementSpin");
          pending[0]();
          await Promise.resolve();
          const afterOldResume = context.sources.length;
          pending[1]();
          await Promise.resolve();
          const afterCurrentResume = context.sources.length;
          context.state = "suspended";
          audio.play("milestone", 0.24);
          audio.setLevel(0);
          audio.setLevel(1);
          pending[2]();
          await Promise.resolve();
          const afterMuteResume = context.sources.length;
          context.state = "suspended";
          audio.play("announcementSpin");
          await new Promise(resolve => setTimeout(resolve, 230));
          pending[3]();
          await Promise.resolve();
          return {withoutGesture, afterOldResume, afterCurrentResume,
                  afterMuteResume, afterLateResume: context.sources.length};
        }""")
        self.assertIsNone(result["withoutGesture"])
        self.assertEqual(
            (result["afterOldResume"], result["afterCurrentResume"],
             result["afterMuteResume"], result["afterLateResume"]), (0, 2, 2, 2),
        )

    def test_unavailable_or_blocked_audio_is_safe(self):
        result = self.page.evaluate("""async () => {
          window.AudioContext = undefined;
          window.webkitAudioContext = undefined;
          const unavailable = new TowerDefenceAudio();
          unavailable.unlock({isTrusted: true});
          unavailable.play("announcementSpin");
          unavailable.setLevel(0);
          unavailable.setLevel(1);
          const blocked = new TowerDefenceAudio();
          blocked.context = {state: "suspended", resume: () => Promise.reject(new Error("blocked"))};
          blocked.play("announcementSpin");
          await Promise.resolve();
          await Promise.resolve();
          return {unavailable: unavailable.unavailable, blockedSources: blocked.sources.size};
        }""")
        self.assertTrue(result["unavailable"])
        self.assertEqual(result["blockedSources"], 0)

    def test_tower_recordings_load_and_decode_over_file_and_http(self):
        class QuietHandler(http.server.SimpleHTTPRequestHandler):
            def log_message(self, format, *args):
                pass

        server = http.server.ThreadingHTTPServer(
            ("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            urls = [(ROOT / "index.html").as_uri(), f"http://127.0.0.1:{server.server_port}/index.html"]
            names = [f"audio/towers/{tower}-{variant}.ogg"
                     for tower in ("warden", "gearshot", "anvil", "furnace", "brewer")
                     for variant in ("a", "b")]
            for url in urls:
                with self.subTest(url=url):
                    page = self.browser.new_page()
                    try:
                        page.goto(url)
                        loaded = page.evaluate("""names => Promise.all(names.map(url => new Promise((resolve, reject) => {
                          const clip = new Audio(url);
                          clip.addEventListener('loadeddata', () => resolve(clip.duration), {once:true});
                          clip.addEventListener('error', () => reject(new Error(`Unable to load ${url}`)), {once:true});
                          clip.load();
                        })))""", names)
                        self.assertTrue(all(0 < duration <= 1 for duration in loaded), loaded)
                        page.locator("#start-game").click()
                        self.assertEqual(page.evaluate("""async names => {
                          const clips = names.map(name => new Audio(name));
                          await Promise.all(clips.map(clip => clip.play()));
                          clips.forEach(clip => clip.pause());
                          return clips.length;
                        }""", names), len(names))
                        if url.startswith("http:"):
                            stats = page.evaluate("""async names => {
                              const context = new AudioContext();
                              const decoded = await Promise.all(names.map(async name => {
                                const response = await fetch(name);
                                if (!response.ok) throw new Error(`Unable to fetch ${name}`);
                                const buffer = await context.decodeAudioData(await response.arrayBuffer());
                                const data = buffer.getChannelData(0);
                                let energy = 0;
                                for (const sample of data) energy += sample * sample;
                                return {duration:buffer.duration, energy};
                              }));
                              await context.close();
                              return decoded;
                            }""", names)
                            self.assertTrue(all(item["energy"] > 0.001 for item in stats), stats)
                    finally:
                        page.close()
        finally:
            server.shutdown()
            server.server_close()
            thread.join()

    def test_event_cues_render_with_bounded_levels(self):
        result = self.page.evaluate("""async () => {
          const stats = {};
          for (const name of ["goblinSpawn", "goblinEscape", "announcementSpin",
                              "waveStart", "waveEnd", "gameOver", "milestone"]) {
            const context = new OfflineAudioContext(1, 48000, 48000);
            Object.defineProperty(context, "state", {get: () => "running"});
            const audio = new TowerDefenceAudio();
            audio.context = context;
            audio.play(name, name === "milestone" ? 0.24 : 0);
            const data = (await context.startRendering()).getChannelData(0);
            let peak = 0, energy = 0;
            for (const sample of data) {
              peak = Math.max(peak, Math.abs(sample));
              energy += sample * sample;
            }
            stats[name] = {peak, energy};
          }
          return stats;
        }""")
        for name, sound in result.items():
            with self.subTest(cue=name):
                self.assertGreater(sound["peak"], 0.001)
                self.assertLessEqual(sound["peak"], 0.951)
                self.assertGreater(sound["energy"], 0.0001)

    def test_voice_limit_caps_overlapping_cues(self):
        result = self.page.evaluate("""() => {
          const audio = new TowerDefenceAudio();
          const context = makeContext();
          audio.context = context;
          for (let i = 0; i < 20; i++) audio.play("waveStart");
          audio.play("goblinSpawn");
          return {active: audio.sources.size, created: context.sources.length};
        }""")
        self.assertEqual(result, {"active": 24, "created": 24})

    def test_half_volume_is_applied_after_limiter(self):
        result = self.page.evaluate("""async () => {
          async function render(cues, level) {
            const context = new OfflineAudioContext(1, 48000, 48000);
            Object.defineProperty(context, "state", {get: () => "running"});
            const audio = new TowerDefenceAudio();
            audio.context = context;
            audio.setLevel(level);
            cues.forEach(cue => audio.play(cue));
            return (await context.startRendering()).getChannelData(0);
          }
          const results = [];
          for (const cues of [["goblinSpawn"], Array(12).fill("waveEnd")]) {
            const full = await render(cues, 1);
            const half = await render(cues, 0.5);
            let peak = 0, maxError = 0;
            for (let i = 0; i < full.length; i++) {
              peak = Math.max(peak, Math.abs(full[i]));
              maxError = Math.max(maxError, Math.abs(half[i] - full[i] / 2));
            }
            results.push({peak, maxError});
          }
          return results;
        }""")
        self.assertGreater(result[0]["peak"], 0.1)
        self.assertGreater(result[1]["peak"], 0.94)
        self.assertTrue(all(item["maxError"] < 1e-6 for item in result))

    def test_changing_to_half_volume_keeps_active_and_scheduled_cues(self):
        result = self.page.evaluate("""() => {
          const audio = new TowerDefenceAudio();
          audio.context = makeContext();
          audio.play("waveEnd");
          audio.play("milestone", 0.24);
          const before = audio.sources.size;
          audio.setLevel(0.5);
          return {
            before, after: audio.sources.size,
            gain: audio.volumeOutput.gain.values.at(-1)[1],
            stops: audio.context.sources.map(source => source.stops.length),
          };
        }""")
        self.assertEqual((result["before"], result["after"], result["gain"]), (6, 6, 0.5))
        self.assertTrue(all(count == 1 for count in result["stops"]))

    def test_overlapping_cues_stay_below_clipping(self):
        result = self.page.evaluate("""async () => {
          const context = new OfflineAudioContext(1, 48000, 48000);
          Object.defineProperty(context, "state", {get: () => "running"});
          const audio = new TowerDefenceAudio();
          audio.context = context;
          audio.play("waveStart");
          audio.play("milestone", 0.24);
          audio.play("gameOver");
          audio.play("announcementSpin");
          audio.play("goblinSpawn");
          const voices = audio.sources.size;
          const samples = (await context.startRendering()).getChannelData(0);
          let peak = 0;
          for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
          return {voices, peak};
        }""")
        self.assertLessEqual(result["voices"], 24)
        self.assertGreater(result["peak"], 0.001)
        self.assertLessEqual(result["peak"], 0.951)

    def test_master_gain_boosts_output_and_limits_overlaps(self):
        result = self.page.evaluate("""async () => {
          const scenarios = {
            goblinSpawn: ["goblinSpawn"],
            goblinEscape: ["goblinEscape"], announcementSpin: ["announcementSpin"],
            waveStart: ["waveStart"], waveEnd: ["waveEnd"],
            gameOver: ["gameOver"], milestone: ["milestone"],
            overlap: ["waveStart", "milestone", "gameOver", "announcementSpin", "goblinSpawn"],
            denseHorn: Array(8).fill("waveStart"),
            denseDefeat: Array(12).fill("gameOver"),
            denseClear: Array(12).fill("waveEnd"),
            denseMilestone: Array(6).fill("milestone"),
          };
          async function render(cues, baseline) {
            const context = new OfflineAudioContext(1, 48000, 48000);
            Object.defineProperty(context, "state", {get: () => "running"});
            const audio = new TowerDefenceAudio();
            audio.context = context;
            cues.forEach(cue => audio.play(cue));
            if (baseline) audio.output.gain.setValueAtTime(4, 0);
            const samples = (await context.startRendering()).getChannelData(0);
            let peak = 0, energy = 0;
            for (const sample of samples) {
              peak = Math.max(peak, Math.abs(sample));
              energy += sample * sample;
            }
            return {peak, rms: Math.sqrt(energy / samples.length)};
          }
          const stats = {};
          for (const [name, cues] of Object.entries(scenarios)) {
            stats[name] = {baseline: await render(cues, true), louder: await render(cues, false)};
          }
          return stats;
        }""")
        for name, levels in result.items():
            with self.subTest(cue=name):
                self.assertGreater(levels["baseline"]["rms"], 0)
                self.assertGreater(levels["louder"]["rms"], levels["baseline"]["rms"] * 2)
                self.assertGreater(levels["louder"]["peak"], levels["baseline"]["peak"])
                self.assertLessEqual(levels["louder"]["peak"], 0.951)


if __name__ == "__main__":
    unittest.main()
