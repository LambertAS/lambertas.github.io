(function () {
  var root = document.documentElement;
  var hasIO = 'IntersectionObserver' in window;

  window.addEventListener('load', function () {
    setTimeout(function () { root.classList.add('is-loaded'); }, 200);
  });

  // Scroll-triggered reveals: one staggered entrance per list.
  var revealEls = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));
  if (revealEls.length) {
    if (hasIO) {
      var revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0, rootMargin: '0px 0px 15% 0px' });
      revealEls.forEach(function (el) { revealObserver.observe(el); });
    } else {
      revealEls.forEach(function (el) { el.classList.add('is-visible'); });
    }
  }

  // Process diagrams draw in once, the first time each one is mostly in view.
  var diagrams = Array.prototype.slice.call(document.querySelectorAll('[data-diagram]'));
  if (diagrams.length) {
    if (hasIO) {
      var drawObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-drawn');
            drawObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0, rootMargin: '0px 0px -25% 0px' });
      diagrams.forEach(function (el) { drawObserver.observe(el); });
    } else {
      diagrams.forEach(function (el) { el.classList.add('is-drawn'); });
    }
  }

  // Card pictures play once on scrolling into view, then replay on hover or
  // keyboard focus. The finished drawing is the markup itself.
  var pics = Array.prototype.slice.call(document.querySelectorAll('.pic'));
  if (pics.length && hasIO && window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    var play = function (pic) {
      pic.classList.remove('is-playing');
      pic.getBoundingClientRect(); // restart the animations
      pic.classList.add('is-playing');
    };
    var picObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        picObserver.unobserve(entry.target);
        play(entry.target);
      });
    }, { threshold: 0, rootMargin: '0px 0px -30% 0px' });
    var hovers = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    pics.forEach(function (pic) {
      picObserver.observe(pic);
      var link = pic.closest('.card__link');
      if (hovers) link.addEventListener('pointerenter', function () { play(pic); });
      link.addEventListener('focus', function () { if (link.matches(':focus-visible')) play(pic); });
    });
  }

  // Keep scroll-padding equal to the floating header's real height, so
  // anchored entries and focused elements never land underneath it.
  var header = document.querySelector('.site-header');
  if (header) {
    var setHeaderHeight = function () {
      var floating = window.getComputedStyle(header).position === 'sticky';
      root.style.setProperty('--header-height', (floating ? header.offsetHeight : 0) + 'px');
    };
    setHeaderHeight();
    if ('ResizeObserver' in window) {
      new ResizeObserver(setHeaderHeight).observe(header);
    } else {
      window.addEventListener('resize', setHeaderHeight);
    }
  }

  // Nav: one filled pill that sits on the current page's link, slides to the
  // hovered or keyboard-focused link, and returns when the pointer or focus
  // leaves. With reduced motion it stays put (links change colour only).
  var nav = document.querySelector('.site-nav');
  var active = nav && nav.querySelector('[aria-current="page"]');
  if (nav && active) {
    var links = Array.prototype.slice.call(nav.querySelectorAll('.site-nav__link'));
    var indicator = document.createElement('span');
    indicator.className = 'site-nav__indicator';
    indicator.setAttribute('aria-hidden', 'true');
    nav.insertBefore(indicator, nav.firstChild);
    var current = active;
    var place = function (link) {
      current = link;
      // Measure against the nav itself (the list is its own positioned box).
      var n = nav.getBoundingClientRect(), r = link.getBoundingClientRect();
      var left = r.left - n.left - nav.clientLeft;
      indicator.style.setProperty('--l', left + 'px');
      indicator.style.setProperty('--r', (nav.clientWidth - left - r.width) + 'px');
      indicator.style.top = (r.top - n.top - nav.clientTop) + 'px';
      indicator.style.height = r.height + 'px';
      links.forEach(function (l) { l.classList.toggle('is-on', l === link); });
    };
    place(active);
    nav.classList.add('has-indicator');
    // Fonts can change link widths after first paint: re-measure, then allow sliding.
    var settle = function () {
      place(current);
      requestAnimationFrame(function () { indicator.classList.add('is-ready'); });
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(settle); else settle();
    window.addEventListener('resize', function () { place(current); });

    var motionOK = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
    var canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (motionOK) {
      if (canHover) {
        links.forEach(function (l) { l.addEventListener('pointerenter', function () { place(l); }); });
        nav.addEventListener('pointerleave', function () { place(active); });
      }
      links.forEach(function (l) {
        l.addEventListener('focus', function () { if (l.matches(':focus-visible')) place(l); });
      });
      nav.addEventListener('focusout', function (evt) {
        if (!nav.contains(evt.relatedTarget)) place(active);
      });
    }
  }

  // One entrance per section: when a section's top passes 85% of the window its heading
  // wipes in and its cards follow (css/style.css). Once only.
  var enterEls = Array.prototype.slice.call(document.querySelectorAll('[data-enter]'));
  if (enterEls.length) {
    if (hasIO) {
      var enterObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            enterObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0, rootMargin: '0px 0px -15% 0px' });
      enterEls.forEach(function (el) { enterObserver.observe(el); });
    } else {
      enterEls.forEach(function (el) { el.classList.add('is-in'); });
    }
  }

  // Work index: the pill follows whichever entry is in the reading band.
  var index = document.querySelector('.entry-index__list');
  if (index) {
    var indexLinks = Array.prototype.slice.call(index.querySelectorAll('.entry-index__link'));
    var pill = document.createElement('li');
    pill.className = 'entry-index__pill';
    pill.setAttribute('aria-hidden', 'true');
    pill.setAttribute('role', 'presentation');
    index.insertBefore(pill, index.firstChild);
    var markEntry = function (id) {
      indexLinks.forEach(function (link) {
        var on = link.getAttribute('href') === '#' + id;
        if (on) {
          link.setAttribute('aria-current', 'true');
          var top = link.offsetTop, h = link.offsetHeight;
          pill.style.setProperty('--t', top + 'px');
          pill.style.setProperty('--b', (index.clientHeight - top - h) + 'px');
        } else {
          link.removeAttribute('aria-current');
        }
      });
    };
    // Current entry: the last one whose top has passed 40% of the window.
    // Worked out from positions, so a long jump can't leave it behind.
    var targets = indexLinks.map(function (link) { return document.getElementById(link.getAttribute('href').slice(1)); });
    var marked = null, queued = false;
    var spy = function () {
      queued = false;
      var line = window.innerHeight * 0.4, now = targets[0];
      targets.forEach(function (el) { if (el.getBoundingClientRect().top <= line) now = el; });
      if (now.id !== marked) { marked = now.id; markEntry(marked); }
    };
    var queue = function () { if (!queued) { queued = true; requestAnimationFrame(spy); } };
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', function () { marked = null; queue(); });
    spy();
  }

  // Card to entry: name only the clicked card and its destination, so that
  // one pair morphs and nothing else flies across the page.
  var visualOf = function (el) { return el && (el.querySelector('.card__frame') || el.querySelector('.diagram') || el.querySelector('.dotfig') || el.querySelector('.chart-slot')); };
  var titleOf = function (el) { return el && el.querySelector('.card__title, .entry__title'); };
  var nameUp = function (el) {
    var v = visualOf(el), t = titleOf(el);
    if (v) v.style.viewTransitionName = 'entry-visual';
    if (t) t.style.viewTransitionName = 'entry-title';
    return function () { if (v) v.style.viewTransitionName = ''; if (t) t.style.viewTransitionName = ''; };
  };
  var clearSwap = null;
  window.addEventListener('pageswap', function (evt) {
    if (!evt.viewTransition || !evt.activation || !evt.activation.entry) return;
    var to = new URL(evt.activation.entry.url), hash = to.hash;
    // Leaving an entry for Home: remember the one on screen, so Home can
    // shrink it back into its card.
    if (/\/(index\.html)?$/.test(to.pathname)) {
      var seen = Array.prototype.slice.call(document.querySelectorAll('.entry[id]')).filter(function (entry) {
        var v = visualOf(entry), r = v && v.getBoundingClientRect();
        return r && r.bottom > 80 && r.top < window.innerHeight - 80;
      })[0];
      if (seen) {
        clearSwap = nameUp(seen);
        try { sessionStorage.setItem('left-entry', seen.id); } catch (e) {}
      }
      return;
    }
    if (!hash) return;
    var card = document.querySelector('.card__link[href$="' + hash + '"]');
    if (card) clearSwap = nameUp(card);
  });
  // Back/forward cache can restore this page with the names still set; clear them.
  window.addEventListener('pageshow', function () { if (clearSwap) { clearSwap(); clearSwap = null; } });
})();
