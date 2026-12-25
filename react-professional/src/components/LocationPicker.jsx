import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  INITIAL_LAUNCH_AREA,
  PAKISTAN_PROVINCES,
  findDistrictCoords,
  getDistrictTehsils,
  isDistrictUnlocked,
} from "../data/pakistanLocations.js";
import "./LocationPicker.css";

function createPinIcon() {
  return L.divIcon({
    className: "km-map-pin-wrap",
    html: '<span class="km-map-pin"></span>',
    iconSize: [24, 24],
    iconAnchor: [12, 24],
  });
}

export default function LocationPicker({
  value,
  onChange,
  compact = false,
  title = "Location & Real-Time GPS Coordinates",
}) {
  const province = value?.province || INITIAL_LAUNCH_AREA.province;
  const district = value?.district || INITIAL_LAUNCH_AREA.district;
  const tehsil = value?.tehsil || "";
  const lat =
    value?.lat !== undefined && value?.lat !== null
      ? Number(value.lat)
      : INITIAL_LAUNCH_AREA.coordinates.lat;
  const lng =
    value?.lng !== undefined && value?.lng !== null
      ? Number(value.lng)
      : INITIAL_LAUNCH_AREA.coordinates.lng;

  const [detecting, setDetecting] = useState(false);
  const [geoStatus, setGeoStatus] = useState("");
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const valueRef = useRef({ province, district, tehsil, lat, lng });

  useEffect(() => {
    onChangeRef.current = onChange;
    valueRef.current = { province, district, tehsil, lat, lng };
  }, [onChange, province, district, tehsil, lat, lng]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current).setView([lat, lng], 11);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(map);

    const marker = L.marker([lat, lng], {
      draggable: true,
      icon: createPinIcon(),
    }).addTo(map);

    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      const next = {
        ...valueRef.current,
        lat: Number(pos.lat.toFixed(6)),
        lng: Number(pos.lng.toFixed(6)),
      };
      onChangeRef.current?.(next);
      setGeoStatus(`Pin moved to ${next.lat}, ${next.lng}`);
    });

    map.on("click", (e) => {
      const next = {
        ...valueRef.current,
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      };
      marker.setLatLng([next.lat, next.lng]);
      onChangeRef.current?.(next);
      setGeoStatus(`Selected coordinates: ${next.lat}, ${next.lng}`);
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
      mapRef.current.setView([lat, lng], mapRef.current.getZoom());
    }
  }, [lat, lng]);

  function handleProvinceChange(nextProvince) {
    if (nextProvince !== "Punjab") return;
    const districts = PAKISTAN_PROVINCES[nextProvince] || [];
    const first = districts.find((d) => !d.locked) || districts[0];
    onChange?.({
      province: nextProvince,
      district: first?.name || INITIAL_LAUNCH_AREA.district,
      tehsil: "",
      lat: first?.lat ?? INITIAL_LAUNCH_AREA.coordinates.lat,
      lng: first?.lng ?? INITIAL_LAUNCH_AREA.coordinates.lng,
    });
  }

  function handleDistrictChange(nextDistrict) {
    if (!isDistrictUnlocked(nextDistrict)) return;
    const coords = findDistrictCoords(nextDistrict);
    const tehsils = getDistrictTehsils(nextDistrict);
    onChange?.({
      province: "Punjab",
      district: nextDistrict,
      tehsil: tehsils[0] || "",
      lat: coords.lat,
      lng: coords.lng,
    });
  }

  function handleDetectGPS() {
    if (!navigator.geolocation) {
      setGeoStatus("GPS is not supported by your browser. Please pick on the map.");
      return;
    }

    setDetecting(true);
    setGeoStatus("Fetching your live GPS coordinates...");

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const nextLat = Number(position.coords.latitude.toFixed(6));
        const nextLng = Number(position.coords.longitude.toFixed(6));
        let detectedArea = tehsil;
        let detectedDistrict = district;

        try {
          const resp = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${nextLat}&lon=${nextLng}`,
          );
          if (resp.ok) {
            const data = await resp.json();
            const addr = data.address || {};
            detectedArea =
              addr.village ||
              addr.town ||
              addr.suburb ||
              addr.county ||
              addr.road ||
              detectedArea;
            if (addr.city || addr.state_district) {
              detectedDistrict = addr.city || addr.state_district;
            }
          }
        } catch {
          // Reverse geocoding is optional; coordinates already succeeded
        }

        onChange?.({
          province: "Punjab",
          district: isDistrictUnlocked(detectedDistrict)
            ? detectedDistrict
            : district,
          tehsil: detectedArea,
          lat: nextLat,
          lng: nextLng,
        });
        setGeoStatus(
          isDistrictUnlocked(detectedDistrict)
            ? `Live GPS locked: ${nextLat}, ${nextLng}`
            : `GPS pinned (${nextLat}, ${nextLng}). Note: Service is currently live only in Dera Ghazi Khan Division.`,
        );
        setDetecting(false);
      },
      (err) => {
        setGeoStatus(
          err.code === 1
            ? "Location permission denied. You can select your district or click on the map."
            : "Could not lock GPS signal. Click on the map or select your district.",
        );
        setDetecting(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }

  const provinceDistricts = PAKISTAN_PROVINCES[province] || [];
  const districtTehsils = getDistrictTehsils(district);

  return (
    <div className={`km-loc-picker ${compact ? "km-loc-compact" : ""}`}>
      <div className="km-loc-head">
        <div>
          <strong>{title}</strong>
          <p>
            Currently live across Dera Ghazi Khan Division (other districts are locked — coming soon).
          </p>
        </div>
        <button
          type="button"
          className="km-gps-btn"
          onClick={handleDetectGPS}
          disabled={detecting}
        >
          {detecting ? "Detecting GPS..." : "Use Live GPS"}
        </button>
      </div>

      <div className="km-loc-grid">
        <div className="km-loc-field">
          <label>Province / Territory</label>
          <select
            value={province}
            onChange={(e) => handleProvinceChange(e.target.value)}
          >
            {Object.keys(PAKISTAN_PROVINCES).map((prov) => {
              const locked = prov !== "Punjab";
              return (
                <option key={prov} value={prov} disabled={locked}>
                  {locked ? `🔒 ${prov} (Coming Soon)` : `${prov} — Live`}
                </option>
              );
            })}
          </select>
        </div>

        <div className="km-loc-field">
          <label>District (DG Khan Division)</label>
          <select
            value={
              provinceDistricts.some((d) => d.name === district && !d.locked)
                ? district
                : INITIAL_LAUNCH_AREA.district
            }
            onChange={(e) => handleDistrictChange(e.target.value)}
          >
            {provinceDistricts.map((d) => (
              <option key={d.name} value={d.name} disabled={Boolean(d.locked)}>
                {d.locked
                  ? `🔒 ${d.name} (Coming Soon)`
                  : `${d.name} (Live)`}
              </option>
            ))}
          </select>
        </div>

        <div className="km-loc-field">
          <label>Tehsil / Area</label>
          <select
            value={districtTehsils.includes(tehsil) ? tehsil : "__custom__"}
            onChange={(e) => {
              const val = e.target.value;
              onChange?.({
                province,
                district,
                tehsil: val === "__custom__" ? "" : val,
                lat,
                lng,
              });
            }}
          >
            <option value="__custom__">Select Tehsil or type below...</option>
            {districtTehsils.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          {!districtTehsils.includes(tehsil) && (
            <input
              type="text"
              style={{ marginTop: "6px" }}
              placeholder="Enter tehsil, village, or chak..."
              value={tehsil}
              onChange={(e) =>
                onChange?.({ province, district, tehsil: e.target.value, lat, lng })
              }
            />
          )}
        </div>

        <div className="km-loc-field">
          <label>Coordinates (Lat, Lng)</label>
          <input type="text" readOnly value={`${lat}, ${lng}`} />
        </div>
      </div>

      {geoStatus && <p className="km-loc-status">{geoStatus}</p>}

      <div className="km-loc-map" ref={mapContainerRef} />
    </div>
  );
}
