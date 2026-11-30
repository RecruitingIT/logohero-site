/* Rubber-band pull at the top of the page (touch screens).
   Pulling down while already at the top no longer refreshes the page. Instead the page follows
   the finger with growing resistance, then springs back with a small bounce on release. */
(function () {
  /* Touch screens only: on a Mac (trackpad / Magic Mouse) this must not touch the page at all. */
  if (!window.matchMedia('(hover: none) and (pointer: coarse)').matches) return;
  /* Stop the browser's own pull-to-refresh / glow at the top and bottom of the page. */
  var style = document.createElement('style');
  style.textContent = 'html, body { overscroll-behavior-y: none; }';
  document.head.appendChild(style);

  var MAX = 140;        /* px: the furthest the page can ever be pulled down */
  var SOFTNESS = 260;   /* higher = the resistance builds up more gradually */
  var STIFFNESS = 180;  /* spring strength on release */
  var DAMPING = 14;     /* lower = bouncier; 14 gives one small bounce */

  var body = document.body;
  var startY = 0, tracking = false, pulling = false, offset = 0, raf = 0;

  /* Page banners that scroll with the page are held in place while the rest of the page is pulled,
     so every page behaves like the homepage (whose banner is fixed). */
  var headers = Array.prototype.slice.call(document.querySelectorAll('header')).filter(function (h) {
    var pos = getComputedStyle(h).position;
    return pos !== 'fixed' && pos !== 'sticky';
  });

  function apply(px) {
    offset = px;
    headers.forEach(function (h) { h.style.transform = Math.abs(px) < 0.05 ? '' : 'translateY(' + (-px).toFixed(2) + 'px)'; });
    if (Math.abs(px) < 0.05) {
      body.style.position = '';
      body.style.top = '';
    } else {
      /* position/top (not transform) so fixed elements like the header keep working. */
      if (getComputedStyle(body).position === 'static') body.style.position = 'relative';
      body.style.top = px.toFixed(2) + 'px';
    }
  }

  function resist(dy) { return MAX * (1 - Math.exp(-dy / SOFTNESS)); }

  /* Don't hijack the gesture if the finger started inside something that scrolls on its own. */
  function insideScroller(el) {
    while (el && el !== document.body && el !== document.documentElement) {
      if (el.scrollTop > 0) return true;
      el = el.parentElement;
    }
    return false;
  }

  function springBack() {
    var x = offset, v = 0, last = performance.now();
    cancelAnimationFrame(raf);
    (function step(now) {
      var dt = Math.min((now - last) / 1000, 0.032);
      last = now;
      v += (-STIFFNESS * x - DAMPING * v) * dt;
      x += v * dt;
      if (Math.abs(x) < 0.3 && Math.abs(v) < 5) { apply(0); return; }
      apply(x);
      raf = requestAnimationFrame(step);
    })(last);
  }

  document.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1) { tracking = false; return; }
    cancelAnimationFrame(raf);
    if (offset !== 0) apply(0);
    tracking = (window.pageYOffset <= 0) && !insideScroller(e.target);
    pulling = false;
    startY = e.touches[0].clientY;
  }, { passive: true });

  document.addEventListener('touchmove', function (e) {
    if (!tracking) return;
    if (e.touches.length !== 1) { if (pulling) { pulling = false; springBack(); } tracking = false; return; }
    var dy = e.touches[0].clientY - startY;
    if (!pulling) {
      if (dy <= 0) { if (window.pageYOffset > 0) tracking = false; return; } /* scrolling down: leave it to the browser */
      if (window.pageYOffset > 0) { tracking = false; return; }
      pulling = true;
      startY = e.touches[0].clientY; /* pull starts from zero at the moment it begins */
      dy = 0;
    }
    if (dy <= 0) { apply(0); return; } /* finger came back up past the start: let normal scrolling resume */
    if (e.cancelable) e.preventDefault();
    apply(resist(dy));
  }, { passive: false });

  function release() {
    if (!tracking) return;
    tracking = false;
    if (pulling) { pulling = false; springBack(); }
  }
  document.addEventListener('touchend', release, { passive: true });
  document.addEventListener('touchcancel', release, { passive: true });
})();
