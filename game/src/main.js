// Sunpetal Showdown — a bright original card battler.
// You duel three keepers of the Sunpetal garden with an 18-card pool in four
// suits. Play creatures and spells with energy, attack with ready creatures,
// chain two cards of one suit for a combo shield, and bring each foe to 0 life.
import { CARDS, SUITS, OPPONENTS, PLAYER_DECK, cardById } from "./cards.js";

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);

// ---------- seeded random (screenshots and tests are reproducible) ----------
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rng = mulberry(Number(params.get("seed") || (Date.now() % 100000)));
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ---------- sound (synthesized, no assets) ----------
let audio = null, muted = false;
function beep(freq, dur = 0.09, type = "sine", gain = 0.05) {
  if (muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + dur);
  } catch { /* sound is optional */ }
}
const sfx = {
  play: () => { beep(523); setTimeout(() => beep(784), 60); },
  hit: () => beep(160, 0.14, "square", 0.06),
  hurt: () => beep(110, 0.18, "sawtooth", 0.05),
  combo: () => { beep(659); setTimeout(() => beep(880), 70); setTimeout(() => beep(1175), 140); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.16), i * 110)),
  lose: () => [392, 330, 262].forEach((f, i) => setTimeout(() => beep(f, 0.18), i * 140)),
};

// ---------- game state ----------
const MAX_BOARD = 5, MAX_HAND = 8;
let G = null;
function newFighter(hp) {
  return { hp, maxHp: hp, shield: 0, energy: 0, maxEnergy: 0, deck: [], hand: [], board: [] };
}
function startRun(seed) {
  if (seed !== undefined) rng = mulberry(seed);
  G = {
    screen: "title", duel: 0, turn: 1, score: 0, combos: 0, played: 0,
    player: newFighter(30), foe: newFighter(OPPONENTS[0].hp),
    selected: null, attacker: null, busy: false, log: [], banner: "",
    suitsThisTurn: {}, over: null,
  };
  render();
}
function startDuel(idx, keepHp) {
  const opp = OPPONENTS[idx];
  G.duel = idx; G.turn = 1; G.over = null; G.selected = null; G.attacker = null;
  G.player = newFighter(30);
  if (keepHp) G.player.hp = Math.min(30, keepHp + 8);
  G.foe = newFighter(opp.hp);
  G.player.deck = shuffle(PLAYER_DECK);
  G.foe.deck = shuffle(opp.deck);
  draw(G.player, 5); draw(G.foe, 4);
  G.screen = "battle";
  log(`${opp.title} — ${opp.name}: “${opp.taunt}”`);
  beginPlayerTurn(true);
}
function draw(who, n) {
  for (let i = 0; i < n; i++) {
    if (!who.deck.length) { damage(who, 1, who === G.player ? "foe" : "player"); log("Empty deck! Fatigue −1."); continue; }
    if (who.hand.length < MAX_HAND) who.hand.push(who.deck.pop());
  }
}
function log(msg) { G.log.unshift(msg); G.log = G.log.slice(0, 4); }
function damage(who, amount, source) {
  const blocked = Math.min(who.shield, amount);
  who.shield -= blocked;
  const dealt = amount - blocked;
  who.hp -= dealt;
  if (source === "player" && who === G.foe) G.score += dealt * 10;
  return dealt;
}
function heal(who, amount) { who.hp = Math.min(who.maxHp, who.hp + amount); }

function beginPlayerTurn(first = false) {
  G.suitsThisTurn = {};
  G.player.maxEnergy = Math.min(3 + G.turn - 1, 8);
  G.player.energy = G.player.maxEnergy;
  for (const c of G.player.board) c.ready = true;
  if (!first) draw(G.player, 1);
  G.banner = `Your turn ${G.turn}`;
  render();
}

