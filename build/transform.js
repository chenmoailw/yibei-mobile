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
十一、移动端 1.34 / 1.35 / 1.36 / 1.37（PWA 形态，独立迭代）
- 形态：本文件同时是移动端 PWA 的构建源。线上 https://chenmoailw.github.io/ 由 build/transform.js 从当前单文件源码抓取后，
  注入 src/mobile.css（样式覆盖）与 src/mobile.js（行为补丁）生成；1.37 起 build/transform.js 的 patchMobile() 还会在
  「构建输出的移动端 HTML」里做少量定点改写（搜索范围、空知识点草稿、删夹、转移、游客会员门禁等，见 1.37 节），
  原始 医背1.33.html 与桌面端 1.33 不受影响，属"只覆盖、只在移动端产物上改写"的外壳方案。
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
  ⑤ 知识库单栅（见 1.35 第 2 条）；列表不做内部滚动。1.35 的悬浮返回条 #mBackBar、1.36 的左上角返回圆钮 #mFloatBack
     均已在 1.37 移除：返回改为点底部导航「知识库」键（见 1.37 第 4 条）；左下角悬浮加号 #mFloatAdd 保留。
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
- 1.36 移动端七条专项（勿回退，返回键见 1.37 第 4 条已改）：
  1) 返回键：行内「← 返回上一级」整行（#folderBackSlot / .folder-back-row 在 ≤820px 隐藏）与编辑页旧返回条不再出现；
     1.36 曾用左上角绿色悬浮圆钮 #mFloatBack，1.37 已整体删除。
  2) 新建知识点：列表内 #newUnitBtn 行在手机上隐藏，改为 #mFloatAdd 圆形「+」悬浮键
     （1.37 起：left:28px、56px 大、纸白底 + 主题色加号图标），body.m-has-add 控制：知识库视图 + 某归纳夹内 +
     非编辑态 + 非多选才显示（全部归纳夹根层不显示）；点击 = document.getElementById('newUnitBtn').click()，
     即复用 createUnit() 在当前归纳夹新建并进入编辑态。
  3) 删除 bug 修复：onDocumentClick 捕获阶段对 [data-delete-id] / .unit-delete / [data-folder-del] 直接 return，
     不改变 suppressEditor，点行内删除键只走 armOrDeleteUnit / armOrDeleteFolder 的两次点击确认，不会误进编辑页。
  4) 底部导航 .main-nav 下移并收窄：bottom:calc(4px + safe-b)、width:calc(100vw - 34px)、max-width:374px、
     padding 5、.nav-btn min-height 50、.nav-pill top/bottom 5、.nav-label 10.5px；.app-shell padding-bottom 128。
  5) 会员分级视觉（CSS 见 mobile.css 1.36 段）：.plan-card[data-tier=free|go|plus|pro|max|ultra] 与
     .profile-member.tier-* 逐级递进——free 素纸无光晕；go 蓝细描边+淡蓝底；plus 杏金描边+旋转徽章环+流光；
     pro 暮紫渐变描边+呼吸光晕；max 砖红 2px 渐变边+内发光+快呼吸；ultra 七彩流动边+香槟金辉+虹彩光晕+星点+虹彩徽章环。
     mobile.js decoratePlanCards() 在每档 .plan-feats 末尾补一行「主题：…」。
  6) 主题会员门禁：THEME_TIER = green:free / blue:go / yellow:plus / purple:pro / red:max / gold:ultra / rainbow:ultra；
     会员档位读 localStorage yibei_v132_memberships[ yibei_v131_session.userId ].tier（游客一律 free，见 1.37 第 8 条）。
     mobile.js 捕获阶段拦 [data-theme-id] 点击（不允许则 preventDefault+stopPropagation+toast），
     decorateThemeGrid() 给未解锁项加 .m-locked 与「需 XX」小标（#themeGrid 观察+900ms tick），
     enforceTheme() 兜底：已存主题越权则写回 green 并把 body.dataset.theme 设回 green。
  7) 注册昵称：mobile.js injectNickField() 在 #registerForm 密码区前插入 #registerNickname（1–16 字、必填，
     空/超长则 preventDefault+stopPropagation 并写 #registerError）；提交合法后轮询 8s 找到新用户 id 写回
     user.nickname → yibei_v131_users；applyProfilePatch() 把 .profile-name 文本换成 nickname（无则回退 username），
     头像首字同步，版本号显示改 V 1.37，主题行跟随当前主题名。
