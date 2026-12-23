// The game is played sideways. A phone must also be in full screen; a tablet or computer is offered a button for it.
// Android can really lock the screen sideways. iPhone Safari allows neither, so there the page itself is turned 90 degrees
// and every touch is turned with it.
(function () {
  var touch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 1, ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  var want = false, turned = false, W = 0, saved = [], last = {}, html = document.documentElement, body = document.body;
  var phone = touch && Math.min(screen.width, screen.height) < 600, refused = false, cover, title, big;
  var css = document.createElement('style');
  css.textContent = '.cover{position:fixed;inset:0;z-index:60;display:none;flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:24px;background:#140a08cc;color:#e9b44c;font:700 24px/1.3 "Segoe UI",system-ui,sans-serif;text-align:center}.cover.on{display:flex}.cover>svg{width:70px;height:70px;fill:none;stroke:#e9b44c;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}' +
    '.go-full{display:flex;align-items:center;gap:10px;border:0;border-radius:999px;background:#e9b44c;color:#1c0a04;font:700 18px/1 "Segoe UI",system-ui,sans-serif;padding:16px 28px;cursor:pointer;touch-action:manipulation}.go-full svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}' +
    '.go-full.corner{position:fixed;z-index:50;display:none;top:14px;right:calc(76px + env(safe-area-inset-right));height:48px;box-shadow:0 4px 18px #000a}.go-full.corner.on{display:flex}body:has(.sheet) .go-full.corner{display:none}' +
    '.ios-tip{font:600 14px/1.4 "Segoe UI",system-ui,sans-serif;color:#f6e7c8;max-width:320px}.ios-tip.corner{position:fixed;z-index:50;display:none;right:calc(12px + env(safe-area-inset-right));bottom:calc(10px + env(safe-area-inset-bottom));max-width:250px;background:#140a08e6;border:1px solid #e9b44c88;border-radius:14px;padding:10px 14px;pointer-events:none}.ios-tip.corner.on{display:block}';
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
  var standalone = function () { return matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches; };
  var canFill = function () { return !!document.fullscreenEnabled && !document.fullscreenElement && !standalone(); };
  function draw() {
    if (!cover) return; var ready = !!document.querySelector('.title, .hud'); // the loading film is left to play uncovered
    var upright = touch && innerHeight > innerWidth && !turned, show = ready && (upright || (phone && canFill() && !refused));
    if (show) title.textContent = upright ? 'Turn your phone sideways' : 'Lakhey plays in full screen';
    if (show !== cover.classList.contains('on')) { cover.classList.toggle('on', show); var g = window.__game; if (show && g && g.run && g.pause) g.pause(true); }
    big.classList.toggle('on', ready && !phone && !upright && canFill());
    if (tip) tip.classList.toggle('on', !upright && !!document.querySelector('.title'));
  }
  function turn() { want = true; apply(); nudge(); }
  // full screen and sideways together; where the phone will not do it itself, the page is turned instead
  function fill() {
    var upright = function () { return touch && innerHeight > innerWidth; };
    var sideways = function () { if (touch && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').then(nudge, function () { if (upright()) turn(); }); else if (upright()) turn(); setTimeout(function () { apply(); nudge(); }, 350); };
    if (document.fullscreenElement) return sideways();
    if (!document.fullscreenEnabled) return turn();
    html.requestFullscreen({ navigationUI: 'hide' }).then(sideways, function () { refused = true; if (upright()) turn(); draw(); });
  }
  var icon = '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>';
  function button(cls, words) { var b = document.createElement('button'); b.type = 'button'; b.className = cls; b.setAttribute('aria-label', words); b.innerHTML = icon + '<span></span>'; b.lastChild.textContent = words; b.addEventListener('click', function () { b.blur(); fill(); }); return b; }
  cover = document.createElement('div'); cover.className = 'cover'; cover.innerHTML = '<svg viewBox="0 0 24 24"><rect x="7" y="2" width="10" height="17" rx="2"/><path d="M3 16a9 9 0 0 0 7 6m0 0-1-3m1 3-3 1"/></svg><div></div>'; title = cover.querySelector('div');
  cover.appendChild(button('go-full', 'Play in full screen')); body.appendChild(cover); big = button('go-full corner', 'Full screen'); body.appendChild(big);
  // iPhone Safari cannot fill the screen from a page. Opened from the home screen it can, so tell them how
  var tip, how = 'For full screen on iPhone: tap Share, then Add to Home Screen, and open Lakhey from there.';
  if (ios && phone && !standalone()) { cover.lastChild.lastChild.textContent = 'Play sideways'; var note = document.createElement('div'); note.className = 'ios-tip'; note.textContent = how; cover.appendChild(note); tip = document.createElement('div'); tip.className = 'ios-tip corner'; tip.textContent = how; body.appendChild(tip); }
  // on a phone any touch at all fills the screen, the loading film included
  window.addEventListener('pointerup', function (e) { if (phone && e.pointerType === 'touch' && canFill() && !(e.target.closest && e.target.closest('.go-full'))) fill(); }, true);
  document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && want && !turned && innerHeight > innerWidth) want = false; setTimeout(function () { apply(); nudge(); }, 120); });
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
