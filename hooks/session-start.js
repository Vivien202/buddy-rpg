#!/usr/bin/env node
var engine = require('../lib/engine');

var data = engine.loadData();
if (!data) process.exit(0);

engine.startSession(data);
var ctx = engine.generateContext(data);

process.stdout.write(JSON.stringify({
  hookSpecificOutput: {
    hookEventName: 'SessionStart',
    additionalContext: ctx
  }
}));
