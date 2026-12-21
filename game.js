"use strict";

(() => {
  const canvas = document.querySelector("#board");
  const livesDisplay = document.querySelector("#lives");
  const livesStat = document.querySelector("#lives-stat");
  const livesFeedback = document.querySelector("#lives-feedback");
  const livesAnnouncer = document.querySelector("#lives-announcer");
  const coinsDisplay = document.querySelector("#coins");
  const coinFeedback = document.querySelector("#coin-feedback");
  const waveDisplay = document.querySelector("#wave");
  const mapName = document.querySelector("#map-name");
  const waveTitle = document.querySelector("#wave-title");
  const waveCopy = document.querySelector("#wave-copy");
  const waveButton = document.querySelector("#wave-button");
  const wavePreview = document.querySelector("#wave-preview");
  const previewTitle = document.querySelector("#preview-title");
  const previewTotal = document.querySelector("#preview-total");
  const previewLineup = document.querySelector("#preview-lineup");
  const previewWarning = document.querySelector("#preview-warning");
  const resetButton = document.querySelector("#reset-button");
  const soundToggle = document.querySelector("#sound-toggle");
  const musicToggle = document.querySelector("#music-toggle");
  const musicChoices = [...document.querySelectorAll(".music-choice")];
  const musicStatus = document.querySelector("#music-status");
  const sceneMusicStatus = document.querySelector("#scene-music-status");
  const announcement = document.querySelector("#board-announcement");
  const announcementPlaque = announcement.querySelector(".announcement-plaque");
  const announcementTitle = document.querySelector("#announcement-title");
  const announcementSubtitle = document.querySelector("#announcement-subtitle");
  const gameAnnouncer = document.querySelector("#game-announcer");
  const moveOnOption = document.querySelector("#move-on-option");
  const moveOnButton = moveOnOption.querySelector(".move-on-button");
  const moveOnNote = document.querySelector("#move-on-note");
  const selectionNote = document.querySelector("#selection-note");
  const selectedEmpty = document.querySelector("#selected-empty");
  const selectedPanel = document.querySelector("#selected-panel");
  const selectedTitle = document.querySelector("#selected-title");
  const selectedMode = document.querySelector("#selected-mode");
  const selectedModeHint = document.querySelector("#selected-mode-hint");
  const selectedPortrait = document.querySelector("#selected-portrait");
  const selectedFlavor = document.querySelector("#selected-flavor");
  const selectedInstruction = document.querySelector("#selected-instruction");
  const selectedStatsBase = document.querySelector("#selected-stats-base");
  const statFields = ["Damage", "Targets", "Speed", "Range"].map((label, index) => {
    if (index) selectedStatsBase.append(document.createTextNode(" · "));
    const field = document.createElement("span");
    field.dataset.stat = label.toLowerCase();
    selectedStatsBase.append(field);
    return field;
  });
  const selectedTotals = document.querySelector("#selected-totals");
  const selectedEffect = document.querySelector("#selected-effect");
  const upgradeOptions = document.querySelector("#upgrade-options");
  const targetControl = document.querySelector(".target-control");
  const targetButtons = [...document.querySelectorAll("[data-priority]")];
  const sellButton = document.querySelector("#sell-button");
  const speedButtons = [...document.querySelectorAll(".speed-button")];
  const pauseButton = document.querySelector("#pause-button");
  const speedIndicator = document.querySelector("#speed-indicator");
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
  const cutsceneSound = document.querySelector("#cutscene-sound");
  const cutsceneVoiceEnabled = document.querySelector("#cutscene-voice-enabled");
  cutsceneVoiceEnabled.checked = false;
  const cutsceneNext = document.querySelector("#cutscene-next");
  const cutsceneSkip = document.querySelector("#cutscene-skip");
  const cutsceneChoices = document.querySelector("#cutscene-choices");
  const cutsceneStay = document.querySelector("#cutscene-stay");
  const cutsceneNextMap = document.querySelector("#cutscene-next-map");
  const startGate = document.querySelector("#start-gate");
  const startButton = document.querySelector("#start-game");
  const startSound = document.querySelector("#start-sound");

  const {
    balance: {
      startingCoins, startingLives, initialEnemySpawnDelay, baseAttackInterval,
      simulationStep, maxWave,
    },
    towers, towerUpgrades, maps, goblinPalette, enemyCountForWave, enemyHpMultiplierForWave,
    enemyWaveMilestoneMultiplier, enemyStatsForWave, enemySpawnIntervalForWave, killRewardForLevel, isBossWave,
    waveLineupForWave,
  } = window.TowerDefenceDefinitions;
  // Temporary Map 2 review shortcut; normal play starts on Map 1.
  let mapIndex = new URLSearchParams(window.location.search).get("map") === "2" ? 1 : 0;
  let currentMap = maps[mapIndex];
  let { width, height } = currentMap;
  const towerList = document.querySelector(".tower-list");
  const cardTemplate = document.querySelector("#tower-card-template");
  const towerEntries = Object.entries(towers).sort(([, a], [, b]) => a.price - b.price);
  for (const [type, definition] of towerEntries) {
    const card = cardTemplate.content.firstElementChild.cloneNode(true);
    card.dataset.tower = type;
    card.querySelector(".tower-icon").dataset.towerIcon = type;
    card.querySelector(".tower-name").textContent = definition.name;
    card.querySelector(".price-value").textContent = definition.price;
    const metrics = card.querySelector(".tower-metrics");
    const labels = [];
    for (const value of metrics.querySelectorAll("[data-stat]")) {
      value.textContent = definition[value.dataset.stat];
      labels.push(`${value.previousElementSibling.textContent} ${value.textContent}`);
    }
    metrics.setAttribute("aria-label", labels.join(", "));
    towerList.append(card);
  }
  const towerCards = [...towerList.querySelectorAll(".tower-card")];
  let simulation = new window.TowerDefenceSimulation(currentMap);

  window.TowerDefenceRules = Object.freeze({
    attackInterval: baseAttackInterval,
    enemyCountForWave,
    enemyHpMultiplierForWave,
    enemyWaveMilestoneMultiplier,
    enemySpawnIntervalForWave,
    enemyStatsForWave,
    firstSpawnDelay: initialEnemySpawnDelay,
    killRewardForLevel,
    get pathLength() { return simulation.totalPathLength; },
    startingCoins,
    startingLives,
  });

  function createGraphics() {
    canvas.width = width;
    canvas.height = height;
    return new window.TowerDefenceGraphics({
      canvas, ...currentMap, towers, towerCards, goblinPalette,
    });
  }
  let graphics = createGraphics();

  let game;
  let lastFrame = 0;
  let simulationAccumulator = 0;
  let pointer = null;
  let rejectedPlacement = null;
  let towerFeedback = null;
  let coinFeedbackUntil = 0;
  let upgradeFeedback = null;
  let upgradeRejection = null;
  let targetFeedback = null;
  let targetNotice = null;
  let chosenSpeed = 1;
  let speedFeedbackUntil = 0;
  let escapeFeedback = null;
  let pendingEscapes = null;
  let lastEscapeSound = -Infinity;
  let hoverPointer = null;
  let selectedTower = "small";
  let selectedPlacedTower = null;
  let displayedUpgradeType = null;
  let displayedPortrait = null;
  let lastAnnouncedState = null;
  let lastMessage = null;
  let announcementTimer;
  let announcementExitSoundTimer;
  let pendingAnnouncement = null;
  let awaitingStart = true;
  let openingPending = false;
  let musicEnabled = true;
  const audio = new window.TowerDefenceAudio();
  const music = new window.TowerDefenceMusic((message) => {
    musicStatus.textContent = message;
    sceneMusicStatus.textContent = message;
  });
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
  let finalVictorySeen = false;
  let finalRunVictorySeen = false;
  let defeatSeen = false;

  function setOpeningPending(pending) {
    openingPending = pending;
    canvas.inert = pending;
    document.querySelector(".sidebar").inert = pending;
    document.querySelector(".wave-panel").inert = pending;
  }

  function syncMusic() {
    music.update(mapIndex, audio.level, musicEnabled && !awaitingStart, Boolean(activeScene));
  }

  function showScene(name, onComplete = null) {
    if (activeScene) return;
    activeScene = window.TowerDefenceCutscenes[name];
    updateSpeedIndicator();
    syncMusic();
    sceneIndex = 0;
    sceneComplete = onComplete;
    sceneRequiresChoice = (name === "stonehold" || name === "forge") && Boolean(onComplete);
    simulationAccumulator = 0;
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
    simulationAccumulator = 0;
    lastFrame = 0;
    if (onComplete) onComplete();
    updateSpeedIndicator();
    syncMusic();
    if (pendingAnnouncement) {
      const [title, subtitle] = pendingAnnouncement;
      pendingAnnouncement = null;
      showAnnouncement(title, subtitle);
    }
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

  function resetGame({ showOpening = false } = {}) {
    audio.stopCreatureClips();
    audio.resetTowerSounds();
    graphics.clearAnimations();
    simulation.reset();
    game = simulation.state;
    simulationAccumulator = 0;
    selectedTower = "small";
    selectedPlacedTower = null;
    pointer = null;
    rejectedPlacement = null;
    towerFeedback = null;
    coinFeedback.textContent = "";
    coinFeedbackUntil = 0;
    upgradeFeedback = null;
    upgradeRejection = null;
    targetFeedback = null;
    targetNotice = null;
    chosenSpeed = 1;
    speedFeedbackUntil = 0;
    escapeFeedback = null;
    pendingEscapes = null;
    lastEscapeSound = -Infinity;
    livesFeedback.textContent = "";
    livesAnnouncer.textContent = "";
    livesStat.classList.remove("is-hit");
    hoverPointer = null;
    lastAnnouncedState = null;
    lastMessage = null;
    finalVictorySeen = false;
    finalRunVictorySeen = false;
    defeatSeen = false;
    setOpeningPending(showOpening || awaitingStart);
    mapName.textContent = `Map ${mapIndex + 1} · ${currentMap.name}`;
    document.body.dataset.map = String(mapIndex);
    setSelectedTower("small");
    setGameSpeed(1, false);
    render();
    updateInterface();
    syncMusic();
  }

  function setGameSpeed(speed, acknowledge = true) {
    const changed = game.simulationSpeed !== speed;
    if (speed > 0) chosenSpeed = speed;
    game.simulationSpeed = speed;
    if (changed && acknowledge) speedFeedbackUntil = performance.now() + 700;
    speedButtons.forEach((button) => {
      const selected = button === pauseButton ? speed === 0 : Number(button.dataset.speed) === speed && speed > 0;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    updateSpeedIndicator();
  }

  function updateSpeedIndicator() {
    const label = activeScene || openingPending
      ? `Paused for story · ${game.simulationSpeed === 0 ? "Paused" : `Speed: ${game.simulationSpeed}×`}`
      : game.simulationSpeed === 0 ? "Paused" : `Speed: ${game.simulationSpeed}×`;
    if (speedIndicator.textContent !== label) speedIndicator.textContent = label;
    speedIndicator.classList.toggle("is-changed", performance.now() < speedFeedbackUntil);
  }

  function setSelectedTower(type) {
    selectedTower = type;
    selectedPlacedTower = null;
    targetFeedback = null;
    rejectedPlacement = null;
    towerCards.forEach((card) => {
      const selected = card.dataset.tower === type;
      card.classList.toggle("selected", selected);
      card.setAttribute("aria-pressed", String(selected));
    });
    selectionNote.textContent = type
      ? `${towers[type].name} tower selected. Click the field to place it.`
      : "Choose a defence to place it.";
    canvas.style.cursor = type ? "crosshair" : "default";
  }

  function playSimulationEvents() {
    const deaths = simulation.drainDeaths();
    graphics.observeDeaths(deaths);
    deaths.forEach(() => audio.playGoblinDeath());
    simulation.drainEvents().forEach(({ name, delay, tower, position, count, lifeLoss, escapes }) => {
      if (name === "goblinEscape") {
        if (!pendingEscapes) pendingEscapes = { position, count: 0, lifeLoss: 0, escapes: [] };
        pendingEscapes.position = position;
        pendingEscapes.count += count;
        pendingEscapes.lifeLoss += lifeLoss;
        pendingEscapes.escapes.push(...escapes);
        return;
      }
      if (name === "waveStart") {
        graphics.clearCorpses();
        audio.playWaveCry();
      }
      if (name === "towerFire") audio.playTower(tower);
      else audio.play(name, delay);
    });
  }

  function showEscapeFeedback(now) {
    if (!pendingEscapes) return;
    const previousLoss = escapeFeedback && now < escapeFeedback.until ? escapeFeedback.lifeLoss : 0;
    const labels = (escapeFeedback?.labels ?? []).filter(label => now < label.until);
    labels.push(...pendingEscapes.escapes.map(escape => ({ ...escape, start: now, until: now + 1000 })));
    escapeFeedback = { ...pendingEscapes, labels, lifeLoss: previousLoss + pendingEscapes.lifeLoss, until: now + 1000 };
    pendingEscapes = null;
    livesFeedback.textContent = `−${escapeFeedback.lifeLoss}`;
    livesAnnouncer.textContent = `${escapeFeedback.lifeLoss} ${escapeFeedback.lifeLoss === 1 ? "life" : "lives"} lost.`;
    livesStat.classList.add("is-hit");
    if (now - lastEscapeSound >= 250) {
      audio.play("goblinEscape");
      lastEscapeSound = now;
    }
  }

  function updateAnnouncementTravel() {
    const distance = (announcement.offsetWidth + announcementPlaque.offsetWidth) / 2 + 2;
    announcement.style.setProperty("--announcement-travel", `${distance}px`);
  }

  function showAnnouncement(title, subtitle = "", onComplete = null) {
    if (activeScene) {
      pendingAnnouncement = [title, subtitle];
      return;
    }
    clearTimeout(announcementTimer);
    clearTimeout(announcementExitSoundTimer);
    const duration = subtitle ? 3000 : title.length > 18 ? 2700 : 2300;
    announcementTitle.textContent = title;
    announcementSubtitle.textContent = subtitle;
    announcementSubtitle.hidden = !subtitle;
    gameAnnouncer.textContent = subtitle ? `${title} ${subtitle}` : title;
    announcement.style.setProperty("--announcement-duration", `${duration}ms`);
    announcement.hidden = false;
    announcement.classList.remove("is-visible");
    updateAnnouncementTravel();
    announcement.classList.add("is-visible");
    audio.play("announcementSpin");
    if (audio.level !== 0) {
      announcementExitSoundTimer = setTimeout(() => audio.play("announcementSpin"), duration * 0.82);
    }
    function finishAnnouncement() {
      announcement.removeEventListener("animationend", onAnimationEnd);
      announcement.removeEventListener("animationcancel", onAnimationEnd);
      clearTimeout(announcementTimer);
      announcement.hidden = true;
      announcement.classList.remove("is-visible");
      if (onComplete) onComplete();
    }
    function onAnimationEnd(event) {
      if (event.target === announcement) finishAnnouncement();
    }
    if (onComplete) {
      announcement.addEventListener("animationend", onAnimationEnd);
      announcement.addEventListener("animationcancel", onAnimationEnd);
    }
    announcementTimer = setTimeout(() => {
      if (!onComplete || !announcement.getAnimations().some(animation => animation.playState === "running")) {
        finishAnnouncement();
      }
    }, duration);
  }

  function getPlacementPreview() {
    const point = pointer ?? (rejectedPlacement && performance.now() < rejectedPlacement.until ? rejectedPlacement : null);
    if (!point || !selectedTower || gameEnded()) return null;
    const { x, y } = point;
    const tower = towerAt(point);
    if (!rejectedPlacement && tower && Math.hypot(tower.x - x, tower.y - y) < 10) return null;
    const reason = simulation.placementError(x, y, selectedTower);
    return {
      x,
      y,
      towerType: selectedTower,
      valid: reason === null,
      reason,
      rejected: Boolean(rejectedPlacement && performance.now() < rejectedPlacement.until),
    };
  }

  function showPurchaseFeedback(tower, amount) {
    const now = performance.now();
    towerFeedback = { tower, until: now + 190 };
    coinFeedback.textContent = `−${amount}`;
    coinFeedbackUntil = now + 1000;
  }

  function towerStats(tower) {
    const definition = towers[tower.type];
    return {
      damage: simulation.towerDamage(tower),
      targets: simulation.targetCount(tower),
      speed: Number((definition.speed * simulation.attackSpeedMultiplier(tower)).toFixed(2)),
      range: definition.range,
    };
  }

  function render(time = performance.now()) {
    const hoveredTower = !activeScene && !openingPending && hoverPointer ? towerAt(hoverPointer) : null;
    const placementPreview = getPlacementPreview();
    let feedbackObstruction = null;
    if (placementPreview?.reason) {
      const board = canvas.getBoundingClientRect();
      const indicator = speedIndicator.getBoundingClientRect();
      feedbackObstruction = {
        x: (indicator.left - board.left) * width / board.width,
        y: (indicator.top - board.top) * height / board.height,
        width: indicator.width * width / board.width,
        height: indicator.height * height / board.height,
      };
    }
    canvas.style.cursor = hoveredTower ? "pointer" : selectedTower ? "crosshair" : "default";
    graphics.render({
      towers: game.towers,
      enemies: game.enemies,
      projectiles: game.projectiles,
      placementPreview,
      feedbackObstruction,
      towerFeedback: towerFeedback && time < towerFeedback.until && game.towers.includes(towerFeedback.tower)
        ? towerFeedback.tower : null,
      targetFeedback: targetFeedback && time < targetFeedback.until &&
        selectedPlacedTower === targetFeedback.tower && game.towers.includes(targetFeedback.tower) &&
        game.enemies.includes(targetFeedback.enemy) && targetFeedback.enemy.hp > 0 &&
        targetFeedback.enemy.distance < simulation.totalPathLength ? targetFeedback.enemy : null,
      selectedTower: selectedPlacedTower,
      hoveredTower,
      escapeFeedback: escapeFeedback && time < escapeFeedback.until ? escapeFeedback : null,
      enemyPosition: (enemy) => simulation.enemyPosition(enemy),
      time,
    });
  }

  function updateUpgradeOptions(type, options) {
    if (displayedUpgradeType === type) return;
    upgradeOptions.replaceChildren();
    const heading = document.createElement("span");
    heading.className = "upgrade-heading";
    upgradeOptions.append(heading);
    Object.entries(options).forEach(([branch, upgrade]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "upgrade-button";
      button.dataset.towerType = type;
      button.dataset.upgrade = branch;
      const title = document.createElement("strong");
      title.textContent = `${upgrade.name} · ${upgrade.price} coins`;
      const description = document.createElement("span");
      description.className = "upgrade-description";
      description.textContent = upgrade.description;
      const action = document.createElement("span");
      action.className = "upgrade-action";
      action.textContent = "Upgrade";
      button.append(title, description, action);
      upgradeOptions.append(button);
    });
    displayedUpgradeType = type;
  }

  let displayedPreviewWave = null;
  function updateWavePreview() {
    const wave = game.gameState === "ready" || game.gameState === "between" ? game.wave + 1 : null;
    const incoming = wave !== null && wave <= maxWave ? wave : null;
    if (incoming === displayedPreviewWave) return;
    displayedPreviewWave = incoming;
    if (incoming === null) {
      wavePreview.hidden = true;
      return;
    }

    const lineup = waveLineupForWave(incoming);
    const standard = enemyStatsForWave(incoming, 2);
    previewTitle.textContent = `Incoming: Wave ${lineup.wave}`;
    previewTotal.textContent = `${lineup.totalCount} enemies total`;
    const rows = [];
    if (lineup.boss) {
      const row = document.createElement("li");
      const label = document.createElement("strong");
      label.textContent = "Boss";
      row.append(label, `: 1 · ${lineup.boss.hp} HP · leads wave (${lineup.boss.hp / standard.hp}× health, ${Math.round(lineup.boss.speed / standard.speed * 100)}% speed)`);
      rows.push(row);
    }
    for (const group of lineup.groups) {
      const row = document.createElement("li");
      const label = group.level === standard.level && group.hp === standard.hp && group.speed === standard.speed
        ? "Standard" : "Stronger";
      row.textContent = `${label}: ${group.count} · ${group.hp} HP`;
      rows.push(row);
    }
    previewLineup.replaceChildren(...rows);
    previewWarning.textContent = "Escape costs: ordinary 1 life; boss 5 lives.";
    wavePreview.hidden = false;
  }

  function updateInterface() {
    updateWavePreview();
    const stateKey = `${game.gameState}:${game.wave}`;
    if (!awaitingStart && stateKey !== lastAnnouncedState) {
      if (game.gameState === "ready") {
        showAnnouncement(mapIndex === 0 ? "Welcome to Tower Defence" : `Map ${mapIndex + 1}: ${currentMap.name}`,
          "", openingPending ? () => {
            setOpeningPending(false);
            showScene("opening");
          } : null);
      } else if (game.gameState === "playing") {
        showAnnouncement(`Wave ${game.wave}`, isBossWave(game.wave) ? "Goblin boss incoming!" : "");
      } else if (game.gameState === "between") {
        if (game.wave === 20) {
          showAnnouncement("Level Cleared!", "Continue or move on!");
        } else {
          showAnnouncement(game.wave % 5 === 0 ? `${game.wave} Waves Cleared!` : "Wave Cleared");
        }
      } else if (game.gameState === "complete") {
        showAnnouncement("All waves cleared!");
      } else if (game.gameState === "over") {
        showAnnouncement("Game Over");
      }
      lastAnnouncedState = stateKey;
      lastMessage = game.message;
    } else if (!awaitingStart && game.message !== lastMessage) {
      gameAnnouncer.textContent = game.message;
      lastMessage = game.message;
    }
    livesDisplay.textContent = String(game.lives);
    coinsDisplay.textContent = String(game.coins);
    waveDisplay.textContent = String(game.wave);
    moveOnOption.hidden = !canMoveOn();
    moveOnButton.disabled = mapIndex + 1 >= maps.length;
    moveOnButton.classList.toggle("ready-to-advance",
      game.gameState === "between" && game.wave >= 20 && mapIndex + 1 < maps.length);
    moveOnNote.textContent = moveOnButton.disabled
      ? "The next map is not available yet."
      : `Start Map ${mapIndex + 2} with fresh defences and resources.`;
    towerCards.forEach((card) => {
      card.classList.toggle("unaffordable", game.coins < towers[card.dataset.tower].price);
    });
    const type = selectedPlacedTower?.type ?? selectedTower;
    const preview = !selectedPlacedTower && Boolean(selectedTower);
    selectedPanel.hidden = !type;
    selectedEmpty.hidden = Boolean(type);
    if (type) {
      const definition = towers[type];
      const options = towerUpgrades[type] ?? {};
      const branch = selectedPlacedTower?.upgrade;
      const upgrade = Object.hasOwn(options, branch) ? options[branch] : null;
      const hasUpgrade = Boolean(branch);
      selectedMode.textContent = preview ? "Placement preview" : "Placed defence";
      selectedMode.dataset.mode = preview ? "preview" : "placed";
      selectedModeHint.textContent = preview ? "Before placement" : "On the field";
      selectedTitle.textContent = upgrade ? upgrade.name : definition.name;
      selectedFlavor.textContent = definition.flavor;
      selectedInstruction.textContent = upgradeRejection && upgradeRejection.tower === selectedPlacedTower &&
        performance.now() < upgradeRejection.until ? upgradeRejection.reason : preview
        ? game.gameState === "over" ? "The game is over; reset to place defences."
          : game.gameState === "complete" ? "All waves are cleared; reset to place defences."
          : game.coins < definition.price
            ? `Build cost ${definition.price} coins · Need ${definition.price - game.coins} more coins.`
            : `Build cost ${definition.price} coins · Click the field to place.`
        : hasUpgrade ? "Upgrade chosen." : "Placed and selected · Choose one upgrade path below.";
      selectedInstruction.dataset.mode = preview ? "preview" : "placed";
      const portraitKey = `${type}:${branch ?? "base"}`;
      if (displayedPortrait !== portraitKey) {
        graphics.drawTowerPortrait(selectedPortrait, type, branch);
        displayedPortrait = portraitKey;
      }
      const speedMultiplier = preview ? 1 : simulation.attackSpeedMultiplier(selectedPlacedTower);
      const speed = Number((definition.speed * speedMultiplier).toFixed(2));
      const damage = preview ? definition.damage : simulation.towerDamage(selectedPlacedTower);
      const targets = preview ? definition.targets : simulation.targetCount(selectedPlacedTower);
      const values = { damage, targets, speed, range: definition.range };
      statFields.forEach((field) => {
        const key = field.dataset.stat;
        field.textContent = `${key[0].toUpperCase() + key.slice(1)} ${values[key]}`;
        field.classList.toggle("feedback-highlight", Boolean(upgradeFeedback &&
          upgradeFeedback.tower === selectedPlacedTower && performance.now() < upgradeFeedback.until &&
          upgradeFeedback.changed.includes(key)));
      });
      selectedTotals.hidden = preview;
      selectedTotals.textContent = preview ? "" :
        `Kills ${selectedPlacedTower.kills} · Damage dealt ${selectedPlacedTower.damageDealt}`;
      const bonus = Math.round((speedMultiplier - 1) * 100);
      selectedEffect.textContent = [
        upgrade ? null : definition.description,
        upgrade?.description,
        bonus ? `Attack speed bonus: +${bonus}%.` : null,
        Object.keys(options).length === 0 ? "No upgrades available yet." : null,
      ].filter(Boolean).join(" ");
      selectedEffect.classList.toggle("feedback-highlight", Boolean(upgradeFeedback &&
        upgradeFeedback.tower === selectedPlacedTower && performance.now() < upgradeFeedback.until));
      updateUpgradeOptions(type, options);
      upgradeOptions.hidden = Object.keys(options).length === 0;
      upgradeOptions.dataset.upgraded = String(hasUpgrade);
      upgradeOptions.setAttribute("aria-label", preview ? "Upgrade previews" : hasUpgrade ? "Upgrade chosen" : "Choose an upgrade");
      upgradeOptions.querySelector(".upgrade-heading").textContent = preview ? "Upgrade paths · Preview only"
        : hasUpgrade ? "Upgrade chosen" : "Choose an upgrade";
      upgradeOptions.querySelectorAll("[data-upgrade]").forEach((button) => {
        const chosen = button.dataset.upgrade === branch;
        const price = options[button.dataset.upgrade].price;
        button.setAttribute("aria-pressed", String(chosen));
        button.disabled = preview || hasUpgrade || gameEnded() || game.coins < price;
        button.querySelector(".upgrade-action").textContent = chosen ? "Selected" : gameEnded() ? "Game ended"
          : preview ? "Preview" : hasUpgrade ? "Other path chosen"
            : game.coins < price ? `Need ${price - game.coins} coins` : "Upgrade";
      });
      targetControl.hidden = preview;
      sellButton.hidden = preview;
      targetButtons.forEach((button) => {
        const selected = button.dataset.priority === (selectedPlacedTower?.targetPriority ?? "first");
        button.classList.toggle("selected", selected);
        button.setAttribute("aria-pressed", String(selected));
        button.disabled = preview || gameEnded();
      });
      if (selectedPlacedTower) sellButton.textContent = `Sell for ${Math.floor(selectedPlacedTower.spent * 0.75)} coins`;
      sellButton.disabled = preview || gameEnded();
    }

    if (game.gameState === "ready") {
      waveTitle.textContent = "Ready?";
      waveCopy.textContent = "Enemies follow the winding trail. Hold the gate as each wave grows tougher.";
      waveButton.textContent = "Start first wave";
      waveButton.disabled = false;
    } else if (game.gameState === "playing") {
      waveTitle.textContent = `Wave ${game.wave} underway`;
      waveCopy.textContent = `${game.enemies.length + game.spawnRemaining + (game.bossPending ? 1 : 0)} enemies left in this wave.`;
      waveButton.textContent = "Wave in progress";
      waveButton.disabled = true;
    } else if (game.gameState === "between") {
      waveTitle.textContent = `Wave ${game.wave} clear`;
      waveCopy.textContent = game.wave % 5 === 0
        ? `Congratulations! You cleared wave ${game.wave}!`
        : "Your defences held. Upgrade or add towers before the next wave.";
      waveButton.textContent = `Start wave ${game.wave + 1}`;
      waveButton.disabled = false;
    } else if (game.gameState === "complete") {
      waveTitle.textContent = "All waves cleared";
      waveCopy.textContent = mapIndex + 1 < maps.length
        ? `Wave ${maxWave} cleared. Move on to the next map or reset to play again.`
        : `Wave ${maxWave} cleared. The campaign is complete.`;
      waveButton.textContent = "Defence complete";
      waveButton.disabled = true;
    } else {
      waveTitle.textContent = "Game over";
      waveCopy.textContent = `${game.kills} enemies defeated. Rebuild and try again.`;
      waveButton.textContent = "Defence lost";
      waveButton.disabled = true;
    }

    if (!activeScene && !openingPending && game.gameState === "over" && !defeatSeen &&
        (!escapeFeedback || performance.now() >= escapeFeedback.until - 150)) {
      defeatSeen = true;
      playSimulationEvents();
      showScene("defeat");
    } else if (!activeScene && !openingPending && finalVictoryPending()) {
      if (game.gameState === "complete") finalRunVictorySeen = true;
      else finalVictorySeen = true;
      playSimulationEvents();
      showScene("victory");
    }
  }

  function frame(timestamp) {
    const delta = lastFrame === 0 ? 0 : Math.max(0, Math.min((timestamp - lastFrame) / 1000, 0.05));
    lastFrame = timestamp;
    if (!activeScene && !openingPending) simulationAccumulator += delta * game.simulationSpeed;
    while (!activeScene && !openingPending && game.simulationSpeed > 0 && simulationAccumulator >= simulationStep) {
      simulation.update(simulationStep);
      graphics.advanceAnimations(simulationStep);
      // Capture shots that may expire before the next rendered frame.
      graphics.observeProjectiles(game.projectiles, timestamp);
      playSimulationEvents();
      simulationAccumulator -= simulationStep;
      if ((game.gameState === "over" && !defeatSeen) ||
          finalVictoryPending()) {
        break;
      }
    }
    showEscapeFeedback(timestamp);
    if (coinFeedbackUntil && timestamp >= coinFeedbackUntil) {
      coinFeedback.textContent = "";
      coinFeedbackUntil = 0;
    }
    if (rejectedPlacement && timestamp >= rejectedPlacement.until) rejectedPlacement = null;
    if (towerFeedback && (timestamp >= towerFeedback.until || !game.towers.includes(towerFeedback.tower))) towerFeedback = null;
    if (upgradeFeedback && timestamp >= upgradeFeedback.until) upgradeFeedback = null;
    if (upgradeRejection && timestamp >= upgradeRejection.until) upgradeRejection = null;
    if (targetFeedback && (timestamp >= targetFeedback.until || !game.towers.includes(targetFeedback.tower) ||
        !game.enemies.includes(targetFeedback.enemy) || targetFeedback.enemy.hp <= 0 ||
        targetFeedback.enemy.distance >= simulation.totalPathLength)) targetFeedback = null;
    if (targetNotice && timestamp >= targetNotice.until) {
      if (selectionNote.textContent === targetNotice.text) selectionNote.textContent = "Choose a defence to place it.";
      targetNotice = null;
    }
    if (escapeFeedback && timestamp >= escapeFeedback.until) {
      escapeFeedback = null;
      livesFeedback.textContent = "";
      livesStat.classList.remove("is-hit");
    }
    updateSpeedIndicator();
    render(timestamp);
    updateInterface();
    requestAnimationFrame(frame);
  }

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * width / rect.width,
      y: (event.clientY - rect.top) * height / rect.height,
    };
  }

  function towerAt(point) {
    return game.towers.reduce((nearest, tower) => {
      const distance = Math.hypot(tower.x - point.x, tower.y - point.y);
      return distance < 18 && (!nearest || distance < nearest.distance) ? { tower, distance } : nearest;
    }, null)?.tower;
  }

  towerCards.forEach((card) => {
    card.addEventListener("click", (event) => {
      if (activeScene || openingPending) return;
      audio.unlock(event);
      setSelectedTower(card.dataset.tower);
      updateInterface();
    });
  });
  speedButtons.forEach((button) => {
    button.addEventListener("click", (event) => {
      if (activeScene || openingPending) return;
      audio.unlock(event);
      setGameSpeed(button === pauseButton
        ? (game.simulationSpeed === 0 ? chosenSpeed : 0) : Number(button.dataset.speed));
    });
  });
  waveButton.addEventListener("click", (event) => {
    if (activeScene || openingPending) return;
    audio.unlock(event);
    simulation.startWave();
    playSimulationEvents();
    updateInterface();
  });
  function canMoveOn() {
    return game.gameState === "complete" || (game.gameState === "between" && game.wave >= 20) ||
      (game.gameState === "over" && game.wave > 20);
  }

  function gameEnded() {
    return game.gameState === "over" || game.gameState === "complete";
  }

  function finalVictoryPending() {
    return mapIndex === maps.length - 1 &&
      ((game.gameState === "between" && game.wave === 20 && !finalVictorySeen) ||
       (game.gameState === "complete" && !finalRunVictorySeen));
  }

  moveOnButton.addEventListener("click", (event) => {
    if (activeScene || openingPending || !canMoveOn() || mapIndex + 1 >= maps.length) return;
    audio.unlock(event);
    showScene(mapIndex === 0 ? "stonehold" : "forge", () => {
      mapIndex += 1;
      currentMap = maps[mapIndex];
      ({ width, height } = currentMap);
      simulation = new window.TowerDefenceSimulation(currentMap);
      graphics = createGraphics();
      resetGame();
    });
  });
  resetButton.addEventListener("click", (event) => {
    if (activeScene || openingPending) return;
    if (window.confirm("Reset the game? All current progress will be lost.")) {
      audio.unlock(event);
      resetGame();
    }
  });
  sellButton.addEventListener("click", (event) => {
    if (activeScene || openingPending) return;
    audio.unlock(event);
    if (selectedPlacedTower && simulation.sellTower(selectedPlacedTower)) {
      graphics.forgetTower(selectedPlacedTower);
      audio.forgetTower(selectedPlacedTower);
      selectedPlacedTower = null;
    }
    render();
    updateInterface();
  });
  upgradeOptions.addEventListener("click", (event) => {
    if (activeScene || openingPending) return;
    const button = event.target.closest("[data-upgrade]");
    if (!button || !upgradeOptions.contains(button)) return;
    audio.unlock(event);
    if (selectedPlacedTower) {
      const tower = selectedPlacedTower;
      const before = towerStats(tower);
      const coins = game.coins;
      const hadFocus = document.activeElement === button;
      if (simulation.upgradeTower(tower, button.dataset.upgrade)) {
        const after = towerStats(tower);
        upgradeFeedback = { tower, changed: Object.keys(before).filter((key) => before[key] !== after[key]),
          until: performance.now() + 700 };
        upgradeRejection = null;
        showPurchaseFeedback(tower, coins - game.coins);
        audio.play("waveEnd");
        if (hadFocus) selectedTitle.focus({ preventScroll: true });
      } else {
        const option = towerUpgrades[tower.type]?.[button.dataset.upgrade];
        const reason = option && !tower.upgrade && !gameEnded() && game.coins < option.price
          ? `Need ${option.price - game.coins} more coins.` : game.message;
        upgradeRejection = { tower, reason, until: performance.now() + 1800 };
        game.message = reason;
        gameAnnouncer.textContent = reason;
      }
    }
    render();
    updateInterface();
  });
  targetButtons.forEach((button) => {
    button.addEventListener("click", (event) => {
      if (activeScene || openingPending) return;
      audio.unlock(event);
      const tower = selectedPlacedTower;
      const priority = button.dataset.priority;
      if (tower && tower.targetPriority !== priority && simulation.setTargetPriority(tower, priority)) {
        const target = simulation.selectTargets(tower, towers[tower.type])[0]?.enemy;
        const label = priority === "first" ? "First" : "Last";
        const text = `Targeting: ${label}${target ? "" : " - No enemy in range"}`;
        targetFeedback = target ? { tower, enemy: target, until: performance.now() + 250 } : null;
        targetNotice = { text, until: performance.now() + 1200 };
        selectionNote.textContent = text;
        gameAnnouncer.textContent = text;
        render();
      }
      updateInterface();
    });
  });
  function changeSound(event) {
    const previousLevel = audio.level;
    const level = audio.level === 1 ? 0.5 : audio.level === 0.5 ? 0 : 1;
    audio.setLevel(level);
    syncMusic();
    if (level === 0) clearTimeout(announcementExitSoundTimer);
    else audio.unlock(event);
    const percentage = `${level * 100}%`;
    soundToggle.querySelector(".sound-level").textContent = percentage;
    soundToggle.setAttribute("aria-label", `Sound: ${percentage}`);
    soundToggle.dataset.level = level;
    cutsceneSound.textContent = `Sound ${percentage}`;
    cutsceneSound.setAttribute("aria-label", `Sound: ${percentage}`);
    startSound.textContent = `Sound ${percentage}`;
    startSound.setAttribute("aria-label", `Sound: ${percentage}`);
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
  soundToggle.addEventListener("click", (event) => {
    if (!activeScene) changeSound(event);
  });
  cutsceneSound.addEventListener("click", changeSound);
  startSound.addEventListener("click", changeSound);
  function changeMusic(event) {
    musicEnabled = !musicEnabled;
    audio.unlock(event);
    const state = musicEnabled ? "On" : "Off";
    musicToggle.setAttribute("aria-pressed", String(musicEnabled));
    musicToggle.querySelector(".sound-level").textContent = state;
    musicChoices.forEach((button) => {
      button.setAttribute("aria-pressed", String(musicEnabled));
      button.textContent = `Music ${state}`;
    });
    if (!musicEnabled) {
      musicStatus.textContent = "";
      sceneMusicStatus.textContent = "";
    }
    syncMusic();
  }
  musicToggle.addEventListener("click", changeMusic);
  musicChoices.forEach((button) => button.addEventListener("click", changeMusic));
  startGate.addEventListener("cancel", (event) => event.preventDefault());
  startButton.addEventListener("click", (event) => {
    if (!awaitingStart) return;
    audio.unlock(event);
    unlockSceneHorn();
    awaitingStart = false;
    syncMusic();
    if (mapIndex !== 0) setOpeningPending(false);
    startGate.close();
    updateInterface();
  });
  canvas.addEventListener("pointermove", (event) => {
    pointer = canvasPoint(event);
    rejectedPlacement = null;
    if (selectedTower) {
      selectionNote.textContent = `${towers[selectedTower].name} tower selected. Click the field to place it.`;
    }
    hoverPointer = event.pointerType === "touch" ? null : pointer;
  });
  canvas.addEventListener("pointerleave", () => { pointer = hoverPointer = null; });
  canvas.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch") hoverPointer = null;
  });
  const gameLayout = document.querySelector(".game-layout");
  const sidebar = document.querySelector(".sidebar");
  const wavePanel = document.querySelector(".wave-panel");

  function updateWaveLayout() {
    let fits = false;
    if (window.matchMedia("(min-width: 1100px)").matches) {
      const measure = wavePanel.cloneNode(true);
      measure.classList.add("sidebar-wave", "sidebar-wave-measure");
      measure.querySelector("#move-on-option").hidden = false;
      measure.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
      measure.setAttribute("aria-hidden", "true");
      measure.inert = true;
      document.body.append(measure);
      const gap = parseFloat(getComputedStyle(sidebar).rowGap);
      const scale = sidebar.getBoundingClientRect().width / sidebar.offsetWidth;
      const top = sidebar.offsetHeight + gap;
      const height = measure.offsetHeight;
      fits = sidebar.getBoundingClientRect().bottom + gap * scale
        + measure.getBoundingClientRect().height + 8 * scale <= window.innerHeight;
      measure.remove();
      gameLayout.style.setProperty("--wave-top", `${top}px`);
      gameLayout.style.setProperty("--wave-height", `${height}px`);
    }
    gameLayout.classList.toggle("wave-in-sidebar", fits);
    wavePanel.classList.toggle("sidebar-wave", fits);
  }

  window.addEventListener("resize", () => {
    graphics.resize();
    if (!announcement.hidden) updateAnnouncementTravel();
    updateWaveLayout();
  });
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => graphics.resize()).observe(canvas);
    const layoutObserver = new ResizeObserver(updateWaveLayout);
    layoutObserver.observe(sidebar);
    layoutObserver.observe(wavePanel);
  }
  updateWaveLayout();
  canvas.addEventListener("click", (event) => {
    if (activeScene || openingPending) return;
    audio.unlock(event);
    const point = canvasPoint(event);
    const tower = towerAt(point);
    if (tower && (!selectedTower || Math.hypot(tower.x - point.x, tower.y - point.y) < 10)) {
      setSelectedTower(null);
      selectedPlacedTower = tower;
    }
    else if (selectedTower) {
      const previousCoins = game.coins;
      const placed = simulation.addTower(point.x, point.y, selectedTower);
      if (placed) {
        showPurchaseFeedback(placed, previousCoins - game.coins);
        audio.play("waveEnd");
        rejectedPlacement = null;
        setSelectedTower(null);
        selectedPlacedTower = placed;
      } else {
        const reason = simulation.placementError(point.x, point.y, selectedTower);
        if (reason) {
          pointer = event.pointerType === "touch" ? null : point;
          rejectedPlacement = { ...point, until: performance.now() + 1800 };
          selectionNote.textContent = reason;
          gameAnnouncer.textContent = reason;
        }
      }
    } else selectedPlacedTower = null;
    render();
    updateInterface();
  });

  resetGame({ showOpening: mapIndex === 0 });
  startGate.showModal();
  startButton.focus();
  requestAnimationFrame(frame);
})();
