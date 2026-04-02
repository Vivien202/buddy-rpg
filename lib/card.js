/**
 * Terminal card renderer v0.2.0
 * ANSI basic colors only (no RGB - works on all terminals)
 */

var ESC = '\x1b[';
var RESET = ESC + '0m';
var C = {
  bold: ESC + '1m', dim: ESC + '2m', reset: RESET,
  debug: ESC + '31m', patience: ESC + '32m', chaos: ESC + '35m',
  wisdom: ESC + '34m', snark: ESC + '33m',
  purple: ESC + '35m', gold: ESC + '33m', white: ESC + '37m',
  gray: ESC + '90m', green: ESC + '32m', red: ESC + '31m',
  cyan: ESC + '36m',
  bgPurple: ESC + '45m', bgGray: ESC + '100m', bgGreen: ESC + '42m', bgRed: ESC + '41m',
};

var BAR_EMPTY = '\u2591', BAR_FULL = '\u2588';
var BOX = { tl: '\u256D', tr: '\u256E', bl: '\u2570', br: '\u256F', h: '\u2500', v: '\u2502' };

function hLine(w) { return BOX.h.repeat(w); }
function pad(str, width) {
  var vis = str.replace(/\x1b\[[0-9;]*m/g, '');
  var diff = width - vis.length;
  return diff > 0 ? str + ' '.repeat(diff) : str;
}
function statBar(value, maxVal, color, width) {
  width = width || 20;
  var filled = Math.round(Math.min(value / maxVal, 1) * width);
  return color + BAR_FULL.repeat(filled) + RESET + C.dim + BAR_EMPTY.repeat(width - filled) + RESET;
}

var SPECIES_ART = {
  owl:      ['     /\\  /\\     ','    ((@)(@))    ','    (  ><  )    ','     `----\'     '],
  duck:     ['       __       ','     <(\u00B7 )___   ','      (  ._>    ','       `--\u00B4     '],
  goose:    ['      (\u00B7>       ','       ||       ','     _(__)_     ','      ^^^^      '],
  cat:      ['     /\\_/\\      ','    ( \u00B7   \u00B7)     ','    (  \u03C9  )     ','    (")\\_("     '],
  rabbit:   ['     (\\__/)     ','    ( \u00B7  \u00B7 )    ','   =(  ..  )=   ','    (")__(")    '],
  penguin:  ['      .---.     ','     (\u00B7>\u00B7)      ','    /(   )\\     ','     `---\u00B4      '],
  turtle:   ['     _,--._     ','    ( \u00B7  \u00B7 )    ','   /[______]\\   ','    ``    ``    '],
  snail:    ['   \u00B7    .--.    ','    \\  ( @ )    ','     \\_`--\u00B4     ','    ~~~~~~~     '],
  dragon:   ['    /^\\  /^\\    ','   <  \u00B7  \u00B7  >   ','   (   ~~   )  ','    `-vvvv-\u00B4    '],
  octopus:  ['     .----.     ','    ( \u00B7  \u00B7 )    ','    (______)    ','    /\\/\\/\\/\\    '],
  axolotl:  ['  }~(______)~{ ','  }~(\u00B7 .. \u00B7)~{ ','    ( .--. )   ','    (_/  \\_)   '],
  ghost:    ['     .----.     ','    / \u00B7  \u00B7 \\    ','   |        |  ','    ~`~``~`~   '],
  robot:    ['     .[||].     ','    [ \u00B7  \u00B7 ]    ','    [ ==== ]    ','     `------    '],
  blob:     ['     .----.     ','    ( \u00B7  \u00B7 )    ','    (      )    ','     `----\u00B4     '],
  cactus:   ['   n  ____  n   ','   | |\u00B7  \u00B7| |   ','   |_|    |_|   ','      |    |    '],
  mushroom: ['   .-o-OO-o-.   ','  (__________)  ','     |\u00B7  \u00B7|     ','     |____|     '],
  chonk:    ['    /\\    /\\    ','   ( \u00B7    \u00B7 )   ','   (   ..   )  ','    `------\u00B4   '],
  capybara: ['    n______n    ','   ( \u00B7    \u00B7 )   ','   (   oo   )  ','    `------\u00B4   '],
};
var DEFAULT_ART = ['     .----.     ','    ( ?  ? )    ','    (      )    ','     `----\'     '];

var RARITY_STYLE = {
  common:    { color: C.white, stars: '\u2605',                          label: 'COMMON'    },
  uncommon:  { color: C.green, stars: '\u2605\u2605',                    label: 'UNCOMMON'  },
  rare:      { color: C.cyan,  stars: '\u2605\u2605\u2605',             label: 'RARE'      },
  epic:      { color: C.purple,stars: '\u2605\u2605\u2605\u2605',       label: 'EPIC'      },
  legendary: { color: C.gold,  stars: '\u2605\u2605\u2605\u2605\u2605', label: 'LEGENDARY' },
};

function renderCard(data, levelInfo) {
  var pet = data.pet, stats = pet.stats, info = levelInfo, w = 52;
  var art = SPECIES_ART[pet.species] || DEFAULT_ART;
  var rStyle = RARITY_STYLE[pet.rarity] || RARITY_STYLE.common;
  var lines = [];
  lines.push(C.purple + BOX.tl + hLine(w) + BOX.tr + RESET);
  var header = '  ' + rStyle.color + rStyle.stars + ' ' + rStyle.label + RESET;
  var speciesTag = C.bold + pet.species.toUpperCase() + RESET;
  var headerVis = (rStyle.stars + ' ' + rStyle.label).length + 2;
  var gap = w - headerVis - pet.species.length - 2;
  lines.push(C.purple + BOX.v + RESET + header + (gap > 0 ? ' '.repeat(gap) : '  ') + speciesTag + '  ' + C.purple + BOX.v + RESET);
  lines.push(C.purple + BOX.v + RESET + ' '.repeat(w) + C.purple + BOX.v + RESET);
  for (var a = 0; a < art.length; a++) lines.push(C.purple + BOX.v + RESET + pad('  ' + C.gold + art[a] + RESET, w) + C.purple + BOX.v + RESET);
  lines.push(C.purple + BOX.v + RESET + ' '.repeat(w) + C.purple + BOX.v + RESET);
  lines.push(C.purple + BOX.v + RESET + pad('  ' + C.bold + C.white + pet.name + RESET, w) + C.purple + BOX.v + RESET);
  if (pet.personality) lines.push(C.purple + BOX.v + RESET + pad('  ' + C.dim + '"' + pet.personality + '"' + RESET, w) + C.purple + BOX.v + RESET);
  lines.push(C.purple + BOX.v + RESET + ' '.repeat(w) + C.purple + BOX.v + RESET);
  var xpText = info.nextLevel ? (data.pet.xp + '/' + info.nextLevel.xp + ' XP') : (data.pet.xp + ' XP MAX');
  lines.push(C.purple + BOX.v + RESET + pad('  ' + C.gold + '\u2B50 ' + C.bold + info.level.title + ' ' + pet.name + RESET + '  ' + C.dim + xpText + RESET, w) + C.purple + BOX.v + RESET);
  var bw = w - 6, xpP = info.nextLevel ? Math.min((data.pet.xp - info.level.xp) / (info.nextLevel.xp - info.level.xp), 1) : 1;
  var xpF = Math.round(xpP * bw);
  lines.push(C.purple + BOX.v + RESET + pad('  ' + C.bgPurple + C.white + ' '.repeat(xpF) + RESET + C.bgGray + ' '.repeat(bw - xpF) + RESET + ' ' + C.dim + info.progress + '%' + RESET, w) + C.purple + BOX.v + RESET);
  if (info.pending) lines.push(C.purple + BOX.v + RESET + pad('  ' + C.gold + '\u23F3 ' + info.pending.level.name + ' in ' + info.pending.daysNeeded + ' more day(s)!' + RESET, w) + C.purple + BOX.v + RESET);
  lines.push(C.purple + BOX.v + RESET + '  ' + C.dim + '\u2500'.repeat(w - 4) + RESET + '  ' + C.purple + BOX.v + RESET);
  var sd = [
    { key: 'debugging', label: 'DEBUGGING', color: C.debug,   emoji: '\u{1F41E}' },
    { key: 'patience',  label: 'PATIENCE ', color: C.patience, emoji: '\u{1F33F}' },
    { key: 'chaos',     label: 'CHAOS    ', color: C.chaos,    emoji: '\u{1F525}' },
    { key: 'wisdom',    label: 'WISDOM   ', color: C.wisdom,   emoji: '\u{1F4D6}' },
    { key: 'snark',     label: 'SNARK    ', color: C.snark,    emoji: '\u{1F608}' },
  ];
  for (var si = 0; si < sd.length; si++) {
    var d = sd[si], val = stats[d.key] || 0;
    lines.push(C.purple + BOX.v + RESET + pad('  ' + d.emoji + ' ' + d.color + d.label + RESET + ' ' + statBar(val, 99, d.color, 20) + ' ' + d.color + String(val).padStart(2) + RESET, w) + C.purple + BOX.v + RESET);
  }
  lines.push(C.purple + BOX.v + RESET + ' '.repeat(w) + C.purple + BOX.v + RESET);
  var sE = data.streak.current >= 7 ? '\u{1F525}' : data.streak.current >= 3 ? '\u26A1' : '\u{1F4C5}';
  lines.push(C.purple + BOX.v + RESET + pad('  ' + sE + ' Streak: ' + C.bold + data.streak.current + RESET + 'd  ' + C.dim + '(best: ' + data.streak.best + 'd)' + RESET + '  \u{1F4E6} ' + data.session.totalSessions + ' sessions', w) + C.purple + BOX.v + RESET);
  // Achievements count
  var achCount = (data.achievements || []).length;
  var battleStr = (data.battlesWon || 0) + 'W/' + (data.battlesTotal || 0) + 'T';
  lines.push(C.purple + BOX.v + RESET + pad('  \u{1F3C6} ' + achCount + ' achievements  \u2694\uFE0F ' + battleStr + ' battles  \u{1F43E} ' + (data.petCount || 0) + ' pets', w) + C.purple + BOX.v + RESET);
  lines.push(C.purple + BOX.bl + hLine(w) + BOX.br + RESET);
  lines.push(C.dim + '  buddy-rpg v0.2.0 \u2022 your buddy grows as you code' + RESET);
  return '\n' + lines.join('\n') + '\n';
}

function renderLevelUp(data, newLevel) {
  var l = [];
  l.push('');
  l.push(C.gold + '  \u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728' + RESET);
  l.push('');
  l.push(C.bold + C.gold + '        \u{1F389}  LEVEL UP!  \u{1F389}' + RESET);
  l.push('');
  l.push(C.white + '    ' + data.pet.name + ' evolved to ' + C.bold + C.purple + newLevel.name + RESET + C.white + '!' + RESET);
  l.push(C.dim + '    "' + newLevel.title + ' ' + data.pet.name + '"' + RESET);
  l.push('');
  l.push(C.dim + '    Stat cap raised to ' + newLevel.statCap + RESET);
  l.push('');
  l.push(C.gold + '  \u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728' + RESET);
  l.push('');
  return l.join('\n');
}

function renderBattle(result, myName) {
  var l = [];
  var opp = result.opponent;
  l.push('');
  l.push(C.purple + '  \u2694\uFE0F  ' + C.bold + myName + RESET + C.gray + ' vs ' + RESET + C.red + C.bold + opp.name + ' the ' + opp.species + RESET);
  l.push('');
  for (var i = 0; i < result.rounds.length; i++) {
    var r = result.rounds[i];
    var icon = r.won ? C.green + '\u2713' + RESET : C.red + '\u2717' + RESET;
    var statColor = { debugging: C.debug, patience: C.patience, chaos: C.chaos, wisdom: C.wisdom, snark: C.snark }[r.stat] || C.white;
    l.push('  ' + icon + ' ' + statColor + r.stat.toUpperCase().padEnd(10) + RESET + C.dim + String(r.myRoll).padStart(3) + ' vs ' + String(r.opRoll).padStart(3) + RESET);
  }
  l.push('');
  if (result.won) {
    l.push(C.green + C.bold + '  \u{1F389} Victory! +' + result.xpReward + ' XP' + RESET);
    l.push(C.dim + '  Your weakest stat got +2 as a reward' + RESET);
  } else {
    l.push(C.red + '  Defeated. +' + result.xpReward + ' XP (consolation)' + RESET);
    l.push(C.dim + '  Train harder and try again!' + RESET);
  }
  l.push('');
  return l.join('\n');
}

function renderAchievements(achievements) {
  var l = [];
  l.push('');
  l.push(C.bold + '  \u{1F3C6} Achievements' + RESET);
  l.push('');
  for (var i = 0; i < achievements.length; i++) {
    var a = achievements[i];
    if (a.unlocked) {
      l.push('  ' + C.gold + '\u2605' + RESET + ' ' + C.bold + a.name + RESET + C.dim + ' \u2014 ' + a.desc + RESET);
    } else {
      l.push('  ' + C.gray + '\u2606 ' + a.name + ' \u2014 ' + a.desc + RESET);
    }
  }
  var unlocked = achievements.filter(function(a) { return a.unlocked; }).length;
  l.push('');
  l.push(C.dim + '  ' + unlocked + '/' + achievements.length + ' unlocked' + RESET);
  l.push('');
  return l.join('\n');
}

function renderSeason(season, petName) {
  var l = [];
  l.push('');
  l.push(C.bold + '  \u{1F4C5} ' + petName + '\'s Season \u2014 ' + season.month + RESET);
  l.push('');
  l.push('  XP earned:     ' + C.gold + season.totalXP + RESET);
  l.push('  Sessions:      ' + season.totalSessions);
  l.push('  Active days:   ' + season.activeDays);
  l.push('  Best streak:   ' + season.streak + 'd');
  l.push('  Battles:       ' + season.battlesWon + 'W / ' + season.battlesTotal + 'T');
  l.push('  Achievements:  ' + season.achievements);
  l.push('');
  l.push(C.bold + '  Stat changes since start:' + RESET);
  var colors = { debugging: C.debug, patience: C.patience, chaos: C.chaos, wisdom: C.wisdom, snark: C.snark };
  var keys = Object.keys(season.statChanges);
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i], v = season.statChanges[k];
    var sign = v >= 0 ? '+' : '';
    var col = v > 0 ? C.green : v < 0 ? C.red : C.gray;
    l.push('  ' + (colors[k] || C.white) + k.toUpperCase().padEnd(10) + RESET + col + sign + v + RESET);
  }
  l.push('');
  return l.join('\n');
}

