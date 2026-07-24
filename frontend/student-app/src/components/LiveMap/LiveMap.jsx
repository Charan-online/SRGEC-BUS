import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
} from "react-leaflet";

import L from "leaflet";

import "leaflet/dist/leaflet.css";

import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

import {
  studentLocation,
  collegeLocation,
} from "../../data/busRoute";

// Fix default Leaflet marker icons
delete L.Icon.Default.prototype._getIconUrl;

L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

function LiveMap({ busLocation, travelledRoute }) {
  return (
    <div className="rounded-3xl overflow-hidden shadow-xl">
      <MapContainer
        center={busLocation}
        zoom={13}
        scrollWheelZoom={true}
        className="h-[500px] w-full"
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Route travelled by the bus */}
        <Polyline
          positions={travelledRoute}
          pathOptions={{
            color: "#2563eb",
            weight: 6,
          }}
        />

        {/* Student Marker */}
        <Marker position={studentLocation}>
          <Popup>
            📍 Student Location
          </Popup>
        </Marker>

        {/* Moving Bus Marker */}
        <Marker position={busLocation}>
          <Popup>
            🚌 <strong>SRGEC-12</strong>
            <br />
            Live Bus Tracking
          </Popup>
        </Marker>

        {/* College Marker */}
        <Marker position={collegeLocation}>
          <Popup>
            🏫 SRGEC College
          </Popup>
        </Marker>
      </MapContainer>
    </div>
  );
}

export default LiveMap;