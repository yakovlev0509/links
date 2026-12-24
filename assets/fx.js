/* Motion layer. The page works without this file; it only adds to what index.html already does.
   anime.js drives the choreography, three.js (loaded on demand) draws the Ur board. */
import { animate, stagger, spring, createAnimatable, onScroll } from './vendor/anime.esm.min.js';

var root = document.documentElement;
var $ = function (s, el) { return (el || document).querySelector(s); };
var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
var narrow = matchMedia('(max-width: 760px)');
var mouse = function (e) { return e.pointerType === 'mouse'; };
var inTime = root.classList.contains('fx-wait');   // false if the CSS fallback intro already ran

/* ---------- letters ---------- */
// Wrap every letter so it can move and change width on its own. Screen readers get the plain text.
function letters(el, label) {
  var text = el.textContent.trim(), out = [];
  (label || el).setAttribute('aria-label', text);
  el.textContent = '';
  text.split(' ').forEach(function (word, n) {
    if (n) el.appendChild(document.createTextNode(' '));
    var w = document.createElement('span'); w.className = 'w'; w.setAttribute('aria-hidden', 'true');
    word.split('').forEach(function (c) {
      var b = document.createElement('b'); b.className = 'ch'; b.textContent = c;
      w.appendChild(b); out.push(b);
    });
    el.appendChild(w);
  });
  return out;
}
function clear(els, props) { els.forEach(function (el) { props.forEach(function (p) { el.style.removeProperty(p); }); }); }

// Letters swell under the pointer: the font's weight and width axes follow the cursor.
function swell(chars, zone, base) {
  var px = 0, py = 0, on = false, raf = 0, cur = chars.map(function () { return 0; });
  function tick() {
    var busy = false;
    chars.forEach(function (c, i) {
      var r = c.getBoundingClientRect(), dx = px - (r.left + r.width / 2), dy = py - (r.top + r.height / 2);
      var f = on ? Math.exp(-(dx * dx + dy * dy) / (2 * 120 * 120)) : 0;
      cur[i] += (f - cur[i]) * 0.16;
      if (Math.abs(f - cur[i]) > 0.004) busy = true;
      if (cur[i] < 0.004 && !on) { c.style.removeProperty('--wg'); c.style.removeProperty('--wd'); return; }
      c.style.setProperty('--wg', (base.wg + (800 - base.wg) * cur[i]).toFixed(1));
      c.style.setProperty('--wd', (base.wd + (125 - base.wd) * cur[i]).toFixed(2));
    });
    raf = busy ? requestAnimationFrame(tick) : 0;
  }
  zone.addEventListener('pointermove', function (e) {
    if (!mouse(e) || narrow.matches) return;
    px = e.clientX; py = e.clientY; on = true;
    if (!raf) raf = requestAnimationFrame(tick);
  });
  zone.addEventListener('pointerleave', function () { on = false; if (!raf) raf = requestAnimationFrame(tick); });
}

/* ---------- hero: the name unfurls letter by letter ---------- */
var nameEl = $('.name'), nameChars = [];
if (nameEl && !calm) {
  $$('span > i', nameEl).forEach(function (line, n) {
    var cs = letters(line, nameEl);
    if (n === 1) cs.forEach(function (c, i) { c.style.setProperty('--g', (i / (cs.length - 1) * 0.85).toFixed(2)); });
    nameChars = nameChars.concat(cs);
  });
  nameEl.setAttribute('aria-label', 'Artem Yakovlev'); nameEl.classList.add('split');
}
if (!calm) root.classList.add('fx');
root.classList.remove('fx-wait');
if (nameChars.length) {
  if (inTime) {
    animate(nameChars, {
      translateY: ['112%', '0%'], rotate: [9, 0], '--wd': [62, 112], '--wg': [800, 660],
      duration: 1250, delay: stagger(42), ease: 'outExpo',
      onComplete: function () { clear(nameChars, ['transform', '--wd', '--wg']); swell(nameChars, $('.hero'), { wd: 112, wg: 660 }); }
    });
  } else swell(nameChars, $('.hero'), { wd: 112, wg: 660 });
}

