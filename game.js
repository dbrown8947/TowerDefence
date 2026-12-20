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
  const towerCards = [...document.querySelectorAll(".tower-card")];
  const speedButtons = [...document.querySelectorAll(".speed-button")];

  const width = canvas.width;
  const height = canvas.height;
  const startingCoins = 100;
  const startingLives = 20;
  const midgameHpStartWave = 12;
  const midgameHpEndWave = 20;
  const midgameHpMultiplier = 1.05;
  const escalatingHpStartWave = 21;
  const escalatingHpMultiplier = 1.24;
  const enemySpeedIncreasePerLateWave = 0.015;
  const enemySpawnIntervalDecreasePerLateWave = 0.01;
  const minimumEnemySpawnInterval = 0.32;
  const initialEnemySpawnDelay = 0.1;
  const killRewardsByLevel = [4, 5, 6];
  const baseAttackInterval = 1.24;
  const simulationStep = 1 / 60;
  const roadWidth = 63;
  const roadInnerWidth = 53;
  const roadHalfWidth = roadWidth / 2;
  const grid = 40;
  const minimumTowerSpacing = 32;
  const path = [
    { x: -18, y: 92 },
    { x: 218, y: 92 },
    { x: 218, y: 236 },
    { x: 454, y: 236 },
    { x: 454, y: 112 },
    { x: 704, y: 112 },
    { x: 704, y: 408 },
    { x: 520, y: 408 },
    { x: 520, y: 500 },
    { x: 920, y: 500 },
  ];
  const towers = {
    small: { name: "Trail Warden", displayName: "Trail Warden", price: 30, damage: 1, targets: 1, speed: 1, range: 129, color: "#b8edbd" },
    fast: { name: "Gearshot", displayName: "Gearshot", price: 85, damage: 1, targets: 1, speed: 3, range: 129, color: "#91cdef" },
    tall: { name: "Anvil Spire", displayName: "Anvil Spire", price: 100, damage: 3, targets: 1, speed: 1.25, range: 159, color: "#efb788" },
    wide: { name: "Twin-Furnace", displayName: "Twin-Furnace", price: 115, damage: 1, targets: 2, speed: 1.5, range: 137, color: "#84d9d2" },
  };
  const killRewardForLevel = (level) => killRewardsByLevel[Math.min(Math.max(Math.floor(level), 1), killRewardsByLevel.length) - 1];
  const pathLengths = [];
  let totalPathLength = 0;
  for (let i = 1; i < path.length; i += 1) {
    const length = Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
    pathLengths.push(length);
    totalPathLength += length;
  }

  function enemyCountForWave(wave) {
    return 5 + wave * 2;
  }

  function enemyHpMultiplierForWave(wave) {
    const midgameWaveCount = Math.max(0, Math.min(
      wave - midgameHpStartWave + 1,
      midgameHpEndWave - midgameHpStartWave + 1,
    ));
    const lateWaveCount = Math.max(0, wave - escalatingHpStartWave + 1);
    return Math.pow(midgameHpMultiplier, midgameWaveCount) * Math.pow(escalatingHpMultiplier, lateWaveCount);
  }

  function enemyWaveMilestoneMultiplier(wave) {
    return 1 + 0.1 * Math.floor(wave / 5);
  }

  function enemyStatsForWave(wave, spawnRemaining) {
    const level = 1 + Math.floor((wave - 1) / 2) + (wave >= 3 && spawnRemaining % 4 === 1 ? 1 : 0);
    const lateWaveCount = Math.max(0, wave - 20);
    return {
      level,
      hp: Math.ceil((level + 3) * enemyHpMultiplierForWave(wave) * enemyWaveMilestoneMultiplier(wave)),
      speed: (39 + wave * 4 + level * 2) * 1.15 * (1 + lateWaveCount * enemySpeedIncreasePerLateWave),
    };
  }

  function enemySpawnIntervalForWave(wave) {
    const existingInterval = Math.max(0.46, 0.92 - wave * 0.045);
    const lateWaveCount = Math.max(0, wave - 20);
    return Math.max(minimumEnemySpawnInterval, existingInterval - lateWaveCount * enemySpawnIntervalDecreasePerLateWave);
  }

  window.TowerDefenceRules = Object.freeze({
    attackInterval: baseAttackInterval,
    enemyCountForWave,
    enemyHpMultiplierForWave,
    enemyWaveMilestoneMultiplier,
    enemySpawnIntervalForWave,
    enemyStatsForWave,
    firstSpawnDelay: initialEnemySpawnDelay,
    killRewardForLevel,
    pathLength: totalPathLength,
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
  });

  let game;
  let lastFrame = 0;
  let simulationAccumulator = 0;
  let pointer = null;
  let selectedTower = "small";
  let audioContext = null;
  let audioUnavailable = false;
  let lastTowerFireSoundAt = -Infinity;

  const audioSequences = {
    towerFire: [{ frequency: 760, offset: 0, duration: 0.035, volume: 0.008, type: "triangle" }],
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

  function getAudioContext() {
    if (audioContext || audioUnavailable) return audioContext;
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (typeof AudioContextConstructor !== "function") {
      audioUnavailable = true;
      return null;
    }
    try {
      audioContext = new AudioContextConstructor();
    } catch {
      audioUnavailable = true;
    }
    return audioContext;
  }

  function unlockAudio(event) {
    if (!event.isTrusted) return;
    const context = getAudioContext();
    if (!context || context.state !== "suspended") return;
    try {
      context.resume()?.catch(() => {});
    } catch {
      audioUnavailable = true;
    }
  }

  function playAudioCue(name, delay = 0) {
    const sequence = audioSequences[name];
    if (!sequence || audioUnavailable) return;
    if (name === "towerFire") {
      const now = performance.now();
      if (now - lastTowerFireSoundAt < 110) return;
      lastTowerFireSoundAt = now;
    }
    const context = audioContext;
    if (!context) return;

    const schedule = () => {
      if (context.state !== "running") return;
      try {
        const baseTime = context.currentTime + delay;
        sequence.forEach((note) => {
          const oscillator = context.createOscillator();
          const gain = context.createGain();
          const startTime = baseTime + note.offset;
          oscillator.type = note.type;
          oscillator.frequency.setValueAtTime(note.frequency, startTime);
          gain.gain.setValueAtTime(0.0001, startTime);
          gain.gain.exponentialRampToValueAtTime(note.volume, startTime + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.0001, startTime + note.duration);
          oscillator.connect(gain);
          gain.connect(context.destination);
          oscillator.start(startTime);
          oscillator.stop(startTime + note.duration + 0.01);
        });
      } catch {
        audioUnavailable = true;
      }
    };

    if (context.state === "running") {
      schedule();
      return;
    }
    try {
      context.resume()?.then(schedule, () => {});
    } catch {
      audioUnavailable = true;
    }
  }

  function resetGame() {
    game = {
      lives: startingLives,
      coins: startingCoins,
      wave: 0,
      simulationSpeed: 1,
      towers: [],
      enemies: [],
      projectiles: [],
      spawnRemaining: 0,
      spawnTimer: 0,
      gameState: "ready",
      message: "Choose a tower, place your defences, then start the first wave.",
      kills: 0,
    };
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
    selectionNote.textContent = `${definition.displayName} tower selected. Click the field to place it.`;
    canvas.style.cursor = "crosshair";
  }

  function startWave() {
    if (game.gameState !== "ready" && game.gameState !== "between") return;
    game.wave += 1;
    game.spawnRemaining = enemyCountForWave(game.wave);
    game.spawnTimer = initialEnemySpawnDelay;
    game.gameState = "playing";
    game.message = `Wave ${game.wave} incoming — keep the trail clear!`;
    playAudioCue("waveStart");
    updateInterface();
  }

  function placementError(x, y, type) {
    const definition = towers[type];
    if (game.coins < definition.price) {
      return `You need ${definition.price} coins for a ${definition.name} tower.`;
    }
    if (x < 28 || x > width - 28 || y < 28 || y > height - 28) {
      return "Place towers inside the field.";
    }
    if (isOnRoad(x, y)) {
      return "Keep the tower center off the road.";
    }
    if (game.towers.some((tower) => Math.hypot(tower.x - x, tower.y - y) < minimumTowerSpacing)) {
      return "Those towers would overlap. Choose another tile.";
    }
    return null;
  }

  function addTower(x, y) {
    if (game.gameState === "over") return;
    const definition = towers[selectedTower];
    const snapped = { x: Math.round(x / grid) * grid, y: Math.round(y / grid) * grid };
    const error = placementError(snapped.x, snapped.y, selectedTower);
    if (error) {
      game.message = error;
      updateInterface();
      return;
    }

    game.coins -= definition.price;
    game.towers.push({
      x: snapped.x,
      y: snapped.y,
      type: selectedTower,
      cooldown: 0.15,
    });
    game.message = `${definition.name} tower built. It will fire automatically when enemies enter range.`;
    updateInterface();
  }

  function distanceToPath(x, y) {
    let minDistance = Infinity;
    for (let i = 1; i < path.length; i += 1) {
      const a = path[i - 1];
      const b = path[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
      minDistance = Math.min(minDistance, Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy)));
    }
    return minDistance;
  }

  function isOnRoad(x, y) {
    return distanceToPath(x, y) <= roadHalfWidth;
  }

  function spawnEnemy() {
    const { level, hp, speed } = enemyStatsForWave(game.wave, game.spawnRemaining);
    game.enemies.push({
      distance: 0,
      level,
      hp,
      maxHp: hp,
      speed,
      radius: 11 + Math.min(level, 3),
      id: `${game.wave}-${game.spawnRemaining}-${Math.random()}`,
    });
    game.spawnRemaining -= 1;
  }

  function enemyPosition(enemy) {
    let distance = enemy.distance;
    for (let i = 0; i < pathLengths.length; i += 1) {
      const segmentLength = pathLengths[i];
      if (distance <= segmentLength) {
        const progress = distance / segmentLength;
        return {
          x: path[i].x + (path[i + 1].x - path[i].x) * progress,
          y: path[i].y + (path[i + 1].y - path[i].y) * progress,
        };
      }
      distance -= segmentLength;
    }
    return path[path.length - 1];
  }

  function fireTower(tower, definition) {
    const targets = game.enemies
      .filter((enemy) => enemy.hp > 0)
      .map((enemy) => ({ enemy, position: enemyPosition(enemy) }))
      .filter(({ position }) => Math.hypot(position.x - tower.x, position.y - tower.y) <= definition.range)
      .sort((a, b) => b.enemy.distance - a.enemy.distance)
      .slice(0, definition.targets);
    if (targets.length === 0) return false;
    targets.forEach(({ enemy, position }) => {
      enemy.hp -= definition.damage;
      game.projectiles.push({
        x: tower.x,
        y: tower.y,
        targetX: position.x,
        targetY: position.y,
        color: definition.color,
        type: tower.type,
        life: 0.16,
        maxLife: 0.16,
      });
    });
    playAudioCue("towerFire");
    return true;
  }

  function update(delta) {
    if (game.gameState !== "playing") {
      game.projectiles = game.projectiles.filter((projectile) => (projectile.life -= delta) > 0);
      return;
    }
    if (game.spawnRemaining > 0) {
      game.spawnTimer -= delta;
      if (game.spawnTimer <= 0) {
        spawnEnemy();
        game.spawnTimer = enemySpawnIntervalForWave(game.wave);
      }
    }

    game.enemies.forEach((enemy) => { enemy.distance += enemy.speed * delta; });

    game.towers.forEach((tower) => {
      tower.cooldown -= delta;
      if (tower.cooldown <= 0) {
        const definition = towers[tower.type];
        if (fireTower(tower, definition)) tower.cooldown = baseAttackInterval / definition.speed;
      }
    });

    game.enemies = game.enemies.filter((enemy) => {
      if (enemy.hp <= 0) {
        game.kills += 1;
        game.coins += killRewardForLevel(enemy.level);
        return false;
      }
      if (enemy.distance >= totalPathLength) {
        game.lives -= 1;
        return false;
      }
      return true;
    });
    game.projectiles = game.projectiles.filter((projectile) => (projectile.life -= delta) > 0);

    if (game.lives <= 0) {
      game.lives = 0;
      game.gameState = "over";
      game.message = "The gate has fallen. Reset to build a new defence.";
      playAudioCue("waveEnd");
    } else if (game.spawnRemaining === 0 && game.enemies.length === 0) {
      game.gameState = "between";
      const milestone = game.wave % 5 === 0;
      game.message = milestone
        ? `Congratulations! Wave ${game.wave} cleared!`
        : `Wave ${game.wave} cleared! Take a breath, then start wave ${game.wave + 1}.`;
      playAudioCue("waveEnd");
      if (milestone) playAudioCue("milestone", 0.24);
    }
  }

  function getPlacementPreview() {
    if (!pointer || !selectedTower || game.gameState === "over") return null;
    const x = Math.round(pointer.x / grid) * grid;
    const y = Math.round(pointer.y / grid) * grid;
    return {
      x,
      y,
      towerType: selectedTower,
      valid: placementError(x, y, selectedTower) === null,
    };
  }

  function render() {
    graphics.render({
      towers: game.towers,
      enemies: game.enemies,
      projectiles: game.projectiles,
      placementPreview: getPlacementPreview(),
      enemyPosition,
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
      update(simulationStep);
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
      unlockAudio(event);
      setSelectedTower(card.dataset.tower);
    });
  });
  speedButtons.forEach((button) => {
    button.addEventListener("click", (event) => {
      unlockAudio(event);
      setGameSpeed(Number(button.dataset.speed));
    });
  });
  waveButton.addEventListener("click", (event) => {
    unlockAudio(event);
    startWave();
  });
  resetButton.addEventListener("click", (event) => {
    unlockAudio(event);
    resetGame();
  });
  canvas.addEventListener("pointermove", (event) => { pointer = canvasPoint(event); });
  canvas.addEventListener("pointerleave", () => { pointer = null; });
  canvas.addEventListener("click", (event) => {
    unlockAudio(event);
    const point = canvasPoint(event);
    addTower(point.x, point.y);
  });

  resetGame();
  requestAnimationFrame(frame);
})();
