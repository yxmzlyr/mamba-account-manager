# 账号管理器

本地优先的账号密码管理工具。记录在各平台、游戏中注册过的账号，忘记时随时可查，也能一眼看清自己注册过哪些地方。

## 核心特性

- **分类管理**：内置「平台账号 / 游戏账号 / 其他」，支持自定义分类（图标 + 颜色）。
- **信息完整**：每个账号可记录账号、密码、网址、绑定邮箱、手机、标签、备注（区服、角色名等）。
- **主密码 + AES-256 加密**：整个账号库用 `scrypt` 派生密钥 + `AES-256-GCM` 加密后落盘，磁盘上只有密文。
- **搜索与键盘流**：`Ctrl K` 搜索，`↑↓` 选行，`Enter` 复制密码，`Ctrl E` 编辑，`Ctrl ⌫` 删除。
- **账号库状态台**：右栏常驻读数——账号/收藏/分类数量、三项安全体检（重复密码、短密码、长期未更新，可点击直达列表）、最近改动 5 条。
- **剪贴板保护**：复制密码后启动 36px 安全条，逐秒倒计时 + 进度线，可「立即清空」；明文密码 8 秒后自动重新遮蔽。
- **一键生成强密码**：长度 6–64 与字符集可调，加密安全随机源生成，附四段强度评估。
- **云同步**：把加密金库同步到任意云盘同步文件夹（OneDrive / 坚果云等），云端只看到密文，含三方哈希冲突检测。
- **TXT 批量导入**：把 `.txt` 直接拖进窗口即可导入；文件名（如「游戏账号.txt」）自动作为分类名，段内 `分类=xxx` 可覆盖单个账号。支持 `【标题】` + `字段=值` 键值对，可在「备份与导出」里下载模板。
- **密码强度（zxcvbn）**：用 Dropbox 的 zxcvbn 算法评估，能识别常见泄露密码、键盘连键、生日、重复字符，并给出中文改进建议。
- **防截屏 / 最小化即锁**：主窗口启用系统级内容保护（截图、录屏、任务栏预览都是空白），最小化立即锁定。
- **备份与恢复**：加密备份导出/导入；明文 JSON/CSV 导出/导入（迁移用）。
- **自动锁定**：闲置指定时长后锁定，需重新输入主密码；可设为「从不」。
- **自动更新**：内置更新源，设置里留空即用内置地址，点「检查更新」无需手填；检测并下载新版本，重启后生效。

## 设计

暗色专业工具风格，单一暖铜强调色 + 冷中性灰分层，界面靠「底色层级 + 1px 细线」而不是卡片与阴影。设计规范见 [`design/phase1-visual.md`](design/phase1-visual.md)（视觉）与 [`design/phase2-ux.md`](design/phase2-ux.md)（交互）。

## 技术栈

- Electron + Vue 3 + TypeScript + electron-vite
- 加密：Node 内置 `crypto`（scrypt + AES-256-GCM），零原生依赖
- 打包：electron-builder（NSIS 安装版 + 免安装便携版）

## 目录结构

```
src/
  main/          # 主进程：加密、数据层、同步、备份、更新、IPC
  preload/       # contextBridge 桥接
  renderer/      # Vue 3 渲染层
  shared/        # 主进程与渲染层共享的类型与接口
scripts/         # 工具脚本（图标生成、离屏 UI 截图验证）
build/           # 打包资源（应用图标）
design/          # 视觉与交互规范
release/         # 打包产物输出
```

## 开发与构建

```bash
npm install            # 安装依赖
npm run dev            # 本地开发（热更新）
npm run build          # 构建
npm run build:win      # 构建并打包 Windows exe
```

打包产物位于 `release/`：安装版 `账号管理器-Setup-x.y.z.exe`、便携版 `账号管理器-Portable-x.y.z.exe`、更新元数据 `latest.yml`。

### UI 截图验证

`scripts/preview.cjs` 用 mock 数据把应用跑起来，逐屏截图（锁屏、主界面、详情、表单、设置、窄窗口），不读写真实账号库：

```bash
env -u ELECTRON_RUN_AS_NODE ./node_modules/electron/dist/electron.exe scripts/preview.cjs
# 产物：.cache/shots/*.png
PREVIEW_EMPTY=1 ... scripts/preview.cjs   # 空账号库状态
```

## 数据与安全

- 数据文件：`%APPDATA%/mamba-account-manager/vault.mbb`（整体加密，无主密码无法读取）。
- 主密码只用于本地加解密，不上传任何服务器；主密码遗忘无法找回，建议定期做加密备份。
- 主密码的最小长度校验在界面层（至少 8 位），金库格式本身与长度无关。

## 更新说明

更新源已**内置**并指向本项目的 GitHub Releases：`https://github.com/yxmzlyr/mamba-account-manager/releases/latest/download/`（常量在 `src/shared/types.ts`，`electron-builder.yml` 的 `publish.url` 同步）。设置页自动回填、留空也回退到它，点「检查更新」无需手填地址。

**当前状态：v1.1.0 已发布**（三个资产齐全，`latest/download/latest.yml` 与 `latest/download/*.exe` 实测可直连下载）。

### 发布新版本（2 步，CI 自动完成）

源码已推到本仓库，推一个版本标签即可自动打包并发布（`.github/workflows/release.yml`，用 GitHub 自带的 `GITHUB_TOKEN`，无需本地 Token、不用开代理）：

```bash
# 1. 改 package.json 的 version（如 1.1.1），提交
git add -A && git commit -m "release: 1.1.1"

# 2. 打标签并推送，剩下的云端自动做
git tag v1.1.1 && git push && git push origin v1.1.1
```

CI 会校验「标签版本 == package.json 版本」，然后打包、上传 `latest.yml` + 安装包 + 便携版 + blockmap 到 Release。

> 实现细节：流水线用 `electron-builder --publish never` 打包，再用 `gh release create/upload --clobber` 上传 ——
> 因为 electron-builder 自带的 `--publish always` 在 CI 上出现过只上传部分资产的情况（`latest.yml` 缺失会导致客户端 404）。
> 发行说明放在 `.github/release-notes/<版本>.md`，CI 自动引用。
> 若某个 Release 是草稿或资产不全，提交信息里带 `[publish]` / `[repair]` 推一次即可转正或补齐。

> 仍可本地手动发布：`npm run build:win` 后把 `release/` 下三个文件拖到 Release 页。

> ⚠️ 两个硬性前提：仓库必须有**至少一个提交**（空仓库无法发布 Release，本项目已有一个初始 README 提交）；仓库必须是**公开**的（私有仓库的 Release 需要鉴权，自动更新取不到）。
> 资产文件名用 ASCII（`mamba-account-manager-*`），避免 GitHub 对中文名做百分号编码导致下载失败；软件展示名、安装界面、快捷方式仍是「账号管理器」。

## TXT 导入格式

```text
# 账号库导入模板（字段：账号 / 密码 / 网址 / 邮箱 / 手机 / 标签 / 备注 / 分类）
【Steam】
账号=your_steam_id
密码=your_password
网址=https://store.steampowered.com
标签=游戏,常用

---
【网易邮箱】
账号=name@163.com
密码=your_password
分类=平台账号
```

- 标题行支持 `【名称】`、`[名称]`、`## 名称` 三种写法；字段支持 `=`、`：`、`:` 分隔。
- 文件名（去掉 `.txt`）作为默认分类；段内 `分类=xxx` 覆盖单个账号；同名分类不存在时自动创建。
- 直接拖 `.txt` 进窗口，或在「设置 → 备份与导出 → TXT 批量导入」手动选择、下载模板。
