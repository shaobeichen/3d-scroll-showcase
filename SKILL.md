---
name: 3d-scroll-showcase
description: 把一个 GLB/GLTF 3D 模型做成"官网同款"的单页滚动叙事站——黑棚打光、六段镜头编排、像素级换漆、单 HTML 文件双击即开。当用户提供或提到 3D 模型（.glb/.gltf）想做产品展示页、落地页、配置器、滚动网站，或说"像汽车官网那样"、"模型能不能放到网页上转起来"、"给我这个模型做个网站"时使用。
---

# 3D Scroll Showcase

一个 GLB + 一页滚动 = 一页式 3D 产品站。产物是**单个 index.html**（three.js 与模型全部内联），`file://` 双击就能跑，可以直接丢给客户或传到静态托管。

这个 skill 记录的不是"用 three.js 渲染一个模型"，而是**为什么大多数模型放到网页上会难看**，以及把它做到官网水准需要的全部拐点。

## 何时用 / 何时不用

**用**：有 `.glb`/`.gltf`，要做单独的产品展示页、发布会落地页、配置器预览、作品集。
**不用**：需要多产品列表/后台/购物车（那是电商站，套模板）；只需要一张渲染图（去跑 ImageGen，不要开浏览器）；模型超过 ~40MB 面数极高（先降面，见 `references/01-pipeline.md`）。

## 开工前必须拿到这五样

缺哪样就问，不要猜。第五样缺了可以自己造，前四样不能。

| # | 要什么 | 为什么 |
|---|---|---|
| 1 | **模型文件**（.glb 优先；.gltf 需连贴图目录一起） | 没有它就没有这个 skill |
| 2 | **产品名 / 型号 + 一句话主张** | 首屏那行大字和副标题，决定整站调性 |
| 3 | **3–5 个卖点段落**（可给原始资料，我来提炼） | 对应滚动段落；一段一个卖点，不要超过 5 段 |
| 4 | **3–6 个关键参数**（带单位和口径） | 首屏 meta 与数字滚动用；没有就留视觉、不编数据 |
| 5 | **配色**（主色 + 强调色；或"跟随模型本色"） | 强调色贯穿导航/色卡/进度条/动作色 |

可选但有则更好：**参考站 URL 或截图**（我会照着它的构图与节奏做，见 `assets/`）、品牌 logo、字体偏好、是否需要换漆。

> 版权提醒：模型与车型素材的授权归用户自己解决。交付物里不要把第三方 GLB 提交进公开仓库，只提交代码与自己拍的截图。

## 第一步：模型体检（决定后面一切）

不要先写页面。先跑这个，三分钟内决定走哪条光照路线——**这是整个 skill 最关键的分叉**，选错会导致车漆发灰、玻璃乳白，怎么调灯都救不回来。

```js
// 临时脚本：node inspect-model.mjs model/xxx.glb
import { NodeIO } from '@gltf-transform/core';
const doc = await new NodeIO().read('model/xxx.glb');
const meshes = doc.getRoot().listMeshes();
const mats = doc.getRoot().listMaterials();
console.log('meshes', meshes.length, 'materials', mats.length);
console.log('textures', doc.getRoot().listTextures().map(t => t.getMimeType()));
meshes.slice(0, 20).forEach(m => console.log(' -', m.getName(), m.listPrimitives().length, 'prims'));
mats.forEach(m => {
  const p = m.getPBRMetallicRoughness();
  console.log(' mat', m.getName(), 'base', p.getBaseColorFactor(), 'tex', !!p.getBaseColorTexture(),
              'mr', !!p.getMetallicRoughnessTexture(), 'emissive', m.getEmissiveFactor());
});
```

判据：

- **单 mesh / 单材质 / 一张大 atlas / 无 metallicRoughness 贴图** → `baked` 模式。贴图里已经烤好了光照与高光。
- **多 mesh、材质命名有语义（`carPaint_*`、`glass`、`tyre`、`logo`）、带 mr 贴图** → `pbr` 模式。

两条路线的光照、材质、换漆写法完全不同：

| | baked | pbr |
|---|---|---|
| 光照 | 贴图当 `emissiveMap` 还原，实时灯压到 0.2 系数 | 常规 PBR，`clearcoat` 上清漆 |
| 换漆 | 在 atlas 上做像素级重着色 | 直接替换车漆材质的 `color` |
| 常见坑 | 实时高光与贴图高光打架 → 整车发灰发雾 | 占位色 `#00FFFF` 露成青色描边 |

