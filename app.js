(function(){
'use strict';
const C=Clade, $=s=>document.querySelector(s), main=$('#main'), tipEl=$('#tip');
const LV=window.LEVELS;
const SAVE='clade_v1'; let save={}; try{save=JSON.parse(localStorage.getItem(SAVE)||'{}')}catch(e){}
const persist=()=>{try{localStorage.setItem(SAVE,JSON.stringify(save))}catch(e){}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const NS='http://www.w3.org/2000/svg';
const hue=j=>`hsl(${(j*137.5)%360},58%,46%)`;
const DNA=['#3b8a5a','#3b6fa8','#c98a2b','#b04a5a'], MULTI=['#9aa79d','#2f6b45','#3b6fa8','#c98a2b','#b04a5a','#7b5aa6'];
function stateColor(data,j,s){ if(s<0) return '#e6dfcb'; const st=data.chars[j].states; if(st.length===4&&st[0]==='A') return DNA[s]; if(st.length===2) return s?'#2f6b45':'#d3dccf'; return MULTI[s%6]; }
function stateText(data,j,s){ if(s<0) return '?'; const st=data.chars[j].states; if(st.length===2&&!(st[0]==='A')) return s?'1':''; return st[s][0]; }
function tip(e,html){ if(!html){tipEl.style.display='none';return;} tipEl.innerHTML=html; tipEl.style.display='block'; const x=Math.min(innerWidth-270,e.clientX+12); tipEl.style.left=x+'px'; tipEl.style.top=(e.clientY+14)+'px'; }
// ---------- audio ----------
let AC=null; function snd(f,d,v,type){ try{ AC=AC||new (window.AudioContext||window.webkitAudioContext)(); const o=AC.createOscillator(),g=AC.createGain(); o.type=type||'sine'; o.frequency.value=f; g.gain.value=v||.05; g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+d); o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+d);}catch(e){} }
const sfx={drop:()=>snd(330,.12,.06,'triangle'),better:()=>{snd(523,.15,.05,'triangle');setTimeout(()=>snd(659,.18,.05,'triangle'),90)},worse:()=>snd(196,.18,.05,'sawtooth'),win:()=>[523,659,784,1046].forEach((f,i)=>setTimeout(()=>snd(f,.4,.06,'triangle'),i*110))};

// ---------- generic layout ----------
function layout(T,W,rowH,labelW){
  const pos=new Map(); let li=0; const x0=26, usable=W-x0-labelW;
  const H=n=>n.k?1+Math.max(...n.k.map(H)):0; const HR=H(T);
  (function f(n){ const h=H(n); let y; if(!n.k) y=14+(li++)*rowH+rowH/2-6; else {n.k.forEach(f); y=(pos.get(n.k[0].id).y+pos.get(n.k[n.k.length-1].id).y)/2;} pos.set(n.id,{x:x0+usable*(HR-h)/HR,y,h}); })(T);
  return {pos,height:14+li*rowH+10,x0,xL:x0+usable};
}
function lerpPos(a,b,t){ const o=new Map(); b.forEach((v,id)=>{const u=a.get(id)||v; o.set(id,{x:u.x+(v.x-u.x)*t,y:u.y+(v.y-u.y)*t,h:v.h});}); return o; }
function leafOrder(T){ return C.leaves(T); }

// ---------- tree svg ----------
// opts: data, an (analysis), hoverChar, hoverTaxon, support(maskFn), hint, interactive, ticks
function treeSvg(T,pos,lay,W,opts){
  const data=opts.data, an=opts.an; let s='';
  const P=id=>pos.get(id);
  const edgeCol='#6b4a2b';
  // edges
  (function f(n){ if(!n.k) return; const p=P(n.id); const ys=n.k.map(c=>P(c.id).y); s+=`<path d="M${p.x} ${Math.min(...ys)}V${Math.max(...ys)}" stroke="${edgeCol}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`; for(const c of n.k){ const q=P(c.id); s+=`<path d="M${p.x} ${q.y}H${q.x}" stroke="${edgeCol}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`; f(c);} })(T);
  const rp=P(T.id); s+=`<path d="M${rp.x-14} ${rp.y}H${rp.x}" stroke="${edgeCol}" stroke-width="2.4" stroke-linecap="round"/>`;
  // ticks
  if(an&&opts.ticks!==false){ (function f(n,par){ if(par&&an.edges[n.id]){ const ch=an.edges[n.id], p=P(par.id), q=P(n.id); const len=q.x-p.x-16; const sp=Math.min(11,len/(ch.length+.5)); const base=(p.x+q.x)/2-(ch.length-1)*sp/2; ch.forEach((e,i)=>{ const hom=an.steps[e.j]>an.min[e.j]; const dim=opts.hoverChar!=null&&opts.hoverChar!==e.j; const on=opts.hoverChar===e.j;
        s+=`<rect class="tk" data-j="${e.j}" data-f="${e.from}" data-t="${e.to}" x="${base+i*sp-2.5}" y="${q.y-(on?9:7)}" width="5" height="${on?18:14}" rx="1.5" fill="${hue(e.j)}" stroke="${hom?'#c0392b':'#fffdf7'}" stroke-width="${hom?2:1}" opacity="${dim?.18:1}"/>`; }); }
      if(n.k) n.k.forEach(c=>f(c,n)); })(T,null); }
  // support
  if(opts.support){ (function f(n){ if(n.k){ if(n!==T&&n.k&&C.size(n)>=2){ const m=opts.clade(n); const v=opts.support(m); if(v!=null){ const p=P(n.id); s+=`<text x="${p.x-4}" y="${p.y-9}" text-anchor="end" font-size="11" font-weight="700" fill="${v>=.7?'#2f6b45':v>=.5?'#a07a1a':'#9a9a8a'}">${Math.round(v*100)}</text>`; } } n.k.forEach(f);} })(T); }
  // hint
  if(opts.hint){ const a=P(opts.hint.x), b=P(opts.hint.y); if(a&&b){ const bx=b.x-8; s+=`<circle cx="${a.x}" cy="${a.y}" r="11" fill="none" stroke="#e08a00" stroke-width="3"><animate attributeName="r" values="9;14;9" dur="1.2s" repeatCount="indefinite"/></circle><path d="M${a.x} ${a.y}Q${(a.x+bx)/2} ${a.y-30} ${bx} ${b.y}" fill="none" stroke="#e08a00" stroke-width="2.5" stroke-dasharray="5 4"/><circle cx="${bx}" cy="${b.y}" r="8" fill="#e08a00"><animate attributeName="r" values="6;10;6" dur="1.2s" repeatCount="indefinite"/></circle>`; } }
  // nodes + labels
  const pr=new Set(opts.interactive?C.prunable(T):[]);
  (function f(n,par){ const p=P(n.id); const drag=pr.has(n.id);
    if(n.k){ n.k.forEach(c=>f(c,n)); s+=`<circle class="nd${drag?' dr':''}" data-id="${n.id}" cx="${p.x}" cy="${p.y}" r="${drag?6:4.5}" fill="${drag?'#f3efe3':'#6b4a2b'}" stroke="#6b4a2b" stroke-width="2" ${drag?'style="cursor:grab;touch-action:none"':''}/>`; if(drag) s+=`<circle class="hit" data-id="${n.id}" cx="${p.x}" cy="${p.y}" r="13" fill="transparent" style="cursor:grab;touch-action:none"/>`; }
    else { const og=n.t===0; const hov=opts.hoverTaxon===n.t; s+=`<g class="lf" data-t="${n.t}"><circle ${drag?`class="nd dr" data-id="${n.id}" style="cursor:grab;touch-action:none"`:''} cx="${p.x}" cy="${p.y}" r="${hov?6:4.5}" fill="${og?'#9aa79d':'#2f6b45'}" stroke="#fffdf7" stroke-width="1.5"/>${drag?`<circle class="hit" data-id="${n.id}" cx="${p.x+30}" cy="${p.y}" r="13" fill="transparent" style="cursor:grab;touch-action:none"/><circle class="hit" data-id="${n.id}" cx="${p.x}" cy="${p.y}" r="13" fill="transparent" style="cursor:grab;touch-action:none"/>`:''}<text x="${p.x+10}" y="${p.y+4.5}" font-size="14" ${og?'font-style="italic" fill="#6d776f"':`fill="#26302b" font-weight="${hov?700:500}"`}>${esc(data.names[n.t])}${og&&!/outgroup/i.test(data.names[n.t])?' (outgroup)':''}</text></g>`; }
  })(T,null);
  return s;
}

// ---------- the Board ----------
function Board(el,cfg){
  const data=cfg.data, M=C.masks(data), n=data.names.length;
  let par=cfg.par, rnd=C.rng(cfg.seed||1);
  let tree=cfg.start||C.randomTree(n,rnd), startTree=C.clone(tree), hist=[], pos=null, drag=null, hover={}, hint=null, hintUsed=false, an=null, boot=null, bootRun=null, anim=null, panel=null;
  let W=900;
  const stars=sc=>par==null?0:sc<=par?3:sc<=par+Math.max(1,Math.round(par*.05))?2:sc<=par+Math.max(3,Math.round(par*.16))?1:0;
  el.innerHTML=`<div class="status"><div><div class="lab">steps</div><div class="big" id="b-sc">–</div></div><div><div class="lab">${esc(cfg.parLabel||'par')}</div><div class="big" id="b-par" style="color:#6d776f">${par==null?'…':par}</div></div><div><div class="lab">consistency</div><div class="big" id="b-ci" style="font-size:24px;color:#6d776f">–</div></div><div id="b-st" class="stars" style="font-size:26px"></div></div>
  <div class="row" style="margin-bottom:6px"><button class="b ghost" id="b-undo">↶ Undo</button><button class="b ghost" id="b-reset">Restart</button><button class="b ghost" id="b-hint">💡 Hint</button><button class="b ghost" id="b-boot">Bootstrap</button>${cfg.cons?'<button class="b ghost" id="b-cons">Consensus</button>':''}${n<=9?'<button class="b ghost" id="b-land">Landscape</button>':''}${cfg.extra||''}<span id="b-prog" style="width:110px;display:none"><div class="bar"><i></i></div></span></div>
  <div class="msg" id="b-msg"></div>${cfg.first?'<div class="msg" style="background:#eaf3e6;border-radius:8px;padding:6px 10px;color:#26302b"><b>How to play:</b> drag a dot or a name onto another branch to move that group there. The score is the total number of ticks (changes). Get it down to the best possible.</div>':''}
  <div class="treewrap"><svg id="b-svg" xmlns="${NS}" style="display:block;width:100%;touch-action:pan-y"></svg></div>
  <div class="legend"><span><span class="sw" style="background:#2f6b45"></span>drag a dot (or a name) onto another branch</span><span>click a node dot to flip its children</span><span><span class="sw" style="background:#7a8;border:2px solid #c0392b;width:6px"></span>red-edged tick = this character changes more than it has to (homoplasy)</span></div>
  <div class="msg" id="b-hov" style="margin-top:8px">Hover a column of the matrix to follow that character through the tree.</div>
  <div class="mx" id="b-mx"></div><div id="b-panel"></div>`;
  const q=s=>el.querySelector(s), svg=q('#b-svg');
  const analyse=()=>{an=C.analyse(tree,data);};
  function sizeSvg(){ W=Math.max(520,Math.min(1100,el.clientWidth-8)); }
  function labelW(){ return Math.max(...data.names.map((x,i)=>x.length+(i===0?11:0)))*7.6+40; }
  function draw(overridePos,noTicks){
    sizeSvg(); const lay=layout(tree,W,Math.max(26,Math.min(34,520/n)),labelW());
    pos=lay.pos; svg.setAttribute('viewBox',`0 0 ${W} ${lay.height}`); svg.style.height=(lay.height*(svg.clientWidth||W)/W)+'px';
    const opts={data,an,hoverChar:hover.char,hoverTaxon:hover.taxon,hint,interactive:true,ticks:!noTicks};
    if(boot&&boot.reps){ opts.support=m=>(boot.cnt.get(m)||0)/boot.reps; opts.clade=nd=>maskOf(nd); }
    svg.innerHTML=treeSvg(tree,overridePos||pos,lay,W,opts)+(drag?dragSvg():'');
  }
  function maskOf(nd){ let m=0; C.leaves(nd).forEach(t=>m|=1<<t); return m; }
  function dragSvg(){ if(!drag.moved) return ''; let s=''; const a=pos.get(drag.id); for(const id of drag.targets){ const p=pos.get(id); const near=id===drag.near; s+=`<circle cx="${p.x-9}" cy="${p.y}" r="${near?9:5}" fill="${near?'#e08a00':'#fff'}" stroke="#e08a00" stroke-width="2.5"/>`; } s+=`<path d="M${a.x} ${a.y}L${drag.px} ${drag.py}" stroke="#e08a00" stroke-width="2.5" stroke-dasharray="4 4"/><circle cx="${drag.px}" cy="${drag.py}" r="7" fill="#e08a00" opacity=".8"/>`; return s; }
  function matrix(){
    const order=leafOrder(tree); let h='<table class="mx"><tr><th></th>'; data.chars.forEach((c,j)=>h+=`<th data-j="${j}">${j+1}</th>`); h+='</tr>';
    for(const t of order){ h+=`<tr data-t="${t}"${hover.taxon===t?' class="hl"':''}><td class="nm">${esc(data.names[t])}</td>`; data.chars.forEach((c,j)=>{ const s=data.m[t][j]; h+=`<td class="c cc${hover.char===j?' hl':''}" data-j="${j}" style="background:${stateColor(data,j,s)};${s<0?'color:#8a8470':''}">${stateText(data,j,s)}</td>`; }); h+='</tr>'; }
    h+='<tr class="stp"><td class="nm" style="font-size:11px;color:#6d776f">steps</td>'; data.chars.forEach((c,j)=>h+=`<td class="${an.steps[j]>an.min[j]?'bad':''}">${an.steps[j]}</td>`); h+='</tr></table>';
    q('#b-mx').innerHTML=h;
  }
  function status(){
    const sc=an.score; q('#b-sc').textContent=sc; q('#b-ci').textContent=an.ci.toFixed(2); const st=stars(sc);
    q('#b-sc').className='big'+(par!=null&&sc<=par?' good':''); q('#b-st').textContent=par==null?'':'★★★'.slice(0,st)+'☆☆☆'.slice(0,3-st);
    let m; if(par==null) m='Working out the best possible score…'; else if(sc<=par) m=`<b>That is the minimum.</b> No tree can explain this data in fewer than ${par} changes.`+(cfg.nMPT>1?` It is one of ${cfg.nMPT} equally good trees.`:''); else m=`${sc-par} step${sc-par>1?'s':''} more than the best known.`;
    if(!hintUsed||sc<=par) {} q('#b-msg').innerHTML=hint?hint.text:m;
    q('#b-undo').disabled=!hist.length; if(cfg.onScore) cfg.onScore(sc,st,hintUsed);
  }
  function refresh(noTicks){ analyse(); draw(null,noTicks); matrix(); status(); }
  function applyMove(x,y){ const before=an.score; const nt=C.spr(tree,x,y); const oldPos=pos; hist.push(tree); const oldTree=tree; tree=nt; hint=null; analyse(); sizeSvg();
    const lay=layout(tree,W,Math.max(26,Math.min(34,520/n)),labelW()); const np=lay.pos; const t0=performance.now(); anim=true;
    const step=now=>{ const t=Math.min(1,(now-t0)/380), e=t*t*(3-2*t); draw(lerpPos(oldPos,np,e),true); if(t<1) requestAnimationFrame(step); else { anim=false; refresh(); } };
    requestAnimationFrame(step);
    matrix(); status(); (an.score<before?sfx.better:an.score>before?sfx.worse:sfx.drop)();
  }
  q('#b-undo').onclick=()=>{ if(hist.length){ tree=hist.pop(); hint=null; refresh(); } };
  q('#b-reset').onclick=()=>{ hist.push(tree); tree=C.clone(startTree); hint=null; refresh(); };
  q('#b-hint').onclick=()=>{ const bm=C.bestMove(tree,M); hintUsed=true; if(!bm){ hint=null; q('#b-msg').innerHTML=an.score<=par?'You are at the best score already.':`<b>No single move improves this tree</b>, but it is not the best one (${an.score} vs ${par}). It is a local optimum: try moving a bigger group, or make a move that gets worse first.`; if(cfg.onScore) cfg.onScore(an.score,stars(an.score),true); return; } hint={x:bm.x,y:bm.y,text:`<b>Hint:</b> move the glowing group to the orange spot. That saves ${an.score-bm.score} step${an.score-bm.score>1?'s':''}.`}; refresh(); };
  // bootstrap
  q('#b-boot').onclick=()=>{ if(bootRun) return; const REPS=100; boot={cnt:new Map(),reps:0}; const pg=q('#b-prog'); pg.style.display='inline-block'; const br=C.rng(12345); let i=0;
    bootRun=setInterval(()=>{ for(let k=0;k<4&&i<REPS;k++,i++){ const T=C.bootstrapStep(data,M,br,3); for(const m of new Set(C.clades(T))) boot.cnt.set(m,(boot.cnt.get(m)||0)+1); boot.reps++; } pg.querySelector('i').style.width=(i/REPS*100)+'%'; draw(); if(i>=REPS){ clearInterval(bootRun); bootRun=null; pg.style.display='none'; q('#b-msg').innerHTML='<b>Bootstrap done.</b> Numbers on branches: the % of 100 resampled datasets (characters drawn with replacement) whose best tree also contains that group. Under 50 means the data barely support it.'; } },20); };
  const cb=q('#b-cons'); if(cb) cb.onclick=()=>{ const el2=q('#b-panel'); if(el2.dataset.k==='cons'){ el2.innerHTML='';el2.dataset.k='';return;} el2.dataset.k='cons'; const trees=cfg.mpts(); const cm=C.strictConsensus(trees,n); el2.innerHTML=`<div class="card" style="margin-top:10px"><h3>Strict consensus of ${trees.length} best tree${trees.length>1?'s':''}</h3><div class="msg">Only groups present in <i>every</i> best tree are drawn. Where the data cannot choose, the branches fan out together.</div><div class="treewrap"><svg id="cons-svg" xmlns="${NS}" style="display:block;width:100%"></svg></div></div>`; consensusDraw(q('#cons-svg'),cm,data,W); };
  const lb=q('#b-land'); if(lb) lb.onclick=()=>{ const el2=q('#b-panel'); if(el2.dataset.k==='land'){el2.innerHTML='';el2.dataset.k='';return;} el2.dataset.k='land'; el2.innerHTML='<div class="card" style="margin-top:10px">Counting every tree…</div>'; setTimeout(()=>{ const h=C.allScores(data); const ks=Object.keys(h).map(Number).sort((a,b)=>a-b); const tot=ks.reduce((a,k)=>a+h[k],0); const mx=Math.max(...ks.map(k=>h[k])); const cur=an.score;
    el2.innerHTML=`<div class="card" style="margin-top:10px"><h3>All ${tot.toLocaleString()} possible trees, by number of steps</h3><div class="msg">Your tree is the orange bar. ${h[ks[0]]} tree${h[ks[0]]>1?'s':''} reach the minimum of ${ks[0]}; ${(100*ks.filter(k=>k<=cur).reduce((a,k)=>a+h[k],0)/tot).toFixed(1)}% of all trees are as good as yours or better.</div><svg viewBox="0 0 700 150" style="width:100%;max-width:700px">${ks.map((k,i)=>{ const w=680/ks.length; const hh=Math.max(1,120*h[k]/mx); return `<rect x="${10+i*w}" y="${125-hh}" width="${Math.max(1,w-1)}" height="${hh}" fill="${k===cur?'#e08a00':k===ks[0]?'#2f6b45':'#b9c4b6'}"/>`; }).join('')}<text x="10" y="145" font-size="11" fill="#6d776f">${ks[0]}</text><text x="690" y="145" font-size="11" text-anchor="end" fill="#6d776f">${ks[ks.length-1]} steps</text></svg></div>`; },30); };
  // events: hover matrix
  el.addEventListener('mouseover',e=>{ const th=e.target.closest('th[data-j],td.cc'); if(th&&th.dataset.j!=null){ const j=+th.dataset.j; if(hover.char!==j){ hover.char=j; q('#b-hov').innerHTML=`<b>Character ${j+1}: ${esc(data.chars[j].name)}</b> — ${an.steps[j]} change${an.steps[j]===1?'':'s'}${an.steps[j]>an.min[j]?` (at least ${an.min[j]} needed: <span style="color:#c0392b">homoplasy</span>)`:''}`; if(!anim) draw(); matrixHl(); } }
    const tr=e.target.closest('tr[data-t]'); const lf=e.target.closest('g.lf'); const t=tr?+tr.dataset.t:lf?+lf.dataset.t:null; if(t!==(hover.taxon==null?null:hover.taxon)){ hover.taxon=t; if(!anim) draw(); matrixHl(); } });
  el.addEventListener('mouseleave',()=>{ hover={}; if(!anim) draw(); matrixHl(); q('#b-hov').innerHTML='Hover a column of the matrix to follow that character through the tree.'; });
  el.addEventListener('mousemove',e=>{ const tk=e.target.closest('rect.tk'); if(tk){ const j=+tk.dataset.j; tip(e,`<b>${esc(data.chars[j].name)}</b><br>${esc(data.chars[j].states[+tk.dataset.f])} → ${esc(data.chars[j].states[+tk.dataset.t])}<br>${an.steps[j]>an.min[j]?'changes '+an.steps[j]+'× (≥'+an.min[j]+' needed)':'a single change'}`); } else tip(e,null); });
  function matrixHl(){ el.querySelectorAll('table.mx tr[data-t]').forEach(r=>r.classList.toggle('hl',+r.dataset.t===hover.taxon)); el.querySelectorAll('table.mx th[data-j],table.mx td.cc').forEach(c=>c.classList.toggle('hl',+c.dataset.j===hover.char)); }
  // dragging
  const toSvg=e=>{ const r=svg.getBoundingClientRect(); const vb=svg.viewBox.baseVal; return {x:(e.clientX-r.left)*vb.width/r.width,y:(e.clientY-r.top)*vb.height/r.height}; };
  svg.addEventListener('pointerdown',e=>{ if(anim) return; const nd=e.target.closest('[data-id]'); if(!nd) return; const id=+nd.dataset.id; const p=toSvg(e); drag={id,sx:p.x,sy:p.y,moved:false,targets:[],near:null,px:p.x,py:p.y}; svg.setPointerCapture(e.pointerId); e.preventDefault(); });
  svg.addEventListener('pointermove',e=>{ if(!drag) return; const p=toSvg(e); drag.px=p.x; drag.py=p.y; if(!drag.moved&&Math.hypot(p.x-drag.sx,p.y-drag.sy)>6){ drag.moved=true; drag.targets=C.targets(tree,drag.id); hint=null; }
    if(drag.moved){ let best=null,bd=1e9; for(const id of drag.targets){ const t=pos.get(id); const d=Math.hypot(t.x-9-p.x,t.y-p.y); if(d<bd){bd=d;best=id;} } drag.near=bd<70?best:null; draw(); } });
  const endDrag=e=>{ if(!drag) return; const d=drag; drag=null; if(!d.moved){ // click: flip
      const nd=C.find(tree,d.id); if(nd&&nd.k){ hist.push(tree); tree=C.swap(tree,d.id); refresh(); sfx.drop(); } else draw(); return; }
    if(d.near!=null) applyMove(d.id,d.near); else draw(); };
  svg.addEventListener('pointerup',endDrag); svg.addEventListener('pointercancel',()=>{drag=null;draw();});
  window.addEventListener('resize',()=>{ if(el.isConnected&&!anim) draw(); });
  refresh();
  return {setPar(p,nm){ par=p; cfg.nMPT=nm; q('#b-par').textContent=p; status(); }, get tree(){return tree}, set tree(t){tree=t;refresh();}, get score(){return an.score}, data, q, stars, API:{move:(x,y)=>applyMove(x,y),get tree(){return tree},undo:()=>q('#b-undo').click(),refresh,get an(){return an},get M(){return M},get par(){return par},get pos(){return pos}}};
}

function consensusDraw(svg,masks,data,W){
  const n=data.names.length; const all=((1<<n)-1)&~1; // exclude outgroup bit 0
  let id=1; function build(m){ const inside=masks.filter(x=>x!==m&&(x&m)===x).sort((a,b)=>C.pc(b)-C.pc(a)); const kids=[]; let cov=0; for(const x of inside){ if(!(cov&x)){ kids.push(build(x)); cov|=x; } } for(let t=1;t<n;t++) if(((m>>t)&1)&&!((cov>>t)&1)) kids.push({id:id++,t,k:null}); kids.sort((a,b)=>minT(a)-minT(b)); return kids.length?{id:id++,t:-1,k:kids}:null; }
  function minT(nd){ return nd.k?Math.min(...nd.k.map(minT)):nd.t; }
  const tr={id:id++,t:-1,k:[{id:id++,t:0,k:null},build(all)]};
  const lw=Math.max(...data.names.map((x,i)=>x.length+(i===0?11:0)))*7.6+40; const lay=layout(tr,W,26,lw); svg.setAttribute('viewBox',`0 0 ${W} ${lay.height}`);
  svg.innerHTML=treeSvg(tr,lay.pos,lay,W,{data,an:null,interactive:false});
}

// ---------- screens ----------
let tab='build', cur=+(save.cur||0), board=null;
function solveLevel(l){ // par is baked
  return {par:l.par,nMPT:l.nMPT};
}
function levelList(){ return LV.map((l,i)=>{ const s=(save.stars||{})[l.id]||0; return `<button class="lvl${i===cur?' on':''}" data-i="${i}"><span><b>${i+1}. ${esc(l.title)}</b><br><small>${l.data.names.length} taxa · ${l.data.chars.length} chars</small></span><span class="st">${'★'.repeat(s)}${'☆'.repeat(3-s)}</span></button>`; }).join(''); }
function showBuild(){
  const l=LV[cur]; save.cur=cur; persist();
  main.innerHTML=`<div class="grid"><div class="lvls">${levelList()}</div><div><div class="card"><h2>${esc(l.title)}</h2><div style="color:#5b665e">${esc(l.blurb)}</div><div id="board" style="margin-top:8px"></div></div><div id="after"></div></div></div>`;
  main.querySelectorAll('.lvl').forEach(b=>b.onclick=()=>{ cur=+b.dataset.i; showBuild(); });
  const mp=()=>l.mpt.map(s=>C.parse(s,l.data.names));
  board=Board($('#board'),{data:l.data,par:l.par,nMPT:l.nMPT,seed:100+cur*17,parLabel:'best possible',cons:l.allowConsensus,first:cur===0,mpts:mp,onScore:(sc,st,hu)=>{
    const eff=hu?Math.min(st,2):st; const sv=save.stars=save.stars||{}; const was=sv[l.id]||0; if(eff>was){ sv[l.id]=eff; persist(); if(eff>=1) sfx.win(); main.querySelectorAll('.lvl')[cur].querySelector('.st').textContent='★'.repeat(eff)+'☆'.repeat(3-eff); }
    after(l,sc,st,hu); }});
  window.__clade=board.API;
}
function after(l,sc,st,hu){
  const el=$('#after'); if(!el) return; if(st<1){ el.innerHTML=''; return; }
  const eff=hu?Math.min(st,2):st; const nxt=cur<LV.length-1;
  const tr=C.parse(l.truth,l.data.names); const trs=l.truthScore;
  el.innerHTML=`<div class="card"><h2>${'★'.repeat(eff)}${'☆'.repeat(3-eff)} ${eff===3?'Most parsimonious.':'Good tree.'}</h2><p style="margin:4px 0">${esc(l.note)}</p>
  <p style="margin:4px 0"><span class="pill">${l.nMPT} best tree${l.nMPT>1?'s':''}</span><span class="pill">history tree: ${trs} steps</span>${trs>l.par?'<span class="tag">history needs more steps than the best tree</span>':''}</p>
  <div class="row"><button class="b alt" id="showtruth">Show the true history</button>${nxt?'<button class="b" id="nxt">Next level →</button>':''}</div><div id="truth"></div></div>`;
  $('#showtruth').onclick=()=>{ const d=$('#truth'); if(d.innerHTML){d.innerHTML='';return;} const an=C.analyse(tr,l.data); d.innerHTML=`<div class="msg">The tree this data was made on or is believed to follow (${trs} steps). Compare with yours.</div><div class="treewrap"><svg id="tsvg" xmlns="${NS}" style="display:block;width:100%"></svg></div>`; const sv=$('#tsvg'); const W=900; const lay=layout(tr,W,26,Math.max(...l.data.names.map((x,i)=>x.length+(i===0?11:0)))*7.6+40); sv.setAttribute('viewBox',`0 0 ${W} ${lay.height}`); sv.innerHTML=treeSvg(tr,lay.pos,lay,W,{data:l.data,an,interactive:false}); };
  const nb=$('#nxt'); if(nb) nb.onclick=()=>{ cur++; showBuild(); window.scrollTo(0,0); };
}

// ---------- Lab ----------
const SAMPLE=`# first row = outgroup. Characters: 0/1/2.. or DNA letters, ? = missing
Outgroup  AAGCTTAGCA
Alpha     AAGCTTAGCA
Beta      AAGCTCAGCA
Gamma     ATGCTCAGGA
Delta     ATGCTCAGGT
Epsilon   ATGATCAGGT`;
function parseMatrix(txt){
  const rows=[]; for(const line of txt.split(/\r?\n/)){ const t=line.trim(); if(!t||t[0]==='#') continue; const m=t.match(/^(.+?)\s+([^\s]+)$/); if(!m) throw new Error('Line needs a name and a string of states: '+t); rows.push([m[1].trim(),m[2]]); }
  if(rows.length<4) throw new Error('Need at least 4 taxa (the first is the outgroup).'); if(rows.length>14) throw new Error('Up to 14 taxa.');
  const L=rows[0][1].length; if(rows.some(r=>r[1].length!==L)) throw new Error('All rows need the same number of characters.'); if(L>80) throw new Error('Up to 80 characters.');
  const dna=rows.every(r=>/^[ACGTUN?\-]+$/i.test(r[1])); const chars=[]; const m=rows.map(()=>[]);
  for(let j=0;j<L;j++){ let states; if(dna){ states=['A','C','G','T']; chars.push({name:'site '+(j+1),states}); rows.forEach((r,i)=>{ const c=r[1][j].toUpperCase(); const k=c==='U'?3:'ACGT'.indexOf(c); m[i].push(k); }); }
    else { const set=[...new Set(rows.map(r=>r[1][j]).filter(c=>c!=='?'&&c!=='-'))].sort(); if(set.length>6) throw new Error('Character '+(j+1)+' has too many states'); chars.push({name:'character '+(j+1),states:set.length<2?['0','1']:set}); rows.forEach((r,i)=>{ const c=r[1][j]; m[i].push(c==='?'||c==='-'?-1:Math.max(0,set.indexOf(c))); }); } }
  return {names:rows.map(r=>r[0]),chars,m};
}
let labTxt=save.lab||SAMPLE, labBoard=null;
function showLab(){
  main.innerHTML=`<div class="card"><h2>Lab</h2><div style="color:#5b665e">Paste your own character matrix. First row is the outgroup. Use letters A C G T, or digits, with ? for missing. Up to 14 taxa.</div><textarea id="lt" spellcheck="false"></textarea><div class="row" style="margin-top:6px"><button class="b" id="go">Load into the board</button><span style="color:#6d776f;font-size:13px">or start from:</span>${LV.map((l,i)=>`<button class="b ghost" data-p="${i}">${esc(l.title)}</button>`).join('')}</div><div class="msg" id="lerr" style="color:#c0392b"></div></div><div class="card" id="labcard" style="display:none"><h2 id="lh">Your tree</h2><div id="board"></div><div class="row" style="margin-top:8px"><button class="b alt" id="auto">Find the best tree for me</button></div></div>`;
  $('#lt').value=labTxt;
  const load=txt=>{ $('#lerr').textContent=''; let data; try{ data=parseMatrix(txt); }catch(e){ $('#lerr').textContent=e.message; return; } labTxt=txt; save.lab=txt; persist(); $('#labcard').style.display='block';
    labBoard=Board($('#board'),{data,par:null,seed:5,parLabel:'best found',cons:data.names.length<=11,mpts:()=>C.exact(data).trees}); window.__clade=labBoard.API;
    setTimeout(()=>{ let r; const n=data.names.length; try{ r=C.exact(data,{limit:n<=10?3e6:6e5}); }catch(e){ r=null; } if(r&&r.trees.length) labBoard.setPar(r.score,r.trees.length); else { const h=C.heuristic(data,40,C.rng(3)); labBoard.setPar(h.score,1); $('#lh').textContent='Your tree (best found by search; exact proof too slow)'; } },30);
    $('#auto').onclick=()=>{ const h=C.heuristic(data,30,C.rng(Date.now()&0xffff)); labBoard.tree=h.tree; }; };
  $('#go').onclick=()=>load($('#lt').value);
  main.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{ const d=LV[+b.dataset.p].data; const dna=d.chars[0].states.length===4&&d.chars[0].states[0]==='A'; const txt=d.names.map((nm,i)=>nm.padEnd(12)+d.m[i].map((s,j)=>s<0?'?':dna?'ACGT'[s]:s).join('')).join('\n'); $('#lt').value=txt; load(txt); });
  load(labTxt);
}

