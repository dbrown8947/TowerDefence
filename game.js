"use strict";

(() => {
  const canvas = document.querySelector("#board");
  const livesDisplay = document.querySelector("#lives");
  const coinsDisplay = document.querySelector("#coins");
  const waveDisplay = document.querySelector("#wave");
  const waveTitle = document.querySelector("#wave-title");
  const waveCopy = document.querySelector("#wave-copy");
  const waveButton = document.querySelector("#wave-button");
  const resetButton = document.querySelector("#reset-button");
  const boardMessage = document.querySelector("#board-message");
  const selectionNote = document.querySelector("#selection-note");
  const speedButtons = [...document.querySelectorAll(".speed-button")];

  const {
    balance: {
      startingCoins, startingLives, initialEnemySpawnDelay, baseAttackInterval,
      simulationStep,
    },
    towers, map, goblinPalette, enemyCountForWave, enemyHpMultiplierForWave,
    enemyWaveMilestoneMultiplier, enemyStatsForWave, enemySpawnIntervalForWave, killRewardForLevel,
  } = window.TowerDefenceDefinitions;
  const { width, height, path, grid, roadWidth, roadInnerWidth } = map;
  canvas.width = width;
  canvas.height = height;
  const towerList = document.querySelector(".tower-list");
  const cardTemplate = document.querySelector("#tower-card-template");
  for (const [type, definition] of Object.entries(towers)) {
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
  const simulation = new window.TowerDefenceSimulation(map);

  window.TowerDefenceRules = Object.freeze({
    attackInterval: baseAttackInterval,
    enemyCountForWave,
    enemyHpMultiplierForWave,
    enemyWaveMilestoneMultiplier,
    enemySpawnIntervalForWave,
    enemyStatsForWave,
    firstSpawnDelay: initialEnemySpawnDelay,
    killRewardForLevel,
    pathLength: simulation.totalPathLength,
    startingCoins,
    startingLives,
  });

  const graphics = new window.TowerDefenceGraphics({
    canvas,
    path,
    grid,
    roadWidth,
    roadInnerWidth,
    attackInterval: baseAttackInterval,
    towers,
    towerCards,
    goblinPalette,
  });

  let game;
  let lastFrame = 0;
  let simulationAccumulator = 0;
  let pointer = null;
  let selectedTower = "small";
  const audio = new window.TowerDefenceAudio();

  function resetGame() {
    simulation.reset();
    game = simulation.state;
    simulationAccumulator = 0;
    selectedTower = "small";
    pointer = null;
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
    simulation.drainEvents().forEach(({ name, delay }) => audio.play(name, delay));
  }

  function getPlacementPreview() {
    if (!pointer || !selectedTower || game.gameState === "over") return null;
    const x = Math.round(pointer.x / grid) * grid;
    const y = Math.round(pointer.y / grid) * grid;
    return {
      x,
      y,
      towerType: selectedTower,
      valid: simulation.placementError(x, y, selectedTower) === null,
    };
  }

  function render() {
    graphics.render({
      towers: game.towers,
      enemies: game.enemies,
      projectiles: game.projectiles,
      placementPreview: getPlacementPreview(),
      enemyPosition: (enemy) => simulation.enemyPosition(enemy),
    });
  }

  function updateInterface() {
    livesDisplay.textContent = String(game.lives);
    coinsDisplay.textContent = String(game.coins);
    waveDisplay.textContent = String(game.wave);
    boardMessage.textContent = game.message;
    towerCards.forEach((card) => {
      card.classList.toggle("unaffordable", game.coins < towers[card.dataset.tower].price);
    });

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
      playSimulationEvents();
      simulationAccumulator -= simulationStep;
    }
    render();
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
  resetButton.addEventListener("click", (event) => {
    audio.unlock(event);
    resetGame();
  });
  canvas.addEventListener("pointermove", (event) => { pointer = canvasPoint(event); });
  canvas.addEventListener("pointerleave", () => { pointer = null; });
  canvas.addEventListener("click", (event) => {
    audio.unlock(event);
    const point = canvasPoint(event);
    simulation.addTower(point.x, point.y, selectedTower);
    updateInterface();
  });

  resetGame();
  requestAnimationFrame(frame);
})();
