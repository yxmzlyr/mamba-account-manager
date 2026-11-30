# 账号管理器 · 视觉方向规范（Phase 1）

> 风格定位：**暗色专业工具**（1Password / Raycast / Linear 的工具质地，非赛博朋克）。
> 一句话美学主张：**全站只保留一个暖色（铜），其余全部收敛为冷中性灰；界面从"卡片拼装"改为"底色分层 + 1px 细线"的连续平面。**

---

## 0. 代码现状补充发现（影响落地）

- `src/main/index.ts` → `backgroundColor: '#f5f6f8'`，暗色化后启动会闪白屏，必须改为 `#131417`。
- 三栏背景其实各不相同（Sidebar `--bg-sidebar`、AccountList `--bg`、AccountDetail `--surface`），但浅色下三者色差只有 2–3%，这是"三栏一个白度"的根因。属结构问题，换色号解决不了，需按 §2.1 重排层级。
- 现有 `--radius-sm:8 / --radius:10 / --radius-lg:14` 是"糖果圆角"组合；`AccountList.vue` 的 `.empty-icon`（72×72 / 20px 圆角 / `--primary-soft` 底）是 AI 味最重的一处。
- `Icon.vue` 全局 `stroke-width: 1.8`，暗底上偏粗，降到 1.5。
- 滚动条 thumb 现为 `#d3d7de`，暗色下会变成白条，必须换。

---

## 1. 完整设计令牌（Dark Theme）

中性色统一采用 **H≈222 / S 8–9% 的冷灰**，饱和度极低。全站唯一暖色是铜——**冷底 + 单一暖色**，是"专业工具"和"AI 模板"最直观的分水岭。

