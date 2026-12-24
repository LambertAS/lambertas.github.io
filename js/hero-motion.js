// Hero intro, no library. Everything is visible from the first paint: the
// words and the photo only move into place, so a slow or throttled device
// still shows the name at once. Reduced motion keeps the resting state.
(function () {
  if (!Element.prototype.animate) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // Arriving from another page already has its own movement.
  var arrived = document.documentElement.classList.contains('has-arrived');

  var EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';

  // --- Name: each word rises a little, one after another.
  if (!arrived) Array.prototype.forEach.call(document.querySelectorAll('.hero__word'), function (word, i) {
    word.animate(
      [{ transform: 'translateY(0.28em)' }, { transform: 'none' }],
      { duration: 700, delay: i * 70, easing: EASE, fill: 'backwards' }
    );
  });

  var svg = document.querySelector('.hero__calibration-svg');
  if (!svg) return;
  var dots = Array.prototype.slice.call(svg.querySelectorAll('.cal-dot'));
  var outlier = svg.querySelector('.cal-dot--outlier');
  var line = svg.querySelector('.cal-line');

  // --- Plot: the line draws while the points settle onto it from the
  // offsets authored on each dot (--sx/--sy). The flagged point holds still.
  if (line) line.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 700, delay: 200, easing: EASE, fill: 'backwards' });
  var settling = dots.filter(function (dot) { return dot !== outlier; }).map(function (dot, i) {
    var sx = parseFloat(dot.style.getPropertyValue('--sx')) || 0;
    var sy = parseFloat(dot.style.getPropertyValue('--sy')) || 0;
    return dot.animate(
      [{ transform: 'translate(' + sx + 'px,' + sy + 'px)' }, { transform: 'none' }],
      { duration: 900, delay: 200 + i * 6, easing: EASE, fill: 'backwards' }
    ).finished;
  });

  // --- Pointer: nearby points drift away and a crosshair reads the plot.
  // Desktop only, and the loop runs only while something is moving.
  if (!window.matchMedia('(pointer: fine) and (hover: hover)').matches) return;
  Promise.all(settling).then(function () {
    var RADIUS = 110, STRENGTH = 26;
    var field = dots.filter(function (dot) { return dot !== outlier; }).map(function (dot) {
      return { el: dot, cx: +dot.getAttribute('cx'), cy: +dot.getAttribute('cy'), x: 0, y: 0 };
    });
    var crossX = svg.querySelector('.cal-crosshair--x');
    var crossY = svg.querySelector('.cal-crosshair--y');
    var vb = svg.viewBox.baseVal;
    var mouse = null, running = false, last = 0;

    var frame = function (now) {
      // Same feel at any refresh rate.
      var k = 1 - Math.pow(0.86, Math.min(4, (now - last) / 16.7));
      last = now;
      var moving = false;
      field.forEach(function (p) {
        var tx = 0, ty = 0;
        if (mouse) {
          var dx = p.cx - mouse.x, dy = p.cy - mouse.y, dist = Math.sqrt(dx * dx + dy * dy) || 0.001;
          if (dist < RADIUS) {
            var force = (1 - dist / RADIUS) * STRENGTH;
            tx = dx / dist * force;
            ty = dy / dist * force;
          }
        }
        p.x += (tx - p.x) * k;
        p.y += (ty - p.y) * k;
        if (Math.abs(tx - p.x) + Math.abs(ty - p.y) > 0.05) moving = true;
        else { p.x = tx; p.y = ty; }
        p.el.style.transform = p.x || p.y ? 'translate(' + p.x.toFixed(2) + 'px,' + p.y.toFixed(2) + 'px)' : '';
      });
      running = moving;
      if (moving) requestAnimationFrame(frame);
    };
    var wake = function () {
      if (running) return;
      running = true;
      last = performance.now();
      requestAnimationFrame(frame);
    };
    var cross = function (on) {
      [crossX, crossY].forEach(function (c) { if (c) c.classList.toggle('is-active', on); });
    };

    svg.addEventListener('pointermove', function (evt) {
      var r = svg.getBoundingClientRect();
      mouse = { x: vb.x + (evt.clientX - r.left) * vb.width / r.width, y: vb.y + (evt.clientY - r.top) * vb.height / r.height };
      if (crossX) { crossX.setAttribute('x1', mouse.x); crossX.setAttribute('x2', mouse.x); }
      if (crossY) { crossY.setAttribute('y1', mouse.y); crossY.setAttribute('y2', mouse.y); }
      cross(true);
      wake();
    });
    svg.addEventListener('pointerleave', function () { mouse = null; cross(false); wake(); });
  }, function () {});
})();