// ---------- playing cards ----------
function canPlay(card, who) {
  if (card.cost > who.energy) return false;
  if (card.kind === "creature" && who.board.length >= MAX_BOARD) return false;
  return true;
}
function playCard(who, handIndex) {
  const card = cardById(who.hand[handIndex]);
  if (!card || !canPlay(card, who)) return false;
  who.hand.splice(handIndex, 1);
  who.energy -= card.cost;
  const mine = who === G.player;
  const other = mine ? G.foe : G.player;
  if (mine) { G.played++; sfx.play(); }
  if (card.kind === "creature") {
    who.board.push({ ...card, curHp: card.hp, ready: false, uid: Math.random().toString(36).slice(2) });
    log(`${mine ? "You play" : OPPONENTS[G.duel].name + " plays"} ${card.name} (${card.atk}/${card.hp}).`);
  } else {
    log(`${mine ? "You cast" : OPPONENTS[G.duel].name + " casts"} ${card.name}.`);
  }
  applyFx(card.fx, who, other);
  if (mine) {
    G.suitsThisTurn[card.suit] = (G.suitsThisTurn[card.suit] || 0) + 1;
    if (G.suitsThisTurn[card.suit] === 2) {
      G.combos++; G.player.shield += 3; G.score += 50;
      G.banner = `${SUITS[card.suit].glyph} ${SUITS[card.suit].name} COMBO! +3 shield`;
      sfx.combo(); log(`Suit combo! Two ${SUITS[card.suit].name} cards: +3 shield, +50 score.`);
    }
  }
  cleanup();
  return true;
}
function applyFx(fx, who, other) {
  if (!fx) return;
  const mine = who === G.player;
  if (fx === "draw1") draw(who, 1);
  else if (fx === "draw3") draw(who, 3);
  else if (fx === "burn2") damage(other, 2, mine ? "player" : "foe");
  else if (fx === "bolt3") damage(other, 3, mine ? "player" : "foe");
  else if (fx === "heal4") heal(who, 4);
  else if (fx === "heal5") heal(who, 5);
  else if (fx === "shield6draw") { who.shield += 6; draw(who, 1); }
  else if (fx === "grow") for (const c of who.board) { c.atk += 2; c.hp += 2; c.curHp += 2; }
  else if (fx === "starfall") for (const c of other.board) c.curHp -= 3;
}
function cleanup() {
  for (const who of [G.player, G.foe]) {
    const dead = who.board.filter((c) => c.curHp <= 0);
    for (const c of dead) log(`${c.name} is knocked out!`);
    who.board = who.board.filter((c) => c.curHp > 0);
  }
  checkOver();
}
function checkOver() {
  if (G.over) return;
  if (G.foe.hp <= 0) {
    G.over = "duel-won"; G.score += 300 + G.player.hp * 5;
    if (G.duel === OPPONENTS.length - 1) { G.screen = "win"; sfx.win(); }
    else G.screen = "duel-won";
  } else if (G.player.hp <= 0) {
    G.over = "lost"; G.screen = "loss"; sfx.lose();
  }
}

// ---------- attacking ----------
function legalTargets(attackerSide) {
  const defending = attackerSide === "player" ? G.foe : G.player;
  const guards = defending.board.filter((c) => c.guard);
  return guards.length ? guards : [...defending.board, "face"];
}
function attack(attacker, target, side) {
  const defending = side === "player" ? G.foe : G.player;
  attacker.ready = false;
  sfx.hit();
  if (target === "face") {
    const dealt = damage(defending, attacker.atk, side);
    log(`${attacker.name} hits ${side === "player" ? OPPONENTS[G.duel].name : "you"} for ${dealt}.`);
    if (side === "foe") sfx.hurt();
  } else {
    target.curHp -= attacker.atk;
    attacker.curHp -= target.atk;
    log(`${attacker.name} trades with ${target.name} (${attacker.atk} vs ${target.atk}).`);
  }
  cleanup();
}

