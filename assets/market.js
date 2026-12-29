/* Whole-market views for the Market Desk dashboards: the context behind the "Act now" calls.
   S&P page: sector scoreboard + map of all 500 stocks. ETF page: every fund by group + rotation chart.
   Downturn page: where this decline sits against every 10%+ decline since 1950, past paths, base rates.
   actnow.js puts placeholder divs in the page and calls MD.mount() once the data has loaded. */
window.MD = (function () {
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var pc = function (v, d) { if (v == null || isNaN(v)) return '—'; d = d == null ? 1 : d; return (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(d) + '%'; };
  var med = function (a) { a = a.filter(function (x) { return x != null; }).sort(function (x, y) { return x - y; }); if (!a.length) return null; var m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
  var yr = function (d) { return d.slice(0, 4); };
  var PER = [['w1', '1 wk', 8], ['m1', '1 mo', 15], ['m3', '3 mo', 30], ['ytd', '2026', 60], ['off', 'Off high', 40]];
  // Diverging colour: red for falls, green for gains, pale grey near zero. "off" is never positive, so it runs grey to red.
  function col(v, lim) {
    if (v == null) return ['#eceef1', '#727c8b'];
    var t = Math.max(-1, Math.min(1, v / lim)), a = Math.abs(t);
    var lo = [241, 242, 240], hi = t >= 0 ? [18, 128, 74] : [200, 52, 43];
    var k = Math.pow(a, 0.8), c = lo.map(function (x, i) { return Math.round(x + (hi[i] - x) * k); });
    return ['rgb(' + c.join(',') + ')', k > 0.55 ? '#fff' : '#0f1a2b'];
  }
  function tabs(id, cur) {
    return '<div class="md-per" role="tablist" data-for="' + id + '">' + PER.map(function (p) { return '<button type="button" role="tab" data-k="' + p[0] + '" aria-selected="' + (p[0] === cur) + '">' + p[1] + '</button>'; }).join('') + '</div>';
  }
  function wireTabs(el, draw) {
    el.querySelectorAll('.md-per button').forEach(function (b) {
      b.addEventListener('click', function () { draw(b.getAttribute('data-k')); });
    });
  }
  function legend(lim, off) {
    var stops = off ? [0, -lim / 4, -lim / 2, -lim * 3 / 4, -lim] : [-lim, -lim / 2, 0, lim / 2, lim];
    return '<div class="md-leg">' + stops.map(function (v) { var c = col(v, lim); return '<span style="background:' + c[0] + ';color:' + c[1] + '">' + (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(0) + '%' + (Math.abs(v) === lim ? (v < 0 ? ' or worse' : ' or more') : '') + '</span>'; }).join('') + '</div>';
  }

  // Greedy label placement: try right, left, above, below; skip a label that would collide (its tooltip still has it).
  function placer() {
    var boxes = [];
    var hit = function (b) { return boxes.some(function (o) { return b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]; }); };
    return {
      dot: function (x, y, r) { boxes.push([x - r, y - r, x + r, y + r]); },
      box: function (b) { boxes.push(b); },
      label: function (x, y, txt, r, force, cw) {
        var w = txt.length * (cw || 7) + 2, h = 12, opts = [[x + r + 3, y - 6, 'start'], [x - r - 3 - w, y - 6, 'end'], [x - w / 2, y - r - 14, 'middle'], [x - w / 2, y + r + 2, 'middle']];
        for (var i = 0; i < opts.length; i++) { var o = opts[i], b = [o[0], o[1], o[0] + w, o[1] + h]; if (!hit(b)) { boxes.push(b); return { x: o[2] === 'start' ? o[0] : o[2] === 'end' ? o[0] + w : x, y: o[1] + 10, a: o[2] }; } }
        if (force) { var o2 = opts[0]; boxes.push([o2[0], o2[1], o2[0] + w, o2[1] + h]); return { x: o2[0], y: o2[1] + 10, a: 'start' }; }
        return null;
      }
    };
  }

  /* ---------- sectors from the 500 stocks ---------- */
  function sectors(L, N) {
    var by = {};
    (N || []).forEach(function (r) { var s = L.stocks[r[0]]; if (!s) return; (by[r[2]] = by[r[2]] || []).push([r[0], r[1], s, r[4] || r[3] || 'Other', r[3]]); });
    return Object.keys(by).map(function (k) { return { name: k, list: by[k] }; });
  }
  function industries(list, k) {
    var by = {}; list.forEach(function (x) { (by[x[3]] = by[x[3]] || []).push(x); });
    return Object.keys(by).map(function (n) { return { name: n, list: by[n], m: med(by[n].map(function (x) { return x[2][k]; })) }; }).sort(function (a, b) { return b.m - a.m; });
  }
  var SHORT = { 'Information Technology': 'Tech', 'Communication Services': 'Communications', 'Consumer Discretionary': 'Consumer discretionary', 'Consumer Staples': 'Consumer staples', 'Health Care': 'Health care', 'Real Estate': 'Real estate' };
  var sn = function (n) { return SHORT[n] || n; };
  var bw = function (list, k) { var a = list.slice().sort(function (x, y) { return y[2][k] - x[2][k]; }); return '<small>' + esc(a[0][0]) + ' ' + pc(a[0][2][k], 0) + ' · ' + esc(a[a.length - 1][0]) + ' ' + pc(a[a.length - 1][2][k], 0) + '</small>'; };
  function divBar(m, mx, lim) { var w = Math.abs(m) / mx * 50, c = col(m, lim)[0]; return '<span class="md-div"><i style="' + (m >= 0 ? 'left:50%' : 'right:50%') + ';width:' + w + '%;background:' + c + '"></i><em>' + pc(m) + '</em></span>'; }

  function scoreboard(S, k, lim, mode) {
    var trend = function (l) { return l.filter(function (x) { return x[2].v200 > 0; }).length / l.length * 100; };
    var tr = function (l) { var t = trend(l); return '<span class="md-bar"><i style="width:' + t + '%"></i></span> ' + t.toFixed(0) + '%'; };
    if (mode === 'ind') {
      var rows = []; S.forEach(function (s) { industries(s.list, k).forEach(function (i) { rows.push([i, s.name]); }); });
      rows.sort(function (a, b) { return b[0].m - a[0].m; });
      var mx = Math.max.apply(null, rows.map(function (r) { return Math.abs(r[0].m); })) || 1;
      return '<div class="md-tw md-tall"><table class="md-sb"><thead><tr><th>Subgroup</th><th>Typical stock</th><th>In an uptrend</th><th class="hide-s">Best · worst</th></tr></thead><tbody>' + rows.map(function (r) {
        return '<tr><td><b>' + esc(r[0].name) + '</b> <small>' + esc(sn(r[1])) + ' · ' + r[0].list.length + '</small></td><td>' + divBar(r[0].m, mx, lim) + '</td><td>' + tr(r[0].list) + '</td><td class="hide-s">' + bw(r[0].list, k) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    }
    var R = S.map(function (s) { var I = industries(s.list, k); return { s: s, m: med(s.list.map(function (x) { return x[2][k]; })), I: I }; }).sort(function (a, b) { return b.m - a.m; });
    var mx2 = Math.max.apply(null, R.map(function (r) { return Math.abs(r.m); })) || 1;
    return '<div class="md-tw"><table class="md-sb"><thead><tr><th>Sector</th><th>Typical stock</th><th>In an uptrend</th><th class="hide-s">Its subgroups range from</th><th class="hide-s">Best · worst stock</th></tr></thead><tbody>' + R.map(function (r) {
      var I = r.I, rng = I.length > 1 ? '<small>' + esc(I[I.length - 1].name) + ' ' + pc(I[I.length - 1].m, 0) + ' to ' + esc(I[0].name) + ' ' + pc(I[0].m, 0) + '</small>' : '<small>—</small>';
      return '<tr><td><b>' + esc(sn(r.s.name)) + '</b> <small>' + r.s.list.length + '</small></td><td>' + divBar(r.m, mx2, lim) + '</td><td>' + tr(r.s.list) + '</td><td class="hide-s md-rng">' + rng + '</td><td class="hide-s">' + bw(r.s.list, k) + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }

  function stockMap(el, L, N, mark, DR, GRP) {
    var S = sectors(L, N), mode = 'sec', K = 'm3';
    var nm = {}; (N || []).forEach(function (r) { nm[r[0]] = r; });
    function draw(k) {
      K = k = k || K;
      var p = PER.filter(function (x) { return x[0] === k; })[0], lim = p[2];
      var all = []; S.forEach(function (s) { s.list.forEach(function (x) { all.push(x[2][k]); }); });
      var up = all.filter(function (v) { return v > 0; }).length, m = med(all);
      var order = S.map(function (s) { return [s, med(s.list.map(function (x) { return x[2][k]; }))]; }).sort(function (a, b) { return b[1] - a[1]; });
      el.innerHTML = '<div class="md-head">' + tabs('map', k) + '<div class="md-per md-mode"><button type="button" data-m="sec" aria-selected="' + (mode === 'sec') + '">By sector</button><button type="button" data-m="ind" aria-selected="' + (mode === 'ind') + '">By subgroup</button></div><p class="md-note">' + (k === 'off' ? 'Typical stock is <b>' + pc(m) + '</b> below its 52-week high.' : '<b>' + up + ' of ' + all.length + '</b> stocks rose over this period; the typical stock moved <b>' + pc(m) + '</b>.') + '</p></div>' +
        scoreboard(S, k, lim, mode) +
        '<details class="md-mapd"' + (window.innerWidth > 640 ? ' open' : '') + '><summary><h4 class="md-h4">Every stock, by sector and subgroup <small>Outlined: named in our calls. Tap a tile for what drove it.</small></h4></summary>' + legend(lim, k === 'off') +
        '<div class="md-map">' + order.map(function (o) {
          var s = o[0];
          return '<section><h5>' + esc(sn(s.name)) + ' <span>' + pc(o[1]) + '</span></h5>' + industries(s.list, k).map(function (ind) {
            var list = ind.list.slice().sort(function (a, b) { return (b[2][k] == null ? -1e9 : b[2][k]) - (a[2][k] == null ? -1e9 : a[2][k]); });
            var drv = ((GRP || {})[s.name] || {})[ind.name]; return '<div class="md-ind"><span><b>' + esc(ind.name) + '</b> <em>' + pc(ind.m, 0) + '</em>' + (drv ? ' <i>moves with ' + esc(drv) + '</i>' : '') + '</span><div class="md-tiles">' + list.map(function (x) {
              var c = col(x[2][k], lim);
              return '<button type="button" class="md-t' + (mark[x[0]] ? ' mk' : '') + '" style="background:' + c[0] + ';color:' + c[1] + '" data-s="' + esc(x[0]) + '" title="' + esc(x[0] + ' · ' + x[1] + ' · ' + pc(x[2][k])) + '">' + esc(x[0]) + '</button>';
            }).join('') + '</div></div>';
          }).join('') + '</section>';
        }).join('') + '</div></details><div class="md-pick" aria-live="polite">Tap a tile to see the stock and what drove it.</div>';
      el.querySelectorAll('.md-per:not(.md-mode) button').forEach(function (b) { b.addEventListener('click', function () { draw(b.getAttribute('data-k')); }); });
      el.querySelectorAll('.md-mode button').forEach(function (b) { b.addEventListener('click', function () { mode = b.getAttribute('data-m'); draw(K); }); });
      el.querySelectorAll('.md-t').forEach(function (t) {
        t.addEventListener('click', function () {
          var s = t.getAttribute('data-s'), x = L.stocks[s], r = nm[s] || [], rec = DR && DR.recent && DR.recent[s], d = DR && DR.y2026 && DR.y2026[s];
          el.querySelector('.md-pick').innerHTML = '<b>' + esc(s) + '</b> ' + esc(r[1] || '') + ' <small>' + esc(r[3] || '') + ' · ' + esc(sn(r[2] || '')) + (r[4] ? ' · ' + esc(r[4]) : '') + '</small><br>1 wk ' + pc(x.w1) + ' · 1 mo ' + pc(x.m1) + ' · 3 mo ' + pc(x.m3) + ' · 2026 ' + pc(x.ytd) + ' · ' + pc(x.off) + ' off high · ' + (x.v200 > 0 ? 'above' : 'below') + ' its 200-day' + (mark[s] ? ' · <b>' + esc(mark[s]) + '</b>' : '') +
            (rec ? '<p><b>Lately (' + esc(rec.date) + '):</b> ' + esc(rec.text) + '</p>' : '') + (d ? '<p><b>2026 through Nov 4:</b> ' + esc(d) + '</p>' : '');
        });
      });
    }
    draw('m3');
  }

  /* ---------- ETF universe ---------- */
  var GCOL = { 'US market & style': '#2a6fd1', 'US sectors': '#7a4fcf', 'Industries & themes': '#d0731b', 'Countries': '#0e8f8a', 'Real assets': '#b8920a', 'Bonds & diversifiers': '#6b7480' };
  function etfBoard(el, L, W, VV) {
    var groups = []; Object.keys(L.etf).forEach(function (s) { var g = L.etf[s].g || 'Other'; if (groups.indexOf(g) < 0) groups.push(g); });
    function draw(k) {
      var lim = PER.filter(function (x) { return x[0] === k; })[0][2];
      el.innerHTML = '<div class="md-head">' + tabs('etf', k) + '<p class="md-note">Best to worst within each group. Outlined, with a weight in the corner: in the model portfolio.</p></div>' + legend(lim, k === 'off') +
        '<div class="md-groups">' + groups.map(function (g) {
          var list = Object.keys(L.etf).filter(function (s) { return (L.etf[s].g || 'Other') === g; }).sort(function (a, b) { return L.etf[b][k] - L.etf[a][k]; });
          var m = med(list.map(function (s) { return L.etf[s][k]; }));
          var GV = (VV.groups || {})[g]; return '<section><h5><i style="background:' + (GCOL[g] || '#999') + '"></i>' + esc(g) + ' <span>typical ' + pc(m) + '</span></h5>' + (GV ? '<div class="md-gv"><p>' + esc(GV.view) + '</p>' + (GV.best.length ? '<p><b class="ok">Best ideas</b> ' + GV.best.map(function (b) { return '<span><b>' + esc(b[0]) + '</b> ' + esc(b[1]) + '</span>'; }).join('; ') + '</p>' : '<p><b class="ok">Best ideas</b> none right now</p>') + (GV.avoid.length ? '<p><b class="no">Avoid</b> ' + GV.avoid.map(function (b) { return '<span><b>' + esc(b[0]) + '</b> ' + esc(b[1]) + '</span>'; }).join('; ') + '</p>' : '') + '</div>' : '') + '<div class="md-et">' + list.map(function (s) {
            var e = L.etf[s], c = col(e[k], lim);
            return '<div class="md-e' + (W[s] ? ' mk' : '') + '" style="background:' + c[0] + ';color:' + c[1] + '" title="' + esc(e.n) + '"><b>' + esc(s) + '</b>' + (W[s] ? '<sup>' + W[s] + '%</sup>' : '') + '<small>' + esc(e.n) + '</small><span>' + pc(e[k]) + '</span></div>';
          }).join('') + '</div></section>';
        }).join('') + '</div>';
      wireTabs(el, draw);
    }
    draw('m3');
  }

  function rotation(el, L, W) {
    var spy = L.etf.SPY, hidden = {};
    function draw() {
      var pts = Object.keys(L.etf).filter(function (s) { return s !== 'SPY' && !hidden[L.etf[s].g]; }).map(function (s) { var e = L.etf[s]; return { s: s, e: e, x: e.m3 - spy.m3, y: e.m1 - spy.m1 }; });
      var allp = Object.keys(L.etf).filter(function (s) { return s !== 'SPY'; }).map(function (s) { var e = L.etf[s]; return [e.m3 - spy.m3, e.m1 - spy.m1]; });
      var ext = function (i, stepv) { var a = allp.map(function (p) { return p[i]; }); return [Math.floor(Math.min.apply(null, a.concat([-stepv])) * 1.12 / stepv) * stepv, Math.ceil(Math.max.apply(null, a.concat([stepv])) * 1.12 / stepv) * stepv]; };
      var XR = ext(0, 5), YR = ext(1, 2);
      var w = 1000, h = 560, pl = 58, pr = 16, pt = 16, pb = 40;
      var sx = function (v) { return pl + (v - XR[0]) / (XR[1] - XR[0]) * (w - pl - pr); }, sy = function (v) { return pt + (YR[1] - v) / (YR[1] - YR[0]) * (h - pt - pb); };
      var g = '';
      [['Leading', 'beating the S&P over 3 months and still over the last month', 1, 1], ['Fading', 'ahead over 3 months, but behind this month', 1, -1], ['Lagging', 'behind on both', -1, -1], ['Turning up', 'behind over 3 months, ahead this month', -1, 1]].forEach(function (q) {
        var x = q[2] > 0 ? sx(XR[1]) - 8 : sx(XR[0]) + 8, y = q[3] > 0 ? sy(YR[1]) + 16 : sy(YR[0]) - 22;
        g += '<text x="' + x + '" y="' + y + '" text-anchor="' + (q[2] > 0 ? 'end' : 'start') + '" class="q">' + q[0] + '</text><text x="' + x + '" y="' + (y + 14) + '" text-anchor="' + (q[2] > 0 ? 'end' : 'start') + '" class="qs">' + q[1] + '</text>';
      });
      var tick = function (lo, hi) { var st = (hi - lo) > 40 ? 10 : 5, out = []; for (var t = Math.ceil(lo / st) * st; t <= hi; t += st) out.push(t); return out; };
      tick(XR[0], XR[1]).forEach(function (v) { g += '<line x1="' + sx(v) + '" x2="' + sx(v) + '" y1="' + pt + '" y2="' + (h - pb) + '" class="' + (v === 0 ? 'ax' : 'gr') + '"/><text x="' + sx(v) + '" y="' + (h - pb + 16) + '" text-anchor="middle" class="tk">' + pc(v, 0) + '</text>'; });
      tick(YR[0], YR[1]).forEach(function (v) { g += '<line y1="' + sy(v) + '" y2="' + sy(v) + '" x1="' + pl + '" x2="' + (w - pr) + '" class="' + (v === 0 ? 'ax' : 'gr') + '"/><text x="' + (pl - 6) + '" y="' + (sy(v) + 4) + '" text-anchor="end" class="tk">' + pc(v, 0) + '</text>'; });
      g += '<text x="' + ((pl + w - pr) / 2) + '" y="' + (h - 6) + '" text-anchor="middle" class="tl">Last 3 months vs the S&amp;P 500 \u2192</text><text transform="translate(14 ' + ((pt + h - pb) / 2) + ') rotate(-90)" text-anchor="middle" class="tl">Last month vs the S&amp;P 500 \u2192</text>';
      var pl2 = placer(), dots = '', labs = '';
      // keep point labels off the four quadrant captions
      pl2.box([sx(XR[0]), sy(YR[1]), sx(XR[0]) + 250, sy(YR[1]) + 36]); pl2.box([sx(XR[1]) - 360, sy(YR[1]), sx(XR[1]), sy(YR[1]) + 36]);
      pl2.box([sx(XR[0]), sy(YR[0]) - 36, sx(XR[0]) + 110, sy(YR[0])]); pl2.box([sx(XR[1]) - 270, sy(YR[0]) - 36, sx(XR[1]), sy(YR[0])]);
      pts.forEach(function (p) { pl2.dot(sx(p.x), sy(p.y), W[p.s] ? 7 : 4.5); });
      pts.sort(function (a, b) { return (W[b.s] ? 1 : 0) - (W[a.s] ? 1 : 0) || Math.hypot(b.x, b.y) - Math.hypot(a.x, a.y); }).forEach(function (p) {
        var c = GCOL[p.e.g] || '#999', x = sx(p.x), y = sy(p.y), r = W[p.s] ? 7 : 4.5, L2 = pl2.label(x, y, p.s, r, !!W[p.s], W[p.s] ? 8 : 7);
        dots += '<g class="pt"><title>' + esc(p.s + ' · ' + p.e.n + ': 3 mo ' + pc(p.e.m3) + ', 1 mo ' + pc(p.e.m1) + ' (S&P ' + pc(spy.m3) + ', ' + pc(spy.m1) + ')') + '</title><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"' + (W[p.s] ? ' stroke="#0f1a2b" stroke-width="2.5"' : ' fill-opacity=".8"') + '/></g>';
        if (L2) labs += '<text x="' + L2.x + '" y="' + L2.y + '" text-anchor="' + L2.a + '" class="lb' + (W[p.s] ? ' mk' : '') + '">' + esc(p.s) + '</text>';
      });
      g += dots + labs;
      el.innerHTML = '<div class="md-gl">' + Object.keys(GCOL).map(function (k) { return '<button type="button" aria-pressed="' + !hidden[k] + '" data-g="' + esc(k) + '"><i style="background:' + GCOL[k] + '"></i>' + esc(k) + '</button>'; }).join('') + '<span><i class="ring"></i>in the model portfolio</span></div>' +
        '<div class="md-svg"><svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Every fund plotted by its 3-month and 1-month return relative to the S&P 500">' + g + '</svg></div>';
      el.querySelectorAll('.md-gl button').forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-g'); hidden[k] = !hidden[k]; draw(); }); });
    }
    draw();
  }

  /* ---------- downturn: where we are ---------- */
  function cycle(el, L, H) {
    var E = H.episodes, now = E[E.length - 1].rec === null ? E[E.length - 1] : null, done = E.filter(function (e) { return e.rec; });
    var off = L.gauges.spx.off, rowH = 17, top = 34, w = 1000, pl = 64, pr = 150, M = 60;
    var h = top + E.length * rowH + 20;
    var sx = function (v) { return pl + (-v) / M * (w - pl - pr); };
    var zones = [[0, -10, 'Pullback', '#eef3ea'], [-10, -20, 'Correction', '#fbf0d6'], [-20, -35, 'Bear market', '#f8dcd5'], [-35, -60, 'Crash', '#efc1b8']];
    var g = zones.map(function (z) { return '<rect x="' + sx(z[0]) + '" y="' + (top - 6) + '" width="' + (sx(z[1]) - sx(z[0])) + '" height="' + (E.length * rowH + 8) + '" fill="' + z[3] + '"/><text x="' + ((sx(z[0]) + sx(z[1])) / 2) + '" y="' + (top - 14) + '" text-anchor="middle" class="zn">' + z[2] + '</text>'; }).join('');
    [0, -10, -20, -35, -60].forEach(function (v) { g += '<text x="' + sx(v) + '" y="' + (h - 4) + '" text-anchor="middle" class="tk">' + (v ? '\u2212' + Math.abs(v) + '%' : '0') + '</text>'; });
    E.forEach(function (e, i) {
      var y = top + i * rowH + rowH / 2, cur = e.rec === null, bear = e.depth <= -20, x = sx(e.depth);
      var tip = yr(e.peak) + ': ' + pc(e.depth) + ' over ' + Math.round(e.days / 21) + ' months' + (e.rec ? '; back to the old high ' + Math.round(e.rec_days / 21) + ' months after the low' : '; not recovered yet');
      g += '<g><title>' + esc(tip) + '</title><text x="' + (pl - 8) + '" y="' + (y + 4) + '" text-anchor="end" class="' + (cur ? 'nowt2' : 'yl') + '">' + yr(e.peak) + '</text>' +
        '<line x1="' + sx(0) + '" x2="' + x + '" y1="' + y + '" y2="' + y + '" class="' + (cur ? 'nowbar' : bear ? 'bearbar' : 'corrbar') + '"/>' +
        '<circle cx="' + x + '" cy="' + y + '" r="' + (cur ? 6 : 5) + '" class="' + (cur ? 'nowc' : bear ? 'ep bear' : 'ep') + '"/>' +
        '<text x="' + (x + 9) + '" y="' + (y + 4) + '" class="' + (cur ? 'nowt2' : 'el') + '">' + pc(e.depth, 0) + (cur ? ' at the low · today ' + pc(off) : e.rec ? ' · back in ' + Math.max(1, Math.round(e.rec_days / 21)) + ' mo' : '') + '</text></g>';
      if (cur) g += '<line x1="' + sx(off) + '" x2="' + sx(off) + '" y1="' + (y - 7) + '" y2="' + (y + 7) + '" stroke="#c8342b" stroke-width="3"/>';
    });
    var n = done.length, bear = done.filter(function (e) { return e.depth <= -20; }), shallow = done.filter(function (e) { return e.depth > -20; });
    var under15 = done.filter(function (e) { return e.depth > -15; }).length, mo = function (d) { return Math.round(d / 21); };
    el.innerHTML = '<div class="md-svg"><svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Every S&P 500 decline of 10% or more since 1950, oldest at the top">' + g + '</svg></div>' +
      '<p class="md-cap">Every S&amp;P 500 decline of 10% or more since 1950, oldest at the top, measured from the record high to the low on daily closes. Dark dots became bear markets. "Back in" is the time from the low to a new record. Hover or tap a row for details.</p>' +
      '<div class="md-base"><div><span>Declines of 10%+ since 1950</span><b>' + n + '</b><small>about one every ' + (76 / n).toFixed(1) + ' years</small></div>' +
      '<div><span>Stopped before \u221215%</span><b>' + under15 + ' of ' + n + '</b><small>' + Math.round(under15 / n * 100) + '%</small></div>' +
      '<div><span>Became a bear market (\u221220%+)</span><b>' + bear.length + ' of ' + n + '</b><small>' + Math.round(bear.length / n * 100) + '%, most with a recession</small></div>' +
      '<div><span>Typical time back to the high</span><b>' + mo(med(shallow.map(function (e) { return e.rec_days; }))) + ' mo</b><small>after a correction\u2019s low; ' + mo(med(bear.map(function (e) { return e.rec_days; }))) + ' mo after a bear market\u2019s</small></div></div>' +
      (now ? (function () {
        var R = H.rebound || [], d = R.filter(function (r) { return r.deeper; });
        var names = d.filter(function (r) { return r.final <= -20; }).map(function (r) { return yr(r.peak) + ' (' + pc(r.final, 0) + ')'; });
        return '<p class="md-so"><b>This one so far:</b> ' + pc(now.depth) + ' at the low after ' + mo(now.days) + ' months, now back to ' + pc(off) + (off >= now.depth / 2 ? ', so it has won back more than half the fall. ' : '. ') +
          (R.length ? 'Of the ' + R.length + ' past declines that fell 10\u201320% and then won back half, <b>' + (R.length - d.length) + ' never made a lower low</b> and ' + d.length + ' did' + (names.length ? ', the worst being ' + names.join(', ') : '') + '. So a rebound like this tilts the odds toward the low holding, but it is no all-clear.' : '') + '</p>';
      })() : '');
  }

  /* What worked in each stage of past declines, and in this one */
  function stageTable(el, H, V) {
    var S = H.stages; if (!S) { el.innerHTML = ''; return; }
    var R = S.r, past = S.episodes.filter(function (e) { return !e.now; }).map(function (e) { return e.peak; }), cur = S.episodes.filter(function (e) { return e.now; })[0];
    var ST = [['rally', 'Late rally', '6 months before the record'], ['fall', 'The fall', 'record to low'], ['rebound', 'Rebound', 'first 6 months after the low'], ['rest', 'Rest of the way back', 'to a new record']];
    function cell(sym, k) {
      var v = (R[sym] || {})[k] || {}, b = R.SPY[k], xs = [], ab = [];
      past.forEach(function (p) { if (v[p] != null && b[p] != null) { xs.push(v[p] - b[p]); ab.push(v[p]); } });
      if (!xs.length) return '<td class="na">—</td>';
      var m = med(ab), rel = med(xs), beat = xs.filter(function (x) { return x > 0; }).length, c = sym === 'SPY' ? ['#f4f5f7', '#0f1a2b'] : col(rel, 15);
      return '<td style="background:' + c[0] + ';color:' + c[1] + '" title="' + esc('Median ' + pc(m) + ' (S&P ' + pc(med(past.filter(function (p) { return v[p] != null; }).map(function (p) { return b[p]; }))) + '); beat the S&P in ' + beat + ' of ' + xs.length) + '"><b>' + pc(m, 0) + '</b>' + (sym === 'SPY' ? '' : '<small>' + beat + '/' + xs.length + '</small>') + '</td>';
    }
    function nowCell(sym, k) { var v = cur && ((R[sym] || {})[k] || {})[cur.peak]; if (v == null) return '<td class="na">—</td>'; var rel = v - R.SPY[k][cur.peak], c = sym === 'SPY' ? ['#fff', '#0f1a2b'] : col(rel, 15); return '<td class="nowcol" style="background:' + c[0] + ';color:' + c[1] + '"><b>' + pc(v, 0) + '</b></td>'; }
    var rows = S.groups.map(function (g) {
      return '<tr class="grp"><th colspan="7">' + esc(g[0]) + '</th></tr>' + g[1].map(function (a) {
        return '<tr><td class="nm">' + esc(a[1]) + ' <small>' + esc(a[0].replace('=F', '').replace('VUSTX', 'TLT-like').replace('VFITX', 'IEF-like').replace('VFISX', 'SHY-like').replace('GC', 'gold')) + '</small></td>' + ST.map(function (s) { return cell(a[0], s[0]); }).join('') + nowCell(a[0], 'fall') + nowCell(a[0], 'rebound') + '</tr>';
      }).join('');
    }).join('');
    el.innerHTML = '<p class="md-guide"><b>How to read it:</b> each row is one kind of investment; each column is a stage of a decline. The big number is its typical (median) return in that stage across the 8 declines since 2000; the small number is how many of those times it beat the S&amp;P 500. Green means it usually did better than the S&amp;P in that stage, red worse. Example: tech rose a median 32% in the six months after past lows and beat the S&amp;P all 8 times. The two dashed columns on the right are what actually happened in this decline.</p><ol class="md-lessons">' + (V.stage_lessons || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' +
      '<div class="md-tw"><table class="md-st"><thead><tr><th></th>' + ST.map(function (s) { return '<th>' + s[1] + '<small>' + s[2] + '</small></th>'; }).join('') + '<th class="nowcol">This fall<small>actual, Oct 6 \u2013 Dec 15</small></th><th class="nowcol">Since the Dec 15 low<small>actual, 7 days \u00b7 not a forecast</small></th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="md-cap">Median return in each stage of the ' + past.length + ' S&amp;P 500 declines of 10%+ since 2000 (total return, dividends in). Small number: how many times it beat the S&amp;P 500 in that stage. Colour: median gap to the S&amp;P (green ahead, red behind). Bond and gold rows use long-running Vanguard Treasury funds and gold futures so 2000 and 2007 count; an asset is skipped in declines before it existed. "Rest of the way back" covers only the declines that took longer than six months to recover.</p>';
  }

  /* Price follows earnings: log price and earnings since 1950, and the cyclically adjusted P/E */
  function valuation(el, H, V) {
    var D = (H.val || []).filter(function (r) { return r[1]; }); if (!D.length) { el.innerHTML = ''; return; }
    var w = 1000, h = 300, pl = 54, pr = 120, pt = 12, pb = 26, n = D.length;
    var lp = D.map(function (r) { return Math.log10(r[1]); }), ER = D.filter(function (r) { return r[2]; });
    var lo = Math.floor(Math.min.apply(null, lp)), hi = Math.ceil(Math.max.apply(null, lp));
    var sx = function (i) { return pl + i / (n - 1) * (w - pl - pr); }, sy = function (v) { return pt + (hi - v) / (hi - lo) * (h - pt - pb); };
    var g = '';
    for (var v = lo; v <= hi; v++) g += '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + sy(v) + '" y2="' + sy(v) + '" class="gr"/><text x="' + (pl - 6) + '" y="' + (sy(v) + 4) + '" text-anchor="end" class="tk">' + Math.pow(10, v).toLocaleString('en-US') + '</text>';
    var lastY = ''; D.forEach(function (r, i) { var y = r[0].slice(0, 4); if (y !== lastY && +y % 10 === 0) g += '<text x="' + sx(i) + '" y="' + (h - 6) + '" text-anchor="middle" class="tk">' + y + '</text>'; lastY = y; });
    // shade bear markets
    (H.episodes || []).filter(function (e) { return e.depth <= -20; }).forEach(function (e) {
      var a = D.findIndex(function (r) { return r[0] >= e.peak.slice(0, 7); }), b = D.findIndex(function (r) { return r[0] >= e.trough.slice(0, 7); });
      if (a >= 0 && b >= a) g += '<rect x="' + sx(a) + '" y="' + pt + '" width="' + Math.max(2, sx(b) - sx(a)) + '" height="' + (h - pt - pb) + '" class="bshade"/>';
    });
    var idx = function (r) { return D.indexOf(r); };
    g += '<path d="' + ER.map(function (r, i) { return (i ? 'L' : 'M') + sx(idx(r)).toFixed(1) + ' ' + sy(Math.log10(r[2] * 20)).toFixed(1); }).join('') + '" class="eline"/>';
    g += '<path d="' + D.map(function (r, i) { return (i ? 'L' : 'M') + sx(i).toFixed(1) + ' ' + sy(lp[i]).toFixed(1); }).join('') + '" class="pline"/>';
    var lastE = ER[ER.length - 1];
    g += '<text x="' + (sx(n - 1) + 6) + '" y="' + (sy(lp[n - 1]) + 4) + '" class="pl2">S&amp;P ' + Math.round(D[n - 1][1]).toLocaleString('en-US') + '</text><text x="' + (sx(idx(lastE)) + 6) + '" y="' + (sy(Math.log10(lastE[2] * 20)) + 16) + '" class="el2">20\u00d7 earnings</text>';
    var yrs = (n - 1) / 12, cagr = (Math.pow(D[n - 1][1] / D[0][1], 1 / yrs) - 1) * 100, ecagr = (Math.pow(lastE[2] / ER[0][2], 1 / ((idx(lastE)) / 12)) - 1) * 100;
    // CAPE panel
    var C = D.filter(function (r) { return r[3]; }), h2 = 170, cmax = 45;
    var sy2 = function (v) { return 10 + (cmax - v) / cmax * (h2 - 34); };
    var g2 = '';
    [10, 20, 30, 40].forEach(function (v) { g2 += '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + sy2(v) + '" y2="' + sy2(v) + '" class="gr"/><text x="' + (pl - 6) + '" y="' + (sy2(v) + 4) + '" text-anchor="end" class="tk">' + v + '</text>'; });
    var cm = med(C.map(function (r) { return r[3]; }));
    g2 += '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + sy2(cm) + '" y2="' + sy2(cm) + '" class="medl"/><text x="' + (w - pr + 4) + '" y="' + (sy2(cm) + 4) + '" class="el2">median ' + cm.toFixed(0) + '</text>';
    g2 += '<path d="' + C.map(function (r, i) { return (i ? 'L' : 'M') + sx(idx(r)).toFixed(1) + ' ' + sy2(r[3]).toFixed(1); }).join('') + '" class="cline"/>';
    var lc = C[C.length - 1]; g2 += '<circle cx="' + sx(idx(lc)) + '" cy="' + sy2(lc[3]) + '" r="5" class="nowc"/><text x="' + (sx(idx(lc)) + 8) + '" y="' + (sy2(lc[3]) + 4) + '" class="nl">' + lc[3].toFixed(0) + ' now</text>';
    lastY = ''; D.forEach(function (r, i) { var y = r[0].slice(0, 4); if (y !== lastY && +y % 10 === 0) g2 += '<text x="' + sx(i) + '" y="' + (h2 - 6) + '" text-anchor="middle" class="tk">' + y + '</text>'; lastY = y; });
    var higher = C.filter(function (r) { return r[3] >= lc[3]; }).length / C.length * 100;
    el.innerHTML = '<div class="md-vk"><div><b>' + Math.round(D[n - 1][1] / D[0][1]) + '\u00d7</b><span>S&amp;P 500 price since 1950 (' + cagr.toFixed(1) + '% a year, before dividends)</span></div><div><b>' + ecagr.toFixed(1) + '%</b><span>yearly growth in earnings over the same span: the engine of the price line</span></div><div><b>' + lc[3].toFixed(0) + '</b><span>price vs 10-year average real earnings (CAPE), higher than ' + (100 - higher).toFixed(0) + '% of months since 1950</span></div><div><b>16.6\u00d7</b><span>price vs next 12 months\u2019 expected earnings (FactSet, Dec 11), below its 10-year average of 19.1</span></div></div>' +
      '<h4 class="md-h4">Price follows earnings <small>log scale, so equal heights are equal percentage moves; grey bands are bear markets</small></h4><div class="md-svg"><svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="S&P 500 price and 20 times earnings since 1950 on a log scale">' + g + '</svg></div>' +
      '<h4 class="md-h4">What you pay for those earnings <small>cyclically adjusted P/E (Shiller)</small></h4><div class="md-svg"><svg viewBox="0 0 ' + w + ' ' + h2 + '" role="img" aria-label="Cyclically adjusted price to earnings ratio since 1950">' + g2 + '</svg></div>' +
      '<p class="md-so"><b>The takeaway:</b> over decades the price tracks earnings, and every decline, even the bear markets, is a dent in a rising line. The open question for 2027 is the price you pay. Against the past ten years of earnings the market is expensive (it was higher only in 1998–2000, late 2021 and the past year), which usually means lower returns over the next decade, not a crash next year. Against expected earnings it looks cheaper than average, but only because analysts expect AI-driven profits to keep growing. If those forecasts slip, the cheap-looking multiple disappears. That is why the plan keeps a broad core and short bonds rather than betting on either extreme.</p>' +
      '<p class="md-cap">Monthly price, earnings and CAPE from Robert Shiller\u2019s data (via the datasets/s-and-p-500 project); earnings are reported with a lag, so the earnings line ends ' + lastE[0] + '. Forward P/E from FactSet.</p>';
  }

  function overlay(el, H) {
    var P = H.paths, step = H.step || 2, w = 1000, h = 420, pl = 44, pr = 96, pt = 14, pb = 34, D = 500, M = 60;
    var sx = function (d) { return pl + d / D * (w - pl - pr); }, sy = function (v) { return pt + (-v) / M * (h - pt - pb); };
    var g = '';
    for (var v = 0; v >= -M; v -= 10) g += '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + sy(v) + '" y2="' + sy(v) + '" class="' + (v === -20 ? 'bear' : v === 0 ? 'ax' : 'gr') + '"/><text x="' + (pl - 6) + '" y="' + (sy(v) + 4) + '" text-anchor="end" class="tk">' + (v ? '\u2212' + Math.abs(v) + '%' : '0') + '</text>';
    g += '<text x="' + (w - pr) + '" y="' + (sy(-20) - 5) + '" text-anchor="end" class="bt">bear market line</text>';
    for (var m = 0; m <= 24; m += 3) g += '<text x="' + sx(m * 21) + '" y="' + (h - pb + 16) + '" text-anchor="middle" class="tk">' + m + (m === 0 ? '' : ' mo') + '</text>';
    g += '<text x="' + ((pl + w - pr) / 2) + '" y="' + (h - 4) + '" text-anchor="middle" class="tl">Months after the record high (trading days \u00f7 21)</text>';
    var PAL = ['#5b6b8c', '#8c6d3f', '#3f7f6e', '#7a5a8c', '#9a6a6a', '#4f7fa8'], pz = placer(), labs = '';
    P.forEach(function (p, k) {
      var lo = Math.min.apply(null, p.dd), li = p.dd.indexOf(lo), end = p.dd.length;
      for (var i = li; i < p.dd.length; i++) if (p.dd[i] >= 0) { end = i + 1; break; }
      var dd = p.dd.slice(0, end), c = p.now ? '#c8342b' : PAL[k % PAL.length];
      g += '<path d="' + dd.map(function (y, i) { return (i ? 'L' : 'M') + sx(i * step).toFixed(1) + ' ' + sy(Math.max(y, -M)).toFixed(1); }).join('') + '" class="' + (p.now ? 'now' : 'past') + '" style="stroke:' + c + '"><title>' + esc(yr(p.peak) + ' decline: low ' + pc(p.depth) + (end < p.dd.length ? ', back to the high after ' + Math.round((end - 1) * step / 21) + ' months' : '')) + '</title></path>';
      if (end < p.dd.length && !p.now) g += '<circle cx="' + sx((end - 1) * step) + '" cy="' + sy(0) + '" r="3.5" fill="' + c + '"/>';
      var tx = sx(li * step), ty = sy(Math.max(lo, -M));
      var t = p.now ? 'Now ' + pc(p.dd[p.dd.length - 1], 0) + ' (low ' + pc(lo, 0) + ')' : yr(p.peak) + ' ' + pc(lo, 0) + (end < p.dd.length ? ', back in ' + Math.round((end - 1) * step / 21) + ' mo' : p.depth < lo - 1 ? ', ' + pc(p.depth, 0) + ' at the final low' : '');
      var L2 = pz.label(p.now ? sx((p.dd.length - 1) * step) : tx, p.now ? sy(p.dd[p.dd.length - 1]) : ty + 8, t, 4, true, 6.6);
      labs += '<text x="' + L2.x + '" y="' + L2.y + '" text-anchor="' + L2.a + '" class="' + (p.now ? 'nl' : 'pl') + '" style="fill:' + c + '">' + esc(t) + '</text>';
    });
    g += labs;
    el.innerHTML = '<div class="md-svg"><svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Path of each big decline since 2000 compared with the current one">' + g + '</svg></div>' +
      '<p class="md-cap">Every S&amp;P 500 decline of 15% or more since 2000, lined up from its record high; the current one in red. Each line stops when the index got back to its old high (dot on the zero line); 2000 and 2007 took far longer than the two years shown.</p>';
  }

  function damage(el, L, N) {
    var S = sectors(L, N).map(function (s) { return { n: sn(s.name), off: med(s.list.map(function (x) { return x[2].off; })), tr: s.list.filter(function (x) { return x[2].v200 > 0; }).length / s.list.length * 100 }; }).sort(function (a, b) { return a.off - b.off; });
    var mx = Math.max.apply(null, S.map(function (s) { return -s.off; }));
    var etf = ['SMH', 'IGV', 'GRID', 'XLK', 'IWM', 'RSP', 'XLV', 'XLE'].filter(function (s) { return L.etf[s]; });
    el.innerHTML = '<div class="md-dmg">' + S.map(function (s) {
      return '<div><span>' + esc(s.n) + '</span><span class="md-hb"><i style="width:' + (-s.off / mx * 100) + '%;background:' + col(s.off, 30)[0] + '"></i></span><b>' + pc(s.off) + '</b><small>' + s.tr.toFixed(0) + '% in uptrend</small></div>';
    }).join('') + '</div><p class="md-cap">Typical stock\u2019s distance from its 52-week high, by sector, and the share of that sector\u2019s stocks above their 200-day average. Funds for comparison: ' +
      etf.map(function (s) { return '<b>' + s + '</b> ' + pc(L.etf[s].off); }).join(' · ') + '.</p>';
  }

  function episodes(el, H) {
    var E = H.episodes.slice().reverse(), mo = function (d) { return d == null ? '—' : (d / 21).toFixed(d < 63 ? 1 : 0); };
    var f = function (d) { return new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }); };
    el.innerHTML = '<details class="an-more"><summary>All ' + E.length + ' declines of 10%+ since 1950</summary><div class="md-tw"><table class="md-sb md-ep"><thead><tr><th>Record high</th><th>Fall</th><th>Months down</th><th>Low</th><th>Months back to high</th></tr></thead><tbody>' +
      E.map(function (e) { return '<tr' + (e.depth <= -20 ? ' class="bear"' : '') + '><td>' + f(e.peak) + '</td><td>' + pc(e.depth) + '</td><td>' + mo(e.days) + '</td><td>' + f(e.trough) + '</td><td>' + (e.rec ? mo(e.rec_days) : 'not yet') + '</td></tr>'; }).join('') +
      '</tbody></table></div><p class="md-cap">Measured on daily closes from the record high, so dips inside the long recoveries after 2000 and 2007 (2010, 2011) count as part of those declines.</p></details>';
  }


  /* ---------- S&P: what moves stocks, the forward view, 2027 candidates ---------- */
  function live(L, sym) {
    var e = L.etf[sym] || L.stocks[sym]; if (!e) return '';
    return '<span class="md-live"><b>' + esc(sym) + '</b> <i class="' + (e.m3 > 0 ? 'up' : 'dn') + '">' + pc(e.m3) + ' 3 mo</i> <i>' + pc(e.off) + ' off high</i> <i class="' + (e.v200 > 0 ? 'up' : 'dn') + '">' + (e.v200 > 0 ? 'above' : 'below') + ' 200-day</i></span>';
  }
  function lesson(el, V, L) {
    var X = V.lesson; if (!X) return;
    el.innerHTML = '<div class="md-lesson">' + X.cases.map(function (c) { var e = L.stocks[c.sym] || {}; return '<div><span class="k">' + esc(c.sym) + ' · 3 months ' + pc(e.m3) + '</span><b>' + esc(c.head) + '</b><p>' + esc(c.text) + '</p></div>'; }).join('') + '</div><p class="md-so">' + esc(X.rule) + '</p>';
  }
  function forward(el, V) {
    var F = V.forward; if (!F) return;
    el.innerHTML = '<div class="md-vk">' + F.facts.map(function (f) { return '<div><b>' + esc(f[0]) + '</b><span>' + esc(f[1]) + '</span></div>'; }).join('') + '</div><p class="md-p">' + esc(F.sectors) + '</p><p class="md-p">' + esc(F.street) + '</p>';
  }
  function candidates(el, V, L) {
    var W = V.winners; if (!W || !W.candidates) return;
    var CONV = { High: 3, Medium: 2, Watch: 1 };
    el.innerHTML = '<div class="md-cands">' + W.candidates.map(function (c, i) {
      return '<article><header><span class="rank">' + (i + 1) + '</span><div><b>' + esc(c.name) + '</b><small>' + esc(c.pattern) + '</small></div><span class="badges"><em class="st-' + esc(c.stage.toLowerCase()) + '">' + esc(c.stage) + '</em><em class="cv">' + '\u25cf'.repeat(CONV[c.conv] || 1) + '\u25cb'.repeat(3 - (CONV[c.conv] || 1)) + ' ' + esc(c.conv) + '</em></span></header>' +
        '<div class="lv">' + live(L, c.etf) + (c.alt ? c.alt.split(/\s*·\s*/).map(function (a) { return live(L, a); }).join('') : '') + '</div>' +
        '<p>' + esc(c.setup) + '</p><dl><dt class="ok">Proves it right</dt><dd>' + esc(c.confirm) + '</dd><dt class="no">Proves it wrong</dt><dd>' + esc(c.kill) + '</dd></dl></article>';
    }).join('') + '</div>' +
      '<h4 class="md-h4">Not on the list, and why</h4><div class="md-not">' + W.not_now.map(function (n) { return '<div>' + live(L, n.sym) + '<p>' + esc(n.text) + '</p></div>'; }).join('') + '</div>' +
      '<p class="md-so"><b>How to spot the next one:</b> ' + esc(W.how) + '</p>' +
      '<details class="an-more"><summary>How 2026\u2019s winners looked early (the historical patterns)</summary><div class="an-pat">' + (W.patterns || []).map(function (p) {
        return '<div><b>' + esc(p.name) + '</b><small>' + esc(p.ex) + '</small><p><span class="k">Early sign</span>' + esc(p.signal) + '</p><p><span class="k">Watch out</span>' + esc(p.caution) + '</p></div>';
      }).join('') + '</div><p class="md-cap">Returns through Nov 4, 2026.</p></details>';
  }

  /* ---------- Downturn: positioning across every sleeve ---------- */
  function sleeves(el, V, L) {
    var S = V.sleeves; if (!S) return;
    var cls2 = function (st) { return /^Over/.test(st) ? 'ow' : /^Under|None/.test(st) ? 'uw' : 'nt'; };
    el.innerHTML = '<div class="md-tw"><table class="md-sl"><thead><tr><th>Sleeve</th><th>Stance</th><th>Model</th><th>Funds (live)</th><th class="hide-s">Why</th><th class="hide-s">What would change it</th></tr></thead><tbody>' + S.map(function (r) {
      return '<tr><td><b>' + esc(r.sleeve) + '</b></td><td><span class="stn ' + cls2(r.stance) + '">' + esc(r.stance) + '</span></td><td class="w">' + (r.w ? r.w + '%' : '—') + '</td><td>' + r.etf.split(/\s*·\s*/).map(function (t) { var e = L.etf[t]; return e ? '<span class="mini" title="' + esc(e.n) + '"><b>' + esc(t) + '</b> <i class="' + (e.v200 > 0 ? 'up' : 'dn') + '">' + (e.v200 > 0 ? '\u25b2' : '\u25bc') + '</i> ' + pc(e.m3, 0) + '</span>' : esc(t); }).join(' ') + '</td><td class="hide-s">' + esc(r.why) + '</td><td class="hide-s">' + esc(r.change) + '</td></tr>';
    }).join('') + '</tbody></table></div><p class="md-cap">\u25b2/\u25bc: above or below its 200-day average; the number is its 3-month return. "Model" is the weight in the ETF model portfolio (totals 100%). On a phone, the why and what-would-change columns are on the ETF page.</p>' +
    '<p class="md-so"><b>Rules that keep this honest:</b> buy new positions in thirds a few weeks apart; rebalance any sleeve that drifts 5 points from its weight; write the exit condition before buying; and change a stance only when the "what would change it" column is met, logging the change as a dated call.</p>';
  }

  /* ---------- ETF: why each holding, and best ideas inside each group ---------- */
  function holdings(el, V, L, C) {
    var P = C.portfolios[C.portfolios.length - 1], Hd = V.holdings || {};
    el.innerHTML = '<div class="md-hold">' + Object.keys(P.weights).map(function (s) {
      var h = Hd[s] || {}, e = L.etf[s] || {};
      return '<details' + (window.innerWidth > 900 ? ' open' : '') + '><summary><span class="t"><b>' + esc(s) + '</b> ' + P.weights[s] + '% <small>' + esc(h.role || e.n || '') + '</small></span>' + live(L, s) + '</summary><dl><dt>Why it\u2019s here</dt><dd>' + esc(h.why || '') + '</dd><dt>Key risk</dt><dd>' + esc(h.risk || '') + '</dd><dt class="ok">Add if</dt><dd>' + esc(h.add || '') + '</dd><dt class="no">Reduce if</dt><dd>' + esc(h.trim || '') + '</dd></dl></details>';
    }).join('') + '</div><p class="md-cap">Tap a holding. ' + esc(V.holdings_note || '') + '</p>' + (function () {
      var out = []; Object.keys(V.groups || {}).forEach(function (g) { V.groups[g].best.forEach(function (b) { if (!(b[0] in P.weights)) out.push(b[0]); }); });
      return out.length ? '<p class="md-so"><b>Best ideas not in the model yet:</b> ' + out.join(', ') + '. They are on watch for the next monthly review; adding one is logged as a new dated call so the record stays honest.</p>' : '';
    })();
  }

  /* ---------- Downturn: is the fall over, why it differed, the rebound ---------- */
  function isLow(el, V, L, H) {
    var X = V.is_low; if (!X) return;
    var g = L.gauges, s = g.spx, ep = H && H.episodes ? H.episodes[H.episodes.length - 1] : null;
    var rec = ep && ep.rec === null ? (1 - s.off / ep.depth) * 100 : null;
    var chk = function (k) {
      if (k === 'check:recovered' && rec != null) return '<span class="md-chk ok">' + rec.toFixed(0) + '% of the fall recovered</span>';
      if (k === 'check:vix' && g.vix != null) return '<span class="md-chk ' + (g.vix < 20 ? 'ok' : 'no') + '">VIX ' + g.vix.toFixed(1) + '</span>';
      if (k === 'check:tnx' && g.tnx != null) return '<span class="md-chk ' + (g.tnx >= 5 ? 'no' : 'ok') + '">10-year ' + g.tnx.toFixed(2) + '%</span>';
      if (k === 'check:breadth') return '<span class="md-chk ' + (g.breadth200 >= 60 ? 'ok' : 'no') + '">' + g.breadth200.toFixed(0) + '% of stocks above their 200-day</span>';
      return '';
    };
    var li = function (a) { return '<li><b>' + esc(a[0]) + '</b> ' + chk(a[1]) + '<p>' + esc(a[2]) + '</p></li>'; };
    var hi = s.high, lo = s.low_since_high || hi * (1 + (ep ? ep.depth : -10) / 100), now = s.last, w = 1000, hh = 130, pad = 80;
    var sy = function (v) { return 24 + (hi - v) / (hi - lo) * (hh - 56); };
    var xL = w * 0.58, xN = w - pad - 90;
    var tl = '<svg viewBox="0 0 ' + w + ' ' + hh + '" role="img" aria-label="Record, lowest close so far, and today">' +
      '<line x1="' + pad + '" x2="' + (w - pad) + '" y1="' + sy(hi) + '" y2="' + sy(hi) + '" class="gr"/><line x1="' + pad + '" x2="' + (w - pad) + '" y1="' + sy(lo) + '" y2="' + sy(lo) + '" class="lowl"/>' +
      '<polyline points="' + pad + ',' + sy(hi) + ' ' + xL + ',' + sy(lo) + ' ' + xN + ',' + sy(now) + '" fill="none" stroke="#0f1a2b" stroke-width="2.5"/>' +
      '<polyline points="' + xN + ',' + sy(now) + ' ' + (w - pad) + ',' + sy(hi) + '" fill="none" stroke="#12804a" stroke-width="2" stroke-dasharray="5 4"/>' +
      '<polyline points="' + xN + ',' + sy(now) + ' ' + (w - pad) + ',' + (sy(lo) + 12) + '" fill="none" stroke="#c8342b" stroke-width="2" stroke-dasharray="5 4"/>' +
      '<circle cx="' + pad + '" cy="' + sy(hi) + '" r="5" fill="#0f1a2b"/><text x="' + pad + '" y="' + (sy(hi) - 9) + '" class="tk">Record ' + Math.round(hi).toLocaleString('en-US') + ' (Oct 6)</text>' +
      '<circle cx="' + xL + '" cy="' + sy(lo) + '" r="5" fill="#c8342b"/><text x="' + xL + '" y="' + (sy(lo) + 20) + '" text-anchor="middle" class="tk">Lowest close so far ' + Math.round(lo).toLocaleString('en-US') + ' (Dec 15)</text>' +
      '<circle cx="' + xN + '" cy="' + sy(now) + '" r="6" class="nowc"/><text x="' + (xN - 8) + '" y="' + (sy(now) - 10) + '" text-anchor="end" class="nowt">Today ' + Math.round(now).toLocaleString('en-US') + '</text>' +
      '<text x="' + (w - pad + 6) + '" y="' + (sy(hi) + 4) + '" class="el2">Over</text><text x="' + (w - pad + 6) + '" y="' + (sy(lo) + 16) + '" class="nl">Not over</text></svg>';
    el.innerHTML = '<p class="md-ans"><b>Short answer:</b> ' + esc(X.answer) + '</p><div class="md-svg">' + tl + '</div>' +
      '<div class="md-settle">' + X.settle.map(function (x) { return '<div><span class="k">' + esc(x[0]) + '</span><p>' + esc(x[1]) + '</p></div>'; }).join('') + '</div>' +
      '<div class="md-evid"><div><h4 class="ok">Evidence the low is in</h4><ul>' + X['for'].map(li).join('') + '</ul></div><div><h4 class="no">Evidence it may not be</h4><ul>' + X.against.map(li).join('') + '</ul></div></div><p class="md-cap">Sources: ' + esc(X.src) + ' Live checks update daily.</p>';
  }
  function different(el, V) {
    var X = V.different; if (!X) return;
    el.innerHTML = '<p class="md-p" style="margin-top:0">' + esc(X.intro) + '</p><div class="md-diff">' + X.cards.map(function (c) { return '<div><b>' + esc(c.h) + '</b><span>' + esc(c.n) + '</span><p>' + esc(c.t) + '</p></div>'; }).join('') + '</div>';
  }
  function reboundView(el, V, H) {
    var X = V.rebound_view; if (!X) return;
    var S = H && H.stages, cur = S ? S.episodes.filter(function (e) { return e.now; })[0] : null;
    var act = function (sym) { var v = S && cur && ((S.r[sym] || {}).rebound || {})[cur.peak]; return v == null ? '—' : pc(v); };
    var map = { TLT: 'VUSTX', GLD: 'GC=F' };
    el.innerHTML = '<p class="md-p" style="margin-top:0">' + esc(X.intro) + '</p><div class="md-tw"><table class="md-rb"><thead><tr><th>Area</th><th>Usually, first 6 months after a low</th><th>Actual since Dec 15<small>7 trading days</small></th><th>What we expect this time</th><th class="hide-s">Why</th></tr></thead><tbody>' +
      X.rows.map(function (r) { return '<tr><td><b>' + esc(r.a) + '</b></td><td>' + esc(r.hist) + '</td><td class="num">' + act(map[r.sym] || r.sym) + '</td><td><b>' + esc(r.exp) + '</b><p class="show-s">' + esc(r.why) + '</p></td><td class="hide-s">' + esc(r.why) + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }

  /* ---------- Lessons and track record (learning ledger) ---------- */
  function frameworkMap(LG, L, H) {
    var FW = LG.framework; if (!FW) return '';
    var EV = (LG.events || {}).items || [], F = LG.forecasts || [], LV = (H && H.ledger) || {};
    var GA = { 'US market & style': 'market', 'US sectors': 'sectors', 'Industries & themes': 'sectors', 'Countries': 'world', 'Real assets': 'real', 'Bonds & diversifiers': 'rates' };
    var areaOf = function (sym) { var e = L.etf[sym]; return e ? (GA[e.g] || 'market') : (L.stocks[sym] ? 'stocks' : 'market'); };
    var calls = (L.track || []).map(function (t) { return { a: areaOf(t.sym), edge: t.edge }; });
    var st = { holding: 'nt', confirmed: 'ow', overturned: 'uw' };
    var chip = function (x) { return '<button type="button" class="fw-chip ' + (st[x.status] || 'nt') + '" data-l="' + esc(x.id) + '">' + esc(x.short || x.text) + '</button>'; };
    var rec = function (a, d) {
      var ev = EV.filter(function (e) { return e.area === a && e.driver === d; }), sc = ev.filter(function (e) { return e.result === 'right' || e.result === 'wrong'; }), r = sc.filter(function (e) { return e.result === 'right'; }).length, u = ev.filter(function (e) { return e.result === 'unforecast'; }).length;
      var fo = F.filter(function (f) { return f.area === a && f.driver === d; });
      var bits = [];
      if (sc.length) bits.push(r + '/' + sc.length + ' events as expected');
      if (u) bits.push(u + ' surprise' + (u > 1 ? 's' : ''));
      if (fo.length) bits.push(fo.length + ' open forecast' + (fo.length > 1 ? 's' : '') + ' (' + fo.filter(function (f) { return LV[f.id] && LV[f.id].ok; }).length + ' ahead)');
      return bits.length ? '<small class="fw-rec">' + bits.join(' · ') + '</small>' : '';
    };
    var head = '<div class="fw-c fw-h"></div>' + FW.drivers.map(function (d) { return '<div class="fw-c fw-h"><b>' + esc(d.name) + '</b><small>' + esc(d.q) + '</small></div>'; }).join('');
    var rows = FW.areas.map(function (a) {
      var cs = calls.filter(function (c) { return c.a === a.id; }), edge = cs.length ? cs.reduce(function (s, c) { return s + c.edge; }, 0) / cs.length : null;
      return '<div class="fw-c fw-a"><b>' + esc(a.name) + '</b><small>' + esc(a.desc) + '</small>' + (cs.length ? '<small class="fw-rec">' + cs.length + ' calls, avg edge <i class="' + (edge > 0 ? 'up' : 'dn') + '">' + pc(edge) + '</i></small>' : '') + '</div>' +
        FW.drivers.map(function (d) {
          var ls = (LG.lessons || []).filter(function (x) { return x.area === a.id && x.driver === d.id; }), r = rec(a.id, d.id);
          return '<div class="fw-c' + (ls.length || r ? '' : ' empty') + '" data-d="' + esc(d.name) + '">' + (ls.length ? ls.map(chip).join('') : '<span class="fw-none">' + (r ? 'No lesson yet' : 'Blind spot') + '</span>') + r + '</div>';
        }).join('');
    }).join('');
    var proc = '<div class="fw-proc">' + FW.process.map(function (p) {
      var ls = (LG.lessons || []).filter(function (x) { return x.process === p.id; });
      return '<div><span class="k">' + esc(p.q) + '</span><b>' + esc(p.name) + '</b>' + (ls.length ? ls.map(chip).join('') : '<span class="fw-none">Blind spot</span>') + '</div>';
    }).join('') + '</div>';
    var blind = []; FW.areas.forEach(function (a) { FW.drivers.forEach(function (d) { if (!(LG.lessons || []).some(function (x) { return x.area === a.id && x.driver === d.id; })) blind.push(a.name + ' \u00d7 ' + d.name.toLowerCase()); }); });
    return '<p class="an-sub">' + esc(FW.intro) + '</p><div class="fw-grid">' + head + rows + '</div>' +
      '<h4 class="md-h4">How we act on it <small>each lesson also sits under the decision it changes</small></h4>' + proc +
      '<div class="fw-detail" aria-live="polite"><span class="fw-none">Tap a lesson to see the evidence behind it and how it has held up.</span></div>' +
      '<p class="md-cap"><b>Biggest blind spots (' + blind.length + ' of ' + FW.areas.length * FW.drivers.length + ' cells):</b> ' + esc(blind.slice(0, 8).join('; ')) + (blind.length > 8 ? '\u2026' : '') + '. The monthly review should aim new forecasts here. Chip colours: grey holding, green confirmed, red overturned.</p>';
  }
  function wireFramework(el, LG, L, H) {
    var FW = LG.framework || {}, an = {}, dn = {}, pn = {};
    (FW.areas || []).forEach(function (a) { an[a.id] = a.name; }); (FW.drivers || []).forEach(function (d) { dn[d.id] = d.name; }); (FW.process || []).forEach(function (p) { pn[p.id] = p.name; });
    var LV = (H && H.ledger) || {};
    el.querySelectorAll('.fw-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        var x = (LG.lessons || []).filter(function (l) { return l.id === b.getAttribute('data-l'); })[0]; if (!x) return;
        el.querySelectorAll('.fw-chip').forEach(function (c) { c.classList.toggle('on', c.getAttribute('data-l') === x.id); });
        var rel = (LG.forecasts || []).filter(function (f) { return f.area === x.area && f.driver === x.driver; });
        el.querySelector('.fw-detail').innerHTML = '<span class="k">' + esc(an[x.area] || '') + ' \u00d7 ' + esc(dn[x.driver] || '') + ' · ' + esc(pn[x.process] || '') + ' · ' + esc(x.status) + ' since ' + esc(x.first) + '</span><b>' + esc(x.text) + '</b><p>' + esc(x.evidence) + '</p>' +
          ((x.log || []).length ? '<ul>' + x.log.map(function (l) { return '<li><b>' + esc(l.date) + '</b> ' + esc(l.note) + '</li>'; }).join('') + '</ul>' : '<p class="fw-none">No monthly check yet. The next review will mark whether it held.</p>') +
          (rel.length ? '<p><b>Forecasts that test this area:</b> ' + rel.map(function (f) { return esc(f.claim) + (LV[f.id] ? ' <i>(' + esc(LV[f.id].text) + ')</i>' : ''); }).join(' · ') + '</p>' : '');
      });
    });
  }
  function periodsBlock(el, LG, L, H) {
    var P = H && H.periods; if (!P) { el.innerHTML = ''; return; }
    var GA = { 'US market & style': 'market', 'US sectors': 'sectors', 'Industries & themes': 'sectors', 'Countries': 'world', 'Real assets': 'real', 'Bonds & diversifiers': 'rates' };
    var AN = {}; ((LG && LG.framework && LG.framework.areas) || []).forEach(function (a) { AN[a.id] = a.name; });
    var area = function (s) { var e = L.etf[s]; return e ? GA[e.g] || 'market' : 'market'; };
    var nm = function (s) { return (L.etf[s] || {}).n || s; };
    var EV = (LG && LG.events && LG.events.items) || [];
    var qOf = function (d) { var m = +d.slice(5, 7); return 'Q' + (Math.floor((m - 1) / 3) + 1) + ' ' + d.slice(0, 4); };
    var kind = 'q';
    function draw() {
      var rows = P[kind] || [];
      var tally = {}; rows.forEach(function (r) { r.worked.forEach(function (x) { var a = area(x.s); (tally[a] = tally[a] || [0, 0])[0]++; }); r.failed.forEach(function (x) { var a = area(x.s); (tally[a] = tally[a] || [0, 0])[1]++; }); });
      var chip = function (x, c) { return '<span class="pr-chip ' + c + '" title="' + esc(nm(x.s) + ': ' + pc(x.r) + ' vs S&P, gap ' + pc(x.g) + ' (' + Math.abs(x.z).toFixed(1) + '\u00d7 its usual gap)') + '"><b>' + esc(x.s) + '</b> ' + pc(x.g, 0) + '<i>' + esc(nm(x.s)) + '</i></span>'; };
      el.innerHTML = '<div class="md-head"><div class="md-per"><button type="button" data-k="q" aria-selected="' + (kind === 'q') + '">Quarters</button><button type="button" data-k="y" aria-selected="' + (kind === 'y') + '">Years</button></div><p class="md-note">Every fund we follow, measured against the S&amp;P 500 in each period.</p></div>' +
        '<p class="md-guide"><b>The noise filter:</b> a fund only counts as having worked or failed if it beat or lagged the S&amp;P by at least 5 points <i>and</i> by at least 1.5 times its own usual gap (its typical quarterly swing since 2018). A volatile fund like silver has to move much more than a steady one like utilities to count. A <b>surprise</b> is a reversal: a leader that became a laggard, or the reverse, by at least two usual gaps. Everything smaller is listed only as a count of moves ignored.</p>' +
        '<div class="md-tw"><table class="md-pr"><thead><tr><th>Period</th><th>S&amp;P</th><th>What worked</th><th>What failed</th><th>Most surprising</th><th class="hide-s">Ignored as noise</th></tr></thead><tbody>' +
        rows.map(function (r) {
          var ours = kind === 'q' ? EV.filter(function (e) { return qOf(e.date) === r.p.replace(' so far', ''); }) : EV.filter(function (e) { return e.date.slice(0, 4) === r.p.slice(0, 4); });
          var unf = ours.filter(function (e) { return e.result === 'unforecast'; }), wr = ours.filter(function (e) { return e.result === 'wrong'; });
          return '<tr><td><b>' + esc(r.p) + '</b></td><td class="num ' + (r.spx >= 0 ? 'up' : 'dn') + '">' + pc(r.spx) + '</td>' +
            '<td>' + (r.worked.length ? r.worked.map(function (x) { return chip(x, 'ok'); }).join('') : '<span class="fw-none">Nothing clearly beat the S&amp;P</span>') + '</td>' +
            '<td>' + (r.failed.length ? r.failed.map(function (x) { return chip(x, 'no'); }).join('') : '<span class="fw-none">Nothing clearly lagged</span>') + '</td>' +
            '<td>' + (r.surprise.length ? r.surprise.slice(0, 2).map(function (x) { return '<span class="pr-sur" title="' + esc(nm(x.s)) + '"><b>' + esc(x.s) + '</b> ' + (x.from > 0 ? 'led by ' + Math.abs(x.from).toFixed(0) + ', then lagged by ' + Math.abs(x.to).toFixed(0) : 'lagged by ' + Math.abs(x.from).toFixed(0) + ', then led by ' + Math.abs(x.to).toFixed(0)) + ' pts</span>'; }).join('') : '<span class="fw-none">No clear reversal</span>') +
              (ours.length ? '<span class="pr-ours">To us: ' + unf.length + ' unforecast event' + (unf.length === 1 ? '' : 's') + ', ' + wr.length + ' forecast' + (wr.length === 1 ? '' : 's') + ' wrong of ' + ours.filter(function (e) { return e.result !== 'unforecast'; }).length + '</span>' : '') + '</td>' +
            '<td class="hide-s"><small>' + r.noise + ' of ' + r.n + ' funds moved 5+ points but within their usual range</small></td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<h4 class="md-h4">Where the real signals came from <small>count of periods each area clearly worked or failed, ' + (kind === 'q' ? 'by quarter' : 'by year') + ' since 2023; areas with more funds have more chances</small></h4><div class="pr-tally">' +
        Object.keys(AN).map(function (a) { var t = tally[a] || [0, 0]; return '<div><span>' + esc(AN[a]) + ' <small>' + Object.keys(L.etf).filter(function (x) { return x !== 'SPY' && area(x) === a; }).length + ' funds</small></span><span class="bars"><i class="w" style="width:' + t[0] * 6 + 'px"></i><i class="f" style="width:' + t[1] * 6 + 'px"></i></span><b>' + t[0] + ' worked · ' + t[1] + ' failed</b></div>'; }).join('') +
        '</div><p class="md-cap">Hover or tap a fund for its return. Periods end at each quarter or year end; the latest is partial. Gaps are total returns, dividends included.</p>';
      el.querySelectorAll('.md-per button').forEach(function (b) { b.addEventListener('click', function () { kind = b.getAttribute('data-k'); draw(); }); });
    }
    draw();
  }
  function lessonsPage(el, LG, L, H, C) {
    if (!LG) { el.innerHTML = '<p class="an-sub">The learning ledger could not be loaded.</p>'; return; }
    var EV = (LG.events || {}).items || [], sched = EV.filter(function (e) { return e.result === 'right' || e.result === 'wrong'; }), right = sched.filter(function (e) { return e.result === 'right'; });
    var stated = sched.filter(function (e) { return e.p_stated; }), avgp = stated.length ? stated.reduce(function (s, e) { return s + e.p; }, 0) / stated.length : null;
    var unf = EV.filter(function (e) { return e.result === 'unforecast'; });
    var T = L.track || [], cuts = T.filter(function (x) { return x.side === 'cut'; }), adds = T.filter(function (x) { return x.side === 'add'; });
    var av = function (a) { return a.length ? a.reduce(function (s, x) { return s + x.edge; }, 0) / a.length : null; };
    var port = (L.portfolios || [])[0];
    var LV = (H && H.ledger) || {}, F = LG.forecasts || [], onTrack = F.filter(function (f) { return LV[f.id] && LV[f.id].ok; }).length, checkable = F.filter(function (f) { return LV[f.id]; }).length;
    var R = (LG.reviews || [])[LG.reviews.length - 1];
    var col4 = function (h, xs, cls) { return '<div class="' + cls + '"><h4>' + esc(h) + '</h4><ul>' + xs.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>'; };
    var badge = function (st) { var m = { holding: ['Holding', 'nt'], confirmed: ['Confirmed', 'ow'], overturned: ['Overturned', 'uw'] }[st] || [st, 'nt']; return '<span class="stn ' + m[1] + '">' + m[0] + '</span>'; };
    // calibration buckets
    var B = [[60, 69], [70, 79], [80, 100]].map(function (b) { var xs = stated.filter(function (e) { return e.p >= b[0] && e.p <= b[1]; }); return { lab: b[0] + (b[1] === 100 ? '%+' : '\u2013' + b[1] + '%'), n: xs.length, hit: xs.length ? xs.filter(function (e) { return e.result === 'right'; }).length / xs.length * 100 : null, mid: xs.length ? xs.reduce(function (s, e) { return s + e.p; }, 0) / xs.length : null }; });
    el.innerHTML =
      '<div class="md-vk">' +
        '<div><b>' + right.length + ' of ' + sched.length + '</b><span>scheduled events went as our base case said (' + Math.round(right.length / sched.length * 100) + '%), against average stated odds of ' + (avgp ? Math.round(avgp) + '%' : '\u2014') + '</span></div>' +
        '<div><b>' + unf.length + '</b><span>market-moving events that were on no calendar, ours included. They moved prices most.</span></div>' +
        '<div><b>' + pc(av(cuts)) + ' / ' + pc(av(adds)) + '</b><span>cut calls vs add calls, average edge over the S&amp;P since each call (live)</span></div>' +
        '<div><b>' + onTrack + ' of ' + checkable + '</b><span>open forecasts ahead so far (live); ' + F.length + ' open in all</span></div></div>' +
      '<h3>The map: what we have learned, and where</h3>' + frameworkMap(LG, L, H) +
      '<h3>What worked, period by period</h3><div id="mdPeriods"></div>' +
      (R ? '<h3>' + R.year + ' in review</h3><p class="an-sub">' + esc(R.covers) + '</p><div class="md-rev4">' + col4('What we expected', R.start, 'a') + col4('Where we were right', R.right, 'b') + col4('Where we were surprised', R.surprised, 'c') + col4('What we carry forward', R.carry, 'd') + '</div>' : '') +
      '<details class="an-more"><summary>All lessons as cards (' + (LG.lessons || []).length + ')</summary><p class="an-sub">Each lesson is dated and stays on the record. A monthly review marks it confirmed or overturned with the evidence.</p><div class="md-lsn">' +
        (LG.lessons || []).map(function (x) { return '<div>' + badge(x.status) + '<b>' + esc(x.text) + '</b><p>' + esc(x.evidence) + '</p>' + (x.log || []).map(function (l) { return '<p class="lg"><span>' + esc(l.date) + '</span> ' + esc(l.note) + '</p>'; }).join('') + '<small>First noted ' + esc(x.first) + '</small></div>'; }).join('') + '</div></details>' +
      '<h3>Open forecasts</h3><p class="an-sub">Each has a date to resolve by and, where prices can check it, a live reading.</p><div class="md-tw"><table class="md-rb"><thead><tr><th>Forecast</th><th>Made</th><th>Resolve by</th><th>Live check</th><th>Status</th></tr></thead><tbody>' +
        F.map(function (f) { var v = LV[f.id], st = f.status !== 'open' ? f.status : v ? (v.ok ? 'Ahead so far' : 'Behind so far') : 'Open'; return '<tr><td><b>' + esc(f.claim) + '</b><p class="show-s">' + esc(v ? v.text : '') + '</p></td><td>' + esc(f.date) + '<br><small>' + esc(f.src) + '</small></td><td>' + esc(f.resolve) + '</td><td class="hide-s">' + esc(v ? v.text : 'Checked at the monthly review') + '</td><td><span class="stn ' + (/Ahead|right/i.test(st) ? 'ow' : /Behind|wrong/i.test(st) ? 'uw' : 'nt') + '">' + esc(st) + '</span></td></tr>'; }).join('') + '</tbody></table></div>' +
      '<h3>How well calibrated are we?</h3><p class="an-sub">When we said an event was 70% likely, did it happen about 70% of the time? Only events with a stated percentage count.</p><div class="md-cal">' +
        B.map(function (b) { return '<div><span>Said ' + b.lab + '</span><div class="bars"><i class="said" style="width:' + (b.mid || 0) + '%"></i><i class="got" style="width:' + (b.hit || 0) + '%"></i></div><b>' + (b.hit == null ? '\u2014' : Math.round(b.hit) + '% happened') + '</b><small>' + b.n + ' events</small></div>'; }).join('') +
      '</div><p class="md-cap">Grey: the odds we stated (average). Dark: how often it happened. Small samples: a few months prove little.</p>' +
      '<details class="an-more"><summary>Every event we forecast (' + EV.length + ')</summary><div class="md-tw md-tall"><table class="md-rb"><thead><tr><th>Date</th><th>Event</th><th>What we expected</th><th>Result</th></tr></thead><tbody>' +
        EV.slice().reverse().map(function (e) { var m = { right: ['As expected', 'ow'], wrong: ['Not as expected', 'uw'], unforecast: ['Not on our list', 'nt'], open: ['Waiting', 'nt'] }[e.result] || ['\u2014', 'nt']; return '<tr><td>' + esc(e.date) + '</td><td><b>' + esc(e.event) + '</b><p class="show-s">' + esc(e.what) + '</p></td><td>' + esc(e.expected) + '</td><td><span class="stn ' + m[1] + '">' + m[0] + '</span></td></tr>'; }).join('') + '</tbody></table></div><p class="md-cap">' + esc(LG.events.source) + '.</p></details>' +
      '<h3>Monthly reviews</h3>' + ((C && C.reviews) || []).slice().reverse().map(function (r) { return '<div class="an-rev"><span class="k">' + esc(r.date) + ' · ' + esc(r.period || '') + '</span><p>' + esc(r.score) + '</p><div class="cols"><div><h4>What we learned</h4><ul>' + r.learned.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div><div><h4>What we changed</h4><ul>' + r.changed.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></div></div>'; }).join('');
  }
  function lessonsPageWired(el, LG, L, H, C) { lessonsPage(el, LG, L, H, C); if (LG) wireFramework(el, LG, L, H); var pe = el.querySelector('#mdPeriods'); if (pe) periodsBlock(pe, LG, L, H); }
  function lessonStrip(el, LG, view) {
    if (!LG || !LG.lessons) return;
    var pick = { spx: ['avoid-losers', 'expectations', 'policy-traps'], downturn: ['hedges-depend', 'unforecast', 'stage-in'], etf: ['fundamentals-first', 'crowded-confidence', 'hedges-depend'] }[view] || [];
    var xs = LG.lessons.filter(function (x) { return pick.indexOf(x.id) >= 0; });
    var url = window.MD_LESSONS_URL || '../lessons/';
    el.innerHTML = '<div class="md-strip"><span class="k">What we\u2019ve learned so far</span><ul>' + xs.map(function (x) { return '<li><b>' + esc(x.text) + '</b> <small>' + esc(x.status) + ' since ' + esc(x.first) + '</small></li>'; }).join('') + '</ul><a href="' + url + '">The full record: lessons, forecasts and how they turned out \u2192</a></div>';
  }

  function mount(root, L, V, C, N, H, DR, LG) {
    var mark = {};
    (L.track || []).forEach(function (t) { mark[t.sym] = (t.side === 'cut' ? 'Cut ' : 'Added ') + new Date(t.date + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); });
    var P = C.portfolios[C.portfolios.length - 1].weights;
    var q = function (id) { return root.querySelector('#' + id); };
    try { if (q('mdMap') && N) stockMap(q('mdMap'), L, N, mark, DR, V.spx_groups); } catch (e) { console.error(e); }
    try { if (q('mdEtf')) etfBoard(q('mdEtf'), L, P, V); } catch (e) { console.error(e); }
    try { if (q('mdRot')) rotation(q('mdRot'), L, P); } catch (e) { console.error(e); }
    try { if (q('mdCycle') && H) cycle(q('mdCycle'), L, H); } catch (e) { console.error(e); }
    try { if (q('mdPaths') && H) overlay(q('mdPaths'), H); } catch (e) { console.error(e); }
    try { if (q('mdVal') && H) valuation(q('mdVal'), H, V); } catch (e) { console.error(e); }
    try { if (q('mdStage') && H) stageTable(q('mdStage'), H, V); } catch (e) { console.error(e); }
    try { if (q('mdDmg') && N) damage(q('mdDmg'), L, N); } catch (e) { console.error(e); }
    try { if (q('mdEps') && H) episodes(q('mdEps'), H); } catch (e) { console.error(e); }
    try { if (q('mdLesson')) lesson(q('mdLesson'), V, L); } catch (e) { console.error(e); }
    try { if (q('mdFwd')) forward(q('mdFwd'), V); } catch (e) { console.error(e); }
    try { if (q('mdCand')) candidates(q('mdCand'), V, L); } catch (e) { console.error(e); }
    try { if (q('mdSleeves')) sleeves(q('mdSleeves'), V, L); } catch (e) { console.error(e); }
    try { if (q('mdIsLow')) isLow(q('mdIsLow'), V, L, H); } catch (e) { console.error(e); }
    try { if (q('mdDiff')) different(q('mdDiff'), V); } catch (e) { console.error(e); }
    try { if (q('mdReb')) reboundView(q('mdReb'), V, H); } catch (e) { console.error(e); }
    try { if (q('mdLessons')) lessonsPageWired(q('mdLessons'), LG, L, H, C); } catch (e) { console.error(e); }
    try { if (q('mdStrip')) lessonStrip(q('mdStrip'), LG, root.getAttribute('data-view')); } catch (e) { console.error(e); }
    try { if (q('mdHold')) holdings(q('mdHold'), V, L, C); } catch (e) { console.error(e); }
  }
  return { mount: mount };
})();
