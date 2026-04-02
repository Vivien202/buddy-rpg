var ESC = '\x1b[';
var RESET = ESC + '0m';

var C = {
  bold: ESC + '1m', dim: ESC + '2m', reset: RESET,
  debug: ESC + '31m', patience: ESC + '32m', chaos: ESC + '35m',
  wisdom: ESC + '34m', snark: ESC + '33m',
  purple: ESC + '35m', gold: ESC + '33m', white: ESC + '37m',
  gray: ESC + '90m', green: ESC + '32m', red: ESC + '31m',
  cyan: ESC + '36m',
  bgPurple: ESC + '45m', bgGray: ESC + '100m',
};

var BAR_EMPTY = '\u2591';
var BAR_FULL = '\u2588';
var BOX = { tl: '\u256D', tr: '\u256E', bl: '\u2570', br: '\u256F', h: '\u2500', v: '\u2502' };

function hLine(w) { return BOX.h.repeat(w); }

function pad(str, width) {
  var vis = str.replace(/\x1b\[[0-9;]*m/g, '');
  var diff = width - vis.length;
  return diff > 0 ? str + ' '.repeat(diff) : str;
}

function statBar(value, maxVal, color, width) {
  width = width || 20;
  var ratio = Math.min(value / maxVal, 1);
  var filled = Math.round(ratio * width);
  var empty = width - filled;
  return color + BAR_FULL.repeat(filled) + RESET + C.dim + BAR_EMPTY.repeat(empty) + RESET;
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
  common:    { color: C.white, stars: '\u2605',                     label: 'COMMON'    },
  uncommon:  { color: C.green, stars: '\u2605\u2605',               label: 'UNCOMMON'  },
  rare:      { color: C.cyan,  stars: '\u2605\u2605\u2605',         label: 'RARE'      },
  epic:      { color: C.purple,stars: '\u2605\u2605\u2605\u2605',   label: 'EPIC'      },
  legendary: { color: C.gold,  stars: '\u2605\u2605\u2605\u2605\u2605', label: 'LEGENDARY' },
};

function renderCard(data, levelInfo) {
  var pet = data.pet, stats = pet.stats, info = levelInfo;
  var w = 52;
  var art = SPECIES_ART[pet.species] || DEFAULT_ART;
  var rStyle = RARITY_STYLE[pet.rarity] || RARITY_STYLE.common;
  var lines = [];

  lines.push(C.purple + BOX.tl + hLine(w) + BOX.tr + RESET);

  var header = '  ' + rStyle.color + rStyle.stars + ' ' + rStyle.label + RESET;
  var speciesTag = C.bold + pet.species.toUpperCase() + RESET;
  var headerVis = (rStyle.stars + ' ' + rStyle.label).length + 2;
  var speciesVis = pet.species.length;
  var gap = w - headerVis - speciesVis - 2;
  var headerLine = header + (gap > 0 ? ' '.repeat(gap) : '  ') + speciesTag + '  ';
  lines.push(C.purple + BOX.v + RESET + headerLine + C.purple + BOX.v + RESET);
  lines.push(C.purple + BOX.v + RESET + ' '.repeat(w) + C.purple + BOX.v + RESET);

  for (var a = 0; a < art.length; a++) {
    var artLine = '  ' + C.gold + art[a] + RESET;
    lines.push(C.purple + BOX.v + RESET + pad(artLine, w) + C.purple + BOX.v + RESET);
  }

  lines.push(C.purple + BOX.v + RESET + ' '.repeat(w) + C.purple + BOX.v + RESET);

  lines.push(C.purple + BOX.v + RESET + pad('  ' + C.bold + C.white + pet.name + RESET, w) + C.purple + BOX.v + RESET);

  if (pet.personality) {
    lines.push(C.purple + BOX.v + RESET + pad('  ' + C.dim + '"' + pet.personality + '"' + RESET, w) + C.purple + BOX.v + RESET);
  }

  lines.push(C.purple + BOX.v + RESET + ' '.repeat(w) + C.purple + BOX.v + RESET);

  var xpText = info.nextLevel ? (data.pet.xp + '/' + info.nextLevel.xp + ' XP') : (data.pet.xp + ' XP MAX');
  var lvlLine = '  ' + C.gold + '\u2B50 ' + C.bold + info.level.title + ' ' + pet.name + RESET + '  ' + C.dim + xpText + RESET;
  lines.push(C.purple + BOX.v + RESET + pad(lvlLine, w) + C.purple + BOX.v + RESET);

  var xpBarWidth = w - 6;
  var xpProgress = info.nextLevel ? Math.min((data.pet.xp - info.level.xp) / (info.nextLevel.xp - info.level.xp), 1) : 1;
  var xpFilled = Math.round(xpProgress * xpBarWidth);
  var xpEmpty = xpBarWidth - xpFilled;
  var xpBarLine = '  ' + C.bgPurple + C.white + ' '.repeat(xpFilled) + RESET + C.bgGray + ' '.repeat(xpEmpty) + RESET + ' ' + C.dim + info.progress + '%' + RESET;
  lines.push(C.purple + BOX.v + RESET + pad(xpBarLine, w) + C.purple + BOX.v + RESET);

  if (info.pending) {
    var pendLine = '  ' + C.gold + '\u23F3 ' + info.pending.level.name + ' in ' + info.pending.daysNeeded + ' more day(s)!' + RESET;
    lines.push(C.purple + BOX.v + RESET + pad(pendLine, w) + C.purple + BOX.v + RESET);
  }

  lines.push(C.purple + BOX.v + RESET + '  ' + C.dim + '\u2500'.repeat(w - 4) + RESET + '  ' + C.purple + BOX.v + RESET);

  var statDefs = [
    { key: 'debugging', label: 'DEBUGGING', color: C.debug,    emoji: '\u{1F41E}' },
    { key: 'patience',  label: 'PATIENCE ', color: C.patience,  emoji: '\u{1F33F}' },
    { key: 'chaos',     label: 'CHAOS    ', color: C.chaos,     emoji: '\u{1F525}' },
    { key: 'wisdom',    label: 'WISDOM   ', color: C.wisdom,    emoji: '\u{1F4D6}' },
    { key: 'snark',     label: 'SNARK    ', color: C.snark,     emoji: '\u{1F608}' },
  ];

  for (var si = 0; si < statDefs.length; si++) {
    var sd = statDefs[si];
    var val = stats[sd.key] || 0;
    var bar = statBar(val, 99, sd.color, 20);
    var valStr = sd.color + String(val).padStart(2) + RESET;
    var sLine = '  ' + sd.emoji + ' ' + sd.color + sd.label + RESET + ' ' + bar + ' ' + valStr;
    lines.push(C.purple + BOX.v + RESET + pad(sLine, w) + C.purple + BOX.v + RESET);
  }

  lines.push(C.purple + BOX.v + RESET + ' '.repeat(w) + C.purple + BOX.v + RESET);

  var streakEmoji = data.streak.current >= 7 ? '\u{1F525}' : data.streak.current >= 3 ? '\u26A1' : '\u{1F4C5}';
  var streakLine = '  ' + streakEmoji + ' Streak: ' + C.bold + data.streak.current + RESET + 'd  ' + C.dim + '(best: ' + data.streak.best + 'd)' + RESET + '  \u{1F4E6} ' + data.session.totalSessions + ' sessions';
  lines.push(C.purple + BOX.v + RESET + pad(streakLine, w) + C.purple + BOX.v + RESET);

  lines.push(C.purple + BOX.bl + hLine(w) + BOX.br + RESET);
  lines.push(C.dim + '  buddy-rpg v0.1.0 \u2022 your buddy grows as you code' + RESET);

  return '\n' + lines.join('\n') + '\n';
}

function renderLevelUp(data, newLevel) {
  var lines = [];
  lines.push('');
  lines.push(C.gold + '  \u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728' + RESET);
  lines.push('');
  lines.push(C.bold + C.gold + '        \u{1F389}  LEVEL UP!  \u{1F389}' + RESET);
  lines.push('');
  lines.push(C.white + '    ' + data.pet.name + ' evolved to ' + C.bold + C.purple + newLevel.name + RESET + C.white + '!' + RESET);
  lines.push(C.dim + '    "' + newLevel.title + ' ' + data.pet.name + '"' + RESET);
  lines.push('');
  lines.push(C.dim + '    Stat cap raised to ' + newLevel.statCap + RESET);
  lines.push('');
  lines.push(C.gold + '  \u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728\u2728' + RESET);
  lines.push('');
  return lines.join('\n');
}

module.exports = { renderCard, renderLevelUp };