细节见 `references/02-lighting.md`。

## 骨架：单文件打包

三件事缺一不可，否则「双击即开」不成立：

1. **GLB 以 dataurl 内联**：esbuild `--loader:.glb=dataurl` + `import modelUrl from '../model/x.glb'`。
2. **three.js 打进同一个 bundle**：`--bundle --format=iife --minify`。
3. **内联脚本转义**：注入前把 `</script` 替换成 `<\/script`，否则 GLB 的 base64 里一旦出现这个串就提前闭合标签。

```js
const out = shell.replace('/*__BUNDLE__*/', () => bundle.split('</script').join('<\\/script'));
```

成品尺寸参考：模型 2.5MB → index.html ≈ 3.9MB；模型 8MB → 约 10MB。超过 12MB 要考虑降面降贴图（`references/01-pipeline.md`）。

## 场景：黑棚，不是白棚

**永远从黑棚开始。** 白棚需要真实全局光照才好看，实时渲染很难；黑棚只需要"顶部一条柔光箱"，反射条带干净，暗部不掉灰，浅色和深色产品都成立。

```js
function studioEnv() {
  const W = 1024, H = 512, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#07080a'; x.fillRect(0, 0, W, H);
  const blob = (cx, cy, rx, ry, rgb, a) => { /* 径向渐变椭圆 */ };
  blob(250, 20, 210, 48, '255,250,240', 0.92);   // 顶灯 左
  blob(512, 12, 300, 44, '255,255,255', 1.00);   // 顶灯 中
  blob(772, 20, 210, 48, '255,250,240', 0.92);   // 顶灯 右
  blob(120, 200, 58, 150, '226,222,214', 0.20);  // 侧板
  blob(910, 200, 58, 150, '226,222,214', 0.16);
  blob(512, 400, 430, 105, '96,90,80', 0.13);    // 地面反弹
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const env = new THREE.PMREMGenerator(renderer).fromEquirectangular(tex).texture;
  return env;
}
```

**不要用 `RoomEnvironment`**：它会把浅色车漆提亮到发白、把玻璃变成乳白玻璃——这是本项目实测踩过的坑。

接触阴影用一张径向渐变贴图的平面，`rotation.x = -PI/2`、`y = 0.003`，长宽比按物体宽长比缩放。比真实 shadowMap 便宜、无噪点、可控。

## 模型归一化（别让模型大小听天由命）

```js
const box = new THREE.Box3(); root.traverse(o => o.isMesh && box.expandByObject(o));
const center = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
root.position.sub(center);
root.position.y -= size.y / 2;          // 底部落到 y = 0，轮子才踩在地上
carRoot.scale.setScalar(1 / size.x);    // 最长轴 → 1 世界单位，镜头距离才有意义
```

朝向也要查：模型长边不一定在 X 轴上、车头也不一定朝 +Z。用 `carRoot.rotation.y` 校正（本项目是 `Math.PI/2`）。**先截一张图确认车头朝向，再调镜头。**

## 六段镜头编排

每段 `100svh`，滚动进度 0→1 在 6 组关键帧之间插值，同时驱动镜头、曝光、三盏灯强度、背景色、强调色。

| p | 位置 | theta | phi | dist | fov | 作用 |
|---|---|---|---|---|---|---|
| 0.00 | 低机位 3/4 前侧 | 0.70 | 0.13 | 1.95 | 28 | 首屏，车占右半边 |
| 0.20 | 正侧 | 1.52 | 0.10 | 2.30 | 29 | 完整侧面线条 |
| 0.40 | 前脸仰拍 | 0.34 | −0.03 | 2.22 | 27 | 体积感、灯组 |
| 0.60 | 正侧近景 | 0.02 | 0.07 | 1.82 | 26 | 细节特写 |
| 0.80 | 后 3/4 | −1.32 | 0.13 | 2.24 | 29 | 尾部 + 换漆 |
| 1.00 | 拉远收束 | −2.32 | 0.16 | 3.20 | 31 | 结尾，车露半个身子被底边切掉 |

构图规则（这些是 1080×520 与 1440×900 两次实测调出来的）：

