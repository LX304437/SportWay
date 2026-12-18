/* 首页交互 */
(function () {
  'use strict';
  var SW = window.SportWay;
  var D = window.SportWayData;
  var grid = document.getElementById('recommendGrid');
  if (grid) grid.innerHTML = D.venues.map(function (v) { return SW.venueCard(v); }).join('');

  var input = document.getElementById('heroKeyword');
  var btn = document.getElementById('heroSearchBtn');
  var panel = document.getElementById('heroSearchResults');

  function match(kw, v) {
    var q = kw.toLowerCase();
    var hay = [v.name, v.short, v.address, v.district, v.type].concat(v.sports).join(' ').toLowerCase();
    return hay.indexOf(q) >= 0;
  }
  function renderResults() {
    if (!input || !panel) return;
    var kw = input.value.trim();
    if (!kw) { showPicker(); return; }
    var list = D.venues.filter(function (v) { return match(kw, v); });
    var html = '<div class="hrs-head">找到 ' + list.length + ' 个匹配场馆 · <a href="venues.html?q=' + encodeURIComponent(kw) + '">进入完整筛选 →</a></div>';
    if (!list.length) {
      html += '<div class="hrs-empty">没有匹配的场馆，试试运动项目（如 <b>羽毛球</b>、<b>游泳</b>）或场馆名称。</div>';
    } else {
      html += list.map(function (v) {
        var ref = SW.referencePrice(v.id);
        return '<a class="hrs-item" href="detail.html?venue=' + v.id + '">' +
          '<div class="hrs-name">' + SW.esc(v.short) + ' <span style="font-size:11px;color:#81909a;font-weight:400">' + SW.esc(v.type) + '</span></div>' +
          '<div class="hrs-meta">' + SW.esc(v.address) + ' · 参考价 ' + SW.esc(ref.text) + '</div>' +
        '</a>';
      }).join('');
    }
    panel.innerHTML = html;
    panel.style.display = 'block';
  }

  // 选择面板：无需打字，点选场馆或运动项目即可搜索（button 点击在任何预览环境都可用）
  function showPicker() {
    if (!panel) return;
    var sports = [];
    D.venues.forEach(function (v) { v.sports.forEach(function (s) { if (sports.indexOf(s) < 0) sports.push(s); }); });
    var venueHtml = D.venues.map(function (v) {
      return '<button type="button" class="hrs-pick" data-kw="' + SW.esc(v.short) + '">' + SW.esc(v.short) + '</button>';
    }).join('');
    var sportHtml = sports.map(function (s) {
      return '<button type="button" class="hrs-pick hrs-pick-sport" data-kw="' + SW.esc(s) + '">' + SW.esc(s) + '</button>';
    }).join('');
    panel.innerHTML =
      '<div class="hrs-head">按场馆或运动项目选择，点一下即可搜索</div>' +
      '<div class="hrs-pick-group"><span class="hrs-pick-label">场馆</span><div class="hrs-picks">' + venueHtml + '</div></div>' +
      '<div class="hrs-pick-group"><span class="hrs-pick-label">运动项目</span><div class="hrs-picks">' + sportHtml + '</div></div>';
    panel.style.display = 'block';
  }

  if (input && btn && panel) {
    // 输入即时出结果（诊断已确认 input 事件正常：keydown/input 均触发、value 正确更新）
    var composing = false;
    input.addEventListener('compositionstart', function () { composing = true; });
    input.addEventListener('compositionend', function () { composing = false; renderResults(); });
    input.addEventListener('input', function (e) {
      if (composing || e.isComposing) return; // 中文输入法组合期间不重绘，避免打断
      renderResults();
    });
    // 搜索按钮：空输入时弹出选择面板，有输入时出搜索结果
    btn.addEventListener('click', renderResults);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); composing = false; renderResults(); }
    });
    // 选择面板里的按钮点击
    panel.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-kw]');
      if (!b) return;
      var kw = b.getAttribute('data-kw');
      if (input) input.value = kw;
      renderResults();
    });
    // 点击页面其它地方收起结果
    document.addEventListener('click', function (e) {
      var wrap = document.getElementById('heroSearchWrap');
      var quickBox = document.querySelector('.hero-quick');
      if ((!wrap || !wrap.contains(e.target)) && !(quickBox && quickBox.contains(e.target))) panel.style.display = 'none';
    });
    // 热门搜索快捷标签
    var quick = document.querySelector('.hero-quick');
    if (quick) {
      quick.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-kw]');
        if (!b) return;
        input.value = b.getAttribute('data-kw');
        renderResults();
      });
    }
  }

  if (SW.bindCompareButtons && grid) {
    SW.bindCompareButtons(grid, function () {
      grid.innerHTML = D.venues.map(function (v) { return SW.venueCard(v); }).join('');
    });
  }
})();
