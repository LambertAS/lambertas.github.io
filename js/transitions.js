// Page-to-page transitions. Loaded in the <head>: 'pagereveal' fires before the
// first paint, so its listener must already exist by then. Browsers without
// cross-page view transitions just change page.
//
// Three cases, decided by the page being opened:
//   morph    a Home card grows into its entry, or an entry shrinks into its card
//   forward  the new page is further right in the menu, so it comes from the right
//   back     the new page is further left, so it comes from the left
(function () {
  var MENU = ['index.html', 'work.html', 'research.html', 'about.html'];
  var place = function (url) { return MENU.indexOf(new URL(url).pathname.split('/').pop() || 'index.html'); };
  // js/motion.js asks which menu link the visitor came from.
  window.cameFrom = function () {
    var from = 'PageRevealEvent' in window && window.navigation && navigation.activation && navigation.activation.from;
    return from && from.url && navigation.activation.navigationType !== 'reload' ? place(from.url) : -1;
  };
  var VISUAL = '.card__frame, .diagram, .demo__stage, .story__stage, .chart-slot';
  var TITLE = '.card__title, .entry__title';

  // Name one picture and one title, so only that pair morphs.
  var nameUp = function (box) {
    var v = box.querySelector(VISUAL), t = box.querySelector(TITLE);
    if (v) v.style.viewTransitionName = 'entry-visual';
    if (t) t.style.viewTransitionName = 'entry-title';
    return function () {
      if (v) v.style.viewTransitionName = '';
      if (t) t.style.viewTransitionName = '';
    };
  };
  var onScreen = function (el) {
    var r = el && el.getBoundingClientRect();
    return r && r.bottom > 80 && r.top < window.innerHeight - 80;
  };

  var clearLeaving = null;
  window.addEventListener('pageswap', function (evt) {
    if (!evt.viewTransition || !evt.activation || !evt.activation.entry) return;
    var to = new URL(evt.activation.entry.url);
    var card = to.hash && document.querySelector('.card__link[href$="' + to.hash + '"]');
    if (card) { clearLeaving = nameUp(card); return; }
    if (place(to.href) !== 0) return;
    // Leaving an entry for Home: remember which one was on screen.
    var seen = Array.prototype.filter.call(document.querySelectorAll('.entry[id]'), function (entry) {
      return onScreen(entry.querySelector(VISUAL));
    })[0];
    if (!seen) return;
    clearLeaving = nameUp(seen);
    try { sessionStorage.setItem('left-entry', seen.id); } catch (e) {}
  });
  // The back/forward cache can restore a page with its names still set.
  window.addEventListener('pageshow', function () { if (clearLeaving) { clearLeaving(); clearLeaving = null; } });

  window.addEventListener('pagereveal', function (evt) {
    var left = null, clear = null;
    try { left = sessionStorage.getItem('left-entry'); sessionStorage.removeItem('left-entry'); } catch (e) {}

    // Arriving at an entry: land on it, with or without a transition.
    var entry = location.hash && document.getElementById(location.hash.slice(1));
    var isEntry = entry && entry.classList.contains('entry');
    if (isEntry) entry.scrollIntoView({ block: 'start', behavior: 'instant' });
    if (!evt.viewTransition) return;

    // One entrance only: a page that slides or morphs in skips its own.
    document.documentElement.classList.add('has-arrived');

    var was = window.cameFrom(), now = place(location.href);
    var type = was < 0 || was === now ? null : now > was ? 'forward' : 'back';

    if (isEntry && was === 0) {
      clear = nameUp(entry);
      type = 'morph';
    } else if (left && now === 0) {
      var link = document.querySelector('.card__link[href$="#' + left + '"]');
      if (link && onScreen(link)) { clear = nameUp(link); type = 'morph'; }
    }
    if (type && evt.viewTransition.types) evt.viewTransition.types.add(type);
    // A cancelled transition rejects; clear the names either way.
    if (clear) evt.viewTransition.finished.then(clear, clear);
  });
})();