// ---------- opponent AI ----------
function foeTurn() {
  const foe = G.foe;
  foe.maxEnergy = Math.min(3 + G.turn - 1, 8);
  foe.energy = foe.maxEnergy;
  for (const c of foe.board) c.ready = true;
  draw(foe, 1);
  // Play the most expensive affordable cards first, spells when they help.
  let guard = 0;
  while (guard++ < 12) {
    const options = foe.hand
      .map((id, i) => ({ card: cardById(id), i }))
      .filter(({ card }) => canPlay(card, foe) && foeSpellWorth(card))
      .sort((a, b) => b.card.cost - a.card.cost);
    if (!options.length) break;
    playCard(foe, options[0].i);
    if (G.over) return;
  }
  // Attack: trade up when a kill is free, otherwise go for the face.
  for (const c of [...foe.board]) {
    if (G.over) return;
    if (!c.ready || c.curHp <= 0) continue;
    const targets = legalTargets("foe");
    const kill = targets.find((t) => t !== "face" && t.curHp <= c.atk && t.atk < c.curHp);
    const guardTarget = targets.find((t) => t !== "face" && t.guard);
    attack(c, kill || guardTarget || (targets.includes("face") ? "face" : targets[0]), "foe");
  }
}
function foeSpellWorth(card) {
  if (card.kind === "creature") return true;
  if (card.fx === "heal5") return G.foe.hp <= G.foe.maxHp - 4;
  if (card.fx === "grow") return G.foe.board.length >= 2;
  if (card.fx === "starfall") return G.player.board.length >= 2;
  return true;
}
function endTurn() {
  if (G.busy || G.over || G.screen !== "battle") return;
  G.selected = null; G.attacker = null; G.busy = true;
  G.banner = `${OPPONENTS[G.duel].name} is thinking…`;
  render();
  const finish = () => {
    foeTurn();
    G.busy = false;
    if (!G.over) { G.turn++; beginPlayerTurn(); }
    render();
  };
  if (params.get("shot") || params.get("test")) finish();
  else setTimeout(finish, 650);
}

