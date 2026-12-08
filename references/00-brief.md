# 00 · 开工前要拿到的资料（可直接发给用户）

这个文件本身就是提示词。想省事，把下面「给用户的一段话」整段发出去；想自己动手，看后半的「给 AI 的提示词」。

---

## 给用户的一段话（直接复制）

> 我可以把你的 3D 模型做成一页式产品站，效果参考附件截图：滚动时镜头绕着产品走，黑棚打光，最后能换色。
>
> 开工前我需要五样东西，缺的部分我可以按你的资料补：
>
> 1. **模型文件** —— `.glb` 最好（自带贴图）；如果是 `.gltf`，请把贴图文件夹一起打包。单文件最好在 15MB 以内，超了我先帮你降面。
> 2. **产品名 / 型号，和一句话主张** —— 就是首屏那行大字下面那句。比如"速度不是全部"这种，不是"高性能旗舰"。
> 3. **3–5 个卖点** —— 一段一个。有产品页/发布会稿/参数表直接丢给我，我来提炼成短句。
> 4. **3–6 个关键参数** —— 带单位和口径（比如"车长 5,007 mm"）。没有真实数据我就只做视觉，不编数字。
> 5. **配色** —— 一个主色 + 一个强调色；或者说"跟随产品本色"。
>
> 另外可选：参考网站（有的话我照着做）、logo、是否需要换色功能、发布到哪个域名。

**也不要给的东西**：整站 CMS、多产品列表、下单支付。这是单产品展示页，不是电商模板。

---

## 给 AI 的提示词（中文，粘进对话即可）

```
用 3D Scroll Showcase 这个 skill，把我的模型做成单页滚动站。

模型：<路径或附件>，约 <大小>，<车型/产品类型>。
产品：<名称>，主张是「<一句话>」。
卖点：<3-5 条，可以是大段资料>。
参数：<3-6 条，带单位>。
配色：主色 <#hex>，强调色 <#hex>；<是否要换漆，几个颜色>。
参考：<URL 或"无">。

要求：
1. 先做模型体检，告诉我走 baked 还是 pbr，为什么。
2. 六段镜头编排，每段一个卖点，桌面 1440×900 与移动 390×844 都要成立。
3. 每个滚动断点截图给我看，不要只说"做好了"。
4. 成品是单个 index.html，file:// 双击可开，不需要服务器。
```

## 给 AI 的提示词（English）

```
Build a single-page scrollytelling product site from my GLB using the
3D Scroll Showcase skill.

Model: <path/attachment>, ~<size>, <what it is>.
Product: <name>; tagline: "<one line>".
Selling points: <3-5, rough text is fine>.
Specs: <3-6, with units>.
Palette: primary <#hex>, accent <#hex>; <repaint yes/no, how many colours>.
Reference: <URL or "none">.

Requirements:
1. Inspect the model first and tell me whether it's a baked-atlas or a PBR
   mesh, and why that matters.
2. Six scroll sections, one selling point each; must hold up at both
   1440x900 and 390x844.
3. Screenshot every scroll breakpoint and show me. Don't just say "done".
4. Output a single index.html that runs from file:// with no server.
```

---

## 判断资料够不够

达不到下面任一条，先问，不要开工：

- 主张是**一句话**，不是一串形容词（"快，是一种语气" ✅ / "高性能智能电动旗舰轿车" ❌）
- 卖点每段能压到 **60 字以内**，压不下去说明这段该拆或者该删
- 参数有**单位和口径**（"0.195 Cd" ✅ / "风阻很低" ❌）
- 强调色只有**一个**（两个强调色 = 没有强调色）

## 资料不足时的降级方案

| 缺 | 怎么办 |
|---|---|
| 没有参数 | 首屏 meta 改成三个视觉标签（材质/工艺/尺寸），整个数字滚动段去掉 |
| 没有色板 | 从模型贴图里取主色，只做 1 个强调色；不做换漆 |
| 没有卖点 | 按「造型 / 结构 / 使用场景 / 细节」四段写，明确告知是占位文案 |
| 模型太大 | 先降面（见 `01-pipeline.md`），不要直接往页面里塞 30MB |
