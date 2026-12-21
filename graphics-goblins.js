"use strict";

(() => {
  globalThis.createGoblinGraphics = ({ ctx, path, goblinPalette, showHealthBars = true, width = Infinity, height = Infinity }) => {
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

    function mixColor(color, target, amount) {
      const value = Number.parseInt(color.slice(1), 16);
      const channels = [16, 8, 0].map(shift =>
        Math.round(((value >> shift) & 255) * (1 - amount) + target * amount));
      return `rgb(${channels.join(", ")})`;
    }

    function goblinAppearanceForLevel(level) {
      const safeLevel = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
      const color = goblinPalette[(safeLevel - 1) % goblinPalette.length];
      return {
        skin: color.body,
        light: color.light ?? mixColor(color.body, 255, 0.35),
        dark: color.dark ?? mixColor(color.body, 0, 0.35),
        cloth: color.armor,
        metal: color.metal ?? mixColor(color.armor, 255, 0.3),
        helm: color.helmet,
      };
    }

    function shape(points, fill, stroke = "#262a2b", line = 2.2) {
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      points.slice(1).forEach(point => ctx.lineTo(...point));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = line;
        ctx.lineJoin = "round";
        ctx.stroke();
      }
    }

    function stroke(points, color, width = 2) {
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      points.slice(1).forEach(point => ctx.lineTo(...point));
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    }

    function limb(x, y, angle, skin, tier, far = false, weapon = false) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      shape([[-7, 0], [7, -1], [9, 17], [6, 25], [-5, 24], [-9, 13]], far ? "#566044" : skin);
      shape([[-6, 20], [7, 19], [9, 30], [5, 34], [-4, 33], [-8, 28]], far ? "#4c543d" : skin);
      stroke([[-3, 27], [3, 28]], "#43503a", 1.5);
      if (tier > 1) {
        shape([[-9, 0], [-4, -5], [8, -4], [11, 5], [7, 10], [-8, 9]], far ? "#555e56" : "#7c8070");
        stroke([[-5, 1], [6, 0]], "#b3b39a", 1.4);
      } else {
        stroke([[-6, 13], [7, 12]], "#705342", 3);
      }
      if (weapon) {
        stroke([[1, 26], [13, 47]], "#59432f", 4);
        shape([[9, 41], [19, 38], [24, 42], [19, 47], [15, 50], [11, 48]], "#9ca4a0");
        stroke([[18, 40], [22, 42]], "#d1d1c0", 1.3);
      }
      ctx.restore();
    }

    function leg(x, phase, far) {
      const reach = Math.sin(phase);
      const lift = Math.max(0, Math.cos(phase)) * 6;
      const footX = x + reach * 13;
      const footY = 44 - lift;
      shape([[x - 7, 19], [x + 7, 19], [footX + 6, footY - 5], [footX + 13, footY - 2],
        [footX + 14, footY + 4], [footX - 7, footY + 4], [footX - 9, footY - 3]],
      far ? "#443a30" : "#74563d");
      stroke([[footX - 5, footY - 4], [footX + 5, footY - 4]], "#a88a65", 1.5);
    }

    function axialLeg(x, phase, far) {
      const footY = 41 + Math.sin(phase) * 5;
      shape([[x - 6, 19], [x + 6, 19], [x + 7, footY - 4], [x + 10, footY],
        [x + 10, footY + 5], [x - 10, footY + 5], [x - 10, footY], [x - 7, footY - 4]],
      far ? "#554334" : "#74563d");
      stroke([[x - 6, footY - 2], [x + 6, footY - 2]], "#a88a65", 1.5);
    }

    function axialArm(x, phase, skin, tier, weapon = false) {
      const handY = 17 + Math.sin(phase) * 9;
      ctx.save();
      ctx.translate(x, -8);
      shape([[-7, 0], [7, 0], [7, handY], [5, handY + 5], [-5, handY + 5], [-7, handY]], skin);
      shape([[-6, handY], [6, handY], [8, handY + 8], [4, handY + 12],
        [-5, handY + 11], [-8, handY + 7]], skin);
      stroke([[-3, handY + 6], [3, handY + 6]], "#43503a", 1.5);
      if (tier > 1) {
        shape([[-9, 0], [-4, -5], [8, -4], [11, 5], [7, 10], [-8, 9]], "#7c8070");
        stroke([[-5, 1], [6, 0]], "#b3b39a", 1.4);
      } else {
        stroke([[-6, handY - 3], [6, handY - 3]], "#705342", 3);
      }
      if (weapon) {
        stroke([[1, handY + 6], [13, handY + 27]], "#59432f", 4);
        shape([[9, handY + 21], [19, handY + 18], [24, handY + 22],
          [19, handY + 27], [15, handY + 30], [11, handY + 28]], "#9ca4a0");
        stroke([[18, handY + 20], [22, handY + 22]], "#d1d1c0", 1.3);
      }
      ctx.restore();
    }

    function headgear(tier, p, side, rear) {
      if (tier === 1) {
        shape(side ? [[-19, -51], [17, -54], [19, -48], [-20, -45]]
          : [[-21, -51], [-12, -56], [12, -56], [21, -51], [21, -46], [-21, -46]], "#4d3e2e");
        stroke([[-18, -48], [side ? 17 : 18, -48]], "#b18d5c", 2);
      } else {
        shape(side ? [[-20, -49], [-16, -59], [-3, -64], [15, -60], [21, -50], [22, -46], [-20, -45]]
          : [[-22, -48], [-19, -59], [0, -65], [19, -59], [22, -48]], p.helm);
        if (tier === 3) {
          shape([[-15, -57], [-30, -69], [-26, -50]], "#b8996e");
          if (!side) shape([[15, -57], [30, -69], [26, -50]], "#b8996e");
        }
        stroke([[-19, -48], [side ? 20 : 19, -48]], "#b9a17c", 3);
        stroke([[-5, -60], [5, -61]], "#b9b29a", 1.5);
        if (rear) stroke([[-13, -43], [13, -43]], "#b9a17c", 2);
      }
    }

    function shield(x, y, angle) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      shape([[-11, -14], [11, -14], [14, -8], [12, 12], [0, 20], [-12, 12], [-14, -8]], "#774238");
      stroke([[-8, -9], [8, -9], [9, 9], [0, 15], [-9, 9], [-8, -9]], "#b9916e", 2);
      shape([[-4, -2], [0, -6], [4, -2], [4, 3], [0, 6], [-4, 3]], "#af9b77");
      ctx.restore();
    }

    function drawGoblin(enemy, x, y, p, direction, size) {
      const tier = Math.min(Math.max(1, Math.floor(enemy.level)), 3);
      const phase = enemy.distance * 13 / 95;
      const side = direction === "left" || direction === "right";
      const rear = direction === "up";
      const swing = Math.sin(phase);
      const bounce = Math.abs(Math.cos(phase)) * 2.7;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(size, size);
      ctx.fillStyle = "rgba(17, 24, 16, .38)";
      ctx.beginPath();
      ctx.ellipse(0, 47, 31, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      if (direction === "left") ctx.scale(-1, 1);
      ctx.translate(0, -bounce);
      if (side) {
        leg(-8, phase, true);
        leg(3, phase + Math.PI, false);
        ctx.transform(1, 0, -.16, 1, 0, 0);
        limb(-9, -5, .15 + swing * .66, p.dark, tier, true);
        shape([[-20, -14], [10, -16], [20, -7], [17, 23], [7, 29], [-19, 24], [-24, 9]], p.cloth);
        shape([[-12, -13], [10, -13], [13, 4], [3, 10], [-12, 5]], tier > 1 ? p.metal : "#8a806c");
        stroke([[-8, -8], [-3, -6], [-8, -4]], "#514c3c", 1.3);
        shape([[-18, 9], [17, 7], [17, 14], [-19, 16]], "#3e342a");
        shape([[5, 8], [12, 8], [12, 15], [5, 15]], "#bc9a67");
        stroke([[-15, -9], [3, 19]], "#ad8a5e", 4);
        shape([[-12, -38], [-39, -54], [-28, -27], [-12, -24]], p.dark);
        shape([[-17, -48], [-6, -55], [15, -53], [22, -45], [22, -39], [37, -32],
          [22, -27], [17, -19], [-9, -18], [-19, -27]], p.skin);
        stroke([[-13, -38], [-25, -46]], p.light, 2);
        shape([[12, -39], [21, -41], [21, -36], [13, -35]], "#e8d8a7", null);
        shape([[18, -39], [21, -39], [21, -35], [18, -35]], "#262a2b", null);
        stroke([[11, -42], [22, -44]], "#35382a", 3);
        shape([[21, -28], [26, -28], [23, -21]], "#e0d1a7", null);
        stroke([[25, -33], [31, -32]], p.dark, 1.5);
        stroke([[-1, -32], [3, -27]], p.dark, 1.5);
        headgear(tier, p, true, false);
        limb(-2, -8, -.2 - swing * .8, p.skin, tier, false, true);
        if (tier === 3) shield(-15, 12, swing * .1);
      } else {
        axialLeg(-11, phase, false);
        axialLeg(11, phase + Math.PI, true);
        shape([[-23, -17], [-13, -21], [13, -21], [23, -17], [27, 8], [20, 25],
          [0, 29], [-20, 25], [-27, 8]], p.cloth);
        shape([[-18, -17], [18, -17], [17, 7], [0, 13], [-17, 7]], tier > 1 ? p.metal : "#8a806c");
        stroke([[-12, -10], [-6, -8], [-12, -6]], "#514c3c", 1.3);
        if (tier === 3) shape([[-4, -16], [4, -16], [6, 3], [0, 8], [-6, 3]], "#bf9563");
        stroke([[-16, -12], [15, 20]], "#ae8c61", 4);
        shape([[-22, 9], [22, 9], [21, 16], [-21, 16]], "#40352a");
        if (!rear) shape([[-4, 9], [4, 9], [4, 16], [-4, 16]], "#bc9a67");
        axialArm(-24, phase + Math.PI, p.skin, tier);
        axialArm(24, phase, p.skin, tier, true);
        shape([[-17, -43], [-45, -54], [-32, -27], [-17, -27]], p.skin);
        shape([[17, -43], [45, -54], [32, -27], [17, -27]], p.skin);
        if (!rear) {
          stroke([[-24, -37], [-37, -49]], p.dark, 2);
          stroke([[24, -37], [37, -49]], p.dark, 2);
        }
        shape([[-21, -50], [-12, -56], [12, -56], [21, -50], [22, -30],
          [14, -20], [-14, -20], [-22, -30]], p.skin);
        if (!rear) {
          shape([[-15, -39], [-6, -37], [-7, -33], [-15, -34]], "#e8d8a7", null);
          shape([[6, -37], [15, -39], [15, -34], [7, -33]], "#e8d8a7", null);
          shape([[-10, -37], [-7, -37], [-7, -33], [-10, -33]], "#262a2b", null);
          shape([[7, -37], [10, -37], [10, -33], [7, -33]], "#262a2b", null);
          stroke([[-16, -43], [-5, -40]], "#35382a", 3);
          stroke([[5, -40], [16, -43]], "#35382a", 3);
          shape([[-4, -36], [3, -36], [7, -29], [3, -27], [-5, -28], [-7, -31]], p.dark);
          stroke([[-3, -34], [1, -35], [4, -30]], p.light, 1.5);
          shape([[-6, -25], [6, -25], [8, -22], [-8, -22]], "#313629", null);
          shape([[-12, -27], [-7, -27], [-9, -20]], "#e0d1a7", null);
          shape([[12, -27], [7, -27], [9, -20]], "#e0d1a7", null);
          stroke([[-16, -32], [-12, -27]], p.dark, 1.7);
          stroke([[13, -31], [16, -29]], p.dark, 1.5);
        } else {
          stroke([[-8, -38], [-5, -31]], p.dark, 2);
          stroke([[4, -39], [7, -33]], p.dark, 2);
        }
        headgear(tier, p, false, rear);
        if (tier === 3) shield(-28, 8 - swing * 9, 0);
      }
      ctx.restore();
    }

    function bossFontSize() {
      const displayScale = Number.isFinite(width) && width > 0
        ? ctx.canvas.getBoundingClientRect().width / width || 1 : 1;
      return Math.max(10, Math.min(20, 8 / displayScale));
    }

    function bossPosition(enemy, x, y, fallen = false) {
      const base = enemy.radius * 0.31 / 12;
      const size = base * enemy.visualScale;
      const horizontalMargin = (fallen ? 115 : 88) * size;
      return {
        x: Math.max(horizontalMargin, Math.min(width - horizontalMargin, x)),
        y: Math.max(112 * size + bossFontSize(),
          Math.min(height - (fallen ? 115 : 85) * size, y - 48 * (size - base))),
      };
    }

    function drawBoss(enemy, x, y, direction, size) {
      const side = direction === "left" || direction === "right";
      const rear = direction === "up";
      const phase = enemy.distance * 13 / 95;
      const swing = Math.sin(phase);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(direction === "left" ? -size : size, size);
      ctx.fillStyle = "rgba(17, 24, 16, .38)";
      ctx.beginPath();
      ctx.ellipse(0, 47, 42, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(0, -Math.abs(Math.cos(phase)) * 2);
      if (side) {
        leg(-10, phase, true);
        leg(5, phase + Math.PI, false);
      } else {
        axialLeg(-15, phase, false);
        axialLeg(15, phase + Math.PI, true);
      }
      // The weapon remains visible from behind as well as from the front and sides.
      ctx.save();
      ctx.translate(side ? 27 : 36, 4 + swing * 4);
      ctx.rotate(-.16 + swing * .12);
      stroke([[0, 12], [7, 45]], "#51372a", 7);
      shape([[3, 34], [9, 32], [34, 39], [40, 60], [16, 64], [10, 52]], "#737d7c", "#202527", 3);
      stroke([[14, 53], [32, 57]], "#c2c8bc", 2);
      ctx.restore();
      shape(side ? [[-30, -20], [-20, -28], [20, -28], [34, -18], [30, 20], [15, 30],
        [-24, 28], [-34, 16]] : [[-32, -20], [-22, -28], [24, -28], [35, -18], [31, 19],
        [19, 30], [-22, 30], [-34, 18]], "#313b3d", "#171d1e", 3);
      shape(side ? [[-23, -18], [19, -18], [27, -10], [22, 6], [-2, 15], [-25, 5]]
        : [[-24, -18], [23, -18], [24, 6], [0, 17], [-24, 6]], "#536062", "#1a2223", 3);
      if (side) {
        stroke([[-19, -12], [9, -6], [22, -11]], "#899493", 2);
        stroke([[-8, -15], [-4, 10]], "#303a3b", 3);
      } else {
        stroke([[-19, -12], [0, -3], [19, -12]], "#899493", 2);
        stroke([[0, -4], [0, 12]], "#303a3b", 3);
      }
      shape([[-28, 12], [28, 12], [27, 21], [-28, 21]], "#46352b");
      shape([[-6, 12], [6, 12], [6, 21], [-6, 21]], "#bc9a67");
      for (const sign of [-1, 1]) {
        ctx.save();
        ctx.scale(sign, side && sign < 0 ? .85 : 1);
        shape([[26, -19], [36, -22], [45, -10], [44, 13], [36, 19], [27, 12]], "#788d5a");
        shape([[25, -25], [35, -33], [48, -28], [54, -16], [47, -8], [28, -10]],
          "#303b3d", "#161c1d", 3);
        shape([[30, -30], [33, -44], [39, -30]], "#c5b794");
        shape([[42, -29], [48, -42], [49, -24]], "#c5b794");
        stroke([[31, -20], [46, -19]], "#8a9896", 2);
        ctx.restore();
      }
      shape(side ? [[-21, -48], [-46, -61], [-33, -35], [-19, -35]]
        : [[-21, -48], [-48, -61], [-35, -34], [-20, -35]], "#728b52");
      if (!side) shape([[21, -48], [48, -61], [35, -34], [20, -35]], "#728b52");
      shape(side ? [[-21, -61], [-10, -70], [17, -66], [24, -55], [25, -45],
        [39, -39], [25, -32], [17, -23], [-16, -24], [-23, -37]]
        : [[-23, -61], [-13, -70], [13, -70], [23, -61], [24, -39],
          [16, -23], [-16, -23], [-24, -39]], "#829d5b", "#222a20", 3);
      if (!rear) {
        if (side) {
          shape([[12, -50], [24, -52], [23, -46], [12, -45]], "#e8d494", null);
          shape([[19, -50], [23, -50], [23, -46], [19, -46]], "#222a20", null);
          stroke([[12, -54], [25, -56]], "#263024", 4);
          shape([[24, -34], [31, -34], [26, -24]], "#e4d7b4");
          stroke([[-8, -56], [0, -42], [-5, -37]], "#60453a", 2);
        } else {
          shape([[-17, -51], [-6, -49], [-7, -44], [-17, -46]], "#e8d494", null);
          shape([[6, -49], [17, -51], [17, -46], [7, -44]], "#e8d494", null);
          shape([[-10, -49], [-7, -49], [-7, -45], [-10, -45]], "#222a20", null);
          shape([[7, -49], [10, -49], [10, -45], [7, -45]], "#222a20", null);
          stroke([[-18, -55], [-5, -52]], "#263024", 4);
          stroke([[5, -52], [18, -55]], "#263024", 4);
          shape([[-15, -33], [-8, -33], [-11, -23]], "#e4d7b4");
          shape([[15, -33], [8, -33], [11, -23]], "#e4d7b4");
          stroke([[7, -60], [12, -43], [7, -39]], "#66483c", 2);
        }
      }
      shape([[-25, -60], [-21, -75], [0, -83], [21, -75], [25, -60], [18, -57], [-19, -57]],
        "#313b3d", "#171d1e", 3);
      shape([[-20, -72], [-37, -91], [-33, -66]], "#c5b794");
      shape([[20, -72], [37, -91], [33, -66]], "#c5b794");
      stroke([[-21, -61], [21, -61]], "#9ba6a2", 3);
      stroke([[0, -79], [0, -62]], "#7e8d89", 3);
      ctx.restore();
    }

    function drawEnemy(enemy, enemyPosition) {
      let { x, y } = enemyPosition(enemy);
      if (enemy.isBoss) ({ x, y } = bossPosition(enemy, x, y));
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
      const size = enemy.radius * 0.31 / 12;
      if (enemy.isBoss) drawBoss(enemy, x, y, goblinFacing(enemy.distance), size * enemy.visualScale);
      else drawGoblin(enemy, x, y, appearance, goblinFacing(enemy.distance), size);

      if (showHealthBars) {
        const fontSize = enemy.isBoss ? bossFontSize() : 0;
        const barWidth = enemy.isBoss ? Math.max(52, fontSize * 5) : 26;
        const barY = y - (enemy.isBoss ? 99 * size * enemy.visualScale : Math.max(enemy.radius + 9, 72 * size + 5));
        if (enemy.isBoss) {
          ctx.font = `bold ${fontSize}px sans-serif`;
          ctx.textAlign = "center";
          ctx.fillStyle = "#fff0c7";
          ctx.fillText("BOSS", x, barY - 3);
        }
        ctx.fillStyle = "rgba(18, 27, 26, .8)";
        ctx.fillRect(x - barWidth / 2, barY, barWidth, 4);
        ctx.fillStyle = enemy.hp > 1 ? "#d9eee0" : "#f4f4d0";
        ctx.fillRect(x - barWidth / 2, barY, barWidth * Math.max(0, enemy.hp) / enemy.maxHp, 4);
      }
      ctx.restore();
    }

    function drawFallenEnemy(enemy, progress, angle = Math.PI / 2) {
      const { x, y } = enemy.isBoss ? bossPosition(enemy, enemy.x, enemy.y, true) : enemy;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(progress * angle);
      ctx.translate(-x, -y);
      const size = enemy.radius * 0.31 / 12;
      if (enemy.isBoss) drawBoss(enemy, x, y, goblinFacing(enemy.distance), size * enemy.visualScale);
      else drawGoblin(enemy, x, y, goblinAppearanceForLevel(enemy.level),
        goblinFacing(enemy.distance), size);
      ctx.restore();
    }

    return { drawEnemy, drawFallenEnemy, bossPosition };
  };
})();
