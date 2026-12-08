# 3D Scroll Showcase

**给一个 3D 模型，做一个像汽车官网那样的一页式滚动网站。**

滚动时镜头绕着产品走，黑棚打光，六段文案各配一个卖点。产物是单个 `index.html`——双击就能打开，不用服务器。

![首屏](assets/hero.jpg)

## 用法

把这个链接和你的模型一起发给 AI：

```
请帮我安装这个 skill：
https://github.com/shaobeichen/3d-scroll-showcase

然后做 3D 滚动网站，模型在附件里。
```

它会自己克隆仓库、读完 `SKILL.md`，然后**先检查模型**（告诉你这个模型适合哪套光照方案），再问你缺的资料，最后逐屏截图给你确认。

不用记路径，不用手动 clone。Claude Code、WorkBuddy、Cursor 这类能读本地文件的 agent 都可以。

**如果你的 AI 装不了 skill**，把这句话发给它，效果一样：

```
读一下这个 skill，按它的流程把附件模型做成单页滚动网站：
https://raw.githubusercontent.com/shaobeichen/3d-scroll-showcase/main/SKILL.md
```

> 只做单产品单页。购物车、后台、多语言不在范围内。

## 效果

| 侧面全展 | 尾部 + 换色 |
|---|---|
| ![第二段](assets/perf.jpg) | ![换色](assets/repaint.jpg) |

| 收尾 | 移动端 |
|---|---|
| ![结尾](assets/finale.jpg) | ![移动端](assets/mobile.jpg) |

## 常见问题

**它凭什么能做出官网那种效果？**
关键不在渲染，在**先判断模型类型**：单网格烘焙贴图和多网格 PBR，走的是两套光照、两套换色。选错路线，后面怎么调灯都是发灰发白。这是整个流程第一条纪律，`SKILL.md` 第一节就在教怎么三分钟判定。

**模型多大合适？**
15MB 以内较稳。超过 30MB 先降面，否则首屏会白屏几秒。

**只支持 `.glb` 吗？**
是。`.gltf` 先转：`npx @gltf-transform/cli copy in.gltf out.glb`。

**产品方向歪了 / 背对镜头？**
一句话让它调：`模型正面朝向不对，帮我转到正对镜头。`

**换色后整片变纯色，或留下原色残边？**
让它重做，说「保留明度、只替换色相」。原理在 `references/04-repaint.md`。

**手机上文字压住模型？**
竖屏取景问题，不是缩放问题。说 `手机上文字压住模型了，调竖屏取景` 即可。

**不想用 AI，自己能改吗？**
可以，`templates/` 是可跑起点：`npm install` → 模型放到 `model/model.glb` → `npm run build` → 打开 `index.html`。参数在 `src/app.js` 顶部的 `CONFIG`。

**能商用吗？**
代码 MIT。模型、字体、商标的授权是另一回事，自行确认。

---

仓库不含 3D 模型文件，`assets/` 里的截图是本流程跑出的成品实拍。示例车型为小米 SU7，商标与外观设计权利归原权利人，与本项目无关联。
