/* SPDX-License-Identifier: Apache-2.0
 * geumul-io.github.io · site.js
 *
 * Drives the WebGL companion (mesh.js) from scroll position, runs the pinned
 * story, manages theme switching (including light/dark app screenshots),
 * interactive CLI preview tabs, workflow command snippets and scroll reveals.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  function clamp(v, a, b) { return Math.min(Math.max(v, a), b); }
  function ease(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

  // ── THEME & LIGHT/DARK SCREENSHOTS ──────────────────────────────────────
  var mqlLight = window.matchMedia('(prefers-color-scheme: light)');
  function isLight() {
    var attr = root.getAttribute('data-theme');
    if (attr === 'light') return true;
    if (attr === 'dark') return false;
    return mqlLight.matches;
  }
  function syncShots() {
    var light = isLight();
    $$('[data-shot]').forEach(function (img) {
      var base = img.getAttribute('data-shot');
      var suffix = light ? '-light' : '';
      var src1 = 'screens/' + base + suffix + '.png';
      var src2 = 'screens/' + base + suffix + '@2x.png';
      if (img.getAttribute('src') !== src1) {
        img.setAttribute('src', src1);
        img.setAttribute('srcset', src1 + ' 1x, ' + src2 + ' 2x');
      }
    });
    if (window.GeumulMesh) window.GeumulMesh.set({ light: light ? 1 : 0 });
  }
  syncShots();
  if (mqlLight.addEventListener) mqlLight.addEventListener('change', syncShots);

  var toggleBtn = $('#theme-toggle');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', function () {
      var next = isLight() ? 'dark' : 'light';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('geumul-site:theme', next); } catch (e) {}
      syncShots();
      tick();
    });
  }

  // ── CLICK TICK SOUND (subtle, skipped under reduced motion) ─────────────
  var actx, afilter, again, abuf;
  function tick() {
    if (reduced) return;
    try {
      if (!actx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        actx = new AC();
        afilter = actx.createBiquadFilter();
        afilter.type = 'bandpass';
        afilter.Q.value = 7;
        again = actx.createGain();
        afilter.connect(again);
        again.connect(actx.destination);
        abuf = actx.createBuffer(1, Math.round(0.004 * actx.sampleRate), actx.sampleRate);
        var d = abuf.getChannelData(0);
        for (var i = 0; i < d.length; i++) d[i] = (2 * Math.random() - 1) * Math.exp(-i / 22);
      }
      if (actx.state === 'suspended') actx.resume();
      again.gain.value = 0.35;
      afilter.frequency.value = 3600 * (1 + (Math.random() - 0.5) * 0.25);
      var src = actx.createBufferSource();
      src.buffer = abuf;
      src.connect(afilter);
      src.start();
    } catch (e) {}
  }

  // ── SCROLL SCENES FOR mesh.js ───────────────────────────────────────────
  var nav = $('#nav');
  var story = $('#how');
  var beats = story ? $$('.beat', story) : [];
  var beatBar = story ? $('.beat-progress span', story) : null;
  var pipeline = $('#pipeline');
  var files = $('#files');
  var cta = $('#coming-soon');
  var lastBeat = 0;
  var stops = [];

  function pinned() { return !reduced && !!story && window.innerWidth > 900; }
  function docTop(el) { return el.getBoundingClientRect().top + window.scrollY; }

  function buildStops() {
    if (!story || !cta) {
      // Docs stub: sweeping net backdrop only, sculpture hidden behind card
      stops = [[0, { dusk: 0, alpha: 0.85, x: 0.5, y: 0.45, scale: 0.85, wire: 0, rig: 0, layers: 0, links: 0, net: 1, spin: 0, sculpt: 0 }]];
      return;
    }
    var vh = window.innerHeight, vw = window.innerWidth, aspect = vw / Math.max(vh, 1);
    var narrow = aspect <= 1.05;
    var heroX = narrow ? 0.5 : 0.70;
    var heroY = narrow ? 0.21 : 0.46;
    var heroScale = narrow ? 0.82 : 1.0;

    function mk(o) {
      var r = {
        dusk: 0, alpha: 1, x: heroX, y: heroY, scale: heroScale,
        wire: 0, rig: 0.14, layers: 0, links: 0, net: 1, spin: 0, sculpt: 1
      };
      for (var k in o) r[k] = o[k];
      return r;
    }

    var st = docTop(story), sh = Math.max(story.offsetHeight - vh, 1);
    var list = [[0, mk({})]];

    if (pinned()) {
      var rx = 0.72, ry = 0.48;
      function step(i, o) {
        var r = mk({ x: rx, y: ry, scale: 1.04 });
        for (var k in o) r[k] = o[k];
        return [st + sh * (i + 0.5) / beats.length, r];
      }
      list.push([st, mk({ x: rx, y: ry, scale: 1.04, dusk: 0.15, net: 0.85 })]);
      // 01 Scene files: blueprint wireframe rises
      list.push(step(0, { dusk: 0.45, wire: 0.95, rig: 0.25, net: 0.55, spin: -0.25 }));
      // 02 Agent loop / Render: studio camera frustum + key/rim lights
      list.push(step(1, { dusk: 0.78, wire: 0.20, rig: 1.0, net: 0.35, spin: 0.18 }));
      // 03 Live studio: full bojagi cloth + crisp wireframe
      list.push(step(2, { dusk: 1.0, wire: 0.0, rig: 0.42, net: 0.25, spin: 0.52 }));
      // 04 Inspect & Mycelium threads: signal arcs to room nodes
      list.push(step(3, { dusk: 1.0, wire: 0.12, rig: 0.15, links: 1.0, net: 0.20, spin: 0.22 }));
      // 05 Asset library: Z-stacked version echoes v1 / v2 / v3
      list.push(step(4, { dusk: 1.0, wire: 0.05, rig: 0.0, layers: 1.0, links: 0.0, net: 0.18, spin: -0.18 }));
      // 06 History: clean hero version settled
      list.push(step(5, { dusk: 1.0, wire: 0.0, rig: 0.0, layers: 0.35, links: 0.25, net: 0.15, spin: 0.05 }));
      // Fade sculpture out as middle grid sections arrive
      list.push([st + sh, mk({ dusk: 1.0, alpha: 0.0, x: rx, y: ry, net: 0.0 })]);
    } else {
      list.push([st - vh * 0.3, mk({ dusk: 0.65, net: 0.4 })]);
      list.push([st + vh * 0.15, mk({ dusk: 1.0, alpha: 0.0, net: 0.0 })]);
    }

    if (pipeline) {
      list.push([docTop(pipeline), mk({ dusk: 1.0, alpha: 0.0, net: 0.0 })]);
    }
    if (files) {
      list.push([docTop(files) + vh * 0.2, mk({ dusk: 1.0, alpha: 0.0, net: 0.0, x: heroX, y: heroY, scale: heroScale })]);
    }

    // Dawn / closing CTA: the twilight net and 3D sculpture rise back
    list.push([docTop(cta) - vh * 0.85, mk({ dusk: 0.9, alpha: 0.0, net: 0.2, x: heroX, y: heroY, scale: heroScale })]);
    list.push([docTop(cta) - vh * 0.12, mk({ dusk: 0.0, alpha: 1.0, net: 1.0, wire: 0.0, rig: 0.15, layers: 0.0, links: 0.0, spin: 0.12 })]);

    stops = list.sort(function (a, b) { return a[0] - b[0]; });
  }

  function sceneAt(y) {
    if (!stops.length) return null;
    if (y <= stops[0][0]) return stops[0][1];
    for (var i = 0; i < stops.length - 1; i++) {
      var a = stops[i], b = stops[i + 1];
      if (y < b[0]) {
        var f = ease((y - a[0]) / Math.max(b[0] - a[0], 1));
        var out = {};
        for (var k in a[1]) out[k] = a[1][k] + (b[1][k] - a[1][k]) * f;
        return out;
      }
    }
    return stops[stops.length - 1][1];
  }

  function onScroll() {
    var vh = window.innerHeight;
    if (nav) nav.classList.toggle('is-scrolled', window.scrollY > 20);

    if (pinned()) {
      var sr = story.getBoundingClientRect();
      var p = clamp(-sr.top / Math.max(sr.height - vh, 1), 0, 1);
      var beat = Math.min(beats.length - 1, Math.floor(p * beats.length));
      if (beat !== lastBeat) {
        beats.forEach(function (b, i) { b.classList.toggle('is-active', i === beat); });
        lastBeat = beat;
      }
      if (beatBar) beatBar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    }

    var s = sceneAt(window.scrollY);
    if (s) {
      root.style.setProperty('--dusk', s.dusk.toFixed(3));
      if (window.GeumulMesh) window.GeumulMesh.set(s);
    }
  }

  var ticking = false;
  function requestTick() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; onScroll(); });
  }
  window.addEventListener('scroll', requestTick, { passive: true });
  window.addEventListener('resize', function () { buildStops(); requestTick(); });

  // ── HERO CLI PREVIEW TABS ───────────────────────────────────────────────
  var CLI_EXAMPLES = {
    render: {
      cmd: 'geumul render showroom --sheet',
      out: '.geumul/renders/showroom.sheet.png · 4 views · 280ms'
    },
    edit: {
      cmd: 'geumul set showroom lights.key.intensity=4.5 objects.chair.rotate.1=20',
      out: 'scenes/showroom.scene.json  (2 changes · studio updated live)'
    },
    inspect: {
      cmd: 'geumul inspect models/chair.glb',
      out: '48.0 × 92.0 × 48.0 cm · 592 tris · felt, oak · warnings: none'
    },
    version: {
      cmd: 'geumul add models/chair.glb --tag hero --note "bevelled seat, teal felt"',
      out: 'models/chair.glb  v3 · geumul:7k2p9qxm@v3 · 42 KB'
    }
  };
  var cliCode = $('[data-cli-code]');
  var cliOut = $('[data-cli-out]');
  $$('.cli-tab').forEach(function (tab) {
    tab.addEventListener('mousedown', tick);
    tab.addEventListener('click', function () {
      var id = tab.getAttribute('data-tab');
      var ex = CLI_EXAMPLES[id];
      if (!ex) return;
      if (cliCode) cliCode.textContent = ex.cmd;
      if (cliOut) cliOut.textContent = ex.out;
      $$('.cli-tab').forEach(function (t) {
        var on = t === tab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    });
  });

  // ── WORKFLOW COMMAND POPOVERS ───────────────────────────────────────────
  var COPY_SVG =
    '<svg class="i-copy" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>' +
    '<svg class="i-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';

  $$('[data-snippet]').forEach(function (slot) {
    var cmdText = slot.getAttribute('data-snippet');
    var label = slot.getAttribute('data-snippet-label') || 'command';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wf-btn';
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = 'See command <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

    var pop = document.createElement('div');
    pop.className = 'wf-pop';
    pop.hidden = true;
    var row = document.createElement('div');
    row.className = 'cli-cmd';
    row.innerHTML = '<span class="cli-caret" aria-hidden="true">$</span><code></code>' +
      '<button class="copy" data-copy aria-label="Copy ' + label + ' command">' + COPY_SVG + '</button>';
    row.querySelector('code').textContent = cmdText;
    pop.appendChild(row);

    btn.addEventListener('mousedown', tick);
    btn.addEventListener('click', function () {
      var show = pop.hidden;
      pop.hidden = !show;
      btn.setAttribute('aria-expanded', show ? 'true' : 'false');
      btn.classList.toggle('is-open', show);
    });
    slot.appendChild(btn);
    slot.appendChild(pop);
  });

  // ── COPY BUTTONS ────────────────────────────────────────────────────────
  $$('[data-copy]').forEach(function (btn) {
    btn.addEventListener('mousedown', tick);
    btn.addEventListener('click', function () {
      var code = btn.parentElement.querySelector('code');
      if (!code || !navigator.clipboard) return;
      navigator.clipboard.writeText(code.textContent).then(function () {
        btn.classList.add('is-copied');
        setTimeout(function () { btn.classList.remove('is-copied'); }, 1800);
      });
    });
  });

  // ── SCROLL REVEALS ──────────────────────────────────────────────────────
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }) : null;

  $$('.reveal').forEach(function (el) {
    var sibs = $$('.reveal', el.parentElement);
    el.style.setProperty('--d', (sibs.indexOf(el) * 80) + 'ms');
    if (io && !reduced) io.observe(el);
    else el.classList.add('in');
  });

  // ── BOOT ────────────────────────────────────────────────────────────────
  buildStops();
  onScroll();
  window.addEventListener('load', function () { buildStops(); onScroll(); });
  requestAnimationFrame(function () { root.classList.add('is-ready'); });
})();
