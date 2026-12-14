#!/usr/bin/env python3
"""Retention rule for run folders under data/ (Cenk 2026-12-14: 30 days). Lists by default; deletes only with --apply.

Only folders whose name starts with YYYY-MM-DD in the run dirs below are touched. State files, approval records
(data/post-onay, data/yorum-onay, data/yanit-onay) and everything else stay.

  python3 scripts/prune-runs.py [--days 30] [--apply]
"""
import re
import shutil
import sys
from datetime import date, timedelta
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / 'data'
DIRS = ['post-taslak', 'rakip-takip/runs', 'yorum-takip', 'ertunc-takip/runs', 'atalay-takip/runs', 'geo-rapor/runs']


def old_runs(days: int, today: date) -> list[Path]:
    cut = today - timedelta(days=days)
    out = []
    for d in DIRS:
        for p in sorted((DATA / d).glob('*')):
            m = re.match(r'(\d{4})-(\d{2})-(\d{2})', p.name)
            if p.is_dir() and m and date(*map(int, m.groups())) < cut:
                out.append(p)
    return out


def self_test() -> None:
    import tempfile
    global DATA
    with tempfile.TemporaryDirectory() as td:
        DATA = Path(td)
        for n in ('2026-01-01_1000', '2026-12-10_1000', 'durum', '2026-01-02-x'):
            (DATA / 'yorum-takip' / n).mkdir(parents=True)
        (DATA / 'yorum-takip' / 'son-tam-okuma.json').write_text('{}')
        got = [p.name for p in old_runs(30, date(2026, 12, 14))]
        assert got == ['2026-01-01_1000', '2026-01-02-x'], got
    print('self-test ok')


if __name__ == '__main__':
    a = sys.argv[1:]
    if '--self-test' in a:
        self_test()
        sys.exit(0)
    days = int(a[a.index('--days') + 1]) if '--days' in a else 30
    runs = old_runs(days, date.today())
    size = sum(f.stat().st_size for p in runs for f in p.rglob('*') if f.is_file())
    print(f'{len(runs)} run folders older than {days} days, {size / 1e6:.1f} MB' + ('' if '--apply' in a else ' (list only, add --apply to delete)'))
    for p in runs:
        print(' ', p.relative_to(DATA))
        if '--apply' in a:
            shutil.rmtree(p)
