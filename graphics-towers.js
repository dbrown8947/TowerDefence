"use strict";

(() => {
  globalThis.createTowerGraphics = (ctx) => {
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

    return { drawTowerShadow, drawTowerArt };
  };
})();