// ---------- Learn ----------
function showLearn(){
  main.innerHTML=`<div class="card learn"><h2>How Clade works</h2>
  <h3>The idea</h3><p>Living things inherit their features from ancestors. If two animals share a rare feature, the simplest explanation is a recent common ancestor that already had it. <b>Parsimony</b> turns that into a score: the best family tree is the one that needs the fewest evolutionary changes in total.</p>
  <h3>Counting steps</h3><p>The little ticks on the branches are changes. For each character the game runs <i>Fitch's algorithm</i>: working up from the tips, if two sister groups can share a state they do, otherwise one change is needed. The total over all characters is the score. A character that only ever needed to change as often as it has states minus one is clean. A character that changes more is <b>homoplasy</b>: independent invention, reversal, or noise. Those ticks get a red edge.</p>
  <h3>Moving branches</h3><p>You build by dragging a branch to a different place (a move called <i>subtree pruning and regrafting</i>). It is the same move real programs use to hunt through the enormous space of trees: for 13 taxa there are over 13 billion. If no single move improves a tree you are at a <b>local optimum</b>, which is not always the best tree. The Hint button will tell you when that happens.</p>
  <h3>Ties and consensus</h3><p>Sometimes several trees have exactly the same minimum score. The <b>strict consensus</b> keeps the groups that appear in every best tree and lets the rest fan out. Missing data (fossils with few preserved characters) is the usual cause.</p>
  <h3>Bootstrap</h3><p>How sure should you be of a group? The bootstrap draws characters with replacement to make a new pseudo-dataset the same size, finds its best tree, and repeats 100 times. The number on a branch is the percentage of those trees that contain that group. Under about 70 is weak.</p>
  <h3>When parsimony is wrong</h3><p>In the <i>Felsenstein zone</i> two unrelated lineages evolve fast. By chance they gain the same changes, and parsimony counts those coincidences as kinship, and gets more confident the more data it has. Methods that model the rate of change can avoid it. The best-scoring tree is the simplest story, not always the true one: after finishing a level, show the true history and compare.</p>
  <h3>Tips</h3><p>Rows of the matrix follow the tree order, so a good tree makes the matrix fall into clean blocks. Click a node dot to flip its two children (it changes nothing about the tree, only how it is drawn). Hover a matrix column to follow one character.</p></div>`;
}

// ---------- tabs ----------
function go(t){ tab=t; document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===t)); (t==='build'?showBuild:t==='lab'?showLab:showLearn)(); }
document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>go(b.dataset.t));
go('build');
})();
