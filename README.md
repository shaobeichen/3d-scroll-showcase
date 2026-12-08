# 3D Scroll Showcase

**给一个 GLB，还你一个双击就能打开的一页式 3D 产品站。**

滚动时镜头绕着产品走，黑棚打光，六段文案各配一个卖点，末尾能换配色。产物是**单个 `index.html`**——three.js、模型、贴图全部内联，`file://` 双击就开，不需要服务器，也不需要给最终用户准备构建环境。

![首屏](assets/hero.jpg)

这是一个 **agent skill**（也能当模板用）：`SKILL.md` 是给 AI 的提示词，`references/` 是落地时要用的参数与踩坑记录，`templates/` 是可跑的起点。

---

## 三十秒判断它是不是你要的

| ✅ 它做的 | ❌ 它不做的 |
|---|---|
| 单产品、单页、滚动叙事的展示页 | 多产品列表、分类页 |
| 桌面 + 手机两套取景，都逐屏验证过 | 购物车、下单、支付 |
| 换色（色板驱动的像素级重着色） | CMS、后台、多语言 |
| 一个 HTML 文件，丢到任何静态托管都能开 | 需要天天更新的内容站 |

如果你要的是"把这个模型做成官网那样"，继续。

## 目录

- [用法 A：装成 skill（推荐）](#用法-a装成-skill推荐)
- [用法 B：当模板自己改](#用法-b当模板自己改)
- [用法 C：不装，只抄文档](#用法-c不装只抄文档)
- [怎么开口：三档提示词](#怎么开口三档提示词)
- [你需要准备什么](#你需要准备什么)
- [它接手之后会发生什么](#它接手之后会发生什么)
- [效果](#效果)
- [核心判断：两种模型，两套做法](#核心判断两种模型两套做法)
- [模板详解](#模板详解)
- [常见问题](#常见问题)

---

## 用法 A：装成 skill（推荐）

装一次，以后正常说话就能触发，不用记命令。

**WorkBuddy**

```bash
git clone https://github.com/shaobeichen/3d-scroll-showcase.git ~/.workbuddy/skills/3d-scroll-showcase
```

**Claude Code**

```bash
git clone https://github.com/shaobeichen/3d-scroll-showcase.git ~/.claude/skills/3d-scroll-showcase
```

装好确认一下（应该能看到文件）：

```bash
ls ~/.workbuddy/skills/3d-scroll-showcase/SKILL.md
```

然后**开一个新对话**（skill 在新会话里才加载），把模型拖进对话，说一句就行：

> 用 3D Scroll Showcase，把这个 glb 做成官网那种滚动页。

下面这些说法也能命中，不用背命令：

- 「我的模型能不能放到网页上转起来？」
- 「给我这个产品做个发布会落地页，像汽车官网那样」
- 「做一个能换颜色的单页产品展示」
- 「把这个 glb 做成配置器预览页」

**触发逻辑**是"3D 模型 + 做网站/落地页/滚动页/配置器"这类意图。你正常描述需求即可；描述得越具体（产品名、卖点、配色），它编造的成分越少。

**怎么判断命中没有**：正常命中时它第一件事是**做模型体检**（告诉你走 `baked` 还是 `pbr`），并且会问你缺的资料。如果它一上来就开始写 HTML、不体检也不问，就是没加载到——直接点名：「用 3d-scroll-showcase 这个 skill」。

**装完没反应，检查三件事**：目录名是 `3d-scroll-showcase`；`SKILL.md` 直接位于该目录下（不是套了一层 `src/` 或 `main/`）；是**新开的对话**。

## 用法 B：当模板自己改

不需要 AI，会改代码就行。

```bash
cd templates
npm install
cp /path/to/your.glb model/model.glb     # 文件名必须是 model.glb
npm run build                            # → templates/index.html
open index.html
```

> **仓库里没有模型文件。** 出于授权考虑 `.gitignore` 已排除 `*.glb`，clone 下来 `templates/model/` 只有一个说明文件。模型自己放进去。

**只支持 `.glb`（单文件内嵌贴图）。** 如果你手里是 `.gltf` + `.bin` + 一堆贴图，先用 Blender 导出成 `.glb`，或者：

```bash
npx @gltf-transform/cli copy in.gltf out.glb
```

## 用法 C：不装，只抄文档

不想装 skill，也不需要模板，只想拿里面的参数：

- 把 [`SKILL.md`](SKILL.md) 整段粘进任何支持长上下文的模型，让它照着做
- 只想要光照方案 → [`references/02-lighting.md`](references/02-lighting.md)
- 只想要镜头与构图 → [`references/03-choreography.md`](references/03-choreography.md)
- 只想要换色算法 → [`references/04-repaint.md`](references/04-repaint.md)

---

## 怎么开口：三档提示词

### 档 1 · 最省事（只给模型）

```
用 3D Scroll Showcase 把这个 glb 做成滚动产品站：./chair.glb
```

它会先做模型体检（判定 `baked` 还是 `pbr`），再问你缺的资料。**能跑，但文案和参数会是占位的。**

### 档 2 · 标准（推荐，给齐五件套）

```
用 3D Scroll Showcase 把这个 glb 做成单页滚动站。

模型：./chair.glb，约 8MB，一把办公椅。
产品：Aeron 平替 / 型号 C-200，主张是「坐八小时，忘了它存在」。
卖点：网布透气不闷汗；腰托随动；12 年质保；承重 150kg。
参数：座高 420–520 mm；承重 150 kg；整椅重 18.5 kg。
配色：主色 #1A1A1A，强调色 #C8FF3D；要换色，3 个颜色。
参考：https://example.com/chair （或"无"）
```

### 档 3 · 要控得更细

在档 2 后面追加任一条：

- `只要四段，不要六段。`
- `首屏不要文字压在模型上，模型居中、标题在上方。`
- `不要换色功能，右侧色卡去掉。`
- `结尾放一个「预约到店」按钮，链接 https://...`
- `配色跟随产品本色，不要强调色。`
- `先给我首屏看，我确认了再做后面五段。`

### 这几句别说

| 别说 | 为什么 | 改成 |
|---|---|---|
| 「帮我做个炫酷的网站」 | 没有产品、没有卖点，AI 只能编 | 给档 2 的五件套 |
| 「要高级感」 | 不是可执行指令 | 「黑底、单一强调色、不要渐变」 |
| 「参数随便写」 | 编出来的数字上不了线 | 说"没有参数就只做视觉、不编数字" |
| 「八段吧，多讲点」 | 超过 5 段读者滚动疲劳，每段文案会被压到没内容 | 卖点合并到 3–5 段 |

### 它会先反问你什么

| 问的 | 因为 |
|---|---|
| 模型是哪种（单网格烘焙 / 多网格 PBR） | 决定光照与换色两套完全不同的做法，选错后面全错 |
| 产品名和一句话主张 | 首屏那行大字，定调性 |
| 有没有真实参数 | 没有就走纯视觉，不编数字 |
| 强调色是哪一个 | 两个强调色 = 没有强调色 |
| 参考站有没有 | 有就照着构图节奏做，没有就按默认叙事 |

---

## 你需要准备什么

缺哪样先问，不猜。第五样缺了能自己造，前四样不能。

| # | 要什么 | 为什么 |
|---|---|---|
| 1 | **模型文件**（`.glb`，15MB 以内） | 没有它就没有这个 skill；超了先降面 |
| 2 | **产品名 / 型号 + 一句话主张** | 首屏大字与副标题 |
| 3 | **3–5 个卖点**（大段资料也行，会提炼） | 对应滚动段落，一段一个 |
| 4 | **3–6 个关键参数**（带单位、有口径） | 首屏 meta 与数字滚动 |
| 5 | **配色**（主色 + 强调色） | 贯穿导航、色卡、进度条、按钮 |

可选：参考站 URL、logo、要不要换色、发布到哪。

**资料不够时的降级方案**（详见 [`references/00-brief.md`](references/00-brief.md)）：没参数 → 首屏换成三个视觉标签、砍掉数字滚动段；没色板 → 从贴图取主色、只做一个强调色；没卖点 → 按"造型 / 结构 / 场景 / 细节"写占位文案并明确标注。

## 它接手之后会发生什么

| 步骤 | 产出 | 你该看什么 |
|---|---|---|
| 1. 模型体检 | 判定 `baked` / `pbr`，报告面数与体积 | 判定是否符合你的认知；不符就问依据 |
| 2. 光照搭建 | 黑棚 equirect 环境 + 三点光 | 车身/表面是否发灰、玻璃是否乳白 |
| 3. 素材清洗 | 清掉导出器留下的占位色（`#00FFFF` 之类） | 有没有青色描边、异常色块 |
| 4. 六段编排 | 6 组镜头关键帧 + 6 段文案 | 每段模型是否被裁切、是否压住文字 |
| 5. 换色 | 色板 + 像素级重着色 | 换色后有无原色残边 |
| 6. 截图验证 | 桌面 6 张 + 手机 6 张 | 逐张过；要求"每屏截图给我看"这一步别省 |

最终交付：`index.html`（通常 4–10MB，含内联模型）+ 源文件。

## 效果

| 侧面全展 | 尾部 + 换色 |
|---|---|
| ![第二段](assets/perf.jpg) | ![换色](assets/repaint.jpg) |

| 收尾 | 移动端 |
|---|---|
| ![结尾](assets/finale.jpg) | ![移动端](assets/mobile.jpg) |

## 核心判断：两种模型，两套做法

整个流程的第一个分叉，也是最容易做错的地方：

| | `baked`（单 mesh / 单 atlas） | `pbr`（多 mesh / 语义材质） |
|---|---|---|
| 判据 | 一个 mesh、一张大贴图、无 mr 贴图 | 十几个 mesh、名字带 `carPaint`/`glass`、有 mr 贴图 |
| 光照 | 贴图当 `emissiveMap` 还原，实时灯压到 0.2 系数 | 常规 PBR + `clearcoat` 上清漆 |
| 换色 | atlas 上像素级重着色 | 直接改材质 `color` |
| 翻车点 | 实时高光与贴图高光叠加 → 整车发灰 | 占位色露成青色描边 |

选错路线，后面怎么调灯都是错的。[`SKILL.md`](SKILL.md) 第一节就是三分钟内怎么判定。

## 验证闭环

改完必截，别猜。先起一个可远程调试的无头 Chrome：

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --remote-debugging-port=9222 --hide-scrollbars \
  --force-device-scale-factor=2 --window-size=1440,900 about:blank
```

```bash
cd templates
node tools/shot.mjs --url=file://$PWD/index.html --out=/tmp/s0.png --scroll=0    --wait=2600
node tools/shot.mjs --url=file://$PWD/index.html --out=/tmp/s4.png --scroll=0.8  --wait=3400
node tools/shot.mjs --url=file://$PWD/index.html --out=/tmp/m0.png --scroll=0    --width=390 --height=844
```

两条纪律，都是踩过坑换来的：

1. **截在段落上**：`p = 0 / .2 / .4 / .6 / .8 / 1`。`p = .5` 是第 3 段与第 4 段的交界，两段文案和模型同屏，看起来像"严重重叠"，照着它调参会把对的参数改坏。
2. **结尾段等 4 秒**：滚动阻尼 `1 - 0.006^dt`，最后一次大位移要 3–4 秒才收敛。等 1.5 秒截到的是中间帧。

## 模板详解

`templates/src/app.js` 顶部一个 `CONFIG`，五项换产品：

| 字段 | 值 | 说明 |
|---|---|---|
| `modelMode` | `'baked'` \| `'pbr'` | 走哪套光照。**先确定这个，再动其他** |
| `paint` | 色板数组 \| `null` | `null` = 不做换色。首个色板必须等于模型本色并标 `baked: true` |
| `yawFix` | 弧度 | 产品正面朝向校正，歪了就调它 |
| `emissive` | `0`–`1` | 仅 `baked` 模式：烘焙光照还原强度 |
| `keys` | 6 组关键帧 | `p / theta / phi / dist / fov / lookY / exp / key / rim / fill / bg / accent` |

其余部分（渲染器、环境贴图、滚动映射、换色着色器）是验证过的机制，不要随手改——`app.js` 里的注释写清了每一块为什么这么写。

```
SKILL.md                    AI 的入口提示词（人也能读）
references/
  00-brief.md               开工要拿到的资料 + 可直接复制的提示词（中/英）
  01-pipeline.md            GLB 降面、贴图重编码、meshopt 的 byteOffset 坑
  02-lighting.md            baked / pbr 两套光照、占位色清洗
  03-choreography.md        镜头关键帧表、构图参数、移动端取景
  04-repaint.md             像素级换色的遮罩推导
  05-troubleshooting.md     症状 → 原因 → 修法 对照表
templates/
  src/app.js                所有可调参数都在这里
  src/shell.html            文案与版式（HTML + CSS）
  src/build.mjs             打包成单文件 index.html
  tools/shot.mjs            无头截图（逐断点验证）
assets/                     五张成品实拍图
```

## 常见问题

**clone 下来没看到模型文件？**
故意的。模型授权由使用者解决，仓库只放代码与自己截的图。把 `your.glb` 放到 `templates/model/model.glb` 即可。

**支持 `.gltf` 吗？**
模板只吃 `.glb`。`.gltf` 先用 `npx @gltf-transform/cli copy in.gltf out.glb` 转一下。

**模型多大合适？**
15MB 以内比较稳。超过 30MB 先降面（[`01-pipeline.md`](references/01-pipeline.md)），别直接往页面里塞——首屏会白屏几秒。

**产品方向是歪的 / 背对镜头？**
改 `CONFIG.yawFix`，或者直接旋转视角 `theta`。文档里给了判定方法。

**换色后整片变成纯色，或者留下原色残边？**
在 [`04-repaint.md`](references/04-repaint.md) 里。核心是别用"替换颜色"，要用"保留明度、替换色相"。

**手机上文字压住模型 / 模型被裁掉？**
这是竖屏取景问题，不是缩放问题。`pDist`（拉远）和 `pOff`（抬高）两个都要给，见 [`03-choreography.md`](references/03-choreography.md)。

**我不懂前端，能改什么？**
`templates/src/shell.html` 里全是文案和 CSS，改字不用碰 JS。模型和颜色在 `app.js` 的 `CONFIG`。

**能商用吗？**
代码 MIT。模型、字体、商标的授权是另一回事，自己确认。

## 关于素材

`assets/` 里的截图是同一套流程跑出来的成品实拍，仅作构图与光照参考。**仓库不包含任何 3D 模型文件。** 示例车型为小米 SU7，其商标与外观设计权利归原权利人所有，本项目与其无关联。

## English

A single-file scrollytelling product page from one GLB. Six camera keyframes, black-stage studio lighting, palette-driven recolour, headless-Chrome screenshot loop for verification — output is one `index.html` with three.js and the model inlined, opens from `file://` with no server.

Install as an agent skill (`SKILL.md` is the entry point), or use `templates/` as a starting point. Prompts in [`references/00-brief.md`](references/00-brief.md) (Chinese and English).

## License

MIT（代码部分）。见 [LICENSE](LICENSE)。
