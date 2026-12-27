// generate levels.js: node tools/mk.js
const C=require('../core.js'); const fs=require('fs');
const BIN=['0','1'];
function binData(names, charDefs){ // charDefs: [name, string of 0/1/? per taxon]
  return {names, chars:charDefs.map(c=>({name:c[0],states:c[2]||['absent','present']})), m:names.map((_,i)=>charDefs.map(c=>c[1][i]==='?'?-1:+c[1][i]))};
}
// simulate DNA on newick with lengths
function sim(nw, names, nsites, seed, opt){
  const rnd=C.rng(seed); let i=0;
  function p(){ if(nw[i]==='('){i++;const a=p();i++;const b=p();i++;const len=bl();return {k:[a,b],len};} let j=i;while(!',():'.includes(nw[j]))j++;const nm=nw.slice(i,j);i=j;return {nm,len:bl()};}
  function bl(){ if(nw[i]===':'){i++;let j=i;while(j<nw.length&&!',()'.includes(nw[j]))j++;const v=parseFloat(nw.slice(i,j));i=j;return v;} return 0;}
  const T=p(); const rows={};
  const cols=[]; let guard=0;
  while(cols.length<nsites*4&&guard++<100000){
    const col={};
    (function f(n,s){ if(n.k){ for(const c of n.k){ let t=s; if(rnd()<0.75*(1-Math.exp(-4/3*c.len))){ t=(s+1+Math.floor(rnd()*3))%4; } f(c,t);} } else col[n.nm]=s; })(T,Math.floor(rnd()*4));
    const vals=names.map(n=>col[n]); if(new Set(vals).size>1) cols.push(vals);
  }
  // prefer informative sites but keep some
  const inf=cols.filter(c=>{const cnt={};c.forEach(v=>cnt[v]=(cnt[v]||0)+1);return Object.values(cnt).filter(x=>x>=2).length>=2;});
  const un=cols.filter(c=>!inf.includes(c));
  const pick=[];const nInf=Math.round(nsites*(opt&&opt.inf||0.7));
  pick.push(...inf.slice(0,nInf)); pick.push(...un.slice(0,nsites-pick.length)); pick.push(...inf.slice(nInf,nInf+nsites-pick.length));
  // shuffle order deterministic
  for(let a=pick.length-1;a>0;a--){const b=Math.floor(rnd()*(a+1));[pick[a],pick[b]]=[pick[b],pick[a]];}
  const st=['A','C','G','T'];
  return {names,chars:pick.map((_,j)=>({name:'site '+(j+1),states:st})),m:names.map((_,i)=>pick.map(c=>c[i]))};
}
function strip(nw){return nw.replace(/:[0-9.]+/g,'');}
const L=[];
function add(o){ L.push(o); }
// ---------- hand-made morphology ----------
const vNames=['Lamprey','Shark','Salmon','Frog','Lizard','Mouse'];
add({id:'backbones',title:'Backbones',blurb:'Six vertebrates, six traits. A warm-up: every trait is shared by a clean nested set of animals, so one tree explains everything.',
 data:binData(vNames,[['jaws','011111'],['paired fins/limbs','011111'],['bony skeleton','001111'],['limbs with digits','000111'],['amniotic egg','000011'],['hair','000001']]),
 truth:'(Lamprey,(Shark,(Salmon,(Frog,(Lizard,Mouse)))))', note:'Every character changes exactly once: consistency index 1.00. The tree is a nested set of groups, like Russian dolls.'});