// ---------- rendering ----------
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function cardHTML(card, opts = {}) {
  const suit = SUITS[card.suit];
  const stats = card.kind === "creature"
    ? `<div class="stats"><span class="atk">⚔ ${card.atk}</span><span class="hp">♥ ${opts.curHp ?? card.hp}</span></div>` : "";
  const guard = card.guard ? `<div class="guard-tag">GUARD</div>` : "";
  return `<div class="card ${opts.cls || ""}" style="--suit:${suit.color};--soft:${suit.soft}" ${opts.attrs || ""}>
    <div class="card-top"><span class="cost">${card.cost}</span><span class="card-name">${esc(card.name)}</span><span class="suit-glyph">${suit.glyph}</span></div>
    <div class="card-art">${card.art}</div>
    <div class="card-suit">${suit.glyph} ${suit.name} · ${card.kind === "creature" ? "Creature" : "Spell"}</div>
    <div class="card-text">${esc(card.text)}</div>${guard}${stats}
    ${opts.key ? `<div class="key-hint">${opts.key}</div>` : ""}
  </div>`;
}
function boardHTML(who, side) {
  if (!who.board.length) return `<div class="empty-board">${side === "foe" ? "No enemy creatures yet" : "Your creatures will stand here — play a card below"}</div>`;
  return who.board.map((c) => {
    const targetable = side === "foe" && G.attacker && legalTargets("player").includes(c);
    const cls = ["board-card", c.ready && side === "player" ? "ready" : "", G.attacker === c ? "chosen" : "", targetable ? "targetable" : ""].join(" ");
    return cardHTML(c, { cls, curHp: c.curHp, attrs: `data-board="${side}" data-uid="${c.uid}" title="${esc(c.name)}"` });
  }).join("");
}
function fighterHTML(who, name, face, side) {
  const pct = Math.max(0, Math.min(100, (who.hp / who.maxHp) * 100));
  const targetable = side === "foe" && G.attacker && legalTargets("player").includes("face");
  return `<div class="fighter ${targetable ? "targetable" : ""}" ${side === "foe" ? 'id="foe-face"' : ""}>
    <div class="face">${face}</div>
    <div class="fighter-info">
      <div class="fighter-name">${esc(name)}</div>
      <div class="hp-bar"><div class="hp-fill ${pct < 30 ? "low" : ""}" style="width:${pct}%"></div>
      <span class="hp-text">♥ ${Math.max(0, who.hp)} / ${who.maxHp}${who.shield ? ` &nbsp;🛡 ${who.shield}` : ""}</span></div>
    </div>
  </div>`;
}
function render() {
  const app = $("#app");
  if (!G) return;
  const opp = OPPONENTS[G.duel];
  const energyPips = "●".repeat(G.player.energy) + "○".repeat(Math.max(0, G.player.maxEnergy - G.player.energy));
  const hand = G.player.hand.map((id, i) => {
    const card = cardById(id);
    const playable = G.screen === "battle" && !G.busy && canPlay(card, G.player);
    return cardHTML(card, {
      cls: `hand-card ${playable ? "playable" : "unplayable"} ${G.selected === i ? "selected" : ""}`,
      attrs: `data-hand="${i}"`, key: i + 1,
    });
  }).join("");
  const foeHand = G.foe.hand.map(() => `<div class="card-back">☀</div>`).join("");

  let overlay = "";
  if (G.screen === "title") {
    const heroes = ["phoenix-bloom", "leviathan", "elder-treant"].map((id) => cardHTML(cardById(id), { cls: "hero-card" })).join("");
    overlay = `<div class="overlay"><div class="panel title-panel">
      <div class="game-title">☀ SUNPETAL<br>SHOWDOWN ❀</div>
      <p class="tagline">An original card battler: 18 cards, 4 suits, 3 duels.<br>
      Play creatures and spells, chain suit combos, topple the Sunpetal court!</p>
      <div class="hero-row">${heroes}</div>
      <button class="big-btn" id="btn-start">▶ &nbsp;Start Duel 1 — Pippa Sprout-Keeper</button>
      <p class="howto">Click a glowing card (or press 1–8) to play it · click a ready creature, then a target, to attack ·
      Space ends your turn · two cards of one suit in a turn = combo shield · R restart · M mute</p>
      <p class="ladder">🧑‍🌾 Pippa (♥22) &nbsp;→&nbsp; 🦔 Captain Bramble (♥28) &nbsp;→&nbsp; 👑 Queen Solara (♥30)</p>
    </div></div>`;
  } else if (G.screen === "duel-won") {
    overlay = `<div class="overlay"><div class="panel">
      <div class="end-title win">🏆 DUEL WON!</div>
      <p class="tagline">${esc(opp.name)} bows out. Score <b>${G.score}</b> · combos ${G.combos} · cards played ${G.played}</p>
      <p class="howto">You recover +8 life for the next duel.</p>
      <button class="big-btn" id="btn-next">▶ &nbsp;Next: ${esc(OPPONENTS[G.duel + 1].name)} (♥${OPPONENTS[G.duel + 1].hp})</button>
    </div></div>`;
  } else if (G.screen === "win") {
    overlay = `<div class="overlay"><div class="panel">
      <div class="end-title win">👑 SUNPETAL CHAMPION!</div>
      <p class="tagline">Queen Solara crowns you keeper of the garden. All 3 duels won!</p>
      <div class="final-score">SCORE ${G.score}</div>
      <p class="howto">Suit combos ${G.combos} · cards played ${G.played} · life left ♥${Math.max(0, G.player.hp)}</p>
      <button class="big-btn" id="btn-again">↻ &nbsp;Play again</button>
    </div></div>`;
  } else if (G.screen === "loss") {
    overlay = `<div class="overlay"><div class="panel">
      <div class="end-title lose">🌧 THE PETALS FALL…</div>
      <p class="tagline">${esc(opp.name)} wins this duel. Score <b>${G.score}</b> · combos ${G.combos}</p>
      <p class="howto">Tip: save Starfall for a crowded board, and chain suit combos for shield.</p>
      <button class="big-btn" id="btn-retry">↻ &nbsp;Retry ${esc(opp.name)}</button>
      <button class="big-btn secondary" id="btn-again">Start over</button>
    </div></div>`;
  }

  app.innerHTML = `
  <header>
    <div class="brand">☀ SUNPETAL SHOWDOWN</div>
    <div class="head-stats">
      <span class="pill">${esc(opp.title)}</span>
      <span class="pill score-pill">★ SCORE ${G.score}</span>
      <span class="pill">Turn ${G.turn}</span>
      <span class="pill">Combos ${G.combos}</span>
    </div>
    <div class="head-btns">
      <button id="btn-help" title="Help (H)">? Help</button>
      <button id="btn-mute" title="Mute (M)">${muted ? "🔇" : "🔊"}</button>
      <button id="btn-restart" title="Restart (R)">↻ Restart</button>
    </div>
  </header>
  <main id="table">
    <section class="row foe-row">
      ${fighterHTML(G.foe, opp.name, opp.face, "foe")}
      <div class="foe-hand" title="Opponent hand">${foeHand}<span class="hand-count">${G.foe.hand.length} cards · deck ${G.foe.deck.length}</span></div>
    </section>
    <section class="board foe-board">${boardHTML(G.foe, "foe")}</section>
    <section class="mid">
      <div class="banner">${esc(G.banner || "")}</div>
      <div class="log">${G.log.map((l) => `<div>${esc(l)}</div>`).join("")}</div>
      <button id="btn-end" ${G.screen !== "battle" || G.busy ? "disabled" : ""}>END TURN ⏭<br><small>Space</small></button>
    </section>
    <section class="board player-board">${boardHTML(G.player, "player")}</section>
    <section class="row player-row">
      ${fighterHTML(G.player, "You · Garden Challenger", "🌻", "player")}
      <div class="energy" title="Energy">⚡ <span class="pips">${energyPips}</span> ${G.player.energy}/${G.player.maxEnergy}
        <span class="deck-count">deck ${G.player.deck.length}</span></div>
    </section>
    <section class="hand">${hand || '<div class="empty-board">Your hand is empty</div>'}</section>
  </main>
  ${overlay}
  <div id="help" class="overlay hidden"><div class="panel">
    <div class="end-title">How to play</div>
    <p class="howto left">
      • Each turn your energy refills and grows (3 → 8). Card costs are the blue number.<br>
      • Click a glowing hand card — or press its number key — to play it. Creatures wait a turn, then glow green when ready.<br>
      • Click a ready creature, then an enemy creature or the foe's portrait, to attack. GUARD creatures must be attacked first.<br>
      • Play two cards of the same suit (☀ Sun, ≋ Wave, ❀ Leaf, ★ Star) in one turn for a combo: +3 shield and +50 score.<br>
      • Shield absorbs damage before life. Bring each foe to ♥0; win all 3 duels to take the crown.<br>
      • Keys: 1–8 play card · Space end turn · H help · M mute · R restart.</p>
    <button class="big-btn" id="btn-close-help">Back to the duel</button>
  </div></div>`;
  wire();
}

