#!/usr/bin/env node
var engine = require('../lib/engine');
var chunks = [];
process.stdin.on('data', function(c) { chunks.push(c); });
process.stdin.on('end', function() {
  var data = engine.loadData();
  if (!data) process.exit(0);
  engine.endSession(data);
});
