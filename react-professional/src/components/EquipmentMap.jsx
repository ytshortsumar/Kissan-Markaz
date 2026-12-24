import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { INITIAL_LAUNCH_AREA } from "../data/pakistanLocations.js";
import { CATEGORY_LABELS, formatPKR } from "../utils/api.js";
import "./EquipmentMap.css";

function createMachinePin() {
  return L.divIcon({
    className: "km-eq-pin-wrap",
    html: '<span class="km-eq-pin"></span>',
    iconSize: [22, 22],
    iconAnchor: [11, 22],
  });
}

export default function EquipmentMap({ items, center }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialLat = center?.lat ?? INITIAL_LAUNCH_AREA.coordinates.lat;
    const initialLng = center?.lng ?? INITIAL_LAUNCH_AREA.coordinates.lng;

    const map = L.map(containerRef.current).setView([initialLat, initialLng], 9);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapRef.current || !layerRef.current) return;

    const layer = layerRef.current;
    layer.clearLayers();

    const bounds = [];

    items.forEach((item) => {
      const coords = item.locationGeo?.coordinates;
      if (!Array.isArray(coords) || coords.length !== 2) return;
      const [lng, lat] = coords;
      bounds.push([lat, lng]);

      const rate = item.pricePerDay
        ? `${formatPKR(item.pricePerDay)} / day`
        : item.pricePerHour
          ? `${formatPKR(item.pricePerHour)} / hr`
          : formatPKR(item.pricePerAcre);

      const distText =
        item.distanceKm !== undefined && item.distanceKm !== null
          ? `<br/><span>${item.distanceKm} km away</span>`
          : "";

      const popupHtml = `
        <div class="km-map-popup">
          <span class="km-map-cat">${CATEGORY_LABELS[item.category] || item.category}</span>
          <strong>${item.name}</strong>
          <p>${item.location}${distText}</p>
          <p class="km-map-rate">${rate}</p>
          <a href="/equipment/${item._id}">View &amp; Book &rarr;</a>
        </div>
      `;

      L.marker([lat, lng], { icon: createMachinePin() })
        .bindPopup(popupHtml)
        .addTo(layer);
    });

    if (bounds.length > 0) {
      mapRef.current.fitBounds(bounds, { padding: [40, 40], maxZoom: 12 });
    } else if (center?.lat && center?.lng) {
      mapRef.current.setView([center.lat, center.lng], 9);
    }
  }, [items, center]);

  return <div className="km-eq-map" ref={containerRef} />;
}
