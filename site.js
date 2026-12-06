/* SPDX-License-Identifier: Apache-2.0
 * geumul-io.github.io · site.js
 *
 * Coordinates:
 *  - Live 3D viewport shade-mode switcher & scroll transition for mesh.js
 *  - Theme toggle (dark / light) keeping app screenshots & WebGL in sync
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

  // ── LIVE 3D SHADE-MODE SWITCHER + SCROLL FOR mesh.js ────────────────────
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

  $$('[data-shade]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var mode = btn.getAttribute('data-shade');
      var preset = SHADE_PRESETS[mode];
      if (!preset) return;
      shadeState = preset;
      $$('[data-shade]').forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      onScroll();
    });
  });

  function onScroll() {
    var y = window.scrollY;
    var vh = window.innerHeight, vw = window.innerWidth;
    var narrow = vw / Math.max(vh, 1) <= 1.05;
    if (nav) nav.classList.toggle('is-scrolled', y > 18);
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
    render:  { cmd: 'geumul render showroom --sheet', out: '.geumul/renders/showroom.sheet.png · 4 views · 280ms' },
    edit:    { cmd: 'geumul set showroom lights.key.intensity=4.5 objects.chair.rotate.1=20', out: 'scenes/showroom.scene.json · 2 changes · studio updated live' },
    inspect: { cmd: 'geumul inspect models/chair.glb', out: '48.0 × 92.0 × 48.0 cm · 592 tris · felt, oak · warnings: none' },
    version: { cmd: 'geumul add models/chair.glb --tag hero --note "bevelled seat, teal felt"', out: 'models/chair.glb · v3 · geumul:7k2p9qxm@v3 · 42 KB' }
  };
  var cliCode = $('[data-cli-code]'), cliOut = $('[data-cli-out]');
  $$('.cli-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      var ex = CLI_EXAMPLES[tab.getAttribute('data-tab')];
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

  // ── STUDIO SHOWCASE SWITCHER ────────────────────────────────────────────
  var STAGES = [
    { path: 'scenes/showroom.scene.json', cmd: 'geumul set showroom ...', caption: 'Plain JSON with comments. <code>geumul set</code> updates only named fields, preserves comments, and rejects invalid edits before a render runs.' },
    { path: 'terminal · furniture-studio', cmd: 'geumul render --sheet', caption: 'One line in, a file out. <code>stdout</code> prints only the rendered PNG path or inspection text so coding agents can read it back immediately.' },
    { path: '/studio/furniture-studio/showroom', cmd: 'geumul app', caption: 'The live studio watches open scene files: agent saves appear within a frame or two while your camera stays put, and UI edits write back to disk.' },
    { path: '/view/furniture-studio?file=models/chair.glb', cmd: 'geumul inspect chair.glb', caption: 'Inspect real-world scale, triangle budgets, PBR materials and checks — plus flip between shaded, wireframe, normals and UV views.' },
    { path: '/library · 103 projects · 2,383 assets', cmd: 'geumul assets --animated', caption: 'Browse every model, texture and render across local projects with cached WebP thumbnails, animation clip badges and tags.' },
    { path: '/p/furniture-studio · Home', cmd: 'geumul versions chair.glb', caption: 'Every change in one live project feed: before → after version cards, scene property diffs, tags and notes attributed to you or an agent.' }
  ];
  var activeStage = 0;
  function setStage(idx) {
    activeStage = (idx + STAGES.length) % STAGES.length;
    var st = STAGES[activeStage];
    var pEl = $('#stage-path'), cEl = $('#stage-cmd'), capEl = $('#stage-caption'), cntEl = $('#stage-count');
    if (pEl) pEl.textContent = st.path;
    if (cEl) cEl.textContent = st.cmd;
    if (capEl) capEl.innerHTML = st.caption;
    if (cntEl) cntEl.textContent = '0' + (activeStage + 1) + ' / 0' + STAGES.length;
    $$('[data-stage]').forEach(function (b, i) {
      var on = i === activeStage;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('[data-stage-img]').forEach(function (img, i) {
      img.classList.toggle('is-active', i === activeStage);
    });
  }
  $$('[data-stage]').forEach(function (btn) {
    btn.addEventListener('click', function () { setStage(parseInt(btn.getAttribute('data-stage'), 10)); });
  });
  var prevBtn = $('#stage-prev'), nextBtn = $('#stage-next');
  if (prevBtn) prevBtn.addEventListener('click', function () { setStage(activeStage - 1); });
  if (nextBtn) nextBtn.addEventListener('click', function () { setStage(activeStage + 1); });

  // ── WORKFLOW WORKBENCH ──────────────────────────────────────────────────
  var WORKFLOWS = {
    loop: {
      title: 'Change, render, look',
      desc: 'An agent adjusts lights or transforms in a scene file, renders a 4-view light-and-dark contact sheet, reads the PNG back to verify proportions, and iterates.',
      cmd: 'geumul set showroom lights.key.intensity=4.5 && geumul render showroom --sheet',
      svg:
        '<defs><pattern id="wbg" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0L0 0 0 20" fill="none" stroke="currentColor" stroke-opacity="0.08" stroke-width="0.7"/></pattern></defs>' +
        '<rect width="520" height="180" fill="url(#wbg)"/>' +
        '<path class="wb-edge" d="M124 76 H212 M308 76 H396 M436 100 C436 144, 84 144, 84 100"/>' +
        '<path class="wb-pulse" d="M124 76 H212"/>' +
        '<path class="wb-pulse wb-pulse--2" d="M308 76 H396"/>' +
        '<path class="wb-pulse wb-pulse--3" d="M436 100 C436 144, 84 144, 84 100"/>' +
        '<rect x="44" y="52" width="80" height="48" rx="6" fill="#3d63b8"/><text x="84" y="80" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">scene.json</text>' +
        '<rect x="212" y="52" width="96" height="48" rx="6" fill="#096a7b"/><text x="260" y="80" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">render PNG</text>' +
        '<rect x="396" y="52" width="80" height="48" rx="6" fill="#4c9a7a"/><text x="436" y="80" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">agent</text>' +
        '<text x="260" y="156" fill="currentColor" fill-opacity="0.58" font-family="Geist Mono,monospace" font-size="11" text-anchor="middle">geumul set → render --sheet → inspect → refine</text>'
    },
    lookdev: {
      title: 'Lookdev & variants',
      desc: 'Compare multiple material or lighting variants side by side with --variants, or spin up an 8-frame --turntable --gif for review without touching a GUI.',
      cmd: 'geumul render logo --variants && geumul render logo --turntable 8 --gif',
      svg:
        '<defs><pattern id="wbg" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0L0 0 0 20" fill="none" stroke="currentColor" stroke-opacity="0.08" stroke-width="0.7"/></pattern></defs>' +
        '<rect width="520" height="180" fill="url(#wbg)"/>' +
        '<path class="wb-edge" d="M138 90 L310 38 M138 90 H310 M138 90 L310 142"/>' +
        '<path class="wb-pulse" d="M138 90 L310 38"/><path class="wb-pulse wb-pulse--2" d="M138 90 H310"/><path class="wb-pulse wb-pulse--3" d="M138 90 L310 142"/>' +
        '<rect x="48" y="66" width="90" height="48" rx="6" fill="#3d63b8"/><text x="93" y="94" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">logo.scene</text>' +
        '<rect x="310" y="20" width="146" height="36" rx="6" fill="#c9921a"/><text x="383" y="42" fill="#fff" font-family="Geist Mono,monospace" font-size="11.5" text-anchor="middle">variant: warm</text>' +
        '<rect x="310" y="72" width="146" height="36" rx="6" fill="#d4553f"/><text x="383" y="94" fill="#fff" font-family="Geist Mono,monospace" font-size="11.5" text-anchor="middle">variant: clay</text>' +
        '<rect x="310" y="124" width="146" height="36" rx="6" fill="#4c9a7a"/><text x="383" y="146" fill="#fff" font-family="Geist Mono,monospace" font-size="11.5" text-anchor="middle">turntable.gif</text>'
    },
    pair: {
      title: 'Live studio pair',
      desc: 'Keep geumul app open while your agent works. Orbit to the exact angle you want; the agent shoots from your live camera with --camera studio and logs every change.',
      cmd: 'geumul render showroom --camera studio && geumul changes showroom --since 10m',
      svg:
        '<defs><pattern id="wbg" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0L0 0 0 20" fill="none" stroke="currentColor" stroke-opacity="0.08" stroke-width="0.7"/></pattern></defs>' +
        '<rect width="520" height="180" fill="url(#wbg)"/>' +
        '<path class="wb-edge" d="M136 84 H384"/>' +
        '<path class="wb-pulse" d="M136 84 H384"/><path class="wb-pulse wb-pulse--2" d="M384 84 H136"/>' +
        '<rect x="46" y="58" width="90" height="52" rx="6" fill="#3d63b8"/><text x="91" y="88" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">you · app</text>' +
        '<rect x="206" y="48" width="108" height="72" rx="6" fill="#096a7b"/><text x="260" y="82" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">live studio</text><text x="260" y="100" fill="#d7f7fa" font-family="Geist Mono,monospace" font-size="10" text-anchor="middle">same file</text>' +
        '<rect x="384" y="58" width="90" height="52" rx="6" fill="#c9921a"/><text x="429" y="88" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">agent CLI</text>'
    },
    versions: {
      title: 'Versioned asset library',
      desc: 'Every geumul add appends to .geumul/assets.jsonl and stores bytes once by sha256. Tag hero versions, compare v2 → v3 in Project Home, and restore any old version safely.',
      cmd: 'geumul add models/chair.glb --tag hero --note "bevelled seat, teal felt"',
      svg:
        '<defs><pattern id="wbg" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0L0 0 0 20" fill="none" stroke="currentColor" stroke-opacity="0.08" stroke-width="0.7"/></pattern></defs>' +
        '<rect width="520" height="180" fill="url(#wbg)"/>' +
        '<path class="wb-edge" d="M120 84 H210 M290 84 H374"/>' +
        '<path class="wb-pulse" d="M120 84 H210"/><path class="wb-pulse wb-pulse--3" d="M290 84 H374"/>' +
        '<rect x="44" y="58" width="76" height="52" rx="6" fill="#3d63b8" fill-opacity="0.6"/><text x="82" y="88" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">v1</text>' +
        '<rect x="210" y="58" width="80" height="52" rx="6" fill="#4c9a7a" fill-opacity="0.82"/><text x="250" y="88" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">v2</text>' +
        '<rect x="374" y="52" width="102" height="64" rx="6" fill="#096a7b"/><text x="425" y="82" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">v3 · hero</text><text x="425" y="100" fill="#d7f7fa" font-family="Geist Mono,monospace" font-size="10" text-anchor="middle">sha256</text>'
    },
    mycelium: {
      title: 'Optional Mycelium room',
      desc: 'geumul works standalone, and optionally links to a Mycelium room. Paste a stable asset token like geumul:7k2p9qxm@v3 in a thread and it surfaces right beside the model in the viewer.',
      cmd: 'geumul ref models/chair.glb --version',
      svg:
        '<defs><pattern id="wbg" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0L0 0 0 20" fill="none" stroke="currentColor" stroke-opacity="0.08" stroke-width="0.7"/></pattern></defs>' +
        '<rect width="520" height="180" fill="url(#wbg)"/>' +
        '<path class="wb-edge" d="M260 56 L118 124 M260 56 L402 124 M118 124 H402"/>' +
        '<path class="wb-pulse" d="M260 56 L118 124"/><path class="wb-pulse wb-pulse--2" d="M260 56 L402 124"/><path class="wb-pulse wb-pulse--3" d="M118 124 H402"/>' +
        '<rect x="172" y="26" width="176" height="40" rx="6" fill="#096a7b"/><text x="260" y="50" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">geumul:7k2p9qxm@v3</text>' +
        '<rect x="68" y="104" width="100" height="40" rx="6" fill="#3d63b8"/><text x="118" y="128" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">@design</text>' +
        '<rect x="352" y="104" width="100" height="40" rx="6" fill="#4c9a7a"/><text x="402" y="128" fill="#fff" font-family="Geist Mono,monospace" font-size="12" text-anchor="middle">@coder</text>'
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

  // ── INTERACTIVE ON-DISK FILE INSPECTOR ──────────────────────────────────
  var FILES = {
    scene:   { name: 'scenes/showroom.scene.json', desc: 'Plain JSON with comments describing objects, glTF PBR materials, directional/spot/point lights, environment and camera. Both <code>geumul set</code> and the live studio properties panel write back here without stripping comments.', format: 'JSONC (schema-checked)', git: 'Committed with project', writer: 'geumul set · studio · editor' },
    model:   { name: 'models/chair.glb', desc: 'Your working 3D asset on disk. Any edits made outside geumul show as <em>changed on disk</em> until <code>geumul add</code> snapshots the next version — nothing is versioned behind your back.', format: 'GLB / glTF / OBJ / FBX / USDZ', git: 'Working file', writer: 'your 3D tools · agents' },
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
