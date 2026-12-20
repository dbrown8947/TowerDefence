"use strict";

(() => {
  class TowerDefenceGraphics {
    constructor({ canvas, path, grid, roadWidth, roadInnerWidth, towers, towerCards, goblinPalette }) {
      let ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not create the game canvas context.");

      const width = canvas.width;
      const height = canvas.height;
      const mapArtwork = document.createElement("canvas");
      mapArtwork.width = width;
      mapArtwork.height = height;
      const mapCtx = mapArtwork.getContext("2d");
      if (!mapCtx) throw new Error("Could not create the map artwork context.");
      const observedProjectiles = new WeakSet();
      const towerAttacks = new Map();
      const attackDuration = 260;
      const damageDuration = 0.65;
      const damageOffsets = [0, -1, 1, -2, 2];
      let damageEffects = [];
      const pathSegments = path.slice(1).map((point, index) => {
        const dx = point.x - path[index].x;
        const dy = point.y - path[index].y;
        const facing = Math.abs(dx) > Math.abs(dy)
          ? (dx < 0 ? "left" : "right") : (dy < 0 ? "up" : "down");
        return { length: Math.hypot(dx, dy), facing };
      });

      function goblinFacing(distance) {
        for (const segment of pathSegments) {
          if (distance <= segment.length) return segment.facing;
          distance -= segment.length;
        }
        return pathSegments[pathSegments.length - 1].facing;
      }

      function towerKey(tower) {
        return `${tower.type}:${tower.x}:${tower.y}`;
      }

      function canvasScale() {
        return canvas.getBoundingClientRect().width / width || 1;
      }

      this.observeProjectiles = (projectiles, time) => {
        const shots = new Map();
        let spacing;
        let rise;
        projectiles.forEach((projectile) => {
          if (observedProjectiles.has(projectile)) return;
          observedProjectiles.add(projectile);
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

      this.advanceAnimations = (delta) => {
        damageEffects.forEach((effect) => { effect.age += delta; });
        damageEffects = damageEffects.filter((effect) => effect.age < damageDuration);
      };

      this.clearAnimations = () => {
        towerAttacks.clear();
        damageEffects = [];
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
        };
      }

      function withTowerHead(pose, draw) {
        const dx = pose.facing == null ? 0 : Math.cos(pose.facing);
        const dy = pose.facing == null ? 1 : Math.sin(pose.facing);
        const side = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0;
        const rear = !side && dy < 0;
        ctx.save();
        ctx.translate(side * 2.5, rear ? -1 : 0);
        draw(side, rear);
        ctx.restore();
      }

      function traceMapPath(target) {
        target.beginPath();
        path.forEach((point, index) => {
          if (index === 0) target.moveTo(point.x, point.y);
          else target.lineTo(point.x, point.y);
        });
      }

      function goblinAppearanceForLevel(level) {
        const safeLevel = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
        return goblinPalette[(safeLevel - 1) % goblinPalette.length];
      }

      function createMapArtwork() {
        let seed = 2005;
        const random = () => {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          return seed / 4294967296;
        };
        const grass = mapCtx.createLinearGradient(0, 0, width, height);
        grass.addColorStop(0, "#70694a");
        grass.addColorStop(0.52, "#625c42");
        grass.addColorStop(1, "#514b38");
        mapCtx.fillStyle = grass;
        mapCtx.fillRect(0, 0, width, height);

        const grassTones = ["#817958", "#6e6749", "#514c3b", "#8b805e"];
        for (let i = 0; i < 760; i += 1) {
          const x = Math.floor(random() * width / 4) * 4;
          const y = Math.floor(random() * height / 4) * 4;
          const size = 3 + Math.floor(random() * 5);
          mapCtx.globalAlpha = 0.08 + random() * 0.13;
          mapCtx.fillStyle = grassTones[Math.floor(random() * grassTones.length)];
          mapCtx.fillRect(x, y, size, size);
        }

        for (let i = 0; i < 90; i += 1) {
          const x = Math.floor(random() * width / 4) * 4;
          const y = Math.floor(random() * height / 4) * 4;
          mapCtx.globalAlpha = 0.2;
          mapCtx.fillStyle = random() > 0.5 ? "#484432" : "#8a8058";
          mapCtx.fillRect(x, y, 4, 3);
          mapCtx.fillRect(x + 4, y - 3, 4, 3);
          mapCtx.fillRect(x + 8, y, 4, 3);
        }
        mapCtx.globalAlpha = 1;

        const shade = mapCtx.createRadialGradient(width * 0.42, height * 0.34, 20, width * 0.48, height * 0.5, width * 0.8);
        shade.addColorStop(0, "rgba(116, 104, 78, .04)");
        shade.addColorStop(0.62, "rgba(44, 40, 31, .12)");
        shade.addColorStop(1, "rgba(24, 24, 21, .3)");
        mapCtx.fillStyle = shade;
        mapCtx.fillRect(0, 0, width, height);

        mapCtx.strokeStyle = "rgba(39, 35, 27, .12)";
        mapCtx.lineWidth = 1;
        for (let x = 0; x <= width; x += grid) {
          mapCtx.beginPath();
          mapCtx.moveTo(x, 0);
          mapCtx.lineTo(x, height);
          mapCtx.stroke();
        }
        for (let y = 0; y <= height; y += grid) {
          mapCtx.beginPath();
          mapCtx.moveTo(0, y);
          mapCtx.lineTo(width, y);
          mapCtx.stroke();
        }

        mapCtx.lineCap = "round";
        mapCtx.lineJoin = "round";
        traceMapPath(mapCtx);
        mapCtx.strokeStyle = "rgba(43, 34, 25, .62)";
        mapCtx.lineWidth = roadWidth + 8;
        mapCtx.stroke();
        traceMapPath(mapCtx);
        mapCtx.strokeStyle = "#55412e";
        mapCtx.lineWidth = roadWidth + 2;
        mapCtx.stroke();
        traceMapPath(mapCtx);
        mapCtx.strokeStyle = "#705337";
        mapCtx.lineWidth = roadWidth;
        mapCtx.stroke();
        traceMapPath(mapCtx);
        mapCtx.strokeStyle = "#896744";
        mapCtx.lineWidth = roadInnerWidth;
        mapCtx.stroke();
        traceMapPath(mapCtx);
        mapCtx.strokeStyle = "#96724b";
        mapCtx.lineWidth = roadInnerWidth - 10;
        mapCtx.stroke();

        const dirtTones = ["#a17a50", "#71553a", "#5d4935", "#8b6947"];
        mapCtx.lineCap = "butt";
        for (let i = 1; i < path.length; i += 1) {
          const start = path[i - 1];
          const end = path[i];
          const dx = end.x - start.x;
          const dy = end.y - start.y;
          const length = Math.hypot(dx, dy);
          const normalX = -dy / length;
          const normalY = dx / length;
          for (let distance = 8; distance < length - 4; distance += 13) {
            const along = distance + (random() - 0.5) * 7;
            const across = (random() - 0.5) * roadInnerWidth * 0.72;
            const x = start.x + dx * along / length + normalX * across;
            const y = start.y + dy * along / length + normalY * across;
            const size = 2 + Math.floor(random() * 3);
            mapCtx.globalAlpha = 0.22 + random() * 0.24;
            mapCtx.fillStyle = dirtTones[Math.floor(random() * dirtTones.length)];
            mapCtx.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, size, size);
          }
        }
        mapCtx.globalAlpha = 1;
        mapCtx.lineCap = "butt";
        mapCtx.lineJoin = "miter";
      }

      function drawBackground() {
        ctx.drawImage(mapArtwork, 0, 0);
        drawGate(path[0].x + 29, path[0].y, "IN");
        drawGate(path[path.length - 1].x - 30, path[path.length - 1].y, "OUT");
      }

      function drawGate(x, y, label) {
        ctx.fillStyle = "#513a27";
        ctx.fillRect(x - 15, y - 25, 30, 50);
        ctx.fillStyle = "#a66b3e";
        ctx.fillRect(x - 12, y - 22, 24, 44);
        ctx.fillStyle = "#c48a51";
        ctx.fillRect(x - 10, y - 19, 20, 10);
        ctx.fillRect(x - 10, y - 5, 20, 10);
        ctx.fillRect(x - 10, y + 9, 20, 10);
        ctx.strokeStyle = "#533923";
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 15, y - 25, 30, 50);
        ctx.fillStyle = "#fff0c9";
        ctx.font = "700 9px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, x, y);
      }

      function drawTowerPolygon(points, fillStyle, strokeStyle = "#302a23", lineWidth = 1.5) {
        ctx.beginPath();
        ctx.moveTo(points[0][0], points[0][1]);
        for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
        ctx.closePath();
        ctx.fillStyle = fillStyle;
        ctx.fill();
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }

      function drawSpring(x, y, length) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let i = 1; i <= 5; i += 1) {
          ctx.lineTo(x + i * length / 5, y + (i % 2 === 0 ? -2 : 2));
        }
        ctx.strokeStyle = "#d8b15d";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      function drawTowerShadow(x, y, shadowWidth = 13) {
        ctx.beginPath();
        ctx.ellipse(x, y + 9, shadowWidth, 4, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(31, 42, 27, .42)";
        ctx.fill();
      }

      function drawTrailWarden(tower, pose) {
        const { x, y } = tower;
        drawTowerPolygon([
          [x - 10, y + 7], [x - 8, y - 2], [x - 6, y - 8], [x, y - 12],
          [x + 7, y - 8], [x + 9, y - 1], [x + 10, y + 7], [x + 5, y + 9], [x - 6, y + 9],
        ], tower.upgrade === "trapper" ? "#396c5d" : "#50683d");
        if (tower.upgrade === "captain" || tower.upgrade === "trapper") {
          ctx.fillStyle = tower.upgrade === "captain" ? "#e5bd63" : "#8ed9c1";
          ctx.fillRect(x - 8, y + 2, 16, 2);
          if (tower.upgrade === "captain") {
            ctx.fillRect(x - 5, y - 11, 10, 2);
            ctx.fillRect(x - 1, y - 13, 3, 3);
          } else {
            ctx.fillRect(x - 7, y - 8, 3, 4);
            ctx.fillRect(x + 5, y - 8, 3, 4);
          }
        }
        withTowerHead(pose, (side, rear) => {
          ctx.fillStyle = "#3e5633";
          ctx.fillRect(x - 7, y - 8, 14, 3);
          if (rear) {
            ctx.fillStyle = "#84643d";
            ctx.fillRect(x - 4, y - 5, 8, 9);
            ctx.fillStyle = "#50683d";
            ctx.fillRect(x - 5, y - 7, 10, 4);
          } else {
            ctx.fillStyle = "#d5ad79";
            ctx.fillRect(x - 3, y - 7, 7, 6);
            if (side) ctx.fillRect(x + (side > 0 ? 4 : -5), y - 4, 2, 2);
            drawTowerPolygon([
              [x - 4, y - 2], [x + 4, y - 2], [x + 5, y + 3], [x + 2, y + 6], [x - 3, y + 5],
            ], "#c5a36d", "#513c2c", 1);
            ctx.fillStyle = "#342c24";
            if (side) ctx.fillRect(x + (side > 0 ? 2 : -2), y - 5, 2, 2);
            else {
              ctx.fillRect(x - 1, y - 5, 2, 2);
              ctx.fillRect(x + 3, y - 5, 2, 2);
            }
          }
        });
        ctx.fillStyle = "#75502f";
        ctx.fillRect(x - 9, y + 5, 7, 4);
        ctx.fillRect(x + 2, y + 5, 7, 4);
        ctx.save();
        ctx.translate(x, y + 1);
        ctx.rotate(pose.angles[0]);
        ctx.translate(-x - pose.recoil * 2, -y - 1);
        ctx.fillStyle = "#b58b51";
        ctx.fillRect(x - 10, y, 20, 3);
        ctx.beginPath();
        ctx.moveTo(x - 8, y - 2);
        ctx.quadraticCurveTo(x - 12, y + 1, x - 8, y + 5);
        ctx.moveTo(x + 8, y - 2);
        ctx.quadraticCurveTo(x + 12, y + 1, x + 8, y + 5);
        ctx.strokeStyle = "#3b3329";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.strokeStyle = "#ddc98e";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - 8, y + 1);
        ctx.lineTo(x + 8, y + 1);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x - 8, y + 2, 2, 0, Math.PI * 2);
        ctx.strokeStyle = "#d9c894";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.strokeStyle = "#f3dfaa";
        ctx.beginPath();
        ctx.moveTo(x, y + 1);
        ctx.lineTo(x + 14, y + 1);
        ctx.stroke();
        ctx.restore();
      }

      function drawGearshot(tower, pose) {
        const { x, y } = tower;
        const overclock = tower.upgrade === "overclock";
        const ricochet = tower.upgrade === "ricochet";
        drawTowerPolygon([
          [x - 10, y + 7], [x - 8, y - 3], [x - 5, y - 7], [x + 6, y - 7],
          [x + 10, y - 1], [x + 9, y + 8], [x + 4, y + 9], [x - 6, y + 9],
        ], ricochet ? "#605b7c" : "#526777");
        ctx.fillStyle = "#8c6742";
        ctx.fillRect(x - 7, y + 4, 14, 3);
        if (overclock || ricochet) {
          ctx.fillStyle = overclock ? "#f0ac62" : "#bca4eb";
          ctx.fillRect(x - 7, y + 4, 14, 2);
          ctx.fillRect(x + 7, y - 5, 3, 5);
        }
        withTowerHead(pose, (side, rear) => {
          ctx.fillStyle = rear ? "#604a35" : "#d9b07c";
          ctx.fillRect(x - 3, y - 10, 7, 7);
          if (side) ctx.fillRect(x + (side > 0 ? 4 : -5), y - 6, 2, 2);
          drawTowerPolygon([
            [x - 6, y - 9], [x - 4, y - 13], [x + 4, y - 13], [x + 7, y - 9],
            [x + 6, y - 7], [x - 5, y - 7],
          ], ricochet ? "#665a88" : "#496b84");
          if (overclock || ricochet) {
            ctx.fillStyle = overclock ? "#f0ac62" : "#bca4eb";
            ctx.fillRect(x - 3, y - 13, 7, 2);
          }
          ctx.fillStyle = "#26333b";
          ctx.fillRect(x - 5, y - 9, 11, 3);
          if (!rear) {
            ctx.fillStyle = "#bdeaff";
            if (side) ctx.fillRect(x + (side > 0 ? 1 : -4), y - 9, 3, 2);
            else {
              ctx.fillRect(x - 4, y - 9, 3, 2);
              ctx.fillRect(x + 1, y - 9, 3, 2);
            }
            ctx.fillStyle = "#3c3028";
            ctx.fillRect(x + (side < 0 ? -2 : 1), y - 5, 2, 2);
          }
        });

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(pose.angles[0]);
        ctx.translate(-x - pose.recoil * 2.5, -y);
        ctx.fillStyle = "#403b33";
        ctx.fillRect(x - 1, y - 1, 13, 4);
        drawSpring(x + 1, y - 3, 7);
        ctx.fillStyle = "#91cdef";
        ctx.fillRect(x + 7, y - 2, 7, 2);
        ctx.fillStyle = "#dff7ff";
        ctx.fillRect(x + 12, y - 2, 3, 2);
        ctx.restore();
        ctx.strokeStyle = overclock ? "#f0ac62" : ricochet ? "#bca4eb" : "#d0a956";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x - 8, y + 3, 4, 0, Math.PI * 2);
        ctx.stroke();
        const crankAngle = pose.idle + pose.recoil * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(x - 8, y + 3);
        ctx.lineTo(x - 8 + Math.cos(crankAngle) * 4, y + 3 + Math.sin(crankAngle) * 4);
        ctx.strokeStyle = "#f0d47a";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      function drawAnvilSpire(tower, pose) {
        const { x, y } = tower;
        const crusher = tower.upgrade === "crusher";
        const shockwave = tower.upgrade === "shockwave";
        drawTowerPolygon([
          [x - 10, y + 9], [x - 8, y + 3], [x - 6, y - 4], [x + 5, y - 4],
          [x + 8, y + 3], [x + 10, y + 9],
        ], "#777268");
        ctx.fillStyle = "#4d473e";
        ctx.fillRect(x - 8, y + 4, 16, 5);
        ctx.fillStyle = "#8a6140";
        ctx.fillRect(x - 3, y - 10, 6, 15);
        ctx.fillStyle = "#c09258";
        ctx.fillRect(x - 5, y - 1, 10, 3);
        if (crusher || shockwave) {
          ctx.fillStyle = crusher ? "#e5aa66" : "#83c6e5";
          ctx.fillRect(x - 8, y + 6, 16, 2);
        }

        function drawHammer() {
          ctx.save();
          ctx.translate(x + 1, y - 5);
          ctx.rotate(pose.angles[0] - 0.45 + pose.recoil * 0.9);
          ctx.fillStyle = "#684a32";
          ctx.fillRect(-2, -1, 17, 3);
          ctx.fillStyle = crusher ? "#a25c3b" : shockwave ? "#4c7c97" : "#41464a";
          ctx.fillRect(11, -5, 8, 11);
          ctx.fillStyle = crusher ? "#f0c083" : shockwave ? "#b9e8f4" : "#94999a";
          ctx.fillRect(12, -4, 2, 8);
          ctx.fillStyle = "#c59b5b";
          ctx.fillRect(-7, -4, 6, 8);
          ctx.restore();
        }

        if (pose.facing == null) {
          ctx.fillStyle = "#d5ad79";
          ctx.fillRect(x - 7, y - 7, 6, 5);
          ctx.fillStyle = "#4a5e3b";
          ctx.fillRect(x - 8, y - 9, 8, 3);
          if (crusher || shockwave) {
            ctx.fillStyle = crusher ? "#e5aa66" : "#83c6e5";
            ctx.fillRect(x - 8, y - 9, 8, 1.5);
          }
          ctx.fillStyle = "#413329";
          ctx.fillRect(x - 6, y - 6, 1.5, 1.5);
          drawTowerPolygon([
            [x - 8, y - 2], [x - 2, y - 2], [x - 1, y + 4], [x - 8, y + 3],
          ], "#627847");
          drawHammer();
          return;
        }

        // Keep the hammer behind the smith so his facing remains readable mid-swing.
        drawHammer();
        const dx = Math.cos(pose.facing);
        const dy = Math.sin(pose.facing);
        const side = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0;
        const rear = !side && dy < 0;
        const headX = x + side * 4;
        drawTowerPolygon([
          [headX - 6, y + 7], [headX - 6, y - 1], [headX - 4, y - 4],
          [headX + 4, y - 4], [headX + 6, y - 1], [headX + 6, y + 7],
        ], "#627847");
        ctx.fillStyle = "#453a2d";
        ctx.fillRect(headX - 6, y + 4, 12, 3);
        ctx.fillStyle = rear ? "#70513a" : "#d5ad79";
        ctx.fillRect(headX - 4, y - 11, 8, 7);
        if (side) ctx.fillRect(headX + (side > 0 ? 4 : -6), y - 8, 2, 3);
        ctx.fillStyle = "#4a5e3b";
        ctx.fillRect(headX - 5, y - 13, 10, 4);
        if (crusher || shockwave) {
          ctx.fillStyle = crusher ? "#e5aa66" : "#83c6e5";
          ctx.fillRect(headX - 5, y - 13, 10, 2);
        }
        if (rear) {
          ctx.fillStyle = "#9c794f";
          ctx.fillRect(headX - 4, y - 6, 8, 3);
          ctx.fillStyle = "#bca078";
          ctx.fillRect(headX - 1, y - 2, 2, 6);
        } else {
          ctx.fillStyle = "#413329";
          if (side) ctx.fillRect(headX + (side > 0 ? 2 : -3), y - 9, 2, 2);
          else {
            ctx.fillRect(headX - 3, y - 9, 2, 2);
            ctx.fillRect(headX + 1, y - 9, 2, 2);
          }
          drawTowerPolygon([
            [headX - 4, y - 5], [headX + 4, y - 5], [headX + 3, y],
            [headX, y + 2], [headX - 3, y],
          ], "#aa8357", "#513c2c", 1);
        }
      }

      function drawTwinFurnace(tower, pose) {
        const { x, y } = tower;
        const fourfold = tower.upgrade === "fourfold";
        const explosive = tower.upgrade === "explosive";
        const accent = fourfold ? "#81d8cb" : "#f08c62";
        drawTowerPolygon([
          [x - 13, y + 8], [x - 11, y - 1], [x - 7, y - 5], [x + 8, y - 5],
          [x + 12, y - 1], [x + 13, y + 8],
        ], "#536058");
        ctx.fillStyle = "#a36a3c";
        ctx.fillRect(x - 9, y + 1, 18, 5);
        ctx.fillStyle = "#4a4134";
        ctx.fillRect(x - 7, y + 4, 14, 4);

        [-7, 6].forEach((offset, index) => {
          ctx.fillStyle = "#956432";
          ctx.fillRect(x + offset, y - 14, 6, 12);
          ctx.fillStyle = "#d7ad62";
          ctx.fillRect(x + offset - 1, y - 15, 8, 3);
          if (fourfold || explosive) {
            ctx.fillStyle = accent;
            ctx.fillRect(x + offset - 1, y - 15, 8, 2);
          }
          ctx.fillStyle = "#594333";
          ctx.fillRect(x + offset + 1, y - 12, 3, 2);
          const flicker = Math.sin(pose.idle * 3 + index * 1.7 + pose.recoil * 4);
          ctx.fillStyle = flicker > 0 ? "#ffd56d" : "#f2a34e";
          ctx.fillRect(x + offset + 2, y - 10 + (flicker > 0 ? 0 : 1), 2, 3);
        });

        withTowerHead(pose, (side, rear) => {
          ctx.fillStyle = rear ? "#70513a" : "#d3aa76";
          ctx.fillRect(x - 2, y - 5, 6, 5);
          if (side) ctx.fillRect(x + (side > 0 ? 4 : -4), y - 3, 2, 2);
          ctx.fillStyle = "#607645";
          ctx.fillRect(x - 3, y - 7, 8, 3);
          if (!rear) {
            ctx.fillStyle = "#292a25";
            if (side) ctx.fillRect(x + (side > 0 ? 2 : -1), y - 3, 1.5, 1.5);
            else {
              ctx.fillRect(x - 1, y - 3, 1.5, 1.5);
              ctx.fillRect(x + 3, y - 3, 1.5, 1.5);
            }
          }
        });
        ctx.fillStyle = "#c99b59";
        ctx.fillRect(x - 6, y + 1, 12, 3);
        if (fourfold || explosive) {
          ctx.fillStyle = accent;
          ctx.fillRect(x - 6, y + 1, 12, 2);
        }
        ctx.fillStyle = "#e3c36f";
        ctx.fillRect(x - 1, y + 1, 3, 3);
        pose.angles.slice(0, 2).forEach((angle, index) => {
          ctx.save();
          ctx.translate(x + (index === 0 ? -4 : 4), y + 2);
          ctx.rotate(angle);
          ctx.fillStyle = "#6e4a31";
          ctx.fillRect(0, -1.5, 9 - pose.recoil * 2, 3);
          ctx.fillStyle = pose.recoil > 0.2 ? "#ffe08a" : "#c99b59";
          ctx.fillRect(7 - pose.recoil * 2, -2, 3, 4);
          ctx.restore();
        });
      }

      function drawEmberBrewer(tower, pose) {
        const { x, y } = tower;
        const forgefire = tower.upgrade === "forgefire";
        const wildfire = tower.upgrade === "wildfire";
        const accent = forgefire ? "#f6ca63" : wildfire ? "#d8a2df" : "#edab5f";
        drawTowerPolygon([
          [x - 10, y + 7], [x - 8, y - 3], [x - 5, y - 7], [x + 5, y - 7],
          [x + 9, y - 2], [x + 10, y + 7], [x + 5, y + 9], [x - 6, y + 9],
        ], wildfire ? "#714659" : forgefire ? "#81502f" : "#79483b");
        ctx.fillStyle = accent;
        ctx.fillRect(x - 8, y + 3, 16, 3);
        ctx.fillStyle = "#523c2f";
        ctx.fillRect(x - 8, y + 6, 6, 3);
        ctx.fillRect(x + 2, y + 6, 6, 3);
        withTowerHead(pose, (side, rear) => {
          ctx.fillStyle = rear ? "#78513b" : "#dfb47d";
          ctx.fillRect(x - 4, y - 10, 8, 7);
          if (side) ctx.fillRect(x + (side > 0 ? 4 : -6), y - 7, 2, 3);
          drawTowerPolygon([
            [x - 6, y - 9], [x - 4, y - 14], [x + 4, y - 14], [x + 6, y - 9],
          ], "#704338");
          ctx.fillStyle = accent;
          ctx.fillRect(x - 4, y - 12, 8, 2);
          if (!rear) {
            ctx.fillStyle = "#302a23";
            if (side) ctx.fillRect(x + (side > 0 ? 2 : -3), y - 8, 2, 2);
            else {
              ctx.fillRect(x - 3, y - 8, 2, 2);
              ctx.fillRect(x + 1, y - 8, 2, 2);
            }
            drawTowerPolygon([
              [x - 4, y - 4], [x + 4, y - 4], [x + 3, y + 2], [x, y + 4], [x - 3, y + 2],
            ], "#c8894d", "#513c2c", 1);
          } else {
            ctx.fillStyle = "#b97e4a";
            ctx.fillRect(x - 4, y - 4, 8, 4);
          }
        });
        ctx.save();
        ctx.translate(x, y + 1);
        ctx.rotate(pose.angles[0]);
        ctx.fillStyle = "#d5a277";
        ctx.fillRect(2, -1, 8 - pose.recoil * 2, 3);
        ctx.fillStyle = wildfire ? "#b777bc" : "#e87932";
        ctx.fillRect(8 - pose.recoil * 2, -4, 6, 7);
        ctx.fillStyle = "#ffd06c";
        ctx.fillRect(9 - pose.recoil * 2, -3, 3, 4);
        ctx.fillStyle = "#513c2c";
        ctx.fillRect(9 - pose.recoil * 2, -6, 4, 2);
        ctx.restore();
      }

      function drawTowerArt(type, tower, pose) {
        if (type === "small") drawTrailWarden(tower, pose);
        else if (type === "fast") drawGearshot(tower, pose);
        else if (type === "tall") drawAnvilSpire(tower, pose);
        else if (type === "wide") drawTwinFurnace(tower, pose);
        else if (type === "ember") drawEmberBrewer(tower, pose);
        else throw new Error(`Missing artwork for tower type: ${type}`);
      }

      function drawTower(tower, time) {
        const definition = towers[tower.type];
        const pose = towerPose(tower, time);
        ctx.save();
        ctx.beginPath();
        ctx.arc(tower.x, tower.y, definition.range, 0, Math.PI * 2);
        ctx.fillStyle = `${definition.color}0c`;
        ctx.fill();
        ctx.strokeStyle = `${definition.color}30`;
        ctx.lineWidth = 1;
        ctx.stroke();
        drawTowerShadow(tower.x, tower.y, tower.type === "wide" ? 14 : tower.type === "tall" ? 11 : 12);
        ctx.translate(0, pose.idle + pose.recoil * 0.8);
        drawTowerArt(tower.type, tower, pose);
        ctx.restore();
      }

      function drawTowerIcons() {
        const gameContext = ctx;
        try {
          towerCards.forEach((card) => {
            const icon = card.querySelector("[data-tower-icon]");
            if (!icon) throw new Error(`Missing tower portrait for ${card.dataset.tower}.`);
            const iconContext = icon.getContext("2d");
            if (!iconContext) throw new Error(`Could not create tower portrait for ${card.dataset.tower}.`);
            ctx = iconContext;
            ctx.clearRect(0, 0, icon.width, icon.height);
            ctx.imageSmoothingEnabled = false;
            const tower = { x: 20, y: 20 };
            drawTowerShadow(20, 20, card.dataset.tower === "wide" ? 14 : card.dataset.tower === "tall" ? 11 : 12);
            drawTowerArt(card.dataset.tower, tower, { angles: [0], recoil: 0, idle: 0 });
          });
        } finally {
          ctx = gameContext;
        }
      }

      function drawGoblinPolygon(points, fillStyle) {
        ctx.beginPath();
        ctx.moveTo(points[0][0], points[0][1]);
        for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
        ctx.closePath();
        ctx.fillStyle = fillStyle;
        ctx.fill();
        ctx.strokeStyle = "#302a23";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      function drawGoblin(enemy, x, y, appearance, rear = false) {
        const { body: color, armor, helmet } = appearance;
        const r = enemy.radius;
        const tier = Math.min(enemy.level, 3);

        ctx.beginPath();
        ctx.ellipse(x, y + r * 0.6, r * 0.76, r * 0.23, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(31, 42, 27, .38)";
        ctx.fill();

        const stride = Math.sin(enemy.distance * Math.PI / 12);
        ctx.save();
        ctx.translate(0, -Math.abs(stride) * r * 0.1);
        ctx.fillStyle = "#59402d";
        ctx.fillRect(x - r * 0.53, y + r * (0.4 + stride * 0.14), r * 0.44, r * 0.32);
        ctx.fillRect(x + r * 0.09, y + r * (0.4 - stride * 0.14), r * 0.44, r * 0.32);
        drawGoblinPolygon([
          [x - r * 0.58, y - r * 0.16], [x + r * 0.58, y - r * 0.16],
          [x + r * 0.72, y + r * 0.08], [x + r * 0.55, y + r * 0.52],
          [x + r * 0.3, y + r * 0.68], [x - r * 0.3, y + r * 0.68],
          [x - r * 0.55, y + r * 0.52], [x - r * 0.72, y + r * 0.08],
        ], "#67482f");
        ctx.fillStyle = color;
        ctx.fillRect(x - r * 0.55, y + r * 0.02, r * 1.1, r * 0.24);
        ctx.fillRect(x - r * 0.7, y + r * (0.02 - stride * 0.16), r * 0.25, r * 0.35);
        ctx.fillRect(x + r * 0.45, y + r * (0.02 + stride * 0.16), r * 0.25, r * 0.35);
        if (tier >= 2) {
          ctx.fillStyle = armor;
          ctx.fillRect(x - r * 0.68, y + r * (0.02 - stride * 0.16), r * 0.21, r * 0.27);
          ctx.fillRect(x + r * 0.47, y + r * (0.02 + stride * 0.16), r * 0.21, r * 0.27);
        }

        drawGoblinPolygon([
          [x - r * 0.5, y - r * 0.55], [x - r * 1.08, y - r * 0.86],
          [x - r * 0.86, y - r * 0.18], [x - r * 0.5, y - r * 0.22],
        ], color);
        drawGoblinPolygon([
          [x + r * 0.5, y - r * 0.55], [x + r * 1.08, y - r * 0.86],
          [x + r * 0.86, y - r * 0.18], [x + r * 0.5, y - r * 0.22],
        ], color);
        drawGoblinPolygon([
          [x - r * 0.58, y - r * 0.78], [x - r * 0.4, y - r * 0.9],
          [x + r * 0.4, y - r * 0.9], [x + r * 0.58, y - r * 0.78],
          [x + r * 0.55, y - r * 0.34], [x + r * 0.31, y - r * 0.12],
          [x - r * 0.31, y - r * 0.12], [x - r * 0.55, y - r * 0.34],
        ], color);

        if (!rear) {
          ctx.fillStyle = "#f4e3bf";
          ctx.fillRect(x - r * 0.32, y - r * 0.58, r * 0.2, r * 0.17);
          ctx.fillRect(x + r * 0.12, y - r * 0.58, r * 0.2, r * 0.17);
          ctx.fillStyle = "#302a23";
          ctx.fillRect(x - r * 0.24, y - r * 0.56, r * 0.09, r * 0.16);
          ctx.fillRect(x + r * 0.2, y - r * 0.56, r * 0.09, r * 0.16);
          ctx.fillRect(x - r * 0.17, y - r * 0.3, r * 0.34, r * 0.09);
          drawGoblinPolygon([
            [x - r * 0.3, y - r * 0.27], [x - r * 0.15, y - r * 0.27],
            [x - r * 0.22, y - r * 0.08],
          ], "#f5e9c8");
          drawGoblinPolygon([
            [x + r * 0.3, y - r * 0.27], [x + r * 0.15, y - r * 0.27],
            [x + r * 0.22, y - r * 0.08],
          ], "#f5e9c8");
        }

        if (tier === 1) {
          ctx.fillStyle = "#513a2b";
          ctx.fillRect(x - r * 0.34, y - r * 0.91, r * 0.68, r * 0.12);
          ctx.fillRect(x - r * 0.16, y - r * 1.01, r * 0.2, r * 0.1);
        } else if (tier === 2) {
          drawGoblinPolygon([
            [x - r * 0.5, y - r * 0.7], [x - r * 0.42, y - r * 0.99],
            [x, y - r * 1.08], [x + r * 0.42, y - r * 0.99],
            [x + r * 0.5, y - r * 0.7],
          ], "#547991");
          ctx.fillStyle = "#c9b36b";
          ctx.fillRect(x - r * 0.5, y - r * 0.71, r, r * 0.1);
        } else {
          drawGoblinPolygon([
            [x - r * 0.47, y - r * 0.68], [x - r * 0.42, y - r * 0.99],
            [x, y - r * 1.07], [x + r * 0.42, y - r * 0.99],
            [x + r * 0.47, y - r * 0.68],
          ], helmet);
          drawGoblinPolygon([
            [x - r * 0.38, y - r * 0.88], [x - r * 0.7, y - r * 1.13],
            [x - r * 0.64, y - r * 0.72],
          ], "#d99751");
          drawGoblinPolygon([
            [x + r * 0.38, y - r * 0.88], [x + r * 0.7, y - r * 1.13],
            [x + r * 0.64, y - r * 0.72],
          ], "#d99751");
          ctx.fillStyle = "#e4bd70";
          ctx.fillRect(x - r * 0.47, y - r * 0.7, r * 0.94, r * 0.1);
        }

        if (rear) {
          if (tier === 1) {
            drawGoblinPolygon([
              [x - r * 0.39, y - r * 0.8], [x + r * 0.39, y - r * 0.8],
              [x + r * 0.38, y - r * 0.48], [x + r * 0.15, y - r * 0.4],
              [x - r * 0.08, y - r * 0.49], [x - r * 0.36, y - r * 0.42],
            ], "#513a2b");
          } else {
            drawGoblinPolygon([
              [x - r * 0.42, y - r * 0.72], [x + r * 0.42, y - r * 0.72],
              [x + r * 0.4, y - r * 0.34], [x + r * 0.27, y - r * 0.23],
              [x - r * 0.27, y - r * 0.23], [x - r * 0.4, y - r * 0.34],
            ], helmet);
            ctx.fillStyle = "#d4b366";
            ctx.fillRect(x - r * 0.32, y - r * 0.57, r * 0.64, r * 0.07);
          }
          ctx.strokeStyle = "#ae8655";
          ctx.lineWidth = r * 0.12;
          ctx.beginPath();
          ctx.moveTo(x - r * 0.3, y - r * 0.04);
          ctx.lineTo(x + r * 0.3, y + r * 0.48);
          ctx.stroke();
        }
        ctx.fillStyle = armor;
        ctx.fillRect(x - r * 0.4, y + r * 0.08, r * 0.8, r * 0.18);
        ctx.fillStyle = "#d4b366";
        ctx.fillRect(x - r * 0.06, y + r * 0.1, r * 0.12, r * 0.14);
        ctx.restore();
      }

      function drawGoblinSide(enemy, x, y, appearance, facing) {
        const { body: color, armor, helmet } = appearance;
        const r = enemy.radius;
        const tier = Math.min(enemy.level, 3);
        const stride = Math.sin(enemy.distance * Math.PI / 12);

        ctx.beginPath();
        ctx.ellipse(x, y + r * 0.6, r * 0.76, r * 0.23, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(31, 42, 27, .38)";
        ctx.fill();

        ctx.save();
        ctx.translate(x, y);
        ctx.scale(facing, 1);
        ctx.translate(0, -Math.abs(stride) * r * 0.1);
        const drawLeg = (hip, foot, lift, color) => {
          const ankleY = r * (0.9 - lift * 0.14);
          drawGoblinPolygon([
            [r * (hip - 0.1), r * 0.39], [r * (hip + 0.1), r * 0.39],
            [r * (foot + 0.08), ankleY - r * 0.12],
            [r * (foot + 0.28), ankleY - r * 0.07],
            [r * (foot + 0.3), ankleY + r * 0.04],
            [r * (foot - 0.13), ankleY + r * 0.04],
            [r * (foot - 0.15), ankleY - r * 0.12],
          ], color);
        };
        drawLeg(-0.2, -0.2 + stride * 0.3, Math.max(0, stride), "#493729");
        drawLeg(0.08, 0.08 - stride * 0.3, Math.max(0, -stride), "#76513a");
        drawGoblinPolygon([
          [-r * 0.5, -r * 0.16], [r * 0.31, -r * 0.18],
          [r * 0.48, r * 0.1], [r * 0.4, r * 0.52],
          [r * 0.14, r * 0.65], [-r * 0.43, r * 0.54],
        ], "#67482f");
        ctx.fillStyle = armor;
        ctx.fillRect(-r * 0.43, r * 0.08, r * 0.8, r * 0.18);
        ctx.fillStyle = "#d4b366";
        ctx.fillRect(r * 0.12, r * 0.1, r * 0.12, r * 0.14);

        drawGoblinPolygon([
          [-r * 0.35, -r * 0.56], [-r * 0.98, -r * 0.85],
          [-r * 0.68, -r * 0.18], [-r * 0.24, -r * 0.26],
        ], color);
        drawGoblinPolygon([
          [-r * 0.39, -r * 0.79], [-r * 0.22, -r * 0.91],
          [r * 0.36, -r * 0.89], [r * 0.5, -r * 0.68],
          [r * 0.49, -r * 0.53], [r * 0.84, -r * 0.39],
          [r * 0.48, -r * 0.26], [r * 0.3, -r * 0.1],
          [-r * 0.3, -r * 0.17], [-r * 0.45, -r * 0.4],
        ], color);
        ctx.fillStyle = "#f4e3bf";
        ctx.fillRect(r * 0.2, -r * 0.62, r * 0.2, r * 0.17);
        ctx.fillStyle = "#302a23";
        ctx.fillRect(r * 0.31, -r * 0.6, r * 0.08, r * 0.15);
        ctx.fillRect(r * 0.27, -r * 0.3, r * 0.3, r * 0.07);
        drawGoblinPolygon([
          [r * 0.27, -r * 0.28], [r * 0.41, -r * 0.28], [r * 0.32, -r * 0.1],
        ], "#f5e9c8");

        if (tier === 1) {
          ctx.fillStyle = "#513a2b";
          ctx.fillRect(-r * 0.35, -r * 0.92, r * 0.76, r * 0.12);
          ctx.fillRect(-r * 0.16, -r * 1.02, r * 0.2, r * 0.1);
        } else {
          drawGoblinPolygon([
            [-r * 0.38, -r * 0.71], [-r * 0.32, -r * 0.99],
            [r * 0.05, -r * 1.08], [r * 0.39, -r * 0.97], [r * 0.48, -r * 0.7],
          ], helmet);
          if (tier >= 3) {
            drawGoblinPolygon([
              [-r * 0.24, -r * 0.88], [-r * 0.56, -r * 1.13],
              [-r * 0.5, -r * 0.72],
            ], "#d99751");
          }
          ctx.fillStyle = tier === 2 ? "#c9b36b" : "#e4bd70";
          ctx.fillRect(-r * 0.38, -r * 0.71, r * 0.86, r * 0.1);
        }

        ctx.fillStyle = tier >= 2 ? armor : color;
        ctx.fillRect(r * (-0.2 - stride * 0.2), r * 0.02, r * 0.29, r * 0.36);
        ctx.fillStyle = color;
        ctx.fillRect(r * (-0.2 - stride * 0.2), r * 0.3, r * 0.29, r * 0.15);
        ctx.restore();
      }

      function drawEnemy(enemy, enemyPosition) {
        const { x, y } = enemyPosition(enemy);
        ctx.save();
        if (enemy.slowEffects?.length) {
          ctx.beginPath();
          ctx.ellipse(x, y + enemy.radius * 0.65, enemy.radius * 0.9, 4, 0, 0, Math.PI * 2);
          ctx.strokeStyle = "#8ed9c1";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        if (enemy.burnEffects?.length) {
          ctx.beginPath();
          ctx.ellipse(x, y + enemy.radius * 0.65, enemy.radius * 0.65, 3, 0, 0, Math.PI * 2);
          ctx.strokeStyle = "#f48b43";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = "#ffb956";
          ctx.beginPath();
          ctx.moveTo(x + enemy.radius * 0.65, y - enemy.radius * 0.25);
          ctx.lineTo(x + enemy.radius * 0.45, y - enemy.radius * 0.9);
          ctx.lineTo(x + enemy.radius * 0.9, y - enemy.radius * 0.5);
          ctx.lineTo(x + enemy.radius, y - enemy.radius);
          ctx.lineTo(x + enemy.radius * 1.15, y - enemy.radius * 0.2);
          ctx.closePath();
          ctx.fill();
        }
        const appearance = goblinAppearanceForLevel(enemy.level);
        const facing = goblinFacing(enemy.distance);
        if (facing === "up" || facing === "down") drawGoblin(enemy, x, y, appearance, facing === "up");
        else drawGoblinSide(enemy, x, y, appearance, facing === "left" ? -1 : 1);

        const barWidth = 26;
        const barY = y - enemy.radius - 9;
        ctx.fillStyle = "rgba(18, 27, 26, .8)";
        ctx.fillRect(x - barWidth / 2, barY, barWidth, 4);
        ctx.fillStyle = enemy.hp > 1 ? "#d9eee0" : "#f4f4d0";
        ctx.fillRect(x - barWidth / 2, barY, barWidth * Math.max(0, enemy.hp) / enemy.maxHp, 4);

        ctx.restore();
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

      function drawPlacementPreview(preview) {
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
      }

      function drawProjectiles(projectiles) {
        projectiles.forEach((projectile) => {
          const progress = 1 - projectile.life / projectile.maxLife;
          if (projectile.burnTick) return;
          if (projectile.blastRadius) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(projectile.targetX, projectile.targetY, projectile.blastRadius * (0.4 + progress * 0.6), 0, Math.PI * 2);
            ctx.globalAlpha = (1 - progress) * 0.7;
            ctx.fillStyle = projectile.type === "ember" ? "#d8a2df" : "#f08c62";
            ctx.globalAlpha *= 0.2;
            ctx.fill();
            ctx.globalAlpha = (1 - progress) * 0.7;
            ctx.strokeStyle = projectile.type === "ember" ? "#f1c6e8" : "#ffc17f";
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          }
          if (projectile.splash) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(projectile.targetX, projectile.targetY, 5 + progress * 5, 0, Math.PI * 2);
            ctx.globalAlpha = 1 - progress;
            ctx.strokeStyle = projectile.type === "wide" ? "#ffc17f" : "#b9e8f4";
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
            return;
          }
          const x = projectile.x + (projectile.targetX - projectile.x) * progress;
          const y = projectile.y + (projectile.targetY - projectile.y) * progress -
            (projectile.type === "ember" ? Math.sin(progress * Math.PI) * 24 : 0);
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(Math.atan2(projectile.targetY - projectile.y, projectile.targetX - projectile.x));
          if (projectile.type === "small") {
            ctx.strokeStyle = "#573e2b";
            ctx.lineWidth = 2;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(-5, 0);
            ctx.lineTo(4, 0);
            ctx.stroke();
            ctx.fillStyle = "#d9c894";
            ctx.beginPath();
            ctx.moveTo(5, 0);
            ctx.lineTo(1, -2);
            ctx.lineTo(1, 2);
            ctx.closePath();
            ctx.fill();
          } else if (projectile.type === "fast") {
            ctx.shadowColor = "#91cdef";
            ctx.shadowBlur = 7;
            ctx.fillStyle = "#dff7ff";
            ctx.fillRect(-4, -1.5, 8, 3);
            ctx.fillStyle = "#78c8f4";
            ctx.fillRect(-6, -1, 2, 2);
          } else if (projectile.type === "tall") {
            ctx.beginPath();
            ctx.arc(0, 0, 4, 0, Math.PI * 2);
            ctx.fillStyle = "#3e4549";
            ctx.fill();
            ctx.strokeStyle = "#c4c6bf";
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.fillStyle = "#f0c16d";
            ctx.fillRect(-1, -1, 2, 2);
          } else if (projectile.type === "ember") {
            ctx.fillStyle = "#f08038";
            ctx.fillRect(-3, -3, 7, 6);
            ctx.fillStyle = "#ffd16b";
            ctx.fillRect(-2, -2, 4, 4);
            ctx.fillStyle = "#593c2b";
            ctx.fillRect(4, -2, 2, 4);
          } else {
            ctx.shadowColor = "#ffd56d";
            ctx.shadowBlur = 7;
            ctx.fillStyle = "#ffe08a";
            ctx.beginPath();
            ctx.moveTo(0, -4);
            ctx.lineTo(1.5, -1.5);
            ctx.lineTo(4, 0);
            ctx.lineTo(1.5, 1.5);
            ctx.lineTo(0, 4);
            ctx.lineTo(-1.5, 1.5);
            ctx.lineTo(-4, 0);
            ctx.lineTo(-1.5, -1.5);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        });
      }

      function initializeArtwork() {
        createMapArtwork();
        drawTowerIcons();
      }

      this.render = ({ towers: placedTowers, enemies, projectiles, placementPreview, selectedTower, enemyPosition, time }) => {
        drawBackground();
        placedTowers.forEach((tower) => drawTower(tower, time));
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
        enemies.forEach((enemy) => drawEnemy(enemy, enemyPosition));
        drawProjectiles(projectiles);
        drawDamageEffects();
        if (placementPreview) drawPlacementPreview(placementPreview);
      };

      initializeArtwork();
    }
  }

  window.TowerDefenceGraphics = TowerDefenceGraphics;
})();
