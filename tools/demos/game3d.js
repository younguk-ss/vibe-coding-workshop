import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { k, on, clamp, mix, $ } from './kit.js';

/* 화산섬 탐험: 실제 Three.js 장면. 낮은 해, 부드러운 그림자, 틈새 그늘(GTAO), 빛 번짐까지 넣는다 */
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const R = 11.5, A0 = 2.45, W = .30; // 달리는 길의 반지름, 출발 각도, 1초에 도는 각도
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1; };
const fbm = (x, y) => noise(x, y) * .6 + noise(x * 2.1 + 5, y * 2.1) * .28 + noise(x * 4.3, y * 4.3 + 9) * .12;
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function height(x, z) {
  const r = Math.hypot(x, z), edge = 17.5 + fbm(x * .12 + 3, z * .12) * 3.2;
  let h = mix(-2.6, .75, sm(edge + 2.6, edge - 2.4, r));
  h += sm(edge, edge - 6, r) * (fbm(x * .22, z * .22) * .75 + .15);
  const cone = 7.6 * Math.exp(-((r / 4.6) ** 1.55)); h += cone * (1 + fbm(x * .6, z * .6) * .16);
  if (r < 1.55) h -= (1.55 - r) * 1.7;                          // 분화구
  const path = 1 - sm(.7, 1.7, Math.abs(r - R)); return mix(h, .92 + fbm(x * .1, z * .1) * .22, path);
}
const flat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .82, flatShading: true, ...o });
const shade = m => { m.castShadow = m.receiveShadow = true; return m; };
const at = a => new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R);

