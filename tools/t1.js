const C=require('../core.js');
const data={names:['O','A','B','C','D'],chars:[{name:'x',states:['0','1']},{name:'y',states:['0','1']},{name:'z',states:['0','1']}],m:[[0,0,0],[1,1,0],[1,1,0],[0,0,1],[0,1,1]]};
const T=C.parse('(O,((A,B),(C,D)))',data.names);
console.log(C.analyse(T,data).score, C.key(T));
const ex=C.exact(data); console.log(ex.score,ex.trees.map(t=>C.newick(t,data.names)));
// SPR keeps leaf set, random trees
const rnd=C.rng(3);let T2=C.randomTree(9,rnd);for(let i=0;i<500;i++){const ps=C.prunable(T2);const x=ps[Math.floor(rnd()*ps.length)];const ts=C.targets(T2,x);const y=ts[Math.floor(rnd()*ts.length)];T2=C.spr(T2,x,y);const L=C.leaves(T2).sort();if(L.join()!=='0,1,2,3,4,5,6,7,8'||T2.k[0].t!==0)throw new Error('bad');}
console.log('spr ok');
