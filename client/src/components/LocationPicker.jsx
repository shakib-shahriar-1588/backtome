import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "../mapConfig.js";

const TARGET_ACCURACY = 1000;
const MAX_WAIT_MS = 20000;

function parseCoordinates(text) {
  const value = (text || "").trim();
  if (!value) return null;
  const patterns = [
    /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /[?&]q=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
  ];
  for (const re of patterns) {
    const m = value.match(re);
    if (m) return { lat: Number(m[1]), lng: Number(m[2]) };
  }
  const parts = value.split(/[\s,]+/).filter(Boolean);
  if (parts.length >= 2) {
    const lat = Number(parts[0]);
    const lng = Number(parts[1]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  }
  return null;
}

export default function LocationPicker({ value, onChange, height = 260 }) {
  const ref = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const watchIdRef = useRef(null);
  const timerRef = useRef(null);

  const [locating, setLocating] = useState(false);
  const [accuracy, setAccuracy] = useState(null);
  const [message, setMessage] = useState("");
  const [pasteText, setPasteText] = useState("");

  useEffect(() => {
    if (!ref.current) return;
    const map = L.map(ref.current, { scrollWheelZoom: false }).setView(
      value ? [value.lat, value.lng] : [23.75, 90.38],
      value ? 13 : 11
    );
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
    }).addTo(map);

    if (value) markerRef.current = L.marker([value.lat, value.lng]).addTo(map);
    map.on("click", (e) => {
      placeMarker(e.latlng.lat, e.latlng.lng, null);
      setMessage("");
    });

    mapRef.current = map;

    const fix = () => {
      try {
        map.invalidateSize({ animate: false });
      } catch {}
    };
    const t1 = setTimeout(fix, 100);
    const t2 = setTimeout(fix, 400);
    let obs;
    if (typeof ResizeObserver !== "undefined") {
      obs = new ResizeObserver(fix);
      obs.observe(ref.current);
    }

    return () => {
      stopWatch();
      clearTimeout(t1);
      clearTimeout(t2);
      obs?.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  function stopWatch() {
    if (watchIdRef.current != null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }

  function placeMarker(lat, lng, acc) {
    if (markerRef.current) markerRef.current.setLatLng([lat, lng]);
    else if (mapRef.current) markerRef.current = L.marker([lat, lng]).addTo(mapRef.current);
    onChange({ lat, lng });
    setAccuracy(acc);
  }

  function applyPastedCoordinates() {
    const parsed = parseCoordinates(pasteText);
    if (!parsed) {
      setMessage("Invalid coordinates. Paste like: 23.7465, 90.3760");
      return;
    }
    stopWatch();
    setLocating(false);
    placeMarker(parsed.lat, parsed.lng, null);
    mapRef.current?.flyTo([parsed.lat, parsed.lng], 15);
    setMessage(`Pin set to ${parsed.lat.toFixed(5)}, ${parsed.lng.toFixed(5)}`);
  }

  function useCurrentLocation() {
    setMessage("");
    if (!navigator.geolocation) {
      setMessage("Browser geolocation is unavailable.");
      return;
    }
    stopWatch();
    setLocating(true);
    let best = null;

    const onFix = (pos) => {
      const { latitude, longitude, accuracy } = pos.coords;
      if (!best || accuracy < best.accuracy) {
        best = { lat: latitude, lng: longitude, accuracy };
        placeMarker(latitude, longitude, accuracy);
        mapRef.current?.flyTo([latitude, longitude], accuracy <= TARGET_ACCURACY ? 15 : 11);
      }
      if (accuracy <= TARGET_ACCURACY) {
        stopWatch();
        setLocating(false);
        setMessage(`Located within ±${Math.round(accuracy)} m.`);
      }
    };

    const onError = (err) => {
      if (best) return;
      stopWatch();
      setLocating(false);
      setMessage(err.message || "Could not get location. Click map or paste coordinates.");
    };

    watchIdRef.current = navigator.geolocation.watchPosition(onFix, onError, {
      enableHighAccuracy: true,
      timeout: MAX_WAIT_MS,
      maximumAge: 0,
    });

    timerRef.current = setTimeout(() => {
      stopWatch();
      setLocating(false);
      if (best) setMessage(`Accuracy ±${best.accuracy >= 1000 ? `${(best.accuracy / 1000).toFixed(1)} km` : `${Math.round(best.accuracy)} m`}. You can drag/paste exact pin.`);
      else setMessage("No GPS fix. Click the map or paste coordinates.");
    }, MAX_WAIT_MS);
  }

  return (
    <div style={{ width: "100%" }}>
      <div
        ref={ref}
        style={{
          height,
          width: "100%",
          borderRadius: 14,
          border: "1px solid var(--border)",
          overflow: "hidden",
          position: "relative",
          zIndex: 0,
        }}
      />
      <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={useCurrentLocation} disabled={locating}>
          {locating ? "Finding..." : "Use current location"}
        </button>
        <span className="item-meta">
          Or click map {value ? `(${value.lat.toFixed(4)}, ${value.lng.toFixed(4)})` : ""}
        </span>
      </div>

      <div className="code-row" style={{ marginTop: 8 }}>
        <input
          className="input"
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
          placeholder="Paste coordinates or Google Maps link (23.7465, 90.3760)"
        />
        <button type="button" className="btn btn-secondary btn-sm" onClick={applyPastedCoordinates}>
          Set pin
        </button>
      </div>
      {accuracy != null && <span className="item-meta">Accuracy: ±{Math.round(accuracy)} m</span>}
      {message && <div className="item-meta" style={{ marginTop: 4 }}>{message}</div>}
    </div>
  );
}