# 03 · 镜头编排与构图

## 结构

```
固定全屏 canvas（z-index 1）
  ↑ 上面盖着 6 个 100svh 的 section（z-index 10，pointer-events: none）
    ↑ 每个 section 里只有 .copy 是 pointer-events: auto
```

滚动进度 `p = scrollY / (scrollHeight - innerHeight)`，在 6 组关键帧之间插值，驱动：

`theta / phi / dist / fov / lookY / exposure / key / rim / fill / 背景色 / 强调色`

关键：**滚动进度要再做一次阻尼**（`scrollC`），否则滚轮一快镜头就跳。系数 `1 - 0.006^dt` 约等于 80ms 时间常数，快速滚动时有轻微拖尾，很自然。

## 关键帧表（数字是实测定下来的，可直接用）

| p | 机位 | theta | phi | dist | fov | lookY | exp | key/rim/fill | 背景 | 强调 |
|---|---|---|---|---|---|---|---|---|---|---|
| 0.00 | 低机位 3/4 前侧 | 0.70 | 0.13 | 1.95 | 28 | 0.03 | 1.08 | 3.0/2.5/1.10 | `#09090A` | `#FFD03A` |
| 0.20 | 正侧 | 1.52 | 0.10 | 2.30 | 29 | 0.02 | 1.08 | 3.0/2.4/1.30 | `#0C0B0A` | `#FFD060` |
| 0.40 | 前脸仰拍 | 0.34 | −0.03 | 2.22 | 27 | 0.03 | 1.00 | 3.6/4.2/0.80 | `#110B07` | `#FF9A2C` |
| 0.60 | 正侧近景 | 0.02 | 0.07 | 1.82 | 26 | 0.03 | 0.98 | 2.2/2.2/1.90 | `#070A12` | `#80B4FF` |
| 0.80 | 后 3/4 | −1.32 | 0.13 | 2.24 | 29 | 0.02 | 1.08 | 3.1/2.0/1.25 | `#0B0B0C` | `#D6DED2` |
| 1.00 | 拉远收束 | −2.32 | 0.16 | 3.20 | 31 | 0.70 | 1.08 | 3.2/3.6/1.15 | `#09090A` | `#FFD84D` |

坐标是球坐标，`camera.position = (sinθ·cosφ·d, sinφ·d + lookY, cosθ·cosφ·d)`。

- `θ = 0` → 正对车头；`θ = ±1.57` → 正侧；`θ = ±3.14` → 正对车尾。
- `φ > 0` → 俯视，`φ < 0` → 仰视。低机位（`φ ≈ 0.05~0.15`）比高机位更"产品摄影"，高机位像淘宝。
- `fov` 26–31 是长焦感；**不要 > 40**，广角会把车拉变形。

## 构图：车在右，字在左

桌面端不能靠"把车放右半边"这种硬编码位置，而是**偏移 lookAt**：

```js
const shift = w > 900 ? 0.26 * (1 - Math.max(0, (scrollC - 0.88) / 0.12)) : 0;
lookTarget.set(-Math.cos(theta) * shift, lookY, Math.sin(theta) * shift);
```

`shift` 让 lookAt 沿镜头右方向偏移 0.26 单位，车就被推到画面右侧；结尾段（`p > 0.88`）衰减到 0，车回中间配合居中收尾文案。

配合的 CSS：

```css
.copy { max-width: min(44vw, 540px); }
.copy::before {  /* 文字背后压一层向左变浓的黑色渐变，保证任何画面下都可读 */
  background: linear-gradient(90deg, rgba(8,8,9,.82), rgba(8,8,9,.45) 62%, transparent);
}
```

## 三段最容易出问题的地方

### 1. 首屏车压字

1440×900 下实测只剩约 40px 余量。三个旋钮，按优先级调：

1. `dist` 加大（1.95 → 2.05）—— 最安全，车小一点
2. `fov` 加大（28 → 30）—— 车不变小但会变形，谨慎
3. 文案 `max-width` 收窄 —— 最后手段

窗口比 1440 更窄（比如 1280）时不要再挤，**直接走移动断点**。判断标准：车与文字中间余量 < 24px 就换布局。

### 2. 结尾车压 CTA

结尾段是唯一"文案居中、车也在中间"的段落，两者必然抢位置。实测下来唯一稳的解法是**让车只露出半个身子，被画面下边缘切掉**：

```js
{ p: 1.00, theta: -2.32, phi: 0.16, dist: 3.20, fov: 31, lookY: 0.70, ... }
```

`lookY` 抬到 0.70（相机同时跟着抬，相对角度靠 `sin(phi)·dist` 保持不变），车整体下移约 200px，车顶落在免责声明下方，车底被 ticker 切掉。

配套的版式改动同样重要：**免责声明写进文案块、放在 CTA 下方**

```html
<button class="btn reveal" data-goto="0">再次探索</button>
<p class="disclaimer reveal">独立创意演示页面 · 非官方 · 车辆数据仅作视觉呈现</p>
```

