/* The Royal Game of Ur as a small 3D scene: three.js draws it, anime.js moves it.
   Loaded on demand by fx.js when the Ur section comes near the viewport. */
import { animate } from './vendor/anime.esm.min.js';
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh,
  MeshStandardMaterial, ShadowMaterial,
  PlaneGeometry, ExtrudeGeometry, LatheGeometry, SphereGeometry, TorusGeometry, TetrahedronGeometry, Shape,
  CanvasTexture, SRGBColorSpace, EquirectangularReflectionMapping, PMREMGenerator,
  DirectionalLight, HemisphereLight, PointLight,
  Vector2, Vector3, Quaternion,
  PCFSoftShadowMap, ACESFilmicToneMapping
} from './vendor/three.min.js';

var TILE = 0.9, TILE_H = 0.13, BEV = 0.028, BODY_H = 0.2;
var TOP = TILE_H + BEV * 2;            // where a piece rests on a tile
var GROUND = -BODY_H - 0.06;
var CREAM = '#EFE6D0', BLUE = '#2F4E8F', RED = '#C4502E', GOLD = '#D9A441', TAN = '#CBB892';

var ROSETTES = { '0,0': 1, '2,0': 1, '1,3': 1, '0,6': 1, '2,6': 1 };
var ROW_A = ['rosette', 'eyes', 'five', 'chev', null, null, 'rosette', 'diamond'];
var ROW_M = ['grid', 'five', 'diamond', 'rosette', 'grid', 'eyes', 'chev', 'grid'];
// The light player's route: down the near row, up the shared middle lane, home on the near row.
var PATH = [[2, 3], [2, 2], [2, 1], [2, 0], [1, 0], [1, 1], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [1, 7], [2, 7], [2, 6]];

function cell(r, c, y) { return new Vector3(c - 3.5, y === undefined ? TOP : y, r - 1); }

