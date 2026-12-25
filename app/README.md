# 卡牌工坊 2.0（应用工程）

本目录是基于 [GaMKingAom/Holo-Card-Editor](https://github.com/GaMKingAom/Holo-Card-Editor) 克隆快照增量改造的简体中文版工程，当前处于阶段 5（联调、验收与交付）完成、首版发布包已生成（M5 待确认放行）。项目总体计划、决策与验收文档位于上一级工作区根目录（见 [项目开发计划](../docs/00-项目总览/项目开发计划.md)）。

## 上游基线与许可

- 上游仓库：<https://github.com/GaMKingAom/Holo-Card-Editor>
- 基线提交：`a186f14f875746dfb95b6a074ba4657564f9afb5`（`main`，2026-02-17）
- 获取方式：本机访问 `github.com` 被重置，无法执行 `git clone`；改由官方 `codeload.github.com` 下载该提交对应的源码快照后导入本仓库，提交历史未能保留，基线源码提交见本仓库第一个提交。
- 许可：GPL-3.0（见 [LICENSE](./LICENSE)）。全息卡面样式资源来自 [simeydotme/pokemon-cards-css](https://github.com/simeydotme/pokemon-cards-css)，上游 README 已署名；`@fontsource` 字体包（Itim / Sriracha / Charm）遵循各自 OFL 许可。

## 当前已实现

### 阶段 1：工程基线与简体中文版

- 上游基线导入、依赖锁定，`npm ci` / `npm run dev` / `npm run build` 通过。
- 全界面与卡面显示文案简体中文化；选项存储值仍为上游英文标识，兼容旧工程 JSON。
- 卡面中文字体回退、额外「微软雅黑（中文）」字体选项；修复卡面纹理浓度、背景透明度为 0 被默认值覆盖的问题；lint 清零。

### 阶段 2：立绘适配与 2:3 模板

- **2:3 模板**：逻辑尺寸 600×900，默认 2 倍导出 1200×1800（`src/config/template.js`、`CardStyles.module.css`、`App.jsx`）；`--card-aspect` 更新为 2:3。
- **立绘上传校验**：仅接受 PNG / GIF（按 MIME 或扩展名回退），单文件上限 25 MB，解码失败与超限给出中文提示并保留当前立绘；显示格式、尺寸与文件名徽标。
- **立绘构图**：新增 `framing` 数据（`fit: cover|contain`、`zoom`、`offsetX/offsetY` 归一化偏移、`rotation`、`opacity`、`blur`）；可在卡面立绘区域直接拖动定位，面板滑杆调整缩放 / 旋转 / 透明度 / 模糊，一键重置构图；不触发卡牌翻面，拖动时禁用倾斜。
- **GIF 支持**：GIF 立绘按原动画播放，全部帧共用同一个 DOM 元素与构图变换；裁剪由模板画框 `overflow: hidden` 完成。逐帧提取与动态 GIF 导出属阶段 3，尚未实现。
- **兼容迁移**：旧工程 JSON 的 `imagePos` 自动换算为 `framing`；新工程 JSON 保存 `framing` 与 `imageMeta`。
- **离线自托管（DEC-012）**：`@fontsource/itim`、`@fontsource/sriracha`、`@fontsource/charm` 本地打包字体，移除 Google Fonts 外链；全息样式远程纹理改为本地 `public/assets/textures/`（`base.css` 底纹用 `grain.webp`，`classic-holo.css` / `glitter-holo.css` 用 `metal.png`，`--glitter-texture` / `--sparkles-texture` 用 `glitter.png`）；`public/css` 中 `/img/` 引用改为 `/assets/textures/`。浏览器控制台不再出现外部请求失败错误，本地导出 PNG 约 0.2–0.6 s。

### 阶段 3：成品输出与卡牌工程数据

- **工程 schema v2**：新增稳定 `cardId`（UUID）与 `schemaVersion: 2`；保存 / 加载保持 `cardId`，旧工程 JSON 导入时自动补齐并生成新 `cardId`。`config/template.js` 新增 `CARD_SCHEMA_VERSION`、`createCardId`、`sanitizeFileName`。
- **静态 PNG 导出**：`src/services/exportService.js` 的 `exportCardPng`，复用隐藏导出容器 600×900，`pixelRatio: 2` → 1200×1800；缓存字体嵌入 CSS，透明圆角，文件名清理，错误由面板 `role="alert"` 展示。
- **动态 GIF 导出**：`exportCardGif` 用 `toSvg` 生成一次 SVG 模板，经 `ImageDecoder` 解析立绘 GIF 帧，逐帧替换 SVG 中立绘 data URL 后栅格化到 600×900 画布，再由 `gif.js` Worker（`/gif.worker.js`）编码；源帧 ≤ 36 时全部导出并保留原延时，超出时在完整循环内均匀采样 36 帧（保留总循环时长）；非 GIF 立绘导出单帧并提示。暂定参数：导出 600×900、最多 36 帧、源 GIF 最多 600 帧、背景 `#111111`（Q-02 待确认）。
- **封面 / 缩略图与收藏契约**：`src/services/collectionContract.js` 定义 Asset（SHA-256 `assetId` + 原始 Blob）、工程快照（不重复内嵌原图，`assetId` 引用）、CollectionItem（封面 PNG 600×900、缩略图 PNG 240×360）、`hydrateProjectFromSnapshot`、`updateCollectionItem`；`exportService.createCollectionItemFromProject(node, project)` 为「加入收藏」动作接口（界面按钮与 IndexedDB 存储按计划在阶段 4 接入）。
- **未保存状态标记**：面板标题旁显示「● 有未保存更改 / 未修改」；编辑置为未保存，保存 / 载入工程 JSON 后恢复。
- 导出面板新增「导出 PNG / 导出 GIF」两个按钮、GIF 进度条与完成 / 错误提示；生产构建与开发服务均完成 PNG / GIF 导出回归。

### 阶段 4：收藏库、展览与备份恢复

- **收藏库存储（DEC-014）**：`src/services/collectionStorage.js` 使用 IndexedDB 数据库 `card-workshop`（v1），含 `assets`（`assetId` 主键）、`items`（`id` 主键，`updatedAt` / `createdAt` 索引）、`meta` 三个对象仓库；写入走单事务，配额 / 不可用等错误映射为中文提示；删除记录时自动清理不再被引用的素材。
- **加入 / 更新收藏**：编辑器面板新增「⭐ 加入收藏」（已存在则显示「⭐ 更新收藏」）；`exportService.createCollectionPayloadFromProject` 生成 / 更新工程快照、Asset、封面 PNG（600×900）与缩略图 PNG（240×360）后写入 IndexedDB；成功后提示并清除未保存标记。
- **收藏库视图**：顶栏导航「制作卡牌 / 收藏库 N / ＋ 新建卡牌」；收藏库为 2:3 静态封面卡墙（GIF 卡带 GIF 角标），显示更新时间、本地存储估算、空库引导，支持移除单卡、清空收藏库，均经确认弹窗二次确认。
- **单卡展览**：点击封面或「查看」进入展览视图，用 `Card3D` hydration 后的工程重现 GIF 动图 / 全息 / 3D 倾斜与翻面；右侧信息栏显示序号、标题、GIF / 尺寸徽标、描述与更新时间，支持「上一张 / 下一张」（首尾禁用）与键盘方向键切换。
- **再次编辑三分支**：展览或卡墙进入编辑后，面板固定显示「💾 更新原卡 / 📄 另存为新卡 / 取消编辑（原收藏保持不变）」。更新原卡保留 `id`、`cardId`、`createdAt` 并刷新 `updatedAt`；另存为新卡生成新 `cardId` 与新记录、原记录不变；取消编辑或带未保存更改离开（顶栏导航 / 新建卡牌）均经确认弹窗且不改动原收藏。
- **整库备份与恢复（DEC-014）**：`src/services/backupService.js` 基于 `fflate` 生成单文件 ZIP（`manifest.json` + `assets/` + `items/` + `covers/` + `thumbnails/`，manifest 记录格式版本、计数、各文件字节数与小写 SHA-256），默认文件名 `卡牌工坊收藏库备份-YYYYMMDD-HHmm.zip`；恢复时逐项校验 ZIP 结构、`format` / 格式版本 / 数据版本、文件大小与 SHA-256、引用完整性，校验通过后弹窗确认再以单事务覆盖写入；非法、损坏或版本不兼容的备份包直接拒绝且不改动现有收藏库。
- 公共确认弹窗 `src/components/Common/ConfirmDialog.jsx`（`role="dialog"`，支持 Esc 取消、危险操作红色确认按钮）。

### 阶段 5：联调、验收与交付

- **可访问性（TASK-502）**：`src/index.css` 新增 `@media (prefers-reduced-motion: reduce)` 规则，在系统开启「减少动态效果」时缩短或停用界面过渡与动画；键盘与对比度抽检见工作区阶段 5 验证记录。
- **卡背图标修复**：`CardStyles.module.css` 卡背 `.cardBackLogo` 引用的 `url('vite.svg')` 在构建后指向不存在的 `/assets/vite.svg`（控制台 404 且卡背无图标）；改为拷贝到 `src/assets/vite.svg` 并以相对路径 `../../assets/vite.svg` 引用，由 Vite 内联进 CSS，生产控制台 0 报错。
- **发布包与一键启动**：面向最终用户的发布包生成于工作区 `release/卡牌工坊2.0/`（`dist/` + `启动卡牌工坊.bat` + `serve.ps1` + 使用说明 / 用户手册 / 发布说明 + 许可与声明 + 源码），由工作区 `scripts/build-release.ps1` 组装；`serve.ps1` 使用 Windows 内置 PowerShell `HttpListener` 仅监听 `127.0.0.1`，默认端口 `17860`，被占用时自动尝试后续端口并提示，检测到已有实例时直接打开浏览器。运行发布包不需要 Node.js 与网络。

## 环境与启动

- Node.js 建议 20.19+（本机固定使用 v26.15.1 / npm 11.21.3，Vite 7.3.1）。
- 本机全局 PATH 未安装 Node；使用工作区根目录 `.tools/node/node-v26.15.1-win-x64` 下的官方便携版（不随仓库分发）。在 Git Bash 中从 `app/` 目录执行：

```bash
export PATH="$(cd .. && pwd)/.tools/node/node-v26.15.1-win-x64:$PATH"
npm ci
npm run dev -- --host 127.0.0.1 --port 5173
```

构建与预览：

```bash
npm run build
npm run preview
```

面向最终用户的一键启动脚本与发布包已随阶段 5 提供：在工作区根目录执行 `scripts/build-release.ps1` 可重新生成 `release/卡牌工坊2.0/`（含 `dist`、`启动卡牌工坊.bat`、`serve.ps1`、用户文档与许可声明）；最终用户只需双击 `启动卡牌工坊.bat`，无需 Node.js 或联网。详见工作区 [README](../README.md) 与 [阶段 5 报告](../docs/04-开发记录/阶段报告/阶段5-联调验收与交付.md)。

## 已知事项

- 本机无法访问上游纹理原始地址（Cloudinary 返回 404，raw.githubusercontent 超时），离线自托管使用本地已有纹理替代，部分全息质感与上游原纹理可能有差异；后续可在阶段 5 视觉验收时替换为更接近原版的自制纹理。
- 动态 GIF 导出依赖 Chromium 的 `ImageDecoder`（WebCodecs），其它浏览器会提示不支持；GIF 上限当前暂定：导出 600×900、最多 36 帧、源 ≤ 600 帧、上传 ≤ 25 MB（Q-02 待确认）。
- GIF 不支持半透明，透明圆角填充 `#111111`；长源 GIF 被均匀采样时播放帧率会降低，面板会在完成后提示源帧数与采样结果。
- 卡牌预览默认缩放根据窗口高度自动适配（不小于 0.5），可在「视图设置」中手动调整。
- 收藏库数据仅保存在当前浏览器的 IndexedDB 中（同一浏览器、同一地址端口；更换地址或清除站点数据会看不到旧收藏），跨设备迁移 / 长期保存请使用「备份收藏库」导出的 `.zip`，并在新环境用「恢复备份」导入；恢复备份会覆盖当前收藏库。
- 开发模式（React StrictMode）下收藏缩略图的 blob URL 采用延迟回收以避免被提前释放；生产构建无此差异。
