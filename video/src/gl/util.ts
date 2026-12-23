import * as THREE from 'three';

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (a: number, b: number, x: number) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
export const easeInCubic = (x: number) => x * x * x;
export const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
export const easeOutBack = (x: number) => 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2);

export const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};

/** Smooth (Catmull-Rom) interpolation through [time, value] keys. */
export const track = (keys: [number, number][], t: number) => {
  if (t <= keys[0][0]) return keys[0][1];
  const n = keys.length;
  if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0;
  while (t > keys[i + 1][0]) i++;
  const [t0, v0] = keys[i];
  const [t1, v1] = keys[i + 1];
  const slope = (j: number) => {
    if (j <= 0 || j >= n - 1) return 0;
    return (keys[j + 1][1] - keys[j - 1][1]) / (keys[j + 1][0] - keys[j - 1][0]);
  };
  const d = t1 - t0;
  const u = (t - t0) / d;
  const m0 = slope(i) * d;
  const m1 = slope(i + 1) * d;
  const u2 = u * u;
  const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * v1 + (u3 - u2) * m1;
};

export const GLSL = `
  float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
  float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+7.1; a*=.5; } return s; }
`;

let glowTex: THREE.Texture | null = null;
export const glowTexture = () => {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 20; i++) {
    const d = i / 20;
    g.addColorStop(d, `rgba(255,255,255,${(Math.exp(-d * d * 26) * 0.75 + Math.exp(-d * 5) * 0.25) * (1 - d ** 3)})`);
  }
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return (glowTex = new THREE.CanvasTexture(c));
};

export const glow = (color: THREE.ColorRepresentation, size: number, intensity = 1) => {
  const m = new THREE.SpriteMaterial({map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true});
  m.color.set(color).multiplyScalar(intensity);
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  return s;
};

/** Endless snowfall that wraps around the camera. */
export const snowfall = (count: number, box: number, size: number, seed = 1, speed = 1) => {
  const r = rng(seed);
  const g = new THREE.BufferGeometry();
  const p = new Float32Array(count * 3);
  const s = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    p.set([r() * box, r() * box, r() * box], i * 3);
    s[i] = r();
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {uT: {value: 0}, uBox: {value: box}, uSize: {value: size}, uAlpha: {value: 1}, uSpeed: {value: speed}},
    vertexShader: `attribute float aS; uniform float uT,uBox,uSize,uSpeed; varying float vA;
      void main(){ vec3 q=position; q.y-=uT*(.25+.35*aS)*uSpeed*uBox*.12; q.x+=sin(uT*(.5+aS)+aS*40.)*.05*uBox*.3; q.z+=cos(uT*.6+aS*70.)*.03*uBox*.3;
        q=mod(q-cameraPosition+uBox*.5,uBox)-uBox*.5+cameraPosition;
        vec4 mv=viewMatrix*vec4(q,1.); float d=-mv.z;
        vA=smoothstep(uBox*.5,uBox*.3,length(q-cameraPosition))*smoothstep(.02,.1,d/uBox)*(.35+.65*aS);
        gl_PointSize=clamp(uSize*(.5+aS)/max(d,.05),1.,60.); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying float vA; uniform float uAlpha; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.1,d); gl_FragColor=vec4(vec3(.8,.9,1.)*a*vA*uAlpha*.75,1.); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  return pts;
};
