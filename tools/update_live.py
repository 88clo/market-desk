"""Daily market snapshot for the three dashboards.

Writes data/live.json: per-symbol returns and trend stats for every S&P 500 stock and a
broad ETF universe, market gauges (drawdown, value vs growth, breadth), and the running
performance of every dated call in data/calls.json. Run after the US close.
"""
import json, os, sys, time, datetime as dt, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor

NY = dt.timezone(dt.timedelta(hours=-5))
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

ETF = {
 # broad and style
 'SPY': 'S&P 500', 'VOO': 'S&P 500 (Vanguard)', 'RSP': 'S&P 500 equal weight', 'QQQ': 'Nasdaq 100', 'IWM': 'Small caps', 'MDY': 'Mid caps',
 'IVE': 'S&P 500 value', 'IVW': 'S&P 500 growth', 'MTUM': 'Momentum', 'QUAL': 'Quality', 'USMV': 'Low volatility',
 # sectors
 'XLK': 'Tech', 'XLF': 'Financials', 'XLV': 'Health care', 'XLE': 'Energy', 'XLI': 'Industrials',
 'XLY': 'Consumer discretionary', 'XLP': 'Consumer staples', 'XLU': 'Utilities', 'XLB': 'Materials',
 'XLRE': 'Real estate', 'XLC': 'Communications',
 # industries and themes
 'SMH': 'Chips', 'IGV': 'Software', 'XBI': 'Biotech (small)', 'IBB': 'Biotech (large)', 'IHI': 'Medical devices',
 'ITA': 'Aerospace & defense', 'PAVE': 'US infrastructure', 'GRID': 'Power grid', 'IFRA': 'Infrastructure (US)',
 'IYT': 'Transports', 'KRE': 'Regional banks', 'ITB': 'Homebuilders', 'XME': 'Metals & mining',
 'COPX': 'Copper miners', 'URA': 'Uranium', 'NLR': 'Nuclear power', 'GDX': 'Gold miners',
 'TOLZ': 'Global infrastructure', 'MLPX': 'Pipelines', 'VNQ': 'REITs', 'SRVR': 'Data-center & tower REITs',
 'XAR': 'Aerospace (equal weight)', 'BOTZ': 'Robotics & AI', 'CIBR': 'Cybersecurity',
 'SOXX': 'Chips (iShares)', 'WTAI': 'AI & innovation', 'AIQ': 'AI & tech', 'SKYY': 'Cloud computing', 'QTUM': 'Quantum & AI',
 'DTCR': 'Data centers & towers', 'SHLD': 'Defense tech', 'UFO': 'Space', 'IYZ': 'Telecom & space', 'PHO': 'Water',
 # countries
 'EWJ': 'Japan', 'DXJ': 'Japan (yen-hedged)', 'EWJV': 'Japan value', 'EPOL': 'Poland', 'EWG': 'Germany', 'EWU': 'UK', 'EWZ': 'Brazil', 'INDA': 'India', 'MCHI': 'China', 'KWEB': 'China internet',
 'EWT': 'Taiwan', 'EWY': 'South Korea', 'FLKR': 'South Korea (low fee)', 'EWW': 'Mexico', 'EWC': 'Canada', 'VEA': 'Developed ex-US', 'VWO': 'Emerging markets',
 # real assets, bonds, diversifiers
 'GLD': 'Gold', 'SLV': 'Silver', 'USO': 'US oil', 'DBC': 'Commodities', 'CPER': 'Copper',
 'TLT': 'Long Treasuries', 'IEF': '7-10y Treasuries', 'SHY': 'Short Treasuries', 'TIP': 'TIPS', 'MBB': 'Mortgage bonds',
 'HYG': 'High-yield bonds', 'LQD': 'Corporate bonds', 'DBMF': 'Managed futures', 'IBIT': 'Bitcoin',
}
EXTRA = ['^VIX', '^TNX', '^GSPC']
GROUPS = [  # how the ETF page groups the universe, in order
 ('US market & style', 'SPY VOO RSP QQQ IWM MDY IVE IVW MTUM QUAL USMV'),
 ('US sectors', 'XLK XLC XLY XLF XLI XLB XLE XLU XLRE XLV XLP'),
 ('Industries & themes', 'SMH IGV CIBR BOTZ XBI IBB IHI ITA XAR PAVE GRID IFRA TOLZ IYT KRE ITB XME COPX URA NLR GDX MLPX VNQ SRVR SOXX WTAI AIQ SKYY QTUM DTCR SHLD UFO IYZ PHO'),
 ('Countries', 'VEA VWO EWJ DXJ EWJV EPOL EWG EWU EWC EWT EWY FLKR INDA MCHI KWEB EWW EWZ'),
 ('Real assets', 'GLD SLV CPER USO DBC IBIT'),
 ('Bonds & diversifiers', 'SHY IEF TLT TIP MBB LQD HYG DBMF'),
]
GROUP_OF = {s: g for g, ss in GROUPS for s in ss.split()}


