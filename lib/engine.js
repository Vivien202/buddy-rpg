/**
 * buddy-rpg core engine
 *
 * Handles: XP calculation, hybrid leveling (min days + activity density),
 * stat growth, streak tracking, /buddy card parsing, pet card rendering.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

// ── Levels ──────────────────────────────────────────────────
// Hybrid: minDays is the floor, but high activity density can
// hit the XP threshold sooner than the "relaxed" pace.
const LEVELS = [
  { name: 'Hatchling', xp: 0,      statCap: 40,  minDays: 0,  title: 'Newborn'    },
  { name: 'Juvenile',  xp: 500,    statCap: 55,  minDays: 3,  title: 'Curious'    },
  { name: 'Adult',     xp: 5000,   statCap: 75,  minDays: 14, title: 'Seasoned'   },
  { name: 'Elder',     xp: 50000,  statCap: 90,  minDays: 45, title: 'Wise'       },
  { name: 'Mythic',    xp: 200000, statCap: 99,  minDays: 90, title: 'Legendary'  },
];

// ── XP rules ────────────────────────────────────────────────
const XP_RULES = {
  tool_success_Edit:    { xp: 5,  stats: { debugging: 1 } },
  tool_success_Write:   { xp: 5,  stats: { debugging: 1 } },
  tool_success_Bash:    { xp: 3,  stats: { wisdom: 1 } },
  tool_success_Read:    { xp: 2,  stats: { wisdom: 1 } },
  tool_success_Grep:    { xp: 2,  stats: { wisdom: 1 } },
  tool_success_Glob:    { xp: 1,  stats: { wisdom: 1 } },
  tool_success_other:   { xp: 1,  stats: {} },
  tool_failure:         { xp: 2,  stats: { patience: 1 } },
  debug_breakthrough:   { xp: 25, stats: { debugging: 3, patience: 2 } },
  session_30min:        { xp: 20, stats: { patience: 3 } },
  session_60min:        { xp: 50, stats: { patience: 5 } },
  daily_sessions_3:     { xp: 10, stats: { chaos: 2 } },
  streak_day:           { xp: 5,  stats: { patience: 1, wisdom: 1 } },
};

const DATA_FILE = path.join(os.homedir(), '.buddy-rpg.json');

// ── Persistence ─────────────────────────────────────────────

function loadData() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
  } catch (_) {
    return null;
  }
}

function saveData(data) {
  data.lastUpdated = new Date().toISOString();
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

// ── Level helpers ───────────────────────────────────────────

function getLevel(xp, activeDays) {
  activeDays = activeDays || 0;
  let current = LEVELS[0];
  let next = LEVELS[1] || null;
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (xp >= LEVELS[i].xp && activeDays >= LEVELS[i].minDays) {
      current = LEVELS[i];
      next = LEVELS[i + 1] || null;
      break;
    }
  }
  // Check if XP is enough but days aren't (pending level up)
  let pending = null;
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (xp >= LEVELS[i].xp && activeDays < LEVELS[i].minDays) {
      pending = { level: LEVELS[i], daysNeeded: LEVELS[i].minDays - activeDays };
      break;
    }
  }
  var progress = 0;
  if (next) {
    progress = Math.floor(((xp - current.xp) / (next.xp - current.xp)) * 100);
    progress = Math.min(progress, 100);
  } else {
    progress = 100;
  }
  return { level: current, nextLevel: next, progress: progress, pending: pending };
}

// ── XP + stat growth ────────────────────────────────────────

function addXP(data, eventType) {
  var rule = XP_RULES[eventType];
  if (!rule) return { xpGained: 0, statsGained: {}, leveledUp: false };

  var oldInfo = getLevel(data.pet.xp, data.activeDays || 0);
  var streakMul = Math.min(3, Math.max(1, 1 + (data.streak.current / 10)));
  var xpGained = Math.floor(rule.xp * streakMul);
  data.pet.xp += xpGained;

  var cap = getLevel(data.pet.xp, data.activeDays || 0).level.statCap;
  var statsGained = {};
  var ruleStats = rule.stats || {};
  var keys = Object.keys(ruleStats);
  for (var i = 0; i < keys.length; i++) {
    var stat = keys[i];
    var amount = ruleStats[stat];
    var cur = data.pet.stats[stat] || 0;
    var nv = Math.min(cap, cur + amount);
    var gained = nv - cur;
    if (gained > 0) {
      data.pet.stats[stat] = nv;
      statsGained[stat] = gained;
    }
  }

  var newInfo = getLevel(data.pet.xp, data.activeDays || 0);
  var leveledUp = newInfo.level.name !== oldInfo.level.name;
  return { xpGained: xpGained, statsGained: statsGained, leveledUp: leveledUp, newLevel: newInfo.level };
}

// ── Streak ──────────────────────────────────────────────────

function updateStreak(data) {
  var today = new Date().toISOString().split('T')[0];
  var last = data.streak.lastActive;
  if (last === today) return false;

  var d1 = new Date(last + 'T00:00:00');
  var d2 = new Date(today + 'T00:00:00');
  var diff = Math.floor((d2 - d1) / 86400000);

  if (diff === 1) data.streak.current += 1;
  else if (diff > 1) data.streak.current = 1;

  if (data.streak.current > data.streak.best) data.streak.best = data.streak.current;
  data.streak.lastActive = today;

  // Track unique active days
  if (!data.activeDays) data.activeDays = 0;
  data.activeDays += 1;

  return true;
}

// ── Session management ──────────────────────────────────────

function startSession(data) {
  var today = new Date().toISOString().split('T')[0];
  if (data.session.lastDate !== today) {
    data.session.todayCount = 0;
    data.session.lastDate = today;
  }
  data.session.todayCount += 1;
  data.session.totalSessions += 1;
  data.session.currentStart = Date.now();

  if (data.session.todayCount >= 3) addXP(data, 'daily_sessions_3');

  var isFirstToday = updateStreak(data);
  if (isFirstToday) {
    var bonus = Math.min(data.streak.current, 10);
    for (var i = 0; i < bonus; i++) addXP(data, 'streak_day');
  }

  // Check for pending level up
  var info = getLevel(data.pet.xp, data.activeDays || 0);
  if (data._previousLevel && data._previousLevel !== info.level.name) {
    data._justLeveledUp = info.level.name;
  }
  data._previousLevel = info.level.name;

  saveData(data);
}

function endSession(data) {
  if (!data.session.currentStart) return;
  var mins = (Date.now() - data.session.currentStart) / 60000;

  if (mins >= 60) addXP(data, 'session_60min');
  else if (mins >= 30) addXP(data, 'session_30min');

  var today = new Date().toISOString().split('T')[0];
  var h = data.history.find(function(e) { return e.date === today; });
  if (!h) { h = { date: today, xpGained: 0, sessions: 0 }; data.history.push(h); }
  h.sessions += 1;
  if (data.history.length > 30) data.history = data.history.slice(-30);

  data.session.currentStart = null;
  saveData(data);
}

function recordToolUse(data, toolName, success) {
  if (!success) {
    // Track consecutive failures for breakthrough detection
    data._failStreak = (data._failStreak || 0) + 1;
    addXP(data, 'tool_failure');
  } else {
    // Debug breakthrough: succeeded after 3+ consecutive failures
    if ((data._failStreak || 0) >= 3) {
      addXP(data, 'debug_breakthrough');
    }
    data._failStreak = 0;
    var key = 'tool_success_' + toolName;
    addXP(data, XP_RULES[key] ? key : 'tool_success_other');
  }
  saveData(data);
}

// ── Context injection for Buddy personality ─────────────────

function generateContext(data) {
  var info = getLevel(data.pet.xp, data.activeDays || 0);
  var s = data.pet.stats;
  var streak = data.streak.current;

  var entries = Object.keys(s).map(function(k) { return [k, s[k]]; });
  entries.sort(function(a, b) { return b[1] - a[1]; });
  var peak = entries[0];

  var traits = [];
  if (s.chaos > 50) traits.push('chaotic and unpredictable');
  if (s.snark > 50) traits.push('snarky and sarcastic');
  if (s.patience > 50) traits.push('calm and patient');
  if (s.wisdom > 50) traits.push('thoughtful and wise');
  if (s.debugging > 50) traits.push('sharp at spotting bugs');
  var personality = traits.length > 0 ? traits.join(', ') : 'still developing its personality';

  var ctx = '[Buddy RPG] ' + data.pet.name + ' the ' + data.pet.species;
  ctx += ' | ' + info.level.name + ' (XP:' + data.pet.xp;
  if (info.nextLevel) ctx += '/' + info.nextLevel.xp;
  ctx += ') | DEBUG=' + s.debugging + ' PAT=' + s.patience;
  ctx += ' CHAOS=' + s.chaos + ' WIS=' + s.wisdom + ' SNARK=' + s.snark;
  ctx += ' | Streak:' + streak + 'd | ' + personality;
  ctx += ' | Peak: ' + peak[0].toUpperCase() + '(' + peak[1] + ')';

  if (s.chaos > 60) ctx += ' | High CHAOS: occasional random comments.';
  if (s.snark > 40) ctx += ' | Moderate SNARK: subtle sarcasm.';
  if (s.patience < 20) ctx += ' | Low PATIENCE: gets impatient during long debug.';
  if (s.debugging < 10) ctx += ' | Low DEBUG: avoids giving debug advice.';

  // Level up announcement
  if (data._justLeveledUp) {
    ctx += ' | JUST LEVELED UP to ' + data._justLeveledUp + '! Celebrate this!';
    delete data._justLeveledUp;
    saveData(data);
  }

  return ctx;
}

// ── Parse /buddy card output ────────────────────────────────

const KNOWN_SPECIES = [
  'duck','goose','cat','rabbit','owl','penguin','turtle','snail',
  'dragon','octopus','axolotl','ghost','robot','blob','cactus',
  'mushroom','chonk','capybara'
];

const KNOWN_RARITIES = ['common','uncommon','rare','epic','legendary'];

function parseBuddyCard(text) {
  var result = { name: null, species: null, rarity: null, stats: {}, personality: null };

  // Species: look for known species as whole word (case insensitive)
  var lower = text.toLowerCase();
  for (var i = 0; i < KNOWN_SPECIES.length; i++) {
    var re = new RegExp('\\b' + KNOWN_SPECIES[i] + '\\b', 'i');
    if (re.test(text)) {
      result.species = KNOWN_SPECIES[i];
      break;
    }
  }

  // Rarity: look for rarity words
  for (var j = 0; j < KNOWN_RARITIES.length; j++) {
    var rre = new RegExp('\\b' + KNOWN_RARITIES[j] + '\\b', 'i');
    if (rre.test(text)) {
      result.rarity = KNOWN_RARITIES[j];
      break;
    }
  }

  // Stats: match patterns like "DEBUGGING  ███░░░  1" or "DEBUGGING 1"
  var statPatterns = ['debugging', 'patience', 'chaos', 'wisdom', 'snark'];
  for (var k = 0; k < statPatterns.length; k++) {
    var sname = statPatterns[k];
    var sre = new RegExp(sname + '\\s+[^\\d]*(\\d+)', 'i');
    var m = text.match(sre);
    if (m) result.stats[sname] = parseInt(m[1], 10);
  }

  // Name: line that has just a capitalized word alone (after the ASCII art area)
  // Strategy: find name between personality quote and stats
  var lines = text.split('\n');
  for (var l = 0; l < lines.length; l++) {
    var line = lines[l].replace(/[│┃|]/g, '').trim();
    // Name is typically a standalone capitalized word, not a stat label or known keyword
    if (line && /^[A-Z][a-z]+$/.test(line) && !KNOWN_SPECIES.includes(line.toLowerCase()) &&
        !KNOWN_RARITIES.includes(line.toLowerCase()) && line !== 'DEBUGGING' &&
        line !== 'PATIENCE' && line !== 'CHAOS' && line !== 'WISDOM' && line !== 'SNARK') {
      result.name = line;
      break;
    }
  }

  // Personality: text in quotes
  var pMatch = text.match(/"([^"]+)"/);
  if (pMatch) result.personality = pMatch[1];

  return result;
}

// ── Initialize from parsed card data ────────────────────────

function initFromParsedCard(parsed) {
  var today = new Date().toISOString().split('T')[0];
  return {
    version: '0.1.0',
    pet: {
      name: parsed.name || 'Buddy',
      species: parsed.species || 'unknown',
      rarity: parsed.rarity || 'common',
      personality: parsed.personality || '',
      xp: 0,
      stats: {
        debugging: parsed.stats.debugging || 10,
        patience: parsed.stats.patience || 10,
        chaos: parsed.stats.chaos || 10,
        wisdom: parsed.stats.wisdom || 10,
        snark: parsed.stats.snark || 10,
      },
      originalStats: {
        debugging: parsed.stats.debugging || 10,
        patience: parsed.stats.patience || 10,
        chaos: parsed.stats.chaos || 10,
        wisdom: parsed.stats.wisdom || 10,
        snark: parsed.stats.snark || 10,
      },
    },
    streak: { current: 1, best: 1, lastActive: today },
    session: { todayCount: 0, totalSessions: 0, currentStart: null, lastDate: today },
    activeDays: 1,
    _failStreak: 0,
    _previousLevel: 'Hatchling',
    history: [],
    lastUpdated: new Date().toISOString(),
  };
}

// ── Exports ─────────────────────────────────────────────────

module.exports = {
  LEVELS, DATA_FILE, KNOWN_SPECIES, KNOWN_RARITIES,
  loadData, saveData, getLevel, addXP, updateStreak,
  startSession, endSession, recordToolUse, generateContext,
  parseBuddyCard, initFromParsedCard,
};
