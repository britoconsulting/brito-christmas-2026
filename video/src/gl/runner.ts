import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export type World = {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** Must be a pure function of t (seconds since scene start) so frames render in any order. */
  update: (t: number) => void;
  bloom: {strength: number; radius: number; threshold: number};
  grade?: {exposure?: number; vignette?: number; tint?: [number, number, number]};
};
export type MakeWorld = (o: {renderer: THREE.WebGLRenderer; aspect: number; portrait: boolean}) => World;

const FinalShader = {
  uniforms: {
    tDiffuse: {value: null},
    uExposure: {value: 1},
    uVignette: {value: 0.45},
    uTint: {value: new THREE.Vector3(1, 1, 1)},
    uT: {value: 0},
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uExposure,uVignette,uT; uniform vec3 uTint; varying vec2 vUv;
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec2 c=vUv-.5; vec3 col;
      vec2 ab=c*dot(c,c)*.006;
      col.r=texture2D(tDiffuse,vUv+ab).r; col.g=texture2D(tDiffuse,vUv).g; col.b=texture2D(tDiffuse,vUv-ab).b;
      col*=uExposure*uTint*(1.-uVignette*smoothstep(.18,.85,length(c)*1.25));
      col=max(mix(vec3(dot(col,vec3(.25,.65,.10))),col,1.14),0.);
      col=aces(col);
      col=mix(col*12.92,1.055*pow(max(col,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,col));
      col+=(h(gl_FragCoord.xy+fract(uT)*91.7)-.5)*.018;
      gl_FragColor=vec4(col,1.);
    }`,
};

export const createRunner = (canvas: HTMLCanvasElement, make: MakeWorld, w: number, h: number) => {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'});
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const world = make({renderer, aspect: w / h, portrait: h > w});
  const target = new THREE.WebGLRenderTarget(w, h, {type: THREE.HalfFloatType, samples: 4});
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(world.scene, world.camera));
  const b = world.bloom;
  const bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), b.strength, b.radius, b.threshold);
  composer.addPass(bloom);
  bloom.setSize(w / 2, h / 2); // composer forces full size; quarter-res blur is plenty and far faster
  const final = new ShaderPass(FinalShader);
  final.uniforms.uExposure.value = world.grade?.exposure ?? 1;
  final.uniforms.uVignette.value = world.grade?.vignette ?? 0.45;
  final.uniforms.uTint.value.set(...(world.grade?.tint ?? [1, 1, 1]));
  composer.addPass(final);
  return {
    render: (t: number) => {
      world.update(t);
      final.uniforms.uT.value = t;
      composer.render(0);
    },
    dispose: () => {
      composer.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
};
