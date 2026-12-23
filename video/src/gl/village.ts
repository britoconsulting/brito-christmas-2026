import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {glow, GLSL, glowTexture, lerp, rng, smooth} from './util';
import {reflective} from './tree';

/** The snowy village from the original card, rebuilt in 3D. Red cottage at the origin, frozen lake toward +z. */
export type VillageUniforms = {uT: {value: number}; uFlash: {value: THREE.Color}; uMoon: {value: THREE.Vector3}};
type RGB = [number, number, number];

const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x: number, y: number) => {
  const i = Math.floor(x), j = Math.floor(y); const f = x - i, g = y - j; const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
};

// Railway: an ellipse around the village that runs along the lakeshore
const RX = 15, RZ = 8.4, CZ = -2.6;
const railDist = (x: number, z: number) => Math.abs(Math.hypot(x / RX, (z - CZ) / RZ) - 1) * 10.5;
const arc: number[] = [0];
for (let i = 1; i <= 720; i++) { const a = (i / 720) * Math.PI * 2, b = ((i - 1) / 720) * Math.PI * 2; arc.push(arc[i - 1] + Math.hypot(RX * (Math.cos(a) - Math.cos(b)), RZ * (Math.sin(a) - Math.sin(b)))); }
const LOOP = arc[720];
/** Point on the track, s units along it. s = LOOP/4 is the middle of the lakeshore. */
const rail = (s: number) => {
  s = ((s % LOOP) + LOOP) % LOOP;
  let i = Math.floor((s / LOOP) * 720);
  while (arc[i] > s) i--;
  while (arc[i + 1] < s) i++;
  const a = ((i + (s - arc[i]) / (arc[i + 1] - arc[i])) / 720) * Math.PI * 2;
  return {x: Math.cos(a) * RX, z: CZ + Math.sin(a) * RZ, ry: Math.atan2(-RZ * Math.cos(a), -RX * Math.sin(a))};
};
const RAIL_Y = 0.24;

export const ground = (x: number, z: number) => {
  const d = Math.hypot(x, z * 1.15 + 1);
  let h = 0.2 + 0.34 * noise(x * 0.32 + 5, z * 0.32) + 0.12 * noise(x * 0.9, z * 0.9 + 3);
  h += smooth(9, 30, d) * (1.4 + 3.4 * noise(x * 0.085 + 9, z * 0.085 + 2));
  const ridge = 1 - Math.abs(2 * noise(x * 0.07 + 31, z * 0.05 + 4) - 1);
  h += smooth(-20, -46, z) * (2.6 + 7.5 * ridge * ridge + 1.6 * noise(x * 0.28, z * 0.28));
  h = lerp(h, 0.18, Math.exp(-(railDist(x, z) ** 2) * 0.9));
  const lake = Math.hypot(x / 21, (z - 14.6) / 7.6) + 0.07 * (noise(x * 0.5, z * 0.5) - 0.5);
  return lerp(-0.35, h, smooth(0.93, 1.09, lake));
};

const HOUSES: {x: number; z: number; ry: number; w: number; d: number; h: number; wall: RGB}[] = [
  {x: 0, z: 1.3, ry: 0, w: 2.5, d: 1.8, h: 1.15, wall: [0.46, 0.012, 0.022]},
  {x: -3.7, z: 0.7, ry: 0.35, w: 1.7, d: 1.4, h: 1.0, wall: [0.55, 0.42, 0.25]},
  {x: 3.8, z: 0.5, ry: -0.3, w: 1.8, d: 1.4, h: 1.05, wall: [0.06, 0.17, 0.12]},
  {x: -6.7, z: 1.4, ry: 0.5, w: 1.5, d: 1.3, h: 0.95, wall: [0.36, 0.05, 0.04]},
  {x: 6.9, z: 1.5, ry: -0.45, w: 1.6, d: 1.3, h: 0.95, wall: [0.50, 0.25, 0.07]},
  {x: -5.2, z: -2.6, ry: 0.15, w: 1.6, d: 1.4, h: 1.1, wall: [0.08, 0.13, 0.25]},
  {x: 1.9, z: -2.9, ry: -0.1, w: 1.7, d: 1.4, h: 1.15, wall: [0.48, 0.36, 0.22]},
  {x: 5.6, z: -2.8, ry: -0.25, w: 1.6, d: 1.4, h: 1.05, wall: [0.38, 0.05, 0.05]},
  {x: -8.9, z: -1.7, ry: 0.55, w: 1.5, d: 1.3, h: 0.95, wall: [0.45, 0.33, 0.18]},
  {x: 9.3, z: -1.6, ry: -0.5, w: 1.5, d: 1.3, h: 1.0, wall: [0.07, 0.15, 0.22]},
  {x: 8.2, z: -5.0, ry: -0.3, w: 1.6, d: 1.3, h: 1.05, wall: [0.5, 0.4, 0.26]},
  {x: -7.9, z: -5.2, ry: 0.3, w: 1.6, d: 1.3, h: 1.0, wall: [0.38, 0.06, 0.05]},
];
const CHURCH = {x: -1.9, z: -4.7};
const LAMPS: [number, number][] = [[-1.9, 3.2], [1.9, 3.2], [-4.6, 3.3], [4.6, 3.3], [-7.8, 3.4], [7.8, 3.4], [-2.1, -0.6], [2.2, -0.6], [-10.6, 1.4], [10.8, 1.4]];

