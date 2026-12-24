// Solmere Vale - hand-written WebGL1 renderer and geometry builder.
// Vertex colours, directional sunlight, hemisphere ambient, distance fog,
// a gradient sky dome shader with a sun disc, and alpha/additive passes.

export function mixColor(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}
export function shade(color, mul) {
  return [color[0] * mul, color[1] * mul, color[2] * mul, color.length > 3 ? color[3] : 1];
}
function rgba(color) {
  return color.length > 3 ? color : [color[0], color[1], color[2], 1];
}
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function normalize(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
export function rotateYawPitchRoll(p, yaw, pitch, roll) {
  let [x, y, z] = p;
  let c = Math.cos(roll), s = Math.sin(roll);
  [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(pitch); s = Math.sin(pitch);
  [y, z] = [y * c - z * s, y * s + z * c];
  c = Math.cos(yaw); s = Math.sin(yaw);
  [x, z] = [x * c + z * s, -x * s + z * c];
  return [x, y, z];
}

// Accumulates non-indexed triangles in world space.
export class Geo {
  constructor() { this.pos = []; this.col = []; this.nor = []; }

  triV(a, b, c) {
    for (const v of [a, b, c]) {
      this.pos.push(v.p[0], v.p[1], v.p[2]);
      const col = rgba(v.c);
      this.col.push(col[0], col[1], col[2], col[3]);
      this.nor.push(v.n[0], v.n[1], v.n[2]);
    }
  }
  tri(a, b, c, color) {
    const n = normalize(cross(sub(b, a), sub(c, a)));
    this.triV({ p: a, c: color, n }, { p: b, c: color, n }, { p: c, c: color, n });
  }
  quad(a, b, c, d, color) { this.tri(a, b, c, color); this.tri(a, c, d, color); }
  append(other) {
    for (let i = 0; i < other.pos.length; i++) this.pos.push(other.pos[i]);
    for (let i = 0; i < other.col.length; i++) this.col.push(other.col[i]);
    for (let i = 0; i < other.nor.length; i++) this.nor.push(other.nor[i]);
  }

  box(cx, cy, cz, sx, sy, sz, yaw, color, pitch = 0, roll = 0) {
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const local = [
      [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
      [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz],
    ];
    const w = local.map((p) => {
      const r = rotateYawPitchRoll(p, yaw, pitch, roll);
      return [cx + r[0], cy + r[1], cz + r[2]];
    });
    const faces = [
      [4, 5, 6, 7, 1.0], [1, 0, 3, 2, 0.82], [5, 1, 2, 6, 0.92],
      [0, 4, 7, 3, 0.88], [7, 6, 2, 3, 1.06], [0, 1, 5, 4, 0.6],
    ];
    for (const [a, b, c, d, m] of faces) this.quad(w[a], w[b], w[c], w[d], shade(color, m));
  }

  // Roof prism: ridge runs along local X, slopes face +/-Z.
  prismRoof(cx, cy, cz, w, h, d, yaw, color) {
    const hw = w / 2, hd = d / 2;
    const local = [
      [-hw, 0, -hd], [hw, 0, -hd], [hw, 0, hd], [-hw, 0, hd],
      [-hw, h, 0], [hw, h, 0],
    ];
    const p = local.map((q) => {
      const r = rotateYawPitchRoll(q, yaw, 0, 0);
      return [cx + r[0], cy + r[1], cz + r[2]];
    });
    this.quad(p[3], p[2], p[5], p[4], shade(color, 1.05)); // sunny slope
    this.quad(p[1], p[0], p[4], p[5], shade(color, 0.85)); // shady slope
    this.tri(p[0], p[3], p[4], shade(color, 0.92));
    this.tri(p[2], p[1], p[5], shade(color, 0.92));
  }

  cone(cx, baseY, cz, r, h, seg, color, yaw = 0) {
    const apex = [cx, baseY + h, cz];
    for (let i = 0; i < seg; i++) {
      const a0 = yaw + (i / seg) * Math.PI * 2, a1 = yaw + ((i + 1) / seg) * Math.PI * 2;
      const p0 = [cx + Math.sin(a0) * r, baseY, cz + Math.cos(a0) * r];
      const p1 = [cx + Math.sin(a1) * r, baseY, cz + Math.cos(a1) * r];
      this.tri(p0, p1, apex, shade(color, 0.9 + 0.18 * ((i % 2) ? 1 : 0.4)));
    }
  }

  cylinder(cx, cy, cz, rBottom, rTop, h, seg, color, yaw = 0, capped = true) {
    const y0 = cy - h / 2, y1 = cy + h / 2;
    for (let i = 0; i < seg; i++) {
      const a0 = yaw + (i / seg) * Math.PI * 2, a1 = yaw + ((i + 1) / seg) * Math.PI * 2;
      const b0 = [cx + Math.sin(a0) * rBottom, y0, cz + Math.cos(a0) * rBottom];
      const b1 = [cx + Math.sin(a1) * rBottom, y0, cz + Math.cos(a1) * rBottom];
      const t0 = [cx + Math.sin(a0) * rTop, y1, cz + Math.cos(a0) * rTop];
      const t1 = [cx + Math.sin(a1) * rTop, y1, cz + Math.cos(a1) * rTop];
      this.quad(b0, b1, t1, t0, shade(color, 0.88 + 0.2 * Math.abs(Math.sin(a0))));
      if (capped) {
        this.tri([cx, y1, cz], t0, t1, shade(color, 1.05));
        this.tri([cx, y0, cz], b1, b0, shade(color, 0.6));
      }
    }
  }

  // Wheel: cylinder whose axle is local X, spun around that axle.
  wheel(cx, cy, cz, r, width, seg, color, yaw, spin) {
    const ring = (side) => {
      const pts = [];
      for (let i = 0; i < seg; i++) {
        const a = spin + (i / seg) * Math.PI * 2;
        const local = [side * width / 2, Math.sin(a) * r, Math.cos(a) * r];
        const w = rotateYawPitchRoll(local, yaw, 0, 0);
        pts.push([cx + w[0], cy + w[1], cz + w[2]]);
      }
      return pts;
    };
    const left = ring(-1), right = ring(1);
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      this.quad(left[i], right[i], right[j], left[j], shade(color, 0.85 + 0.25 * (i % 2)));
      this.tri([cx, cy, cz], right[j], right[i], shade(color, 1.1));
      this.tri([cx, cy, cz], left[i], left[j], shade(color, 0.95));
    }
  }

  sphere(cx, cy, cz, rx, ry, rz, color, seg = 9, rings = 6, yaw = 0) {
    const pt = (i, j) => {
      const theta = (j / rings) * Math.PI;           // 0 top .. PI bottom
      const phi = yaw + (i / seg) * Math.PI * 2;
      return [
        cx + Math.sin(theta) * Math.sin(phi) * rx,
        cy + Math.cos(theta) * ry,
        cz + Math.sin(theta) * Math.cos(phi) * rz,
      ];
    };
    for (let j = 0; j < rings; j++) {
      for (let i = 0; i < seg; i++) {
        const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1);
        const m = 0.88 + 0.22 * (1 - j / rings);
        if (j === 0) this.tri(a, d, c, shade(color, m));
        else if (j === rings - 1) this.tri(a, d, b, shade(color, m));
        else this.quad(a, d, c, b, shade(color, m));
      }
    }
  }

  disc(cx, cy, cz, r, color, seg = 18) {
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const p0 = [cx + Math.sin(a0) * r, cy, cz + Math.cos(a0) * r];
      const p1 = [cx + Math.sin(a1) * r, cy, cz + Math.cos(a1) * r];
      const n = [0, 1, 0];
      this.triV({ p: [cx, cy, cz], c: color, n }, { p: p1, c: color, n }, { p: p0, c: color, n });
    }
  }

  // Tapered beam between two points (masts, rails, branches, lamp arms).
  beam(a, b, thickness, color) {
    const dir = normalize(sub(b, a));
    const side = normalize(cross(dir, Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const up = cross(side, dir);
    const t = thickness / 2;
    const corner = (p, s, u) => [
      p[0] + side[0] * s * t + up[0] * u * t,
      p[1] + side[1] * s * t + up[1] * u * t,
      p[2] + side[2] * s * t + up[2] * u * t,
    ];
    const A = [corner(a, -1, -1), corner(a, 1, -1), corner(a, 1, 1), corner(a, -1, 1)];
    const B = [corner(b, -1, -1), corner(b, 1, -1), corner(b, 1, 1), corner(b, -1, 1)];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.quad(A[i], A[j], B[j], B[i], shade(color, 0.85 + 0.12 * i));
    }
    this.quad(B[0], B[1], B[2], B[3], shade(color, 1.05));
  }

  // Elongated crystal: two cones base-to-base, slightly tilted.
  crystal(cx, cy, cz, r, h, color, yaw = 0, tilt = 0) {
    const seg = 6;
    const ringPts = [];
    for (let i = 0; i < seg; i++) {
      const a = yaw + (i / seg) * Math.PI * 2;
      const local = [Math.sin(a) * r, 0, Math.cos(a) * r];
      const w = rotateYawPitchRoll(local, 0, tilt, 0);
      ringPts.push([cx + w[0], cy + w[1], cz + w[2]]);
    }
    const topLocal = rotateYawPitchRoll([0, h * 0.72, 0], 0, tilt, 0);
    const botLocal = rotateYawPitchRoll([0, -h * 0.28, 0], 0, tilt, 0);
    const top = [cx + topLocal[0], cy + topLocal[1], cz + topLocal[2]];
    const bot = [cx + botLocal[0], cy + botLocal[1], cz + botLocal[2]];
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      this.tri(ringPts[i], ringPts[j], top, shade(color, 0.95 + 0.35 * (i % 2)));
      this.tri(ringPts[j], ringPts[i], bot, shade(color, 0.75));
    }
  }

  build() {
    return {
      positions: new Float32Array(this.pos),
      colors: new Float32Array(this.col),
      normals: new Float32Array(this.nor),
      count: this.pos.length / 3,
    };
  }
}

