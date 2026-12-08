/* =========================================================================
 * 3D Scroll Showcase / app.js
 * 一个 GLB + 滚动叙事 = 一页式的 3D 产品站。
 *
 * 改这里就够：
 *   CONFIG.modelMode   'baked'（单网格烘焙贴图）| 'pbr'（多网格 PBR）
 *   CONFIG.paint       null = 不做换漆；给数组 = 生成像素级重着色色板
 *   CONFIG.keys        6 段镜头关键帧（滚动进度 0 → 1）
 * 其余是已经验证过的机制，不要随手改。
 * ========================================================================= */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import modelUrl from '../model/model.glb';

const CONFIG = {
  modelMode: 'baked',            // 'baked' → 走自发光还原；'pbr' → 走常规 PBR 光照
  // 换漆：只对 baked 模式有效（整张 atlas 像素级重着色）。
  // 第一个色板必须等于模型自带颜色，并用 baked:true 跳过重绘。
  paint: [
    { name: '霞光黄 / SUNRISE YELLOW', color: [1.00, 0.82, 0.06], baked: true },
    { name: '海湾蓝 / BAY BLUE',       color: [0.20, 0.48, 0.88] },
    { name: '雅灰 / ELEGANT GREY',     color: [0.56, 0.58, 0.59] },
    { name: '橄榄绿 / OLIVE GREEN',    color: [0.34, 0.50, 0.27] },
    { name: '极夜黑 / MIDNIGHT BLACK', color: [0.10, 0.11, 0.13] },
  ],
  // 车头朝向：模型在源空间里长边沿 X 轴，车头朝 -X 时写 Math.PI/2
  yawFix: Math.PI / 2,
  emissive: 0.62,                // baked 模式：烘焙光照的还原强度
  keys: [
    // p, theta, phi, dist, fov, lookY, exp, key, rim, fill, bg, accent
    { p: 0.00, theta: 0.70, phi: 0.13, dist: 1.95, fov: 28, lookY: 0.03, exp: 1.08, key: 3.0, rim: 2.5, fill: 1.10, bg: [9, 9, 10],    ac: [255, 208, 58] },
    { p: 0.20, theta: 1.52, phi: 0.10, dist: 2.30, fov: 29, lookY: 0.02, exp: 1.08, key: 3.0, rim: 2.4, fill: 1.30, bg: [12, 11, 10],  ac: [255, 208, 96] },
    { p: 0.40, theta: 0.34, phi: -0.03, dist: 2.22, fov: 27, lookY: 0.03, exp: 1.00, key: 3.6, rim: 4.2, fill: 0.80, bg: [17, 11, 7],   ac: [255, 154, 44] },
    { p: 0.60, theta: 0.02, phi: 0.07, dist: 1.82, fov: 26, lookY: 0.03, exp: 0.98, key: 2.2, rim: 2.2, fill: 1.90, bg: [7, 10, 18],   ac: [128, 180, 255] },
    { p: 0.80, theta: -1.32, phi: 0.13, dist: 2.24, fov: 29, lookY: 0.02, exp: 1.08, key: 3.1, rim: 2.0, fill: 1.25, bg: [11, 11, 12], ac: [214, 222, 210] },
    // 结束段：dist 拉远 + lookY 抬到 0.70，车只露出上半个身子，被底部 ticker 切掉。
    // 这样居中文案、CTA、免责声明全部落在纯黑背景上，车不压任何文字。
    { p: 1.00, theta: -2.32, phi: 0.16, dist: 3.20, fov: 31, lookY: 0.70, exp: 1.08, key: 3.2, rim: 3.6, fill: 1.15, bg: [9, 9, 10],    ac: [255, 216, 77] },
  ],
};

/* ---------- renderer ---------- */
const canvas = document.getElementById('stage');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);

/* ---------- 黑棚环境：程序化 equirect + PMREM ----------
 * 不要用 RoomEnvironment：它会让浅色车漆发白发紫，玻璃变成乳白玻璃。
 * 这里只有顶部一条长柔光箱 + 两侧弱光 + 地面反弹，其余全黑，
 * 所以车漆的反射条带干净，暗部不会被提亮。
 */