if (!calm) {
  /* ---------- scenes: staged entrance instead of one block fade ---------- */
  $$('.scene').forEach(function (scene) {
    var h3 = $('h3', scene), chars = h3 ? letters(h3) : [], base = { wd: 110, wg: 680 };
    var parts = $$('.sceneText > *', scene), chips = $$('.chips li', scene);
    function enter() {
      animate(parts, { opacity: [0, 1], translateY: [26, 0], duration: 1000, delay: stagger(75, { start: 120 }), ease: 'outExpo', onComplete: function () { clear(parts, ['opacity', 'transform']); } });
      animate(chars, { '--wd': [62, base.wd], '--wg': [800, base.wg], opacity: [0, 1], duration: 1100, delay: stagger(26, { start: 220 }), ease: 'outExpo', onComplete: function () { clear(chars, ['opacity', '--wd', '--wg']); swell(chars, scene, base); } });
      animate(chips, { opacity: [0, 1], scale: [0.6, 1], duration: 700, delay: stagger(60, { start: 620 }), ease: spring({ bounce: 0.5, duration: 420 }), onComplete: function () { clear(chips, ['opacity', 'transform']); } });
    }
    if (scene.classList.contains('in')) swell(chars, scene, base);
    else {
      var mo = new MutationObserver(function () { if (scene.classList.contains('in')) { mo.disconnect(); enter(); } });
      mo.observe(scene, { attributes: true, attributeFilter: ['class'] });
    }

    /* Screenshot fan leans toward the pointer; a soft light follows it across the card */
    var fan = $('.fan', scene);
    if (fan) {
      var tilt = createAnimatable(fan, { rotateX: 520, rotateY: 520, ease: 'out(3)' });
      scene.addEventListener('pointermove', function (e) {
        if (!mouse(e) || narrow.matches) return;
        var r = scene.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        tilt.rotateY((x - 0.5) * 16); tilt.rotateX((0.5 - y) * 10);
        scene.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); scene.style.setProperty('--my', (y * 100).toFixed(1) + '%');
      });
      scene.addEventListener('pointerleave', function () { tilt.rotateX(0); tilt.rotateY(0); });
    }

    /* Depth on scroll: the fan and the glow drift at different speeds as the card passes */
    animate(scene, { '--par': [-1, 1], ease: 'linear', duration: 1000, autoplay: onScroll({ target: scene, sync: true }) });
  });

  $$('.classic').forEach(function (card) {
    card.addEventListener('pointermove', function (e) {
      if (!mouse(e)) return;
      var r = card.getBoundingClientRect();
      card.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
      card.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
    });
  });

  /* ---------- “Say hello” gets the same letters ---------- */
  var hello = $('.hello'), helloH = hello && $('h2', hello);
  if (helloH) {
    var hc = letters(helloH), hb = { wd: 112, wg: 660 };
    var go = function () { animate(hc, { '--wd': [62, hb.wd], '--wg': [800, hb.wg], opacity: [0, 1], duration: 1200, delay: stagger(45, { start: 150 }), ease: 'outExpo', onComplete: function () { clear(hc, ['opacity', '--wd', '--wg']); swell(hc, hello, hb); } }); };
    if (hello.classList.contains('in')) swell(hc, hello, hb);
    else {
      var hm = new MutationObserver(function () { if (hello.classList.contains('in')) { hm.disconnect(); go(); } });
      hm.observe(hello, { attributes: true, attributeFilter: ['class'] });
    }
  }

  /* ---------- magnetic buttons ---------- */
  $$('.cta, .pill').forEach(function (el) {
    el.addEventListener('pointermove', function (e) {
      if (!mouse(e)) return;
      var r = el.getBoundingClientRect();
      el.classList.add('pull');
      el.style.translate = ((e.clientX - r.left - r.width / 2) * 0.2).toFixed(1) + 'px ' + ((e.clientY - r.top - r.height / 2) * 0.32).toFixed(1) + 'px';
    });
    el.addEventListener('pointerleave', function () { el.classList.remove('pull'); el.style.translate = ''; });
  });
}

/* ---------- Ur: a real board, loaded only when it is about to be seen ---------- */
(function () {
  var stage = $('#urStage'), hud = $('#demoUr');
  if (!stage || !hud || !('IntersectionObserver' in window)) return;
  try {
    var probe = document.createElement('canvas');
    if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) return;
  } catch (e) { return; }

  var view = $('.view', stage), homeParent = hud.parentNode, homeNext = hud.nextSibling, btn = $('.rollBtn', hud), line = $('.demoT span', hud);
  stage.hidden = false; stage.appendChild(hud);

  var touched = false, visible = false, auto = 0, missed = null;
  function early(e) { missed = e.detail; }       // a roll made before the board finished loading
  stage.addEventListener('ur:roll', early);
  hud.addEventListener('pointerdown', function () { touched = true; });
  stage.addEventListener('ur:tap', function () { touched = true; btn.click(); });

  var io = new IntersectionObserver(function (es) {
    if (!es[0].isIntersecting) return;
    io.disconnect();
    import('./ur3d.js').then(function (m) {
      m.mount(view, { calm: calm, bus: stage, note: function (t) { line.textContent = t; } });
      hud.classList.add('has3d');
      stage.removeEventListener('ur:roll', early);
      if (missed) setTimeout(function () { stage.dispatchEvent(new CustomEvent('ur:roll', { detail: missed })); }, calm ? 0 : 1700);
      // Until someone takes over, the board plays by itself while it is on screen.
      new IntersectionObserver(function (v) { visible = v[0].isIntersecting; }, { threshold: 0.5 }).observe(stage);
      if (!calm) auto = setInterval(function () {
        if (touched) { clearInterval(auto); return; }
        if (visible && !document.hidden) btn.click();
      }, 4800);
    }).catch(function () {
      stage.hidden = true; hud.classList.remove('has3d'); homeParent.insertBefore(hud, homeNext);
    });
  }, { rootMargin: '900px 0px' });
  io.observe(stage);
})();