/* ---------- drawing the tile faces ---------- */
function face(kind) {
  var cv = document.createElement('canvas'); cv.width = cv.height = 256;
  var g = cv.getContext('2d'), i, k;
  g.fillStyle = CREAM; g.fillRect(0, 0, 256, 256);
  for (i = 0; i < 520; i++) {
    g.fillStyle = 'rgba(' + (i % 2 ? '120,90,50' : '255,255,255') + ',' + (0.03 + Math.random() * 0.05) + ')';
    g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  g.lineJoin = g.lineCap = 'round';
  g.strokeStyle = kind === 'rosette' ? GOLD : TAN; g.lineWidth = kind === 'rosette' ? 7 : 3;
  g.beginPath(); g.roundRect(24, 24, 208, 208, 20); g.stroke();
  g.translate(128, 128);
  function dot(x, y, r, col) { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  if (kind === 'rosette') {
    g.strokeStyle = BLUE; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 86, 0, 7); g.stroke();
    for (k = 0; k < 8; k++) {
      g.save(); g.rotate(k * Math.PI / 4);
      g.fillStyle = RED; g.beginPath(); g.ellipse(0, -46, 19, 36, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(90,30,10,.35)'; g.lineWidth = 2; g.stroke();
      g.restore();
    }
    dot(0, 0, 21, GOLD); dot(0, 0, 9, '#B07A1E');
  } else if (kind === 'five') {
    [[-50, -50], [50, -50], [0, 0], [-50, 50], [50, 50]].forEach(function (p) { dot(p[0], p[1], 15, RED); });
  } else if (kind === 'grid') {
    for (i = 0; i < 4; i++) for (k = 0; k < 4; k++) dot(-57 + i * 38, -57 + k * 38, 8, BLUE);
  } else if (kind === 'eyes') {
    [[-46, -36], [46, -36], [-46, 36], [46, 36]].forEach(function (p) {
      g.strokeStyle = BLUE; g.lineWidth = 4.5; g.beginPath(); g.ellipse(p[0], p[1], 32, 17, 0, 0, 7); g.stroke();
      dot(p[0], p[1], 8.5, BLUE);
    });
  } else if (kind === 'chev') {
    [BLUE, RED, BLUE].forEach(function (col, n) {
      var y = -38 + n * 38;
      g.strokeStyle = col; g.lineWidth = 8; g.beginPath(); g.moveTo(-62, y + 24); g.lineTo(0, y - 16); g.lineTo(62, y + 24); g.stroke();
    });
  } else {
    g.rotate(Math.PI / 4); g.strokeStyle = TAN; g.lineWidth = 5; g.strokeRect(-30, -30, 60, 60); g.rotate(-Math.PI / 4);
    dot(0, 0, 8, TAN);
  }
  var t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function roundRect(w, h, r) {
  var s = new Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
// A slab lying flat: rounded outline, bevelled edges, its underside at y = 0.
function slab(w, d, r, h, bev) {
  var g = new ExtrudeGeometry(roundRect(w - bev * 2, d - bev * 2, r), { depth: h, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 8 });
  g.rotateX(-Math.PI / 2); g.translate(0, bev, 0);
  return g;
}

function sky() {
  var cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
  var g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, '#FFF3DC'); gr.addColorStop(.42, '#8A7658'); gr.addColorStop(.6, '#2A2018'); gr.addColorStop(1, '#0E0A07');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#FFFFFF'; g.fillRect(30, 8, 46, 22); g.fillRect(150, 14, 60, 14);
  g.fillStyle = '#FFD9A0'; g.fillRect(100, 34, 26, 10);
  var t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.mapping = EquirectangularReflectionMapping;
  return t;
}

/* ---------- a tiny promise wrapper around anime.js ---------- */
function tween(ms, fn, ease, delay) {
  return new Promise(function (done) {
    if (ms <= 0) { fn(1); done(); return; }
    var o = { t: 0 };
    animate(o, { t: 1, duration: ms, delay: delay || 0, ease: ease || 'linear', onUpdate: function () { fn(o.t); }, onComplete: function () { fn(1); done(); } });
  });
}
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

export function mount(stage, opts) {
  opts = opts || {};
  var calm = !!opts.calm, note = opts.note || function () {}, bus = opts.bus || stage;
  var canvas = document.createElement('canvas');
  var renderer = new WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = SRGBColorSpace;

  var scene = new Scene(), world = new Group(); scene.add(world);
  var camera = new PerspectiveCamera(30, 2, 0.1, 80);
  var pm = new PMREMGenerator(renderer), env = sky();
  scene.environment = pm.fromEquirectangular(env).texture; env.dispose(); pm.dispose();

  scene.add(new HemisphereLight('#FFF4E0', '#2A1D12', 0.85));
  var key = new DirectionalLight('#FFE9C4', 2.5); key.position.set(-4.5, 9, 5.5); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02;
  var sc = key.shadow.camera; sc.left = -7; sc.right = 7; sc.top = 6; sc.bottom = -6; sc.near = 1; sc.far = 26;
  scene.add(key);
  var rim = new PointLight('#E5B350', 26, 16); rim.position.set(3.5, 2.6, -4.5); scene.add(rim);

  var ground = new Mesh(new PlaneGeometry(60, 60), new ShadowMaterial({ opacity: 0.34 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = GROUND; ground.receiveShadow = true; world.add(ground);

  /* Board body: two blocks joined by a narrow bridge, on a gold plinth */
  var wood = new MeshStandardMaterial({ color: '#2B1C11', roughness: 0.55, metalness: 0.15 });
  var gold = new MeshStandardMaterial({ color: '#C9963C', roughness: 0.28, metalness: 1 });
  [[-2, 4, 3], [1, 2.6, 1], [3, 2, 3]].forEach(function (b) {
    var body = new Mesh(slab(b[1] + 0.26, b[2] + 0.26, 0.2, BODY_H - 0.04, 0.02), wood);
    body.position.set(b[0], -BODY_H, 0); body.castShadow = body.receiveShadow = true; world.add(body);
    var plinth = new Mesh(slab(b[1] + 0.4, b[2] + 0.4, 0.26, 0.05, 0.012), gold);
    plinth.position.set(b[0], GROUND, 0); plinth.castShadow = plinth.receiveShadow = true; world.add(plinth);
  });

  /* Tiles */
  var tileGeo = slab(TILE, TILE, 0.1, TILE_H, BEV);
  (function () {
    var p = tileGeo.attributes.position, uv = tileGeo.attributes.uv;
    for (var i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / TILE + 0.5, 0.5 - p.getZ(i) / TILE);
    uv.needsUpdate = true;
  })();
  var side = new MeshStandardMaterial({ color: '#E2D6BA', roughness: 0.6 });
  var faces = {}, tiles = [], glow = {};
  ['rosette', 'eyes', 'five', 'chev', 'grid', 'diamond'].forEach(function (k) { faces[k] = face(k); });
  for (var r = 0; r < 3; r++) for (var c = 0; c < 8; c++) {
    var kind = (r === 1 ? ROW_M : ROW_A)[c];
    if (!kind) continue;
    var top = new MeshStandardMaterial({ map: faces[kind], roughness: 0.5, emissive: '#E5B350', emissiveIntensity: 0 });
    var tile = new Mesh(tileGeo, [top, side]);
    tile.position.copy(cell(r, c, 0)); tile.castShadow = tile.receiveShadow = true;
    tile.userData.order = c + Math.abs(r - 1) * 0.6;
    world.add(tile); tiles.push(tile);
    if (ROSETTES[r + ',' + c]) glow[r + ',' + c] = top;
  }

  /* Pieces */
  var pieceGeo = new LatheGeometry([[0, 0], [0.29, 0], [0.33, 0.035], [0.33, 0.085], [0.29, 0.12], [0, 0.12]].map(function (p) { return new Vector2(p[0], p[1]); }), 40);
  var pipGeo = new SphereGeometry(0.045, 14, 10), ringGeo = new TorusGeometry(0.255, 0.012, 8, 44);
  var mats = {
    light: new MeshStandardMaterial({ color: '#F1E9D6', roughness: 0.42 }),
    dark: new MeshStandardMaterial({ color: '#1A2030', roughness: 0.36, metalness: 0.2 }),
    lightPip: new MeshStandardMaterial({ color: BLUE, roughness: 0.4 }),
    darkPip: new MeshStandardMaterial({ color: '#F1E9D6', roughness: 0.4 })
  };
  var PIECE_H = 0.125;
  function piece(kind) {
    var g = new Group(), body = new Mesh(pieceGeo, mats[kind]);
    body.castShadow = body.receiveShadow = true; g.add(body);
    [[-0.13, -0.13], [0.13, -0.13], [0, 0], [-0.13, 0.13], [0.13, 0.13]].forEach(function (p) {
      var pip = new Mesh(pipGeo, mats[kind + 'Pip']); pip.position.set(p[0], 0.118, p[1]); pip.scale.y = 0.4; g.add(pip);
    });
    if (kind === 'light') { var ring = new Mesh(ringGeo, gold); ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; g.add(ring); }
    world.add(g);
    return g;
  }
  function stack(x, z, i) { return new Vector3(x + (i > 3 ? 0.8 : 0), GROUND + (i % 4) * PIECE_H, z); }
  function reserve(i) { return stack(-3.5, 2.5, i); }
  function home(i) { return stack(2.7, 2.5, i); }
  var lights = [], darks = [];
  for (var i = 0; i < 7; i++) { var lp = piece('light'); lp.position.copy(reserve(i)); lights.push(lp); }
  var DARK_SPOTS = [[1, 1], [1, 6], [0, 2], [0, 7]];
  DARK_SPOTS.forEach(function (s, n) { var d = piece('dark'); d.position.copy(cell(s[0], s[1])); d.userData.spot = s; d.userData.on = true; d.userData.n = n; darks.push(d); });
  for (i = 0; i < 3; i++) { var dp = piece('dark'); dp.position.set(3, GROUND + i * PIECE_H, -2.15); darks.push(dp); }

  /* Dice: four tetrahedra, two of their four tips are gold */
  var DR = 0.37, V = [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]].map(function (v) { return new Vector3(v[0], v[1], v[2]).normalize(); });
  var UP = new Vector3(0, 1, 0), dieGeo = new TetrahedronGeometry(DR), tipGeo = new SphereGeometry(0.062, 16, 12);
  var bone = new MeshStandardMaterial({ color: '#EFE4C6', roughness: 0.45, flatShading: true });
  var dice = [];
  function resting(up) {
    var k = up ? (Math.random() < 0.5 ? 0 : 1) : (Math.random() < 0.5 ? 2 : 3);
    return new Quaternion().setFromAxisAngle(UP, Math.random() * 6.283).multiply(new Quaternion().setFromUnitVectors(V[k], UP));
  }
  for (i = 0; i < 4; i++) {
    var die = new Group(), shell = new Mesh(dieGeo, bone); shell.castShadow = true; die.add(shell);
    for (var t = 0; t < 2; t++) { var tip = new Mesh(tipGeo, gold); tip.position.copy(V[t]).multiplyScalar(DR * 0.9); die.add(tip); }
    die.userData.x = -1.05 + i * 0.7;
    die.position.set(die.userData.x, GROUND + DR / 3, 2.5); die.quaternion.copy(resting(false));
    world.add(die); dice.push(die);
  }

  /* ---------- motion ---------- */
  var ms = function (n) { return calm ? 0 : n; };
  function hop(obj, to, dur, height, ease) {
    var from = obj.position.clone();
    return tween(ms(dur), function (t) {
      obj.position.lerpVectors(from, to, t);
      obj.position.y += Math.sin(Math.PI * t) * height;
    }, ease || 'inOutQuad');
  }
  function throwDie(die, n, up) {
    var from = die.position.clone(), q0 = die.quaternion.clone(), q1 = resting(up);
    var to = new Vector3(die.userData.x + (Math.random() - 0.5) * 0.22, GROUND + DR / 3, 2.5 + (Math.random() - 0.5) * 0.3);
    var axis = new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), turns = 2 + (n % 2), spin = new Quaternion();
    return tween(ms(1040 + n * 45), function (t) {
      var e = 1 - Math.pow(1 - t, 3), u, y;
      if (t < 0.6) { u = t / 0.6; y = 2.1 * 4 * u * (1 - u); }
      else if (t < 0.85) { u = (t - 0.6) / 0.25; y = 0.42 * 4 * u * (1 - u); }
      else { u = (t - 0.85) / 0.15; y = 0.1 * 4 * u * (1 - u); }
      die.position.lerpVectors(from, to, e); die.position.y = to.y + y;
      die.quaternion.slerpQuaternions(q0, q1, t * t * (3 - 2 * t)).multiply(spin.setFromAxisAngle(axis, 6.2832 * turns * e));
    }, 'linear', ms(n * 55));
  }
  function pulse(mat) { tween(ms(900), function (t) { mat.emissiveIntensity = Math.sin(Math.PI * t) * 0.55; }, 'outQuad'); }

  var active = 6, pos = 0, homed = 0, busy = Promise.resolve();
  function bringBackDarks() {
    darks.forEach(function (d) {
      if (!d.userData.spot || d.userData.on) return;
      d.userData.on = true; hop(d, cell(d.userData.spot[0], d.userData.spot[1]), 520, 1.3);
    });
  }
  async function advance(sum) {
    var p = lights[active], to = Math.min(15, pos + sum), first = pos === 0;
    for (var s = pos + 1; s <= to; s++) {
      if (s === 15) { await hop(p, home(homed), 420, 1.1); homed++; }
      else if (first && s === 1) await hop(p, cell(PATH[0][0], PATH[0][1]), 360, 1.0);
      else await hop(p, cell(PATH[s - 1][0], PATH[s - 1][1]), 190, 0.42);
    }
    pos = to;
    if (pos === 15) {
      note('Piece home — ' + homed + ' of 7');
      pos = 0; active--; bringBackDarks();
      if (active < 0) {
        await wait(ms(700));
        lights.forEach(function (l, n) { hop(l, reserve(n), 520 + n * 40, 1.2); });
        active = 6; homed = 0; note('A new game begins');
      }
      return;
    }
    var at = PATH[pos - 1], k = at[0] + ',' + at[1];
    var hit = darks.filter(function (d) { return d.userData.on && d.userData.spot && d.userData.spot[0] === at[0] && d.userData.spot[1] === at[1]; })[0];
    if (hit) {
      hit.userData.on = false; note('Captured — the dark piece starts over');
      hop(hit, new Vector3(2.2, GROUND + hit.userData.n * PIECE_H, -2.15), 560, 1.6);
    }
    if (glow[k]) { pulse(glow[k]); note('Rosette — safe square, roll again'); }
  }
  function onRoll(e) {
    var d = e.detail;
    busy = busy.then(function () {
      return Promise.all(dice.map(function (die, n) { return throwDie(die, n, d.ups[n]); }));
    }).then(function () { return d.sum ? advance(d.sum) : null; }).catch(function () {});
  }
  bus.addEventListener('ur:roll', onRoll);

  /* The board assembles itself the first time it is seen */
  var built = false;
  function build() {
    if (built) return; built = true;
    if (calm) return;
    var movers = tiles.map(function (t) { return [t, 60 + t.userData.order * 55, 0]; })
      .concat(lights.map(function (l, n) { return [l, 620 + n * 45, l.position.y]; }))
      .concat(darks.map(function (d, n) { return [d, 700 + n * 45, d.position.y]; }))
      .concat(dice.map(function (d, n) { return [d, 900 + n * 60, d.position.y]; }));
    movers.forEach(function (m) {
      var o = m[0];
      tween(760, function (t) { o.position.y = m[2] + (1 - t) * 2.4; o.scale.setScalar(Math.max(0.001, Math.min(1, t * 1.6))); }, 'outBounce', m[1]);
    });
  }
  if (!calm) tiles.concat(lights, darks, dice).forEach(function (o) { o.scale.setScalar(0.001); });

  /* ---------- camera, turning, render loop ---------- */
  var yaw = 0, vel = 0, drag = null, moved = 0, seen = false, raf = 0, t0 = performance.now();
  var LOOK = new Vector3(0, 0, 0.62);
  function fit() {
    var w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    var tan = Math.tan(camera.fov * Math.PI / 360), d = Math.max(4.75 / (tan * camera.aspect), 2.5 / tan);
    var el = 0.74;
    camera.position.set(0, Math.sin(el) * d, LOOK.z + Math.cos(el) * d); camera.lookAt(LOOK);
    camera.updateProjectionMatrix();
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!drag) { yaw += vel; vel *= 0.93; yaw += (Math.max(-0.95, Math.min(0.95, yaw)) - yaw) * 0.12; }
    world.rotation.y = yaw + (calm ? 0 : Math.sin((now - t0) / 2600) * 0.13);
    renderer.render(scene, camera);
  }
  function run(on) { cancelAnimationFrame(raf); raf = 0; if (on) raf = requestAnimationFrame(frame); }

  canvas.addEventListener('pointerdown', function (e) { drag = { x: e.clientX }; moved = 0; vel = 0; canvas.setPointerCapture(e.pointerId); stage.classList.add('grab'); });
  canvas.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var dx = e.clientX - drag.x; drag.x = e.clientX; moved += Math.abs(dx);
    yaw += dx * 0.007; vel = dx * 0.007;
  });
  canvas.addEventListener('pointerup', function () {
    if (!drag) return; drag = null; stage.classList.remove('grab');
    if (moved < 6) stage.dispatchEvent(new CustomEvent('ur:tap', { bubbles: true }));
  });
  canvas.addEventListener('pointercancel', function () { drag = null; stage.classList.remove('grab'); });

  canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'A 3D board of the Royal Game of Ur with pieces and four pyramid dice');
  stage.insertBefore(canvas, stage.firstChild);
  fit();
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(stage); else window.addEventListener('resize', fit);
  new IntersectionObserver(function (es) {
    var on = es[0].isIntersecting;
    seen = on; run(on && !document.hidden);
    if (on && es[0].intersectionRatio > 0.3) build();
  }, { threshold: [0, 0.35] }).observe(stage);
  document.addEventListener('visibilitychange', function () { run(seen && !document.hidden); });
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); run(false); });
  canvas.addEventListener('webglcontextrestored', function () { run(seen); });

  renderer.render(scene, camera);
  stage.classList.add('ready');
}
