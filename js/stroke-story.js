// Data story for the stroke paper: one dot per patient in the held-out test
// set (50 with a stroke, 972 without). The chart stays in place while short
// steps scroll past and change it; the last step hands over the controls.
//
// Counts come from results/paper/table4.csv in the public reproduction repo
// (github.com/LambertAS/stroke-smote-vs-smoteenn): caught = recall x 50,
// alarms = caught / precision - caught. Accuracy is derived from the counts.
(function () {
  var story = document.querySelector('[data-stroke-story]');
  if (!story) return;

  var POS = 50, NEG = 972, N = POS + NEG;
  var DATA = {
    lr:  { name: 'Logistic regression', none: [0, 0], smote: [39, 237], enn: [41, 280] },
    svm: { name: 'SVM',                 none: [0, 0], smote: [37, 238], enn: [39, 280] },
    xgb: { name: 'XGBoost',             none: [2, 2], smote: [25, 88],  enn: [33, 168] }
  };
  var REGIME = { none: 'without resampling', smote: 'with SMOTE', enn: 'with SMOTE-ENN' };

  var stage = story.querySelector('.story__stage');
  var canvas = stage.querySelector('canvas');
  var ctx = canvas.getContext('2d');
  var steps = Array.prototype.slice.call(story.querySelectorAll('.story__step'));
  var LAST = steps.length - 1;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');

  // mulberry32: a seeded shuffle, so every visit shows the same picture.
  var seed = 42;
  var random = function () {
    seed = (seed + 0x6D2B79F5) | 0;
    var z = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z;
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
  var shuffled = function (n) {
    var a = [];
    for (var i = 0; i < n; i++) a.push(i);
    for (var j = n - 1; j > 0; j--) { var k = Math.floor(random() * (j + 1)), t = a[j]; a[j] = a[k]; a[k] = t; }
    return a;
  };
  var seat = shuffled(N), alarmRank = shuffled(NEG);

  // x, y, r move on springs; caught and alarm fade between 0 and 1.
  var dots = [];
  for (var i = 0; i < N; i++) {
    dots.push({ pos: i < POS, x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, tx: 0, ty: 0, tr: 0, ring: 0, tring: 0, on: 0, ton: 0, late: random(), wait: 0 });
  }

  var W = 0, H = 0, ink = {}, step = 0, running = false, last = 0;

  var choice = function (name) { return story.querySelector('input[name="' + name + '"]:checked').value; };
  var counts = function () {
    if (step < 3) return [0, 0];
    if (step === 3) return [39, 0];
    if (step === 4) return [39, 237];
    return DATA[choice('stroke-model')][choice('stroke-regime')];
  };

  // Where every dot belongs at the current step.
  var aim = function (jump) {
    if (!W) return;
    var small = W < 420, pad = small ? 14 : 30, w = W - pad * 2, h = H - pad * 2;
    var now = counts(), caught = now[0], alarms = now[1], split = step >= 2;

    var cols = Math.ceil(Math.sqrt(N * w / h)), gap = Math.min(w / cols, h / Math.ceil(N / cols));
    var crowdX = pad + (w - cols * gap) / 2, crowdY = pad + (h - Math.ceil(N / cols) * gap) / 2;

    var pc = w / 25 >= 13 ? 25 : 10, pg = Math.min(w / pc, 26, h * 0.3 / Math.ceil(POS / pc));
    var top = pad + Math.ceil(POS / pc) * pg + (small ? 12 : 24), rest = H - top - pad;
    var nc = Math.ceil(Math.sqrt(NEG * w / rest)), ng = Math.min(w / nc, rest / Math.ceil(NEG / nc));

    dots.forEach(function (d, n) {
      var k = n - POS;
      if (!split) {
        d.tx = crowdX + (seat[n] % cols + 0.5) * gap;
        d.ty = crowdY + (Math.floor(seat[n] / cols) + 0.5) * gap;
        d.tr = d.pos && step === 1 ? gap * 0.46 : gap * 0.24;
        d.ton = d.pos && step === 1 ? 1 : 0;
        d.tring = d.ton;
      } else if (d.pos) {
        d.tx = pad + (w - pc * pg) / 2 + (n % pc + 0.5) * pg;
        d.ty = pad + (Math.floor(n / pc) + 0.5) * pg;
        d.tr = pg * 0.38;
        d.ton = n < caught ? 1 : 0;
        d.tring = 1;
      } else {
        d.tx = pad + (w - nc * ng) / 2 + (k % nc + 0.5) * ng;
        d.ty = top + (Math.floor(k / nc) + 0.5) * ng;
        d.ton = alarmRank[k] < alarms ? 1 : 0;
        d.tr = ng * (d.ton ? 0.43 : 0.24);
      }
      d.wait = d.late * 0.3;
      if (jump || still.matches) {
        d.x = d.tx; d.y = d.ty; d.r = d.tr; d.vx = d.vy = d.vr = 0;
        d.on = d.ton; d.ring = d.tring; d.wait = 0;
      }
    });
    stage.classList.toggle('is-split', split);
    stage.setAttribute('data-caught', caught);
    stage.setAttribute('data-alarms', alarms);
    wake();
  };

  var circle = function (d, r) { ctx.moveTo(d.x + r, d.y); ctx.arc(d.x, d.y, Math.max(0, r), 0, 6.2832); };
  var each = function (test, draw) { for (var n = 0; n < N; n++) if (test(dots[n])) draw(dots[n]); };
  var fade = function (color, key, test) {
    ctx.fillStyle = color;
    each(function (d) { return test(d) && d[key] > 0.02; }, function (d) {
      ctx.globalAlpha = Math.min(1, d[key]);
      ctx.beginPath(); circle(d, d.r); ctx.fill();
    });
    ctx.globalAlpha = 1;
  };

  var K = 70, C = 2 * Math.sqrt(K); // a spring that settles without wobbling
  var frame = function (t) {
    var dt = Math.min(0.032, Math.max(0.001, (t - last) / 1000)), moving = false, ease = Math.min(1, dt * 9);
    last = t;
    for (var n = 0; n < N; n++) {
      var d = dots[n];
      if (d.wait > 0) { d.wait -= dt; moving = true; continue; }
      d.vx += (K * (d.tx - d.x) - C * d.vx) * dt; d.x += d.vx * dt;
      d.vy += (K * (d.ty - d.y) - C * d.vy) * dt; d.y += d.vy * dt;
      d.vr += (K * (d.tr - d.r) - C * d.vr) * dt; d.r += d.vr * dt;
      d.on += (d.ton - d.on) * ease;
      d.ring += (d.tring - d.ring) * ease;
      if (Math.abs(d.tx - d.x) + Math.abs(d.ty - d.y) + Math.abs(d.tr - d.r) > 0.06 || Math.abs(d.ton - d.on) + Math.abs(d.tring - d.ring) > 0.01) moving = true;
    }
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = ink.muted;
    ctx.beginPath();
    each(function (d) { return !d.pos || d.ring < 0.5; }, function (d) { circle(d, d.r); });
    ctx.fill();
    ctx.globalAlpha = 1;
    fade(ink.text, 'on', function (d) { return !d.pos; });
    ctx.strokeStyle = ink.muted;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    each(function (d) { return d.pos && d.ring >= 0.5; }, function (d) { circle(d, d.r - 0.75); });
    ctx.stroke();
    fade(ink.accent, 'on', function (d) { return d.pos; });
    running = moving;
    if (moving) requestAnimationFrame(frame);
  };
  var wake = function () {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  };

  var paint = function () {
    var css = getComputedStyle(stage);
    ink = { muted: css.getPropertyValue('--color-text-muted'), text: css.getPropertyValue('--color-text'), accent: css.getPropertyValue('--color-accent') };
    wake();
  };
  var fit = function () {
    var w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!w || (w === W && h === H)) return;
    W = w; H = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    aim(true);
  };

  // The step crossing the reading line is current. Worked out from positions,
  // so a long jump can't leave the chart behind.
  var pick = function () {
    var line = window.innerHeight * (window.innerWidth < 760 ? 0.86 : 0.66), now = 0;
    steps.forEach(function (el, n) { if (el.firstElementChild.getBoundingClientRect().top <= line) now = n; });
    if (now === step && steps[now].classList.contains('is-now')) return;
    step = now;
    steps.forEach(function (el, n) { el.classList.toggle('is-now', n === step); });
    aim();
  };
  var queued = false;
  window.addEventListener('scroll', function () {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; pick(); });
  }, { passive: true });

  // Controls in the last step.
  var out = {};
  Array.prototype.forEach.call(story.querySelectorAll('[data-out]'), function (el) { out[el.getAttribute('data-out')] = el; });
  var tell = function (announce) {
    var model = DATA[choice('stroke-model')], regime = choice('stroke-regime'), c = model[regime][0], a = model[regime][1];
    var acc = ((c + NEG - a) / N * 100).toFixed(1) + '%';
    out.acc.textContent = acc;
    out.caught.textContent = c + ' of ' + POS;
    out.alarms.textContent = a;
    if (announce) out.say.textContent = model.name + ' ' + REGIME[regime] + ': ' + acc + ' accurate, ' + c + ' of ' + POS + ' strokes caught, ' + a + ' false alarms.';
  };
  story.addEventListener('change', function () { tell(true); aim(); });

  paint();
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  fit();
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(canvas);
  else window.addEventListener('resize', fit);
  pick();
  tell(false); // also shows a choice the browser remembered
})();
