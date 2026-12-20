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

    function traceGroundPatch(x, y, rx, ry, random) {
      const edges = [];
      for (let i = 0; i < 12; i += 1) {
        const angle = i * Math.PI / 6;
        const edge = 0.65 + random() * 0.5;
        edges.push([x + Math.cos(angle) * rx * edge, y + Math.sin(angle) * ry * edge]);
      }
      mapCtx.beginPath();
      mapCtx.moveTo((edges[11][0] + edges[0][0]) / 2, (edges[11][1] + edges[0][1]) / 2);
      edges.forEach(([px, py], i) => {
        const next = edges[(i + 1) % edges.length];
        mapCtx.quadraticCurveTo(px, py, (px + next[0]) / 2, (py + next[1]) / 2);
      });
      mapCtx.closePath();
    }

    function drawStoneGround(random) {
      const stone = mapCtx.createLinearGradient(0, 0, width, height);
      stone.addColorStop(0, "#858b80");
      stone.addColorStop(0.5, "#697473");
      stone.addColorStop(1, "#566363");
      mapCtx.fillStyle = stone;
      mapCtx.fillRect(0, 0, width, height);

      const shelves = [
        ["#a1a292", .28, "M0 49L72 24l83 17 45-18 83 21 24 31-37 34-88 3-46-21-76 16L0 99z"],
        ["#b3aa91", .17, "M179 210l58-33 62 12 35 32-19 42-49 14-79-20z M385 174l65-19 69 14 21 37-29 34-70 3-56-27z M607 162l82-15 62 27 21 42-55 25-74-11-40-26z"],
        ["#445b5b", .18, "M1 284l50-30 47 14 30 39-15 48-57 17L0 355z M204 296l66-20 54 25-9 49-41 22-57-14z M406 286l47-33 62 16 24 43-34 40-68-8z M598 386l44-30 59 12 19 41-29 36-63-7z"],
        ["#a79c83", .18, "M0 445l72-27 53 24 31 44-27 50L0 553z M226 455l67-25 46 28 8 58-43 44H203l-11-51z M396 437l73-29 59 25 9 44-34 46-76 8-46-39z M570 478l61-24 71 17 31 50-26 39H569l-25-37z"],
        ["#475b59", .9, "M0 0h170l-11 13-28 6-14 14-26 3-11 16-24 3-12 13-25-3L0 78z M691 0h209v80l-14-4-12-13-28-3-13-13-26 2-14-15-26 1-21-17-24 1z M0 560v-58l17 3 16-12 25 7 15-8 25 10 18-3 19 12 21 4 14 16 30 5 13 24z M649 560l19-17 24-2 17-13 23 3 16-14 26 4 20-11 24 6 21-7 18 10 23-3 20 13v31z"],
        ["#91a095", .55, "M0 0h135l-17 12-26 3-17 14-25 3-13 15L0 55z M729 0h171v55l-21-6-10-12-25-2-15-12-28 3-16-13-26 1z M0 560v-42l26-7 24 6 19-6 25 9 16-2 18 13 27 3 20 26z M698 560l18-14 20 1 18-10 22 4 21-10 20 7 21-7 19 11 25-2 18 9v11z"],
      ];
      for (const [color, alpha, shape] of shelves) {
        mapCtx.fillStyle = color;
        mapCtx.globalAlpha = alpha;
        mapCtx.fill(new Path2D(shape));
      }
      mapCtx.strokeStyle = "#344b4b";
      mapCtx.lineWidth = 2;
      mapCtx.globalAlpha = .45;
      mapCtx.stroke(new Path2D("M27 120l20 9 9 18 21 1 9 13 M42 128l-13 12-3 14 M244 63l12 15 24 3 9 16 18 2 M257 79l-6 16-14 8 M94 239l-15 15 3 18-14 15 M272 220l-11 13 4 14-18 12 M462 40l-8 17 11 13-9 15 M674 76l15 12 19-2 12 14 M797 211l-16 13 4 17-17 12 M88 465l18 13 19-2 10 16 M283 503l-17 9-4 17-18 9 M472 465l-10 12 7 15-12 12 M660 506l14 9 18-3 12 14 M837 479l15 8 17-4"));
      mapCtx.lineWidth = 1;
      mapCtx.strokeStyle = "#d4d0b9";
      mapCtx.globalAlpha = .25;
      mapCtx.stroke(new Path2D("M22 116l20 9 9 18 M239 59l12 15 24 3 M457 36l-8 17 11 13 M669 72l15 12 19-2 M278 499l-17 9-4 17 M655 502l14 9 18-3 M2 32l24-4 18-8 24 2 M810 22l16-3 14 10 21 2 M7 527l20-8 22 5 18-5 M784 541l14-5 18 7 20-6"));
      for (let i = 0; i < 45; i += 1) {
        const x = random() * width, y = random() * height;
        mapCtx.fillStyle = i % 2 ? "#c6c3ad" : "#344b4c";
        mapCtx.globalAlpha = .2;
        mapCtx.fill(new Path2D(`M${x} ${y}l4 -1 3 2 -4 1z`));
      }
      const rocks = [[115, 75, .72], [274, 126, .54], [53, 294, .76], [246, 306, .62],
        [457, 283, .55], [656, 225, .67], [839, 265, .62], [431, 452, .6], [611, 477, .7]];
      for (const [x, y, scale] of rocks) {
        mapCtx.save();
        mapCtx.translate(x, y);
        mapCtx.scale(scale, scale);
        mapCtx.globalAlpha = 1;
        mapCtx.fillStyle = "#596b69";
        mapCtx.fill(new Path2D("M-23 8L-24 0-17-12-4-17 13-14 24-5 22 6 13 12-9 13z"));
        mapCtx.fillStyle = "#9ca79a";
        mapCtx.fill(new Path2D("M-23 0l16-9 10 5-12 5-14 7z M-17-12l13-5 17 3 11 9-21 1-10-5z"));
        mapCtx.fillStyle = "#455b5b";
        mapCtx.fill(new Path2D("M3-4l-2 8 12 8 9-6 2-11z"));
        mapCtx.strokeStyle = "#394e4e";
        mapCtx.lineWidth = 1.5;
        mapCtx.stroke(new Path2D("M-23 8L-24 0-17-12-4-17 13-14 24-5 22 6 13 12-9 13z M-12 7l8-5 5 2 M8-11l4 4 7 1"));
        mapCtx.restore();
      }
      drawStoneFortification(24, 45, 1);
      drawStoneFortification(785, 52, .8);
      mapCtx.globalAlpha = 1;
    }

    function drawStoneFortification(x, y, scale) {
      mapCtx.save();
      mapCtx.translate(x, y);
      mapCtx.scale(scale, scale);
      mapCtx.globalAlpha = 1;
      mapCtx.fillStyle = "#62736d";
      mapCtx.strokeStyle = "#344b49";
      mapCtx.lineWidth = 2;
      const wall = new Path2D("M0 32L12 12 37 2 55 8 61 24 55 46 14 53 0 46z");
      mapCtx.fill(wall);
      mapCtx.stroke(wall);
      mapCtx.fillStyle = "#99a395";
      mapCtx.fill(new Path2D("M7 29L17 14l19-7 17 5 4 10-8 6-16-4-15 9z"));
      mapCtx.fillStyle = "#465b58";
      mapCtx.fill(new Path2D("M17 33l20-8 14 5v18l-20 6-14-6z"));
      mapCtx.fillStyle = "#2a4140";
      mapCtx.fill(new Path2D("M23 33v12l9 4 13-4V32l-9-3z"));
      mapCtx.strokeStyle = "#a9b29d";
      mapCtx.lineWidth = 1;
      mapCtx.stroke(new Path2D("M23 33v12l9 4 13-4V32l-9-3z M28 32v12m5-15v18m5-17v15"));
      mapCtx.fillStyle = "#75877c";
      mapCtx.fill(new Path2D("M-2 25l10-4 1-7 9-3 3 6 9-3-1-8 10-3 4 7 11 1 3 11-12 3-13-4-15 6z"));
      mapCtx.restore();
    }

    function drawStoneDetails() {
      mapCtx.save();
      mapCtx.translate(262, 350);
      mapCtx.rotate(-21 * Math.PI / 180);
      mapCtx.fillStyle = "rgba(40, 63, 62, .23)";
      mapCtx.beginPath();
      mapCtx.ellipse(0, 1, 14, 6, 0, 0, Math.PI * 2);
      mapCtx.fill();
      mapCtx.lineCap = "round";
      mapCtx.lineJoin = "round";
      mapCtx.strokeStyle = "#d8d1b8";
      mapCtx.lineWidth = 1.25;
      mapCtx.stroke(new Path2D("M-7 0l8 .5 3 1"));
      mapCtx.lineWidth = .58;
      mapCtx.stroke(new Path2D("M-5.8-2.6q2.1-1 3.1.1l1 2.8-1.6 2.4-2.8-.6 M-3.6-2.9q2-.7 3 .6l.8 2.5-1.5 2.1-2.3-.1 M-1.4-2.4Q.3-2.8 1-1.6l.4 2-1.3 1.8-1.7-.1"));
      mapCtx.lineWidth = 1;
      mapCtx.stroke(new Path2D("M3-.6l2-1 2 1-.7 2-1.4.7-1.6-.7z M6-.4l3-2.4 2.6.1m-5.5 4l3.4 2.3 2.8-.2 M-4-2.5l-2.4-2.6-2.5-.5m4.5 8l-1.9 2.7-2.8 1"));
      mapCtx.lineWidth = .55;
      mapCtx.stroke(new Path2D("M11.5-2.7l1.5-.7m-1.5.7l1.7.2m-1 5.9l1.5.6m-1.5-.6l1.5-.4M-9-5.6l-1.3-.7m1.3.7l-1.4.3m1.3 11.4l-1.1.9m1.1-.9l-1.5.1"));
      mapCtx.fillStyle = "#ded8c2";
      const skull = new Path2D("M-13.2-1.2q.4-3 3.1-3.4 2.6-.3 3.7 2.1l-.5 3.2-1.3 1-.4 1.5-2.8.2-.3-1.2-1.3-.7z");
      mapCtx.fill(skull);
      mapCtx.strokeStyle = "#77786a";
      mapCtx.lineWidth = .5;
      mapCtx.stroke(skull);
      mapCtx.fillStyle = "#4b5651";
      mapCtx.fill(new Path2D("M-12-.8q.6-.9 1.5-.4l.2 1-1.1.4z M-8.9-1q.8-.6 1.4.1l-.1.9-1 .2z M-10.2.4l.5-.6.5.7-.5.3z"));
      mapCtx.stroke(new Path2D("M-10.9 1.6l2.4-.2m-1.7.2v.6m.9-.7v.7"));
      mapCtx.restore();

      mapCtx.save();
      mapCtx.translate(838, 369);
      mapCtx.rotate(-3 * Math.PI / 180);
      mapCtx.fillStyle = "#473a2c";
      mapCtx.strokeStyle = "#292f2b";
      mapCtx.lineWidth = 1;
      const post = new Path2D("M-2 7l-2 35 5 1 1-34z");
      mapCtx.fill(post);
      mapCtx.stroke(post);
      mapCtx.fillStyle = "#564639";
      const board = new Path2D("M-34-5l11-1 4 1 14-1 9 1 12-1 7 2 10 8-11 7-11-1-11 1-10-1-11 1-12-2 1-4-2-4z");
      mapCtx.fill(board);
      mapCtx.stroke(board);
      mapCtx.strokeStyle = "#a38d6a";
      mapCtx.lineWidth = .6;
      mapCtx.stroke(new Path2D("M-32-3l11-1 4 1 14-1m9 0l10-.5 7 2 7 5M-31 8l11 1 11-1 11 1 9-1 10 1 M-28-4l4 2 5-.3m11 10l5-1 4 1m11-12l3 2 5-.3m-45 8l5-1m35-1l4 1 4-2M-16-5l1 2m25 11l1 2"));
      mapCtx.translate(-25, -1);
      mapCtx.scale(.86, 1);
      mapCtx.strokeStyle = "#e2d0a4";
      mapCtx.lineWidth = .9;
      mapCtx.lineCap = "round";
      mapCtx.lineJoin = "round";
      mapCtx.stroke(new Path2D("M3.3.2Q.5-.7.4 2.4T3.2 5 M5 0l.2 5 M8.1 5l.2-5 3.3 5 .2-5.1 M14.2 5l.1-5q3.7-.2 3.7 2.4T14.2 5 M20.8 0l-.1 5 3.3-.2m-3.1-2.4l2.5-.1m-2.5-2.2l3-.2 M26.5 5l.1-5q3.5-.5 3.5 1.3t-3.4 1.3m1.6.1l2.2 2.4 M33 5l.1-5 3-.1m-2.9 2.5l2.4-.1 M38.6 2.4q0-2.7 1.8-2.6t1.7 2.7-1.8 2.6-1.7-2.7 M44.7 5l.1-5q3.6-.3 3.5 1.4t-3.4 1.2m1.6.2l2.1 2.3 M54 .5Q51-.9 50.8 2.2t3.1 2.6l.1-2-1.3-.1 M56.6 0l-.2 5 3-.2m-2.9-2.3l2.3-.1m-2.2-2.2l2.8-.2"));
      mapCtx.restore();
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

      const groundTones = [
        "rgba(140, 157, 90, .14)",
        "rgba(45, 80, 53, .11)",
        "rgba(134, 126, 78, .12)",
        "rgba(112, 145, 78, .14)",
      ];
      for (let i = 0; i < 48; i += 1) {
        const x = random() * width;
        const y = random() * height;
        const rx = 24 + random() * 50;
        const ry = 13 + random() * 23;
        traceGroundPatch(x, y, rx, ry, random);
        mapCtx.fillStyle = groundTones[i % groundTones.length];
        mapCtx.fill();
      }

      const patches = [];
      for (let i = 0; i < 95; i += 1) {
        const x = random() * width;
        const y = random() * height;
        const rx = 10 + random() * 32;
        const ry = 5 + random() * 13;
        const bare = i % 7 === 0;
        patches.push({ x, y, rx, ry });
        mapCtx.fillStyle = bare ? "rgba(143, 112, 78, .3)"
          : i % 3 === 0 ? "rgba(138, 157, 94, .13)" : "rgba(41, 79, 51, .12)";
        traceGroundPatch(x, y, rx, ry, random);
        mapCtx.fill();
        if (bare) {
          mapCtx.fillStyle = "rgba(191, 170, 127, .5)";
          for (let j = 0; j < 6; j += 1) {
            mapCtx.fillRect(x + (random() - 0.5) * rx, y + (random() - 0.5) * ry, 1.5, 1);
          }
        }
      }

      for (let i = 0; i < 650; i += 1) {
        const x = random() * width;
        const y = random() * height;
        const size = 1.5 + random() * 2.5;
        mapCtx.strokeStyle = i % 3 ? "rgba(43, 76, 49, .32)" : "rgba(176, 183, 125, .38)";
        mapCtx.lineWidth = 0.8;
        mapCtx.beginPath();
        mapCtx.moveTo(x, y);
        mapCtx.lineTo(x - size * 0.4, y - size);
        mapCtx.moveTo(x, y);
        mapCtx.lineTo(x + size * 0.65, y - size * 0.7);
        mapCtx.stroke();
      }

      mapCtx.lineCap = "round";
      for (let i = 0; i < patches.length; i += 1) {
        const { x: centerX, y: centerY, rx, ry } = patches[i];
        const count = 4 + Math.floor(random() * 10);
        for (let j = 0; j < count; j += 1) {
          const angle = random() * Math.PI * 2;
          const radius = Math.sqrt(random());
          const x = centerX + Math.cos(angle) * radius * rx;
          const y = centerY + Math.sin(angle) * radius * ry;
          const size = 2.5 + random() * (j % 6 === 0 ? 6 : 3.5);
          const lean = (random() - 0.5) * size * 0.8;
          mapCtx.strokeStyle = j % 4 === 0 ? "rgba(175, 184, 120, .65)" : "rgba(42, 75, 48, .6)";
          mapCtx.lineWidth = size > 6 ? 1.3 : 0.9;
          mapCtx.beginPath();
          mapCtx.moveTo(x, y);
          mapCtx.lineTo(x - size * 0.45 + lean, y - size * 0.7);
          mapCtx.moveTo(x, y);
          mapCtx.lineTo(x + lean, y - size);
          mapCtx.moveTo(x, y);
          mapCtx.lineTo(x + size * 0.55 + lean, y - size * 0.6);
          mapCtx.stroke();
        }
        if (i % 3 === 0) {
          const x = centerX + (random() - 0.5) * rx;
          const y = centerY + (random() - 0.5) * ry;
          const height = 7 + random() * 5;
          mapCtx.strokeStyle = "rgba(65, 87, 48, .8)";
          mapCtx.lineWidth = 1;
          mapCtx.beginPath();
          mapCtx.moveTo(x, y);
          mapCtx.quadraticCurveTo(x + 1, y - height * 0.5, x - 1, y - height);
          mapCtx.moveTo(x, y - height * 0.4);
          mapCtx.lineTo(x - 4, y - height * 0.65);
          mapCtx.moveTo(x, y - height * 0.55);
          mapCtx.lineTo(x + 4, y - height * 0.8);
          mapCtx.stroke();
          mapCtx.fillStyle = "rgba(176, 159, 102, .8)";
          mapCtx.fillRect(x - 2, y - height - 2, 2, 3);
        }
        if (i % 8 === 0) {
          const x = centerX + (random() - 0.5) * rx;
          const y = centerY + (random() - 0.5) * ry;
          mapCtx.fillStyle = "rgba(47, 81, 51, .72)";
          mapCtx.beginPath();
          mapCtx.ellipse(x, y, 7 + random() * 4, 3, 0, 0, Math.PI * 2);
          mapCtx.fill();
          mapCtx.strokeStyle = "rgba(156, 169, 105, .6)";
          mapCtx.lineWidth = 0.8;
          mapCtx.beginPath();
          mapCtx.moveTo(x - 5, y);
          mapCtx.quadraticCurveTo(x - 2, y - 4, x + 1, y - 1);
          mapCtx.moveTo(x + 1, y + 1);
          mapCtx.quadraticCurveTo(x + 3, y - 3, x + 6, y - 1);
          mapCtx.stroke();
        }
      }

      let detailSeed = 1713;
      const detailRandom = () => {
        detailSeed = (detailSeed * 1664525 + 1013904223) >>> 0;
        return detailSeed / 4294967296;
      };
      for (let i = 0; i < 720; i += 1) {
        const x = detailRandom() * width;
        const y = detailRandom() * height;
        const size = 2.5 + detailRandom() * 2.5;
        mapCtx.strokeStyle = i % 3 === 0 ? "rgba(186, 194, 125, .52)" : "rgba(35, 75, 47, .55)";
        mapCtx.lineWidth = 0.9;
        mapCtx.beginPath();
        mapCtx.moveTo(x - size * 0.5, y - size * 0.65);
        mapCtx.lineTo(x, y);
        mapCtx.lineTo(x + size * 0.55, y - size * 0.8);
        mapCtx.stroke();
      }

      for (let i = 0; i < 105; i += 1) {
        const x = detailRandom() * width;
        const y = detailRandom() * height;
        const size = 5 + detailRandom() * 4;
        const lean = (detailRandom() - 0.5) * 2;
        mapCtx.strokeStyle = "rgba(35, 69, 43, .8)";
        mapCtx.lineWidth = 1.8;
        mapCtx.beginPath();
        mapCtx.moveTo(x - size * 0.7, y - size * 0.55);
        mapCtx.quadraticCurveTo(x - size * 0.35, y - size * 0.55, x, y);
        mapCtx.quadraticCurveTo(x + lean, y - size * 0.7, x + lean + size * 0.2, y - size);
        mapCtx.moveTo(x, y);
        mapCtx.quadraticCurveTo(x + size * 0.4, y - size * 0.6, x + size * 0.75, y - size * 0.65);
        mapCtx.stroke();
        mapCtx.strokeStyle = "rgba(182, 191, 118, .75)";
        mapCtx.lineWidth = 0.8;
        mapCtx.beginPath();
        mapCtx.moveTo(x + 1, y - 1);
        mapCtx.lineTo(x + size * 0.4, y - size * 0.65);
        mapCtx.stroke();
      }

      for (const [x, y, scale] of [[125, 410, 0.7], [600, 275, 1], [840, 330, 0.7]]) {
        mapCtx.save();
        mapCtx.translate(x, y);
        mapCtx.scale(scale, scale);
        mapCtx.beginPath();
        mapCtx.ellipse(1, 6, 24, 7, 0, 0, Math.PI * 2);
        mapCtx.fillStyle = "rgba(36, 54, 39, .45)";
        mapCtx.fill();
        mapCtx.beginPath();
        mapCtx.moveTo(-22, 1);
        mapCtx.lineTo(-18, -7);
        mapCtx.lineTo(-9, -11);
        mapCtx.lineTo(9, -11);
        mapCtx.lineTo(18, -7);
        mapCtx.lineTo(23, 0);
        mapCtx.lineTo(19, 7);
        mapCtx.lineTo(4, 9);
        mapCtx.lineTo(-17, 7);
        mapCtx.closePath();
        mapCtx.fillStyle = "#79816c";
        mapCtx.fill();
        mapCtx.strokeStyle = "#495949";
        mapCtx.lineWidth = 1.5;
        mapCtx.stroke();
        mapCtx.strokeStyle = "#b9bca1";
        mapCtx.lineWidth = 0.8;
        mapCtx.beginPath();
        mapCtx.moveTo(-16, -3);
        mapCtx.lineTo(-8, -5);
        mapCtx.lineTo(-3, -3);
        mapCtx.moveTo(7, -5);
        mapCtx.lineTo(16, -3);
        mapCtx.stroke();
        mapCtx.restore();
      }

      for (let i = 0; i < 55; i += 1) {
        const stoneRandom = i < 35 ? random : detailRandom;
        const x = stoneRandom() * width;
        const y = stoneRandom() * height;
        const size = 5 + stoneRandom() * 4.5;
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
        mapCtx.strokeStyle = "rgba(233, 220, 187, .75)";
        mapCtx.beginPath();
        mapCtx.moveTo(-2, -4);
        mapCtx.lineTo(-1, -2);
        mapCtx.lineTo(3, -1);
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
      for (let x = 0; terrain !== "stone" && x <= width; x += grid) {
        mapCtx.beginPath();
        mapCtx.moveTo(x, 0);
        mapCtx.lineTo(x, height);
        mapCtx.stroke();
      }
      for (let y = 0; terrain !== "stone" && y <= height; y += grid) {
        mapCtx.beginPath();
        mapCtx.moveTo(0, y);
        mapCtx.lineTo(width, y);
        mapCtx.stroke();
      }

      mapCtx.lineCap = "round";
      mapCtx.lineJoin = "round";
      let grassRoad;
      if (!terrain) {
        grassRoad = mapCtx.createLinearGradient(0, 0, 0, height);
        grassRoad.addColorStop(0, "#b39a76");
        grassRoad.addColorStop(0.55, "#a68761");
        grassRoad.addColorStop(1, "#8d704f");
      }
      traceMapPath(mapCtx);
      mapCtx.strokeStyle = terrain ? "rgba(43, 34, 25, .62)" : "rgba(48, 79, 56, .65)";
      mapCtx.lineWidth = roadWidth + 8;
      mapCtx.stroke();
      traceMapPath(mapCtx);
      mapCtx.strokeStyle = terrain === "lava" ? "#211a1b" : terrain === "stone" ? "#54645d" : "#6d6047";
      mapCtx.lineWidth = roadWidth + 2;
      mapCtx.stroke();
      traceMapPath(mapCtx);
      mapCtx.strokeStyle = terrain === "lava" ? "#59504b" : terrain === "stone" ? "#a79d84" : grassRoad;
      mapCtx.lineWidth = roadWidth;
      mapCtx.stroke();
      traceMapPath(mapCtx);
      mapCtx.strokeStyle = terrain === "lava" ? "#8c7c70" : terrain === "stone" ? "#a39980" : grassRoad;
      mapCtx.lineWidth = roadInnerWidth;
      mapCtx.stroke();
      traceMapPath(mapCtx);
      mapCtx.strokeStyle = terrain === "lava" ? "#a29385" : terrain === "stone" ? "#a39980" : grassRoad;
      mapCtx.lineWidth = roadInnerWidth - 10;
      mapCtx.stroke();

      if (!terrain) {
        for (let i = 1; i < path.length; i += 1) {
          const start = path[i - 1];
          const end = path[i];
          const dx = end.x - start.x;
          const dy = end.y - start.y;
          const length = Math.hypot(dx, dy);
          mapCtx.save();
          mapCtx.translate(start.x, start.y);
          mapCtx.rotate(Math.atan2(dy, dx));
          mapCtx.beginPath();
          mapCtx.rect(0, -roadWidth / 2 + 2, length, roadWidth - 4);
          mapCtx.clip();
          for (let j = 0; j < Math.max(1, Math.floor(length / 75)); j += 1) {
            const x = 30 + random() * Math.max(0, length - 60);
            const y = (random() - 0.5) * 26;
            const muddy = random() < 0.7;
            traceGroundPatch(x, y, 10 + random() * 14, 4 + random() * 6, random);
            mapCtx.fillStyle = muddy ? "rgba(101, 72, 48, .22)" : "rgba(221, 193, 148, .2)";
            mapCtx.fill();
            if (muddy) {
              traceGroundPatch(x + (random() - 0.5) * 12, y + (random() - 0.5) * 5,
                5 + random() * 10, 2 + random() * 4, random);
              mapCtx.fillStyle = "rgba(73, 57, 42, .12)";
              mapCtx.fill();
            }
          }
          mapCtx.restore();
        }
        const normals = path.slice(1).map((point, i) => {
          const dx = point.x - path[i].x;
          const dy = point.y - path[i].y;
          const length = Math.hypot(dx, dy);
          return { x: -dy / length, y: dx / length };
        });
        mapCtx.strokeStyle = "rgba(91, 67, 45, .16)";
        mapCtx.lineWidth = 1.3;
        mapCtx.lineCap = "round";
        mapCtx.lineJoin = "round";
        mapCtx.setLineDash([56, 12, 23, 17, 75, 10, 42, 15]);
        for (const side of [-1, 1]) {
          const offset = side * 11;
          mapCtx.lineDashOffset = random() * 70;
          mapCtx.beginPath();
          mapCtx.moveTo(path[0].x + normals[0].x * offset, path[0].y + normals[0].y * offset);
          for (let i = 1; i < path.length - 1; i += 1) {
            mapCtx.lineTo(path[i].x + (normals[i - 1].x + normals[i].x) * offset,
              path[i].y + (normals[i - 1].y + normals[i].y) * offset);
          }
          const last = path[path.length - 1];
          const normal = normals[normals.length - 1];
          mapCtx.lineTo(last.x + normal.x * offset, last.y + normal.y * offset);
          mapCtx.stroke();
        }
        mapCtx.setLineDash([]);
        mapCtx.lineDashOffset = 0;
      }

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
        if (terrain === "stone") {
          mapCtx.lineCap = "round";
          mapCtx.lineWidth = 1.3;
          for (const side of [-1, 1]) {
            for (let distance = 14; distance < length - 12; distance += 36 + random() * 18) {
              const endDistance = Math.min(distance + 12 + random() * 16, length - 10);
              const offset = side * (11 + random() * 3);
              mapCtx.strokeStyle = side < 0 ? "rgba(224, 214, 188, .3)" : "rgba(73, 78, 67, .25)";
              mapCtx.beginPath();
              mapCtx.moveTo(start.x + dx * distance / length + normalX * offset,
                start.y + dy * distance / length + normalY * offset);
              mapCtx.lineTo(start.x + dx * endDistance / length + normalX * offset,
                start.y + dy * endDistance / length + normalY * offset);
              mapCtx.stroke();
            }
          }
          for (let distance = 25; distance < length - 10; distance += 55) {
            const across = (random() - .5) * roadInnerWidth * .7;
            const x = start.x + dx * distance / length + normalX * across;
            const y = start.y + dy * distance / length + normalY * across;
            mapCtx.fillStyle = random() < .5 ? "rgba(68, 78, 70, .3)" : "rgba(222, 212, 182, .35)";
            mapCtx.fill(new Path2D(`M${x} ${y}l5 -1 2 1 -4 2z`));
          }
          continue;
        }
        for (let distance = 8; distance < length - 4; distance += terrain ? 13 : 7) {
          const along = distance + (random() - 0.5) * 7;
          const across = (random() - 0.5) * roadInnerWidth * (terrain ? 0.72 : 0.85);
          const x = start.x + dx * along / length + normalX * across;
          const y = start.y + dy * along / length + normalY * across;
          const size = 2 + Math.floor(random() * 3);
          mapCtx.globalAlpha = terrain ? 0.22 + random() * 0.24 : 0.32 + random() * 0.3;
          mapCtx.fillStyle = dirtTones[Math.floor(random() * dirtTones.length)];
          if (terrain) {
            mapCtx.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, size, size);
          } else {
            mapCtx.strokeStyle = mapCtx.fillStyle;
            mapCtx.lineWidth = 1.1;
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
          for (const side of [-1, 1]) {
            for (let distance = 12 + random() * 20; distance < length - 12; distance += 20 + random() * 35) {
              const across = side * (roadWidth / 2 + random() * 3);
              const x = start.x + dx * distance / length + normalX * across;
              const y = start.y + dy * distance / length + normalY * across;
              const size = 2 + random() * 3;
              mapCtx.strokeStyle = random() < 0.3 ? "rgba(151, 164, 105, .7)" : "rgba(52, 83, 49, .75)";
              mapCtx.lineWidth = 1;
              mapCtx.beginPath();
              mapCtx.moveTo(x, y);
              mapCtx.lineTo(x - size * 0.6, y - size);
              mapCtx.moveTo(x, y);
              mapCtx.lineTo(x + size * 0.5, y - size * 1.2);
              mapCtx.moveTo(x, y);
              mapCtx.lineTo(x + size, y - size * 0.5);
              mapCtx.stroke();
            }
          }
          for (const side of [-1, 1]) {
            let distance = 12 + random() * 10;
            while (distance < length - 12) {
              const endDistance = Math.min(distance + 20 + random() * 65, length - 10);
              const offset = side * (9 + random() * 4);
              const middle = (distance + endDistance) / 2;
              const bend = offset + (random() - 0.5) * 5;
              mapCtx.strokeStyle = "rgba(91, 67, 45, .3)";
              mapCtx.lineWidth = 1.8;
              mapCtx.beginPath();
              mapCtx.moveTo(start.x + dx * distance / length + normalX * offset,
                start.y + dy * distance / length + normalY * offset);
              mapCtx.quadraticCurveTo(start.x + dx * middle / length + normalX * bend,
                start.y + dy * middle / length + normalY * bend,
                start.x + dx * endDistance / length + normalX * offset,
                start.y + dy * endDistance / length + normalY * offset);
              mapCtx.stroke();
              distance = endDistance + 4 + random() * 13;
            }
          }
        }
      }
      mapCtx.globalAlpha = 1;
      mapCtx.lineCap = "butt";
      mapCtx.lineJoin = "miter";
      const start = path[0];
      const end = path[path.length - 1];
      if (terrain === "stone") {
        drawStoneDetails();
      } else {
        drawGate(Math.max(0, Math.min(width, start.x)), start.y, 1, "IN");
        drawGate(Math.max(0, Math.min(width, end.x)), end.y, -1, "OUT");
      }
    }

    function drawGate(x, y, facing, label) {
      const palette = terrain === "lava"
        ? { stone: "#4b3b38", light: "#826a5c", dark: "#282529", metal: "#70574a",
            trim: "#b47b43", shine: "#f0ac62", banner: "#8d3326", glow: "#f57a35" }
        : terrain === "stone"
        ? { stone: "#59615d", light: "#92988a", dark: "#293230", metal: "#73817b",
            trim: "#a88958", shine: "#ddc394", banner: "#614b43", glow: "#c5b27c" }
        : { stone: "#525a50", light: "#8c9380", dark: "#29322b", metal: "#727e70",
            trim: "#aa814d", shine: "#e0b96e", banner: "#843f31", glow: "#d7ae6a" };

      function plate(points, fill, stroke = palette.dark, lineWidth = 1.5) {
        mapCtx.beginPath();
        points.forEach(([px, py], index) => {
          if (index === 0) mapCtx.moveTo(px, py);
          else mapCtx.lineTo(px, py);
        });
        mapCtx.closePath();
        mapCtx.fillStyle = fill;
        mapCtx.fill();
        mapCtx.strokeStyle = stroke;
        mapCtx.lineWidth = lineWidth;
        mapCtx.stroke();
      }

      mapCtx.save();
      mapCtx.translate(x, y);
      mapCtx.scale(facing, 1);
      for (const side of [-1, 1]) {
        mapCtx.save();
        mapCtx.scale(1, side);
        plate([[0, 34], [71, 34], [89, 39], [96, 48], [92, 59], [0, 59]],
          "rgba(25, 30, 25, .48)", "rgba(25, 30, 25, .48)");
        plate([[0, 33], [67, 33], [78, 36], [88, 42], [86, 54], [72, 58], [0, 58]],
          palette.dark, palette.dark, 2);
        plate([[0, 35], [66, 35], [76, 38], [84, 43], [82, 50], [70, 54], [0, 54]],
          palette.stone);
        plate([[0, 35], [65, 35], [75, 38], [80, 41], [0, 41]], palette.light);
        plate([[0, 52], [68, 52], [81, 49], [82, 53], [70, 57], [0, 57]],
          palette.dark);

        mapCtx.strokeStyle = palette.dark;
        mapCtx.lineWidth = 1;
        mapCtx.beginPath();
        for (const seam of [13, 29, 46, 63]) {
          mapCtx.moveTo(seam, 41);
          mapCtx.lineTo(seam, 52);
        }
        mapCtx.moveTo(0, 47);
        mapCtx.lineTo(80, 47);
        mapCtx.stroke();
        mapCtx.strokeStyle = palette.light;
        mapCtx.globalAlpha = 0.55;
        mapCtx.beginPath();
        for (const seam of [2, 18, 35, 52, 68]) {
          mapCtx.moveTo(seam, 43);
          mapCtx.lineTo(seam + 8, 43);
        }
        mapCtx.stroke();
        mapCtx.globalAlpha = 1;

        for (const pillar of [34, 76]) {
          plate([[pillar - 5, 33], [pillar + 4, 33], [pillar + 7, 37],
            [pillar + 7, 54], [pillar + 3, 57], [pillar - 5, 57]], palette.dark);
          plate([[pillar - 3, 35], [pillar + 3, 35], [pillar + 5, 38],
            [pillar + 5, 51], [pillar + 2, 54], [pillar - 3, 54]], palette.metal);
          mapCtx.fillStyle = palette.trim;
          mapCtx.fillRect(pillar - 4, 38, 10, 2);
          mapCtx.fillRect(pillar - 4, 50, 10, 2);
          mapCtx.fillStyle = palette.shine;
          mapCtx.fillRect(pillar - 2, 39, 2, 1);
          mapCtx.fillRect(pillar + 2, 51, 2, 1);
        }

        plate([[47, 42], [50, 38], [59, 38], [63, 42], [63, 49], [59, 53],
          [50, 53], [47, 49]], palette.dark, palette.trim, 1.5);
        plate([[50, 43], [53, 40], [57, 40], [60, 43], [60, 48], [57, 51],
          [53, 51], [50, 48]], palette.metal, palette.dark, 1);
        plate([[55, 41], [59, 45.5], [55, 50], [51, 45.5]], palette.trim, palette.dark, 0.8);
        plate([[55, 43], [57, 45.5], [55, 48], [53, 45.5]], palette.shine, palette.trim, 0.5);
        for (const rivet of [4, 21, 43, 68, 86]) {
          mapCtx.fillStyle = palette.dark;
          mapCtx.fillRect(rivet - 0.5, 36, 3, 3);
          mapCtx.fillStyle = palette.shine;
          mapCtx.fillRect(rivet, 36.5, 1.5, 1.5);
        }
        mapCtx.strokeStyle = "rgba(35, 38, 31, .6)";
        mapCtx.lineWidth = 0.8;
        mapCtx.beginPath();
        mapCtx.moveTo(5, 50); mapCtx.lineTo(11, 50); mapCtx.lineTo(13, 48);
        mapCtx.moveTo(39, 44); mapCtx.lineTo(42, 44); mapCtx.lineTo(43, 46);
        mapCtx.moveTo(66, 49); mapCtx.lineTo(71, 49);
        mapCtx.stroke();
        if (terrain === "lava") {
          mapCtx.fillStyle = palette.glow;
          mapCtx.fillRect(15, 49, 7, 1);
          mapCtx.fillRect(67, 44, 5, 1);
        }
        if (side === -1) {
          plate([[6, 38], [8, 36], [30, 36], [32, 38], [32, 49],
            [30, 51], [8, 51], [6, 49]], palette.dark, palette.trim, 1.2);
          mapCtx.fillStyle = palette.light;
          mapCtx.fillRect(9, 38, 20, 1);
        }
        const available = side === 1 ? height - y - 2 : y - 2;
        mapCtx.save();
        mapCtx.translate(0, 34);
        mapCtx.scale(1, Math.max(0.1, Math.min(1, (available - 34) / 47)));
        mapCtx.translate(0, -34);
        const outer = 81;
        const middle = (35 + outer - 3) / 2;
        plate([[75, 35], [105, 35], [119, 41], [126, 48], [126, outer - 8],
          [115, outer], [84, outer], [75, outer - 7]], "rgba(25, 30, 25, .48)",
        "rgba(25, 30, 25, .48)", 1);
        plate([[73, 34], [101, 34], [114, 40], [120, 47], [120, outer - 10],
          [110, outer - 3], [82, outer - 3], [73, outer - 10]], palette.dark, palette.dark, 2);
        plate([[77, 36], [99, 36], [110, 42], [115, 48], [115, outer - 12],
          [107, outer - 7], [84, outer - 7], [77, outer - 12]], palette.stone);
        plate([[77, 36], [99, 36], [110, 42], [115, 48], [109, 47],
          [98, 41], [78, 41]], palette.light, palette.dark, 1);
        plate([[77, outer - 15], [84, outer - 11], [107, outer - 11],
          [115, outer - 15], [115, outer - 11], [108, outer - 6], [83, outer - 6],
          [77, outer - 11]], palette.dark);
        mapCtx.strokeStyle = palette.trim;
        mapCtx.lineWidth = 2;
        mapCtx.beginPath();
        mapCtx.moveTo(80, 42); mapCtx.lineTo(98, 42); mapCtx.lineTo(109, 48);
        mapCtx.moveTo(80, outer - 13); mapCtx.lineTo(106, outer - 13);
        mapCtx.stroke();
        plate([[87, middle - 7], [91, middle - 10], [102, middle - 10],
          [108, middle - 5], [108, middle + 5], [102, middle + 9],
          [91, middle + 9], [87, middle + 5]], palette.dark, palette.trim, 1.5);
        plate([[97, middle - 7], [104, middle], [97, middle + 7], [90, middle]],
          palette.metal, palette.dark, 1);
        plate([[97, middle - 4], [101, middle], [97, middle + 4], [93, middle]],
          palette.glow, palette.trim, 0.8);
        mapCtx.strokeStyle = "rgba(31, 35, 29, .6)";
        mapCtx.lineWidth = 0.9;
        mapCtx.beginPath();
        mapCtx.moveTo(80, middle - 2); mapCtx.lineTo(84, middle - 2);
        mapCtx.lineTo(85, middle + 1);
        mapCtx.moveTo(109, middle + 2); mapCtx.lineTo(113, middle + 2);
        mapCtx.stroke();
        mapCtx.fillStyle = palette.shine;
        for (const [rivetX, rivetY] of [[80, 39], [99, 39], [80, outer - 10], [108, outer - 10]]) {
          mapCtx.fillRect(rivetX, rivetY, 1.5, 1.5);
        }
        mapCtx.restore();
        mapCtx.restore();
      }
      const bannerTop = -Math.min(95, y - 3);
      mapCtx.fillStyle = palette.dark;
      mapCtx.fillRect(107, bannerTop, 3, -bannerTop - 48);
      mapCtx.fillStyle = palette.trim;
      mapCtx.fillRect(107, bannerTop + 1, 1, -bannerTop - 54);
      plate([[110, bannerTop + 2], [128, bannerTop + 2], [128, bannerTop + 16],
        [119, bannerTop + 21], [110, bannerTop + 16]],
        palette.banner, palette.dark, 1.2);
      mapCtx.fillStyle = palette.shine;
      mapCtx.fillRect(115, bannerTop + 5, 8, 2);
      mapCtx.fillRect(118, bannerTop + 7, 2, 7);
      mapCtx.fillRect(116, bannerTop + 12, 6, 2);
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