def fetch(sym, rng='1y', tries=3):
    url = 'https://query1.finance.yahoo.com/v8/finance/chart/%s?range=%s&interval=1d' % (urllib.parse.quote(sym.replace('.', '-')), rng)
    for k in range(tries):
        try:
            r = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=30))
            r = r['chart']['result'][0]
            c = r['indicators']['quote'][0]['close']
            pts = [(dt.datetime.fromtimestamp(t, dt.timezone.utc).astimezone(NY).date().isoformat(), v)
                   for t, v in zip(r['timestamp'], c) if v is not None]
            last = r['meta'].get('regularMarketPrice')
            if last and pts:
                pts[-1] = (pts[-1][0], last)
            return pts
        except Exception as e:
            if k == tries - 1:
                print('fail', sym, e, file=sys.stderr)
            time.sleep(1 + k)
    return None


def stats(p):
    v = [x[1] for x in p]; d = [x[0] for x in p]; last = v[-1]
    def back(n):
        return v[-1 - n] if len(v) > n else v[0]
    def chg(a):
        return round((last / a - 1) * 100, 1) if a else None
    y0 = [x for x in p if x[0] < d[-1][:4] + '-01-01']
    ma50 = sum(v[-50:]) / min(50, len(v)); ma200 = sum(v[-200:]) / min(200, len(v))
    hi = max(v)
    return {'p': round(last, 2), 'w1': chg(back(5)), 'm1': chg(back(21)), 'm3': chg(back(63)), 'm6': chg(back(126)),
            'ytd': chg(y0[-1][1]) if y0 else None, 'y1': chg(v[0]),
            'off': round((last / hi - 1) * 100, 1), 'v200': round((last / ma200 - 1) * 100, 1),
            'up': 1 if last > ma200 and ma50 > ma200 else 0}


def _rel_series(ok, a, b, n):
    """n-trading-day returns of a minus b, in points, over the stored history (overlapping windows, step n//3)."""
    A = dict(ok[a]); B = dict(ok[b]); ds = [d for d, _ in ok[a] if d in B]
    return {ds[i]: ((A[ds[i]] / A[ds[i - n]]) - (B[ds[i]] / B[ds[i - n]])) * 100 for i in range(n, len(ds))}


def _sd(xs):
    xs = list(xs)
    if len(xs) < 4: return None
    m = sum(xs) / len(xs)
    return (sum((x - m) ** 2 for x in xs) / (len(xs) - 1)) ** 0.5


def _verdict(price, met, missed, n):
    f = met - missed
    if n < 10 and f >= 0 and price != 'behind':
        return 'Too early' if f == 0 else 'Early signs good'
    if price == 'ahead' and f >= 0: return 'Right direction'
    if price == 'behind' and f <= 0: return 'Wrong direction'
    if price == 'ahead' and f < 0: return 'Up, but thesis slipping'
    if price == 'behind' and f > 0: return 'Lagging, thesis intact'
    if f > 0: return 'Early signs good'
    if f < 0: return 'Thesis slipping'
    return 'Too early'


def book_record(ok, fetch, K, C):
    """The 2027 record: chain every dated plan from book_start, buy-and-hold within each, against VOO."""
    start = K.get('book_start')
    if not start: return None
    P = sorted([x for x in C['portfolios'] if x['date'] >= start], key=lambda x: x['date'])
    before = [x for x in C['portfolios'] if x['date'] <= start]
    if before and (not P or P[0]['date'] > start): P.insert(0, dict(before[-1], date=start))
    if not P: return None
    bm = K.get('bench', 'VOO')
    for X in P:
        for t in list(X['weights']) + [bm]:
            if t not in ok:
                h = fetch(t, '2y')
                if h: ok[t] = h
    def px(t, d):
        h = [x for x in ok.get(t, []) if x[0] <= d]
        return h[-1][1] if h else None
    today = ok[bm][-1][0]; segs = []; grow = 1.0; bgrow = 1.0
    for i, X in enumerate(P):
        a = X['date']; b = P[i + 1]['date'] if i + 1 < len(P) else today
        if b <= a and i + 1 < len(P): continue
        r = 0.0; tw = 0.0
        for t, w in X['weights'].items():
            p0, p1 = px(t, a), px(t, b)
            if p0 and p1: r += w * (p1 / p0); tw += w
        r = r / tw - 1 if tw else 0.0
        b0, b1 = px(bm, a), px(bm, b); br = b1 / b0 - 1 if b0 and b1 else 0.0
        grow *= 1 + r; bgrow *= 1 + br
        segs.append(dict(id=X['id'], frm=a, to=b, ret=round(r * 100, 2), bench=round(br * 100, 2)))
    return dict(start=start, today=today, started=today > start, ret=round((grow - 1) * 100, 2), bench=round((bgrow - 1) * 100, 2), rel=round((grow - bgrow) * 100, 2), segments=segs)


def _verdict4(price, met, missed):
    if price == 'noise' or met + missed == 0:
        return 'Too early'
    good = met > missed
    if price == 'ahead': return 'Right, for the right reasons' if good else 'Right, but lucky'
    return 'Wrong, though the thesis held' if good else 'Wrong'


