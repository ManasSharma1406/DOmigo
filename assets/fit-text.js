/*
 * Layout fix: Showit exports use absolutely-positioned text boxes with fixed
 * pixel heights. When a font renders wider than the designer's machine, the
 * text needs more lines than the box was sized for and spills over the next
 * block. This script shrinks only the overflowing text blocks until their
 * content fits inside its own box again.
 *
 * It never touches text that already fits, keeps the original size per
 * layout (desktop/tablet/mobile), and re-runs on resize, scroll, font load
 * and Showit layout switches.
 */
(function () {
  'use strict';

  var MIN_FACTOR = 0.55;   // never shrink below 55% of the designed size
  var STEP = 0.02;
  var cache = new WeakMap();

  function layoutKey() {
    return (document.documentElement.className || '').replace(/\s+/g, '_');
  }

  function fits(se, t) {
    return t.scrollHeight <= se.clientHeight + 1 &&
           t.scrollWidth <= se.clientWidth + 1;
  }

  function fitBlock(se, key) {
    var t = se.querySelector('.se-t');
    if (!t) return;
    if (!(t.textContent || '').trim()) return;
    // The home quote strip is a single moving line; shrinking it to fit its
    // short export box makes it unreadably small on phones.
    if (t.closest && t.closest('#quote-slider')) return;

    var cs = getComputedStyle(se);
    if (cs.display === 'none') return;
    if (se.getClientRects().length === 0) return;
    if (se.clientHeight < 4 || se.clientWidth < 4) return;

    var state = cache.get(t);
    if (!state) { state = {}; cache.set(t, state); }

    var entry = state[key];
    if (!entry) {
      t.style.fontSize = '';
      var base = parseFloat(getComputedStyle(t).fontSize);
      if (!base) return;
      entry = state[key] = { base: base, factor: 1 };
    }

    var baseSize = entry.base;
    var nextSize = (baseSize * entry.factor).toFixed(2) + 'px';
    if (t.style.fontSize !== nextSize) t.style.fontSize = nextSize;
    if (fits(se, t)) return;

    var factor = entry.factor;
    while (factor > MIN_FACTOR) {
      factor = Math.max(MIN_FACTOR, factor - STEP);
      nextSize = (baseSize * factor).toFixed(2) + 'px';
      t.style.fontSize = nextSize;
      if (fits(se, t)) break;
    }
    entry.factor = factor;
  }

  function run() {
    var key = layoutKey();
    var blocks = document.querySelectorAll('.se');
    for (var i = 0; i < blocks.length; i++) {
      try { fitBlock(blocks[i], key); } catch (e) { /* keep other blocks working */ }
    }
  }

  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () {
      queued = false;
      run();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', schedule);
  } else {
    schedule();
  }
  window.addEventListener('load', schedule);
  window.addEventListener('resize', schedule);
  // Fitting is only needed after layout shifts; running a full-document pass on
  // every scroll frame is expensive, so run one trailing check after scrolling
  // settles instead.
  var scrollTimer = 0;
  function scheduleScroll() {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(function () {
      scrollTimer = 0;
      schedule();
    }, 140);
  }
  window.addEventListener('scroll', scheduleScroll, { passive: true });
  window.addEventListener('orientationchange', schedule);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(schedule);
  }

  // Showit toggles blocks (pop-ups, menus) by writing inline display/classes,
  // and switches the html class between desktop/tablet/mobile. Re-fit when
  // that happens so hidden blocks are correct the moment they appear.
  var observer = new MutationObserver(schedule);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class']
  });
  document.querySelectorAll('.sb').forEach(function (block) {
    observer.observe(block, { attributes: true, attributeFilter: ['style', 'class'] });
  });

  // Late layout changes (lazy images, delayed pop-up triggers).
  [400, 1200, 2500, 4000].forEach(function (ms) { setTimeout(schedule, ms); });
  var interactionTimer = 0;
  function scheduleInteraction() {
    if (interactionTimer) return;
    interactionTimer = setTimeout(function () {
      interactionTimer = 0;
      schedule();
    }, 180);
  }
  ['click', 'keydown'].forEach(function (evt) {
    window.addEventListener(evt, scheduleInteraction, true);
  });
  var ticks = 0;
  var timer = setInterval(function () {
    schedule();
    if (++ticks >= 6) clearInterval(timer);
  }, 1000);
})();
