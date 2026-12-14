/* ============================================================
   医背 1.34 · 移动端 PWA 行为补丁（不修改原脚本逻辑）
   1.34 新增：
   - fitReviewCard()：按 iPhone 17 实际可视高度给抽背卡算最大高度，
     正文在卡内滚动，操作条常驻卡底
   - 切题时把正文滚动位置归零
   - 顶栏隐藏后返回条贴安全区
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
      document.body.classList.remove('m-focus-editor');
      var panel = libraryPanel || viewLibrary;
      var top = panel.getBoundingClientRect().top + window.pageYOffset - tbHeight() - 10;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    });
    viewLibrary.insertBefore(btn, viewLibrary.firstChild);
  }

  function isEditorOpen() {
    return !!(workspace && !workspace.hidden);
  }

  /* 手机端只要编辑器打开就是单栅模式，不区分是不是本次新打开；
     否则刷新后应用恢复上次打开的编辑区时，会出现列表和编辑区同时可见、顶部返回条也还在的情况 */
  function sync() {
    var open = mq.matches && isEditorOpen();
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
    var docTop = Math.max(0, rect.top + scrollY);   // 卡片在文档里的位置（与当前滚动无关）
    var avail = vh - navH - 16 - docTop;

    var floor = Math.min(Math.round(vh * 0.5), 300);
    if (avail < floor) avail = Math.max(floor, vh - navH - 84);
    avail = Math.min(avail, vh - 72);
    docEl.style.setProperty('--m-card-max', Math.round(avail) + 'px');

    // 切题后正文回到顶部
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
    wasOpen = mq.matches && isEditorOpen();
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

  // 离线外壳
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