def thesis_review(ok, fetch, K, C, V, bm, since, today):
    """Per-holding review against the frozen theses: return vs VOO since entry, assumptions met, a four-way verdict,
    and for each approved change whether it helped and whether it followed a big price move (a sign of chasing)."""
    path = os.path.join(ROOT, 'data', 'theses.json')
    if not os.path.exists(path): return None
    T = json.load(open(path)); P = C['portfolios'][-1]
    def gap_sd(t, n):
        return _sd(_rel_series(ok, t, bm, n).values()) if t in ok else None
    def days(a):
        return sum(1 for d, _ in ok[bm] if d > a)
    rows = []
    for s in sorted(P['weights'], key=lambda x: -P['weights'][x]):
        vs = T['holdings'].get(s) or []
        if s not in ok or not vs: continue
        entry = vs[0]['frm']; n = days(entry)
        rel = since(s, entry) - since(bm, entry) if n > 0 else 0.0
        sd = gap_sd(s, max(n, 3)); price = 'noise' if (sd is None or n < 3 or abs(rel) < sd) else ('ahead' if rel > 0 else 'behind')
        sps = [x for v in vs for x in (v['thesis'].get('signposts') or [])] + ((V['holdings'].get(s) or {}).get('signposts') or [])
        seen = {}; [seen.setdefault((x['what'], x['by']), x) for x in sps[::-1]]
        met = sum(1 for x in seen.values() if x['status'] == 'met'); missed = sum(1 for x in seen.values() if x['status'] == 'missed')
        pending = sum(1 for x in seen.values() if x['status'] == 'pending')
        per = []
        for v in vs:
            a, b = v['frm'], v['to'] or today
            r = (since(s, a) - since(s, b)) if False else None
            hs = [x for x in ok[s] if x[0] <= b]; h0 = [x for x in ok[s] if x[0] <= a]; m0 = [x for x in ok[bm] if x[0] <= a]; m1 = [x for x in ok[bm] if x[0] <= b]
            vr = ((hs[-1][1] / h0[-1][1]) - (m1[-1][1] / m0[-1][1])) * 100 if hs and h0 and m0 and m1 and b > a else 0.0
            per.append(dict(v=v['v'], frm=a, to=v['to'], trigger=v['trigger'], rel=round(vr, 1)))
        rows.append(dict(sym=s, w=P['weights'][s], entry=entry, rel=round(rel, 1), sd=round(sd, 1) if sd else None, price=price,
                         met=met, missed=missed, pending=pending, versions=len(vs), changes=len(vs) - 1, per=per, verdict=_verdict4(price, met, missed)))
    ch = []
    for c in T.get('changes', []):
        t, d = c['sym'], c['date']
        if t not in ok: continue
        h = [x for x in ok[t] if x[0] <= d]; m = [x for x in ok[bm] if x[0] <= d]
        move = None; chase = False
        if len(h) > 21 and len(m) > 21:
            move = ((h[-1][1] / h[-21][1]) - (m[-1][1] / m[-21][1])) * 100
            sd20 = gap_sd(t, 20); chase = bool(sd20 and abs(move) > 1.5 * sd20)
        before = [x for x in C['portfolios'] if x['date'] < d]; after = [x for x in C['portfolios'] if x['date'] >= d]
        helped = None
        if before and after and days(d) > 0:
            def pr(X):
                return sum(w / 100 * (1 + since(k, d) / 100) for k, w in X['weights'].items() if k in ok) - 1
            helped = round((pr(after[0]) - pr(before[-1])) * 100, 1)
        ch.append(dict(c, move=round(move, 1) if move is not None else None, chase=chase, helped=helped))
    y, m = int(today[:4]), int(today[5:7]); nxt = today if today[8:10] == '01' else ('%d-%02d-01' % (y + (m == 12), 1 if m == 12 else m + 1))
    return dict(rows=rows, changes=ch, next_review=nxt, n_changes=len(ch))