```css
:root {
  /* ===================== 背景层级：6 级 · 每级亮度差 2–4% ===================== */
  --bg-void:      #0b0c0e; /* 锁屏/全屏底，整站最暗 */
  --bg-rail:      #0d0e11; /* 左侧导航栏：比主内容更暗，把导航"压"到后面 */
  --bg-app:       #131417; /* 主内容区（账号列表列） */
  --bg-panel:     #17181c; /* 右侧详情面板/状态台：比列表略亮，形成"浮起" */
  --bg-surface:   #1a1b1f; /* 卡片、内嵌 value 块 */
  --bg-raised:    #22242a; /* 浮层：下拉、菜单、Toast、pressed 态 */
  --bg-input:     #101114; /* 输入框底：比所在面更暗，做出"凹槽"感 */
  --bg-hover:     #1d1e23; /* 行 hover */
  --bg-active:    #24262c; /* 行 pressed */

  /* ===================== 文字层级 ===================== */
  --text-1:       #e6e7ea; /* 主文字。对 #131417 ≈ 13.5:1，AA/AAA 均过 */
  --text-2:       #a2a6ae; /* 次要文字/正文说明。≈ 7:1，AA 过 */
  --text-3:       #7b7f89; /* 弱化：时间、计数、label。≈ 4.5:1，刚好 AA */
  --text-4:       #4e5158; /* 禁用/装饰占位。仅限 disabled 与纯装饰 */
  --text-invert:  #171008; /* 铜色按钮上的字：深暖棕黑 */

  /* ===================== 边框（暗色里边框远比阴影重要） ===================== */
  --line:          #23252b; /* 分割线/列表行分隔 */
  --line-strong:   #2e3138; /* 控件边框：按钮、输入框、面板边界 */
  --line-emphasis: #3d4048; /* hover 时的控件边框 */

  /* ===================== 强调色：暖铜橙 ===================== */
  --copper:        #d98a50; /* 主色。对 #131417 ≈ 7:1 */
  --copper-hover:  #e69a63;
  --copper-active: #c07840;
  --copper-text:   #e8a878; /* 铜色文字：小字号更易读 */
  --copper-soft:   #2a211a; /* 12% 铜柔化底：仅限选中行底色、状态胶囊 */
  --copper-line:   #6b4426; /* 暗底上的铜色描边 */
  --copper-ring:   rgba(217, 138, 80, 0.30); /* focus 外环 */

  /* ===================== 语义色（暗色柔化版） ===================== */
  --danger:       #e0575d;  --danger-soft:  #2b1a1c;  --danger-line:  #6b2f33;
  --warning:      #dda24b;  --warning-soft: #2b2317;  --warning-line: #6a4d22;
  --success:      #4aa87c;  --success-soft: #16251e;  --success-line: #2c5343;
  --info:         #5a94d6;  --info-soft:    #151f2b;  --info-line:    #2b4459;

  /* ===================== 圆角：故意不统一，也不糖果化 ===================== */
  --r-xs:   3px;
  --r-sm:   5px;   /* 按钮、输入框、列表行、图标按钮 */
  --r-md:   8px;   /* 卡片、内嵌 value 块、Toast */
  --r-lg:  10px;   /* Modal、浮层容器 */
  --r-pill: 999px; /* 仅限状态胶囊与头像 */
  /* 禁止值：12 / 14 / 16 / 20px */

  /* ===================== 间距阶梯（4 基数，保留 12 这个密度关键档） ===================== */
  --s-1: 2px;  --s-2: 4px;  --s-3: 6px;  --s-4: 8px;  --s-5: 12px;
  --s-6: 16px; --s-7: 20px; --s-8: 24px; --s-9: 32px; --s-10: 48px;

  /* ===================== 字体栈 ===================== */
  --font-sans: 'Segoe UI Variable Text', 'Microsoft YaHei UI', 'Microsoft YaHei',
               'Source Han Sans SC', 'HarmonyOS Sans SC', 'PingFang SC', system-ui, sans-serif;
  --font-mono: 'Cascadia Mono', 'JetBrains Mono', 'Consolas', 'SF Mono', 'Menlo', monospace;

  /* ===================== 字号阶梯：必须有跳跃 ===================== */
  --fs-micro:   11px; /* 分组标签、计数、角标。配 letter-spacing: .08em */
  --fs-meta:    12px; /* 时间、标签、辅助说明 */
  --fs-sm:      13px; /* 列表副标题、正文说明 */
  --fs-base:    14px; /* 正文、列表主标题 */
  --fs-lg:      15px; /* 面板标题、强调行 */
  --fs-xl:      20px; /* 详情页大标题 */
  --fs-display: 26px; /* 状态台数字、锁屏标题 */
  --lh-tight:   1.25;
  --lh-normal:  1.55;
  --lh-loose:   1.7;
  --tracking-label: .08em;

  /* ===================== 动效 ===================== */
  --dur-1: 100ms; /* 颜色/背景 */
  --dur-2: 150ms; /* hover、focus */
  --dur-3: 220ms; /* 面板进出、Modal */
  --ease-out:    cubic-bezier(.22, .61, .36, 1);
  --ease-in-out: cubic-bezier(.4, 0, .2, 1);

  /* ===================== 阴影：暗色里只给浮层用 ===================== */
  --shadow-pop: 0 12px 32px rgba(0, 0, 0, .55), 0 0 0 1px var(--line-strong);
}
```

### 1.1 阴影使用铁律
全站只有 `.modal / .menu / .toast` 三类元素允许 `--shadow-pop`。**卡片、侧栏、列表行、按钮一律无阴影。**
理由：暗色背景上阴影几乎不可见，堆叠阴影只会产生脏灰雾；"每个容器都带阴影"是最典型的模板签名。

### 1.2 等宽字体细节（账号 / 密码 / 数字）
```css
.mono {
  font-family: var(--font-mono);
  font-weight: 450;        /* 暗底上的等宽普遍"显胖"，用 450 而非 500 */
  letter-spacing: .01em;
  font-variant-numeric: tabular-nums;
  font-feature-settings: 'zero' 1; /* 斜杠零，区分 0/O —— 密码场景刚需 */
}
.password-mask {
  letter-spacing: .12em;   /* 圆点掩码必须拉开，否则糊成一条 */
  -webkit-text-security: disc;
}
```

