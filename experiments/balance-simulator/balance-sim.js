"use strict";

(() => {
  const spots = [
    { x: 160, y: 200 },
    { x: 320, y: 200 },
    { x: 400, y: 280 },
    { x: 600, y: 360 },
    { x: 760, y: 360 },
    { x: 600, y: 160 },
    { x: 760, y: 200 },
    { x: 320, y: 360 },
    { x: 840, y: 360 },
    { x: 280, y: 320 },
    { x: 160, y: 320 },
    { x: 840, y: 240 },
    { x: 80, y: 160 },
    { x: 560, y: 440 },
    { x: 400, y: 200 },
    { x: 520, y: 360 },
  ];
  const small = (spot) => ({ type: "small", spot });
  const strategies = [
    {
      id: "small-ramp",
      name: "Small ramp",
      opening: [0, 1, 2].map(small),
      queue: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map(small),
      description: "Spend most of the starting reserve on three Small towers, then add more in tile order.",
    },
    {
      id: "fast-focus",
      name: "Fast focus",
      opening: [
        { type: "fast", spot: 0 },
      ],
      queue: [
        { type: "fast", spot: 1 },
        small(2), { type: "fast", spot: 3 }, small(4), small(5), small(6), small(7), small(8), small(9), small(10), small(11), small(12), small(13), small(14), small(15),
      ],
      description: "Open with one Fast, then alternate Fast and Small purchases.",
    },
    {
      id: "tall-core",
      name: "Tall core (70% proxy)",
      opening: [
        { type: "tall", spot: 0 },
      ],
      queue: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((spot) => ({ type: "tall", spot })),
      description: "Open with one Tall, then reinvest in Tall along the fixed tiles (16 total).",
    },
    {
      id: "wide-focus",
      name: "Wide focus",
      opening: [
        small(0), small(1), small(2),
      ],
      queue: [
        { type: "wide", spot: 3 },
        small(4), { type: "wide", spot: 5 }, small(6), small(7), small(8), small(9), small(10), small(11), small(12), small(13), small(14), small(15),
      ],
      description: "Open with three Small towers, save for Wide, then add Wide and Small coverage.",
    },
  ];

  const frame = document.querySelector("#game-frame");
  const capInput = document.querySelector("#wave-cap");
  const strategySelect = document.querySelector("#strategy-select");
  const runButton = document.querySelector("#run-button");
  const status = document.querySelector("#run-status");
  const wave35Bound = document.querySelector("#wave35-bound");
  const resultsBody = document.querySelector("#results-body");
  const liveStatsBody = document.querySelector("#live-stats-body");
  const liveRewardsBody = document.querySelector("#live-rewards-body");
  const strategyList = document.querySelector("#strategy-list");
  let running = false;

  function renderStrategies() {
    strategies.forEach((strategy) => {
      const card = document.createElement("article");
      card.className = "strategy-card";
      const heading = document.createElement("h3");
      heading.textContent = strategy.name;
      const copy = document.createElement("p");
      const placements = (plan) => plan.map(({ type, spot }) => {
        const { x, y } = spots[spot];
        return `${type} @ ${x},${y}`;
      }).join(" → ");
      copy.textContent = `${strategy.description} Opening: ${placements(strategy.opening)}. Queue: ${placements(strategy.queue)}.`;
      card.append(heading, copy);
      strategyList.append(card);
    });
  }

  function gameDocument() {
    const doc = frame.contentDocument;
    if (!doc || !doc.querySelector("#board")) {
      throw new Error("The embedded game did not load. Serve this folder over HTTP and reload.");
    }
    return doc;
  }

  function readNumber(doc, selector) {
    const element = doc.querySelector(selector);
    if (!element) throw new Error(`Missing game element ${selector}.`);
    const value = Number(element.textContent);
    if (!Number.isFinite(value)) throw new Error(`Invalid number in game element ${selector}.`);
    return value;
  }

  function readTowerPrice(doc, type) {
    const element = doc.querySelector(`.tower-card[data-tower="${type}"] .tower-price`);
    const match = element?.textContent.match(/\d+/);
    if (!match) throw new Error(`Could not read the ${type} tower price from the game.`);
    return Number(match[0]);
  }

  function renderLiveStats(doc) {
    const cards = [...doc.querySelectorAll(".tower-card")];
    if (cards.length === 0) throw new Error("No tower cards were found in the embedded game.");
    liveStatsBody.replaceChildren();
    cards.forEach((card) => {
      const row = document.createElement("tr");
      const name = card.querySelector(".tower-copy > strong")?.textContent.replace(/\s+/g, " ").trim();
      const metrics = [...card.querySelectorAll(".tower-metrics > span")].map((metric) => ({
        label: metric.querySelector(".metric-label")?.textContent.trim(),
        value: metric.querySelector(".metric-value")?.textContent.trim(),
      }));
      const expectedLabels = ["Damage", "Targets", "Speed", "Range"];
      if (!name || metrics.length !== expectedLabels.length ||
        metrics.some((metric, index) => metric.label !== expectedLabels[index] || !metric.value)) {
        throw new Error(`Could not read the displayed stats for ${card.dataset.tower || "a tower"}.`);
      }
      [name, ...metrics.map((metric) => metric.value), `${readTowerPrice(doc, card.dataset.tower)} coins`].forEach((value) => {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      });
      liveStatsBody.append(row);
    });

    const rewardForLevel = doc.defaultView?.TowerDefenceRules?.killRewardForLevel;
    if (typeof rewardForLevel !== "function") {
      throw new Error("The embedded game did not expose its live kill-reward rule.");
    }
    liveRewardsBody.replaceChildren();
    Array.from({ length: 12 }, (_, index) => index + 1).concat(20).forEach((level) => {
      const row = document.createElement("tr");
      [level, rewardForLevel(level)].forEach((value) => {
        const cell = document.createElement("td");
        cell.textContent = String(value);
        row.append(cell);
      });
      liveRewardsBody.append(row);
    });
  }

  function renderWave35Bound(doc) {
    const rules = doc.defaultView?.TowerDefenceRules;
    if (!rules) throw new Error("The embedded game did not expose its shared balance rules.");

    const targetWave = 35;
    const enemyCount = rules.enemyCountForWave(targetWave);
    const enemies = Array.from({ length: enemyCount }, (_, index) =>
      rules.enemyStatsForWave(targetWave, enemyCount - index));
    const maxReward = Math.max(...Array.from({ length: targetWave }, (_, index) =>
      rules.killRewardForLevel(index + 1)));
    const totalEnemyCount = Array.from({ length: targetWave }, (_, index) =>
      rules.enemyCountForWave(index + 1)).reduce((sum, count) => sum + count, 0);
    const optimisticCoins = rules.startingCoins + totalEnemyCount * maxReward;

    const bestTower = [...doc.querySelectorAll(".tower-card")].map((card) => {
      const metrics = Object.fromEntries([...card.querySelectorAll(".tower-metrics > span")].map((metric) => [
        metric.querySelector(".metric-label")?.textContent.trim(),
        Number(metric.querySelector(".metric-value")?.textContent),
      ]));
      const price = readTowerPrice(doc, card.dataset.tower);
      return {
        name: card.querySelector(".tower-copy > strong")?.textContent.replace(/\s+/g, " ").trim(),
        dpsPerCoin: (metrics.Damage * metrics.Targets * metrics.Speed / rules.attackInterval) / price,
      };
    }).sort((a, b) => b.dpsPerCoin - a.dpsPerCoin)[0];
    if (!bestTower?.name || !Number.isFinite(bestTower.dpsPerCoin)) {
      throw new Error("Could not calculate the strongest live tower efficiency.");
    }

    const requiredKills = Math.max(0, enemyCount - (rules.startingLives - 1));
    const requiredHp = enemies.map((enemy) => enemy.hp).sort((a, b) => a - b)
      .slice(0, requiredKills).reduce((sum, hp) => sum + hp, 0);
    const slowestSpeed = Math.min(...enemies.map((enemy) => enemy.speed));
    const longestWaveWindow = rules.firstSpawnDelay +
      (enemyCount - 1) * rules.enemySpawnIntervalForWave(targetWave) +
      rules.pathLength / slowestSpeed;
    const maximumDamage = optimisticCoins * bestTower.dpsPerCoin * longestWaveWindow;
    const provenImpossible = maximumDamage < requiredHp;
    wave35Bound.dataset.result = provenImpossible ? "pass" : "unproven";
    wave35Bound.textContent = `${provenImpossible ? "PASS" : "NOT PROVEN"}: even assuming every enemy through Wave ${targetWave} is killed and pays the highest live bounty, all coins are instantly spent on the most efficient tower (${bestTower.name}) with unlimited placement, all ${rules.startingLives} lives enter Wave ${targetWave}, and every tower fires continuously for the full ${longestWaveWindow.toFixed(1)}-second wave window, the maximum damage is ${Math.floor(maximumDamage).toLocaleString()} versus ${requiredHp.toLocaleString()} HP needed to kill ${requiredKills} of ${enemyCount} enemies and avoid exhausting those lives.`;
  }

  function waitFor(predicate, message, timeoutMs = 120000) {
    return new Promise((resolve, reject) => {
      const started = Date.now();
      const check = () => {
        try {
          if (predicate()) {
            resolve();
            return;
          }
        } catch (error) {
          reject(error);
          return;
        }
        if (Date.now() - started >= timeoutMs) {
          reject(new Error(message));
          return;
        }
        window.setTimeout(check, 100);
      };
      check();
    });
  }

  function clickCanvas(doc, spotIndex) {
    const canvas = doc.querySelector("#board");
    const rect = canvas.getBoundingClientRect();
    const spot = spots[spotIndex];
    if (!spot) throw new Error(`Unknown placement tile ${spotIndex}.`);
    canvas.dispatchEvent(new MouseEvent("click", {
      bubbles: true,
      clientX: rect.left + spot.x * rect.width / canvas.width,
      clientY: rect.top + spot.y * rect.height / canvas.height,
    }));
  }

  function selectTower(doc, type) {
    const card = doc.querySelector(`.tower-card[data-tower="${type}"]`);
    if (!card) throw new Error(`The game has no ${type} tower card.`);
    card.click();
  }

  function placeTower(doc, order, placement, counts) {
    const before = readNumber(doc, "#coins");
    selectTower(doc, placement.type);
    clickCanvas(doc, placement.spot);
    const after = readNumber(doc, "#coins");
    if (after >= before) {
      const reason = doc.querySelector("#board-message")?.textContent || "placement was rejected";
      throw new Error(`${order}: ${placement.type} at ${spots[placement.spot].x},${spots[placement.spot].y} failed (${reason}).`);
    }
    counts[placement.type] = (counts[placement.type] || 0) + 1;
  }

  function resetGame(doc) {
    doc.querySelector("#reset-button").click();
    const fastButton = doc.querySelector('.speed-button[data-speed="5"]');
    if (!fastButton) throw new Error("The game has no Fast (5×) speed control.");
    fastButton.click();
    return readNumber(doc, "#lives");
  }

  function clearWaveButton(doc) {
    return doc.querySelector("#wave-button");
  }

  async function runStrategy(strategy, waveCap, index, strategyCount) {
    const doc = gameDocument();
    const livesAtStart = resetGame(doc);
    const counts = {};
    strategy.opening.forEach((placement, placementIndex) => {
      placeTower(doc, `${strategy.name} opening ${placementIndex + 1}`, placement, counts);
    });
    let queueIndex = 0;
    let wavesCleared = 0;
    let spawnedTotal = 0;
    let outcome = "Wave cap reached";

    for (let wave = 1; wave <= waveCap; wave += 1) {
      status.textContent = `${index + 1}/${strategyCount}: ${strategy.name}, wave ${wave}/${waveCap}…`;
      const button = clearWaveButton(doc);
      if (button.disabled) throw new Error(`${strategy.name}: start-wave control was disabled before wave ${wave}.`);
      button.click();
      const initialWaveEnemies = doc.querySelector("#wave-copy").textContent.match(/^(\d+) enemies left/);
      if (!initialWaveEnemies) throw new Error(`${strategy.name}: could not read the initial wave enemy count.`);
      spawnedTotal += Number(initialWaveEnemies[1]);

      await waitFor(() => {
        const title = doc.querySelector("#wave-title").textContent;
        return title === "Game over" || title === `Wave ${wave} clear`;
      }, `${strategy.name}: wave ${wave} did not finish in time.`);

      if (doc.querySelector("#wave-title").textContent === "Game over") {
        outcome = "Game over";
        const copy = doc.querySelector("#wave-copy").textContent;
        const killMatch = copy.match(/^(\d+) enemies defeated\./);
        if (!killMatch) throw new Error(`${strategy.name}: could not read the game's game-over kill count.`);
        const lives = readNumber(doc, "#lives");
        return {
          strategy: strategy.name,
          counts,
          wavesCleared,
          wavesReached: readNumber(doc, "#wave"),
          outcome,
          kills: Number(killMatch[1]),
          leaks: livesAtStart - lives,
          lives,
          coins: readNumber(doc, "#coins"),
        };
      }

      wavesCleared += 1;
      if (wavesCleared === waveCap) break;

      while (queueIndex < strategy.queue.length) {
        const next = strategy.queue[queueIndex];
        const price = readTowerPrice(doc, next.type);
        if (readNumber(doc, "#coins") < price) break;
        placeTower(doc, `${strategy.name} expansion ${queueIndex + 1}`, next, counts);
        queueIndex += 1;
      }
    }

    const lives = readNumber(doc, "#lives");
    return {
      strategy: strategy.name,
      counts,
      wavesCleared,
      wavesReached: wavesCleared,
      outcome,
      kills: spawnedTotal - (livesAtStart - lives),
      leaks: livesAtStart - lives,
      lives,
      coins: readNumber(doc, "#coins"),
    };
  }

  function towerSummary(counts) {
    const entries = Object.entries(counts);
    return entries.length ? entries.map(([type, count]) => `${count} ${type}`).join(", ") : "none";
  }

  function addResult(result) {
    const row = document.createElement("tr");
    const values = [
      result.strategy,
      towerSummary(result.counts),
      `${result.wavesCleared} / ${result.wavesReached}`,
      result.outcome,
      result.kills,
      result.leaks,
      result.lives,
      result.coins,
    ];
    values.forEach((value, index) => {
      const cell = document.createElement("td");
      cell.textContent = String(value);
      if (index === 3) cell.className = result.outcome === "Game over" ? "outcome-over" : "outcome-cap";
      row.append(cell);
    });
    resultsBody.append(row);
  }

  frame.addEventListener("load", () => {
    try {
      renderLiveStats(gameDocument());
      renderWave35Bound(gameDocument());
    } catch (error) {
      status.textContent = `Could not read the embedded game: ${error.message}`;
    }
  });

  async function runAll() {
    if (running) return;
    const waveCap = Number(capInput.value);
    if (!Number.isInteger(waveCap) || waveCap < 1 || waveCap > 35) {
      status.textContent = "Choose a whole-number wave cap from 1 to 35.";
      capInput.focus();
      return;
    }
    const selectedStrategies = strategySelect.value === "all"
      ? strategies
      : strategies.filter((strategy) => strategy.id === strategySelect.value);
    if (selectedStrategies.length === 0) {
      status.textContent = "Choose a listed strategy.";
      strategySelect.focus();
      return;
    }

    running = true;
    runButton.disabled = true;
    capInput.disabled = true;
    strategySelect.disabled = true;
    resultsBody.replaceChildren();
    try {
      await waitFor(() => frame.contentDocument?.readyState === "complete", "The embedded game did not finish loading.");
      renderLiveStats(gameDocument());
      renderWave35Bound(gameDocument());
      for (let index = 0; index < selectedStrategies.length; index += 1) {
        try {
          addResult(await runStrategy(selectedStrategies[index], waveCap, index, selectedStrategies.length));
        } catch (error) {
          const row = document.createElement("tr");
          row.className = "outcome-error";
          const cell = document.createElement("td");
          cell.colSpan = 8;
          cell.textContent = `${selectedStrategies[index].name} failed: ${error.message}`;
          row.append(cell);
          resultsBody.append(row);
          throw error;
        }
      }
      status.textContent = selectedStrategies.length === 1
        ? `Finished ${selectedStrategies[0].name} at a ${waveCap}-wave cap or earlier game over.`
        : `Finished all ${selectedStrategies.length} strategies at a ${waveCap}-wave cap or earlier game over.`;
    } catch (error) {
      status.textContent = `Simulation stopped: ${error.message}`;
    } finally {
      running = false;
      runButton.disabled = false;
      capInput.disabled = false;
      strategySelect.disabled = false;
    }
  }

  renderStrategies();
  runButton.addEventListener("click", runAll);
})();