let S;
async function init(el) {
  const cv = $(el, 'canvas'), g = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
  const w = 640, h = 400; g.setPixelRatio(2.4); g.setSize(w, h, false); g.shadowMap.enabled = true; g.shadowMap.type = THREE.PCFSoftShadowMap; g.toneMapping = THREE.ACESFilmicToneMapping; g.toneMappingExposure = .62;
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(46, w / h, .1, 400);
  const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(61), THREE.MathUtils.degToRad(-62));
  const sky = new Sky(); sky.scale.setScalar(1000); Object.assign(sky.material.uniforms.turbidity, { value: 3 }); sky.material.uniforms.rayleigh.value = 1.1; sky.material.uniforms.mieCoefficient.value = .004; sky.material.uniforms.mieDirectionalG.value = .85; sky.material.uniforms.sunPosition.value.copy(sunDir);
  const pm = new THREE.PMREMGenerator(g), ss = new THREE.Scene(); ss.add(sky); sc.environment = pm.fromScene(ss, 0, .1, 2000).texture; sc.environmentIntensity = .42;
  /* 하늘은 부드러운 그러데이션으로 */
  const dome = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 p;uniform vec3 s;void main(){float y=max(p.y,0.);vec3 c=mix(vec3(1.1,.82,.58),vec3(.24,.62,1.),smoothstep(0.,.32,y));c=mix(c,vec3(.12,.40,.86),smoothstep(.25,.9,y));float d=max(dot(p,s),0.);c+=vec3(1.,.72,.42)*(pow(d,8.)*.35+pow(d,400.)*3.);gl_FragColor=vec4(c*1.25,1.);}`, uniforms: { s: { value: sunDir } } })); sc.add(dome);
  sc.fog = new THREE.Fog(0xF3D9BE, 34, 130);
  const sun = new THREE.DirectionalLight(0xFFE0B0, 6.2); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.radius = 5; sun.position.copy(sunDir).multiplyScalar(45); sc.add(sun, new THREE.HemisphereLight(0xBFE0FF, 0x6E8B4A, 1.5));

  /* 땅: 낮은 폴리곤 면에 높이·경사에 따른 색 */
  let geo = new THREE.CircleGeometry(24, 6).toNonIndexed(); geo = new THREE.PlaneGeometry(52, 52, 150, 150); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + (hash(i, 1) - .5) * .2, z = p.getZ(i) + (hash(i, 2) - .5) * .2; p.setXYZ(i, x, height(x, z), z); }
  geo = geo.toNonIndexed(); geo.computeVertexNormals(); const q = geo.attributes.position, n = geo.attributes.normal, col = new Float32Array(q.count * 3), c = new THREE.Color();
  for (let i = 0; i < q.count; i += 3) {
    const x = (q.getX(i) + q.getX(i + 1) + q.getX(i + 2)) / 3, y = (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3, z = (q.getZ(i) + q.getZ(i + 1) + q.getZ(i + 2)) / 3, r = Math.hypot(x, z), v = (hash(i, 7) - .5) * .05;
    if (y < .28) c.set('#EBD3A0'); else if (r < 5.4 && y > 1.9) c.set(y > 5 ? '#4A3B3C' : '#6B5750').lerp(new THREE.Color('#8A9A54'), clamp((3.1 - y) * .6)); else c.set('#7DB852').lerp(new THREE.Color('#4F9A4B'), clamp(fbm(x * .3, z * .3) + .5));
    if (Math.abs(r - R) < .95 + fbm(x, z) * .3 && y > .28) c.set('#E2BE86'); if (r < 1.25) c.set('#FF6A1F'); c.offsetHSL(0, 0, v);
    for (let j = 0; j < 3; j++) c.toArray(col, (i + j) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); sc.add(shade(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .95 }))));
  const lava = new THREE.Mesh(new THREE.CircleGeometry(1.3, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 1.5, .25) })); lava.rotation.x = -Math.PI / 2; lava.position.y = height(1.2, 0) - .15; sc.add(lava);

  /* 바다: 잔물결, 얕은 곳은 옅은 청록 */
  const wg = new THREE.PlaneGeometry(220, 220, 220, 220); wg.rotateX(-Math.PI / 2); const wp = wg.attributes.position, wc = new Float32Array(wp.count * 3);
  for (let i = 0; i < wp.count; i++) { const d = sm(-2.3, .05, height(wp.getX(i), wp.getZ(i))); c.set('#1473A8').lerp(new THREE.Color('#5FE0D0'), d).toArray(wc, i * 3); }
  wg.setAttribute('color', new THREE.BufferAttribute(wc, 3)); const water = new THREE.Mesh(wg, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .16, metalness: 0, transparent: true, opacity: .86, flatShading: true, clearcoat: 1, clearcoatRoughness: .1 })); water.receiveShadow = true; sc.add(water);

  /* 나무·바위·풀 */
  const trunk = flat('#7A5338'), pine = ['#2F7F4F', '#3B9159', '#256B46'].map(x => flat(x)), leaf = ['#6FB23F', '#8CC63F', '#F2A93B', '#E9793A'].map(x => flat(x)), stone = ['#8C8B90', '#75747C', '#A5A19B'].map(x => flat(x));
  const blob = (r, m, d = 1) => { const b = mergeVertices(new THREE.IcosahedronGeometry(r, d).deleteAttribute('uv').deleteAttribute('normal')), a = b.attributes.position; for (let i = 0; i < a.count; i++) { const s = 1 + (rnd() - .5) * .22; a.setXYZ(i, a.getX(i) * s, a.getY(i) * s * .92, a.getZ(i) * s); } b.computeVertexNormals(); return shade(new THREE.Mesh(b, m)); };
  const tree = big => { const t = new THREE.Group(), tr = shade(new THREE.Mesh(new THREE.CylinderGeometry(.1, .17, 1.1, 7), trunk)); tr.position.y = .5; t.add(tr);
    if (big) for (let i = 0; i < 4; i++) { const m = shade(new THREE.Mesh(new THREE.ConeGeometry(.98 - i * .2, 1.05, 8), pine[i % 3])); m.position.y = 1.1 + i * .58; m.rotation.y = rnd() * 3; t.add(m); }
    else { const m = leaf[Math.floor(rnd() * 4)]; [[0, 1.65, 0, .85], [.5, 1.35, .2, .55], [-.45, 1.4, -.25, .6], [.05, 2.15, .1, .52]].forEach(([x, y, z, r]) => { const b = blob(r, m); b.position.set(x, y, z); t.add(b); }); } return t; };
  const place = (o, x, z, s, sink = .06) => { o.position.set(x, height(x, z) - sink, z); o.scale.setScalar(s); o.rotation.y = rnd() * 6; sc.add(o); };
  for (let i = 0; i < 210; i++) { const a = rnd() * 6.283, r = 5.6 + rnd() * 11, x = Math.cos(a) * r, z = Math.sin(a) * r, y = height(x, z); if (Math.abs(r - R) < 1.9 || y < .5 || (r > R && r < R + 4.6) || (r < R && r > R - 3 && rnd() < .5)) continue; const t = rnd(); if (t < .42) place(tree(true), x, z, .75 + rnd() * .55); else if (t < .74) place(tree(false), x, z, .7 + rnd() * .45); else place(blob(.35 + rnd() * .45, stone[Math.floor(rnd() * 3)], 0), x, z, 1, .1); }
  const tuft = new THREE.InstancedMesh(new THREE.ConeGeometry(.05, .3, 4), flat('#5FA545'), 3200), fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.07, 0), new THREE.MeshStandardMaterial({ roughness: .6, flatShading: true }), 420), M = new THREE.Object3D(); let a1 = 0, a2 = 0;
  for (let i = 0; i < 9000 && a1 < 3200; i++) { const a = rnd() * 6.283, r = 5.4 + rnd() * 12, x = Math.cos(a) * r, z = Math.sin(a) * r, y = height(x, z); if (Math.abs(r - R) < 1.0 || y < .42) continue; M.position.set(x, y + .1, z); M.rotation.set((rnd() - .5) * .5, rnd() * 3, (rnd() - .5) * .5); M.scale.setScalar(.6 + rnd() * .9); M.updateMatrix(); tuft.setMatrixAt(a1++, M.matrix); if (a2 < 420 && i % 9 === 0) { M.position.y = y + .22; M.scale.setScalar(.8 + rnd() * .5); M.updateMatrix(); fl.setMatrixAt(a2, M.matrix); fl.setColorAt(a2++, c.set(['#FFF4F0', '#FF7FA5', '#FFD84D', '#B58CFF'][i % 4])); } }
  tuft.count = a1; fl.count = a2; shade(tuft); shade(fl); sc.add(tuft, fl);
  const clouds = new THREE.Group(), cm = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1, emissive: '#FFE3CC', emissiveIntensity: .25 }); for (let i = 0; i < 16; i++) { const cl = new THREE.Group(); for (let j = 0; j < 5; j++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5 + rnd() * 1.5, 3), cm); b.position.set((j - 2) * 1.9, rnd() * .9, rnd() * 1.4); b.scale.y = .62; cl.add(b); } const a = i / 16 * 6.283 + rnd() * .3, r = 42 + rnd() * 26; cl.position.set(Math.cos(a) * r, 11 + rnd() * 13, Math.sin(a) * r); cl.rotation.y = -a + 1.57; clouds.add(cl); } sc.add(clouds);
  const smoke = [...Array(9)].map(() => { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(.6, 2), new THREE.MeshStandardMaterial({ color: '#D9CFC9', roughness: 1, transparent: true })); sc.add(b); return b; });

  /* 탐험가 */
  const hero = new THREE.Group(), body = new THREE.Group(); hero.add(body); const mat = (cc, r = .6) => new THREE.MeshStandardMaterial({ color: cc, roughness: r }), add = (geom, m, x, y, z, par = body) => { const o = shade(new THREE.Mesh(geom, m)); o.position.set(x, y, z); par.add(o); return o; };
  const skin = mat('#F6C49B'), coat = mat('#F04B32'), pants = mat('#2D4A7C'), shoe = mat('#3A2A24'), bag = mat('#F7B731'), hat = mat('#F2E3BE', .8);
  add(new THREE.CapsuleGeometry(.25, .3, 8, 20), coat, 0, .83, 0); add(new THREE.SphereGeometry(.29, 32, 24), skin, 0, 1.4, .01); add(new THREE.SphereGeometry(.305, 32, 24, 0, 6.3, 0, 1.5), mat('#4A2C1D', .8), 0, 1.42, -.03);
  add(new THREE.CylinderGeometry(.46, .48, .045, 32), hat, 0, 1.56, 0); add(new THREE.CylinderGeometry(.24, .3, .25, 32), hat, 0, 1.68, 0); add(new THREE.CylinderGeometry(.305, .31, .06, 32), coat, 0, 1.6, 0);
  const pack = add(new THREE.BoxGeometry(.42, .46, .24, 4, 4, 4), bag, 0, .92, -.31); add(new THREE.CapsuleGeometry(.09, .3, 6, 14), mat('#5A8F5E'), 0, 1.2, -.33).rotation.z = 1.57;
  [-.1, .1].forEach(x => add(new THREE.SphereGeometry(.032, 12, 12), mat('#22170F', .3), x, 1.4, .275));
  const limb = (x, y, m, len, r, end) => { const g2 = new THREE.Group(); g2.position.set(x, y, 0); const l = add(new THREE.CapsuleGeometry(r, len, 6, 14), m, 0, -len / 2 - r * .4, 0, g2); const e = add(new THREE.SphereGeometry(r * 1.25, 16, 12), end, 0, -len - r * .9, end === shoe ? .05 : 0, g2); if (end === shoe) e.scale.set(1, .8, 1.5); body.add(g2); return g2; };
  const L = [limb(-.13, .62, pants, .32, .1, shoe), limb(.13, .62, pants, .32, .1, shoe)], Ar = [limb(-.33, 1.02, coat, .28, .075, skin), limb(.33, 1.02, coat, .28, .075, skin)]; hero.scale.setScalar(1.12); sc.add(hero);

  /* 찾을 암석: 빛나는 고리 위에 떠 있는 표본 */
  const items = [1.9, 4.6, 7.4].map((tt, i) => { const G = new THREE.Group(), a = A0 + W * tt + .035, P = at(a).multiplyScalar(1.075), y = height(P.x, P.z), rk = blob(.36, new THREE.MeshStandardMaterial({ color: '#3B3842', roughness: .5, flatShading: true, emissive: '#5A2BFF', emissiveIntensity: .25 }), 1); rk.position.y = 1.05; G.add(rk);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.62, .035, 12, 60), new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, 3.4, 3), transparent: true })); ring.rotation.x = Math.PI / 2; ring.position.y = .12; G.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, 3.4, 40, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { o: { value: 1 } }, vertexShader: 'varying float v;void main(){v=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float v;uniform float o;void main(){gl_FragColor=vec4(.25,1.,.88,pow(clamp(1.-v,0.,1.),2.2)*.42*o);}' })); beam.position.y = 1.8; G.add(beam);
    const sp = [...Array(16)].map(() => { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(.075, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 3, 2.6), transparent: true })); s.v = new THREE.Vector3(rnd() - .5, rnd() * .9 + .2, rnd() - .5).normalize().multiplyScalar(1.4 + rnd() * 1.6); G.add(s); return s; });
    G.position.set(P.x, y, P.z); sc.add(G); return { G, rk, ring, beam, sp, tt }; });

  const cp = new EffectComposer(g, new THREE.WebGLRenderTarget(w * 2.4, h * 2.4, { type: THREE.HalfFloatType, samples: 4 })); cp.addPass(new RenderPass(sc, cam)); const ao = new GTAOPass(sc, cam, w, h); ao.updateGtaoMaterial({ radius: .7, distanceExponent: 1.2, thickness: 1.2, scale: 1.35, samples: 16 }); cp.addPass(ao); cp.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), .32, .55, .92)); cp.addPass(new OutputPass()); cp.setPixelRatio(2.4); cp.setSize(w, h);
  S = { sc, cam, cp, hero, body, L, Ar, pack, items, water, wp, clouds, smoke, el };
}
function draw(t, el) {
  const a = A0 + W * t, P = at(a), y = height(P.x, P.z), f = t * 2.35 * Math.PI * 2 * .72, sw = Math.sin(f);
  S.hero.position.set(P.x, y + Math.abs(Math.cos(f)) * .09, P.z); S.hero.rotation.y = -a; S.body.rotation.set(.13, Math.sin(f) * .05, 0);
  S.L[0].rotation.x = sw * .95; S.L[1].rotation.x = -sw * .95; S.Ar[0].rotation.set(-sw * .85, 0, -.18); S.Ar[1].rotation.set(sw * .85, 0, .18); S.pack.rotation.x = Math.abs(sw) * .05;
  /* 카메라: 바깥쪽 뒤에서 따라가며 화산이 함께 보이게 */
  const back = a - .36 - .05 * Math.sin(t * .8), rr = R + 3.5 + Math.sin(t * .6) * .4, C = new THREE.Vector3(Math.cos(back) * rr, y + 2.75 + Math.sin(t * .7) * .15, Math.sin(back) * rr), look = at(a + .16); look.multiplyScalar(.77); S.cam.position.copy(C); S.cam.lookAt(look.x, y + 1.72, look.z);
  for (let i = 0; i < S.wp.count; i++) { const x = S.wp.getX(i), z = S.wp.getZ(i); S.wp.setY(i, -.02 + Math.sin(x * .7 + t * 1.6) * .05 + Math.cos(z * .9 - t * 1.3) * .05 + Math.sin((x + z) * 1.7 + t * 2.2) * .02); } S.wp.needsUpdate = true;
  S.clouds.rotation.y = t * .012; S.smoke.forEach((b, i) => { const q = ((t * .16 + i / 9) % 1); b.position.set(Math.sin(i * 2 + q * 3) * .5 + q * 2.4, 6.9 + q * 5.4, Math.cos(i * 3) * .4); b.scale.setScalar(.5 + q * 2.1); b.material.opacity = Math.sin(q * Math.PI) * .75; });
  S.items.forEach(({ G, rk, ring, beam, sp, tt }) => { const d = t - tt, got = clamp(d / .3); rk.rotation.set(t * .7, t * 1.6, 0); rk.position.y = 1.05 + Math.sin(t * 3) * .1 + got * .9; rk.scale.setScalar(1 - got); ring.scale.setScalar(1 + Math.sin(t * 4) * .05 + clamp(d / .6) * 1.6); ring.material.opacity = 1 - clamp(d / .6); beam.material.uniforms.o.value = 1 - clamp(d / .4); sp.forEach(s => { const e = clamp(d / .8); s.visible = d > 0 && e < 1; s.position.copy(s.v).multiplyScalar(e * .9); s.position.y += 1.1 - e * e * .6; s.scale.setScalar(1 - e); }); });
  S.cp.render();
  const got = t > 1.9 ? 1 : 0, two = t > 4.6 ? 1 : 0; $(el, '.g-n').textContent = 1 + got + two; $(el, '.g-bar i').style.width = (1 + on(t, 1.9, .4) + on(t, 4.6, .4)) * 20 + '%';
  const s = Math.min(on(t, 2.0, .45), 1 - on(t, 4.1, .35, 'in')), cd = $(el, '.g-card'); cd.style.opacity = s; cd.style.transform = `translateY(${(1 - s) * 26}px) scale(${.94 + s * .06})`;
}
export const game3d = { T: 5.6, xf: .5, poster: 2.9, init, draw, html: `<canvas width="1536" height="960"></canvas>
  <div class="g-top"><b>암석 <span class="g-n">1</span> / 5</b><div class="g-bar"><i></i></div></div><div class="g-key"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div>
  <div class="g-card"><i></i><div><b>현무암을 찾았어요!</b><span>용암이 땅 위에서 빨리 식어 생긴 암석</span></div></div>` };
