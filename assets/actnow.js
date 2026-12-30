/* "Act now" section for the three Market Desk dashboards.
   Reads data/live.json (prices, refreshed after every close by GitHub Actions),
   data/views.json (the current calls) and data/calls.json (every dated call and review). */
(function () {
  var root = document.getElementById('actnow'); if (!root) return;
  var VIEW = root.getAttribute('data-view');
  var RAW = 'https://raw.githubusercontent.com/88clo/market-desk/main/data/';
  var LOCAL = '../data/';
  function get(name) {
    if (window.MD_DATA && window.MD_DATA[name]) return Promise.resolve(window.MD_DATA[name]);  // built-in copy (claude.ai pages)
    var t = Math.floor(Date.now() / 6e5);
    return fetch(RAW + name + '?t=' + t, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .catch(function () { return fetch(LOCAL + name + '?t=' + t).then(function (r) { return r.json(); }); });
  }
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var pc = function (v, d) { if (v == null || isNaN(v)) return '—'; d = d == null ? 1 : d; return (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(d) + '%'; };
  var cls = function (v) { return v > 0 ? 'up' : v < 0 ? 'dn' : ''; };
  var fd = function (d) { var x = new Date(d + 'T12:00:00Z'); return x.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); };
  var avg = function (a) { return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : null; };

  // Fold the rest of the page under one bar, remembered per page.
  var key = 'md-full-' + VIEW, full = false;
  try { full = localStorage.getItem(key) === '1'; } catch (e) {}
  function setFull(v) {
    full = v; document.body.classList.toggle('an-lean', !v);
    var b = document.getElementById('anFull'); if (b) { b.setAttribute('aria-expanded', String(v)); b.querySelector('b').textContent = v ? 'Hide the full dashboard' : 'Open the full dashboard'; }
    try { localStorage.setItem(key, v ? '1' : '0'); } catch (e) {}
  }

  function gauges(L) {
    var g = L.gauges, s = g.spx;
    var items = [
      ['S&P 500', s.last.toLocaleString('en-US', { maximumFractionDigits: 0 }), pc(s.off) + ' from ' + fd(s.high_date) + ' record', s.off <= -20 ? 'dn' : s.off <= -10 ? 'am' : s.off <= -5 ? 'am2' : 'ok'],
      ['Average stock vs S&P', pc(g.equal_vs_cap.m3), 'equal weight, 3 months', g.equal_vs_cap.m3 > 0 ? 'ok' : 'am2'],
      ['Value vs growth', pc(g.value_vs_growth.m3), 'value lead, 3 months', ''],
      ['Stocks in an uptrend', g.breadth200.toFixed(0) + '%', 'S&P stocks above their 200-day', g.breadth200 < 40 ? 'dn' : g.breadth200 < 55 ? 'am2' : 'ok'],
      ['Fear gauge (VIX)', g.vix != null ? g.vix.toFixed(1) : '—', 'calm below 20, stress above 30', g.vix >= 30 ? 'dn' : g.vix >= 20 ? 'am' : 'ok'],
      ['10-year yield', g.tnx != null ? g.tnx.toFixed(2) + '%' : '—', 'above 5% squeezes growth stocks', g.tnx >= 5 ? 'am' : 'ok']
    ];
    return '<div class="an-g">' + items.map(function (i) { return '<div class="' + i[3] + '"><span>' + esc(i[0]) + '</span><b>' + esc(i[1]) + '</b><small>' + esc(i[2]) + '</small></div>'; }).join('') + '</div>';
  }
  function stage(V, L) {
    var s = L.gauges.spx;
    var word = s.off <= -20 ? 'Bear market' : s.off <= -10 ? 'Correction' : V.stage.verdict;
    return '<div class="an-stage"><span class="k">Where we are</span><b>' + esc(word) + '</b><p>' + esc(V.stage.why) + '</p><p class="rule">' + esc(V.stage.rule) + '</p></div>';
  }
  function etfChips(L, list) {
    return list.split(/\s*·\s*/).map(function (t) {
      var e = L.etf[t]; if (!e) return '<span class="chip">' + esc(t) + '</span>';
      return '<span class="chip" title="' + esc(e.n) + '"><b>' + esc(t) + '</b> ' + '<i class="' + cls(e.m1) + '">' + pc(e.m1) + ' 1 mo</i> <i>' + pc(e.off) + ' off high</i> <i class="' + (e.v200 > 0 ? 'up' : 'dn') + '">' + (e.v200 > 0 ? 'above' : 'below') + ' 200-day</i></span>';
    }).join('');
  }
  function act(V, L) {
    return '<h3>What to do now</h3><ol class="an-act">' + V.act.map(function (a) {
      return '<li><div><b>' + esc(a.do) + '</b><p>' + esc(a.why) + '</p></div><div class="chips">' + etfChips(L, a.etf) + '</div></li>';
    }).join('') + '</ol><p class="an-avoid"><b>Avoid:</b> ' + esc(V.avoid) + '</p>';
  }
  function score(L, C) {
    var cutoff = new Date(Date.parse(L.date) - 7 * 864e5).toISOString().slice(0, 10), all = L.track || [], fresh = all.filter(function (x) { return x.date > cutoff; }), t = all.filter(function (x) { return x.date <= cutoff; }), adds = t.filter(function (x) { return x.side === 'add'; }), cuts = t.filter(function (x) { return x.side === 'cut'; });
    var aE = avg(adds.map(function (x) { return x.edge; })), cE = avg(cuts.map(function (x) { return x.edge; }));
    var hits = t.filter(function (x) { return x.edge > 0; }).length;
    var ports = (L.portfolios || []).filter(function (p) { return p.date <= cutoff; }).map(function (p) {
      return '<div class="an-port"><b>' + esc(p.name) + '</b><span>since ' + fd(p.date) + '</span><span class="' + cls(p.ret) + '">' + pc(p.ret) + '</span><span>vs ' + (p.bench_label || 'benchmark') + ' ' + pc(p.bench) + '</span></div>';
    }).join('');
    var rows = all.slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : b.edge - a.edge; }).map(function (x) {
      return '<tr><td>' + fd(x.date) + '</td><td><span class="side ' + x.side + '">' + (x.side === 'cut' ? 'Cut' : 'Add') + '</span> <b>' + esc(x.sym) + '</b> <small>' + esc(x.what) + '</small></td><td class="' + cls(x.ret) + '">' + pc(x.ret) + '</td><td>' + pc(x.spx) + '</td><td class="' + cls(x.edge) + '"><b>' + pc(x.edge) + '</b></td></tr>';
    }).join('');
    var R = (C.reviews || [])[C.reviews.length - 1];
    var rev = R ? '<div class="an-rev"><span class="k">Monthly review · ' + fd(R.date) + '</span><p>' + esc(R.score) + '</p><div class="cols"><div><h4>What we learned</h4><ul>' + R.learned.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div><div><h4>What we changed</h4><ul>' + R.changed.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></div></div>' : '';
    return '<h3>Are our calls working?</h3><p class="an-sub">Every call is dated and scored from that day&rsquo;s price, against the S&amp;P 500. A cut scores well when the stock falls behind. Calls are never edited after the fact.</p>' +
      '<div class="an-sc"><div><span>Add calls</span><b class="' + cls(aE) + '">' + pc(aE) + '</b><small>average vs S&amp;P, ' + adds.length + ' calls</small></div><div><span>Cut calls</span><b class="' + cls(cE) + '">' + pc(cE) + '</b><small>average vs S&amp;P, ' + cuts.length + ' calls</small></div><div><span>Calls ahead of the S&amp;P</span><b>' + hits + ' of ' + t.length + '</b><small>' + (fresh.length ? fresh.length + ' newer calls not scored yet' : 'so far') + '</small></div></div>' +
      ports + rev +
      '<details class="an-more"><summary>Every call, scored</summary><div class="an-tw"><table class="an-t"><thead><tr><th>Made</th><th>Call</th><th>Since</th><th>S&amp;P</th><th>Edge</th></tr></thead><tbody>' + rows + '</tbody></table></div></details>';
  }
  function winners(V, L) {
    var W = V.winners;
    return '<h3>Finding 2027&rsquo;s big winners early</h3><p class="an-sub">' + esc(W.intro) + '</p><div class="an-pat">' + W.patterns.map(function (p) {
      return '<div><b>' + esc(p.name) + '</b><small>' + esc(p.ex) + '</small><p><span class="k">Early sign</span>' + esc(p.signal) + '</p><p><span class="k">Watch out</span>' + esc(p.caution) + '</p><p class="etf"><span class="k">ETF route</span>' + esc(p.etf) + '</p></div>';
    }).join('') + '</div><p class="an-how">' + esc(W.how) + '</p>' + screen(L, true);
  }
  function screen(L, turning) {
    var E = L.etf, list = Object.keys(E).map(function (k) { return [k, E[k]]; });
    if (turning) list = list.filter(function (x) { return x[1].off <= -8 && x[1].m1 > 0 && ['TLT', 'IEF', 'SHY', 'MBB', 'TIP', 'HYG', 'LQD'].indexOf(x[0]) < 0; }).sort(function (a, b) { return b[1].m1 - a[1].m1; });
    var head = turning ? '<h4>Turning up from a fall (live)</h4><p class="an-sub">Funds at least 8% below their high whose last month was positive. A shortlist to research, not a buy list.</p>' : '';
    return head + '<div class="an-tw"><table class="an-t an-s"><thead><tr><th data-k="n">Fund</th><th data-k="m1">1 mo</th><th data-k="m3">3 mo</th><th data-k="ytd">2026</th><th data-k="off">Off high</th><th data-k="up">200-day</th></tr></thead><tbody>' +
      list.map(function (x) { var e = x[1]; return '<tr><td><b>' + esc(x[0]) + '</b> <small>' + esc(e.n) + '</small></td><td class="' + cls(e.m1) + '">' + pc(e.m1) + '</td><td class="' + cls(e.m3) + '">' + pc(e.m3) + '</td><td class="' + cls(e.ytd) + '">' + pc(e.ytd) + '</td><td>' + pc(e.off) + '</td><td class="' + (e.v200 > 0 ? 'up' : 'dn') + '">' + (e.v200 > 0 ? 'Above' : 'Below') + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function allStocks(L, N) {
    var nm = {}; (N || []).forEach(function (r) { nm[r[0]] = r; });
    var list = Object.keys(L.stocks).map(function (k) { return [k, L.stocks[k]]; }).sort(function (a, b) { return b[1].ytd - a[1].ytd; });
    return '<details class="an-more an-all"><summary>Every S&amp;P 500 stock, live prices (' + list.length + ')</summary><input type="search" class="an-find" placeholder="Find a ticker, name or sector" aria-label="Find a stock"><div class="an-tw"><table class="an-t an-s"><thead><tr><th>Stock</th><th>1 mo</th><th>3 mo</th><th>2026</th><th>Off high</th><th>200-day</th></tr></thead><tbody>' +
      list.map(function (x) { var e = x[1], r = nm[x[0]] || []; return '<tr data-q="' + esc((x[0] + ' ' + (r[1] || '') + ' ' + (r[2] || '')).toLowerCase()) + '"><td><b>' + esc(x[0]) + '</b> <small>' + esc(r[1] || '') + '</small></td><td class="' + cls(e.m1) + '">' + pc(e.m1) + '</td><td class="' + cls(e.m3) + '">' + pc(e.m3) + '</td><td class="' + cls(e.ytd) + '">' + pc(e.ytd) + '</td><td>' + pc(e.off) + '</td><td class="' + (e.v200 > 0 ? 'up' : 'dn') + '">' + (e.v200 > 0 ? 'Above' : 'Below') + '</td></tr>'; }).join('') + '</tbody></table></div></details>';
  }
  function scen(V) {
    return '<h3>What would change the plan</h3><div class="an-scn">' + V.scenarios.map(function (s) { return '<div><span class="k">' + esc(s.odds) + '</span><b>If ' + esc(s.if.charAt(0).toLowerCase() + s.if.slice(1)) + '</b><p>' + esc(s.then) + '</p></div>'; }).join('') + '</div><p class="an-watch"><b>Watch next:</b> ' + V.watch.map(esc).join(' · ') + '</p>';
  }
  function model(L, C) {
    var P = C.portfolios[C.portfolios.length - 1], live = (L.portfolios || []).filter(function (p) { return p.id === P.id; })[0] || { legs: {} };
    var prev = C.portfolios.length > 1 ? C.portfolios[C.portfolios.length - 2].weights : {};
    var syms = Object.keys(P.weights), max = Math.max.apply(null, syms.map(function (s) { return P.weights[s]; }));
    var gone = Object.keys(prev).filter(function (s) { return !(s in P.weights); });
    return '<h3>Model portfolio · ' + fd(P.date) + '</h3><p class="an-sub">ETFs only. Each change is a dated call, scored below. Change from the previous model in grey.</p><div class="an-mp">' + syms.map(function (s) {
      var w = P.weights[s], o = prev[s] || 0, e = L.etf[s] || {}, d = w - o;
      return '<div><span class="t"><b>' + esc(s) + '</b> <small>' + esc(e.n || '') + '</small></span><span class="bar"><i style="width:' + (w / max * 100) + '%"></i></span><span class="w">' + w + '%</span><span class="d ' + (d > 0 ? 'up' : d < 0 ? 'dn' : '') + '">' + (d ? (d > 0 ? '+' : '\u2212') + Math.abs(d) : 'same') + '</span>' + (P.date >= L.date ? '<span>new</span>' : '<span class="' + cls(live.legs[s]) + '">' + pc(live.legs[s]) + ' since</span>') + '</div>';
    }).join('') + (gone.length ? '<div class="gone">Removed: ' + gone.map(function (s) { return '<b>' + esc(s) + '</b> (was ' + prev[s] + '%)'; }).join(', ') + '</div>' : '') + '</div>';
  }
  function thesis(V) {
    var T = V.thesis;
    return '<h3>Your idea: real assets AI depends on</h3><div class="an-th"><p class="q">&ldquo;' + esc(T.q) + '&rdquo;</p><p class="v"><b>Verdict:</b> ' + esc(T.verdict) + '</p><div class="cols"><div><h4>For</h4><ul>' + T.for.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div><div><h4>Against</h4><ul>' + T.against.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></div><p class="an-thhow">' + esc(T.how) + '</p></div>' +
      '<div class="an-q"><b>Is Japan (EWJ) still the top idea?</b><p>' + esc(V.ewj) + '</p></div>';
  }

  function sec(t, sub, id) { return '<h3>' + t + '</h3>' + (sub ? '<p class="an-sub">' + sub + '</p>' : '') + '<div id="' + id + '" class="md-box"></div>'; }
  function render(L, V, C, N, H, DR, LG) {
    var head = '<div class="an-hd"><div><span class="k">' + (VIEW === 'etf' && V.etf_headline ? 'ETF plan · prices ' + fd(L.date) : 'Act now · updated ' + fd(V.date)) + '</span><h2>' + esc(VIEW === 'etf' && V.etf_headline ? V.etf_headline : V.headline) + '</h2></div><span class="asof">Prices as of ' + fd(L.date) + ' close · ' + (window.MD_DATA ? 'updated each morning' : 'refresh automatically') + '</span></div>';
    var body = '';
    if (VIEW === 'lessons') body = '<div id="mdLessons" class="md-box"></div>'; else
    if (VIEW === 'spx') body = gauges(L) + sec('The whole market', 'All 500 stocks in 11 sectors, each split into 2\u20134 subgroups of companies that move for the same reasons. Pick a period.', 'mdMap') + sec('What actually moves a stock', '', 'mdLesson') + sec('Looking forward: where 2027 earnings come from', V.forward ? V.forward.intro : '', 'mdFwd') + stage(V, L) + act(V, L) + sec('Finding 2027\u2019s big winners early', V.winners.intro, 'mdCand') + screen(L, true) + score(L, C) + allStocks(L, N);
    else if (VIEW === 'downturn') body = gauges(L) + stage(V, L) + sec('Is the fall over?', '', 'mdIsLow') + sec('Where this decline sits', 'Every S&amp;P 500 decline of 10% or more since 1950, and today\u2019s.', 'mdCycle') + sec('Why this fall looked different', '', 'mdDiff') + sec('What worked in each stage of a decline', 'The big picture from the 8 declines since 2000, with this one alongside.', 'mdStage') + sec('The rebound: history vs this time', '', 'mdReb') + sec('This decline next to the big ones', '', 'mdPaths') + sec('Where the damage is', 'A broad bear market drags every sector down together; compare how far apart these are.', 'mdDmg') + sec('The long view: price, earnings and value', 'Why declines are dents, and what today\u2019s price assumes.', 'mdVal') + '<div id="mdEps"></div>' + scen(V) + sec('What to do now, across the whole portfolio', 'Every sleeve, not just the highlights: our stance, the funds, why, and what would change it.', 'mdSleeves') + score(L, C);
    else body = (window.MD_PORTFOLIO_URL ? '<p class="pf-link">Compare with what you actually hold: <a href="' + window.MD_PORTFOLIO_URL + '" target="_blank" rel="noopener">your ETF portfolio view \u2197</a> <small>(opens only for you)</small></p>' : '') + sec('2027 record: our plan against VOO', 'From the Dec 31, 2026 close. Every holding keeps a dated thesis; changes need evidence or a very large price move, and your approval.', 'mdRecord') + sec('The ten holdings', 'Largest first, grouped by job. Tap one for its thesis and the assumptions we are testing.', 'mdHold') + sec('Themes we passed on, and why', 'Every other theme we follow, scored the same way and tracked against VOO from Dec 31, so we can see what we missed.', 'mdCheck') + '<details class="an-more an-appx"><summary>Appendix: the fund universe, money flows and background</summary>' + sec('The whole fund universe', 'Every fund we follow, grouped, with our best ideas and what to avoid in each group.', 'mdEtf') + sec('Where money is rotating', 'Each fund\u2019s return relative to the S&amp;P 500: last 3 months across, last month up. Tap a group to hide it.', 'mdRot') + '<details class="an-more"><summary>Your question: will real assets AI depends on become the scarce thing?</summary>' + thesis(V) + '</details>' + '<details class="an-more"><summary>Every fund we follow, sortable</summary>' + screen(L, false) + '</details>' + '</details>';
    if (VIEW === 'lessons') head = '<div class="an-hd"><div><span class="k">Market Desk · updated ' + fd(V.date) + '</span><h2>Lessons and track record</h2></div><span class="asof">What we expected, what happened, and what we learned. Past entries are never edited.</span></div>';
    else if (VIEW !== 'etf') body = '<div id="mdStrip"></div>' + body;
    root.innerHTML = head + body + '<button type="button" id="anFull" class="an-full" aria-expanded="false"><b>Open the full dashboard</b><span>' + esc(root.getAttribute('data-full') || '') + '</span></button>';
    document.getElementById('anFull').addEventListener('click', function () { setFull(!full); if (full) document.getElementById('anFull').scrollIntoView({ behavior: 'smooth' }); });
    setFull(full);
    if (window.MD) window.MD.mount(root, L, V, C, N, H, DR, LG);
    var f = root.querySelector('.an-find');
    if (f) f.addEventListener('input', function () { var q = f.value.trim().toLowerCase(); root.querySelectorAll('.an-all tbody tr').forEach(function (r) { r.style.display = !q || r.getAttribute('data-q').indexOf(q) >= 0 ? '' : 'none'; }); });
    root.querySelectorAll('table.an-s').forEach(function (tb) {
      tb.querySelectorAll('th').forEach(function (th, i) {
        th.addEventListener('click', function () {
          var rows = Array.prototype.slice.call(tb.tBodies[0].rows), dir = th.getAttribute('data-dir') === 'd' ? 'a' : 'd';
          tb.querySelectorAll('th').forEach(function (x) { x.removeAttribute('data-dir'); }); th.setAttribute('data-dir', dir);
          var val = function (r) { var t = r.cells[i].textContent.replace('\u2212', '-'); var n = parseFloat(t); return i === 0 ? t : isNaN(n) ? (t === 'Above' ? 1 : 0) : n; };
          rows.sort(function (a, b) { var x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * (dir === 'd' ? -1 : 1); });
          rows.forEach(function (r) { tb.tBodies[0].appendChild(r); });
        });
      });
    });
  }
  document.body.classList.add('an-lean');
  Promise.all([get('live.json'), get('views.json'), get('calls.json'), get('spx_names.json').catch(function () { return null; }), VIEW === 'downturn' || VIEW === 'lessons' ? get('history.json').catch(function () { return null; }) : null, VIEW === 'spx' ? get('drivers.json').catch(function () { return null; }) : null, get('ledger.json').catch(function () { return null; })]).then(function (x) { render(x[0], x[1], x[2], x[3], x[4], x[5], x[6]); })
    .catch(function () { root.innerHTML = '<p class="an-sub">Could not load the latest data. Open the full dashboard below.</p><button type="button" id="anFull" class="an-full"><b>Open the full dashboard</b></button>'; document.getElementById('anFull').addEventListener('click', function () { setFull(!full); }); setFull(true); });
})();
