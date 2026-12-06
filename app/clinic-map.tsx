"use client";

import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import type { ClinicLocation } from "@/lib/types";

export default function ClinicMap({ locations, emptyText }: { locations: ClinicLocation[]; emptyText: string }) {
  return <div className="clinic-map-wrap" aria-label="Map of registered clinic locations">
    <MapContainer className="clinic-map" center={[15.4, 47.2]} zoom={6} minZoom={5} maxZoom={17} scrollWheelZoom={false}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {locations.map(location => <CircleMarker
        key={location.id}
        center={[location.latitude, location.longitude]}
        radius={location.verified ? 10 : 7}
        pathOptions={{ color: location.verified ? "#187554" : "#687b72", weight: 2, fillColor: location.verified ? "#36a879" : "#aab6af", fillOpacity: .88 }}
      >
        <Popup><div className="map-popup"><b>{location.name}</b><span>{location.kind} · {location.city}، {location.area}</span><small>{location.verified ? "Team verified" : "Approximate demo location"}</small></div></Popup>
      </CircleMarker>)}
    </MapContainer>
    {locations.length === 0 && <div className="map-empty">{emptyText}</div>}
  </div>;
}
