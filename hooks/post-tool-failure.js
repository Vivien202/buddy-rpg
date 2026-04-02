#!/usr/bin/env node
var engine = require('../lib/engine');
var chunks = [];
process.stdin.on('data', function(c) { chunks.push(c); });
process.stdin.on('end', function() {
  var data = engine.loadData();
  if (!data) process.exit(0);
  var toolName = 'other';
  try {
    var input = JSON.parse(Buffer.concat(chunks).toString());
    toolName = input.tool_name || input.toolName || 'other';
  } catch (_) {}
  engine.recordToolUse(data, toolName, false);
});
