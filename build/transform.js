'use strict';
/* 从线上 1.33 页面取回源码，注入移动端适配与 PWA 元信息，生成 index.html */
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const SRC = process.env.SOURCE_URL || 'https://4mf5ux2hrmn3a.doubao.link/app/app_17kym7c29z8';

function get(url, depth = 0) {
  if (depth > 5) return Promise.reject(new Error('重定向过多'));
  const mod = url.startsWith('https') ? https : http;
  return new Promise((resolve, reject) => {
    const req = mod.get(url, { headers: { 'User-Agent': 'yibei-pages-builder' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        resolve(get(new URL(res.headers.location, url).toString(), depth + 1));
        return;
      }
      if (res.statusCode !== 200) { res.resume(); reject(new Error('HTTP ' + res.statusCode)); return; }
      const chunks = [];
      res.on('data', (d) => chunks.push(d));
      res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    });
    req.on('error', reject);
    req.setTimeout(30000, () => req.destroy(new Error('请求超时')));
  });
}

const BRIEF_SECTION = `
十一、移动端 1.34 / 1.35（PWA 形态，独立迭代）
- 形态：本文件同时是移动端 PWA 的构建源。线上 https://chenmoailw.github.io/ 由 build/transform.js 从当前单文件源码抓取后，
  注入 src/mobile.css（样式覆盖）与 src/mobile.js（行为补丁）生成，属"只覆盖、不改原规则"的外壳方案。
- 适用机型基准：iPhone 17，CSS 视口 402×874、DPR 3、安全区上 62 / 下 34；兼容 ≤820px 的常规手机，横屏走单独断点。
- 同步策略（重要）：自 1.34 起移动端单独演进，不再与桌面端强制同步。桌面端停留在 1.33；移动端新增的布局调整
  不得反向要求桌面端跟随，桌面端的改动也不必搬进移动端。
- 移动端既定差异（属设计，不要当 BUG 修回桌面行为）：
  ① 顶部品牌条 .topbar 在 ≤820px 整条隐藏，改由 body 的 padding-top 吃 safe-area-inset-top；
  ② 抽背卡 #reviewStage .recall-card 改为卡内纵向 flex：.recall-card-top / .question-title-block / .review-actions 不伸缩，
     .review-content 独立纵向滚动，.review-actions 由 sticky 改为 relative 并常驻卡底（修复正文被压住、填空框只露上边框），
     操作条上方有 18px 渐隐提示；卡片 max-height 由 mobile.js 的 fitReviewCard() 写入 --m-card-max；
  ③ 所有 input / textarea / select / contenteditable 字号强制 ≥16px（标题输入 20px），用于规避 iOS Safari 聚焦自动放大；
  ④ 触控尺寸按拇指区放大：底部导航按钮 56、工具按钮 36、主操作按钮 48、归纳夹行 58；
  ⑤ 知识库单栅（见 1.35 第 2 条）+ 悬浮返回条（#mBackBar）；列表不做内部滚动。
- 1.35 移动端四条专项（勿回退）：
  1) 登录/注册弹窗 .auth-dialog 在手机上改成 display:block 单列铺满（品牌侧栏隐藏），max-height 用 100dvh 减安全区，
     只允许纵向滚动、overflow-x:hidden、touch-action:pan-y，禁止整页左右拖动；输入框 46 高、16px 字号。
  2) 知识库按「文件管理器」逐层浏览：mobile.js 用 suppressEditor 状态控制，进应用/刷新先回到「全部归纳夹」根层
     （resetToLibraryRoot 点根面包屑）；点归纳夹或面包屑只下钻并保持列表态；只有点 #unitList 里某条 [data-unit-id]
     或新建知识点才进编辑态。CSS 侧：手机上 #view-library .editor-panel 默认 display:none，只有 body.m-focus-editor 时显示。
     桌面端仍是两栏同时可见，不要把这个行为搬过去。
  3) 会员弹窗 .membership-dialog 在手机上改纵向 flex：head / toolbar / disclaimer 固定，.plan-grid 单独滚动，
     .membership-foot（测试激活条）固定在弹窗底部不随内容滚动。
  4) 未来 14 天柱状图 .bar-chart 在手机上允许横向滚动（列宽固定 38px），不再挤压成一条；点柱查看/提前抽背的
     [data-chart-date] 委托逻辑不变，不要在滚动容器上拦截点击。
- 改动范围约束：移动端只允许改 src/mobile.css、src/mobile.js、manifest.webmanifest、sw.js、build/transform.js、
  build/make-icons.js；不要直接改单文件源码里的规则，否则会污染桌面端。
- 发布：推 chenmoailw/yibei-mobile（物料）→ 触发 chenmoailw/chenmoailw.github.io 的 Actions 重建 → Pages 分支发布；
  sw.js 缓存名随版本改成 yibei-1.35-v1，页面标题同步 1.35。
`;

