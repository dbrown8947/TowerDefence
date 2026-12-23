"use strict";

(() => {
  const maxBackingScale = 2;
  const resolutionSteps = 4;
  const portraitCache = new Map();

  function drawTowerPortrait(canvas, type, upgrade = null) {
    const key = `${type}:${upgrade ?? "base"}`;
    let portrait = portraitCache.get(key);
    if (!portrait) {
      const source = document.createElement("canvas");
      source.width = source.height = 288;
      const ctx = source.getContext("2d");
      if (!ctx) throw new Error(`Could not create portrait for ${type}.`);
      ctx.setTransform(3, 0, 0, 3, 144, 144);
      const { drawTowerShadow, drawTowerArt } = createTowerGraphics(ctx);
      drawTowerShadow(0, 0, type === "wide" ? 14 : type === "tall" ? 11 : 12);
      drawTowerArt(type, { type, x: 0, y: 0, upgrade }, { angles: [0], facing: 0, recoil: 0, idle: 0 });
      const pixels = ctx.getImageData(0, 0, 288, 288).data;
      let minX = 288, minY = 288, maxX = -1, maxY = -1;
      for (let y = 0; y < 288; y += 1) {
        for (let x = 0; x < 288; x += 1) {
          if (pixels[(y * 288 + x) * 4 + 3] <= 16) continue;
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
      }
      if (maxX < minX || maxY < minY || minX === 0 || minY === 0 || maxX === 287 || maxY === 287) {
        throw new Error(`Could not frame portrait for ${type}.`);
      }
      const size = Math.max(maxX - minX + 1, maxY - minY + 1) * 1.24;
      portrait = document.createElement("canvas");
      portrait.width = portrait.height = 192;
      const portraitContext = portrait.getContext("2d");
      if (!portraitContext) throw new Error(`Could not create portrait for ${type}.`);
      portraitContext.drawImage(source, (minX + maxX + 1 - size) / 2, (minY + maxY + 1 - size) / 2,
        size, size, 0, 0, 192, 192);
      portraitCache.set(key, portrait);
    }
    const context = canvas.getContext("2d");
    if (!context) throw new Error(`Could not draw portrait for ${type}.`);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(portrait, 0, 0, canvas.width, canvas.height);
  }

  class TowerDefenceGraphics {
    constructor({ canvas, path, roadWidth, roadInnerWidth, terrain, lavaPools, towers, towerCards, goblinPalette }) {
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not create the game canvas context.");

      const width = canvas.width;
      const height = canvas.height;
      const { drawBackground, setResolution } = createMapGraphics({ ctx, path, roadWidth, roadInnerWidth, width, height, terrain, lavaPools });
      const { drawTowerShadow, drawTowerArt } = createTowerGraphics(ctx);
      const { drawEnemy, drawFallenEnemy, bossPosition } = createGoblinGraphics({ ctx, path, goblinPalette, width, height });
      const { drawProjectiles } = createProjectileGraphics(ctx);
      const bloodLayer = document.createElement("canvas");
      bloodLayer.dataset.layer = "blood";
      bloodLayer.width = width * maxBackingScale;
      bloodLayer.height = height * maxBackingScale;
      const bloodCtx = bloodLayer.getContext("2d");
      if (!bloodCtx) throw new Error("Could not create the blood marks context.");
      bloodCtx.setTransform(maxBackingScale, 0, 0, maxBackingScale, 0, 0);
      const poolLayer = document.createElement("canvas");
      poolLayer.dataset.layer = "pools";
      poolLayer.width = width * maxBackingScale;
      poolLayer.height = height * maxBackingScale;
      const poolCtx = poolLayer.getContext("2d");
      if (!poolCtx) throw new Error("Could not create the blood pools context.");
      poolCtx.setTransform(maxBackingScale, 0, 0, maxBackingScale, 0, 0);
      const corpseLayer = document.createElement("canvas");
      corpseLayer.dataset.layer = "corpses";
      corpseLayer.width = width * maxBackingScale;
      corpseLayer.height = height * maxBackingScale;
      const corpseCtx = corpseLayer.getContext("2d");
      if (!corpseCtx) throw new Error("Could not create the fallen goblins context.");
      corpseCtx.setTransform(maxBackingScale, 0, 0, maxBackingScale, 0, 0);
      const { drawFallenEnemy: settleCorpse } = createGoblinGraphics({ ctx: corpseCtx, path, goblinPalette, width, height });
      const observedProjectiles = new WeakSet();
      const towerAttacks = new Map();
      const attackDuration = 260;
      const damageDuration = 0.65;
      const damageOffsets = [0, -1, 1, -2, 2];
      const maxBloodParticles = 360;
      const maxFallingCorpses = 100;
      const fallDuration = 0.35;
      const poolDuration = 1.25;
      let damageEffects = [];
      let bloodParticles = [];
      let fallingCorpses = [];
      let growingPools = [];
      let backingScale = 0;
      let auraTime = 0;
      let visualSeed = 2005;
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

      function visualRandom() {
        visualSeed = (visualSeed * 1664525 + 1013904223) >>> 0;
        return visualSeed / 4294967296;
      }

      this.resize = () => {
        const displayWidth = canvas.getBoundingClientRect().width || width;
        const requiredScale = displayWidth * (window.devicePixelRatio || 1) / width;
        const scale = Math.min(maxBackingScale, Math.max(1, Math.ceil(requiredScale * resolutionSteps) / resolutionSteps));
        if (backingScale === scale) return;
        backingScale = scale;
        canvas.width = width * scale;
        canvas.height = height * scale;
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        setResolution(scale);
      };

      function towerKey(tower) {
        return `${tower.type}:${tower.x}:${tower.y}`;
      }

      function canvasScale() {
        return canvas.getBoundingClientRect().width / width || 1;
      }

      function landBlood(particle) {
        bloodCtx.beginPath();
        bloodCtx.ellipse(particle.x + particle.dx, particle.y + particle.dy, particle.radius,
          particle.radius * particle.aspect, particle.rotation, 0, Math.PI * 2);
        bloodCtx.fillStyle = particle.color;
        bloodCtx.fill();
      }

      function drawBloodPool(context, pool, progress) {
        const scale = (0.12 + 0.88 * progress) * pool.radius / 24;
        context.save();
        context.translate(pool.x + pool.offsetX, pool.y + pool.offsetY);
        context.rotate(pool.rotation);
        context.scale(scale * pool.widthScale * pool.flip, scale * pool.heightScale);
        context.beginPath();
        context.moveTo(-26, -3);
        context.bezierCurveTo(-31, -10, -20, -14, -11, -13);
        context.bezierCurveTo(-3, -19 - pool.topLobe, 8, -15, 13, -13);
        context.bezierCurveTo(23, -15, 34 + pool.sideLobe, -9, 32, -4);
        context.bezierCurveTo(42 + pool.sideLobe, 0, 35, 7, 27, 8);
        context.bezierCurveTo(23, 15 + pool.bottomLobe, 12, 14, 6, 12);
        context.bezierCurveTo(-4, 17 + pool.bottomLobe, -15, 13, -17, 10);
        context.bezierCurveTo(-29, 11, -34, 5, -26, -3);
        context.closePath();
        context.fillStyle = "rgba(91, 13, 17, .9)";
        context.fill();
        context.beginPath();
        context.ellipse(1, 0, 21, 8, -.08, 0, Math.PI * 2);
        context.fillStyle = "rgba(70, 10, 14, .3)";
        context.fill();
        context.beginPath();
        context.ellipse(14, -5, 7, 1.3, -.12, 0, Math.PI * 2);
        context.fillStyle = "rgba(203, 76, 63, .5)";
        context.fill();
        context.restore();
      }

      function emitBlood(x, y) {
        for (let i = 0; i < 3; i += 1) {
          const angle = Math.random() * Math.PI * 2;
          const distance = 8 + Math.random() * 40;
          const particle = {
            x, y, dx: Math.cos(angle) * distance, dy: Math.sin(angle) * distance,
            radius: (0.5 + Math.random() * 0.35) * 1.2,
            aspect: 0.55 + visualRandom() * 0.45,
            rotation: angle + (visualRandom() - 0.5) * 1.2,
            color: i === 0 ? "rgba(151, 34, 30, .8)" : "rgba(108, 19, 20, .72)",
            age: 0, duration: 0.3 + Math.random() * 0.25,
          };
          if (reduceMotion.matches) landBlood(particle);
          else {
            if (bloodParticles.length >= maxBloodParticles) landBlood(bloodParticles.shift());
            bloodParticles.push(particle);
          }
        }
      }

      this.observeProjectiles = (projectiles, time) => {
        const shots = new Map();
        let spacing;
        let rise;
        projectiles.forEach((projectile) => {
          if (observedProjectiles.has(projectile)) return;
          observedProjectiles.add(projectile);
          if (projectile.damage > 0 && Number.isFinite(projectile.targetX) && Number.isFinite(projectile.targetY)) {
            emitBlood(projectile.targetX, projectile.targetY);
          }
          if (!projectile.splash) {
            const key = towerKey(projectile);
            if (!shots.has(key)) shots.set(key, []);
            shots.get(key).push(Math.atan2(projectile.targetY - projectile.y, projectile.targetX - projectile.x));
          }
          if (spacing === undefined) {
            const scale = canvasScale();
            spacing = Math.max(22, 18 / scale);
            rise = Math.max(18, 12 / scale);
          }
          const positions = damageOffsets.map((offset) =>
            Math.max(spacing / 2, Math.min(width - spacing / 2, projectile.targetX + offset * spacing)));
          const y = projectile.targetY - 25;
          const x = positions.find((candidate) => damageEffects.every((effect) =>
            Math.abs(effect.x - candidate) >= spacing ||
            Math.abs(effect.y - effect.age / damageDuration * rise - y) >= spacing
          )) ?? positions[positions.length - 1];
          damageEffects.push({
            x,
            y,
            damage: projectile.damage,
            age: 0,
          });
        });
        shots.forEach((angles, key) => towerAttacks.set(key, { angles, time }));
      };

      this.observeDeaths = (deaths) => {
        deaths.forEach((enemy) => {
          const angle = (visualRandom() < 0.5 ? -1 : 1) *
            (Math.PI / 2 + (visualRandom() - 0.5));
          const position = enemy.isBoss ? bossPosition(enemy, enemy.x, enemy.y, true) : enemy;
          const scale = enemy.isBoss ? enemy.visualScale : 1;
          growingPools.push({
            x: position.x, y: position.y, radius: enemy.radius * scale * (enemy.isBoss ? 1.75 : 1), age: 0,
            offsetX: (Math.sin(angle) * 5 + (visualRandom() - 0.5) * 2) * scale,
            offsetY: (-Math.cos(angle) * 5 + (visualRandom() - 0.5) * 2) * scale,
            widthScale: 0.82 + visualRandom() * 0.36, heightScale: 0.8 + visualRandom() * 0.4,
            rotation: angle - Math.sign(angle) * Math.PI / 2 + (visualRandom() - 0.5) * 0.3,
            flip: visualRandom() < 0.5 ? -1 : 1,
            topLobe: (visualRandom() - 0.5) * 9, sideLobe: (visualRandom() - 0.5) * 12,
            bottomLobe: (visualRandom() - 0.5) * 9,
          });
          if (reduceMotion.matches) settleCorpse(enemy, 1, angle);
          else {
            if (fallingCorpses.length >= maxFallingCorpses) {
              const overflow = fallingCorpses.shift();
              settleCorpse(overflow.enemy, 1, overflow.angle);
            }
            fallingCorpses.push({ enemy, age: 0, angle });
          }
        });
      };

      this.advanceAnimations = (delta) => {
        auraTime += delta;
        growingPools.forEach((pool) => { pool.age += delta; });
        growingPools = growingPools.filter((pool) => {
          if (pool.age < poolDuration - 1e-9) return true;
          drawBloodPool(poolCtx, pool, 1);
          return false;
        });
        damageEffects.forEach((effect) => { effect.age += delta; });
        damageEffects = damageEffects.filter((effect) => effect.age < damageDuration);
        bloodParticles.forEach((particle) => { particle.age += delta; });
        bloodParticles = bloodParticles.filter((particle) => {
          if (particle.age < particle.duration) return true;
          landBlood(particle);
          return false;
        });
        fallingCorpses.forEach((corpse) => { corpse.age += delta; });
        fallingCorpses = fallingCorpses.filter((corpse) => {
          if (corpse.age < fallDuration) return true;
          settleCorpse(corpse.enemy, 1, corpse.angle);
          return false;
        });
      };

      this.clearCorpses = () => {
        fallingCorpses = [];
        growingPools = [];
        corpseCtx.clearRect(0, 0, width, height);
        poolCtx.clearRect(0, 0, width, height);
      };

      this.clearAnimations = () => {
        auraTime = 0;
        visualSeed = 2005;
        towerAttacks.clear();
        damageEffects = [];
        bloodParticles = [];
        bloodCtx.clearRect(0, 0, width, height);
        this.clearCorpses();
      };

      this.forgetTower = (tower) => {
        towerAttacks.delete(towerKey(tower));
      };

      function towerPose(tower, time) {
        const attack = towerAttacks.get(towerKey(tower));
        const age = attack ? time - attack.time : attackDuration;
        const progress = Math.max(0, Math.min(1, age / attackDuration));
        return {
          angles: attack?.angles ?? [0],
          facing: attack ? attack.angles[0] : null,
          recoil: attack && age >= 0 && age < attackDuration ? Math.sin(progress * Math.PI) : 0,
          idle: Math.sin(time / 650 + tower.x * 0.03 + tower.y * 0.04) * 0.6,
          spin: tower.type === "fast" && tower.upgrade === "overclock" ? time / 140 : undefined,
          sway: tower.type === "ember"
            ? Math.sin(time / 800 + tower.x * 0.03 + tower.y * 0.04) * 0.65
              + Math.sin(time / 430 + tower.x * 0.02) * 0.35
            : 0,
        };
      }

      function drawTower(tower, time) {
        const pose = towerPose(tower, time);
        ctx.save();
        drawTowerShadow(tower.x, tower.y, tower.type === "wide" ? 14 : tower.type === "tall" ? 11 : 12);
        const bodyBob = ["fast", "tall", "ember"].includes(tower.type) ? pose.idle * 0.25 + pose.recoil * 0.15
          : pose.idle + pose.recoil * 0.8;
        ctx.translate(0, bodyBob);
        drawTowerArt(tower.type, tower, pose);
        ctx.restore();
      }

      this.drawTowerPortrait = drawTowerPortrait;

      function drawTowerIcons() {
        towerCards.forEach((card) => {
          const icon = card.querySelector("[data-tower-icon]");
          if (!icon) throw new Error(`Missing tower portrait for ${card.dataset.tower}.`);
          drawTowerPortrait(icon, card.dataset.tower);
        });
      }

      function drawDamageEffects() {
        if (damageEffects.length === 0) return;
        const scale = canvasScale();
        const fontSize = Math.max(14, 11 / scale);
        const rise = Math.max(18, 12 / scale);
        ctx.save();
        ctx.font = `bold ${fontSize}px ui-monospace, monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = Math.max(3, 2 / scale);
        ctx.lineJoin = "round";
        ctx.strokeStyle = "#302419";
        ctx.fillStyle = "#ffe4a0";
        damageEffects.forEach((effect) => {
          const progress = effect.age / damageDuration;
          const y = effect.y - Math.max(0, fontSize - 14) * 0.55 - progress * rise;
          ctx.globalAlpha = 1 - progress;
          ctx.strokeText(`-${effect.damage}`, effect.x, y);
          ctx.fillText(`-${effect.damage}`, effect.x, y);
        });
        ctx.restore();
      }

      function drawPlacementPreview(preview, enemies, enemyPosition, obstruction) {
        const definition = towers[preview.towerType];
        ctx.beginPath();
        ctx.arc(preview.x, preview.y, definition.range, 0, Math.PI * 2);
        ctx.fillStyle = preview.valid ? "rgba(184, 237, 189, .08)" : "rgba(240, 125, 114, .08)";
        ctx.fill();
        ctx.strokeStyle = preview.valid ? "rgba(184, 237, 189, .4)" : "rgba(240, 125, 114, .42)";
        ctx.setLineDash([5, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(preview.x, preview.y, 11, 0, Math.PI * 2);
        ctx.fillStyle = preview.valid ? `${definition.color}b0` : "rgba(240, 125, 114, .65)";
        ctx.fill();
        if (preview.reason) {
          const fontSize = Math.max(13, 12 / canvasScale());
          ctx.save();
          ctx.font = `bold ${fontSize}px sans-serif`;
          const textWidth = Math.min(width - 16, ctx.measureText(preview.reason).width + 16);
          const labelHeight = fontSize + 12;
          const positions = enemies.map((enemy) => enemyPosition(enemy));
          const candidates = [18, -labelHeight - 22, 55, -labelHeight - 65, 100, -labelHeight - 110]
            .flatMap((offsetY) => [0, -80, 80].map((offsetX) => ({
              x: Math.max(8, Math.min(width - textWidth - 8, preview.x - textWidth / 2 + offsetX)),
              y: Math.max(8, Math.min(height - labelHeight - 8, preview.y + offsetY)),
            })));
          const { x, y } = candidates.find((candidate) =>
            (!obstruction || candidate.x + textWidth < obstruction.x || candidate.x > obstruction.x + obstruction.width ||
              candidate.y + labelHeight < obstruction.y || candidate.y > obstruction.y + obstruction.height) &&
            positions.every((position) =>
              candidate.x + textWidth < position.x - 16 || candidate.x > position.x + 16 ||
              candidate.y + labelHeight < position.y - 30 || candidate.y > position.y + 20)
          ) ?? candidates[0];
          ctx.fillStyle = preview.rejected ? "#6e1515" : "#361d1b";
          ctx.fillRect(x, y, textWidth, labelHeight);
          ctx.fillStyle = "#fff4df";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(preview.reason, x + textWidth / 2, y + labelHeight / 2, textWidth - 12);
          ctx.restore();
        }
      }

      this.render = ({ towers: placedTowers, enemies, projectiles, placementPreview, feedbackObstruction, towerFeedback, targetFeedback, selectedTower, hoveredTower, enemyPosition, escapeFeedback, time }) => {
        drawBackground(reduceMotion.matches ? 0 : time);
        ctx.drawImage(bloodLayer, 0, 0, width, height);
        ctx.drawImage(poolLayer, 0, 0, width, height);
        growingPools.forEach((pool) => drawBloodPool(ctx, pool, Math.min(1, pool.age / poolDuration)));
        ctx.drawImage(corpseLayer, 0, 0, width, height);
        fallingCorpses.forEach(({ enemy, age, angle }) => drawFallenEnemy(enemy, Math.min(1, age / fallDuration), angle));
        const captains = placedTowers.filter(tower => tower.type === "small" && tower.upgrade === "captain");
        if (captains.length) {
          ctx.beginPath();
          captains.forEach((tower) => {
            const radius = towers[tower.type].range;
            ctx.moveTo(tower.x + radius, tower.y);
            ctx.arc(tower.x, tower.y, radius, 0, Math.PI * 2);
          });
          ctx.fillStyle = "rgba(187, 120, 255, .08)";
          ctx.fill();
          const phase = reduceMotion.matches ? 0 : (auraTime % 1.8) / 1.8;
          const perimeterWidth = Math.max(1, 1 / canvasScale());
          captains.forEach((tower) => {
            const radius = towers[tower.type].range;
            ctx.beginPath();
            ctx.arc(tower.x, tower.y, radius, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(187, 120, 255, .45)";
            ctx.lineWidth = perimeterWidth;
            ctx.stroke();
            if (!reduceMotion.matches) {
              [0, 0.5].forEach((offset) => {
                const pulse = (phase + offset) % 1;
                ctx.beginPath();
                ctx.arc(tower.x, tower.y, radius * (0.2 + pulse * 0.76), 0, Math.PI * 2);
                ctx.strokeStyle = `rgba(187, 120, 255, ${0.5 * Math.sin(Math.PI * pulse)})`;
                ctx.lineWidth = Math.max(2.5, 2 / canvasScale());
                ctx.stroke();
              });
            }
          });
        }
        if (hoveredTower && hoveredTower !== selectedTower) {
          ctx.beginPath();
          ctx.arc(hoveredTower.x, hoveredTower.y, 20, 0, Math.PI * 2);
          ctx.setLineDash([3, 4]);
          ctx.lineWidth = 3;
          ctx.strokeStyle = "rgba(18, 30, 21, .85)";
          ctx.stroke();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = "#d5d9a2";
          ctx.stroke();
          ctx.setLineDash([]);
        }
        placedTowers.forEach((tower) => drawTower(tower, time));
        if (towerFeedback) {
          ctx.beginPath();
          ctx.arc(towerFeedback.x, towerFeedback.y, 24, 0, Math.PI * 2);
          ctx.lineWidth = 4;
          ctx.strokeStyle = "#fff0a5";
          ctx.stroke();
        }
        if (selectedTower) {
          ctx.beginPath();
          ctx.arc(selectedTower.x, selectedTower.y, towers[selectedTower.type].range, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(255, 224, 138, .8)";
          ctx.lineWidth = 1.5;
          ctx.setLineDash([6, 5]);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.arc(selectedTower.x, selectedTower.y, 20, 0, Math.PI * 2);
          ctx.strokeStyle = "#ffe08a";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        if (escapeFeedback) {
          const x = Math.max(12, Math.min(width - 12, escapeFeedback.position.x));
          const y = Math.max(12, Math.min(height - 12, escapeFeedback.position.y));
          const progress = reduceMotion.matches ? 0 : Math.max(0, Math.min(1, 1 - (escapeFeedback.until - time) / 1000));
          ctx.save();
          ctx.globalAlpha = reduceMotion.matches ? 0.8 : 0.8 * (1 - progress);
          ctx.beginPath();
          ctx.arc(x, y, 22 + progress * 24, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255, 76, 49, .45)";
          ctx.fill();
          ctx.lineWidth = 5;
          ctx.strokeStyle = "#ffb19b";
          ctx.stroke();
          ctx.restore();
        }
        if (targetFeedback) {
          const position = enemyPosition(targetFeedback);
          ctx.beginPath();
          ctx.ellipse(position.x, position.y + (targetFeedback.radius ?? 12) + 5, 10, 4, 0, 0, Math.PI * 2);
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = "#fff1a7";
          ctx.stroke();
        }
        enemies.forEach((enemy) => drawEnemy(enemy, enemyPosition));
        bloodParticles.forEach((particle) => {
          const progress = particle.age / particle.duration;
          ctx.beginPath();
          ctx.ellipse(particle.x + particle.dx * progress,
            particle.y + particle.dy * progress - Math.sin(Math.PI * progress) * 5,
            particle.radius, particle.radius * particle.aspect, particle.rotation, 0, Math.PI * 2);
          ctx.fillStyle = particle.color;
          ctx.fill();
        });
        drawProjectiles(projectiles);
        if (escapeFeedback?.labels) {
          ctx.save();
          const fontSize = Math.max(12, Math.min(20, 8 / canvasScale()));
          const rowHeight = fontSize * 1.5;
          const labelMargin = fontSize * 4.2;
          ctx.font = `bold ${fontSize}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.lineWidth = 3;
          ctx.strokeStyle = "#301b1a";
          ctx.fillStyle = "#ffe1b3";
          escapeFeedback.labels.forEach((label, index) => {
            if (time >= label.until) return;
            const progress = reduceMotion.matches ? 0 : Math.max(0, Math.min(1, (time - label.start) / 1000));
            const rowCount = Math.max(1, Math.floor((Math.min(height - fontSize, label.position.y) - fontSize) / rowHeight));
            const row = index % rowCount, column = Math.floor(index / rowCount);
            const x = Math.max(labelMargin, Math.min(width - labelMargin, label.position.x - column * labelMargin * 2));
            const y = Math.max(fontSize, Math.min(height - fontSize, label.position.y - rowHeight - row * rowHeight - progress * 10));
            const text = label.isBoss ? "−5 LIVES" : "−1 LIFE";
            ctx.globalAlpha = reduceMotion.matches ? 1 : Math.min(1, (1 - progress) * 4);
            ctx.strokeText(text, x, y);
            ctx.fillText(text, x, y);
          });
          ctx.restore();
        }
        drawDamageEffects();
        if (placementPreview) drawPlacementPreview(placementPreview, enemies, enemyPosition, feedbackObstruction);
      };

      this.resize();
      drawTowerIcons();
    }
  }

  window.TowerDefenceGraphics = TowerDefenceGraphics;
})();
