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
    (N || []).forEach(function (r) { var s = L.stocks[r[0]]; if (!s) return; (by[r[2]] = by[r[2]] || []).push([r[0], r[1], s]); });
    return Object.keys(by).map(function (k) { return { name: k, list: by[k] }; });
  }
  var SHORT = { 'Information Technology': 'Tech', 'Communication Services': 'Communications', 'Consumer Discretionary': 'Consumer discretionary', 'Consumer Staples': 'Consumer staples', 'Health Care': 'Health care', 'Real Estate': 'Real estate' };
  var sn = function (n) { return SHORT[n] || n; };

  function scoreboard(S, k, lim, mark) {
    var rows = S.map(function (s) {
      var vals = s.list.map(function (x) { return x[2][k]; });
      return { s: s, m: med(vals), up: s.list.filter(function (x) { return x[2][k] > 0; }).length, tr: s.list.filter(function (x) { return x[2].v200 > 0; }).length / s.list.length * 100,
        best: s.list.slice().sort(function (a, b) { return b[2][k] - a[2][k]; })[0], worst: s.list.slice().sort(function (a, b) { return a[2][k] - b[2][k]; })[0] };
    }).sort(function (a, b) { return b.m - a.m; });
    var mx = Math.max.apply(null, rows.map(function (r) { return Math.abs(r.m); })) || 1;
    return '<div class="md-tw"><table class="md-sb"><thead><tr><th>Sector</th><th>Typical stock</th><th class="hide-s">Stocks rising</th><th>In an uptrend</th><th class="hide-s">Best · worst</th></tr></thead><tbody>' + rows.map(function (r) {
      var w = Math.abs(r.m) / mx * 50, c = col(r.m, lim)[0];
      return '<tr><td><b>' + esc(sn(r.s.name)) + '</b> <small>' + r.s.list.length + '</small></td>' +
        '<td><span class="md-div"><i style="' + (r.m >= 0 ? 'left:50%' : 'right:50%') + ';width:' + w + '%;background:' + c + '"></i><em>' + pc(r.m) + '</em></span></td>' +
        '<td class="hide-s">' + (k === 'off' ? '—' : r.up + ' of ' + r.s.list.length) + '</td>' +
        '<td><span class="md-bar"><i style="width:' + r.tr + '%"></i></span> ' + r.tr.toFixed(0) + '%</td>' +
        '<td class="hide-s"><small>' + esc(r.best[0]) + ' ' + pc(r.best[2][k], 0) + ' · ' + esc(r.worst[0]) + ' ' + pc(r.worst[2][k], 0) + '</small></td></tr>';
    }).join('') + '</tbody></table></div>';
  }

  function stockMap(el, L, N, mark) {
    var S = sectors(L, N);
    function draw(k) {
      var p = PER.filter(function (x) { return x[0] === k; })[0], lim = p[2];
      var all = []; S.forEach(function (s) { s.list.forEach(function (x) { all.push(x[2][k]); }); });
      var up = all.filter(function (v) { return v > 0; }).length, m = med(all);
      var order = S.map(function (s) { return [s, med(s.list.map(function (x) { return x[2][k]; }))]; }).sort(function (a, b) { return b[1] - a[1]; });
      el.innerHTML = '<div class="md-head">' + tabs('map', k) + '<p class="md-note">' + (k === 'off' ? 'Typical stock is <b>' + pc(m) + '</b> below its 52-week high.' : '<b>' + up + ' of ' + all.length + '</b> stocks rose over this period; the typical stock moved <b>' + pc(m) + '</b>.') + '</p></div>' +
        scoreboard(S, k, lim, mark) +
        '<h4 class="md-h4">Every stock, grouped by sector <small>Outlined: named in our calls. Tap a tile for details.</small></h4>' + legend(lim, k === 'off') +
        '<div class="md-map">' + order.map(function (o) {
          var s = o[0], list = s.list.slice().sort(function (a, b) { return (b[2][k] == null ? -1e9 : b[2][k]) - (a[2][k] == null ? -1e9 : a[2][k]); });
          return '<section><h5>' + esc(sn(s.name)) + ' <span>' + pc(o[1]) + '</span></h5><div class="md-tiles">' + list.map(function (x) {
            var c = col(x[2][k], lim);
            return '<button type="button" class="md-t' + (mark[x[0]] ? ' mk' : '') + '" style="background:' + c[0] + ';color:' + c[1] + '" data-s="' + esc(x[0]) + '" title="' + esc(x[0] + ' · ' + x[1] + ' · ' + pc(x[2][k])) + '">' + esc(x[0]) + '</button>';
          }).join('') + '</div></section>';
        }).join('') + '</div><p class="md-pick" aria-live="polite">Tap a tile to see the stock.</p>';
      wireTabs(el, draw);
      var nm = {}; (N || []).forEach(function (r) { nm[r[0]] = r; });
      el.querySelectorAll('.md-t').forEach(function (t) {
        t.addEventListener('click', function () {
          var s = t.getAttribute('data-s'), x = L.stocks[s], r = nm[s] || [];
          el.querySelector('.md-pick').innerHTML = '<b>' + esc(s) + '</b> ' + esc(r[1] || '') + ' <small>' + esc(sn(r[2] || '')) + '</small> · 1 wk ' + pc(x.w1) + ' · 1 mo ' + pc(x.m1) + ' · 3 mo ' + pc(x.m3) + ' · 2026 ' + pc(x.ytd) + ' · ' + pc(x.off) + ' off high · ' + (x.v200 > 0 ? 'above' : 'below') + ' its 200-day' + (mark[s] ? ' · <b>' + esc(mark[s]) + '</b>' : '');
        });
      });
    }
    draw('m3');
  }

  /* ---------- ETF universe ---------- */
  var GCOL = { 'US market & style': '#2a6fd1', 'US sectors': '#7a4fcf', 'Industries & themes': '#d0731b', 'Countries': '#0e8f8a', 'Real assets': '#b8920a', 'Bonds & diversifiers': '#6b7480' };
  function etfBoard(el, L, W) {
    var groups = []; Object.keys(L.etf).forEach(function (s) { var g = L.etf[s].g || 'Other'; if (groups.indexOf(g) < 0) groups.push(g); });
    function draw(k) {
      var lim = PER.filter(function (x) { return x[0] === k; })[0][2];
      el.innerHTML = '<div class="md-head">' + tabs('etf', k) + '<p class="md-note">Best to worst within each group. Outlined, with a weight in the corner: in the model portfolio.</p></div>' + legend(lim, k === 'off') +
        '<div class="md-groups">' + groups.map(function (g) {
          var list = Object.keys(L.etf).filter(function (s) { return (L.etf[s].g || 'Other') === g; }).sort(function (a, b) { return L.etf[b][k] - L.etf[a][k]; });
          var m = med(list.map(function (s) { return L.etf[s][k]; }));
          return '<section><h5><i style="background:' + (GCOL[g] || '#999') + '"></i>' + esc(g) + ' <span>typical ' + pc(m) + '</span></h5><div class="md-et">' + list.map(function (s) {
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
    var off = L.gauges.spx.off, w = 1000, h = 250, pl = 20, pr = 20, M = 60;
    var sx = function (v) { return pl + (-v) / M * (w - pl - pr); };
    var zones = [[0, -10, 'Pullback', '#eef3ea'], [-10, -20, 'Correction', '#fbf0d6'], [-20, -35, 'Bear market', '#f8dcd5'], [-35, -60, 'Crash', '#efc1b8']];
    var g = zones.map(function (z) { return '<rect x="' + sx(z[0]) + '" y="70" width="' + (sx(z[1]) - sx(z[0])) + '" height="70" fill="' + z[3] + '"/><text x="' + ((sx(z[0]) + sx(z[1])) / 2) + '" y="90" text-anchor="middle" class="zn">' + z[2] + '</text><text x="' + ((sx(z[0]) + sx(z[1])) / 2) + '" y="105" text-anchor="middle" class="zs">' + Math.abs(z[0]) + '\u2013' + Math.abs(z[1]) + '% down</text>'; }).join('');
    // every finished 10%+ decline since 1950, as a stacked dot at its low
    var placed = [], rows = 0, pz = placer(), labs = '';
    done.slice().sort(function (a, b) { return b.depth - a.depth; }).forEach(function (e) {
      var x = sx(e.depth), row = 1;
      while (placed.some(function (p) { return p[1] === row && Math.abs(p[0] - x) < 12; })) row++;
      placed.push([x, row, e]); rows = Math.max(rows, row);
    });
    placed.forEach(function (p) { pz.dot(p[0], 140 + p[1] * 13, 6); });
    placed.forEach(function (p) {
      var e = p[2], x = p[0], y = 140 + p[1] * 13;
      g += '<g><title>' + esc(yr(e.peak) + ': ' + pc(e.depth) + ' over ' + Math.round(e.days / 21) + ' months; back to the old high ' + Math.round(e.rec_days / 21) + ' months after the low') + '</title><circle cx="' + x + '" cy="' + y + '" r="5.5" class="ep' + (e.depth <= -20 ? ' bear' : '') + '"/></g>';
      if (e.depth <= -20 || e.peak >= '2015') { var L2 = pz.label(x, y, yr(e.peak), 6, false, 7); if (L2) labs += '<text x="' + L2.x + '" y="' + L2.y + '" text-anchor="' + L2.a + '" class="el">' + yr(e.peak) + '</text>'; }
    });
    g += labs;
    var bins = { a: rows };
    if (now) {
      g += '<line x1="' + sx(now.depth) + '" x2="' + sx(now.depth) + '" y1="56" y2="140" class="lowl"/><text x="' + sx(now.depth) + '" y="50" text-anchor="middle" class="lowt">this decline\u2019s low ' + pc(now.depth) + ' (' + new Date(now.trough + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) + ')</text>';
    }
    g += '<line x1="' + sx(off) + '" x2="' + sx(off) + '" y1="22" y2="140" class="nowl"/><circle cx="' + sx(off) + '" cy="140" r="7" class="nowc"/><text x="' + sx(off) + '" y="16" text-anchor="' + (off > -8 ? 'start' : 'middle') + '" dx="' + (off > -8 ? -6 : 0) + '" class="nowt">Today ' + pc(off) + ' from the Oct record</text>';
    var maxStack = Math.max.apply(null, Object.keys(bins).map(function (k) { return bins[k]; }));
    h = Math.max(h, 150 + maxStack * 13 + 16);
    var n = done.length, bear = done.filter(function (e) { return e.depth <= -20; }), shallow = done.filter(function (e) { return e.depth > -20; });
    var under15 = done.filter(function (e) { return e.depth > -15; }).length;
    var mo = function (d) { return Math.round(d / 21); };
    el.innerHTML = '<div class="md-svg"><svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Scale of S&P 500 declines with today and every past decline marked">' + g + '</svg></div>' +
      '<p class="md-cap">Each dot is one S&amp;P 500 decline of 10% or more since 1950, placed at its low (' + n + ' in all; darker dots became bear markets). Hover or tap a dot for its dates.</p>' +
      '<div class="md-base"><div><span>Declines of 10%+ since 1950</span><b>' + n + '</b><small>about one every ' + (76 / n).toFixed(1) + ' years</small></div>' +
      '<div><span>Stopped before \u221215%</span><b>' + under15 + ' of ' + n + '</b><small>' + Math.round(under15 / n * 100) + '%</small></div>' +
      '<div><span>Became a bear market (\u221220%+)</span><b>' + bear.length + ' of ' + n + '</b><small>' + Math.round(bear.length / n * 100) + '%, most with a recession</small></div>' +
      '<div><span>Typical time back to the high</span><b>' + mo(med(shallow.map(function (e) { return e.rec_days; }))) + ' mo</b><small>after a correction\u2019s low; ' + mo(med(bear.map(function (e) { return e.rec_days; }))) + ' mo after a bear market\u2019s</small></div></div>' +
      (now ? (function () {
        var R = H.rebound || [], d = R.filter(function (r) { return r.deeper; });
        var names = d.filter(function (r) { return r.final <= -20; }).map(function (r) { return yr(r.peak) + ' (' + pc(r.final, 0) + ')'; });
        return '<p class="md-so"><b>This one so far:</b> ' + pc(now.depth) + ' at the low after ' + mo(now.days) + ' months, now back to ' + pc(off) + (off >= now.depth / 2 ? ', so it has won back more than half the fall. ' : '. ') +
          (R.length ? 'Of the ' + R.length + ' past declines that fell 10\u201320% and then won back half, <b>' + (R.length - d.length) + ' never made a lower low</b> and ' + d.length + ' did' + (names.length ? ', the worst being ' + names.join(', ') : '') + '. So a rebound like this tilts the odds toward the low holding, but it is no all-clear: that is what the scenarios below are for.' : '') + '</p>';
      })() : '');  }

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

  function underwater(el, H, now) {
    var U = H.underwater, w = 1000, h = 220, pl = 44, pr = 12, pt = 10, pb = 26, M = 60, n = U.length;
    var sx = function (i) { return pl + i / (n - 1) * (w - pl - pr); }, sy = function (v) { return pt + (-v) / M * (h - pt - pb); };
    var g = '';
    for (var v = 0; v >= -M; v -= 20) g += '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + sy(v) + '" y2="' + sy(v) + '" class="gr"/><text x="' + (pl - 6) + '" y="' + (sy(v) + 4) + '" text-anchor="end" class="tk">' + (v ? '\u2212' + Math.abs(v) + '%' : '0') + '</text>';
    var lastY = '';
    U.forEach(function (u, i) { var y = yr(u[0]); if (y !== lastY && +y % 4 === 0) g += '<text x="' + sx(i) + '" y="' + (h - 8) + '" text-anchor="middle" class="tk">' + y + '</text>'; lastY = y; });
    g += '<path d="M' + sx(0) + ' ' + sy(0) + U.map(function (u, i) { return 'L' + sx(i).toFixed(1) + ' ' + sy(u[1]).toFixed(1); }).join('') + 'L' + sx(n - 1) + ' ' + sy(0) + 'Z" class="uw"/>';
    g += '<circle cx="' + sx(n - 1) + '" cy="' + sy(U[n - 1][1]) + '" r="5" class="nowc"/>';
    el.innerHTML = '<div class="md-svg"><svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="S&P 500 distance below its record high since 2000">' + g + '</svg></div><p class="md-cap">How far the S&amp;P 500 sat below its record high, week by week since 2000. Today is the red dot.</p>';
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

  function mount(root, L, V, C, N, H) {
    var mark = {};
    (L.track || []).forEach(function (t) { mark[t.sym] = (t.side === 'cut' ? 'Cut ' : 'Added ') + new Date(t.date + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); });
    var P = C.portfolios[C.portfolios.length - 1].weights;
    var q = function (id) { return root.querySelector('#' + id); };
    try { if (q('mdMap') && N) stockMap(q('mdMap'), L, N, mark); } catch (e) { console.error(e); }
    try { if (q('mdEtf')) etfBoard(q('mdEtf'), L, P); } catch (e) { console.error(e); }
    try { if (q('mdRot')) rotation(q('mdRot'), L, P); } catch (e) { console.error(e); }
    try { if (q('mdCycle') && H) cycle(q('mdCycle'), L, H); } catch (e) { console.error(e); }
    try { if (q('mdPaths') && H) overlay(q('mdPaths'), H); } catch (e) { console.error(e); }
    try { if (q('mdUnder') && H) underwater(q('mdUnder'), H); } catch (e) { console.error(e); }
    try { if (q('mdDmg') && N) damage(q('mdDmg'), L, N); } catch (e) { console.error(e); }
    try { if (q('mdEps') && H) episodes(q('mdEps'), H); } catch (e) { console.error(e); }
  }
  return { mount: mount };
})();
