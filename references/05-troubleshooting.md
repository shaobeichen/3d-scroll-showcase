# 05 · 症状 → 原因 → 修法

按"你看到了什么"查，不要按"我改了什么"查。每一条都真实发生过。

---

## 画面

| 症状 | 原因 | 修法 |
|---|---|---|
| 车漆发灰、发雾，像蒙了塑料膜 | 贴图自带高光 + 实时高光叠加（baked 模型） | 走 `emissiveMap`，三盏灯系数压到 0.55/0.50/0.22 |
| 怎么调灯都救不回来，越调越灰 | 同上，且加灯加剧叠加 | 先确认是 baked 还是 pbr，别在错的路线里调参数 |
| 浅色车漆发白、玻璃变乳白 | 用了 `RoomEnvironment` | 换程序化黑棚（SKILL.md 的 `studioEnv()`） |
| 车身边缘有 1–2px 青色/红色描边 | 占位色 `#00FFFF` / `#FF0000` 没清洗 | 按 mesh 名语义化重设材质；用 raycaster 抓名字 |
| 车底一圈光晕 | 接触阴影贴图的渐变尾巴太宽 | 收紧径向渐变（`.72 → .34@45% → 0`），缩小平面 |
| 车底硬边黑块 | 开了 `shadowMap` | 关掉，用贴图阴影 |
| 车底有麻点/噪点 | 用了 `polygonOffset` | 删掉，用 `y = 0.003` 避开 Z-fighting |
| 车漆出现斑块、色块断层 | 对烘焙模型跑了 `computeVertexNormals()` | 不要动法线；原模型没有 normal 时才补 |
| 轮边散落一堆小黑点 | 克隆车轮时逐个克隆子 mesh，丢了父级变换 | 克隆**父级 Group**（如 `carWheel_ACAL20`），再整体定位 |
| 轮毂辐条缺失/扭曲 | 同上（子 mesh 各自为政） | 同上 |
| 车身有一大块死黑 | 误判了 `carPaint_internal/external` 哪个是外壳 | 看面数与包围盒，面多的那个是外壳 |
| 整车浮在空中 | 归一化时只做了居中，没把底部落到 y=0 | `root.position.y -= size.y / 2` |
| 模型巨大或极小，怎么调镜头都是白屏 | 没按包围盒归一化 | `scale = 1 / size.x`（或 size.y） |
| 车头朝反 / 朝侧面 | 导出坐标系未校正 | `wrapper.rotation.y = Math.PI/2`，先截图确认 |
| 换漆后贴图上下颠倒 | `CanvasTexture` 没设 `flipY = false` | 显式设 `tex.flipY = false` |
| 换漆后新漆下面透出旧漆 | `map` 换了，`emissiveMap` 没换 | 两个同时替换 |
| 深色漆整块死黑、看不出弧面 | `k` 下限太低 | `k = Math.max(k, 0.55)` 或加深棚侧板 |
| 玻璃上有奇怪的横向条纹 | PMREM 的 mip 不足 / 环境图分辨率太低 | canvas 提到 2048×1024 |

## 构图

| 症状 | 原因 | 修法 |
|---|---|---|
| 首屏车压住标题 | `shift` 不够或 `dist` 太近 | `dist` +0.1；文案 `max-width` 收窄；窄窗口直接走移动断点 |
| 结尾车压住 CTA / 免责声明 | 结尾 `dist` 不够远、`lookY` 不够高 | `dist 3.0`、`lookY 0.35`，或让车从下边缘切掉 |
| 手机上首屏车被左右裁掉 | 竖屏没加距离补偿 | `pDist = 1.20 + 0.40 * clamp(1 - scrollC/0.12)` |
| 手机上第 2 段之后车飞太远 | `pDist` 没随滚动衰减 | 同上，衰减项 |
| 手机上文案压住车 | `pOff` 抬得不够，或正文段没缩小 | `pOff` 0.64、`pDist` 正文段 1.48；`align-items: flex-end` |
| 手机截图上"两段文案 + 车"同时出现，像严重重叠 | 截图打在 `p = 0.5` 这类段落交界 | 截图位置改为 `p = i/5`（0/0.2/0.4/0.6/0.8/1.0） |
| 每段镜头都一样，滚了像没滚 | 关键帧 `theta` 变化太小 | 相邻帧 `theta` 差至少 0.6，`dist` 差 0.2 以上 |
| 滚动时镜头一顿一顿 | 没做阻尼，直接读 `scrollY` | 加 `scrollC += (scrollT - scrollC) * (1 - 0.006^dt)` |
| 滚到底了进度条才 90% | `scrollHeight` 取自 `documentElement` 但某处有 `overflow` | 用 `document.documentElement.scrollHeight - innerHeight`，并查 `body{overflow-x:hidden}` 之外别加 overflow |
| 首屏结束时有 1px 白缝 | `100vh` vs `100svh` | 统一 `min-height: 100svh` |

