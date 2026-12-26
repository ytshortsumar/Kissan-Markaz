import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import EquipmentMap from "../components/EquipmentMap.jsx";
import { useAuth } from "../context/useAuth.js";
import {
  ALL_PAKISTAN_DISTRICTS,
  INITIAL_LAUNCH_AREA,
  PAKISTAN_PROVINCES,
  findDistrictCoords,
} from "../data/pakistanLocations.js";
import { CITY_PAGES } from "../data/citySeoData.js";
import { apiRequest, CATEGORY_LABELS, formatPKR } from "../utils/api.js";
import { optimizeImageUrl, usePageSeo } from "../utils/useSeo.js";
import "./equipment_list.css";

export default function EquipmentList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isAuthenticated, updateStoredUser } = useAuth();

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [category, setCategory] = useState(searchParams.get("category") || "all");
  const [province, setProvince] = useState(searchParams.get("province") || "all");
  const [district, setDistrict] = useState(searchParams.get("district") || "all");
  const [location, setLocation] = useState(searchParams.get("location") || "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") || "");
  const [startDate, setStartDate] = useState(searchParams.get("startDate") || "");
  const [endDate, setEndDate] = useState(searchParams.get("endDate") || "");
  const [radiusKm, setRadiusKm] = useState(searchParams.get("radiusKm") || "");
  const [userLat, setUserLat] = useState(searchParams.get("lat") || "");
  const [userLng, setUserLng] = useState(searchParams.get("lng") || "");
  const [sort, setSort] = useState(searchParams.get("sort") || "newest");
  const [page, setPage] = useState(Number(searchParams.get("page")) || 1);
  const [viewMode, setViewMode] = useState("grid");

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [gpsLoading, setGpsLoading] = useState(false);

  const favoriteIds = new Set(
    (user?.favorites || []).map((fav) => (typeof fav === "string" ? fav : fav._id)),
  );

  const equipmentListSchema =
    items.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: "Verified Agricultural Machinery in Dera Ghazi Khan Division",
          itemListElement: items.map((item, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            name: item.name,
            url: `https://kissanmarkaz-website.web.app/equipment/${item._id}`,
          })),
        }
      : null;

  usePageSeo({
    title: "Tractor, Harvester & Machinery Rent — DG Khan Division | Kissan Markaz",
    description:
      "Search verified tractor kiraya, harvester rent, seed drills, sprayers, and water pumps across Dera Ghazi Khan, Muzaffargarh, Kot Addu, Layyah, Taunsa, and Rajanpur.",
    canonicalPath: "/equipment",
    structuredData: equipmentListSchema,
  });

  useEffect(() => {
    let active = true;

    const query = new URLSearchParams();
    if (search.trim()) query.set("search", search.trim());
    if (category && category !== "all") query.set("category", category);
    if (province && province !== "all") query.set("province", province);
    if (district && district !== "all") query.set("district", district);
    if (location.trim()) query.set("location", location.trim());
    if (maxPrice) query.set("maxPrice", maxPrice);
    if (startDate && endDate) {
      query.set("startDate", startDate);
      query.set("endDate", endDate);
    }
    if (userLat && userLng) {
      query.set("lat", userLat);
      query.set("lng", userLng);
      if (radiusKm) query.set("radiusKm", radiusKm);
    }
    if (sort) query.set("sort", sort);
    query.set("page", String(page));
    query.set("limit", viewMode === "map" ? "24" : "9");

    apiRequest(`/api/equipment?${query.toString()}`)
      .then((res) => {
        if (!active) return;
        setErrorMessage("");
        setItems(res.equipment || []);
        setPagination(res.pagination || { page: 1, pages: 1, total: 0 });
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(err.message || "Could not load equipment listings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    search,
    category,
    province,
    district,
    location,
    maxPrice,
    startDate,
    endDate,
    userLat,
    userLng,
    radiusKm,
    sort,
    page,
    viewMode,
  ]);

  function handleDetectLiveGPS() {
    if (!navigator.geolocation) {
      setErrorMessage("GPS location is not supported by this browser.");
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        setUserLat(lat);
        setUserLng(lng);
        if (!radiusKm) setRadiusKm("50");
        setSort("nearest");
        setDistrict("all");
        setPage(1);
        setGpsLoading(false);
      },
      () => {
        setErrorMessage("Could not access GPS. You can filter by Province & District.");
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function handleToggleFavorite(equipmentId) {
    if (!isAuthenticated) return;
    try {
      const res = await apiRequest(`/api/auth/favorites/${equipmentId}`, {
        method: "PATCH",
      });
      if (res.user) updateStoredUser(res.user);
    } catch {
      // ignore
    }
  }

  function handleFilterSubmit(event) {
    event.preventDefault();
    setPage(1);
    const nextParams = new URLSearchParams();
    if (search.trim()) nextParams.set("search", search.trim());
    if (category !== "all") nextParams.set("category", category);
    if (province !== "all") nextParams.set("province", province);
    if (district !== "all") nextParams.set("district", district);
    if (location.trim()) nextParams.set("location", location.trim());
    if (maxPrice) nextParams.set("maxPrice", maxPrice);
    if (startDate) nextParams.set("startDate", startDate);
    if (endDate) nextParams.set("endDate", endDate);
    if (userLat && userLng) {
      nextParams.set("lat", userLat);
      nextParams.set("lng", userLng);
      if (radiusKm) nextParams.set("radiusKm", radiusKm);
    }
    if (sort !== "newest") nextParams.set("sort", sort);
    setSearchParams(nextParams);
  }

  function handleReset() {
    setSearch("");
    setCategory("all");
    setProvince("all");
    setDistrict("all");
    setLocation("");
    setMaxPrice("");
    setStartDate("");
    setEndDate("");
    setRadiusKm("");
    setUserLat("");
    setUserLng("");
    setSort("newest");
    setPage(1);
    setSearchParams({});
  }

  const mapCenter =
    userLat && userLng
      ? { lat: Number(userLat), lng: Number(userLng) }
      : district !== "all"
        ? findDistrictCoords(district)
        : INITIAL_LAUNCH_AREA.coordinates;

  const districtOptions =
    province === "all"
      ? ALL_PAKISTAN_DISTRICTS
      : (PAKISTAN_PROVINCES[province] || []).map((d) => ({ ...d, province }));

  return (
    <main className="eq-page">
      <Navbar />

      <section className="eq-container">
        <header className="eq-header">
          <div>
            <h1>Agricultural Machinery</h1>
            <p className="eq-subtitle">
              Browse verified tractors, harvesters, and field implements across Dera Ghazi Khan Division (other districts coming soon).
            </p>
          </div>
          <div className="eq-header-right">
            <p className="eq-count">
              {pagination.total} {pagination.total === 1 ? "machine" : "machines"} found
            </p>
            <div className="eq-view-toggle">
              <button
                type="button"
                className={viewMode === "grid" ? "is-active" : ""}
                onClick={() => setViewMode("grid")}
              >
                Grid View
              </button>
              <button
                type="button"
                className={viewMode === "map" ? "is-active" : ""}
                onClick={() => setViewMode("map")}
              >
                Map View
              </button>
            </div>
          </div>
        </header>

        <nav className="eq-city-links" aria-label="City machinery pages">
          <span className="eq-city-label">City Pages:</span>
          {CITY_PAGES.map((c) => (
            <Link key={c.slug} to={`/city/${c.slug}`} className="eq-city-pill">
              {c.district}
            </Link>
          ))}
        </nav>

        <form className="eq-filters" onSubmit={handleFilterSubmit}>
          <div className="eq-filter-field">
            <label htmlFor="eq-search">Keyword</label>
            <input
              id="eq-search"
              type="text"
              placeholder="Tractor, Massey, harvester..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="eq-filter-field">
            <label htmlFor="eq-category">Category</label>
            <select
              id="eq-category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All categories</option>
              {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="eq-filter-field">
            <label htmlFor="eq-province">Province</label>
            <select
              id="eq-province"
              value={province}
              onChange={(e) => {
                setProvince(e.target.value);
                setDistrict("all");
                setPage(1);
              }}
            >
              <option value="all">All DG Khan Division</option>
              {Object.keys(PAKISTAN_PROVINCES).map((p) => {
                const locked = p !== "Punjab";
                return (
                  <option key={p} value={p} disabled={locked}>
                    {locked ? `🔒 ${p} (Coming Soon)` : p}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="eq-filter-field">
            <label htmlFor="eq-district">District</label>
            <select
              id="eq-district"
              value={district}
              onChange={(e) => {
                setDistrict(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All DG Khan Districts</option>
              {districtOptions.map((d) => (
                <option
                  key={`${d.province}-${d.name}`}
                  value={d.name}
                  disabled={Boolean(d.locked)}
                >
                  {d.locked
                    ? `🔒 ${d.name} (Coming Soon)`
                    : `${d.name} (Live)`}
                </option>
              ))}
            </select>
          </div>

          <div className="eq-filter-field">
            <label htmlFor="eq-location">Tehsil / Village</label>
            <input
              id="eq-location"
              type="text"
              placeholder="e.g. Kot Chutta, Taunsa"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>

          <div className="eq-filter-field">
            <label htmlFor="eq-max-price">Max Price (PKR)</label>
            <input
              id="eq-max-price"
              type="number"
              min="0"
              placeholder="e.g. 15000"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
            />
          </div>

          <div className="eq-filter-field">
            <label htmlFor="eq-start">Available From</label>
            <input
              id="eq-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>

          <div className="eq-filter-field">
            <label htmlFor="eq-end">Available To</label>
            <input
              id="eq-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>

          <div className="eq-filter-field">
            <label htmlFor="eq-radius">GPS Radius</label>
            <select
              id="eq-radius"
              value={radiusKm}
              onChange={(e) => setRadiusKm(e.target.value)}
              disabled={!userLat || !userLng}
            >
              <option value="">All distances</option>
              <option value="15">Within 15 km</option>
              <option value="30">Within 30 km</option>
              <option value="50">Within 50 km</option>
              <option value="100">Within 100 km</option>
            </select>
          </div>

          <div className="eq-filter-field">
            <label htmlFor="eq-sort">Sort by</label>
            <select
              id="eq-sort"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
            >
              <option value="newest">Newest first</option>
              {userLat && userLng && <option value="nearest">Nearest to me</option>}
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>

          <div className="eq-filter-actions eq-filter-actions-wide">
            <button
              type="button"
              className="eq-btn-gps"
              onClick={handleDetectLiveGPS}
              disabled={gpsLoading}
            >
              {gpsLoading
                ? "Detecting GPS..."
                : userLat
                  ? "GPS Active"
                  : "Use Live GPS"}
            </button>
            <button type="submit" className="eq-btn-primary">
              Apply filters
            </button>
            <button type="button" className="eq-btn-secondary" onClick={handleReset}>
              Reset
            </button>
          </div>
        </form>

        {errorMessage && (
          <div className="eq-state eq-error" role="alert">
            {errorMessage}
          </div>
        )}

        {loading ? (
          <div className="eq-state">Loading available machinery...</div>
        ) : items.length === 0 ? (
          <div className="eq-state">
            <h3>No machinery found</h3>
            <p>Try widening your district, radius, date range, or price filter.</p>
          </div>
        ) : viewMode === "map" ? (
          <div className="eq-map-wrap">
            <EquipmentMap items={items} center={mapCenter} />
          </div>
        ) : (
          <div className="eq-grid">
            {items.map((item, idx) => {
              const isFav = favoriteIds.has(item._id);
              return (
                <article key={item._id} className="eq-card">
                  <div className="eq-card-image">
                    {item.operatorIncluded && (
                      <span className="eq-offer-badge">
                        Offer · Operator Included
                      </span>
                    )}
                    {item.images?.[0] ? (
                      <img
                        src={optimizeImageUrl(item.images[0], 720)}
                        alt={`${CATEGORY_LABELS[item.category] || "Farm machinery"} — ${item.name} in ${item.district || item.location}`}
                        loading={idx < 3 ? "eager" : "lazy"}
                        decoding="async"
                      />
                    ) : (
                      <div className="eq-card-placeholder">
                        {CATEGORY_LABELS[item.category] || "Machinery"}
                      </div>
                    )}
                    {isAuthenticated && user?.role === "farmer" && (
                      <button
                        type="button"
                        className={`eq-fav-btn ${isFav ? "is-saved" : ""}`}
                        onClick={() => handleToggleFavorite(item._id)}
                        title={isFav ? "Remove from saved" : "Save machine"}
                      >
                        {isFav ? "Saved" : "Save"}
                      </button>
                    )}
                  </div>

                  <div className="eq-card-body">
                    <div className="eq-card-top-meta">
                      <span className="eq-card-cat">
                        {CATEGORY_LABELS[item.category] || item.category}
                      </span>
                      {item.equipmentCode && (
                        <span className="eq-card-dist">{item.equipmentCode}</span>
                      )}
                      {item.distanceKm !== undefined && item.distanceKm !== null && (
                        <span className="eq-card-dist">
                          {item.distanceKm} km away
                        </span>
                      )}
                    </div>

                    <h2>{item.name}</h2>
                    <p className="eq-card-meta">
                      {item.location}
                      {item.district && !item.location?.includes(item.district)
                        ? `, ${item.district}`
                        : ""}
                      {item.owner?.name ? ` · ${item.owner.name}` : ""}
                    </p>
                    <p className="eq-card-inclusions">
                      {item.operatorIncluded ? "Operator included" : "Operator optional"}
                      {" · "}
                      {item.fuelIncluded ? "Fuel included" : "Fuel separate"}
                      {item.reviewCount > 0 && (
                        <>
                          {" · "}
                          <strong className="eq-card-rating">
                            ★ {item.ratingAverage} ({item.reviewCount})
                          </strong>
                        </>
                      )}
                    </p>
                    {item.operatorIncluded && (
                      <p className="eq-offer-note">
                        Operator Included Offer — Cannot be rented without operator
                      </p>
                    )}
                    {item.description && (
                      <p className="eq-card-desc">{item.description}</p>
                    )}

                    <div className="eq-card-rates">
                      {item.pricePerDay && (
                        <span>
                          <strong>{formatPKR(item.pricePerDay)}</strong> / day
                        </span>
                      )}
                      {item.pricePerHour && (
                        <span>
                          <strong>{formatPKR(item.pricePerHour)}</strong> / hr
                        </span>
                      )}
                      {item.pricePerAcre && (
                        <span>
                          <strong>{formatPKR(item.pricePerAcre)}</strong> / acre
                        </span>
                      )}
                    </div>

                    <Link to={`/equipment/${item._id}`} className="eq-card-link">
                      {!isAuthenticated || user?.role === "farmer"
                        ? "View details & book"
                        : "View machine details"}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {viewMode === "grid" && pagination.pages > 1 && (
          <div className="eq-pagination">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </button>
            <span>
              Page {pagination.page} of {pagination.pages}
            </span>
            <button
              type="button"
              disabled={page >= pagination.pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        )}
      </section>

      <Footer />
    </main>
  );
}
