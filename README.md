# t34-active.github.io

陈思腾（720）的个人主页。手写 HTML / CSS / JavaScript，没有前端框架和第三方追踪。样式以 `style.css` 为主，Tailwind 只用来写新区块的布局工具类，产物已提交，GitHub Pages 不需要构建。

线上地址：<https://t34-active.github.io/>

## 本地预览

任选一个静态服务器，直接打开 `index.html` 也可以（部分交互如剪贴板需要 http 环境）：

```bash
python -m http.server 4173
# 或
npx serve .
```

然后访问 <http://127.0.0.1:4173/>。

## 目录

```
index.html              页面结构、SEO/OG、项目详情模板
404.html                404 页
assets/
  css/style.css         组件样式与设计 token（在 @layer components 里）
  css/tailwind.src.css  Tailwind 入口：主题映射 + 内容扫描
  css/tailwind.css      构建产物（已提交，勿手改）
  js/data.js            GitHub 数据（自动生成，勿手改）
  js/main.js            交互：主题、导航、滚动、弹层、热力图
  img/                  头像、OG 图、touch icon
package.json            Tailwind CLI 脚本
scripts/sync-github.mjs 拉取 GitHub 数据并生成 data.js
favicon.svg
robots.txt / sitemap.xml
.nojekyll               GitHub Pages 跳过 Jekyll
```

## 更新数据

前提：本机 `gh` 已登录（`gh auth status`）。

```bash
node scripts/sync-github.mjs
```

会更新 `assets/js/data.js`：贡献日历、MDN PR 数、公开仓库。提交后重新部署即可。

## 改文案

- 页面正文、章节：`index.html`
- 五个项目详情：`index.html` 末尾的 `<template id="case-*">`
- 颜色、字号、间距：`assets/css/style.css` 顶部 `:root` 与 `[data-theme="light"]`

## 样式

- 组件和定制件写在 `assets/css/style.css`，整体放在 `@layer components`，Tailwind 的工具类才能覆盖它们。
- 新区块的布局、间距、字号直接用 Tailwind 工具类，例如 demo 区；颜色、圆角、字体走 `tailwind.src.css` 里映射好的 token（`border-line`、`rounded-card`、`text-muted` 等）。
- 改完 HTML 后重新生成工具类：

```bash
npm install          # 首次
npm run build:css
```

`assets/css/tailwind.css` 是提交进仓库的产物；本地开发也可以 `npm run watch:css`。

## 部署

GitHub Pages 从 `main` 分支根目录发布。推送后自动构建：

```bash
git add -A
git commit -m "更新个人主页"
git push origin main
```

首次开启 Pages（已完成过一次即可跳过）：

```bash
gh api repos/T34-active/t34-active.github.io/pages \
  -X POST -f "source[branch]=main" -f "source[path]=/"
```

## 说明

- 默认暗色，右上角可切亮色；偏好存在 `localStorage.theme`。
- 字体使用系统字体栈，不加载外部字体或 CDN，国内访问无额外依赖。
- 不含统计脚本、Cookie 或第三方请求。