// ---------- matrices ----------
function perspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY / 2);
  const m = new Float32Array(16);
  m[0] = f / aspect; m[5] = f;
  m[10] = (far + near) / (near - far); m[11] = -1;
  m[14] = (2 * far * near) / (near - far);
  return m;
}
function lookAt(eye, target, up) {
  const z = normalize(sub(eye, target));
  const x = normalize(cross(up, z));
  const y = cross(z, x);
  const m = new Float32Array(16);
  m[0] = x[0]; m[1] = y[0]; m[2] = z[0];
  m[4] = x[1]; m[5] = y[1]; m[6] = z[1];
  m[8] = x[2]; m[9] = y[2]; m[10] = z[2];
  m[12] = -x[0] * eye[0] - x[1] * eye[1] - x[2] * eye[2];
  m[13] = -y[0] * eye[0] - y[1] * eye[1] - y[2] * eye[2];
  m[14] = -z[0] * eye[0] - z[1] * eye[1] - z[2] * eye[2];
  m[15] = 1;
  return { matrix: m, right: x, up: y, forward: [-z[0], -z[1], -z[2]] };
}
function multiply(a, b) {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += a[k * 4 + row] * b[col * 4 + k];
      out[col * 4 + row] = sum;
    }
  }
  return out;
}

