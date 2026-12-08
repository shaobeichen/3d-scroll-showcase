# 04 · 像素级换漆（baked 模式）

## 问题

当整台车只有**一张烘焙 atlas**（车漆、玻璃、轮胎、内饰、车牌全在里面），你没有办法"把车漆材质的颜色改掉"——它们共用同一张图和同一个材质。改 `material.color` 会把玻璃、轮胎一起染。

唯一可行的做法：**在 atlas 上做像素级重着色，用颜色特征找出车漆区域。**

## 遮罩推导

车漆在 atlas 里满足三个条件，而且**只有它同时满足**：

```js
const warm = (r + g) * 0.5 - b;                       // 暖色度：车漆是黄/橙，warm 大
const sat  = mx ? (mx - mn) / mx : 0;                 // 饱和度：轮胎/内饰几乎无彩
const lum  = (0.30*r + 0.59*g + 0.11*b) / 255;        // 亮度：阴影里的车漆也要排除一部分

const mask = smoothstep(14, 58, warm)              // 暖色，14~58 之间线性过渡
           * smoothstep(0.18, 0.42, sat)           // 有彩
           * smoothstep(0.08, 0.26, lum);          // 不是纯暗部
```

三个 `smoothstep` 相乘 = 软遮罩，边缘不会出现硬切。

- 玻璃：偏蓝绿 → `warm` 低 → 排除
- 轮胎：`sat` 低 → 排除
- 内饰：`lum` 低 → 排除
- 车牌：白色 → `sat` 低 → 排除

**注意**：这套阈值是给"黄色车身"调的。如果原车身是蓝的/灰的，`warm` 判据完全不成立，必须换成"与主色相近"的判据：

```js
// 通用版：色相距离 + 饱和度 + 亮度
const hueDist = /* 在 HSV 空间里算与主色的最小色相环距离 */;
const mask = smoothstep(0.10, 0.26, hueDist) * smoothstep(0.12, 0.34, sat) * smoothstep(0.08, 0.26, lum);
```

先 `gltf-transform inspect` 或直接把 atlas 存成 PNG 看一眼，确认车漆的实际色相，再定阈值。

## 保留明暗

换色不能变成"一块纯色贴纸"，必须保留原来的光照：

```js
const k = Math.min(1.35, 0.26 + 1.10 * lum);   // 亮度 → 系数
d[i] = r * (1 - mask) + Math.min(255, target[0] * 255 * k) * mask;
```

`lum` 高的地方（高光）`k` 大 → 更亮；`lum` 低（阴影）→ 更暗。所以高光条带和轮拱阴影都还在。

`0.26 + 1.10 * lum` 这个斜率的经验值：斜率太小（0.6）车会变平，太大（1.6）高光会烧成白块。

## 完整函数

```js
function makePaintTexture(src, rgb, res = 2048) {
  const c = document.createElement('canvas'); c.width = c.height = res;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(src, 0, 0, res, res);
  const img = ctx.getImageData(0, 0, res, res);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i+1], b = d[i+2];
    const lum = (0.30*r + 0.59*g + 0.11*b) / 255;
    const mx = Math.max(r,g,b), mn = Math.min(r,g,b);
    const sat = mx ? (mx - mn) / mx : 0;
    const mask = smoothstep(14, 58, (r+g)*0.5 - b)
               * smoothstep(0.18, 0.42, sat)
               * smoothstep(0.08, 0.26, lum);
    if (mask > 0.004) {
      const k = Math.min(1.35, 0.26 + 1.10 * lum);
      d[i]   = r * (1-mask) + Math.min(255, rgb[0]*255*k) * mask;
      d[i+1] = g * (1-mask) + Math.min(255, rgb[1]*255*k) * mask;
      d[i+2] = b * (1-mask) + Math.min(255, rgb[2]*255*k) * mask;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;                    // 必须，否则上下颠倒
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}
```

## 三条铁律

1. **第一个色板 = 模型自带色，且 `baked: true` 跳过重绘。** 否则首屏颜色和模型原始色有偏差，用户会觉得"怎么和模型不一样"。
   ```js
   if (def.baked) {
     bodyMat.map = new THREE.Texture(baseImage);   // 走原始 atlas
     bodyMat.map.flipY = false;
     bodyMat.map.colorSpace = THREE.SRGBColorSpace;
     bodyMat.emissiveMap = bodyMat.map;
     bodyMat.needsUpdate = true;
     return;
   }
   ```

2. **换 `map` 必须同时换 `emissiveMap`。** 漏了这一步，新漆下面会透出旧漆（蓝色车上浮出黄色鬼影），而且这个 bug 只在深色漆时明显。

3. **结果必须缓存。** 2048² 逐像素约 30–60ms，五次点击不缓存会明显卡。
   ```js
   const paintCache = new Map();
   if (!paintCache.has(i)) paintCache.set(i, makePaintTexture(base, def.color, 2048));
   ```

## 色板设计

- 3–6 个，**第一个是原色**
- 名字给中英双行（`海湾蓝 / BAY BLUE`），比单中文更"官网"
- 色卡 chip 用 `linear-gradient(145deg, 亮, 暗)` 而不是纯色块，模拟球面光照
- 选中态用 `box-shadow: 0 0 0 2px var(--bg), 0 0 0 3.5px var(--accent)` 做双环
- 深色板（近黑）要给 `k` 加个下限，否则整块死黑：`k = Math.max(k, 0.55)`（按需）

## 已知不由换漆解决的部分

玻璃的偏暖色调、灯组里的 LED、轮毂的拉丝——这些是烤在 atlas 里的**结构**信息，换色不改它们。想改只有重新做模型或者在 3D 里单独建模。这一点在交付时明确说，不要承诺。

## 用 PBR 模型时完全不同

`pbr` 模式下不需要这套东西。直接：

```js
paintMat.color.set(hex);     // 或者
paintMat.clearcoatRoughness = 0.12;
```

前提是能准确定位车漆材质（用 `01-pipeline.md` 的体检脚本 + 面数/包围盒判据）。