const warmth = (x: number, z: number) => {
  let w = 0;
  for (const h of HOUSES) { const fx = h.x + Math.sin(h.ry) * h.d * 0.6, fz = h.z + Math.cos(h.ry) * h.d * 0.6; w += Math.exp(-((x - fx) ** 2 + (z - fz) ** 2) / (0.55 + h.w * 0.55)); }
  for (const [a, b] of LAMPS) w += 0.8 * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / 0.8);
  return w + 0.6 * Math.exp(-((x - CHURCH.x) ** 2 + (z - CHURCH.z - 1) ** 2) / 1.5);
};

const LIGHT = `
  uniform vec3 uFlash,uMoon; uniform float uT;
  vec3 night(vec3 n){ return vec3(.050,.085,.175)*(.65+.35*n.y)+vec3(.20,.29,.50)*max(dot(n,normalize(uMoon+vec3(0.,.35,.5))),0.); }
  vec3 fogged(vec3 c, vec3 w){ float d=distance(w,cameraPosition); float f=1.-exp(-pow(d*.0145,1.7)); return mix(c,vec3(.030,.068,.115)+uFlash*.03,f*.9); }
`;

/** One shader for everything built out of coloured parts. aE marks parts that glow. */
const partsMat = (u: VillageUniforms) =>
  new THREE.ShaderMaterial({
    uniforms: u, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aC; attribute float aE; varying vec3 vW,vN,vC; varying float vE,vY; void main(){ vC=aC; vE=aE; vY=position.y; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${GLSL}${LIGHT} varying vec3 vW,vN,vC; varying float vE,vY; void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; float snow=step(.6,min(vC.r,min(vC.g,vC.b)));
      vec3 c=vC*(night(n)*mix(1.15,1.0,snow)+vec3(1.,.55,.26)*mix(.24,.07,snow)*exp(-max(vW.y-.3,0.)*.9)+uFlash*(.10+.25*max(n.y,0.)*snow));
      c*=1.-(1.-snow)*.22*smoothstep(.38,.5,abs(fract(vW.y*11.)-.5));
      gl_FragColor=vec4(fogged(mix(c,vC*vE*(.92+.08*sin(uT*5.+vW.x*9.)),step(.01,vE)),vW),1.); }`,
  });

class Parts {
  list: THREE.BufferGeometry[] = [];
  m = new THREE.Matrix4();
  add(g: THREE.BufferGeometry, c: RGB, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, e = 0) {
    const q = g.index ? g.toNonIndexed() : g;
    q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    q.applyMatrix4(this.m);
    const n = q.attributes.position.count;
    q.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => c[i % 3]), 3));
    q.setAttribute('aE', new THREE.BufferAttribute(new Float32Array(n).fill(e), 1));
    q.deleteAttribute('uv');
    this.list.push(q);
  }
  build() { return mergeGeometries(this.list)!; }
}

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const SNOW: RGB = [0.82, 0.88, 1];
const WARM: RGB = [1, 0.52, 0.15];
const WOOD: RGB = [0.13, 0.065, 0.035];

type Bulb = {p: THREE.Vector3; c: RGB; s: number};
const BULBS: RGB[] = [[1, 0.12, 0.08], [1, 0.62, 0.18], [0.12, 0.85, 0.3], [0.25, 0.5, 1], [1, 0.62, 0.18]];

const gable = (w: number, d: number, h: number, th: number) => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(0, h); s.lineTo(w / 2, 0); s.lineTo(w / 2 + 0.02, th * 0.75); s.quadraticCurveTo(w * 0.27, h * 0.6 + th * 1.25, 0.09, h + th); s.quadraticCurveTo(0, h + th * 1.18, -0.09, h + th); s.quadraticCurveTo(-w * 0.27, h * 0.6 + th * 1.25, -w / 2 - 0.02, th * 0.75);
  const g = new THREE.ExtrudeGeometry(s, {depth: d, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.035, bevelSegments: 3, curveSegments: 8});
  g.translate(0, 0, -d / 2);
  return g;
};
const prism = (w: number, d: number, h: number) => {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]), {depth: d, bevelEnabled: false});
  g.translate(0, 0, -d / 2);
  return g;
};

const windowAt = (p: Parts, x: number, y: number, z: number, s: number, ry = 0) => {
  const c = Math.cos(ry), n = Math.sin(ry);
  const at = (dx: number, dz: number): [number, number] => [x + dx * c + dz * n, z - dx * n + dz * c];
  const put = (g: THREE.BufferGeometry, col: RGB, dx: number, dy: number, dz: number, e = 0) => { const [a, b] = at(dx, dz); p.add(g, col, a, y + dy, b, 0, ry, 0, e); };
  put(box(s, s * 1.15, 0.02), WARM, 0, 0, 0.012, 1.35);
  put(box(s * 1.2, 0.035, 0.06), [0.7, 0.62, 0.5], 0, s * 0.6, 0.02);
  put(box(s * 0.07, s * 1.15, 0.035), [0.6, 0.5, 0.38], 0, 0, 0.02);
  put(box(s, s * 0.07, 0.035), [0.6, 0.5, 0.38], 0, 0.02, 0.02);
  for (const k of [-1, 1]) put(box(s * 0.09, s * 1.25, 0.05), [0.6, 0.5, 0.38], k * s * 0.54, 0, 0.02);
  put(box(s * 1.3, 0.055, 0.12), SNOW, 0, -s * 0.61, 0.05);
};

const buildHouses = (bulbs: Bulb[]) => {
  const p = new Parts();
  const chimneys: THREE.Vector3[] = [];
  HOUSES.forEach((o, i) => {
    const y = ground(o.x, o.z) - 0.06;
    p.m.makeRotationY(o.ry).setPosition(o.x, y, o.z);
    const {w, d, h} = o; const rh = w * 0.44; const hero = i === 0;
    p.add(box(w, h, d), o.wall, 0, h / 2);
    p.add(box(w + 0.1, 0.14, d + 0.1), [0.16, 0.15, 0.17], 0, 0.07);
    p.add(prism(w, d, rh), o.wall, 0, h);
    p.add(gable(w + 0.42, d + 0.42, rh * 1.17, 0.13), SNOW, 0, h - 0.06);
    p.add(gable(w + 0.36, d + 0.46, rh * 1.14, 0.03), WOOD, 0, h - 0.085);
    for (const k of [-1, 1]) for (const zz of [-1, 1]) p.add(box(0.07, h, 0.07), [0.62, 0.54, 0.42], (k * w) / 2, h / 2, (zz * d) / 2);
    // Door with a wreath
    p.add(box(0.36, 0.66, 0.05), hero ? [0.05, 0.13, 0.08] : WOOD, 0, 0.42, d / 2 + 0.02);
    p.add(box(0.46, 0.05, 0.08), [0.62, 0.54, 0.42], 0, 0.78, d / 2 + 0.03);
    p.add(new THREE.TorusGeometry(0.085, 0.03, 8, 20), [0.05, 0.3, 0.12], 0, 0.55, d / 2 + 0.06);
    p.add(new THREE.SphereGeometry(0.026, 8, 6), [1, 0.06, 0.05], 0, 0.465, d / 2 + 0.095, 0, 0, 0, 0.9);
    p.add(box(0.5, 0.07, 0.26), SNOW, 0, 0.1, d / 2 + 0.16);
    const s = Math.min(0.34, w * 0.15);
    for (const k of [-1, 1]) { windowAt(p, k * w * 0.31, h * 0.56, d / 2, s); windowAt(p, (k * w) / 2, h * 0.56, 0, s, (k * Math.PI) / 2); }
    windowAt(p, 0, h + rh * 0.36, d / 2, s * 0.8);
    p.add(box(0.24, 0.62, 0.24), [0.26, 0.09, 0.07], w * 0.26, h + rh * 0.82, -d * 0.18);
    p.add(box(0.31, 0.09, 0.31), SNOW, w * 0.26, h + rh * 0.82 + 0.35, -d * 0.18);
    chimneys.push(new THREE.Vector3(w * 0.26, h + rh * 0.82 + 0.42, -d * 0.18).applyMatrix4(p.m));
    // Fairy lights along the front gable and eaves
    const n = Math.round(w * 9);
    for (let k = 0; k <= n; k++) {
      const f = (k / n) * 2 - 1;
      const v = new THREE.Vector3(f * (w / 2 + 0.2), h - 0.1 + (1 - Math.abs(f)) * rh * 1.17 - 0.02 * Math.abs(Math.sin(k * 1.57)), d / 2 + 0.29).applyMatrix4(p.m);
      bulbs.push({p: v, c: hero ? [1, 0.6, 0.2] : BULBS[k % 5], s: hero ? 1.05 : 0.85});
    }
  });
  // Church
  p.m.makeRotationY(0.08).setPosition(CHURCH.x, ground(CHURCH.x, CHURCH.z) - 0.05, CHURCH.z);
  const stone: RGB = [0.5, 0.47, 0.44];
  p.add(box(1.5, 1.35, 2.2), stone, 0, 0.67, -0.6);
  p.add(prism(1.5, 2.2, 0.95), stone, 0, 1.35, -0.6);
  p.add(gable(1.8, 2.45, 1.05, 0.12), SNOW, 0, 1.3, -0.6);
  p.add(box(0.82, 2.7, 0.82), stone, 0, 1.35, 0.75);
  p.add(new THREE.ConeGeometry(0.72, 1.75, 4), SNOW, 0, 3.55, 0.75, 0, Math.PI / 4);
  p.add(box(0.96, 0.09, 0.96), SNOW, 0, 2.7, 0.75);
  p.add(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 24), [1, 0.78, 0.42], 0, 2.28, 1.17, Math.PI / 2, 0, 0, 1.6);
  p.add(box(0.2, 0.42, 0.03), WARM, 0, 1.62, 1.17, 0, 0, 0, 1.8);
  p.add(box(0.36, 0.66, 0.05), WOOD, 0, 0.36, 1.18);
  p.add(new THREE.OctahedronGeometry(0.09), [1, 0.8, 0.45], 0, 4.5, 0.75, 0, 0, 0, 2.6);
  for (const k of [-1, 1]) for (let j = 0; j < 3; j++) p.add(box(0.03, 0.62, 0.22), WARM, k * 0.76, 0.75, -1.3 + j * 0.65, 0, 0, 0, 1.7);
  // Lamp posts
  LAMPS.forEach(([x, z]) => {
    const y = ground(x, z);
    p.m.makeTranslation(x, y, z);
    p.add(new THREE.CylinderGeometry(0.022, 0.034, 0.95, 8), [0.03, 0.04, 0.05], 0, 0.47);
    p.add(box(0.13, 0.17, 0.13), [1, 0.62, 0.24], 0, 1.02, 0, 0, 0, 0, 2.6);
    p.add(new THREE.ConeGeometry(0.15, 0.12, 4), SNOW, 0, 1.17, 0, 0, Math.PI / 4);
    bulbs.push({p: new THREE.Vector3(x, y + 1.02, z), c: [1, 0.58, 0.22], s: 2.9});
  });
  // Snowman by the red cottage
  p.m.makeRotationY(-0.35).setPosition(1.95, ground(1.95, 2.9) - 0.03, 2.75);
  [[0.24, 0.2], [0.175, 0.53], [0.125, 0.78]].forEach(([r, y]) => p.add(new THREE.SphereGeometry(r, 20, 14), SNOW, 0, y));
  p.add(new THREE.ConeGeometry(0.024, 0.17, 8), [1, 0.3, 0.04], 0, 0.78, 0.18, Math.PI / 2, 0, 0, 0.55);
  for (const k of [-1, 1]) p.add(new THREE.SphereGeometry(0.018, 8, 6), [0.01, 0.01, 0.01], k * 0.045, 0.82, 0.112);
  for (const y of [0.46, 0.56]) p.add(new THREE.SphereGeometry(0.018, 8, 6), [0.01, 0.01, 0.01], 0, y, 0.17);
  p.add(new THREE.TorusGeometry(0.115, 0.032, 8, 20), [0.75, 0.04, 0.05], 0, 0.675, 0, Math.PI / 2);
  p.add(new THREE.CylinderGeometry(0.095, 0.1, 0.17, 16), [0.02, 0.02, 0.025], 0, 0.97);
  p.add(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 20), [0.02, 0.02, 0.025], 0, 0.885);
  // Railway sleepers and rails
  p.m.identity();
  const N = 420;
  for (let i = 0; i < N; i++) {
    const a = rail((i / N) * LOOP);
    p.add(box(0.07, 0.03, 0.42), [0.08, 0.05, 0.035], a.x, RAIL_Y - 0.02, a.z, 0, a.ry, 0);
    for (const k of [-1, 1]) p.add(box(LOOP / N + 0.02, 0.03, 0.02), [0.35, 0.38, 0.45], a.x + Math.sin(a.ry) * 0.13 * k, RAIL_Y + 0.012, a.z + Math.cos(a.ry) * 0.13 * k, 0, a.ry, 0);
  }
  return {geo: p.build(), chimneys};
};

const buildTrain = () => {
  const cars: THREE.BufferGeometry[] = [];
  const GOLD: RGB = [0.85, 0.5, 0.14];
  const BLACK: RGB = [0.02, 0.025, 0.03];
  const wheels = (p: Parts, xs: number[], r: number) => xs.forEach((x) => [-1, 1].forEach((k) => p.add(new THREE.CylinderGeometry(r, r, 0.04, 16), [0.45, 0.05, 0.05], x, r, k * 0.16, Math.PI / 2)));
  const e = new Parts();
  e.add(box(1.0, 0.09, 0.32), [0.4, 0.03, 0.03], 0, 0.17);
  e.add(new THREE.CylinderGeometry(0.15, 0.15, 0.62, 20), [0.03, 0.13, 0.09], 0.16, 0.37, 0, 0, 0, Math.PI / 2);
  for (const x of [-0.05, 0.16, 0.36]) e.add(new THREE.CylinderGeometry(0.155, 0.155, 0.025, 20), GOLD, x, 0.37, 0, 0, 0, Math.PI / 2);
  e.add(new THREE.CylinderGeometry(0.075, 0.045, 0.2, 14), BLACK, 0.34, 0.61);
  e.add(new THREE.CylinderGeometry(0.08, 0.075, 0.025, 14), GOLD, 0.34, 0.71);
  e.add(new THREE.SphereGeometry(0.06, 12, 8), GOLD, 0.06, 0.54);
  e.add(box(0.34, 0.42, 0.34), [0.4, 0.03, 0.03], -0.3, 0.42);
  e.add(box(0.42, 0.05, 0.42), SNOW, -0.3, 0.66);
  for (const k of [-1, 1]) e.add(box(0.18, 0.15, 0.01), WARM, -0.3, 0.5, k * 0.176, 0, 0, 0, 1.2);
  e.add(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 14), [1, 0.85, 0.6], 0.49, 0.42, 0, 0, 0, Math.PI / 2, 4);
  e.add(new THREE.ConeGeometry(0.17, 0.2, 4), GOLD, 0.56, 0.12, 0, 0, 0, -Math.PI / 2);
  wheels(e, [-0.32, 0.0, 0.22], 0.105); wheels(e, [0.42], 0.07);
  cars.push(e.build());
  for (let i = 0; i < 5; i++) {
    const p = new Parts();
    const col: RGB = [[0.42, 0.03, 0.035], [0.03, 0.18, 0.11], [0.42, 0.03, 0.035], [0.55, 0.33, 0.07], [0.03, 0.18, 0.11]][i] as RGB;
    p.add(box(0.96, 0.44, 0.34), col, 0, 0.40);
    p.add(box(0.98, 0.03, 0.36), GOLD, 0, 0.23);
    p.add(new THREE.CylinderGeometry(0.2, 0.2, 1.0, 16, 1, false, 0, Math.PI), SNOW, 0, 0.60, 0, 0, 0, Math.PI / 2);
    for (let j = 0; j < 4; j++) for (const k of [-1, 1]) p.add(box(0.15, 0.13, 0.01), WARM, -0.345 + j * 0.23, 0.53, k * 0.176, 0, 0, 0, 1.2);
    wheels(p, [-0.32, -0.18, 0.18, 0.32], 0.07);
    cars.push(p.build());
  }
  return cars;
};

/** Carriage order from the engine back, so the train reads left to right: Nathan Liana Reena Neehal Brito. */
const CARRIAGES = ['Brito', 'Neehal', 'Reena', 'Liana', 'Nathan'];
const nameplate = (name: string) => {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 224;
  const x = c.getContext('2d')!;
  const gold = x.createLinearGradient(0, 30, 0, 200);
  gold.addColorStop(0, '#fff3cf'); gold.addColorStop(0.5, '#f6cf7c'); gold.addColorStop(1, '#d99a3a');
  x.fillStyle = 'rgba(10,8,12,.62)'; x.strokeStyle = x.shadowColor = '#e9b85c';
  x.lineWidth = 7; x.beginPath(); x.roundRect(8, 8, 1008, 208, 34); x.fill(); x.stroke();
  x.fillStyle = gold; x.font = '600 146px Montserrat'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.letterSpacing = '16px';
  x.fillText(name.toUpperCase(), 520, 119);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 16; t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -2});
};

const pineGeometry = () => {
  const g: THREE.BufferGeometry[] = [];
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const k = i / tiers;
    const c = new THREE.ConeGeometry(0.34 * (1 - k * 0.8), 0.36 - k * 0.07, 11, 2, true).toNonIndexed();
    c.translate(0, 0.28 + k * 0.74, 0);
    g.push(c);
  }
  const t = new THREE.CylinderGeometry(0.035, 0.05, 0.22, 6, 1, true).toNonIndexed();
  t.translate(0, 0.06, 0);
  g.push(t);
  return mergeGeometries(g)!;
};

/** Santa, sleigh and four reindeer in silhouette. */
const sleighTexture = () => {
  const c = document.createElement('canvas');
  c.width = 1400; c.height = 420;
  const x = c.getContext('2d')!;
  x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round';
  const line = (w: number, pts: number[][]) => { x.lineWidth = w; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
  const deer = (ox: number, oy: number, ph: number) => {
    x.save(); x.translate(ox, oy); x.rotate(-0.07);
    x.beginPath(); x.ellipse(0, 0, 50, 20, -0.04, 0, 7); x.fill();
    x.beginPath(); x.moveTo(28, -14); x.quadraticCurveTo(52, -30, 62, -62); x.lineTo(80, -54); x.quadraticCurveTo(70, -14, 40, 14); x.fill();
    x.beginPath(); x.ellipse(84, -64, 23, 10, 0.32, 0, 7); x.fill();
    x.beginPath(); x.ellipse(60, -72, 4, 10, -0.7, 0, 7); x.fill();
    for (const k of [0, 11]) { line(4, [[66 + k, -70], [58 + k, -98], [68 + k, -124]]); line(3.4, [[59 + k, -96], [42 + k, -108]]); line(3.4, [[62 + k, -110], [80 + k, -118]]); }
    const s = Math.sin(ph) * 9;
    line(7, [[34, 10], [62 + s, 26], [84 + s, 20]]); line(6, [[26, 12], [48 + s, 38], [66 + s, 48]]);
    line(7, [[-36, 6], [-60 - s, 30], [-88 - s, 34]]); line(6, [[-30, 12], [-46 - s, 42], [-68 - s, 56]]);
    line(6, [[-48, -8], [-58, -18]]);
    x.restore();
  };
  [[1230, 118], [1050, 142], [870, 166], [690, 190]].forEach(([a, b], i) => deer(a, b, i * 1.9));
  line(3, [[1290, 80], [690, 176], [420, 215]]); line(3, [[1280, 128], [690, 206], [420, 235]]);
  // Sleigh
  x.beginPath(); x.moveTo(130, 178); x.quadraticCurveTo(108, 132, 150, 128); x.quadraticCurveTo(176, 214, 270, 224); x.quadraticCurveTo(352, 230, 382, 176); x.quadraticCurveTo(420, 176, 410, 212); x.quadraticCurveTo(388, 300, 300, 304); x.lineTo(196, 304); x.quadraticCurveTo(140, 280, 130, 178); x.fill();
  line(9, [[120, 342], [380, 342], [430, 326], [450, 296]]); line(7, [[210, 300], [204, 342]]); line(7, [[320, 300], [328, 342]]);
  // Sack and Santa
  x.beginPath(); x.ellipse(196, 168, 54, 62, -0.2, 0, 7); x.fill();
  x.beginPath(); x.ellipse(294, 186, 38, 52, 0.1, 0, 7); x.fill(); x.beginPath(); x.arc(302, 118, 24, 0, 7); x.fill();
  x.beginPath(); x.moveTo(280, 110); x.quadraticCurveTo(290, 66, 250, 74); x.quadraticCurveTo(300, 50, 326, 106); x.fill(); x.beginPath(); x.arc(248, 78, 9, 0, 7); x.fill();
  line(14, [[312, 166], [352, 180], [400, 214]]);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
  return t;
};

const sky = (u: VillageUniforms) =>
  new THREE.Mesh(new THREE.SphereGeometry(150, 40, 24), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position=p.xyww; }`,
    fragmentShader: `${GLSL} varying vec3 vD; uniform vec3 uMoon,uFlash; uniform float uT; void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); float a=atan(d.x,-d.z);
      vec3 c=mix(vec3(.030,.072,.120),vec3(.008,.022,.062),smoothstep(0.,.4,y)); c=mix(c,vec3(.003,.007,.026),smoothstep(.35,1.,y));
      float cu=fbm(vec2(a*2.3+uT*.03,uT*.05))*.36+.17; float band=exp(-pow((y-cu)*7.5,2.)); float ray=.35+.65*fbm(vec2(a*15.+uT*.12,y*1.5));
      c+=(vec3(.025,.24,.155)*band+vec3(.10,.06,.24)*exp(-pow((y-cu-.13)*7.,2.)))*ray*.62;
      vec2 sp=vec2(a*28.,d.y*36.); vec2 f=fract(sp)-.5; float r=h21(floor(sp)); vec2 o=(vec2(h11(r*91.),h11(r*37.))-.5)*.7;
      c+=vec3(.85,.92,1.)*smoothstep(.09,.0,length(f-o))*step(.66,r)*(.55+.45*sin(uT*(1.5+3.*r)+r*50.))*(.35+1.7*pow(h11(r*13.),5.))*smoothstep(.04,.25,y);
      float m=dot(d,uMoon); float disc=smoothstep(.99795,.9982,m); c=mix(c,vec3(.92,.86,.70)*(1.05-.62*fbm(d.xy*34.+3.)),disc);
      c+=vec3(.55,.55,.55)*pow(max(m,0.),260.)*.20*(1.-disc)+vec3(.14,.20,.32)*pow(max(m,0.),26.)*.26; c+=uFlash*(.010+.035*exp(-y*4.)); gl_FragColor=vec4(c,1.); }`,
  }));

