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

    var cs = getComputedStyle(se);
    if (cs.display === 'none') return;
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
    t.style.fontSize = (baseSize * entry.factor).toFixed(2) + 'px';
    if (fits(se, t)) return;

    var factor = entry.factor;
    while (factor > MIN_FACTOR) {
      factor = Math.max(MIN_FACTOR, factor - STEP);
      t.style.fontSize = (baseSize * factor).toFixed(2) + 'px';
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
  window.addEventListener('scroll', schedule, { passive: true });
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
  ['click', 'keydown'].forEach(function (evt) {
    window.addEventListener(evt, schedule, true);
  });
  var ticks = 0;
  var timer = setInterval(function () {
    schedule();
    if (++ticks >= 20) clearInterval(timer);
  }, 1000);
})();
