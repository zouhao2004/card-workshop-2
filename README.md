# 卡牌工坊 2.0（应用工程）

本目录是基于 [GaMKingAom/Holo-Card-Editor](https://github.com/GaMKingAom/Holo-Card-Editor) 克隆快照增量改造的简体中文版工程，当前处于阶段 1（工程基线与简体中文版）。项目总体计划、决策与验收文档位于上一级工作区根目录（见 [项目开发计划](../docs/00-项目总览/项目开发计划.md)）。

## 上游基线与许可

- 上游仓库：<https://github.com/GaMKingAom/Holo-Card-Editor>
- 基线提交：`a186f14f875746dfb95b6a074ba4657564f9afb5`（`main`，2026-02-17）
- 获取方式：本机访问 `github.com` 被重置，无法执行 `git clone`；改由官方 `codeload.github.com` 下载该提交对应的源码快照后导入本仓库，提交历史未能保留，基线源码提交见本仓库第一个提交。
- 许可：GPL-3.0（见 [LICENSE](./LICENSE)）。全息卡面样式资源来自 [simeydotme/pokemon-cards-css](https://github.com/simeydotme/pokemon-cards-css)，上游 README 已署名。
- 上游 README 的功能说明、支持作者链接等原始信息可在基线提交中的 `README.md` 查看（`git show HEAD~1:README.md` 或对照上游仓库）。

## 当前已实现（阶段 1）

- 克隆上游基线并锁定依赖（`package-lock.json`）。
- 全界面与卡面显示文案简体中文化；选项存储值仍为上游英文标识，兼容旧工程 JSON。
- 卡面中文字体回退、额外「微软雅黑（中文）」字体选项；修复卡面纹理浓度、背景透明度为 0 时被当作默认值的显示问题。
- 清理上游部分未使用变量并忽略上游自带 `public/gif.worker.js` 的 lint 误报。

> 注意：阶段 1 尚未进行 2:3 模板适配、动态 GIF 导出、收藏库等阶段 2–4 功能；立绘裁剪、拖动定位与素材限制仍为上游能力。

## 环境与启动

- Node.js 建议 20.19+（本机固定使用 v26.15.1 / npm 11.21.3，Vite 7.3.1）。
- 本机全局 PATH 未安装 Node；阶段 1 使用工作区根目录 `.tools/node/node-v26.15.1-win-x64` 下的官方便携版（不随仓库分发）。命令示例（在 Git Bash 中）：

```bash
export PATH="$(cd .. && pwd)/.tools/node/node-v26.15.1-win-x64:$PATH"
cd app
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

- 上游 `index.html` 通过 Google Fonts 加载 `Itim`、`Sriracha`、`Charm` 字体，离线或受限网络下会回退到系统中文字体；离线化处理列入阶段 5 隐私与交付检查（风险登记表 R-13）。
- 卡牌模板与 PNG 导出当前为上游 `400×640`（比例 5:8），并不是已确认的 2:3；阶段 2 统一调整为 2:3。
- 立绘上传仍为上游的 `image/*` 单一主图逻辑，尚未实现任意比例裁剪视口、自由拖动定位与 GIF 全帧共用构图（阶段 2）。
