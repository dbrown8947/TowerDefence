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
          window.makeContext = () => ({
            state: "running", currentTime: 10, destination: {}, oscillators: [],
            createOscillator() {
              const oscillator = {
                frequencies: [], stops: [],
                frequency: {
                  setValueAtTime(value, time) { oscillator.frequencies.push(["set", value, time]); },
                  exponentialRampToValueAtTime(value, time) { oscillator.frequencies.push(["ramp", value, time]); },
                },
                connect() {}, start(time) { this.started = time; },
                stop(time) { this.stops.push(time ?? null); },
              };
              this.oscillators.push(oscillator);
              return oscillator;
            },
            createGain() {
              return {gain: {setValueAtTime() {}, exponentialRampToValueAtTime() {}}, connect() {}};
            },
          });
        }""")

    def tearDown(self):
        self.page.close()

    def test_spin_sweeps_and_cancels_only_previous_spin(self):
        result = self.page.evaluate("""() => {
          const audio = new TowerDefenceAudio();
          const context = makeContext();
          audio.context = context;
          audio.play("announcementSpin");
          audio.play("announcementSpin");
          audio.play("waveStart");
          audio.play("announcementSpin");
          const oscillators = context.oscillators.map(o => ({
            frequencies: o.frequencies, stops: o.stops, started: o.started,
          }));
          context.oscillators[0].onended();
          context.oscillators[1].onended();
          const activeBeforeEnd = audio.spinSources.size;
          context.oscillators[4].onended();
          return {oscillators, activeBeforeEnd, activeAfterEnd: audio.spinSources.size, unavailable: audio.unavailable};
        }""")
        oscillators = result["oscillators"]
        self.assertEqual(len(oscillators), 5)
        self.assertEqual(oscillators[0]["frequencies"], [["set", 280, 10], ["ramp", 760, 10.32]])
        self.assertIsNone(oscillators[0]["stops"][-1])
        self.assertIsNone(oscillators[1]["stops"][-1])
        self.assertEqual([o["frequencies"][0][1] for o in oscillators[2:4]], [440, 660])
        self.assertEqual(len(oscillators[2]["stops"]), 1)
        self.assertEqual(len(oscillators[3]["stops"]), 1)
        self.assertEqual((result["activeBeforeEnd"], result["activeAfterEnd"]), (1, 0))
        self.assertFalse(result["unavailable"])

    def test_suspended_audio_does_not_play_stale_spin(self):
        result = self.page.evaluate("""async () => {
          const silent = new TowerDefenceAudio();
          silent.play("announcementSpin");
          silent.unlock({isTrusted: false});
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
          const afterOldResume = context.oscillators.length;
          pending[1]();
          await Promise.resolve();
          const afterCurrentResume = context.oscillators.length;
          context.state = "suspended";
          audio.play("announcementSpin");
          await new Promise(resolve => setTimeout(resolve, 230));
          pending[2]();
          await Promise.resolve();
          return {withoutGesture, afterOldResume, afterCurrentResume,
                  afterLateResume: context.oscillators.length};
        }""")
        self.assertIsNone(result["withoutGesture"])
        self.assertEqual((result["afterOldResume"], result["afterCurrentResume"], result["afterLateResume"]), (0, 1, 1))

    def test_unavailable_or_blocked_audio_is_safe(self):
        result = self.page.evaluate("""async () => {
          window.AudioContext = undefined;
          window.webkitAudioContext = undefined;
          const unavailable = new TowerDefenceAudio();
          unavailable.unlock({isTrusted: true});
          unavailable.play("announcementSpin");
          const blocked = new TowerDefenceAudio();
          blocked.context = {state: "suspended", resume: () => Promise.reject(new Error("blocked"))};
          blocked.play("announcementSpin");
          await Promise.resolve();
          await Promise.resolve();
          return {unavailable: unavailable.unavailable, blockedSources: blocked.spinSources.size};
        }""")
        self.assertTrue(result["unavailable"])
        self.assertEqual(result["blockedSources"], 0)


if __name__ == "__main__":
    unittest.main()