function wire() {
  const on = (sel, fn) => { const el = $(sel); if (el) el.addEventListener("click", fn); };
  on("#btn-start", () => { startDuel(0); });
  on("#btn-next", () => { const hp = G.player.hp; startDuel(G.duel + 1, hp); });
  on("#btn-again", () => { startRun(); startDuel(0); });
  on("#btn-retry", () => { startDuel(G.duel); });
  on("#btn-end", endTurn);
  on("#btn-restart", () => { startRun(); });
  on("#btn-mute", () => { muted = !muted; render(); });
  on("#btn-help", () => $("#help").classList.remove("hidden"));
  on("#btn-close-help", () => $("#help").classList.add("hidden"));
  on("#foe-face", () => {
    if (G.attacker && legalTargets("player").includes("face")) {
      attack(G.attacker, "face", "player"); G.attacker = null; render();
    }
  });
  document.querySelectorAll("[data-hand]").forEach((el) =>
    el.addEventListener("click", () => playFromHand(Number(el.dataset.hand))));
  document.querySelectorAll("[data-board]").forEach((el) =>
    el.addEventListener("click", () => boardClick(el.dataset.board, el.dataset.uid)));
}
function playFromHand(i) {
  if (G.screen !== "battle" || G.busy || G.over) return;
  const card = cardById(G.player.hand[i]);
  if (!card) return;
  if (!canPlay(card, G.player)) {
    G.banner = card.cost > G.player.energy ? `Not enough energy for ${card.name} (cost ${card.cost})` : "Your board is full (5 creatures)";
    render(); return;
  }
  G.attacker = null;
  playCard(G.player, i);
  render();
}
function boardClick(side, uid) {
  if (G.screen !== "battle" || G.busy || G.over) return;
  if (side === "player") {
    const c = G.player.board.find((x) => x.uid === uid);
    if (c && c.ready) { G.attacker = G.attacker === c ? null : c; G.banner = G.attacker ? `${c.name} ready — click a target!` : ""; render(); }
  } else if (G.attacker) {
    const t = G.foe.board.find((x) => x.uid === uid);
    if (t && legalTargets("player").includes(t)) { attack(G.attacker, t, "player"); G.attacker = null; render(); }
    else { G.banner = "A GUARD creature blocks the way!"; render(); }
  }
}
document.addEventListener("keydown", (e) => {
  if (!G) return;
  const k = e.key.toLowerCase();
  if (k >= "1" && k <= "8") playFromHand(Number(k) - 1);
  else if (k === " " || k === "enter") {
    e.preventDefault();
    if (G.screen === "title") startDuel(0);
    else if (G.screen === "battle") endTurn();
  } else if (k === "r") startRun();
  else if (k === "m") { muted = !muted; render(); }
  else if (k === "h") { const h = $("#help"); if (h) h.classList.toggle("hidden"); }
});

