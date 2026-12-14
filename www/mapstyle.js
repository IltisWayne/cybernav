// Eigener Neon-Kartenstil auf Basis von OpenStreetMap-Daten (OpenMapTiles-Schema, gehostet von OpenFreeMap).
// Farben zentral hier, damit man den Look leicht anpassen kann.
const C = {
  bg: '#07040a',
  land: '#0c0710',
  park: '#08130f',
  water: '#02131a',
  waterEdge: '#19e3d4',
  building: '#170a11',
  buildingTop: '#3a0f1f',
  buildingEdge: '#ff2a55',
  minor: '#5c1628',
  mid: '#c21f45',
  major: '#ff2f5b',
  motorway: '#ff6a3d',
  path: '#4b2232',
  rail: '#1c7480',
  labelStreet: '#ff9bb0',
  labelPlace: '#6ff6ff',
  labelSub: '#ff5c80',
  halo: '#05020a'
};

const NAME = ['coalesce', ['get', 'name:de'], ['get', 'name'], ['get', 'name:latin']];

function roadLayers(id, classes, color, w, minzoom, glow) {
  const filter = ['all', ['in', ['get', 'class'], ['literal', classes]], ['!=', ['get', 'brunnel'], 'tunnel']];
  const width = ['interpolate', ['exponential', 1.6], ['zoom'], 6, w[0], 12, w[1], 16, w[2], 20, w[3]];
  const layers = [];
  if (glow) {
    layers.push({
      id: id + '-glow', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom, filter,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': color, 'line-opacity': 0.35,
        'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 6, w[0] * 4, 12, w[1] * 4, 16, w[2] * 3, 20, w[3] * 2.5],
        'line-blur': ['interpolate', ['linear'], ['zoom'], 6, 3, 16, 10]
      }
    });
  }
  layers.push({
    id, type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom, filter,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': color, 'line-width': width }
  });
  return layers;
}

function cyberStyle() {
  return {
    version: 8,
    name: 'Neon',
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '© OpenStreetMap-Mitwirkende · OpenFreeMap' }
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': C.bg } },
      { id: 'landcover', type: 'fill', source: 'omt', 'source-layer': 'landcover',
        paint: { 'fill-color': C.land, 'fill-opacity': 0.8 } },
      { id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park',
        paint: { 'fill-color': C.park, 'fill-opacity': 0.9 } },
      { id: 'landuse', type: 'fill', source: 'omt', 'source-layer': 'landuse',
        filter: ['in', ['get', 'class'], ['literal', ['residential', 'commercial', 'industrial', 'retail']]],
        paint: { 'fill-color': '#0e0810' } },
      { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water',
        paint: { 'fill-color': C.water } },
      { id: 'water-edge', type: 'line', source: 'omt', 'source-layer': 'water',
        paint: { 'line-color': C.waterEdge, 'line-opacity': 0.55, 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.5, 16, 1.5], 'line-blur': 0.5 } },
      { id: 'waterway', type: 'line', source: 'omt', 'source-layer': 'waterway',
        paint: { 'line-color': '#0d5c66', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.5, 16, 3] } },
      { id: 'boundary', type: 'line', source: 'omt', 'source-layer': 'boundary',
        filter: ['<=', ['get', 'admin_level'], 4],
        paint: { 'line-color': C.waterEdge, 'line-opacity': 0.35, 'line-dasharray': [3, 3], 'line-width': 1 } },
      { id: 'aeroway', type: 'line', source: 'omt', 'source-layer': 'aeroway', minzoom: 11,
        filter: ['==', ['geometry-type'], 'LineString'],
        paint: { 'line-color': '#3b1a2a', 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 2, 16, 24] } },

      { id: 'tunnel', type: 'line', source: 'omt', 'source-layer': 'transportation',
        filter: ['==', ['get', 'brunnel'], 'tunnel'],
        paint: { 'line-color': C.mid, 'line-opacity': 0.3, 'line-dasharray': [2, 2],
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 16, 6] } },
      { id: 'path', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 14,
        filter: ['in', ['get', 'class'], ['literal', ['path', 'track']]],
        paint: { 'line-color': C.path, 'line-dasharray': [2, 1.5], 'line-width': ['interpolate', ['linear'], ['zoom'], 14, 0.8, 18, 2.5] } },
      { id: 'rail', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 10,
        filter: ['in', ['get', 'class'], ['literal', ['rail', 'transit']]],
        paint: { 'line-color': C.rail, 'line-dasharray': [4, 2], 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 16, 2] } },
      ...roadLayers('road-minor', ['minor', 'service'], C.minor, [0.2, 0.6, 3, 14], 12, false),
      ...roadLayers('road-mid', ['secondary', 'tertiary'], C.mid, [0.3, 1.2, 5, 20], 8, true),
      ...roadLayers('road-major', ['primary', 'trunk'], C.major, [0.6, 1.8, 6, 24], 5, true),
      ...roadLayers('road-motorway', ['motorway'], C.motorway, [0.8, 2.2, 7, 28], 4, true),

      { id: 'building-edge', type: 'line', source: 'omt', 'source-layer': 'building', minzoom: 14,
        paint: { 'line-color': C.buildingEdge, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0, 16, 0.35], 'line-width': 0.7 } },
      { id: 'building-3d', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 14,
        paint: {
          'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8], 0, C.building, 60, C.buildingTop, 150, '#5a1430'],
          'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 15.5, ['coalesce', ['get', 'render_height'], 8]],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.88
        } },

      { id: 'label-street', type: 'symbol', source: 'omt', 'source-layer': 'transportation_name', minzoom: 13,
        layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 13, 10, 18, 14], 'text-letter-spacing': 0.08,
          'text-transform': 'uppercase' },
        paint: { 'text-color': C.labelStreet, 'text-halo-color': C.halo, 'text-halo-width': 1.6 } },
      { id: 'label-suburb', type: 'symbol', source: 'omt', 'source-layer': 'place', minzoom: 11,
        filter: ['in', ['get', 'class'], ['literal', ['suburb', 'quarter', 'neighbourhood', 'village', 'hamlet']]],
        layout: { 'text-field': NAME, 'text-font': ['Noto Sans Bold'], 'text-transform': 'uppercase',
          'text-size': ['interpolate', ['linear'], ['zoom'], 11, 10, 16, 14], 'text-letter-spacing': 0.25 },
        paint: { 'text-color': C.labelSub, 'text-halo-color': C.halo, 'text-halo-width': 2, 'text-opacity': 0.85 } },
      { id: 'label-city', type: 'symbol', source: 'omt', 'source-layer': 'place',
        filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]],
        layout: { 'text-field': NAME, 'text-font': ['Noto Sans Bold'], 'text-transform': 'uppercase',
          'text-size': ['interpolate', ['linear'], ['zoom'], 5, 11, 12, 20], 'text-letter-spacing': 0.3 },
        paint: { 'text-color': C.labelPlace, 'text-halo-color': C.halo, 'text-halo-width': 2.2 } }
    ]
  };
}


