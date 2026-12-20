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

  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a) return;
    var href = pageHref(a);
    if (!href) return;
    e.preventDefault();
    document.body.classList.add("is-page-leaving");
    setTimeout(function () {
      if (document.body.classList.contains("is-page-leaving")) {
        document.body.classList.remove("is-page-leaving");
      }
    }, 1400);
    setTimeout(function () { location.href = href; }, 330);
  }, true);

  window.addEventListener("pageshow", function () {
    document.body.classList.remove("is-page-leaving");
  });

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
