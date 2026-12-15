/* ============================================================
   医背 1.35 · 移动端 PWA 行为补丁（不修改原脚本逻辑）
   1.34：fitReviewCard 让抽背正文卡内滚动、操作条常驻；切题归零；返回条贴安全区
   1.35：
   - 知识库改成「文件管理器」式逐层浏览：进应用先落在全部归纳夹，
     点归纳夹只下钻、不自动跳进知识点编辑，点知识点才进编辑
   - 返回列表条 / 底部「知识库」都回到列表态（不再被编辑态顶住）
   ============================================================ */
(function () {
  'use strict';
  var mq = window.matchMedia('(max-width: 820px)');
  var docEl = document.documentElement;
  var workspace = document.getElementById('editorWorkspace');
  var editorPanel = document.querySelector('.editor-panel');
  var libraryPanel = document.querySelector('.library-panel');
  var viewLibrary = document.getElementById('view-library');
  var reviewStage = document.getElementById('reviewStage');
  var wasOpen = false;
  var lastQKey = '';
  var rafId = 0;
  var suppressEditor = true;   /* 1.35：默认处于「浏览归纳夹」态，只有点知识点才进编辑 */

  function tbHeight() {
    var tb = document.querySelector('.topbar');
    var h = tb ? Math.round(tb.getBoundingClientRect().height) : 0;
    docEl.style.setProperty('--m-tb', h + 'px');
    return h;
  }

  function makeBackBar() {
    if (!viewLibrary || document.getElementById('mBackBar')) return;
    var btn = document.createElement('button');
    btn.id = 'mBackBar';
    btn.type = 'button';
    btn.setAttribute('aria-label', '返回知识库列表');
    btn.innerHTML = '<svg class="icon"><use href="#i-arrow-left"></use></svg><span>返回知识库列表</span><small>继续挑选别的知识点</small>';
    btn.addEventListener('click', function () {
      suppressEditor = true;
      var panel = libraryPanel || viewLibrary;
      sync();
      var top = panel.getBoundingClientRect().top + window.pageYOffset - tbHeight() - 10;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    });
    viewLibrary.insertBefore(btn, viewLibrary.firstChild);
  }

  function isEditorOpen() {
    return !!(workspace && !workspace.hidden);
  }

  function isMultiSelect() {
    var bar = document.getElementById('bulkBar');
    return !!(bar && !bar.hidden);
  }

  function sync() {
    var open = mq.matches && isEditorOpen() && !suppressEditor;
    document.body.classList.toggle('m-editor-open', open);
    document.body.classList.toggle('m-focus-editor', open);
    if (open && !wasOpen && editorPanel) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      var ae = document.activeElement;
      if (ae && ae !== document.body && typeof ae.blur === 'function') ae.blur();
    }
    wasOpen = open;
    scheduleFit();
  }

  /* ---------- 1.35：点归纳夹=下钻，点知识点=进编辑 ---------- */
  function chosen(node, selector) {
    return !!(node && node.closest && node.closest(selector));
  }

  function onDocumentClick(event) {
    if (!mq.matches) return;
    var t = event.target;
    var toBrowse = chosen(t, '#mBackBar') ||
      chosen(t, '#unitList [data-folder-row]') ||
      chosen(t, '#folderCrumbs [data-folder-nav]') ||
      chosen(t, '[data-folder-back]') ||
      chosen(t, '.nav-btn[data-view="library"]');
    var toEditor = chosen(t, '#newUnitBtn') || chosen(t, '#emptyNewBtn') ||
      (chosen(t, '#unitList [data-unit-id]') && !isMultiSelect());
    if (!toBrowse && !toEditor) return;
    suppressEditor = toBrowse;
    window.setTimeout(sync, 0);
    window.setTimeout(sync, 80);
  }
  document.addEventListener('click', onDocumentClick, true);

  /* 启动 / 刷新后回到「全部归纳夹」根层，避免一进来就停在某条知识点的编辑界面 */
  function resetToLibraryRoot() {
    if (!mq.matches) return;
    suppressEditor = true;
    var root = document.querySelector('#folderCrumbs [data-folder-nav=""]');
    if (root) root.click();
    sync();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /* ---------- 抽背卡高度：让正文滚动、按钮常驻 ---------- */
  function fitReviewCard() {
    rafId = 0;
    if (!mq.matches) { docEl.style.removeProperty('--m-card-max'); return; }
    var card = reviewStage && reviewStage.querySelector('.recall-card');
    if (!card) { docEl.style.removeProperty('--m-card-max'); return; }

    var nav = document.querySelector('.main-nav');
    var navH = nav ? Math.round(nav.getBoundingClientRect().height) + 14 : 78;
    var vh = window.innerHeight || 800;
    var rect = card.getBoundingClientRect();
    var scrollY = window.scrollY || window.pageYOffset || 0;
    var docTop = Math.max(0, rect.top + scrollY);   /* 卡片在文档里的位置（与当前滚动无关） */
    var avail = vh - navH - 16 - docTop;

    var floor = Math.min(Math.round(vh * 0.5), 300);
    if (avail < floor) avail = Math.max(floor, vh - navH - 84);
    avail = Math.min(avail, vh - 72);
    docEl.style.setProperty('--m-card-max', Math.round(avail) + 'px');

    /* 切题后正文回到顶部 */
    var titleEl = card.querySelector('.question-title-text');
    var key = (titleEl ? titleEl.textContent : '') + '|' + (card.querySelector('.blank-counter') ? card.querySelector('.blank-counter').textContent : '');
    if (key !== lastQKey) {
      lastQKey = key;
      var body = card.querySelector('.review-content');
      if (body) body.scrollTop = 0;
    }
  }

  function scheduleFit() {
    if (rafId) return;
    rafId = window.requestAnimationFrame(function () { window.setTimeout(fitReviewCard, 30); });
  }

  function boot() {
    makeBackBar();
    tbHeight();
    if (workspace) {
      new MutationObserver(sync).observe(workspace, { attributes: true, attributeFilter: ['hidden'] });
    }
    if (reviewStage) {
      new MutationObserver(scheduleFit).observe(reviewStage, { childList: true, subtree: true, characterData: true });
    }
    wasOpen = false;
    resetToLibraryRoot();
    sync();
    window.addEventListener('resize', function () { tbHeight(); sync(); scheduleFit(); }, { passive: true });
    window.addEventListener('orientationchange', function () {
      setTimeout(function () { tbHeight(); sync(); scheduleFit(); }, 260);
    });
    /* 不监听 visualViewport：iOS 弹键盘时只缩可视区，卡片跟着缩会跳，
       保持布局高度不变、由系统把聚焦的填空框滚进可视区，手感更接近原生 */
    window.addEventListener('load', function () { tbHeight(); scheduleFit(); });
    setTimeout(function () { tbHeight(); scheduleFit(); }, 600);
    setTimeout(scheduleFit, 1200);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  /* 离线外壳 */
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