def checkpoints(ok, fetch):
    """Grade the growth model each month: price vs the benchmark beyond its own noise, plus dated signposts."""
    V = json.load(open(os.path.join(ROOT, 'data', 'views.json'))); C = json.load(open(os.path.join(ROOT, 'data', 'calls.json')))
    K = V.get('checkpoints')
    if not K: return None
    P = [x for x in C['portfolios'] if x['id'] == K['portfolio']][0]; bm = K['bench']
    for s in list(P['weights']) + [bm] + [t for sh in C.get('shadows', []) for t in sh['weights']]:
        if s not in ok or len(ok[s]) < 300:
            h = fetch(s, '2y')
            if h: ok[s] = h
    today = ok[bm][-1][0]
    n = sum(1 for d, _ in ok[bm] if d > P['date'])
    nxt = next((c for c in K['dates'] if c[0] >= today), K['dates'][-1])
    import datetime as _d
    bd = lambda a, b: sum(1 for k in range((_d.date.fromisoformat(b) - _d.date.fromisoformat(a)).days) if (_d.date.fromisoformat(a) + _d.timedelta(k + 1)).weekday() < 5)
    N = max(5, int(bd(P['date'], nxt[0]) * 0.96))
    def since(s, start):
        h = ok[s]; at = [x for x in h if x[0] <= start]
        return (h[-1][1] / at[-1][1] - 1) * 100
    def price_sig(rel, sd):
        if sd is None or n < 3: return 'noise'
        return 'ahead' if rel >= sd else 'behind' if rel <= -sd else 'noise'
    b0 = since(bm, P['date']); rows = []; win_n = {}; win_N = {}
    for s, w in sorted(P['weights'].items(), key=lambda x: -x[1]):
        if s not in ok: continue
        r = since(s, P['date']); rel = r - b0
        sn = _rel_series(ok, s, bm, max(n, 3)); sN = _rel_series(ok, s, bm, N); win_n[s] = sn; win_N[s] = sN
        sd = _sd(sn.values()); sdN = _sd(sN.values())
        sp = (V['holdings'].get(s) or {}).get('signposts', [])
        met = sum(1 for x in sp if x['status'] == 'met'); missed = sum(1 for x in sp if x['status'] == 'missed')
        due = sorted([x for x in sp if x['status'] == 'pending'], key=lambda x: x['by'])
        ps = price_sig(rel, sd)
        rows.append(dict(sym=s, w=w, ret=round(r, 1), rel=round(rel, 1), sd=round(sd, 1) if sd else None, band=round(sdN, 1) if sdN else None,
                         price=ps, met=met, missed=missed, pending=len(due), next=(due[0]['what'] + ' (by ' + due[0]['by'] + ')') if due else None,
                         overdue=sum(1 for x in due if x['by'] < today), verdict=_verdict(ps, met, missed, n)))
    def combo(series_by_sym, weights):
        common = set.intersection(*[set(v) for v in series_by_sym.values()]) if series_by_sym else set()
        tw = sum(weights.get(s, 0) for s in series_by_sym)
        return _sd(sum(series_by_sym[s][d] * weights[s] / tw for s in series_by_sym) for d in sorted(common))
    pr = sum(w / 100 * (1 + since(s, P['date']) / 100) for s, w in P['weights'].items() if s in ok)
    prel = (pr - 1) * 100 - b0
    psd = combo(win_n, P['weights']); psdN = combo(win_N, P['weights'])
    met = sum(x['met'] for x in rows); missed = sum(x['missed'] for x in rows)
    pp = price_sig(prel, psd)
    port = dict(ret=round((pr - 1) * 100, 1), bench=round(b0, 1), rel=round(prel, 1), sd=round(psd, 1) if psd else None, band=round(psdN, 1) if psdN else None,
                price=pp, met=met, missed=missed, verdict=_verdict(pp, met, missed, n))
    sh = []
    for X in C.get('shadows', []):
        if not all(s in ok for s in X['weights']): continue
        xr = sum(w / 100 * (1 + since(s, X['date']) / 100) for s, w in X['weights'].items())
        sh.append(dict(id=X['id'], name=X['name'], why=X['why'], ret=round((xr - 1) * 100, 1), vs_model=round((xr - pr) * 100, 1)))
    others = {}
    for r in V.get('scorecard', {}).get('rows', []):
        t = r['etf']
        if t in P['weights']: continue
        if t not in ok or len(ok[t]) < 300:
            h = fetch(t, '2y')
            if h: ok[t] = h
        if t in ok:
            rel = since(t, P['date']) - b0; sd = _sd(_rel_series(ok, t, bm, max(n, 3)).values())
            others[t] = dict(rel=round(rel, 1), price=price_sig(rel, sd))
    rec = book_record(ok, fetch, K, C)
    rev = thesis_review(ok, fetch, K, C, V, bm, since, today)
    out = dict(portfolio=P['id'], start=P['date'], bench=bm, today=today, days=n, next=nxt, next_days=N, port=port, rows=rows, shadows=sh, others=others, book=rec, review=rev)
    # Freeze a snapshot the first time each checkpoint date is reached, so grades can't be rewritten later.
    path = os.path.join(ROOT, 'data', 'checkpoints.json')
    snaps = json.load(open(path)) if os.path.exists(path) else []
    for d, lab in K['dates']:
        if today >= d and not any(x['date'] == d and x['portfolio'] == P['id'] for x in snaps):
            snaps.append(dict(date=d, label=lab, portfolio=P['id'], taken=today, book=rec, review=rev, port=port, rows=[{k: r[k] for k in ('sym', 'rel', 'price', 'met', 'missed', 'verdict')} for r in rows], shadows=sh))
    json.dump(snaps, open(path, 'w'), indent=1)
    return out


