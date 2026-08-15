// Orb Drop — hand-rolled circle physics and merge logic.
// Written to run in both the browser (attached to window) and Node (module.exports)
// so the same code powers the game and the automated tests.

(function (root) {
  'use strict';

  // Orb tiers, smallest to largest. Each merge promotes to the next tier.
  // Radii grow gently so the jar stays playable.
  var TIERS = [
    { name: 'Mote',       radius: 14, color: '#8be9fd', score: 1 },
    { name: 'Spark',      radius: 19, color: '#a29bfe', score: 3 },
    { name: 'Comet',      radius: 25, color: '#74b9ff', score: 6 },
    { name: 'Moon',       radius: 32, color: '#dfe6e9', score: 10 },
    { name: 'Planet',     radius: 40, color: '#55efc4', score: 15 },
    { name: 'Ringworld',  radius: 49, color: '#ffeaa7', score: 21 },
    { name: 'Star',       radius: 59, color: '#fab1a0', score: 28 },
    { name: 'Giant',      radius: 70, color: '#ff7675', score: 36 },
    { name: 'Nebula',     radius: 82, color: '#fd79a8', score: 45 }
  ];

  // Only the first several tiers can be dropped by the player; larger ones
  // are only reachable by merging.
  var MAX_DROP_TIER = 4;

  function orbRadius(tier) {
    return TIERS[tier].radius;
  }

  // The tier produced by merging two orbs of the given tier, or null if the
  // orb is already the largest tier (largest orbs simply vanish on merge).
  function nextTier(tier) {
    if (tier >= TIERS.length - 1) return null;
    return tier + 1;
  }

  // Distance-based overlap test between two orbs.
  function overlap(a, b) {
    var dx = b.x - a.x;
    var dy = b.y - a.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    return dist < a.r + b.r;
  }

  var GRAVITY = 0.5;
  var RESTITUTION = 0.2; // bounciness
  var FRICTION = 0.98;
  var MERGE_SLACK = 2;   // orbs must be this close (px) beyond touching to merge

  function World(width, height, deadlineY) {
    this.width = width;
    this.height = height;
    // Orbs resting above this line for too long ends the game.
    this.deadlineY = deadlineY;
    this.orbs = [];
    this.nextId = 1;
    this.score = 0;
  }

  World.prototype.addOrb = function (x, y, tier) {
    var orb = {
      id: this.nextId++,
      x: x,
      y: y,
      vx: 0,
      vy: 0,
      tier: tier,
      r: orbRadius(tier),
      merged: false,
      // How long (in steps) the orb has spent above the deadline line.
      aboveTime: 0
    };
    this.orbs.push(orb);
    return orb;
  };

  // Advance the simulation by one fixed step. Returns the list of merge
  // events that happened this step (useful for effects and tests).
  World.prototype.step = function () {
    var i, j, a, b;
    var orbs = this.orbs;

    // Integrate motion + walls/floor.
    for (i = 0; i < orbs.length; i++) {
      a = orbs[i];
      a.vy += GRAVITY;
      a.x += a.vx;
      a.y += a.vy;
      a.vx *= FRICTION;

      if (a.x - a.r < 0) { a.x = a.r; a.vx = -a.vx * RESTITUTION; }
      if (a.x + a.r > this.width) { a.x = this.width - a.r; a.vx = -a.vx * RESTITUTION; }
      if (a.y + a.r > this.height) {
        a.y = this.height - a.r;
        a.vy = -a.vy * RESTITUTION;
      }
    }

    // Resolve collisions and detect merges.
    var merges = [];
    for (i = 0; i < orbs.length; i++) {
      for (j = i + 1; j < orbs.length; j++) {
        a = orbs[i];
        b = orbs[j];
        if (a.merged || b.merged) continue;

        var dx = b.x - a.x;
        var dy = b.y - a.y;
        var dist = Math.sqrt(dx * dx + dy * dy) || 0.0001;
        var minDist = a.r + b.r;

        if (dist < minDist) {
          if (a.tier === b.tier && dist < minDist + MERGE_SLACK) {
            merges.push({ a: a, b: b });
            continue;
          }
          // Push the two orbs apart so they don't overlap.
          var overlapAmt = minDist - dist;
          var nx = dx / dist;
          var ny = dy / dist;
          var push = overlapAmt / 2;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;

          // Simple velocity exchange along the collision normal.
          var relVel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (relVel < 0) {
            var impulse = -(1 + RESTITUTION) * relVel / 2;
            a.vx -= impulse * nx;
            a.vy -= impulse * ny;
            b.vx += impulse * nx;
            b.vy += impulse * ny;
          }
        }
      }
    }

    // Apply merges.
    var results = [];
    for (i = 0; i < merges.length; i++) {
      a = merges[i].a;
      b = merges[i].b;
      if (a.merged || b.merged) continue;
      a.merged = true;
      b.merged = true;
      var promoted = nextTier(a.tier);
      var midX = (a.x + b.x) / 2;
      var midY = (a.y + b.y) / 2;
      var gained;
      if (promoted === null) {
        // Two of the biggest orbs annihilate into a big score bonus.
        gained = TIERS[a.tier].score * 4;
      } else {
        var born = this.addOrb(midX, midY, promoted);
        born.vy = -3; // little celebratory pop
        gained = TIERS[promoted].score;
      }
      this.score += gained;
      results.push({ x: midX, y: midY, tier: a.tier, gained: gained });
    }

    // Remove merged orbs.
    if (merges.length) {
      this.orbs = this.orbs.filter(function (o) { return !o.merged; });
    }

    return results;
  };

  // Returns true if any settled orb has been stacked above the deadline
  // line long enough to end the game.
  World.prototype.isOverflowing = function (limitSteps) {
    limitSteps = limitSteps || 90;
    var over = false;
    for (var i = 0; i < this.orbs.length; i++) {
      var o = this.orbs[i];
      var slow = Math.abs(o.vy) < 0.6 && Math.abs(o.vx) < 0.6;
      if (o.y - o.r < this.deadlineY && slow) {
        o.aboveTime++;
        if (o.aboveTime > limitSteps) over = true;
      } else {
        o.aboveTime = 0;
      }
    }
    return over;
  };

  var api = {
    TIERS: TIERS,
    MAX_DROP_TIER: MAX_DROP_TIER,
    GRAVITY: GRAVITY,
    orbRadius: orbRadius,
    nextTier: nextTier,
    overlap: overlap,
    World: World
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.OrbPhysics = api;
  }
})(typeof window !== 'undefined' ? window : this);
