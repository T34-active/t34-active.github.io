/* ==========================================================================
   main.js — 交互：主题、导航、滚动、reveal、数字、项目弹层、热力图、复制
   无依赖。所有初始化独立 try/catch，单点失败不影响其余。
   ========================================================================== */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var $ = function (sel, ctx) { return (ctx || doc).querySelector(sel); };
  var $$ = function (sel, ctx) {
    return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel));
  };
  var reduced = false;
  try {
    reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) { /* noop */ }

  var data = window.SITE_DATA || null;
  var dataDate = '—';
  if (data && data.generatedAt) {
    var d = new Date(data.generatedAt);
    if (!isNaN(d)) {
      dataDate = d.getFullYear() + '.' +
        String(d.getMonth() + 1).padStart(2, '0') + '.' +
        String(d.getDate()).padStart(2, '0');
    }
  }

  function safe(name, fn) {
    try { fn(); } catch (err) {
      if (window.console && console.warn) console.warn('[site] ' + name + ' failed:', err);
    }
  }

  /* ------------------------------------------------------------------ theme */
  safe('theme', function () {
    var btn = $('#themeToggle');
    var meta = $('meta[name="theme-color"]');
    if (!btn) return;

    function paint(theme, persist) {
      root.setAttribute('data-theme', theme);
      if (meta) meta.setAttribute('content', theme === 'light' ? '#f6f3ef' : '#08080a');
      btn.setAttribute('aria-pressed', theme === 'light' ? 'true' : 'false');
      btn.setAttribute('aria-label', theme === 'light' ? '切换到深色主题' : '切换到浅色主题');
      if (persist) {
        try { localStorage.setItem('theme', theme); } catch (e) { /* noop */ }
      }
    }

    paint(root.getAttribute('data-theme') === 'light' ? 'light' : 'dark', false);

    btn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      root.classList.add('theme-switching');
      paint(next, true);
      window.setTimeout(function () { root.classList.remove('theme-switching'); }, 420);
    });
  });

  /* -------------------------------------------------------------- mobile nav */
  safe('menu', function () {
    var btn = $('#menuToggle');
    var panel = $('#mobileNav');
    if (!btn || !panel) return;
    var open = false;

    function set(openState) {
      open = openState;
      panel.hidden = !open;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', open ? '关闭导航菜单' : '打开导航菜单');
      btn.classList.toggle('is-open', open);
      doc.body.classList.toggle('is-locked', open);
      if (open) {
        var first = $('a', panel);
        if (first) first.focus({ preventScroll: true });
      }
    }

    btn.addEventListener('click', function () { set(!open); });
    $$('a', panel).forEach(function (a) {
      a.addEventListener('click', function () { set(false); });
    });
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && open) { set(false); btn.focus(); }
    });
    window.addEventListener('resize', function () {
      if (open && window.innerWidth > 900) set(false);
    });
  });

  /* ------------------------------------------------- scroll / spy / pointer */
  safe('scroll', function () {
    var head = $('#siteHead');
    var bar = $('.scroll-progress i');
    var sections = $$('main section[id]');
    var navLinks = $$('.nav a');
    var railLinks = $$('.rail a');
    var ticking = false;

    function setActive(id) {
      navLinks.forEach(function (a) {
        if (a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
      railLinks.forEach(function (a) {
        a.classList.toggle('is-active', a.getAttribute('href') === '#' + id);
      });
    }

    function update() {
      ticking = false;
      var y = window.scrollY || window.pageYOffset;
      var h = doc.documentElement.scrollHeight - window.innerHeight;
      if (bar) bar.style.setProperty('--p', h > 0 ? Math.min(1, Math.max(0, y / h)).toFixed(4) : 0);
      if (head) head.classList.toggle('is-scrolled', y > 6);

      var probe = y + window.innerHeight * 0.34;
      var current = '';
      for (var i = 0; i < sections.length; i++) {
        if (sections[i].offsetTop <= probe) current = sections[i].id;
      }
      if (current) setActive(current);
      else {
        navLinks.forEach(function (a) { a.removeAttribute('aria-current'); });
        railLinks.forEach(function (a) { a.classList.remove('is-active'); });
      }
    }

    function request() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }

    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    update();

    /* 光标聚光（仅精确指针，尊重 reduced motion） */
    var canHover = false;
    try { canHover = window.matchMedia('(pointer: fine)').matches; } catch (e) { /* noop */ }
    if (!canHover || reduced) return;

    var mx = 0, my = 0, raf = 0;
    doc.body.classList.add('has-pointer');
    window.addEventListener('pointermove', function (e) {
      mx = e.clientX; my = e.clientY;
      if (raf) return;
      raf = window.requestAnimationFrame(function () {
        raf = 0;
        root.style.setProperty('--mx', mx + 'px');
        root.style.setProperty('--my', my + 'px');
      });
    }, { passive: true });
  });

  /* ---------------------------------------------------------------- reveal */
  safe('reveal', function () {
    var items = $$('.reveal');
    if (!items.length) return;
    if (!('IntersectionObserver' in window) || reduced) {
      items.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    items.forEach(function (el) { io.observe(el); });
  });

  /* --------------------------------------------------------------- counters */
  safe('counters', function () {
    var nums = $$('[data-count]');
    if (!nums.length) return;

    function run(el) {
      var target = parseFloat(el.getAttribute('data-count')) || 0;
      if (reduced) { el.textContent = String(target); return; }
      var start = performance.now();
      var dur = 1100;
      function tick(now) {
        var t = Math.min(1, (now - start) / dur);
        var eased = 1 - Math.pow(1 - t, 3);
        el.textContent = String(Math.round(target * eased));
        if (t < 1) window.requestAnimationFrame(tick);
      }
      window.requestAnimationFrame(tick);
    }

    if (!('IntersectionObserver' in window)) {
      nums.forEach(run);
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          run(entry.target);
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.6 });
    nums.forEach(function (el) { io.observe(el); });
  });

  /* ------------------------------------------------------------ project modal */
  safe('modal', function () {
    var modal = $('#caseModal');
    var content = $('#caseContent');
    if (!modal || !content) return;
    var lastFocus = null;
    var closeTimer = 0;

    function onKey(e) {
      if (e.key === 'Escape') { close(); return; }
      if (e.key !== 'Tab') return;
      var focusables = $$('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])', modal)
        .filter(function (el) { return el.offsetParent !== null; });
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (e.shiftKey && doc.activeElement === first) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && doc.activeElement === last) {
        e.preventDefault(); first.focus();
      }
    }

    function open(id, trigger) {
      var tpl = doc.getElementById('case-' + id);
      if (!tpl) return;
      window.clearTimeout(closeTimer);
      content.innerHTML = '';
      content.appendChild(tpl.content.cloneNode(true));
      content.scrollTop = 0;
      if (window.history && history.replaceState) {
        history.replaceState(null, '', '#case-' + id);
      }
      lastFocus = trigger || doc.activeElement;
      modal.hidden = false;
      doc.body.classList.add('is-locked');
      window.requestAnimationFrame(function () { modal.classList.add('is-open'); });
      var closeBtn = $('.case-close', modal);
      if (closeBtn) closeBtn.focus({ preventScroll: true });
      doc.addEventListener('keydown', onKey);
      var panel = $('.case-panel', modal);
      if (panel) panel.scrollTop = 0;
    }

    function close() {
      if (modal.hidden) return;
      modal.classList.remove('is-open');
      if (window.history && history.replaceState) {
        history.replaceState(null, '', location.pathname + location.search);
      }
      doc.removeEventListener('keydown', onKey);
      doc.body.classList.remove('is-locked');
      closeTimer = window.setTimeout(function () {
        modal.hidden = true;
        content.innerHTML = '';
        if (lastFocus && doc.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
      }, 340);
    }

    $$('.work-row').forEach(function (btn) {
      btn.addEventListener('click', function () {
        open(btn.getAttribute('data-case'), btn);
      });
    });

    $$('[data-close]', modal).forEach(function (el) {
      el.addEventListener('click', close);
    });

    var fromHash = /^#case-([a-z0-9-]+)$/.exec(location.hash);
    if (fromHash) open(fromHash[1], null);
    window.addEventListener('hashchange', function () {
      var m = /^#case-([a-z0-9-]+)$/.exec(location.hash);
      if (m) open(m[1], null);
      else close();
    });
  });

  /* ---------------------------------------------------------------- copy mail */
  safe('copy', function () {
    var btn = $('#copyMail');
    var toast = $('#toast');
    if (!btn) return;
    var label = $('span', btn);
    var toastTimer = 0;

    function say(msg) {
      if (!toast) return;
      toast.textContent = msg;
      toast.classList.add('is-show');
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(function () { toast.classList.remove('is-show'); }, 2200);
    }

    function fallback(text) {
      var ta = doc.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-1000px;left:-1000px;opacity:0';
      doc.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = doc.execCommand('copy'); } catch (e) { ok = false; }
      doc.body.removeChild(ta);
      return ok;
    }

    btn.addEventListener('click', function () {
      var text = btn.getAttribute('data-mail') || '';
      function done() {
        say('邮箱已复制');
        if (label) {
          var old = label.textContent;
          label.textContent = '已复制';
          window.setTimeout(function () { label.textContent = old; }, 1800);
        }
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () {
          if (fallback(text)) done(); else say('复制失败，请手动选择邮箱');
        });
      } else {
        if (fallback(text)) done(); else say('复制失败，请手动选择邮箱');
      }
    });
  });

  /* ---------------------------------------------------------------- heatmap */
  safe('heatmap', function () {
    var grid = $('#heatmapGrid');
    if (!grid || !data || !data.contrib) return;
    var days = data.contrib.days || [];
    var startStr = data.contrib.start;
    var start = new Date(startStr + 'T00:00:00');
    if (isNaN(start)) return;

    var MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
    var frag = doc.createDocumentFragment();
    var pad = start.getDay();
    var i;

    for (i = 0; i < pad; i++) {
      var blank = doc.createElement('span');
      blank.className = 'hm-cell';
      blank.style.visibility = 'hidden';
      blank.setAttribute('aria-hidden', 'true');
      frag.appendChild(blank);
    }

    var best = 0, run = 0;
    var cells = [];
    for (i = 0; i < days.length; i++) {
      var date = new Date(start.getTime() + i * 86400000);
      var n = days[i] || 0;
      var lv = n === 0 ? 0 : n <= 3 ? 1 : n <= 9 ? 2 : n <= 19 ? 3 : 4;
      var cell = doc.createElement('span');
      cell.className = 'hm-cell';
      cell.setAttribute('data-lv', String(lv));
      cell.setAttribute('title', fmtDate(date) + ' · ' + n + ' 次贡献');
      frag.appendChild(cell);
      cells.push(cell);

      if (n > 0) { run += 1; if (run > best) best = run; } else { run = 0; }
    }

    grid.innerHTML = '';
    grid.appendChild(frag);
    grid.setAttribute('aria-label', '近一年 GitHub 贡献热力图，共 ' + days.length + ' 天');

    /* 月份标签：按每月 1 日所在列定位 */
    var monthsBox = $('#heatmapMonths');
    if (monthsBox) {
      monthsBox.innerHTML = '';
      for (i = 0; i < days.length; i++) {
        var dd = new Date(start.getTime() + i * 86400000);
        if (dd.getDate() === 1) {
          var col = Math.floor((i + pad) / 7) + 1;
          var label = doc.createElement('span');
          label.textContent = MONTHS[dd.getMonth()];
          label.style.gridColumn = String(col);
          monthsBox.appendChild(label);
        }
      }
    }

    function fmtDate(dt) {
      return dt.getFullYear() + '.' + String(dt.getMonth() + 1).padStart(2, '0') + '.' + String(dt.getDate()).padStart(2, '0');
    }

    var total = $('#contribTotal');
    if (total) {
      var nf = new Intl.NumberFormat('en-US');
      BUMP(total, nf.format(data.contrib.total || 0));
    }
    var streak = $('#streakBest');
    if (streak) streak.textContent = String(best);
    var repos = $('#repoCount');
    if (repos && data.user) repos.textContent = String(data.user.publicRepos || '—');
    var dataDateEl = $('#dataDate');
    if (dataDateEl) dataDateEl.textContent = dataDate;
    var footDate = $('#footDate');
    if (footDate) footDate.textContent = dataDate;

    /* 简单的数字入场 */
    function BUMP(el, value) {
      if (reduced) { el.textContent = value; return; }
      var target = parseFloat(String(value).replace(/,/g, '')) || 0;
      var t0 = performance.now();
      function tick(now) {
        var t = Math.min(1, (now - t0) / 1000);
        var cur = Math.round(target * (1 - Math.pow(1 - t, 3)));
        el.textContent = nf.format(cur);
        if (t < 1) window.requestAnimationFrame(tick);
      }
      window.requestAnimationFrame(tick);
    }
  });

  /* ---------------------------------------------------------------- anchors */
  safe('anchors', function () {
    $$('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function () {
        var id = a.getAttribute('href');
        if (!id || id === '#') return;
        var target = doc.querySelector(id);
        if (!target) return;
        if (doc.body.classList.contains('is-locked')) doc.body.classList.remove('is-locked');
      });
    });
  });

  window.__SITE_READY = true;
})();