- **桌面端文案左、车右**：镜头 lookAt 沿 X 偏移 `0.26`，把车推到右半屏；文案区 `max-width: min(44vw, 540px)`。结尾段偏移衰减到 0，车回中间。
- **首屏车不能压字**：1440×900 下两者之间只剩约 40px 余量。窗口更窄时直接走移动断点，别硬挤。
- **结尾车不能压按钮**：`dist` 拉到 3.2、`lookY` 抬到 0.70，车只露出上半个身子、被底部 ticker 切掉。这样居中文案、CTA、免责声明全部落在纯黑背景上。**免责声明必须放在 CTA 下方、写进文案块里**（借 `.copy::before` 的暗色蒙版保证可读），不要 `position:absolute` 钉在页面底部——钉在底部一定会被车身盖住。
- 缓动统一 `smoothstep`，镜头插值系数用 `1 - 0.00005^dt`（约 0.15s 时间常数），色值单独插值再取整。

## 文案与版式

- 每段一个**动词性主张**（"快，是一种语气。"），不要形容词堆叠；`h2` 里用一个 `<em>` 上强调色，全站只强调一个词。
- 一个大数字配单位（`2.78 s` / `0.195 Cd`），进视口时做 1.3s 缓动滚动，目标值放 `data-to`。
- 装饰元素克制：首屏水印字、侧面尺寸标注、性能速度线、智驾雷达圈，**每种只用在一段**，多了就是廉价感。
- 加载页要真的存在：`body:not(.loaded){overflow:hidden}`，模型回调里再加 `.loaded`，同时把 `window.__ready = true`（截图脚本靠它判断）。

## 移动端：单独取景，不要等比缩放

竖屏不是"缩小版桌面"，必须单独补偿，否则首屏会被左右裁掉：

```js
// 首屏 1.60× 保住"在场感"，进入正文后 1.48×：竖屏文案是整幅宽度，车必须缩小才不压字
const pDist = portrait
  ? (1.20 + 0.40 * Math.max(0, 1 - scrollC / 0.12) + 0.28 * Math.min(1, Math.max(0, (scrollC - 0.10) / 0.10)))
  : 1;
camera.fov = Math.min(46, cur.fov + (portrait ? 5 : 0));
// 把车整体抬到上半屏，文案在下半屏；最后一段再多抬一档
const pOff = portrait ? 0.64 + 0.10 * Math.max(0, Math.min(1, (scrollC - 0.85) / 0.15)) : 0;
```

`fitScale()` 按 `0.72 / aspect` 拉远只是兜底；**衰减式 `pDist` + 抬升 `pOff` 才是关键**——前者防首屏裁切，后者防正文压字。两个都要，缺一个都不成立。

版式：`@media (max-width:900px)` 下 `.panel{align-items:flex-end}`、文案底部对齐、`.copy::before` 渐变改成**从底部向上**的黑色蒙版。装饰元素（尺寸标注、雷达）直接 `display:none`。

## 换漆（可选，baked 模式专属）

整台车只有一张 atlas（车漆+玻璃+轮胎+内饰都在里面），不能换材质，只能像素级重着色。用三个颜色特征交集当遮罩：**暖色 + 有饱和度 + 中高亮度**，车漆是唯一同时满足的区域。

```js
const warm = (r + g) * 0.5 - b;
const mask = smoothstep(14, 58, warm) * smoothstep(0.18, 0.42, sat) * smoothstep(0.08, 0.26, lum);
const k = Math.min(1.35, 0.26 + 1.10 * lum);   // 保留原明暗，高光和阴影还在
```

三条铁律：

1. 第一个色板必须等于模型自带色，并用 `baked: true` 走原始 atlas，否则首屏颜色会漂。
2. **换 `map` 必须同时换 `emissiveMap`**，否则新漆下面会透出旧漆。
3. 结果缓存（`Map`），2048 重着色约 30ms，不要每次点击重算。

玻璃的偏暖色调是烤进贴图里的，改不了——只能整体压暗。这一点要提前告诉用户。

## 验证闭环：截图，不要猜

**每一次改镜头/光照/材质，都必须截图看。** 这个项目里所有错误判断都来自"我以为改对了"。

**结尾段要等约 4 秒才收敛。** 滚动阻尼是 `1 - 0.006^dt`，从第 5 段滑到第 6 段需要几秒；只等 1.5 秒截到的是中间帧，你会据此调错参数。首屏 2s 够，结尾 4s 起。

```bash
# 1. 起一个可远程调试的无头 Chrome
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --remote-debugging-port=9222 --hide-scrollbars \
  --force-device-scale-factor=2 --window-size=1440,900 about:blank

# 2. 每个断点截一张
node tools/shot.mjs --url=file:///ABS/index.html --out=/tmp/s0.png --scroll=0
node tools/shot.mjs --url=file:///ABS/index.html --out=/tmp/s4.png --scroll=0.8
node tools/shot.mjs --url=file:///ABS/index.html --out=/tmp/m0.png --scroll=0 --width=390 --height=844
```