### 1.3 强调色使用禁区（写死）
`--copper*` 只允许出现在 **五处**：① 主按钮底 ② 选中指示条（2px inset）③ 状态圆点 ④ focus 环 ⑤ 锁屏那一处装饰短横线。
**禁止**用于：图标空态底色、普通 tag 背景、导航选中块底色、页面标题、正文链接、分隔线、图表大面积填充。
全屏铜色像素面积控制在 **≤3%**。

---

## 2. 三个关键界面的视觉规范

### 2.1 主界面三栏（窗口 1180 宽下：232 / 自适应 / 372）

| 栏 | 底色 | 分隔方式 | 宽度 |
|---|---|---|---|
| 侧栏 | `--bg-rail` `#0d0e11` | **不画右边框**，靠比列表更暗 3% 的底色差异分隔 | 232px |
| 账号列表 | `--bg-app` `#131417` | 与侧栏靠底色差；自身无边框 | flex:1，min 300px |
| 详情 / 状态台 | `--bg-panel` `#17181c` | **唯一有边框的栏**：`border-left: 1px solid var(--line)` | 372px |

**为什么只留一处边框**：三栏全画 1px 就是现在的"乐高格子"感；三栏全不画会糊在一起。**只让最"浮起"的那一栏用 1px 线确认边界**，其余靠明度。

**侧栏条目**
- 行高 32px，`padding: 0 8px`，`--r-sm`，图标 16px / `stroke-width: 1.5` / `--text-3`
- 选中态：
```css
.nav-item.active {
  background: #1b1c21;
  box-shadow: inset 2px 0 0 var(--copper); /* 左侧 2px 铜条：唯一的位置信号 */
  color: var(--text-1);
}
.nav-item.active .icon { color: var(--copper); }
.nav-item .count { font: 500 11px/1 var(--font-mono); color: var(--text-4); }
```
- 分组标签「分类」：11px / `--text-4` / `letter-spacing: .08em`
- 品牌区：logo 方块 34px/9px 圆角/实心主色 → **20px 单色线性 logo + 15px/500 文字**，下方 `1px --line` 收断

**账号列表：连续行 + 细分隔线，不要卡片**
```css
.row {
  height: 52px;
  padding: 0 16px 0 18px;
  display: flex; align-items: center; gap: 12px;
  border-radius: 0;
  background: transparent;
  box-shadow: inset 0 -1px 0 var(--line);
  transition: background var(--dur-1) var(--ease-out);
}
.row:hover { background: var(--bg-hover); }
.row.selected {
  background: #1e2025;
  box-shadow: inset 2px 0 0 var(--copper), inset 0 -1px 0 var(--line);
}
.row .title    { font-size: 14px; font-weight: 400; color: var(--text-1); }
.row.selected .title { font-weight: 500; }
.row .sub      { font-size: 12px; color: var(--text-3); }
```
- 分类标记：**取消 34×34 圆角方块底**，改 18px 单色线性图标（分类色亮度压到 70%），左缘对齐 18px
- 右侧 `chevron-right` **删掉**
- 搜索框：去描边，`background: var(--bg-input)`，`--r-sm`，高 34px；focus `box-shadow: 0 0 0 1px var(--copper-line), 0 0 0 3px var(--copper-ring)`
- 列表头：标题 15px/500，计数 `11px mono --text-4` 紧随其后，间距 8px
- 「新增」按钮从主色实心降级为 **`--bg-surface` 底 + `1px --line-strong` 描边 + `--text-1` 文字**

### 2.2 右侧 372px「账号库状态台」——永不留空（核心改造）

未选中时显示状态台；左对齐、信息密集、不用卡片、用 1px 细线分节。容器 `padding: 28px 24px`：

1. **Eyebrow**：`账号库` — 11px / `--text-4` / `letter-spacing: .08em`
2. **三个数字（横向三段，左对齐）**：账号 / 分类 / 收藏
   - 数字 `26px / 500 / var(--font-mono) / tabular-nums / --text-1`
   - 标签 `11px / --text-4` 放在数字**下方**（避免"指标卡"套路）
   - 段间 24px，**不加边框、不加底色、不画卡片**
