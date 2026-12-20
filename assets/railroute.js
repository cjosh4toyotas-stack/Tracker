// Routes a leg along the North American Rail Network (USDOT/BTS NTAD), in the browser.
// Used by the admin page when a rail stop is added; the path is saved into the vehicle JSON.
window.RailRoute = (function () {
  const SVC = 'https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/NTAD_North_American_Rail_Network_Lines/FeatureServer/0/query';
  const NET_COST = { M: 1, O: 1.35, S: 1.5, T: 1.6, Y: 2.5, I: 3, R: 3 };
  const RAILROADS = { '': 'Any railroad', BNSF: 'BNSF', UP: 'Union Pacific', CSXT: 'CSX', NS: 'Norfolk Southern', CN: 'CN', CPKC: 'CPKC', KCS: 'KCS (CPKC)', CPRS: 'CP (CPKC)' };

  const toRad = Math.PI / 180;
  function mi(a, b) { // a,b = [lng,lat]
    const dLat = (b[1] - a[1]) * toRad, dLng = (b[0] - a[0]) * toRad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * toRad) * Math.cos(b[1] * toRad) * Math.sin(dLng / 2) ** 2;
    return 3958.8 * 2 * Math.asin(Math.sqrt(h));
  }

  async function query(params) {
    const body = new URLSearchParams({ f: 'json', ...params });
    const r = await fetch(SVC, { method: 'POST', body });
    const j = await r.json();
    if (j.error) throw new Error(j.error.message || 'rail data error');
    return j;
  }

  async function retry(fn, n = 3) {
    for (let i = 0; ; i++) { try { return await fn(); } catch (e) { if (i >= n - 1) throw e; await new Promise((r) => setTimeout(r, 800 * (i + 1))); } }
  }

  // Download every usable segment in a corridor of tiles along the line between the points.
  async function fetchSegments(a, b, onProgress) {
    const len = Math.hypot(a[0] - b[0], a[1] - b[1]);
    const half = Math.max(1.0, 0.22 * len);           // corridor half-width in degrees
    const step = 1.5;                                  // tile size in degrees
    const minX = Math.min(a[0], b[0]) - half, maxX = Math.max(a[0], b[0]) + half;
    const minY = Math.min(a[1], b[1]) - half, maxY = Math.max(a[1], b[1]) + half;
    const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1;
    const distToLine = (x, y) => { let t = ((x - a[0]) * dx + (y - a[1]) * dy) / L2; t = Math.max(0, Math.min(1, t)); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); };
    const tiles = [];
    for (let x = minX; x < maxX; x += step) for (let y = minY; y < maxY; y += step) {
      const cx = x + step / 2, cy = y + step / 2;
      if (distToLine(cx, cy) <= half + step * 0.71) tiles.push([x, y, Math.min(x + step, maxX), Math.min(y + step, maxY)].join(','));
    }
    const where = "NET NOT IN ('A','X')";
    const jobs = [];
    // count per tile first, then page
    await Promise.all(tiles.map(async (env) => {
      const { count } = await retry(() => query({ where, geometry: env, geometryType: 'esriGeometryEnvelope', inSR: '4326', spatialRel: 'esriSpatialRelIntersects', returnCountOnly: true }));
      for (let off = 0; off < count; off += 2000) jobs.push({ env, off });
    }));
    const seen = new Set(), feats = []; let done = 0;
    async function worker() {
      while (jobs.length) {
        const { env, off } = jobs.shift();
        const j = await retry(() => query({
          where, geometry: env, geometryType: 'esriGeometryEnvelope', inSR: '4326', spatialRel: 'esriSpatialRelIntersects',
          outFields: 'OBJECTID,FRFRANODE,TOFRANODE,MILES,NET,RROWNER1,RROWNER2,RROWNER3,TRKRGHTS1,TRKRGHTS2,TRKRGHTS3,TRKRGHTS4',
          returnGeometry: true, outSR: '4326', geometryPrecision: 5, maxAllowableOffset: 0.0008,
          orderByFields: 'OBJECTID', resultOffset: off, resultRecordCount: 2000
        }));
        for (const f of j.features) { const id = f.attributes.OBJECTID; if (!seen.has(id)) { seen.add(id); feats.push(f); } }
        done++; onProgress && onProgress(done, done + jobs.length);
      }
    }
    await Promise.all(Array.from({ length: 8 }, worker));
    return feats;
  }

  function buildGraph(feats, rr) {
    const adj = new Map(), coord = new Map(), edges = [];
    const add = (n, x) => { if (!adj.has(n)) adj.set(n, []); adj.get(n).push(x); };
    for (const f of feats) {
      const g = f.geometry; if (!g || !g.paths || !g.paths.length) continue;
      const pts = g.paths.flat();
      if (pts.length < 2) continue;
      const A = f.attributes, fr = A.FRFRANODE, to = A.TOFRANODE;
      if (fr == null || to == null || fr === to) continue;
      let len = A.MILES;
      if (!len) { len = 0; for (let i = 1; i < pts.length; i++) len += mi(pts[i - 1], pts[i]); }
      let w = len * (NET_COST[A.NET] || 3);
      if (rr) {
        const ops = [A.RROWNER1, A.RROWNER2, A.RROWNER3, A.TRKRGHTS1, A.TRKRGHTS2, A.TRKRGHTS3, A.TRKRGHTS4];
        if (!ops.includes(rr)) w *= 1.9;
      }
      const e = edges.push({ pts, len }) - 1;
      if (!coord.has(fr)) coord.set(fr, pts[0]);
      if (!coord.has(to)) coord.set(to, pts[pts.length - 1]);
      add(fr, { to, w, e }); add(to, { to: fr, w, e });
    }
    return { adj, coord, edges };
  }

  function nearest(coord, p, k) {
    const out = [];
    for (const [n, c] of coord) {
      const d = mi(p, c);
      if (out.length < k || d < out[out.length - 1].d) {
        out.push({ n, d }); out.sort((x, y) => x.d - y.d); if (out.length > k) out.pop();
      }
    }
    return out;
  }

  // Binary-heap Dijkstra from a virtual start to a virtual end.
  function dijkstra(G, starts, ends) {
    const dist = new Map(), prev = new Map(), heap = [];
    const push = (n, d) => { heap.push([d, n]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    const endCost = new Map(ends.map((x) => [x.n, x.d * 4]));
    for (const s of starts) { const d = s.d * 4; if (!dist.has(s.n) || d < dist.get(s.n)) { dist.set(s.n, d); prev.set(s.n, null); push(s.n, d); } }
    let best = Infinity, bestEnd = null;
    while (heap.length) {
      const [d, n] = pop();
      if (d > dist.get(n) || d >= best) continue;
      if (endCost.has(n) && d + endCost.get(n) < best) { best = d + endCost.get(n); bestEnd = n; }
      for (const x of G.adj.get(n) || []) {
        const nd = d + x.w;
        if (nd < (dist.has(x.to) ? dist.get(x.to) : Infinity)) { dist.set(x.to, nd); prev.set(x.to, { n, e: x.e }); push(x.to, nd); }
      }
    }
    if (bestEnd == null) return null;
    const seq = []; let n = bestEnd;
    while (prev.get(n)) { const p = prev.get(n); seq.push({ e: p.e, from: p.n, to: n }); n = p.n; }
    return { seq: seq.reverse(), startNode: n, endNode: bestEnd };
  }

  function simplify(pts, tol) { // Douglas-Peucker on [lat,lng]
    if (pts.length < 3) return pts;
    const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const stack = [[0, pts.length - 1]];
    while (stack.length) {
      const [s, e] = stack.pop(); let md = 0, mi2 = -1;
      const [y1, x1] = pts[s], [y2, x2] = pts[e], dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy;
      for (let i = s + 1; i < e; i++) {
        const [y, x] = pts[i];
        let t = L ? ((x - x1) * dx + (y - y1) * dy) / L : 0; t = Math.max(0, Math.min(1, t));
        const d = (x - x1 - t * dx) ** 2 + (y - y1 - t * dy) ** 2;
        if (d > md) { md = d; mi2 = i; }
      }
      if (md > tol * tol) { keep[mi2] = 1; stack.push([s, mi2], [mi2, e]); }
    }
    return pts.filter((_, i) => keep[i]);
  }

  // from/to: {lat,lng}. Returns {path:[[lat,lng]...], miles} or throws.
  async function route(from, to, rr, onStatus) {
    const a = [from.lng, from.lat], b = [to.lng, to.lat];
    onStatus && onStatus('Downloading rail lines…');
    const feats = await fetchSegments(a, b, (d, t) => onStatus && onStatus(`Downloading rail lines… ${d}/${t}`));
    onStatus && onStatus('Finding the route along the track…');
    const G = buildGraph(feats, rr);
    const res = dijkstra(G, nearest(G.coord, a, 10), nearest(G.coord, b, 10));
    if (!res) throw new Error('no connected rail path found');
    const out = [[from.lat, from.lng]];
    let miles = mi(a, G.coord.get(res.startNode)), cur = G.coord.get(res.startNode);
    out.push([cur[1], cur[0]]);
    for (const s of res.seq) {
      let pts = G.edges[s.e].pts;
      if (mi(cur, pts[0]) > mi(cur, pts[pts.length - 1])) pts = pts.slice().reverse();
      for (const p of pts) out.push([p[1], p[0]]);
      miles += G.edges[s.e].len; cur = pts[pts.length - 1];
    }
    out.push([to.lat, to.lng]);
    miles += mi(cur, b);
    const path = simplify(out, 0.0015).map(([y, x]) => [+y.toFixed(5), +x.toFixed(5)]);
    return { path, miles: Math.round(miles) };
  }

  return { route, RAILROADS };
})();