def main():
    D = json.load(open(os.path.join(ROOT, 'data', 'spx_names.json')))  # [[sym, name, sector], ...]
    stocks = [r[0] for r in D]
    syms = stocks + list(ETF) + EXTRA
    with ThreadPoolExecutor(8) as ex:
        hist = dict(zip(syms, ex.map(fetch, syms)))
    ok = {s: h for s, h in hist.items() if h and len(h) > 30}
    print('fetched', len(ok), 'of', len(syms))
    S = {s: stats(ok[s]) for s in stocks if s in ok}
    E = {s: dict(stats(ok[s]), n=ETF[s], g=GROUP_OF.get(s, 'Other')) for s in ETF if s in ok}
    spx = ok['^GSPC']; v = [x[1] for x in spx]
    hi = max(v); hi_d = spx[v.index(hi)][0]
    def rel(a, b, n):
        A, B = ok[a], ok[b]
        return round(((A[-1][1] / A[-1 - n][1]) / (B[-1][1] / B[-1 - n][1]) - 1) * 100, 1)
    breadth = round(sum(1 for s in S.values() if s['v200'] > 0) / len(S) * 100, 1)
    g = {
        'spx': {'last': round(v[-1], 2), 'date': spx[-1][0], 'high': round(hi, 2), 'high_date': hi_d, 'off': round((v[-1] / hi - 1) * 100, 1),
                'low_since_high': round(min(v[v.index(hi):]), 2), 'ytd': E.get('SPY', {}).get('ytd')},
        'value_vs_growth': {'m3': rel('IVE', 'IVW', 63), 'm6': rel('IVE', 'IVW', 126), 'ytd': round((E['IVE']['ytd'] or 0) - (E['IVW']['ytd'] or 0), 1)},
        'equal_vs_cap': {'m3': rel('RSP', 'SPY', 63), 'm6': rel('RSP', 'SPY', 126), 'ytd': round((E['RSP']['ytd'] or 0) - (E['SPY']['ytd'] or 0), 1)},
        'small_vs_large': {'m3': rel('IWM', 'SPY', 63)},
        'credit': {'m3': rel('HYG', 'IEF', 63)},
        'breadth200': breadth,
        'vix': round(ok['^VIX'][-1][1], 2) if '^VIX' in ok else None,
        'tnx': round(ok['^TNX'][-1][1], 3) if '^TNX' in ok else None,
    }
    # Track record: every dated call in calls.json, priced at its date and now.
    calls_path = os.path.join(ROOT, 'data', 'calls.json')
    track = []
    if os.path.exists(calls_path):
        need = {c['sym'] for c in json.load(open(calls_path))['calls']} - set(ok)
        with ThreadPoolExecutor(8) as ex:
            for s, h in zip(need, ex.map(lambda x: fetch(x, '2y'), need)):
                if h: ok[s] = h
        for c in json.load(open(calls_path))['calls']:
            h = ok.get(c['sym']); b = ok['^GSPC']
            if not h: continue
            at = [x for x in h if x[0] <= c['date']]; bt = [x for x in b if x[0] <= c['date']]
            if not at or not bt: continue
            r = (h[-1][1] / at[-1][1] - 1) * 100; m = (b[-1][1] / bt[-1][1] - 1) * 100
            track.append(dict(c, p0=round(at[-1][1], 2), p=round(h[-1][1], 2), ret=round(r, 1), spx=round(m, 1),
                              edge=round((r - m) * (1 if c.get('side', 'add') != 'cut' else -1), 1)))
    # Paper portfolios: value of $100 from their start date, against their benchmark.
    port = []
    if os.path.exists(calls_path):
        for P in json.load(open(calls_path)).get('portfolios', []):
            def grow(w):
                tot = 0
                for s, wt in w.items():
                    h = ok.get(s) or fetch(s, '2y')
                    if not h: return None
                    ok[s] = h; at = [x for x in h if x[0] <= P['date']]
                    if not at: return None
                    tot += wt / 100 * h[-1][1] / at[-1][1]
                return round((tot - 1) * 100, 2)
            pr = grow(P['weights']); br = grow(P['bench'])
            legs = {s: round((ok[s][-1][1] / [x for x in ok[s] if x[0] <= P['date']][-1][1] - 1) * 100, 1) for s in P['weights'] if s in ok}
            bl = ' / '.join(('%d%% %s' % (w, k)) if w != 100 else k for k, w in P['bench'].items())
            port.append(dict(id=P['id'], name=P['name'], date=P['date'], ret=pr, bench=br, bench_label=bl, legs=legs))
    chk = checkpoints(ok, fetch)
    history()
    out = {'asof': dt.datetime.now(NY).isoformat(timespec='minutes'), 'date': spx[-1][0], 'gauges': g,
           'etf': E, 'stocks': S, 'track': track, 'portfolios': port, 'checks': chk}
    json.dump(out, open(os.path.join(ROOT, 'data', 'live.json'), 'w'), separators=(',', ':'))
    print('wrote live.json', g['spx'], 'breadth', breadth, 'track', len(track))