function injectBrief(html) {
  html = html.replace('<title>医背 1.33 · 医学生的抽背备忘录</title>', '<title>医背 1.35 · 医学生的抽背备忘录（移动端）</title>');
  html = html.replace('医背 1.33 — 面向医学生的知识点备忘录', '医背 1.35 移动端 — 面向医学生的知识点备忘录');
  html = html.replace('医背 1.33 · 为医学生而作', '医背 1.35 · 为医学生而作');
  const open = /<script type="text\/plain" id="ai-work-brief"[^>]*>/;
  const m = html.match(open);
  must(!!m, '找不到 AI 必读块');
  let head = m[0]
    .replace('data-version="1.33"', 'data-version="1.35"')
    .replace('data-updated="2026-12-14"', 'data-updated="2026-12-15"');
  html = html.replace(m[0], head);
  const start = html.indexOf(head) + head.length;
  const end = html.indexOf('</script>', start);
  must(end > start, 'AI 必读块结构异常');
  let body = html.slice(start, end);
  body = body.replace(
    '当前只维护网页版。',
    '当前只维护网页版。【1.34 修订】移动端已单独适配为 PWA 并独立迭代，见第十一节；"桌面优先 / 暂不做移动端"仅针对 1.33 及更早。'
  );
  const VER_134 = '\n- 1.34（移动端）：抽背卡改为卡内滚动 + 操作条常驻，修掉正文被压住、填空框只露上边框，操作条上方加渐隐；全部输入控件字号 ≥16px，修掉 iOS 聚焦整页放大；隐藏手机端顶部品牌条，改吃安全区；按 iPhone 17（402×874）调优触控尺寸与间距；移动端自此独立迭代，桌面端停在 1.33。\n- 1.35（当前，移动端）：登录/注册弹窗改单列铺满、只纵向滚动；知识库改为归纳夹逐层浏览（进应用先落在全部归纳夹，点夹只下钻、点知识点才进编辑）；会员弹窗测试激活条固定在弹窗底部；未来 14 天柱状图改横向滑动，柱子不再挤成一团。';
  const anchor = '沿用 app_17kym7c29z8 覆盖升级。';
  if (body.indexOf('1.35（当前，移动端）') < 0) {
    const i = body.indexOf(anchor);
    if (i > 0) {
      const at = i + anchor.length;
      body = body.slice(0, at) + VER_134 + body.slice(at);
    }
  }
  if (body.indexOf('十一、移动端 1.34 / 1.35') < 0) body = body.replace(/\s*$/, '\n') + BRIEF_SECTION;
  return html.slice(0, start) + body + html.slice(end);
}

function must(cond, msg) {
  if (!cond) throw new Error('转换失败：' + msg);
}

async function main() {
  const css = fs.readFileSync(path.join(ROOT, 'src', 'mobile.css'), 'utf8');
  const js = fs.readFileSync(path.join(ROOT, 'src', 'mobile.js'), 'utf8');

  console.log('抓取源码 ' + SRC);
  let raw = await get(SRC);
  console.log('原始大小 ' + raw.length);

  // 先去掉平台编辑器注入的调试属性，否则标签匹配不上
  raw = raw.replace(/ data-inspector-id="[^"]*"/g, '');

  // 线上链接外面套了一层预览宿主（base、统计脚本、悬浮工具条），把内嵌的应用文档整段取出来
  const start = raw.indexOf('<meta charset="UTF-8">');
  const end = raw.lastIndexOf('</html>');
  must(start > 0 && end > start + 300000, '未能从宿主页面中定位应用文档 start=' + start + ' end=' + end);
  let html = '<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n' + raw.slice(start, end) + '</html>';
  console.log('剥离宿主后 ' + html.length + ' 字符');

  // 1. 安全区
  const vp = '<meta name="viewport" content="width=device-width, initial-scale=1.0">';
  must(html.includes(vp), '找不到 viewport');
  html = html.replace(vp, '<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">');

  // 2. 线上字体改为非阻塞（用模板字符串避开嵌套引号）
  html = html.replace(
    /<link rel="stylesheet" href="https:\/\/miaoda\.feishu\.cn\/fonts\/css2[^"]*">/,
    (m) => m.replace('<link rel="stylesheet"', `<link rel="stylesheet" media="print" onload="this.media='all'"`)
  );

  // 3. 头部：CSP + manifest + 图标
  const head = `
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://miaoda.feishu.cn https://*.feishucdn.com; img-src 'self' data: blob:; font-src 'self' data: https://miaoda.feishu.cn https://*.feishucdn.com; connect-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'">
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#17423c">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="医背">
<link rel="apple-touch-icon" href="icon-192.png">
`;
  must(html.includes('</head>'), '找不到 </head>');
  html = html.replace('</head>', head + '<style id="yibei-mobile-adapt">\n' + css + '\n</style>\n</head>');

  // 3.5 版本号 / 标题 / AI 必读声明（1.35 移动端）
  html = injectBrief(html);

  // 4. 行为补丁
  must(html.includes('</body>'), '找不到 </body>');
  html = html.replace('</body>', '<script id="yibei-mobile-patch">\n' + js + '\n</script>\n</body>');

  fs.writeFileSync(path.join(ROOT, 'index.html'), html, 'utf8');
  console.log('生成 index.html ' + html.length + ' 字符');

  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  console.log('manifest: ' + manifest.name + ' / icons=' + manifest.icons.length);
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e && e.stack || e);
    process.exit(1);
  });
}

module.exports = { get, must, injectBrief };
