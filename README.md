# 3D Scroll Showcase

给一个 GLB 模型，得到一个双击就能打开的一页式 3D 滚动产品站——滚动时镜头绕着产品走，黑棚打光，六段文案各配一个卖点，末尾可换配色。产物是**单个 `index.html`**，three.js 和模型全部内联，不需要服务器。

![首屏](assets/hero.jpg)

## 怎么用这个 skill

**1. 装到 skill 目录**

```bash
# WorkBuddy
git clone https://github.com/shaobeichen/3d-scroll-showcase.git ~/.workbuddy/skills/3d-scroll-showcase

# Claude Code
git clone https://github.com/shaobeichen/3d-scroll-showcase.git ~/.claude/skills/3d-scroll-showcase
```

**2. 开一个新对话**，把模型拖进去，说一句：

> 用 3D Scroll Showcase，把这个 glb 做成官网那种滚动页。

下面这些说法也能命中，不用背命令：

- 「我的模型能不能放到网页上转起来？」
- 「给这个产品做个发布会落地页，像汽车官网那样」
- 「做一个能换颜色的单页产品展示」

**3. 确认它真的接手了**：命中时它第一件事是**做模型体检**（告诉你走 baked 还是 pbr），并反问你缺的资料。如果一上来直接写 HTML、不体检也不问，就是没加载到——直接点名「用 3d-scroll-showcase 这个 skill」。

> 装完没反应，查三件事：目录名是 `3d-scroll-showcase`；`SKILL.md` 就在该目录下（没套一层 `src/`）；确实开了新对话。

## 附加语句

只给一句话也能跑，但文案和参数会是占位的。想要成品可用，用这版把五件套填进去：

```
用 3D Scroll Showcase 把这个 glb 做成单页滚动站。

模型：./chair.glb，约 8MB，一把办公椅。
产品：型号 C-200，主张是「坐八小时，忘了它存在」。
卖点：网布透气不闷汗；腰托随动；12 年质保；承重 150kg。
参数：座高 420–520 mm；承重 150 kg；整椅重 18.5 kg。
配色：主色 #1A1A1A，强调色 #C8FF3D；要换色，3 个颜色。
参考：https://example.com/chair（没有就写"无"）
```

想控得更细，在后面追加一句就够：

| 想要 | 追加这句 |
|---|---|
| 段数少一点 | `只要四段，不要六段。` |
| 先看首屏再继续 | `先给我首屏截图，我确认了再做后面几段。` |
| 不要换色 | `不要换色功能，右侧色卡去掉。` |
| 首屏别压字 | `首屏模型居中、标题在上方，不要文字压在模型上。` |
| 结尾要转化 | `结尾放一个「预约到店」按钮，链接 https://...` |
| 不编数据 | `没有真实参数就只做视觉，不要编数字。` |

**这几句别说**：「帮我做个炫酷的网站」（没产品、没卖点，只能编）、「要高级感」（不是可执行指令，改成「黑底、单一强调色、不要渐变」）、「八段吧多讲点」（超过 5 段读者滚动疲劳，文案会被压到没内容）。

## 效果

| 侧面全展 | 尾部 + 换色 |
|---|---|
| ![第二段](assets/perf.jpg) | ![换色](assets/repaint.jpg) |

| 收尾 | 移动端 |
|---|---|
| ![结尾](assets/finale.jpg) | ![移动端](assets/mobile.jpg) |

## 常见问题

**clone 下来没看到模型文件？**
故意的。仓库只放代码和自己截的图，模型授权由使用者解决。用 skill 时把模型拖进对话即可。

**支持 `.gltf` 吗？**
只吃 `.glb`。`.gltf` 先转：`npx @gltf-transform/cli copy in.gltf out.glb`。

**模型多大合适？**
15MB 以内较稳。超过 30MB 先降面（见 `references/01-pipeline.md`），否则首屏会白屏几秒。

**产品方向歪了 / 背对镜头？**
改 `templates/src/app.js` 里的 `CONFIG.yawFix`，或直接在对话里让它调。

**换色后整片变纯色，或留下原色残边？**
别用"替换颜色"，要用"保留明度、替换色相"。原理在 `references/04-repaint.md`。

**手机上文字压住模型？**
竖屏取景问题，不是缩放问题。距离补偿和抬升两个都要给，见 `references/03-choreography.md`。

**不想装 skill，只想自己改代码？**
可以。`templates/` 就是可跑起点：`npm install` → 模型放到 `model/model.glb` → `npm run build` → 打开 `index.html`。参数全在 `src/app.js` 顶部的 `CONFIG`。

**能商用吗？**
代码 MIT。模型、字体、商标的授权是另一回事，自行确认。

---

`assets/` 里的截图是同一套流程跑出的成品实拍，仅作参考；仓库不含任何 3D 模型文件。示例车型为小米 SU7，商标与外观设计权利归原权利人，与本项目无关联。代码部分 MIT，见 [LICENSE](LICENSE)。
