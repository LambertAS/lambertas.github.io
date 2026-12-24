// Interactive dot figure for the stroke paper: one dot per patient in the
// held-out test set (50 with a stroke, 972 without).
// Counts come from results/paper/table4.csv in the public reproduction repo
// (github.com/LambertAS/stroke-smote-vs-smoteenn): caught = recall x 50,
// alarms = caught / precision - caught. Accuracy is derived from the counts.
(function () {
  var fig = document.querySelector('[data-stroke-dots]');
  if (!fig) return;

  var POS = 50, NEG = 972;
  var DATA = {
    lr:  { name: 'Logistic regression', none: [0, 0], smote: [39, 237], enn: [41, 280] },
    svm: { name: 'SVM',                 none: [0, 0], smote: [37, 238], enn: [39, 280] },
    xgb: { name: 'XGBoost',             none: [2, 2], smote: [25, 88],  enn: [33, 168] }
  };
  var REGIME = { none: 'without resampling', smote: 'with SMOTE', enn: 'with SMOTE-ENN' };

  // Fixed shuffle, so false alarms scatter the same way on every visit.
  var order = [];
  for (var i = 0; i < NEG; i++) order.push(i);
  var seed = 42;
  for (var j = NEG - 1; j > 0; j--) {
    // mulberry32: small seeded generator, even enough not to clump
    seed = (seed + 0x6D2B79F5) | 0;
    var z = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z;
    var k = Math.floor(((z ^ (z >>> 14)) >>> 0) / 4294967296 * (j + 1)), t = order[j];
    order[j] = order[k]; order[k] = t;
  }

  var fill = function (sel, n, rankOf) {
    var box = fig.querySelector(sel), frag = document.createDocumentFragment(), ranked = [];
    for (var n0 = 0; n0 < n; n0++) {
      var dot = document.createElement('i');
      ranked[rankOf(n0)] = dot;
      frag.appendChild(dot);
    }
    box.appendChild(frag);
    return ranked;
  };
  var pos = fill('[data-dots="pos"]', POS, function (n) { return n; });
  var neg = fill('[data-dots="neg"]', NEG, function (n) { return order[n]; });

  // Light the first `count` dots; each change runs in rank order within 400ms.
  var light = function (dots, count, was) {
    var span = Math.max(1, Math.abs(count - was)), from = Math.min(count, was);
    for (var n = from; n < from + span && n < dots.length; n++) {
      var step = count > was ? n - from : from + span - 1 - n;
      dots[n].style.setProperty('--d', Math.round(step / span * 400) + 'ms');
      dots[n].classList.toggle('is-lit', n < count);
    }
  };

  var out = {
    acc: fig.querySelector('[data-out="acc"]'),
    caught: fig.querySelector('[data-out="caught"]'),
    alarms: fig.querySelector('[data-out="alarms"]'),
    say: fig.querySelector('[data-out="say"]')
  };
  var state = { caught: 0, alarms: 0 };

  var read = function (name) { return fig.querySelector('input[name="' + name + '"]:checked').value; };
  var render = function (announce) {
    var model = DATA[read('stroke-model')], regime = read('stroke-regime');
    var caught = model[regime][0], alarms = model[regime][1];
    var acc = ((caught + NEG - alarms) / (POS + NEG) * 100).toFixed(1) + '%';
    light(pos, caught, state.caught);
    light(neg, alarms, state.alarms);
    state = { caught: caught, alarms: alarms };
    out.acc.textContent = acc;
    out.caught.textContent = caught + ' of ' + POS;
    out.alarms.textContent = alarms;
    if (announce) {
      out.say.textContent = model.name + ' ' + REGIME[regime] + ': ' + acc + ' accurate, ' +
        caught + ' of ' + POS + ' strokes caught, ' + alarms + ' false alarms.';
    }
  };
  fig.addEventListener('change', function () { render(true); });
  render(false); // also restores a choice the browser remembered
})();
