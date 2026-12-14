# 医背 · 移动版

把「医背 1.33」发布成手机上可以“添加到主屏幕”的 PWA。

线上地址：https://chenmoailw.github.io/

## 仓库分工

- `chenmoailw/yibei-mobile`（本仓库）：只放构建物料，不放成品
  - `build/transform.js`：从线上 1.33 页面取回源码，剥掉预览宿主，注入移动端适配与 PWA 元信息
  - `build/make-icons.js`：程序化生成 192 / 512 图标，不依赖图像库，仓库里不存二进制
  - `src/mobile.css` `src/mobile.js`：移动端适配样式与行为补丁
  - `manifest.webmanifest` `sw.js`：安装信息与离线缓存
- `chenmoailw/chenmoailw.github.io`：站点仓库，Actions 会拉取本仓库物料构建后发布

改了这里的物料后，任意一次向站点仓库的推送都会重新构建。

## 手机上安装

安卓 Chrome：打开站点 → 菜单 → 「安装应用」
iPhone Safari：打开站点 → 分享 → 「添加到主屏幕」

安装后是独立图标、全屏无地址栏，断网也能打开。数据只存在手机本地，不上传。

## 说明

应用本体仍以线上 1.33 为准，这里只做移动端适配，不改任何业务逻辑。
