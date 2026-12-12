/* Video hero (.page-head-video), e.g. on the blue whale swimming guide.
   The poster (<picture> in the header) is shown immediately and is the LCP image.
   This script picks exactly ONE MP4 per device and fades it in once it plays:
     phone, portrait (< 768 px) ...................... 9x16-1440  (~ 8 MB)
     window >= 1440 px and physical width >= 2880 px .. 16x9-2160  (~ 26 MB)
     everything else (laptop, iPad, phone landscape) .. 16x9-1440  (~ 13 MB)
   No video at all with "reduce motion", data saver or a slow (2g/3g) connection. */
(function () {
  var hero = document.querySelector('.page-head-video');
  var v = hero && hero.querySelector('video');
  if (!v) return;

  var BASE = '/assets/video/hero/twin-expeditions-hero-';
  var mq = function (q) { return window.matchMedia(q).matches; };
  var conn = navigator.connection || {};

  if (mq('(prefers-reduced-motion: reduce)') || conn.saveData || /(^|-)2g|3g/.test(conn.effectiveType || '')) {
    v.remove();                 // poster stays visible
    return;
  }

  var dpr = window.devicePixelRatio || 1;
  var w = window.innerWidth;
  var variant;
  if (mq('(orientation: portrait) and (max-width: 767px)')) variant = '9x16-1440';
  // no navigator.connection.downlink check: Chrome caps it at 10 Mbit/s, so it would never allow 4K
  else if (w >= 1440 && w * dpr >= 2880) variant = '16x9-2160';
  else variant = '16x9-1440';

  var started = false;
  var play = function () {
    var p = v.play();
    if (p && p.catch) p.catch(function () { if (!started) v.remove(); });   // e.g. iOS low-power mode: poster stays, no play button
  };

  var start = function () {
    v.addEventListener('playing', function () { started = true; v.classList.add('is-playing'); });   // fade in (CSS)
    v.src = BASE + variant + '-h264.mp4';
    v.preload = 'auto';
    v.load();
    play();

    // pause while the hero is scrolled out of view (saves battery/CPU)
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) play(); else v.pause();
      }).observe(hero);
    }
  };

  // Start the MP4 once the poster (the LCP image) has been painted, so the video never competes
  // with it for bandwidth. Safety net: start after the poster loads + 1.5 s, or after 4 s at the latest.
  var img = hero.querySelector('img');
  var done = false;
  var go = function () { if (!done) { done = true; start(); } };
  var lcpSupported = window.PerformanceObserver && PerformanceObserver.supportedEntryTypes &&
                     PerformanceObserver.supportedEntryTypes.indexOf('largest-contentful-paint') > -1;
  if (lcpSupported && img) {
    var po = new PerformanceObserver(function (list) {
      if (list.getEntries().some(function (e) { return e.element === img; })) { po.disconnect(); go(); }
    });
    po.observe({ type: 'largest-contentful-paint', buffered: true });
  }
  if (img && !img.complete) img.addEventListener('load', function () { setTimeout(go, lcpSupported ? 1500 : 0); }, { once: true });
  else setTimeout(go, lcpSupported ? 1500 : 0);
  setTimeout(go, 4000);
})();
