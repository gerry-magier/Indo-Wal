/* Muted drone loops (video.drone-loop) with a still image underneath.
   The video only loads when it scrolls near the viewport, pauses when it
   leaves it, and is never loaded with "reduce motion", data saver or a slow
   connection: then the still image simply stays.
   Each loop comes in a small and a large size. The browser gets the best codec
   it can play: AV1 (sharpest per MB), then HEVC (Safari), then H.264.
   Markup: <video class="drone-loop" muted loop playsinline preload="none" aria-hidden="true"
            data-src-sm="…-720.mp4" data-src-lg="…-1280.mp4"
            data-av1-sm="…-av1.webm" data-av1-lg="…-av1.webm"      (optional)
            data-hevc-sm="…-hevc.mp4" data-hevc-lg="…-hevc.mp4"></video>  (optional) */
(function () {
  'use strict';
  var TYPES = {
    av1: 'video/webm; codecs="av01.0.08M.10"',
    hevc: 'video/mp4; codecs="hvc1.1.6.L120.90"'
  };
  function pick(v, size) {
    for (var codec in TYPES) {
      var src = v.getAttribute('data-' + codec + '-' + size);
      if (src && v.canPlayType(TYPES[codec]) === 'probably') return src;
    }
    return v.getAttribute('data-src-' + size);
  }
  function init() {
    var vids = document.querySelectorAll('video.drone-loop');
    if (!vids.length) return;
    var conn = navigator.connection || {};
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || conn.saveData ||
        /(^|-)2g|3g/.test(conn.effectiveType || '') || !('IntersectionObserver' in window)) {
      vids.forEach(function (v) { v.remove(); });
      return;
    }
    vids.forEach(function (v) {
      var loaded = false;
      v.addEventListener('playing', function () { v.classList.add('is-playing'); });
      new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) {
          if (!loaded) {
            loaded = true;
            /* phones (≈390 css px) get the small file, tablets and desktops the large one */
            var px = v.getBoundingClientRect().width * Math.min(window.devicePixelRatio || 1, 2);
            v.src = pick(v, px > 1400 ? 'lg' : 'sm');
            v.preload = 'auto';
          }
          var p = v.play();
          if (p && p.catch) p.catch(function () { /* still image stays */ });
        } else if (loaded) v.pause();
      }, { rootMargin: '200px 0px' }).observe(v);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
