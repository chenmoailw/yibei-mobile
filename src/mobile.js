/* ============================================================
   医背 1.33 打包版 · 移动端行为补丁（不修改原脚本逻辑）
   ============================================================ */
(function () {
  'use strict';
  var mq = window.matchMedia('(max-width: 820px)');
  var docEl = document.documentElement;
  var workspace = document.getElementById('editorWorkspace');
  var editorPanel = document.querySelector('.editor-panel');
  var libraryPanel = document.querySelector('.library-panel');
  var viewLibrary = document.getElementById('view-library');
  var wasOpen = false;

  function tbHeight() {
    var tb = document.querySelector('.topbar');
    var h = tb ? Math.round(tb.getBoundingClientRect().height) : 60;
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

  function sync() {
    var open = mq.matches && isEditorOpen();
    document.body.classList.toggle('m-editor-open', open);
    if (!open) {
      document.body.classList.remove('m-focus-editor');
    } else if (mq.matches && !wasOpen) {
      document.body.classList.add('m-focus-editor');
    }
    if (open && !wasOpen && editorPanel) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      var ae = document.activeElement;
      if (ae && ae !== document.body && typeof ae.blur === 'function') ae.blur();
    }
    wasOpen = open;
  }

  function boot() {
    makeBackBar();
    tbHeight();
    if (workspace) {
      new MutationObserver(sync).observe(workspace, { attributes: true, attributeFilter: ['hidden'] });
    }
    wasOpen = mq.matches && isEditorOpen();
    sync();
    window.addEventListener('resize', function () { tbHeight(); sync(); }, { passive: true });
    window.addEventListener('orientationchange', function () { setTimeout(function () { tbHeight(); sync(); }, 260); });
    window.addEventListener('load', tbHeight);
    setTimeout(tbHeight, 600);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
