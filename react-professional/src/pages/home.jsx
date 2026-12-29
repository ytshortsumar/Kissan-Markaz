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
import { CITY_SLUG_BY_DISTRICT } from "../data/citySeoData.js";
import { apiRequest, CATEGORY_LABELS, formatPKR } from "../utils/api.js";
import { optimizeImageUrl, usePageSeo } from "../utils/useSeo.js";
import "./home.css";

function formatCleanTehsils(tehsils = []) {
  return tehsils
    .map((t) => String(t).replace(/\s*\([^)]*\)/g, "").trim())
    .filter(Boolean)
    .join(", ");
}

function getOperatorInitials(name = "") {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "OP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function Home() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const [searchCategory, setSearchCategory] = useState("all");
  const [searchDistrict, setSearchDistrict] = useState(
    INITIAL_LAUNCH_AREA.district,
  );
  const [detecting, setDetecting] = useState(false);
  const [featured, setFeatured] = useState([]);
  const [operators, setOperators] = useState([]);
  const [loadingFeatured, setLoadingFeatured] = useState(true);

  usePageSeo({
    title: "Tractor aur Farm Machinery Kiraya par — Dera Ghazi Khan | Kissan Markaz",
    description:
      "Dera Ghazi Khan, Muzaffargarh, Kot Addu, Layyah, Taunsa aur Rajanpur mein verified tractor kiraya, harvester rent aur operators book karein Kissan Markaz par.",
    canonicalPath: "/",
    image:
      "https://images.unsplash.com/photo-1527847263472-aa5338d178b8?auto=format&fit=crop&w=900&fm=webp&q=75",
  });

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest("/api/equipment?limit=4").catch(() => ({ equipment: [] })),
      apiRequest("/api/operator").catch(() => ({ operators: [] })),
    ])
      .then(([eqRes, opRes]) => {
        if (!active) return;
        setFeatured(eqRes.equipment || []);
        setOperators((opRes.operators || []).slice(0, 4));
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
              Rent verified tractors, harvesters, and sprayers — or hire skilled machinery
              operators separately across Dera Ghazi Khan Division with transparent local rates.
            </p>
            <div className="home-hero-actions">
              <Link className="home-primary-button" to="/equipment">
                Browse Machinery
              </Link>
              <Link className="home-secondary-link" to="/operators">
                Hire Operators &rarr;
              </Link>
              {isAuthenticated && (
                <Link className="home-secondary-link" to="/dashboard">
                  {user?.role === "owner" ? "Manage Equipment" : "Open Dashboard"}
                </Link>
              )}
            </div>

            <dl className="home-hero-stats">
              <div>
                <dt>Separate Choice</dt>
                <dd>Machinery or Operator</dd>
              </div>
              <div>
                <dt>Clear Pricing</dt>
                <dd>Day, Hour or Acre</dd>
              </div>
              <div>
                <dt>Local Dispatch</dt>
                <dd>Tehsil &amp; Live GPS</dd>
              </div>
            </dl>
          </div>

          <figure className="home-hero-figure">
            <div className="home-hero-image">
              <img
                src="https://images.unsplash.com/photo-1527847263472-aa5338d178b8?auto=format&fit=crop&w=900&fm=webp&q=75"
                alt="Tractor and combine harvester machinery on farmland in Dera Ghazi Khan Division"
                width="900"
                height="619"
                fetchPriority="high"
                decoding="async"
              />
            </div>
            <figcaption className="home-hero-caption">
              Verified agricultural hubs and skilled operators across DG Khan Division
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
          <div className="home-featured-block" style={{ marginTop: 0 }}>
            <div className="home-section-heading">
              <div>
                <p className="home-eyebrow">Machinery Marketplace</p>
                <h2 id="equipment-heading">Verified Farm Machinery</h2>
              </div>
              <Link className="home-text-link" to="/equipment">
                View all machinery &rarr;
              </Link>
            </div>

            {!loadingFeatured && featured.length === 0 ? (
              <p className="home-empty-note">
                No approved machinery listed yet —{" "}
                <Link to="/equipment">open catalog</Link>.
              </p>
            ) : (
              <div className="home-featured-grid">
                {featured.map((item) => (
                  <Link
                    key={item._id}
                    to={`/equipment/${item._id}`}
                    className="home-featured-card"
                  >
                    <div className="home-featured-img-wrap">
                      {item.operatorIncluded && (
                        <span className="km-offer-badge">
                          Offer · Operator Included
                        </span>
                      )}
                      {item.images?.[0] ? (
                        <img
                          src={optimizeImageUrl(item.images[0], 720)}
                          alt={`${CATEGORY_LABELS[item.category] || "Farm machinery"} ${item.name} in ${item.district || item.location}`}
                          loading="lazy"
                          decoding="async"
                        />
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
                      {item.operatorIncluded && (
                        <p className="km-offer-note">
                          Operator Included Offer — Cannot be rented without operator
                        </p>
                      )}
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
            )}
          </div>

          <div className="home-featured-block" id="operators">
            <div className="home-section-heading">
              <div>
                <p className="home-eyebrow">Skilled Operators</p>
                <h2>Verified Machinery Operators</h2>
              </div>
              <Link className="home-text-link" to="/operators">
                View all operators &rarr;
              </Link>
            </div>

            {!loadingFeatured && operators.length === 0 ? (
              <p className="home-empty-note">
                Approved operators appear here as soon as verified —{" "}
                <Link to="/operators">browse operators</Link>.
              </p>
            ) : (
              <div className="home-featured-grid">
                {operators.map((op) => {
                  const services = op.machineryServices || [];
                  const profileImg = op.user?.profilePhoto?.trim() || "";
                  const operatorInitials = getOperatorInitials(op.user?.name);
                  const typeNames =
                    services.length > 0
                      ? Array.from(
                          new Set(
                            services.map(
                              (s) => CATEGORY_LABELS[s.machineryType] || s.machineryType,
                            ),
                          ),
                        )
                      : (op.machineryTypes || []).map(
                          (t) => CATEGORY_LABELS[t] || t,
                        );
                  const startingDay =
                    services.find((s) => s.pricePerDay)?.pricePerDay || op.pricePerDay;
                  const startingHour =
                    services.find((s) => s.pricePerHour)?.pricePerHour || op.pricePerHour;
                  const startingAcre =
                    services.find((s) => s.pricePerAcre)?.pricePerAcre || op.pricePerAcre;

                  return (
                    <Link
                      key={op._id}
                      to="/operators"
                      className="home-featured-card"
                    >
                      <div className="home-featured-img-wrap">
                        {profileImg ? (
                          <img
                            src={optimizeImageUrl(profileImg, 640)}
                            alt={`${op.user?.name || "Verified Operator"} profile photo — ${typeNames[0] || "Machinery Operator"} in ${op.serviceArea || op.user?.district || "Dera Ghazi Khan"}`}
                            className="is-operator-portrait"
                            loading="lazy"
                            decoding="async"
                          />
                        ) : (
                          <div className="home-featured-placeholder home-op-placeholder">
                            <span className="home-op-initials" aria-hidden="true">
                              {operatorInitials}
                            </span>
                            <span className="home-op-placeholder-label">
                              {op.operatorCode || "Verified Operator"}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="home-featured-body">
                        <div className="home-featured-meta-row">
                          <span className="home-featured-cat">
                            {typeNames.slice(0, 2).join(" · ") || "Machinery Operator"}
                          </span>
                          <span className="home-featured-rating">
                            {op.experienceYears || 0} yr exp
                          </span>
                        </div>
                        <h4>{op.user?.name || "Skilled Operator"}</h4>
                        <p className="home-featured-loc">
                          {op.serviceArea || op.user?.district || "Dera Ghazi Khan"}
                          {services.length > 1 ? ` · ${services.length} services` : ""}
                        </p>
                        <p className="home-featured-price">
                          {startingDay
                            ? `From ${formatPKR(startingDay)} / day`
                            : startingHour
                              ? `From ${formatPKR(startingHour)} / hour`
                              : startingAcre
                                ? `From ${formatPKR(startingAcre)} / acre`
                                : "Book Operator"}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <section className="home-coverage-section" aria-labelledby="coverage-heading">
          <div className="home-section-heading">
            <div>
              <p className="home-eyebrow">Where We Operate</p>
              <h2 id="coverage-heading">Serving Dera Ghazi Khan Division</h2>
            </div>
            <span className="home-coverage-badge">
              Other Punjab districts opening soon
            </span>
          </div>
          <div className="home-division-grid">
            {DG_KHAN_DIVISION_DISTRICTS.map((dist) => {
              const citySlug = CITY_SLUG_BY_DISTRICT[dist.name];
              const targetUrl = citySlug
                ? `/city/${citySlug}`
                : `/equipment?district=${encodeURIComponent(dist.name)}`;
              return (
                <Link key={dist.name} to={targetUrl} className="home-division-item">
                  <div className="home-division-top">
                    <strong>{dist.name}</strong>
                    <span className="home-live-pill">Active</span>
                  </div>
                  <p>{formatCleanTehsils(dist.tehsils)}</p>
                  <span className="home-division-cta">Browse listings &rarr;</span>
                </Link>
              );
            })}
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
              separate direct payouts for owners and operators.
            </p>
          </div>
          <div className="home-band-cols">
            <article id="for-farmers">
              <h3>For Farmers</h3>
              <p>
                Rent tractors or harvesters near your tehsil, or hire verified operators
                separately with clear upfront pricing.
              </p>
              <Link to="/signup?role=farmer">
                Create farmer account &rarr;
              </Link>
            </article>
            <article id="for-owners">
              <h3>For Owners &amp; Operators</h3>
              <p>
                List multiple machines or add separate operator machinery services with photos and
                receive direct booking requests.
              </p>
              <Link to="/signup?role=owner">
                Register now &rarr;
              </Link>
            </article>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
