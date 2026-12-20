"use strict";

(() => {
  const canvas = document.querySelector("#board");
  const livesDisplay = document.querySelector("#lives");
  const coinsDisplay = document.querySelector("#coins");
  const waveDisplay = document.querySelector("#wave");
  const mapName = document.querySelector("#map-name");
  const waveTitle = document.querySelector("#wave-title");
  const waveCopy = document.querySelector("#wave-copy");
  const waveButton = document.querySelector("#wave-button");
  const resetButton = document.querySelector("#reset-button");
  const soundToggle = document.querySelector("#sound-toggle");
  const boardMessage = document.querySelector("#board-message");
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
  const selectedStats = document.querySelector("#selected-stats");
  const selectedEffect = document.querySelector("#selected-effect");
  const upgradeOptions = document.querySelector("#upgrade-options");
  const targetButtons = [...document.querySelectorAll("[data-priority]")];
  const sellButton = document.querySelector("#sell-button");
  const speedButtons = [...document.querySelectorAll(".speed-button")];

  const {
    balance: {
      startingCoins, startingLives, initialEnemySpawnDelay, baseAttackInterval,
      simulationStep,
    },
    towers, towerUpgrades, maps, goblinPalette, enemyCountForWave, enemyHpMultiplierForWave,
    enemyWaveMilestoneMultiplier, enemyStatsForWave, enemySpawnIntervalForWave, killRewardForLevel,
  } = window.TowerDefenceDefinitions;
  // Temporary Map 2 review shortcut; normal play starts on Map 1.
  let mapIndex = new URLSearchParams(window.location.search).get("map") === "2" ? 1 : 0;
  let currentMap = maps[mapIndex];
  let { width, height, grid } = currentMap;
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
  let selectedTower = "small";
  let selectedPlacedTower = null;
  let displayedUpgradeType = null;
  let lastAnnouncedState = null;
  let lastMessage = null;
  let announcementTimer;
  let announcementExitSoundTimer;
  const audio = new window.TowerDefenceAudio();

  function resetGame() {
    graphics.clearAnimations();
    simulation.reset();
    game = simulation.state;
    simulationAccumulator = 0;
    selectedTower = "small";
    selectedPlacedTower = null;
    pointer = null;
    lastAnnouncedState = null;
    lastMessage = null;
    mapName.textContent = `Map ${mapIndex + 1} · ${currentMap.name}`;
    setSelectedTower("small");
    setGameSpeed(1);
    render();
    updateInterface();
  }

  function setGameSpeed(speed) {
    game.simulationSpeed = speed;
    speedButtons.forEach((button) => {
      const selected = Number(button.dataset.speed) === speed;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
  }

  function setSelectedTower(type) {
    selectedTower = type;
    selectedPlacedTower = null;
    towerCards.forEach((card) => {
      const selected = card.dataset.tower === type;
      card.classList.toggle("selected", selected);
      card.setAttribute("aria-pressed", String(selected));
    });
    const definition = towers[type];
    selectionNote.textContent = `${definition.name} tower selected. Click the field to place it.`;
    canvas.style.cursor = "crosshair";
  }

  function playSimulationEvents() {
    simulation.drainEvents().forEach(({ name, delay, towerType }) => {
      if (name === "towerFire") audio.playTower(towerType);
      else audio.play(name, delay);
    });
  }

  function updateAnnouncementTravel() {
    const distance = (announcement.offsetWidth + announcementPlaque.offsetWidth) / 2 + 2;
    announcement.style.setProperty("--announcement-travel", `${distance}px`);
  }

  function showAnnouncement(title, subtitle = "") {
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
    announcementTimer = setTimeout(() => {
      announcement.hidden = true;
      announcement.classList.remove("is-visible");
    }, duration);
  }

  function getPlacementPreview() {
    if (!pointer || !selectedTower || game.gameState === "over" || towerAt(pointer)) return null;
    const x = Math.round(pointer.x / grid) * grid;
    const y = Math.round(pointer.y / grid) * grid;
    return {
      x,
      y,
      towerType: selectedTower,
      valid: simulation.placementError(x, y, selectedTower) === null,
    };
  }

  function render(time = performance.now()) {
    graphics.render({
      towers: game.towers,
      enemies: game.enemies,
      projectiles: game.projectiles,
      placementPreview: getPlacementPreview(),
      selectedTower: selectedPlacedTower,
      enemyPosition: (enemy) => simulation.enemyPosition(enemy),
      time,
    });
  }

  function updateUpgradeOptions(type, options) {
    if (displayedUpgradeType === type) return;
    upgradeOptions.replaceChildren();
    Object.entries(options).forEach(([branch, upgrade]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "upgrade-button";
      button.dataset.towerType = type;
      button.dataset.upgrade = branch;
      const title = document.createElement("strong");
      title.textContent = `${upgrade.name} · ${upgrade.price} coins`;
      const description = document.createElement("span");
      description.textContent = upgrade.description;
      button.append(title, description);
      upgradeOptions.append(button);
    });
    displayedUpgradeType = type;
  }

  function updateInterface() {
    const stateKey = `${game.gameState}:${game.wave}`;
    if (stateKey !== lastAnnouncedState) {
      if (game.gameState === "ready") {
        showAnnouncement(mapIndex === 0 ? "Welcome to Tower Defence" : `Map ${mapIndex + 1}: ${currentMap.name}`);
      } else if (game.gameState === "playing") {
        showAnnouncement(`Wave ${game.wave}`);
      } else if (game.gameState === "between") {
        if (game.wave === 20) {
          showAnnouncement("Level Cleared!", "Continue or move on!");
        } else {
          showAnnouncement(game.wave % 5 === 0 ? `${game.wave} Waves Cleared!` : "Wave Cleared");
        }
      } else if (game.gameState === "over") {
        showAnnouncement("Game Over");
      }
      lastAnnouncedState = stateKey;
      lastMessage = game.message;
    } else if (game.message !== lastMessage) {
      gameAnnouncer.textContent = game.message;
      lastMessage = game.message;
    }
    livesDisplay.textContent = String(game.lives);
    coinsDisplay.textContent = String(game.coins);
    waveDisplay.textContent = String(game.wave);
    boardMessage.textContent = game.message;
    moveOnOption.hidden = game.gameState !== "between" || game.wave < 20;
    moveOnButton.disabled = mapIndex + 1 >= maps.length;
    moveOnNote.textContent = moveOnButton.disabled
      ? "The next map is not available yet."
      : `Start Map ${mapIndex + 2} with fresh defences and resources.`;
    towerCards.forEach((card) => {
      card.classList.toggle("unaffordable", game.coins < towers[card.dataset.tower].price);
    });
    selectedPanel.hidden = !selectedPlacedTower;
    selectedEmpty.hidden = Boolean(selectedPlacedTower);
    if (selectedPlacedTower) {
      const definition = towers[selectedPlacedTower.type];
      const options = towerUpgrades[selectedPlacedTower.type] ?? {};
      const upgrade = Object.hasOwn(options, selectedPlacedTower.upgrade) ? options[selectedPlacedTower.upgrade] : null;
      selectedTitle.textContent = upgrade ? upgrade.name : definition.name;
      const speedMultiplier = simulation.attackSpeedMultiplier(selectedPlacedTower);
      const speed = Number((definition.speed * speedMultiplier).toFixed(2));
      selectedStats.textContent = `Damage ${simulation.towerDamage(selectedPlacedTower)} · Targets ${simulation.targetCount(selectedPlacedTower)} · Speed ${speed} · Range ${definition.range}`;
      const bonus = Math.round((speedMultiplier - 1) * 100);
      selectedEffect.textContent = [
        upgrade ? null : definition.description,
        upgrade?.description,
        bonus ? `Attack speed bonus: +${bonus}%.` : null,
        Object.keys(options).length === 0 ? "No upgrades available yet." : null,
      ].filter(Boolean).join(" ");
      updateUpgradeOptions(selectedPlacedTower.type, options);
      upgradeOptions.hidden = Object.keys(options).length === 0 || Boolean(selectedPlacedTower.upgrade);
      upgradeOptions.querySelectorAll("[data-upgrade]").forEach((button) => {
        button.disabled = game.gameState === "over" || game.coins < options[button.dataset.upgrade].price;
      });
      targetButtons.forEach((button) => {
        const selected = button.dataset.priority === (selectedPlacedTower.targetPriority ?? "first");
        button.classList.toggle("selected", selected);
        button.setAttribute("aria-pressed", String(selected));
        button.disabled = game.gameState === "over";
      });
      sellButton.textContent = `Sell for ${Math.floor(selectedPlacedTower.spent * 0.75)} coins`;
      sellButton.disabled = game.gameState === "over";
    }

    if (game.gameState === "ready") {
      waveTitle.textContent = "Ready?";
      waveCopy.textContent = "Enemies follow the winding trail. Hold the gate as each wave grows tougher.";
      waveButton.textContent = "Start first wave";
      waveButton.disabled = false;
    } else if (game.gameState === "playing") {
      waveTitle.textContent = `Wave ${game.wave} underway`;
      waveCopy.textContent = `${game.enemies.length + game.spawnRemaining} enemies left in this wave.`;
      waveButton.textContent = "Wave in progress";
      waveButton.disabled = true;
    } else if (game.gameState === "between") {
      waveTitle.textContent = `Wave ${game.wave} clear`;
      waveCopy.textContent = game.wave % 5 === 0
        ? `Congratulations! You cleared wave ${game.wave}!`
        : "Your defences held. Upgrade or add towers before the next wave.";
      waveButton.textContent = `Start wave ${game.wave + 1}`;
      waveButton.disabled = false;
    } else {
      waveTitle.textContent = "Game over";
      waveCopy.textContent = `${game.kills} enemies defeated. Rebuild and try again.`;
      waveButton.textContent = "Defence lost";
      waveButton.disabled = true;
    }
  }

  function frame(timestamp) {
    const delta = lastFrame === 0 ? 0 : Math.max(0, Math.min((timestamp - lastFrame) / 1000, 0.05));
    lastFrame = timestamp;
    simulationAccumulator += delta * game.simulationSpeed;
    while (simulationAccumulator >= simulationStep) {
      simulation.update(simulationStep);
      graphics.advanceAnimations(simulationStep);
      // Capture shots that may expire before the next rendered frame.
      graphics.observeProjectiles(game.projectiles, timestamp);
      playSimulationEvents();
      simulationAccumulator -= simulationStep;
    }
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
    return game.towers.find((tower) => Math.hypot(tower.x - point.x, tower.y - point.y) <= 18);
  }

  towerCards.forEach((card) => {
    card.addEventListener("click", (event) => {
      audio.unlock(event);
      setSelectedTower(card.dataset.tower);
    });
  });
  speedButtons.forEach((button) => {
    button.addEventListener("click", (event) => {
      audio.unlock(event);
      setGameSpeed(Number(button.dataset.speed));
    });
  });
  waveButton.addEventListener("click", (event) => {
    audio.unlock(event);
    simulation.startWave();
    playSimulationEvents();
    updateInterface();
  });
  moveOnButton.addEventListener("click", (event) => {
    if (game.gameState !== "between" || game.wave < 20 || mapIndex + 1 >= maps.length) return;
    audio.unlock(event);
    mapIndex += 1;
    currentMap = maps[mapIndex];
    ({ width, height, grid } = currentMap);
    simulation = new window.TowerDefenceSimulation(currentMap);
    graphics = createGraphics();
    resetGame();
  });
  resetButton.addEventListener("click", (event) => {
    if (window.confirm("Reset the game? All current progress will be lost.")) {
      audio.unlock(event);
      resetGame();
    }
  });
  sellButton.addEventListener("click", (event) => {
    audio.unlock(event);
    if (selectedPlacedTower && simulation.sellTower(selectedPlacedTower)) {
      graphics.forgetTower(selectedPlacedTower);
      selectedPlacedTower = null;
    }
    render();
    updateInterface();
  });
  upgradeOptions.addEventListener("click", (event) => {
    const button = event.target.closest("[data-upgrade]");
    if (!button || !upgradeOptions.contains(button)) return;
    audio.unlock(event);
    if (selectedPlacedTower) simulation.upgradeTower(selectedPlacedTower, button.dataset.upgrade);
    render();
    updateInterface();
  });
  targetButtons.forEach((button) => {
    button.addEventListener("click", (event) => {
      audio.unlock(event);
      if (selectedPlacedTower) simulation.setTargetPriority(selectedPlacedTower, button.dataset.priority);
      updateInterface();
    });
  });
  soundToggle.addEventListener("click", (event) => {
    const level = audio.level === 1 ? 0.5 : audio.level === 0.5 ? 0 : 1;
    audio.setLevel(level);
    if (level === 0) clearTimeout(announcementExitSoundTimer);
    else audio.unlock(event);
    const percentage = `${level * 100}%`;
    soundToggle.querySelector(".sound-level").textContent = percentage;
    soundToggle.setAttribute("aria-label", `Sound: ${percentage}`);
    soundToggle.dataset.level = level;
  });
  canvas.addEventListener("pointermove", (event) => { pointer = canvasPoint(event); });
  canvas.addEventListener("pointerleave", () => { pointer = null; });
  window.addEventListener("resize", () => {
    graphics.resize();
    if (!announcement.hidden) updateAnnouncementTravel();
  });
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => graphics.resize()).observe(canvas);
  }
  canvas.addEventListener("click", (event) => {
    audio.unlock(event);
    const point = canvasPoint(event);
    const tower = towerAt(point);
    if (tower) selectedPlacedTower = tower;
    else {
      const placed = simulation.addTower(point.x, point.y, selectedTower);
      if (placed) selectedPlacedTower = placed;
    }
    render();
    updateInterface();
  });

  resetGame();
  requestAnimationFrame(frame);
})();
