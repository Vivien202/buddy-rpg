/**
 * buddy-rpg core engine v0.2.0
 *
 * Features: XP system, hybrid leveling, SNARK reverse growth,
 * stat decay on inactivity, debug breakthrough bonus,
 * achievements, battle system, feed/pet interactions.
 *
 * All paths use os.homedir() - no hardcoded paths.
 * Zero external dependencies.
 */

var fs = require('fs');
var path = require('path');
var os = require('os');

var LEVELS = [
  { name: 'Hatchling', xp: 0,      statCap: 40,  minDays: 0,  title: 'Newborn'    },
  { name: 'Juvenile',  xp: 500,    statCap: 55,  minDays: 3,  title: 'Curious'    },
  { name: 'Adult',     xp: 5000,   statCap: 75,  minDays: 14, title: 'Seasoned'   },
  { name: 'Elder',     xp: 50000,  statCap: 90,  minDays: 45, title: 'Wise'       },
  { name: 'Mythic',    xp: 200000, statCap: 99,  minDays: 90, title: 'Legendary'  },
];

var XP_RULES = {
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
  feed:                 { xp: 3,  stats: {} },
  pet:                  { xp: 2,  stats: { patience: 1 } },
};

var ACHIEVEMENT_DEFS = [
  { id: 'first_blood',     name: 'First Blood',        desc: 'Earn your first XP',                check: function(d) { return d.pet.xp > 0; } },
  { id: 'juvenile',        name: 'Growing Up',          desc: 'Reach Juvenile level',              check: function(d) { return getLevel(d.pet.xp, d.activeDays || 0).level.name !== 'Hatchling'; } },
  { id: 'adult',           name: 'All Grown Up',        desc: 'Reach Adult level',                 check: function(d) { return ['Adult','Elder','Mythic'].indexOf(getLevel(d.pet.xp, d.activeDays || 0).level.name) >= 0; } },
  { id: 'streak_7',        name: 'On Fire',             desc: '7-day streak',                      check: function(d) { return d.streak.best >= 7; } },
  { id: 'streak_30',       name: 'Unstoppable',         desc: '30-day streak',                     check: function(d) { return d.streak.best >= 30; } },
  { id: 'debug_king',      name: 'Bug Whisperer',       desc: 'DEBUGGING reaches 30',              check: function(d) { return d.pet.stats.debugging >= 30; } },
  { id: 'chaos_lord',      name: 'Agent of Chaos',      desc: 'CHAOS reaches 80',                  check: function(d) { return d.pet.stats.chaos >= 80; } },
  { id: 'zen_master',      name: 'Zen Master',          desc: 'PATIENCE reaches 60',               check: function(d) { return d.pet.stats.patience >= 60; } },
  { id: 'night_owl',       name: 'Night Owl',           desc: '10 sessions after 10pm',            check: function(d) { return (d.nightSessions || 0) >= 10; } },
  { id: 'comeback',        name: 'The Comeback',        desc: '5 debug breakthroughs',             check: function(d) { return (d.breakthroughs || 0) >= 5; } },
  { id: 'first_battle',    name: 'Challenger',          desc: 'Win your first battle',             check: function(d) { return (d.battlesWon || 0) >= 1; } },
  { id: 'battle_5',        name: 'Arena Fighter',       desc: 'Win 5 battles',                     check: function(d) { return (d.battlesWon || 0) >= 5; } },
  { id: 'sessions_100',    name: 'Centurion',           desc: '100 total sessions',                check: function(d) { return d.session.totalSessions >= 100; } },
  { id: 'xp_1000',         name: 'Grinder',             desc: 'Earn 1000 total XP',                check: function(d) { return d.pet.xp >= 1000; } },
  { id: 'pet_10',          name: 'Best Friends',        desc: 'Pet your buddy 10 times',           check: function(d) { return (d.petCount || 0) >= 10; } },
];

var DATA_FILE = path.join(os.homedir(), '.buddy-rpg.json');

function loadData() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8')); }
  catch (_) { return null; }
}

