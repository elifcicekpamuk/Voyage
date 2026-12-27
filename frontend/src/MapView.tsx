import { MapContainer, TileLayer, CircleMarker, Popup, useMap, useMapEvents } from 'react-leaflet';
import type { Coordinates, Place, Entry } from './types';
import 'leaflet/dist/leaflet.css';
import { useEffect, useState } from 'react';

function Picker({ onPick, focus }: { onPick: (point: Coordinates) => void; focus: Coordinates | null }) {
  const map = useMap();
  useMapEvents({ click: event => onPick({ lat: event.latlng.lat, lng: ((event.latlng.lng + 180) % 360 + 360) % 360 - 180 }) });
  useEffect(() => { if (focus) map.flyTo([focus.lat, focus.lng], Math.max(map.getZoom(), 10)); }, [focus, map]);
  return null;
}
interface Props { places: Place[]; entries: Entry[]; selected: Coordinates | null; onPick: (point: Coordinates) => void; focus: Coordinates | null; onView: (id: string) => void }
export default function MapView({ places, entries, selected, onPick, focus, onView }: Props) {
  const [tileError, setTileError] = useState(false);
  return <div className="map-wrapper"><MapContainer center={[39, 35]} zoom={5} minZoom={2} className="map">
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" eventHandlers={{tileerror: () => setTileError(true), tileload: () => setTileError(false)}} />
    <Picker onPick={onPick} focus={focus}/>
    {places.map(place => <CircleMarker key={place.id} center={[place.latitude, place.longitude]} radius={9} pathOptions={{ color: '#fff', weight: 2, fillColor: '#345e4d', fillOpacity: 1 }}>
      <Popup><strong>{place.title}</strong><p>{place.city || 'Saved place'}</p>{entries.filter(entry => entry.location_id === place.id).map(entry => <button className="underline text-emerald-800 block" key={entry.id} onClick={() => onView(entry.id)}>{entry.date.slice(0, 10)} · View memory</button>)}</Popup>
    </CircleMarker>)}
    {selected && <CircleMarker center={[selected.lat, selected.lng]} radius={11} pathOptions={{ color: '#fff', weight: 3, fillColor: '#cd7950', fillOpacity: 1 }}/>}
  </MapContainer>{tileError && <div role="status" className="map-tile-notice">Map tiles could not load. Check your internet connection; saved pins remain available.</div>}</div>;
}
