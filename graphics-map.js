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

    function createMapArtwork() {
      let seed = 2005;
      const random = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      if (terrain === "stone") {
        drawStoneGround(random);
      } else {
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
        for (let i = 0; i < 1700; i += 1) {
          const x = random() * width;
          const y = random() * height;
          const size = 1 + random() * 2;
          mapCtx.globalAlpha = 0.12 + random() * 0.16;
          mapCtx.strokeStyle = random() > 0.5 ? "#a39c70" : "#404f35";
          mapCtx.lineWidth = 0.6;
          mapCtx.beginPath();
          mapCtx.moveTo(x, y);
          mapCtx.lineTo(x + size * 0.4, y - size);
          mapCtx.stroke();
        }
        for (let i = 0; i < 280; i += 1) {
          const x = random() * width;
          const y = random() * height;
          const bladeHeight = 2.5 + random() * 2.5;
          mapCtx.globalAlpha = 0.18 + random() * 0.16;
          mapCtx.strokeStyle = i % 2 ? "#9aa376" : "#34442e";
          mapCtx.lineWidth = 0.7;
          mapCtx.beginPath();
          mapCtx.moveTo(x, y);
          mapCtx.lineTo(x - 1.8, y - bladeHeight * 0.65);
          mapCtx.moveTo(x, y);
          mapCtx.lineTo(x + 0.2, y - bladeHeight);
          mapCtx.moveTo(x, y);
          mapCtx.lineTo(x + 1.8, y - bladeHeight * 0.7);
          mapCtx.stroke();
        }
        for (let i = 0; i < 100; i += 1) {
          const x = random() * width;
          const y = random() * height;
          mapCtx.globalAlpha = 0.18 + random() * 0.12;
          mapCtx.fillStyle = random() > 0.5 ? "#a19a7d" : "#393c30";
          mapCtx.beginPath();
          mapCtx.ellipse(x, y, 1 + random() * 1.8, 0.6 + random() * 0.7, 0, 0, Math.PI * 2);
          mapCtx.fill();
        }
        for (let i = 0; i < 65; i += 1) {
          const x = random() * width;
          const y = random() * height;
          mapCtx.globalAlpha = 0.13;
          mapCtx.fillStyle = i % 2 ? "#80905a" : "#374d33";
          mapCtx.beginPath();
          mapCtx.ellipse(x, y, 2 + random() * 3, 1 + random() * 2, 0, 0, Math.PI * 2);
          mapCtx.fill();
        }
        for (let i = 0; i < 32; i += 1) {
          const x = random() * width;
          const y = random() * height;
          mapCtx.globalAlpha = 0.5;
          mapCtx.fillStyle = "#52623d";
          mapCtx.fillRect(x, y, 0.8, 3);
          mapCtx.fillStyle = i % 2 ? "#d8c99a" : "#b8b2bc";
          mapCtx.fillRect(x - 1, y - 0.5, 3, 1);
          mapCtx.fillRect(x, y - 1.5, 1, 3);
        }
        mapCtx.globalAlpha = 1;
      }

      const shade = mapCtx.createRadialGradient(width * 0.42, height * 0.34, 20, width * 0.48, height * 0.5, width * 0.8);
      shade.addColorStop(0, terrain === "stone" ? "rgba(130, 144, 143, .04)" : "rgba(116, 104, 78, .04)");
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
      mapCtx.strokeStyle = terrain === "stone" ? "#3d3b36" : "#55412e";
      mapCtx.lineWidth = roadWidth + 2;
      mapCtx.stroke();
      traceMapPath(mapCtx);
      mapCtx.strokeStyle = terrain === "stone" ? "#62594b" : "#705337";
      mapCtx.lineWidth = roadWidth;
      mapCtx.stroke();
      traceMapPath(mapCtx);
      mapCtx.strokeStyle = terrain === "stone" ? "#827461" : "#896744";
      mapCtx.lineWidth = roadInnerWidth;
      mapCtx.stroke();
      traceMapPath(mapCtx);
      mapCtx.strokeStyle = terrain === "stone" ? "#92836c" : "#96724b";
      mapCtx.lineWidth = roadInnerWidth - 10;
      mapCtx.stroke();

      const dirtTones = terrain === "stone"
        ? ["#a39882", "#6f675b", "#514e46", "#867d6d"]
        : ["#a17a50", "#71553a", "#5d4935", "#8b6947"];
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
        mapCtx.fillStyle = "#42443b";
        mapCtx.fill();
        mapCtx.strokeStyle = "#282c29";
        mapCtx.lineWidth = 2;
        mapCtx.stroke();
        mapCtx.fillStyle = "#77796a";
        mapCtx.fillRect(2, 34, 52, 4);
        mapCtx.fillStyle = "#636659";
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
      mapCtx.fillStyle = "#8b5140";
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
