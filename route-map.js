// Route scene: overview map -> zoom into the Dili–Atauro channel -> photo.
// Visitors step through it with the buttons (or by clicking the map); the
// transitions run on time. Without JS the overview map is shown with all three texts.
(function () {
  var root = document.querySelector('.route');
  if (!root || !window.requestAnimationFrame) return;
  var svg = root.querySelector('.route-svg');
  var frame = root.querySelector('.route-frame');
  var stage = root.querySelector('.route-stage');
  var steps = root.querySelectorAll('.route-steps li');
  var labels = Array.prototype.map.call(root.querySelectorAll('.rl'), function (el) {
    return { el: el, x: +el.getAttribute('data-x'), y: +el.getAttribute('data-y'), k: el.getAttribute('data-k') };
  });
  if (!svg || !frame || !stage) return;

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var vb = svg.getAttribute('viewBox').split(' ').map(Number);
  var A = { cx: vb[0] + vb[2] / 2, cy: vb[1] + vb[3] / 2, w: vb[2], h: vb[3] };
  var B = { cx: 240, cy: 136, w: 72, h: 72 * vb[3] / vb[2] }; // Dili, Cristo Rei, Atauro
  var photoImg = root.querySelector('.route-photo img');

  root.classList.add('is-live');

  var zoom = 0;        // 0 = overview, 1 = channel
  var from = 0, to = 0, t0 = 0, dur = 0, running = false;
  var step = -1;

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  function draw() {
    // width shrinks geometrically so the zoom feels even; centre follows the same curve
    var w = A.w * Math.pow(B.w / A.w, zoom);
    var s = (A.w - w) / (A.w - B.w);
    var h = w * A.h / A.w;
    var cx = A.cx + (B.cx - A.cx) * s;
    var cy = A.cy + (B.cy - A.cy) * s;
    var x = cx - w / 2, y = cy - h / 2;
    svg.setAttribute('viewBox', x.toFixed(3) + ' ' + y.toFixed(3) + ' ' + w.toFixed(3) + ' ' + h.toFixed(3));

    // same maths as preserveAspectRatio="xMidYMid meet"
    var fw = frame.clientWidth, fh = frame.clientHeight;
    var k = Math.min(fw / w, fh / h);
    var ox = (fw - w * k) / 2, oy = (fh - h * k) / 2;
    var wideA = clamp(1 - zoom * 4), closeA = clamp((zoom - 0.6) / 0.4);
    for (var i = 0; i < labels.length; i++) {
      var l = labels[i];
      var a = l.k === 'w' ? wideA : l.k === 'z' ? closeA : 1;
      l.el.style.opacity = a;
      if (a > 0) {
        l.el.style.left = '0';
        l.el.style.top = '0';
        l.el.style.transform = 'translate3d(' + (ox + (l.x - x) * k).toFixed(1) + 'px,' + (oy + (l.y - y) * k).toFixed(1) + 'px,0)';
      }
    }
  }

  function tick(now) {
    var p = dur ? clamp((now - t0) / dur) : 1;
    zoom = from + (to - from) * ease(p);
    draw();
    if (p < 1) window.requestAnimationFrame(tick);
    else running = false;
  }

  function zoomTo(target) {
    if (reduce) { zoom = to = target; draw(); return; }
    if (target === to && running) return;
    from = zoom; to = target; t0 = performance.now();
    dur = 1500 * Math.abs(to - from) + 200;
    if (!running) { running = true; window.requestAnimationFrame(tick); }
  }

  var prev = root.querySelector('.route-prev');
  var next = root.querySelector('.route-next');
  var dots = root.querySelectorAll('.route-dot');
  var last = steps.length - 1;

  function setStep(n) {
    n = Math.max(0, Math.min(last, n));
    if (n === step) return;
    step = n;
    for (var i = 0; i < steps.length; i++) steps[i].classList.toggle('is-on', i === n);
    for (var j = 0; j < dots.length; j++) {
      if (j === n) dots[j].setAttribute('aria-current', 'step');
      else dots[j].removeAttribute('aria-current');
    }
    if (prev) prev.disabled = n === 0;
    if (next) next.innerHTML = (n === last ? next.getAttribute('data-restart') : next.getAttribute('data-next') + ' &rarr;');
    root.classList.toggle('show-photo', n === last);
    zoomTo(n === 0 ? 0 : 1);
    if (n >= 1 && photoImg) { photoImg.loading = 'eager'; photoImg = null; }
  }

  if (prev) prev.addEventListener('click', function () { setStep(step - 1); });
  if (next) next.addEventListener('click', function () { setStep(step === last ? 0 : step + 1); });
  for (var d = 0; d < dots.length; d++) {
    dots[d].addEventListener('click', function () { setStep(+this.getAttribute('data-step')); });
  }
  frame.addEventListener('click', function () { setStep(step === last ? 0 : step + 1); });

  window.addEventListener('resize', draw);
  draw();
  setStep(0);
})();
