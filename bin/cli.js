#!/usr/bin/env node

/**
 * buddy-rpg CLI
 *
 * Usage:
 *   buddy-rpg              Interactive init or show status
 *   buddy-rpg init         Initialize (paste /buddy card output)
 *   buddy-rpg status       Show pet card
 *   buddy-rpg history      Growth history
 *   buddy-rpg reset        Reset all data
 */

var fs = require('fs');
var path = require('path');
var os = require('os');
var readline = require('readline');
var engine = require('../lib/engine');
var card = require('../lib/card');

var ESC = '\x1b[';
var RESET = ESC + '0m';
function rgb(r, g, b) { return ESC + '38;2;' + r + ';' + g + ';' + b + 'm'; }
var C = {
  bold: ESC + '1m', dim: ESC + '2m', reset: RESET,
  purple: rgb(127, 119, 221), gold: rgb(239, 159, 39),
  green: rgb(29, 158, 117), red: rgb(226, 75, 74),
  cyan: rgb(55, 138, 221), white: rgb(255, 255, 255),
  gray: rgb(140, 140, 130),
};

// ── Interactive init ────────────────────────────────────────

function cmdInit() {
  var existing = engine.loadData();
  if (existing) {
    console.log(C.gold + '\u26A0  buddy-rpg is already initialized.' + RESET);
    console.log('   Pet: ' + existing.pet.name + ' the ' + existing.pet.species);
    var info = engine.getLevel(existing.pet.xp, existing.activeDays || 0);
    console.log('   Level: ' + info.level.name + ' | XP: ' + existing.pet.xp);
    console.log('');
    console.log('   Run ' + C.cyan + 'buddy-rpg reset' + RESET + ' to start over.');
    return;
  }

  console.log('');
  console.log(C.bold + C.purple + '  \u{1F423} buddy-rpg setup' + RESET);
  console.log('');
  console.log('  Step 1: Open Claude Code');
  console.log('  Step 2: Type ' + C.bold + '/buddy card' + RESET);
  console.log('  Step 3: Copy the entire card output');
  console.log('  Step 4: Paste it below and press Enter twice');
  console.log('');
  console.log(C.dim + '  (paste your /buddy card output, then press Enter twice to finish)' + RESET);
  console.log('');

  var rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  var lines = [];
  var emptyCount = 0;

  rl.on('line', function(line) {
    if (line.trim() === '') {
      emptyCount++;
      if (emptyCount >= 2 && lines.length > 3) {
        rl.close();
        return;
      }
    } else {
      emptyCount = 0;
    }
    lines.push(line);
  });

  rl.on('close', function() {
    var text = lines.join('\n');
    if (text.trim().length < 20) {
      console.log(C.red + '  \u274C No card data detected. Please try again.' + RESET);
      process.exit(1);
    }

    var parsed = engine.parseBuddyCard(text);

    if (!parsed.species) {
      console.log(C.red + '  \u274C Could not detect species. Make sure you pasted the full /buddy card output.' + RESET);
      process.exit(1);
    }

    if (Object.keys(parsed.stats).length < 5) {
      console.log(C.gold + '  \u26A0  Only detected ' + Object.keys(parsed.stats).length + '/5 stats. Some may default to 10.' + RESET);
    }

    // Create data
    var data = engine.initFromParsedCard(parsed);
    engine.saveData(data);

    console.log('');
    console.log(C.green + '  \u2705 Detected:' + RESET);
    console.log('     Name:    ' + C.bold + data.pet.name + RESET);
    console.log('     Species: ' + C.bold + data.pet.species + RESET);
    console.log('     Rarity:  ' + C.bold + data.pet.rarity + RESET);
    console.log('     Stats:   DEBUG=' + data.pet.stats.debugging +
      ' PAT=' + data.pet.stats.patience +
      ' CHAOS=' + data.pet.stats.chaos +
      ' WIS=' + data.pet.stats.wisdom +
      ' SNARK=' + data.pet.stats.snark);
    console.log('');

    // Install hooks
    var ok = installHooks();
    if (ok) {
      console.log(C.green + '  \u2705 Hooks installed to Claude Code' + RESET);
    } else {
      console.log(C.gold + '  \u26A0  Could not auto-install hooks. See below.' + RESET);
      printManualHooks();
    }

    console.log('');
    console.log(C.bold + C.purple + '  \u{1F3AE} buddy-rpg is ready!' + RESET);
    console.log('  Your buddy will gain XP as you code. Run ' + C.cyan + 'buddy-rpg status' + RESET + ' anytime.');
    console.log('');

    // Show the card
    var info = engine.getLevel(data.pet.xp, data.activeDays || 0);
    console.log(card.renderCard(data, info));
  });
}

// ── Install hooks ───────────────────────────────────────────

