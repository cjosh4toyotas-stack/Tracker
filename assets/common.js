// Shared map + data helpers for the client page and the admin page.
window.VT = (function () {
  const API = 'https://mcgrath-tracker.jahloverules.workers.dev';
  // Common Toyota origins and the dealership. Coordinates are city-level.
  const PRESETS = [
    { group: 'Destination', name: 'McGrath Toyota of Iowa City', place: 'Iowa City, IA', lat: 41.6465, lng: -91.5635 },
    { group: 'Plants', name: 'TMC Japan (Toyota Motor Corporation)', place: 'Toyota City, Japan', lat: 35.05, lng: 137.16 },
    { group: 'Plants', name: 'Toyota Kentucky (TMMK)', place: 'Georgetown, KY', lat: 38.2246, lng: -84.553 },
    { group: 'Plants', name: 'Toyota Indiana (TMMI)', place: 'Princeton, IN', lat: 38.3631, lng: -87.618 },
    { group: 'Plants', name: 'Toyota Texas (TMMTX)', place: 'San Antonio, TX', lat: 29.259, lng: -98.528 },
    { group: 'Plants', name: 'Toyota Mississippi (TMMMS)', place: 'Blue Springs, MS', lat: 34.405, lng: -88.87 },
    { group: 'Plants', name: 'Mazda Toyota Manufacturing (MTM)', place: 'Huntsville, AL', lat: 34.66, lng: -86.83 },
    { group: 'Plants', name: 'Toyota Canada (TMMC)', place: 'Cambridge, ON', lat: 43.4, lng: -80.37 },
    { group: 'Plants', name: 'Toyota Canada (TMMC)', place: 'Woodstock, ON', lat: 43.13, lng: -80.7 },
    { group: 'Plants', name: 'Toyota Guanajuato (TMMGT)', place: 'Apaseo el Grande, MX', lat: 20.56, lng: -100.68 },
    { group: 'Plants', name: 'Toyota Baja California (TMMBC)', place: 'Tijuana, MX', lat: 32.47, lng: -116.88 },
    { group: 'Japan ports', name: 'Port of Toyohashi', place: 'Toyohashi, Japan', lat: 34.73, lng: 137.33 },
    { group: 'Japan ports', name: 'Port of Nagoya', place: 'Nagoya, Japan', lat: 35.05, lng: 136.86 },
    { group: 'Japan ports', name: 'Port of Yokohama', place: 'Yokohama, Japan', lat: 35.44, lng: 139.65 },
    { group: 'Japan ports', name: 'Port of Kobe', place: 'Kobe, Japan', lat: 34.66, lng: 135.2 },
    { group: 'Ports', name: 'Port of Long Beach', place: 'Long Beach, CA', lat: 33.76, lng: -118.21 },
    { group: 'Ports', name: 'Toyota Portland (PDX)', place: 'Portland, OR', lat: 45.61, lng: -122.75 },
    { group: 'Ports', name: 'Port of Portland', place: 'Portland, OR', lat: 45.61, lng: -122.75 },
    { group: 'Ports', name: 'Port of Benicia', place: 'Benicia, CA', lat: 38.0445, lng: -122.1335 },
    { group: 'Ports', name: 'National City Marine Terminal', place: 'San Diego, CA', lat: 32.6570, lng: -117.1130 },
    { group: 'Ports', name: 'Blount Island Marine Terminal', place: 'Jacksonville, FL', lat: 30.4029, lng: -81.5376 },
    { group: 'Ports', name: 'Port of Baltimore', place: 'Baltimore, MD', lat: 39.25, lng: -76.53 },
    { group: 'Ports', name: 'Port Newark', place: 'Newark, NJ', lat: 40.6929, lng: -74.1287 },
    { group: 'Hubs', name: 'BNSF Logistics Park Chicago', place: 'Elwood, IL', lat: 41.3893, lng: -88.1530, yard: [[41.4018, -88.1547], [41.4004, -88.1536], [41.3977, -88.1531], [41.3941, -88.1530], [41.3893, -88.1530]] },
    { group: 'Hubs', name: 'BNSF Logistics Park Kansas City', place: 'Edgerton, KS', lat: 38.762, lng: -94.997 },
    { group: 'Hubs', name: 'CPKC Bensenville Yard Chicago', place: 'Bensenville, IL', lat: 41.9480, lng: -87.9080, yard: [[41.9560, -87.9360], [41.9520, -87.9200], [41.9480, -87.9080], [41.9420, -87.8860]] },
    { group: 'Hubs', name: 'CPKC Knoche Yard Kansas City', place: 'Kansas City, MO', lat: 39.1300, lng: -94.5330, yard: [[39.1295, -94.5440], [39.1300, -94.5380], [39.1302, -94.5330], [39.1298, -94.5250]] }
  ];

  const MODES = { rail: 'Rail', truck: 'Truck', ship: 'Ship', plant: 'Plant', port: 'Port' };

  // Shipping stages shown to the client, in order.
  const STAGES = [
    { key: 'pre', short: 'Pre-production', label: 'Pre-production', note: '' },
    { key: 'prod', short: 'In production', label: 'In production', note: '' },
    { key: 'postprod', short: 'Post-production processing', label: 'Post-production processing', note: '' },
    { key: 'origin', short: 'Origin', label: 'Left the origin', note: 'Your vehicle has left where it started and is headed for the rail line.' },
    { key: 'vessel', short: 'On the vessel', label: 'On the vessel', note: '' },
    { key: 'pdx', short: 'At PDX', label: 'Arrival at PDX', note: '' },
    { key: 'pdxproc', short: 'Processing at PDX', label: 'Processing at PDX', note: '' },
    { key: 'rail', short: 'On the train', label: 'On the train', note: 'Your vehicle is riding the train toward a rail yard closer to Iowa City.' },
    { key: 'yard', short: 'At the Logistics Hub', label: 'Arrival at the Logistics Hub', note: '' },
    { key: 'processing', short: 'Processing', label: 'Processing at the Logistics Hub', note: '' },
    { key: 'truck', short: 'On the truck', label: 'On Truck for Delivery', note: '' },
    { key: 'arrived', short: 'At McGrath', label: 'Arrived at McGrath Toyota', note: 'Your vehicle is here at McGrath Toyota.' }
  ];
  // Short port name for stage labels: "Arrival at PDX", "Arrival at Port Newark".
  function portShort(n) { n = n || ''; return /\(PDX\)|^PDX$/i.test(n) ? 'PDX' : n.replace(/^Port of New York and New Jersey$/, 'Port Newark').replace(/^Port of Jacksonville$/, 'Blount Island Marine Terminal') || 'the port'; }
  // Plant or port name used for the starting point, e.g. "Toyota Canada (TMMC)" or "TMC Japan".
  function originName(s) {
    return ((s && (s.name || s.place)) || 'Origin').replace(/\s*\(Toyota Motor Corporation\)/i, '');
  }
  function stageOf(stops, i) {
    const s = stops[i]; if (!s) return 'origin';
    if (s.stage) return s.stage;
    if (i === 0) return 'origin';
    if (i === stops.length - 1) return 'arrived';
    return s.mode === 'truck' ? 'truck' : 'rail';
  }

  function km(a, b) {
    const R = 6371, t = Math.PI / 180;
    const dLat = (b.lat - a.lat) * t, dLng = (b.lng - a.lng) * t;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * t) * Math.cos(b.lat * t) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const miles = (a, b) => km(a, b) * 0.621371;

  // Great-circle points between two stops so long legs draw naturally.
  function arc(a, b, n = 48) {
    const t = Math.PI / 180, f = 180 / Math.PI;
    const p1 = [a.lat * t, a.lng * t], p2 = [b.lat * t, b.lng * t];
    const d = 2 * Math.asin(Math.sqrt(Math.sin((p2[0] - p1[0]) / 2) ** 2 +
      Math.cos(p1[0]) * Math.cos(p2[0]) * Math.sin((p2[1] - p1[1]) / 2) ** 2));
    if (d === 0) return [[a.lat, a.lng]];
    const out = [];
    for (let i = 0; i <= n; i++) {
      const s = i / n, A = Math.sin((1 - s) * d) / Math.sin(d), B = Math.sin(s * d) / Math.sin(d);
      const x = A * Math.cos(p1[0]) * Math.cos(p1[1]) + B * Math.cos(p2[0]) * Math.cos(p2[1]);
      const y = A * Math.cos(p1[0]) * Math.sin(p1[1]) + B * Math.cos(p2[0]) * Math.sin(p2[1]);
      const z = A * Math.sin(p1[0]) + B * Math.sin(p2[0]);
      out.push([Math.atan2(z, Math.sqrt(x * x + y * y)) * f, Math.atan2(y, x) * f]);
    }
    // Keep longitudes continuous so ocean crossings don't wrap across the whole map.
    for (let k = 1; k < out.length; k++) {
      while (out[k][1] - out[k - 1][1] > 180) out[k][1] -= 360;
      while (out[k][1] - out[k - 1][1] < -180) out[k][1] += 360;
    }
    const shift = Math.round((a.lng - out[0][1]) / 360) * 360;
    if (shift) out.forEach((pt) => { pt[1] += shift; });
    return out;
  }

  // Ocean legs from Japan follow the southern shipping lanes (never the Arctic/Aleutian great circle).
  // East Coast and Gulf ports go through the Panama Canal.
  const W = (lng) => (lng > 100 ? lng - 360 : lng);
  const JP_EXIT = [
    { lat: 34.73, lng: 137.33, pts: [[34.7, 137.15], [34.65, 136.98], [34.55, 136.93], [34.3, 137.0], [33.7, 137.8]] },  // Toyohashi, Irago Channel
    { lat: 35.05, lng: 136.86, pts: [[34.95, 136.76], [34.7, 136.8], [34.55, 136.93], [34.3, 137.0], [33.7, 137.8]] }, // Nagoya
    { lat: 35.44, lng: 139.65, pts: [[35.33, 139.72], [35.27, 139.765], [35.15, 139.75], [34.95, 139.62], [34.6, 139.9], [34.3, 140.4]] }, // Yokohama, Uraga Channel
    { lat: 34.66, lng: 135.2, pts: [[34.5, 135.15], [34.28, 135.03], [33.9, 134.95], [33.4, 135.1], [33.15, 135.6], [33.2, 136.5], [33.6, 137.8]] } // Kobe, Kii Channel
  ];
  const PAC_NORTH = [[33.8, 145], [35, 160], [36.5, 180], [38, -150]];
  // Japan to Toyota Portland (PDX): a southerly arc that bows south mid-Pacific, then rises to the Columbia River.
  const PAC_PDX = [[33.2, 145], [31.5, 155], [30.5, 165], [30.2, 175], [30.6, -175], [31.8, -165], [33.6, -155], [36, -145], [39, -137], [42.3, -130.5], [44.8, -126.5]];
  const PAC_SOUTH = [[31, 150], [25, 180], [17.5, -158], [14, -130], [11, -105], [6.9, -80.2], [7.3, -79.6], [8.4, -79.45], [8.85, -79.5]];
  // Panama Canal, Pacific to Caribbean: Balboa, Miraflores and Pedro Miguel locks, Culebra Cut, Gatun Lake, Gatun locks, Limon Bay.
  const CANAL = [[8.89, -79.53], [8.94, -79.565], [9.0, -79.59], [9.02, -79.61], [9.05, -79.64], [9.09, -79.67], [9.12, -79.69], [9.12, -79.74], [9.16, -79.8], [9.21, -79.85], [9.27, -79.92], [9.33, -79.92], [9.4, -79.92], [9.7, -79.85]];
  const WINDWARD = [[13, -77.5], [17.8, -75.0], [20.05, -73.85], [21.0, -74.15], [22.0, -74.55], [22.75, -74.55], [23.4, -74.3], [24.6, -73.5]];
  // Panama to the East Coast the other way: Yucatan Channel, Florida Straits, then up the Gulf Stream.
  const FL_STRAITS = [[12.2, -81.2], [15.5, -82.6], [17.0, -84.0], [19.5, -85.6], [21.6, -85.9], [22.6, -85.0], [23.55, -83.6], [23.95, -82.2], [24.15, -81.0], [24.55, -80.25], [25.3, -79.95], [26.4, -79.8], [27.5, -79.85], [28.6, -80.05]];
  // A ship whose check-ins put it in the Yucatan Channel or Florida Straits came that way, not through the Windward Passage.
  const viaStraits = (s) => !!s && (s.shipLog || []).map((c) => c.pos).concat(s.shipPos ? [s.shipPos] : []).some((q) => q && q[0] > 20.5 && q[0] < 29.5 && q[1] > -87.5 && q[1] < -78.6);
  function approachStraits(t) {
    if (t.lat < 32.5) return FL_STRAITS.concat([[29.8, -80.7], [30.35, -81.25]]); // Jacksonville / Southeast
    const up = FL_STRAITS.concat([[30.5, -79.6], [32.5, -78.3], [33.8, -76.8], [35.1, -74.9]]);
    if (t.lat > 40) return up.concat([[37.0, -74.6], [39.0, -73.9], [40.3, -73.75], [40.48, -73.88], [40.55, -74.03], [40.607, -74.045], [40.625, -74.05], [40.648, -74.075], [40.643, -74.12], [40.66, -74.15]]);
    if (t.lat > 36.5 && t.lng < -75.5) return up.concat([[36.98, -75.95], [37.0, -76.05], [37.5, -76.12], [38.0, -76.15], [38.6, -76.4], [38.95, -76.38], [39.05, -76.36], [39.18, -76.45]]);
    return up.concat([[t.lat - 0.3, -73.5]]);
  }
  function approach(t, s) {
    if (t.lng > -82 && t.lng < -60 && viaStraits(s)) return approachStraits(t);
    if (t.lng < -115) { // West Coast
      if (t.lat > 45 && t.lat < 46.4 && t.lng > -123.5) return [[46.25, -124.6], [46.24, -124.05], [46.18, -123.4], [46.1, -122.95], [45.85, -122.8]]; // Columbia River
      if (t.lat > 46.5) return [[48.4, -124.9], [48.3, -123.5]]; // Strait of Juan de Fuca
      if (t.lat < 34.5) return [[34.3, -120.6], [34.15, -119.7], [33.85, -118.8], [33.7, -118.45], [33.7, -118.2]]; // LA / Long Beach
      return [];
    }
    if (t.lat < 31 && t.lng < -82) return [[12, -81], [16, -84], [21.8, -85.9], [25, -88]]; // Gulf via Yucatan Channel
    const via = WINDWARD.slice();
    if (t.lat > 40) return via.concat([[35, -73.0], [40.3, -73.75], [40.48, -73.88], [40.55, -74.03], [40.607, -74.045], [40.625, -74.05], [40.648, -74.075], [40.643, -74.12], [40.66, -74.15]]);          // New York / New Jersey
    if (t.lat > 36.5 && t.lng < -75.5) return via.concat([[35.0, -74.8], [36.98, -75.95], [37.0, -76.05], [37.5, -76.12], [38.0, -76.15], [38.6, -76.4], [38.95, -76.38], [39.05, -76.36], [39.18, -76.45]]); // Chesapeake
    if (t.lat < 32.5) return via.concat([[27.2, -76.0], [28.9, -78.6], [30.4, -81.35]]);                       // Jacksonville / Southeast
    return via.concat([[t.lat - 0.3, -73.5]]);
  }
  function densify(pts, step = 1.2) {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / step));
      for (let k = 1; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
    }
    return out;
  }
  function seaRoute(from, to, s) {
    if (!(from.lng > 100)) return arc({ lat: from.lat, lng: W(from.lng) }, { lat: to.lat, lng: W(to.lng) });
    const t = { lat: to.lat, lng: W(to.lng) };
    const exit = JP_EXIT.slice().sort((a, b) => miles(a, from) - miles(b, from)).find((e) => miles(e, from) < 60);
    let pts = [[from.lat, W(from.lng)]].concat(exit && miles(exit, from) > 3 ? [[exit.lat, exit.lng]] : []).concat(exit ? exit.pts : [[from.lat - 0.5, from.lng]]);
    pts = pts.concat(t.lng > -100 ? PAC_SOUTH.concat(CANAL) : (t.lat > 45 && t.lat < 46.4 && t.lng > -123.5 ? PAC_PDX : PAC_NORTH)).concat(approach(t, s || to)).concat([[t.lat, t.lng]]);
    return densify(pts.map(([la, ln]) => [la, W(ln)]));
  }
  const lineMiles = (pts) => { let m = 0; for (let i = 1; i < pts.length; i++) m += miles({ lat: pts[i - 1][0], lng: pts[i - 1][1] }, { lat: pts[i][0], lng: pts[i][1] }); return m; };
  // Narrow water (port channels, the Canal, island passages, river mouths): lines there must follow the lane exactly.
  // Everywhere else is open ocean, where the line may curve freely through the ship's real positions.
  const TIGHT = [[33, 36, 134.5, 141], [6.3, 10.2, -81.5, -78.8], [10.2, 26, -88, -72], [23, 27.5, -82.5, -79.3], [40.45, 40.75, -74.2, -73.85], [36.8, 39.3, -76.6, -75.9], [30.2, 30.5, -81.6, -81.3],
    [45.5, 46.6, -125, -122.5], [47.8, 48.8, -125.5, -122], [33.4, 34.6, -121.2, -117.9], [11, 30, -98, -80]];
  const tight = (q) => { const ln = ((q[1] + 540) % 360) - 180; return TIGHT.some(([a, b, c, d]) => q[0] >= a && q[0] <= b && ln >= c && ln <= d); };
  // Splits a sea route at the ship's position: [sailed, ahead]. Leaves the lane well before the ship and rejoins
  // it well after, but never across narrow water.
  function splitAt(route, pos) {
    const p = [pos[0], W(pos[1])];
    const d2 = (q) => (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2;
    let k = 0; route.forEach((q, i) => { if (d2(q) < d2(route[k])) k = i; });
    const off = Math.sqrt(d2(route[k]));
    const win = Math.min(18, Math.max(1.5, off * 4));
    const seg = (i, j) => Math.hypot(route[i][0] - route[j][0], route[i][1] - route[j][1]);
    let a = k, b = k, acc = 0;
    while (a > 0 && acc < win && !tight(route[a - 1])) { acc += seg(a, a - 1); a--; }
    acc = 0;
    while (b < route.length - 1 && acc < win && !tight(route[b + 1])) { acc += seg(b, b + 1); b++; }
    if (a === k && k > 0 && off < 0.05) a = k - 1;
    return [route.slice(0, a + 1).concat([p]), [p].concat(route.slice(b))];
  }
  // Smooth open-ocean stretches into one flowing curve (centripetal Catmull-Rom) that still passes through
  // every check-in and the ship. Narrow-water points stay exactly where they are.
  function smoothSea(line, keep = []) {
    const isKeep = (q) => keep.some((k) => Math.abs(k[0] - q[0]) < 1e-7 && Math.abs(k[1] - q[1]) < 1e-7);
    const out = []; let run = [];
    const flush = () => {
      if (run.length < 3) { out.push(...run); run = []; return; }
      // control points: ends, kept points, and roughly every 6 degrees
      const ctl = [run[0]]; let acc = 0;
      for (let i = 1; i < run.length - 1; i++) {
        acc += Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]);
        const h1 = Math.atan2(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]), h2 = Math.atan2(run[i + 1][0] - run[i][0], run[i + 1][1] - run[i][1]);
        const turn = Math.abs(((h2 - h1 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
        if (isKeep(run[i]) || acc >= 6 || turn > 0.12) { ctl.push(run[i]); acc = 0; }
      }
      ctl.push(run[run.length - 1]);
      const P = [ctl[0]].concat(ctl, [ctl[ctl.length - 1]]);
      out.push(ctl[0]);
      for (let i = 1; i < P.length - 2; i++) {
        const p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
        const tj = (a, b) => Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1e-6;
        const t1 = tj(p0, p1), t2 = t1 + tj(p1, p2), t3 = t2 + tj(p2, p3);
        const n = Math.max(4, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 0.4));
        for (let s = 1; s <= n; s++) {
          const t = t1 + (t2 - t1) * s / n;
          const L = (a, b, ta, tb) => [0, 1].map((d) => ((tb - t) * a[d] + (t - ta) * b[d]) / ((tb - ta) || 1e-9));
          const A1 = L(p0, p1, 0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
          const B1 = L(A1, A2, 0, t2), B2 = L(A2, A3, t1, t3);
          const q = L(B1, B2, t1, t2);
          out.push(s === n ? p2 : q);
        }
      }
      run = [];
    };
    line.forEach((q) => { if (tight(q)) { flush(); out.push(q); } else run.push(q); });
    flush();
    // a run that starts right after tight water needs its first point linked: already pushed in order above
    return out;
  }



  // Between check-ins the ship keeps moving along the lane at a typical car-carrier speed (17 knots),
  // starting from the last position entered and the time it was entered. It stops short of the port.
  const SHIP_MPH = 17 * 1.15078;
  function shipEstimate(s, sea, now = Date.now()) {
    if (!s.shipPos) return null;
    // Earlier check-ins: the sailed line runs through each one, in order, before the latest position.
    // Check-ins in order. Between two check-ins in open water the ship went straight from one to the next,
    // so the line does too instead of drifting back to the lane in between.
    const checks = (s.shipLog || []).map((c) => c.pos).concat([s.shipPos]);
    let [pre, lane] = splitAt(sea, checks[0]);
    for (let n = 1; n < checks.length; n++) {
      const [a, b] = splitAt(lane, checks[n]);
      const between = a.slice(1, -1);
      if (between.some(tight)) { pre = pre.concat(a.slice(1)); } else { pre = pre.concat([[checks[n][0], W(checks[n][1])]]); }
      lane = b;
    }
    const sailed0 = pre, ahead0 = lane;
    const P = (q) => ({ lat: q[0], lng: q[1] });
    const at = s.shipAt ? Date.parse(s.shipAt) : NaN;
    let go = 0; // the ship stays exactly at the last position entered; it only moves when a new one is entered
    go = Math.min(go, Math.max(0, lineMiles(ahead0) - 15));
    let acc = 0, k = 1, est = ahead0[0];
    for (; k < ahead0.length; k++) {
      const seg = miles(P(ahead0[k - 1]), P(ahead0[k]));
      if (acc + seg >= go) { const t = seg ? (go - acc) / seg : 0; est = [ahead0[k - 1][0] + (ahead0[k][0] - ahead0[k - 1][0]) * t, ahead0[k - 1][1] + (ahead0[k][1] - ahead0[k - 1][1]) * t]; break; }
      acc += seg;
    }
    if (k >= ahead0.length) { est = ahead0[ahead0.length - 1]; k = ahead0.length - 1; }
    return { est, check: ahead0[0], at: isNaN(at) ? null : new Date(at), moved: go,
      sailed: sailed0.concat(ahead0.slice(1, k)).concat([est]), ahead: [est].concat(ahead0.slice(k)) };
  }
  function fmtPos(p) { return `${Math.abs(p[0]).toFixed(4)}° ${p[0] < 0 ? 'S' : 'N'}, ${Math.abs(((p[1] + 540) % 360) - 180).toFixed(4)}° ${(((p[1] + 540) % 360) - 180) < 0 ? 'W' : 'E'}`; }
  // Every ship check-in, oldest first: earlier ones from the log, then the latest position.
  function shipChecks(s) { return (s.shipLog || []).concat(s.shipPos ? [{ pos: s.shipPos, at: s.shipAt }] : []); }
  function fmtStamp(d) { return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }

  // Index of the stop the vehicle is at now (last stop marked done/current).
  function currentIndex(stops) {
    let idx = -1;
    stops.forEach((s, i) => { if (s.status === 'done' || s.status === 'current') idx = i; });
    return Math.max(idx, 0);
  }

  function planned(stops, hub) {
    // Planned route applies while the vehicle is still on the train and a hub is set.
    const cur = currentIndex(stops), last = stops.length - 1;
    return !!(hub && hub.path && hub.path.length > 1 && cur > 0 && cur < last && stageOf(stops, cur) === 'rail');
  }
  // A voyage always ends where the vehicle actually docked: if the next stop is a port arrival, sail there.
  function dock(stops) {
    return stops.map((s, i) => {
      const n = stops[i + 1];
      // A port step has no train leg: drop any rail line left over from when it was entered as "On the train".
      if (['pdx', 'pdxproc'].includes(s.stage) && (s.path || s.miles)) { s = { ...s }; delete s.path; delete s.miles; }
      return s.stage === 'vessel' && n && ['pdx', 'pdxproc'].includes(n.stage) ? { ...s, name: n.name, place: n.place, lat: n.lat, lng: n.lng } : s;
    });
  }
  function progress(stops0, hub) {
    const stops = dock(stops0);
    if (stops.length < 2) return { pct: 0, traveled: 0, total: 0 };
    const cur = currentIndex(stops), last = stops.length - 1;
    let total = 0, traveled = 0;
    for (let i = 1; i < stops.length; i++) {
      if (i === last && planned(stops, hub)) { total += (hub.miles || 0) + miles(hub, stops[last]); continue; }
      const s = stops[i], prev = stops[i - 1];
      if (stageOf(stops, i) === 'vessel') {
        const a = s.from || prev, toPort = (s.from ? miles(prev, s.from) : 0);
        const sea = seaRoute(a, s, s), d = toPort + lineMiles(sea);
        total += d;
        if (i < cur) traveled += d;
        else if (i === cur) traveled += toPort + (s.shipPos ? lineMiles(shipEstimate(s, sea).sailed) : 0);
        continue;
      }
      // A leg from Japan straight to a North American stop (no vessel step entered) still sails the shipping lane.
      const d = s.miles || (prev.lng > 100 && s.lng < -30 ? lineMiles(seaRoute(prev, s)) : miles(prev, s));
      total += d;
      if (i <= cur) traveled += d;
    }
    return { pct: total ? Math.round((traveled / total) * 100) : 0, traveled, total };
  }

  function baseLayers() {
    const sat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 18, attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics'
    });
    const labels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 18, opacity: 0.85
    });
    const street = L.layerGroup([
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 16, attribution: 'Map &copy; Esri, HERE, Garmin, OpenStreetMap contributors'
      }),
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16 })
    ]);
    const rail = L.tileLayer('https://{s}.tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png', {
      maxZoom: 19, opacity: 0.75, subdomains: 'abc',
      attribution: 'Rail lines &copy; OpenRailwayMap (CC-BY-SA)'
    });
    return { satellite: L.layerGroup([sat, labels]), dark: street, rail };
  }

  // Icons drawn to match Toyota's vehicle-status iconography.
  const ICONS = {
    plant: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M3.5 20V10.5h2.5V7a2 2 0 0 1 2-2h3"/><path d="M11 5v-.5"/><path d="M3.5 20h17V11l-6 2.2V11l-6 2.2V10.5H6"/><path d="M10 20v-3.5h2.5V20"/></g>',
    port: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M3 20V9.5l9-5 9 5V20"/><path d="M6.5 17.5v-3.2l1.6-3h7.8l1.6 3v3.2z"/><path d="M7 19.6v-2.1M17 19.6v-2.1M6.5 14.3h11"/></g>',
    rail: '<path fill-rule="evenodd" d="M2 5.6h14.9l4.6 4.6v5.6H2v-4.6h5.2v2h12V11.6h-6.6V7.8H2z M14.6 7.8v1.8h4.4l-1.8-1.8z"/><rect x="2" y="17.6" width="19.5" height="2"/>',
    truck: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 5.5h10.5v9.5H3z"/><path d="M13.5 9h4l3.5 3.8V15h-7.5"/></g><circle cx="6.5" cy="16.5" r="2.4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="16.5" r="2.4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="6.5" cy="16.5" r=".8"/><circle cx="17.5" cy="16.5" r=".8"/>',
    ship: '<path d="M14.5 4h3v3h2v3.5H6V8h8.5z"/><path d="M4.5 11.5h16V14H4.5z"/><path d="M2 15h20l-2.6 4.5H4.6z"/>',
    wrench: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M14.7 4.6a4.3 4.3 0 0 0-5.3 5.6L3.8 15.8a1.6 1.6 0 0 0 0 2.3l2.1 2.1a1.6 1.6 0 0 0 2.3 0l5.6-5.6a4.3 4.3 0 0 0 5.6-5.3l-2.7 2.7-2.6-.7-.7-2.6z"/>',
    dealer: '<g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M5 3.5h14v10L12 20.5 5 13.5z"/><path d="M8.6 11.6l2.6 2.6 4.8-4.8"/></g>',
    check: '<path d="M9.5 16.6 4.9 12l-1.8 1.8 6.4 6.4L21 8.7l-1.8-1.8z"/>'
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">${ICONS[k] || ICONS.rail}</svg>`;

  // Draws the route on a Leaflet map and returns the layer group.
  // Asia-side points are drawn west of the Americas so the Pacific crossing reads left to right.
  const wrapLng = (lng) => (lng > 100 ? lng - 360 : lng);
  // Ship check-ins on the map: a check mark at each position entered, labeled with its coordinates.
  function shipPins(g, s) {
    const all = shipChecks(s);
    all.forEach((c, n) => {
      const pt = [c.pos[0], W(c.pos[1])];
      L.marker(pt, { icon: L.divIcon({ html: `<div class="vt-pin" style="width:22px;height:22px;margin:6px;background:#EB0A1E;border-color:#fff;color:#fff">${svg('check')}</div>`, className: '', iconSize: [34, 34], iconAnchor: [17, 17] }), zIndexOffset: 800 })
        .bindTooltip(fmtPos(c.pos), { permanent: n === all.length - 1, direction: 'bottom', offset: [0, 12], className: 'vt-tip' })
        .bindPopup(`<div class="vt-pop"><b>Ship check-in</b><div>${fmtPos(c.pos)}</div>${c.at ? `<div class="vt-pop-date">${fmtStamp(new Date(c.at))}</div>` : ''}</div>`).addTo(g);
    });
  }
  // Sailed line for a ship that has docked: through every check-in to the port.
  function e0(s, sea) { const e = s.shipPos ? shipEstimate({ ...s, shipAt: null }, sea) : null; return e ? smoothSea(e.sailed.concat(e.ahead.slice(1)), shipChecks(s).map((c) => [c.pos[0], W(c.pos[1])])) : smoothSea(sea); }
  function drawRoute(map, rawStops0, opts = {}) {
    const rawStops = dock(rawStops0);
    const g = L.layerGroup().addTo(map);
    if (!rawStops.length) return g;
    const stops = rawStops.map((s) => ({ ...s, lng: wrapLng(s.lng) }));
    const cur = currentIndex(stops);
    const usePlan = planned(stops, opts.hub);
    if (usePlan) {
      const h = opts.hub, dest = stops[stops.length - 1];
      L.polyline(h.path, { color: '#000000', weight: 7, opacity: 0.45 }).addTo(g);
      L.polyline(h.path, { color: '#ffffff', weight: 4, opacity: 1, dashArray: '10 8' }).addTo(g);
      L.polyline(arc(h, dest), { color: '#000000', weight: 6, opacity: 0.35 }).addTo(g);
      L.polyline(arc(h, dest), { color: '#4aa3ff', weight: 3.5, opacity: 1, dashArray: '1 7', lineCap: 'round' }).addTo(g);
      L.marker([h.lat, h.lng], {
        icon: L.divIcon({ html: `<div class="vt-pin vt-next" style="width:34px;height:34px;padding:0;margin:0;background:#fff;border:2px solid #55555f;border-radius:50%;display:flex;align-items:center;justify-content:center"><img src="assets/icons/logistics-hub.svg" alt="" width="24" height="24" style="width:24px;height:24px;display:block"></div>`, className: '', iconSize: [34, 34], iconAnchor: [17, 17] })
      }).bindTooltip('Logistics Hub', { permanent: true, direction: 'bottom', offset: [0, 16], className: 'vt-tip' })
        .addTo(g);
    }
    for (let i = 1; i < stops.length; i++) {
      if (usePlan && i === stops.length - 1) continue;
      const pts = stops[i].path && stops[i].path.length > 1 ? stops[i].path
        : rawStops[i - 1].lng > 100 && rawStops[i].lng < -30 ? seaRoute(rawStops[i - 1], rawStops[i]) : arc(stops[i - 1], stops[i]);
      if (stageOf(stops, i) === 'vessel') {
        const s = stops[i], prev = stops[i - 1];
        const from = s.from ? { ...s.from, lng: wrapLng(s.from.lng) } : prev;
        const red = (line) => { L.polyline(line, { color: '#EB0A1E', weight: 9, opacity: 0.25 }).addTo(g); L.polyline(line, { color: '#ff2a3d', weight: 4, opacity: 1 }).addTo(g); };
        if (s.from) red(arc(prev, from));                 // plant to departure port
        const sea = seaRoute(s.from || rawStops[i - 1], rawStops[i], s);
        if (i < cur) { red(e0(s, sea)); shipPins(g, s); continue; } // already docked
        if (i > cur) continue;
        let ahead = sea;
        if (s.shipPos) {
          const e = shipEstimate(s, sea), keep = shipChecks(s).map((c) => [c.pos[0], W(c.pos[1])]).concat(e.moved > 30 ? [e.est] : []);
          const full = smoothSea(e.sailed.concat(e.ahead.slice(1)), keep);
          let at = 0, bd = Infinity; full.forEach((q, j) => { const d = Math.hypot(q[0] - e.est[0], q[1] - e.est[1]); if (d < bd) { bd = d; at = j; } });
          red(full.slice(0, at + 1)); ahead = full.slice(at);
        } else ahead = smoothSea(sea);
        L.polyline(ahead, { color: '#000000', weight: 7, opacity: 0.4 }).addTo(g);
        L.polyline(ahead, { color: '#5fb3ff', weight: 4, opacity: 1, dashArray: '10 8' }).addTo(g);
        continue;
      }
      const done = i <= cur;
      const truck = stops[i].mode === 'truck';
      if (done) {
        // Truck legs are blue; rail and everything else red.
        L.polyline(pts, { color: truck ? '#1d6fd6' : '#EB0A1E', weight: 9, opacity: 0.25 }).addTo(g);
        L.polyline(pts, { color: truck ? '#4aa3ff' : '#ff2a3d', weight: 4, opacity: 1 }).addTo(g);
      } else if ((stops[i - 1].unknown || stops[i - 1].mode === 'truck') && i === stops.length - 1 && i - 1 === cur) {
        // On the truck with no position given: dotted road line from where it left to McGrath.
        L.polyline(arc(stops[i - 1], stops[i]), { color: '#000000', weight: 6, opacity: 0.35 }).addTo(g);
        L.polyline(arc(stops[i - 1], stops[i]), { color: '#4aa3ff', weight: 3.5, opacity: 1, dashArray: '1 7', lineCap: 'round' }).addTo(g);
      } else if (stops[i].path && stops[i].path.length > 1) {
        // Only draw legs ahead when they follow real track; no straight guess lines.
        L.polyline(pts, { color: truck ? '#4aa3ff' : '#ffffff', weight: 3, opacity: 0.85, dashArray: truck ? '2 8' : '10 10' }).addTo(g);
      }
    }
    stops.forEach((s, i) => {
      const last = i === stops.length - 1;
      const state = i < cur ? 'done' : i === cur ? 'here' : 'next';
      const kind = last ? 'dealer' : state === 'done' ? 'check' : (['pdx', 'pdxproc'].includes(stageOf(stops, i)) ? 'port' : s.mode === 'plant' && i > 0 ? 'port' : (s.mode || 'rail'));
      const atHub = i > 0 && !last && state !== 'done' && ['yard', 'processing'].includes(stageOf(stops, i));
      const hubIcon = 'logistics-hub';
      const html = last
        ? `<div class="vt-pin vt-dest" style="width:38px;height:38px;padding:0;margin:0;background:#000;border:2px solid #18a058;border-radius:50%;display:flex;align-items:center;justify-content:center"><span role="img" aria-label="McGrath Toyota" style="position:relative;width:28px;height:28px;display:block"><span style="position:absolute;inset:0;background:#18a058;-webkit-mask:url(/sales-coach-engine/assets/icons/dealer-locator.png) center/contain no-repeat;mask:url(/sales-coach-engine/assets/icons/dealer-locator.png) center/contain no-repeat"></span><span style="position:absolute;left:9px;top:2.5px;width:10px;height:10px;border-radius:50%;background:#000"></span><svg viewBox="0 0 30 20" width="9" height="6" style="position:absolute;left:9.5px;top:4.5px" fill="none" stroke="#EB0A1E" stroke-width="2.6"><ellipse cx="15" cy="10" rx="13.6" ry="8.6"/><ellipse cx="15" cy="7.2" rx="8" ry="3.6"/><ellipse cx="15" cy="10.5" rx="3.3" ry="7.2"/></svg></span>${state === 'here' ? '<span class="vt-pulse" style="border-color:#18a058"></span>' : ''}</div>`
        : atHub
        ? `<div class="vt-pin vt-origin" style="width:34px;height:34px;padding:0;margin:0;background:#fff;border:2px solid #EB0A1E;border-radius:50%;display:flex;align-items:center;justify-content:center"><img src="assets/icons/${hubIcon}.svg" alt="" width="24" height="24" style="width:24px;height:24px;display:block">${state === 'here' ? '<span class="vt-pulse"></span>' : ''}</div>`
        : i === 0
        ? `<div class="vt-pin vt-origin" style="width:40px;height:40px;padding:0;background:#EB0A1E;border:2px solid #fff;border-radius:50%;overflow:hidden"><img src="assets/toyota-logo.png" alt="Toyota" width="36" height="36" style="width:36px;height:36px;display:block">${state === 'here' ? '<span class="vt-pulse"></span>' : ''}</div>`
        : `<div class="vt-pin vt-${state}${last ? ' vt-dest' : ''}"${state === 'done' && !last ? ` style="background:${s.mode === 'truck' ? '#1d6fd6' : '#EB0A1E'};border-color:#fff;color:#fff;width:28px;height:28px;margin:3px"` : state === 'here' && s.mode === 'truck' ? ' style="background:#1d6fd6;border-color:#fff;color:#fff"' : ''}>${svg(kind)}${state === 'here' ? `<span class="vt-pulse"${s.mode === 'truck' ? ' style="border-color:#4aa3ff"' : ''}></span>` : ''}</div>`;
      const atSea = state === 'here' && i > 0 && !last && stageOf(stops, i) === 'vessel';
      if (atSea) {
        const from = s.from ? { ...s.from, lng: wrapLng(s.from.lng) } : stops[i - 1];
        const seg = seaRoute(s.from || rawStops[i - 1], rawStops[i], s), e = shipEstimate(s, seg), mid = e ? e.est : seg[Math.floor(seg.length / 2)];
        shipPins(g, s);
        if (s.from && miles(stops[0], from) > 60) L.marker([from.lat, from.lng], { icon: L.divIcon({ html: `<div class="vt-pin" style="width:22px;height:22px;margin:6px;background:#EB0A1E;border-color:#fff;color:#fff">${svg('check')}</div>`, className: '', iconSize: [34, 34], iconAnchor: [17, 17] }) })
          .bindPopup(`<div class="vt-pop"><b>Departed</b><div>${esc(s.from.place || '')}</div></div>`).addTo(g);
        L.marker(mid, {
          icon: L.divIcon({ html: `<div class="vt-pin vt-here" style="background:#1d6fd6;border-color:#fff">${svg('ship')}<span class="vt-pulse" style="border-color:#5fb3ff"></span></div>`, className: '', iconSize: [34, 34], iconAnchor: [17, 17] }),
          zIndexOffset: 1000
        }).bindTooltip(esc(s.ship || 'On the vessel'), { permanent: true, direction: 'top', offset: [0, -18], className: 'vt-tip vt-tip-here' })
          .bindPopup(`<div class="vt-pop"><b>${esc(s.ship || 'On the vessel')}</b><div>Sailing to ${esc(s.place || '')}</div>${e && e.at ? `<div class="vt-pop-date">Last check-in ${fmtStamp(e.at)}</div>` : ''}</div>`).addTo(g);
        L.marker([s.lat, s.lng], { icon: L.divIcon({ html: `<div class="vt-pin vt-next" style="width:22px;height:22px;margin:6px;background:#050507;border-color:#5fb3ff;color:#5fb3ff">${svg('port')}</div>`, className: '', iconSize: [34, 34], iconAnchor: [17, 17] }) }).addTo(g);
        return;
      }
      const m = L.marker([s.lat, s.lng], {
        icon: L.divIcon({ html, className: '', iconSize: i === 0 ? [40, 40] : [34, 34], iconAnchor: i === 0 ? [20, 20] : [17, 17] }),
        zIndexOffset: state === 'here' ? 1000 : last ? 500 : 0
      }).addTo(g);
      const date = s.date ? `<div class="vt-pop-date">${fmtDate(s.date)}</div>` : '';
      m.bindPopup(`<div class="vt-pop"><b>${esc(s.label || s.name)}</b><div>${esc(s.place || s.name || '')}</div>${date}</div>`);
      const moving = state === 'here' && !last && i > 0 && stageOf(stops, i) === 'rail';
      const oname = originName(s);
      const tip = i === 0 ? (state === 'here' ? oname + ' · Now' : oname) : state === 'here' ? (last ? 'Arrived' : moving ? 'Last sighted' : s.unknown ? 'On the truck' : 'Now') : last ? 'McGrath Toyota' : '';
      if (tip && opts.labels !== false) m.bindTooltip(tip, { permanent: true, direction: 'top', offset: [0, -18], className: 'vt-tip' + (state === 'here' ? (last ? ' vt-tip-arrived' : s.mode === 'truck' ? ' vt-tip-truck' : ' vt-tip-here') : '') });
      if (opts.onClick) m.on('click', () => opts.onClick(i));
    });
    return g;
  }

  function fit(map, stops) {
    if (!stops.length) return;
    map.stop();
    const b = L.latLngBounds(stops.map((s) => [s.lat, wrapLng(s.lng)]));
    map.fitBounds(b.pad(0.25), { maxZoom: 9 });
  }

  function fmtDate(d) {
    if (!d) return '';
    const dt = new Date(d.length === 10 ? d + 'T12:00:00' : d);
    if (isNaN(dt)) return d;
    return dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  }

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  return { API, portShort, smoothSea, tight, shipEstimate, shipChecks, fmtPos, fmtStamp, PRESETS, MODES, STAGES, stageOf, planned, originName, miles, arc, seaRoute, splitAt, lineMiles, currentIndex, progress, baseLayers, drawRoute, fit, fmtDate, esc, svg };
})();
