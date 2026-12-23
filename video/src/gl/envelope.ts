import * as THREE from 'three';
import type {MakeWorld} from './runner';
import {studioEnv} from './studio';
import {clamp, easeOutCubic, glow, glowTexture, rng, smooth, snowfall, track} from './util';
import {T} from '../timing';

const W = 6.6;
const H = 4.5;

const canvas = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, srgb = true) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/** Woven linen bump shared by every paper surface. */
const linen = () => {
  const r = rng(4);
  const t = canvas(512, 512, (x) => {
    x.fillStyle = '#808080';
    x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 512; i += 2) {
      for (const v of [0, 1]) {
        const g = 90 + r() * 90;
        x.fillStyle = `rgba(${g},${g},${g},.55)`;
        if (v) x.fillRect(0, i, 512, 1);
        else x.fillRect(i, 0, 1, 512);
      }
    }
  }, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
};

/** Christmas tree stamp with a perforated edge. */
const stampTexture = () =>
  canvas(460, 560, (x) => {
    x.fillStyle = '#f3e6c8';
    x.fillRect(12, 12, 436, 536);
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i <= 12; i++) for (const y of [12, 548]) { x.beginPath(); x.arc(12 + (i * 436) / 12, y, 11, 0, 7); x.fill(); }
    for (let i = 0; i <= 15; i++) for (const y of [12, 448]) { x.beginPath(); x.arc(y, 12 + (i * 536) / 15, 11, 0, 7); x.fill(); }
    x.globalCompositeOperation = 'source-over';
    const g = x.createLinearGradient(0, 40, 0, 440);
    g.addColorStop(0, '#5f0d18');
    g.addColorStop(1, '#b3303a');
    x.fillStyle = g;
    x.fillRect(42, 42, 376, 476);
    x.fillStyle = '#f7d98c';
    for (const [y, w] of [[182, 62], [246, 92], [318, 124]]) { x.beginPath(); x.moveTo(230, y - 82); x.quadraticCurveTo(230 + w * 0.42, y + 12, 230 + w, y + 44); x.quadraticCurveTo(230, y + 66, 230 - w, y + 44); x.quadraticCurveTo(230 - w * 0.42, y + 12, 230, y - 82); x.fill(); }
    x.fillRect(216, 370, 28, 38);
    x.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? 11 : 27; x.lineTo(230 + Math.cos(a) * q, 94 + Math.sin(a) * q); } x.fill();
    x.fillStyle = '#fff';
    const r = rng(2);
    for (let i = 0; i < 46; i++) { x.globalAlpha = 0.4 + r() * 0.6; x.beginPath(); x.arc(50 + r() * 360, 52 + r() * 340, 1.5 + r() * 2.6, 0, 7); x.fill(); }
    x.globalAlpha = 1;
    x.fillStyle = '#fbeec9';
    x.textAlign = 'center';
    x.font = '600 43px Montserrat';
    x.fillText('BARCELONA', 230, 462);
    x.font = '500 28px Montserrat';
    x.fillText('NADAL 2026', 230, 501);
  });

const letteringMask = () =>
  canvas(2048, 640, (x) => {
    x.fillStyle = '#000';
    x.fillRect(0, 0, 2048, 640);
    x.fillStyle = '#fff';
    x.textAlign = 'center';
    x.font = '600 58px Montserrat';
    x.letterSpacing = '16px';
    x.fillText('BARCELONA  ·  CHRISTMAS 2026', 1032, 470);
    x.letterSpacing = '0px';
    x.font = '230px "Great Vibes"';
    x.fillText('From the Brito Family', 1024, 290);
  }, false);