def history():
    """data/history.json: every S&P 500 decline of 10%+ (closing basis) since 1950, the day-by-day
    path of the big ones since 2000 and of the current one, and the drawdown from the record since 2000."""
    url = 'https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?period1=-631152000&period2=9999999999&interval=1d'
    try:
        r = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60))['chart']['result'][0]
    except Exception as e:
        print('history fail', e, file=sys.stderr); return
    P = [(dt.datetime.fromtimestamp(t, dt.timezone.utc).astimezone(NY).date().isoformat(), v)
         for t, v in zip(r['timestamp'], r['indicators']['quote'][0]['close']) if v]
    if r['meta'].get('regularMarketPrice'):
        P[-1] = (P[-1][0], r['meta']['regularMarketPrice'])
    eps, pk, pi, cur = [], P[0][1], 0, None
    for i, (d, v) in enumerate(P):
        if v >= pk:
            if cur:
                cur['rec'] = d; cur['rec_days'] = i - cur['ti']; eps.append(cur); cur = None
            pk, pi = v, i
            continue
        dd = v / pk - 1
        if dd <= -0.10:
            if not cur:
                cur = {'peak': P[pi][0], 'pi': pi, 'depth': dd, 'trough': d, 'ti': i}
            if dd < cur['depth']:
                cur.update(depth=dd, trough=d, ti=i)
    if cur:
        cur['rec'] = None; eps.append(cur)
    out_eps, paths = [], []
    for e in eps:
        o = {'peak': e['peak'], 'trough': e['trough'], 'depth': round(e['depth'] * 100, 1), 'days': e['ti'] - e['pi'],
             'rec': e['rec'], 'rec_days': e.get('rec_days')}
        out_eps.append(o)
        if e['peak'] >= '2000' and (e['depth'] <= -0.15 or e['rec'] is None):
            base = P[e['pi']][1]; end = min(len(P), e['pi'] + 501)
            paths.append({'peak': e['peak'], 'depth': o['depth'], 'now': e['rec'] is None,
                          'dd': [round((P[j][1] / base - 1) * 100, 1) for j in range(e['pi'], end, 2)]})
    # Base rate for "fell 10-20%, then won back half the fall": how often did a new, lower low follow?
    reb = []
    for e in eps:
        lo, half = 0, None
        for j in range(e['pi'], e['ti'] + 1 if e['rec'] is None else len(P)):
            dd = P[j][1] / P[e['pi']][1] - 1
            if e['rec'] and P[j][0] >= e['rec']: break
            if dd < lo: lo = dd
            if lo <= -0.10 and lo > -0.20 and dd >= lo / 2:
                half = (P[j][0], round(lo * 100, 1)); break
        if half and e['rec'] is not None:  # finished declines only
            reb.append({'peak': e['peak'], 'first_low': half[1], 'final': round(e['depth'] * 100, 1), 'deeper': e['depth'] * 100 < half[1] - 0.05})
    uw, mx = [], 0
    for i, (d, v) in enumerate(P):
        mx = max(mx, v)
        if d >= '2000' and (i % 5 == 0 or i == len(P) - 1):
            uw.append([d, round((v / mx - 1) * 100, 1)])
    try:
        stg = stages(P, out_eps)
    except Exception as ex:
        print('stages fail', ex, file=sys.stderr); stg = None
    val = []
    try:  # Shiller's monthly price, earnings and CAPE (via the datasets/s-and-p-500 repo on GitHub)
        import csv, io
        raw = urllib.request.urlopen(urllib.request.Request('https://raw.githubusercontent.com/datasets/s-and-p-500/main/data/data.csv', headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read().decode()
        for row in csv.DictReader(io.StringIO(raw)):
            if row['Date'] >= '1950':
                val.append([row['Date'][:7], round(float(row['SP500']), 1), round(float(row['Earnings']), 2) if row['Earnings'] else None, round(float(row['PE10']), 1) if row['PE10'] else None])
    except Exception as ex:
        print('valuation fail', ex, file=sys.stderr)
    json.dump({'date': P[-1][0], 'episodes': out_eps, 'rebound': reb, 'stages': stg, 'val': val, 'ledger': score_ledger(P), 'periods': periods(), 'paths': paths, 'step': 2, 'underwater': uw},
              open(os.path.join(ROOT, 'data', 'history.json'), 'w'), separators=(',', ':'))
    print('history', len(out_eps), 'episodes,', len(paths), 'paths')


# What did each kind of investment do in each stage of the big declines since 2000?
STAGE_ASSETS = [
 ('US stocks', [('SPY', 'S&P 500'), ('RSP', 'S&P 500 equal weight'), ('QQQ', 'Nasdaq 100'), ('IWM', 'Small caps'), ('IVE', 'Value'), ('IVW', 'Growth')]),
 ('Sectors', [('XLK', 'Tech'), ('XLY', 'Consumer discretionary'), ('XLF', 'Financials'), ('XLI', 'Industrials'), ('XLB', 'Materials'), ('XLE', 'Energy'), ('XLV', 'Health care'), ('XLP', 'Consumer staples'), ('XLU', 'Utilities')]),
 ('Abroad', [('EFA', 'Developed ex-US'), ('EEM', 'Emerging markets')]),
 ('Safety', [('VUSTX', 'Long Treasuries'), ('VFITX', '5-10y Treasuries'), ('VFISX', 'Short Treasuries'), ('GC=F', 'Gold')]),
 ('Other', [('VNQ', 'REITs'), ('HYG', 'High-yield bonds'), ('DBC', 'Commodities')]),
]


def fetch_adj(sym):
    url = 'https://query1.finance.yahoo.com/v8/finance/chart/%s?period1=915148800&period2=9999999999&interval=1d' % urllib.parse.quote(sym)
    for k in range(3):
        try:
            r = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60))['chart']['result'][0]
            a = (r['indicators'].get('adjclose') or [{}])[0].get('adjclose') or r['indicators']['quote'][0]['close']
            return {dt.datetime.fromtimestamp(t, dt.timezone.utc).astimezone(NY).date().isoformat(): v for t, v in zip(r['timestamp'], a) if v}
        except Exception as e:
            time.sleep(1 + k)
    return {}


