"use strict";

(() => {
  globalThis.createMapGraphics = ({ ctx, path, grid, roadWidth, roadInnerWidth, width, height, terrain }) => {
    const mapArtwork = document.createElement("canvas");
    const mapCtx = mapArtwork.getContext("2d");
    if (!mapCtx) throw new Error("Could not create the map artwork context.");
    let resolution = 0;

    function traceMapPath(target) {
      target.beginPath();
      path.forEach((point, index) => {
        if (index === 0) target.moveTo(point.x, point.y);
        else target.lineTo(point.x, point.y);
      });
    }

    function drawStoneGround(random) {
      const stone = mapCtx.createLinearGradient(0, 0, width, height);
      stone.addColorStop(0, "#666c69");
      stone.addColorStop(0.5, "#555d5b");
      stone.addColorStop(1, "#454b4a");
      mapCtx.fillStyle = stone;
      mapCtx.fillRect(0, 0, width, height);

      for (let y = -24; y < height; y += 32) {
        const offset = (Math.floor(y / 32) % 2) * 24;
        for (let x = -48 + offset; x < width; x += 48) {
          mapCtx.globalAlpha = 0.1 + random() * 0.12;
          mapCtx.fillStyle = random() > 0.5 ? "#a2a59a" : "#303a3a";
          mapCtx.fillRect(x + 2, y + 2, 45, 29);
          mapCtx.globalAlpha = 0.25;
          mapCtx.strokeStyle = "#303838";
          mapCtx.lineWidth = 0.8;
          mapCtx.strokeRect(x + 1, y + 1, 47, 31);
          if (random() < 0.4) {
            const crackX = x + 8 + random() * 30;
            const crackY = y + 5 + random() * 18;
            mapCtx.globalAlpha = 0.34;
            mapCtx.beginPath();
            mapCtx.moveTo(crackX, crackY);
            mapCtx.lineTo(crackX + 3, crackY + 3);
            mapCtx.lineTo(crackX + 1, crackY + 6);
            mapCtx.lineTo(crackX + 5, crackY + 9);
            mapCtx.stroke();
          }
        }
      }
      for (let i = 0; i < 900; i += 1) {
        const x = random() * width;
        const y = random() * height;
        mapCtx.globalAlpha = 0.12 + random() * 0.2;
        mapCtx.fillStyle = i % 4 === 0 ? "#b29a6c" : i % 2 ? "#b0b4a7" : "#293433";
        mapCtx.fillRect(x, y, 0.8 + random() * 2.4, 0.8 + random() * 1.5);
      }
      for (let i = 0; i < 100; i += 1) {
        const x = random() * width;
        const y = random() * height;
        mapCtx.globalAlpha = 0.3;
        mapCtx.fillStyle = i % 2 ? "#89908a" : "#343e3d";
        mapCtx.beginPath();
        mapCtx.moveTo(x - 3, y + 1);
        mapCtx.lineTo(x - 1, y - 2);
        mapCtx.lineTo(x + 3, y - 1);
        mapCtx.lineTo(x + 4, y + 2);
        mapCtx.closePath();
        mapCtx.fill();
      }
      mapCtx.globalAlpha = 0.3;
      mapCtx.strokeStyle = "#b8a174";
      mapCtx.lineWidth = 0.8;
      for (let i = 0; i < 18; i += 1) {
        const x = Math.floor(random() * width / 48) * 48 + 20;
        const y = Math.floor(random() * height / 32) * 32 + 11;
        mapCtx.beginPath();
        mapCtx.moveTo(x, y + 8);
        mapCtx.lineTo(x, y);
        mapCtx.lineTo(x + 5, y + 3);
        mapCtx.lineTo(x, y + 5);
        mapCtx.moveTo(x + 2, y + 7);
        mapCtx.lineTo(x + 6, y + 7);
        mapCtx.stroke();
      }
      mapCtx.globalAlpha = 1;
    }

    function drawLavaGround(random) {
      const rock = mapCtx.createLinearGradient(0, 0, width, height);
      rock.addColorStop(0, "#332629");
      rock.addColorStop(0.5, "#251e22");
      rock.addColorStop(1, "#3b2523");
      mapCtx.fillStyle = rock;
      mapCtx.fillRect(0, 0, width, height);

      for (let i = 0; i < 1100; i += 1) {
        const x = random() * width;
        const y = random() * height;
        mapCtx.globalAlpha = 0.1 + random() * 0.16;
        mapCtx.fillStyle = i % 3 ? "#776052" : "#110f13";
        mapCtx.fillRect(x, y, 2 + random() * 5, 1 + random() * 3);
      }

      for (let i = 0; i < 140; i += 1) {
        const x = random() * width;
        const y = random() * height;
        mapCtx.globalAlpha = 0.35;
        mapCtx.strokeStyle = i % 5 === 0 ? "#a44a2b" : "#100f13";
        mapCtx.lineWidth = i % 5 === 0 ? 1 : 1.2;
        mapCtx.beginPath();
        mapCtx.moveTo(x, y);
        mapCtx.lineTo(x + 4, y + 3);
        mapCtx.lineTo(x + 2, y + 7);
        mapCtx.lineTo(x + 8, y + 10);
        mapCtx.stroke();
      }

      const fissures = [
        [[0, 68], [48, 80], [75, 64], [120, 84], [158, 72], [195, 91]],
        [[365, 76], [332, 50], [292, 63], [258, 37], [220, 48]],
        [[430, 42], [462, 55], [485, 42], [520, 67], [560, 57], [590, 80]],
        [[676, 80], [710, 65], [740, 78], [777, 60], [825, 73], [900, 49]],
        [[72, 462], [114, 480], [145, 466], [180, 493], [232, 482]],
        [[584, 469], [549, 488], [513, 473], [480, 493], [435, 477], [398, 492]],
        [[815, 451], [850, 431], [881, 442], [900, 432]],
      ];
      mapCtx.lineJoin = "round";
      mapCtx.lineCap = "round";
      for (const fissure of fissures) {
        for (const [color, lineWidth, alpha] of [
          ["#5d241b", 13, 0.45], ["#b43d1d", 5, 0.75], ["#ff9142", 1.5, 0.75],
        ]) {
          mapCtx.beginPath();
          fissure.forEach(([x, y], index) => {
            if (index === 0) mapCtx.moveTo(x, y);
            else mapCtx.lineTo(x, y);
          });
          mapCtx.strokeStyle = color;
          mapCtx.lineWidth = lineWidth;
          mapCtx.globalAlpha = alpha;
          mapCtx.stroke();
        }
      }
      mapCtx.lineJoin = "miter";
      mapCtx.lineCap = "butt";

      const pools = [[80, 450, 64], [365, 86, 60], [584, 452, 70], [815, 440, 64]];
      for (const [x, y, radius] of pools) {
        const glow = mapCtx.createRadialGradient(x, y, 2, x, y, radius * 1.7);
        glow.addColorStop(0, "rgba(255, 142, 49, .35)");
        glow.addColorStop(1, "rgba(235, 65, 20, 0)");
        mapCtx.globalAlpha = 1;
        mapCtx.fillStyle = glow;
        mapCtx.beginPath();
        mapCtx.ellipse(x, y, radius * 1.7, radius * 1.2, 0, 0, Math.PI * 2);
        mapCtx.fill();

        mapCtx.beginPath();
        for (let i = 0; i < 12; i += 1) {
          const angle = i * Math.PI / 6;
          const edge = radius * (0.8 + random() * 0.25);
          const px = x + Math.cos(angle) * edge;
          const py = y + Math.sin(angle) * edge * 0.7;
          if (i === 0) mapCtx.moveTo(px, py);
          else mapCtx.lineTo(px, py);
        }
        mapCtx.closePath();
        mapCtx.fillStyle = "#b83c1e";
        mapCtx.fill();
        mapCtx.strokeStyle = "#170f10";
        mapCtx.lineWidth = 3;
        mapCtx.stroke();
        mapCtx.fillStyle = "#ed702a";
        mapCtx.beginPath();
        mapCtx.ellipse(x - radius * 0.12, y - radius * 0.06, radius * 0.58, radius * 0.28, 0, 0, Math.PI * 2);
        mapCtx.fill();
        mapCtx.fillStyle = "#ffc16a";
        mapCtx.fillRect(x - radius * 0.35, y - 2, radius * 0.36, 2);
        mapCtx.fillRect(x + radius * 0.12, y + 3, radius * 0.21, 1.5);
        mapCtx.fillStyle = "#4a251d";
        mapCtx.beginPath();
        mapCtx.moveTo(x + radius * 0.28, y - radius * 0.18);
        mapCtx.lineTo(x + radius * 0.48, y - radius * 0.23);
        mapCtx.lineTo(x + radius * 0.54, y - radius * 0.1);
        mapCtx.lineTo(x + radius * 0.34, y - radius * 0.06);
        mapCtx.closePath();
        mapCtx.fill();
      }

      mapCtx.globalAlpha = 0.45;
      mapCtx.strokeStyle = "#d46e35";
      mapCtx.lineWidth = 1;
      for (let i = 0; i < 16; i += 1) {
        const x = Math.floor(random() * width / 48) * 48 + 20;
        const y = Math.floor(random() * height / 40) * 40 + 14;
        mapCtx.beginPath();
        mapCtx.moveTo(x, y + 8);
        mapCtx.lineTo(x, y);
        mapCtx.lineTo(x + 6, y + 4);
        mapCtx.lineTo(x, y + 6);
        mapCtx.moveTo(x + 2, y + 8);
        mapCtx.lineTo(x + 7, y + 8);
        mapCtx.stroke();
      }
      for (let i = 0; i < 70; i += 1) {
        mapCtx.globalAlpha = 0.25 + random() * 0.3;
        mapCtx.fillStyle = i % 2 ? "#f47731" : "#c44822";
        mapCtx.fillRect(random() * width, random() * height, 1 + random() * 2, 1);
      }
      mapCtx.globalAlpha = 1;
    }

    function drawGrassGround(random) {
      const grass = mapCtx.createLinearGradient(0, 0, width, height);
      grass.addColorStop(0, "#70965a");
      grass.addColorStop(0.55, "#5a7d4d");
      grass.addColorStop(1, "#395c43");
      mapCtx.fillStyle = grass;
      mapCtx.fillRect(0, 0, width, height);

      mapCtx.fillStyle = "rgba(48, 79, 56, .13)";
      mapCtx.beginPath();
      mapCtx.moveTo(0, 60);
      mapCtx.bezierCurveTo(150, 25, 205, 110, 340, 75);
      mapCtx.bezierCurveTo(500, 35, 620, 108, width, 45);
      mapCtx.lineTo(width, 0);
      mapCtx.lineTo(0, 0);
      mapCtx.fill();
      mapCtx.beginPath();
      mapCtx.moveTo(0, 455);
      mapCtx.bezierCurveTo(145, 420, 230, 475, 390, 448);
      mapCtx.bezierCurveTo(560, 415, 700, 485, width, 444);
      mapCtx.lineTo(width, height);
      mapCtx.lineTo(0, height);
      mapCtx.fill();

      for (let i = 0; i < 1050; i += 1) {
        const x = random() * width;
        const y = random() * height;
        const size = 1.5 + random() * 2;
        mapCtx.strokeStyle = i % 4 === 0 ? "rgba(177, 190, 129, .42)" : "rgba(48, 79, 56, .38)";
        mapCtx.lineWidth = 0.8;
        mapCtx.beginPath();
        mapCtx.moveTo(x, y);
        mapCtx.lineTo(x - size * 0.5, y - size);
        mapCtx.moveTo(x, y);
        mapCtx.lineTo(x + size * 0.65, y - size * 1.25);
        mapCtx.stroke();
      }

      for (let i = 0; i < 105; i += 1) {
        const x = random() * width;
        const y = random() * height;
        const size = 4 + random() * 3;
        mapCtx.lineCap = "round";
        mapCtx.lineWidth = 1.5;
        mapCtx.strokeStyle = "#304f38";
        mapCtx.beginPath();
        mapCtx.moveTo(x, y);
        mapCtx.lineTo(x - size * 0.65, y - size * 0.8);
        mapCtx.moveTo(x, y);
        mapCtx.lineTo(x - size * 0.1, y - size * 1.4);
        mapCtx.moveTo(x, y);
        mapCtx.lineTo(x + size * 0.8, y - size);
        mapCtx.stroke();
        mapCtx.strokeStyle = "rgba(179, 189, 128, .7)";
        mapCtx.lineWidth = 0.7;
        mapCtx.beginPath();
        mapCtx.moveTo(x + 0.5, y - 1);
        mapCtx.lineTo(x + size * 0.35, y - size * 0.8);
        mapCtx.stroke();
      }

      for (let i = 0; i < 35; i += 1) {
        const x = random() * width;
        const y = random() * height;
        const size = 4 + random() * 3.5;
        mapCtx.save();
        mapCtx.translate(x, y);
        mapCtx.scale(size / 8, size / 8);
        mapCtx.beginPath();
        mapCtx.ellipse(2, 3, 10, 4, 0, 0, Math.PI * 2);
        mapCtx.fillStyle = "rgba(36, 54, 39, .45)";
        mapCtx.fill();
        mapCtx.beginPath();
        mapCtx.moveTo(-8, 1);
        mapCtx.lineTo(-5, -4);
        mapCtx.lineTo(0, -6);
        mapCtx.lineTo(7, -4);
        mapCtx.lineTo(9, 1);
        mapCtx.lineTo(4, 3);
        mapCtx.lineTo(-5, 3);
        mapCtx.closePath();
        mapCtx.fillStyle = "#9b907b";
        mapCtx.fill();
        mapCtx.strokeStyle = "#4d554c";
        mapCtx.lineWidth = 1.5;
        mapCtx.stroke();
        mapCtx.beginPath();
        mapCtx.moveTo(-4, -3);
        mapCtx.lineTo(0, -5);
        mapCtx.lineTo(5, -3);
        mapCtx.strokeStyle = "#d4c8a9";
        mapCtx.lineWidth = 0.8;
        mapCtx.stroke();
        mapCtx.restore();
      }
      for (let i = 0; i < 16; i += 1) {
        const x = random() * width;
        const y = random() * height;
        const size = 0.65 + random() * 0.35;
        mapCtx.save();
        mapCtx.translate(x, y);
        mapCtx.scale(size, size);
        mapCtx.beginPath();
        mapCtx.ellipse(0, 7, 19, 5, 0, 0, Math.PI * 2);
        mapCtx.fillStyle = "rgba(36, 63, 48, .5)";
        mapCtx.fill();
        mapCtx.beginPath();
        mapCtx.moveTo(-17, 4);
        mapCtx.bezierCurveTo(-22, -3, -18, -11, -11, -12);
        mapCtx.bezierCurveTo(-7, -21, 1, -22, 7, -18);
        mapCtx.bezierCurveTo(16, -19, 21, -11, 19, -6);
        mapCtx.bezierCurveTo(25, 2, 18, 8, 8, 6);
        mapCtx.bezierCurveTo(0, 10, -11, 9, -17, 4);
        mapCtx.closePath();
        mapCtx.fillStyle = "#365b3e";
        mapCtx.fill();
        mapCtx.strokeStyle = "#2b4833";
        mapCtx.lineWidth = 2;
        mapCtx.stroke();
        mapCtx.strokeStyle = "rgba(138, 170, 111, .7)";
        mapCtx.lineWidth = 1.5;
        mapCtx.beginPath();
        mapCtx.moveTo(-14, -8);
        mapCtx.quadraticCurveTo(-9, -14, -4, -12);
        mapCtx.moveTo(2, -15);
        mapCtx.quadraticCurveTo(9, -17, 13, -11);
        mapCtx.moveTo(-7, 1);
        mapCtx.quadraticCurveTo(0, -4, 8, -3);
        mapCtx.stroke();
        mapCtx.restore();
      }
      for (const [x, y, direction] of [[78, 340, 1], [800, 230, -1]]) {
        mapCtx.save();
        mapCtx.translate(x, y);
        mapCtx.scale(direction, 1);
        mapCtx.strokeStyle = "rgba(36, 54, 39, .45)";
        mapCtx.lineWidth = 4;
        mapCtx.beginPath();
        mapCtx.moveTo(-14, 5);
        mapCtx.lineTo(17, 7);
        mapCtx.stroke();
        mapCtx.strokeStyle = "#493a2d";
        mapCtx.lineWidth = 3;
        mapCtx.beginPath();
        mapCtx.moveTo(-10, 4); mapCtx.lineTo(-8, -8);
        mapCtx.moveTo(11, 5); mapCtx.lineTo(12, -6);
        mapCtx.moveTo(-12, -3); mapCtx.lineTo(1, -3); mapCtx.lineTo(4, -1);
        mapCtx.moveTo(8, -2); mapCtx.lineTo(16, -1);
        mapCtx.stroke();
        mapCtx.strokeStyle = "#a68761";
        mapCtx.lineWidth = 1;
        mapCtx.beginPath();
        mapCtx.moveTo(-10, -4); mapCtx.lineTo(0, -4);
        mapCtx.moveTo(9, -3); mapCtx.lineTo(15, -2);
        mapCtx.stroke();
        mapCtx.restore();
      }
      mapCtx.lineCap = "butt";
    }

    function createMapArtwork() {
      let seed = 2005;
      const random = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      if (terrain === "lava") {
        drawLavaGround(random);
      } else if (terrain === "stone") {
        drawStoneGround(random);
      } else {
        drawGrassGround(random);
      }

      const shade = mapCtx.createRadialGradient(width * 0.42, height * 0.34, 20, width * 0.48, height * 0.5, width * 0.8);
      shade.addColorStop(0, terrain === "lava" ? "rgba(161, 67, 37, .08)"
        : terrain === "stone" ? "rgba(130, 144, 143, .04)" : "rgba(112, 150, 90, .04)");
      shade.addColorStop(0.62, "rgba(44, 40, 31, .12)");
      shade.addColorStop(1, "rgba(24, 24, 21, .3)");
      mapCtx.fillStyle = shade;
      mapCtx.fillRect(0, 0, width, height);

      mapCtx.strokeStyle = terrain ? "rgba(39, 35, 27, .12)" : "rgba(39, 53, 38, .055)";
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
      mapCtx.strokeStyle = terrain ? "rgba(43, 34, 25, .62)" : "rgba(48, 79, 56, .65)";
      mapCtx.lineWidth = roadWidth + 8;
      mapCtx.stroke();
      traceMapPath(mapCtx);
      mapCtx.strokeStyle = terrain === "lava" ? "#211a1b" : terrain === "stone" ? "#3d3b36" : "#6d6047";
      mapCtx.lineWidth = roadWidth + 2;
      mapCtx.stroke();
      traceMapPath(mapCtx);
      mapCtx.strokeStyle = terrain === "lava" ? "#59504b" : terrain === "stone" ? "#62594b" : "#8d704f";
      mapCtx.lineWidth = roadWidth;
      mapCtx.stroke();
      traceMapPath(mapCtx);
      mapCtx.strokeStyle = terrain === "lava" ? "#8c7c70" : terrain === "stone" ? "#827461" : "#a68761";
      mapCtx.lineWidth = roadInnerWidth;
      mapCtx.stroke();
      traceMapPath(mapCtx);
      mapCtx.strokeStyle = terrain === "lava" ? "#a29385" : terrain === "stone" ? "#92836c" : "#b39a76";
      mapCtx.lineWidth = roadInnerWidth - 10;
      mapCtx.stroke();

      const dirtTones = terrain === "lava"
        ? ["#b2a497", "#6e625d", "#554c49", "#938478"]
        : terrain === "stone"
        ? ["#a39882", "#6f675b", "#514e46", "#867d6d"]
        : ["#c4ac87", "#715b45", "#80684d", "#a68761"];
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
          if (terrain) {
            mapCtx.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, size, size);
          } else {
            mapCtx.strokeStyle = mapCtx.fillStyle;
            mapCtx.lineWidth = 0.9;
            mapCtx.beginPath();
            mapCtx.moveTo(x, y);
            mapCtx.lineTo(x + dx * size / length, y + dy * size / length);
            mapCtx.stroke();
          }
        }
        for (let distance = 5; distance < length - 5; distance += 7) {
          const along = distance + (random() - 0.5) * 4;
          const across = (random() - 0.5) * roadInnerWidth * 0.85;
          const x = start.x + dx * along / length + normalX * across;
          const y = start.y + dy * along / length + normalY * across;
          mapCtx.globalAlpha = 0.15 + random() * 0.2;
          mapCtx.fillStyle = random() > 0.5 ? "#c7a375" : "#604c38";
          mapCtx.fillRect(x, y, 0.8 + random() * 1.8, 0.7 + random());
        }
        for (let distance = 8; distance < length - 8; distance += 17) {
          const side = random() > 0.5 ? 1 : -1;
          const across = side * (roadWidth / 2 - 1 + random() * 3);
          const x = start.x + dx * distance / length + normalX * across;
          const y = start.y + dy * distance / length + normalY * across;
          mapCtx.globalAlpha = 0.24;
          mapCtx.fillStyle = random() > 0.5 ? "#8f7955" : "#4e4934";
          mapCtx.fillRect(x - 1.5, y - 1, 3, 2);
        }
        if (!terrain) {
          mapCtx.globalAlpha = 1;
          mapCtx.lineWidth = 1;
          mapCtx.strokeStyle = "rgba(105, 80, 57, .22)";
          for (const side of [-1, 1]) {
            for (let distance = 18; distance < length - 18; distance += 42) {
              const endDistance = Math.min(distance + 27, length - 10);
              const offset = side * 11;
              mapCtx.beginPath();
              mapCtx.moveTo(start.x + dx * distance / length + normalX * offset,
                start.y + dy * distance / length + normalY * offset);
              mapCtx.lineTo(start.x + dx * endDistance / length + normalX * offset,
                start.y + dy * endDistance / length + normalY * offset);
              mapCtx.stroke();
            }
          }
        }
      }
      mapCtx.globalAlpha = 1;
      mapCtx.lineCap = "butt";
      mapCtx.lineJoin = "miter";
      const start = path[0];
      const end = path[path.length - 1];
      drawGate(Math.max(0, Math.min(width, start.x)), start.y, 1, "IN");
      drawGate(Math.max(0, Math.min(width, end.x)), end.y, -1, "OUT");
    }

    function drawGate(x, y, facing, label) {
      mapCtx.save();
      mapCtx.translate(x, y);
      mapCtx.scale(facing, 1);
      for (const side of [-1, 1]) {
        mapCtx.save();
        mapCtx.scale(1, side);
        mapCtx.beginPath();
        mapCtx.moveTo(0, 31);
        mapCtx.lineTo(58, 31);
        mapCtx.lineTo(58, 39);
        mapCtx.lineTo(50, 39);
        mapCtx.lineTo(50, 46);
        mapCtx.lineTo(35, 46);
        mapCtx.lineTo(35, 51);
        mapCtx.lineTo(0, 51);
        mapCtx.closePath();
        mapCtx.fillStyle = terrain === "lava" ? "#393032" : "#42443b";
        mapCtx.fill();
        mapCtx.strokeStyle = "#282c29";
        mapCtx.lineWidth = 2;
        mapCtx.stroke();
        mapCtx.fillStyle = terrain === "lava" ? "#806a5f" : "#77796a";
        mapCtx.fillRect(2, 34, 52, 4);
        mapCtx.fillStyle = terrain === "lava" ? "#5f4c47" : "#636659";
        mapCtx.fillRect(2, 40, 31, 8);
        mapCtx.fillRect(35, 40, 13, 4);
        mapCtx.fillStyle = "#4c5148";
        mapCtx.fillRect(13, 40, 2, 8);
        mapCtx.fillRect(27, 40, 2, 8);
        mapCtx.fillStyle = "#8c8a71";
        mapCtx.fillRect(4, 35, 9, 1);
        mapCtx.fillRect(18, 35, 10, 1);
        mapCtx.fillRect(33, 35, 9, 1);
        mapCtx.fillStyle = "#ae9161";
        mapCtx.fillRect(2, 38, 45, 1);
        mapCtx.fillStyle = "#3b4039";
        mapCtx.fillRect(3, 46, 8, 1);
        mapCtx.fillRect(17, 46, 8, 1);
        mapCtx.fillRect(31, 46, 6, 1);
        for (const ornament of [7, 21, 39]) {
          mapCtx.fillStyle = "#b9975d";
          mapCtx.fillRect(ornament, 33, 2, 2);
          mapCtx.fillStyle = "#e0bd79";
          mapCtx.fillRect(ornament, 33, 1, 1);
        }
        mapCtx.fillStyle = "#9a7646";
        mapCtx.fillRect(49, 32, 4, 7);
        mapCtx.fillStyle = "#e0bd79";
        mapCtx.fillRect(50, 34, 2, 2);
        if (terrain === "lava") {
          mapCtx.fillStyle = "#e45b2a";
          mapCtx.fillRect(20, 42, 3, 3);
          mapCtx.fillRect(36, 41, 3, 3);
          mapCtx.fillStyle = "#ffb14f";
          mapCtx.fillRect(21, 43, 1, 1);
          mapCtx.fillRect(37, 42, 1, 1);
        }
        mapCtx.restore();
      }
      mapCtx.fillStyle = "#54564c";
      mapCtx.fillRect(2, -30, 3, 60);
      mapCtx.fillStyle = "#927a56";
      for (let offset = -24; offset <= 24; offset += 12) {
        mapCtx.fillRect(3, offset, 1, 3);
      }
      mapCtx.fillStyle = "#493c2d";
      mapCtx.fillRect(37, -63, 2, 15);
      mapCtx.beginPath();
      mapCtx.moveTo(39, -62);
      mapCtx.lineTo(52, -62);
      mapCtx.lineTo(52, -53);
      mapCtx.lineTo(46, -50);
      mapCtx.lineTo(39, -53);
      mapCtx.closePath();
      mapCtx.fillStyle = terrain === "lava" ? "#9a3423" : "#8b5140";
      mapCtx.fill();
      mapCtx.strokeStyle = "#3e342b";
      mapCtx.lineWidth = 1;
      mapCtx.stroke();
      mapCtx.fillStyle = "#d5b879";
      mapCtx.fillRect(42, -60, 8, 2);
      mapCtx.fillRect(45, -59, 2, 6);
      mapCtx.fillRect(44, -54, 4, 1);
      mapCtx.restore();

      mapCtx.fillStyle = "#e6d3a5";
      mapCtx.font = "700 7px ui-monospace, monospace";
      mapCtx.textAlign = "center";
      mapCtx.textBaseline = "middle";
      mapCtx.fillText(label, x + facing * 19, y - 43);
    }

    function drawBackground() {
      ctx.drawImage(mapArtwork, 0, 0, width, height);
    }

    function setResolution(scale) {
      if (resolution === scale) return;
      resolution = scale;
      mapArtwork.width = width * scale;
      mapArtwork.height = height * scale;
      mapCtx.setTransform(scale, 0, 0, scale, 0, 0);
      createMapArtwork();
    }

    return { drawBackground, setResolution };
  };
})();
