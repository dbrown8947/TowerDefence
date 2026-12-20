"use strict";

(() => {
  globalThis.createProjectileGraphics = (ctx) => {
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
          ctx.fillStyle = projectile.upgrade === "forgefire" ? "#36a9dc"
            : projectile.upgrade === "wildfire" ? "#b777bc" : "#f08038";
          ctx.fillRect(-3, -3, 7, 6);
          ctx.fillStyle = projectile.upgrade === "forgefire" ? "#e5ffff"
            : projectile.upgrade === "wildfire" ? "#f4d0e9" : "#ffd16b";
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

    return { drawProjectiles };
  };
})();