function studioEnv() {
  const W = 1024, H = 512;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#07080a'; x.fillRect(0, 0, W, H);
  const blob = (cx, cy, rx, ry, rgb, a) => {
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(0.42, `rgba(${rgb},${a * 0.62})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    x.save(); x.translate(cx, cy); x.scale(rx, ry);
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, Math.PI * 2); x.fill(); x.restore();
  };
  blob(250, 20, 210, 48, '255,250,240', 0.92);   // 顶部柔光箱，左
  blob(512, 12, 300, 44, '255,255,255', 1.00);   // 顶部柔光箱，中
  blob(772, 20, 210, 48, '255,250,240', 0.92);   // 顶部柔光箱，右
  blob(120, 200, 58, 150, '226,222,214', 0.20);  // 左侧板
  blob(910, 200, 58, 150, '226,222,214', 0.16);  // 右侧板
  blob(512, 400, 430, 105, '96,90,80', 0.13);    // 地面反弹
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const gen = new THREE.PMREMGenerator(renderer);
  const env = gen.fromEquirectangular(tex).texture;
  tex.dispose(); gen.dispose();
  return env;
}
scene.environment = studioEnv();

const hemi = new THREE.HemisphereLight(0xdfe8f5, 0x08080a, 0.20);
const key = new THREE.DirectionalLight(0xffffff, 1.9);
key.position.set(2.2, 3.6, 2.6);
const rim = new THREE.DirectionalLight(0xffdcae, 1.6);
rim.position.set(-2.8, 1.2, -3.0);
const fill = new THREE.DirectionalLight(0xe6e8ea, 0.45);
fill.position.set(-3.2, 1.8, 2.4);
scene.add(hemi, key, rim, fill);

/* ---------- 接触阴影：一张径向渐变贴图的平面 ----------
 * 比真实 shadowMap 便宜、可控、不会出现噪声。
 * 长宽比在模型加载后按车身宽长比缩放。
 */
function shadowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 8, 128, 128, 126);
  g.addColorStop(0, 'rgba(0,0,0,.72)'); g.addColorStop(.45, 'rgba(0,0,0,.34)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(0.70, 1.08),
  new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, opacity: .85 })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = 0.003;
scene.add(shadow);

/* ---------- 模型 ---------- */
const carRoot = new THREE.Group();    // 只负责朝向 + 归一化缩放
const carPivot = new THREE.Group();   // 只负责呼吸动画
carRoot.rotation.y = CONFIG.yawFix;
carRoot.add(carPivot);
scene.add(carRoot);

let bodyMat = null;
let baseImage = null;
let ready = false;

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
loader.load(modelUrl, (gltf) => {
  const root = gltf.scene;
  root.updateMatrixWorld(true);

  root.traverse(o => {
    if (!o.isMesh) return;
    if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
    o.material = o.material.clone();
    const mat = o.material;
    mat.side = THREE.DoubleSide;
    mat.envMapIntensity = 0.95;

    if (CONFIG.modelMode === 'baked') {
      /* 烘焙贴图里已经有完整光照/AO/高光，不能再让实时灯去"照亮"它，
         否则贴图高光和实时高光打架，整台车发灰发雾。 */
      mat.metalness = 0.10;
      mat.roughness = 0.52;
      mat.color.set(0xffffff);
      if (mat.map) {
        mat.emissiveMap = mat.map;
        mat.emissive = new THREE.Color(0xffffff);
        mat.emissiveIntensity = CONFIG.emissive;
      }
      bodyMat = mat;
      baseImage = mat.map ? mat.map.image : null;
      if (mat.map) {
        mat.map.flipY = false;
        mat.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      }
    } else {
      /* 常规 PBR：占位色清洗 + 语义化材质。
         Babylon / 转换器常留下 #00FFFF、#FF0000 的占位色，会显现成青色描边。 */
      const n = o.name || '';
      if (mat.map) { mat.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); }
      if (/logofont/i.test(n)) { mat.color.set(0xd9dde2); mat.metalness = 0.92; mat.roughness = 0.28; }
      else if (/logo/i.test(n)) { mat.color.set(0x0d0f12); mat.metalness = 0.4; mat.roughness = 0.5; }
      else if (/flankmesh|wheelhouse|scuffplate|spoiler|bonnet_3_2_cfrp/i.test(n)) { mat.color.set(0x0c0d0f); mat.metalness = 0.15; mat.roughness = 0.82; }
      if (!mat.map && /carPaint/i.test(n)) { mat.metalness = 0.18; mat.roughness = 0.30; }
      if (mat.emissive && mat.emissive.getHex() === 0x2b2b2b) mat.emissive.setHex(0x000000);
    }
  });

  /* 归一化：包围盒最长轴 → 1 世界单位，底部落到 y = 0 */
  const box = new THREE.Box3();
  root.traverse(o => { if (o.isMesh) box.expandByObject(o); });
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  root.position.sub(center);
  root.position.y -= size.y / 2;
  carPivot.add(root);

  carRoot.scale.setScalar(1 / size.x);          // 源空间长边在 X 上
  const w = size.z / size.x;
  shadow.scale.set(w / 0.70, 1.0, 1);

  window.__info = { size: size.toArray(), mode: CONFIG.modelMode, hasMap: !!baseImage };
  ready = true;
  if (CONFIG.modelMode === 'baked' && CONFIG.paint) applyPaint(0, true);
  setTimeout(() => {
    document.body.classList.add('loaded');
    loadbar.style.width = '100%';
    window.__ready = true;
  }, 260);
}, undefined, (err) => {
  console.error('model load failed', err);
  document.body.classList.add('loaded');
  window.__ready = true;
  window.__loadError = String(err);
});

/* ---------- 换漆：在烘焙 atlas 上做像素级重着色 ----------
 * 只能靠颜色特征找车漆：车漆是 atlas 里唯一「强暖色 + 有饱和度 + 中高亮度」的区域。
 * 玻璃/轮胎/灯组/内饰不满足这三个条件，所以不会被染上。
 * 换色时保留原有明暗（k 由亮度决定），所以高光和阴影还在。
 * 换 map 必须同时换 emissiveMap，否则新漆下面会透出旧漆。
 */
const paintCache = new Map();
let currentPaint = 0;

function smoothstep(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

function makePaintTexture(src, rgb, res) {
  const c = document.createElement('canvas'); c.width = c.height = res;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(src, 0, 0, res, res);
  const img = ctx.getImageData(0, 0, res, res);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const lum = (0.30 * r + 0.59 * g + 0.11 * b) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const sat = mx ? (mx - mn) / mx : 0;
    const warm = (r + g) * 0.5 - b;
    const mask = smoothstep(14, 58, warm) * smoothstep(0.18, 0.42, sat) * smoothstep(0.08, 0.26, lum);
    if (mask > 0.004) {
      const k = Math.min(1.35, 0.26 + 1.10 * lum);
      d[i]     = r * (1 - mask) + Math.min(255, rgb[0] * 255 * k) * mask;
      d[i + 1] = g * (1 - mask) + Math.min(255, rgb[1] * 255 * k) * mask;
      d[i + 2] = b * (1 - mask) + Math.min(255, rgb[2] * 255 * k) * mask;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

function applyPaint(index, force = false) {
  currentPaint = index;
  const nameEl = document.getElementById('paint-name');
  if (nameEl && CONFIG.paint[index]) nameEl.textContent = CONFIG.paint[index].name;
  document.querySelectorAll('.swatch').forEach(b => b.classList.toggle('active', +b.dataset.paint === index));
  if (!bodyMat || !baseImage || !CONFIG.paint) return;
  const def = CONFIG.paint[index];

  if (def.baked) {                       // 原色：直接用原始 atlas
    bodyMat.map = new THREE.Texture(baseImage);
    bodyMat.map.flipY = false;
    bodyMat.map.colorSpace = THREE.SRGBColorSpace;
    bodyMat.map.needsUpdate = true;
    bodyMat.emissiveMap = bodyMat.map;
    bodyMat.needsUpdate = true;
    return;
  }
  if (!paintCache.has(index)) paintCache.set(index, makePaintTexture(baseImage, def.color, 2048));
  bodyMat.map = paintCache.get(index);
  bodyMat.emissiveMap = bodyMat.map;
  bodyMat.needsUpdate = true;
}

document.querySelectorAll('.swatch').forEach(btn => {
  btn.addEventListener('click', () => applyPaint(+btn.dataset.paint));
});

/* ---------- 滚动编排：6 组关键帧之间插值 ---------- */
const keys = CONFIG.keys;
window.__keys = keys;          // 调试用：运行时 __keys[5].lookY = 1.0 立刻看效果
window.__config = CONFIG;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
function keysAt(p) {
  let i = 0;
  while (i < keys.length - 2 && p > keys[i + 1].p) i++;
  const a = keys[i], b = keys[i + 1];
  const t = ease(Math.min(1, Math.max(0, (p - a.p) / (b.p - a.p))));
  const out = {};
  ['theta', 'phi', 'dist', 'fov', 'lookY', 'exp', 'key', 'rim', 'fill'].forEach(k => out[k] = lerp(a[k], b[k], t));
  ['bg', 'ac'].forEach(k => out[k] = a[k].map((v, n) => Math.round(lerp(v, b[k][n], t))));
  return out;
}

let scrollT = 0, scrollC = 0;
function onScroll() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  scrollT = Math.min(1, Math.max(0, window.scrollY / max));
}
window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', onScroll);
onScroll();

/* ---------- 指针：视差 + 拖拽绕车 ---------- */
let px = 0, py = 0, tx = 0, ty = 0, lastMove = 0;
let dragging = false, dragX = 0, dragY = 0, userTheta = 0, userPhi = 0, lastX = 0, lastY = 0;
window.addEventListener('pointermove', e => {
  tx = (e.clientX / window.innerWidth) * 2 - 1;
  ty = (e.clientY / window.innerHeight) * 2 - 1;
  lastMove = performance.now();
  if (dragging) {
    dragX = Math.max(-1.2, Math.min(1.2, dragX + (e.clientX - lastX) * 0.005));
    dragY = Math.max(-0.35, Math.min(0.35, dragY + (e.clientY - lastY) * 0.003));
    lastX = e.clientX; lastY = e.clientY;
  }
}, { passive: true });
canvas.addEventListener('pointerdown', e => {
  dragging = true; lastX = e.clientX; lastY = e.clientY;
  canvas.setPointerCapture?.(e.pointerId);
  document.body.classList.add('dragging');
});
window.addEventListener('pointerup', () => { dragging = false; document.body.classList.remove('dragging'); });
window.addEventListener('pointercancel', () => { dragging = false; document.body.classList.remove('dragging'); });

/* ---------- 段落入场 / 导航 ---------- */
const panels = [...document.querySelectorAll('.panel')];
const io = new IntersectionObserver(entries => {
  entries.forEach(en => { if (en.isIntersecting) en.target.classList.add('in'); });
}, { threshold: 0.28 });
panels.forEach(p => io.observe(p));
if (panels[0]) panels[0].classList.add('in');

const railBtns = [...document.querySelectorAll('.rail button')];
const navLinks = [...document.querySelectorAll('[data-nav]')];
document.querySelectorAll('[data-goto]').forEach(el => {
  el.addEventListener('click', () => {
    const t = document.getElementById('s' + el.dataset.goto);
    if (t) t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  });
});

let counted = false;
function runCounter() {
  if (counted) return; counted = true;
  const el = document.getElementById('stat-num');
  if (!el) return;
  const target = +(el.dataset.to || 2.78);
  const t0 = performance.now();
  const step = now => {
    const t = Math.min(1, (now - t0) / 1300);
    el.textContent = (target * (1 - Math.pow(1 - t, 3))).toFixed(2);
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
const s2 = document.getElementById('s2');
if (s2) new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) runCounter(); }, { threshold: .45 }).observe(s2);

/* ---------- 竖屏补偿 ---------- */
function fitScale() {
  const a = window.innerWidth / window.innerHeight;
  return Math.max(1, 0.72 / a);
}

/* ---------- 渲染循环 ---------- */
const cur = { theta: keys[0].theta, phi: keys[0].phi, dist: keys[0].dist, fov: keys[0].fov, lookY: 0, exp: 1.05, key: 2.5, rim: 3, fill: 1.15 };
const cBg = keys[0].bg.slice(), cAc = keys[0].ac.slice();
const tmpColor = new THREE.Color();
const lookTarget = new THREE.Vector3();
const progressEl = document.getElementById('progress');
const tintEl = document.getElementById('tint');
const loadbar = document.getElementById('loadbar');
let prev = performance.now();
const start = prev;
let hidden = false;
document.addEventListener('visibilitychange', () => { hidden = document.hidden; if (!hidden) prev = performance.now(); });

function frame(now) {
  requestAnimationFrame(frame);
  if (hidden) return;
  const dt = Math.min(64, now - prev); prev = now;
  const t = (now - start) / 1000;

  if (now - lastMove > 3000) { tx *= 0.985; ty *= 0.985; }
  const k = 1 - Math.pow(0.0015, dt / 1000);
  px += (tx - px) * k; py += (ty - py) * k;
  scrollC += (scrollT - scrollC) * (1 - Math.pow(0.006, dt / 1000));
  if (!dragging) {
    const decay = 1 - Math.pow(0.35, dt / 1000);
    userTheta += (dragX - userTheta) * 0.001 * dt / 16;
    userPhi += (dragY - userPhi) * 0.001 * dt / 16;
    dragX *= (1 - decay * 0.35); dragY *= (1 - decay * 0.35);
  } else {
    userTheta += (dragX - userTheta) * 0.12;
    userPhi += (dragY - userPhi) * 0.12;
  }

  const target = keysAt(scrollC);
  const f = 1 - Math.pow(0.00005, dt / 1000);
  ['theta', 'phi', 'dist', 'fov', 'lookY', 'exp', 'key', 'rim', 'fill'].forEach(n => cur[n] += (target[n] - cur[n]) * f);
  for (let i = 0; i < 3; i++) {
    cBg[i] += (target.bg[i] - cBg[i]) * f;
    cAc[i] += (target.ac[i] - cAc[i]) * f;
  }

  const w = window.innerWidth, h = window.innerHeight;
  if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
  }

  const portrait = w / h < 0.85;
  const fs = fitScale();
  const idle = reduce ? 0 : Math.sin(t * 0.28) * 0.035 * (1 - scrollC * 0.6);
  const theta = cur.theta + userTheta + px * (portrait ? 0.035 : 0.07) + idle;
  const phi = Math.max(-0.25, Math.min(0.45, cur.phi + userPhi - py * (portrait ? 0.02 : 0.045)));
  /* 竖屏补偿必须在首屏最强、随滚动衰减，否则第 2 段之后车会被推得太远 */
  // 首屏 1.60× 保住"在场感"，进入正文后 1.48×：竖屏文案整幅宽度，车必须缩小才不压字
  const pDist = portrait
    ? (1.20 + 0.40 * Math.max(0, 1 - scrollC / 0.12) + 0.28 * Math.min(1, Math.max(0, (scrollC - 0.10) / 0.10)))
    : 1;
  const dist = cur.dist * fs * pDist;
  camera.fov = Math.min(46, cur.fov + (portrait ? 5 : 0));
  camera.updateProjectionMatrix();

  const cp = Math.cos(phi);
  // 竖屏把车整体抬高，给底部对齐的文案让位；最后一段再多抬一档，避开居中的标题
  const pOff = portrait ? 0.64 + 0.10 * Math.max(0, Math.min(1, (scrollC - 0.85) / 0.15)) : 0;
  const lookY = cur.lookY - pOff;
  camera.position.set(Math.sin(theta) * cp * dist, Math.sin(phi) * dist + lookY, Math.cos(theta) * cp * dist);

  /* 桌面端把车推到画面右侧，给左侧文案让出安全区；结尾段收回居中 */
  const shift = w > 900 ? 0.26 * (1 - Math.max(0, (scrollC - 0.88) / 0.12)) : 0;
  lookTarget.set(-Math.cos(theta) * shift, lookY, Math.sin(theta) * shift);
  camera.lookAt(lookTarget);

  renderer.toneMappingExposure = cur.exp * 0.92;
  key.intensity = cur.key * 0.55;
  rim.intensity = cur.rim * 0.50;
  fill.intensity = cur.fill * 0.22;
  rim.color.copy(tmpColor.setRGB(cAc[0] / 255, cAc[1] / 255, cAc[2] / 255, THREE.SRGBColorSpace));
  document.body.style.background = `rgb(${cBg.map(Math.round).join(',')})`;
  if (tintEl) tintEl.style.background = `radial-gradient(ellipse 70% 60% at 66% 52%, rgba(${cAc.map(Math.round).join(',')},.045), transparent 72%)`;

  if (ready) {
    carPivot.rotation.y = reduce ? 0 : Math.sin(t * 0.55) * 0.012;
    carPivot.position.y = reduce ? 0 : Math.sin(t * 0.9) * 0.002;
  }
  shadow.material.opacity = 0.85 * (1 - Math.min(.45, Math.max(0, phi) * 0.7));

  if (progressEl) progressEl.style.width = (scrollT * 100).toFixed(2) + '%';
  const idx = Math.min(5, Math.max(0, Math.round(scrollT * 5)));
  railBtns.forEach((b, i) => b.classList.toggle('active', i === idx));
  navLinks.forEach(a => a.classList.toggle('active', +a.dataset.nav === idx));

  window.__debug = { p: +scrollT.toFixed(3), pc: +scrollC.toFixed(3), theta: +theta.toFixed(3), phi: +phi.toFixed(3), dist: +dist.toFixed(2), idx, paint: currentPaint };
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
