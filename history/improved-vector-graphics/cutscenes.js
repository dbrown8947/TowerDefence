"use strict";

window.TowerDefenceCutscenes = Object.freeze({
  opening: {
    title: "The Warning",
    setting: "Grassland · The road to Cinderforge",
    beats: [
      [null, "A horn sounds over the grasslands. Goblins gather beyond the distant gate.", "opening.goblins"],
      ["Scout", "Captain! Goblins on the road!", "opening.scout-warning"],
      ["Captain", "Again? What's got them marching this time?", "opening.captain-question"],
      ["Scout", "They're heading for Cinderforge.", "opening.scout-forge"],
      ["Smith", "If they reach the forge, they'll turn its fires against every hold in the valley.", "opening.smith-warning"],
      ["Captain", "Then we stop them here. Dwarves, hold the road!", "opening.captain-rally"],
    ],
  },
  stonehold: {
    title: "Into Stonehold",
    setting: "Grassland · The mountain road",
    beats: [
      [null, "The last goblin flees. A second horn echoes from the mountains.", "stonehold.goblins"],
      ["Scout", "More of them! They've taken the road through Stonehold.", "stonehold.scout-road"],
      ["Smith", "That road leads straight to Cinderforge.", "stonehold.smith-forge"],
      ["Captain", "Then we'd best get there first. Pack the tools, bring the hammers, and leave the grass to the sheep!", "stonehold.captain-march"],
      [null, "The dwarves prepare to march toward the stone gates."],
    ],
  },
  forge: {
    title: "The Forge Road",
    setting: "Stonehold · The mountain pass",
    beats: [
      [null, "Stonehold's gates shut behind the retreating goblins. A red glow flickers beyond the mountain pass.", "forge.goblins"],
      ["Scout", "Cinderforge is just ahead. The goblins are already at its gates.", "forge.scout-gates"],
      ["Smith", "Those fires are burning far too high.", "forge.smith-fires"],
      ["Captain", "Then let's cool their enthusiasm. To the forge!", "forge.captain-forge"],
      [null, "The dwarves prepare to enter the smoke-filled pass."],
    ],
  },
  victory: {
    title: "Cinderforge Secure",
    setting: "Cinderforge · The forge gates",
    beats: [
      [null, "The last goblin runs. The dwarves seal the forge gates, and the flames settle to a steady glow.", "victory.goblins"],
      ["Scout", "The road is clear, Captain.", "victory.scout-clear"],
      ["Smith", "And the forge is ours. It'll be making good steel again by morning.", "victory.smith-steel"],
      ["Captain", "Splendid. Tonight we celebrate!", "victory.captain-celebrate"],
      ["Smith", "After we put the tools away.", "victory.smith-tools"],
      ["Captain", "...After we put the tools away.", "victory.captain-tools"],
      [null, "The dwarves cheer as the gates close."],
    ],
  },
  defeat: {
    title: "The Road Is Lost",
    setting: "The retreat",
    beats: [
      [null, "The gate gives way. The dwarves retreat as goblins pour down the road.", "defeat.goblins"],
      ["Scout", "We can't hold them, Captain!", "defeat.scout-retreat"],
      ["Captain", "Fall back! Every dwarf out, now!", "defeat.captain-retreat"],
      [null, "The dwarves regroup at a safe distance."],
      ["Smith", "We've lost the road.", "defeat.smith-loss"],
      ["Captain", "Aye. But we're still here. We'll rebuild, and next time we'll be ready.", "defeat.captain-rebuild"],
      [null, "A hammer rings against an anvil. The screen fades to the retry option."],
    ],
  },
});
