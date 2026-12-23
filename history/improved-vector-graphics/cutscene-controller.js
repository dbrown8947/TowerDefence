"use strict";

// One controller lives for the page lifetime; finishing a scene cancels its pending media.
window.createCutsceneController = ({ audio, onSceneStart, onSceneFinished, onSceneClosed }) => {
  const cutscene = document.querySelector("#cutscene");
  const cutsceneTitle = document.querySelector("#cutscene-title");
  const cutsceneSetting = document.querySelector("#cutscene-setting");
  const cutsceneSpeaker = document.querySelector("#cutscene-speaker");
  const cutsceneText = document.querySelector("#cutscene-text");
  const cutsceneProgress = document.querySelector("#cutscene-progress");
  const cutsceneAudioStatus = document.querySelector("#cutscene-audio-status");
  const cutsceneAudioRetry = document.querySelector("#cutscene-audio-retry");
  const cutsceneHornStatus = document.querySelector("#cutscene-horn-status");
  const cutsceneHornRetry = document.querySelector("#cutscene-horn-retry");
  const cutsceneVoiceEnabled = document.querySelector("#cutscene-voice-enabled");
  cutsceneVoiceEnabled.checked = false;
  const cutsceneNext = document.querySelector("#cutscene-next");
  const cutsceneSkip = document.querySelector("#cutscene-skip");
  const cutsceneChoices = document.querySelector("#cutscene-choices");
  const cutsceneStay = document.querySelector("#cutscene-stay");
  const cutsceneNextMap = document.querySelector("#cutscene-next-map");

  let activeScene = null;
  let sceneIndex = 0;
  let sceneComplete = null;
  let sceneRequiresChoice = false;
  let voiceClip = null;
  let voiceGeneration = 0;
  let hornClip = null;
  let hornGeneration = 0;
  const sceneHorn = document.createElement("audio");
  sceneHorn.src = "audio/cutscenes/hunting-horn-benboncan.ogg";
  let hornReady = Promise.resolve();

  function showScene(name, onComplete = null) {
    if (activeScene) return;
    activeScene = window.TowerDefenceCutscenes[name];
    onSceneStart();
    sceneIndex = 0;
    sceneComplete = onComplete;
    sceneRequiresChoice = (name === "stonehold" || name === "forge") && Boolean(onComplete);
    cutscene.dataset.scene = name;
    cutsceneTitle.textContent = activeScene.title;
    cutsceneSetting.textContent = activeScene.setting;
    updateScene();
    cutscene.showModal();
    playSceneHorn();
    cutsceneNext.focus();
  }

  function stopSceneHorn() {
    hornGeneration += 1;
    if (hornClip) hornClip.pause();
    hornClip = null;
    cutsceneHornStatus.textContent = "";
    cutsceneHornRetry.hidden = true;
  }

  function unlockSceneHorn() {
    sceneHorn.muted = true;
    try {
      hornReady = Promise.resolve(sceneHorn.play()).then(() => {
        sceneHorn.pause();
        sceneHorn.currentTime = 0;
      }).catch((error) => {
        console.warn("Could not unlock the scene horn:", error);
      }).finally(() => { sceneHorn.muted = false; });
    } catch (error) {
      sceneHorn.muted = false;
      console.warn("Could not unlock the scene horn:", error);
    }
  }

  function playSceneHorn() {
    stopSceneHorn();
    if (audio.level === 0) return;
    const generation = hornGeneration;
    const clip = sceneHorn;
    hornClip = clip;
    clip.volume = audio.level;
    let reported = false;
    function reportFailure(error) {
      if (reported || generation !== hornGeneration) return;
      reported = true;
      console.warn("Cutscene horn unavailable:", error);
      if (error?.name === "NotAllowedError") {
        cutsceneHornStatus.textContent = "The browser blocked the scene horn.";
        cutsceneHornRetry.hidden = false;
      } else {
        cutsceneHornStatus.textContent = "Scene horn unavailable.";
      }
    }
    clip.onerror = () => reportFailure(clip.error);
    hornReady.then(() => {
      if (generation !== hornGeneration || audio.level === 0) return;
      clip.volume = audio.level;
      try {
        clip.currentTime = 0;
        Promise.resolve(clip.play()).then(() => {
          if (generation !== hornGeneration && hornClip !== clip) clip.pause();
        }, reportFailure);
      } catch (error) {
        reportFailure(error);
      }
    }, reportFailure);
  }

  function updateScene() {
    const [speaker, text, voiceId] = activeScene.beats[sceneIndex];
    cutsceneSpeaker.textContent = speaker || "The road";
    cutsceneText.textContent = text;
    cutsceneText.classList.toggle("stage-direction", !speaker);
    cutscene.dataset.beat = String(sceneIndex);
    cutscene.dataset.speaker = speaker || "";
    updateCutsceneArtwork(speaker);
    cutsceneProgress.textContent = `${sceneIndex + 1} / ${activeScene.beats.length}`;
    const choosing = sceneRequiresChoice && sceneIndex === activeScene.beats.length - 1;
    cutsceneNext.hidden = choosing;
    cutsceneSkip.hidden = choosing;
    cutsceneChoices.hidden = !choosing;
    cutsceneNext.textContent = sceneIndex === activeScene.beats.length - 1 ? "Continue" : "Next";
    playSceneVoice(voiceId, Boolean(speaker));
    if (choosing && cutscene.open) cutsceneNextMap.focus();
  }

  function stopSceneVoice() {
    voiceGeneration += 1;
    if (voiceClip) voiceClip.pause();
    voiceClip = null;
  }

  function playSceneVoice(voiceId, spoken) {
    stopSceneVoice();
    cutsceneAudioStatus.textContent = "";
    cutsceneAudioRetry.hidden = true;
    if (!cutsceneVoiceEnabled.checked || !voiceId) return;
    if (!Object.hasOwn(window.TowerDefenceVoices, voiceId)) {
      console.error(`Missing cutscene voice mapping: ${voiceId}`);
      cutsceneAudioStatus.textContent = "Voice mapping missing; captions are available.";
      return;
    }
    const url = window.TowerDefenceVoices[voiceId];
    if (!url) {
      if (spoken) cutsceneAudioStatus.textContent = "Voice recording not available; captions are shown.";
      return;
    }
    if (audio.level === 0) {
      cutsceneAudioStatus.textContent = "Voice audio muted.";
      return;
    }
    const generation = voiceGeneration;
    const clip = new Audio(url);
    voiceClip = clip;
    clip.volume = audio.level;
    let reported = false;
    function reportFailure(error) {
      if (reported || generation !== voiceGeneration) return;
      reported = true;
      console.warn(`Cutscene voice unavailable (${voiceId}):`, error);
      if (error?.name === "NotAllowedError") {
        cutsceneAudioStatus.textContent = "The browser blocked audio until you interact.";
        cutsceneAudioRetry.hidden = false;
      } else {
        cutsceneAudioStatus.textContent = "Voice audio unavailable; captions are shown.";
      }
    }
    clip.addEventListener("error", () => reportFailure(clip.error));
    clip.play().then(() => {
      if (generation !== voiceGeneration) clip.pause();
    }).catch(reportFailure);
  }

  function finishScene(event, advance = true) {
    if (!activeScene) return;
    if (event) audio.unlock(event);
    const onComplete = advance ? sceneComplete : null;
    activeScene = null;
    sceneComplete = null;
    sceneRequiresChoice = false;
    stopSceneHorn();
    stopSceneVoice();
    cutscene.close();
    onSceneFinished();
    if (onComplete) onComplete();
    onSceneClosed();
  }

  cutsceneNext.addEventListener("click", (event) => {
    audio.unlock(event);
    if (sceneIndex + 1 === activeScene.beats.length) finishScene();
    else {
      stopSceneHorn();
      sceneIndex += 1;
      updateScene();
    }
  });
  cutsceneSkip.addEventListener("click", (event) => {
    if (!sceneRequiresChoice) {
      finishScene(event);
      return;
    }
    audio.unlock(event);
    stopSceneHorn();
    sceneIndex = activeScene.beats.length - 1;
    updateScene();
  });
  cutsceneNextMap.addEventListener("click", (event) => finishScene(event));
  cutsceneStay.addEventListener("click", (event) => finishScene(event, false));
  cutsceneVoiceEnabled.addEventListener("change", (event) => {
    if (cutsceneVoiceEnabled.checked) {
      audio.unlock(event);
      const [speaker, , voiceId] = activeScene.beats[sceneIndex];
      playSceneVoice(voiceId, Boolean(speaker));
    } else {
      stopSceneVoice();
      cutsceneAudioStatus.textContent = "";
      cutsceneAudioRetry.hidden = true;
    }
  });
  cutsceneAudioRetry.addEventListener("click", (event) => {
    audio.unlock(event);
    const [speaker, , voiceId] = activeScene.beats[sceneIndex];
    playSceneVoice(voiceId, Boolean(speaker));
  });
  cutsceneHornRetry.addEventListener("click", () => {
    if (activeScene && sceneIndex === 0) playSceneHorn();
  });
  cutscene.addEventListener("cancel", (event) => {
    event.preventDefault();
    finishScene(event, !sceneRequiresChoice);
  });

  function setLevel(previousLevel, level) {
    if (activeScene) {
      if (level === 0) stopSceneHorn();
      else if (hornClip) hornClip.volume = level;
      if (level === 0) {
        if (voiceClip) voiceClip.volume = 0;
        cutsceneAudioRetry.hidden = true;
        cutsceneAudioStatus.textContent = "Voice audio muted.";
      } else if (previousLevel === 0 && (!voiceClip || voiceClip.paused || voiceClip.ended)) {
        const [speaker, , voiceId] = activeScene.beats[sceneIndex];
        playSceneVoice(voiceId, Boolean(speaker));
      } else if (voiceClip) {
        voiceClip.volume = level;
        if (cutsceneAudioRetry.hidden) cutsceneAudioStatus.textContent = "";
      }
    }
  }

  return { get isActive() { return Boolean(activeScene); }, show: showScene, unlockHorn: unlockSceneHorn, setLevel };
};
