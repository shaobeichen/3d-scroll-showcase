# 3D Scroll Showcase

**把一个 GLB 模型做成一页式滚动产品站。** 黑棚打光、六段镜头编排、像素级换漆，产物是单个 `index.html`——three.js 和模型全部内联，`file://` 双击就开，不需要服务器，不需要构建环境给最终用户。

![首屏](assets/hero.jpg)

这不是"用 three.js 渲染一个模型"的教程。它记录的是**为什么同一个模型放到网页上会难看**，以及把它做到品牌官网水准要跨过的每一个坎。

## 效果

| 侧面全展 | 尾部 + 换漆 |
|---|---|
| ![性能段](assets/perf.jpg) | ![换漆](assets/repaint.jpg) |

| 收尾 | 移动端 |
|---|---|
| ![结尾](assets/finale.jpg) | ![移动端](assets/mobile.jpg) |

## 它解决的具体问题

- 模型放进网页后**车漆发灰、玻璃乳白** —— 因为烘焙贴图的高光和实时光照在打架
- 车身有一圈 1–2px 的**青色描边** —— 导出器留下的 `#00FFFF` 占位色
- 换色只能"整台车变纯色" —— 因为整台车只有一张 atlas，得做像素级重着色
- 手机上首屏**车被左右裁掉**、文案压住车 —— 竖屏需要独立取景而不是等比缩放
- 改完不知道好不好看，只能靠猜 —— 附了无头 Chrome 截图脚本，每个滚动断点都截

## 装成 skill

这个仓库本身就是一个 agent skill（`SKILL.md` 是入口）。

**WorkBuddy**

```bash
git clone https://github.com/shaobeichen/3d-scroll-showcase.git ~/.workbuddy/skills/3d-scroll-showcase
```

**Claude Code**

```bash
git clone https://github.com/shaobeichen/3d-scroll-showcase.git ~/.claude/skills/3d-scroll-showcase
```

之后说"把这个 glb 做成官网那种滚动页"就会命中。也可以直接把 `SKILL.md` 的内容粘进任何支持长上下文的模型。

## 当模板用

不想装 skill，只想拿这套东西改：

```bash
cd templates
npm install
cp /path/to/your.glb model/model.glb
node src/build.mjs        # → index.html
open index.html
```

`src/app.js` 顶部有一个 `CONFIG`，五项就能换产品：

```js
const CONFIG = {
  modelMode: 'baked',    // 'baked' 单网格烘焙贴图 | 'pbr' 多网格语义材质
  paint: [ /* 色板；null = 不做换漆 */ ],
  yawFix: Math.PI / 2,   // 车头朝向校正
  emissive: 0.62,        // baked 模式的烘焙光照还原强度
  keys: [ /* 6 段镜头关键帧 */ ],
};
```

## 仓库结构

```
SKILL.md                    主文档（skill 入口，就是那段"提示词"）
references/
  00-brief.md               开工前要拿到的资料 + 可直接复制的提示词（中/英）
  01-pipeline.md            GLB 降面、贴图重编码、meshopt 的 byteOffset 坑
  02-lighting.md            baked / pbr 两套光照，占位色清洗
  03-choreography.md        镜头关键帧表、构图参数、移动端取景
  04-repaint.md             像素级换漆的遮罩推导
  05-troubleshooting.md     症状 → 原因 → 修法 对照表
templates/                  可跑的起点（app.js / shell.html / build.mjs / shot.mjs）
assets/                     六段镜头实拍参考图
```

## 核心判断：两种模型，两套做法

整个流程的第一个分叉，也是最容易做错的地方：

| | `baked`（单 mesh / 单 atlas） | `pbr`（多 mesh / 语义材质） |
|---|---|---|
| 判据 | 一个 mesh、一张大贴图、无 mr 贴图 | 十几个 mesh、名字带 `carPaint`/`glass`、有 mr 贴图 |
| 光照 | 贴图当 `emissiveMap` 还原，实时灯压到 0.2 系数 | 常规 PBR + `clearcoat` 上清漆 |
| 换漆 | atlas 上像素级重着色 | 直接改材质 `color` |
| 翻车点 | 实时高光与贴图高光叠加 → 整车发灰 | 占位色露成青色描边 |

选错路线，后面怎么调灯都是错的。`SKILL.md` 第一节就是教你三分钟内判定。

## 验证闭环

改完必截，别猜：

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --remote-debugging-port=9222 --hide-scrollbars \
  --force-device-scale-factor=2 --window-size=1440,900 about:blank

node templates/tools/shot.mjs --url=file://$PWD/templates/index.html --out=/tmp/s0.png --scroll=0
node templates/tools/shot.mjs --url=file://$PWD/templates/index.html --out=/tmp/s4.png --scroll=0.8
node templates/tools/shot.mjs --url=file://$PWD/templates/index.html --out=/tmp/m0.png --scroll=0 --width=390 --height=844
```

两条纪律：**截在段落上**（`p = 0/.2/.4/.6/.8/1`，不是 `.5`，`.5` 是交界）、**结尾段等 4 秒**（滚动阻尼要 4s 才收敛，早截会拿到中间帧）。

## 关于素材

`assets/` 里的截图是同一个流程跑出来的成品实拍，仅作构图与光照参考。**仓库不包含任何 3D 模型文件**——模型授权由使用者自行解决。示例中的车型为小米 SU7，商标与车型设计权利归原权利人所有，本项目与其无关联。

## License

MIT（代码部分）。见 [LICENSE](LICENSE)。
