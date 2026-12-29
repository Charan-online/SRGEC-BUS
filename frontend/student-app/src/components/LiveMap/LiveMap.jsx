import { useEffect, useState, useRef } from 'react'
import { MapContainer, TileLayer, CircleMarker, Popup, Tooltip, Polyline, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { useBus } from '../../hooks/useBus'

function MovingBus({ bus }) {
  const marker = useRef(null)
  const { lat, lng } = bus.location
  useEffect(() => {
    const layer = marker.current
    const from = layer.getLatLng()
    const start = performance.now()
    const instant =
      matchMedia('(prefers-reduced-motion: reduce)').matches || from.distanceTo([lat, lng]) > 400
    let frame
    function move(now) {
      const t = instant ? 1 : Math.min(1, (now - start) / 1100)
      layer.setLatLng([from.lat + (lat - from.lat) * t, from.lng + (lng - from.lng) * t])
      if (t < 1) frame = requestAnimationFrame(move)
    }
    frame = requestAnimationFrame(move)
    return () => cancelAnimationFrame(frame)
  }, [lat, lng])
  const [center] = useState(() => [lat, lng])
  return (
    <CircleMarker
      ref={marker}
      center={center}
      radius={11}
      pathOptions={{ color: 'white', fillColor: '#047857', fillOpacity: 1 }}
    >
      <Tooltip permanent direction="left">
        Bus {bus.id}
      </Tooltip>
      <Popup>Bus {bus.id}</Popup>
    </CircleMarker>
  )
}

function Follow({ lat, lng }) {
  const map = useMap()
  useEffect(() => {
    map.panTo([lat, lng], {
      animate: !matchMedia('(prefers-reduced-motion: reduce)').matches,
      duration: 1.1,
    })
  }, [map, lat, lng])
  return null
}

export default function LiveMap() {
  const { bus } = useBus()
  const [follow, setFollow] = useState(false)
  const [error, setError] = useState(false)
  const { lat, lng } = bus.location
  const points = bus.stops.map((s) => [s.lat, s.lng])
  return (
    <section className="panel">
      <div className="flex justify-between gap-3 flex-wrap mb-3">
        <h2>Live bus location</h2>
        <label>
          <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} /> Follow
          bus
        </label>
      </div>
      <MapContainer
        bounds={[...points, [lat, lng]]}
        boundsOptions={{ padding: [36, 36], maxZoom: 15 }}
        scrollWheelZoom={false}
        className="h-[45vh] min-h-64 w-full isolate rounded-xl"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          eventHandlers={{ tileerror: () => setError(true) }}
        />
        <Polyline positions={points} pathOptions={{ color: '#2563eb', dashArray: '6 8' }} />
        {bus.stops.map((stop, i) => (
          <CircleMarker
            key={stop.name}
            center={points[i]}
            radius={stop.name === bus.stop ? 10 : 6}
            pathOptions={{
              color: '#1d4ed8',
              fillColor: stop.name === bus.stop ? '#FFB000' : 'white',
              fillOpacity: 1,
            }}
          >
            <Tooltip
              permanent={stop.name === bus.stop || i === bus.stops.length - 1}
              direction={i === bus.stops.length - 1 ? 'left' : 'right'}
            >
              {stop.name}
              {stop.name === bus.stop ? ' · Your stop' : ''}
            </Tooltip>
            <Popup>{stop.name}</Popup>
          </CircleMarker>
        ))}
        <MovingBus key={bus.id + ':' + bus.trip} bus={bus} />
        {follow && <Follow lat={lat} lng={lng} />}
      </MapContainer>
      <p className="text-sm text-slate-600 mt-3">
        Updated {bus.at ? new Date(bus.at).toLocaleTimeString('en-IN') : 'time unavailable'} · Green
        marker · Bus {bus.id} ({lat.toFixed(5)}, {lng.toFixed(5)})
      </p>
      <p className="text-sm text-slate-600">Dashed line · Planned stop sequence</p>
      {error && <p role="status">Some map tiles could not load.</p>}
    </section>
  )
}
