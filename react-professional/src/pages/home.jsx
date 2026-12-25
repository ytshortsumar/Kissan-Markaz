import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { useAuth } from "../context/useAuth.js";
import {
  ALL_PAKISTAN_DISTRICTS,
  DG_KHAN_DIVISION_DISTRICTS,
  INITIAL_LAUNCH_AREA,
} from "../data/pakistanLocations.js";
import { apiRequest, CATEGORY_LABELS, formatPKR } from "../utils/api.js";
import { usePageSeo } from "../utils/useSeo.js";
import "./home.css";

const equipmentCategories = [
  { num: "01", key: "tractor", label: "Tractors & Land Prep", sub: "Deep plowing & haulage" },
  { num: "02", key: "harvester", label: "Combine Harvesters", sub: "Wheat, rice & grain" },
  { num: "03", key: "seeder", label: "Seed Drills & Planters", sub: "Precision row seeding" },
  { num: "04", key: "sprayer", label: "Crop Sprayers", sub: "Uniform boom coverage" },
  { num: "05", key: "water_pump", label: "Irrigation Pumps", sub: "Solar & diesel water flow" },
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

  usePageSeo({
    title: "Kissan Markaz — Farm Machinery Rental in Dera Ghazi Khan Division",
    description:
      "Rent verified tractors, combine harvesters, seed drills, sprayers, and operators across Dera Ghazi Khan, Taunsa, Muzaffargarh, Kot Addu, Layyah, and Rajanpur with a transparent 1% fee.",
    canonicalPath: "/",
  });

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
              Dera Ghazi Khan Division · Live Marketplace
            </p>
            <h1 id="home-heading">
              Book reliable farm machinery when your field needs it.
            </h1>
            <p className="home-hero-lead">
              Direct rentals from CNIC-verified machinery owners across Dera Ghazi Khan,
              Taunsa, Muzaffargarh, Kot Addu, Layyah, and Rajanpur — transparent daily,
              hourly, or per-acre rates with just a 1% platform fee.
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
                  List your equipment &rarr;
                </Link>
              )}
            </div>

            <dl className="home-hero-stats">
              <div>
                <dt>Platform Commission</dt>
                <dd>1% Only</dd>
              </div>
              <div>
                <dt>Active Coverage</dt>
                <dd>6 Districts</dd>
              </div>
              <div>
                <dt>Provider Check</dt>
                <dd>CNIC &amp; Docs</dd>
              </div>
            </dl>
          </div>

          <figure className="home-hero-figure">
            <div className="home-hero-image">
              <img
                src="https://images.unsplash.com/photo-1527847263472-aa5338d178b8?auto=format&fit=crop&w=1400&q=85"
                alt="Agricultural tractor working on farmland at golden hour in Punjab"
              />
            </div>
            <figcaption className="home-hero-caption">
              Indus Basin Mechanization — Verified hubs across DG Khan Division
            </figcaption>
          </figure>
        </section>

        <section className="home-search-strip" aria-label="Quick equipment search">
          <form className="home-search-form" onSubmit={handleQuickSearch}>
            <div className="home-search-field">
              <label htmlFor="quick-category">Machinery Type</label>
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
              <label htmlFor="quick-district">District (DG Khan Division)</label>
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
                Find Equipment
              </button>
              <button
                type="button"
                className="home-gps-btn"
                onClick={handleNearMeGPS}
                disabled={detecting}
              >
                {detecting ? "Locating..." : "Near Me (GPS)"}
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
              <p className="home-eyebrow">Field Operations</p>
              <h2 id="equipment-heading">Browse by work required</h2>
            </div>
            <Link className="home-text-link" to="/equipment">
              View full catalog &rarr;
            </Link>
          </div>

          <ul className="home-ledger-list">
            {equipmentCategories.map((type) => (
              <li key={type.key}>
                <Link to={`/equipment?category=${type.key}`}>
                  <span className="home-ledger-num">{type.num}</span>
                  <span className="home-ledger-title">{type.label}</span>
                  <span className="home-ledger-sub">{type.sub}</span>
                  <span className="home-ledger-arrow" aria-hidden="true">&rarr;</span>
                </Link>
              </li>
            ))}
          </ul>

          {!loadingFeatured && featured.length > 0 && (
            <div className="home-featured-block">
              <div className="home-featured-head">
                <h3 className="home-featured-title">Recently Verified Listings</h3>
                <span>Showing approved, ready-to-book machines</span>
              </div>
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
                      <div className="home-featured-meta-row">
                        <span className="home-featured-cat">
                          {CATEGORY_LABELS[item.category] || item.category}
                        </span>
                        {item.reviewCount > 0 && (
                          <span className="home-featured-rating">
                            ★ {item.ratingAverage} ({item.reviewCount})
                          </span>
                        )}
                      </div>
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

        <section className="home-coverage-section" aria-labelledby="coverage-heading">
          <div className="home-section-heading">
            <div>
              <p className="home-eyebrow">Regional Coverage</p>
              <h2 id="coverage-heading">Live across Dera Ghazi Khan Division</h2>
            </div>
            <span className="home-coverage-note">
              Other Pakistan districts locked — opening soon
            </span>
          </div>
          <div className="home-division-grid">
            {DG_KHAN_DIVISION_DISTRICTS.map((dist) => (
              <Link
                key={dist.name}
                to={`/equipment?district=${encodeURIComponent(dist.name)}`}
                className="home-division-item"
              >
                <div className="home-division-top">
                  <strong>{dist.name}</strong>
                  <span className="home-live-dot">Live</span>
                </div>
                <p>{dist.tehsils.join(" · ")}</p>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <section className="home-band-dark" id="join" aria-labelledby="join-heading">
        <div className="home-band-inner">
          <div className="home-band-intro">
            <p className="home-band-kicker">Direct &amp; Accountable</p>
            <h2 id="join-heading">Built for farmers, machinery owners, and skilled operators.</h2>
            <p>
              CNIC-verified accounts, 6-hour booking response protection, printable slips, and
              only a 1% platform fee.
            </p>
          </div>
          <div className="home-band-cols">
            <article id="for-farmers">
              <h3>For Farmers</h3>
              <p>
                Search available tractors and harvesters near your chak or tehsil, check exact
                estimates, submit digital receipts, and rate real service.
              </p>
              <Link to="/signup?role=farmer">
                Create farmer account &rarr;
              </Link>
            </article>
            <article id="for-owners">
              <h3>For Owners &amp; Operators</h3>
              <p>
                Verify your hub once, list multiple machines with registration proofs, assign
                verified operators, and confirm payments directly.
              </p>
              <Link to="/signup?role=owner">
                Register machinery hub &rarr;
              </Link>
            </article>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
