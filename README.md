# 卡牌工坊 2.0（应用工程）

本目录是基于 [GaMKingAom/Holo-Card-Editor](https://github.com/GaMKingAom/Holo-Card-Editor) 克隆快照增量改造的简体中文版工程，当前处于阶段 2（立绘适配与 2:3 模板）完成、M2 待确认放行。项目总体计划、决策与验收文档位于上一级工作区根目录（见 [项目开发计划](../docs/00-项目总览/项目开发计划.md)）。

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

> 尚未实现：动态 GIF 导出（阶段 3）、扩展版工程 JSON 数据契约与收藏库（阶段 3–4）、收藏库展览与回编（阶段 4）。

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

阶段 5 将提供面向最终用户的一键启动脚本与发布包。

## 已知事项

- 本机无法访问上游纹理原始地址（Cloudinary 返回 404，raw.githubusercontent 超时），离线自托管使用本地已有纹理替代，部分全息质感与上游原纹理可能有差异；后续可在阶段 5 视觉验收时替换为更接近原版的自制纹理。
- 动态 GIF 导出未实现；GIF 单文件上限当前为 25 MB，帧数 / 分辨率上限待阶段 3 实测确认（Q-02 剩余部分）。
- 卡牌预览默认缩放根据窗口高度自动适配（不小于 0.5），可在「视图设置」中手动调整。