- 1.37 移动端九条专项（勿回退）：
  1) 禁止放大：viewport 加 maximum-scale=1.0, minimum-scale=1.0, user-scalable=no；mobile.js lockZoom() 拦截
     gesturestart/gesturechange/gestureend、多指 touchstart/touchmove、dblclick、Ctrl/⌘+滚轮、Ctrl/⌘ + +/-/0；
     mobile.css 给 html,body 设 touch-action:manipulation 与 -webkit-text-size-adjust:100%。程序内不放大任何界面。
  2) 搜索全局化（transform.js 改写 renderSidebar / visibleUnitIds / visibleFolderIds）：有关键词时
     visible = 全部知识点里标题匹配（deriveTitle 包含 query），childFolders = state.folders 里名称匹配（不限当前夹）；
     结果里知识点行多显示一段所属夹路径 .m-search-path；点搜索结果里的归纳夹/面包屑会先清空 #searchInput 再下钻。
  3) 空知识点不生成：createUnit 新建的 unit 带 draft:true（normalizeUnit 负责保留该字段）；commitCurrentUnit 发现
     标题或正文有内容就 delete unit.draft；仍为空草稿时，在 selectUnit / createUnit / navigateFolder / switchView / boot
     里调用 purgeDraftUnits() 直接从 state.units 移除（不进回收站、不残留），trashUnitsNow 也跳过空草稿。
     mobile.js 从编辑页点导航「知识库」返回时调 window.__yb137.purgeDraft(null)。
  4) 返回键改到导航栏：删除 #mFloatBack 与相关样式（原 panel-heading padding-left:54px / 编辑区 padding-top:54px 同步去掉）。
     mobile.js updateFloating() 在「知识库视图且（编辑态 或 在某个归纳夹内）」时把 .nav-btn[data-view="library"] 里
     use 的 href 从 #i-book 换成 #i-arrow-left（图标之外不改导航样式与文字 知识库）；捕获阶段拦截该键点击：
     编辑态 → purgeDraft + suppressEditor=true 回列表；夹内 → 先退出多选（若有）再点 #folderBackSlot [data-folder-back] 回上级；
     根层/其它视图不拦截，仍是切换知识库视图。
  5) 归纳夹删除：renderSidebar 的 .folder-row-arrow「打开 →」改为 button.folder-row-del[data-folder-del]（图标 i-trash + 文字 删除；
     多选态不渲染）。#unitList 点击委托先判 [data-folder-del] → armOrDeleteFolder()：夹内（含子级）有知识点或子归纳夹 →
     toast「…里还有 N 个知识点 / N 个子归纳夹，无法删除，请先将内部内容清空后再试」；空的 → 连点两次确认（armed/delete-armed），
     第二次直接删 state.folders（不进回收站，无 confirmDialog）。
  6) 多选转移：mobile.js 在 #bulkBar 里注入 .m-bulk-move「转移」按钮，点开底部弹层 #mMoveSheet（叠加在页面上的树形列表：
     最外层 + 全部归纳夹按父子缩进；所选归纳夹自身及其子级/后代置灰不可选）。选中目标调 window.__yb137.moveSelection(id)：
     知识点改 folderId、归纳夹改 parentId（可上可下任意层级、含最外层），成功后退出多选并 toast。
  7) 当前归纳夹增强（mobile.css 1.37 段）：.folder-current 更高更厚、图标 42px、.folder-current-label 带主题色圆点加粗，
     .folder-current-name 20px 加粗，右侧数量做成胶囊。
  8) 游客会员门禁：transform.js 改写 currentMembership（未登录直接返回 free）与 openMembershipModal / activateMembership
     （未登录 toast「请先登录 / 注册，登录后才能选择订阅会员」并打开 openAuthModal('login')）；mobile.js currentTier()
     游客恒为 free、boot 清掉 memberships.guest、我的页会员行游客显示「需登录」、退出登录/登录后 enforceTheme 立刻
     把主题同步回苔绿（免费主题）或新账号可用主题。
  9) 悬浮加号：#mFloatAdd 移到 left:28px、56px、纸白底 + var(--accent) 主题色加号图标 + 主题色描边投影（彩虹主题单独配色）。
