/* A.O.W.I v8.7.1 — offline engine */
(() => {
  const $ = (id)=>document.getElementById(id);
  const status = $('status'), out=$('out'), logs=$('logs'), snap=$('snapshot');

  const WINDOWS = [
    ['00:00','Asia Early'],['02:00','Asia Mid'],['04:00','Asia Late'],
    ['06:00','Pre‑London'],['08:05','London Open'],['08:20','London Open'],
    ['11:00','London Mid'],['12:50','EU Lunch'],['14:00','US Pre‑data'],
    ['15:05','US Data'],['15:20','US Data'],['16:50','London Close'],
    ['18:00','US Mid'],['20:00','US Late'],['22:50','Asia Pre‑open'],['23:50','Roll']
  ];

  function clamp(n,min,max){return Math.min(max,Math.max(min,n));}
  function fmt(n){ return Number(n).toFixed(2); }

  // Core model: compute a unique setup per window using anchor, atr, bias and posture.
  function buildSchedule(anchor, atr, bias, posture, spread, comm){
    const cost = spread + comm;
    const biasSign = bias==='long'? 1 : bias==='short' ? -1 : 0;
    const postureK = posture==='aggressive'? 1.15 : posture==='conservative'? 0.85 : 1.0;

    return WINDOWS.map((w, idx) => {
      // window factor provides uniqueness per time
      const f = postureK * (0.85 + (idx%5)*0.035 + (biasSign?0.03*biasSign:0));
      const band = atr * (0.28 + 0.06*(idx%3));         // ATR slice for the window
      // pick direction: if bias present, favour it, else alternate by window
      const dir = biasSign!==0 ? (biasSign>0?'LONG':'SHORT') : (idx%2? 'LONG':'SHORT');
      const sign = dir==='LONG' ? 1 : -1;

      // entry derived from anchor ± fraction of ATR; ensure a range
      const center = anchor - sign * (band*0.35 + (idx%4)*0.07*atr);
      const entryLo = center - 0.18*atr;
      const entryHi = center + 0.18*atr;

      // targets: staggered 0.35/0.55/0.8 of band; stop opposite 0.9 band
      const tp1 = center - sign * (0.35*band);
      const tp2 = center - sign * (0.55*band);
      const tp3 = center - sign * (0.80*band);
      const sl  = center + sign * (0.90*band);

      // mode: reversion if dir contra bias or session roll; otherwise continuation
      const reversionSessions = ['Pre‑London','London Close','Asia Pre‑open','Roll'];
      const mode = ( (biasSign=== 1 && dir==='SHORT') || (biasSign===-1 && dir==='LONG') || reversionSessions.includes(w[1]) )
                   ? 'reversion' : 'breakout/continuation';

      // score ~ posture + bias alignment + session weight (opens slightly higher)
      const sessionBoost = /Open|Data|Mid/.test(w[1]) ? 8 : /Close/.test(w[1]) ? 6 : 4;
      const align = (biasSign===0) ? 0 : ( (biasSign>0 && dir==='LONG') || (biasSign<0 && dir==='SHORT') ? 10 : -6 );
      const base = 55 + sessionBoost + align + (posture==='aggressive'?5:0) + (posture==='conservative'?-3:0);
      const score = clamp(Math.round(base), 45, 90);
      const prob  = Math.round(clamp( (score-50)/100*40, 18, 40)); // 18–40% band shown in screenshots

      // filter if tp1 improvement ≤ trade cost
      const tp1Edge = Math.abs(center - tp1);
      const viable = tp1Edge > cost;

      return {
        time:w[0], window:w[1], direction:dir, mode,
        entry:[fmt(entryLo), fmt(entryHi)],
        tp1:fmt(tp1), tp2:fmt(tp2), tp3:fmt(tp3), stop:fmt(sl),
        score, prob, viable
      };
    }).filter(row => row.viable);
  }

  function card(row){
    const dirClass = row.direction==='LONG' ? 'buy' : 'sell';
    return `<div class="card">
      <div class="row">
        <div class="badge ${dirClass}">${row.direction==='LONG'?'LONG • BUY':'SHORT • SELL'}</div>
        <div class="pill">${row.time} → ${row.window}</div>
        <div class="pill">Score ${row.score} • P≈${row.prob}%</div>
      </div>
      <div class="kv">
        <div>Entry</div><div><b>${row.entry[0]}</b> – <b>${row.entry[1]}</b></div>
        <div>TP1</div><div>${row.tp1}</div>
        <div>TP2</div><div>${row.tp2}</div>
        <div>TP3</div><div>${row.tp3}</div>
        <div class="stop">Stop</div><div class="stop">${row.stop}</div>
        <div>Mode</div><div>${row.mode}</div>
      </div>
    </div>`;
  }

  function table(rows){
    const head = `<table class="table">
      <thead><tr><th>Time</th><th>Window</th><th>Action</th><th>Entry</th><th>TP1</th><th>TP2</th><th>TP3</th><th>Stop</th><th>Score</th></tr></thead><tbody>`;
    const body = rows.map(r=>`<tr>
      <td>${r.time}</td><td>${r.window}</td>
      <td>${r.direction}</td>
      <td>${r.entry[0]} – ${r.entry[1]}</td>
      <td>${r.tp1}</td><td>${r.tp2}</td><td>${r.tp3}</td><td>${r.stop}</td>
      <td>${r.score} / ${r.prob}%</td>
    </tr>`).join('');
    return head+body+`</tbody></table>`;
  }

  function analyze(){
    try{
      status.className='status ok'; status.textContent='Working…';
      const anchor = parseFloat($('price').value);
      const atr    = parseFloat($('atr').value);
      const bias   = $('bias').value;
      const posture= $('posture').value;
      const spread = parseFloat($('spread').value||0);
      const comm   = parseFloat($('comm').value||0);
      if(!(isFinite(anchor)&&isFinite(atr))) throw new Error('Enter valid Price & ATR');

      const sched = buildSchedule(anchor, atr, bias, posture, spread, comm);
      const view  = $('view').value;
      out.innerHTML = view==='cards' ? sched.map(card).join('') : table(sched);

      snap.textContent = `From: Manual${$('shots').files.length?'+Screenshots':''}  • Anchor: ${anchor}  • ATR: ${atr}  • Posture: ${posture.toUpperCase()}  • Windows: ${sched.length}`;
      logs.textContent = `Schedule ready. Source: Manual. ${$('shots').files.length} screenshot(s) attached (OCR optional). Anchor=${anchor} ATR=${atr}`;
      status.textContent='Done';
    }catch(e){
      status.className='status err'; status.textContent='Error';
      logs.textContent = e.message;
    }
  }

  $('analyze').addEventListener('click', analyze);
  $('clear').addEventListener('click', ()=>{ out.innerHTML=''; snap.textContent='No run yet'; logs.textContent='Ready.'; });
  $('view').addEventListener('change', ()=>{ if(out.children.length) analyze(); });

  // PWA minimal
  if('serviceWorker' in navigator){ navigator.serviceWorker.register('./sw.js').catch(()=>{}); }
})();