const cN=['Trout','Frog','Lizard','Pigeon','Bat','Human','Cow','Dolphin'];
const base=[['amnion','00111111'],['hair & milk','00001111'],['three ear ossicles','00001111'],['diapsid skull openings','00110000'],['digits (tetrapod limb)','01111111'],['double-pulley ankle bone','00000011'],['wings (forelimb flight)','00011000'.replace(/./g,(c,i)=>'00010100'[i])],['streamlined body + flippers','10000001'],['warm-blooded','00011111'],['four-chambered heart','00111111'.replace(/./g,(c,i)=>'00011111'[i])],['placenta','00001111']];
// fix wings: Pigeon(3) and Bat(4)
base[6][1]='00011000';
base.push(['uric acid excretion','00110000'],['single occipital condyle','00110000']);
const retro=[['SINE insertion shared by bat, cow, dolphin','00001011'],['SINE insertion shared by cow, dolphin','00000011']];
add({id:'convergence',title:'Lookalikes',blurb:'Birds and bats fly. Dolphins and trout swim. Birds and mammals are warm. Which resemblances are inheritance, and which are coincidence?',
 data:binData(cN,base.concat(retro)),truth:'(Trout,(Frog,((Lizard,Pigeon),(Human,(Bat,(Cow,Dolphin))))))',note:'Parsimony explains flight, flippers and warm blood as repeated inventions (homoplasy) because the other traits, taken together, give a tree where they need to happen only twice each.'});
const withEcho=base.concat([['echolocation','00001001'.replace(/./g,(c,i)=>'00001001'[i])]]);
add({id:'echo',title:'Echoes',blurb:'The same eight animals, plus one more trait: echolocation, found in bats and toothed whales. It pulls the bat towards the dolphin and the data stop picking a single winner.',
 data:binData(cN,withEcho),truth:'(Trout,(Frog,((Lizard,Pigeon),(Human,(Bat,(Cow,Dolphin))))))',note:'When two trees tie, parsimony has no preference. The strict consensus keeps only the groups every best tree agrees on.',allowConsensus:true});
// ---------- simulated ----------
const S=(o)=>{ // search seeds until predicate
  for(let seed=o.seed||1;seed<o.seed+400;seed++){ const d=sim(o.nw,o.names,o.sites,seed,o); if(o.pred(d,seed)) return {d,seed}; } throw new Error('no seed for '+o.id); };
