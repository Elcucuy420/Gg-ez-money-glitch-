A.O.W.I Actions HUD • v8.7.1 Pro+
===================================
Drop this folder on GitHub Pages. Works fully offline with manual inputs.

What’s inside
-------------
- index.html  — the app
- aowi.css    — neon HUD theme
- aowi.js     — offline engine (no libs)
- sw.js       — tiny service worker (optional)
- manifest.json + icons — optional PWA support

How to use
----------
1) Open index.html on Pages.
2) Enter **Price** (anchor) and **ATR(14) H1**.
3) Choose H1 **Bias** and **Posture**.
4) (Optional) attach M5/M15/H1/H4 screenshots — OCR not required.
5) Click **Analyze**.
6) Toggle **View** between Cards/Table.

Design goal
-----------
- Each time window has a **unique** setup (no duplicates).
- Entries, targets, stops derive from anchor+ATR with session weighting.
- Auto-filters trades where TP1 improvement ≤ spread+commission.
