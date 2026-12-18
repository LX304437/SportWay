/* 场馆详情页 */
(function () {
  'use strict';
  var SW = window.SportWay;
  var D = window.SportWayData;
  var id = SW.getParam('venue') || 'V01';
  var v = SW.getVenue(id);
  if (!v) { location.href = 'venues.html'; return; }

  // 百度地图：用场馆坐标直接定位（coord_type=gcj02 与数据坐标系一致，避免偏移）
  var mapUrl = (v.lat && v.lng)
    ? 'https://api.map.baidu.com/marker?location=' + v.lat + ',' + v.lng +
      '&title=' + encodeURIComponent(v.name) + '&content=' + encodeURIComponent(v.address) +
      '&coord_type=gcj02&zoom=18&output=html&src=webapp.sportway.pkugym'
    : 'https://map.baidu.com/search/' + encodeURIComponent(v.name);

  /* ---------- 头部 ---------- */
  var navBtn = v.navigation
    ? '<a class="btn btn-accent" href="navigation.html?venue=' + v.id + '&route=' + v.routeIds[0] + '">🧭 室内实景导航</a>'
    : '<button class="btn btn-ghost" disabled title="该场馆暂无室内导航素材">🧭 暂无室内导航素材</button>';
  document.getElementById('detailHero').innerHTML =
    '<div class="breadcrumb"><a href="index.html" style="color:#fff">首页</a> / <a href="venues.html" style="color:#fff">场馆查询</a> / ' + SW.esc(v.short) + '</div>' +
    '<span class="eyebrow" style="display:inline-block;font-size:11px;letter-spacing:1.5px;background:rgba(255,255,255,.14);padding:5px 12px;border-radius:16px">' + SW.esc(v.id) + ' · ' + SW.esc(v.type) + '</span>' +
    '<h1>' + SW.esc(v.name) + '</h1>' +
    '<div class="meta"><span>📍 ' + SW.esc(v.address) + '</span><span>🏟️ ' + v.sports.length + ' 个运动项目</span><span>📐 ' + v.facilityCount + ' 处场地</span></div>' +
    '<div class="btn-row">' +
      '<a class="btn btn-outline" style="background:rgba(255,255,255,.12);color:#fff;border-color:rgba(255,255,255,.5)" href="' + mapUrl + '" target="_blank" rel="noopener">📍 百度地图定位</a>' +
      navBtn +
    '</div>';

  /* ---------- 主体面板 ---------- */
  var hs = [];
  // 基本介绍
  hs.push('<div class="panel"><h2>场馆基本信息</h2>' +
    '<p>' + SW.esc(v.intro) + '</p>' +
    '<div class="info-list" style="margin-top:16px">' +
      '<div><span class="k">场馆类型</span><span class="v">' + SW.esc(v.type) + '</span></div>' +
      '<div><span class="k">详细地址</span><span class="v">' + SW.esc(v.address) + '</span></div>' +
      '<div><span class="k">联系电话</span><span class="v">' + SW.esc(v.phone) + '</span></div>' +
      '<div><span class="k">开放时间</span><span class="v">' + (v.id === 'V02' ? '羽毛球馆 06:50–23:00；田径场及其他场地 08:00–22:00' : '08:00–22:00' + (v.id === 'V01' ? '（游泳馆 12:00–21:30）' : '')) + '</span></div>' +
      '<div><span class="k">核验日期</span><span class="v">' + SW.esc(v.verified) + '（公开渠道核验）</span></div>' +
    '</div></div>');

  // 价格信息：按项目切换
  var prices = SW.getPrices(v.id);
  var sportList = [];
  prices.forEach(function (p) { if (sportList.indexOf(p.sport) < 0) sportList.push(p.sport); });
  var priceHTML = '<div class="panel"><h2>收费信息（' + prices.length + ' 条记录）</h2>' +
    '<div class="notice" style="display:block">仅「运动项目 + 计价单位 + 适用时段」相同的价格可直接比较；免费场地按 0 元参与筛选，卡类与单次价不与元/小时混排。</div>' +
    '<div class="map-tabs" id="priceTabs">' + sportList.map(function (s, i) {
      return '<button data-sport="' + SW.esc(s) + '" class="' + (i === 0 ? 'active' : '') + '">' + SW.esc(s) + '</button>';
    }).join('') + '</div><div id="priceTableWrap"></div></div>';
  hs.push(priceHTML);

  // 场地信息
  hs.push('<div class="panel"><h2>运动场地信息</h2>' +
    '<div class="tag-row" style="margin-bottom:14px">' + v.sports.map(function (s) { return '<span class="tag">' + SW.esc(s) + '</span>'; }).join('') + '</div>' +
    '<div class="info-list">' +
      '<div><span class="k">场地数量</span><span class="v">' + v.facilityCount + ' 处（含不同项目）</span></div>' +
      '<div><span class="k">场地类型</span><span class="v">' + SW.esc(v.venueType) + '</span></div>' +
      '<div><span class="k">场地材质</span><span class="v" style="color:var(--muted)">暂无数据（数据库无此字段）</span></div>' +
    '</div><p style="margin-top:14px">' + SW.esc(v.facilityNote) + '</p></div>');

  // 配套设施
  hs.push('<div class="panel"><h2>配套设施</h2><div class="facility-grid">' +
    Object.keys(v.facilities).map(function (k) {
      var val = SW.facilityValue(v, k);
      return '<div class="facility-item"><span class="fi ' + (val === '有' ? 'yes' : val === '无' ? 'no' : 'unknown') + '">' +
        (val === '有' ? '✓' : val === '无' ? '✕' : '?') + '</span><span>' + SW.esc(k) + '</span></div>';
    }).join('') + '</div>' +
    '<p style="margin-top:14px;font-size:12px;color:var(--muted)">设施状态为「有 / 无 / 未知」三态；未知不等于无，筛选时不会被当作「有」或「无」。</p></div>');

  // 实景照片
  var photoItems = [];
  if (v.id === 'V01') {
    photoItems = [
      { src:'assets/indoor/route_1/R1-N01_entrance.jpg', cap:'西B门入口（实景标记图）' },
      { src:'assets/indoor/route_4/R4-N06_to_elevator.jpg', cap:'电梯指示走廊' },
      { src:'assets/indoor/route_4/R4-N10_pool.jpg', cap:'游泳馆前台' },
      { src:'assets/venue-photos/interior-155.jpg', cap:'场馆内部走廊' },
      { src:'assets/venue-photos/interior-157.jpg', cap:'场馆内部通道' },
      { src:'assets/venue-photos/interior-151.jpg', cap:'场馆内部实景' }
    ];
  } else if (v.id === 'V03') {
    photoItems = [
      { src:'assets/indoor/route_2/R2-N01_steps.jpg', cap:'第一体育馆外石阶' },
      { src:'assets/indoor/route_2/R2-N02_gate.jpg', cap:'入口铁门场地' },
      { src:'assets/indoor/route_2/R2-N03_north_building.jpg', cap:'馆内入口' }
    ];
  } else if (v.id === 'V04') {
    photoItems = [
      { src:'assets/indoor/route_3/R3-N01_red_door.jpg', cap:'第二体育馆红门' },
      { src:'assets/indoor/route_3/R3-N02_lobby.jpg', cap:'一层大厅' },
      { src:'assets/indoor/route_3/R3-N03_stairs.jpg', cap:'通往二楼格斗训练馆的楼梯' }
    ];
  }
  hs.push('<div class="panel"><h2>场馆实景展示</h2>' +
    (photoItems.length
      ? '<div class="photo-grid">' + photoItems.map(function (p) {
          return '<figure><img src="' + p.src + '" alt="' + SW.esc(p.cap) + '" onerror="this.style.opacity=.25"><figcaption>' + SW.esc(p.cap) + '</figcaption></figure>';
        }).join('') + '</div>'
      : '<p style="color:var(--muted)">该场馆暂无独立实景照片，可通过室内导航查看相关路线照片。</p>') +
    '</div>');

  // 平面图预览（仅邱德拔有）
  if (v.id === 'V01') {
    hs.push('<div class="panel"><h2>室内平面图预览</h2>' +
      '<div class="map-tabs" id="mapTabs"><button class="active" data-map="F1">F1 一层</button><button data-map="B1">B1 地下一层</button><button data-map="B2">B2 地下二层</button></div>' +
      '<img class="floor-map" id="floorMap" src="assets/maps/F1.png" alt="邱德拔体育馆平面图">' +
      '<p style="margin-top:12px;font-size:12px;color:var(--muted)">点位标注采用楼层 + 点位编号；B1「游泳馆上空」「热身场上空」为不可通行区域。完整路线请在室内导航页查看。</p>' +
      '</div>');
  }

  // 数据来源
  var src = D.sources.filter(function (s) { return s.venueId === id || s.venueId === 'V01-V04'; });
  hs.push('<div class="panel"><h2>数据来源与核验（' + src.length + ' 条）</h2>' +
    '<div style="max-height:340px;overflow:auto">' +
    '<table class="price-table"><thead><tr><th>ID</th><th>字段</th><th>来源</th><th>可信程度</th></tr></thead><tbody>' +
    src.map(function (s) {
      return '<tr><td>' + SW.esc(s.id) + '</td><td>' + SW.esc(s.field) + '</td><td>' +
        (s.link ? '<a href="' + SW.esc(s.link) + '" target="_blank" rel="noopener">' + SW.esc(s.source) + ' ↗</a>' : SW.esc(s.source)) +
        '</td><td>' + SW.esc(s.credibility) + '</td></tr>';
    }).join('') + '</tbody></table></div></div>');

  document.getElementById('detailMain').innerHTML = hs.join('');

  /* ---------- 侧栏 ---------- */
  var ref = SW.referencePrice(v.id);
  document.getElementById('detailSide').innerHTML =
    '<div class="panel"><h2>快速信息</h2><div class="info-list">' +
      '<div><span class="k">参考价</span><span class="v" style="font-weight:800;color:var(--accent-dark)">' + SW.esc(ref.text) + '</span></div>' +
      '<div><span class="k">免费场地</span><span class="v">' + (SW.hasFree(v.id) ? '有' : '暂无') + '</span></div>' +
      '<div><span class="k">场地数</span><span class="v">' + v.facilityCount + ' 处</span></div>' +
      '<div><span class="k">室内导航</span><span class="v">' + (v.navigation ? '支持 ' + v.routeIds.length + ' 条路线' : '暂无素材') + '</span></div>' +
    '</div><div class="btn-row" style="margin-top:16px">' +
      '<button class="btn ' + (SW.compare.has(v.id) ? 'btn-accent' : 'btn-outline') + ' btn-sm" data-compare="' + v.id + '">' + (SW.compare.has(v.id) ? '✓ 已加入对比' : '+ 加入对比') + '</button>' +
      (v.booking ? '<a class="btn btn-ghost btn-sm" href="' + SW.esc(v.booking) + '" target="_blank" rel="noopener">官方预约 ↗</a>' : '') +
    '</div></div>' +
    '<div class="panel"><h2>导航提示</h2><div class="side-note">' +
      (v.navigation
        ? '本场馆提供基于实景照片的预设路线导览。照片上的方向箭头已实地标注核验，页面不再重复叠加自绘箭头。导航为模拟实景指引，不使用实时定位。'
        : '该场馆暂无对应的室内导航素材。为避免跳转到不匹配的路线，本页面不提供导航入口。') +
    '</div>' +
    (v.navigation ? '<a class="btn btn-primary btn-sm" style="margin-top:14px;width:100%" href="navigation.html?venue=' + v.id + '&route=' + v.routeIds[0] + '">开始室内导航 →</a>' : '') +
    '</div>' +
    '<div class="panel"><h2>取消规则</h2><p style="font-size:12.5px">' + SW.esc(D.cancellationPolicy) + '</p></div>';

  /* ---------- 交互 ---------- */
  var tw = document.getElementById('priceTableWrap');
  function renderPriceTable(sport) {
    var list = prices.filter(function (p) { return p.sport === sport; });
    tw.innerHTML = '<table class="price-table"><thead><tr><th>价格类型</th><th>金额</th><th>适用时段</th><th>开放时间</th><th>需预约</th><th>说明</th></tr></thead><tbody>' +
      list.map(function (p) {
        return '<tr><td>' + SW.esc(p.type) + '</td><td class="amount">' + (SW.freePrice(p) ? '<span class="tag free">免费</span>' : '¥' + p.amount + ' ' + SW.esc(p.unit)) +
          '</td><td>' + SW.esc(p.period) + '</td><td>' + SW.esc(p.start) + '–' + SW.esc(p.end) +
          '</td><td>' + SW.esc(p.booking) + '</td><td style="font-size:11px;color:var(--muted)">' + SW.esc(p.note || '—') + '</td></tr>';
      }).join('') + '</tbody></table>';
  }
  renderPriceTable(sportList[0]);
  document.getElementById('priceTabs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-sport]');
    if (!b) return;
    this.querySelectorAll('button').forEach(function (x) { x.classList.remove('active'); });
    b.classList.add('active');
    renderPriceTable(b.getAttribute('data-sport'));
  });

  var tabs = document.getElementById('mapTabs');
  if (tabs) {
    tabs.addEventListener('click', function (e) {
      var b = e.target.closest('[data-map]');
      if (!b) return;
      this.querySelectorAll('button').forEach(function (x) { x.classList.remove('active'); });
      b.classList.add('active');
      document.getElementById('floorMap').src = 'assets/maps/' + b.getAttribute('data-map') + '.png';
    });
  }

  SW.bindCompareButtons(document.getElementById('detailSide'), function () {
    document.querySelector('[data-compare]').textContent = SW.compare.has(v.id) ? '✓ 已加入对比' : '+ 加入对比';
    document.querySelector('[data-compare]').className = 'btn ' + (SW.compare.has(v.id) ? 'btn-accent' : 'btn-outline') + ' btn-sm';
  });
})();
