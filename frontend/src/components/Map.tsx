import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";

const pin = L.divIcon({
  className: "driver-pin",
  iconSize: [44, 44],
  iconAnchor: [22, 22],
  html: '<img src="/favicon.svg" alt="Driver" style="width:44px;height:44px;border-radius:12px;box-shadow:0 0 0 4px #39ff14">',
});

function Follow({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.panTo([lat, lng]);
  }, [map, lat, lng]);
  return null;
}

export function TrackingMap({ lat, lng }: { lat: number; lng: number }) {
  return (
    <div className="isolate h-72 overflow-hidden rounded-2xl border border-line">
      <MapContainer center={[lat, lng]} zoom={14} className="size-full" scrollWheelZoom={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={[lat, lng]} icon={pin} />
        <Follow lat={lat} lng={lng} />
      </MapContainer>
    </div>
  );
}
