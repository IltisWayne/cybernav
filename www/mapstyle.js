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
