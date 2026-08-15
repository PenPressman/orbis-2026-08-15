// Automated tests for Orb Drop. Run with: node test.js
// Uses only Node built-ins — no dependencies.
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var P = require('./physics.js');

var passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ok - ' + name);
}

console.log('Orb Drop tests');

test('tiers are defined and ordered by radius', function () {
  assert.ok(P.TIERS.length >= 3, 'need several tiers');
  for (var i = 1; i < P.TIERS.length; i++) {
    assert.ok(P.TIERS[i].radius > P.TIERS[i - 1].radius, 'radii increase');
  }
});

test('nextTier promotes and caps at the top', function () {
  assert.strictEqual(P.nextTier(0), 1);
  assert.strictEqual(P.nextTier(P.TIERS.length - 1), null);
});

test('overlap detects touching orbs', function () {
  var a = { x: 0, y: 0, r: 10 };
  var b = { x: 15, y: 0, r: 10 };
  var c = { x: 100, y: 0, r: 10 };
  assert.ok(P.overlap(a, b), 'close orbs overlap');
  assert.ok(!P.overlap(a, c), 'far orbs do not overlap');
});

test('gravity pulls a dropped orb downward', function () {
  var w = new P.World(360, 520, 90);
  var orb = w.addOrb(180, 100, 0);
  var startY = orb.y;
  for (var i = 0; i < 10; i++) w.step();
  assert.ok(orb.y > startY, 'orb fell');
});

test('an orb settles on the floor without escaping', function () {
  var w = new P.World(360, 520, 90);
  var orb = w.addOrb(180, 100, 2);
  for (var i = 0; i < 400; i++) w.step();
  assert.ok(orb.y + orb.r <= w.height + 1, 'stays inside the jar');
  assert.ok(Math.abs(orb.vy) < 1.5, 'comes to rest');
});

test('two matching orbs merge into the next tier and score increases', function () {
  var w = new P.World(360, 520, 90);
  // Place two tier-0 orbs slightly overlapping near the floor.
  w.addOrb(178, 500, 0);
  w.addOrb(178 + P.orbRadius(0) * 2 - 4, 500, 0);
  var merged = false;
  for (var i = 0; i < 120 && !merged; i++) {
    var events = w.step();
    if (events.length) merged = true;
  }
  assert.ok(merged, 'a merge happened');
  assert.strictEqual(w.orbs.length, 1, 'two orbs became one');
  assert.strictEqual(w.orbs[0].tier, 1, 'promoted to tier 1');
  assert.ok(w.score > 0, 'score went up');
});

test('different tiers do not merge', function () {
  var w = new P.World(360, 520, 90);
  w.addOrb(150, 500, 0);
  w.addOrb(210, 500, 2);
  for (var i = 0; i < 200; i++) w.step();
  var tiers = w.orbs.map(function (o) { return o.tier; }).sort();
  assert.strictEqual(w.orbs.length, 2, 'both orbs remain');
  assert.deepStrictEqual(tiers, [0, 2], 'unchanged tiers');
});

test('a settled orb resting above the deadline triggers overflow', function () {
  var w = new P.World(360, 520, 90);
  var orb = w.addOrb(180, 40, 2); // above the deadline line (y=90)
  orb.vx = 0;
  orb.vy = 0;
  // Not overflowing immediately — it must persist above the line.
  assert.ok(!w.isOverflowing(), 'grace period before overflow');
  var over = false;
  for (var t = 0; t < 200; t++) {
    orb.vx = 0; orb.vy = 0; // keep it "settled" above the line
    if (w.isOverflowing()) { over = true; break; }
  }
  assert.ok(over, 'overflow detected after resting above the deadline');
});

test('a moving orb above the deadline does not trigger overflow', function () {
  var w = new P.World(360, 520, 90);
  var orb = w.addOrb(180, 40, 2);
  var over = false;
  for (var t = 0; t < 200; t++) {
    orb.vx = 5; orb.vy = 5; // still in motion
    if (w.isOverflowing()) over = true;
  }
  assert.ok(!over, 'motion resets the overflow timer');
});

// Smoke test: the page wires up the expected pieces.
test('index.html loads and references game elements', function () {
  var html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert.ok(/<canvas[^>]*id="game"/.test(html), 'has game canvas');
  assert.ok(/physics\.js/.test(html), 'includes physics.js');
  assert.ok(/game\.js/.test(html), 'includes game.js');
  assert.ok(/Orb Drop/i.test(html), 'has a title');
});

console.log('\nAll ' + passed + ' tests passed.');