/** Hand-pressed wax, sculpted from a height map, then cut into shards that can fly apart. */
const waxSeal = () => {
  const N = 512;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const x = c.getContext('2d', {willReadFrequently: true})!;
  x.fillStyle = '#000';
  x.fillRect(0, 0, N, N);
  x.filter = 'blur(2.4px)';
  x.strokeStyle = '#fff';
  x.lineWidth = 7;
  x.beginPath(); x.arc(256, 256, 172, 0, 7); x.stroke();
  x.lineWidth = 3.5;
  x.beginPath(); x.arc(256, 256, 156, 0, 7); x.stroke();
  x.fillStyle = '#fff';
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; x.beginPath(); x.arc(256 + Math.cos(a) * 141, 256 + Math.sin(a) * 141, 3.6, 0, 7); x.fill(); }
  x.font = '250px "Great Vibes"';
  x.textAlign = 'center';
  x.fillText('B', 252, 338);
  const img = x.getImageData(0, 0, N, N).data;
  const rim = (a: number) => 1 + 0.055 * Math.sin(a * 3 + 0.6) + 0.035 * Math.sin(a * 5 + 2) + 0.022 * Math.sin(a * 9);
  const height = (u: number, v: number) => {
    const d = Math.hypot(u, v);
    const px = Math.round((u * 0.5 + 0.5) * (N - 1));
    const py = Math.round((0.5 - v * 0.5) * (N - 1));
    const e = px >= 0 && py >= 0 && px < N && py < N ? img[(py * N + px) * 4] / 255 : 0;
    const k = d / rim(Math.atan2(v, u));
    const lip = 0.15 * Math.exp(-Math.pow((k - 0.86) * 9, 2));
    return (0.1 + lip) * Math.sqrt(Math.max(0, 1 - Math.pow(k, 7))) + e * 0.062;
  };
  const RINGS = 96;
  const SEG = 220;
  const pos: number[] = [];
  const at = (i: number, j: number) => {
    const a = (j / SEG) * Math.PI * 2;
    const k = (i / RINGS) * 0.999 * rim(a);
    return [Math.cos(a) * k, Math.sin(a) * k] as const;
  };
  const r = rng(21);
  const seeds = Array.from({length: 13}, (_, i) => {
    const a = i * 2.4 + r();
    const d = i < 3 ? 0.22 : 0.45 + r() * 0.5;
    return new THREE.Vector2(Math.cos(a) * d, Math.sin(a) * d);
  });
  const shards: number[][] = seeds.map(() => []);
  const shardN: number[][] = seeds.map(() => []);
  const e = 0.006;
  const vert = (out: number[], nrm: number[], u: number, v: number) => {
    out.push(u, v, height(u, v));
    const n = new THREE.Vector3(height(u - e, v) - height(u + e, v), height(u, v - e) - height(u, v + e), 2 * e).normalize();
    nrm.push(n.x, n.y, n.z);
  };
  void pos;
  for (let i = 0; i < RINGS; i++)
    for (let j = 0; j < SEG; j++) {
      const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      const cx = (q[0][0] + q[2][0]) / 2;
      const cy = (q[0][1] + q[2][1]) / 2;
      const wob = 0.05 * Math.sin(cx * 23) * Math.sin(cy * 19);
      let best = 0;
      let bd = 9;
      seeds.forEach((s, k) => { const d = Math.hypot(s.x - cx, s.y - cy) + wob * (k % 2 ? 1 : -1); if (d < bd) { bd = d; best = k; } });
      for (const t of [0, 1, 2, 0, 2, 3]) vert(shards[best], shardN[best], q[t][0], q[t][1]);
    }
  const mat = new THREE.MeshPhysicalMaterial({color: '#8d0f1c', roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.25, side: THREE.DoubleSide, envMapIntensity: 0.8});
  const g = new THREE.Group();
  const parts = shards.map((p, k) => {
    const geo = new THREE.BufferGeometry();
    const s = seeds[k];
    for (let i = 0; i < p.length; i += 3) { p[i] -= s.x; p[i + 1] -= s.y; }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(shardN[k], 3));
    const m = new THREE.Mesh(geo, mat);
    m.position.set(s.x, s.y, 0);
    g.add(m);
    return {m, s, v: new THREE.Vector3(s.x * 3.4 + (r() - 0.5), s.y * 2.6 + 1.2 + r(), 2 + r() * 2.6), w: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(9)};
  });
  return {group: g, parts};
};