3. **分隔线** `1px --line`，上下各 24px
4. **安全检查**（3 行，行高 30px）
   - `● 主密码强度` → 右对齐 `良好`（`--success`）
   - `● 自动锁定` → `5 分钟`
   - `● 最近备份` → `3 天前`（>7 天转 `--warning`）
   - 状态点 6px 圆用语义色；label 13px `--text-3`，值 12px mono `--text-2` 右对齐
5. **分隔线**
6. **最近更新**（5 条，行高 34px）
   - 分类色点 5px + 名称 13px `--text-2` + 相对时间 11px mono `--text-4` 右对齐
   - hover 文字转 `--text-1`；点击即 `selectAccount(id)`
7. **底部固定区**（`position: sticky; bottom: 0`，`padding-top: 16px`，上方 `1px --line`）
   - 铜色主按钮「新增账号」`height 36 / padding 0 16 / --r-sm`，右侧 `11px mono --text-4` 写 `Ctrl N`

选中账号后本栏切换为详情，但要改：
- `.cat-dot` 40×40 圆角方块 → 删掉，改 18px 线性分类图标 + 分类名 11px
- `.value-row` 的 `--surface-2` 底 + 8px 圆角 → `background: var(--bg-input); border-radius: var(--r-sm); height: 32px`
- 字段间距 16px → **10px**
- 字段 label 12px `--text-3`，与 value **同行左对齐**（`width: 56px`），不做上下堆叠
- 底部「更新于」保留，11px mono `--text-4`

### 2.3 锁屏：让"门是关着的"

- **背景**：`--bg-void` `#0b0c0e`，仅允许一处极轻暗角：
  `background: radial-gradient(120% 90% at 50% 42%, #0e0f12 0%, #08090b 100%);`
  这是**暗角**（中心亮、四周更暗），不是"顶部一坨蓝白光晕"。
- **布局不居中**：内容块 `width: 300px; position: absolute; left: 12vw; top: 50%; transform: translateY(-46%);`
- **左上角常驻**：`账号管理器 / VAULT` — 11px mono / `--text-4` / `letter-spacing: .16em`，`24px` 内边距
- **主标题**：`已锁定` — 26px / 600 / `--text-1` / `--lh-tight`，**前面不加任何图标方块**
- **副标题**：`输入主密码以解锁本地加密库` — 13px / `--text-3`，`margin-top: 8px`
- **短横线**：`width: 32px; height: 1px; background: var(--copper-line); margin: 22px 0;` —— 全屏唯一铜色，作用类似"封条"
- **输入框**：无边框、无底色，只有 `border-bottom: 1px solid var(--line-strong)`，`height: 42px`，`font: 15px var(--font-mono); letter-spacing: .12em`；focus 仅底线转 `--copper`，**无外环、无背景变化**
- **主按钮**：**不用 `block` 通栏大按钮**。铜底 `height 36 / padding 0 18 / --r-sm`，**右对齐**在输入框下 20px；文字 `解锁` + 右侧 `→` 12px
- **错误态**：仅底线转 `--danger` + 下方 12px `主密码不正确`。禁止抖动动画、禁止整体变红、禁止 Toast
- **左下角常驻**：`AES-256-GCM · 仅本地存储` 11px mono `--text-4`；右下 `第 2 次尝试` 同规格
- 无卡片、无 `--shadow-lg`、无 logo 方块；整屏最大圆角 5px

`SetupScreen` 同构复用（左对齐、无卡片、同一短横线），密码强度条改为 4 段 `3px` 细条、间距 4px、未激活段 `--line`、激活段用语义色。

---

## 3. 「去 AI 味」手法清单（12 条）

