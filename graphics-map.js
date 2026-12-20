"use strict";

(() => {
  globalThis.createMapGraphics = ({ ctx, path, grid, roadWidth, roadInnerWidth, width, height }) => {
    const mapArtwork = document.createElement("canvas");
    mapArtwork.width = width;
    mapArtwork.height = height;
    const mapCtx = mapArtwork.getContext("2d");
    if (!mapCtx) throw new Error("Could not create the map artwork context.");

    function traceMapPath(target) {
      target.beginPath();
      path.forEach((point, index) => {
        if (index === 0) target.moveTo(point.x, point.y);
        else target.lineTo(point.x, point.y);
      });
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

    createMapArtwork();
    return { drawBackground };
  };
})();
