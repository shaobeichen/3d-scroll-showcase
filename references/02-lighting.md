# 02 · 光照：两种模型，两套完全不同的做法

这是整个 skill 里最容易做错的一段。**先判断模型类型，再碰灯光。** 选错路线的症状是"怎么调灯都发灰"，且越调越糟。

---

## 路线 A：baked（单 mesh / 单 atlas）

### 症状与原理

贴图里已经烤好了完整的光照、AO、高光。如果再用环境光和方向光去"照亮"它，会出现两套高光：

- 贴图自带的高光条带（固定不动）
- 实时计算的高光（跟着镜头动）

两者叠加 → 车漆发灰、发雾、像蒙了一层塑料膜。玻璃更明显，直接变乳白。

### 做法

```js
mat.metalness = 0.10;          // 压到很低，避免实时反射盖住贴图
mat.roughness = 0.52;
mat.color.set(0xffffff);       // 不要 tint 贴图
if (mat.map) {
  mat.emissiveMap = mat.map;                 // 贴图同时当自发光
  mat.emissive = new THREE.Color(0xffffff);
  mat.emissiveIntensity = 0.62;              // 暗棚下 0.55~0.65 最好看
}
```

实时灯只做气氛，三盏灯的系数要压得很低：

```js
renderer.toneMappingExposure = cur.exp * 0.92;
key.intensity  = cur.key  * 0.55;
rim.intensity  = cur.rim  * 0.50;
fill.intensity = cur.fill * 0.22;
```

`scene.environment` 仍然要有——它只负责**车漆边缘的反射条带**和玻璃的一点点亮度，不参与"照亮"。

### 调参手感

| 症状 | 调什么 |
|---|---|
| 整车太暗、细节看不清 | `emissiveIntensity` 0.62 → 0.70 |
| 车漆发灰、像蒙尘 | `emissiveIntensity` 调高一点，同时把 `key` 再压（0.55 → 0.40） |
| 车漆过曝、高光糊成一片 | `emissiveIntensity` 降到 0.50，曝光 `exp` 降 0.05 |
| 玻璃乳白 | 检查有没有用 `RoomEnvironment`；确认 `metalness` 没被设高 |

---

## 路线 B：pbr（多 mesh / 语义材质）

### 症状与原理

这类模型可以正常用光照，但**导出器会留占位色**。最常见的是 Babylon 导出的 GLB：

- `baseColorFactor = [0,1,1,1]`（`#00FFFF` 青色）—— 用于"这个 mesh 的贴图在别处"的占位
- `baseColorFactor = [1,0,0,1]`（`#FF0000` 红色）—— 同上
- `emissiveFactor = [0.17,0.17,0.17]`（`0x2b2b2b`）—— 残留自发光，会让物件浮起来

在网页上，占位色不会自动消失，会表现成**车身轮廓上 1–2px 的青色描边**。看起来像反射 bug，其实是材质没洗干净。

### 定位方法

先肉眼看，像描边；然后射线拾取拿名字：

```js
const rc = new THREE.Raycaster();
rc.setFromCamera(ndc, camera);
const hit = rc.intersectObjects(scene.children, true)[0];
console.log(hit.object.name, hit.object.material.color.getHexString());
```

或者一次性把所有可疑色扫出来：

```js
const bad = [];
scene.traverse(o => {
  if (o.isMesh && o.material?.color) {
    const h = o.material.color.getHex();
    if (h === 0x00ffff || h === 0xff0000) bad.push(o.name);
  }
});
console.table(bad);
```

### 清洗

按 mesh 名语义化重设，不要试图通用（名字是导出器给的，规律比颜色可靠）：

```js
if (/logofont/i.test(n))                  { mat.color.set(0xd9dde2); mat.metalness = 0.92; mat.roughness = 0.28; }
else if (/logo/i.test(n))                 { mat.color.set(0x0d0f12); mat.metalness = 0.40; mat.roughness = 0.50; }
else if (/flankmesh|wheelhouse|scuffplate|spoiler|cfrp/i.test(n))
                                          { mat.color.set(0x0c0d0f); mat.metalness = 0.15; mat.roughness = 0.82; }
if (mat.emissive.getHex() === 0x2b2b2b)    mat.emissive.setHex(0x000000);
```

车漆材质要加清漆，这是"官网感"最直接的来源：

```js
new THREE.MeshPhysicalMaterial({
  color: 0xffc40a, roughness: 0.30, metalness: 0.18,
  clearcoat: 1.0, clearcoatRoughness: 0.12,
  envMapIntensity: 0.98, side: THREE.DoubleSide,
});
```

### 命名陷阱（实测）

有的导出器会给出**反直觉的名字**：

- `carPaint_internal_*` 其实是**可见的外壳**
- `carPaint_external_*` 是内壳

凭名字猜"哪个是外层"会错。判据是：**外壳的面数多、包围盒更大**。写个检查：

```js
scene.traverse(o => { if (o.isMesh && /carPaint/i.test(o.name)) {
  o.geometry.computeBoundingBox();
  console.log(o.name, o.geometry.attributes.position.count, o.geometry.boundingBox.max.toArray());
}});
```

---

## 环境贴图：只用程序化黑棚

```js
// 见 SKILL.md 的 studioEnv()，1024×512 canvas → PMREM
```

**不要用 `THREE.RoomEnvironment`**。它模拟的是一间浅色房间，会把浅色车漆整体提亮到发白，玻璃变成乳白玻璃。这个坑在本项目里花了很长时间才定位——症状极像"曝光太高"，但降曝光只让车变暗不变透。

黑棚的三块构成，缺一不可：

1. **顶部三条柔光箱**（左/中/右）—— 车顶和引擎盖上那条长长的白色反光条带，是"高级感"的 80%
2. **两侧弱板**（alpha 0.16–0.20）—— 让侧面不是死黑，能看出弧面
3. **地面反弹**（暖灰，alpha 0.13）—— 轮拱和下裙有环境色，不然像贴纸

## 接触阴影：贴图，不用 shadowMap

```js
const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(0.70, 1.08),
  new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, opacity: .85 })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = 0.003;
```

径向渐变：`rgba(0,0,0,.72)` → `.34`（45%）→ `0`（100%）。

- 长宽比按 `size.z / size.x / 0.70` 缩放
- 镜头抬高（`phi > 0`）时透明度按 `0.85 * (1 - min(.45, phi*0.7))` 衰减，模拟俯视时阴影变淡
- `y = 0.003` 是为了避免与地面 Z-fighting；**不要用 `polygonOffset`**，它会产生麻点

## 不要做的事（都试过）

| 尝试 | 结果 |
|---|---|
| `polygonOffset` 消除层级闪烁 | 出现大面积麻点/噪点 |
| 对烘焙模型 `computeVertexNormals()` | 破坏原法线，车漆出现斑块 |
| 加 `PointLight` 打亮暗部 | 车漆变灰，贴图高光被冲掉 |
| 开 `shadowMap` 做真实阴影 | 车底出现硬边黑块，且成本高 |
| 用 `alpha: true` + CSS 背景做渐变 | 黑边（抠图溢色），只能用 `body` 背景色 |