// ───────────────────────── Stil „Aquarell“: handgemalte Landschaft ─────────────────────────
const A = {
  paper: '#f1e7cf', grass: '#e2e5bd', wood: '#b9d29c', sand: '#efdcae', park: '#c8dea4', town: '#ebe0c6',
  water: '#a9d2e4', waterEdge: '#79b0cf', river: '#8ec1db',
  bLow: '#ecd6b4', bHigh: '#d7a07c',
  minor: ['#fbf7ec', '#d8c7a6'], mid: ['#fbf0cc', '#cfad76'], major: ['#f5d68b', '#c3964c'], motorway: ['#eeb089', '#b47552'],
  path: '#b39874', rail: '#978776',
  labelStreet: '#6a553f', labelSub: '#86724f', labelPlace: '#3d5b3e', halo: '#fbf6ea'
};
function paintedRoad(id, classes, colors, w, minzoom) {
  const filter = ['all', ['in', ['get', 'class'], ['literal', classes]], ['!=', ['get', 'brunnel'], 'tunnel']];
  const width = (f) => ['interpolate', ['exponential', 1.6], ['zoom'], 6, w[0] * f, 12, w[1] * f, 16, w[2] * f, 20, w[3] * f];
  return [
    { id: id + '-case', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom, filter,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': colors[1], 'line-width': width(1.5), 'line-blur': 0.6 } },
    { id, type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom, filter,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': colors[0], 'line-width': width(1), 'line-blur': 0.3 } }
  ];
}
function aquarellStyle() {
  const s = cyberStyle();
  s.name = 'Aquarell';
  s.layers = [
    { id: 'bg', type: 'background', paint: { 'background-color': A.paper } },
    { id: 'landcover', type: 'fill', source: 'omt', 'source-layer': 'landcover',
      paint: { 'fill-color': ['match', ['get', 'class'], 'wood', A.wood, 'forest', A.wood, 'sand', A.sand, 'wetland', '#cfe0c4', A.grass], 'fill-opacity': 0.85, 'fill-antialias': false } },
    { id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': A.park, 'fill-opacity': 0.9 } },
    { id: 'landuse', type: 'fill', source: 'omt', 'source-layer': 'landuse',
      filter: ['in', ['get', 'class'], ['literal', ['residential', 'commercial', 'industrial', 'retail']]],
      paint: { 'fill-color': A.town, 'fill-opacity': 0.8 } },
    { id: 'water-shade', type: 'line', source: 'omt', 'source-layer': 'water',
      paint: { 'line-color': A.waterEdge, 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 2, 16, 7], 'line-blur': ['interpolate', ['linear'], ['zoom'], 8, 2, 16, 6], 'line-opacity': 0.55 } },
    { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': A.water } },
    { id: 'water-edge', type: 'line', source: 'omt', 'source-layer': 'water',
      paint: { 'line-color': A.waterEdge, 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.6, 16, 1.6], 'line-opacity': 0.8 } },
    { id: 'waterway', type: 'line', source: 'omt', 'source-layer': 'waterway',
      paint: { 'line-color': A.river, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.8, 16, 4] } },
    { id: 'boundary', type: 'line', source: 'omt', 'source-layer': 'boundary', filter: ['<=', ['get', 'admin_level'], 4],
      paint: { 'line-color': '#a8977a', 'line-opacity': 0.6, 'line-dasharray': [3, 2], 'line-width': 1.2 } },
    { id: 'path', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 14,
      filter: ['in', ['get', 'class'], ['literal', ['path', 'track']]],
      paint: { 'line-color': A.path, 'line-dasharray': [1.5, 1.5], 'line-width': ['interpolate', ['linear'], ['zoom'], 14, 0.8, 18, 2.2] } },
    { id: 'rail', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 10,
      filter: ['in', ['get', 'class'], ['literal', ['rail', 'transit']]],
      paint: { 'line-color': A.rail, 'line-dasharray': [3, 2], 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 16, 2] } },
    ...paintedRoad('road-minor', ['minor', 'service'], A.minor, [0.2, 0.6, 3, 14], 12),
    ...paintedRoad('road-mid', ['secondary', 'tertiary'], A.mid, [0.3, 1.2, 5, 20], 8),
    ...paintedRoad('road-major', ['primary', 'trunk'], A.major, [0.6, 1.8, 6, 24], 5),
    ...paintedRoad('road-motorway', ['motorway'], A.motorway, [0.8, 2.2, 7, 28], 4),
    { id: 'building-3d', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 14,
      paint: {
        'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8], 0, A.bLow, 40, A.bHigh, 120, '#c08a6c'],
        'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 15.5, ['*', 0.8, ['coalesce', ['get', 'render_height'], 8]]],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': 0.9
      } },
    { id: 'label-street', type: 'symbol', source: 'omt', 'source-layer': 'transportation_name', minzoom: 13,
      layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 13, 10, 18, 14] },
      paint: { 'text-color': A.labelStreet, 'text-halo-color': A.halo, 'text-halo-width': 2 } },
    { id: 'label-suburb', type: 'symbol', source: 'omt', 'source-layer': 'place', minzoom: 11,
      filter: ['in', ['get', 'class'], ['literal', ['suburb', 'quarter', 'neighbourhood', 'village', 'hamlet']]],
      layout: { 'text-field': NAME, 'text-font': ['Noto Sans Italic'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 11, 11, 16, 15], 'text-letter-spacing': 0.08 },
      paint: { 'text-color': A.labelSub, 'text-halo-color': A.halo, 'text-halo-width': 2 } },
    { id: 'label-city', type: 'symbol', source: 'omt', 'source-layer': 'place',
      filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]],
      layout: { 'text-field': NAME, 'text-font': ['Noto Sans Bold'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 5, 12, 12, 22], 'text-letter-spacing': 0.05 },
      paint: { 'text-color': A.labelPlace, 'text-halo-color': A.halo, 'text-halo-width': 2.5 } }
  ];
  return s;
}

