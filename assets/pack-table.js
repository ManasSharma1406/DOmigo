/*
 * Membership dog-pack comparison table.
 *
 * On the phone layout the table shows the pinned "Particulars" column plus
 * one pack column at a time. Packs rotate automatically every 10 seconds
 * while the table is on screen, and the arrow button advances to the next
 * pack immediately (wrapping from Blue back to Green). Manual swipes are
 * still supported and sync the indicator.
 */
(function () {
  'use strict';

  var shell = document.querySelector('.dp-ptable-shell');
  if (!shell) return;
  var wrap = shell.querySelector('.dp-ptable-wrap');
  var table = wrap ? wrap.querySelector('.dp-ptable') : null;
  if (!wrap || !table) return;

  var nextBtn = shell.querySelector('.dp-ptable-next');
  var ringBar = shell.querySelector('.dp-ptable-ring-bar');
  var nowEl = shell.querySelector('.dp-ptable-now');
  var dots = Array.prototype.slice.call(shell.querySelectorAll('.dp-ptable-dots i'));
  var headCells = Array.prototype.slice.call(table.querySelectorAll('thead th'));
  var firstHead = headCells[0];
  var packHeads = headCells.slice(1);
  var packs = packHeads.map(function (th) {
    var pill = th.querySelector('.dp-pack-pill');
    return {
      name: pill ? pill.textContent.trim() : th.textContent.trim(),
      color: pill ? getComputedStyle(pill).backgroundColor : '#1f3fc3'
    };
  });
  var n = packs.length;
  if (!n) return;

  var AUTO_MS = 10000;
  var mq = window.matchMedia('(max-width: 768px)');
  var current = 0;
  var targets = [];
  var timer = null;
  var progTimer = null;
  var scrollTimer = null;
  var touchTimer = null;
  var resizeTimer = null;
  var programmatic = false;
  var inView = !('IntersectionObserver' in window);
  var pageVisible = !document.hidden;
  var active = false;

  function layoutColumns() {
    var w = wrap.clientWidth;
    if (!w) return;
    // Particulars stays pinned; the visible pack column takes all remaining
    // width so exactly one pack is in view at every phone width.
    var part = Math.round(Math.max(90, Math.min(140, w * 0.29)));
    var pack = Math.max(80, w - part);
    shell.style.setProperty('--dp-part-w', part + 'px');
    shell.style.setProperty('--dp-pack-w', pack + 'px');
    shell.style.setProperty('--dp-table-w', (part + pack * n) + 'px');
  }

  function isScrollable() {
    return wrap.scrollWidth > wrap.clientWidth + 2;
  }

  function measure() {
    var max = Math.max(0, wrap.scrollWidth - wrap.clientWidth);
    var wrapRect = wrap.getBoundingClientRect();
    var firstCol = firstHead ? firstHead.getBoundingClientRect().width : 0;
    var borderLeft = parseFloat(getComputedStyle(wrap).borderLeftWidth) || 0;
    var row = table.querySelector('tbody tr');
    var cells = row ? Array.prototype.slice.call(row.querySelectorAll('td')) : [];
    targets = [];
    for (var i = 0; i < n; i++) {
      var left;
      if (cells[i]) {
        left = cells[i].getBoundingClientRect().left - wrapRect.left +
               wrap.scrollLeft - borderLeft - firstCol;
      } else {
        left = i * 166;
      }
      targets.push(Math.max(0, Math.min(max, Math.round(left))));
    }
  }

  function updateUI() {
    var pack = packs[current] || packs[0];
    if (nowEl) {
      nowEl.textContent = pack.name + ' ';
      var small = document.createElement('small');
      small.textContent = (current + 1) + ' / ' + n;
      nowEl.appendChild(small);
    }
    dots.forEach(function (dot, i) {
      dot.classList.toggle('is-on', i === current);
      dot.style.setProperty('--dot', packs[i].color);
    });
    if (nextBtn) {
      nextBtn.setAttribute('aria-label', 'Show next pack: ' + packs[(current + 1) % n].name);
    }
  }

  function syncIndexFromScroll() {
    var x = wrap.scrollLeft;
    var best = 0;
    var bestDist = Infinity;
    for (var i = 0; i < n; i++) {
      var dist = Math.abs(targets[i] - x);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    if (best !== current) {
      current = best;
      updateUI();
    }
  }

  function clearTimer() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function pauseRing() {
    if (ringBar) ringBar.style.animationPlayState = 'paused';
  }

  function restartRing() {
    if (!ringBar) return;
    ringBar.style.animation = 'none';
    void ringBar.getBoundingClientRect();
    ringBar.style.animation = '';
    ringBar.style.animationPlayState = 'running';
  }

  function pauseAuto() {
    clearTimer();
    pauseRing();
  }

  function startTimer() {
    clearTimer();
    if (!active || !inView || !pageVisible || !isScrollable()) {
      pauseRing();
      return;
    }
    restartRing();
    timer = setTimeout(function () {
      timer = null;
      goToIndex((current + 1) % n);
    }, AUTO_MS);
  }

  function goToIndex(i) {
    measure();
    current = ((i % n) + n) % n;
    var target = targets[current] || 0;
    programmatic = true;
    clearTimeout(progTimer);
    wrap.scrollTo({ left: target, behavior: 'smooth' });
    updateUI();
    progTimer = setTimeout(function () {
      programmatic = false;
      measure();
    }, 850);
    startTimer();
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', function (e) {
      e.preventDefault();
      goToIndex((current + 1) % n);
    });
  }

  wrap.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goToIndex((current + 1) % n);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goToIndex((current - 1 + n) % n);
    }
  });

  wrap.addEventListener('touchstart', function () {
    programmatic = false;
    clearTimeout(progTimer);
    pauseAuto();
  }, { passive: true });

  function onTouchEnd() {
    clearTimeout(touchTimer);
    touchTimer = setTimeout(function () {
      if (programmatic) return;
      measure();
      syncIndexFromScroll();
      startTimer();
    }, 220);
  }
  wrap.addEventListener('touchend', onTouchEnd, { passive: true });
  wrap.addEventListener('touchcancel', onTouchEnd, { passive: true });

  wrap.addEventListener('scroll', function () {
    if (programmatic) return;
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(function () {
      measure();
      syncIndexFromScroll();
      startTimer();
    }, 140);
  }, { passive: true });

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        inView = entry.isIntersecting && entry.intersectionRatio >= 0.2;
        if (inView && active && pageVisible) startTimer();
        else pauseAuto();
      });
    }, { threshold: [0, 0.2, 0.5] });
    io.observe(wrap);
  }

  document.addEventListener('visibilitychange', function () {
    pageVisible = !document.hidden;
    if (pageVisible && active && inView) startTimer();
    else pauseAuto();
  });

  function sync() {
    layoutColumns();
    var scrollable = mq.matches && isScrollable();
    active = scrollable;
    shell.classList.toggle('is-scrollable', scrollable);
    if (scrollable) {
      measure();
      syncIndexFromScroll();
      updateUI();
      if (inView && pageVisible) startTimer();
    } else {
      pauseAuto();
    }
  }

  window.addEventListener('resize', function () {
    layoutColumns();
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(sync, 140);
  });
  if (mq.addEventListener) mq.addEventListener('change', sync);
  else if (mq.addListener) mq.addListener(sync);
  window.addEventListener('load', sync);
  window.addEventListener('orientationchange', function () {
    layoutColumns();
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(sync, 140);
  });

  updateUI();
  sync();
})();
