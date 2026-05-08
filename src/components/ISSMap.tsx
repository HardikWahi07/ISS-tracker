"use client";

import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect } from "react";

// Fix for default marker icon in Leaflet + React
const icon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

const issIcon = L.icon({
  iconUrl: "https://upload.wikimedia.org/wikipedia/commons/d/d0/International_Space_Station.svg",
  iconSize: [50, 50],
  iconAnchor: [25, 25],
});

function ChangeView({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center);
  }, [center, map]);
  return null;
}

interface ISSMapProps {
  position: [number, number];
  trajectory: [number, number][];
}

export default function ISSMap({ position, trajectory }: ISSMapProps) {
  return (
    <div className="h-[400px] w-full rounded-xl overflow-hidden shadow-2xl border border-white/10 glass">
      <MapContainer
        center={position}
        zoom={3}
        scrollWheelZoom={true}
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ChangeView center={position} />
        <Polyline positions={trajectory} color="#ef4444" weight={3} opacity={0.8} />
        <Marker position={position} icon={issIcon}>
          <Popup>
            <div className="text-center font-bold">
              ISS Current Position
              <br />
              Lat: {position[0].toFixed(4)}
              <br />
              Lng: {position[1].toFixed(4)}
            </div>
          </Popup>
        </Marker>
      </MapContainer>
    </div>
  );
}