1. **禁止任何径向/大面积渐变光晕背景**（现有 `LockScreen` / `SetupScreen` 的 `radial-gradient(#e8edff)` 必须删）。它是 AI 模板的头号签名。
2. **禁止"圆角方块包线框图标 + 标题 + 副标题 + 主色按钮"三段式空态**（现有 `AccountList.vue` `.empty` 完全命中）。空态必须是**信息面板或任务清单**，且左对齐。
3. **强调色面积 ≤ 全屏 3%，且只出现在五处固定位置**。颜色一多就会出现"主色到处贴"的模板感；铜色应是标点，不是句子。
4. **圆角不许统一、更不许糖果化**：控件 5px / 容器 8px / 浮层 10px，禁 12·14·16·20。
5. **阴影与边框二选一**：卡片不阴影（用底色分层）、控件用 1px 边框、浮层才阴影。
6. **字号必须有跳跃**：除 11/12/13/14 外必须出现 20/26；字重只用 400/500/600，正文禁 700。
7. **允许不对称、允许不居中**：锁屏左偏 12vw、状态台数字左对齐、空态左对齐。
8. **一屏内必须出现三种信息密度**：列表行 52px（中）、详情字段间 10px（紧）、区块间 28px（松）。
9. **图标统一 16px 网格 / `stroke-width: 1.5` / 只用 `--text-2`、`--text-3`**；禁止给图标套彩色圆角底板。
10. **所有数字 `tabular-nums` + 等宽**，含计数、时间、密码。
11. **动效只做 100–220ms 的 `opacity / background-color / border-color / transform`**。禁止 hover 上浮 + 大阴影、脉冲发光、无限循环、`transition: all`。
12. **不要每栏都"标题 + 计数徽章"、不要 emoji 图标、不要 pill 标签泛滥**。

---

## 4. 头号改动建议（Phase 2 / 3 的锚点）

> **全站只保留一个暖色（铜），其余收敛为冷灰；界面从"每个元素都是一张卡片"改成"底色分层 + 1px 细线"的连续平面。**

理由：这一条同时消解"三栏同款白卡""每个容器都边框+阴影""每个容器都立起来"的**共同根因**。专业感真正的来源——1Password / Linear / Raycast 都不靠卡片和阴影，靠明度分层 + 极细的线。更关键：这部分**无法被模板库一键复制**。

配套第二锚点：**右侧 372px 永不空白，未选中即「账号库状态台」**。

---

## 5. 落地检查清单（给 Phase 3 工程侧）

- [ ] `src/main/index.ts` 的 `backgroundColor` → `#131417`
- [ ] `index.css` 全量替换令牌；**删除 `--primary*` 命名**，新增 `--copper*`
- [ ] `body` 背景 `--bg-app`；`::selection` → `--copper-soft` + `--text-1`
- [ ] 滚动条：宽 8px、thumb `#2e3138`、hover `#3d4048`、track 透明
- [ ] `BButton` 主按钮：`background: var(--copper); color: var(--text-invert);` hover `--copper-hover`、active `--copper-active`、focus-visible `0 0 0 3px var(--copper-ring)`；删除 `translateY(1px)`；`--r-sm` 改 5px
- [ ] `BModal`：`background: --bg-panel`、`--r-lg`(10px)、`--shadow-pop`、overlay `rgba(0,0,0,.62)`
- [ ] `Sidebar` / `AccountList` / `AccountDetail` 按 §2.1、§2.2 重排背景与选中态
- [ ] `LockScreen` / `SetupScreen` 按 §2.3 重做，删除全部卡片与光晕
- [ ] `AccountDetail.vue` 的 `.placeholder` 分支整体替换为状态台
- [ ] 全局搜索残留并清除：`#4f6ef7`、`#eef1fe`、`#c9d3fd`、`#e8edff`、`#f5f6f8`、`--radius-lg: 14px`、`#f5a623`（收藏星改 `--copper`）、`#e7e9ee`（SetupScreen 强度条底色）

## 6. 明确「避免什么」（防返工）

- 不要做"暗色 + 霓虹描边 + 玻璃拟态"的赛博朋克变体。
- 不要在暗色上用纯 `#fff` 文字或纯 `#000` 背景。
- 不要把铜色做成满地按钮的主色（它是标点，不是句子）。
- 不要给列表行加圆角、加卡片间距、加阴影。
- 不要用 `--r-pill` 做按钮和标签（只留状态胶囊与头像）。
- 不要保留任何 `radial-gradient` 背景光晕（锁屏暗角除外）。
- 不要在图标后面加彩色底板。
- 不要保留 `transition: all`。
- 不要用"三栏各画 1px 边框"来分隔——只有右侧那一栏画。