/** Scene 1: the wax seal breaks, the flap lifts and the camera dives into the light. */
export const makeEnvelope: MakeWorld = ({renderer, aspect, portrait}) => {
  const scene = new THREE.Scene();
  scene.environment = studioEnv(renderer);
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(portrait ? 50 : 34, aspect, 0.05, 100);

  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(70, 50),
    new THREE.ShaderMaterial({
      uniforms: {},
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vUv; void main(){ vec2 p=(vUv-.5)*vec2(1.4,1.); float d=length(p-vec2(0.,.06)); vec3 c=mix(vec3(.020,.060,.075),vec3(.002,.005,.014),smoothstep(0.,.42,d)); c+=vec3(.10,.045,.012)*exp(-pow(length(p-vec2(.0,-.24))*4.6,2.)); gl_FragColor=vec4(c,1.); }`,
    }),
  );
  bg.position.z = -16;
  scene.add(bg);

  // Out-of-focus fairy lights
  const r = rng(9);
  const disc = canvas(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 60);
    g.addColorStop(0, 'rgba(255,255,255,.45)'); g.addColorStop(0.82, 'rgba(255,255,255,.62)'); g.addColorStop(0.92, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  });
  const bokeh = Array.from({length: 70}, () => {
    const warm = r();
    const m = new THREE.SpriteMaterial({map: disc, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false});
    const base = new THREE.Color(...((warm > 0.35 ? [1, 0.55, 0.18] : warm > 0.14 ? [0.9, 0.12, 0.1] : [0.25, 0.7, 0.5]) as [number, number, number]));
    const s = new THREE.Sprite(m);
    const side = r();
    s.position.set((r() - 0.5) * 26, (side - 0.5) * 19, -7 - r() * 7);
    s.scale.setScalar(0.5 + r() * 1.25);
    scene.add(s);
    return {m, base, p: r() * 6.28, a: 0.10 + r() * 0.26};
  });

  const key = new THREE.DirectionalLight('#ffe2b0', 2.6);
  key.position.set(-3.5, 5, 6);
  const fill = new THREE.DirectionalLight('#6fa8ff', 0.7);
  fill.position.set(6, -1, 4);
  scene.add(key, fill);

  const env = new THREE.Group();
  scene.add(env);
  const bump = linen();
  const paper = (color: string) => new THREE.MeshStandardMaterial({color, roughness: 0.78, bumpMap: bump, bumpScale: 5, side: THREE.DoubleSide});
  const foil = new THREE.MeshStandardMaterial({color: '#e9b44c', metalness: 1, roughness: 0.24, envMapIntensity: 1.9, side: THREE.DoubleSide});

  const rounded = (w: number, h: number, rad: number) => {
    const s = new THREE.Shape();
    const a = w / 2, b = h / 2;
    s.moveTo(-a + rad, -b); s.lineTo(a - rad, -b); s.quadraticCurveTo(a, -b, a, -b + rad); s.lineTo(a, b - rad); s.quadraticCurveTo(a, b, a - rad, b);
    s.lineTo(-a + rad, b); s.quadraticCurveTo(-a, b, -a, b - rad); s.lineTo(-a, -b + rad); s.quadraticCurveTo(-a, -b, -a + rad, -b);
    return s;
  };
  const uvFix = (g: THREE.BufferGeometry) => {
    const p = g.attributes.position; const uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / H + 0.5);
    return g;
  };
  const back = new THREE.Mesh(uvFix(new THREE.ShapeGeometry(rounded(W, H, 0.14))), paper('#052a1f'));
  env.add(back);

  // Gold patterned liner
  const liner = canvas(1024, 700, (x) => {
    x.fillStyle = '#c08a2e'; x.fillRect(0, 0, 1024, 700);
    x.strokeStyle = 'rgba(255,236,180,.75)'; x.lineWidth = 2.4;
    for (let i = -10; i < 26; i++) for (let j = 0; j < 12; j++) {
      const cx = i * 64 + (j % 2) * 32, cy = j * 60;
      for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24); x.stroke(); }
    }
  });
  const linerMesh = new THREE.Mesh(uvFix(new THREE.ShapeGeometry(rounded(W - 0.2, H - 0.2, 0.1))), new THREE.MeshStandardMaterial({map: liner, metalness: 0.75, roughness: 0.42}));
  linerMesh.position.z = 0.015;
  env.add(linerMesh);

  // Pocket: lower part of the front with a V-shaped opening
  const a = W / 2, b = H / 2;
  const tip = -0.28;
  const pocketShape = new THREE.Shape();
  pocketShape.moveTo(-a, -b + 0.14); pocketShape.quadraticCurveTo(-a, -b, -a + 0.14, -b); pocketShape.lineTo(a - 0.14, -b); pocketShape.quadraticCurveTo(a, -b, a, -b + 0.14);
  pocketShape.lineTo(a, b - 0.05); pocketShape.lineTo(0.3, tip + 0.18); pocketShape.quadraticCurveTo(0, tip - 0.02, -0.3, tip + 0.18); pocketShape.lineTo(-a, b - 0.05);
  const pocket = new THREE.Mesh(uvFix(new THREE.ShapeGeometry(pocketShape, 20)), paper('#07362a'));
  pocket.position.z = 0.1;
  env.add(pocket);
  // Diagonal fold shading on the pocket
  const fold = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, map: canvas(1024, 700, (x) => {
    for (const s of [1, -1]) {
      x.save(); if (s < 0) { x.translate(1024, 0); x.scale(-1, 1); }
      const g = x.createLinearGradient(300, 560, 340, 500);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,.34)'); g.addColorStop(0.52, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.beginPath(); x.moveTo(0, 700); x.lineTo(512, 385); x.lineTo(512, 0); x.lineTo(0, 0); x.fill(); x.restore();
    }
  })}));
  fold.position.z = 0.104;
  env.add(fold);

  // Hinged flap with a foil edge
  const flap = new THREE.Group();
  flap.position.set(0, b, 0.13);
  const fs = (inset: number) => {
    const s = new THREE.Shape(); const L = H * 0.6 - inset * 1.25; const w = a - inset * 1.7;
    s.moveTo(-w, -inset * 0.4); s.lineTo(w, -inset * 0.4); s.quadraticCurveTo(w * 0.96, -0.1 - inset, w * 0.9, -0.2 - inset * 0.9); s.lineTo(0.42, -L + 0.27); s.quadraticCurveTo(0, -L - 0.04, -0.42, -L + 0.27); s.lineTo(-w * 0.9, -0.2 - inset * 0.9); s.quadraticCurveTo(-w * 0.96, -0.1 - inset, -w, -inset * 0.4);
    return new THREE.ShapeGeometry(s, 24);
  };
  const flapFoil = new THREE.Mesh(fs(0), foil);
  const flapPaper = new THREE.Mesh(uvFix(fs(0.055)), paper('#0a4535'));
  flapPaper.position.z = 0.012;
  const flapIn = new THREE.Mesh(uvFix(fs(0.1)), new THREE.MeshStandardMaterial({map: liner, metalness: 0.75, roughness: 0.42, side: THREE.DoubleSide}));
  flapIn.position.z = -0.012;
  const flapShadow = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.02, H * 0.72), new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, map: canvas(512, 360, (x) => {
    x.filter = 'blur(9px)'; x.fillStyle = 'rgba(0,0,0,.6)'; x.beginPath(); x.moveTo(8, 0); x.lineTo(504, 0); x.lineTo(256, 318); x.fill();
  })}));
  flapShadow.position.set(0, b - H * 0.36, 0.112);
  env.add(flapShadow);
  flap.add(flapFoil, flapPaper, flapIn);
  env.add(flap);

  // Gold lettering and stamp
  const mask = letteringMask();
  const letters = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 1.5625), new THREE.MeshStandardMaterial({color: '#f2c25e', metalness: 1, roughness: 0.2, envMapIntensity: 2.4, alphaMap: mask, transparent: true, depthWrite: false, emissive: '#d9932f', emissiveIntensity: 0.62}));
  letters.position.set(0, -1.62, 0.12);
  env.add(letters);
  const stamp = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.047), new THREE.MeshStandardMaterial({map: stampTexture(), transparent: true, roughness: 0.7}));
  stamp.position.set(2.62, 0.12, 0.125);
  stamp.rotation.z = -0.06;
  env.add(stamp);

  const seal = waxSeal();
  seal.group.scale.setScalar(0.72);
  seal.group.position.set(0, -0.2, 0.17);
  env.add(seal.group);
  const sealShadow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({map: glowTexture(), color: '#000', transparent: true, depthWrite: false, opacity: 0.95}));
  sealShadow.position.set(0.05, -0.29, 0.155);
  env.add(sealShadow);

  // Light trapped inside
  const inner = glow('#ffe2b8', 1, 1);
  inner.position.set(0, 0.35, 0.35);
  env.add(inner);
  const inLight = new THREE.PointLight('#ffe0b0', 0, 14, 1.4);
  inLight.position.set(0, 0.7, 0.7);
  env.add(inLight);

  // Gold dust
  const N = 5200;
  const g = new THREE.BufferGeometry();
  const dir = new Float32Array(N * 3);
  const s = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const th = r() * 6.283; const z = r() * 1.0; const q = Math.sqrt(1 - z * z); const v = 0.5 + Math.pow(r(), 2.2) * 6.4;
    dir.set([Math.cos(th) * q * v, Math.sin(th) * q * v, z * v * 0.8], i * 3);
    s.set([r(), i < 2600 ? T.crack : T.flap + 0.35 + r() * 1.7], i * 2);
  }
  g.setAttribute('position', new THREE.BufferAttribute(dir, 3));
  g.setAttribute('aS', new THREE.BufferAttribute(s, 2));
  const dust = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {uT: {value: 0}},
    vertexShader: `attribute vec2 aS; uniform float uT; varying vec3 vC; void main(){ float t=uT-aS.y; float life=1.3+1.9*aS.x; float k=t/life;
      vec3 p=vec3(0.,-.3,.35)+position*(1.-exp(-2.2*max(t,0.)))/2.2; p.y-=.32*t*t; p.x+=sin(t*3.+aS.x*40.)*.07;
      float a=step(0.,t)*smoothstep(1.,.35,k)*(.55+.45*sin(t*22.*(.5+aS.x)+aS.x*90.)); vC=mix(vec3(1.,.52,.13),vec3(1.,.86,.55),fract(aS.x*7.))*a*2.;
      vec4 mv=modelViewMatrix*vec4(p,1.); gl_PointSize=clamp((14.+22.*fract(aS.x*13.))/max(-mv.z,.3),1.,26.); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vC*pow(max(0.,1.-d),1.6),1.); }`,
  }));
  dust.frustumCulled = false;
  env.add(dust);
  const snow = snowfall(420, 12, 10, 5, 0.6);
  scene.add(snow);

  const dist = portrait ? 13.9 : 9.6;
  return {
    scene, camera,
    bloom: {strength: 0.42, radius: 0.6, threshold: 0.95},
    grade: {exposure: 1.15, vignette: 0.6},
    update: (t) => {
      (dust.material as THREE.ShaderMaterial).uniforms.uT.value = t;
      (snow.material as THREE.ShaderMaterial).uniforms.uT.value = t;
      bokeh.forEach((k) => k.m.color.copy(k.base).multiplyScalar(k.a * (0.75 + 0.35 * Math.sin(t * 1.3 + k.p))));
      const dt = t - T.crack;
      const jolt = dt > 0 ? Math.exp(-dt * 9) * Math.sin(dt * 60) * 0.035 : 0;
      seal.parts.forEach((p) => {
        const q = Math.max(0, dt);
        const k = (1 - Math.exp(-1.6 * q)) / 1.6;
        p.m.position.set(p.s.x + p.v.x * k, p.s.y + p.v.y * k - 2.6 * q * q, p.v.z * k);
        p.m.rotation.set(p.w.x * k, p.w.y * k, p.w.z * k);
      });
      (sealShadow.material as THREE.MeshBasicMaterial).opacity = 0.95 * (1 - smooth(0, 0.25, dt));
      const f = clamp((t - T.flap) / 1.35);
      const open = f < 1 ? (f < 0.5 ? 4 * f ** 3 : 1 - Math.pow(-2 * f + 2, 3) / 2) : 1;
      flap.rotation.x = -open * Math.PI * 0.985;
      flap.position.z = 0.13 - open * 0.13;
      (flapShadow.material as THREE.MeshBasicMaterial).opacity = 1 - open;
      const L = smooth(T.flap + 0.2, T.dive + 0.8, t);
      const flood = smooth(T.dive + 0.9, T.village + 0.1, t);
      inner.scale.setScalar(0.01 + L * 5.5 + flood ** 3 * 16);
      inner.material.color.set('#fff0dc').multiplyScalar(L * 0.7 + flood * 2.2);
      inLight.intensity = L * 11;
      const z = track([[0, dist], [T.crack, dist - 0.5], [T.flap + 0.6, dist - 0.4], [T.dive, dist - 1.2], [T.village, 0.6]], t);
      camera.position.set(track([[0, -1.5], [2.4, 0.3], [T.village, 0]], t) + jolt, track([[0, -0.5], [2.4, 0.25], [T.village, 0.5]], t) - jolt, z);
      camera.up.set(Math.sin(track([[0, 0.035], [2.4, -0.02], [T.village, 0.35]], t)), 1, 0);
      camera.lookAt(0, track([[0, 0], [T.dive, 0.12], [T.village, 0.45]], t), 0);
      env.position.y = Math.sin(t * 0.9) * 0.05;
      void easeOutCubic;
    },
  };
};
