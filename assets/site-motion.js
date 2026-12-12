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
