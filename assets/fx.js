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

/* ---------- stages: each product's core idea as something you can play with ---------- */
function tw(ms, fn, ease, done) {
  var o = { t: 0 };
  animate(o, { t: 1, duration: ms, ease: ease || 'linear', onUpdate: function () { fn(o.t); }, onComplete: function () { fn(1); if (done) done(); } });
}
function stage(sel, cls, html) {
  var scene = $(sel); if (!scene) return null;
  var el = document.createElement('div'); el.className = 'stage ' + cls; el.innerHTML = html;
  scene.insertBefore(el, scene.firstChild); scene.classList.add('staged');
  return el;
}
function whileSeen(el, start, stop) {
  if (!('IntersectionObserver' in window)) { start(); return; }
  new IntersectionObserver(function (es) { if (es[0].isIntersecting) start(); else stop(); }, { threshold: 0.3 }).observe(el);
}
// A copy of `from` travels to where `to` sits, shrinking and fading on the way.
function fly(from, to, opts, done) {
  var a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), c = from.cloneNode(true);
  c.classList.add('flying'); c.style.left = a.left + 'px'; c.style.top = a.top + 'px'; c.style.width = a.width + 'px';
  document.body.appendChild(c);
  var dx = b.left - a.left, dy = b.top - a.top, lift = opts.lift || 0, sc = opts.scale || 1;
  tw(opts.ms || 650, function (t) {
    c.style.transform = 'translate(' + (dx * t).toFixed(1) + 'px,' + (dy * t - Math.sin(Math.PI * t) * lift).toFixed(1) + 'px) scale(' + (1 + (sc - 1) * t).toFixed(3) + ') rotate(' + ((opts.spin || 0) * t).toFixed(1) + 'deg)';
    c.style.opacity = t < 0.75 ? 1 : (1 - (t - 0.75) * (opts.fade === false ? 0 : 3.2)).toFixed(2);
  }, 'inOutQuad', function () { c.remove(); if (done) done(); });
}

