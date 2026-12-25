// Page background: contour lines over a density field, like a map of data.
// Scrolling moves the hills and the pointer raises one of its own. Each page has
// its own terrain. Nothing is drawn while nothing moves, and with reduced
// motion the map is drawn once and stays still.
(function () {
  var root = document.documentElement;
  var canvas = document.createElement('canvas');
  var g = canvas.getContext && canvas.getContext('2d');
  if (!g) return;
  canvas.className = 'contours';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(canvas, document.body.firstChild);

  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hovers = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // A fixed seed per page, so a page always shows the same map.
  var page = location.pathname.split('/').pop().replace('.html', '') || 'index';
  var seed = { index: 3, work: 11, research: 23, about: 37 }[page] || 5;
  var random = function () { seed = seed * 16807 % 2147483647; return seed / 2147483647; };
  var hills = [];
  for (var n = 0; n < 7; n++) {
    hills.push({ x: random() * 1.2 - 0.1, y: random() * 1.4 - 0.2, r: 0.16 + random() * 0.2, h: 0.5 + random() * 0.7, dx: random() - 0.5, dy: random() - 0.5 });
  }

  var CELL = 16, LEVELS = 9, STEP = 0.17, KEY = 5;
  var W = 0, H = 0, cols = 0, rows = 0, field = null, across = null, line = '', accent = '';
  var scroll = still ? 0 : window.scrollY, at = scroll;
  var mouse = { x: 0, y: 0 }, tip = { x: 0, y: 0, up: 0 }, over = 0;
  var running = false, last = 0;

  // Joins crossing points in pairs: the first starts a line, the second ends it.
  var pen = false;
  var to = function (x, y) { if (pen) g.lineTo(x, y); else g.moveTo(x, y); pen = !pen; };

  var draw = function () {
    var t = at / 1500, size = Math.max(W, H), i, j, k;
    var peaks = hills.map(function (p) {
      return [(p.x + Math.sin(t * p.dx * 3) * 0.16) * W, (p.y + Math.sin(t * p.dy * 3 + 1) * 0.2) * H, Math.pow(p.r * size, 2), p.h];
    });
    if (tip.up > 0.004) peaks.push([tip.x, tip.y, Math.pow(0.13 * size, 2), 0.75 * tip.up]);

    // Each hill is a product of a row and a column curve, so it is cheap to add up.
    field.fill(0);
    peaks.forEach(function (p) {
      var off;
      for (i = 0; i < cols; i++) { off = i * CELL - p[0]; across[i] = Math.exp(-off * off / p[2]); }
      for (j = 0; j < rows; j++) {
        off = j * CELL - p[1];
        var down = p[3] * Math.exp(-off * off / p[2]);
        if (down < 0.002) continue;
        for (i = 0; i < cols; i++) field[j * cols + i] += down * across[i];
      }
    });

    g.clearRect(0, 0, W, H);
    for (var level = 1; level <= LEVELS; level++) {
      var z = level * STEP;
      g.beginPath();
      for (j = 0; j < rows - 1; j++) {
        for (i = 0; i < cols - 1; i++) {
          k = j * cols + i;
          var a = field[k], b = field[k + 1], c = field[k + cols], d = field[k + cols + 1];
          var A = a > z, B = b > z, C = c > z, D = d > z;
          if (A === B && B === C && C === D) continue;
          var x = i * CELL, y = j * CELL;
          if (A !== B) to(x + CELL * (z - a) / (b - a), y);
          if (B !== D) to(x + CELL, y + CELL * (z - b) / (d - b));
          if (C !== D) to(x + CELL * (z - c) / (d - c), y + CELL);
          if (A !== C) to(x, y + CELL * (z - a) / (c - a));
        }
      }
      g.strokeStyle = level === KEY ? accent : line;
      g.globalAlpha = level === KEY ? 0.36 : 0.8;
      g.lineWidth = level === KEY ? 1.25 : 1;
      g.stroke();
    }
    g.globalAlpha = 1;
  };

  var frame = function (now) {
    var dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
    last = now;
    var follow = 1 - Math.exp(-dt * 7);
    at += (scroll - at) * follow;
    tip.x += (mouse.x - tip.x) * follow;
    tip.y += (mouse.y - tip.y) * follow;
    tip.up += (over - tip.up) * (1 - Math.exp(-dt * 4));
    draw();
    running = Math.abs(scroll - at) > 0.5 || Math.abs(over - tip.up) > 0.005 ||
      (over && Math.abs(mouse.x - tip.x) + Math.abs(mouse.y - tip.y) > 0.5);
    if (running) requestAnimationFrame(frame);
  };
  var wake = function () {
    if (running || still || !field) return; // no field yet: the window has no size
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  };

  var fit = function () {
    // Phones resize the window when the address bar hides; a taller canvas covers both.
    if (window.innerWidth === W && window.innerHeight <= H) return;
    W = window.innerWidth;
    H = window.innerHeight;
    var ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * ratio;
    canvas.height = H * ratio;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    cols = Math.ceil(W / CELL) + 1;
    rows = Math.ceil(H / CELL) + 1;
    field = new Float32Array(cols * rows);
    across = new Float32Array(cols);
    draw();
  };
  var ink = function () {
    var style = window.getComputedStyle(root);
    line = style.getPropertyValue('--color-border').trim();
    accent = style.getPropertyValue('--color-accent').trim();
    if (field) draw();
  };

  ink();
  fit();
  window.addEventListener('resize', fit);
  new MutationObserver(ink).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  if (still) return;
  window.addEventListener('scroll', function () { scroll = window.scrollY; wake(); }, { passive: true });
  if (hovers) {
    window.addEventListener('pointermove', function (evt) {
      // The hill rises where the pointer is, instead of travelling in from afar.
      if (tip.up < 0.02) { tip.x = evt.clientX; tip.y = evt.clientY; }
      mouse.x = evt.clientX;
      mouse.y = evt.clientY;
      over = 1;
      wake();
    }, { passive: true });
    root.addEventListener('pointerleave', function () { over = 0; wake(); });
  }
})();