def stages(P, eps):
    """Returns per asset and stage: the return in each decline since 2000 (10%+), relative to the S&P 500 too.
    Stages: late rally (6 months before the record), the fall (record to low), the rebound (first 6 months
    after the low), and the rest of the way back to the record."""
    dates = [d for d, _ in P]; idx = {d: i for i, d in enumerate(dates)}
    E = [e for e in eps if e['peak'] >= '2000']
    def at(h, d):  # last price on or before d
        i = idx.get(d)
        while i is not None and i >= 0 and dates[i] not in h: i -= 1
        return h.get(dates[i]) if i is not None and i >= 0 else None
    syms = [s for _, g in STAGE_ASSETS for s, _ in g]
    with ThreadPoolExecutor(8) as ex:
        H = dict(zip(syms, ex.map(fetch_adj, syms)))
    out = {'groups': [[g, [[s, n] for s, n in a]] for g, a in STAGE_ASSETS], 'episodes': [], 'r': {}}
    for e in E:
        pi, ti = idx[e['peak']], idx[e['trough']]
        st = {'rally': (dates[max(0, pi - 126)], e['peak']), 'fall': (e['peak'], e['trough']),
              'rebound': (e['trough'], dates[min(len(dates) - 1, ti + 126)]) if e['rec'] or len(dates) - 1 - ti >= 126 else None,
              'rest': (dates[min(len(dates) - 1, ti + 126)], e['rec']) if e['rec'] and idx[e['rec']] > ti + 126 else None}
        if e['rec'] is None:  # the current decline: the fall so far, and the rebound so far
            st['rebound'] = (e['trough'], dates[-1]); st['rest'] = None
        out['episodes'].append({'peak': e['peak'], 'depth': e['depth'], 'now': e['rec'] is None,
                                'spans': {k: v for k, v in st.items() if v}})
        for s in syms:
            h = H.get(s) or {}
            for k, v in st.items():
                if not v: continue
                a, b = at(h, v[0]), at(h, v[1])
                first = min(h) if h else '9999'
                if a and b and first <= v[0]:
                    out['r'].setdefault(s, {}).setdefault(k, {})[e['peak']] = round((b / a - 1) * 100, 1)
    return out


def score_ledger(P):
    """Live progress of each open forecast in data/ledger.json that can be checked from prices."""
    try:
        L = json.load(open(os.path.join(ROOT, 'data', 'ledger.json')))
    except Exception:
        return {}
    px = dict(P); dates = [d for d, _ in P]; last_d, last = P[-1]
    out = {}
    for f in L.get('forecasts', []):
        c = f.get('check') or {}; t = c.get('type')
        try:
            if t == 'spx':
                chg = (last / c['start'] - 1) * 100
                d0, d1 = dt.date.fromisoformat(f['date']), dt.date.fromisoformat(f['resolve'])
                pace = c['target'] * min(1, max(0, (dt.date.fromisoformat(last_d) - d0).days / max(1, (d1 - d0).days)))
                out[f['id']] = {'now': round(chg, 1), 'text': 'S&P %s%.1f%% since %s; target %+.0f%% by %s (pace so far %+.1f%%)' % ('+' if chg >= 0 else '', chg, f['date'], c['target'], f['resolve'], pace), 'ok': chg >= pace}
            elif t == 'spx_floor':
                lo = min(v for d, v in P if d > f['date'])
                out[f['id']] = {'now': round(lo, 1), 'text': 'Lowest close since %s: %s (line %s)' % (f['date'], format(round(lo), ','), format(round(c['level']), ',')), 'ok': lo > c['level']}
            elif t == 'pair':
                ra, rb = [fetch_adj(x) for x in (c['a'], c['b'])]
                def chg(h):
                    a = h[max(k for k in h if k <= c['start_date'])]; b = h[max(h)]
                    return (b / a - 1) * 100
                da, db = chg(ra), chg(rb)
                out[f['id']] = {'now': round(da - db, 1), 'text': '%s %+.1f%% vs %s %+.1f%% since %s' % (c['a'], da, c['b'], db, c['start_date']), 'ok': da > db}
        except Exception as e:
            print('ledger check fail', f['id'], e, file=sys.stderr)
    return out


