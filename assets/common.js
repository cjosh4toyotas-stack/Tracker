// Shared map + data helpers for the client page and the admin page.
window.VT = (function () {
  // Common Toyota origins and the dealership. Coordinates are city-level.
  const PRESETS = [
    { group: 'Destination', name: 'McGrath Toyota of Iowa City', place: 'Iowa City, IA', lat: 41.6465, lng: -91.5635 },
    { group: 'Plants', name: 'Toyota Kentucky (TMMK)', place: 'Georgetown, KY', lat: 38.2246, lng: -84.553 },
    { group: 'Plants', name: 'Toyota Indiana (TMMI)', place: 'Princeton, IN', lat: 38.3631, lng: -87.618 },
    { group: 'Plants', name: 'Toyota Texas (TMMTX)', place: 'San Antonio, TX', lat: 29.259, lng: -98.528 },
    { group: 'Plants', name: 'Toyota Mississippi (TMMMS)', place: 'Blue Springs, MS', lat: 34.405, lng: -88.87 },
    { group: 'Plants', name: 'Mazda Toyota Manufacturing (MTM)', place: 'Huntsville, AL', lat: 34.66, lng: -86.83 },
    { group: 'Plants', name: 'Toyota Canada (TMMC)', place: 'Cambridge, ON', lat: 43.4, lng: -80.37 },
    { group: 'Plants', name: 'Toyota Canada (TMMC)', place: 'Woodstock, ON', lat: 43.13, lng: -80.7 },
    { group: 'Plants', name: 'Toyota Guanajuato (TMMGT)', place: 'Apaseo el Grande, MX', lat: 20.56, lng: -100.68 },
    { group: 'Plants', name: 'Toyota Baja California (TMMBC)', place: 'Tijuana, MX', lat: 32.47, lng: -116.88 },
    { group: 'Ports', name: 'Port of Long Beach', place: 'Long Beach, CA', lat: 33.76, lng: -118.21 },
    { group: 'Ports', name: 'Port of Portland', place: 'Portland, OR', lat: 45.61, lng: -122.75 },
    { group: 'Ports', name: 'Port of Jacksonville', place: 'Jacksonville, FL', lat: 30.4, lng: -81.55 },
    { group: 'Ports', name: 'Port of Baltimore', place: 'Baltimore, MD', lat: 39.25, lng: -76.53 }
  ];

  const MODES = { rail: 'Rail', truck: 'Truck', ship: 'Ship', plant: 'Plant' };

  // Shipping stages shown to the client, in order.
  const STAGES = [
    { key: 'origin', short: 'Origin', label: 'Left the origin', note: 'Your vehicle has left where it started and is headed for the rail line.' },
    { key: 'rail', short: 'On the train', label: 'On the train', note: 'Your vehicle is riding the train toward a rail yard closer to Iowa City.' },
    { key: 'yard', short: 'At the rail yard', label: 'At the rail yard', note: 'Your vehicle is off the train and waiting at the rail yard to be loaded on a truck.' },
    { key: 'truck', short: 'On the truck', label: 'On the truck', note: 'Your vehicle is on a car hauler for the last stretch to McGrath Toyota.' },
    { key: 'arrived', short: 'At McGrath', label: 'Arrived at McGrath Toyota', note: 'Your vehicle is here at McGrath Toyota.' }
  ];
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
    return out;
  }

  // Index of the stop the vehicle is at now (last stop marked done/current).
  function currentIndex(stops) {
    let idx = -1;
    stops.forEach((s, i) => { if (s.status === 'done' || s.status === 'current') idx = i; });
    return Math.max(idx, 0);
  }

  function progress(stops) {
    if (stops.length < 2) return { pct: 0, traveled: 0, total: 0 };
    const cur = currentIndex(stops);
    let total = 0, traveled = 0;
    for (let i = 1; i < stops.length; i++) {
      const d = stops[i].miles || miles(stops[i - 1], stops[i]);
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
    const street = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 19, attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
    });
    const rail = L.tileLayer('https://{s}.tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png', {
      maxZoom: 19, opacity: 0.75, subdomains: 'abc',
      attribution: 'Rail lines &copy; OpenRailwayMap (CC-BY-SA)'
    });
    return { satellite: L.layerGroup([sat, labels]), dark: street, rail };
  }

  const ICONS = {
    plant: '<path d="M3 21V10l5 3V10l5 3V6l8 4v11z"/>',
    rail: '<path d="M6 3h12a2 2 0 0 1 2 2v9a3 3 0 0 1-3 3l2 3h-2l-2-3H9l-2 3H5l2-3a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2zm1 3v5h10V6zm1 8a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm8 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"/>',
    truck: '<path d="M2 6h12v9h1V9h4l3 4v4h-2a2.5 2.5 0 0 1-5 0H9a2.5 2.5 0 0 1-5 0H2zm15 5v2h3l-1.5-2zM6.5 16.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm10 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"/>',
    ship: '<path d="M4 15l8-11 8 11zm-2 2h20l-2 4H4z"/>',
    dealer: '<path d="M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7zm0 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/>',
    check: '<path d="M9.5 16.6 4.9 12l-1.8 1.8 6.4 6.4L21 8.7l-1.8-1.8z"/>'
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">${ICONS[k] || ICONS.rail}</svg>`;

  // Draws the route on a Leaflet map and returns the layer group.
  function drawRoute(map, stops, opts = {}) {
    const g = L.layerGroup().addTo(map);
    if (!stops.length) return g;
    const cur = currentIndex(stops);
    for (let i = 1; i < stops.length; i++) {
      const pts = stops[i].path && stops[i].path.length > 1 ? stops[i].path : arc(stops[i - 1], stops[i]);
      const done = i <= cur;
      const truck = stops[i].mode === 'truck';
      if (done) {
        L.polyline(pts, { color: '#EB0A1E', weight: 9, opacity: 0.25 }).addTo(g);
        L.polyline(pts, { color: '#ff2a3d', weight: 4, opacity: 1 }).addTo(g);
      } else {
        L.polyline(pts, { color: '#ffffff', weight: 3, opacity: 0.85, dashArray: truck ? '2 8' : '10 10' }).addTo(g);
      }
    }
    stops.forEach((s, i) => {
      const last = i === stops.length - 1;
      const state = i < cur ? 'done' : i === cur ? 'here' : 'next';
      const kind = last ? 'dealer' : state === 'done' ? 'check' : (s.mode || 'rail');
      const html = i === 0
        ? `<div class="vt-pin vt-origin" style="width:40px;height:40px;padding:0;background:#EB0A1E;border:2px solid #fff;border-radius:50%;overflow:hidden"><img src="assets/toyota-logo.png" alt="Toyota" width="36" height="36" style="width:36px;height:36px;display:block">${state === 'here' ? '<span class="vt-pulse"></span>' : ''}</div>`
        : `<div class="vt-pin vt-${state}${last ? ' vt-dest' : ''}"${state === 'done' && !last ? ' style="background:#EB0A1E;border-color:#fff;color:#fff;width:28px;height:28px;margin:3px"' : ''}>${svg(kind)}${state === 'here' ? '<span class="vt-pulse"></span>' : ''}</div>`;
      const m = L.marker([s.lat, s.lng], {
        icon: L.divIcon({ html, className: '', iconSize: i === 0 ? [40, 40] : [34, 34], iconAnchor: i === 0 ? [20, 20] : [17, 17] }),
        zIndexOffset: state === 'here' ? 1000 : last ? 500 : 0
      }).addTo(g);
      const date = s.date ? `<div class="vt-pop-date">${fmtDate(s.date)}</div>` : '';
      m.bindPopup(`<div class="vt-pop"><b>${esc(s.label || s.name)}</b><div>${esc(s.place || s.name || '')}</div>${date}</div>`);
      const tip = i === 0 ? (state === 'here' ? 'Origin · Now' : 'Origin') : state === 'here' ? (last ? 'Arrived' : 'Now') : last ? 'McGrath Toyota' : '';
      if (tip && opts.labels !== false) m.bindTooltip(tip, { permanent: true, direction: 'top', offset: [0, -18], className: 'vt-tip' + (state === 'here' ? ' vt-tip-here' : '') });
      if (opts.onClick) m.on('click', () => opts.onClick(i));
    });
    return g;
  }

  function fit(map, stops) {
    if (!stops.length) return;
    map.stop();
    const b = L.latLngBounds(stops.map((s) => [s.lat, s.lng]));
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

  return { PRESETS, MODES, STAGES, stageOf, miles, arc, currentIndex, progress, baseLayers, drawRoute, fit, fmtDate, esc, svg };
})();
