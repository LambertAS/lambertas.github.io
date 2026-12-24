// Three Home card pictures answer the pointer. Mouse and trackpad only, and
// only when motion is allowed; everyone else sees the finished drawing.
(function () {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Pointer position in the drawing's own units.
  var local = function (svg, evt) {
    var r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
    return { x: (evt.clientX - r.left) * vb.width / r.width, y: (evt.clientY - r.top) * vb.height / r.height };
  };

  // SLA: the looked-up target is wherever the pointer's row and column meet.
  var sla = document.querySelector('.pic--sla');
  if (sla) {
    var COLS = 8, ROWS = 5, cells = Array.prototype.slice.call(sla.querySelectorAll('.cell'));
    var look = function (row, col) {
      cells.forEach(function (cell, n) {
        var r = Math.floor(n / COLS), c = n % COLS, hit = r === row && c === col;
        cell.classList.toggle('cell--key', hit);
        cell.classList.toggle('cell--lit', !hit && ((r === row && c < col) || (c === col && r < row)));
      });
    };
    var at = '';
    var slaPanel = sla.closest('.card__panel');
    slaPanel.addEventListener('pointermove', function (evt) {
      var p = local(sla, evt), vb = sla.viewBox.baseVal;
      var col = Math.max(0, Math.min(COLS - 1, Math.floor(p.x / vb.width * COLS)));
      var row = Math.max(0, Math.min(ROWS - 1, Math.floor(p.y / vb.height * ROWS)));
      if (at === row + ',' + col) return;
      at = row + ',' + col;
      sla.classList.remove('is-playing');
      look(row, col);
    });
    slaPanel.addEventListener('pointerleave', function () { at = ''; look(3, 5); });
  }

  // Reports and sound wave: pieces near the pointer swell, on a spring each,
  // and the loop sleeps as soon as everything is at rest.
  var ripple = function (svg, pieces, reach, amount, axis) {
    if (!svg || !pieces.length) return;
    var items = pieces.map(function (el) {
      var b = el.getBBox();
      return { el: el, x: b.x + b.width / 2, y: b.y + b.height / 2, s: 0, v: 0 };
    });
    var mouse = null, running = false, last = 0;
    var frame = function (t) {
      var dt = Math.min(0.032, Math.max(0.001, (t - last) / 1000)), moving = false;
      last = t;
      items.forEach(function (it) {
        var goal = 0;
        if (mouse) {
          var dx = it.x - mouse.x, dy = axis === 'x' ? 0 : it.y - mouse.y, d = Math.sqrt(dx * dx + dy * dy);
          if (d < reach) { goal = 1 - d / reach; goal *= goal * (3 - 2 * goal); }
        }
        it.v += (170 * (goal - it.s) - 20 * it.v) * dt;
        it.s += it.v * dt;
        if (Math.abs(goal - it.s) > 0.003 || Math.abs(it.v) > 0.01) moving = true;
        else { it.s = goal; it.v = 0; }
        var k = (1 + it.s * amount).toFixed(3);
        it.el.style.transform = it.s ? (axis === 'x' ? 'scaleY(' + k + ')' : 'scale(' + k + ')') : '';
      });
      running = moving;
      if (moving) requestAnimationFrame(frame);
    };
    var wake = function () { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
    var panel = svg.closest('.card__panel');
    panel.addEventListener('pointermove', function (evt) {
      mouse = local(svg, evt);
      svg.classList.remove('is-playing');
      wake();
    });
    panel.addEventListener('pointerleave', function () { mouse = null; wake(); });
  };
  var list = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };
  ripple(document.querySelector('.pic--for-wide'), list('.pic--for-wide .sheet'), 95, 0.32);
  ripple(document.querySelector('.pic--audio'), list('.pic--audio .wave'), 70, 0.55, 'x');
})();