function saveData(data) {
  data.lastUpdated = new Date().toISOString();
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

function getLevel(xp, activeDays) {
  activeDays = activeDays || 0;
  var current = LEVELS[0], next = LEVELS[1] || null;
  for (var i = LEVELS.length - 1; i >= 0; i--) {
    if (xp >= LEVELS[i].xp && activeDays >= LEVELS[i].minDays) {
      current = LEVELS[i]; next = LEVELS[i + 1] || null; break;
    }
  }
  var pending = null;
  for (var j = LEVELS.length - 1; j >= 0; j--) {
    if (xp >= LEVELS[j].xp && activeDays < LEVELS[j].minDays) {
      pending = { level: LEVELS[j], daysNeeded: LEVELS[j].minDays - activeDays }; break;
    }
  }
  var progress = next ? Math.min(100, Math.floor(((xp - current.xp) / (next.xp - current.xp)) * 100)) : 100;
  return { level: current, nextLevel: next, progress: progress, pending: pending };
}

function addXP(data, eventType) {
  var rule = XP_RULES[eventType];
  if (!rule) return { xpGained: 0, statsGained: {}, leveledUp: false };
  var oldInfo = getLevel(data.pet.xp, data.activeDays || 0);
  var streakMul = Math.min(3, Math.max(1, 1 + (data.streak.current / 10)));
  var xpGained = Math.floor(rule.xp * streakMul);
  data.pet.xp += xpGained;
  var cap = getLevel(data.pet.xp, data.activeDays || 0).level.statCap;
  var statsGained = {};
  var keys = Object.keys(rule.stats || {});
  for (var i = 0; i < keys.length; i++) {
    var stat = keys[i], amount = rule.stats[stat];
    var cur = data.pet.stats[stat] || 0;
    var nv = Math.min(cap, cur + amount);
    if (nv > cur) { data.pet.stats[stat] = nv; statsGained[stat] = nv - cur; }
  }
  // SNARK decreases with activity (buddy calms down)
  if (eventType !== 'feed' && eventType !== 'pet') {
    if (data.pet.stats.snark > 5 && Math.random() < 0.1) {
      data.pet.stats.snark = Math.max(5, data.pet.stats.snark - 1);
    }
  }
  var newInfo = getLevel(data.pet.xp, data.activeDays || 0);
  return { xpGained: xpGained, statsGained: statsGained, leveledUp: newInfo.level.name !== oldInfo.level.name, newLevel: newInfo.level };
}

function applyInactivityDecay(data, daysMissed) {
  if (daysMissed <= 1) return {};
  var decay = {};
  var snarkGain = Math.min(daysMissed * 2, 10);
  data.pet.stats.snark = Math.min(99, (data.pet.stats.snark || 0) + snarkGain);
  decay.snark = '+' + snarkGain;
  if (daysMissed >= 3) {
    var amt = Math.min(Math.floor(daysMissed / 2), 5);
    var dstats = ['debugging', 'patience', 'wisdom'];
    for (var i = 0; i < dstats.length; i++) {
      var k = dstats[i];
      var orig = data.pet.originalStats ? data.pet.originalStats[k] : 5;
      var cur = data.pet.stats[k] || 0;
      var nv = Math.max(orig, cur - amt);
      if (nv < cur) { data.pet.stats[k] = nv; decay[k] = '-' + (cur - nv); }
    }
  }
  return decay;
}

function updateStreak(data) {
  var today = new Date().toISOString().split('T')[0];
  var last = data.streak.lastActive;
  if (last === today) return { isFirstToday: false, daysMissed: 0 };
  var diff = Math.floor((new Date(today + 'T00:00:00') - new Date(last + 'T00:00:00')) / 86400000);
  var daysMissed = 0;
  if (diff === 1) data.streak.current += 1;
  else if (diff > 1) { daysMissed = diff - 1; data.streak.current = 1; }
  if (data.streak.current > data.streak.best) data.streak.best = data.streak.current;
  data.streak.lastActive = today;
  if (!data.activeDays) data.activeDays = 0;
  data.activeDays += 1;
  return { isFirstToday: true, daysMissed: daysMissed };
}

function startSession(data) {
  var today = new Date().toISOString().split('T')[0];
  if (data.session.lastDate !== today) { data.session.todayCount = 0; data.session.lastDate = today; }
  data.session.todayCount += 1;
  data.session.totalSessions += 1;
  data.session.currentStart = Date.now();
  var hour = new Date().getHours();
  if (hour >= 22 || hour < 4) data.nightSessions = (data.nightSessions || 0) + 1;
  if (data.session.todayCount >= 3) addXP(data, 'daily_sessions_3');
  var sr = updateStreak(data);
  if (sr.daysMissed > 0) {
    data._inactivityReport = { daysMissed: sr.daysMissed, decay: applyInactivityDecay(data, sr.daysMissed) };
  }
  if (sr.isFirstToday) { for (var i = 0; i < Math.min(data.streak.current, 10); i++) addXP(data, 'streak_day'); }
  var info = getLevel(data.pet.xp, data.activeDays || 0);
  if (data._previousLevel && data._previousLevel !== info.level.name) data._justLeveledUp = info.level.name;
  data._previousLevel = info.level.name;
  checkAchievements(data);
  saveData(data);
}

function endSession(data) {
  if (!data.session.currentStart) return;
  var mins = (Date.now() - data.session.currentStart) / 60000;
  if (mins >= 60) addXP(data, 'session_60min');
  else if (mins >= 30) addXP(data, 'session_30min');
  var today = new Date().toISOString().split('T')[0];
  var h = null;
  for (var i = 0; i < data.history.length; i++) { if (data.history[i].date === today) { h = data.history[i]; break; } }
  if (!h) { h = { date: today, xpGained: 0, sessions: 0 }; data.history.push(h); }
  h.sessions += 1;
  if (data.history.length > 30) data.history = data.history.slice(-30);
  data.session.currentStart = null;
  checkAchievements(data);
  saveData(data);
}

function recordToolUse(data, toolName, success) {
  if (!success) {
    data._failStreak = (data._failStreak || 0) + 1;
    addXP(data, 'tool_failure');
  } else {
    if ((data._failStreak || 0) >= 3) { addXP(data, 'debug_breakthrough'); data.breakthroughs = (data.breakthroughs || 0) + 1; }
    data._failStreak = 0;
    var key = 'tool_success_' + toolName;
    addXP(data, XP_RULES[key] ? key : 'tool_success_other');
  }
  checkAchievements(data);
  saveData(data);
}

function feedBuddy(data) {
  var statKeys = ['debugging', 'patience', 'chaos', 'wisdom', 'snark'];
  var pick = statKeys[Math.floor(Math.random() * statKeys.length)];
  var cap = getLevel(data.pet.xp, data.activeDays || 0).level.statCap;
  var gain = 0;
  if ((data.pet.stats[pick] || 0) < cap) { data.pet.stats[pick] = Math.min(cap, (data.pet.stats[pick] || 0) + 1); gain = 1; }
  addXP(data, 'feed');
  var today = new Date().toISOString().split('T')[0];
  if (!data._feedLog) data._feedLog = {};
  data._feedLog[today] = (data._feedLog[today] || 0) + 1;
  var logKeys = Object.keys(data._feedLog);
  for (var i = 0; i < logKeys.length; i++) { if (logKeys[i] < today) delete data._feedLog[logKeys[i]]; }
  checkAchievements(data);
  saveData(data);
  return { stat: pick, gain: gain, todayFeeds: data._feedLog[today] };
}

function petBuddy(data) {
  var cap = getLevel(data.pet.xp, data.activeDays || 0).level.statCap;
  var patGain = 0, snarkLoss = 0;
  if (data.pet.stats.patience < cap) { data.pet.stats.patience = Math.min(cap, data.pet.stats.patience + 1); patGain = 1; }
  var orig = data.pet.originalStats ? data.pet.originalStats.snark : 5;
  if (data.pet.stats.snark > Math.max(5, orig - 5)) { data.pet.stats.snark = Math.max(5, data.pet.stats.snark - 1); snarkLoss = 1; }
  data.petCount = (data.petCount || 0) + 1;
  addXP(data, 'pet');
  checkAchievements(data);
  saveData(data);
  return { patGain: patGain, snarkLoss: snarkLoss, totalPets: data.petCount };
}

var OPPONENT_NAMES = ['Shadow','Pixel','Glitch','Byte','Kernel','Stack','Buffer','Mutex','Daemon','Socket','Cache','Flux','Vector','Cipher','Nova','Cosmo','Nimbus','Prism','Spark','Echo'];
var OPPONENT_SPECIES = ['duck','goose','cat','rabbit','penguin','turtle','snail','dragon','octopus','axolotl','ghost','robot','blob','cactus','mushroom','chonk','capybara'];

function battle(data) {
  var name = OPPONENT_NAMES[Math.floor(Math.random() * OPPONENT_NAMES.length)];
  var species = OPPONENT_SPECIES[Math.floor(Math.random() * OPPONENT_SPECIES.length)];
  var base = Math.floor(Math.random() * 30) + 10;
  var v = 25;
  var opponent = { name: name, species: species, stats: {
    debugging: Math.min(99, base + Math.floor(Math.random() * v)),
    patience:  Math.min(99, base + Math.floor(Math.random() * v)),
    chaos:     Math.min(99, base + Math.floor(Math.random() * v)),
    wisdom:    Math.min(99, base + Math.floor(Math.random() * v)),
    snark:     Math.min(99, base + Math.floor(Math.random() * v)),
  }};
  var myStats = data.pet.stats, opStats = opponent.stats;
  var statKeys = ['debugging', 'patience', 'chaos', 'wisdom', 'snark'];
  var myTotal = 0, opTotal = 0, rounds = [];
  for (var i = 0; i < statKeys.length; i++) {
    var k = statKeys[i];
    var myRoll = (myStats[k] || 0) + Math.floor(Math.random() * 10);
    var opRoll = (opStats[k] || 0) + Math.floor(Math.random() * 10);
    myTotal += myRoll; opTotal += opRoll;
    rounds.push({ stat: k, myVal: myStats[k] || 0, opVal: opStats[k] || 0, myRoll: myRoll, opRoll: opRoll, won: myRoll > opRoll });
  }
  var won = myTotal > opTotal;
  var xpReward = won ? 30 : 10;
  data.pet.xp += xpReward;
  if (won) {
    data.battlesWon = (data.battlesWon || 0) + 1;
    var info = getLevel(data.pet.xp, data.activeDays || 0);
    var lowest = statKeys[0];
    for (var j = 1; j < statKeys.length; j++) { if ((myStats[statKeys[j]] || 0) < (myStats[lowest] || 0)) lowest = statKeys[j]; }
    if (myStats[lowest] < info.level.statCap) myStats[lowest] = Math.min(info.level.statCap, myStats[lowest] + 2);
  }
  data.battlesTotal = (data.battlesTotal || 0) + 1;
  var today = new Date().toISOString().split('T')[0];
  if (!data._battleLog) data._battleLog = {};
  data._battleLog[today] = (data._battleLog[today] || 0) + 1;
  var bKeys = Object.keys(data._battleLog);
  for (var bk = 0; bk < bKeys.length; bk++) { if (bKeys[bk] < today) delete data._battleLog[bKeys[bk]]; }
  checkAchievements(data);
  saveData(data);
  return { opponent: opponent, rounds: rounds, myTotal: myTotal, opTotal: opTotal, won: won, xpReward: xpReward, todayBattles: data._battleLog[today] };
}

function checkAchievements(data) {
  if (!data.achievements) data.achievements = [];
  var newly = [];
  for (var i = 0; i < ACHIEVEMENT_DEFS.length; i++) {
    var a = ACHIEVEMENT_DEFS[i];
    if (data.achievements.indexOf(a.id) >= 0) continue;
    try { if (a.check(data)) { data.achievements.push(a.id); newly.push(a); } } catch (_) {}
  }
  if (newly.length > 0) {
    if (!data._newAchievements) data._newAchievements = [];
    for (var j = 0; j < newly.length; j++) data._newAchievements.push(newly[j].id);
  }
  return newly;
}

function getAchievements(data) {
  var unlocked = data.achievements || [];
  var result = [];
  for (var i = 0; i < ACHIEVEMENT_DEFS.length; i++) {
    result.push({ id: ACHIEVEMENT_DEFS[i].id, name: ACHIEVEMENT_DEFS[i].name, desc: ACHIEVEMENT_DEFS[i].desc, unlocked: unlocked.indexOf(ACHIEVEMENT_DEFS[i].id) >= 0 });
  }
  return result;
}

function getSeasonStats(data) {
  var now = new Date();
  var monthStr = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
  var totalXP = 0, totalSessions = 0, activeDays = 0;
  for (var i = 0; i < data.history.length; i++) {
    if (data.history[i].date.startsWith(monthStr)) {
      totalXP += data.history[i].xpGained || 0;
      totalSessions += data.history[i].sessions || 0;
      activeDays += 1;
    }
  }
  var statChanges = {}, orig = data.pet.originalStats || {}, cur = data.pet.stats || {};
  var sk = ['debugging','patience','chaos','wisdom','snark'];
  for (var j = 0; j < sk.length; j++) statChanges[sk[j]] = (cur[sk[j]] || 0) - (orig[sk[j]] || 0);
  return { month: monthStr, totalXP: totalXP, totalSessions: totalSessions, activeDays: activeDays, statChanges: statChanges, battlesWon: data.battlesWon || 0, battlesTotal: data.battlesTotal || 0, achievements: (data.achievements || []).length, streak: data.streak.best };
}

function generateContext(data) {
  var info = getLevel(data.pet.xp, data.activeDays || 0);
  var s = data.pet.stats;
  var entries = Object.keys(s).map(function(k) { return [k, s[k]]; });
  entries.sort(function(a, b) { return b[1] - a[1]; });
  var peak = entries[0];
  var traits = [];
  if (s.chaos > 50) traits.push('chaotic and unpredictable');
  if (s.snark > 50) traits.push('snarky and sarcastic');
  if (s.patience > 50) traits.push('calm and patient');
  if (s.wisdom > 50) traits.push('thoughtful and wise');
  if (s.debugging > 50) traits.push('sharp at spotting bugs');
  var ctx = '[Buddy RPG] ' + data.pet.name + ' the ' + data.pet.species;
  ctx += ' | ' + info.level.name + ' (XP:' + data.pet.xp + (info.nextLevel ? '/' + info.nextLevel.xp : '') + ')';
  ctx += ' | DEBUG=' + s.debugging + ' PAT=' + s.patience + ' CHAOS=' + s.chaos + ' WIS=' + s.wisdom + ' SNARK=' + s.snark;
  ctx += ' | Streak:' + data.streak.current + 'd | ' + (traits.length ? traits.join(', ') : 'still developing');
  ctx += ' | Peak: ' + peak[0].toUpperCase() + '(' + peak[1] + ')';
  if (s.chaos > 60) ctx += ' | High CHAOS: random comments.';
  if (s.snark > 50) ctx += ' | High SNARK: sarcastic.';
  if (s.patience < 20) ctx += ' | Low PATIENCE: impatient.';
  if (s.debugging < 10) ctx += ' | Low DEBUG: avoids debug advice.';
  if (data._inactivityReport) {
    var rpt = data._inactivityReport;
    ctx += ' | Away ' + rpt.daysMissed + 'd.';
    var dk = Object.keys(rpt.decay);
    for (var i = 0; i < dk.length; i++) ctx += ' ' + dk[i].toUpperCase() + rpt.decay[dk[i]];
    ctx += ' (grumpy about absence)';
    delete data._inactivityReport; saveData(data);
  }
  if (data._justLeveledUp) { ctx += ' | LEVELED UP to ' + data._justLeveledUp + '! Celebrate!'; delete data._justLeveledUp; saveData(data); }
  if (data._newAchievements && data._newAchievements.length > 0) {
    ctx += ' | New achievements: ';
    for (var j = 0; j < data._newAchievements.length; j++) {
      for (var k = 0; k < ACHIEVEMENT_DEFS.length; k++) { if (ACHIEVEMENT_DEFS[k].id === data._newAchievements[j]) { ctx += ACHIEVEMENT_DEFS[k].name + ' '; break; } }
    }
    delete data._newAchievements; saveData(data);
  }
  return ctx;
}

var KNOWN_SPECIES = ['duck','goose','cat','rabbit','owl','penguin','turtle','snail','dragon','octopus','axolotl','ghost','robot','blob','cactus','mushroom','chonk','capybara'];
var KNOWN_RARITIES = ['common','uncommon','rare','epic','legendary'];

function parseBuddyCard(text) {
  var result = { name: null, species: null, rarity: null, stats: {}, personality: null };
  for (var i = 0; i < KNOWN_SPECIES.length; i++) { if (new RegExp('\\b' + KNOWN_SPECIES[i] + '\\b', 'i').test(text)) { result.species = KNOWN_SPECIES[i]; break; } }
  for (var j = 0; j < KNOWN_RARITIES.length; j++) { if (new RegExp('\\b' + KNOWN_RARITIES[j] + '\\b', 'i').test(text)) { result.rarity = KNOWN_RARITIES[j]; break; } }
  var sp = ['debugging','patience','chaos','wisdom','snark'];
  for (var k = 0; k < sp.length; k++) { var m = text.match(new RegExp(sp[k] + '\\s+[^\\d]*(\\d+)', 'i')); if (m) result.stats[sp[k]] = parseInt(m[1], 10); }
  var lines = text.split('\n');
  for (var l = 0; l < lines.length; l++) {
    var line = lines[l].replace(/[│┃|]/g, '').trim();
    if (line && /^[A-Z][a-z]+$/.test(line) && KNOWN_SPECIES.indexOf(line.toLowerCase()) < 0 && KNOWN_RARITIES.indexOf(line.toLowerCase()) < 0 && ['DEBUGGING','PATIENCE','CHAOS','WISDOM','SNARK'].indexOf(line) < 0) { result.name = line; break; }
  }
  var pm = text.match(/"([^"]+)"/);
  if (pm) result.personality = pm[1];
  return result;
}

