"use strict";

(() => {
  const pools = [[-26, 380, 210, 137], [264, 22, 205, 133], [474, 382, 225, 146], [710, 379, 208, 135]];

  globalThis.createCinderforgeGraphics = (mapCtx, ctx) => {
    function shape(target, path, fill, stroke, lineWidth = 1) {
      const outline = new Path2D(path);
      if (fill) { target.fillStyle = fill; target.fill(outline); }
      if (stroke) { target.strokeStyle = stroke; target.lineWidth = lineWidth; target.stroke(outline); }
    }

    function pool(x, y, w, h) {
      mapCtx.save();
      mapCtx.translate(x, y);
      mapCtx.scale(w / 200, h / 130);
      const glow = mapCtx.createRadialGradient(100, 65, 0, 100, 65, 90);
      glow.addColorStop(0, "rgba(255,155,48,.65)");
      glow.addColorStop(.5, "rgba(226,66,21,.25)");
      glow.addColorStop(1, "rgba(226,66,21,0)");
      mapCtx.save();
      mapCtx.translate(100, 65); mapCtx.scale(1.12, .72);
      mapCtx.fillStyle = glow;
      mapCtx.translate(-100, -65);
      mapCtx.fillRect(0, -25, 200, 180);
      mapCtx.restore();
      shape(mapCtx, "M22 64 30 47 44 43 50 31 69 34 82 24 99 30 114 23 130 31 148 28 156 39 172 43 179 56 174 70 180 81 164 93 150 94 140 104 122 100 105 109 88 102 73 107 60 96 43 97 36 85 25 81Z", "#100f10", "#5b3023", 4);
      const molten = mapCtx.createLinearGradient(42, 38, 146, 94);
      molten.addColorStop(0, "#ffd275"); molten.addColorStop(.2, "#ff9a2c");
      molten.addColorStop(.55, "#f15a13"); molten.addColorStop(1, "#a92c12");
      shape(mapCtx, "M31 63 39 50 51 49 57 39 72 41 83 32 99 37 115 31 128 39 145 36 151 47 166 48 171 58 166 69 171 78 159 86 146 86 138 96 122 92 105 101 89 94 74 99 62 89 47 89 43 79 32 76Z", molten, "#d34814", 2);
      mapCtx.globalAlpha = .8;
      shape(mapCtx, "m37 61 19-9 12 3 12-10 15 3 9-7 12 5 16-2 8 8 17 2 6 8-13-3-7 4-14-6-13 6-14-5-13 8-12-5-16 7-14-2Z", "#ffb747");
      mapCtx.globalAlpha = .75;
      shape(mapCtx, "m40 72 15-3 9 5 13-7 12 5 12-5 11 6 17-5 10 5 17-3-8 10-13-2-9 7-13-5-15 8-11-8-16 7-8-7-15 2Z", "#ff8621");
      mapCtx.globalAlpha = 1;
      shape(mapCtx, "m49 48 8-4 9 2-2 5-9 3Z m92 29 9-4 9 3-3 5-8 2Z", "#57281b", "#a9441d");
      shape(mapCtx, "m44 62 13-4m26-7 9-3m30 7 9-2m-30 20 9-3M51 79l7 2m93 1 5-3", null, "#ffe39a", 1);
      mapCtx.restore();
    }

    function building(x, y, large) {
      mapCtx.save();
      mapCtx.translate(x, y);
      if (large) {
        shape(mapCtx, "M0 83V30L15 15h24V2h61v13h24l15 15v53Z", "#100f10", "#735443", 3);
        const metal = mapCtx.createLinearGradient(9, 10, 130, 79);
        metal.addColorStop(0, "#62534a"); metal.addColorStop(.5, "#282525"); metal.addColorStop(1, "#120f10");
        shape(mapCtx, "M9 79V34l12-11h25V10h47v13h25l12 11v45Z", metal, "#171515", 3);
        shape(mapCtx, "M38 79V48l11-12h41l11 12v31Z", "#171313", "#9e6847", 3);
        shape(mapCtx, "M48 79V53l6-7h31l6 7v26Z", "#551f14");
        shape(mapCtx, "M55 79V56l5-4h19l5 4v23Z", "#ad3b17");
        shape(mapCtx, "M62 79V59l7-5 8 5v20Z", "#ee7928");
        shape(mapCtx, "M18 29h19v50H18Zm84 0h19v50h-19Z", "#403733", "#171515", 2);
        shape(mapCtx, "M22 34h11v40H22Zm84 0h11v40h-11Z M45 31h48M50 28h38M48 38l7-6h29l7 6M39 47l8-8m54 8-8-8M52 48v31m38-31v31", null, "#a17b5d", 1);
        shape(mapCtx, "M16 43h21m-21 7h21m-21 7h21m65-14h21m-21 7h21m-21 7h21M21 27v-6h18m77 6v-6H98", null, "#161515", 2);
        shape(mapCtx, "m26 39 3-3 3 3-3 3Zm84 0 3-3 3 3-3 3ZM25 64l4-4 4 4-4 4Zm84 0 4-4 4 4-4 4Z", "#9d7859", "#251e1a");
        shape(mapCtx, "M59 72h21M58 67h23M60 62h19", null, "#39261f", 2);
        shape(mapCtx, "M42 78l7-4m46 4-7-4M7 83h128", null, "rgba(220,137,80,.6)");
        shape(mapCtx, "M4 35 13 24v55H4Zm131 0-9-11v55h9Z", "#242120", "#927058", 2);
        shape(mapCtx, "M7 39h4m-4 8h4m-4 8h4m-4 8h4m-4 8h4m117-32h4m-4 8h4m-4 8h4m-4 8h4m-4 8h4", null, "#b48b65");
        shape(mapCtx, "m57 19 12-6 12 6-12 8Zm12-4v10", null, "#b48b65", 2);
        shape(mapCtx, "m49 37 44-23 4 6-44 23Z", "#806349", "#120f10", 3);
        shape(mapCtx, "m51 37 43-22", null, "#d3a875", 1.3);
        shape(mapCtx, "m87 7 11-5 5 3 4-2 8 13-4 3-1 6-11 5-5-5-4 1-7-13 4-3Z", "#8a7b6d", "#151213", 3);
        shape(mapCtx, "m90 9 9-4 5 3 7 11-3 3-7 4-5-5-4 1-5-9Z", "#b8a18a", "#58453c");
        shape(mapCtx, "m91 11 8-3 6 10-7 4Zm6 1 3-1m1 5 3-1", null, "#58453c");
        shape(mapCtx, "m48 35 5-2 4 7-5 2Z", "#b99b77", "#2b211e");
        mapCtx.fillStyle = "#b68b65";
        for (const [rx, ry] of [[20,31],[35,31],[104,31],[119,31],[20,75],[119,75]]) {
          mapCtx.beginPath(); mapCtx.arc(rx,ry,1,0,Math.PI*2); mapCtx.fill();
        }
        shape(mapCtx, "M-5 84h149v8H-5Z", "#191617", "#73503b", 2);
        shape(mapCtx, "M3 88h17m5 0h17m5 0h17m5 0h17m5 0h17m5 0h17", null, "#ad7954");
      } else {
        shape(mapCtx, "m0 47 11-15h20l8-21 17-7 19 7 8 21h20l12 15v25H0Z", "#161414", "#6b4b37", 3);
        const metal = mapCtx.createLinearGradient(13, 15, 101, 66);
        metal.addColorStop(0, "#62534a"); metal.addColorStop(.5, "#282525"); metal.addColorStop(1, "#120f10");
        shape(mapCtx, "m13 49 8-10h18l7-20 10-4 11 4 7 20h18l9 10v17H13Z", metal, "#171415", 3);
        shape(mapCtx, "M45 65V43l11-9 11 9v22Z", "#100e0e", "#927055", 2);
        shape(mapCtx, "M19 54h17m40 0h18M52 24h9", null, "#aa7951", 2);
        shape(mapCtx, "M17 59h20m40 0h21M22 43v18m9-18v18m52-18v18m9-18v18M42 37l14-11 14 11M49 44l7-6 7 6v21M56 39v26", null, "#a37b5e");
        shape(mapCtx, "M16 46h20m43 0h19M44 28l4-9 8-4 9 4 4 9", null, "#171414", 2);
        shape(mapCtx, "m25 50 3-3 3 3-3 3Zm59 0 3-3 3 3-3 3Zm-32-29 4-3 4 3-4 3Z", "#b48661", "#3b2b23");
        mapCtx.fillStyle = "#c29470";
        for (const [rx, ry] of [[18,64],[36,64],[77,64],[96,64]]) {
          mapCtx.beginPath(); mapCtx.arc(rx,ry,1,0,Math.PI*2); mapCtx.fill();
        }
        shape(mapCtx, "M-7 71h128v7H-7Z", "#1b1716", "#664633", 2);
        shape(mapCtx, "M0 75h20m5 0h20m5 0h20m5 0h20m5 0h14", null, "#a27555");
      }
      mapCtx.restore();
    }

    function drawGround(width, height, random) {
      const ground = mapCtx.createLinearGradient(0, 0, width, height);
      ground.addColorStop(0, "#332722"); ground.addColorStop(.52, "#211b1b"); ground.addColorStop(1, "#39231c");
      mapCtx.fillStyle = ground; mapCtx.fillRect(0, 0, width, height);
      const tile = document.createElement("canvas"); tile.width = 72; tile.height = 48;
      const stone = tile.getContext("2d");
      if (!stone) throw new Error("Could not create Cinderforge stone texture.");
      shape(stone, "M0 24h72M36 0v24M10 24v24M65 24v24", null, "rgba(12,11,12,.33)");
      shape(stone, "m5 7 11 2 4-2m24 7 8-2 5 3M17 37l10 2m25-8 7 2", null, "rgba(162,126,100,.12)", 2);
      mapCtx.fillStyle = mapCtx.createPattern(tile, "repeat"); mapCtx.fillRect(0, 0, width, height);
      for (let i = 0; i < 550; i += 1) {
        mapCtx.fillStyle = i % 2 ? "rgba(162,126,100,.10)" : "rgba(8,7,8,.18)";
        mapCtx.fillRect(random() * width, random() * height, 1 + random() * 4, 1);
      }
      shape(mapCtx, "M0 0h900v20l-32 8-29-13-32 16-36-14-27 17-32-14-41 12-29-15-34 11-27-14-42 14-29-13-34 17-40-18-29 17-32-16-33 14-40-13-28 15-40-10-30 11L0 32Z M0 529 32 518l30 11 27-16 36 14 24-10 38 15 26-15 34 12 36-13 38 14 34-15 34 17 30-12 34 11 34-16 30 13 42-15 33 16 28-14 40 14 32-15 32 11 35-12 39 12 33-11v31H0Z", "#171516", "#4c3b31", 3);
      const fissures = "M0 82 44 91 69 79 109 98 151 82 184 96M270 63l29 13 26-10 30 14m63-31 31 11 26-10 38 14M704 65l35-13 27 13 41-15 29 13 64-15M2 472l43 13 33-11 40 17 31-10 40 14M431 489l35-14 29 12 31-15 37 12 37-11M708 485l38-10 27 11 36-14 30 8 61-16";
      mapCtx.globalAlpha = .55; shape(mapCtx, fissures, null, "#802b1a", 6);
      mapCtx.globalAlpha = .65; shape(mapCtx, fissures, null, "#d76a31", 1.2); mapCtx.globalAlpha = 1;
      for (const [x, y, rx, ry] of [[395,48,125,48],[650,34,140,44],[113,402,120,40],[580,398,135,43]]) {
        mapCtx.save(); mapCtx.translate(x,y); mapCtx.scale(rx,ry);
        const haze = mapCtx.createRadialGradient(0,0,0,0,0,1);
        haze.addColorStop(0,"rgba(170,136,114,.18)"); haze.addColorStop(1,"rgba(170,136,114,0)");
        mapCtx.fillStyle=haze; mapCtx.beginPath(); mapCtx.arc(0,0,1,0,Math.PI*2); mapCtx.fill(); mapCtx.restore();
      }
      pools.forEach(args => pool(...args));
      building(572, 20, true); building(170, 420, false);
      shape(mapCtx, "m28 130 12-14 16 5 6 14-8 9-22-3Z M111 308l11-11 17 2 9 13-9 8-19-2Z M397 279l9-13 15 3 6 13-8 8-16-2Z M760 91l11-12 20 3 6 11-9 8-18-2Z M848 249l11-13 16 4 7 10-9 10-18-2Z", "#292322", "#5d483b", 1.5);
      shape(mapCtx, "m34 130 7-8 11 3m65 182 8-5 11 2m266-26 7-6 9 2m348-180 7-8 13 2m68 155 6-7 11 3", null, "rgba(162,116,85,.55)");
      mapCtx.fillStyle = "rgba(228,154,88,.65)";
      for (const [x,y,r] of [[46,393,1.4],[116,403,1],[329,38,1.2],[422,72,1],[574,397,1.5],[635,418,1],[806,395,1.5],[861,415,1]]) {
        mapCtx.beginPath(); mapCtx.arc(x,y,r,0,Math.PI*2); mapCtx.fill();
      }
    }

    function drawDetails() {
      for (const [x,y,w,h,angle] of [[100,247,48,27,-12],[317,289,45,25,14]]) {
        mapCtx.save();
        mapCtx.translate(x + w/2,y + h/2); mapCtx.rotate(angle * Math.PI / 180);
        mapCtx.translate(-w/2,-h/2); mapCtx.scale(w/58,h/32);
        mapCtx.lineCap = "round"; mapCtx.lineJoin = "round";
        shape(mapCtx, "M15 15 28 17 38 14M20 14l-2-6-6-3m11 10-2 7-6 4m15-9 4 6 7 2m-7-11 5-5 6-1", null, "#c6b89a", 2);
        shape(mapCtx, "m19 12 10 1m-10 2 10 1m-10 2 9 1m-9 1 8 2", null, "#c6b89a", 1.2);
        shape(mapCtx, "m39 12 7-2 2 4-6 3Z", "#8f8170");
        mapCtx.save(); mapCtx.translate(0,5); mapCtx.scale(17/24,17/24);
        shape(mapCtx, "M5 8Q5 2 12 2t7 6l-2 5v4l-3 2H9l-3-2v-4Z", "#c6b89a", "#594d42", 1.2);
        shape(mapCtx, "M7 9l4 1-1 3-3-1m6-2 4-1v3l-3 1M11 15l1-2 1 2m-4 2h6", "#342b27", "#594d42", .7);
        mapCtx.restore();
        mapCtx.restore();
      }
      for (const [x,y,scale] of [[145,237,35/54],[364,267,32/54]]) {
        mapCtx.save(); mapCtx.translate(x,y); mapCtx.scale(scale,scale);
        shape(mapCtx, "M24 49 22 61h5l2-12", "#60422e", "#241a17", 2);
        shape(mapCtx, "M5 8 39 4 48 12 45 45 12 49 4 42Z", "#6a4b34", "#1b1513", 3);
        shape(mapCtx, "M9 12 38 9 43 14 41 41 14 44 9 39Z", "#c1a17a", "#3b2a20", 1.5);
        shape(mapCtx, "m13 23 6 1 2-7 7-3 7 3 2 7 5-2-4 9-5 6h-8l-7-6Z", "#536546", "#283528");
        shape(mapCtx, "m21 25 5 1m5 0 5-2m-10 8 6 1", null, "#22271c", 2);
        shape(mapCtx, "M13 13 39 40M39 12 14 41", null, "#852e22", 4);
        shape(mapCtx, "m12 13 27 27M39 12 14 41", null, "#cd6040", 1);
        mapCtx.fillStyle = "#36271e";
        for (const [rx, ry] of [[12,14],[40,15],[16,41],[39,39]]) {
          mapCtx.beginPath(); mapCtx.arc(rx,ry,1.5,0,Math.PI*2); mapCtx.fill();
        }
        mapCtx.restore();
      }
    }

    function drawBubbles(time) {
      ctx.save();
      pools.forEach(([x,y,w,h], poolIndex) => {
        ctx.save(); ctx.translate(x,y); ctx.scale(w/200,h/130);
        [[70,63,4,0],[115,62,5,.8],[101,83,3.5,1.7],[148,54,2.8,.8],[84,55,2,1.7],[132,77,2.5,0]].forEach(([bx,by,r,delay], i) => {
          const phase = ((time / 1000 + delay + poolIndex * .37) % (2.5 + i % 3 * .45)) / (2.5 + i % 3 * .45);
          const scale = .35 + Math.sin(Math.PI * phase) * .85;
          ctx.globalAlpha = phase < .7 ? .18 + Math.sin(Math.PI * phase / .7) * .65 : .18 * (1 - phase) / .3;
          ctx.beginPath(); ctx.ellipse(bx,by,r*scale,r*scale*.72,0,0,Math.PI*2);
          if (i < 4) {
            ctx.strokeStyle = "#ffe59b"; ctx.lineWidth = 1.5; ctx.stroke();
          } else {
            ctx.fillStyle = "#ffcd69"; ctx.fill();
          }
        });
        ctx.restore();
      });
      ctx.restore();
    }

    function drawRoad(path, roadInnerWidth) {
      const makeTile = (w, h) => {
        const tile = document.createElement("canvas"); tile.width = w; tile.height = h;
        const texture = tile.getContext("2d");
        if (!texture) throw new Error("Could not create Cinderforge road texture.");
        return [tile, texture];
      };
      const [brick, grain] = makeTile(33, 27);
      shape(grain, "M0 13h33M16 0v13M7 13v14M28 13v14", null, "rgba(75,57,50,.5)");
      shape(grain, "m3 4 5 1m13 14 5-1", null, "rgba(207,172,134,.25)");
      const [soot, texture] = makeTile(81, 49);
      shape(texture, "m3 10 13-3 6 3-4 3-11 1Zm30 23 8-4 13 3-4 3-13 2Zm32-20 8-2 6 2-4 3-9 1ZM3 44l9-2 6 2-3 2-10 1Z", "rgba(54,39,35,.34)");
      shape(texture, "m24 3 4 2-2 4 5 3m24 9 5 2-2 3 5 3m-43 9 4 1 1 3", null, "rgba(59,42,37,.55)", 1.1);
      texture.fillStyle = "rgba(48,36,33,.5)";
      for (const [x,y,r] of [[7,24,1.2],[55,8,1],[68,39,1.5],[27,24,.8]]) {
        texture.beginPath(); texture.arc(x,y,r,0,Math.PI*2); texture.fill();
      }
      for (const tile of [brick, soot]) {
        mapCtx.strokeStyle = mapCtx.createPattern(tile, "repeat");
        mapCtx.lineWidth = roadInnerWidth; mapCtx.lineJoin = "round";
        mapCtx.beginPath();
        path.forEach((point, index) => index ? mapCtx.lineTo(point.x,point.y) : mapCtx.moveTo(point.x,point.y));
        mapCtx.stroke();
      }
    }

    return { drawGround, drawDetails, drawBubbles, drawRoad };
  };
})();
