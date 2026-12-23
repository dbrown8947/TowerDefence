"use strict";

(() => {
  const anvilPathCache = new Map();
  const anvilSpriteCache = new Map();
  const emberPathCache = new Map();
  const emberSpriteCache = new Map();
  const furnacePathCache = new Map();
  const furnaceSpriteCache = new Map();
  globalThis.createTowerGraphics = (ctx, { anvilVector = false, emberVector = false } = {}) => {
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

    function drawTowerShadow(x, y, shadowWidth = 13) {
      ctx.beginPath();
      ctx.ellipse(x, y + 9, shadowWidth, 4, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(31, 42, 27, .42)";
      ctx.fill();
    }

    function drawWardenCrossbow(pose) {
      ctx.save();
      ctx.translate(0, 1);
      ctx.rotate(pose.angles[0]);
      ctx.translate(-pose.recoil * 5, 0);
      drawTowerPolygon([[-2, -4], [18, -4], [24, 0], [18, 4], [-2, 4], [-7, 0]], "#684633", "#262a2b", 2);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(13, -15);
      ctx.quadraticCurveTo(24, -9, 23, 0);
      ctx.quadraticCurveTo(24, 9, 13, 15);
      ctx.strokeStyle = "#262a2b";
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = "#a97942";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(13, -15); ctx.lineTo(18, 0); ctx.lineTo(13, 15);
      ctx.strokeStyle = "#e0cf9f";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(7, 0); ctx.lineTo(24, 0);
      ctx.strokeStyle = "#f3dfaa";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    function drawTrailWarden(tower, pose) {
      const { x, y } = tower;
      const dx = pose.facing == null ? 0 : Math.cos(pose.facing);
      const dy = pose.facing == null ? 1 : Math.sin(pose.facing);
      const side = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0;
      const rear = !side && dy < 0;
      const captain = tower.upgrade === "captain";
      const trapper = tower.upgrade === "trapper";
      const accent = captain ? "#e0b96e" : trapper ? "#8ed9c1" : "#a97942";

      ctx.save();
      ctx.translate(x, y + 1.3);
      ctx.scale(0.43, 0.43);
      if (rear) drawWardenCrossbow(pose);
      drawTowerPolygon([[-21, 7], [-24, 23], [-14, 26], [-4, 24], [1, 10]], "#47352a", "#262a2b", 2.5);
      drawTowerPolygon([[5, 10], [7, 24], [19, 26], [26, 21], [21, 4]], "#47352a", "#262a2b", 2.5);
      drawTowerPolygon([[-23, 20], [-10, 21], [-8, 25], [-23, 26]], "#684633", "#262a2b", 1.5);
      drawTowerPolygon([[7, 21], [20, 20], [23, 24], [8, 26]], "#684633", "#262a2b", 1.5);
      ctx.save();
      ctx.translate(0, 9);
      ctx.scale(1 + (pose.idle ?? 0) * 0.025, 1 - (pose.idle ?? 0) * 0.012 - pose.recoil * 0.025);
      ctx.translate(0, -9);
      drawTowerPolygon([[-18, -17], [-28, -12], [-32, 4], [-24, 11], [-16, 5]], "#596563", "#262a2b", 2.5);
      drawTowerPolygon([[18, -17], [28, -12], [32, 3], [25, 10], [16, 5]], "#596563", "#262a2b", 2.5);
      drawTowerPolygon([[-27, -12], [-19, -17], [-15, -12], [-17, -5], [-28, -6]], "#83908a", "#262a2b", 1.5);
      drawTowerPolygon([[18, -12], [22, -17], [30, -12], [31, -6], [20, -5]], "#83908a", "#262a2b", 1.5);
      drawTowerPolygon([[-19, -18], [-12, -24], [12, -24], [19, -18], [23, 2], [16, 17], [0, 22], [-16, 17], [-23, 2]], trapper ? "#315f50" : "#43594b", "#262a2b", 2.5);
      drawTowerPolygon([[-18, -13], [-9, -19], [9, -19], [18, -13], [16, 2], [0, 8], [-16, 2]], captain ? "#716d5a" : "#596563", "#262a2b", 1.5);
      ctx.strokeStyle = "#b9c1aa";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-14, -10); ctx.lineTo(-3, -15);
      ctx.moveTo(4, -16); ctx.lineTo(13, -13);
      ctx.moveTo(-14, -3); ctx.lineTo(-10, -1);
      ctx.moveTo(8, -7); ctx.lineTo(13, -6);
      ctx.stroke();
      if (rear) {
        drawTowerPolygon([[-15, -12], [-8, -17], [9, -17], [16, -12], [14, 3], [0, 9], [-14, 3]],
          "#40554b", "#262a2b", 1.5);
        drawTowerPolygon([[-14, -12], [-10, -15], [12, 4], [8, 7]], "#684633", "#262a2b", 1);
        ctx.fillStyle = accent;
        ctx.fillRect(-2, -4, 4, 4);
      } else if (side) {
        drawTowerPolygon([[side * -5, -17], [side * 12, -13], [side * 16, -4],
          [side * 10, 4], [side * -5, 6], [side * 1, -3]], "#465d52", "#262a2b", 1.5);
        ctx.strokeStyle = "#9eac9a";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(side * 4, -11); ctx.lineTo(side * 12, -9);
        ctx.stroke();
      }
      drawTowerPolygon([[-19, 4], [19, 3], [20, 9], [-20, 10]], "#684633", "#262a2b", 1.5);
      ctx.fillStyle = accent;
      ctx.fillRect(-3, 3, 7, 7);
      if (tower.upgrade) {
        ctx.fillRect(-18, 12, 36, 3);
      }
      if (captain) {
        drawTowerPolygon([[-27, -13], [-20, -17], [-16, -12], [-18, -9], [-27, -10]], "#a97942", "#262a2b", 1);
        drawTowerPolygon([[18, -12], [22, -17], [29, -13], [29, -10], [19, -9]], "#a97942", "#262a2b", 1);
      } else if (trapper) {
        ctx.strokeStyle = "#8ed9c1";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-17, -10); ctx.lineTo(-8, -4); ctx.lineTo(-2, 1);
        ctx.moveTo(-16, -5); ctx.lineTo(-10, -9);
        ctx.moveTo(-11, -1); ctx.lineTo(-5, -5);
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(side * 4, rear ? -1 : 0);
      if (side) {
        drawTowerPolygon([[-13, -24], [9, -24], [14, -19], [14, -17], [22, -15], [19, -12],
          [15, -12], [13, -5], [2, 1], [-10, -5], [-13, -12]].map(([px, py]) => [px * side, py]),
        "#c49b78", "#262a2b", 2);
        drawTowerPolygon([[-13, -16], [-7, -14], [-1, -16], [6, -13], [16, -12],
          [17, -6], [10, 2], [1, 8], [-11, 1], [-14, -8]].map(([px, py]) => [px * side, py]),
        "#765541", "#262a2b", 1.5);
        ctx.strokeStyle = "#b28b66";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(side * -7, -7); ctx.lineTo(side * -5, 1);
        ctx.moveTo(side * 1, -7); ctx.lineTo(side * 3, 3);
        ctx.stroke();
      } else if (!rear) {
        drawTowerPolygon([[-13, -24], [13, -24], [13, -12], [8, -4], [0, 0], [-8, -4], [-13, -12]],
          "#c49b78", "#262a2b", 2);
        drawTowerPolygon([[-13, -16], [-8, -14], [-4, -16], [0, -13], [4, -16], [9, -14], [13, -17],
          [14, -8], [9, 1], [0, 8], [-9, 1], [-14, -8]], "#765541", "#262a2b", 1.5);
        ctx.strokeStyle = "#b28b66";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-8, -7); ctx.lineTo(-7, 0); ctx.lineTo(-4, 3);
        ctx.moveTo(0, -7); ctx.lineTo(0, 5);
        ctx.moveTo(5, -7); ctx.lineTo(4, 2);
        ctx.stroke();
      } else {
        drawTowerPolygon([[-13, -24], [13, -24], [13, -10], [8, -4], [-8, -4], [-13, -10]],
          "#43594b", "#262a2b", 2);
        ctx.fillStyle = "#684633";
        ctx.fillRect(-4, -17, 8, 12);
        ctx.fillStyle = accent;
        ctx.fillRect(-4, -9, 8, 2);
      }
      drawTowerPolygon([[-16, -22], [-13, -31], [-6, -35], [7, -35], [14, -31], [17, -22],
        [14, -18], [-14, -17]], rear ? "#465450" : "#596563", "#262a2b", 2.5);
      drawTowerPolygon([[-13, -23], [14, -24], [15, -20], [-14, -19]], accent, "#45382a", 1);
      drawTowerPolygon([[-2, -34], [1, -36], [4, -34], [3, -24], [-1, -23]], accent, "#473a2a", 1);
      if (captain) {
        drawTowerPolygon([[-6, -32], [-4, -35], [0, -36], [4, -35], [7, -32], [4, -29], [-4, -29]],
          "#e0b96e", "#473a2a", 1.5);
      } else if (trapper) {
        ctx.fillStyle = "#8ed9c1";
        ctx.fillRect(-12, -27, 24, 2.5);
      }
      ctx.strokeStyle = "#d2d3bb";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-10, -29); ctx.lineTo(-5, -32);
      ctx.moveTo(5, -31); ctx.lineTo(9, -29);
      ctx.stroke();
      if (!rear) {
        ctx.strokeStyle = "#ead5ad";
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (side <= 0) { ctx.moveTo(-9, -16); ctx.lineTo(-5, -15); }
        if (side >= 0) { ctx.moveTo(5, -15); ctx.lineTo(9, -16); }
        ctx.stroke();
      }
      ctx.restore();

      drawTowerPolygon([[-26, 0], [-30, 5], [-26, 9], [-19, 7], [-17, 3]], "#9b907b", "#262a2b", 1.5);
      drawTowerPolygon([[24, 0], [29, 5], [25, 9], [18, 7], [16, 3]], "#9b907b", "#262a2b", 1.5);
      ctx.restore();
      if (!rear) drawWardenCrossbow(pose);
      ctx.restore();
    }

    const gearshotPaths = new Map();
    let gearshotTeeth;
    function gearshotShape(path, fill, stroke = "#262a2b", width = 3) {
      if (!gearshotPaths.has(path)) gearshotPaths.set(path, new Path2D(path));
      const shape = gearshotPaths.get(path);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill(shape);
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.stroke(shape);
      }
    }

    function gearshotGear(x, y, size, angle, accent) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(size, size);
      if (!gearshotTeeth) {
        gearshotTeeth = new Path2D();
        const tooth = new Path2D("M-5-27V-36L-2-39H3L5-36V-27Z");
        for (let index = 0; index < 12; index += 1) {
          gearshotTeeth.addPath(tooth, new DOMMatrix().rotate(index * 30));
        }
      }
      ctx.fillStyle = "#b68a50";
      ctx.fill(gearshotTeeth);
      ctx.strokeStyle = "#262a2b";
      ctx.lineWidth = 2.4;
      ctx.stroke(gearshotTeeth);
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fillStyle = "#c69b5c";
      ctx.fill();
      ctx.strokeStyle = "#262a2b";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fillStyle = "#303c38";
      ctx.fill();
      ctx.strokeStyle = "#e1bb79";
      ctx.lineWidth = 3;
      ctx.stroke();
      gearshotShape("M0-19V19M-19 0H19M-13-13 13 13M13-13-13 13", null, "#b48b55", 4);
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.strokeStyle = "#262a2b";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = "#ead3a0";
      ctx.fill();
      ctx.restore();
    }

    function drawGearshot(tower, pose) {
      const overclock = tower.upgrade === "overclock";
      const ricochet = tower.upgrade === "ricochet";
      const accent = overclock ? "#f0ac62" : ricochet ? "#bca4eb" : "#d5aa65";
      const facing = pose.facing;
      const dx = facing == null ? 0 : Math.cos(facing);
      const dy = facing == null ? 1 : Math.sin(facing);
      const side = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0;
      const rear = !side && dy < 0;
      const recoil = pose.recoil ?? 0;
      const idle = pose.idle ?? 0;
      const wheel = (overclock ? pose.spin ?? idle * 0.25 : idle * 0.25) + recoil * 0.8;

      ctx.save();
      ctx.translate(tower.x, tower.y);
      ctx.scale(0.135, 0.135);
      ctx.translate(-160, -170);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      function weapon(angle, secondary = false) {
        ctx.save();
        ctx.translate(160, 170);
        ctx.rotate(angle);
        ctx.translate(-recoil * 15, rear ? 35 : 0);
        ctx.scale(rear ? 0.72 : !side && facing != null ? 0.60 : 0.70, 1);
        if (ricochet) ctx.scale(1.15, 1.6);
        ctx.translate(-160, -170);
        if (secondary) {
          gearshotShape("M175 143 226 141 236 146 261 146 267 150 264 157 237 157 227 160 175 159Z", "#49435b", "#262a2b", 4);
          gearshotShape("M217 146 258 148", null, "#d5c2f0", 3);
          gearshotShape("M252 144 260 143 265 148 262 155 254 156Z", "#bca4eb", "#262a2b", 2);
          ctx.restore();
          return;
        }
        gearshotShape("M127 169 146 151 181 147 239 149 250 155 277 154 284 159 302 160 305 167 302 182 285 183 278 190 245 189 233 194 175 193 154 200 133 189Z", "#303a38", "#262a2b", 5);
        gearshotShape("M140 165 157 154 188 152 190 186 159 193 140 184Z", "#896345");
        gearshotShape("M153 157 180 155M151 165 175 162M153 173 171 170", null, "#c59a62", 1.8);
        gearshotShape("M184 151 236 153 245 158 244 184 234 190 183 188Z", "#526e79", "#262a2b", 3.5);
        gearshotShape("M191 155 230 156 237 159 235 163 190 162Z", "#9eb5aa", null);
        gearshotShape("M239 157 274 156 280 161V179L273 184 239 183Z", "#52625c");
        gearshotShape("M245 160 271 159V165L245 166ZM244 173 272 172V177L244 178Z", "#91a39a", "#333a34", 1.5);
        gearshotShape("M274 157 282 158 283 183 275 184Z", accent, "#262a2b", 2);
        gearshotShape("M283 160 300 161 302 166 300 179 283 181Z", "#333d3a", "#262a2b", 2.5);
        gearshotShape("M286 164 299 164.5M286 173 299 172.5", null, "#b2beb0", 1.5);
        gearshotShape("M190 148H232L239 154 235 159H191L186 154Z", "#443a2d", "#262a2b", 2.5);
        gearshotShape("M192 153 230 154", null, accent, 2);
        gearshotGear(211, 170, 0.58, -wheel + 0.14, accent);
        gearshotGear(184, 181, 0.32, wheel + 0.25, accent);
        gearshotShape("M246 148 248 140 255 136 260 139 262 148M189 190 193 201 202 204 210 193", null, "#262a2b", 4);
        gearshotShape("M249 147 251 141 256 139M192 192 196 200 202 201", null, accent, 1.7);
        if (overclock) {
          gearshotShape("M228 143 233 132 241 129 246 135 242 147Z", "#985b3e", "#262a2b", 2.5);
          gearshotShape("M233 139 240 134", null, "#ffcc7e", 3);
        } else if (ricochet) {
          gearshotShape("M263 155 271 145 280 149 284 158 276 163Z", "#796696", "#262a2b", 2.5);
          gearshotShape("M271 148 278 152 275 158 269 155Z", "#d9c9f3", "#5a4a73", 1.5);
        }
        gearshotShape("M148 181 155 175 163 176 167 183 165 193 158 197 148 193 145 187Z", "#a37b58", "#262a2b", 2.5);
        gearshotShape("M226 181 236 176 245 179 248 187 242 195 231 196 224 190Z", "#a37b58", "#262a2b", 2.5);
        gearshotShape("M150 184 158 181M151 188 159 186M230 184 238 181M231 189 239 187", null, "#e0bb8b", 1.3);
        ctx.restore();
      }

      // The second ricochet shot has its own aiming barrel; both sit behind a rear-facing dwarf.
      if (ricochet && pose.angles.length > 1) weapon(pose.angles[1], true);
      if (rear) weapon(pose.angles[0]);

      ctx.save();
      if (side < 0) {
        ctx.translate(320, 0);
        ctx.scale(-1, 1);
      }
      const packX = rear ? 160 : 97;
      gearshotShape(rear
        ? "M116 126 124 105 145 99 180 99 199 108 208 132 204 195 188 211 130 211 113 195Z"
        : "M65 131 75 105 109 98 133 111 142 175 122 210 78 203 59 177Z",
      "#394b48", "#262a2b", 5);
      gearshotShape(rear
        ? "M124 129 133 111 153 105 181 108 195 121 198 180 187 198 134 198 121 183Z"
        : "M71 130 82 108 108 103 126 113 131 129 121 144 79 146Z",
      "#526e79");
      gearshotGear(packX, rear ? 154 : 148, rear ? 1.05 : 1, wheel - 0.23, accent);
      gearshotGear(rear ? 126 : 68, rear ? 121 : 120, 0.43, -wheel + 0.16, accent);
      if (overclock) {
        gearshotShape(rear ? "M181 115 189 99 198 98 205 105 200 126Z" : "M104 108 111 94 120 93 126 100 121 119Z",
          "#9b5b39", "#262a2b", 3);
        gearshotShape(rear ? "M189 110 196 103" : "M112 105 119 98", null, "#ffcc7e", 3);
      } else if (ricochet) {
        gearshotShape(rear ? "M179 109 188 101 199 105 202 117 192 124 181 120Z" : "M102 107 111 99 122 103 125 115 115 122 104 118Z",
          "#796696", "#262a2b", 3);
        gearshotShape(rear ? "M188 106 196 110 191 117 184 113Z" : "M111 104 119 108 114 115 107 111Z",
          "#d9c9f3", "#564966", 1.5);
      }
      ctx.save();
      ctx.translate(160, 170);
      ctx.scale(1.4, 1);
      ctx.translate(-160, -170);
      ctx.save();
      ctx.translate(0, 218);
      ctx.scale(1, 0.9);
      ctx.translate(0, -218);
      gearshotShape("M119 215 155 219 153 256 141 267 111 263 107 251ZM165 217 199 213 212 248 206 261 175 267 165 258Z", "#3c423b", "#262a2b", 5);
      gearshotShape("M108 247 145 250 150 262 140 270 104 266 100 258ZM171 251 205 243 215 254 209 264 174 271 168 264Z", "#684633", "#262a2b", 4);
      gearshotShape("M106 257 137 261M174 260 206 254", null, "#c49b67", 2);
      gearshotShape("M121 224 148 227 147 244 119 242ZM170 226 193 221 199 240 172 244Z", "#788985", "#262a2b", 2.5);
      ctx.restore();

      ctx.save();
      ctx.translate(160, 190);
      ctx.scale(1 + idle * 0.018, 1 - idle * 0.01 - recoil * 0.015);
      ctx.translate(-160, -190);
      gearshotShape("M120 133 138 120 184 117 208 130 221 161 217 216 201 236 164 244 122 235 106 216 108 160Z",
        "#3d5961", "#262a2b", 5);
      gearshotShape("M121 150 140 133 182 132 207 149 211 201 197 218 164 224 131 216 118 199Z",
        rear ? "#3d5051" : "#647f83");
      if (rear) {
        gearshotShape("M131 135 146 129 193 170 187 180Z", "#a77c4a", "#262a2b", 2);
        gearshotGear(164, 164, 0.64, wheel, accent);
      } else {
        gearshotShape("M124 140 137 130 187 198 178 207Z", "#a77c4a", "#262a2b", 2);
        gearshotShape("M131 142 136 139M141 156 145 153M151 170 155 167M162 184 166 181", null, "#e5c282", 1.4);
      }
      gearshotShape("M110 133 122 122 142 125 150 137 145 157 128 165 110 157 103 144ZM186 130 201 122 220 127 230 140 225 157 207 164 192 155Z",
        "#85938e", "#262a2b", 4);
      gearshotShape("M112 138 122 128 137 130M114 143 133 137M199 130 214 131 222 141M201 138 218 142", null, "#d4d7c5", 2);
      gearshotShape("M126 201 163 207 203 200 208 231 191 243 163 247 134 239 121 227Z", "#594334");
      gearshotShape("M131 207 162 212 197 206 200 228 187 236 163 239 139 233 128 225Z", "#886145", "#a57c50", 1.8);
      gearshotShape("M147 216 152 229M161 215 162 234M174 214 172 231M184 211 182 224", null, "#be9160", 1.5);
      gearshotShape("M121 192 203 189 206 200 122 205Z", "#45352a");
      if (!rear) gearshotShape("M156 190 173 189 174 204 157 205Z", accent, "#3b3429", 2);

      ctx.save();
      ctx.translate(162, 61);
      ctx.scale(1.14, 1.1);
      ctx.translate(-162, -61);
      if (rear) {
        gearshotShape("M141 91 146 75 161 69 179 72 190 86 189 119 179 129 146 129 137 113Z", "#4b5e5e", "#262a2b", 4);
        gearshotShape("M145 108 181 106 182 120 173 126 151 126 143 119Z", "#5a4233");
        gearshotShape("M150 114 177 113", null, "#ae8755", 3);
      } else if (side) {
        gearshotShape("M142 91 146 75 161 69 179 72 189 86 190 100 199 104 191 111 188 124 179 136 162 141 146 132 137 113Z",
          "#c99b79", "#262a2b", 4);
        gearshotShape("M140 110 150 113 158 110 168 114 180 111 191 108 189 124 179 138 163 146 147 137 138 123Z",
          "#694735");
        gearshotShape("M148 114 159 116 168 113 181 116 190 111M151 125 155 134M164 125 164 139M174 125 170 136",
          null, "#b88964", 1.8);
        gearshotShape("M176 96 186 95M179 100 185 100", null, "#3a2d27", 2.8);
      } else {
        gearshotShape("M141 91 146 75 161 69 179 72 190 86 189 113 180 132 162 140 144 131 135 111Z",
          "#c99b79", "#262a2b", 4);
        gearshotShape("M140 110 149 113 156 110 163 114 171 110 180 113 189 108 188 124 179 138 163 146 147 137 138 123Z",
          "#694735");
        gearshotShape("M145 113 155 115 162 113 170 115 181 112 179 118 169 121 162 118 155 121 146 119Z",
          "#8d6043", "#3e3029", 1.4);
        gearshotShape("M150 125 153 133 158 137M163 125V139M171 125 169 134 165 138", null, "#c59468", 1.8);
        gearshotShape("M143 96 153 94M172 94 182 95", null, "#3a2d27", 3.2);
        gearshotShape("M146 100 152 101M173 101 179 100", null, "#e9ddbd", 2.2);
        gearshotShape("M162 99 160 107 165 109", null, "#80523e", 1.7);
      }
      gearshotShape("M138 90 140 73 150 63 173 61 188 71 192 89 186 94 142 95Z",
        ricochet ? "#665e7e" : "#526e79", "#262a2b", 4);
      gearshotShape("M142 88 189 86 190 93 142 95Z", "#4c382a", "#262a2b", 2);
      if (rear) {
        gearshotShape("M145 76 185 74 188 84 143 86Z", "#394a4c", "#262a2b", 2);
        gearshotShape("M158 75 169 75 169 85 158 85Z", accent, "#262a2b", 2);
      } else {
        gearshotShape("M142 76Q140 68 147 66H158L163 70 167 66H178Q185 68 184 76L180 83H168L163 78 158 83H146Z",
          "#7e5d38", "#262a2b", 3);
        for (const lens of side ? [176] : [151, 176]) {
          ctx.beginPath();
          ctx.arc(lens, 75, 7, 0, Math.PI * 2);
          ctx.fillStyle = "#91bfc1";
          ctx.fill();
          ctx.strokeStyle = "#dfbd80";
          ctx.lineWidth = 2.3;
          ctx.stroke();
          gearshotShape(`M${lens - 4} 73l4-3`, null, "#e8f4dc", 1.5);
        }
      }
      if (tower.upgrade) gearshotShape("M145 86 185 84", null, accent, 3);
      ctx.restore();
      gearshotShape("M112 157 127 152 139 158 144 177 136 189 119 188 110 175Z", "#465954", "#262a2b", 4);
      gearshotShape("M119 164 133 160 140 169 138 182 126 186 117 179Z", "#85938e", "#262a2b", 2.5);
      gearshotShape("M120 168 132 165M121 173 135 170", null, "#c8cbbb", 1.5);
      ctx.restore();
      ctx.restore();
      ctx.restore();
      if (!rear) weapon(pose.angles[0]);
      if (overclock) {
        ctx.save();
        if (side < 0) {
          ctx.translate(320, 0);
          ctx.scale(-1, 1);
        }
        const sparkPhase = pose.spin == null ? idle >= 0 : Math.floor(pose.spin * 2) % 2 === 0;
        gearshotShape(sparkPhase
          ? "M95 50 123 56 108 77 124 80 81 119 92 89 73 87Z"
          : "M99 48 121 58 105 77 122 83 79 117 90 89 72 84Z",
        "#83e5ff", "#234956", 3);
        gearshotShape("M98 59 111 61 98 79 109 83 86 106", null, "#f1ffff", 2.5);
        ctx.restore();
      }
      ctx.restore();
    }

    const anvilGradients = new Map();
    function drawAnvilPaths(paths) {
      ctx.lineJoin = "round";
      for (const [d, fill, stroke, width, opacity, strokeOpacity, bounds, cap] of paths) {
        let path = anvilPathCache.get(d);
        if (!path) {
          path = new Path2D(d);
          anvilPathCache.set(d, path);
        }
        ctx.save();
        ctx.globalAlpha *= opacity;
        if (fill !== "none") {
          if (bounds) {
            const key = `${fill}:${bounds.join(",")}`;
            let gradient = anvilGradients.get(key);
            if (!gradient) {
              const [x, y, w, h] = bounds;
              const name = fill.slice(5, -1);
              const stops = {
                iron: [[0, "#8b8b7d"], [0.35, "#525851"], [1, "#292e2d"]],
                steel: [[0, "#9e9b86"], [0.2, "#60655e"], [0.7, "#363d39"], [1, "#242b29"]],
                leather: [[0, "#835837"], [1, "#382d26"]],
              }[name];
              gradient = ctx.createLinearGradient(x, y, x + w * (name === "iron" ? 0.8 : name === "leather" ? 0.7 : 1), y + h);
              stops.forEach(([position, color]) => gradient.addColorStop(position, color));
              anvilGradients.set(key, gradient);
            }
            ctx.fillStyle = gradient;
          } else ctx.fillStyle = fill;
          ctx.fill(path);
        }
        if (stroke) {
          ctx.globalAlpha *= strokeOpacity;
          ctx.strokeStyle = stroke;
          ctx.lineWidth = width;
          ctx.lineCap = cap || "butt";
          ctx.stroke(path);
        }
        ctx.restore();
      }
    }

    function anvilDetail(d, fill, stroke = null, width = 1) {
      drawAnvilPaths([[d, fill, stroke, width, 1, 1, null, null]]);
    }

    function drawAnvilSpire(tower, pose) {
      const art = globalThis.AnvilSpireArt;
      const crusher = tower.upgrade === "crusher";
      const shockwave = tower.upgrade === "shockwave";
      const dx = pose.facing == null ? 0 : Math.cos(pose.facing);
      const dy = pose.facing == null ? 1 : Math.sin(pose.facing);
      const side = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0;
      const rear = !side && dy < 0;

      if (!anvilVector) {
        function sprite(layer) {
          const variant = layer === "hands" ? "" : tower.upgrade || "";
          const direction = layer === "hammer" ? 0 : side || (rear ? -2 : 2);
          const key = `${layer}:${variant}:${direction}`;
          if (!anvilSpriteCache.has(key)) {
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = layer === "hammer" && crusher ? 320 : 192;
            const spriteContext = canvas.getContext("2d");
            if (!spriteContext) throw new Error("Could not create Anvil Spire artwork canvas.");
            spriteContext.setTransform(4, 0, 0, 4, canvas.width / 2, canvas.height / 2);
            const facing = direction === -2 ? -Math.PI / 2 : direction === 2 ? Math.PI / 2
              : direction < 0 ? Math.PI : 0;
            createTowerGraphics(spriteContext, { anvilVector: true }).drawTowerArt(
              "tall", { x: 0, y: 0, upgrade: variant },
              { angles: [0], facing, recoil: 0, idle: 0, layer });
            anvilSpriteCache.set(key, canvas);
          }
          return anvilSpriteCache.get(key);
        }
        function image(layer) {
          const cached = sprite(layer);
          const size = cached.width / 4;
          ctx.drawImage(cached, -size / 2, -size / 2, size, size);
        }
        function rotatedHammer() {
          ctx.save();
          ctx.rotate(pose.angles[0] - 0.45 + pose.recoil * 0.9);
          image("hammer");
          ctx.restore();
        }
        ctx.save();
        ctx.translate(tower.x, tower.y);
        if (rear) rotatedHammer();
        image("smith");
        if (!rear) {
          rotatedHammer();
          image("hands");
        }
        ctx.restore();
        return;
      }

      function hammer() {
        ctx.save();
        anvilDetail("M-8 -1.7 3 -1.7 3 1.7 -8 1.7Z", "#876441", "#1e2220", 1.3);
        anvilDetail("M-4 -1 3 -1", "none", "#c5a06a", 0.7);
        ctx.translate(1.2, -5.3);
        if (crusher) {
          ctx.translate(0, 4.9);
          ctx.scale(2.35, 2.35);
          ctx.translate(0, -4.9);
        }
        ctx.scale(0.049, 0.049);
        drawAnvilPaths(art.hammer);
        if (crusher) drawAnvilPaths(art.crusherHammer);
        if (shockwave) drawAnvilPaths(art.shockwaveHammer);
        ctx.restore();
      }

      function smith() {
        ctx.save();
        if (side < 0) ctx.scale(-1, 1);
        ctx.scale(0.0735, 0.046);
        ctx.translate(-310, -445);
        if (side) {
          drawAnvilPaths(art.profile);
          if (crusher) drawAnvilPaths(art.crusherProfile.concat(art.crusher));
          if (shockwave) drawAnvilPaths(art.shockwaveProfile.concat(art.shockwave));
        } else {
          drawAnvilPaths(art.body);
          if (rear) {
            anvilDetail("M219 310 256 289 365 288 406 313 428 435 405 568 363 606 251 604 210 565 196 433Z", "#42483b", "#1c211d", 11);
            anvilDetail("M230 313 253 298 387 450 370 472Z M382 312 359 298 223 452 241 472Z", "#755037", "#272a22", 6);
            anvilDetail("M211 455 408 454 414 483 209 485Z", "#352a22", "#1a1e1a", 7);
            anvilDetail("M240 485 382 483 407 612 381 644 251 642 220 607Z", "#503b2d", "#1b201c", 10);
            anvilDetail("M257 501 276 614 M349 499 372 615 M250 625 380 629", "none", "#98704e", 5);
            anvilDetail("M245 190 265 159 354 158 383 189 387 272 369 317 323 340 274 320 241 275Z", "#3b2e26", "#1b201c", 10);
            anvilDetail("M257 211 266 281 288 308 M282 208 293 298 312 323 M316 208 319 315 M347 207 340 298 327 321 M370 208 359 282", "none", "#765842", 6);
            anvilDetail("M237 203 241 167 266 140 357 136 389 166 394 203 369 215 257 216Z", "#3b413a", "#1c211e", 10);
            anvilDetail("M246 176 271 147 354 144 379 167 350 162 275 169Z", "#777a6d");
            anvilDetail("M238 193 280 181 355 178 394 191 391 210 353 199 280 202 241 213Z", "#67685c", "#242a25", 7);
            if (crusher || shockwave) {
              const trim = crusher ? "#d59b60" : "#8bdde7";
              anvilDetail("M211 455 408 454 410 463 211 464Z", trim);
              anvilDetail("M238 193 280 181 355 178 394 191 393 199 355 188 280 191 239 202Z", trim);
            }
          } else {
            drawAnvilPaths(art.front);
            drawAnvilPaths(art.embers.slice(0, 1));
            if (crusher) drawAnvilPaths(art.crusherFront.concat(art.crusher));
            if (shockwave) drawAnvilPaths(art.shockwaveFront.concat(art.shockwave));
          }
        }
        ctx.restore();
      }

      ctx.save();
      ctx.translate(tower.x, tower.y);
      if (pose.layer === "hammer") hammer();
      else if (pose.layer === "smith") smith();
      else if (pose.layer === "hands") {
        ctx.save();
        if (side < 0) ctx.scale(-1, 1);
        ctx.scale(0.0735, 0.046);
        ctx.translate(-310, -445);
        if (!side) drawAnvilPaths(art.hands);
        else drawAnvilPaths(art.profile.slice(-7, -1));
        ctx.restore();
      }
      ctx.restore();
    }

    function drawTwinFurnace(tower, pose) {
      const fourfold = tower.upgrade === "fourfold";
      const explosive = tower.upgrade === "explosive";
      const variant = fourfold ? "fourfold" : explosive ? "explosive" : "base";
      if (!furnaceSpriteCache.has(variant)) {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 192;
        const artContext = canvas.getContext("2d");
        if (!artContext) throw new Error("Could not create Twin-Furnace artwork canvas.");
        artContext.setTransform(0.4, 0, 0, 0.4, 40, 28.8);
        globalThis.TwinFurnaceArt[variant].forEach(([d, fill, stroke, width, opacity, x, y, cap, bounds]) => {
          let path = furnacePathCache.get(d);
          if (!path) {
            path = new Path2D(d);
            furnacePathCache.set(d, path);
          }
          artContext.save();
          artContext.translate(x, y);
          artContext.globalAlpha = opacity;
          if (fill !== "none") {
            if (bounds) {
              const [bx, by, bw, bh] = bounds;
              const name = fill.slice(5, -1);
              const styles = {
                stone: [0.85, ["#766052", "#49372e", "#291f1b"], [0, 0.48, 1]],
                iron: [1, ["#927867", "#5a4235", "#392a23", "#211b18"], [0, 0.27, 0.62, 1]],
                bronze: [1, ["#c59a68", "#895834", "#5e3826", "#33221b"], [0, 0.35, 0.7, 1]],
                fire: [0, ["#f6bf66", "#c05c32", "#582d25"], [0, 0.48, 1]],
              };
              const [dx, colors, stops] = styles[name];
              const gradient = artContext.createLinearGradient(bx, by, bx + bw * dx, by + bh);
              colors.forEach((color, i) => gradient.addColorStop(stops[i], color));
              artContext.fillStyle = gradient;
            } else artContext.fillStyle = fill;
            artContext.fill(path);
          }
          if (stroke) {
            artContext.strokeStyle = stroke;
            artContext.lineWidth = width;
            artContext.lineCap = cap || "butt";
            artContext.stroke(path);
          }
          artContext.restore();
        });
        furnaceSpriteCache.set(variant, canvas);
      }

      const mounts = fourfold ? [[-6.5, 3], [6.5, 3], [-6.5, -3.2], [6.5, -3.2]]
        : [[-5.5, 1.5], [5.5, 1.5]];
      const angles = mounts.map((_, index) => pose.angles[index] ?? pose.angles[0] ?? 0);
      function weapon(index, behindOverlay = false) {
        const [x, y] = mounts[index];
        ctx.save();
        ctx.translate(x, y);
        if (behindOverlay) {
          ctx.beginPath();
          ctx.arc(0, 0, fourfold ? 3.1 : explosive ? 3 : 2.5, 0, Math.PI * 2);
          ctx.clip();
          const cosine = Math.cos(angles[index]), sine = Math.sin(angles[index]);
          ctx.transform(cosine, sine, -sine, cosine, 0, 0);
        } else ctx.rotate(angles[index]);
        ctx.translate(index < pose.angles.length ? -(pose.recoil ?? 0) * 1.2 : 0, 0);
        const scale = fourfold ? 0.11 : explosive ? 0.145 : 0.1;
        ctx.scale(scale, scale);
        drawTowerPolygon([[-15, 2], [-10, -10], [3, -13], [12, -6], [28, -7],
          [32, -3], [32, 4], [12, 6], [6, 12], [-7, 12]], "#202c29", "#111d1b", 4);
        drawTowerPolygon([[0, -8], [13, -5], [25, -5], [25, 3], [12, 3],
          [5, 8], [-4, 8]], "#895834", "#d1ab70", 1.5);
        drawTowerPolygon([[25, -8], [34, -8], [34, 6], [25, 6]], "#34413b",
          fourfold ? "#8ecab2" : explosive ? "#e59a62" : "#c09a5e", 2);
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fillStyle = fourfold ? "#8bc4a7" : explosive ? "#d28a55" : "#8a7651";
        ctx.fill();
        ctx.strokeStyle = "#202c29";
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(tower.x, tower.y);
      mounts.forEach((_, index) => { if (Math.sin(angles[index]) < -0.001) weapon(index); });
      ctx.drawImage(furnaceSpriteCache.get(variant), -24, -24, 48, 48);
      if (fourfold) {
        [-1, 1].forEach(side => {
          drawTowerPolygon([[side * 9.5, -8.8], [side * 11.7, -13.1], [side * 14.2, -15.3],
            [side * 13.4, -10.6], [side * 14.4, -8.8], [side * 11.2, -5.8]],
          "#405f4d", "#1a2821", 0.8);
          ctx.strokeStyle = "#a3d8b8";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(side * 13.3, -13.6); ctx.lineTo(side * 11.7, -9.3);
          ctx.lineTo(side * 13.3, -9);
          ctx.stroke();
        });
        drawTowerPolygon([[-6, -12], [-6.6, -18], [-3.6, -15.4], [-2, -17.1],
          [0, -14.5], [2, -17.1], [3.6, -15.4], [6.6, -18],
          [6, -12], [0, -9.7]], "#486b53", "#1c2b22", 0.9);
        ctx.strokeStyle = "#b0dfbf";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-5.4, -16.4); ctx.lineTo(-3.3, -13.9); ctx.lineTo(-2, -15.3);
        ctx.lineTo(0, -12.8); ctx.lineTo(2, -15.3); ctx.lineTo(3.3, -13.9);
        ctx.lineTo(5.4, -16.4);
        ctx.stroke();
        mounts.forEach(([x, y]) => {
          ctx.beginPath();
          ctx.arc(x, y, 2.1, 0, Math.PI * 2);
          ctx.fillStyle = "#273b32";
          ctx.fill();
          ctx.strokeStyle = "#b3e4c6";
          ctx.lineWidth = 1.2;
          ctx.stroke();
        });
      } else if (explosive) {
        [-1, 1].forEach(side => {
          drawTowerPolygon([[side * 10, -9.5], [side * 12.5, -11.2], [side * 14.8, -7],
            [side * 14.2, 0.2], [side * 12.5, 2.1], [side * 10.1, 0.4]],
          "#4b3027", "#201c19", 0.9);
          ctx.strokeStyle = "#e2935b";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(side * 11.2, -7.5); ctx.lineTo(side * 13.7, -8.2);
          ctx.moveTo(side * 11.1, -3.6); ctx.lineTo(side * 13.5, -4.4);
          ctx.moveTo(side * 11.1, 0); ctx.lineTo(side * 13.2, -0.8);
          ctx.stroke();
        });
      }
      ctx.fillStyle = `rgba(255, 192, 98, ${0.1 + (Math.sin((pose.idle ?? 0) * 3) + 1) * 0.06})`;
      ctx.fillRect(-6.1, -3.6, 1, 1.2);
      ctx.fillRect(5.1, -3.6, 1, 1.2);
      mounts.forEach((_, index) => { if (Math.sin(angles[index]) < -0.001) weapon(index, true); });
      mounts.forEach((_, index) => { if (Math.sin(angles[index]) >= -0.001) weapon(index); });
      if (fourfold) {
        mounts.forEach(([x, y]) => {
          ctx.fillStyle = "#b5e1c4";
          ctx.fillRect(x - 0.7, y - 0.7, 1.4, 1.4);
          ctx.fillStyle = "#283a30";
          ctx.fillRect(x - 0.25, y - 0.25, 0.5, 0.5);
        });
      }
      ctx.restore();
    }

    const emberGradients = new Map();
    function emberColor(color, bounds) {
      if (!color.startsWith("url(")) return color;
      const key = `${color}:${bounds.join(",")}`;
      if (!emberGradients.has(key)) {
        const [x, y, w, h] = bounds;
        const name = color.slice(5, -1);
        const stops = {
          steel: [[0, "#7e8580"], [0.46, "#535d59"], [1, "#303a38"]],
          copper: [[0, "#d29552"], [0.48, "#94532e"], [1, "#503428"]],
          ember: [[0, "#ffe4a0"], [0.38, "#ff9c3d"], [1, "#b63f21"]],
        }[name];
        const gradient = ctx.createLinearGradient(x, y, x + (name === "ember" ? 0 : w * 0.8), y + h);
        stops.forEach(([position, stop]) => gradient.addColorStop(position, stop));
        emberGradients.set(key, gradient);
      }
      return emberGradients.get(key);
    }

    function drawEmberPaths(paths, upgrade) {
      ctx.lineJoin = "round";
      for (const [d, fill, stroke, width, bounds, cap] of paths) {
        let path = emberPathCache.get(d);
        if (!path) {
          path = new Path2D(d);
          emberPathCache.set(d, path);
        }
        if (fill !== "none") {
          const color = fill === "#ff9c3d" && upgrade === "forgefire" ? "#36a9dc"
            : fill === "#ff9c3d" && upgrade === "wildfire" ? "#d39bea" : fill;
          ctx.fillStyle = emberColor(color, bounds);
          ctx.fill(path);
        }
        if (stroke && stroke !== "none") {
          const color = stroke === "#f29a4c" && upgrade === "forgefire" ? "#a9efff"
            : stroke === "#f29a4c" && upgrade === "wildfire" ? "#e5b3fa" : stroke;
          ctx.strokeStyle = emberColor(color, bounds);
          ctx.lineWidth = width;
          ctx.lineCap = cap;
          ctx.stroke(path);
        }
      }
    }

    function drawEmberBrewer(tower, pose) {
      const art = globalThis.EmberBrewerArt;
      const dx = pose.facing == null ? 0 : Math.cos(pose.facing);
      const dy = pose.facing == null ? 1 : Math.sin(pose.facing);
      const side = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0;
      const rear = !side && dy < 0;
      const view = side ? "side" : rear ? "rear" : "front";

      if (emberVector) {
        ctx.save();
        if (pose.layer === "nozzle") ctx.rotate(-Math.PI / 2);
        if (side < 0) ctx.scale(-1, 1);
        ctx.scale(0.05, 0.05);
        if (pose.layer === "nozzle") {
          ctx.translate(-(side ? 315 : 410), -440);
          drawEmberPaths(side ? art.sideNozzle : art.frontNozzle, tower.upgrade);
        } else {
          ctx.translate(-220, -390);
          drawEmberPaths(art[view]);
          const suffix = view[0].toUpperCase() + view.slice(1);
          if (tower.upgrade === "forgefire") drawEmberPaths(art[`forge${suffix}`]);
          if (tower.upgrade === "wildfire") drawEmberPaths(art[`wild${suffix}`]);
        }
        ctx.restore();
        return;
      }

      function sprite(layer) {
        const variant = tower.upgrade || "";
        const direction = side || (rear ? -2 : 2);
        const key = `${layer}:${variant}:${direction}`;
        if (!emberSpriteCache.has(key)) {
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = 192;
          const spriteContext = canvas.getContext("2d");
          if (!spriteContext) throw new Error("Could not create Ember Brewer artwork canvas.");
          spriteContext.setTransform(4, 0, 0, 4, 96, 96);
          const facing = direction === -2 ? -Math.PI / 2 : direction === 2 ? Math.PI / 2
            : direction < 0 ? Math.PI : 0;
          createTowerGraphics(spriteContext, { emberVector: true }).drawTowerArt(
            "ember", { x: 0, y: 0, upgrade: variant },
            { angles: [0], facing, recoil: 0, idle: 0, layer });
          emberSpriteCache.set(key, canvas);
        }
        return emberSpriteCache.get(key);
      }

      const sway = pose.sway ?? pose.idle ?? 0;
      const tilt = sway * 0.14;
      const sin = Math.sin(tilt), cos = Math.cos(tilt);
      const pivotX = rear ? 0 : side ? side * 4.75 : 9.5;
      const pivotY = 2.5 - 9;
      ctx.save();
      ctx.translate(tower.x, tower.y);
      function nozzle() {
        ctx.save();
        ctx.translate(sway * 0.7 + cos * pivotX - sin * pivotY, 9 + sin * pivotX + cos * pivotY);
        ctx.rotate(pose.angles[0]);
        ctx.translate(-pose.recoil * 1.5, 0);
        ctx.drawImage(sprite("nozzle"), -24, -24, 48, 48);
        ctx.restore();
      }
      if (rear) nozzle();
      ctx.save();
      ctx.translate(0, 9);
      ctx.transform(cos, sin, -sin, cos, sway * 0.7, 0);
      ctx.translate(0, -9);
      ctx.drawImage(sprite("body"), -24, -24, 48, 48);
      ctx.restore();
      if (!rear) nozzle();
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
