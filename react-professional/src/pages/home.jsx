import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { useAuth } from "../context/useAuth.js";
import {
  ALL_PAKISTAN_DISTRICTS,
  INITIAL_LAUNCH_AREA,
} from "../data/pakistanLocations.js";
import { apiRequest, CATEGORY_LABELS, formatPKR } from "../utils/api.js";
import "./home.css";

const equipmentCategories = [
  { key: "tractor", label: "Tractors & Land Prep" },
  { key: "harvester", label: "Combine Harvesters" },
  { key: "seeder", label: "Seed Drills & Planters" },
  { key: "sprayer", label: "Crop Sprayers" },
  { key: "water_pump", label: "Irrigation Pumps" },
];

export default function Home() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const [searchCategory, setSearchCategory] = useState("all");
  const [searchDistrict, setSearchDistrict] = useState(
    INITIAL_LAUNCH_AREA.district,
  );
  const [detecting, setDetecting] = useState(false);
  const [featured, setFeatured] = useState([]);
  const [loadingFeatured, setLoadingFeatured] = useState(true);

  useEffect(() => {
    let active = true;
    apiRequest("/api/equipment?limit=4")
      .then((res) => {
        if (active) setFeatured(res.equipment || []);
      })
      .catch(() => {
        if (active) setFeatured([]);
      })
      .finally(() => {
        if (active) setLoadingFeatured(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function handleQuickSearch(event) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (searchCategory && searchCategory !== "all") {
      params.set("category", searchCategory);
    }
    if (searchDistrict && searchDistrict !== "all") {
      params.set("district", searchDistrict);
    }
    navigate(`/equipment${params.toString() ? `?${params.toString()}` : ""}`);
  }

  function handleNearMeGPS() {
    if (!navigator.geolocation) {
      navigate("/equipment");
      return;
    }
    setDetecting(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const params = new URLSearchParams();
        if (searchCategory !== "all") params.set("category", searchCategory);
        params.set("lat", pos.coords.latitude.toFixed(6));
        params.set("lng", pos.coords.longitude.toFixed(6));
        params.set("radiusKm", "50");
        params.set("sort", "nearest");
        setDetecting(false);
        navigate(`/equipment?${params.toString()}`);
      },
      () => {
        setDetecting(false);
        navigate("/equipment");
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  return (
    <div className="home-page">
      <Navbar />

      <main className="home-main">
        <section className="home-hero" aria-labelledby="home-heading">
          <div className="home-hero-copy">
            <p className="home-hero-kicker">
              Live in Dera Ghazi Khan Division (Other Districts Coming Soon)
            </p>
            <h1 id="home-heading">
              Book reliable farm machinery when your field needs it.
            </h1>
            <p className="home-hero-lead">
              Compare verified tractors, harvesters, seed drills, and operators
              near your farm—with transparent daily, hourly, or per-acre rates.
            </p>
            <div className="home-hero-actions">
              <Link className="home-primary-button" to="/equipment">
                Browse machinery
              </Link>
              {isAuthenticated ? (
                <Link className="home-secondary-link" to="/dashboard">
                  {user?.role === "owner" ? "Manage my equipment" : "Open my dashboard"}
                </Link>
              ) : (
                <Link className="home-secondary-link" to="/signup?role=owner">
                  List your equipment
                </Link>
              )}
            </div>
          </div>

          <div className="home-hero-image">
            <img
              src="https://images.unsplash.com/photo-1527847263472-aa5338d178b8?auto=format&fit=crop&w=1400&q=85"
              alt="Agricultural tractor working on farmland at golden hour"
            />
          </div>
        </section>

        <section className="home-search-bar" aria-label="Quick equipment search">
          <form className="home-search-form" onSubmit={handleQuickSearch}>
            <div className="home-search-field">
              <label htmlFor="quick-category">Machine type</label>
              <select
                id="quick-category"
                value={searchCategory}
                onChange={(e) => setSearchCategory(e.target.value)}
              >
                <option value="all">All categories</option>
                {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="home-search-field">
              <label htmlFor="quick-district">District</label>
              <select
                id="quick-district"
                value={searchDistrict}
                onChange={(e) => setSearchDistrict(e.target.value)}
              >
                <option value="all">All DG Khan Division</option>
                {ALL_PAKISTAN_DISTRICTS.map((d) => (
                  <option
                    key={`${d.province}-${d.name}`}
                    value={d.name}
                    disabled={Boolean(d.locked)}
                  >
                    {d.locked
                      ? `🔒 ${d.name} (${d.province}) — Coming Soon`
                      : `${d.name} — Live`}
                  </option>
                ))}
              </select>
            </div>

            <div className="home-search-btns">
              <button type="submit" className="home-search-submit">
                Search
              </button>
              <button
                type="button"
                className="home-gps-btn"
                onClick={handleNearMeGPS}
                disabled={detecting}
              >
                {detecting ? "Locating..." : "Near me (GPS)"}
              </button>
            </div>
          </form>
        </section>

        <section
          className="home-equipment-section"
          id="equipment"
          aria-labelledby="equipment-heading"
        >
          <div className="home-section-heading">
            <div>
              <h2 id="equipment-heading">Browse by work</h2>
              <p>
                Choose the equipment category your land needs right now.
              </p>
            </div>
            <Link className="home-text-link" to="/equipment">
              View all listings &rarr;
            </Link>
          </div>

          <ul className="home-equipment-list">
            {equipmentCategories.map((type) => (
              <li key={type.key}>
                <Link to={`/equipment?category=${type.key}`}>{type.label}</Link>
              </li>
            ))}
          </ul>

          {!loadingFeatured && featured.length > 0 && (
            <div className="home-featured-block">
              <h3 className="home-featured-title">Available machinery</h3>
              <div className="home-featured-grid">
                {featured.map((item) => (
                  <Link
                    key={item._id}
                    to={`/equipment/${item._id}`}
                    className="home-featured-card"
                  >
                    <div className="home-featured-img-wrap">
                      {item.images?.[0] ? (
                        <img src={item.images[0]} alt={item.name} />
                      ) : (
                        <div className="home-featured-placeholder">
                          {CATEGORY_LABELS[item.category] || "Machinery"}
                        </div>
                      )}
                    </div>
                    <div className="home-featured-body">
                      <span className="home-featured-cat">
                        {CATEGORY_LABELS[item.category] || item.category}
                      </span>
                      <h4>{item.name}</h4>
                      <p className="home-featured-loc">
                        {item.district || item.location}
                        {item.owner?.name ? ` · ${item.owner.name}` : ""}
                      </p>
                      <p className="home-featured-price">
                        {item.pricePerDay
                          ? `${formatPKR(item.pricePerDay)} / day`
                          : item.pricePerHour
                            ? `${formatPKR(item.pricePerHour)} / hour`
                            : `${formatPKR(item.pricePerAcre)} / acre`}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="home-join-section" id="join">
          <div className="home-join-intro">
            <h2>Built for farmers and machinery owners.</h2>
            <p>
              Verified accounts, real availability calendars, and clear booking
              records from request to completion.
            </p>
          </div>
          <div className="home-join-options">
            <article id="for-farmers">
              <h3>For farmers</h3>
              <p>
                Search available machines near your chak or tehsil, check exact
                estimates, and book without middlemen.
              </p>
              <Link to="/signup?role=farmer">
                Create farmer account &rarr;
              </Link>
            </article>
            <article id="for-owners">
              <h3>For owners &amp; operators</h3>
              <p>
                Upload your machinery photos and verification documents, set your
                rates, and manage bookings in one place.
              </p>
              <Link to="/signup?role=owner">
                Register as provider &rarr;
              </Link>
            </article>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