function initFromParsedCard(parsed) {
  var today = new Date().toISOString().split('T')[0];
  return {
    version: '0.2.0',
    pet: { name: parsed.name || 'Buddy', species: parsed.species || 'unknown', rarity: parsed.rarity || 'common', personality: parsed.personality || '',
      xp: 0, stats: { debugging: parsed.stats.debugging || 10, patience: parsed.stats.patience || 10, chaos: parsed.stats.chaos || 10, wisdom: parsed.stats.wisdom || 10, snark: parsed.stats.snark || 10 },
      originalStats: { debugging: parsed.stats.debugging || 10, patience: parsed.stats.patience || 10, chaos: parsed.stats.chaos || 10, wisdom: parsed.stats.wisdom || 10, snark: parsed.stats.snark || 10 } },
    streak: { current: 1, best: 1, lastActive: today },
    session: { todayCount: 0, totalSessions: 0, currentStart: null, lastDate: today },
    activeDays: 1, achievements: [], battlesWon: 0, battlesTotal: 0, breakthroughs: 0, nightSessions: 0, petCount: 0,
    _failStreak: 0, _previousLevel: 'Hatchling', history: [], lastUpdated: new Date().toISOString(),
  };
}

module.exports = {
  LEVELS: LEVELS, ACHIEVEMENT_DEFS: ACHIEVEMENT_DEFS, DATA_FILE: DATA_FILE, KNOWN_SPECIES: KNOWN_SPECIES, KNOWN_RARITIES: KNOWN_RARITIES,
  loadData: loadData, saveData: saveData, getLevel: getLevel, addXP: addXP, applyInactivityDecay: applyInactivityDecay,
  updateStreak: updateStreak, startSession: startSession, endSession: endSession, recordToolUse: recordToolUse,
  feedBuddy: feedBuddy, petBuddy: petBuddy, battle: battle, checkAchievements: checkAchievements, getAchievements: getAchievements,
  getSeasonStats: getSeasonStats, generateContext: generateContext, parseBuddyCard: parseBuddyCard, initFromParsedCard: initFromParsedCard,
};
