"use strict";

(() => {
  const balance = {
    startingCoins: 100,
    startingLives: 20,
    midgameHpStartWave: 12,
    midgameHpEndWave: 20,
    midgameHpMultiplier: 1.05,
    maxWave: 100,
    enemySpeedIncreasePerLateWave: 0.015,
    enemySpawnIntervalDecreasePerLateWave: 0.01,
    minimumEnemySpawnInterval: 0.32,
    initialEnemySpawnDelay: 0.1,
    killRewardsByLevel: [4, 5, 6],
    baseAttackInterval: 1.24,
    simulationStep: 1 / 60,
    minimumTowerSpacing: 18,
    towerFootprintRadius: 10,
  };
  const towers = {
    small: { name: "Trail Warden", price: 30, damage: 1, targets: 1, speed: 1, range: 129, color: "#b8edbd",
      flavor: "A steady eye on the road and a bolt for every trespasser." },
    fast: { name: "Gearshot", price: 75, damage: 1, targets: 1, speed: 3, range: 129, color: "#91cdef",
      flavor: "A tireless contraption that keeps the bolts flying." },
    tall: { name: "Anvil Spire", price: 90, damage: 3, targets: 1, speed: 1.25, range: 159, color: "#efb788",
      flavor: "A heavy hammer for foes that refuse to fall." },
    wide: { name: "Twin-Furnace", price: 120, damage: 1, targets: 2, speed: 2, range: 137, color: "#84d9d2",
      flavor: "Twin furnaces share their heat with more than one foe." },
    ember: { name: "Ember Brewer", price: 110, damage: 1, targets: 1, speed: 1, range: 129, color: "#f5a45f",
      burnDamage: 1, burnDuration: 2, description: "Hits burn for 1 damage per game second for 2 game seconds.",
      flavor: "A travelling brewer serving sparks and slow-burning trouble." },
  };
  const upgradePrice = (type) => Math.ceil(towers[type].price * 1.5);
  const towerUpgrades = {
    small: {
      captain: {
        name: "Trail Captain", price: upgradePrice("small"), speedBonus: 0.2, color: "#e5bd63",
        description: "Other towers in the purple aura gain 20% attack speed. Captains stack additively.",
      },
      trapper: {
        name: "Trail Trapper", price: upgradePrice("small"), slow: 0.5, duration: 3, color: "#8ed9c1",
        description: "Hits slow goblins by 50% for 3 game seconds, refreshing on each hit.",
      },
    },
    fast: {
      overclock: {
        name: "Gearshot Overclock", price: 35, speedBonus: 0.5, color: "#f0ac62",
        description: "Fires 50% faster. Speed bonuses stack additively.",
      },
      ricochet: {
        name: "Gearshot Ricochet", price: 95, targets: 2, color: "#bca4eb",
        description: "Each shot hits up to 2 goblins in range for 1 damage each.",
      },
    },
    tall: {
      crusher: {
        name: "Anvil Crusher", price: 110, damage: 6, color: "#e5aa66",
        description: "Deals 6 damage to one goblin per strike.",
      },
      shockwave: {
        name: "Anvil Shockwave", price: upgradePrice("tall"),
        splashDamage: 1, splashRadius: 50, color: "#83c6e5",
        description: "Deals 3 damage to the target and 1 to other goblins within 50 board units.",
      },
    },
    wide: {
      fourfold: {
        name: "Fourfold Forge", price: 165, targets: 4, color: "#81d8cb",
        description: "Hits up to 4 goblins in range for 1 damage each per volley.",
      },
      explosive: {
        name: "Explosive Furnace", price: 203,
        splashRadius: 50, color: "#f08c62",
        description: "Fires at up to 2 goblins; each blast deals 1 damage within 50 board units. Each goblin is hit once per volley.",
      },
    },
    ember: {
      forgefire: {
        name: "Forgefire Brewer", price: upgradePrice("ember"), burnDamage: 2, color: "#f6ca63",
        description: "Hits deal 1 damage and burn the target for 2 damage per game second for 2 seconds.",
      },
      wildfire: {
        name: "Wildfire Brewer", price: upgradePrice("ember"), burnRadius: 50, color: "#d8a2df",
        description: "Hits deal 1 damage to the target and burn living goblins within 50 board units for 1 damage per game second for 2 seconds.",
      },
    },
  };
  const map = {
    name: "Grassland",
    width: 900,
    height: 560,
    grid: 40,
    roadWidth: 63,
    roadInnerWidth: 53,
    buildingFootprints: [
      { minX: 0, maxX: 126, minY: 11, maxY: 59 },
      { minX: 0, maxX: 126, minY: 125, maxY: 173 },
      { minX: 774, maxX: 900, minY: 419, maxY: 467 },
      { minX: 774, maxX: 900, minY: 533, maxY: 560 },
    ],
    path: [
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
    ],
  };
  const lavaPoolOutline = [
    [22, 64], [30, 47], [44, 43], [50, 31], [69, 34], [82, 24],
    [99, 30], [114, 23], [130, 31], [148, 28], [156, 39], [172, 43],
    [179, 56], [174, 70], [180, 81], [164, 93], [150, 94], [140, 104],
    [122, 100], [105, 109], [88, 102], [73, 107], [60, 96], [43, 97],
    [36, 85], [25, 81],
  ];
  const maps = [
    map,
    {
      ...map,
      name: "Stonehold",
      terrain: "stone",
      buildingFootprints: [
        { minX: 22, maxX: 86, minY: 45, maxY: 99 },
        { minX: 788, maxX: 840, minY: 56, maxY: 99 },
      ],
      path: [
        { x: -18, y: 180 },
        { x: 160, y: 180 },
        { x: 160, y: 400 },
        { x: 360, y: 400 },
        { x: 360, y: 120 },
        { x: 560, y: 120 },
        { x: 560, y: 320 },
        { x: 760, y: 320 },
        { x: 760, y: 420 },
        { x: 920, y: 420 },
      ],
    },
    {
      ...map,
      name: "Cinderforge",
      terrain: "lava",
      lavaPools: [
        { x: -26, y: 380, width: 210, height: 137 },
        { x: 264, y: 22, width: 205, height: 133 },
        { x: 474, y: 382, width: 225, height: 146 },
        { x: 710, y: 379, width: 208, height: 135 },
      ],
      buildingFootprints: [
        { minX: 566, maxX: 716, minY: 20, maxY: 112 },
        { minX: 163, maxX: 291, minY: 420, maxY: 498 },
      ],
      path: [
        { x: -18, y: 200 },
        { x: 240, y: 200 },
        { x: 240, y: 360 },
        { x: 480, y: 360 },
        { x: 480, y: 200 },
        { x: 680, y: 200 },
        { x: 680, y: 320 },
        { x: 920, y: 320 },
      ],
    },
  ];
  const goblinPalette = [
    { body: "#d3b65e", light: "#e5d38f", dark: "#8b7438", armor: "#6f5b39", metal: "#8c806a", helmet: "#493c30" },
    { body: "#7aa4b6", light: "#afc8ca", dark: "#4b7485", armor: "#465e68", metal: "#7e8d8a", helmet: "#697a7a" },
    { body: "#c07562", light: "#e0ab89", dark: "#8c4c40", armor: "#75463b", metal: "#98705a", helmet: "#70453b" },
    { body: "#bd94da", armor: "#705187", helmet: "#614373" },
    { body: "#66c1ab", armor: "#376b61", helmet: "#2d594f" },
    { body: "#e1a15d", armor: "#83582f", helmet: "#704725" },
    { body: "#d17fae", armor: "#794861", helmet: "#63384f" },
    { body: "#b4c86f", armor: "#63723b", helmet: "#505e30" },
    { body: "#70a9ca", armor: "#416b81", helmet: "#35566a" },
    { body: "#c97a62", armor: "#7a493d", helmet: "#653b32" },
    { body: "#87c8bb", armor: "#4c776e", helmet: "#3d625a" },
  ];
  const killRewardForLevel = (level) => balance.killRewardsByLevel[Math.min(Math.max(Math.floor(level), 1), balance.killRewardsByLevel.length) - 1];
  const enemyCountForWave = (wave) => 5 + wave * 2;
  function enemyHpMultiplierForWave(wave) {
    const midgameWaveCount = Math.max(0, Math.min(
      wave - balance.midgameHpStartWave + 1,
      balance.midgameHpEndWave - balance.midgameHpStartWave + 1,
    ));
    return Math.pow(balance.midgameHpMultiplier, midgameWaveCount);
  }
  const enemyWaveMilestoneMultiplier = (wave) => 1 + 0.1 * Math.floor(wave / 5);
  function enemyStatsForWave(wave, spawnRemaining) {
    const stronger = wave >= 3 && spawnRemaining % 4 === 1;
    const level = 1 + Math.floor((wave - 1) / 2) + (stronger ? 1 : 0);
    const lateWaveCount = Math.max(0, wave - 20);
    return {
      level,
      hp: wave <= 20
        ? Math.ceil((level + 3) * enemyHpMultiplierForWave(wave) * enemyWaveMilestoneMultiplier(wave))
        : Math.round(29 + (wave - 20) * 221 / 80) + (stronger ? 2 : 0),
      speed: (39 + wave * 4 + level * 2) * 1.15 * (1 + lateWaveCount * balance.enemySpeedIncreasePerLateWave),
    };
  }
  const isBossWave = (wave) => wave >= 5 && wave <= balance.maxWave && wave % 5 === 0;
  function bossStatsForWave(wave) {
    const stats = enemyStatsForWave(wave, 2);
    return { ...stats, hp: stats.hp * (wave === 5 ? 2 : 3), speed: stats.speed * 0.75 };
  }
  function waveLineupForWave(wave) {
    const count = enemyCountForWave(wave);
    const groups = [];
    for (let remaining = count; remaining > 0; remaining -= 1) {
      const stats = enemyStatsForWave(wave, remaining);
      const group = groups.find(item =>
        item.level === stats.level && item.hp === stats.hp && item.speed === stats.speed);
      if (group) group.count += 1;
      else groups.push({ ...stats, count: 1 });
    }
    const boss = isBossWave(wave) ? bossStatsForWave(wave) : null;
    return { wave, groups, totalCount: count + (boss ? 1 : 0), boss };
  }
  function enemySpawnIntervalForWave(wave) {
    const existingInterval = Math.max(0.46, 0.92 - wave * 0.045);
    const lateWaveCount = Math.max(0, wave - 20);
    return Math.max(balance.minimumEnemySpawnInterval, existingInterval - lateWaveCount * balance.enemySpawnIntervalDecreasePerLateWave);
  }

  globalThis.TowerDefenceDefinitions = {
    balance, towers, towerUpgrades, map, maps, goblinPalette, lavaPoolOutline,
    enemyCountForWave, enemyHpMultiplierForWave, enemyWaveMilestoneMultiplier,
    enemyStatsForWave, bossStatsForWave, isBossWave, waveLineupForWave,
    enemySpawnIntervalForWave, killRewardForLevel,
  };
})();
