import * as THREE from 'three';
import type {MakeWorld} from './runner';
import {glow, glowTexture, GLSL, rng, smooth, snowfall, track} from './util';
import {buildVillage} from './village';

/** Scene 2: down through the snow clouds, across the frozen lake and up to the red cottage. t = 0.35..9.55 */
export const makeArrival: MakeWorld = ({aspect, portrait}) => {
  const moon = new THREE.Vector3(portrait ? -0.12 : -0.30, 0.30, -1);
  const v = buildVillage({moon, portrait});
  const {scene} = v;
  const camera = new THREE.PerspectiveCamera(portrait ? 60 : 42, aspect, 0.05, 400);
  const snow = snowfall(2600, 8, 8, 3);
  scene.add(snow);

  const r = rng(8);
  const clouds = Array.from({length: 40}, () => {
    const m = new THREE.SpriteMaterial({map: glowTexture(), color: new THREE.Color(0.30, 0.40, 0.56), transparent: true, depthWrite: false});
    const s = new THREE.Sprite(m);
    s.position.set(-6 + (r() - 0.5) * 34, 9 + r() * 4.5, 14 + r() * 20);
    s.scale.set(9 + r() * 9, 3.6 + r() * 3, 1);
    scene.add(s);
    return {s, a: 0.45 + r() * 0.45};
  });

  // The guiding star over the village; it falls into the next scene
  const star = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {uT: {value: 0}, uA: {value: 1}},
    vertexShader: `varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `${GLSL} varying vec2 vU; uniform float uT,uA; void main(){ float d=length(vU); float s=exp(-abs(vU.x)*46.)*exp(-abs(vU.y)*3.2)+exp(-abs(vU.y)*46.)*exp(-abs(vU.x)*4.); vec2 q=vec2(vU.x+vU.y,vU.x-vU.y)*.7071; s+=.35*(exp(-abs(q.x)*60.)*exp(-abs(q.y)*7.)+exp(-abs(q.y)*60.)*exp(-abs(q.x)*7.)); s+=exp(-d*d*160.)*2.+.10*exp(-d*7.); gl_FragColor=vec4(vec3(1.,.88,.66)*s*smoothstep(1.,.6,d)*uA*(.9+.1*sin(uT*6.)),1.); }`,
  }));
  star.position.set(0.3, 8.6, -9);
  scene.add(star);
  const starGlow = glow('#fff0d4', 1, 1);
  starGlow.position.copy(star.position);
  scene.add(starGlow);

  const m = moon.clone().normalize();
  return {
    scene, camera,
    bloom: {strength: 0.24, radius: 0.55, threshold: 0.95},
    grade: {exposure: 1.3, vignette: 0.5},
    update: (t) => {
      (snow.material as THREE.ShaderMaterial).uniforms.uT.value = t;
      camera.position.set(
        track([[0, -7], [2.3, -10.5], [4.3, -7.2], [6.4, -2.0], [8.0, 0.4], [9.6, 0.9]], t),
        track([[0, 14.5], [2.3, 5.2], [4.3, 1.9], [6.4, 1.35], [8.0, 1.6], [9.6, 2.1]], t),
        track([[0, 34], [2.3, 21], [4.3, 12.2], [6.4, portrait ? 9.2 : 8.2], [8.0, portrait ? 8.4 : 7.4], [9.6, portrait ? 8 : 7]], t),
      );
      camera.up.set(Math.sin(track([[0, 0], [2.8, 0.09], [5, -0.05], [7.4, 0]], t)), 1, 0);
      camera.lookAt(track([[0, -2], [2.3, -3], [4.3, -1.2], [6.4, 0], [9.6, 0.2]], t), track([[0, 3.6], [2.3, 1.7], [4.3, 1.3], [6.4, portrait ? 1.35 : 0.98], [7.1, portrait ? 1.6 : 1.2], [8.2, 2.7], [9.6, 6.6]], t), track([[0, -8], [2.3, -2], [4.3, 0], [6.4, 1], [9.6, -5]], t));
      v.update(t, (q) => (portrait ? -9.5 : -8.1) + (q - 2.6) * 3.1);
      // Santa crosses the moon above the red cottage
      const across = new THREE.Vector3(1, 0, 0);
      v.santa(t, (q) => (q < 3.4 || q > 9.6 ? null : new THREE.Vector3().copy(camera.position).addScaledVector(m, 60).addScaledVector(across, (q - 7.1) * (portrait ? 6 : 8)).add(new THREE.Vector3(0, (q - 7.1) * 1.3 + Math.sin(q * 2) * 0.4, 0))), portrait ? 11 : 13, camera);
      for (const c of clouds) c.s.material.opacity = c.a * smooth(1.5, 6, c.s.position.distanceTo(camera.position));
      const k = smooth(7.9, 9.55, t);
      star.lookAt(camera.position);
      star.scale.setScalar(5 + 9 * k + 16 * k ** 4);
      starGlow.scale.setScalar(1.8 + 3 * k + 22 * k ** 5);
      const sm = star.material as THREE.ShaderMaterial;
      sm.uniforms.uT.value = t;
      sm.uniforms.uA.value = 0.8 + 1.4 * k;
    },
  };
};
