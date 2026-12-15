/* SPDX-License-Identifier: Apache-2.0
 * geumul-io.github.io · site.js
 *
 * Coordinates:
 *  - Live 3D viewport shade-mode switcher & scroll transition for mesh.js
 *  - Theme toggle (dark / light) syncing app screenshots & WebGL
 *  - Split-viewport Studio Showcase switcher (click + prev/next)
 *  - Interactive Workflow Workbench schematic + copyable CLI recipe
 *  - Interactive Project File Inspector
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
  var cta = $('#install');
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
    render: { cmd: 'geumul render showroom --sheet' },
    edit:   { cmd: 'geumul set showroom lights.key.intensity=4.5 objects.chair.rotate.1=20' },
    open:   { cmd: 'geumul open models/kitchen.usda' },
    export: { cmd: 'geumul export showroom --format glb' }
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

  // ── WORKFLOW WORKBENCH ──────────────────────────────────────────────────
  var WORKFLOWS = {
    loop: {
      title: 'Change, render, look',
      desc: 'An agent changes lights or transforms in a .scene.usda stage, renders a 4-view contact sheet, looks at the PNG and adjusts.',
      cmd: 'geumul set showroom lights.key.intensity=4.5 && geumul render showroom --sheet',
      svg:
        '<defs><pattern id="wbg" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0L0 0 0 20" fill="none" stroke="currentColor" stroke-opacity="0.08" stroke-width="0.7"/></pattern></defs>' +
        '<rect width="520" height="180" fill="url(#wbg)"/>' +
        '<path class="wb-edge" d="M124 76 H212 M308 76 H396 M436 100 C436 144, 84 144, 84 100"/>' +
        '<path class="wb-pulse" d="M124 76 H212"/>' +
        '<path class="wb-pulse wb-pulse--2" d="M308 76 H396"/>' +
        '<path class="wb-pulse wb-pulse--3" d="M436 100 C436 144, 84 144, 84 100"/>' +
        '<rect x="44" y="52" width="80" height="48" rx="6" fill="#33437a"/><text x="84" y="80" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">scene.usda</text>' +
        '<rect x="212" y="52" width="96" height="48" rx="6" fill="#096a7b"/><text x="260" y="80" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">render PNG</text>' +
        '<rect x="396" y="52" width="80" height="48" rx="6" fill="#5b7145"/><text x="436" y="80" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">agent</text>' +
        '<text x="260" y="156" fill="currentColor" fill-opacity="0.58" font-family="Geist Mono,monospace" font-size="11" text-anchor="middle">geumul set → render --sheet → inspect → refine</text>'
    },
    usd: {
      title: 'Open & export scenes',
      desc: 'Open a Blender .usda stage without touching the original file, light and inspect it in Geumul, then export the whole scene as GLB, USDZ or one flattened USD with groups, ids and meta intact.',
      cmd: 'geumul open models/kitchen.usda && geumul export kitchen --format glb',
      svg:
        '<defs><pattern id="wbg" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0L0 0 0 20" fill="none" stroke="currentColor" stroke-opacity="0.08" stroke-width="0.7"/></pattern></defs>' +
        '<rect width="520" height="180" fill="url(#wbg)"/>' +
        '<path class="wb-edge" d="M144 84 H208 M316 84 H376"/>' +
        '<path class="wb-pulse" d="M144 84 H208"/><path class="wb-pulse wb-pulse--2" d="M316 84 H376"/>' +
        '<rect x="36" y="56" width="108" height="56" rx="6" fill="#a75228"/><text x="90" y="82" fill="#fff" font-family="Geist Mono,monospace" font-size="11.5" text-anchor="middle">kitchen.usda</text><text x="90" y="99" fill="#fae4da" font-family="Geist Mono,monospace" font-size="9.5" text-anchor="middle">untouched</text>' +
        '<rect x="208" y="48" width="108" height="72" rx="6" fill="#33437a"/><text x="262" y="81" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">Geumul</text><text x="262" y="99" fill="#dde3f5" font-family="Geist Mono,monospace" font-size="10" text-anchor="middle">set · studio</text>' +
        '<rect x="370" y="56" width="122" height="56" rx="6" fill="#5b7145"/><text x="431" y="82" fill="#fff" font-family="Geist Mono,monospace" font-size="10.5" text-anchor="middle">glb · usdz · usd</text><text x="431" y="99" fill="#e6f0dc" font-family="Geist Mono,monospace" font-size="9.5" text-anchor="middle">groups, ids, meta</text>' +
        '<text x="260" y="156" fill="currentColor" fill-opacity="0.58" font-family="Geist Mono,monospace" font-size="11" text-anchor="middle">geumul open → light &amp; inspect → export --format glb|usdz|usd</text>'
    },
    pair: {
      title: 'Live studio pair',
      desc: 'Leave geumul app open while the agent works. Orbit to the angle you want and the agent renders from it with --camera studio.',
      cmd: 'geumul render showroom --camera studio && geumul changes showroom --since 10m',
      svg:
        '<defs><pattern id="wbg" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0L0 0 0 20" fill="none" stroke="currentColor" stroke-opacity="0.08" stroke-width="0.7"/></pattern></defs>' +
        '<rect width="520" height="180" fill="url(#wbg)"/>' +
        '<path class="wb-edge" d="M136 84 H384"/>' +
        '<path class="wb-pulse" d="M136 84 H384"/><path class="wb-pulse wb-pulse--2" d="M384 84 H136"/>' +
        '<rect x="46" y="58" width="90" height="52" rx="6" fill="#33437a"/><text x="91" y="88" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">you · app</text>' +
        '<rect x="206" y="48" width="108" height="72" rx="6" fill="#096a7b"/><text x="260" y="82" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">live studio</text><text x="260" y="100" fill="#d7f7fa" font-family="Geist Mono,monospace" font-size="10" text-anchor="middle">same file</text>' +
        '<rect x="384" y="58" width="90" height="52" rx="6" fill="#a75228"/><text x="429" y="88" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">agent CLI</text>'
    },
    versions: {
      title: 'Asset versions',
      desc: 'Every geumul add appends to .geumul/assets.jsonl and stores bytes once by sha256. Tag versions, compare them in Project Home, and restore any old one.',
      cmd: 'geumul add models/chair.glb --tag hero --note "beveled seat, teal felt"',
      svg:
        '<defs><pattern id="wbg" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0L0 0 0 20" fill="none" stroke="currentColor" stroke-opacity="0.08" stroke-width="0.7"/></pattern></defs>' +
        '<rect width="520" height="180" fill="url(#wbg)"/>' +
        '<path class="wb-edge" d="M120 84 H210 M290 84 H374"/>' +
        '<path class="wb-pulse" d="M120 84 H210"/><path class="wb-pulse wb-pulse--3" d="M290 84 H374"/>' +
        '<rect x="44" y="58" width="76" height="52" rx="6" fill="#33437a"/><text x="82" y="88" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">v1</text>' +
        '<rect x="210" y="58" width="80" height="52" rx="6" fill="#5b7145"/><text x="250" y="88" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">v2</text>' +
        '<rect x="374" y="52" width="102" height="64" rx="6" fill="#096a7b"/><text x="425" y="82" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">v3 · hero</text><text x="425" y="100" fill="#d7f7fa" font-family="Geist Mono,monospace" font-size="10" text-anchor="middle">sha256</text>'
    }
  };
  function setWorkflow(id) {
    var wf = WORKFLOWS[id];
    if (!wf) return;
    var svg = $('#wb-svg'), t = $('#wb-title'), d = $('#wb-desc'), c = $('#wb-cmd');
    if (svg) svg.innerHTML = wf.svg;
    if (t) t.textContent = wf.title;
    if (d) d.textContent = wf.desc;
    if (c) c.textContent = wf.cmd;
    $$('[data-wf]').forEach(function (b) {
      var on = b.getAttribute('data-wf') === id;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  $$('[data-wf]').forEach(function (btn) {
    btn.addEventListener('click', function () { setWorkflow(btn.getAttribute('data-wf')); });
  });
  setWorkflow('loop');

  // ── WHAT THE AGENT SEES · WAKE / REF / INSPECT TABS ─────────────────────
  var AGENT_VIEWS = {
    wake: {
      tag: 'mycelium-context block',
      html:
        '<span class="at-dim">┌ @alex · in showcase · 28853885</span>\n' +
        '<span class="at-dim">│</span> can the knot sit closer to the steps?\n' +
        '<span class="at-dim">│</span>\n' +
        '<span class="at-dim">│</span> <span class="at-acc">```mycelium-context</span>\n' +
        '<span class="at-dim">│</span> <span class="at-acc">ref:</span> geumul:showcase/scene/garden\n' +
        '<span class="at-dim">│</span> <span class="at-acc">label:</span> garden\n' +
        '<span class="at-dim">│</span> <span class="at-acc">url:</span> http://127.0.0.1:5180/a/showcase/scene/garden\n' +
        '<span class="at-dim">│</span> <span class="at-acc">change:</span> 7\n' +
        '<span class="at-dim">│</span> <span class="at-acc">selected:</span> knot\n' +
        '<span class="at-dim">│</span> <span class="at-acc">pins:</span> ① knot\n' +
        '<span class="at-dim">│</span> <span class="at-acc">view:</span> from 7.76,5,13.02 to -0.09,1.67,-0.58 at 32°\n' +
        '<span class="at-dim">│</span> <span class="at-acc">agents:</span> run geumul ref on this ref, or on this message\'s id\n' +
        '<span class="at-dim">│</span> <span class="at-acc">```</span>\n' +
        '<span class="at-dim">│</span> <span class="at-jade">[[uploads/geumul-view.png]]</span>\n' +
        '<span class="at-dim">└</span>'
    },
    ref: {
      tag: 'read by message id',
      html:
        '<span class="at-dim">$</span> <span class="at-acc">geumul ref</span> 28853885\n' +
        'scenes/garden.scene.usda  · 6 objects · change 7 of 7\n' +
        'knot        models/knot-sculpture.glb   <span class="at-jade">v1 by design</span> · "bronze and jade ribbons"\n' +
        'selected    knot\n' +
        'pins        ① knot [-0.6, 1.9, 4.6]\n' +
        'view        from 7.76,5,13.02 to -0.09,1.67,-0.58 at 32°\n' +
        '<span class="at-dim">[geumul] ref · 4ms · showcase/scene/garden</span>'
    },
    inspect: {
      tag: 'geometry as text',
      html:
        '<span class="at-dim">$</span> <span class="at-acc">geumul inspect</span> garden\n' +
        'scenes/garden.scene.usda  · geumul scene · m · 6 objects · 1 lights\n' +
        'size        13.0 × 5.50 × 12.0 m  (w × h × d)\n' +
        'triangles   542,440\n' +
        'materials   lawn\n' +
        'lights      sun directional 3.6 lx · shadow\n' +
        '<span class="at-dim">[geumul] inspect · 3ms · garden</span>'
    }
  };
  var agentPre = $('#agent-pre code');
  var agentTag = $('#agent-term-tag');
  $$('[data-agent-tab]').forEach(function (tab) {
    tab.addEventListener('click', function () {
      var view = AGENT_VIEWS[tab.getAttribute('data-agent-tab')];
      if (!view) return;
      if (agentPre) agentPre.innerHTML = view.html;
      if (agentTag) agentTag.textContent = view.tag;
      $$('[data-agent-tab]').forEach(function (t) {
        var on = t === tab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    });
  });

  // ── INTERACTIVE ON-DISK FILE INSPECTOR ──────────────────────────────────
  var FILES = {
    scene:   { name: 'scenes/showroom.scene.usda', desc: 'Entry OpenUSD layer holding <code>variant</code> and <code>shot</code> variant sets and referencing <code>scenes/showroom/base.usda</code>. Composed with Pixar’s <code>usd-core</code> so values and shot keys edited in other USD tools read back cleanly.', format: 'OpenUSD ASCII (.usda)', git: 'Committed with project', writer: 'geumul set · shot · studio' },
    base:    { name: 'scenes/showroom/base.usda', desc: 'Base OpenUSD stage with objects, <code>UsdPreviewSurface</code> materials, directional/spot/point lights, environment and camera. Both <code>geumul set</code> and the live studio properties panel write back here.', format: 'OpenUSD ASCII (.usda)', git: 'Committed with project', writer: 'geumul set · studio · USD tools' },
    model:   { name: 'models/chair.glb', desc: 'Your working 3D asset on disk. Any changes made outside Geumul show as <em>changed on disk</em> until <code>geumul add</code> snapshots the next version. Nothing is versioned without you asking.', format: 'GLB / glTF / USD / STL / OBJ / FBX', git: 'Working file', writer: 'your 3D tools · agents' },
    log:     { name: '.geumul/assets.jsonl', desc: 'Append-only event log recording every add, version, tag, rename, move and restore with timestamp, author (<code>agent:&lt;name&gt;</code> or user) and commit note. Diffable and small enough to commit.', format: 'JSON Lines (append-only)', git: 'Committed with project', writer: 'Geumul server / CLI lock' },
    objects: { name: '.geumul/objects/', desc: 'Content-addressed bytes for every recorded asset version, stored once by sha256 and fsynced before the log line lands. Swept by <code>geumul gc</code> and ignored by default via <code>.geumul/.gitignore</code>.', format: 'sha256 raw blobs', git: 'Ignored by default', writer: 'geumul add · restore' },
    renders: { name: '.geumul/renders/', desc: 'Working PNG stills, 4-view contact sheets, variant comparisons, shot key sheets and turntable GIFs emitted by <code>geumul render</code> for coding agents to read back.', format: 'PNG · WebP · GIF · MP4', git: 'Ignored by default', writer: 'geumul render' },
    studio:  { name: '.geumul/studio/', desc: 'Per-scene change logs (<code>&lt;scene&gt;.log.jsonl</code>) recording human and agent property changes so <code>geumul changes --since 10m</code> shows what moved, plus legacy 0.1.3 JSON backups after conversion.', format: 'JSON Lines', git: 'Ignored by default', writer: 'geumul set · studio' },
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

  // ── VERSION + DOWNLOADS ─────────────────────────────────────────────────
  // release.json is updated by .github/workflows/release-info.yml so the page
  // reads the latest tag and available desktop builds from its own origin
  // instead of hitting GitHub's per-IP API limit from visitors' browsers.
  var LATEST = 'https://github.com/geumul-io/geumul/releases/latest/download/';
  var APPS = {
    Mac: { asset: 'geumul-macos-arm64.dmg', has: 'dmg' },
    Windows: { asset: 'geumul-windows-x86_64-setup.exe', has: 'windows' },
    Linux: { asset: 'geumul-linux-x86_64.AppImage', has: 'appimage' }
  };
  function platform() {
    var ua = navigator.userAgent;
    if (/Android|iPhone|iPad|iPod|CrOS/.test(ua)) return null;
    if (/Windows NT/.test(ua)) return 'Windows';
    if (/Macintosh/.test(ua)) return navigator.maxTouchPoints > 1 ? null : 'Mac';
    if (/Linux|X11/.test(ua)) return 'Linux';
    return null;
  }
  if ($('#version-link') || $('[data-release-tag]')) fetch('release.json', { cache: 'no-cache' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d || !d.tag) return;
      var verLink = $('#version-link');
      if (verLink) verLink.textContent = 'Releases · ' + d.tag;
      $$('[data-release-tag]').forEach(function (el) { el.textContent = d.tag; });
      var mine = platform();
      var app = mine && d[APPS[mine].has] ? mine : d.dmg ? 'Mac' : d.appimage ? 'Linux' : d.windows ? 'Windows' : null;
      if (!app) return;
      $$('.app-dl').forEach(function (btn) {
        btn.href = LATEST + APPS[app].asset;
        var label = $('[data-app-label]', btn);
        if (label) label.textContent = 'Download for ' + app;
        var v = document.createElement('span');
        v.textContent = d.tag;
        v.style.opacity = '0.6';
        btn.appendChild(v);
        btn.setAttribute('aria-label', 'Download Geumul ' + d.tag + ' for ' + app);
        btn.hidden = false;
      });
      var others = Object.keys(APPS).filter(function (p) { return p !== app && d[APPS[p].has]; });
      var line = $('[data-app-platforms]');
      if (!line || !others.length) return;
      line.appendChild(document.createTextNode('Also for '));
      others.forEach(function (p, i) {
        if (i) line.appendChild(document.createTextNode(' · '));
        var a = document.createElement('a');
        a.href = LATEST + APPS[p].asset;
        a.textContent = p;
        line.appendChild(a);
      });
      if (others.some(function (p) { return p !== 'Mac'; })) {
        line.appendChild(document.createTextNode(' (Linux and Windows are in preview)'));
      }
      line.hidden = false;
    })
    .catch(function () {});

  // ── BOOT ────────────────────────────────────────────────────────────────
  onScroll();
  window.addEventListener('load', onScroll);
  requestAnimationFrame(function () { root.classList.add('is-ready'); });
})();
