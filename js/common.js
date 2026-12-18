/* SportWay 公共组件与工具 —— 所有页面共用 */
(function (root) {
  'use strict';
  var D = root.SportWayData;
  var SW = {};

  /* ---------- 基础工具 ---------- */
  SW.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c];
    });
  };
  SW.getParam = function (name) {
    var m = new RegExp('(?:[?&])' + encodeURIComponent(name) + '=([^&#]*)').exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
  };
  SW.getVenue = function (id) {
    return D.venues.filter(function (v) { return v.id === id; })[0] || null;
  };
  SW.getRoute = function (id) {
    return D.routes.filter(function (r) { return String(r.id) === String(id); })[0] || null;
  };
  SW.getPrices = function (venueId) {
    return D.prices.filter(function (p) { return p.venueId === venueId; });
  };
  SW.freePrice = function (p) { return p.amount === null || p.amount === '' || p.type === '免费'; };
  SW.priceLabel = function (p) {
    if (SW.freePrice(p)) return '免费';
    return p.amount + ' ' + (p.unit || '');
  };
  // 卡片参考价：优先展示所选项目的学生价（元/小时），否则展示免费或最低付费档
  SW.referencePrice = function (venueId, sport) {
    var list = SW.getPrices(venueId).filter(function (p) {
      return p.unit === '元/小时' && (!sport || p.sport === sport);
    });
    if (!list.length) {
      var all = SW.getPrices(venueId);
      if (all.length && all.every(SW.freePrice)) return { text: '免费开放', value: 0 };
      return { text: '暂无数据', value: null };
    }
    var students = list.filter(function (p) { return p.type === '学生价'; });
    var pool = students.length ? students : list;
    var min = pool.reduce(function (a, b) { return a.amount <= b.amount ? a : b; });
    return { text: '¥' + min.amount + '/小时', value: min.amount, sport: min.sport, type: min.type, period: min.period };
  };
  // 判断场馆在指定项目下是否存在免费记录
  SW.hasFree = function (venueId, sport) {
    return SW.getPrices(venueId).some(function (p) { return (!sport || p.sport === sport) && SW.freePrice(p); });
  };
  // 时段覆盖：开始<=所选起点 且 结束>=所选终点
  SW.coversSlot = function (p, slot) {
    if (!p.start || !p.end) return false;
    return p.start <= slot.start && p.end >= slot.end;
  };
  // 设施值：有 / 无 / 未知
  SW.facilityValue = function (v, key) {
    var x = v.facilities[key];
    if (x === '有' || x === '无') return x;
    return '未知';
  };

  /* ---------- 对比列表（localStorage） ---------- */
  var KEY = 'sportway_compare_v1';
  SW.compare = {
    get: function () {
      try {
        var raw = localStorage.getItem(KEY);
        var arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr.slice(0, 3) : [];
      } catch (e) { return []; }
    },
    set: function (arr) {
      try { localStorage.setItem(KEY, JSON.stringify(arr.slice(0, 3))); } catch (e) {}
      root.dispatchEvent(new CustomEvent('sw:compare', { detail: arr }));
    },
    has: function (id) { return SW.compare.get().indexOf(id) >= 0; },
    add: function (id) {
      var arr = SW.compare.get();
      if (arr.indexOf(id) < 0) {
        if (arr.length >= 3) return { ok:false, msg:'最多对比 3 个场馆，请先移除一个' };
        arr.push(id); SW.compare.set(arr);
      }
      return { ok:true, count:arr.length };
    },
    remove: function (id) {
      var arr = SW.compare.get().filter(function (x) { return x !== id; });
      SW.compare.set(arr); return arr;
    },
    toggle: function (id) {
      return SW.compare.has(id) ? (SW.compare.remove(id), { ok:true, added:false }) :
        (function (r) { r.added = r.ok; return r; })(SW.compare.add(id));
    },
    clear: function () { SW.compare.set([]); }
  };

  /* ---------- 顶部导航 / 页脚 ---------- */
  var NAV = [
    { key:'home', label:'首页', href:'index.html' },
    { key:'venues', label:'场馆查询', href:'venues.html' },
    { key:'compare', label:'场馆对比', href:'compare.html' },
    { key:'navigation', label:'室内导航', href:'navigation.html' }
  ];
  SW.renderHeader = function (active) {
    var host = document.getElementById('site-header');
    if (!host) return;
    var links = NAV.map(function (n) {
      return '<a href="' + n.href + '" class="' + (n.key === active ? 'active' : '') + '">' +
        n.label + '</a>';
    }).join('');
    host.className = 'site-header';
    host.innerHTML =
      '<div class="header-inner">' +
        '<a class="logo" href="index.html"><span class="logo-mark">SW</span><span>SportWay<small>查场馆 · 找路线</small></span></a>' +
        '<nav class="nav-menu" id="navMenu">' + links + '</nav>' +
        '<div class="nav-tools">' +
          '<a class="compare-chip" id="compareChip" href="compare.html">⚖ 对比 <span id="compareCount">0</span>/3</a>' +
          '<button class="menu-toggle" id="menuToggle" aria-label="菜单">☰</button>' +
        '</div>' +
      '</div>';
    document.getElementById('menuToggle').addEventListener('click', function () {
      document.getElementById('navMenu').classList.toggle('open');
    });
    SW.updateCompareChip();
  };
  SW.updateCompareChip = function () {
    var chip = document.getElementById('compareChip');
    var n = document.getElementById('compareCount');
    if (!chip || !n) return;
    var c = SW.compare.get().length;
    n.textContent = c;
    chip.classList.toggle('show', c > 0);
  };
  root.addEventListener('sw:compare', SW.updateCompareChip);

  SW.renderFooter = function () {
    var host = document.getElementById('site-footer');
    if (!host) return;
    host.className = 'site-footer';
    host.innerHTML =
      '<div class="container">' +
        '<div class="footer-grid">' +
          '<div class="footer-brand">' +
            '<div class="logo"><span class="logo-mark">SW</span><span>SportWay<small>查场馆 · 找路线</small></span></div>' +
            '<p>通过室内平面图与实景照片，帮你找到场馆内的具体目的地。</p>' +
          '</div>' +
          '<div class="footer-col"><h4>主要功能</h4>' +
            '<a href="index.html">首页</a><a href="venues.html">场馆查询</a>' +
            '<a href="compare.html">场馆对比</a><a href="navigation.html">室内导航</a>' +
          '</div>' +
          '<div class="footer-col"><h4>说明</h4>' +
            '<a href="venues.html">场馆数据来源</a><a href="navigation.html">实景照片导航 · 非实时定位</a>' +
          '</div>' +
        '</div>' +
        '<div class="footer-bottom"><span>© 2026 SportWay · 体育场馆查询与室内实景导航平台</span>' +
        '<span>数据核验日期：2026-11-25 · 导航实景核验：2026-12-18</span></div>' +
      '</div>';
  };

  /* ---------- 初始化 ---------- */
  SW.init = function (active) {
    SW.renderHeader(active);
    SW.renderFooter();
  };
  var toastTimer;
  SW.toast = function (msg) {
    var el = document.getElementById('swToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'swToast'; el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  };

  /* ---------- 卡片渲染 ---------- */
  SW.venueCard = function (v, opts) {
    opts = opts || {};
    var ref = SW.referencePrice(v.id, opts.sport);
    var inCompare = SW.compare.has(v.id);
    var navBtn = v.navigation
      ? '<a class="btn btn-outline btn-sm" href="navigation.html?venue=' + v.id + '&route=' + v.routeIds[0] + '">🧭 实景导航</a>'
      : '<button class="btn btn-ghost btn-sm" disabled title="该场馆暂无室内导航素材">🧭 暂无导航</button>';
    return '<article class="card venue-card">' +
      '<div class="venue-cover theme-' + SW.esc(v.theme) + '">' +
        '<span class="cover-badge">' + SW.esc(v.type) + '</span>' +
        '<div class="cover-text"><div class="cover-id">' + SW.esc(v.id) + '</div><h3>' + SW.esc(v.short) + '</h3></div>' +
      '</div>' +
      '<div class="venue-body">' +
        '<div class="venue-meta"><span class="ico">📍</span><span>' + SW.esc(v.address) + '</span></div>' +
        '<div class="venue-meta"><span class="ico">🏟️</span><span>' + v.sports.slice(0, 5).join(' · ') + (v.sports.length > 5 ? ' 等' + v.sports.length + '项' : '') + '</span></div>' +
        '<div class="venue-meta"><span class="ico">🕒</span><span>' + (v.id === 'V02' ? '羽毛球 06:50–23:00；其余 08:00–22:00' : '08:00–22:00' + (v.id === 'V01' ? '（游泳 12:00–21:30）' : '')) + '</span></div>' +
        '<div class="tag-row">' +
          '<span class="tag">场地 ' + v.facilityCount + ' 处</span>' +
          '<span class="tag gray">' + SW.esc(v.venueType) + '</span>' +
          (SW.hasFree(v.id) ? '<span class="tag free">含免费场地</span>' : '') +
          (v.navigation ? '<span class="tag orange">支持室内导航</span>' : '') +
        '</div>' +
        '<div class="venue-price">参考价格：<b>' + SW.esc(ref.text) + '</b>' +
          (ref.sport ? ' <span style="font-size:11px;color:#81909a">（' + SW.esc(ref.sport) + ' ' + SW.esc(ref.type) + '）</span>' : '') +
        '</div>' +
        '<div class="card-actions">' +
          '<a class="btn btn-primary btn-sm" href="detail.html?venue=' + v.id + '">查看详情</a>' +
          '<button class="btn ' + (inCompare ? 'btn-accent' : 'btn-ghost') + ' btn-sm" data-compare="' + v.id + '">' + (inCompare ? '✓ 已加入' : '+ 加入对比') + '</button>' +
          navBtn +
        '</div>' +
      '</div>' +
    '</article>';
  };
  SW.bindCompareButtons = function (rootEl, onChange) {
    (rootEl || document).addEventListener('click', function (e) {
      var btn = e.target.closest('[data-compare]');
      if (!btn) return;
      var id = btn.getAttribute('data-compare');
      var wasIn = SW.compare.has(id);
      var res = SW.compare.toggle(id);
      if (!res.ok) { SW.toast(res.msg); return; }
      SW.toast(wasIn ? '已从对比中移除' : '已加入对比（' + res.count + '/3）');
      if (onChange) onChange();
    });
  };

  root.SportWay = SW;
  SW.init();
})(window);
