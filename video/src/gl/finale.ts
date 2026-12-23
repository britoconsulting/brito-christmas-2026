import * as THREE from 'three';
import bursts from '../bursts.json';
import type {MakeWorld} from './runner';
import {rng, snowfall, track} from './util';
import {buildVillage} from './village';

type Burst = {t: number; x: number; y: number; z: number; r: number; kind: 'peony' | 'willow' | 'ring' | 'heart'; c: [number, number, number]; c2?: [number, number, number]};
/** Scene-local seconds, on the beat. scripts/score.py reads the same file for its booms. */
export const BURSTS = bursts as Burst[];

const GHOSTS = 9;

const fireworks = (spread: number, lift: number) => {
  const r = rng(31);
  const dir: number[] = [];
  const cen: number[] = [];
  const col: number[] = [];
  const meta: number[] = [];
  const push = (b: Burst, d: number[], c: number[], gravity: number, seed: number) => {
    for (let g = 0; g < GHOSTS; g++) { dir.push(...d); cen.push(b.x * spread, b.y + lift, b.z, b.t); col.push(...c); meta.push(g / GHOSTS, seed, gravity, b.kind === 'willow' ? 3.1 : 2.1); }
  };
  for (const b of BURSTS) {
    const n = b.kind === 'willow' ? 210 : b.kind === 'heart' ? 190 : b.kind === 'ring' ? 110 : 230;
    const tilt = r() * 1.2 - 0.6;
    for (let i = 0; i < n; i++) {
      let d: number[];
      if (b.kind === 'heart') {
        const a = (i / n) * 6.2832;
        const k = b.r / 16;
        d = [16 * Math.sin(a) ** 3 * k, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2) * k, (r() - 0.5) * 0.2];
      } else if (b.kind === 'ring') {
        const a = (i / n) * 6.2832;
        d = [Math.cos(a) * b.r, Math.sin(a) * b.r * Math.cos(1.0 + tilt), Math.sin(a) * b.r * Math.sin(1.0 + tilt)];
      } else {
        const z = r() * 2 - 1, a = r() * 6.2832, q = Math.sqrt(1 - z * z), k = b.r * (i % 3 === 0 ? 0.55 : 0.92 + r() * 0.12);
        d = [Math.cos(a) * q * k, Math.sin(a) * q * k, z * k];
      }
      push(b, d, b.c2 && i % 3 === 0 ? b.c2 : b.c, b.kind === 'willow' ? 0.62 : b.kind === 'heart' ? 0.12 : 0.34, r());
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(dir, 3));
  g.setAttribute('aB', new THREE.Float32BufferAttribute(cen, 4));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aM', new THREE.Float32BufferAttribute(meta, 4));
  const p = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {uT: {value: 0}, uPx: {value: 1}},
    vertexShader: `attribute vec4 aB,aM; attribute vec3 aC; uniform float uT,uPx; varying vec3 vC; void main(){ float t0=uT-aB.w; float t=t0-aM.x*.30*min(1.,t0*1.6); float life=aM.w*(.75+.4*aM.y); float k=t/life;
      vec3 p=aB.xyz+position*(1.-exp(-2.7*max(t,0.)))-vec3(0.,aM.z*t*t*.5,0.);
      float fl=k>.55?.45+.55*step(.35,fract(sin(floor(uT*24.)*12.9+aM.y*311.)*437.5)):1.; float a=step(0.,t)*step(t0,life*1.15)*smoothstep(1.,.45,k)*pow(1.-aM.x,1.7)*fl;
      vC=mix(aC,vec3(1.,.95,.85),exp(-max(t,0.)*7.))*a*3.6; vec4 mv=viewMatrix*vec4(p,1.); gl_PointSize=clamp(uPx*(1.-.55*aM.x)*92./max(-mv.z,1.),1.5,18.); gl_Position=projectionMatrix*mv; if(a<=0.) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vC*(smoothstep(1.,.0,d)),1.); }`,
  }));
  p.frustumCulled = false;

  // Rising rockets
  const RS = 26;
  const rp: number[] = [], rm: number[] = [];
  BURSTS.forEach((b) => { for (let i = 0; i < RS; i++) { rp.push(b.x * spread, b.y + lift, b.z); rm.push(b.t, i / RS); } });
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
  rg.setAttribute('aM', new THREE.Float32BufferAttribute(rm, 2));
  const rockets = new THREE.Points(rg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {uT: {value: 0}, uPx: {value: 1}},
    vertexShader: `attribute vec2 aM; uniform float uT,uPx; varying float vA; void main(){ float t=(uT-aM.x)/.85+1.-aM.y*.22; float e=1.-pow(1.-clamp(t,0.,1.),2.); vec3 p=position; p.y=mix(.4,position.y,e); p.x+=sin(aM.y*20.+uT*30.)*.02;
      vA=step(0.,t)*step(uT,aM.x)*(1.-aM.y); vec4 mv=viewMatrix*vec4(p,1.); gl_PointSize=clamp(uPx*60./max(-mv.z,1.),1.,8.); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.7,.35)*smoothstep(1.,0.,d)*vA*.9,1.); }`,
  }));
  rockets.frustumCulled = false;
  return {p, rockets};
};

/** Scene 5: fireworks over the village, mirrored in the frozen lake, while the train rolls by. */
export const makeFinale: MakeWorld = ({aspect, portrait}) => {
  const v = buildVillage({moon: new THREE.Vector3(-1, 0.12, -0.25), portrait});
  const {scene, u} = v;
  const camera = new THREE.PerspectiveCamera(portrait ? 58 : 40, aspect, 0.05, 400);
  const fw = fireworks(portrait ? 0.55 : 1, portrait ? 1.6 : 0.2);
  scene.add(fw.p, fw.rockets);
  const snow = snowfall(1100, 9, 8, 41, 0.7);
  scene.add(snow);
  return {
    scene, camera,
    bloom: {strength: 0.28, radius: 0.55, threshold: 0.9},
    grade: {exposure: 1.02, vignette: 0.5},
    update: (t) => {
      for (const m of [snow, fw.p, fw.rockets]) (m.material as THREE.ShaderMaterial).uniforms.uT.value = t;
      u.uFlash.value.setRGB(0, 0, 0);
      for (const b of BURSTS) {
        const d = t - b.t;
        if (d > 0 && d < 2.5) { const k = 0.5 * Math.exp(-d * 2.4); u.uFlash.value.r += b.c[0] * k; u.uFlash.value.g += b.c[1] * k; u.uFlash.value.b += b.c[2] * k; }
      }
      camera.position.set(track([[0, -1.7], [7, 0], [14.4, 0.8]], t), track([[0, 1.15], [14.4, 1.35]], t), track([[0, portrait ? 21 : 18.6], [5, portrait ? 19.4 : 17], [14.4, portrait ? 18 : 15.8]], t));
      camera.lookAt(0, portrait ? 4.0 : 2.75, 0);
      v.update(t, (q) => -13 + (q + 0.6) * 1.75);
      v.santa(t, (q) => (q < 3.2 || q > 14.5 ? null : new THREE.Vector3(-17 + (q - 3.2) * 3.3, (portrait ? 6.6 : 5.3) + Math.sin(q * 0.9) * 0.35 + (q - 3.2) * 0.16, -12)), portrait ? 4 : 5, camera, [0.75, 0.46, 0.16]);
    },
  };
};