// Alles, was sich je Stil unterscheidet
const THEMES = {
  neon: {
    label: 'NEON', style: cyberStyle,
    route: { glow: '#f7e600', core: '#f7e600', flow: '#000', flowOpacity: 0.55, glowBlur: 10, glowOpacity: 0.45 },
    me: '<svg viewBox="0 0 40 40"><polygon points="20,3 34,35 20,27 6,35" fill="#000" stroke="#5ff6ff" stroke-width="3"/><polygon points="20,11 27,29 20,25 13,29" fill="#5ff6ff"/></svg>',
    goal: '<div class="goal"></div>',
    radar: { bg: 'rgba(4,10,14,.85)', grid: 'rgba(95,246,255,.25)', sweep: '95,246,255', route: '#f7e600', dest: '#ff2f5b', me: '#5ff6ff', ring: 'rgba(255,47,91,.8)', glow: true }
  },
  aquarell: {
    label: 'AQUA', style: aquarellStyle,
    route: { glow: '#ffffff', core: '#3f86c9', flow: '#ffffff', flowOpacity: 0.7, glowBlur: 3, glowOpacity: 0.95 },
    me: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="15" fill="#fffaf0" stroke="#6a553f" stroke-width="1.5"/><path d="M20 7 L29 28 L20 23 L11 28 Z" fill="#e0664f" stroke="#8a3a2a" stroke-width="1.2" stroke-linejoin="round"/></svg>',
    goal: '<svg class="house" viewBox="0 0 48 56"><path d="M24 54 C 14 40 6 33 6 22 A18 18 0 0 1 42 22 C 42 33 34 40 24 54 Z" fill="#fffaf0" stroke="#6a553f" stroke-width="2"/><path d="M13 24 L24 13 L35 24 Z" fill="#d9573f" stroke="#8a3a2a" stroke-width="1.5" stroke-linejoin="round"/><rect x="16" y="24" width="16" height="10" fill="#f3e2bf" stroke="#6a553f" stroke-width="1.5"/><rect x="22" y="27" width="4" height="7" fill="#7a5a3c"/></svg>',
    radar: { bg: 'rgba(251,246,234,.95)', grid: 'rgba(106,85,63,.25)', sweep: null, route: '#3f86c9', dest: '#d9573f', me: '#d9573f', ring: 'rgba(106,85,63,.7)', glow: false, compass: true }
  }
};
