# 医背 · 移动版

把「医背 1.33」发布成手机上可以“添加到主屏幕”的 PWA。

## 这是什么

仓库里不放完整应用代码，只放构建物料：

- `build/transform.js`：从线上 1.33 页面取回源码，剥掉预览宿主，注入移动端适配与 PWA 元信息
- `build/icons.js` + `build/icons.b64.json`：还原 192 / 512 应用图标
- `src/mobile.css` `src/mobile.js`：移动端适配样式与行为补丁
- `manifest.webmanifest` `sw.js`：安装信息与离线缓存

GitHub Actions 每次推送都会重新构建并部署到 Pages。

## 手机上安装

安卓 Chrome：打开部署地址 → 菜单 → 「安装应用」
iPhone Safari：打开部署地址 → 分享 → 「添加到主屏幕」

安装后是独立图标、全屏无地址栏，断网也能打开。数据只存在手机本地，不上传。

## 说明

应用本体仍以线上 1.33 为准，这里只做移动端适配，不改任何业务逻辑。
