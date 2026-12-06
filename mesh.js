/* SPDX-License-Identifier: Apache-2.0
 * geumul-io.github.io · mesh.js
 *
 * The page's live 3D companion, built in pure WebGL for geumul (그물, "net"):
 *   - An undulating 3D perspective net with woven cords and translucent bojagi
 *     cloth patches caught in its cells (indigo, ochre, vermilion, jade).
 *   - The 3D 그물 sculpture: 그 as overlapping tactile cloth panels, 물 as an
 *     extruded wireframe mesh of coloured tubes and vertex knots.
 *   - Scroll-driven pipeline overlays:
 *       wire     blueprint wireframe <-> shaded bojagi cloth (scene files)
 *       rig      studio camera frustum, key/rim light rays & XYZ triad (render)
 *       layers   Z-stacked ghosted version echoes v1 / v2 / v3 (versions)
 *       links    animated signal arcs to agent nodes (Mycelium threads)
 *
 * site.js drives the scene from scroll with window.GeumulMesh.set(state).
 * Respects prefers-reduced-motion and both dark and light colour schemes.
 */
(function () {
  'use strict';

  var canvas = document.getElementById('mesh');
  if (!canvas) return;

  var gl = canvas.getContext('webgl', {
    antialias: true,
    alpha: false,
    depth: true,
    powerPreference: 'high-performance'
  });
  if (!gl) {
    document.documentElement.classList.add('no-webgl');
    return;
  }

  var PAL = {
    indigo: [0.239, 0.388, 0.722],
    red:    [0.831, 0.333, 0.247],
    yellow: [0.910, 0.725, 0.247],
    jade:   [0.298, 0.604, 0.478],
    cyan:   [0.361, 0.780, 0.824],
    cord:   [0.290, 0.408, 0.659],
    knotDk: [0.09, 0.11, 0.14],
    knotLt: [0.16, 0.19, 0.24]
  };

  // ── SHADERS ─────────────────────────────────────────────────────────────
  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn('geumul mesh shader:', gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }
  function link(vsSrc, fsSrc) {
    var vs = compile(gl.VERTEX_SHADER, vsSrc);
    var fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    var p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.warn('geumul mesh link:', gl.getProgramInfoLog(p));
      return null;
    }
    return p;
  }

  // 1. Background studio field shader (full-screen triangle)
  var bgProg = link(
    'attribute vec2 aPos; varying vec2 vUv; void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.999, 1.0); }',
    [
      'precision highp float;',
      'varying vec2 vUv;',
      'uniform float uDusk, uLight, uTime;',
      'uniform vec2 uFocus, uRes;',
      'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
      'void main(){',
      '  vec2 q = vUv;',
      '  // Dark twilight indigo studio -> app night (#0c0e11)',
      '  vec3 dTop = vec3(0.043, 0.086, 0.195);',
      '  vec3 dMid = vec3(0.075, 0.145, 0.295);',
      '  vec3 dLow = vec3(0.048, 0.068, 0.125);',
      '  vec3 dField = mix(dLow, dMid, smoothstep(0.0, 0.52, q.y));',
      '  dField = mix(dField, dTop, smoothstep(0.52, 1.0, q.y));',
      '  vec3 dNight = vec3(0.047, 0.055, 0.067);',
      '  vec3 darkCol = mix(dField, dNight, uDusk);',
      '  // Subtle studio rim glow behind the 3D sculpture',
      '  vec2 d = (q - uFocus) * vec2(uRes.x / max(uRes.y, 1.0), 1.0);',
      '  float r2 = dot(d, d);',
      '  darkCol += vec3(0.11, 0.28, 0.44) * exp(-r2 * 2.6) * mix(0.65, 0.32, uDusk);',
      '  darkCol += vec3(0.24, 0.39, 0.72) * exp(-dot(d - vec2(-0.18, 0.15), d - vec2(-0.18, 0.15)) * 3.8) * mix(0.32, 0.10, uDusk);',
      '  // Light architectural drafting studio -> app paper (#ffffff)',
      '  vec3 lTop = vec3(0.890, 0.925, 0.975);',
      '  vec3 lMid = vec3(0.935, 0.957, 0.988);',
      '  vec3 lLow = vec3(0.965, 0.975, 0.992);',
      '  vec3 lField = mix(lLow, lMid, smoothstep(0.0, 0.5, q.y));',
      '  lField = mix(lField, lTop, smoothstep(0.5, 1.0, q.y));',
      '  vec3 lDay = vec3(1.0, 1.0, 1.0);',
      '  vec3 lightCol = mix(lField, lDay, uDusk);',
      '  lightCol -= vec3(0.055, 0.032, 0.008) * exp(-r2 * 2.8) * mix(0.55, 0.16, uDusk);',
      '  vec3 col = mix(darkCol, lightCol, uLight);',
      '  // Fine film grain to avoid banding on smooth gradients',
      '  col += (hash(gl_FragCoord.xy + fract(uTime) * 53.0) - 0.5) * 0.012;',
      '  gl_FragColor = vec4(col, 1.0);',
      '}'
    ].join('\n')
  );

  // 2. 3D Shaded Mesh shader (bojagi cloth patches, tubes, vertex knots, sculpture)
  var meshProg = link(
    [
      'attribute vec3 aPos;',
      'attribute vec3 aNrm;',
      'attribute vec4 aCol;',
      'attribute float aKind;', // 0 = cloth/ramie, 1 = matte/tube, 2 = knot/glossy, 3 = net patch
      'uniform mat4 uMVP;',
      'uniform mat4 uModel;',
      'varying vec3 vNrm;',
      'varying vec3 vWorld;',
      'varying vec4 vCol;',
      'varying float vKind;',
      'void main(){',
      '  vec4 w = uModel * vec4(aPos, 1.0);',
      '  vWorld = w.xyz;',
      '  vNrm = normalize((uModel * vec4(aNrm, 0.0)).xyz);',
      '  vCol = aCol;',
      '  vKind = aKind;',
      '  gl_Position = uMVP * w;',
      '}'
    ].join('\n'),
    [
      'precision highp float;',
      'varying vec3 vNrm;',
      'varying vec3 vWorld;',
      'varying vec4 vCol;',
      'varying float vKind;',
      'uniform vec3 uCam;',
      'uniform float uAlpha, uLight, uFadeStart, uFadeEnd, uClothAlpha;',
      'void main(){',
      '  vec3 n = normalize(vNrm);',
      '  if (!gl_FrontFacing) n = -n;',
      '  vec3 v = normalize(uCam - vWorld);',
      '  vec3 lKey = normalize(vec3(-0.55, 0.82, 0.65));',
      '  vec3 lRim = normalize(vec3(0.65, 0.35, -0.75));',
      '  vec3 lFill = normalize(vec3(0.45, -0.4, 0.6));',
      '  float ndl = max(dot(n, lKey), 0.0);',
      '  float rim = pow(1.0 - max(dot(n, v), 0.0), 2.4);',
      '  float fill = max(dot(n, lFill), 0.0);',
      '  vec3 h = normalize(lKey + v);',
      '  float specPow = vKind > 1.5 && vKind < 2.5 ? 48.0 : (vKind < 0.5 ? 12.0 : 28.0);',
      '  float spec = pow(max(dot(n, h), 0.0), specPow);',
      '  vec3 base = vCol.rgb;',
      '  // Subtle woven linen texture on bojagi cloth panels',
      '  if (vKind < 0.5) {',
      '    float weave = (sin(vWorld.x * 420.0) + sin(vWorld.y * 420.0)) * 0.014;',
      '    base = clamp(base + weave, 0.0, 1.0);',
      '  }',
      '  float amb = mix(0.42, 0.58, uLight);',
      '  vec3 col = base * (amb + ndl * 0.68 + fill * 0.18);',
      '  // Translucent cloth glow from rim light',
      '  if (vKind < 0.5) {',
      '    col += base * (0.20 + 0.32 * rim);',
      '    col += vec3(0.85, 0.93, 1.0) * spec * 0.16;',
      '  } else if (vKind < 1.5) {',
      '    col += vec3(0.68, 0.88, 1.0) * rim * 0.26 + vec3(1.0) * spec * 0.34;',
      '  } else if (vKind < 2.5) {',
      '    col += vec3(0.60, 0.85, 1.0) * rim * 0.40 + vec3(1.0) * spec * 0.65;',
      '  } else {',
      '    // Net bojagi patches: emissive glow fading gently with distance',
      '    col = base * mix(0.95, 0.90, uLight) + vec3(0.45, 0.68, 0.95) * rim * 0.15;',
      '  }',
      '  float a = vCol.a * uAlpha;',
      '  if (vKind < 0.5) a *= uClothAlpha;',
      '  if (uFadeEnd > uFadeStart) {',
      '    float dist = length(uCam - vWorld);',
      '    float fog = 1.0 - smoothstep(uFadeStart, uFadeEnd, dist);',
      '    a *= fog;',
      '  }',
      '  if (a < 0.004) discard;',
      '  gl_FragColor = vec4(col, a);',
      '}'
    ].join('\n')
  );

  // 3. 3D Line / Point shader (net cords, wireframes, camera frustum, pulses)
  var lineProg = link(
    [
      'attribute vec3 aPos;',
      'attribute vec4 aCol;',
      'uniform mat4 uMVP;',
      'uniform mat4 uModel;',
      'uniform float uPointSize;',
      'varying vec4 vCol;',
      'varying vec3 vWorld;',
      'void main(){',
      '  vec4 w = uModel * vec4(aPos, 1.0);',
      '  vWorld = w.xyz;',
      '  vCol = aCol;',
      '  gl_Position = uMVP * w;',
      '  gl_PointSize = uPointSize;',
      '}'
    ].join('\n'),
    [
      'precision highp float;',
      'varying vec4 vCol;',
      'varying vec3 vWorld;',
      'uniform vec3 uCam;',
      'uniform float uAlpha, uFadeStart, uFadeEnd, uIsPoint;',
      'void main(){',
      '  float a = vCol.a * uAlpha;',
      '  if (uIsPoint > 0.5) {',
      '    vec2 c = gl_PointCoord - 0.5;',
      '    float r = length(c);',
      '    if (r > 0.5) discard;',
      '    a *= smoothstep(0.5, 0.08, r);',
      '  }',
      '  if (uFadeEnd > uFadeStart) {',
      '    float dist = length(uCam - vWorld);',
      '    a *= 1.0 - smoothstep(uFadeStart, uFadeEnd, dist);',
      '  }',
      '  if (a < 0.003) discard;',
      '  gl_FragColor = vec4(vCol.rgb, a);',
      '}'
    ].join('\n')
  );

  if (!bgProg || !meshProg || !lineProg) {
    document.documentElement.classList.add('no-webgl');
    return;
  }

  // ── MATRIX MATH ─────────────────────────────────────────────────────────
  function mat4Identity() {
    return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
  }
  function mat4Mul(a, b) {
    var o = new Float32Array(16);
    for (var c = 0; c < 4; c++) {
      for (var r = 0; r < 4; r++) {
        o[c * 4 + r] =
          a[0 * 4 + r] * b[c * 4 + 0] +
          a[1 * 4 + r] * b[c * 4 + 1] +
          a[2 * 4 + r] * b[c * 4 + 2] +
          a[3 * 4 + r] * b[c * 4 + 3];
      }
    }
    return o;
  }
  function mat4Perspective(fovRad, aspect, near, far) {
    var f = 1 / Math.tan(fovRad / 2);
    var nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0
    ]);
  }
  function mat4LookAt(eye, center, up) {
    var zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
    var zl = Math.hypot(zx, zy, zz) || 1; zx /= zl; zy /= zl; zz /= zl;
    var xx = up[1] * zz - up[2] * zy;
    var xy = up[2] * zx - up[0] * zz;
    var xz = up[0] * zy - up[1] * zx;
    var xl = Math.hypot(xx, xy, xz) || 1; xx /= xl; xy /= xl; xz /= xl;
    var yx = zy * xz - zz * xy;
    var yy = zz * xx - zx * xz;
    var yz = zx * xy - zy * xx;
    return new Float32Array([
      xx, yx, zx, 0,
      xy, yy, zy, 0,
      xz, yz, zz, 0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
      -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
      -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
      1
    ]);
  }
  function mat4Translate(x, y, z) {
    return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1]);
  }
  function mat4Scale(s) {
    return new Float32Array([s,0,0,0, 0,s,0,0, 0,0,s,0, 0,0,0,1]);
  }
  function mat4RotY(a) {
    var c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]);
  }
  function mat4RotX(a) {
    var c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]);
  }
  function mat4RotZ(a) {
    var c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]);
  }
  function projectPoint(mvp, model, p, W, H) {
    var wx = model[0] * p[0] + model[4] * p[1] + model[8] * p[2] + model[12];
    var wy = model[1] * p[0] + model[5] * p[1] + model[9] * p[2] + model[13];
    var wz = model[2] * p[0] + model[6] * p[1] + model[10] * p[2] + model[14];
    var cx = mvp[0] * wx + mvp[4] * wy + mvp[8] * wz + mvp[12];
    var cy = mvp[1] * wx + mvp[5] * wy + mvp[9] * wz + mvp[13];
    var cw = mvp[3] * wx + mvp[7] * wy + mvp[11] * wz + mvp[15];
    if (cw <= 0.001) return { x: -999, y: -999, vis: false };
    return {
      x: (cx / cw * 0.5 + 0.5) * W,
      y: (0.5 - cy / cw * 0.5) * H,
      vis: true
    };
  }

  // ── GEOMETRY BUILDERS ───────────────────────────────────────────────────
  // Stride for shaded mesh: pos(3) + nrm(3) + col(4) + kind(1) = 11 floats
  function pushTri(arr, a, b, c, n, col, alpha, kind) {
    arr.push(
      a[0], a[1], a[2], n[0], n[1], n[2], col[0], col[1], col[2], alpha, kind,
      b[0], b[1], b[2], n[0], n[1], n[2], col[0], col[1], col[2], alpha, kind,
      c[0], c[1], c[2], n[0], n[1], n[2], col[0], col[1], col[2], alpha, kind
    );
  }
  function pushQuad(arr, a, b, c, d, col, alpha, kind) {
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    var vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    var nl = Math.hypot(nx, ny, nz) || 1;
    var n = [nx / nl, ny / nl, nz / nl];
    pushTri(arr, a, b, c, n, col, alpha, kind);
    pushTri(arr, a, c, d, n, col, alpha, kind);
  }
  function pushBox(arr, x0, y0, z0, x1, y1, z1, col, alpha, kind) {
    var p000 = [x0, y0, z0], p100 = [x1, y0, z0], p110 = [x1, y1, z0], p010 = [x0, y1, z0];
    var p001 = [x0, y0, z1], p101 = [x1, y0, z1], p111 = [x1, y1, z1], p011 = [x0, y1, z1];
    pushQuad(arr, p001, p101, p111, p011, col, alpha, kind); // +Z front
    pushQuad(arr, p100, p000, p010, p110, col, alpha, kind); // -Z back
    pushQuad(arr, p011, p111, p110, p010, col, alpha, kind); // +Y top
    pushQuad(arr, p000, p100, p101, p001, col, alpha, kind); // -Y bottom
    pushQuad(arr, p101, p100, p110, p111, col, alpha, kind); // +X right
    pushQuad(arr, p000, p001, p011, p010, col, alpha, kind); // -X left
  }
  function pushTube(arr, a, b, r, col, alpha, kind) {
    var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    var len = Math.hypot(dx, dy, dz);
    if (len < 1e-5) return;
    var tz = [dx / len, dy / len, dz / len];
    var ref = Math.abs(tz[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    var tx = [tz[1] * ref[2] - tz[2] * ref[1], tz[2] * ref[0] - tz[0] * ref[2], tz[0] * ref[1] - tz[1] * ref[0]];
    var xl = Math.hypot(tx[0], tx[1], tx[2]) || 1;
    tx = [tx[0] / xl, tx[1] / xl, tx[2] / xl];
    var ty = [tz[1] * tx[2] - tz[2] * tx[1], tz[2] * tx[0] - tz[0] * tx[2], tz[0] * tx[1] - tz[1] * tx[0]];
    var segs = 6;
    for (var i = 0; i < segs; i++) {
      var a0 = (i / segs) * Math.PI * 2;
      var a1 = ((i + 1) / segs) * Math.PI * 2;
      var c0 = Math.cos(a0), s0 = Math.sin(a0);
      var c1 = Math.cos(a1), s1 = Math.sin(a1);
      var n0 = [tx[0] * c0 + ty[0] * s0, tx[1] * c0 + ty[1] * s0, tx[2] * c0 + ty[2] * s0];
      var n1 = [tx[0] * c1 + ty[0] * s1, tx[1] * c1 + ty[1] * s1, tx[2] * c1 + ty[2] * s1];
      var p0 = [a[0] + n0[0] * r, a[1] + n0[1] * r, a[2] + n0[2] * r];
      var p1 = [a[0] + n1[0] * r, a[1] + n1[1] * r, a[2] + n1[2] * r];
      var q0 = [b[0] + n0[0] * r, b[1] + n0[1] * r, b[2] + n0[2] * r];
      var q1 = [b[0] + n1[0] * r, b[1] + n1[1] * r, b[2] + n1[2] * r];
      pushTri(arr, p0, p1, q1, n0, col, alpha, kind);
      pushTri(arr, p0, q1, q0, n1, col, alpha, kind);
    }
  }
  function pushOctaSphere(arr, center, r, col, alpha, kind) {
    // Low-poly geodesic sphere (subdivided octahedron, crisp studio look)
    var verts = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
    var faces = [
      [0,2,4],[2,1,4],[1,3,4],[3,0,4],
      [2,0,5],[1,2,5],[3,1,5],[0,3,5]
    ];
    function mid(u, v) {
      var m = [u[0] + v[0], u[1] + v[1], u[2] + v[2]];
      var l = Math.hypot(m[0], m[1], m[2]) || 1;
      return [m[0] / l, m[1] / l, m[2] / l];
    }
    function emit(a, b, c) {
      var pa = [center[0] + a[0] * r, center[1] + a[1] * r, center[2] + a[2] * r];
      var pb = [center[0] + b[0] * r, center[1] + b[1] * r, center[2] + b[2] * r];
      var pc = [center[0] + c[0] * r, center[1] + c[1] * r, center[2] + c[2] * r];
      arr.push(
        pa[0], pa[1], pa[2], a[0], a[1], a[2], col[0], col[1], col[2], alpha, kind,
        pb[0], pb[1], pb[2], b[0], b[1], b[2], col[0], col[1], col[2], alpha, kind,
        pc[0], pc[1], pc[2], c[0], c[1], c[2], col[0], col[1], col[2], alpha, kind
      );
    }
    for (var i = 0; i < faces.length; i++) {
      var a = verts[faces[i][0]], b = verts[faces[i][1]], c = verts[faces[i][2]];
      var ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      emit(a, ab, ca); emit(ab, b, bc); emit(ca, bc, c); emit(ab, bc, ca);
    }
  }
  function pushLine(arr, a, b, col, alpha) {
    arr.push(
      a[0], a[1], a[2], col[0], col[1], col[2], alpha,
      b[0], b[1], b[2], col[0], col[1], col[2], alpha
    );
  }

  // ── BUILD THE 3D 그물 SCULPTURE (exact coordinates from build.py) ───────
  // Units: scaled so the full mark (width 22, height 15.7) spans ~2.3 world units.
  var SC = 0.105;
  var CX = 11.0, CY = 7.85, TOP = 15.7;
  function toW(x, y, z) {
    return [(x - CX) * SC, (TOP - y - CY) * SC, (z || 0) * SC];
  }

  // 그: 5 overlapping bojagi cloth panels
  var GEU_PATCHES = [
    { x0: 1.35, y0: 2.95, x1: 5.35, y1: 5.35, z:  0.15, col: PAL.indigo },
    { x0: 5.05, y0: 2.95, x1: 9.15, y1: 5.35, z:  0.42, col: PAL.yellow },
    { x0: 6.75, y0: 5.05, x1: 9.15, y1: 9.95, z:  0.15, col: PAL.red },
    { x0: -0.15, y0: 11.45, x1: 6.35, y1: 13.95, z: 0.42, col: PAL.jade },
    { x0: 6.05, y0: 11.45, x1: 10.15, y1: 13.95, z: 0.15, col: PAL.indigo }
  ];

  // 물: 3 extruded Hangul outlines, offset by +12 in x
  var MUL_X = 12.0;
  var MUL_DEPTH = 1.65;
  var MUL_OUTLINES = [
    {
      col: PAL.indigo,
      loops: [
        [[1, 0], [9, 0], [9, 4.8], [1, 4.8]],
        [[2.6, 1.6], [7.4, 1.6], [7.4, 3.2], [2.6, 3.2]]
      ]
    },
    {
      col: PAL.red,
      loops: [
        [[0, 5.8], [10, 5.8], [10, 7.4], [5.8, 7.4], [5.8, 8.8], [4.2, 8.8], [4.2, 7.4], [0, 7.4]]
      ]
    },
    {
      col: PAL.jade,
      loops: [
        [[1, 9.8], [9, 9.8], [9, 13.4], [2.3, 13.4], [2.3, 14.4], [9, 14.4], [9, 15.7], [1, 15.7],
         [1, 12.1], [7.7, 12.1], [7.7, 11.1], [1, 11.1]]
      ]
    }
  ];

  var solidData = [];   // tubes + knots (opaque)
  var clothData = [];   // 그 bojagi cloth panels (translucent)
  var wireData = [];    // full wireframe of 그 + 물 (used for blueprint & version layers)
  var knotAnchors = []; // world-space anchor points on 물 for Mycelium arcs & labels

  // Build cloth slabs + their wireframe outlines
  GEU_PATCHES.forEach(function (p) {
    var a = toW(p.x0, p.y1, p.z - 0.14);
    var b = toW(p.x1, p.y0, p.z + 0.14);
    pushBox(clothData, a[0], a[1], a[2], b[0], b[1], b[2], p.col, 0.86, 0.0);

    // Wireframe outline of each cloth panel (for blueprint mode & subtle edge highlight)
    var c0 = toW(p.x0, p.y0, p.z + 0.16), c1 = toW(p.x1, p.y0, p.z + 0.16);
    var c2 = toW(p.x1, p.y1, p.z + 0.16), c3 = toW(p.x0, p.y1, p.z + 0.16);
    pushLine(wireData, c0, c1, p.col, 0.95);
    pushLine(wireData, c1, c2, p.col, 0.95);
    pushLine(wireData, c2, c3, p.col, 0.95);
    pushLine(wireData, c3, c0, p.col, 0.95);
    // Internal diagonal cloth mesh subdivision line
    pushLine(wireData, c0, c2, p.col, 0.28);
  });

  // Build 물 wireframe tubes, vertex knots, and line-version for ghosted layers
  var zFront = MUL_DEPTH * 0.5;
  var zBack = -MUL_DEPTH * 0.5;
  var tubeR = 0.12 * SC;
  var knotR = 0.22 * SC;

  MUL_OUTLINES.forEach(function (group) {
    group.loops.forEach(function (loop) {
      for (var i = 0; i < loop.length; i++) {
        var cur = loop[i];
        var nxt = loop[(i + 1) % loop.length];
        var f0 = toW(cur[0] + MUL_X, cur[1], zFront);
        var f1 = toW(nxt[0] + MUL_X, nxt[1], zFront);
        var b0 = toW(cur[0] + MUL_X, cur[1], zBack);
        var b1 = toW(nxt[0] + MUL_X, nxt[1], zBack);

        pushTube(solidData, f0, f1, tubeR, group.col, 1.0, 1.0);
        pushTube(solidData, b0, b1, tubeR, group.col, 1.0, 1.0);
        pushTube(solidData, f0, b0, tubeR, group.col, 1.0, 1.0);

        pushOctaSphere(solidData, f0, knotR, PAL.knotDk, 1.0, 2.0);
        pushOctaSphere(solidData, b0, knotR, PAL.knotDk, 1.0, 2.0);

        pushLine(wireData, f0, f1, group.col, 0.9);
        pushLine(wireData, b0, b1, group.col, 0.55);
        pushLine(wireData, f0, b0, group.col, 0.65);

        if (i === 1 || i === 5) knotAnchors.push(f0);
      }
    });
  });

  // Build studio rig geometry: camera frustum + key/rim light rigs + XYZ triad
  var rigData = [];
  (function buildRig() {
    // Ground coordinate triad below sculpture
    var o = [0, -1.08, 0];
    pushLine(rigData, o, [0.46, -1.08, 0], PAL.red, 0.95);
    pushLine(rigData, o, [0, -0.62, 0], PAL.jade, 0.95);
    pushLine(rigData, o, [0, -1.08, 0.46], PAL.indigo, 0.95);

    // Subtle ground bounding footprint box
    var bx = 1.38, bz = 0.42, by = -1.08;
    var g0 = [-bx, by, -bz], g1 = [bx, by, -bz], g2 = [bx, by, bz], g3 = [-bx, by, bz];
    pushLine(rigData, g0, g1, PAL.cyan, 0.35);
    pushLine(rigData, g1, g2, PAL.cyan, 0.35);
    pushLine(rigData, g2, g3, PAL.cyan, 0.35);
    pushLine(rigData, g3, g0, PAL.cyan, 0.35);

    // Camera frustum (upper-right-front aiming at center)
    var cam = [1.55, 0.72, 1.35];
    var fCorners = [
      [1.06, 0.66, 0.84],
      [1.34, 0.66, 0.64],
      [1.34, 0.36, 0.64],
      [1.06, 0.36, 0.84]
    ];
    for (var i = 0; i < 4; i++) {
      pushLine(rigData, cam, fCorners[i], PAL.cyan, 0.85);
      pushLine(rigData, fCorners[i], fCorners[(i + 1) % 4], PAL.cyan, 0.85);
    }
    // Gaze line from camera to origin
    pushLine(rigData, cam, [0.15, 0.05, 0.0], PAL.cyan, 0.28);

    // Key light diamond + ray (upper-left)
    var key = [-1.45, 1.02, 0.85];
    var kr = 0.09;
    pushLine(rigData, [key[0]-kr, key[1], key[2]], [key[0]+kr, key[1], key[2]], PAL.yellow, 0.95);
    pushLine(rigData, [key[0], key[1]-kr, key[2]], [key[0], key[1]+kr, key[2]], PAL.yellow, 0.95);
    pushLine(rigData, [key[0], key[1], key[2]-kr], [key[0], key[1], key[2]+kr], PAL.yellow, 0.95);
    pushLine(rigData, key, [-0.35, 0.22, 0.05], PAL.yellow, 0.32);

    // Rim light diamond + ray (upper-back-right)
    var rim = [1.25, 0.95, -1.05];
    pushLine(rigData, [rim[0]-kr, rim[1], rim[2]], [rim[0]+kr, rim[1], rim[2]], PAL.indigo, 0.9);
    pushLine(rigData, [rim[0], rim[1]-kr, rim[2]], [rim[0], rim[1]+kr, rim[2]], PAL.indigo, 0.9);
    pushLine(rigData, rim, [0.25, 0.15, -0.05], PAL.indigo, 0.28);
  })();

  function makeBuf(arr, usage) {
    var b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), usage || gl.STATIC_DRAW);
    return b;
  }

  var bgBuf = makeBuf([-1, -1, 3, -1, -1, 3]);
  var solidBuf = makeBuf(solidData), solidCount = solidData.length / 11;
  var clothBuf = makeBuf(clothData), clothCount = clothData.length / 11;
  var wireBuf  = makeBuf(wireData),  wireCount  = wireData.length / 7;
  var rigBuf   = makeBuf(rigData),   rigCount   = rigData.length / 7;

  // ── DYNAMIC UNDULATING NET (banner_bg.py recipe) ────────────────────────
  var NX = 48, NY = 28, CELL = 0.28;
  var netLineFloats = (NX * (NY + 1) + (NX + 1) * NY) * 2 * 7;
  var netLineArr = new Float32Array(netLineFloats);
  var netLineBuf = gl.createBuffer();

  // Pick deterministic clusters of bojagi cells on the rolling net
  var patchCells = [];
  (function seedPatches() {
    var s = 7;
    function rnd() { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }
    var keys = [PAL.indigo, PAL.red, PAL.yellow, PAL.jade];
    var used = {};
    for (var c = 0; c < 18; c++) {
      var ci = 4 + Math.floor(rnd() * (NX - 8));
      var cj = 2 + Math.floor(rnd() * (NY - 7));
      var baseCol = keys[Math.floor(rnd() * keys.length)];
      var count = 2 + Math.floor(rnd() * 4);
      for (var k = 0; k < count; k++) {
        var i = Math.max(1, Math.min(NX - 2, ci + Math.floor(rnd() * 3) - 1));
        var j = Math.max(1, Math.min(NY - 2, cj + Math.floor(rnd() * 3) - 1));
        var key = i + ',' + j;
        if (used[key]) continue;
        used[key] = true;
        var col = rnd() < 0.72 ? baseCol : keys[Math.floor(rnd() * keys.length)];
        patchCells.push({ i: i, j: j, col: col, phase: rnd() * 6.28 });
      }
    }
  })();
  var netPatchArr = new Float32Array(patchCells.length * 6 * 11);
  var netPatchBuf = gl.createBuffer();

  // Dynamic Mycelium signal arcs & pulses buffer
  var linkLineArr = new Float32Array(400 * 7);
  var linkLineBuf = gl.createBuffer();
  var pulseArr = new Float32Array(32 * 7);
  var pulseBuf = gl.createBuffer();

  function netHeight(x, z, t, mx, mz, mStr) {
    var h =
      0.20 * Math.sin(0.85 * x + 0.42 * z + t * 0.55) +
      0.11 * Math.sin(1.55 * z - 0.58 * x - t * 0.42 + 1.3) +
      0.05 * Math.sin(2.85 * x + 2.10 * z + t * 0.35);
    if (mStr > 0.001) {
      var dx = x - mx, dz = z - mz;
      var d2 = dx * dx + dz * dz;
      h += 0.24 * Math.exp(-d2 * 0.45) * mStr;
    }
    return h;
  }

  var gridY = new Float32Array((NX + 1) * (NY + 1));
  var x0Net = -NX * CELL * 0.5;
  var z0Net = 2.6; // starts near camera, rolls back into -Z

  function updateNet(t, lightMode, mx, mz, mStr) {
    var i, j, idx;
    for (j = 0; j <= NY; j++) {
      var z = z0Net - j * CELL;
      for (i = 0; i <= NX; i++) {
        var x = x0Net + i * CELL;
        gridY[j * (NX + 1) + i] = -1.35 + netHeight(x, z, t, mx, mz, mStr);
      }
    }

    var cordR = lightMode ? 0.24 : 0.30;
    var cordG = lightMode ? 0.38 : 0.47;
    var cordB = lightMode ? 0.68 : 0.78;
    var hiR   = lightMode ? 0.04 : 0.36;
    var hiG   = lightMode ? 0.42 : 0.80;
    var hiB   = lightMode ? 0.48 : 0.86;

    var ptr = 0;
    function emitSeg(x1, y1, z1, x2, y2, z2) {
      var crest = Math.max(0, Math.min(1, ((y1 + y2) * 0.5 + 1.38) * 2.1));
      var r = cordR + (hiR - cordR) * crest * 0.55;
      var g = cordG + (hiG - cordG) * crest * 0.55;
      var b = cordB + (hiB - cordB) * crest * 0.55;
      var a = (lightMode ? 0.24 : 0.34) + crest * (lightMode ? 0.20 : 0.34);
      netLineArr[ptr++] = x1; netLineArr[ptr++] = y1; netLineArr[ptr++] = z1;
      netLineArr[ptr++] = r;  netLineArr[ptr++] = g;  netLineArr[ptr++] = b;  netLineArr[ptr++] = a;
      netLineArr[ptr++] = x2; netLineArr[ptr++] = y2; netLineArr[ptr++] = z2;
      netLineArr[ptr++] = r;  netLineArr[ptr++] = g;  netLineArr[ptr++] = b;  netLineArr[ptr++] = a;
    }

    for (j = 0; j <= NY; j++) {
      var z = z0Net - j * CELL;
      for (i = 0; i < NX; i++) {
        var x1 = x0Net + i * CELL;
        var y1 = gridY[j * (NX + 1) + i];
        var y2 = gridY[j * (NX + 1) + i + 1];
        emitSeg(x1, y1, z, x1 + CELL, y2, z);
      }
    }
    for (j = 0; j < NY; j++) {
      var z1 = z0Net - j * CELL;
      var z2 = z1 - CELL;
      for (i = 0; i <= NX; i++) {
        var x = x0Net + i * CELL;
        var y1 = gridY[j * (NX + 1) + i];
        var y2 = gridY[(j + 1) * (NX + 1) + i];
        emitSeg(x, y1, z1, x, y2, z2);
      }
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, netLineBuf);
    gl.bufferData(gl.ARRAY_BUFFER, netLineArr, gl.DYNAMIC_DRAW);

    // Update bojagi cloth quads sitting in the net cells
    var pptr = 0;
    for (var k = 0; k < patchCells.length; k++) {
      var pc = patchCells[k];
      var ci = pc.i, cj = pc.j;
      var xL = x0Net + ci * CELL, xR = xL + CELL;
      var zF = z0Net - cj * CELL, zB = zF - CELL;
      var yFL = gridY[cj * (NX + 1) + ci] + 0.008;
      var yFR = gridY[cj * (NX + 1) + ci + 1] + 0.008;
      var yBR = gridY[(cj + 1) * (NX + 1) + ci + 1] + 0.008;
      var yBL = gridY[(cj + 1) * (NX + 1) + ci] + 0.008;
      var a = (lightMode ? 0.56 : 0.62) + 0.08 * Math.sin(t * 0.9 + pc.phase);
      var col = pc.col;
      var verts = [
        [xL, yFL, zF], [xR, yFR, zF], [xR, yBR, zB],
        [xL, yFL, zF], [xR, yBR, zB], [xL, yBL, zB]
      ];
      for (var v = 0; v < 6; v++) {
        netPatchArr[pptr++] = verts[v][0];
        netPatchArr[pptr++] = verts[v][1];
        netPatchArr[pptr++] = verts[v][2];
        netPatchArr[pptr++] = 0; netPatchArr[pptr++] = 1; netPatchArr[pptr++] = 0;
        netPatchArr[pptr++] = col[0]; netPatchArr[pptr++] = col[1]; netPatchArr[pptr++] = col[2];
        netPatchArr[pptr++] = a;
        netPatchArr[pptr++] = 3.0;
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, netPatchBuf);
    gl.bufferData(gl.ARRAY_BUFFER, netPatchArr, gl.DYNAMIC_DRAW);
  }

  // ── UNIFORM & ATTRIBUTE LOCATIONS ───────────────────────────────────────
  var BG_U = {
    aPos: gl.getAttribLocation(bgProg, 'aPos'),
    uDusk: gl.getUniformLocation(bgProg, 'uDusk'),
    uLight: gl.getUniformLocation(bgProg, 'uLight'),
    uTime: gl.getUniformLocation(bgProg, 'uTime'),
    uFocus: gl.getUniformLocation(bgProg, 'uFocus'),
    uRes: gl.getUniformLocation(bgProg, 'uRes')
  };
  var M_U = {
    aPos: gl.getAttribLocation(meshProg, 'aPos'),
    aNrm: gl.getAttribLocation(meshProg, 'aNrm'),
    aCol: gl.getAttribLocation(meshProg, 'aCol'),
    aKind: gl.getAttribLocation(meshProg, 'aKind'),
    uMVP: gl.getUniformLocation(meshProg, 'uMVP'),
    uModel: gl.getUniformLocation(meshProg, 'uModel'),
    uCam: gl.getUniformLocation(meshProg, 'uCam'),
    uAlpha: gl.getUniformLocation(meshProg, 'uAlpha'),
    uLight: gl.getUniformLocation(meshProg, 'uLight'),
    uFadeStart: gl.getUniformLocation(meshProg, 'uFadeStart'),
    uFadeEnd: gl.getUniformLocation(meshProg, 'uFadeEnd'),
    uClothAlpha: gl.getUniformLocation(meshProg, 'uClothAlpha')
  };
  var L_U = {
    aPos: gl.getAttribLocation(lineProg, 'aPos'),
    aCol: gl.getAttribLocation(lineProg, 'aCol'),
    uMVP: gl.getUniformLocation(lineProg, 'uMVP'),
    uModel: gl.getUniformLocation(lineProg, 'uModel'),
    uCam: gl.getUniformLocation(lineProg, 'uCam'),
    uAlpha: gl.getUniformLocation(lineProg, 'uAlpha'),
    uFadeStart: gl.getUniformLocation(lineProg, 'uFadeStart'),
    uFadeEnd: gl.getUniformLocation(lineProg, 'uFadeEnd'),
    uIsPoint: gl.getUniformLocation(lineProg, 'uIsPoint'),
    uPointSize: gl.getUniformLocation(lineProg, 'uPointSize')
  };

  function drawMeshBuf(buf, count, mvp, model, cam, alpha, lightVal, fadeStart, fadeEnd, clothAlpha) {
    gl.useProgram(meshProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    var stride = 11 * 4;
    gl.enableVertexAttribArray(M_U.aPos);
    gl.vertexAttribPointer(M_U.aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(M_U.aNrm);
    gl.vertexAttribPointer(M_U.aNrm, 3, gl.FLOAT, false, stride, 3 * 4);
    gl.enableVertexAttribArray(M_U.aCol);
    gl.vertexAttribPointer(M_U.aCol, 4, gl.FLOAT, false, stride, 6 * 4);
    gl.enableVertexAttribArray(M_U.aKind);
    gl.vertexAttribPointer(M_U.aKind, 1, gl.FLOAT, false, stride, 10 * 4);

    gl.uniformMatrix4fv(M_U.uMVP, false, mvp);
    gl.uniformMatrix4fv(M_U.uModel, false, model);
    gl.uniform3fv(M_U.uCam, cam);
    gl.uniform1f(M_U.uAlpha, alpha);
    gl.uniform1f(M_U.uLight, lightVal);
    gl.uniform1f(M_U.uFadeStart, fadeStart);
    gl.uniform1f(M_U.uFadeEnd, fadeEnd);
    gl.uniform1f(M_U.uClothAlpha, clothAlpha);
    gl.drawArrays(gl.TRIANGLES, 0, count);
  }

  function drawLineBuf(buf, count, mode, mvp, model, cam, alpha, fadeStart, fadeEnd, pointSize) {
    if (count <= 0 || alpha <= 0.004) return;
    gl.useProgram(lineProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    var stride = 7 * 4;
    gl.enableVertexAttribArray(L_U.aPos);
    gl.vertexAttribPointer(L_U.aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(L_U.aCol);
    gl.vertexAttribPointer(L_U.aCol, 4, gl.FLOAT, false, stride, 3 * 4);

    gl.uniformMatrix4fv(L_U.uMVP, false, mvp);
    gl.uniformMatrix4fv(L_U.uModel, false, model);
    gl.uniform3fv(L_U.uCam, cam);
    gl.uniform1f(L_U.uAlpha, alpha);
    gl.uniform1f(L_U.uFadeStart, fadeStart);
    gl.uniform1f(L_U.uFadeEnd, fadeEnd);
    gl.uniform1f(L_U.uIsPoint, mode === gl.POINTS ? 1.0 : 0.0);
    gl.uniform1f(L_U.uPointSize, pointSize || 1.0);
    gl.drawArrays(mode, 0, count);
  }

  // ── FLOATING 3D TELEMETRY LABELS ────────────────────────────────────────
  var labelRoot = document.getElementById('mesh-labels');
  var LABEL_SPECS = [
    { id: 'geu',   text: '그 · bojagi cloth',  cls: '' },
    { id: 'mul',   text: '물 · wireframe mesh', cls: '' },
    { id: 'cam',   text: 'cam · iso · 30°',    cls: 'is-cyan' },
    { id: 'key',   text: 'lights.key · 4.5',   cls: 'is-warm' },
    { id: 'v1',    text: 'v1 · first pass',    cls: '' },
    { id: 'v2',    text: 'v2 · bevelled',      cls: '' },
    { id: 'v3',    text: 'v3 · hero',          cls: 'is-cyan' },
    { id: 'n0',    text: '@design',            cls: 'is-cyan' },
    { id: 'n1',    text: '@coder',             cls: 'is-jade' },
    { id: 'n2',    text: 'geumul:7k2p9qxm@v3', cls: 'is-warm' }
  ];
  var labels = {};
  if (labelRoot) {
    LABEL_SPECS.forEach(function (spec) {
      var el = document.createElement('span');
      el.textContent = spec.text;
      if (spec.cls) el.className = spec.cls;
      labelRoot.appendChild(el);
      labels[spec.id] = el;
    });
  }
  function placeLabel(el, pt, opacity, W) {
    if (!el) return;
    if (!pt || !pt.vis || opacity <= 0.015) {
      el.style.opacity = '0';
      return;
    }
    var x = Math.max(12, Math.min(pt.x + 10, W - el.textContent.length * 7 - 28));
    var y = Math.max(72, pt.y - 10);
    el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
    el.style.opacity = opacity.toFixed(3);
  }

  // ── STATE & POINTER ─────────────────────────────────────────────────────
  var KEYS = ['dusk', 'alpha', 'x', 'y', 'scale', 'wire', 'rig', 'layers', 'links', 'net', 'spin', 'light', 'sculpt'];
  var state = {
    dusk: 0, alpha: 1, x: 0.70, y: 0.46, scale: 1,
    wire: 0, rig: 0.14, layers: 0, links: 0, net: 1, spin: 0, light: 0, sculpt: 1
  };
  var shown = {};
  KEYS.forEach(function (k) { shown[k] = state[k]; });

  // Detect initial colour scheme immediately so first frame matches theme
  function currentLightTarget() {
    var t = document.documentElement.getAttribute('data-theme');
    if (t === 'light') return 1;
    if (t === 'dark') return 0;
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 1 : 0;
  }
  state.light = shown.light = currentLightTarget();

  var mouse = { x: 0, y: 0, tx: 0, ty: 0, active: 0, last: -1e9 };
  var fine = window.matchMedia('(pointer: fine)').matches;
  window.addEventListener('pointermove', function (e) {
    mouse.tx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
    mouse.ty = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
    mouse.last = performance.now();
  }, { passive: true });

  var W = 1, H = 1, aspect = 1, narrow = false, dpr = 1;
  function resize() {
    W = window.innerWidth; H = window.innerHeight; aspect = W / Math.max(H, 1);
    narrow = aspect <= 1.05;
    dpr = Math.min(window.devicePixelRatio || 1, narrow || !fine ? 1.5 : 2);
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  window.addEventListener('resize', resize);
  resize();

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var start = performance.now(), last = start;
  var IDENT = mat4Identity();

  // Orbital Mycelium room nodes around the sculpture (world offsets)
  var NODES = [
    { pos: [1.55, 0.78, 0.35], col: PAL.cyan,   anchor: 0 },
    { pos: [-1.42, 0.62, 0.45], col: PAL.jade,  anchor: 2 },
    { pos: [1.32, -0.78, 0.55], col: PAL.yellow, anchor: 4 }
  ];

  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min((now - last) / 1000, 0.1);
    last = now;

    state.light = currentLightTarget();
    var k = 1 - Math.pow(0.0018, dt);
    for (var ki = 0; ki < KEYS.length; ki++) {
      var key = KEYS[ki];
      shown[key] += (state[key] - shown[key]) * k;
    }

    canvas.style.opacity = shown.alpha.toFixed(3);
    if (labelRoot) labelRoot.style.opacity = shown.alpha.toFixed(3);
    if (shown.alpha <= 0.004 || document.hidden) return;

    var t = reduced ? 1.8 : (now - start) / 1000;
    mouse.x += (mouse.tx - mouse.x) * k * 0.65;
    mouse.y += (mouse.ty - mouse.y) * k * 0.65;
    var ptrOn = fine && !reduced && (now - mouse.last < 2800) ? 1 : 0;
    mouse.active += (ptrOn - mouse.active) * Math.min(1, dt * 4);

    // Camera with subtle pointer parallax
    var cam = [mouse.x * 0.48, 0.48 - mouse.y * 0.28, 5.4];
    var view = mat4LookAt(cam, [0, 0.05, 0], [0, 1, 0]);
    var proj = mat4Perspective(34 * Math.PI / 180, aspect, 0.1, 40.0);
    var vp = mat4Mul(proj, view);

    // ── 1. DRAW BACKGROUND FIELD ────────────────────────────────────────
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(bgProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, bgBuf);
    gl.enableVertexAttribArray(BG_U.aPos);
    gl.vertexAttribPointer(BG_U.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(BG_U.uDusk, shown.dusk);
    gl.uniform1f(BG_U.uLight, shown.light);
    gl.uniform1f(BG_U.uTime, t);
    gl.uniform2f(BG_U.uFocus, shown.x, 1.0 - shown.y);
    gl.uniform2f(BG_U.uRes, canvas.width, canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Clear depth buffer for 3D scene
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    // ── 2. DRAW UNDULATING 그물 NET ─────────────────────────────────────
    if (shown.net > 0.01) {
      var mx = mouse.x * 3.0;
      var mz = -1.2 - mouse.y * 2.2;
      updateNet(t, shown.light > 0.5, mx, mz, mouse.active);

      gl.depthMask(false);
      // Net cords
      drawLineBuf(netLineBuf, netLineFloats / 7, gl.LINES, vp, IDENT, cam, shown.net, 4.2, 11.2, 1.0);
      // Net bojagi patches
      drawMeshBuf(netPatchBuf, patchCells.length * 6, vp, IDENT, cam, shown.net * 0.92, shown.light, 4.2, 10.6, 1.0);
      gl.depthMask(true);
    }

    // ── 3. PLACE THE 3D 그물 SCULPTURE ──────────────────────────────────
    // Anchor on z=0 plane matching screen fraction (shown.x, shown.y)
    var halfH = Math.tan(17 * Math.PI / 180) * 5.4;
    var halfW = halfH * aspect;
    var sx = (shown.x - 0.5) * 2.0 * halfW;
    var sy = (0.5 - shown.y) * 2.0 * halfH + (reduced ? 0 : Math.sin(t * 0.85) * 0.045);

    var baseScale = narrow ? Math.min(0.62, aspect * 0.90) : (aspect < 1.35 ? 0.68 : 0.78);
    var S = baseScale * shown.scale;

    var rotY = -0.34 + shown.spin + (reduced ? 0 : Math.sin(t * 0.42) * 0.16) + mouse.x * 0.22;
    var rotX = 0.14 + (reduced ? 0 : Math.cos(t * 0.35) * 0.05) + mouse.y * 0.12;
    var model = mat4Mul(
      mat4Translate(sx, sy, 0.35),
      mat4Mul(mat4RotY(rotY), mat4Mul(mat4RotX(rotX), mat4Scale(S)))
    );

    if (shown.sculpt > 0.02) {
      var scA = shown.sculpt;
      // Ghosted Z-stacked version echoes (v1, v2) behind the hero sculpture
      var layers = shown.layers;
      if (layers > 0.02) {
        gl.depthMask(false);
        for (var li = 2; li >= 1; li--) {
          var zOff = -li * 0.62 * layers;
          var xOff = -li * 0.22 * layers;
          var yOff = li * 0.10 * layers;
          var lMod = mat4Mul(
            mat4Translate(sx + xOff * S, sy + yOff * S, 0.35 + zOff * S),
            mat4Mul(mat4RotY(rotY), mat4Mul(mat4RotX(rotX), mat4Scale(S * (1.0 - li * 0.05))))
          );
          drawLineBuf(wireBuf, wireCount, gl.LINES, vp, lMod, cam, scA * layers * (li === 1 ? 0.55 : 0.28), 0, 0, 1.0);
        }
        gl.depthMask(true);
      }

      // Opaque 물 wireframe tubes & vertex knots
      var solidAlpha = scA * (1.0 - shown.wire * 0.42);
      drawMeshBuf(solidBuf, solidCount, vp, model, cam, solidAlpha, shown.light, 0, 0, 1.0);

      // Translucent 그 bojagi cloth panels (fades down in blueprint wireframe beat)
      var clothAlpha = 1.0 - shown.wire * 0.78;
      gl.depthMask(false);
      drawMeshBuf(clothBuf, clothCount, vp, model, cam, scA, shown.light, 0, 0, clothAlpha);

      // Blueprint wireframe overlay (bright in Beat 01, subtle architectural accent elsewhere)
      var wireAlpha = scA * (0.18 + shown.wire * 0.82);
      drawLineBuf(wireBuf, wireCount, gl.LINES, vp, model, cam, wireAlpha, 0, 0, 1.0);

      // Studio camera frustum, light rigs & XYZ triad (Beat 02 + faint hint in hero)
      if (shown.rig > 0.02) {
        drawLineBuf(rigBuf, rigCount, gl.LINES, vp, model, cam, scA * shown.rig * 0.92, 0, 0, 1.0);
      }

      // Mycelium signal arcs & travelling light pulses (Beat 05)
      var links = shown.links;
      if (links > 0.02 && knotAnchors.length > 0) {
        var lptr = 0, pptr = 0;
        var steps = 16;
        for (var ni = 0; ni < NODES.length; ni++) {
          var nd = NODES[ni];
          var a = knotAnchors[nd.anchor % knotAnchors.length];
          var b = nd.pos;
          var mxA = (a[0] + b[0]) * 0.5;
          var myA = (a[1] + b[1]) * 0.5 + 0.34;
          var mzA = (a[2] + b[2]) * 0.5 + 0.22;

          function arcAt(u) {
            var v = 1 - u;
            return [
              v * v * a[0] + 2 * v * u * mxA + u * u * b[0],
              v * v * a[1] + 2 * v * u * myA + u * u * b[1],
              v * v * a[2] + 2 * v * u * mzA + u * u * b[2]
            ];
          }
          for (var si = 0; si < steps; si++) {
            var p0 = arcAt(si / steps), p1 = arcAt((si + 1) / steps);
            linkLineArr[lptr++] = p0[0]; linkLineArr[lptr++] = p0[1]; linkLineArr[lptr++] = p0[2];
            linkLineArr[lptr++] = nd.col[0]; linkLineArr[lptr++] = nd.col[1]; linkLineArr[lptr++] = nd.col[2]; linkLineArr[lptr++] = 0.52;
            linkLineArr[lptr++] = p1[0]; linkLineArr[lptr++] = p1[1]; linkLineArr[lptr++] = p1[2];
            linkLineArr[lptr++] = nd.col[0]; linkLineArr[lptr++] = nd.col[1]; linkLineArr[lptr++] = nd.col[2]; linkLineArr[lptr++] = 0.52;
          }
          pulseArr[pptr++] = b[0]; pulseArr[pptr++] = b[1]; pulseArr[pptr++] = b[2];
          pulseArr[pptr++] = nd.col[0]; pulseArr[pptr++] = nd.col[1]; pulseArr[pptr++] = nd.col[2]; pulseArr[pptr++] = 0.95;
          var pf = (t * (0.42 + ni * 0.08) + ni * 0.33) % 1.0;
          var pp = arcAt(pf);
          pulseArr[pptr++] = pp[0]; pulseArr[pptr++] = pp[1]; pulseArr[pptr++] = pp[2];
          pulseArr[pptr++] = 1.0; pulseArr[pptr++] = 1.0; pulseArr[pptr++] = 1.0; pulseArr[pptr++] = Math.sin(pf * Math.PI);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, linkLineBuf);
        gl.bufferData(gl.ARRAY_BUFFER, linkLineArr.subarray(0, lptr), gl.DYNAMIC_DRAW);
        drawLineBuf(linkLineBuf, lptr / 7, gl.LINES, vp, model, cam, scA * links, 0, 0, 1.0);

        gl.bindBuffer(gl.ARRAY_BUFFER, pulseBuf);
        gl.bufferData(gl.ARRAY_BUFFER, pulseArr.subarray(0, pptr), gl.DYNAMIC_DRAW);
        drawLineBuf(pulseBuf, pptr / 7, gl.POINTS, vp, model, cam, scA * links, 0, 0, 11.0 * dpr);
      }
      gl.depthMask(true);
    }

    // ── 4. UPDATE FLOATING 3D TELEMETRY LABELS ──────────────────────────
    if (labelRoot && !narrow && shown.sculpt > 0.2) {
      var heroLbl = shown.sculpt * (1.0 - shown.rig) * (1.0 - shown.layers) * (1.0 - shown.links) * (1.0 - shown.dusk * 0.65);
      placeLabel(labels.geu, projectPoint(vp, model, toW(1.0, 0.8, 0.5), W, H), heroLbl * 0.88, W);
      placeLabel(labels.mul, projectPoint(vp, model, toW(13.2, -1.7, 0.8), W, H), heroLbl * 0.88, W);

      var rigLbl = Math.max(0, (shown.rig - 0.35) / 0.65);
      placeLabel(labels.cam, projectPoint(vp, model, [1.55, 0.72, 1.35], W, H), rigLbl * 0.9, W);
      placeLabel(labels.key, projectPoint(vp, model, [-1.45, 1.02, 0.85], W, H), rigLbl * 0.9, W);

      var layLbl = Math.max(0, (shown.layers - 0.3) / 0.7);
      placeLabel(labels.v3, projectPoint(vp, model, toW(21.0, 0.2, 0.8), W, H), layLbl * 0.95, W);
      var l1Mod = mat4Mul(
        mat4Translate(sx - 0.22 * layers * S, sy + 0.10 * layers * S, 0.35 - 0.62 * layers * S),
        mat4Mul(mat4RotY(rotY), mat4Mul(mat4RotX(rotX), mat4Scale(S * 0.95)))
      );
      var l2Mod = mat4Mul(
        mat4Translate(sx - 0.44 * layers * S, sy + 0.20 * layers * S, 0.35 - 1.24 * layers * S),
        mat4Mul(mat4RotY(rotY), mat4Mul(mat4RotX(rotX), mat4Scale(S * 0.90)))
      );
      placeLabel(labels.v2, projectPoint(vp, l1Mod, toW(21.0, 0.2, 0.8), W, H), layLbl * 0.65, W);
      placeLabel(labels.v1, projectPoint(vp, l2Mod, toW(21.0, 0.2, 0.8), W, H), layLbl * 0.45, W);

      var lnkLbl = Math.max(0, (shown.links - 0.3) / 0.7);
      placeLabel(labels.n0, projectPoint(vp, model, NODES[0].pos, W, H), lnkLbl * 0.95, W);
      placeLabel(labels.n1, projectPoint(vp, model, NODES[1].pos, W, H), lnkLbl * 0.95, W);
      placeLabel(labels.n2, projectPoint(vp, model, NODES[2].pos, W, H), lnkLbl * 0.95, W);
    } else if (labelRoot) {
      for (var lk in labels) labels[lk].style.opacity = '0';
    }
  }

  requestAnimationFrame(frame);

  window.GeumulMesh = {
    set: function (s) {
      for (var k in s) {
        if (k in state && s[k] != null) state[k] = s[k];
      }
    }
  };
})();
