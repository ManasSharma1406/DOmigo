/* =====================================================================
   Domigo — small motion helpers
   Membership journey: a meandering dotted trail through the step nodes.
   As you scroll, the yellow trail draws itself in, each node turns yellow
   and its copy fades up. Resize/load rebuilds the curve so it always
   passes exactly through the icons.
   ===================================================================== */
(function () {
  "use strict";

  var NS = "http://www.w3.org/2000/svg";

  /* -------------------------------------------------------------------
     Page hand-off: blur + lift the current page, then let the next page
     settle in. The entry animation is pure CSS so it runs from first paint;
     this only intercepts same-site HTML links and delays the jump by the
     length of the exit animation.
     ------------------------------------------------------------------- */
  function pageHref(a) {
    var href = a.getAttribute("href");
    if (!href) return null;
    if (a.target && a.target !== "_self") return null;
    if (a.hasAttribute("download")) return null;
    if (/^(#|mailto:|tel:|javascript:)/i.test(href)) return null;
    var url;
    try { url = new URL(href, location.href); } catch (e) { return null; }
    if (url.origin !== location.origin) return null;
    if (!/\.html?$/i.test(url.pathname)) return null;
    if (url.pathname === location.pathname && url.search === location.search) return null;
    return url.href;
  }

  var phoneHandoff = window.matchMedia("(max-width: 768px)");

  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a) return;
    var href = pageHref(a);
    if (!href) return;
    e.preventDefault();
    document.body.classList.add("is-page-leaving");
    var delay = phoneHandoff.matches ? 150 : 330;
    setTimeout(function () {
      if (document.body.classList.contains("is-page-leaving")) {
        document.body.classList.remove("is-page-leaving");
      }
    }, delay + 1100);
    setTimeout(function () { location.href = href; }, delay);
  }, true);

  window.addEventListener("pageshow", function () {
    document.body.classList.remove("is-page-leaving");
  });

  /* -------------------------------------------------------------------
     Home hero video: pause while the hero is offscreen or the tab is
     hidden, and resume when it comes back, so scrolling the long page
     does not keep decoding video in the background.
     ------------------------------------------------------------------- */
  (function () {
    var video = document.querySelector(".dp-hero-video");
    if (!video) return;
    var hero = video.closest ? (video.closest(".sib-title") || video.parentElement) : video.parentElement;
    var onScreen = true;

    function syncPlayback() {
      if (onScreen && !document.hidden) {
        var p = video.play();
        if (p && p.catch) p.catch(function () {});
      } else if (!video.paused) {
        video.pause();
      }
    }

    if ("IntersectionObserver" in window && hero) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          onScreen = entry.isIntersecting;
          syncPlayback();
        });
      }, { threshold: 0.01 }).observe(hero);
    }
    document.addEventListener("visibilitychange", syncPlayback);
  })();

  /* -------------------------------------------------------------------
     Smooth scrolling
     In-page anchor links glide to their section. On desktop, mouse-wheel
     and trackpad scrolling follows an eased target so the page settles
     smoothly instead of stepping. Touch layouts keep native inertial
     scrolling. Runs regardless of reduced-motion preference because the
     smooth scroll was explicitly requested.
     ------------------------------------------------------------------- */
  (function () {
    var desktop = window.matchMedia("(min-width: 769px)");
    var targetY = 0;
    var running = false;
    var rafId = 0;

    function scroller() {
      return document.scrollingElement || document.documentElement;
    }
    function maxScroll() {
      return Math.max(0, scroller().scrollHeight - window.innerHeight);
    }
    function enabled() {
      return desktop.matches;
    }
    function stopWheel() {
      running = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      targetY = scroller().scrollTop;
    }
    function tick() {
      if (!running) return;
      var se = scroller();
      targetY = Math.max(0, Math.min(maxScroll(), targetY));
      var diff = targetY - se.scrollTop;
      if (Math.abs(diff) < 0.5) {
        se.scrollTop = targetY;
        running = false;
        rafId = 0;
        return;
      }
      se.scrollTop += diff * 0.18;
      rafId = requestAnimationFrame(tick);
    }
    function smoothTo(y) {
      stopWheel();
      targetY = Math.max(0, Math.min(maxScroll(), y));
      if (!running) {
        running = true;
        rafId = requestAnimationFrame(tick);
      }
    }

    window.addEventListener("wheel", function (e) {
      if (!enabled() || e.defaultPrevented || e.ctrlKey) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      var node = e.target;
      while (node && node !== document.body && node !== document.documentElement) {
        if (node.nodeType === 1) {
          var style = window.getComputedStyle(node);
          if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 1) return;
        }
        node = node.parentNode;
      }
      var delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 40;
      else if (e.deltaMode === 2) delta *= window.innerHeight;
      if (!delta) return;
      e.preventDefault();
      var se = scroller();
      if (!running) targetY = se.scrollTop;
      targetY = Math.max(0, Math.min(maxScroll(), targetY + delta));
      if (!running) {
        running = true;
        rafId = requestAnimationFrame(tick);
      }
    }, { passive: false });

    ["keydown", "pointerdown", "touchstart"].forEach(function (evt) {
      window.addEventListener(evt, function () {
        if (running) stopWheel();
      }, { passive: true });
    });
    window.addEventListener("resize", function () {
      if (running) targetY = Math.max(0, Math.min(maxScroll(), targetY));
    });

    function onPrefChange() {
      if (!enabled()) stopWheel();
    }
    if (desktop.addEventListener) desktop.addEventListener("change", onPrefChange);
    else if (desktop.addListener) desktop.addListener(onPrefChange);

    document.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
      if (!a) return;
      if (a.target && a.target !== "_self") return;
      var href = a.getAttribute("href");
      if (!href || href.length < 2) return;
      var id = href.slice(1);
      try { id = decodeURIComponent(id); } catch (err) {}
      var target = document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      var se = scroller();
      var top = target.getBoundingClientRect().top + se.scrollTop - 16;
      smoothTo(Math.max(0, top));
      if (history.pushState) history.pushState(null, "", "#" + id);
      else location.hash = id;
    });
  })();

  /* -------------------------------------------------------------------
     Phone-only motion: tap ripples on pressable components and soft
     scroll-in text reveals. Gated on the phone layout (<= 768px) and
     torn down when the viewport widens, so desktop stays untouched.
     ------------------------------------------------------------------- */
  (function () {
    var mq = window.matchMedia("(max-width: 768px)");
    var root = document.documentElement;
    var PRESS_SEL = ".dp-btn, .dp-card, .dp-offer-item, .dp-plan2, .dp-pack, " +
                    ".dp-event, .dp-member, .dp-shot, .dp-faq summary";
    var observer = null;
    var records = [];
    var listening = false;

    function onPointerDown(e) {
      if (!mq.matches) return;
      var el = e.target && e.target.closest ? e.target.closest(PRESS_SEL) : null;
      if (!el) return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var size = Math.max(r.width, r.height) * 1.9;
      var span = document.createElement("span");
      span.className = "dp-ripple";
      span.style.width = span.style.height = size + "px";
      span.style.left = (e.clientX - r.left) + "px";
      span.style.top = (e.clientY - r.top) + "px";
      el.appendChild(span);
      var remove = function () {
        if (span.parentNode) span.parentNode.removeChild(span);
      };
      span.addEventListener("animationend", remove);
      setTimeout(remove, 800);
    }

    function skip(el) {
      return !!el.closest("#testimonials, #mobile-menu, #desktop-slide-menu, #pop-up");
    }

    function splitWords(el) {
      var original = el.innerHTML;
      var words = 0;
      var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false);
      var nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      nodes.forEach(function (node) {
        var text = node.nodeValue;
        if (!text || !text.trim()) return;
        var frag = document.createDocumentFragment();
        text.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (!part.trim()) {
            frag.appendChild(document.createTextNode(part));
            return;
          }
          var word = document.createElement("span");
          word.className = "dp-word";
          var inner = document.createElement("span");
          inner.className = "dp-word-i";
          inner.textContent = part;
          inner.style.setProperty("--dp-w", String(Math.min(words, 12) * 42));
          word.appendChild(inner);
          frag.appendChild(word);
          words++;
        });
        node.parentNode.replaceChild(frag, node);
      });
      return original;
    }

    function buildTargets() {
      var seen = [];
      var targets = [];
      function add(el, kind) {
        if (!el || seen.indexOf(el) !== -1) return;
        if (!(el.textContent || "").trim()) return;
        if (skip(el)) return;
        seen.push(el);
        targets.push({ el: el, kind: kind });
      }
      var headings = document.querySelectorAll(".dp-h1, .dp-h2");
      for (var i = 0; i < headings.length; i++) add(headings[i], "split");
      var fades = document.querySelectorAll(".dp-eyebrow, .dp-lead, .dp-section-head > p, .dp-cta > p, .dp-cta > small");
      for (var j = 0; j < fades.length; j++) add(fades[j], "fade");
      if (mq.matches) {
        var titles = document.querySelectorAll("#si-sp .se-t.st-m-title");
        for (var k = 0; k < titles.length; k++) add(titles[k], "fade");
      }
      return targets;
    }

    function enable() {
      if (listening) return;
      listening = true;
      root.classList.add("dp-motion");
      document.addEventListener("pointerdown", onPointerDown, { passive: true });

      if (!("IntersectionObserver" in window)) return;
      var targets = buildTargets();
      observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-inview");
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });

      var fadeIndex = new WeakMap();
      targets.forEach(function (t) {
        var el = t.el;
        var rec = { el: el, kind: t.kind, original: null };
        if (t.kind === "split") {
          rec.original = splitWords(el);
          el.classList.add("dp-words");
        } else {
          var parent = el.parentElement;
          var n = fadeIndex.get(parent) || 0;
          fadeIndex.set(parent, n + 1);
          el.style.setProperty("--dp-stagger", String(Math.min(n, 4) * 80));
          el.classList.add("dp-reveal");
        }
        records.push(rec);
        observer.observe(el);
      });
    }

    function disable() {
      if (!listening) return;
      listening = false;
      root.classList.remove("dp-motion");
      document.removeEventListener("pointerdown", onPointerDown, { passive: true });
      if (observer) { observer.disconnect(); observer = null; }
      records.forEach(function (rec) {
        rec.el.classList.remove("dp-reveal", "dp-words", "is-inview");
        rec.el.style.removeProperty("--dp-stagger");
        if (rec.kind === "split") rec.el.innerHTML = rec.original;
      });
      records = [];
      var ripples = document.querySelectorAll(".dp-ripple");
      for (var i = 0; i < ripples.length; i++) {
        if (ripples[i].parentNode) ripples[i].parentNode.removeChild(ripples[i]);
      }
    }

    function sync() {
      if (mq.matches) enable(); else disable();
    }

    if (mq.addEventListener) mq.addEventListener("change", sync);
    else if (mq.addListener) mq.addListener(sync);
    window.addEventListener("load", sync);
    sync();
  })();

  /* -------------------------------------------------------------------
     Footer gallery: seamless right-to-left marquee.
     Showit appends the fallback photos asynchronously into
     #footer_0 .sg-img-container. Once the strip nears the viewport the
     photos are loaded, cloned into a continuous track, and the track
     scrolls left by exactly one set width per loop.
     ------------------------------------------------------------------- */
  (function () {
    var root = document.getElementById("footer_0");
    if (!root) return;
    var container = root.querySelector(".sg-img-container");
    if (!container) return;
    var se = root.closest ? root.closest(".sie-footer_0") : null;
    if (!se) se = root;

    var SPEED = 32;                 // visual px per second
    var READY_CLASS = "dp-marquee-ready";
    var PAUSE_CLASS = "dp-marquee-paused";
    var CLONE_ATTR = "data-dp-marquee-clone";

    var originals = [];
    var built = false;
    var inView = false;
    var resizeTimer = 0;
    var waitObserver = null;

    function imgOf(node) {
      if (!node) return null;
      if (node.tagName === "IMG") return node;
      return node.querySelector ? node.querySelector("img") : null;
    }

    function forceLoad(node) {
      var img = imgOf(node);
      if (!img) return;
      var real = img.getAttribute("data-src");
      if (real) {
        if (img.getAttribute("src") !== real) img.setAttribute("src", real);
        img.removeAttribute("data-src");
      }
      img.removeAttribute("loading");
      img.setAttribute("decoding", "async");
      img.classList.remove("si-sg-lazy");
    }

    function cloneCopy() {
      var frag = document.createDocumentFragment();
      originals.forEach(function (node) {
        var copy = node.cloneNode(true);
        copy.setAttribute(CLONE_ATTR, "1");
        copy.setAttribute("aria-hidden", "true");
        if (copy.tagName === "A") copy.setAttribute("tabindex", "-1");
        var img = imgOf(copy);
        if (img) {
          var real = img.getAttribute("data-src");
          if (real) {
            img.setAttribute("src", real);
            img.removeAttribute("data-src");
          }
          img.removeAttribute("loading");
          img.setAttribute("decoding", "async");
          img.setAttribute("alt", "");
          img.classList.remove("si-sg-lazy");
        }
        frag.appendChild(copy);
      });
      return frag;
    }

    function removeClones() {
      var clones = container.querySelectorAll("[" + CLONE_ATTR + "]");
      for (var i = 0; i < clones.length; i++) {
        if (clones[i].parentNode) clones[i].parentNode.removeChild(clones[i]);
      }
    }

    function metrics() {
      var firstImg = imgOf(originals[0]);
      var itemW = firstImg ? firstImg.offsetWidth : 0;
      if (!itemW && firstImg) itemW = firstImg.getBoundingClientRect().width;
      var cs = window.getComputedStyle(container);
      var gap = parseFloat(cs.columnGap || cs.gap);
      if (!isFinite(gap) || gap < 0) gap = 0;
      var copyShift = originals.length * (itemW + gap);
      if (!(copyShift > 0)) return null;

      var seRect = se.getBoundingClientRect();
      var seW = se.offsetWidth || seRect.width;
      var scale = seW ? seRect.width / seW : 1;
      if (!(scale > 0)) scale = 1;
      var visibleRight = Math.min(window.innerWidth || document.documentElement.clientWidth, seRect.right);
      var needed = Math.max(0, (visibleRight - seRect.left) / scale) + copyShift + gap;
      var copies = Math.max(2, Math.ceil((needed + gap) / copyShift));
      copies = Math.min(copies, 10);
      var duration = Math.max(12, (copyShift * scale) / SPEED);
      return { itemW: itemW, gap: gap, copyShift: copyShift, copies: copies, duration: duration };
    }

    function applyMetrics(m, preserve) {
      var oldShift = Math.abs(parseFloat(container.style.getPropertyValue("--dp-marquee-shift"))) || 0;
      var progress = 0;
      if (preserve && oldShift > 0 && root.classList.contains(READY_CLASS)) {
        var tr = window.getComputedStyle(container).transform;
        var match = tr && tr.match(/matrix\(([^)]+)\)/);
        if (match) {
          var tx = parseFloat(match[1].split(",")[4]);
          if (isFinite(tx)) progress = Math.max(0, Math.min(0.999, -tx / oldShift));
        }
      }

      var existingCopies = 1 + Math.floor(container.querySelectorAll("[" + CLONE_ATTR + "]").length / originals.length);
      if (existingCopies !== m.copies) {
        removeClones();
        for (var c = 1; c < m.copies; c++) container.appendChild(cloneCopy());
      }

      container.style.setProperty("--dp-marquee-shift", (-m.copyShift).toFixed(2) + "px");
      container.style.setProperty("--dp-marquee-dur", m.duration.toFixed(2) + "s");

      if (preserve) {
        container.style.animation = "none";
        void container.offsetWidth;
        container.style.animation = "";
        container.style.animationDelay = (-progress * m.duration).toFixed(2) + "s";
      }

      root.classList.add(READY_CLASS);
    }

    function build() {
      if (built) return;
      if (!container.querySelector("img")) return;
      originals = Array.prototype.slice.call(container.children).filter(function (node) {
        return node.getAttribute(CLONE_ATTR) !== "1" && imgOf(node);
      });
      if (!originals.length) return;
      originals.forEach(forceLoad);
      var m = metrics();
      if (!m) return;
      built = true;
      applyMetrics(m, false);
      root.classList.toggle(PAUSE_CLASS, !inView);
      if (waitObserver) {
        waitObserver.disconnect();
        waitObserver = null;
      }
    }

    function refresh() {
      if (!built) {
        if (inView) build();
        return;
      }
      var m = metrics();
      if (!m) return;
      applyMetrics(m, true);
    }

    function onResize() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(refresh, 160);
    }

    if ("IntersectionObserver" in window) {
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          inView = entry.isIntersecting;
          if (inView) build();
          if (built) root.classList.toggle(PAUSE_CLASS, !inView);
        });
      }, { rootMargin: "250px 0px" });
      observer.observe(se);
    } else {
      inView = true;
      var start = function () {
        build();
        if (built) root.classList.remove(PAUSE_CLASS);
      };
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", function () { setTimeout(start, 0); });
      } else {
        setTimeout(start, 0);
      }
    }

    // Showit renders the photos after init; build as soon as they exist.
    waitObserver = new MutationObserver(function () {
      if (inView && container.querySelector("img")) build();
    });
    waitObserver.observe(container, { childList: true });

    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    if (window.ResizeObserver) {
      var sizeObserver = new ResizeObserver(onResize);
      sizeObserver.observe(se);
    }
  })();

  var journeys = Array.prototype.slice.call(document.querySelectorAll(".dp-journey"));
  if (!journeys.length) return;

  function svgEl(name, attrs) {
    var el = document.createElementNS(NS, name);
    for (var k in attrs) el.setAttribute(k, attrs[k]);
    return el;
  }

  // Smooth S-curve between node centres: leaves each node vertically,
  // inflects at the midpoint of the row, so it never crosses the copy.
  function buildPath(pts) {
    if (!pts.length) return "";
    var d = "M" + pts[0].x.toFixed(1) + "," + pts[0].y.toFixed(1);
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1];
      var my = ((a.y + b.y) / 2).toFixed(1);
      d += "C" + a.x.toFixed(1) + "," + my + " " + b.x.toFixed(1) + "," + my + " " +
           b.x.toFixed(1) + "," + b.y.toFixed(1);
    }
    return d;
  }

  function lengthAtY(path, total, y) {
    // binary search the point on the path whose y is closest to y
    var lo = 0, hi = total, best = 0;
    for (var i = 0; i < 18; i++) {
      var mid = (lo + hi) / 2;
      var p = path.getPointAtLength(mid);
      best = mid;
      if (p.y < y) lo = mid;
      else hi = mid;
    }
    return best;
  }

  function Journey(root) {
    this.root = root;
    this.steps = Array.prototype.slice.call(root.querySelectorAll(".dp-jstep"));
    this.nodes = this.steps.map(function (s) {
      return s.querySelector(".dp-jnode") || s;
    });
    this.built = false;
    this.anim = true;

    this.svg = svgEl("svg", {
      "class": "dp-jpath",
      "aria-hidden": "true",
      focusable: "false"
    });
    this.rail = svgEl("path", { "class": "rail" });
    this.fill = svgEl("path", { "class": "rail-fill" });
    this.tip = svgEl("circle", { "class": "rail-tip", r: "5", cx: "0", cy: "0" });
    this.svg.appendChild(this.rail);
    this.svg.appendChild(this.fill);
    this.svg.appendChild(this.tip);
    root.insertBefore(this.svg, root.firstChild);

    if (this.anim) {
      root.classList.add("is-anim");
      this.root.style.setProperty("--dp-len", "0");
    }
    root.classList.add("is-live");
  }

  Journey.prototype.measure = function () {
    var jr = this.root.getBoundingClientRect();
    if (!jr.width || !jr.height) return false;

    this.jr = jr;
    var pts = [];
    var self = this;
    this.relY = this.nodes.map(function (n, i) {
      var r = n.getBoundingClientRect();
      var x = r.left + r.width / 2 - jr.left;
      var y = r.top + r.height / 2 - jr.top;
      pts.push({ x: x, y: y });
      return y;
    });

    this.svg.setAttribute("viewBox", "0 0 " + jr.width.toFixed(1) + " " + jr.height.toFixed(1));
    this.svg.setAttribute("width", "100%");
    this.svg.setAttribute("height", "100%");

    var d = buildPath(pts);
    this.rail.setAttribute("d", d);
    this.fill.setAttribute("d", d);
    this.len = this.fill.getTotalLength();
    this.fill.style.strokeDasharray = this.len + " " + this.len;
    this.built = true;
    return true;
  };

  var phoneJourney = window.matchMedia("(max-width: 760px)");

  Journey.prototype.update = function () {
    if (!this.built) {
      if (!this.measure()) return;
    }

    var first = this.relY[0];
    var last = this.relY[this.relY.length - 1];

    // The yellow dot rides the path at the vertical centre of the viewport:
    // the trail starts only once the first node reaches the centre line.
    var vh = window.innerHeight || document.documentElement.clientHeight;
    var trigger = vh * 0.5;
    var top = this.root.getBoundingClientRect().top;
    var target = trigger - top;         // in journey coordinates

    if (phoneJourney.matches) {
      // On small screens the SVG rail is hidden, so skip its per-frame path
      // geometry and just light the step copy as it passes the centre line.
      this.steps.forEach(function (step, i) {
        step.classList.toggle("is-lit", this.relY[i] < target);
      }, this);
      return;
    }

    var shown = Math.max(0, Math.min(last, target));
    var y = Math.max(first, Math.min(last, shown));
    var s = lengthAtY(this.fill, this.len, y);
    var offset = Math.max(0, this.len - s);
    this.fill.style.strokeDashoffset = offset + "px";
    this.fill.style.opacity = target > first ? 1 : 0;

    var pt = this.fill.getPointAtLength(s);
    this.tip.setAttribute("cx", pt.x.toFixed(1));
    this.tip.setAttribute("cy", pt.y.toFixed(1));
    this.tip.style.opacity = target > first ? 1 : 0;

    this.steps.forEach(function (step, i) {
      step.classList.toggle("is-lit", this.relY[i] < target);
    }, this);
  };

  var active = new Set();

  function relayout() {
    journeys.forEach(function (j) {
      if (j.dpJ) j.dpJ.measure();
    });
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      ticking = false;
      active.forEach(function (j) { j.update(); });
    });
  }

  var ro = null;
  if (window.ResizeObserver) {
    ro = new ResizeObserver(function () {
      relayout();
      onScroll();
    });
  }

  journeys.forEach(function (root) {
    var j = new Journey(root);
    root.dpJ = j;
    active.add(j);
    if (ro) ro.observe(root);
    // first paint after the page has settled
    if (j.measure()) j.update();
  });

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", function () {
    relayout();
    onScroll();
  });
  window.addEventListener("load", function () {
    relayout();
    onScroll();
  });
  document.addEventListener("DOMContentLoaded", function () {
    relayout();
    onScroll();
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { relayout(); onScroll(); });
  }
  var pageWrap = document.getElementById("si-sp");
  if (pageWrap) {
    pageWrap.addEventListener("animationend", function (e) {
      if (e.target === pageWrap && e.animationName === "dp-page-in") {
        relayout();
        onScroll();
      }
    });
  }
  onScroll();
})();
