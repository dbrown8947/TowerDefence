"use strict";

(() => {
  const { towers, towerUpgrades, maps, goblinPalette } = globalThis.TowerDefenceDefinitions;
  const gallery = document.querySelector("#tower-gallery");
  const navigation = document.querySelector("#tower-navigation");
  const mapNavigation = document.querySelector("#map-navigation");
  const mapGallery = document.querySelector("#map-gallery");
  const status = document.querySelector("#gallery-status");
  const facings = [
    { name: "Up", angle: -Math.PI / 2 },
    { name: "Down", angle: Math.PI / 2 },
    { name: "Left", angle: Math.PI },
    { name: "Right", angle: 0 },
  ];
  const size = 240;
  const scale = 4;

  maps.forEach((map, index) => {
    const link = document.createElement("a");
    link.href = `#map-${index}`;
    link.textContent = `${map.name} map`;
    mapNavigation.append(link);
  });
  Object.entries(towers).forEach(([type, definition]) => {
    const link = document.createElement("a");
    link.href = `#tower-${type}`;
    link.textContent = definition.name;
    navigation.append(link);
  });

  function artFigure(label, facingName, draw) {
    const figure = document.createElement("figure");
    const canvas = document.createElement("canvas");
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", label);
    canvas.textContent = label;
    canvas.dataset.facing = facingName.toLowerCase();
    const resolution = window.devicePixelRatio || 1;
    canvas.width = canvas.height = Math.round(size * resolution);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error(`Could not create gallery canvas for ${label}.`);
    ctx.setTransform(canvas.width / size * scale, 0, 0, canvas.height / size * scale,
      canvas.width / 2, canvas.height / 2);
    draw(ctx, canvas);
    const caption = document.createElement("figcaption");
    caption.textContent = facingName;
    figure.append(canvas, caption);
    return figure;
  }

  function renderTowers() {
    const content = document.createDocumentFragment();
    let variantCount = 0;
    for (const [type, definition] of Object.entries(towers)) {
      const section = document.createElement("section");
      section.className = "tower-section";
      section.id = `tower-${type}`;
      const heading = document.createElement("h2");
      heading.textContent = definition.name;
      const typeLabel = document.createElement("span");
      typeLabel.className = "tower-type";
      typeLabel.textContent = `Tower type: ${type}`;
      section.append(heading, typeLabel);
      const variants = [[null, definition], ...Object.entries(towerUpgrades[type] ?? {})];
      for (const [upgrade, variantDefinition] of variants) {
        variantCount += 1;
        const article = document.createElement("article");
        article.className = "variant";
        article.dataset.tower = type;
        article.dataset.upgrade = upgrade ?? "base";
        const variantHeading = document.createElement("div");
        variantHeading.className = "variant-heading";
        const name = document.createElement("h3");
        name.textContent = variantDefinition.name;
        const kind = document.createElement("span");
        kind.className = "variant-kind";
        kind.textContent = upgrade ? `Upgrade: ${upgrade}` : "Base";
        variantHeading.append(name, kind);
        article.append(variantHeading);
        const views = document.createElement("div");
        views.className = "views";
        for (const { name: facingName, angle } of facings) {
          const label = `${variantDefinition.name} - ${facingName}`;
          views.append(artFigure(label, facingName, ctx => {
            // Select the updated Warden until the game's renderer unifies all maps.
            const { drawTowerShadow, drawTowerArt } = createTowerGraphics(ctx, { grassland: true });
            const tower = { type, x: 0, y: 0, upgrade };
            drawTowerShadow(0, 0, type === "wide" ? 14 : type === "tall" ? 11 : 12);
            drawTowerArt(type, tower, { angles: [angle, angle], facing: angle, recoil: 0, idle: 0 });
          }));
        }
        article.append(views);
        section.append(article);
      }
      content.append(section);
    }
    gallery.replaceChildren(content);
    status.textContent = `${Object.keys(towers).length} towers / ${variantCount} variants / ${variantCount * facings.length} tower views / ${maps.length} maps`;
  }

  function renderMaps() {
    maps.forEach((map, index) => {
      const figure = document.createElement("figure");
      figure.className = "map-art";
      figure.id = `map-${index}`;
      const caption = document.createElement("figcaption");
      caption.textContent = `${map.name} - clean map`;
      const canvas = document.createElement("canvas");
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", `${map.name} terrain and roads`);
      canvas.textContent = `${map.name} terrain and roads`;
      const resolution = window.devicePixelRatio || 1;
      canvas.width = Math.round(map.width * resolution);
      canvas.height = Math.round(map.height * resolution);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error(`Could not create gallery canvas for ${map.name}.`);
      ctx.setTransform(canvas.width / map.width, 0, 0, canvas.height / map.height, 0, 0);
      const graphics = createMapGraphics({ ctx, ...map });
      graphics.setResolution(resolution);
      graphics.drawBackground();
      figure.append(caption, canvas);
      mapGallery.append(figure);
    });
  }

  function renderGoblins() {
    const gallery = document.querySelector("#goblin-gallery");
    const levels = Math.max(3, goblinPalette.length + 2);
    document.querySelector("#goblin-description").textContent =
      `Levels 1-${levels} cover every palette color and armor tier. Armor caps at tier 3; colors repeat every ${goblinPalette.length} levels. Static walking poses at 4x board scale, without health bars.`;
    for (let level = 1; level <= levels; level += 1) {
      const article = document.createElement("article");
      article.className = "variant";
      article.dataset.level = String(level);
      const heading = document.createElement("h3");
      heading.textContent = `Goblin level ${level} / Armor tier ${Math.min(level, 3)}`;
      const views = document.createElement("div");
      views.className = "views";
      for (const { name: facingName, angle } of facings) {
        const label = `Goblin level ${level} - ${facingName}`;
        views.append(artFigure(label, facingName, ctx => {
          const path = [{ x: 0, y: 0 }, { x: Math.cos(angle) * 100, y: Math.sin(angle) * 100 }];
          const { drawEnemy } = createGoblinGraphics({ ctx, path, goblinPalette, showHealthBars: false });
          drawEnemy({ level, radius: 11 + Math.min(level, 3), distance: 0, hp: 10, maxHp: 10 },
            () => ({ x: 0, y: 0 }));
        }));
      }
      article.append(heading, views);
      gallery.append(article);
    }
  }

  try {
    renderTowers();
    renderMaps();
    renderGoblins();
  } catch (error) {
    status.textContent = `Artwork rendering failed: ${error.message}`;
    throw error;
  }
})();