function installHooks() {
  var settingsPath = path.join(os.homedir(), '.claude', 'settings.json');
  var hooksDir = path.resolve(path.join(__dirname, '..', 'hooks'));

  var buddyHooks = {
    SessionStart: [{ matcher: '', hooks: [{ type: 'command', command: 'node "' + path.join(hooksDir, 'session-start.js') + '"' }] }],
    PostToolUse: [{ matcher: 'Bash|Edit|Write|Read|Grep|Glob', hooks: [{ type: 'command', command: 'node "' + path.join(hooksDir, 'post-tool.js') + '"', async: true }] }],
    PostToolUseFailure: [{ matcher: '', hooks: [{ type: 'command', command: 'node "' + path.join(hooksDir, 'post-tool-failure.js') + '"', async: true }] }],
    SessionEnd: [{ matcher: '', hooks: [{ type: 'command', command: 'node "' + path.join(hooksDir, 'session-end.js') + '"', async: true }] }],
  };

  try {
    var settings = {};
    if (fs.existsSync(settingsPath)) settings = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
    if (!settings.hooks) settings.hooks = {};

    var events = Object.keys(buddyHooks);
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      if (!settings.hooks[ev]) settings.hooks[ev] = [];
      var already = settings.hooks[ev].some(function(h) {
        return h.hooks && h.hooks.some(function(hh) { return hh.command && hh.command.includes('buddy-rpg'); });
      });
      if (!already) settings.hooks[ev] = settings.hooks[ev].concat(buddyHooks[ev]);
    }

    var dir = path.dirname(settingsPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2), 'utf-8');
    return true;
  } catch (_) { return false; }
}

function printManualHooks() {
  var hooksDir = path.resolve(path.join(__dirname, '..', 'hooks'));
  console.log(C.dim + '  Add these to ~/.claude/settings.json hooks:' + RESET);
  console.log(C.dim + '  SessionStart: node "' + path.join(hooksDir, 'session-start.js') + '"' + RESET);
  console.log(C.dim + '  PostToolUse: node "' + path.join(hooksDir, 'post-tool.js') + '"' + RESET);
  console.log(C.dim + '  SessionEnd: node "' + path.join(hooksDir, 'session-end.js') + '"' + RESET);
}

// ── Status ──────────────────────────────────────────────────

function cmdStatus() {
  var data = engine.loadData();
  if (!data) { console.log(C.red + '\u274C Not initialized. Run: buddy-rpg init' + RESET); return; }

  // Check for level up
  if (data._justLeveledUp) {
    var lvl = engine.LEVELS.find(function(l) { return l.name === data._justLeveledUp; });
    if (lvl) console.log(card.renderLevelUp(data, lvl));
    delete data._justLeveledUp;
    engine.saveData(data);
  }

  var info = engine.getLevel(data.pet.xp, data.activeDays || 0);
  console.log(card.renderCard(data, info));
}

// ── History ─────────────────────────────────────────────────

function cmdHistory() {
  var data = engine.loadData();
  if (!data) { console.log(C.red + '\u274C Not initialized.' + RESET); return; }
  console.log('');
  console.log(C.bold + '  \u{1F4C8} ' + data.pet.name + '\'s growth log' + RESET);
  console.log('');
  if (data.history.length === 0) { console.log(C.dim + '  No records yet. Start coding!' + RESET); console.log(''); return; }
  console.log(C.dim + '  Date          XP       Sessions' + RESET);
  console.log(C.dim + '  \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500' + RESET);
  for (var i = Math.max(0, data.history.length - 15); i < data.history.length; i++) {
    var e = data.history[i];
    var bar = C.gold + '\u2593'.repeat(Math.min(15, Math.floor(e.xpGained / 10))) + RESET;
    console.log('  ' + e.date + '  ' + String(e.xpGained).padStart(6) + '    ' + String(e.sessions).padStart(2) + '  ' + bar);
  }
  console.log('');
}

// ── Reset ───────────────────────────────────────────────────

function cmdReset() {
  if (!engine.loadData()) { console.log(C.dim + '  Nothing to reset.' + RESET); return; }
  try {
    fs.unlinkSync(engine.DATA_FILE);
    console.log(C.gold + '  \u{1F5D1}  Data reset.' + RESET);
    console.log('  Run ' + C.cyan + 'buddy-rpg init' + RESET + ' to start fresh.');
  } catch (e) { console.log(C.red + '  Error: ' + e.message + RESET); }
}

// ── Main ────────────────────────────────────────────────────

var cmd = process.argv[2] || '';

if (!cmd) {
  // No argument: show status if initialized, otherwise run init
  if (engine.loadData()) cmdStatus();
  else cmdInit();
} else {
  switch (cmd) {
    case 'init': cmdInit(); break;
    case 'status': cmdStatus(); break;
    case 'history': cmdHistory(); break;
    case 'reset': cmdReset(); break;
    case '--help': case '-h': case 'help':
      console.log('');
      console.log(C.bold + '  buddy-rpg' + RESET + ' \u2014 RPG growth for your Claude Code Buddy');
      console.log('');
      console.log('  ' + C.cyan + 'buddy-rpg' + RESET + '          Show card (or init if first run)');
      console.log('  ' + C.cyan + 'buddy-rpg init' + RESET + '     Setup (paste /buddy card)');
      console.log('  ' + C.cyan + 'buddy-rpg status' + RESET + '   Show pet card');
      console.log('  ' + C.cyan + 'buddy-rpg history' + RESET + '  Growth log');
      console.log('  ' + C.cyan + 'buddy-rpg reset' + RESET + '    Reset all data');
      console.log('');
      break;
    default: console.log(C.red + '  Unknown: ' + cmd + RESET);
  }
}
