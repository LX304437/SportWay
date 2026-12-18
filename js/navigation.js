/* 室内导航页：目的地/路线选择、三种模式、步骤控制、到达界面 */
(function () {
  'use strict';
  var SW = window.SportWay;
  var D = window.SportWayData;

  var state = {
    venueId: SW.getParam('venue') || 'V01',
    routeId: SW.getParam('route') || '',
    mode: ['map','photo','steps'].indexOf(SW.getParam('mode')) >= 0 ? SW.getParam('mode') : 'photo',
    step: Math.max(0, parseInt(SW.getParam('step'), 10) || 0),
    arrived: false
  };

  var venue = SW.getVenue(state.venueId);
  if (!venue || !venue.navigation) {
    state.venueId = 'V01'; venue = D.venues[0];
  }
  if (!state.routeId || !SW.getRoute(state.routeId)) state.routeId = String(venue.routeIds[0]);
  var route = SW.getRoute(state.routeId);
  if (route.venueId !== venue.id) {
    venue = SW.getVenue(route.venueId);
    state.venueId = venue.id;
  }
  //  venues 切换时若路线不属于该场馆，重置
  var navVenues = D.venues.filter(function (v) { return v.navigation; });

  function syncURL() {
    var p = new URLSearchParams();
    p.set('venue', state.venueId);
    p.set('route', state.routeId);
    if (!state.arrived) {
      if (state.mode !== 'photo') p.set('mode', state.mode);
      if (state.step) p.set('step', state.step);
    } else p.set('arrived', '1');
    history.replaceState(null, '', 'navigation.html?' + p.toString());
  }

  /* ---------- 侧栏 ---------- */
  function renderSidebar() {
    var el = document.getElementById('navSidebar');
    var groups = navVenues.map(function (v) {
      var rs = D.routes.filter(function (r) { return r.venueId === v.id; });
      return '<div style="margin-bottom:16px"><h3>' + SW.esc(v.short) + '</h3><div class="route-list">' +
        rs.map(function (r) {
          return '<button class="route-item ' + (String(r.id) === state.routeId ? 'active' : '') + '" data-route="' + r.id + '" data-venue="' + v.id + '">' +
            '<div class="ri-top"><b>路线 ' + r.id + '</b><span class="count">' + r.count + ' 步</span></div>' +
            '<div class="ri-route">' + SW.esc(r.start) + ' → ' + SW.esc(r.end) + '<br>' + SW.esc(r.cross) + '</div>' +
          '</button>';
        }).join('') + '</div></div>';
    }).join('');
    var noNav = D.venues.filter(function (v) { return !v.navigation; });
    el.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">选择路线</h3>' +
        '<span style="font-size:11px;color:var(--muted)">共 ' + D.routes.length + ' 条</span></div>' +
      '<p style="font-size:11.5px;color:var(--muted);margin:8px 0 16px">起点由演示预设，系统不识别实时位置。</p>' +
      groups +
      '<div style="border-top:1px solid var(--line);padding-top:12px"><h3 style="font-size:13px">暂无室内导航的场馆</h3>' +
        noNav.map(function (v) { return '<div style="font-size:12px;color:var(--muted);padding:4px 0">⚪ ' + SW.esc(v.short) + '</div>'; }).join('') +
      '</div>' +
      '<div class="nav-disclaimer">📷 实景照片中的红箭头与红圈为实地标注并核验，本页直接展示照片，不再叠加自绘箭头。本功能为实景照片导航，不是摄像头 AR 或实时空间定位。</div>';
    el.onclick = function (e) {
      var b = e.target.closest('[data-route]');
      if (!b) return;
      state.routeId = b.getAttribute('data-route');
      state.venueId = b.getAttribute('data-venue');
      route = SW.getRoute(state.routeId);
      venue = SW.getVenue(state.venueId);
      state.step = 0; state.arrived = false;
      renderAll();
    };
  }

  /* ---------- 地图点位映射 ---------- */
  function pointForNode(node) {
    var map = {
      '西B门': ['F1','door-southwest'],
      '综合健身厅入口': ['F1','room-gym'],
      '5号电梯': ['F1','elevator1'],
      '游泳馆前台': ['B2','room-pool'],
      '训练大厅（B2篮球馆）': ['B2','room-train']
    };
    var keys = Object.keys(map);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (node.from.indexOf(k) >= 0 || node.to.indexOf(k) >= 0 || node.id.indexOf('N08') >= 0 && k === '5号电梯') {
        var pair = map[k];
        return D.places.filter(function (p) { return p.floor === pair[0] && p.id === pair[1]; })[0] || null;
      }
    }
    return null;
  }
  function routeLine(floor) {
    if (route.id === 1 && floor === 'F1') return '475,608 475,470 750,470 750,180';
    if ((route.id === 4 || route.id === 5) && floor === 'F1') return '475,608 475,400 755,400 755,280';
    if (route.id === 4 && floor === 'B2') return '620,180 640,610';
    if (route.id === 5 && floor === 'B2') return '620,180 390,280';
    return '';
  }
  function mapHTML() {
    if (!route.map) {
      return '<div class="empty-state" style="padding:38px"><div class="empty-ico">🗺️</div><h3>该路线无对应室内平面图</h3>' +
        '<p>路线2、路线3为北京大学第一体育馆、第二体育馆的独立导览，不与邱德拔体育馆室内地图联动。请切换到实景照片或文字步骤模式继续导航。</p></div>';
    }
    var floor = state.step >= 8 && route.cross.indexOf('B2') >= 0 ? 'B2' : 'F1';
    var pts = D.places.filter(function (p) { return p.floor === floor; });
    var startPt = floor === 'F1'
      ? pts.filter(function (p) { return p.id === 'door-southwest'; })[0]
      : pts.filter(function (p) { return p.id === 'room-pool' || p.id === 'room-train'; })[0];
    var goalPt = floor === 'F1'
      ? (route.id === 1 ? pts.filter(function (p) { return p.id === 'room-gym'; })[0] : pts.filter(function (p) { return p.id === 'elevator1'; })[0])
      : (route.id === 4 ? pts.filter(function (p) { return p.id === 'room-pool'; })[0] : pts.filter(function (p) { return p.id === 'room-train'; })[0]);
    var cur = pointForNode(route.nodes[state.step]);
    var showCur = cur && cur.floor === floor;
    var dots = pts.map(function (p) {
      var cls = 'normal';
      var label = '';
      if (p.id === (floor === 'F1' ? 'door-southwest' : '')) { cls = 'start'; label = '西B门（起点）'; }
      else if (p.id === (floor === 'F1' ? 'elevator1' : '') && route.cross.indexOf('B2') >= 0) { cls = 'elevator'; label = '5号电梯'; }
      else if (p.id === 'room-pool' && route.id === 4) { cls = 'goal'; label = '游泳池'; }
      else if (p.id === 'room-train' && route.id === 5) { cls = 'goal'; label = '训练大厅'; }
      else if (p.id === 'room-gym' && route.id === 1) { cls = 'goal'; label = '综合健身厅'; }
      return '<div class="map-point ' + cls + '" style="left:' + (p.x / 9) + '%;top:' + (p.y / 7.2) + '%">' +
        (label ? '<span class="pt-label">' + label + '</span>' : '') + '</div>';
    }).join('');
    var line = routeLine(floor);
    var svg = line
      ? '<svg viewBox="0 0 900 720" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none">' +
        '<polyline points="' + line + '" fill="none" stroke="#2563eb" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="16 9" opacity=".85"/>' +
        '</svg>'
      : '';
    return '<div class="map-stage"><img src="' + route.map + '" alt="' + floor + ' 层平面图">' + svg + dots +
      (showCur ? '<div class="map-point" style="left:' + (cur.x / 9) + '%;top:' + (cur.y / 7.2) + '%;background:var(--accent);width:20px;height:20px;z-index:5"><span class="pt-label" style="background:var(--accent);color:#fff;border:none">当前步骤</span></div>' : '') +
      '</div>' +
      '<div class="map-legend"><span><i style="background:var(--danger)"></i> 起点</span><span><i style="background:var(--success)"></i> 目的地</span>' +
      '<span><i style="background:#7c3aed"></i> 5号电梯</span><span><i style="background:var(--accent)"></i> 当前步骤</span><span><i style="background:#64748b"></i> 其他点位</span></div>' +
      '<p style="text-align:center;font-size:11px;color:var(--muted);margin-top:10px">蓝色虚线为示意路线，非精确坐标路径；点位来自坐标标注数据（底图 900×720）。' +
      (floor === 'B2' ? 'B2 电梯厅未在坐标表中标注，图中以示意位置表示。' : '') + '</p>' +
      '<div class="route-path">' + route.nodes.map(function (n, i) {
        return (i ? '<span class="rp-arrow">→</span>' : '') +
          '<span class="rp-node ' + (i === state.step ? 'current' : '') + '">' + n.from + '</span>';
      }).join('') + '</div>';
  }

  /* ---------- 实景模式 ---------- */
  function photoHTML() {
    var n = route.nodes[state.step];
    var last = state.step === route.nodes.length - 1;
    return '<div class="photo-frame">' +
      '<div class="photo-stage"><img src="' + n.photo + '" alt="' + SW.esc(n.from) + ' 实景导航照片" onerror="this.parentNode.innerHTML=\'<div style=padding:60px;color:#fff>照片加载失败：' + SW.esc(n.photo) + '</div>\'">' +
        '<span class="photo-tag">📷 实景标记图 · ' + SW.esc(n.id) + '</span>' +
        '<span class="floor-tag">' + SW.esc(n.floor) + '</span>' +
      '</div>' +
      '<div class="instruction"><span class="dir-badge">' + SW.esc(n.direction) + '</span>' +
        '<div><p>' + SW.esc(n.tip) + '</p><div class="arrow-hint">照片方向标注：' + SW.esc(n.arrow) +
        (last ? ' · 红圈表示终点' : ' · 红箭头表示行进方向') + '</div></div></div>' +
      '<p class="photo-note">照片上的红色箭头/红圈为实地核验标记，本页不再叠加自绘箭头。' + (n.note ? ' 备注：' + SW.esc(n.note) : '') + '</p>' +
      '</div>';
  }

  /* ---------- 步骤模式 ---------- */
  function stepsHTML() {
    return '<div class="step-list">' + route.nodes.map(function (n, i) {
      return '<div class="step-row ' + (i === state.step ? 'current' : i < state.step ? 'done' : '') + '" data-step="' + i + '">' +
        '<div class="step-num">' + (i + 1) + '</div>' +
        '<img src="' + n.photo + '" alt="步骤 ' + (i + 1) + '" style="cursor:pointer">' +
        '<div><h4>' + SW.esc(n.from) + ' → ' + SW.esc(n.to) + '</h4><p>' + SW.esc(n.tip) + '</p>' +
        '<span class="step-dir">' + SW.esc(n.direction) + ' · ' + SW.esc(n.floor) + '</span></div>' +
      '</div>';
    }).join('') + '</div>';
  }

  /* ---------- 到达界面 ---------- */
  function arrivalHTML() {
    var n = route.nodes[route.nodes.length - 1];
    return '<div class="arrival">' +
      '<div class="success-ring">✓</div>' +
      '<h2>已到达目的地</h2>' +
      '<p>你已到达 <b>' + SW.esc(route.end) + '</b>，导航结束。</p>' +
      '<img src="' + n.photo + '" alt="到达 ' + SW.esc(route.end) + '">' +
      '<div class="btn-row">' +
        '<button class="btn btn-primary" id="againBtn">重新导航</button>' +
        '<a class="btn btn-outline" href="detail.html?venue=' + venue.id + '">返回场馆详情</a>' +
        '<a class="btn btn-ghost" href="index.html">返回首页</a>' +
      '</div></div>';
  }

  /* ---------- 主区域 ---------- */
  function renderMain() {
    var el = document.getElementById('navMain');
    if (state.arrived) {
      el.innerHTML = '<div class="nav-panel"><div class="nav-panel-head"><h2>' + SW.esc(route.name) + '</h2>' +
        '<span style="font-size:12px;color:var(--muted)">✓ 已完成</span></div>' + arrivalHTML() + '</div>';
      document.getElementById('againBtn').addEventListener('click', function () {
        state.step = 0; state.arrived = false; state.mode = 'photo'; renderAll();
      });
      return;
    }
    var n = route.nodes[state.step];
    var pct = Math.round((state.step / route.nodes.length) * 100);
    var body = state.mode === 'map' ? mapHTML() : state.mode === 'steps' ? stepsHTML() : photoHTML();
    el.innerHTML =
      '<div class="nav-panel">' +
        '<div class="nav-panel-head"><div><h2>' + SW.esc(route.name) + '</h2>' +
          '<div style="font-size:12px;color:var(--ink-2);margin-top:4px">起点：' + SW.esc(route.start) + ' · 目的地：<b style="color:var(--primary-dark)">' + SW.esc(route.end) + '</b></div></div>' +
          '<div class="mode-tabs">' +
            '<button class="' + (state.mode === 'map' ? 'active' : '') + '" data-mode="map">🗺️ 室内地图</button>' +
            '<button class="' + (state.mode === 'photo' ? 'active' : '') + '" data-mode="photo">📷 实景照片</button>' +
            '<button class="' + (state.mode === 'steps' ? 'active' : '') + '" data-mode="steps">📋 文字步骤</button>' +
          '</div>' +
        '</div>' +
        '<div class="progress-wrap"><div class="progress-info"><span>第 <b>' + (state.step + 1) + '</b> 步 / 共 <b>' + route.nodes.length + '</b> 步 · 进度 <b>' + pct + '%</b></span>' +
          '<span>当前位置：' + SW.esc(n.from) + ' · ' + SW.esc(n.floor) + '</span></div>' +
          '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div></div>' +
        '<div class="step-chips">' + route.nodes.map(function (x, i) {
          return '<div class="step-chip ' + (i === state.step ? 'current' : i < state.step ? 'done' : '') + '" title="' + SW.esc(x.from) + '">' + (i + 1) + '</div>';
        }).join('') + '</div>' +
        '<div class="mode-body">' + body + '</div>' +
        '<div class="nav-controls">' +
          '<button class="btn btn-ghost" id="prevBtn" ' + (state.step === 0 ? 'disabled' : '') + '>← 上一步</button>' +
          '<button class="btn btn-primary" id="nextBtn">' + (state.step === route.nodes.length - 1 ? '完成导航 ✓' : '下一步 →') + '</button>' +
          '<button class="btn btn-outline" id="viewMapBtn">🗺️ 查看地图</button>' +
          '<button class="btn btn-ghost" id="restartBtn">↻ 重新开始</button>' +
          '<button class="btn btn-danger" id="exitBtn">✕ 退出导航</button>' +
        '</div>' +
      '</div>';

    el.querySelector('.mode-tabs').addEventListener('click', function (e) {
      var b = e.target.closest('[data-mode]');
      if (!b) return;
      state.mode = b.getAttribute('data-mode');
      renderMain(); syncURL();
    });
    document.getElementById('prevBtn').addEventListener('click', function () {
      if (state.step > 0) { state.step--; renderAll(); }
    });
    document.getElementById('nextBtn').addEventListener('click', function () {
      if (state.step >= route.nodes.length - 1) { state.arrived = true; renderAll(); }
      else { state.step++; renderAll(); }
    });
    document.getElementById('viewMapBtn').addEventListener('click', function () { state.mode = 'map'; renderAll(); });
    document.getElementById('restartBtn').addEventListener('click', function () { state.step = 0; state.arrived = false; renderAll(); SW.toast('已重新开始导航'); });
    document.getElementById('exitBtn').addEventListener('click', function () {
      state.step = 0; state.arrived = false; state.mode = 'photo';
      renderAll(); SW.toast('已退出导航，可重新选择路线');
    });
    el.onclick = function (e) {
      var row = e.target.closest('[data-step]');
      if (row) { state.step = parseInt(row.getAttribute('data-step'), 10); renderMain(); syncURL(); }
    };
  }

  function renderAll() {
    if (state.step >= route.nodes.length) state.step = route.nodes.length - 1;
    renderSidebar();
    renderMain();
    syncURL();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // 支持 URL 直接到达
  if (SW.getParam('arrived') === '1') state.arrived = true;
  renderAll();
})();
