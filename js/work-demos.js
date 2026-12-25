// Four small demos on the Work page. Every number in them is invented and the
// page says so. The markup is each demo's first view, so without JS it is a
// still picture. With reduced motion, changes are instant.
(function () {
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var all = function (box, sel) { return Array.prototype.slice.call(box.querySelectorAll(sel)); };

  // One spring per moving value. draw(values) runs only while something moves.
  var springs = function (start, draw) {
    var s = start.map(function (x) { return { x: x, v: 0, to: x, wait: 0 }; });
    var running = false, last = 0;
    var paint = function () { draw(s.map(function (p) { return p.x; })); };
    var frame = function (now) {
      var dt = Math.min(0.03, (now - last) / 1000), busy = false;
      last = now;
      s.forEach(function (p) {
        if (p.wait > 0) { p.wait -= dt; busy = true; return; }
        p.v += ((p.to - p.x) * 130 - p.v * 19) * dt;
        p.x += p.v * dt;
        if (Math.abs(p.to - p.x) + Math.abs(p.v) > 0.05) busy = true;
        else { p.x = p.to; p.v = 0; }
      });
      paint();
      running = busy;
      if (busy) requestAnimationFrame(frame);
    };
    return function (targets, wait) {
      s.forEach(function (p, i) { p.to = targets[i]; p.wait = wait ? wait(i) : 0; });
      if (still) { s.forEach(function (p) { p.x = p.to; p.v = p.wait = 0; }); paint(); return; }
      if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    };
  };
  var onPick = function (box, show) {
    // A reload can bring back an earlier choice; the picture starts from the first.
    all(box, 'input').forEach(function (input) { input.checked = input.defaultChecked; });
    box.addEventListener('change', function (evt) { box.dataset.view = evt.target.value; show(evt.target.value); });
  };
  var say = function (box, text) { box.querySelector('.demo__say').textContent = text; };

  // --- Data quality: sort whole rows, or one column only.
  var sort = document.querySelector('[data-demo="sort"]');
  if (sort) {
    var TEAM = ['B', 'A', 'C', 'A', 'C', 'B', 'C', 'B', 'A'], SCORE = [3, 5, 1, 5, 2, 3, 2, 4, 4];
    var asIs = TEAM.map(function (t, i) { return i; });
    var sorted = asIs.slice().sort(function (a, b) { return TEAM[a] < TEAM[b] ? -1 : TEAM[a] > TEAM[b] ? 1 : a - b; });
    var VIEWS = { export: [asIs, asIs], both: [sorted, sorted], half: [sorted, asIs] };
    var SAID = {
      export: 'Team A scores highest and Team C lowest. Every score sits beside its own team.',
      both: 'Sorted, and still right. Each score travelled with its team.',
      half: 'It looks tidy, but all nine scores now sit beside the wrong row. The gap between teams has vanished.'
    };
    var teams = all(sort, '.team'), scores = all(sort, '.score'), links = all(sort, '.link'), now = all(sort, '.now'), num = all(sort, '.num');
    var rowY = function (i) { return 34 + i * 28; };
    var meanX = function (v) { return 8 + (v - 1) / 4 * 204; };
    var targets = function (view) {
      var left = VIEWS[view][0], right = VIEWS[view][1], out = [];
      left.forEach(function (id, pos) { out[id] = rowY(pos); });
      right.forEach(function (id, pos) { out[9 + id] = rowY(pos); });
      ['A', 'B', 'C'].forEach(function (t, k) {
        var sum = 0;
        left.forEach(function (id, pos) { if (TEAM[id] === t) sum += SCORE[right[pos]]; });
        out[18 + k] = meanX(sum / 3);
      });
      return out;
    };
    var moveRows = springs(targets('export'), function (x) {
      for (var i = 0; i < 9; i++) {
        teams[i].setAttribute('transform', 'translate(0 ' + x[i] + ')');
        scores[i].setAttribute('transform', 'translate(0 ' + x[9 + i] + ')');
        // A thread ties each team to the score that is really its own.
        links[i].setAttribute('d', 'M74 ' + x[i] + 'C118 ' + x[i] + ' 132 ' + x[9 + i] + ' 176 ' + x[9 + i]);
      }
      for (var k = 0; k < 3; k++) {
        now[k].setAttribute('cx', x[18 + k]);
        num[k].textContent = (1 + (x[18 + k] - 8) / 204 * 4).toFixed(1);
      }
    });
    onPick(sort, function (view) {
      moveRows(targets(view), function (i) { return i < 18 ? VIEWS[view][i < 9 ? 0 : 1].indexOf(i % 9) * 0.03 : 0.35; });
      say(sort, SAID[view]);
    });
  }

  // --- Pulse survey: six of twelve people, drawn at random or group by group.
  var sample = document.querySelector('[data-demo="sample"]');
  if (sample) {
    // People 0 to 5 are favourable, 6 to 9 neutral, 10 and 11 unfavourable.
    var panels = all(sample, '.draw'), GROUPS = [[0, 6, 3], [6, 10, 2], [10, 12, 1]];
    var counts = [[0, 0, 0, 0, 1, 0, 0], [0, 0, 0, 1, 0, 0, 0]], draws = 1;
    var pick = function (from, to, n) {
      var pool = [], out = [];
      for (var i = from; i < to; i++) pool.push(i);
      while (n--) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      return out;
    };
    var bars = [0, 1].map(function (side) {
      var rects = all(panels[side], '.bar');
      return springs(counts[side].map(function (c) { return c * 56; }), function (x) {
        x.forEach(function (h, i) { h = Math.max(0, h); rects[i].setAttribute('height', h); rects[i].setAttribute('y', 176 - h); });
      });
    });
    var pct = function (n) { return Math.round(n / 6 * 100) + '%'; };
    var draw = function (times) {
      var last;
      for (var t = 0; t < times; t++) {
        last = [pick(0, 12, 6), [].concat.apply([], GROUPS.map(function (g) { return pick(g[0], g[1], g[2]); }))];
        last.forEach(function (chosen, side) { counts[side][chosen.filter(function (p) { return p < 6; }).length]++; });
        draws++;
      }
      last.forEach(function (chosen, side) {
        all(panels[side], '.person').forEach(function (p, i) { p.classList.toggle('is-in', chosen.indexOf(i) >= 0); });
        panels[side].querySelector('.num').textContent = pct(chosen.filter(function (p) { return p < 6; }).length);
        bars[side](counts[side].map(function (c) { return c / draws * 56; }));
      });
      var seen = counts[0].map(function (c, i) { return c ? i : -1; }).filter(function (i) { return i >= 0; });
      say(sample, 'After ' + draws + ' draws, random has said anything from ' + pct(seen[0]) + ' to ' + pct(seen[seen.length - 1]) + '. Group by group has said 50% every time, which is the true figure.');
      sample.dataset.draws = draws;
    };
    all(sample, '[data-draw]').forEach(function (b) { b.addEventListener('click', function () { draw(+b.dataset.draw); }); });
  }

  // --- SLA: the same tickets, three ways to treat the unfinished ones.
  var sla = document.querySelector('[data-demo="tickets"]');
  if (sla) {
    // Tickets 0 to 11 closed on time, 12 to 15 closed late, 16 to 23 unfinished.
    var dots = all(sla, '.ticket'), big = sla.querySelector('.demo__big'), heads = all(sla, '.pile-n');
    var PILE = { late: 1, closed: 2, ontime: 0 }, X = [18, 118, 218];
    var TOLD = {
      late: 'Eight tickets nobody has finished are marked late, so the team looks worse than it is.',
      closed: 'Only tickets with a result are counted. The unfinished eight wait outside.',
      ontime: 'Eight tickets get credit for work nobody has finished, so the team looks better than it is.'
    };
    var place = function (view) {
      var n = [0, 0, 0], xy = [];
      dots.forEach(function (d, i) {
        var p = i < 12 ? 0 : i < 16 ? 1 : PILE[view], k = n[p]++;
        xy.push(X[p] + (k % 4) * 19, 46 + Math.floor(k / 4) * 19);
      });
      xy.push(n[0] / (n[0] + n[1]) * 100);
      xy.n = n;
      return xy;
    };
    var moveTickets = springs(place('late'), function (x) {
      dots.forEach(function (d, i) { d.setAttribute('transform', 'translate(' + x[i * 2] + ' ' + x[i * 2 + 1] + ')'); });
      big.textContent = Math.round(x[48]) + '%';
    });
    onPick(sla, function (view) {
      var to = place(view);
      moveTickets(to, function (i) { return i >= 32 && i < 48 ? Math.floor((i - 32) / 2) * 0.03 : 0; });
      heads.forEach(function (h, i) { h.textContent = to.n[i]; });
      say(sla, TOLD[view]);
    });
  }

  // --- Performance system: one screen for everyone, or one for each role.
  var roles = document.querySelector('[data-demo="roles"]');
  if (roles) {
    var blocks = all(roles, '.block');
    // x, y, width, height, opacity for: own goals, review, team, countdown, access.
    var LAYOUT = {
      everyone: [[12, 40, 88, 62, 1], [106, 40, 88, 62, 1], [200, 40, 88, 62, 1], [12, 108, 135, 62, 1], [153, 108, 135, 62, 1]],
      associate: [[12, 40, 176, 130, 1], [194, 40, 94, 130, 1], [294, 40, 88, 62, 0], [12, 182, 135, 62, 0], [153, 182, 135, 62, 0]],
      leader: [[12, 112, 135, 58, 1], [153, 112, 135, 58, 1], [12, 40, 276, 66, 1], [12, 182, 135, 62, 0], [153, 182, 135, 62, 0]],
      admin: [[-96, 40, 88, 62, 0], [-96, 108, 88, 62, 0], [12, 112, 176, 58, 1], [12, 40, 276, 66, 1], [194, 112, 94, 58, 1]]
    };
    var HEARD = {
      everyone: 'One screen for everyone: staff see a deadline countdown and settings that are not theirs to use.',
      associate: 'An associate sees their own work, with room to read it.',
      leader: 'A people leader sees the team first, then their own work.',
      admin: 'Only the admin sees the deadline countdown and the access settings.'
    };
    var flat = function (view) { return [].concat.apply([], LAYOUT[view].map(function (b) { return [b[0], b[1], b[2], b[3], b[4] * 100]; })); };
    var moveBlocks = springs(flat('everyone'), function (x) {
      blocks.forEach(function (b, i) {
        var o = i * 5, w = Math.max(20, x[o + 2]), h = Math.max(20, x[o + 3]), rect = b.firstElementChild, lines = b.lastElementChild;
        b.setAttribute('transform', 'translate(' + x[o] + ' ' + x[o + 1] + ')');
        b.style.opacity = Math.max(0, Math.min(1, x[o + 4] / 100));
        rect.setAttribute('width', w);
        rect.setAttribute('height', h);
        lines.setAttribute('d', 'M10 34H' + (w - 14) + 'M10 45H' + (w * 0.66));
      });
    });
    onPick(roles, function (view) { moveBlocks(flat(view)); say(roles, HEARD[view]); });
  }
})();