// ---------- shaders ----------
const WORLD_VERT = `
attribute vec3 aPos; attribute vec4 aColor; attribute vec3 aNormal;
uniform mat4 uMVP; uniform float uTime; uniform float uWave;
varying vec4 vColor; varying vec3 vNormal; varying float vDist;
void main() {
  vec3 p = aPos;
  p.y += sin(p.x * 0.11 + uTime * 1.6) * cos(p.z * 0.09 + uTime * 1.2) * uWave;
  vec4 clip = uMVP * vec4(p, 1.0);
  gl_Position = clip;
  vColor = aColor; vNormal = aNormal; vDist = clip.w;
}`;
const WORLD_FRAG = `
precision mediump float;
varying vec4 vColor; varying vec3 vNormal; varying float vDist;
uniform vec3 uSunDir; uniform vec3 uFogColor; uniform vec2 uFogRange; uniform float uAmbient;
void main() {
  vec3 n = normalize(vNormal);
  float diffuse = max(dot(n, uSunDir), 0.0);
  float hemi = 0.5 + 0.5 * n.y;
  vec3 lit = vColor.rgb * (uAmbient + 0.34 * hemi + 0.62 * diffuse);
  float fog = smoothstep(uFogRange.x, uFogRange.y, vDist);
  gl_FragColor = vec4(mix(lit, uFogColor, fog), vColor.a);
}`;
const SKY_VERT = `
attribute vec2 aXY; varying vec2 vUv;
void main() { vUv = aXY * 0.5 + 0.5; gl_Position = vec4(aXY, 0.999, 1.0); }`;
const SKY_FRAG = `
precision mediump float;
varying vec2 vUv;
uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSunDir;
uniform vec3 uRight; uniform vec3 uUp; uniform vec3 uForward;
uniform float uTanFov; uniform float uAspect;
void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  vec3 ray = normalize(uForward + uRight * ndc.x * uAspect * uTanFov + uUp * ndc.y * uTanFov);
  // Screen-space gradient: pale at the horizon line, saturated blue
  // overhead. (Ray-height gradients washed out to uniform horizon colour
  // at this game's downward camera pitches.)
  vec3 col = mix(uHorizon, uTop, smoothstep(0.50, 0.97, vUv.y));
  float sunDot = max(dot(ray, uSunDir), 0.0);
  col += vec3(1.0, 0.85, 0.55) * (pow(sunDot, 350.0) * 1.4 + pow(sunDot, 42.0) * 0.20);
  gl_FragColor = vec4(col, 1.0);
}`;

