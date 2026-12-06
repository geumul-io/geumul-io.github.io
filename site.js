/* SPDX-License-Identifier: Apache-2.0
 * geumul-io.github.io · site.js
 *
 * Coordinates:
 *  - The hero's shade-mode cycle and scroll transitions for mesh.js
 *  - Theme toggle (dark / light) keeping app screenshots & WebGL in sync
 *  - The pinned studio walkthrough
 *  - The on-disk file inspector
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  // ── THEME & SCREENSHOT SYNC ─────────────────────────────────────────────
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
      var suf = light ? '-light' : '';
      var s1 = 'screens/' + base + suf + '.png';
      var s2 = 'screens/' + base + suf + '@2x.png';
      if (img.getAttribute('src') !== s1) {
        img.setAttribute('src', s1);
        img.setAttribute('srcset', s1 + ' 1x, ' + s2 + ' 2x');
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
    });
  }

  // ── LIVE 3D SHADE-MODE CYCLE + SCROLL FOR mesh.js ────────────────────
  var nav = $('#nav');
  var studio = $('#studio');
  var cta = $('#coming-soon');
  var shadeState = { wire: 0, normals: 0, rig: 0.22 };

  var SHADE_PRESETS = {
    shaded:  { wire: 0, normals: 0, rig: 0.22 },
    wire:    { wire: 1, normals: 0, rig: 0.35 },
    normals: { wire: 0, normals: 1, rig: 0.12 },
    rig:     { wire: 0.15, normals: 0, rig: 1.0 }
  };

  // The hero's net steps through the viewer's four shade modes on its own;
  // mesh.js eases between them. Reduced motion stays on shaded.
  var SHADE_ORDER = ['shaded', 'wire', 'normals', 'rig'], shadeIdx = 0;
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    setInterval(function () {
      if (document.hidden) return;
      shadeIdx = (shadeIdx + 1) % SHADE_ORDER.length;
      shadeState = SHADE_PRESETS[SHADE_ORDER[shadeIdx]];
      onScroll();
    }, 3200);
  }

  function onScroll() {
    var y = window.scrollY;
    var vh = window.innerHeight, vw = window.innerWidth;
    var narrow = vw / Math.max(vh, 1) <= 1.05;
    if (nav) nav.classList.toggle('is-scrolled', y > 18);
    updateStory(vh);
    if (!window.GeumulMesh) return;

    if (!studio || !cta) {
      window.GeumulMesh.set({ dusk: 0, alpha: 0.9, net: 1, sculpt: 0, x: 0.5, y: 0.45 });
      return;
    }

    var studioTop = studio.getBoundingClientRect().top + y;
    var ctaTop = cta.getBoundingClientRect().top + y;
    var heroX = narrow ? 0.5 : 0.72;
    var heroY = narrow ? 0.255 : 0.44;

    if (y < studioTop - vh * 0.2) {
      var f = Math.min(Math.max(y / Math.max(studioTop - vh * 0.2, 1), 0), 1);
      window.GeumulMesh.set({
        dusk: f * 0.4, alpha: 1 - f * 0.6, net: 1 - f * 0.3, sculpt: 1 - f * 0.5,
        x: heroX, y: heroY, scale: narrow ? 0.85 : 1.0,
        wire: shadeState.wire, normals: shadeState.normals, rig: shadeState.rig
      });
    } else if (y > ctaTop - vh * 0.85) {
      var c = Math.min(Math.max((y - (ctaTop - vh * 0.85)) / (vh * 0.65), 0), 1);
      window.GeumulMesh.set({
        dusk: 1 - c, alpha: c, net: c, sculpt: 0,
        x: 0.5, y: 0.5, scale: 0.9, wire: 0, normals: 0, rig: 0
      });
    } else {
      window.GeumulMesh.set({ dusk: 1, alpha: 0, net: 0, sculpt: 0 });
    }
  }
  // The studio walkthrough: 0 where it pins, 1 where it lets go; each step
  // an equal share of the way. Unpinned (narrow or reduced motion) it's a
  // plain stack and this does nothing.
  var story = $('#studio');
  var beats = story ? $$('.beat', story) : [];
  var beatBar = story ? $('.beat-progress span', story) : null;
  var lastBeat = 0;
  var pinMq = window.matchMedia('(min-width: 961px) and (prefers-reduced-motion: no-preference)');
  function updateStory(vh) {
    if (!story || !beats.length || !pinMq.matches) return;
    var r = story.getBoundingClientRect();
    var p = Math.min(Math.max(-r.top / Math.max(r.height - vh, 1), 0), 1);
    var beat = Math.min(beats.length - 1, Math.floor(p * beats.length));
    if (beat !== lastBeat) {
      beats.forEach(function (b, i) { b.classList.toggle('is-active', i === beat); });
      lastBeat = beat;
    }
    if (beatBar) beatBar.style.transform = 'scaleX(' + p + ')';
  }
  var ticking = false;
  function reqTick() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; onScroll(); });
  }
  window.addEventListener('scroll', reqTick, { passive: true });
  window.addEventListener('resize', reqTick);

  // ── HERO CLI DOCK TABS ──────────────────────────────────────────────────
  var CLI_EXAMPLES = {
    render:  { cmd: 'geumul render showroom --sheet' },
    edit:    { cmd: 'geumul set showroom lights.key.intensity=4.5 objects.chair.rotate.1=20' },
    inspect: { cmd: 'geumul inspect models/chair.glb' },
    version: { cmd: 'geumul add models/chair.glb --tag hero --note "bevelled seat, teal felt"' }
  };
  var cliCode = $('[data-cli-code]');
  $$('.cli-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      var ex = CLI_EXAMPLES[tab.getAttribute('data-tab')];
      if (!ex) return;
      if (cliCode) cliCode.textContent = ex.cmd;
      $$('.cli-tab').forEach(function (t) {
        var on = t === tab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    });
  });

  // ── INTERACTIVE ON-DISK FILE INSPECTOR ──────────────────────────────────
  var FILES = {
    scene:   { name: 'scenes/showroom.scene.json', desc: 'Plain JSON with comments describing objects, glTF PBR materials, directional/spot/point lights, environment and camera. Both <code>geumul set</code> and the live studio properties panel write back here without stripping comments.', format: 'JSONC (schema-checked)', git: 'Committed with project', writer: 'geumul set · studio · editor' },
    model:   { name: 'models/chair.glb', desc: 'Your working 3D asset on disk. Any edits made outside geumul show as <em>changed on disk</em> until <code>geumul add</code> snapshots the next version. Nothing is versioned without you asking.', format: 'GLB / glTF / OBJ / FBX / USDZ', git: 'Working file', writer: 'your 3D tools · agents' },
    log:     { name: '.geumul/assets.jsonl', desc: 'Append-only event log recording every add, version, tag, rename, move and restore with timestamp, author (<code>agent:&lt;name&gt;</code> or user) and commit note. Diffable and small enough to commit.', format: 'JSON Lines (append-only)', git: 'Committed with project', writer: 'geumul server / CLI lock' },
    objects: { name: '.geumul/objects/', desc: 'Content-addressed bytes for every recorded asset version, stored once by sha256 and fsynced before the log line lands. Swept by <code>geumul gc</code> and ignored by default via <code>.geumul/.gitignore</code>.', format: 'sha256 raw blobs', git: 'Ignored by default', writer: 'geumul add · restore' },
    renders: { name: '.geumul/renders/', desc: 'Working PNG stills, 4-view contact sheets, variant comparisons and turntable GIFs emitted by <code>geumul render</code> for coding agents to read back.', format: 'PNG · WebP · GIF', git: 'Ignored by default', writer: 'geumul render' },
    studio:  { name: '.geumul/studio/', desc: 'Per-scene edit journals (<code>&lt;scene&gt;.log.jsonl</code>) recording human and agent property edits in words so <code>geumul changes --since 10m</code> answers what moved.', format: 'JSON Lines', git: 'Ignored by default', writer: 'geumul set · studio' },
    config:  { name: '.geumul/config.toml', desc: 'Project-level settings in TOML (user name, server URL, optional Mycelium room link) that override <code>~/.geumul/config.toml</code>.', format: 'TOML', git: 'Committed with project', writer: 'geumul config set' }
  };
  $$('[data-file]').forEach(function (row) {
    row.addEventListener('click', function () {
      var info = FILES[row.getAttribute('data-file')];
      if (!info) return;
      $('#insp-name').textContent = info.name;
      $('#insp-desc').innerHTML = info.desc;
      $('#insp-format').textContent = info.format;
      $('#insp-git').textContent = info.git;
      $('#insp-writer').textContent = info.writer;
      $$('[data-file]').forEach(function (r) {
        var on = r === row;
        r.classList.toggle('is-active', on);
        r.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    });
  });

  // ── COPY BUTTONS ────────────────────────────────────────────────────────
  $$('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var code = btn.parentElement.querySelector('code');
      if (!code || !navigator.clipboard) return;
      navigator.clipboard.writeText(code.textContent).then(function () {
        btn.classList.add('is-copied');
        setTimeout(function () { btn.classList.remove('is-copied'); }, 1600);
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
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 }) : null;
  $$('.reveal').forEach(function (el) {
    var sibs = $$('.reveal', el.parentElement);
    el.style.setProperty('--d', (sibs.indexOf(el) * 65) + 'ms');
    if (io && !reduced) io.observe(el);
    else el.classList.add('in');
  });

  // ── BOOT ────────────────────────────────────────────────────────────────
  onScroll();
  window.addEventListener('load', onScroll);
  requestAnimationFrame(function () { root.classList.add('is-ready'); });
})();
