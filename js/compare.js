/* 场馆对比页：横向对比表 + 价格分组比较 */
(function () {
  'use strict';
  var SW = window.SportWay;
  var D = window.SportWayData;

  var state = { ids: SW.compare.get() };

  function renderBar() {
    var bar = document.getElementById('compareBar');
    var items = state.ids.map(function (id) {
      var v = SW.getVenue(id);
      if (!v) return '';
      return '<span class="slot">' + SW.esc(v.short) +
        ' <button data-remove="' + v.id + '" title="移除">×</button></span>';
    });
    for (var i = state.ids.length; i < 3; i++) items.push('<span class="slot empty">空位 ' + (i + 1) + '</span>');
    bar.innerHTML = '<b style="font-size:13px;color:var(--primary-dark)">已选 ' + state.ids.length + '/3：</b>' +
      items.join('') +
      '<span style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap">' +
        '<a class="btn btn-outline btn-sm" href="venues.html">+ 添加场馆</a>' +
        '<button class="btn btn-danger btn-sm" id="removeAll">清空对比</button>' +
      '</span>';
  }

  function priceGroups(venueId) {
    var map = {};
    SW.getPrices(venueId).forEach(function (p) {
      var key = [p.sport, p.unit || '免费', p.period || '全天', p.type || '免费'].join('|');
      if (!map[key]) map[key] = { key:key, sport:p.sport, unit:p.unit || '免费', period:p.period || '全天', type:p.type || '免费', values:[] };
      map[key].values.push(p);
    });
    return Object.keys(map).map(function (k) {
      var g = map[k];
      var paid = g.values.filter(function (p) { return !SW.freePrice(p); });
      if (!paid.length) { g.min = 0; g.free = true; }
      else { g.min = Math.min.apply(null, paid.map(function (p) { return p.amount; })); g.free = false; }
      return g;
    }).sort(function (a, b) { return a.sport.localeCompare(b.sport, 'zh') || a.period.localeCompare(b.period, 'zh'); });
  }

  // 找出跨场馆同组且可比的 key，标出最低价
  function comparableKeys(venues) {
    var counts = {};
    venues.forEach(function (v) {
      priceGroups(v.id).forEach(function (g) {
        if (g.free) return;
        counts[g.key] = (counts[g.key] || 0) + 1;
      });
    });
    return counts;
  }

  function facilityIcon(val) {
    if (val === '有') return '<span class="value-yes">✓ 有</span>';
    if (val === '无') return '<span class="value-no">✕ 无</span>';
    return '<span class="value-unknown">? 未知</span>';
  }
  function renderTable() {
    var host = document.getElementById('compareContent');
    if (state.ids.length < 2) {
      host.innerHTML = '<div class="empty-state"><div class="empty-ico">⚖️</div>' +
        '<h3>选择 2–3 个场馆开始对比</h3><p>请从场馆查询页点击「加入对比」，至少选择两个场馆。</p>' +
        '<a class="btn btn-primary" href="venues.html" style="margin-top:18px">前往场馆查询</a></div>';
      return;
    }
    var vs = state.ids.map(SW.getVenue).filter(Boolean);
    var counts = comparableKeys(vs);
    var rows = [];
    function section(title) { rows.push('<tr class="compare-section-row"><td colspan="' + (vs.length + 1) + '">' + title + '</td></tr>'); }
    function row(label, getter, cls) {
      rows.push('<tr><th>' + label + '</th>' + vs.map(function (v) {
        return '<td class="' + (cls || '') + '">' + getter(v) + '</td>';
      }).join('') + '</tr>');
    }

    section('A · 基础信息');
    row('场馆名称', function (v) { return '<a href="detail.html?venue=' + v.id + '" style="color:var(--primary-dark);font-weight:700;text-decoration:underline">' + SW.esc(v.name) + '</a>'; });
    row('场馆类型', function (v) { return SW.esc(v.type); });
    row('所在地区', function (v) { return SW.esc(v.district); });
    row('详细地址', function (v) { return SW.esc(v.address); });
    row('开放时间', function (v) {
      return v.id === 'V02' ? '羽毛球 06:50–23:00<br>其余 08:00–22:00' :
        '08:00–22:00' + (v.id === 'V01' ? '<br>游泳 12:00–21:30' : '');
    });
    row('是否需要预约', function (v) {
      var ps = SW.getPrices(v.id);
      var need = ps.some(function (p) { return p.booking === '是'; });
      return need ? '需要预约' : '无需预约';
    });

    section('B · 价格信息（按项目 + 单位 + 时段 + 类型分组）');
    // 只展示各场馆都有关注度的前 8 组（按项目排序），避免表格过长
    var allGroups = [];
    vs.forEach(function (v) {
      priceGroups(v.id).forEach(function (g) {
        if (!allGroups.some(function (x) { return x.key === g.key; })) allGroups.push(g);
      });
    });
    allGroups.sort(function (a, b) { return a.sport.localeCompare(b.sport, 'zh') || a.period.localeCompare(b.period, 'zh'); });
    allGroups.slice(0, 12).forEach(function (g) {
      row(g.sport + '<br><span style="font-weight:400;font-size:11px">' + SW.esc(g.type) + ' · ' + SW.esc(g.period) + '</span>', function (v) {
        var mine = priceGroups(v.id).filter(function (x) { return x.key === g.key; })[0];
        if (!mine) return '<span class="no-data">暂无该档价格</span>';
        if (mine.free) return '<span class="tag free">免费</span>';
        var best = counts[g.key] >= 2 &&
          vs.every(function (vv) { return priceGroups(vv.id).some(function (x) { return x.key === g.key && !x.free; }); }) &&
          mine.min === Math.min.apply(null, vs.map(function (vv) {
            var x = priceGroups(vv.id).filter(function (y) { return y.key === g.key; })[0];
            return x && x.min != null ? x.min : Infinity;
          }));
        return '<span class="' + (best ? 'best' : '') + '">¥' + mine.min + ' ' + SW.esc(g.unit) + '</span>' + (best ? ' ★' : '');
      });
    });

    section('C · 场地条件');
    row('支持的运动项目', function (v) {
      return '<span class="tag-row">' + v.sports.slice(0, 6).map(function (s) { return '<span class="tag">' + SW.esc(s) + '</span>'; }).join('') +
        (v.sports.length > 6 ? '<span class="tag gray">+' + (v.sports.length - 6) + '</span>' : '') + '</span>';
    });
    row('场地数量', function (v) { return v.facilityCount + ' 处'; });
    row('场地类型', function (v) { return SW.esc(v.venueType); });
    row('场地材质', function () { return '<span class="no-data">暂无数据</span>'; }, 'no-data');

    section('D · 配套设施（三态）');
    ['更衣室','淋浴设施','储物柜','停车场','无障碍入口','饮水设施','空调设施','照明设施','电梯'].forEach(function (k) {
      row(k, function (v) { return facilityIcon(SW.facilityValue(v, k)); });
    });

    section('E · 其他信息');
    row('室内导航', function (v) {
      return v.navigation ? '<a class="btn btn-outline btn-sm" href="navigation.html?venue=' + v.id + '&route=' + v.routeIds[0] + '">进入导航</a>' : '<span class="no-data">暂无导航素材</span>';
    });
    row('官方预约入口', function (v) {
      return v.booking ? '<a href="' + SW.esc(v.booking) + '" target="_blank" rel="noopener">智慧场馆系统 ↗</a>' : '<span class="no-data">暂无数据</span>';
    });
    row('信息核验日期', function (v) { return SW.esc(v.verified); });

    host.innerHTML =
      '<div class="compare-table-wrap"><table class="compare-table">' +
        '<thead><tr><th>对比项目</th>' + vs.map(function (v) {
          return '<th><a href="detail.html?venue=' + v.id + '">' + SW.esc(v.short) + ' ↗</a><br><span style="font-size:11px;font-weight:400;opacity:.8">' + SW.esc(v.id) + '</span></th>';
        }).join('') + '</tr></thead>' +
        '<tbody>' + rows.join('') + '</tbody>' +
      '</table></div>' +
      '<div class="btn-row" style="margin-top:20px">' +
        '<button class="btn btn-danger" id="bottomClear">清空对比</button>' +
        '<a class="btn btn-outline" href="venues.html">添加更多场馆</a>' +
      '</div>';
    document.getElementById('bottomClear').addEventListener('click', clearAll);
  }

  function clearAll() {
    SW.compare.clear();
    state.ids = [];
    renderBar(); renderTable();
    SW.toast('对比列表已清空');
  }

  document.getElementById('compareBar').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-remove]');
    if (btn) {
      state.ids = SW.compare.remove(btn.getAttribute('data-remove'));
      renderBar(); renderTable(); return;
    }
    if (e.target.id === 'removeAll') clearAll();
  });

  renderBar();
  renderTable();
})();