- 改动范围约束：移动端只允许改 src/mobile.css、src/mobile.js、manifest.webmanifest、sw.js、build/transform.js、
  build/make-icons.js（1.37 起可在 build/transform.js 的 patchMobile() 里对移动端输出 HTML 做定点改写）；不要直接改
  单文件源码 医背1.33.html，否则会污染桌面端。
- 发布：推 chenmoailw/yibei-mobile（物料）→ 触发 chenmoailw/chenmoailw.github.io 的 Actions 重建 → Pages 分支发布；
  sw.js 缓存名随版本改成 yibei-1.37-v1，页面标题同步 1.37。
`;

function injectBrief(html) {
  html = html.replace('<title>医背 1.33 · 医学生的抽背备忘录</title>', '<title>医背 1.37 · 医学生的抽背备忘录（移动端）</title>');
  html = html.replace('医背 1.33 — 面向医学生的知识点备忘录', '医背 1.37 移动端 — 面向医学生的知识点备忘录');
  html = html.replace('医背 1.33 · 为医学生而作', '医背 1.37 · 为医学生而作');
  const open = /<script type="text\/plain" id="ai-work-brief"[^>]*>/;
  const m = html.match(open);
  must(!!m, '找不到 AI 必读块');
  let head = m[0]
    .replace('data-version="1.33"', 'data-version="1.37"')
    .replace('data-updated="2026-12-14"', 'data-updated="2026-12-16"');
  html = html.replace(m[0], head);
  const start = html.indexOf(head) + head.length;
  const end = html.indexOf('</script>', start);
  must(end > start, 'AI 必读块结构异常');
  let body = html.slice(start, end);
  body = body.replace(
    '当前只维护网页版。',
    '当前只维护网页版。【1.34 修订】移动端已单独适配为 PWA 并独立迭代，见第十一节；"桌面优先 / 暂不做移动端"仅针对 1.33 及更早。'
  );
  const VER_137 = '\n- 1.34（移动端）：抽背卡改为卡内滚动 + 操作条常驻，修掉正文被压住、填空框只露上边框，操作条上方加渐隐；全部输入控件字号 ≥16px，修掉 iOS 聚焦整页放大；隐藏手机端顶部品牌条，改吃安全区；按 iPhone 17（402×874）调优触控尺寸与间距；移动端自此独立迭代，桌面端停在 1.33。\n- 1.35（移动端）：登录/注册弹窗改单列铺满、只纵向滚动；知识库改为归纳夹逐层浏览（进应用先落在全部归纳夹，点夹只下钻、点知识点才进编辑）；会员弹窗测试激活条固定在弹窗底部；未来 14 天柱状图改横向滑动，柱子不再挤成一团。\n- 1.36（移动端）：归纳夹返回与编辑页返回合并为知识库左上角悬浮绿色圆钮（全部归纳夹根层不显示，1.37 已删）；新建知识点改为左下悬浮加号圆钮；修复点知识点删除键会误进编辑页；底部导航下移并收窄；订阅会员六档与「我的」会员卡按等级逐级递进视觉；主题改为会员权限；注册新增昵称栏并用于「我的」名片显示。\n- 1.37（当前，移动端）：禁止放大（viewport 锁死 + 手势/多指/双击/Ctrl 滚轮与快捷键拦截）；搜索扩大到全部知识点标题与全部归纳夹；新建知识点未编辑（为空）不生成、直接清除不进回收站；取消知识库内的返回按钮，改为点底部导航「知识库」键返回（仅子归纳夹内与知识点编辑页把该键图标换成返回箭头）；子归纳夹右侧「打开 →」改为「删除」，夹内有内容则提示先清空、空的连点两次删除且不进回收站；多选新增「转移」，可把勾选的归纳夹与知识点转到任意上级/下级归纳夹或最外层；当前归纳夹信息更醒目（名字 20px 加粗、标签带主题色圆点）；悬浮加号右移放大且加号颜色随主题色；游客只能使用免费功能，选订阅会员须先登录，退出登录后主题同步切回免费苔绿。';
  const anchor = '沿用 app_17kym7c29z8 覆盖升级。';
  if (body.indexOf('1.37（当前，移动端）') < 0) {
    const i = body.indexOf(anchor);
    if (i > 0) {
      const at = i + anchor.length;
      const legacy = body.indexOf('- 1.36（当前，移动端）');
      if (legacy >= 0) body = body.slice(0, legacy) + body.slice(legacy).replace('1.36（当前，移动端）', '1.36（移动端）');
      body = body.slice(0, at) + VER_137 + body.slice(at);
    }
  }
  if (body.indexOf('十一、移动端 1.34 / 1.35 / 1.36 / 1.37') < 0) body = body.replace(/\s*$/, '\n') + BRIEF_SECTION;
  return html.slice(0, start) + body + html.slice(end);
}

function must(cond, msg) {
  if (!cond) throw new Error('转换失败：' + msg);
}

function replaceOnce(html, from, to, label) {
  const i = html.indexOf(from);
  must(i >= 0, '找不到锚点：' + label);
  must(html.indexOf(from, i + 1) < 0, '锚点不唯一：' + label);
  return html.slice(0, i) + to + html.slice(i + from.length);
}

/* ============================================================
   1.37 · 只在「移动端构建产物」上做的定点改写（源文件 医背1.33.html 不动）
   ============================================================ */
const HOOK_137 = `
  /* ========== 1.37 移动端外壳钩子（由 build/transform.js 注入；桌面端 1.33 不含） ========== */
  let folderDeleteArmId = null;
  let folderDeleteArmTimer = 0;

  function draftUnitIsEmpty(u) {
    if (!u) return false;
    const html = String(u.html || '');
    const plain = html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').trim();
    if (String(u.title || '').trim() || plain) return false;
    if (/<img|<table|<canvas|<svg|data-cloze|data-flip|data-image|board/i.test(html)) return false;
    return true;
  }

  function purgeDraftUnits(exceptId = null, opts = {}) {
    if (isLoadingEditor) return false;
    let removed = false;
    const keep = [];
    state.units.forEach((u) => {
      if (u && u.draft && u.id !== exceptId && draftUnitIsEmpty(u)) {
        removed = true;
        if (activeUnitId === u.id) activeUnitId = null;
      } else {
        keep.push(u);
      }
    });
    if (!removed) return false;
    state.units = keep;
    normalizeOrder(state.units);
    if (!activeUnitId || !getUnit(activeUnitId)) {
      activeUnitId = sortedUnits().find((u) => (u.folderId || null) === (activeFolderId || null))?.id || null;
    }
    saveState();
    if (!opts.skipRender) {
      renderSidebar();
      renderEditor();
      updateHeader();
    }
    return true;
  }

  function disarmFolderDelete() {
    window.clearTimeout(folderDeleteArmTimer);
    folderDeleteArmTimer = 0;
    folderDeleteArmId = null;
    $$('.folder-row-del.armed').forEach((btn) => {
      btn.classList.remove('armed');
      btn.setAttribute('aria-label', '删除归纳夹：连续点击两次');
      const copy = btn.querySelector('.delete-copy');
      if (copy) copy.textContent = '删除';
    });
    $$('.folder-row.delete-armed').forEach((row) => row.classList.remove('delete-armed'));
  }

  function folderBlockReason(folderId) {
    const kids = folderChildren(folderId).length;
    const units = countUnitsInFolder(folderId, true);
    if (!kids && !units) return '';
    return (kids ? kids + ' 个子归纳夹' : '') + (kids && units ? '、' : '') + (units ? units + ' 个知识点' : '');
  }

  function deleteEmptyFolderNow(id) {
    const folder = getFolder(id);
    if (!folder) return false;
    const blocked = folderBlockReason(id);
    if (blocked) {
      showToast('「' + folder.name + '」里还有 ' + blocked + '，无法删除，请先将内部内容清空后再试', 'info', 3200);
      return false;
    }
    state.folders = state.folders.filter((f) => f.id !== id);
    normalizeOrder(state.folders);
    if (activeFolderId === id) {
      const parent = folder.parentId || null;
      activeFolderId = parent && getFolder(parent) ? parent : null;
    }
    if (activeUnitId && !getUnit(activeUnitId)) activeUnitId = null;
    saveState();
    renderSidebar();
    renderEditor();
    updateHeader();
    showToast('已删除归纳夹「' + folder.name + '」', 'success', 2200);
    return true;
  }

  function armOrDeleteFolder(id, button) {
    if (multiSelect) return;
    const folder = getFolder(id);
    if (!folder) return;
    const blocked = folderBlockReason(id);
    if (blocked) {
      disarmFolderDelete();
      showToast('「' + folder.name + '」里还有 ' + blocked + '，无法删除，请先将内部内容清空后再试', 'info', 3200);
      return;
    }
    if (folderDeleteArmId !== id) {
      disarmFolderDelete();
      folderDeleteArmId = id;
      if (button) {
        button.classList.add('armed');
        const row = button.closest('.folder-row');
        if (row) row.classList.add('delete-armed');
        button.setAttribute('aria-label', '再次点击确认删除归纳夹');
        const copy = button.querySelector('.delete-copy');
        if (copy) copy.textContent = '再点删除';
      }
      folderDeleteArmTimer = window.setTimeout(disarmFolderDelete, 3200);
      return;
    }
    disarmFolderDelete();
    const btn = button || document.querySelector('.folder-row-del[data-folder-del="' + id + '"]');
    const row = btn ? btn.closest('.folder-row') : null;
    if (row) row.classList.add('deleting');
    window.setTimeout(() => { deleteEmptyFolderNow(id); }, 320);
  }

  function folderDescendantIds(rootId) {
    const out = new Set();
    const walk = (pid, guard = 0) => {
      if (guard > 30) return;
      folderChildren(pid).forEach((f) => {
        if (out.has(f.id)) return;
        out.add(f.id);
        walk(f.id, guard + 1);
      });
    };
    walk(rootId);
    return out;
  }

  function moveSelectedTo(targetFolderId) {
    const targetId = targetFolderId || null;
    if (targetId && !getFolder(targetId)) return { ok: false, error: '目标归纳夹不存在' };
    const unitIds = Array.from(selectedIds).filter((id) => getUnit(id));
    const folderIds = Array.from(selectedFolderIds).filter((id) => getFolder(id));
    if (!unitIds.length && !folderIds.length) return { ok: false, error: '还没有勾选要转移的内容' };
    for (let i = 0; i < folderIds.length; i += 1) {
      const fid = folderIds[i];
      if (targetId && fid === targetId) return { ok: false, error: '不能把归纳夹转移到它自己里面' };
      if (targetId && folderDescendantIds(fid).has(targetId)) return { ok: false, error: '不能把归纳夹转移到它自己的子归纳夹里' };
    }
    commitCurrentUnit({ silent: true });
    let moved = 0;
    unitIds.forEach((id) => {
      const u = getUnit(id);
      if (!u) return;
      if ((u.folderId || null) !== targetId) { u.folderId = targetId; u.updatedAt = new Date().toISOString(); moved += 1; }
    });
    folderIds.forEach((id) => {
      const f = getFolder(id);
      if (!f) return;
      if ((f.parentId || null) !== targetId) { f.parentId = targetId; moved += 1; }
    });
    if (!moved) return { ok: false, error: '所选内容已经在目标位置了' };
    normalizeOrder(state.units);
    normalizeOrder(state.folders);
    saveState();
    multiSelect = false;
    selectedIds.clear();
    selectedFolderIds.clear();
    disarmQuickDelete();
    disarmFolderDelete();
    renderFolderSelect(getUnit(activeUnitId)?.folderId || '');
    renderSidebar();
    renderEditor();
    updateHeader();
    return { ok: true, moved, targetName: targetId ? getFolder(targetId).name : '最外层' };
  }

  window.__yb137 = {
    commit: () => commitCurrentUnit({ silent: true }),
    purgeDraft: purgeDraftUnits,
    moveSelection: moveSelectedTo,
    folders: () => state.folders.map((f) => ({ id: f.id, name: f.name, parentId: f.parentId || null })),
    selection: () => ({ units: Array.from(selectedIds), folders: Array.from(selectedFolderIds) })
  };