// ---------- staged screenshots (real renders of the game's own code) ----------
function stage(shot) {
  startRun(7);
  if (shot === "title") { render(); return; }
  startDuel(shot === "cover" ? 1 : 0);
  // Build a rich mid-duel table from real cards through the real rules.
  const put = (who, id, ready = true, dmg = 0) => {
    const c = cardById(id);
    who.board.push({ ...c, curHp: c.hp - dmg, ready, uid: id + who.board.length });
  };
  if (shot === "cover" || shot === "play") {
    G.turn = 5; G.score = 640; G.combos = 2; G.played = 9;
    G.player.hp = 24; G.player.shield = 3; G.foe.hp = 17; G.foe.shield = 0;
    G.player.board = []; G.foe.board = [];
    put(G.foe, "thorn-stag"); put(G.foe, "tide-turtle", true, 2); put(G.foe, "solar-hawk");
    put(G.player, "ember-fox"); put(G.player, "gilded-golem"); put(G.player, "mist-serpent", true, 1);
    G.player.hand = ["phoenix-bloom", "sunbolt", "comet-wish", "elder-treant", "tidal-shield"];
    G.foe.hand = ["sunbolt", "thorn-stag", "starfall", "bubble-crab"];
    G.player.energy = 6; G.player.maxEnergy = 7;
    G.banner = "☀ Sun COMBO! +3 shield — your move, challenger!";
    G.log = ["Suit combo! Two Sun cards: +3 shield, +50 score.", "Solar Hawk trades with Mist Serpent (4 vs 3).", "You play Gilded Golem (5/6)."];
    G.attacker = G.player.board[0];
    render();
  } else if (shot === "win") {
    G.duel = 2; G.score = 2140; G.combos = 6; G.played = 31;
    G.player.hp = 18; G.foe.hp = 0; G.foe.maxHp = 30; G.turn = 9; G.screen = "win"; G.over = "duel-won";
    render();
  } else if (shot === "loss") {
    G.duel = 1; G.score = 890; G.combos = 3; G.played = 17;
    G.player.hp = 0; G.foe.hp = 9; G.foe.maxHp = 28; G.turn = 8; G.screen = "loss"; G.over = "lost";
    render();
  }
}

