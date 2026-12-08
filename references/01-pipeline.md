# 01 · 从原始 GLB 到能放进网页的模型

## 为什么必须先降

一个 26MB 的原始 GLB 内联进 HTML 后会变成 35MB 的 base64（base64 膨胀约 4/3），加上 three.js 本身约 1.4MB，页面加载直接劝退。

实测有效的一次：26MB → 2.5MB（24.7 万面），视觉上无损，因为——

- 车漆、玻璃、轮胎、内饰全部烤在一张 atlas 里，**没有细节法线贴图可丢**；
- 4096² PNG → 2048² JPEG(q85)，体积降 ~85%，在屏幕上看不出差别；
- 网格用 meshopt 简化 + 量化，顶点精度 14bit 够用。

## 命令

```bash
npm i -g @gltf-transform/cli

# 1) 体检：先知道有什么，再决定丢什么
gltf-transform inspect model.glb

# 2) 一步到位：draco/meshopt 压缩 + 简化 + 贴图重编码
gltf-transform optimize model.glb out.glb \
  --compress meshopt \
  --simplify true --simplify-error 0.001 \
  --texture-compress jpeg --texture-size 2048
```

`inspect` 里重点看三行：`meshes` 数量、`textures` 尺寸分布、`materials` 里有没有 `metallicRoughnessTexture`。

- 只有一个 mesh、一张贴图 → 大概率 `baked` 模式
- 十几个 mesh、材质名带语义、有 mr 贴图 → `pbr` 模式

## meshopt 的坑：byteOffset 会错位

`gltf-transform` 用 meshopt 压缩后，如果又手工改过 buffer（比如替换贴图、重排 accessor），`EXT_meshopt_compression` 扩展里的 `byteOffset` 会和新 buffer 对不上，**浏览器里表现为模型完全加载失败**（`THREE.GLTFLoader: Failed to load buffer`）或碎成几片。

两种情况：

- 只跑 `gltf-transform optimize`、不动 buffer → 没问题。
- 之后又手工重建过 GLB → 必须重新算 `bufferViews[].byteOffset` 与 `extensions.EXT_meshopt_compression.byteOffset` 的一致性，或者干脆**去掉 meshopt 压缩**，改用 `--compress false` + 直接量化，体积不会差太多，省下一整类 bug。

如果模型不带 meshopt，`GLTFLoader.setMeshoptDecoder()` 仍然可以留着，不影响。

## 朝向与尺度：不要相信导出的坐标系

导出的模型经常出现：长边在 X 轴、车头朝 −X、原点在车身中部偏后、轮子悬空 0.02。

处理顺序（写在模型加载回调里，不要手工改模型）：

```js
const box = new THREE.Box3(); root.traverse(o => o.isMesh && box.expandByObject(o));
const size = box.getSize(new THREE.Vector3());
root.position.sub(box.getCenter(new THREE.Vector3()));
root.position.y -= size.y / 2;         // 底部贴地
wrapper.scale.setScalar(1 / size.y);   // 或 1/size.x，取决于你想用哪个轴归一
```

归一化到 **1 世界单位**之后，镜头距离、阴影尺寸、拖拽灵敏度全部有统一量纲，换模型不用重调所有参数。这一步省下来的时间比它本身多十倍。

朝向用一层 wrapper 校正：

```js
carRoot.rotation.y = Math.PI / 2;   // 车头从 -X 转到 +Z
```

**先截图确认朝向**。车头朝反了，后面的关键帧全部要重调。

## 贴图色彩空间

- 颜色贴图（`map`）：`SRGBColorSpace`
- 法线/粗糙度/金属度/AO：保持 `NoColorSpace`（默认）
- `flipY`：GLTFLoader 出来的贴图已经是 `flipY = false`，**手工 new CanvasTexture 时必须显式设 `flipY = false`**，否则换漆后贴图上下颠倒

## 文件体积参考

| 原始 | 优化后 | 成品 index.html | 首屏可见时间（冷启动，file://） |
|---|---|---|---|
| 26 MB | 2.5 MB | 3.9 MB | < 1.5 s |
| 8 MB | 6 MB | 7.5 MB | ~2 s |
| 26 MB | 8 MB | 9.5 MB | ~3 s（已偏慢） |

超过 10MB 的成品，考虑：

1. 贴图降到 1024（远景展示够用）
2. 分两档模型（低模先显示，高模渐进替换）——复杂度陡增，非必要不做
3. 改成外链 GLB + 服务器（放弃 `file://` 单文件这个卖点，要跟用户确认）
