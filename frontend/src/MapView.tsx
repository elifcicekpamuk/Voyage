import { MapContainer, TileLayer, CircleMarker, Popup, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import type { Coordinates, Place, Entry } from './types';
import 'leaflet/dist/leaflet.css';
import { useEffect, useState } from 'react';
import OfflineMap from './OfflineMap';

function Picker({ onPick, focus }: { onPick: (point: Coordinates) => void; focus: Coordinates | null }) {
  const map = useMap();
  useMapEvents({ click: event => onPick({ lat: event.latlng.lat, lng: ((event.latlng.lng + 180) % 360 + 360) % 360 - 180 }) });
  useEffect(() => { if (focus) map.flyTo([focus.lat, focus.lng], Math.min(map.getMaxZoom(), Math.max(map.getZoom(), 10))); }, [focus, map]);
  return null;
}
interface Props { demo?: boolean; places: Place[]; entries: Entry[]; selected: Coordinates | null; onPick: (point: Coordinates) => void; focus: Coordinates | null; onView: (id: string) => void }
export default function MapView({ demo = false, places, entries, selected, onPick, focus, onView }: Props) {
  const [tileError, setTileError] = useState(false);
  const offline = demo || tileError;
  return <div className="map-wrapper"><MapContainer center={[39, 35]} zoom={5} minZoom={2} maxZoom={demo ? 7 : 18} maxBounds={[[-85, -180], [85, 180]]} maxBoundsViscosity={1} className="map">
    {offline ? <OfflineMap/> : <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" eventHandlers={{tileerror: () => setTileError(true)}} />}
    <Picker onPick={onPick} focus={focus}/>
    {places.map((place, index) => <CircleMarker key={place.id} center={[place.latitude, place.longitude]} radius={9} pathOptions={{ color: '#fff', weight: 2, fillColor: '#345e4d', fillOpacity: 1 }}>
      {offline && place.city && places.findIndex(p => p.city === place.city) === index && <Tooltip permanent direction="top" offset={[0,-8]} className="offline-city-label">{place.city}</Tooltip>}
      <Popup><strong>{place.title}</strong><p>{place.city || 'Saved place'}</p>{entries.filter(entry => entry.location_id === place.id).map(entry => <button className="underline text-emerald-800 block" key={entry.id} onClick={() => onView(entry.id)}>{entry.date.slice(0, 10)} · View memory</button>)}</Popup>
    </CircleMarker>)}
    {selected && <CircleMarker center={[selected.lat, selected.lng]} radius={11} pathOptions={{ color: '#fff', weight: 3, fillColor: '#cd7950', fillOpacity: 1 }}/>}
  </MapContainer>{offline && <div role="status" className="map-tile-notice">{demo ? "Offline preview · country outlines, not street detail" : "Street map unavailable · showing offline country outlines."}{!demo && <button className="text-link" onClick={() => setTileError(false)}>Retry street map</button>}</div>}</div>;
}