export const buildVillage = (o: {moon: THREE.Vector3; portrait: boolean}) => {
  const u: VillageUniforms = {uT: {value: 0}, uFlash: {value: new THREE.Color(0, 0, 0)}, uMoon: {value: o.moon.clone().normalize()}};
  const scene = new THREE.Scene();
  scene.add(sky(u));

  // Snowfield, with lamplight baked into the vertices
  const terrain = new THREE.PlaneGeometry(130, 110, 420, 360);
  terrain.rotateX(-Math.PI / 2);
  terrain.translate(0, 0, -16);
  const tp = terrain.attributes.position;
  const tw = new Float32Array(tp.count);
  for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), z = tp.getZ(i); tp.setY(i, ground(x, z)); tw[i] = Math.abs(x) < 16 && z > -12 && z < 9 ? warmth(x, z) : 0; }
  terrain.setAttribute('aW', new THREE.BufferAttribute(tw, 1));
  terrain.computeVertexNormals();
  scene.add(new THREE.Mesh(terrain, new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `attribute float aW; varying vec3 vW,vN; varying float vL; void main(){ vW=position; vN=normal; vL=aW; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: `${GLSL}${LIGHT} varying vec3 vW,vN; varying float vL; void main(){ vec2 g=vec2(vn(vW.xz*3.1),vn(vW.xz*3.1+17.))-.5; vec3 n=normalize(vN+vec3(g.x,0.,g.y)*.34);
      vec3 c=vec3(.80,.88,1.)*night(n)*(.88+.24*vn(vW.xz*1.3)); float rock=smoothstep(.72,.52,vN.y+.18*vn(vW.xz*1.7))*smoothstep(3.,6.,vW.y); c=mix(c,vec3(.018,.026,.045),rock*.8);
      c+=vec3(1.,.47,.15)*min(vL,1.6)*.62*(.8+.4*g.x+.3*n.y); float d=distance(vW,cameraPosition); float gl=step(.988,h21(floor(vW.xz*42.)))*smoothstep(16.,3.,d)*(.5+.5*sin(uT*3.+h21(floor(vW.xz*42.)+3.)*60.)); c+=(vec3(.6,.75,1.)+vec3(1.,.6,.3)*vL)*gl*.75;
      c+=uFlash*(.07+.10*max(n.y,0.)); gl_FragColor=vec4(fogged(c,vW),1.); }`,
  })));

  // Frozen lake
  const lake = reflective(64, 26, `uniform float uT; uniform vec3 uFlash; void main(){ vec2 p=vW.xz; float d=distance(vW,cameraPosition); vec2 q=(vec2(vn(vec2(p.x*2.2,p.y*7.)),vn(vec2(p.x*2.2+9.,p.y*7.)))-.5)*vec2(.018,.06)*vR.w;
      vec3 a=texture2DProj(tDiffuse,vR+vec4(q,0.,0.)).rgb, b=texture2DProj(tDiffuse,vR+vec4(q.x,q.y*2.6,0.,0.)).rgb; vec3 c=min(mix(a,b,.5),vec3(2.6))*mix(.50,.80,smoothstep(1.,12.,d))+vec3(.006,.015,.03);
      float snow=smoothstep(.50,.72,fbm(p*vec2(.30,.75)+3.)); c=mix(c,vec3(.10,.155,.27)+uFlash*.10+a*.12,snow*.55); float cr=smoothstep(.012,.0,abs(fbm(p*.7+9.)-.5))+smoothstep(.008,.0,abs(fbm(p*1.3+2.)-.47)); c+=vec3(.12,.17,.26)*cr*.22*smoothstep(16.,4.,d); gl_FragColor=vec4(c,1.); }`,
    {uT: u.uT, uFlash: u.uFlash}, 1024);
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(0, 0, 15);
  scene.add(lake);

  const bulbs: Bulb[] = [];
  const {geo, chimneys} = buildHouses(bulbs);
  const mat = partsMat(u);
  scene.add(new THREE.Mesh(geo, mat));

  // Pine forest
  const r = rng(19);
  const pine = pineGeometry();
  const mats: THREE.Matrix4[] = [];
  const attr: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const place = (x: number, z: number, s: number, lit: boolean) => {
    const y = ground(x, z) - 0.04;
    mats.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(up, r() * 6.28), new THREE.Vector3(s * (0.88 + r() * 0.2), s, s * (0.88 + r() * 0.2))));
    attr.push(Math.min(1, warmth(x, z) * 0.7 + (lit ? 0.35 : 0)), r());
    if (lit) for (let k = 0; k < 44; k++) {
      const f = Math.pow(k / 44, 0.85); const a = k * 1.05; const q = 0.31 * (1 - f * 0.93) * s;
      bulbs.push({p: new THREE.Vector3(x + Math.cos(a) * q, y + s * (0.15 + f * 0.9), z + Math.sin(a) * q), c: k % 3 ? [1, 0.6, 0.2] : BULBS[(k / 3) % 5 | 0], s: 0.8});
    }
  };
  for (const [x, z, s] of [[-2.25, 2.6, 1.7], [2.75, 1.9, 2.0], [-5.3, 2.6, 1.6], [5.4, 2.5, 1.7], [-8.4, 2.0, 1.9], [8.6, 2.3, 1.7], [0.2, -1.5, 2.3]]) place(x, z, s, true);
  for (let i = 0; i < 9000 && mats.length < 2300; i++) {
    const x = (r() - 0.5) * 96, z = -48 + r() * 68;
    const g = ground(x, z);
    if (g < 0.12 || g > 7.4 || railDist(x, z) < 0.95) continue;
    const inside = Math.hypot(x / RX, (z - CZ) / RZ) < 1;
    if (inside && (r() > 0.16 || HOUSES.some((h) => Math.hypot(h.x - x, h.z - z) < 1.75) || Math.hypot(CHURCH.x - x, CHURCH.z - z) < 2.3 || (Math.abs(x) < 2.3 && z > 1))) continue;
    if (!inside && z > 5 && Math.abs(x) < 17) continue;
    if (noise(x * 0.16 + 2, z * 0.16) < 0.36) continue;
    place(x, z, 1.25 + r() * 1.75, false);
  }
  pine.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(attr), 2));
  const forest = new THREE.InstancedMesh(pine, new THREE.ShaderMaterial({
    uniforms: u, side: THREE.DoubleSide,
    vertexShader: `attribute vec2 aI; varying vec3 vW,vN; varying vec2 vI; varying float vY,vR; uniform float uT; void main(){ vec3 p=position; vY=p.y; vR=length(p.xz); vec4 w=instanceMatrix*vec4(p,1.); w.x+=sin(uT*.9+aI.y*30.)*.02*p.y*p.y; vW=w.xyz; vN=normalize(mat3(instanceMatrix)*normal); vI=aI; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${GLSL}${LIGHT} varying vec3 vW,vN; varying vec2 vI; varying float vY,vR; void main(){ vec3 n=normalize(vN); if(n.y<0.) n=-n; float k=fract((vY-.10)/.148); float ns=vn(vec2(atan(n.x,n.z)*9.+vI.y*50.,vY*46.));
      float snow=smoothstep(.36,.62,ns*.55+.62*fract(vY*6.75+.18)); if(vY<.13) snow=0.; vec3 g=mix(vec3(.018,.085,.062),vec3(.030,.120,.075),vI.y); vec3 l=night(n); vec3 c=mix(g*(l*2.6+vec3(.01)),vec3(.78,.87,1.)*l,snow); c+=mix(g*3.,vec3(1.,.8,.7),snow)*vec3(1.,.48,.16)*vI.x*.42*(1.1-vY*.6); c+=mix(g,vec3(1.),snow)*uFlash*.16; c*=.72+.28*smoothstep(.0,.12,vR); gl_FragColor=vec4(fogged(c,vW),1.); }`,
  }), mats.length);
  mats.forEach((m, i) => forest.setMatrixAt(i, m));
  forest.frustumCulled = false;
  scene.add(forest);

  // Every fairy light and lamp glow in one draw
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute(bulbs.flatMap((b) => b.p.toArray()), 3));
  bg.setAttribute('aC', new THREE.Float32BufferAttribute(bulbs.flatMap((b) => b.c), 3));
  bg.setAttribute('aS', new THREE.Float32BufferAttribute(bulbs.flatMap((b, i) => [b.s, hash(i, 3)]), 2));
  const lights = new THREE.Points(bg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {uT: u.uT, uPx: {value: o.portrait ? 1.25 : 1}},
    vertexShader: `attribute vec3 aC; attribute vec2 aS; uniform float uT,uPx; varying vec3 vC; varying float vB; void main(){ vB=step(2.,aS.x); float tw=mix(.62+.38*sin(uT*(1.4+2.6*aS.y)+aS.y*70.),.92+.08*sin(uT*7.+aS.y*9.),vB); vC=aC*tw*mix(2.6,.75,vB); vec4 mv=viewMatrix*vec4(position,1.); gl_PointSize=clamp(uPx*aS.x*mix(105.,230.,vB)/max(-mv.z,.3),1.5,170.); gl_Position=projectionMatrix*mv; gl_Position.z-=.0006*gl_Position.w; }`,
    fragmentShader: `varying vec3 vC; varying float vB; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=mix(smoothstep(.34,.12,d)+.42*pow(max(0.,1.-d),2.6),pow(max(0.,1.-d),2.4),vB); gl_FragColor=vec4(vC*a,1.); }`,
  }));
  lights.frustumCulled = false;
  scene.add(lights);

  // Soft puffs, reused for chimney smoke and the engine's steam
  const puff = (color: RGB) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({map: glowTexture(), transparent: true, depthWrite: false, color: new THREE.Color(...color)})); scene.add(s); return s; };
  const smoke = chimneys.flatMap((c, i) => Array.from({length: i === 0 ? 14 : 8}, (_, k) => ({s: puff([0.26, 0.31, 0.42]), c, k: k / (i === 0 ? 14 : 8), hero: i === 0, q: hash(i, k)})));
  const steam = Array.from({length: 40}, (_, k) => ({s: puff([0.52, 0.52, 0.6]), k, q: hash(k, 8)}));
  const train = buildTrain().map((g) => { const m = new THREE.Mesh(g, mat); scene.add(m); return m; });
  CARRIAGES.forEach((name, i) => {
    const plate = nameplate(name);
    for (const k of [1, -1]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.197), plate); s.position.set(0, 0.345, k * 0.181); s.rotation.y = k > 0 ? 0 : Math.PI; train[i + 1].add(s); }
  });
  const lampGlow = glow('#ffdca0', 1.1, 0.9);
  scene.add(lampGlow);

  // Santa
  const santa = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.3), new THREE.MeshBasicMaterial({map: sleighTexture(), transparent: true, depthWrite: false, color: new THREE.Color(0.002, 0.004, 0.012)}));
  santa.visible = false;
  scene.add(santa);
  const SN = 260;
  const sd = new THREE.BufferGeometry();
  sd.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SN * 3), 3));
  sd.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(SN), 1));
  const stardust = new THREE.Points(sd, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aA; varying float vA; void main(){ vA=aA; gl_PointSize=2.+4.*aA; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.72,.32)*smoothstep(1.,0.,d)*vA*2.2,1.); }`,
  }));
  stardust.frustumCulled = false;
  scene.add(stardust);

  return {
    scene, u,
    /** trainAt: distance of the engine along the track, relative to the middle of the lakeshore. */
    update: (t: number, trainAt: (t: number) => number) => {
      u.uT.value = t;
      for (const p of smoke) {
        const life = p.hero ? 4.6 : 4; const a = (t / life + p.k + 20) % 1;
        p.s.position.set(p.c.x + a * a * 0.9 + Math.sin(a * 6 + p.q * 6) * 0.07, p.c.y + a * 2.1, p.c.z - a * 0.25);
        p.s.scale.setScalar((p.hero ? 0.3 : 0.24) + a * (p.hero ? 1.25 : 0.95));
        p.s.material.opacity = 0.42 * smooth(0, 0.12, a) * (1 - a) ** 1.3;
      }
      const s0 = (q: number) => LOOP / 4 - trainAt(q);
      train.forEach((m, i) => { const q = rail(s0(t) + (i ? 0.02 + i * 1.06 : 0)); m.position.set(q.x, RAIL_Y + 0.02, q.z); m.rotation.y = q.ry + Math.PI; });
      const nose = rail(s0(t) - 0.52);
      lampGlow.position.set(nose.x, RAIL_Y + 0.44, nose.z);
      const every = 0.085;
      const n = Math.floor(t / every);
      steam.forEach((p, k) => {
        const age = t - (n - k) * every; const q = rail(s0(t - age) - 0.34); const a = age / 3.4;
        p.s.position.set(q.x + p.q * 0.12, RAIL_Y + 0.78 + a * 1.35 + 0.1 * Math.sin(k * 2.1), q.z + (p.q - 0.5) * 0.25);
        p.s.scale.setScalar(0.16 + a * 1.25);
        p.s.material.opacity = 0.42 * smooth(0, 0.05, a) * (1 - a) ** 1.5;
      });
    },
    /** Flies Santa along a path given in world space. size is the sleigh team's length. */
    santa: (t: number, path: (t: number) => THREE.Vector3 | null, size: number, camera: THREE.Camera, tint: RGB = [0.002, 0.004, 0.012]) => {
      santa.material.color.setRGB(...tint);
      const p = path(t);
      santa.visible = stardust.visible = !!p;
      if (!p) return;
      const q = path(t + 0.05) ?? p;
      santa.position.copy(p);
      santa.scale.setScalar(size);
      santa.quaternion.copy(camera.quaternion);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion); const upv = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      const d = q.clone().sub(p);
      santa.rotateZ(Math.atan2(d.dot(upv), d.dot(right)) + 0.05);
      const sp = sd.attributes.position, sa = sd.attributes.aA;
      for (let i = 0; i < SN; i++) {
        const age = (i / SN) * 2.6; const b = path(t - age) ?? p; const j = hash(i, 5), k = hash(i, 9);
        sp.setXYZ(i, b.x - right.x * size * 0.42 + (j - 0.5) * size * 0.16 * (0.4 + age), b.y - size * 0.05 - age * age * size * 0.02 + (k - 0.5) * size * 0.14 * (0.4 + age), b.z);
        sa.setX(i, (1 - age / 2.6) ** 1.5 * (0.35 + 0.65 * Math.abs(Math.sin(t * 9 + i * 7))));
      }
      sp.needsUpdate = sa.needsUpdate = true;
    },
  };
};
