# Hero review (fresh context), 2026-12-03

Verdict: **fix**, 5 findings. How each was settled:

| # | Finding | Fix | Score |
|---|---------|-----|-------|
| 1 | Product too small to read beside the head | Split moved to 6/6 columns; product at `min(100%, 560px)`; the h1 dropped to `--text-display-s` (60px at 1440) so both fit | resolved |
| 2 | The product sat in a bezel (a frame drawn around it), not Dusk's glass | Frame removed; `.glass` surface with a lit edge (`::after`, `--glass-hi`) | resolved |
| 3 | Head and lede set over a busy part of the photograph | Scrim widened (radial 66% x 82% at 20% 64%, fog 86%); mobile gets a full fog veil | partial, then widened |
| 4 | No signature | The product is now a real capture of the Transactions screen: each plain answer above the raw UPI narration it came from | resolved |
| 5 | Wordmark lost at 375 | Restored ("R" mark plus "Recall") with a compact nav | resolved |

After the fixes, `sloplint --render --stage hero`: 0 FAIL.
