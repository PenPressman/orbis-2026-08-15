// Orb Drop — rendering, input and game loop. Physics lives in physics.js.
(function () {
  'use strict';

  var P = window.OrbPhysics;
  var TIERS = P.TIERS;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var W = canvas.width;
  var H = canvas.height;

  var scoreEl = document.getElementById('score');
  var bestEl = document.getElementById('best');
  var overlay = document.getElementById('overlay');
  var overScore = document.getElementById('over-score');
  var restartBtn = document.getElementById('restart');
  var preview = document.getElementById('preview');
  var pctx = preview.getContext('2d');

  var DEADLINE_Y = 90; // orbs resting above this line lose the game

  var world, aimX, currentTier, nextDropTier, dropCooldown, gameOver, best;
  var pops = []; // merge flash effects

  function randomDropTier() {
    return Math.floor(Math.random() * (P.MAX_DROP_TIER + 1));
  }

  function reset() {
    world = new P.World(W, H, DEADLINE_Y);
    aimX = W / 2;
    currentTier = randomDropTier();
    nextDropTier = randomDropTier();
    dropCooldown = 0;
    gameOver = false;
    pops = [];
    best = Number(localStorage.getItem('orbdrop_best') || 0);
    bestEl.textContent = best;
    overlay.classList.remove('show');
    drawPreview();
  }

  function drawOrb(context, x, y, r, tier) {
    var t = TIERS[tier];
    var grad = context.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.25, t.color);
    grad.addColorStop(1, shade(t.color, -0.35));
    context.save();
    context.shadowColor = t.color;
    context.shadowBlur = r * 0.6;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fillStyle = grad;
    context.fill();
    context.restore();
    // little sheen
    context.beginPath();
    context.arc(x - r * 0.3, y - r * 0.35, r * 0.22, 0, Math.PI * 2);
    context.fillStyle = 'rgba(255,255,255,0.55)';
    context.fill();
  }

  // Darken/lighten a #rrggbb color by amt in [-1, 1].
  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    function adj(c) { return Math.max(0, Math.min(255, Math.round(c + c * amt))); }
    return 'rgb(' + adj(r) + ',' + adj(g) + ',' + adj(b) + ')';
  }

  function drawPreview() {
    pctx.clearRect(0, 0, preview.width, preview.height);
    var r = Math.min(24, TIERS[nextDropTier].radius);
    drawOrb(pctx, preview.width / 2, preview.height / 2, r, nextDropTier);
  }

  function drop() {
    if (gameOver || dropCooldown > 0) return;
    var r = P.orbRadius(currentTier);
    var x = Math.max(r, Math.min(W - r, aimX));
    world.addOrb(x, 60, currentTier);
    currentTier = nextDropTier;
    nextDropTier = randomDropTier();
    dropCooldown = 22; // brief pause between drops
    drawPreview();
  }

  function update() {
    if (!gameOver) {
      if (dropCooldown > 0) dropCooldown--;
      var events = world.step();
      for (var i = 0; i < events.length; i++) {
        pops.push({ x: events[i].x, y: events[i].y, life: 18, gained: events[i].gained });
      }
      scoreEl.textContent = world.score;

      if (world.score > best) {
        best = world.score;
        bestEl.textContent = best;
        localStorage.setItem('orbdrop_best', best);
      }

      if (world.isOverflowing()) endGame();
    }

    for (var j = pops.length - 1; j >= 0; j--) {
      pops[j].life--;
      if (pops[j].life <= 0) pops.splice(j, 1);
    }
  }

  function endGame() {
    gameOver = true;
    overScore.textContent = 'You scored ' + world.score + ' points.';
    overlay.classList.add('show');
  }

  function render() {
    ctx.clearRect(0, 0, W, H);

    // deadline line
    ctx.strokeStyle = 'rgba(253,121,168,0.5)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(0, DEADLINE_Y);
    ctx.lineTo(W, DEADLINE_Y);
    ctx.stroke();
    ctx.setLineDash([]);

    // aim guide + pending orb
    if (!gameOver) {
      var r = P.orbRadius(currentTier);
      var x = Math.max(r, Math.min(W - r, aimX));
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.moveTo(x, 60);
      ctx.lineTo(x, H);
      ctx.stroke();
      drawOrb(ctx, x, 60, r, currentTier);
    }

    // orbs
    for (var i = 0; i < world.orbs.length; i++) {
      var o = world.orbs[i];
      drawOrb(ctx, o.x, o.y, o.r, o.tier);
    }

    // merge pops
    for (var k = 0; k < pops.length; k++) {
      var p = pops[k];
      ctx.globalAlpha = p.life / 18;
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('+' + p.gained, p.x, p.y - (18 - p.life));
      ctx.globalAlpha = 1;
    }
  }

  function loop() {
    update();
    render();
    requestAnimationFrame(loop);
  }

  // Input
  function pointerX(evt) {
    var rect = canvas.getBoundingClientRect();
    var clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
    return (clientX - rect.left) * (W / rect.width);
  }
  canvas.addEventListener('mousemove', function (e) { aimX = pointerX(e); });
  canvas.addEventListener('mousedown', function (e) { aimX = pointerX(e); drop(); });
  canvas.addEventListener('touchmove', function (e) { aimX = pointerX(e); e.preventDefault(); }, { passive: false });
  canvas.addEventListener('touchstart', function (e) { aimX = pointerX(e); drop(); e.preventDefault(); }, { passive: false });
  restartBtn.addEventListener('click', reset);

  reset();
  loop();
})();