function compileProgram(gl, vertSrc, fragSrc) {
  const make = (type, src) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error("Shader error: " + gl.getShaderInfoLog(shader));
    }
    return shader;
  };
  const program = gl.createProgram();
  gl.attachShader(program, make(gl.VERTEX_SHADER, vertSrc));
  gl.attachShader(program, make(gl.FRAGMENT_SHADER, fragSrc));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error("Program link error: " + gl.getProgramInfoLog(program));
  }
  const uniforms = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(program, i);
    uniforms[info.name] = gl.getUniformLocation(program, info.name);
  }
  const attribs = {};
  const acount = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES);
  for (let i = 0; i < acount; i++) {
    const info = gl.getActiveAttrib(program, i);
    attribs[info.name] = gl.getAttribLocation(program, info.name);
  }
  return { program, uniforms, attribs };
}

export function createRenderer(canvas) {
  const gl = canvas.getContext("webgl", { antialias: true, alpha: false })
    || canvas.getContext("experimental-webgl");
  if (!gl) throw new Error("WebGL is not available in this browser.");

  const world = compileProgram(gl, WORLD_VERT, WORLD_FRAG);
  const sky = compileProgram(gl, SKY_VERT, SKY_FRAG);
  const skyBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, skyBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

  const bufferCache = new WeakMap();
  function buffersFor(mesh, dynamic) {
    if (!dynamic && bufferCache.has(mesh)) return bufferCache.get(mesh);
    const make = (data) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      return buf;
    };
    const entry = {
      pos: make(mesh.positions), col: make(mesh.colors), nor: make(mesh.normals),
      count: mesh.count,
    };
    if (!dynamic) bufferCache.set(mesh, entry);
    return entry;
  }

  function render(scene) {
    const width = canvas.width, height = canvas.height;
    gl.viewport(0, 0, width, height);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);

    const aspect = width / Math.max(1, height);
    const fov = scene.camera.fov || 1.05;
    const view = lookAt(scene.camera.pos, scene.camera.target, [0, 1, 0]);
    const mvp = multiply(perspective(fov, aspect, 0.1, 1400), view.matrix);
    const sunDir = normalize(scene.sunDir);

    // Sky first, depth write off. Clear first and skip the depth test for
    // the sky pass: the drawing buffer starts uncleared, so a depth-tested
    // sky quad at z=0.999 can fail against stale depth and leave black sky.
    gl.clearColor(scene.skyHorizon[0], scene.skyHorizon[1], scene.skyHorizon[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.BLEND);
    // World attributes stay enabled between frames pointing at deleted
    // dynamic buffers; leaving them on makes the sky draw fail with
    // INVALID_OPERATION ("no buffer bound to enabled attribute"), which
    // silently reduced the sky to the flat clear colour.
    for (const name of ["aPos", "aColor", "aNormal"]) {
      const loc = world.attribs[name];
      if (loc !== undefined && loc !== sky.attribs.aXY) gl.disableVertexAttribArray(loc);
    }
    gl.useProgram(sky.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, skyBuffer);
    gl.enableVertexAttribArray(sky.attribs.aXY);
    gl.vertexAttribPointer(sky.attribs.aXY, 2, gl.FLOAT, false, 0, 0);
    gl.uniform3fv(sky.uniforms.uTop, scene.skyTop);
    gl.uniform3fv(sky.uniforms.uHorizon, scene.skyHorizon);
    gl.uniform3fv(sky.uniforms.uSunDir, sunDir);
    gl.uniform3fv(sky.uniforms.uRight, view.right);
    gl.uniform3fv(sky.uniforms.uUp, view.up);
    gl.uniform3fv(sky.uniforms.uForward, view.forward);
    gl.uniform1f(sky.uniforms.uTanFov, Math.tan(fov / 2));
    gl.uniform1f(sky.uniforms.uAspect, aspect);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(sky.attribs.aXY);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    gl.useProgram(world.program);
    gl.uniformMatrix4fv(world.uniforms.uMVP, false, mvp);
    gl.uniform3fv(world.uniforms.uSunDir, sunDir);
    gl.uniform3fv(world.uniforms.uFogColor, scene.fogColor);
    gl.uniform2f(world.uniforms.uFogRange, scene.fogNear ?? 180, scene.fogFar ?? 720);
    gl.uniform1f(world.uniforms.uTime, scene.time || 0);
    gl.uniform1f(world.uniforms.uAmbient, scene.ambient ?? 0.42);
    for (const name of ["aPos", "aColor", "aNormal"]) gl.enableVertexAttribArray(world.attribs[name]);

    const drawItem = (item) => {
      const entry = buffersFor(item.mesh, item.dynamic);
      gl.bindBuffer(gl.ARRAY_BUFFER, entry.pos);
      gl.vertexAttribPointer(world.attribs.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, entry.col);
      gl.vertexAttribPointer(world.attribs.aColor, 4, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, entry.nor);
      gl.vertexAttribPointer(world.attribs.aNormal, 3, gl.FLOAT, false, 0, 0);
      gl.uniform1f(world.uniforms.uWave, item.wave || 0);
      if (item.blend === "alpha") {
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
      } else if (item.blend === "additive") {
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.depthMask(false);
      } else {
        gl.disable(gl.BLEND); gl.depthMask(true);
      }
      gl.drawArrays(gl.TRIANGLES, 0, entry.count);
      if (item.dynamic) {
        gl.deleteBuffer(entry.pos); gl.deleteBuffer(entry.col); gl.deleteBuffer(entry.nor);
      }
    };

    // Opaque first, then transparent, then additive glows.
    for (const pass of ["opaque", "alpha", "additive"]) {
      for (const item of scene.items) {
        if ((item.blend || "opaque") === pass) drawItem(item);
      }
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  return { render, gl };
}
