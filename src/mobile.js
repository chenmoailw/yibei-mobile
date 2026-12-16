/* ============================================================
   医背 1.36 · 移动端 PWA 行为补丁（不修改原脚本逻辑）
   1.34：fitReviewCard 让抽背正文卡内滚动、操作条常驻；切题归零
   1.35：知识库「文件管理器」式逐层浏览（进应用落在全部归纳夹，点夹只下钻、点知识点才进编辑）
   1.36：
   - 左上角悬浮绿色返回圆钮（归纳夹内 / 编辑页显示；全部归纳夹根层与其它视图不显示）
   - 左下角悬浮绿色「+」圆钮（仅在某归纳夹内、列表态显示；在当前归纳夹新建知识点并进入编辑）
   - 点知识点行内「删除」不再误进编辑页
   - 主题按会员等级解锁：free 苔绿 / go +深海蓝 / plus +杏黄 / pro +暮紫 / max +砖红 / ultra +香槟金 +七彩
   - 订阅会员弹窗各档标注可解锁主题；我的会员卡片视觉分级
   - 注册新增「昵称」，我的名片显示昵称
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
  var suppressEditor = true;   /* 默认处于「浏览归纳夹」态，只有点知识点才进编辑 */

  var ACCOUNT_KEY = 'yibei_v131_users';
  var SESSION_KEY = 'yibei_v131_session';
  var MEMBERSHIP_KEY = 'yibei_v132_memberships';
  var THEME_KEY = 'yibei_v133_theme';

  /* 主题 → 需要的最低会员等级（与需求一致） */
  var THEME_TIER = { green: 'free', blue: 'go', yellow: 'plus', purple: 'pro', red: 'max', gold: 'ultra', rainbow: 'ultra' };
  var THEME_TITLES = { green: '苔绿', blue: '深海蓝', yellow: '杏黄', purple: '暮紫', red: '砖红', gold: '香槟金', rainbow: '七彩' };
  var TIER_ORDER = { free: 0, go: 1, plus: 2, pro: 3, max: 4, ultra: 5 };
  var TIER_LABEL = { free: '免费版', go: 'GO', plus: 'PLUS', pro: 'PRO', max: 'MAX', ultra: 'ULTRA' };
  var TIER_THEME_LINE = {
    free: '主题：苔绿',
    go: '主题：+ 深海蓝',
    plus: '主题：+ 杏黄',
    pro: '主题：+ 暮紫',
    max: '主题：+ 砖红',
    ultra: '主题：+ 香槟金 · 七彩'
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function readJSON(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key) || 'null');
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ }
  }

  function toast(message, type, duration) {
    var stack = document.getElementById('toastStack');
    if (!stack) return;
    $$('.toast', stack).forEach(function (old) { old.remove(); });
    var el = document.createElement('div');
    el.className = 'toast ' + (type || 'info');
    var icon = type === 'error' ? 'i-x' : type === 'success' ? 'i-check' : 'i-info';
    el.innerHTML = '<svg class="icon icon-sm"><use href="#' + icon + '"></use></svg><span></span>';
    el.querySelector('span').textContent = message;
    stack.appendChild(el);
    window.setTimeout(function () {
      el.classList.add('fadeout');
      window.setTimeout(function () { el.remove(); }, 260);
    }, duration || 2400);
  }

  function tbHeight() {
    var tb = document.querySelector('.topbar');
    var h = tb ? Math.round(tb.getBoundingClientRect().height) : 0;
    docEl.style.setProperty('--m-tb', h + 'px');
    return h;
  }

  function isEditorOpen() {
    return !!(workspace && !workspace.hidden);
  }

  function isMultiSelect() {
    var bar = document.getElementById('bulkBar');
    return !!(bar && !bar.hidden);
  }

  function inLibraryView() {
    return !!(viewLibrary && !viewLibrary.hidden);
  }

  /* 当前所在归纳夹（从面包屑的 active 项读；根层/全部归纳夹返回 null） */
  function activeFolderId() {
    var c = document.querySelector('#folderCrumbs .folder-crumb.active');
    if (!c) return null;
    var v = c.getAttribute('data-folder-nav') || '';
    return v || null;
  }

  /* ---------- 1.36 悬浮圆钮：返回 / 新建知识点 ---------- */
  function makeFloating() {
    if (!viewLibrary || document.getElementById('mFloatBack')) return;
    var back = document.createElement('button');
    back.id = 'mFloatBack';
    back.type = 'button';
    back.setAttribute('aria-label', '返回上一级');
    back.innerHTML = '<svg class="icon"><use href="#i-arrow-left"></use></svg>';
    back.addEventListener('click', function () {
      if (document.body.classList.contains('m-focus-editor')) {
        /* 编辑页：回到当前归纳夹的知识点列表 */
        suppressEditor = true;
        sync();
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }
      /* 归纳夹内：回到上一级归纳夹（沿用原有的 data-folder-back 按钮逻辑） */
      var btn = document.querySelector('#folderBackSlot [data-folder-back]');
      if (btn) btn.click();
    });
    document.body.appendChild(back);

    var add = document.createElement('button');
    add.id = 'mFloatAdd';
    add.type = 'button';
    add.setAttribute('aria-label', '在当前归纳夹新建知识点');
    add.innerHTML = '<svg class="icon"><use href="#i-plus"></use></svg>';
    add.addEventListener('click', function () {
      /* 复用原来的「新建知识点」按钮：在当前归纳夹 createUnit() 并进入编辑 */
      var btn = document.getElementById('newUnitBtn');
      if (btn) btn.click();
    });
    document.body.appendChild(add);
  }

  function updateFloating() {
    if (!mq.matches) {
      document.body.classList.remove('m-has-back', 'm-has-add');
      return;
    }
    var lib = inLibraryView();
    var editing = document.body.classList.contains('m-focus-editor');
    var folder = activeFolderId();
    var showBack = lib && (editing || !!folder);
    var showAdd = lib && !editing && !!folder && !isMultiSelect();
    document.body.classList.toggle('m-has-back', showBack);
    document.body.classList.toggle('m-has-add', showAdd);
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
    updateFloating();
    scheduleFit();
  }

  /* ---------- 会员 / 主题等级 ---------- */
  function ownerKey() {
    var session = readJSON(SESSION_KEY, null);
    return (session && session.userId) || 'guest';
  }

  function currentTier() {
    var store = readJSON(MEMBERSHIP_KEY, {});
    var rec = store && store[ownerKey()];
    var tier = rec && rec.tier;
    return Object.prototype.hasOwnProperty.call(TIER_ORDER, tier) ? tier : 'free';
  }

  function themeAllowed(id) {
    var need = THEME_TIER[id] || 'free';
    return TIER_ORDER[need] <= TIER_ORDER[currentTier()];
  }

  var lastReverted = '';

  function enforceTheme() {
    if (!mq.matches) return;
    var saved = '';
    try { saved = localStorage.getItem(THEME_KEY) || ''; } catch (e) { /* ignore */ }
    if (!saved || saved === 'green') { lastReverted = ''; return; }
    if (themeAllowed(saved)) { lastReverted = ''; return; }
    try { localStorage.setItem(THEME_KEY, 'green'); } catch (e) { /* ignore */ }
    document.body.dataset.theme = 'green';
    if (lastReverted !== saved) {
      lastReverted = saved;
      toast('「' + (THEME_TITLES[saved] || saved) + '」主题需 ' + TIER_LABEL[THEME_TIER[saved] || 'free'] + ' 及以上会员，已切回苔绿', 'info', 2800);
      applyProfilePatch();
      decorateThemeGrid();
    }
  }

  function decorateThemeGrid() {
    var grid = document.getElementById('themeGrid');
    if (!grid) return;
    var tier = currentTier();
    $$('[data-theme-id]', grid).forEach(function (btn) {
      var id = btn.getAttribute('data-theme-id');
      var need = THEME_TIER[id] || 'free';
      var locked = TIER_ORDER[need] > TIER_ORDER[tier];
      btn.classList.toggle('m-locked', locked);
      btn.classList.toggle('m-unlocked', !locked && need !== 'free');
      var tag = btn.querySelector('.m-theme-lock');
      if (locked) {
        if (!tag) {
          tag = document.createElement('span');
          tag.className = 'm-theme-lock';
          btn.appendChild(tag);
        }
        var label = '需 ' + TIER_LABEL[need];
        if (tag.textContent !== label) tag.textContent = label;
      } else if (tag) {
        tag.remove();
      }
    });
    var note = document.getElementById('mThemePlan');
    if (!note) {
      var host = document.querySelector('#themeModalRoot .theme-head > div');
      if (host) {
        note = document.createElement('p');
        note.id = 'mThemePlan';
        note.className = 'm-theme-plan';
        host.appendChild(note);
      }
    }
    if (note) {
      var unlocked = Object.keys(THEME_TIER).filter(function (id) { return TIER_ORDER[THEME_TIER[id]] <= TIER_ORDER[tier]; }).length;
      var text = '当前会员 ' + TIER_LABEL[tier] + ' · 已解锁 ' + unlocked + ' / 7 套主题；升级会员可解锁更多配色。';
      if (note.textContent !== text) note.textContent = text;
    }
  }

  /* 订阅弹窗：在每档权益末尾补一行「主题」，让会员等级与主题权限对得上 */
  function decoratePlanCards() {
    var grid = document.getElementById('planGrid');
    if (!grid) return;
    $$('.plan-card[data-plan-id]', grid).forEach(function (card) {
      if (card.querySelector('.m-plan-theme-li')) return;
      var tier = card.getAttribute('data-plan-id');
      var ul = card.querySelector('.plan-feats');
      if (!ul || !TIER_THEME_LINE[tier]) return;
      var li = document.createElement('li');
      li.className = 'm-plan-theme-li';
      li.innerHTML = '<svg class="icon"><use href="#i-theme"></use></svg><span></span>';
      li.querySelector('span').textContent = TIER_THEME_LINE[tier];
      ul.appendChild(li);
    });
  }

  /* ---------- 昵称 ---------- */
  var pendingNick = '';
  var pendingNickBefore = null;
  var nickTimer = 0;

  function injectNickField() {
    var form = document.getElementById('registerForm');
    if (!form || document.getElementById('registerNickname')) return;
    var label = document.createElement('label');
    label.className = 'auth-field m-nick-field';
    label.innerHTML = '<span>昵称（显示在「我的」名片）</span>' +
      '<span class="auth-input-wrap"><svg class="icon"><use href="#i-user"></use></svg>' +
      '<input id="registerNickname" maxlength="16" autocomplete="nickname" placeholder="1–16 个字符，例如：小医"></span>';
    var grid = form.querySelector('.auth-password-grid');
    if (grid) form.insertBefore(label, grid);
    else form.appendChild(label);
  }

  function currentUser() {
    var session = readJSON(SESSION_KEY, null);
    var users = readJSON(ACCOUNT_KEY, []);
    if (!session || !session.userId || !Array.isArray(users)) return null;
    for (var i = 0; i < users.length; i += 1) {
      if (users[i] && users[i].id === session.userId) return users[i];
    }
    return null;
  }

  function applyProfilePatch() {
    var stage = document.getElementById('profileStage');
    if (!stage) return;
    var user = currentUser();
    if (user) {
      var nick = String(user.nickname || user.username || '').trim();
      if (nick) {
        var nameEl = stage.querySelector('.profile-name');
        if (nameEl) {
          var first = nameEl.firstChild;
          if (first && first.nodeType === 3) {
            if (first.nodeValue !== nick) first.nodeValue = nick;
          } else {
            nameEl.insertBefore(document.createTextNode(nick), first || null);
          }
        }
        var avatar = stage.querySelector('.profile-avatar');
        if (avatar) {
          var ch = Array.from(nick)[0] || '';
          var up = ch.toUpperCase();
          if (avatar.textContent !== up) avatar.textContent = up;
        }
      }
    }
    $$('.profile-menu-value', stage).forEach(function (el) {
      if (/V\s*1\.33/.test(el.textContent)) el.textContent = el.textContent.replace(/V\s*1\.33/, 'V 1.36');
    });
    var themeRow = stage.querySelector('[data-profile-action="theme"] .profile-menu-value');
    if (themeRow) {
      var saved = '';
      try { saved = localStorage.getItem(THEME_KEY) || ''; } catch (e) { /* ignore */ }
      if (THEME_TITLES[saved]) {
        var label = THEME_TITLES[saved] + '主题';
        if (themeRow.textContent !== label) themeRow.textContent = label;
      }
    }
  }

  function watchNick() {
    window.clearInterval(nickTimer);
    var started = Date.now();
    nickTimer = window.setInterval(function () {
      var users = readJSON(ACCOUNT_KEY, []);
      var session = readJSON(SESSION_KEY, null);
      var uid = session && session.userId;
      if (Array.isArray(users) && uid && pendingNickBefore && !pendingNickBefore[uid]) {
        for (var i = 0; i < users.length; i += 1) {
          var u = users[i];
          if (u && u.id === uid) {
            if (!u.nickname) {
              u.nickname = pendingNick;
              writeJSON(ACCOUNT_KEY, users);
              pendingNick = '';
              pendingNickBefore = null;
              window.clearInterval(nickTimer);
              applyProfilePatch();
              return;
            }
            pendingNick = '';
            pendingNickBefore = null;
            window.clearInterval(nickTimer);
            return;
          }
        }
      }
      if (Date.now() - started > 8000) {
        pendingNick = '';
        pendingNickBefore = null;
        window.clearInterval(nickTimer);
      }
    }, 120);
  }

  /* ---------- 主点击拦截（捕获阶段） ---------- */
  function chosen(node, selector) {
    return node && node.closest ? node.closest(selector) : null;
  }

  function onDocumentClick(event) {
    if (!mq.matches) return;
    var t = event.target;

    /* 1) 主题：按会员等级解锁 */
    var swatch = chosen(t, '[data-theme-id]');
    if (swatch) {
      event.preventDefault();
      var tid = swatch.getAttribute('data-theme-id');
      if (!themeAllowed(tid)) {
        event.preventDefault();
        event.stopPropagation();
        if (event.stopImmediatePropagation) event.stopImmediatePropagation();
        toast('「' + (THEME_TITLES[tid] || tid) + '」主题需 ' + TIER_LABEL[THEME_TIER[tid] || 'free'] + ' 及以上会员，当前为 ' + TIER_LABEL[currentTier()], 'info', 2400);
      }
      return;
    }

    /* 2) 行内删除键：只走删除（两次点击确认），不切换编辑态 */
    if (chosen(t, '[data-delete-id]') || chosen(t, '.unit-delete')) return;

    /* 3) 逐层浏览：点归纳夹 / 面包屑 / 返回 = 浏览态；点知识点 / 新建 = 编辑态 */
    var toBrowse = chosen(t, '#unitList [data-folder-row]') ||
      chosen(t, '#folderCrumbs [data-folder-nav]') ||
      chosen(t, '[data-folder-back]') ||
      chosen(t, '.nav-btn[data-view="library"]') ||
      chosen(t, '#mFloatBack');
    var toEditor = chosen(t, '#newUnitBtn') || chosen(t, '#emptyNewBtn') ||
      (chosen(t, '#unitList [data-unit-id]') && !isMultiSelect());
    if (!toBrowse && !toEditor) return;
    suppressEditor = toBrowse;
    window.setTimeout(sync, 0);
    window.setTimeout(sync, 80);
    window.setTimeout(sync, 260);
  }

  /* 注册表单：校验昵称；阻止带空昵称的提交 */
  document.addEventListener('submit', function (event) {
    var form = event.target;
    if (!form || form.id !== 'registerForm' || !mq.matches) return;
    var input = document.getElementById('registerNickname');
    if (!input) return;
    var nick = input.value.trim();
    var err = document.getElementById('registerError');
    if (nick.length < 1 || nick.length > 16) {
      event.preventDefault();
      event.stopPropagation();
      if (event.stopImmediatePropagation) event.stopImmediatePropagation();
      if (err) {
        err.hidden = false;
        err.textContent = '请填写昵称（1–16 个字符），它会显示在「我的」名片上。';
      }
      input.focus();
      return;
    }
    pendingNick = nick;
    var before = readJSON(ACCOUNT_KEY, []);
    pendingNickBefore = {};
    (Array.isArray(before) ? before : []).forEach(function (u) { if (u && u.id) pendingNickBefore[u.id] = 1; });
    watchNick();
  }, true);

  document.addEventListener('click', onDocumentClick, true);

  /* 启动 / 刷新后回到「全部归纳夹」根层 */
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
    var docTop = Math.max(0, rect.top + scrollY);
    var avail = vh - navH - 16 - docTop;

    var floor = Math.min(Math.round(vh * 0.5), 300);
    if (avail < floor) avail = Math.max(floor, vh - navH - 84);
    avail = Math.min(avail, vh - 72);
    docEl.style.setProperty('--m-card-max', Math.round(avail) + 'px');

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

  function tick() {
    enforceTheme();
    var themeRoot = document.getElementById('themeModalRoot');
    if (themeRoot && !themeRoot.hidden) decorateThemeGrid();
    updateFloating();
  }

  function boot() {
    makeFloating();
    injectNickField();
    tbHeight();
    if (workspace) {
      new MutationObserver(sync).observe(workspace, { attributes: true, attributeFilter: ['hidden'] });
    }
    if (reviewStage) {
      new MutationObserver(scheduleFit).observe(reviewStage, { childList: true, subtree: true, characterData: true });
    }
    var crumbs = document.getElementById('folderCrumbs');
    if (crumbs) new MutationObserver(updateFloating).observe(crumbs, { childList: true, subtree: true });
    var bulk = document.getElementById('bulkBar');
    if (bulk) new MutationObserver(updateFloating).observe(bulk, { attributes: true, attributeFilter: ['hidden'] });
    if (viewLibrary) new MutationObserver(updateFloating).observe(viewLibrary, { attributes: true, attributeFilter: ['hidden'] });
    var stage = document.getElementById('profileStage');
    if (stage) new MutationObserver(applyProfilePatch).observe(stage, { childList: true, subtree: true });
    var themeGrid = document.getElementById('themeGrid');
    if (themeGrid) new MutationObserver(decorateThemeGrid).observe(themeGrid, { childList: true });
    var planGrid = document.getElementById('planGrid');
    if (planGrid) new MutationObserver(decoratePlanCards).observe(planGrid, { childList: true });

    wasOpen = false;
    resetToLibraryRoot();
    sync();
    applyProfilePatch();
    enforceTheme();
    window.setInterval(tick, 900);

    window.addEventListener('resize', function () { tbHeight(); sync(); scheduleFit(); }, { passive: true });
    window.addEventListener('orientationchange', function () {
      setTimeout(function () { tbHeight(); sync(); scheduleFit(); }, 260);
    });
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
