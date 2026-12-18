"""Mann-Whitney U test, h2 vs h3, on products-visible time per network x site.
Run: python3 lab1/measure/stats.py  (needs scipy)"""
import csv, statistics as st
from scipy.stats import mannwhitneyu
R = list(csv.DictReader(open('lab1/results/lab1.csv')))
print('| Network | Site | h2 median | h3 median | Change | p (Mann-Whitney) | Real difference (p < 0.05) |')
print('|---|---|---|---|---|---|---|')
for net in ['normal', 'slow', 'lossy', 'lossy5']:
    for s in ['mfe', 'mono']:
        a = [float(r['products_ms']) for r in R if r['network'] == net and r['site'] == s and r['mode'] == 'h2']
        b = [float(r['products_ms']) for r in R if r['network'] == net and r['site'] == s and r['mode'] == 'h3']
        p = mannwhitneyu(a, b).pvalue
        ma, mb = st.median(a), st.median(b)
        print(f'| {net} | {s} | {ma:.0f} | {mb:.0f} | {100*(mb-ma)/ma:+.1f}% | {p:.3f} | {"yes" if p < 0.05 else "no"} |')
