/**
 * Geographic boundaries for the Charlotte, Mint Hill, and Matthews, NC metro area.
 * Shared by both the Leaflet map (initial view + panning limits) and the geocoder
 * (bounding box so address lookups stay local).
 */
export const CLT_MAP_CONFIG = {
  /** Center point covering Charlotte, Mint Hill, and Matthews */
  center: [35.205, -80.78] as [number, number],
  defaultZoom: 11,
  minZoom: 10,
  maxZoom: 18,
  /** Southwest and Northeast corners for Leaflet maxBounds */
  bounds: {
    south: 34.98,
    west: -81.08,
    north: 35.42,
    east: -80.52,
  },
  /** Free, keyless CartoDB Voyager street-map tiles */
  tileUrl: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
  tileAttribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
};
