import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "../mapConfig.js";

const dotIcon = (color, active) =>
  L.divIcon({
    className: "",
    html: `<span style="display:block;width:${active ? 20 : 15}px;height:${active ? 20 : 15}px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 0 0 4px rgba(114,121,255,.28), 0 2px 8px rgba(0,0,0,.4)"></span>`,
    iconSize: [active ? 20 : 15, active ? 20 : 15],
    iconAnchor: [active ? 10 : 7.5, active ? 10 : 7.5],
  });

export default function MapView({ items, height = 360, selectedId, onSelect }) {
  const ref = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef(new Map());

  useEffect(() => {
    if (!ref.current) return;
    const map = L.map(ref.current, { zoomControl: true, scrollWheelZoom: false }).setView([23.75, 90.38], 11);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
    }).addTo(map);
    mapRef.current = map;

    const fixSize = () => {
      try {
        map.invalidateSize({ animate: false });
      } catch {}
    };
    const t1 = setTimeout(fixSize, 100);
    const t2 = setTimeout(fixSize, 350);

    let observer;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(fixSize);
      observer.observe(ref.current);
    }
    window.addEventListener("resize", fixSize);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener("resize", fixSize);
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markersRef.current.forEach((m) => map.removeLayer(m));
    markersRef.current.clear();

    const bounds = [];
    items.forEach((item) => {
      if (!item.coordinates?.lat || !item.coordinates?.lng) return;
      const color = item.type === "lost" ? "#f45d9d" : "#8e9bff";
      const isSel = String(selectedId) === String(item._id);
      const marker = L.marker([item.coordinates.lat, item.coordinates.lng], {
        icon: dotIcon(color, isSel),
      }).addTo(map);

      const where = [item.upazila, item.district].filter(Boolean).join(", ");
      marker.bindPopup(
        `<div style="font-family:sans-serif;min-width:150px">
          <strong>${item.title}</strong><br/>
          <span style="font-size:12px;opacity:.8">${item.type.toUpperCase()}${where ? ` · ${where}` : ""}</span><br/>
          <a href="/items/${item._id}" style="font-weight:700;font-size:12px">View details →</a>
        </div>`
      );
      if (onSelect) marker.on("click", () => onSelect(item));
      markersRef.current.set(String(item._id), marker);
      bounds.push([item.coordinates.lat, item.coordinates.lng]);
    });

    if (bounds.length > 1) map.fitBounds(L.latLngBounds(bounds).pad(0.25));
    else if (bounds.length === 1) map.setView(bounds[0], 14);

    setTimeout(() => map.invalidateSize({ animate: false }), 80);
  }, [items, selectedId]);

  useEffect(() => {
    if (!selectedId || !mapRef.current) return;
    const item = items.find((i) => String(i._id) === String(selectedId));
    if (item?.coordinates?.lat) {
      mapRef.current.flyTo([item.coordinates.lat, item.coordinates.lng], 14, { duration: 0.6 });
      markersRef.current.get(String(selectedId))?.openPopup();
    }
  }, [selectedId, items]);

  return <div ref={ref} className="map-box" style={{ height, width: "100%" }} />;
}