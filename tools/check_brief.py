"""Guard rails for the daily "Worth knowing" update (data/brief.json).

  python3 tools/check_brief.py plan    -> shows each section's note date and the 4 oldest (default picks)
  python3 tools/check_brief.py verify  -> compares with the last committed version; exits 1 if the rules are broken

Rules checked by verify: at most 4 notes changed; every changed note is dated today; every unchanged note is
byte-for-byte the same (date included); no section was dropped; each changed note has at least one source link.
"""
import datetime as dt, json, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATH = os.path.join(ROOT, 'data', 'brief.json')
MAX_CHANGED = 4


def today():
    return (dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=5)).date().isoformat()  # New York date


def committed():
    out = subprocess.run(['git', '-C', ROOT, 'show', 'HEAD:data/brief.json'], capture_output=True, text=True)
    if out.returncode:
        sys.exit('could not read the committed brief.json: ' + out.stderr.strip())
    return json.loads(out.stdout)


def plan():
    items = json.load(open(PATH))['items']
    rows = sorted(items, key=lambda i: (i.get('updated', ''), i['cat']))
    print('Sections by note date (oldest first):')
    for i in rows:
        print('  %-10s %-12s %s' % (i['cat'], i.get('updated', '?'), i['head']))
    picks = [i['cat'] for i in rows[:MAX_CHANGED]]
    print('\nDefault picks for today (%s): %s' % (today(), ', '.join(picks)))
    print('You may swap at most one for a section with truly major news. Change no other note.')


def verify():
    old, new = committed(), json.load(open(PATH))
    o = {i['cat']: i for i in old['items']}
    n = {i['cat']: i for i in new['items']}
    errs, changed = [], []
    for cat in o:
        if cat not in n:
            errs.append('section dropped: ' + cat)
    for cat, item in n.items():
        if cat in o and json.dumps(o[cat], sort_keys=True) == json.dumps(item, sort_keys=True):
            continue
        changed.append(cat)
        if item.get('updated') != today():
            errs.append('%s changed but is dated %s, not today (%s)' % (cat, item.get('updated'), today()))
        if not any(len(s) > 1 and str(s[1]).startswith('http') for s in item.get('src', [])):
            errs.append('%s has no source link' % cat)
    if len(changed) > MAX_CHANGED:
        errs.append('%d notes changed (%s); the limit is %d' % (len(changed), ', '.join(changed), MAX_CHANGED))
    if new.get('date') != today():
        errs.append('file date is %s, not today' % new.get('date'))
    print('Changed today: ' + (', '.join(changed) or 'none'))
    if errs:
        print('FAILED:\n  ' + '\n  '.join(errs)); sys.exit(1)
    print('OK')


if __name__ == '__main__':
    {'plan': plan, 'verify': verify}.get(sys.argv[1] if len(sys.argv) > 1 else '', lambda: sys.exit(__doc__))()
