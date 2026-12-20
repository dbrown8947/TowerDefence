"use strict";

(() => {
  globalThis.createGoblinGraphics = ({ ctx, path, goblinPalette }) => {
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

    function goblinAppearanceForLevel(level) {
      const safeLevel = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
      return goblinPalette[(safeLevel - 1) % goblinPalette.length];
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

    return { drawEnemy };
  };
})();
