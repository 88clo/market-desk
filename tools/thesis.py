"""Living theses for the growth model, one record per holding.

  python3 tools/thesis.py init                # give every model holding a version 1 (from views.json), if it has none
  python3 tools/thesis.py change SYM "evidence" --trigger evidence|price [--date YYYY-MM-DD]
        Only after the owner approves. Snapshots the holding's current text in views.json as a new version,
        closes the previous version, and logs the change. Past versions are never edited.
"""
import datetime as dt, json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VP, TP = os.path.join(ROOT, 'data', 'views.json'), os.path.join(ROOT, 'data', 'theses.json')
KEYS = ('view', 'priced', 'case', 'bear', 'hurdle', 'wrong', 'why', 'signposts', 'mid')

def snap(h):
    return {k: json.loads(json.dumps(h.get(k))) for k in KEYS if h.get(k) is not None}

def main():
    V = json.load(open(VP)); T = json.load(open(TP)) if os.path.exists(TP) else {'holdings': {}, 'changes': []}
    P = json.load(open(os.path.join(ROOT, 'data', 'calls.json')))['portfolios'][-1]
    start = V['checkpoints'].get('book_start', P['date'])
    if sys.argv[1] == 'init':
        for s in P['weights']:
            if s not in T['holdings']:
                T['holdings'][s] = [dict(v=1, frm=max(start, P['date']), to=None, approved=dt.date.today().isoformat(), trigger='initial', evidence='Starting thesis for the 2027 record.', thesis=snap(V['holdings'][s]))]
    elif sys.argv[1] == 'change':
        s, ev = sys.argv[2], sys.argv[3]
        trig = sys.argv[sys.argv.index('--trigger') + 1] if '--trigger' in sys.argv else 'evidence'
        d = sys.argv[sys.argv.index('--date') + 1] if '--date' in sys.argv else dt.date.today().isoformat()
        assert trig in ('evidence', 'price', 'exit', 'entry'), 'trigger must be evidence, price, exit or entry'
        vs = T['holdings'].setdefault(s, [])
        if vs: vs[-1]['to'] = d
        if trig != 'exit':
            vs.append(dict(v=len(vs) + 1, frm=d, to=None, approved=d, trigger=trig, evidence=ev, thesis=snap(V['holdings'][s])))
        T['changes'].append(dict(date=d, sym=s, v=(len(vs) if trig != 'exit' else None), trigger=trig, evidence=ev))
    json.dump(T, open(TP, 'w'), indent=1, ensure_ascii=False)
    print('ok', {k: len(v) for k, v in T['holdings'].items()}, len(T['changes']), 'changes')

main()
