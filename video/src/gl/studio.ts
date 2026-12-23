import * as THREE from 'three';

/** Small warm light-box environment, so gold and glass have something to reflect. */
export const studioEnv = (renderer: THREE.WebGLRenderer) => {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0.012, 0.018, 0.028);
  const box = (x: number, y: number, z: number, w: number, h: number, c: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(...c), side: THREE.DoubleSide}));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  box(0, 9, 3, 7, 3, [9, 7.4, 5.2]);
  box(-9, 3, 4, 2, 7, [6, 3.6, 1.7]);
  box(9, 1, 5, 1.6, 7, [2, 3, 5.4]);
  box(3, -8, 5, 6, 2, [1.6, 0.8, 0.4]);
  for (let i = 0; i < 14; i++) {
    const a = i * 2.399;
    box(Math.cos(a) * 8, Math.sin(a * 1.7) * 6, 6 + Math.sin(a) * 3, 0.5, 0.5, i % 3 ? [12, 7, 2.6] : [10, 2.2, 1.4]);
  }
  const pm = new THREE.PMREMGenerator(renderer);
  const t = pm.fromScene(s, 0.02).texture;
  pm.dispose();
  return t;
};