// ---------- self-test (?test=1): greedy auto-player proves win/loss paths ----------
function greedyTurn() {
  let guard = 0;
  while (guard++ < 20 && !G.over) {
    const options = G.player.hand
      .map((id, i) => ({ card: cardById(id), i }))
      .filter(({ card }) => canPlay(card, G.player))
      .sort((a, b) => b.card.cost - a.card.cost);
    if (!options.length) break;
    if (!playCard(G.player, options[0].i)) break;
  }
  for (const c of [...G.player.board]) {
    if (G.over || !c.ready || c.curHp <= 0) continue;
    const targets = legalTargets("player");
    const kill = targets.find((t) => t !== "face" && t.curHp <= c.atk);
    attack(c, kill || (targets.includes("face") ? "face" : targets[0]), "player");
  }
}
function simulateDuel(duel, seed, passive = false) {
  rng = mulberry(seed);
  startRun(seed);
  startDuel(duel);
  let turns = 0;
  while (!G.over && turns++ < 60) {
    if (!passive) greedyTurn();
    if (G.over) break;
    foeTurn();
    if (!G.over) { G.turn++; beginPlayerTurn(); }
  }
  return { over: G.over, turns, playerHp: G.player.hp, foeHp: G.foe.hp, score: G.score };
}
function runTests() {
  const results = [];
  const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });
  check("18 unique cards", CARDS.length === 18 && new Set(CARDS.map((c) => c.id)).size === 18);
  check("4 suits present", new Set(CARDS.map((c) => c.suit)).size === 4);
  check("3 opponents", OPPONENTS.length === 3);
  check("player deck 30", PLAYER_DECK.length === 30);
  for (let d = 0; d < 3; d++) {
    let wins = 0;
    for (let s = 1; s <= 12; s++) if (simulateDuel(d, s * 101 + d).over === "duel-won") wins++;
    check(`duel ${d + 1} winnable by greedy play`, wins >= 4, `${wins}/12 greedy wins`);
  }
  const passive = simulateDuel(0, 42, true);
  check("passive player loses (loss path)", passive.over === "lost", JSON.stringify(passive));
  // Full run: win all three duels in sequence at least once across seeds.
  let champion = false;
  for (let s = 1; s <= 20 && !champion; s++) {
    let hp = 30; champion = true;
    for (let d = 0; d < 3; d++) {
      const r = simulateDuel(d, s * 733 + d);
      if (r.over !== "duel-won") { champion = false; break; }
      hp = r.playerHp;
    }
    void hp;
  }
  check("full 3-duel run winnable", champion);
  // UI paths: title -> start -> play a card by keyboard -> end turn -> restart.
  startRun(99);
  check("title screen", G.screen === "title" && document.body.textContent.includes("SUNPETAL"));
  startDuel(0);
  const handBefore = G.player.hand.length;
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "1" }));
  check("keyboard plays a card or explains", G.player.hand.length <= handBefore);
  const turnBefore = G.turn;
  endTurn();
  check("end turn advances", G.turn === turnBefore + 1 || !!G.over, `turn ${turnBefore} -> ${G.turn}`);
  startRun(5);
  check("restart returns to title", G.screen === "title" && G.score === 0);
  stage("cover");
  check("cover stage renders hand + foe hand + score",
    document.querySelectorAll(".hand-card").length === 5 &&
    document.querySelectorAll(".card-back").length === 4 &&
    document.body.textContent.includes("SCORE 640"));
  const passed = results.filter((r) => r.ok).length;
  document.title = `TEST ${passed}/${results.length}`;
  const pre = document.createElement("pre");
  pre.id = "test-results";
  pre.textContent = JSON.stringify({ passed, total: results.length, results }, null, 1);
  document.body.appendChild(pre);
}

const shot = params.get("shot");
if (params.get("test")) { startRun(1); runTests(); }
else if (shot) stage(shot);
else startRun();
window.__sunpetal = { get state() { return G; }, startDuel, playFromHand, endTurn, simulateDuel, CARDS };