def fetch_monthly(sym):
    url = 'https://query1.finance.yahoo.com/v8/finance/chart/%s?period1=1512086400&period2=9999999999&interval=1mo' % urllib.parse.quote(sym)
    for k in range(3):
        try:
            r = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60))['chart']['result'][0]
            a = (r['indicators'].get('adjclose') or [{}])[0].get('adjclose') or r['indicators']['quote'][0]['close']
            out = {}
            for t, v in zip(r['timestamp'], a):
                if v: out[dt.datetime.fromtimestamp(t, dt.timezone.utc).date().isoformat()[:7]] = v  # YYYY-MM -> month-end value
            return out
        except Exception:
            time.sleep(1 + k)
    return {}


def periods():
    """What worked each quarter and year since 2023, with a noise filter.
    A move counts only if the fund beat or lagged the S&P 500 by at least 5 points AND by at least
    1.5 times that fund's own typical quarterly gap (its standard deviation since 2018). A surprise is a
    reversal: the gap changed sign and by at least 2 typical gaps from the previous period."""
    syms = list(ETF)
    with ThreadPoolExecutor(8) as ex:
        M = dict(zip(syms, ex.map(fetch_monthly, syms)))
    spy = M.get('SPY') or {}
    months = sorted(spy)
    if not months:
        return None
    now = months[-1]
    def ends(kind):
        out = []
        for m in months:
            y, mo = int(m[:4]), int(m[5:])
            if (kind == 'q' and mo in (3, 6, 9, 12)) or (kind == 'y' and mo == 12) or m == now:
                out.append(m)
        return sorted(set(out))
    def label(m, kind, prev):
        y, mo = int(m[:4]), int(m[5:])
        cur = dt.datetime.now(NY).date()
        partial = m == now and (cur.strftime('%Y-%m') == m or not ((kind == 'q' and mo in (3, 6, 9, 12)) or (kind == 'y' and mo == 12)))
        base = 'Q%d %d' % ((mo - 1) // 3 + 1, y) if kind == 'q' else str(y)
        return base + (' so far' if partial else '')
    res = {}
    for kind in ('q', 'y'):
        E_ = ends(kind)
        gaps = {}  # sym -> list of (end, gap)
        for i in range(1, len(E_)):
            a, b = E_[i - 1], E_[i]
            if not (spy.get(a) and spy.get(b)): continue
            sr = (spy[b] / spy[a] - 1) * 100
            for s in syms:
                h = M.get(s) or {}
                if s == 'SPY' or not (h.get(a) and h.get(b)): continue
                gaps.setdefault(s, []).append((b, (h[b] / h[a] - 1) * 100 - sr, (h[b] / h[a] - 1) * 100))
        def sd(xs):
            xs = [x for x in xs]; m = sum(xs) / len(xs)
            return (sum((x - m) ** 2 for x in xs) / max(1, len(xs) - 1)) ** 0.5
        sig = {s: max(2.0, sd([g for _, g, _ in v])) for s, v in gaps.items() if len(v) >= 6}
        rows = []
        for i in range(1, len(E_)):
            a, b = E_[i - 1], E_[i]
            if b < ('2023-03' if kind == 'q' else '2023-12') or not (spy.get(a) and spy.get(b)): continue
            sr = (spy[b] / spy[a] - 1) * 100
            items, prevgap = [], {}
            for s, v in gaps.items():
                d = dict((e, (g, r)) for e, g, r in v)
                if b in d and s in sig:
                    g, r = d[b]; items.append({'s': s, 'g': round(g, 1), 'r': round(r, 1), 'z': round(g / sig[s], 2)})
                    if a in d: prevgap[s] = d[a][0]
            sigs = [x for x in items if abs(x['g']) >= 5 and abs(x['z']) >= 1.5]
            worked = sorted([x for x in sigs if x['g'] > 0], key=lambda x: -x['g'])[:4]
            failed = sorted([x for x in sigs if x['g'] < 0], key=lambda x: x['g'])[:4]
            sur = []
            for x in items:
                if x['s'] in prevgap:
                    pg = prevgap[x['s']]; ch = x['g'] - pg
                    if pg * x['g'] < 0 and abs(ch) >= 2 * sig[x['s']] * 1.0 and abs(x['g']) >= 5:
                        sur.append({'s': x['s'], 'from': round(pg, 1), 'to': x['g'], 'z': round(ch / sig[x['s']], 1)})
            sur = sorted(sur, key=lambda x: -abs(x['z']))[:3]
            rows.append({'p': label(b, kind, a), 'end': b, 'spx': round(sr, 1), 'worked': worked, 'failed': failed, 'surprise': sur,
                         'noise': len([x for x in items if abs(x['g']) >= 5]) - len(sigs), 'n': len(items)})
        res[kind] = rows[::-1]
    return res


if __name__ == '__main__':
    main()