const ex=d=>C.exact(d,{limit:2e8});
function agreeTruth(d,truth){ const t=C.parse(strip(truth),d.names); const r=ex(d); return {r,tk:C.key(t),has:r.trees.some(x=>C.key(x)===C.key(t)), uniq:r.trees.length===1, same:r.trees.length===1&&C.key(r.trees[0])===C.key(t)}; }
const defs=[
 {id:'slow',title:'Slow clock',blurb:'Eight DNA sequences evolved on a hidden tree with slow, steady mutation. Few sites flip twice, so the best tree is the true one.',names:['Out','A','B','C','D','E','F','G'],nw:'(Out:0.1,(((A:0.08,B:0.08):0.08,(C:0.08,D:0.08):0.08):0.08,((E:0.08,F:0.08):0.08,G:0.12):0.08):0.05)',sites:28,want:'same',note:'With little noise parsimony finds the true tree.'},
 {id:'noisy',title:'Noisy clock',blurb:'Ten sequences, a faster clock. Some sites mutate twice on the same lineage, so the loudest signal and the true one can disagree.',names:['Out','A','B','C','D','E','F','G','H','I'],nw:'(Out:0.15,(((A:0.12,B:0.12):0.1,(C:0.12,D:0.12):0.1):0.1,((E:0.12,F:0.12):0.1,((G:0.12,H:0.12):0.1,I:0.2):0.1):0.1):0.05)',sites:34,want:'any',note:'More than one tree can be nearly as good. The par here is the best any tree can do.'},
 {id:'felsenstein',title:'Felsenstein zone',blurb:'Two distant relatives, A and C, both sit on very long branches. Hidden in the data: the true tree. Parsimony will be fooled.',names:['Out','A','B','C','D','E','F','G'],nw:'(Out:0.1,(((A:1.3,B:0.05):0.05,(C:1.3,D:0.05):0.05):0.05,((E:0.1,F:0.1):0.05,G:0.1):0.05):0.05)',sites:40,want:'wrong',note:'Long-branch attraction: A and C have each changed so much that they share many identical changes by pure chance, and parsimony reads those as kinship. The par tree is not the true tree. The truth has more steps.'},
 {id:'fossils',title:'Fossils',blurb:'Ten taxa. Three are fossils with half their characters missing. A missing state can fit anywhere, so many trees tie.',names:['Out','A','B','C','D','E','F','Fossil 1','Fossil 2','Fossil 3'],nw:'(Out:0.1,(((A:0.08,B:0.08):0.08,(Fossil_1:0.06,C:0.08):0.08):0.08,((D:0.08,E:0.08):0.08,(F:0.08,(Fossil_2:0.06,Fossil_3:0.06):0.04):0.06):0.08):0.05)',sites:32,want:'many',missing:{'Fossil 1':0.55,'Fossil 2':0.6,'Fossil 3':0.5},note:'Missing data makes fossils float. Try the strict consensus: it collapses the groups the data cannot pin down.',allowConsensus:true},
 {id:'deep',title:'The deep tree',blurb:'Thirteen sequences, a long tree. The biggest search space in the game: more than 13 billion possible trees.',names:['Out','A','B','C','D','E','F','G','H','I','J','K','L'],nw:'(Out:0.1,((((A:0.09,B:0.09):0.07,(C:0.09,D:0.09):0.07):0.07,((E:0.09,F:0.09):0.07,G:0.14):0.07):0.07,((H:0.09,I:0.09):0.07,((J:0.09,K:0.09):0.07,L:0.14):0.07):0.07):0.05)',sites:44,want:'any',note:'Local moves find the answer if you keep improving the score step by step.'},
];
for(const d of defs){
  const nwx=d.nw;
  let seed=d.seedStart||1, found=null;
  for(;seed<300;seed++){ if(process.env.DBG) console.log(d.id,seed);
    let dd=sim(nwx,d.names.map(x=>x.replace(/ /g,'_')),d.sites,seed,{inf:0.8});
    dd.names=d.names; if(d.missing){ const r=C.rng(seed*7+1); d.names.forEach((n,i)=>{const p=d.missing[n]; if(p) dd.m[i]=dd.m[i].map(v=>r()<p?-1:v);}); }
    const t0=Date.now(); let res; try{res=agreeTruth(dd,strip(nwx).replace(/_/g,' '));}catch(e){if(process.env.DBG)console.log(e.message);continue;}
    const ok=d.want==='same'?res.same:d.want==='wrong'?(!res.has&&res.r.trees.length<=2):d.want==='many'?(res.r.trees.length>=3&&res.r.trees.length<=60):(res.r.trees.length>=1&&res.r.trees.length<=4&&res.has);
    if(ok){ found={dd,res,seed}; break; }
  }
  if(!found) throw new Error('no seed '+d.id);
  const {dd,res}=found;
  console.log(d.id,'seed',found.seed,'par',res.r.score,'mpt',res.r.trees.length,'truth in MPT',res.has);
  add({id:d.id,title:d.title,blurb:d.blurb,data:dd,truth:strip(nwx).replace(/_/g,' '),note:d.note,allowConsensus:!!d.allowConsensus});
}
// compute pars
const out=L.map(l=>{ const d=l.data; const r=ex(d); const tr=C.parse(l.truth,d.names); const M=C.masks(d);
  const cons=C.strictConsensus(r.trees,d.names.length);
  console.log(l.id,'par',r.score,'mpt',r.trees.length,'truth score',C.score(tr,M),'chars',d.chars.length);
  return Object.assign({},l,{par:r.score,nMPT:r.trees.length,truthScore:C.score(tr,M),mpt:r.trees.slice(0,60).map(t=>C.newick(t,d.names)),consensus:cons,truth:C.newick(tr,d.names)}); });
fs.writeFileSync(__dirname+'/../levels.js','window.LEVELS='+JSON.stringify(out)+';\n');