if (!calm) {
  /* RecMyStory: an interview in progress. Every question asked lands in the file as a chapter. */
  (function () {
    var Q = ['What games did you play as a child?', 'Describe the home you grew up in.', 'What’s the earliest memory you can trace back?', 'Were there family traditions you looked forward to?', 'How did you meet the person who matters most?', 'What moment are you most grateful for?', 'What’s the most important thing life has taught you?'];
    var el = stage('#recmystory', 'stRec',
      '<div class="vf" role="button" tabindex="0" aria-label="Interview demo. Press for the next question.">' +
        '<svg class="vfWho" viewBox="0 0 200 150" aria-hidden="true"><defs><linearGradient id="vfG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6C89A"/><stop offset="1" stop-color="#6A3F22"/></linearGradient></defs><circle cx="100" cy="56" r="27" fill="url(#vfG)"/><path d="M34 150c0-36 28-54 66-54s66 18 66 54z" fill="url(#vfG)"/></svg>' +
        '<i class="cnr a"></i><i class="cnr b"></i><i class="cnr c"></i><i class="cnr d"></i>' +
        '<div class="vfTop"><span class="rec"><i></i><span>00:00</span></span><span class="vfWave" aria-hidden="true"></span><span class="vfTag"></span></div>' +
        '<p class="vfQ" aria-live="polite"></p><span class="vfNext" aria-hidden="true">Next question →</span>' +
      '</div>' +
      '<div class="chap panel"><span class="eyebrow">Chapters in the video file</span><ol class="chapList"></ol><div class="chapBar"><i></i></div></div>');
    if (!el) return;
    var vf = $('.vf', el), q = $('.vfQ', el), list = $('.chapList', el), time = $('.rec span', el), tag = $('.vfTag', el), bar = $('.chapBar i', el), wave = $('.vfWave', el);
    for (var n = 0; n < 16; n++) { var w = document.createElement('i'); w.style.setProperty('--n', n); w.style.setProperty('--h', (0.35 + 0.65 * Math.abs(Math.sin(n * 1.9))).toFixed(2)); wave.appendChild(w); }
    var qi = 0, secs = 0, began = 0, timer = 0, busy = false;
    function stamp(t) { return ('0' + Math.floor(t / 60)).slice(-2) + ':' + ('0' + (t % 60)).slice(-2); }
    function say(text) {
      q.textContent = '';
      var words = text.split(' ').map(function (wd) { var sp = document.createElement('span'); sp.textContent = wd; q.appendChild(sp); return sp; });
      animate(words, { opacity: [0, 1], translateY: [12, 0], duration: 520, delay: stagger(38), ease: 'outExpo' });
    }
    function show() { tag.textContent = 'Question ' + (qi + 1) + ' of ' + Q.length; say(Q[qi]); }
    function next() {
      if (busy) return; busy = true;
      var li = document.createElement('li'), b = document.createElement('b'), sp = document.createElement('span');
      b.textContent = stamp(began); sp.textContent = Q[qi]; li.appendChild(b); li.appendChild(sp); li.style.opacity = 0;
      list.appendChild(li);
      while (list.children.length > 5) list.removeChild(list.firstChild);
      fly(q, sp, { ms: 620, scale: 0.78 }, function () { animate(li, { opacity: [0, 1], translateX: [-10, 0], duration: 380, ease: 'outExpo' }); });
      qi++; bar.style.transform = 'scaleX(' + qi / Q.length + ')';
      if (qi === Q.length) {
        el.classList.add('saved'); tag.textContent = 'Saved to Photos'; say('One video. Seven chapters. Ready to share.');
        setTimeout(function () { el.classList.remove('saved'); list.textContent = ''; qi = secs = began = 0; time.textContent = stamp(0); bar.style.transform = 'scaleX(0)'; show(); busy = false; }, 3600);
        return;
      }
      began = secs; show();
      setTimeout(function () { busy = false; }, 700);
    }
    function tick() {
      if (el.classList.contains('saved')) return;
      secs++; time.textContent = stamp(secs);
      if (secs - began >= 5) next();
    }
    show();
    vf.addEventListener('click', next);
    vf.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); } });
    whileSeen(el, function () { if (!timer) timer = setInterval(tick, 1000); }, function () { clearInterval(timer); timer = 0; });
  })();

  /* NoSpoil: a shelf where the days run fast. Cook food before it expires, or lose it. */
  (function () {
    var POOL = [['🥛', 'Milk', 1.89], ['🥬', 'Spinach', 2.49], ['🍗', 'Chicken', 6.4], ['🍓', 'Berries', 3.99], ['🥑', 'Avocado', 1.5], ['🧀', 'Cheese', 4.2], ['🍅', 'Tomatoes', 2.1], ['🥚', 'Eggs', 3.3], ['🍞', 'Bread', 2.8], ['🐟', 'Salmon', 8.9], ['🍌', 'Bananas', 1.2], ['🍄', 'Mushrooms', 2.6], ['🥕', 'Carrots', 1.1], ['🍋', 'Lemons', 1.7]];
    var DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    var el = stage('#nospoil', 'stFood',
      '<div class="shelf panel"><div class="shelfTop"><span class="eyebrow day">Mon · day 1</span><span class="eyebrow">Tap food to cook it before it expires</span></div><div class="items"></div></div>' +
      '<div class="tally panel"><div class="pan"><span class="em">🍳</span><div><b>Cook first</b><span class="s">What expires soonest</span></div></div>' +
      '<div class="nums"><div><b class="nS">$0.00</b><span>Saved</span></div><div><b class="nR">0</b><span>Rescued</span></div><div><b class="nW">0</b><span>Wasted</span></div></div></div>');
    if (!el) return;
    var grid = $('.items', el), dayEl = $('.day', el), panIco = $('.pan .em', el), panB = $('.pan b', el), panS = $('.pan .s', el), nS = $('.nS', el), nR = $('.nR', el), nW = $('.nW', el);
    var pi = 0, day = 0, saved = 0, shown = 0, resc = 0, waste = 0, touched = 0, timer = 0;
    function paint(b) {
      var d = b._d;
      b.setAttribute('data-st', d.days <= 0 ? 'now' : d.days <= 2 ? 'soon' : 'ok');
      $('.left', b).textContent = d.days <= 0 ? 'Today' : d.days === 1 ? '1 day' : d.days + ' days';
      b.style.setProperty('--f', Math.max(0.05, d.days / d.max).toFixed(2));
      b.classList.toggle('urgent', d.days <= 0);
      b.setAttribute('aria-label', d.name + ', ' + (d.days <= 0 ? 'expires today' : d.days + ' days left') + '. Cook it.');
    }
    function make(life) {
      var p = POOL[pi++ % POOL.length], b = document.createElement('button');
      b.type = 'button'; b.className = 'food';
      b.innerHTML = '<span class="em"></span><b></b><span class="left"></span><span class="fresh"><span></span></span>';
      $('.em', b).textContent = p[0]; $('b', b).textContent = p[1];
      b._d = { name: p[1], price: p[2], max: life, days: life };
      paint(b);
      b.addEventListener('click', function () { touched = Date.now(); cook(b); });
      return b;
    }
    function restock(old) {
      var b = make(3 + Math.floor(Math.random() * 4));
      grid.replaceChild(b, old);
      animate(b, { scale: [0.4, 1], opacity: [0, 1], duration: 600, ease: spring({ bounce: 0.5, duration: 380 }), onComplete: function () { clear([b], ['transform', 'opacity']); } });
    }
    function cook(b) {
      if (b._gone) return; b._gone = true;
      var d = b._d, from = saved;
      saved += d.price; resc++;
      fly($('.em', b), panIco, { ms: 640, lift: 70, scale: 0.7, spin: 220, fade: false }, function () {
        animate(panIco, { scale: [1.35, 1], duration: 600, ease: spring({ bounce: 0.6, duration: 360 }), onComplete: function () { clear([panIco], ['transform']); } });
        panB.textContent = d.name + ' — used in time'; panS.textContent = '$' + d.price.toFixed(2) + ' not thrown away';
        nR.textContent = resc;
        tw(700, function (t) { nS.textContent = '$' + (from + (saved - from) * t).toFixed(2); }, 'outExpo');
      });
      b.style.visibility = 'hidden';
      setTimeout(function () { restock(b); }, 420);
    }
    function spoil(b) {
      b._gone = true; waste++; nW.textContent = waste; nW.classList.add('bad');
      panB.textContent = b._d.name + ' — spoiled'; panS.textContent = '$' + b._d.price.toFixed(2) + ' in the bin';
      animate(b, { translateY: 34, rotate: 10, opacity: 0, duration: 620, ease: 'inQuad', onComplete: function () { restock(b); } });
    }
    function tick() {
      day++; dayEl.textContent = DAYS[day % 7] + ' · day ' + (day + 1);
      var auto = !touched || Date.now() - touched > 12000, k = 0;   // plays by itself until someone takes over
      $$('.food', grid).forEach(function (b) {
        if (b._gone) return;
        b._d.days--;
        if (b._d.days < 0) { spoil(b); return; }
        paint(b);
        if (auto && b._d.days <= 0) setTimeout(function () { cook(b); }, 600 + 260 * k++);
      });
    }
    [2, 4, 1, 5, 3, 6].forEach(function (life) { grid.appendChild(make(life)); });
    whileSeen(el, function () { if (!timer) timer = setInterval(tick, 1900); }, function () { clearInterval(timer); timer = 0; });
  })();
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
