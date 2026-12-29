"""Enforce the view framework on the growth model. Exit 1 on any failure.

Every holding in the current model must have: priced, edge, why, vs, risk, add, trim,
and at least two signposts, with at least one still pending and due within 90 days.
Pending signposts past their date must be marked met or missed (overdue = failure).
"""
import datetime as dt, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = json.load(open(os.path.join(ROOT, 'data', 'views.json'))); C = json.load(open(os.path.join(ROOT, 'data', 'calls.json')))
today = dt.date.today().isoformat(); soon = (dt.date.today() + dt.timedelta(90)).isoformat()
P = C['portfolios'][-1]; bad = []
assert sum(P['weights'].values()) == 100, 'weights do not sum to 100'
BACK = re.compile(r'\b(rose|returned|gained|was up|best (performer|return))\b', re.I)
for s in P['weights']:
    h = V['holdings'].get(s)
    if not h: bad.append(s + ': no holding entry'); continue
    for k in ('priced', 'edge', 'why', 'vs', 'risk', 'add', 'trim'):
        if not h.get(k): bad.append('%s: missing %s' % (s, k))
    sp = h.get('signposts', [])
    if len(sp) < 2: bad.append(s + ': fewer than two signposts')
    if not any(x['status'] == 'pending' and today <= x['by'] <= soon for x in sp): bad.append(s + ': no signpost due in the next 90 days (stale view)')
    for x in sp:
        if x['status'] == 'pending' and x['by'] < today: bad.append('%s: overdue signpost "%s" (mark met or missed, with a note)' % (s, x['what']))
        if x['status'] in ('met', 'missed') and not x.get('note'): bad.append('%s: "%s" marked %s without a sourced note' % (s, x['what'], x['status']))
    if h.get('edge') and BACK.search(h['edge']) and not re.search(r'\b(expect|will|should|if|forecast|plan)', h['edge'], re.I):
        bad.append(s + ': edge argues only from the past')
print('\n'.join(bad) if bad else 'views ok: %d holdings, framework complete' % len(P['weights']))
sys.exit(1 if bad else 0)
