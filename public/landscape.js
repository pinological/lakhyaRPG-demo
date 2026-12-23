// "Turn to landscape" button for phones. Android can really lock the screen sideways. iPhone Safari does not allow that,
// so there the page itself is turned 90 degrees and every touch is turned with it.
(function () {
  var touch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 1, ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  var want = false, turned = false, W = 0, btn, saved = [], last = {}, html = document.documentElement, body = document.body;
  var css = document.createElement('style');
  css.textContent = '.turn{position:absolute;z-index:50;display:none;align-items:center;gap:9px;border:0;border-radius:8px;background:#e9b44c;color:#1c0a04;font:700 16px/1 "Segoe UI",system-ui,sans-serif;padding:13px 18px;right:18px;top:18px;cursor:pointer;touch-action:manipulation}' +
    '.turn svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.turn.on{display:flex}.turn.play{right:74px;left:auto;top:14px;height:48px;padding:10px 13px;font-size:13px;background:#140a0866;color:#f6e7cf}body:has(.sheet) .turn{display:none}' +
    '.turn.play span{display:none}.turn.play{right:calc(74px + env(safe-area-inset-right))}@media(orientation:portrait){.turn.play span{display:inline}.turn.play{top:calc(74px + env(safe-area-inset-top));right:14px}}.turned .turn.play{top:14px;right:calc(74px + env(safe-area-inset-right))}.turned .turn.play span{display:none}.turned .hp{width:300px}.turned .boss{width:300px}.turned .note{max-width:420px}';
  document.head.appendChild(css);
  function media(on) { // the page is sideways but the phone still reports portrait, so answer its size rules ourselves
    saved.forEach(function (s) { s.r.media.mediaText = s.t; }); saved = []; if (!on) return;
    for (var i = 0; i < document.styleSheets.length; i++) { var rules; try { rules = document.styleSheets[i].cssRules; } catch (e) { continue; }
      for (var j = 0; j < rules.length; j++) { var r = rules[j]; if (!r.media) continue; var t = r.media.mediaText, n = null; if (/portrait/.test(t)) n = 'not all'; else if (/max-height:\s*480px/.test(t)) n = innerWidth <= 480 ? 'all' : 'not all'; if (n) { saved.push({ r: r, t: t }); r.media.mediaText = n; } } }
  }
  function nudge() { window.dispatchEvent(new Event('resize')); }
  function apply() {
    var on = want && innerHeight > innerWidth, s = body.style; W = innerWidth;
    if (on) { s.position = 'fixed'; s.left = s.top = '0'; s.width = innerHeight + 'px'; s.height = innerWidth + 'px'; s.transformOrigin = '0 0'; s.transform = 'translateX(' + innerWidth + 'px) rotate(90deg)'; }
    else if (turned) s.position = s.left = s.top = s.width = s.height = s.transformOrigin = s.transform = '';
    if (on !== turned) { turned = on; html.classList.toggle('turned', on); media(on); } draw();
  }
  function draw() {
    if (!btn) return; var tall = innerHeight > innerWidth, title = !!document.querySelector('.title'); btn.classList.toggle('on', touch && (tall || want)); btn.classList.toggle('play', !title); btn.querySelector('span').textContent = want ? 'Back to portrait' : 'Turn to landscape';
  }
  function press() {
    if (want) { want = false; try { screen.orientation.unlock(); } catch (e) {} if (document.fullscreenElement) document.exitFullscreen().catch(function () {}); apply(); return nudge(); }
    want = true; var el = html, done = function () { apply(); nudge(); };
    if (!ios && el.requestFullscreen && screen.orientation && screen.orientation.lock) el.requestFullscreen({ navigationUI: 'hide' }).then(function () { return screen.orientation.lock('landscape'); }).then(function () { setTimeout(done, 350); }, done); else done();
  }
  btn = document.createElement('button'); btn.className = 'turn'; btn.type = 'button'; btn.setAttribute('aria-label', 'Turn to landscape'); btn.innerHTML = '<svg viewBox="0 0 24 24"><rect x="3" y="9" width="18" height="11" rx="2"/><path d="M7 5a7 7 0 0 1 9-1m0-3v3h-3"/></svg><span></span>'; btn.addEventListener('click', press); body.appendChild(btn);
  document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && want && !turned && innerHeight > innerWidth) { want = false; } setTimeout(function () { apply(); nudge(); }, 120); });
  window.addEventListener('resize', apply); window.addEventListener('orientationchange', function () { setTimeout(function () { apply(); nudge(); }, 250); });
  // turn touches with the page. iPhones also do not report how far a finger moved, so work that out here
  ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'].forEach(function (n) { window.addEventListener(n, function (e) {
    if (!turned && !(ios && e.pointerType === 'touch')) return; var x = e.clientX, y = e.clientY, p = last[e.pointerId], dx = p && n === 'pointermove' ? x - p[0] : 0, dy = p && n === 'pointermove' ? y - p[1] : 0; if (n === 'pointerup' || n === 'pointercancel') delete last[e.pointerId]; else last[e.pointerId] = [x, y];
    var v = turned ? { clientX: y, clientY: W - x, movementX: dy, movementY: -dx } : { movementX: dx, movementY: dy }; for (var k in v) Object.defineProperty(e, k, { value: v[k], configurable: true });
  }, true); });
  var rect = Element.prototype.getBoundingClientRect; Element.prototype.getBoundingClientRect = function () { var r = rect.call(this); return turned ? new DOMRect(r.top, W - r.right, r.height, r.width) : r; };
  // whatever happened while the game was loading, the picture must match the shape of the page
  setInterval(function () { draw(); var c = document.querySelector('.view canvas'), h = document.querySelector('.view'); if (c && h && h.clientHeight && Math.abs(c.width / c.height - h.clientWidth / h.clientHeight) > .02) nudge(); }, 400);
  apply();
})();