**截图必须打在段落上**（p = 0 / 0.2 / 0.4 / 0.6 / 0.8 / 1.0）。p = 0.5 拿到的是第 3 段的底部 + 第 4 段的顶部，两段文案和车同时出现，看起来像"严重重叠"——那是过渡帧，不是 bug。这个误判会浪费掉一整轮调参。

缺一张就不知道那一段坏没坏。截图后同时看 `window.__debug` 输出的 `{p, theta, phi, dist, idx}` 与 `window.__info`（模型尺寸、是否读到贴图）——**数值对了画面还错，才是材质/光照问题**。

验收标准（逐条过）：

- [ ] 六段各一张桌面图 + 六段各一张移动图，构图都成立，车不压字不压按钮
- [ ] 首屏车漆有饱和、有高光条带，暗部不是灰雾
- [ ] 玻璃是暗的、能透出一点内饰，不是乳白
- [ ] 轮毂辐条正常，没有散落的黑点/碎片
- [ ] 没有任何 1–2px 的青色或红色描边
- [ ] 滚动到每段，背景色/强调色/灯光都有连续过渡，不跳变
- [ ] 换漆五色都试过，没有边缘残留或色块
- [ ] `file://` 直接打开可用，控制台无报错
- [ ] 断网可开（证明真的内联了）

## 交付清单

```
index.html            成品单文件（双击即开）
model/xxx.glb         优化后的模型
src/app.js            场景 / 镜头 / 材质 / 交互
src/shell.html        标记与全部 CSS
src/build.mjs         打包脚本
tools/shot.mjs        截图脚本
README.md             怎么构建、模型来源、已知取舍
```

README 里必须写清：模型从哪来、做了什么优化、**已知取舍**（比如"玻璃暖色改不了"）。这一节比功能介绍更重要——它决定了别人接手时会不会重复踩坑。

## 十一个已经踩过的雷

1. `RoomEnvironment` → 车漆发白、玻璃乳白。换程序化黑棚。
2. Babylon 导出的模型常留 `#00FFFF` / `#FF0000` 占位色 → 车身边缘出现 1–2px 青/红描边。按 mesh 名语义化重设材质。
3. 贴图高光 + 实时高光叠加 → 发灰发雾。baked 模式必须压灯、走 emissive。
4. 克隆车轮要克隆**父级 Group**（`carWheel_ACAL20`），逐个克隆子 mesh 会丢父变换 → 黑点散落一地。
5. `polygonOffset` 想消除层级闪烁，实际会产生麻点。别用。
6. 给烘焙贴图模型 `computeVertexNormals` 会破坏原有法线，越修越糟。
7. 运行时改 `__scene` 再截图 → 截图和源码不一致，白调一轮。**改源码 + 重新构建**。
8. 打包后用户看到旧版 → 缓存。让用户 `⌘⇧R` 硬刷新，或用无版本号的新文件名。
9. 竖屏补偿不随滚动衰减 → 第 2 段之后车被推太远。
10. 结尾镜头不拉远 → 车压住 CTA 按钮和免责声明。
11. 内联脚本没转义 `</script` → 整页白屏，且报错指向莫名其妙的位置。

## 参考实现

`templates/` 是一个可跑的起点：把模型放到 `templates/model/model.glb`，`npm i`，`node src/build.mjs`，即得到完整站点。`CONFIG` 在 `src/app.js` 顶部，包含 `modelMode / paint / yawFix / emissive / keys` 五项，改这五项就能换产品。

`assets/` 是六段镜头的实拍参考图（首屏 / 性能 / 结尾 / 移动端 / 换漆），调构图时直接对照。

细节文档：

| 文件 | 内容 |
|---|---|
| `references/00-brief.md` | 可以直接发给用户的资料收集清单 / 提示词模板 |
| `references/01-pipeline.md` | GLB 优化、降面、贴图重编码、常见导出坑 |
| `references/02-lighting.md` | baked vs pbr 两套光照、材质清洗、阴影 |
| `references/03-choreography.md` | 镜头关键帧表、构图参数推导、移动端 |
| `references/04-repaint.md` | 像素级换漆的遮罩推导与调参 |
| `references/05-troubleshooting.md` | 症状 → 原因 → 修法 对照表 |