`;

function patchMobile(html) {
  // 1) 视口：禁止手势/双击放大
  html = replaceOnce(html,
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no, viewport-fit=cover">',
    'viewport');

  // 2) 搜索框文案
  html = replaceOnce(html,
    '<input class="search-input" id="searchInput" type="search" autocomplete="off" placeholder="搜索知识点标题…" aria-label="搜索知识点标题">',
    '<input class="search-input" id="searchInput" type="search" autocomplete="off" placeholder="搜索全部知识点 / 归纳夹…" aria-label="搜索全部知识点标题或归纳夹名称">',
    'searchInput');

  // 3) 搜索范围：全部知识点标题 + 全部归纳夹
  html = replaceOnce(html,
`  function visibleFolderIds() {
    if (($('#searchInput')?.value || '').trim()) return [];
    return folderChildren(activeFolderId).map((f) => f.id);
  }`,
`  function visibleFolderIds() {
    const q = ($('#searchInput')?.value || '').trim().toLowerCase();
    if (q) return state.folders.filter((f) => String(f.name || '').toLowerCase().includes(q)).map((f) => f.id);
    return folderChildren(activeFolderId).map((f) => f.id);
  }`,
    'visibleFolderIds');

  html = replaceOnce(html,
`    let visible = unitsForActiveFolder();
    if (query) {
      visible = visible.filter((unit) => deriveTitle(unit).toLowerCase().includes(query));
    }
    const childFolders = query ? [] : folderChildren(activeFolderId);`,
`    let visible = unitsForActiveFolder();
    let childFolders = folderChildren(activeFolderId);
    if (query) {
      visible = units.filter((unit) => deriveTitle(unit).toLowerCase().includes(query));
      childFolders = state.folders.filter((folder) => String(folder.name || '').toLowerCase().includes(query));
    }`,
    'renderSidebar-search');

  html = replaceOnce(html,
`  function visibleUnitIds() {
    const query = ($('#searchInput')?.value || '').trim().toLowerCase();
    return unitsForActiveFolder()
      .filter((unit) => !query || deriveTitle(unit).toLowerCase().includes(query))
      .map((unit) => unit.id);
  }`,
`  function visibleUnitIds() {
    const query = ($('#searchInput')?.value || '').trim().toLowerCase();
    if (query) return sortedUnits().filter((unit) => deriveTitle(unit).toLowerCase().includes(query)).map((unit) => unit.id);
    return unitsForActiveFolder().map((unit) => unit.id);
  }`,
    'visibleUnitIds');

  // 4) 归纳夹行右侧「打开 →」改为「删除」（多选态不渲染）
  html = replaceOnce(html,
    '          <span class="folder-row-arrow"><span>打开</span><svg class="icon"><use href="#i-arrow-right"></use></svg></span>',
    '          ${multiSelect ? \'\' : `<button class="folder-row-del" type="button" data-folder-del="${escapeAttr(folder.id)}" title="删除归纳夹：连续点击两次" aria-label="删除归纳夹：${escapeAttr(folder.name)}"><svg class="icon"><use href="#i-trash"></use></svg><span class="delete-copy">删除</span></button>`}',
    'folder-row-del');

  // 5) 搜索结果里知识点行显示所属归纳夹路径
  html = replaceOnce(html,
    '            <span class="unit-sub"><span>${escapeHtml(unitItemSummary(unit))}</span><span>·</span><span>${escapeHtml(scheduleText(unit))}</span></span>',
    '            <span class="unit-sub">${query \u0026\u0026 folder ? `<span class="m-search-path"><svg class="icon"><use href="#i-folder"></use></svg>${escapeHtml(folderPath(unit.folderId).map((p) => p.name).join(\' / \'))}</span><span>·</span>` : \'\'}<span>${escapeHtml(unitItemSummary(unit))}</span><span>·</span><span>${escapeHtml(scheduleText(unit))}</span></span>',
    'unit-sub-path');

  html = replaceOnce(html,
    "      if (!activeFolderId) parts.push('<div class=\"list-section-label list-section-muted\">未归类知识点 · 可在编辑区归入归纳夹</div>');",
    "      if (query) parts.push('<div class=\"list-section-label list-section-muted\">全库匹配的知识点 · 不限当前归纳夹</div>');\n      else if (!activeFolderId) parts.push('<div class=\"list-section-label list-section-muted\">未归类知识点 · 可在编辑区归入归纳夹</div>');",
    'search-unit-label');

  html = replaceOnce(html,
    "query ? '没有找到匹配的知识点。<br>换一个关键词试试。'",
    "query ? '没有找到匹配的知识点或归纳夹。<br>换一个关键词试试。'",
    'search-empty-text');

  // 6) 点搜索结果里的归纳夹 / 面包屑：先清空搜索框再下钻
  html = replaceOnce(html,
`        if (multiSelect) {
          toggleSelectFolder(folderId);
        } else {
          commitCurrentUnit({ silent: true });
          activeFolderId = folderId;`,
`        if (multiSelect) {
          toggleSelectFolder(folderId);
        } else {
          const si = $('#searchInput'); if (si && si.value) si.value = '';
          commitCurrentUnit({ silent: true });
          activeFolderId = folderId;`,
    'folder-click-clear-search');

  html = replaceOnce(html,
`          if (multiSelect) toggleSelectFolder(folderId);
          else {
            commitCurrentUnit({ silent: true });
            activeFolderId = folderId;`,
`          if (multiSelect) toggleSelectFolder(folderId);
          else {
            const si = $('#searchInput'); if (si && si.value) si.value = '';
            commitCurrentUnit({ silent: true });
            activeFolderId = folderId;`,
    'folder-keydown-clear-search');

  html = replaceOnce(html,
`  function navigateFolder(nextFolderId) {
    const normalized = nextFolderId || null;
    if (normalized && !getFolder(normalized)) return;
    commitCurrentUnit({ silent: true });`,
`  function navigateFolder(nextFolderId) {
    const normalized = nextFolderId || null;
    if (normalized && !getFolder(normalized)) return;
    const si = $('#searchInput'); if (si && si.value) si.value = '';
    commitCurrentUnit({ silent: true });
    if (typeof purgeDraftUnits === 'function') purgeDraftUnits(null);`,
    'navigateFolder');

  // 7) 空知识点草稿：createUnit 打 draft 标记；commit 有内容后摘掉标记；离开时清理空草稿
  //    编辑页自带的垃圾桶删除空草稿时：不弹确认、不进回收站，直接清除
  html = replaceOnce(html,
`  async function deleteActiveUnit() {
    const unit = getUnit(activeUnitId);
    if (!unit) return;
    const ok = await confirmDialog({`,
`  async function deleteActiveUnit() {
    const unit = getUnit(activeUnitId);
    if (!unit) return;
    if (unit.draft && typeof draftUnitIsEmpty === 'function' && draftUnitIsEmpty(unit)) {
      if (typeof purgeDraftUnits === 'function') purgeDraftUnits(null);
      return;
    }
    const ok = await confirmDialog({`,
    'deleteActiveUnit-draft');

  html = replaceOnce(html,
`      lastResult: null,
      blankStats: {}
    };
    state.units.push(unit);`,
`      lastResult: null,
      blankStats: {},
      draft: true
    };
    if (typeof purgeDraftUnits === 'function') purgeDraftUnits(null);
    state.units.push(unit);`,
    'createUnit-draft');

  html = replaceOnce(html,
`    unit.title = title;
    unit.html = html;
    unit.blankStats = stats;`,
`    unit.title = title;
    unit.html = html;
    unit.blankStats = stats;
    if (unit.draft) {
      const plainDraft = String(html || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').trim();
      if (title || plainDraft || /<img|<table|<canvas|<svg|data-cloze|data-flip|data-image|board/i.test(String(html || ''))) delete unit.draft;
    }`,
    'commitCurrentUnit-draft');

  html = replaceOnce(html,
`  function selectUnit(id) {
    disarmQuickDelete();
    if (id === activeUnitId) return;
    if (id !== null) commitCurrentUnit({ silent: true });
    if (id !== null && !getUnit(id)) return;`,
`  function selectUnit(id) {
    disarmQuickDelete();
    if (id === activeUnitId) return;
    if (id !== null) commitCurrentUnit({ silent: true });
    if (typeof purgeDraftUnits === 'function') purgeDraftUnits(id);
    if (id !== null && !getUnit(id)) return;`,
    'selectUnit-purge');

  html = replaceOnce(html,
`      commitCurrentUnit({ silent: true });
    }
    currentView = view;`,
`      commitCurrentUnit({ silent: true });
    }
    if (typeof purgeDraftUnits === 'function') purgeDraftUnits(null);
    currentView = view;`,
    'switchView-purge');

  html = replaceOnce(html,
`    state = loadState();
    activeUnitId = sortedUnits()[0]?.id || null;`,
`    state = loadState();
    if (typeof purgeDraftUnits === 'function') purgeDraftUnits(null, { skipRender: true });
    activeUnitId = sortedUnits()[0]?.id || null;`,
    'boot-purge');

  html = replaceOnce(html,
`      blankStats: cleanStats(unit.blankStats)
    };
  }

  function normalizeTrashEntry`,
`      blankStats: cleanStats(unit.blankStats),
      ...(unit.draft === true ? { draft: true } : {})
    };
  }

  function normalizeTrashEntry`,
    'normalizeUnit-draft');

  html = replaceOnce(html,
`      entries.push(entry);
    });`,
`      if (!(unit.draft && typeof draftUnitIsEmpty === 'function' && draftUnitIsEmpty(unit))) entries.push(entry);
    });`,
    'trashUnitsNow-skip-draft');

  // 8) 归纳夹删除按钮的点击委托（必须排在 app 的 [data-folder-row] 判断之前）
  html = replaceOnce(html,
`    $('#unitList').addEventListener('click', (event) => {
      const folderRow = event.target.closest('[data-folder-row]');`,
`    $('#unitList').addEventListener('click', (event) => {
      const folderDelBtn = event.target.closest('[data-folder-del]');
      if (folderDelBtn) {
        event.preventDefault();
        event.stopPropagation();
        armOrDeleteFolder(folderDelBtn.dataset.folderDel, folderDelBtn);
        return;
      }
      const folderRow = event.target.closest('[data-folder-row]');`,
    'unitList-folder-del');

  // 9) 游客不能订阅会员：未登录时 currentMembership 恒为免费版，入口与激活都拦下
  html = replaceOnce(html,
`  function currentMembership() {
    const saved = readMembershipStore()[membershipOwnerKey()] || {};`,
`  function currentMembership() {
    if (!currentLocalUser()) return { tier: 'free', billing: 'monthly', activatedAt: null };
    const saved = readMembershipStore()[membershipOwnerKey()] || {};`,
    'currentMembership-guest');

  html = replaceOnce(html,
`  function openMembershipModal() {
    const root = $('#membershipModalRoot');
    if (!root) return;`,
`  function openMembershipModal() {
    if (!currentLocalUser()) {
      showToast('请先登录 / 注册，登录后才能选择订阅会员', 'info', 3000);
      openAuthModal('login');
      return;
    }
    const root = $('#membershipModalRoot');
    if (!root) return;`,
    'openMembershipModal-guest');

  html = replaceOnce(html,
`  function activateMembership() {
    const plan = getMembershipPlan(membershipSelectedTier);`,
`  function activateMembership() {
    if (!currentLocalUser()) {
      closeMembershipModal();
      showToast('请先登录 / 注册，登录后才能选择订阅会员', 'info', 3000);
      openAuthModal('login');
      return;
    }
    const plan = getMembershipPlan(membershipSelectedTier);`,
    'activateMembership-guest');

  // 10) 注入 1.37 钩子（在 boot() 之前，仍在同一个 IIFE 内，能直接访问闭包里的 state / 函数）
  html = replaceOnce(html,
    '\n  boot();\n})();\n</script>',
    '\n' + HOOK_137 + '\n  boot();\n})();\n</script>',
    'hook-137');

  return html;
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

  // 1~10. 移动端定点改写（视口、搜索、草稿、删夹、转移钩子、游客会员门禁）
  html = patchMobile(html);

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

  // 3.5 版本号 / 标题 / AI 必读声明（1.37 移动端）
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

module.exports = { get, must, injectBrief, patchMobile };