## 交互 / 运行

| 症状 | 原因 | 修法 |
|---|---|---|
| 页面卡在加载页不动 | 模型加载报错但没兜底 | `onError` 里也加 `.loaded` 和 `__ready = true`，否则永远白屏 |
| 文案点不动 / 拖不动车 | `main` 的 `pointer-events: none` 没给 `.copy` 恢复 | `.copy { pointer-events: auto }` |
| 结尾免责声明在车身上看不清 | 免责声明用绝对定位钉在页面底部，正好是车的位置 | 移进文案块、放 CTA 下方，加 `text-shadow` |
| 手机上拖车时页面不滚 | canvas 没有 `touch-action` | `#stage { touch-action: pan-y }` |
| 鼠标离开后视差卡住不回位 | 没做 idle 衰减 | `if (now - lastMove > 3000) { tx *= .985; ty *= .985 }` |
| 切到别的标签页回来动画跳一下 | `dt` 累积过大 | `dt = Math.min(64, now - prev)`；`visibilitychange` 时重置 `prev` |

## 构建 / 打包

| 症状 | 原因 | 修法 |
|---|---|---|
| 整页白屏，报错指向莫名其妙的位置 | 内联脚本里的 `</script` 提前闭合标签 | `bundle.split('</script').join('<\\/script')` |
| `Failed to fetch` / 模型加载失败（`file://`） | GLB 没内联，还走相对路径请求 | 用 `--loader:.glb=dataurl` 打包 |
| `THREE.GLTFLoader: Failed to load buffer` | meshopt 的 `byteOffset` 与重建后的 buffer 不一致 | 去掉 meshopt 压缩，或重新算 offset |
| 构建报 `Cannot find module 'three'` | `node_modules` 不在模板目录 | 在模板目录 `npm i`，别依赖外部软链 |
| 打包后 index.html 十几 MB | 贴图没降 | 2048 JPEG，必要时 1024 |
| 本地改了但看到的还是旧版 | 浏览器缓存 | `⌘⇧R` 硬刷新；或改文件名 |
| esbuild 找不到 | `node_modules/.bin/esbuild` 不在预期位置 | 用 `npx esbuild` 或直接 `require('esbuild')` API |

## 截图验证

| 症状 | 原因 | 修法 |
|---|---|---|
| 截图全黑（含 loader） | 没等 `window.__ready` | `--ready='window.__ready===true'`，超时 90s |
| 截到的是滚动过程中的中间帧 | `scroll-behavior: smooth` 让 `scrollTo` 有动画；镜头阻尼还要再等几秒 | `behavior: "instant"`；首屏 `wait 2000`，结尾段 `wait 4200` |
| 结尾段截出来车的位置和上一版对不上，越调越乱 | 截的是未收敛的帧（`theta`/`dist` 还在插值） | 用 `--js` 打印 `__debug`，确认 `pc` ≥ 0.99 且 `dist` 等于目标值再截 |
| 某次截图画面下半截整个是空的，车消失 | 无头浏览器偶发：canvas 在 resize 后被清空且渲染循环那一帧没跑 | 同一参数重截一次即可确认；不是几何问题 |
| 手机截图变形/无媒体查询 | 只改了 viewport 尺寸，没设 mobile | CDP `Emulation.setDeviceMetricsOverride` 里 `mobile: true` |
| 截图和我在浏览器里看到的不一样 | 运行时改了 `__scene` 但源码没改 | **只改源码 + 重新构建 + 重新截图** |
| 截图分辨率糊 | 没开 `--force-device-scale-factor=2` | 启动 Chrome 时加这个参数 |

## 一条通用排查顺序

画面不对时，按这个顺序问，能挡掉 80% 的无效调试：

1. `window.__info` 有没有？`hasMap` 是 true 吗？（模型和贴图读到了吗）
2. `window.__debug` 的 `theta/phi/dist` 是预期值吗？（镜头参数对不对）
3. 参数对、画面还错 → 材质/光照问题（查 `02-lighting.md`）
4. 参数就不对 → 关键帧或滚动计算问题（查 `03-choreography.md`）
5. 一切正常但和"官网"差口气 → 环境贴图的三条柔光箱不够亮/不够窄