```css
.disclaimer{ margin-top:26px; font-size:10px; letter-spacing:.16em;
  color:rgba(244,241,232,.42);
  text-shadow:0 1px 10px rgba(0,0,0,.85), 0 0 22px rgba(0,0,0,.7); }
```

不要 `position:absolute; bottom:64px` 钉在页面底部——那个位置正好是车驶入的地方，文字永远压在车身上，黄底浅灰基本不可读。

### 2b. 这一段要等 4 秒再截

从第 5 段（`p=0.8`）滑到第 6 段（`p=1.0`）是一次 `theta` 1.0 rad + `dist` 1.0 的大移动，滚动阻尼 `1 - 0.006^dt` 决定了它要 3–4 秒才稳定。等 1.5 秒截出来的是"车还在往左飞"的中间帧，你会据此把 `lookY` 调错方向。**首屏等 2s，结尾等 4s。**

### 3. 滚动不同步

section 是 `100svh` 但浏览器有地址栏收起，`svh` 比 `vh` 稳。同时 `html { scroll-behavior: smooth }` 会让 `scrollTo` 有延迟，截图脚本里必须用 `behavior: "instant"`。

## 移动端：单独一套取景

```js
const portrait = w / h < 0.85;
const pDist = portrait
  ? (1.20 + 0.40 * Math.max(0, 1 - scrollC / 0.12) + 0.28 * Math.min(1, Math.max(0, (scrollC - 0.10) / 0.10)))
  : 1;
camera.fov = Math.min(46, cur.fov + (portrait ? 5 : 0));
const pOff = portrait ? 0.64 + 0.10 * Math.max(0, Math.min(1, (scrollC - 0.85) / 0.15)) : 0;
const lookY = cur.lookY - pOff;
```

四件事同时发生：

1. **首屏拉远到 1.60×，正文回落到 1.48×** —— 两个衰减曲线叠加：`1.20 + 0.40·(首屏项) + 0.28·(正文项)`。首屏要"在场感"所以近，正文文案是整幅宽度所以必须缩小 15%，否则车头一定压住段落。
2. **加 fov 5°** —— 竖屏视野窄，加 fov 比拉远更能保住"在场感"。
3. **抬高车身**（`pOff = 0.64`）—— 把车推到上半屏，文案在下半屏（`align-items: flex-end`）。这个值不嫌大：0.26 完全不够，车底会切进正文第一行。
4. **结尾段再多抬 0.10** —— 结尾文案是居中的，标题比正文区更靠上。

**检查构图必须打在段落上**（`p = 0 / 0.2 / 0.4 / 0.6 / 0.8 / 1.0`）。`p = 0.5` 截到的是"第 3 段滚完 + 第 4 段刚进"的交界，两段文案与车同屏，看起来像严重重叠——那是过渡帧，照着它调参只会把正确的参数改坏。

版式配套：

```css
@media (max-width:900px){
  .panel { align-items: flex-end; }         /* 文案贴底 */
  .copy::before {                            /* 渐变改成从下往上 */
    inset: auto -24px -80px -24px;
    background: linear-gradient(0deg, rgba(7,7,8,.94) 18%, rgba(7,7,8,.68) 52%, transparent);
  }
  .measure, .radar { display: none; }        /* 装饰元素在窄屏只是噪声 */
  .hero h1 { font-size: clamp(72px, 21vw, 140px); }
}
```

## 交互

- **视差**：`pointermove` → 归一化到 −1..1，`theta += px * 0.07`（桌面）/ `0.035`（移动）。静止 3 秒后按 `0.985` 每帧回零。
- **拖拽绕车**：`pointerdown` 在 canvas 上（不是 window，否则会拦文案的点击），累加 `dragX` 夹在 ±1.2，松手后缓慢回位。`canvas { touch-action: pan-y }` 保证手机上竖滑仍能滚页面。
- **呼吸**：`carPivot.rotation.y = sin(t*0.55) * 0.012`、`position.y = sin(t*0.9) * 0.002`。幅度极小，作用是"它活着"，大了就像坏了的 GIF。
- `prefers-reduced-motion` 时全部关掉（`idle`、呼吸、marquee、雷达）。

## 装饰元素的使用纪律

| 元素 | 用在哪 | 规则 |
|---|---|---|
| 超大背景水印字 | 只在首屏 | 透明度 0.025，`letter-spacing: -.09em` |
| 尺寸标注线 | 只在一段 | 一条横线 + 两端圆点 + 单位文字 |
| 速度线 | 只在一段（性能） | 4 条，不同 `animation-delay`，透明度 0.55 |
| 雷达圈 | 只在一段（智能） | 3 个同心圈 + conic-gradient 扫描 |
| 底部 ticker | 全站 | 复制一份内容做无缝，`translateX(-50%)` |

每种只出现一次。第二段再用同一种装饰，整站就开始像模板了。
