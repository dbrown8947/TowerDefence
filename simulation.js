"use strict";

(() => {
  const {
    balance, towers, enemyCountForWave, enemyStatsForWave,
    enemySpawnIntervalForWave, killRewardForLevel,
  } = globalThis.TowerDefenceDefinitions;

  class TowerDefenceSimulation {
    constructor({ width, height, path, grid, roadWidth }) {
      this.width = width;
      this.height = height;
      this.path = path;
      this.grid = grid;
      this.roadHalfWidth = roadWidth / 2;
      this.pathLengths = [];
      this.totalPathLength = 0;
      for (let i = 1; i < path.length; i += 1) {
        const length = Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
        this.pathLengths.push(length);
        this.totalPathLength += length;
      }
      this.reset();
    }

    reset() {
      this.state = {
        lives: balance.startingLives,
        coins: balance.startingCoins,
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
      this.events = [];
    }

    drainEvents() {
      return this.events.splice(0);
    }

    startWave() {
      const game = this.state;
      if (game.gameState !== "ready" && game.gameState !== "between") return;
      game.wave += 1;
      game.spawnRemaining = enemyCountForWave(game.wave);
      game.spawnTimer = balance.initialEnemySpawnDelay;
      game.gameState = "playing";
      game.message = `Wave ${game.wave} incoming — keep the trail clear!`;
      this.events.push({ name: "waveStart" });
    }

    distanceToPath(x, y) {
      let minDistance = Infinity;
      for (let i = 1; i < this.path.length; i += 1) {
        const a = this.path[i - 1];
        const b = this.path[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
        minDistance = Math.min(minDistance, Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy)));
      }
      return minDistance;
    }

    placementError(x, y, type) {
      const game = this.state;
      const definition = towers[type];
      if (game.coins < definition.price) {
        return `You need ${definition.price} coins for a ${definition.name} tower.`;
      }
      if (x < 28 || x > this.width - 28 || y < 28 || y > this.height - 28) {
        return "Place towers inside the field.";
      }
      if (this.distanceToPath(x, y) <= this.roadHalfWidth) {
        return "Keep the tower center off the road.";
      }
      if (game.towers.some((tower) => Math.hypot(tower.x - x, tower.y - y) < balance.minimumTowerSpacing)) {
        return "Those towers would overlap. Choose another tile.";
      }
      return null;
    }

    addTower(x, y, type) {
      const game = this.state;
      if (game.gameState === "over") return;
      const definition = towers[type];
      const snapped = { x: Math.round(x / this.grid) * this.grid, y: Math.round(y / this.grid) * this.grid };
      const error = this.placementError(snapped.x, snapped.y, type);
      if (error) {
        game.message = error;
        return;
      }
      game.coins -= definition.price;
      game.towers.push({ x: snapped.x, y: snapped.y, type, cooldown: 0.15 });
      game.message = `${definition.name} tower built. It will fire automatically when enemies enter range.`;
    }

    spawnEnemy() {
      const game = this.state;
      const { level, hp, speed } = enemyStatsForWave(game.wave, game.spawnRemaining);
      game.enemies.push({
        distance: 0, level, hp, maxHp: hp, speed,
        radius: 11 + Math.min(level, 3),
        id: `${game.wave}-${game.spawnRemaining}`,
      });
      game.spawnRemaining -= 1;
      this.events.push({ name: "goblinSpawn" });
    }

    enemyPosition(enemy) {
      let distance = enemy.distance;
      for (let i = 0; i < this.pathLengths.length; i += 1) {
        const segmentLength = this.pathLengths[i];
        if (distance <= segmentLength) {
          const progress = distance / segmentLength;
          return {
            x: this.path[i].x + (this.path[i + 1].x - this.path[i].x) * progress,
            y: this.path[i].y + (this.path[i + 1].y - this.path[i].y) * progress,
          };
        }
        distance -= segmentLength;
      }
      return this.path[this.path.length - 1];
    }

    fireTower(tower, definition) {
      const game = this.state;
      const targets = game.enemies
        .filter((enemy) => enemy.hp > 0)
        .map((enemy) => ({ enemy, position: this.enemyPosition(enemy) }))
        .filter(({ position }) => Math.hypot(position.x - tower.x, position.y - tower.y) <= definition.range)
        .sort((a, b) => b.enemy.distance - a.enemy.distance)
        .slice(0, definition.targets);
      if (targets.length === 0) return false;
      targets.forEach(({ enemy, position }) => {
        enemy.hp -= definition.damage;
        game.projectiles.push({
          x: tower.x, y: tower.y, targetX: position.x, targetY: position.y,
          color: definition.color, type: tower.type, damage: definition.damage, life: 0.16, maxLife: 0.16,
        });
      });
      this.events.push({ name: "towerFire", towerType: tower.type });
      return true;
    }

    update(delta) {
      const game = this.state;
      if (game.gameState !== "playing") {
        game.projectiles = game.projectiles.filter((projectile) => (projectile.life -= delta) > 0);
        return;
      }
      if (game.spawnRemaining > 0) {
        game.spawnTimer -= delta;
        if (game.spawnTimer <= 0) {
          this.spawnEnemy();
          game.spawnTimer = enemySpawnIntervalForWave(game.wave);
        }
      }
      game.enemies.forEach((enemy) => { enemy.distance += enemy.speed * delta; });
      game.towers.forEach((tower) => {
        tower.cooldown -= delta;
        if (tower.cooldown <= 0) {
          const definition = towers[tower.type];
          if (this.fireTower(tower, definition)) tower.cooldown = balance.baseAttackInterval / definition.speed;
        }
      });
      let escaped = false;
      game.enemies = game.enemies.filter((enemy) => {
        if (enemy.hp <= 0) {
          game.kills += 1;
          game.coins += killRewardForLevel(enemy.level);
          return false;
        }
        if (enemy.distance >= this.totalPathLength) {
          game.lives -= 1;
          escaped = true;
          return false;
        }
        return true;
      });
      game.projectiles = game.projectiles.filter((projectile) => (projectile.life -= delta) > 0);
      if (game.lives <= 0) {
        game.lives = 0;
        game.gameState = "over";
        game.message = "The gate has fallen. Reset to build a new defence.";
        this.events.push({ name: "gameOver" });
      } else {
        if (escaped) this.events.push({ name: "goblinEscape" });
        if (game.spawnRemaining === 0 && game.enemies.length === 0) {
          game.gameState = "between";
          const milestone = game.wave % 5 === 0;
          game.message = milestone
            ? `Congratulations! Wave ${game.wave} cleared!`
            : `Wave ${game.wave} cleared! Take a breath, then start wave ${game.wave + 1}.`;
          this.events.push({ name: "waveEnd" });
          if (milestone) this.events.push({ name: "milestone", delay: 0.24 });
        }
      }
    }
  }

  globalThis.TowerDefenceSimulation = TowerDefenceSimulation;
})();
