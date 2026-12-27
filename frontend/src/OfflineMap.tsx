import { useMap, useMapEvents, GeoJSON, Marker } from 'react-leaflet';
import { divIcon } from 'leaflet';
import type { FeatureCollection, Geometry } from 'geojson';
import { useState } from 'react';
import worldJson from './assets/world-countries.geojson?raw';

interface CountryLabel { name: string; lat: number; lon: number; minLabel: number }
const countries = JSON.parse(worldJson) as FeatureCollection<Geometry, CountryLabel>;
const labels = countries.features.map(({properties}) => properties).filter(p =>
  Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) < 85
).map(p => {
  const label = document.createElement('span');
  label.textContent = p.name;
  return { ...p, icon: divIcon({ html: label, className: 'offline-country-label', iconSize: [0, 0] }) };
});

export default function OfflineMap() {
  const map = useMap();
  const [zoom, setZoom] = useState(map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });
  return <>
    <GeoJSON data={countries} interactive={false}
      attribution='Map data: <a href="https://www.naturalearthdata.com/">Natural Earth</a>'
      style={{ color: '#aeb9a4', weight: 1, fillColor: '#e7e8d5', fillOpacity: 1, opacity: 1 }}/>
    {labels.filter(p => p.minLabel <= zoom - 0.5).map(p =>
      <Marker key={p.name + p.lat + p.lon} position={[p.lat,p.lon]} icon={p.icon} interactive={false} keyboard={false}/>)}
  </>;
}
