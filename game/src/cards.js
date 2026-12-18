// Sunpetal Showdown — the card pool. 18 original cards in four suits:
// Sun (burst damage), Wave (shield and card draw), Leaf (healing and growth),
// Star (draw and big finishers). Every card shows its cost, suit and numbers.
export const SUITS = {
  sun:  { name: "Sun",  glyph: "☀", color: "#e8590c", soft: "#ffe8cc" },
  wave: { name: "Wave", glyph: "≋", color: "#1971c2", soft: "#d0ebff" },
  leaf: { name: "Leaf", glyph: "❀", color: "#2b8a3e", soft: "#d3f9d8" },
  star: { name: "Star", glyph: "★", color: "#862e9c", soft: "#f3d9fa" },
};

// kind: "creature" (stays on the board, attacks) or "spell" (one-shot effect).
// fx tags the engine resolves when the card is played.
export const CARDS = [
  { id: "sprout-imp",    name: "Sprout Imp",    suit: "leaf", cost: 1, kind: "creature", atk: 2, hp: 2, art: "🌱", text: "A cheerful first sprout." },
  { id: "bubble-crab",   name: "Bubble Crab",   suit: "wave", cost: 1, kind: "creature", atk: 1, hp: 4, art: "🦀", text: "Guard: foes must attack it first.", guard: true },
  { id: "ember-fox",     name: "Ember Fox",     suit: "sun",  cost: 2, kind: "creature", atk: 3, hp: 2, art: "🦊", text: "Quick paws, hot tail." },
  { id: "tide-turtle",   name: "Tide Turtle",   suit: "wave", cost: 2, kind: "creature", atk: 2, hp: 5, art: "🐢", text: "Guard: foes must attack it first.", guard: true },
  { id: "star-pup",      name: "Comet Cat",      suit: "star", cost: 2, kind: "creature", atk: 2, hp: 3, art: "🐱", text: "On play: draw a card.", fx: "draw1" },
  { id: "thorn-stag",    name: "Thorn Stag",    suit: "leaf", cost: 3, kind: "creature", atk: 4, hp: 4, art: "🦌", text: "Antlers like rose thorns." },
  { id: "solar-hawk",    name: "Solar Hawk",    suit: "sun",  cost: 3, kind: "creature", atk: 4, hp: 3, art: "🦅", text: "Dives out of the noon glare." },
  { id: "mist-serpent",  name: "Mist Serpent",  suit: "wave", cost: 3, kind: "creature", atk: 3, hp: 5, art: "🐍", text: "Coils in the harbour fog." },
  { id: "gilded-golem",  name: "Gilded Golem",  suit: "star", cost: 4, kind: "creature", atk: 5, hp: 6, art: "🗿", text: "Guard: foes must attack it first.", guard: true },
  { id: "phoenix-bloom", name: "Phoenix Bloom", suit: "sun",  cost: 4, kind: "creature", atk: 5, hp: 4, art: "🔥", text: "On play: deal 2 to the foe.", fx: "burn2" },
  { id: "elder-treant",  name: "Elder Treant",  suit: "leaf", cost: 5, kind: "creature", atk: 6, hp: 8, art: "🌳", text: "On play: heal 4.", fx: "heal4" },
  { id: "leviathan",     name: "Leviathan",     suit: "wave", cost: 5, kind: "creature", atk: 7, hp: 7, art: "🐋", text: "The tide itself, arriving." },
  { id: "sunbolt",       name: "Sunbolt",       suit: "sun",  cost: 1, kind: "spell", art: "⚡", text: "Deal 3 damage to the foe.", fx: "bolt3" },
  { id: "petal-mend",    name: "Petal Mend",    suit: "leaf", cost: 1, kind: "spell", art: "🌸", text: "Heal 5.", fx: "heal5" },
  { id: "tidal-shield",  name: "Tidal Shield",  suit: "wave", cost: 2, kind: "spell", art: "🛡", text: "Gain 6 shield. Draw a card.", fx: "shield6draw" },
  { id: "comet-wish",    name: "Comet Wish",    suit: "star", cost: 2, kind: "spell", art: "☄", text: "Draw 3 cards.", fx: "draw3" },
  { id: "wild-growth",   name: "Wild Growth",   suit: "leaf", cost: 2, kind: "spell", art: "🌿", text: "Your creatures get +2/+2.", fx: "grow" },
  { id: "starfall",      name: "Starfall",      suit: "star", cost: 3, kind: "spell", art: "✨", text: "Deal 3 to every enemy creature.", fx: "starfall" },
];

export const cardById = (id) => CARDS.find((c) => c.id === id);

// The player's 30-card deck: two copies of the early cards, one of the finishers.
export const PLAYER_DECK = [
  "sprout-imp", "sprout-imp", "bubble-crab", "bubble-crab", "ember-fox", "ember-fox",
  "tide-turtle", "tide-turtle", "star-pup", "star-pup", "thorn-stag", "thorn-stag",
  "solar-hawk", "solar-hawk", "mist-serpent", "mist-serpent", "gilded-golem",
  "phoenix-bloom", "elder-treant", "leviathan",
  "sunbolt", "sunbolt", "petal-mend", "petal-mend", "tidal-shield", "tidal-shield",
  "comet-wish", "comet-wish", "wild-growth", "starfall",
];

// Three opponents in a ladder. Each has its own deck flavour and life total.
export const OPPONENTS = [
  {
    name: "Pippa Sprout-Keeper", face: "🧑‍🌾", hp: 22, title: "Duel 1 · The Garden Gate",
    taunt: "Mind the seedlings, challenger!",
    deck: ["sprout-imp", "sprout-imp", "bubble-crab", "ember-fox", "tide-turtle", "star-pup",
      "thorn-stag", "solar-hawk", "mist-serpent", "sunbolt", "petal-mend", "tidal-shield",
      "sprout-imp", "ember-fox", "thorn-stag", "solar-hawk", "mist-serpent", "sunbolt",
      "tide-turtle", "star-pup", "bubble-crab", "petal-mend", "wild-growth", "gilded-golem"],
  },
  {
    name: "Captain Bramble", face: "🦔", hp: 28, title: "Duel 2 · The Harbour Wall",
    taunt: "My thorns have sunk bigger boats.",
    deck: ["bubble-crab", "bubble-crab", "ember-fox", "ember-fox", "tide-turtle", "tide-turtle",
      "thorn-stag", "thorn-stag", "solar-hawk", "mist-serpent", "mist-serpent", "star-pup",
      "gilded-golem", "phoenix-bloom", "sunbolt", "sunbolt", "tidal-shield", "starfall",
      "ember-fox", "thorn-stag", "solar-hawk", "mist-serpent", "comet-wish", "elder-treant"],
  },
  {
    name: "Queen Solara", face: "👑", hp: 30, title: "Duel 3 · The Sunpetal Throne",
    taunt: "The crown of petals is not given. It is won.",
    deck: ["ember-fox", "ember-fox", "solar-hawk", "solar-hawk", "thorn-stag", "mist-serpent",
      "gilded-golem", "bubble-crab", "phoenix-bloom", "sprout-imp", "elder-treant",
      "leviathan", "sunbolt", "petal-mend", "starfall", "tidal-shield", "tidal-shield", "comet-wish",
      "tide-turtle", "star-pup", "thorn-stag", "mist-serpent", "wild-growth", "petal-mend"],
  },
];
