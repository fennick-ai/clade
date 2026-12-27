// Clade core: trees, Fitch parsimony, SPR search, exact branch & bound, consensus, bootstrap.
(function (root) {
  'use strict';
  let NID = 1;
  const C = {};
  // ---------- seeded rng ----------
  C.rng = function (seed) { let s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };

  // ---------- trees ----------
  // node: {id, t (taxon index or -1), k:[l,r] or null}. root = {k:[outgroup leaf, rest]}
  C.leaf = t => ({ id: NID++, t, k: null });
  C.join = (a, b) => ({ id: NID++, t: -1, k: [a, b] });
  C.clone = function cl(n) { return n.k ? { id: n.id, t: -1, k: [cl(n.k[0]), cl(n.k[1])] } : { id: n.id, t: n.t, k: null }; };
  C.walk = function (n, f, par) { f(n, par); if (n.k) { C.walk(n.k[0], f, n); C.walk(n.k[1], f, n); } };
  C.leaves = function (n, out) { out = out || []; if (n.k) { C.leaves(n.k[0], out); C.leaves(n.k[1], out); } else out.push(n.t); return out; };
  C.find = function (n, id) { if (n.id === id) return n; if (!n.k) return null; return C.find(n.k[0], id) || C.find(n.k[1], id); };
  C.parent = function (n, id) { if (!n.k) return null; for (const c of n.k) { if (c.id === id) return n; const r = C.parent(c, id); if (r) return r; } return null; };
  C.contains = (n, id) => !!C.find(n, id);
  C.size = n => C.leaves(n).length;

  // legal prune targets: any node except root, the outgroup leaf, and the root's non-outgroup child
  C.prunable = function (tree) { const out = []; C.walk(tree, (n, p) => { if (!p || p === tree) return; out.push(n.id); }); return out.filter(id => C.targets(tree, id).length); };
  // legal regraft targets for pruned x: any non-root node except outgroup leaf, not inside x, not x's sibling/parent edge (no-op)
  C.targets = function (tree, xid) {
    const x = C.find(tree, xid), P = C.parent(tree, xid); const sib = P.k[0].id === xid ? P.k[1] : P.k[0]; const out = [];
    C.walk(tree, (n, p) => { if (!p) return; if (p === tree && !n.k && n.t === tree.k[0].t && n === tree.k[0]) return; if (C.contains(x, n.id)) return; if (n.id === P.id || n.id === sib.id) return; out.push(n.id); });
    return out;
  };
  C.spr = function (tree, xid, yid) {
    const T = C.clone(tree); const x = C.find(T, xid); const P = C.parent(T, xid); const sib = P.k[0].id === xid ? P.k[1] : P.k[0];
    const G = C.parent(T, P.id); if (!G) throw new Error('bad prune');
    G.k[G.k[0].id === P.id ? 0 : 1] = sib;
    const y = C.find(T, yid); const Y = C.parent(T, yid);
    const nn = { id: P.id, t: -1, k: [y, x] };
    Y.k[Y.k[0].id === yid ? 0 : 1] = nn;
    return T;
  };
  C.swap = function (tree, id) { const T = C.clone(tree); const n = C.find(T, id); if (n.k) n.k = [n.k[1], n.k[0]]; return T; };
  // topology key (outgroup fixed): sorted clade bitmasks (as strings)
  C.splits = function (tree) { const out = []; (function f(n) { if (!n.k) return 1n << BigInt(n.t); const m = f(n.k[0]) | f(n.k[1]); if (n !== tree && n.k[0] && C.size(n) > 1) out.push(m); return m; })(tree.k[1]); return out.filter(m => m.toString(2).split('1').length > 3 || true); };
  C.clades = function (tree) { // list of masks for internal non-root nodes with >=2 leaves, excluding the root child (all non-outgroup)
    const out = []; const all = []; (function f(n) { let m; if (!n.k) m = 1 << n.t; else { m = f(n.k[0]) | f(n.k[1]); if (n !== tree) out.push(m); } return m; })(tree); return out;
  };
  C.key = tree => C.clades(tree).sort((a, b) => a - b).join(',');
  C.newick = function (n, names) { return n.k ? '(' + C.newick(n.k[0], names) + ',' + C.newick(n.k[1], names) + ')' : names[n.t]; };
  C.parse = function (s, names) { // newick without lengths, names from list
    let i = 0; function p() { if (s[i] === '(') { i++; const a = p(); i++; const b = p(); i++; return C.join(a, b); } let j = i; while (j < s.length && !',()'.includes(s[j])) j++; const nm = s.slice(i, j).trim(); i = j; const t = names.indexOf(nm); if (t < 0) throw new Error('unknown taxon ' + nm); return C.leaf(t); }
    return p();
  };
  C.fromKey = null;
  // random tree with outgroup fixed at index 0: random stepwise addition
  C.randomTree = function (n, rnd) {
    const order = []; for (let i = 1; i < n; i++) order.push(i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    let T = C.join(C.leaf(0), C.join(C.leaf(order[0]), C.leaf(order[1])));
    for (let q = 2; q < order.length; q++) T = C.insertTaxon(T, order[q], pickEdge(T, rnd));
    return T;
  };
  function edgeIds(T) { const out = []; C.walk(T, (n, p) => { if (!p) return; if (p === T && n === T.k[0]) return; out.push(n.id); }); return out; }
  function pickEdge(T, rnd) { const e = edgeIds(T); return e[Math.floor(rnd() * e.length)]; }
  C.edgeIds = edgeIds;
  C.insertTaxon = function (T, t, yid) { T = C.clone(T); const y = C.find(T, yid); const Y = C.parent(T, yid); Y.k[Y.k[0].id === yid ? 0 : 1] = C.join(y, C.leaf(t)); return T; };

  // ---------- data ----------
  // data = {names:[...], chars:[{name, states:[labels]}], m:[[state ints, -1 = missing] per taxon]}
  C.masks = function (data) { return data.m.map(row => row.map((s, j) => s < 0 ? (1 << data.chars[j].states.length) - 1 : 1 << s)); };
  const pc = x => { x = x - ((x >> 1) & 0x55555555); x = (x & 0x33333333) + ((x >> 2) & 0x33333333); return (((x + (x >> 4)) & 0x0f0f0f0f) * 0x01010101) >> 24; };

  // fitch score only (fast). M = masks, optional char subset weights w (counts per char)
  C.score = function (T, M, w) {
    const nc = M[0].length; let total = 0;
    const sets = new Int32Array(nc);
    (function f(n, out) {
      if (!n.k) { const r = M[n.t]; for (let j = 0; j < nc; j++) out[j] = r[j]; return; }
      const a = new Int32Array(nc), b = new Int32Array(nc); f(n.k[0], a); f(n.k[1], b);
      for (let j = 0; j < nc; j++) { const i = a[j] & b[j]; if (i) out[j] = i; else { out[j] = a[j] | b[j]; total += w ? w[j] : 1; } }
    })(T, sets);
    return total;
  };
  // full analysis with per-edge changes. returns {score, steps[j], edges:{id:[{j,from,to}]}, min[j]}
  C.analyse = function (T, data) {
    const M = C.masks(data), nc = data.chars.length; const sets = new Map(); const steps = new Array(nc).fill(0);
    (function f(n) { const s = new Int32Array(nc); if (!n.k) { const r = M[n.t]; for (let j = 0; j < nc; j++) s[j] = r[j]; } else { const a = f(n.k[0]), b = f(n.k[1]); for (let j = 0; j < nc; j++) { const i = a[j] & b[j]; if (i) s[j] = i; else { s[j] = a[j] | b[j]; steps[j]++; } } } sets.set(n.id, s); return s; })(T);
    const edges = {}; const st = new Map();
    const low = x => { let b = 0; while (!((x >> b) & 1)) b++; return b; };
    (function g(n, ps) {
      const s = sets.get(n.id); const mine = new Int32Array(nc);
      for (let j = 0; j < nc; j++) {
        if (!ps) { mine[j] = low(s[j]); }
        else if ((s[j] >> ps[j]) & 1) mine[j] = ps[j]; else mine[j] = low(s[j]);
      }
      st.set(n.id, mine);
      if (ps) for (let j = 0; j < nc; j++) if (mine[j] !== ps[j]) (edges[n.id] = edges[n.id] || []).push({ j, from: ps[j], to: mine[j] });
      if (n.k) { g(n.k[0], mine); g(n.k[1], mine); }
    })(T, null);
    const min = data.chars.map((c, j) => { let seen = 0; for (let i = 0; i < data.m.length; i++) if (data.m[i][j] >= 0) seen |= 1 << data.m[i][j]; return Math.max(0, pc(seen) - 1); });
    const score = steps.reduce((a, b) => a + b, 0);
    return { score, steps, min, edges, states: st, ci: score ? min.reduce((a, b) => a + b, 0) / score : 1 };
  };

  // ---------- search ----------
  C.allSprs = function* (T) { for (const x of C.prunable(T)) for (const y of C.targets(T, x)) yield [x, y]; };
  C.hillclimb = function (T, M, w) {
    let best = C.score(T, M, w);
    for (;;) {
      let bm = null, bs = best, bt = null;
      for (const [x, y] of C.allSprs(T)) { const U = C.spr(T, x, y); const s = C.score(U, M, w); if (s < bs) { bs = s; bm = [x, y]; bt = U; } }
      if (!bm) return { tree: T, score: best };
      T = bt; best = bs;
    }
  };
  C.bestMove = function (T, M) {
    const cur = C.score(T, M); let bm = null, bs = cur;
    for (const [x, y] of C.allSprs(T)) { const s = C.score(C.spr(T, x, y), M); if (s < bs) { bs = s; bm = { x, y, score: s }; } }
    return bm;
  };
  C.heuristic = function (data, starts, rnd, w) {
    const M = C.masks(data); let best = null;
    for (let i = 0; i < starts; i++) { const r = C.hillclimb(C.randomTree(data.names.length, rnd), M, w); if (!best || r.score < best.score) best = r; }
    return best;
  };
  // exact: stepwise addition B&B, collect all trees with score == optimum.
  C.exact = function (data, opts) {
    opts = opts || {}; const n = data.names.length; const M = C.masks(data);
    const rnd = C.rng(7); let ub = opts.ub != null ? opts.ub : C.heuristic(data, 12, rnd).score;
    // addition order: greedy farthest taxa first (max hamming to already placed)
    const order = [0]; const rest = []; for (let i = 1; i < n; i++) rest.push(i);
    const dist = (a, b) => { let d = 0; for (let j = 0; j < M[0].length; j++) if (!(M[a][j] & M[b][j])) d++; return d; };
    while (rest.length) { let bi = 0, bv = -1; rest.forEach((t, ii) => { let mn = 1e9; for (const o of order) mn = Math.min(mn, dist(t, o)); if (mn > bv) { bv = mn; bi = ii; } }); order.push(rest.splice(bi, 1)[0]); }
    let found = new Map(); let best = ub; let nodes = 0; const limit = opts.limit || 4e7;
    const rec = (T, q) => {
      if (nodes++ > limit) throw new Error('limit');
      if (q === n) { const s = C.score(T, M); if (s < best) { best = s; found = new Map(); } if (s === best) found.set(C.key(T), T); return; }
      const t = order[q];
      for (const e of edgeIds(T)) { const U = C.insertTaxon(T, t, e); if (C.score(U, M) <= best) rec(U, q + 1); }
    };
    rec(C.join(C.leaf(order[0]), C.join(C.leaf(order[1]), C.leaf(order[2]))), 3);
    return { score: best, trees: [...found.values()], nodes };
  };
  // every tree's score (n<=9): histogram {score:count}
  C.allScores = function (data) {
    const n = data.names.length, M = C.masks(data), h = {};
    const rec = (T, t) => { if (t === n) { const s = C.score(T, M); h[s] = (h[s] || 0) + 1; return; } for (const e of edgeIds(T)) rec(C.insertTaxon(T, t, e), t + 1); };
    rec(C.join(C.leaf(0), C.join(C.leaf(1), C.leaf(2))), 3); return h;
  };
  C.strictConsensus = function (trees, n) {
    const cl = trees.map(t => new Set(C.clades(t))); const common = [...cl[0]].filter(m => cl.every(s => s.has(m)));
    return common.filter(m => pc(m) >= 2);
  };
  // bootstrap: returns Map mask -> frequency over reps
  C.bootstrapStep = function (data, M, rnd, starts) {
    const nc = M[0].length; const w = new Int32Array(nc); for (let i = 0; i < nc; i++) w[Math.floor(rnd() * nc)]++;
    let best = null; for (let i = 0; i < starts; i++) { const r = C.hillclimb(C.randomTree(M.length, rnd), M, w); if (!best || r.score < best.score) best = r; }
    return best.tree;
  };
  C.pc = pc;
  C.maskNames = (m, names) => names.filter((_, i) => (m >> i) & 1);
  root.Clade = C;
  if (typeof module !== 'undefined') module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