function renderFeed(result, petName) {
  if (result.todayFeeds > 5) return '\n' + C.dim + '  ' + petName + ' is full for today. Try again tomorrow!' + RESET + '\n';
  var statColor = { debugging: C.debug, patience: C.patience, chaos: C.chaos, wisdom: C.wisdom, snark: C.snark }[result.stat] || C.white;
  var msg = result.gain > 0
    ? '  \u{1F354} ' + petName + ' munches happily! ' + statColor + result.stat.toUpperCase() + ' +1' + RESET
    : '  \u{1F354} ' + petName + ' eats but is already at max ' + result.stat.toUpperCase();
  return '\n' + msg + '\n';
}

function renderPet(result, petName) {
  var parts = ['  \u2764\uFE0F ' + petName + ' purrs contentedly.'];
  if (result.patGain) parts.push(C.patience + ' PATIENCE +1' + RESET);
  if (result.snarkLoss) parts.push(C.snark + ' SNARK -1' + RESET);
  parts.push(C.dim + '(petted ' + result.totalPets + ' times total)' + RESET);
  return '\n' + parts.join(' ') + '\n';
}

function renderNewAchievement(ach) {
  return '\n' + C.gold + '  \u{1F3C6} Achievement Unlocked: ' + C.bold + ach.name + RESET + C.dim + ' \u2014 ' + ach.desc + RESET + '\n';
}

module.exports = {
  renderCard: renderCard, renderLevelUp: renderLevelUp, renderBattle: renderBattle,
  renderAchievements: renderAchievements, renderSeason: renderSeason,
  renderFeed: renderFeed, renderPet: renderPet, renderNewAchievement: renderNewAchievement,
};
