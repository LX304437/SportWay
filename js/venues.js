/* 场馆查询页：多维组合筛选引擎 */
(function () {
  'use strict';
  var SW = window.SportWay;
  var D = window.SportWayData;

  var state = {
    q: '', sports: [], types: [], priceMax: 500, freeOnly: false,
    slots: [], venueTypes: [], facility: {}, booking: ''
  };

  /* ---------- URL <-> state ---------- */
  function readURL() {
    var q = SW.getParam('q');
    if (q) state.q = q;
    var sports = SW.getParam('sports');
    if (sports) state.sports = sports.split(',').filter(function (x) { return D.sportOptions.indexOf(x) >= 0; });
    var types = SW.getParam('types');
    if (types) state.types = types.split(',').filter(function (x) { return D.venueTypes.indexOf(x) >= 0; });
    var maxParam = SW.getParam('max');
    if (maxParam !== '') {
      var max = Number(maxParam);
      if (!isNaN(max) && max >= 0 && max <= 500) state.priceMax = max;
    }
    state.freeOnly = SW.getParam('free') === '1';
    var slots = SW.getParam('slots');
    if (slots) state.slots = slots.split(',').filter(function (x) { return ['morning','afternoon','evening'].indexOf(x) >= 0; });
    var vt = SW.getParam('vtype');
    if (vt) state.venueTypes = vt.split(',').filter(function (x) { return D.venueTypeOptions.indexOf(x) >= 0; });
    D.facilityOptions.forEach(function (f) {
      var v = SW.getParam('f_' + f);
      if (v === '有' || v === '无') state.facility[f] = v;
    });
    var bk = SW.getParam('booking');
    if (bk === '需要预约' || bk === '无需预约') state.booking = bk;
  }
  function writeURL() {
    var p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.sports.length) p.set('sports', state.sports.join(','));
    if (state.types.length) p.set('types', state.types.join(','));
    if (state.priceMax !== 500) p.set('max', state.priceMax);
    if (state.freeOnly) p.set('free', '1');
    if (state.slots.length) p.set('slots', state.slots.join(','));
    if (state.venueTypes.length) p.set('vtype', state.venueTypes.join(','));
    D.facilityOptions.forEach(function (f) {
      if (state.facility[f]) p.set('f_' + f, state.facility[f]);
    });
    if (state.booking) p.set('booking', state.booking);
    var qs = p.toString();
    history.replaceState(null, '', 'venues.html' + (qs ? '?' + qs : ''));
  }

  /* ---------- 筛选面板 ---------- */
  function chips(options, selected, attr, radioName) {
    return options.map(function (o) {
      var val = typeof o === 'string' ? o : o.value;
      var label = typeof o === 'string' ? o : o.label;
      var on = radioName
        ? selected === val
        : selected.indexOf(val) >= 0;
      return '<label class="' + (radioName ? 'radio-item' : 'check-item') + (on ? ' checked' : '') + '">' +
        (radioName ? '' : '<input type="checkbox" ' + (on ? 'checked' : '') + ' ' + attr + ' value="' + SW.esc(val) + '">') +
        (radioName ? '<input type="radio" name="' + radioName + '" ' + (on ? 'checked' : '') + ' ' + attr + ' value="' + SW.esc(val) + '">' : '') +
        SW.esc(label) + '</label>';
    }).join('');
  }
  function renderFilters() {
    var f = document.getElementById('filterPanel');
    var facilityHTML = D.facilityOptions.map(function (key) {
      var cur = state.facility[key] || '';
      return '<div class="filter-group" style="padding:10px 0"><h4>' + SW.esc(key) + '</h4>' +
        '<div class="radio-list">' + chips(['不限','有','无'], cur || '不限', 'data-facility="' + SW.esc(key) + '"', 'fac_' + key) + '</div></div>';
    }).join('');
    f.innerHTML =
      '<div class="filter-head"><h3>⚙️ 筛选条件</h3><button class="btn btn-ghost btn-sm" id="resetBtn">重置</button></div>' +
      '<div class="filter-group"><h4>运动项目 <em>多选 OR</em></h4><div class="check-list">' +
        chips(D.sportOptions, state.sports, 'data-filter="sport"') + '</div></div>' +
      '<div class="filter-group"><h4>场馆类型 <em>精确匹配</em></h4><div class="check-list">' +
        chips(D.venueTypes, state.types, 'data-filter="type"') + '</div></div>' +
      '<div class="filter-group"><h4>价格区间 <em>元/小时</em></h4>' +
        '<div class="price-range"><span>¥0</span><input type="range" id="priceRange" min="0" max="500" step="10" value="' + state.priceMax + '">' +
        '<span class="price-value">' + (state.priceMax === 500 ? '不限' : '≤' + state.priceMax) + '</span></div>' +
        '<label class="switch-row"><input type="checkbox" id="freeOnly" ' + (state.freeOnly ? 'checked' : '') + '> 只看免费场地</label>' +
      '</div>' +
      '<div class="filter-group"><h4>开放时段 <em>区间覆盖</em></h4><div class="check-list">' +
        chips(D.timeSlots.map(function (s) { return { value:s.id, label:s.name + ' ' + s.range }; }), state.slots, 'data-filter="slot"') +
        '</div></div>' +
      '<div class="filter-group"><h4>场地类型</h4><div class="check-list">' +
        chips(D.venueTypeOptions, state.venueTypes, 'data-filter="vtype"') + '</div></div>' +
      '<div class="filter-group"><h4>是否需要预约</h4><div class="radio-list">' +
        chips(['不限','需要预约','无需预约'], state.booking || '不限', 'data-filter="booking"', 'booking') + '</div></div>' +
      '<div style="border-top:1px solid var(--line);padding-top:8px"><h4 style="font-size:13px;color:var(--primary-dark);margin-bottom:2px">配套设施</h4>' + facilityHTML + '</div>';

  }

  // 事件绑定（只绑定一次，使用事件委托）
  function bindFilterEvents() {
    var f = document.getElementById('filterPanel');
    f.addEventListener('change', function (e) {
      var t = e.target;
      if (t.id === 'priceRange') { state.priceMax = Number(t.value); t.parentNode.querySelector('.price-value').textContent = state.priceMax === 500 ? '不限' : '≤' + state.priceMax; update(); return; }
      if (t.id === 'freeOnly') { state.freeOnly = t.checked; update(); return; }
      var kind = t.getAttribute('data-filter');
      if (kind === 'sport' || kind === 'type' || kind === 'slot' || kind === 'vtype') {
        var arr = state[{sport:'sports',type:'types',slot:'slots',vtype:'venueTypes'}[kind]];
        if (t.checked) { if (arr.indexOf(t.value) < 0) arr.push(t.value); }
        else { var i = arr.indexOf(t.value); if (i >= 0) arr.splice(i, 1); }
        t.parentNode.classList.toggle('checked', t.checked);
        update(); return;
      }
      if (kind === 'booking') { state.booking = t.value === '不限' ? '' : t.value; update(); return; }
      var fac = t.getAttribute('data-facility');
      if (fac) {
        state.facility[fac] = t.value === '不限' ? '' : t.value;
        t.parentNode.parentNode.querySelectorAll('.radio-item').forEach(function (x) { x.classList.remove('checked'); });
        t.parentNode.classList.add('checked');
        update();
      }
    });
    f.addEventListener('click', function (e) {
      if (e.target.id === 'resetBtn') {
        state = { q:'', sports:[], types:[], priceMax:500, freeOnly:false, slots:[], venueTypes:[], facility:{}, booking:'' };
        document.getElementById('searchInput').value = '';
        renderFilters(); update();
      }
    });
  }

  /* ---------- 筛选引擎 ---------- */
  function needBooking(v) {
    var ps = SW.getPrices(v.id);
    if (!ps.length) return '';
    return ps.some(function (p) { return p.booking === '是'; }) ? '需要预约' : '无需预约';
  }
  function matchVenue(v) {
    // 搜索（名称 / 地区 / 项目 / 类型）
    if (state.q) {
      var hay = [v.name, v.short, v.address, v.district, v.type].concat(v.sports).join(' ').toLowerCase();
      if (hay.indexOf(state.q.toLowerCase()) < 0) return false;
    }
    // 运动项目：同维度 OR
    if (state.sports.length && !state.sports.some(function (s) { return v.sports.indexOf(s) >= 0; })) return false;
    // 场馆类型：精确
    if (state.types.length && state.types.indexOf(v.type) < 0) return false;
    // 场地类型：包含语义（室内外兼有 同时属于 室内 / 室外）
    if (state.venueTypes.length && !state.venueTypes.some(function (t) {
      return v.venueType === t || v.venueType === '室内外兼有';
    })) return false;
    // 设施三态：未知不命中
    for (var k in state.facility) {
      if (state.facility[k] && SW.facilityValue(v, k) !== state.facility[k]) return false;
    }
    // 预约
    if (state.booking && needBooking(v) !== state.booking) return false;

    var scoped = SW.getPrices(v.id).filter(function (p) { return !state.sports.length || state.sports.indexOf(p.sport) >= 0; });

    // 价格：只看同口径 元/小时；免费按 0；非小时价不参与
    if (state.priceMax < 500 || state.freeOnly) {
      var hourly = scoped.filter(function (p) { return p.unit === '元/小时'; });
      var free = scoped.filter(SW.freePrice);
      if (state.freeOnly && !free.length) return false;
      if (state.priceMax < 500) {
        var hit = hourly.some(function (p) { return p.amount !== null && p.amount >= 0 && p.amount <= state.priceMax; }) ||
                  free.length > 0;
        if (!hit) return false;
      }
    }
    // 开放时段：每个所选时段需被某条记录完整覆盖
    if (state.slots.length) {
      var ok = state.slots.every(function (id) {
        var slot = D.timeSlots.filter(function (s) { return s.id === id; })[0];
        return scoped.some(function (p) { return SW.coversSlot(p, slot); });
      });
      if (!ok) return false;
    }
    return true;
  }

  /* ---------- 渲染结果 ---------- */
  function activeTags() {
    var tags = [];
    if (state.q) tags.push('搜索：' + state.q);
    state.sports.forEach(function (x) { tags.push(x); });
    state.types.forEach(function (x) { tags.push(x); });
    if (state.priceMax < 500) tags.push('≤¥' + state.priceMax + '/小时');
    if (state.freeOnly) tags.push('只看免费');
    state.slots.forEach(function (id) {
      var s = D.timeSlots.filter(function (x) { return x.id === id; })[0];
      tags.push(s.name);
    });
    state.venueTypes.forEach(function (x) { tags.push(x); });
    Object.keys(state.facility).forEach(function (k) {
      if (state.facility[k]) tags.push(k + '：' + state.facility[k]);
    });
    if (state.booking) tags.push(state.booking);
    return tags.map(function (t) { return '<span class="tag">' + SW.esc(t) + '</span>'; }).join('');
  }
  function update() {
    writeURL();
    var list = D.venues.filter(matchVenue);
    document.getElementById('resultCount').textContent = list.length;
    document.getElementById('activeFilters').innerHTML = activeTags();
    document.getElementById('priceNotice').style.display = (!state.sports.length && state.priceMax < 500) ? 'block' : 'none';
    var grid = document.getElementById('resultsGrid');
    if (!list.length) {
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><div class="empty-ico">🔍</div>' +
        '<h3>没有符合条件的场馆</h3><p>试试减少筛选条件。</p>' +
        '<button class="btn btn-primary" id="emptyReset" style="margin-top:18px">重置筛选</button></div>';
      document.getElementById('emptyReset').addEventListener('click', function () {
        state = { q:'', sports:[], types:[], priceMax:500, freeOnly:false, slots:[], venueTypes:[], facility:{}, booking:'' };
        document.getElementById('searchInput').value = '';
        renderFilters(); update();
      });
    } else {
      grid.innerHTML = list.map(function (v) { return SW.venueCard(v, { sport:state.sports[0] }); }).join('');
    }
  }

  /* ---------- 搜索栏 ---------- */
  readURL();
  var si = document.getElementById('searchInput');
  si.value = state.q;
  document.getElementById('searchBtn').addEventListener('click', function () { state.q = si.value.trim(); update(); });
  si.addEventListener('keydown', function (e) { if (e.key === 'Enter') { state.q = si.value.trim(); update(); } });
  document.getElementById('clearSearch').addEventListener('click', function () { si.value = ''; state.q = ''; update(); });

  renderFilters();
  bindFilterEvents();
  update();
  SW.bindCompareButtons(document.getElementById('resultsGrid'), update);
})();
