import * as THREE from 'three';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import type {MakeWorld} from './runner';
import {studioEnv} from './studio';
import {clamp, easeOutBack, glow, GLSL, lerp, rng, smooth, snowfall, track} from './util';

export const TREE_H = 5.4;
const BASE = 2.05;
/** Scene-local seconds: the comet lands, spirals up, then the star ignites. */
export const TREE_T = {land: 0.7, top: 4.65};
const TURNS = 5.5;

const helix = (u: number, out = new THREE.Vector3()) => {
  const r = BASE * (1 - u) * 1.06 + 0.05;
  const a = u * TURNS * Math.PI * 2 + 0.6;
  return out.set(Math.cos(a) * r, 0.42 + u * (TREE_H - 0.42), Math.sin(a) * r);
};

export const reflective = (w: number, h: number, frag: string, uniforms: Record<string, {value: unknown}>, res: number) =>
  new Reflector(new THREE.PlaneGeometry(w, h), {
    textureWidth: res,
    textureHeight: res,
    multisample: 0,
    shader: {
      name: 'Reflective',
      uniforms: {color: {value: null}, tDiffuse: {value: null}, textureMatrix: {value: null}, ...uniforms},
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vR; varying vec3 vW; void main(){ vR=textureMatrix*vec4(position,1.); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `${GLSL} uniform sampler2D tDiffuse; varying vec4 vR; varying vec3 vW; ${frag}`,
    } as never,
  });

/** Scenes 3 and 4: a comet of light winds into a Christmas tree, which then shares the frame with the message. */
export const makeTree: MakeWorld = ({renderer, aspect, portrait}) => {
  const scene = new THREE.Scene();
  scene.environment = studioEnv(renderer);
  const camera = new THREE.PerspectiveCamera(portrait ? 50 : 36, aspect, 0.05, 200);
  const uT = {value: 0};
  const uGlow = {value: 0};

  scene.add(new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: {uT, uGlow},
    vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `${GLSL} varying vec3 vD; uniform float uT,uGlow; void main(){ vec3 d=normalize(vD); float y=d.y;
      vec3 c=mix(vec3(.018,.045,.085),vec3(.003,.007,.024),smoothstep(-.02,.6,y)); float a=atan(d.x,-d.z);
      float cu=fbm(vec2(a*2.6+uT*.03,uT*.05))*.42+.10; float band=exp(-pow((y-cu)*7.,2.)); float ray=.35+.65*fbm(vec2(a*16.+uT*.12,y*1.5));
      c+=(vec3(.03,.30,.20)*band+vec3(.10,.08,.28)*exp(-pow((y-cu-.13)*7.,2.)))*ray*.75;
      vec2 sp=vec2(a*30.,y*38.); float r=h21(floor(sp)); c+=vec3(.8,.9,1.)*smoothstep(.09,.0,length(fract(sp)-.5))*step(.72,r)*(.3+1.3*pow(h11(r*13.),4.))*smoothstep(.02,.2,y);
      float fx=a*34.; float hz=.035+.02*vn(vec2(a*6.,1.)); for(int i=0;i<2;i++){ float id=floor(fx); float k=1.-abs(fract(fx)-.5)*2.; float saw=.86+.14*step(.5,fract(k*7.)); hz=max(hz,(.035+.075*h11(id+3.))*pow(k,.85)*saw+.03); fx=a*23.+.37; }
      c=mix(c,vec3(.004,.011,.016)+vec3(.012,.008,.004)*uGlow,smoothstep(hz+.004,hz-.004,y)); gl_FragColor=vec4(c,1.); }`,
  })));

  const ice = reflective(80, 80, `uniform float uT,uGlow; void main(){ vec2 p=vW.xz; float r=length(p); float n=fbm(p*1.3); vec2 o=(vec2(vn(p*5.),vn(p*5.+9.))-.5)*.035*vR.w;
      vec3 rf=texture2DProj(tDiffuse,vR+vec4(o,0.,0.)).rgb; float crack=smoothstep(.018,.0,abs(fbm(p*.9+4.)-.5))*.25; float snow=smoothstep(.42,.68,n+r*.018);
      vec3 c=rf*mix(.62,.05,snow)+vec3(.008,.018,.03); c+=vec3(.10,.15,.24)*crack*.3; vec3 lit=vec3(1.,.58,.24)*uGlow*exp(-r*.42)*.55; c+=snow*(vec3(.05,.085,.15)+lit)+lit*.10;
      c=mix(c,vec3(.012,.03,.05),smoothstep(12.,34.,r)); gl_FragColor=vec4(c,1.); }`, {uT, uGlow}, 768);
  ice.rotation.x = -Math.PI / 2;
  scene.add(ice);

  // Needles and fairy lights, revealed as the ribbon passes
  const r = rng(77);
  const N = 46000;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), s = new Float32Array(N * 3);
  const c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const light = i > N * 0.955;
    const u = 1 - Math.sqrt(1 - r() * 0.985);
    const tier = (u * 8.5) % 1; // layered boughs
    const rad = BASE * (1 - u) * (1.0 - 0.34 * tier) * (light ? 1.0 : Math.pow(r(), 0.33));
    const a = r() * 6.2832;
    const droop = 0.16 * (rad / BASE) ** 2;
    pos.set([Math.cos(a) * rad, 0.42 + u * (TREE_H - 0.55) - droop, Math.sin(a) * rad], i * 3);
    if (light) {
      const k = r();
      c.setRGB(...((k < 0.62 ? [1, 0.6, 0.2] : k < 0.8 ? [1, 0.13, 0.1] : k < 0.92 ? [0.35, 0.65, 1] : [1, 0.95, 0.85]) as [number, number, number])).multiplyScalar(2.6);
    } else {
      const k = r();
      if (k < 0.07) c.setRGB(0.4, 0.5, 0.55); // frost
      else c.setRGB(0.035 + 0.06 * r(), 0.19 + 0.22 * r(), 0.1 + 0.08 * r());
      c.multiplyScalar(0.05 + 0.16 * (rad / (BASE * (1 - u) + 0.02)));
    }
    col.set([c.r, c.g, c.b], i * 3);
    s.set([light ? 1 : 0, r(), u], i * 3);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pg.setAttribute('aC', new THREE.BufferAttribute(col, 3));
  pg.setAttribute('aS', new THREE.BufferAttribute(s, 3));
  const uP = {value: 0};
  const uPx = {value: portrait ? 1.0 : 0.82};
  const needles = new THREE.Points(pg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {uT, uP, uPx, uGlow},
    vertexShader: `attribute vec3 aC,aS; uniform float uT,uP,uPx,uGlow; varying vec3 vC; varying float vL; void main(){
      float k=clamp((uP-aS.z*.96)*7.-aS.y*.9,0.,1.); float e=1.-pow(1.-k,3.); vec3 p=position;
      float sw=(1.-e); float a=sw*(2.2+aS.y*2.); p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz*(1.+sw*(.5+1.2*aS.y)); p.y+=sw*(aS.y-.35)*1.5;
      p.x+=sin(uT*.8+p.y*1.3)*.012*p.y; float tw=.5+.5*sin(uT*(1.6+3.*aS.y)+aS.y*80.);
      vec3 fl=vec3(1.,.62,.22)*(1.-e)*1.3; vC=(aC*mix(1.,.25+1.25*tw,aS.x)*(aS.x>.5?1.:(.75+.5*uGlow))+fl*(1.-aS.x)*.8)*smoothstep(0.,.12,k); vL=aS.x;
      vec4 mv=viewMatrix*vec4(p,1.); gl_PointSize=clamp((aS.x>.5?120.:(26.+18.*aS.y))*uPx/max(-mv.z,.4),1.,40.); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vC; varying float vL; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=vL>.5?pow(max(0.,1.-d),2.6)+smoothstep(.32,.18,d)*.7:smoothstep(1.,.2,d)*.62; gl_FragColor=vec4(vC*a,1.); }`,
  }));
  needles.frustumCulled = false;
  scene.add(needles);
  // Solid boughs underneath the light, grown together with the ribbon
  const boughs: THREE.Vector2[] = [];
  const tiers = 9;
  for (let i = 0; i < tiers; i++) {
    const lo = i / tiers;
    const rl = BASE * (1 - lo) * 0.97;
    boughs.push(new THREE.Vector2(rl * 0.5, lo), new THREE.Vector2(rl, lo - 0.022), new THREE.Vector2(rl * 0.8, lo + 0.045), new THREE.Vector2(BASE * (1 - lo - 1 / tiers) * 0.56 + 0.01, lo + 1 / tiers - 0.004));
  }
  const bough = new THREE.LatheGeometry(boughs, 220);
  const tree = new THREE.Mesh(bough, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: {uT, uP, uGlow},
    vertexShader: `${GLSL} varying vec3 vW; varying float vU,vR; uniform float uT; void main(){ vec3 p=position; float a=atan(p.z,p.x); float tier=floor(p.y*9.+.3); float r=length(p.xz);
      float jag=.80+.20*pow(abs(sin(a*(17.-tier)+tier*1.7)),.6)+.10*(vn(vec2(a*30.,tier*7.))-.5); p.xz*=jag; vU=position.y; vR=r/(${BASE}*(1.-position.y)+.03); p.y=.42+p.y*${(TREE_H - 0.5).toFixed(2)}-.12*r*r/${(BASE * BASE).toFixed(2)}; p.x+=sin(uT*.8+p.y*1.3)*.012*p.y; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `${GLSL} varying vec3 vW; varying float vU,vR; uniform float uP,uGlow; void main(){ float a=atan(vW.z,vW.x); float n=vn(vec2(a*70.,vW.y*34.)); if(vU>uP*1.02-.05-n*.06) discard;
      float ne=vn(vec2(a*160.,vW.y*14.)); vec3 c=mix(vec3(.004,.022,.016),vec3(.012,.115,.050),smoothstep(.45,1.,vR)*(.45+.75*ne)); c*=.40+.42*uGlow; c+=vec3(.20,.09,.02)*uGlow*smoothstep(.4,1.,vR)*.14*n;
      c=mix(c,vec3(.20,.27,.36)*(.5+.5*uGlow),smoothstep(.88,1.0,vR)*smoothstep(.55,.8,n)*.6); gl_FragColor=vec4(c,1.); }`,
  }));
  tree.frustumCulled = false;
  scene.add(tree);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1, 0.5, 40), new THREE.MeshBasicMaterial({color: new THREE.Color(0.006, 0.03, 0.02)}));
  scene.add(cap);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.6, 14), new THREE.MeshStandardMaterial({color: '#3a2112', roughness: 0.9}));
  trunk.position.y = 0.25;
  scene.add(trunk);

  // Ribbon of light
  const RN = 5200;
  const ru = new Float32Array(RN * 3);
  for (let i = 0; i < RN; i++) ru.set([i / RN, r(), r()], i * 3);
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.BufferAttribute(ru, 3));
  const ribbon = new THREE.Points(rg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {uT, uP, uPx},
    vertexShader: `uniform float uT,uP,uPx; varying vec3 vC; void main(){ float u=position.x; float r=${BASE}*(1.-u)*1.06+.05; float a=u*${(TURNS * 2 * Math.PI).toFixed(5)}+.6; float age=(uP-u)*3.7;
      vec3 p=vec3(cos(a)*r,.42+u*${(TREE_H - 0.42).toFixed(3)},sin(a)*r); p.y+=(position.y-.5)*.10; vec3 q=vec3(position.y-.5,position.z-.75,fract(position.y*17.)-.5);
      float loose=step(.72,position.z); p+=loose*q*min(max(age,0.),1.6)*vec3(.9,1.1,.9); float fresh=exp(-max(age,0.)*2.2);
      float tw=.6+.4*sin(uT*5.+u*300.+position.y*20.); float al=step(0.,age)*mix(.34*tw+2.2*fresh,fresh*2.4,loose); vC=mix(vec3(1.,.55,.16),vec3(1.,.9,.66),fresh)*al;
      vec4 mv=viewMatrix*vec4(p,1.); gl_PointSize=clamp((26.+44.*fresh)*uPx/max(-mv.z,.4),1.,34.); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vC*pow(max(0.,1.-d),1.5),1.); }`,
  }));
  ribbon.frustumCulled = false;
  scene.add(ribbon);

  // Glass baubles
  const balls = 84;
  const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshPhysicalMaterial({metalness: 0.85, roughness: 0.12, clearcoat: 1, envMapIntensity: 1.7}), balls);
  const bp = Array.from({length: balls}, (_, i) => {
    const u = 0.03 + 0.86 * Math.pow((i + 0.5) / balls, 1.25);
    const a = i * 2.39996;
    const rad = BASE * (1 - u) * 0.93 + 0.02;
    inst.setColorAt(i, new THREE.Color(['#c3101f', '#e6a62f', '#f4e6cf', '#0f7a55'][i % 4]));
    return {u, p: new THREE.Vector3(Math.cos(a) * rad, 0.34 + u * (TREE_H - 0.55), Math.sin(a) * rad), s: 0.085 + 0.05 * r()};
  });
  inst.frustumCulled = false;
  scene.add(inst);
  const key = new THREE.DirectionalLight('#ffdca8', 2.2);
  key.position.set(3, 6, 5);
  scene.add(key);

  // Presents
  const gifts = new THREE.Group();
  const giftDefs: [number, number, number, string, string][] = [[-1.5, 1.55, 0.5, '#8f1220', '#f0c063'], [-0.72, 2.05, 0.38, '#0e5a42', '#f3e3c0'], [1.25, 1.75, 0.55, '#d8a23a', '#8f1220'], [0.45, 2.15, 0.32, '#efe3cc', '#b3202c'], [2.05, 0.95, 0.42, '#123a63', '#f0c063'], [-2.15, 0.7, 0.42, '#e7d7b8', '#0e5a42']];
  const giftParts = giftDefs.map(([x, z, k, a, b], i) => {
    const g = new THREE.Group();
    const m1 = new THREE.MeshStandardMaterial({color: a, roughness: 0.5, metalness: 0.15});
    const m2 = new THREE.MeshStandardMaterial({color: b, roughness: 0.25, metalness: 0.7, envMapIntensity: 1.5});
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, px = 0, py = 0, pz = 0, rx = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(px, py, pz); q.rotation.set(rx, 0, rz); g.add(q); };
    add(new THREE.BoxGeometry(1, 0.8, 1), m1, 0, 0.4);
    add(new THREE.BoxGeometry(1.02, 0.82, 0.17), m2, 0, 0.4);
    add(new THREE.BoxGeometry(0.17, 0.82, 1.02), m2, 0, 0.4);
    add(new THREE.TorusGeometry(0.17, 0.045, 10, 24), m2, -0.16, 0.92, 0, 0, 0.5);
    add(new THREE.TorusGeometry(0.17, 0.045, 10, 24), m2, 0.16, 0.92, 0, 0, -0.5);
    g.position.set(x, 0, z);
    g.rotation.y = i * 1.3;
    gifts.add(g);
    return {g, k};
  });
  scene.add(gifts);
  const warm = new THREE.PointLight('#ffb35c', 0, 9, 1.3);
  warm.position.set(0, 2.2, 3.4);
  scene.add(warm);

  // Star topper
  const ss = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 + Math.PI / 2; const q = i % 2 ? 0.155 : 0.38; i ? ss.lineTo(Math.cos(a) * q, Math.sin(a) * q) : ss.moveTo(Math.cos(a) * q, Math.sin(a) * q); }
  const sg = new THREE.ExtrudeGeometry(ss, {depth: 0.02, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: 2});
  sg.center();
  const starMat = new THREE.MeshStandardMaterial({color: '#ffcf6b', metalness: 0.9, roughness: 0.25, emissive: '#ffb640', emissiveIntensity: 0, envMapIntensity: 2});
  const star = new THREE.Mesh(sg, starMat);
  star.position.y = TREE_H + 0.18;
  scene.add(star);
  const halo = glow('#ffd894', 1, 1);
  halo.position.copy(star.position);
  scene.add(halo);
  const rays = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: {uT, uA: {value: 0}},
    vertexShader: `varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `${GLSL} varying vec2 vU; uniform float uT,uA; void main(){ float d=length(vU); float a=atan(vU.y,vU.x); float k=pow(vn(vec2(a*5.+uT*.25,1.))*.5+vn(vec2(-a*9.+uT*.3,7.))*.5,3.)*1.6; float sp=exp(-abs(vU.x)*70.)*exp(-abs(vU.y)*3.4)+exp(-abs(vU.y)*70.)*exp(-abs(vU.x)*3.4);
      gl_FragColor=vec4(vec3(1.,.72,.34)*(k*exp(-d*4.2)*.8+sp*.8)*smoothstep(1.,.55,d)*uA,1.); }`,
  }));
  rays.position.copy(star.position);
  scene.add(rays);

  const comet = glow('#ffe2a8', 1, 1);
  scene.add(comet);
  const snow = snowfall(1500, 13, 13, 12, 0.8);
  scene.add(snow);

  const m4 = new THREE.Matrix4();
  const q0 = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const look = new THREE.Vector3();
  const from = new THREE.Vector3(-3.4, 9.5, -2);

  return {
    scene, camera,
    bloom: {strength: 0.4, radius: 0.6, threshold: 0.9},
    grade: {exposure: 1.2, vignette: 0.5},
    update: (t) => {
      uT.value = t;
      (snow.material as THREE.ShaderMaterial).uniforms.uT.value = t;
      const p = clamp((t - TREE_T.land) / (TREE_T.top - TREE_T.land));
      const P = p < 1 ? lerp(p, p * p * (3 - 2 * p), 0.5) : 1 + (t - TREE_T.top) * 0.3;
      uP.value = t < TREE_T.land ? -0.01 : P;
      uGlow.value = 0.65 * smooth(0, 1, p) + 0.5 * smooth(0, 0.2, t - TREE_T.top);
      if (t < TREE_T.land) comet.position.lerpVectors(from, helix(0, v), Math.pow(clamp(t / TREE_T.land), 1.5));
      else helix(Math.min(1, P), comet.position);
      comet.scale.setScalar(1.05 + 0.15 * Math.sin(t * 30));
      comet.material.color.set('#ffdf9f').multiplyScalar(2.2 * (1 - smooth(0, 0.35, t - TREE_T.top)));
      bp.forEach((b, i) => {
        const k = clamp((P - b.u - 0.06) * 6);
        const sc = k <= 0 ? 0.0001 : b.s * easeOutBack(k);
        inst.setMatrixAt(i, m4.compose(b.p, q0, v2.setScalar(sc)));
      });
      inst.instanceMatrix.needsUpdate = true;
      giftParts.forEach(({g, k}, i) => {
        const e = clamp((t - 2.6 - i * 0.2) / 0.55);
        g.scale.setScalar(Math.max(0.0001, k * easeOutBack(e)));
        g.position.y = (1 - e) * 1.4 * (e > 0 ? 1 : 0);
      });
      const ch = clamp(P - 0.05);
      cap.visible = p < 1 && ch > 0;
      cap.position.y = 0.42 + ch * (TREE_H - 0.5) - 0.16;
      cap.scale.set(BASE * (1 - ch) * 0.8 + 0.001, 1 - ch * 0.6, BASE * (1 - ch) * 0.8 + 0.001);
      trunk.scale.y = Math.max(0.0001, smooth(0, 0.2, P));
      warm.intensity = uGlow.value * 14;
      const st = t - TREE_T.top;
      const on = smooth(-0.12, 0.12, st);
      const pop = st < -0.12 ? 0.0001 : easeOutBack(clamp((st + 0.12) / 0.5));
      star.scale.setScalar(Math.max(0.0001, pop));
      star.rotation.y = t * 0.7;
      starMat.emissiveIntensity = on * (1.1 + 2.4 * Math.exp(-Math.max(0, st) * 2.5));
      halo.scale.setScalar(0.01 + on * (2.6 + 5 * Math.exp(-Math.max(0, st) * 3)));
      halo.material.color.set('#ffcd7d').multiplyScalar(on * 0.9);
      (rays.material as THREE.ShaderMaterial).uniforms.uA.value = on * (0.55 + 0.9 * Math.exp(-Math.max(0, st) * 2.2));

      const ang = track([[0, 1.05], [TREE_T.top, 1.85], [7.4, 1.72], [15.8, 1.42]], t);
      const rad = track([[0, 4.6], [2.2, 6.6], [TREE_T.top, 9.4], [7.6, portrait ? 16 : 12.2], [15.8, portrait ? 15 : 11.2]], t) * (portrait ? 1.02 : 1);
      camera.position.set(Math.cos(ang) * rad, track([[0, 0.75], [2.2, 1.7], [TREE_T.top, 3.6], [7.6, 2.5], [15.8, 2.2]], t), Math.sin(ang) * rad);
      look.set(0, track([[0, 1.0], [2.2, 2.3], [TREE_T.top, 3.5], [7.6, 2.9], [15.8, 2.95]], t), 0);
      camera.lookAt(look);
      // Slide the tree aside to make room for the message
      const m = smooth(6.0, 8.2, t);
      const fw = 1000 * aspect;
      camera.setViewOffset(fw, 1000, portrait ? 0 : -0.235 * fw * m, portrait ? -235 * m : 0, fw, 1000);
      rays.lookAt(camera.position);
    },
  };
};
